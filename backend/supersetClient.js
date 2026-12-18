const PQueue = require('p-queue').default;

const DEFAULT_TOTAL_CONCURRENCY = 200;
const DEFAULT_WORKER_COUNT = 5;

class SupersetClient {
  constructor(baseUrl = process.env.SUPERSET_URL || 'https://ratings.vtv.vn') {
    this.baseUrl = baseUrl;

    // Map<user_id, Set<AbortController>> để track và kill request theo user
    this.userControllers = new Map();

    const workerCount = Math.max(
      1,
      Number(process.env.BACKEND_WORKERS || DEFAULT_WORKER_COUNT),
    );
    const totalConcurrency = Math.max(
      1,
      Number(process.env.SUPERSET_TOTAL_CONCURRENCY || DEFAULT_TOTAL_CONCURRENCY),
    );
    const perWorkerConcurrency = Math.max(
      1,
      Number(
        process.env.SUPERSET_CONCURRENCY_PER_WORKER ||
          Math.floor(totalConcurrency / workerCount),
      ),
    );

    // Queue nhẹ: max 40 request đồng thời / core (5 core = max 200 query đồng thời)
    this.normalQueue = new PQueue({
      concurrency: perWorkerConcurrency,
      interval: 1000,
      intervalCap: perWorkerConcurrency,
    });

    // Queue nặng: chạy tuần tự
    this.heavyQueue = new PQueue({
      concurrency: 1,
      interval: 1000,
      intervalCap: 1
    });
  }

  // Tạo AbortController và đăng ký theo user_id
  _createController(user_id) {
    const controller = new AbortController();
    if (user_id) {
      if (!this.userControllers.has(user_id)) {
        this.userControllers.set(user_id, new Set());
      }
      this.userControllers.get(user_id).add(controller);
    }
    return controller;
  }

  // Xóa controller khỏi map sau khi request xong
  _removeController(user_id, controller) {
    if (user_id && this.userControllers.has(user_id)) {
      this.userControllers.get(user_id).delete(controller);
      if (this.userControllers.get(user_id).size === 0) {
        this.userControllers.delete(user_id);
      }
    }
  }

  // Kill tất cả request đang chạy của user_id
  killUser(user_id) {
    if (!user_id) return 0;
    const controllers = this.userControllers.get(user_id);
    if (!controllers || controllers.size === 0) {
      console.log(`ℹ️  Không có request nào đang chạy cho user_id: ${user_id}`);
      return 0;
    }
    const count = controllers.size;
    for (const ctrl of controllers) {
      ctrl.abort();
    }
    this.userControllers.delete(user_id);
    console.log(`🔪 Đã abort ${count} request của user_id: ${user_id}`);
    return count;
  }

  async _doPost(url, payload, sessionCookie = null, retryCount = 0, signal = null) {
    try {
      const headers = {
        accept: 'application/json',
        'content-type': 'application/json',
        referer: `${this.baseUrl}/superset/dashboard/`
      };

      if (sessionCookie) {
        headers.cookie = sessionCookie;
      }

      const fetchOptions = {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      };
      if (signal) fetchOptions.signal = signal;

      const res = await fetch(url, fetchOptions);

      if (!res.ok) {
        const text = await res.text();

        if (res.status === 429 && retryCount < 3) {
          console.log('⚠ Rate limit, chờ 2s...');
          await new Promise(resolve => setTimeout(resolve, 2000));
          return this._doPost(url, payload, sessionCookie, retryCount + 1, signal);
        }

        throw new Error(`API Error: ${res.status} - ${text}`);
      }

      return await res.json();
    } catch (error) {
      if (error.name === 'AbortError') {
        console.log(`🛑 POST request bị abort: ${url}`);
        throw error;
      }
      console.error('Lỗi khi gọi POST API:', error.message);
      throw error;
    }
  }

  async _doGet(url, sessionCookie = null, retryCount = 0, signal = null) {
    try {
      const headers = {
        accept: 'application/json'
      };

      if (sessionCookie) {
        headers.cookie = sessionCookie;
      }

      const fetchOptions = {
        method: 'GET',
        headers
      };
      if (signal) fetchOptions.signal = signal;

      const res = await fetch(url, fetchOptions);

      if (!res.ok) {
        const text = await res.text();

        if (res.status === 429 && retryCount < 3) {
          console.log('⚠ Rate limit GET, chờ 2s...');
          await new Promise(resolve => setTimeout(resolve, 2000));
          return this._doGet(url, sessionCookie, retryCount + 1, signal);
        }

        throw new Error(`API Error: ${res.status} - ${text}`);
      }

      return await res.json();
    } catch (error) {
      if (error.name === 'AbortError') {
        console.log(`🛑 GET request bị abort: ${url}`);
        throw error;
      }
      console.error('Lỗi khi gọi GET API:', error.message);
      throw error;
    }
  }

  async post(url, payload = {}, user_id = null, sessionCookie = null) {
    const isHeavy = payload['form_data']?.heavy === true;
    const controller = this._createController(user_id);
    const { signal } = controller;

    const cleanup = () => this._removeController(user_id, controller);

    if (isHeavy) {
      return this.heavyQueue.add(async () => {
        console.log(`🐘 Heavy queue: start | waiting=${this.heavyQueue.size} running=${this.heavyQueue.pending}`);
        try {
          const result = await this._doPost(url, payload, sessionCookie, 0, signal);
          console.log(`🐘 Heavy queue: done  | waiting=${this.heavyQueue.size} running=${this.heavyQueue.pending}`);
          return result;
        } finally {
          cleanup();
        }
      }, { signal });
    }

    return this.normalQueue.add(async () => {
      console.log(`⚡ Normal queue: start | waiting=${this.normalQueue.size} running=${this.normalQueue.pending}`);
      try {
        const result = await this._doPost(url, payload, sessionCookie, 0, signal);
        console.log(`⚡ Normal queue: done  | waiting=${this.normalQueue.size} running=${this.normalQueue.pending}`);
        return result;
      } finally {
        cleanup();
      }
    }, { signal });
  }

  async get(url, options = {}, user_id = null, sessionCookie = null) {
    const isHeavy = options['form_data']?.heavy === true;
    const controller = this._createController(user_id);
    const { signal } = controller;

    const cleanup = () => this._removeController(user_id, controller);

    if (isHeavy) {
      return this.heavyQueue.add(async () => {
        console.log(`🐘 Heavy GET: start | waiting=${this.heavyQueue.size} running=${this.heavyQueue.pending}`);
        try {
          const result = await this._doGet(url, sessionCookie, 0, signal);
          console.log(`🐘 Heavy GET: done  | waiting=${this.heavyQueue.size} running=${this.heavyQueue.pending}`);
          return result;
        } finally {
          cleanup();
        }
      }, { signal });
    }

    return this.normalQueue.add(async () => {
      console.log(`⚡ Normal GET: start | waiting=${this.normalQueue.size} running=${this.normalQueue.pending}`);
      try {
        const result = await this._doGet(url, sessionCookie, 0, signal);
        console.log(`⚡ Normal GET: done  | waiting=${this.normalQueue.size} running=${this.normalQueue.pending}`);
        return result;
      } finally {
        cleanup();
      }
    }, { signal });
  }

  getQueueStats() {
    return {
      normal: {
        waiting: this.normalQueue.size,
        running: this.normalQueue.pending
      },
      heavy: {
        waiting: this.heavyQueue.size,
        running: this.heavyQueue.pending
      }
    };
  }

  async waitForAll() {
    await Promise.all([
      this.normalQueue.onIdle(),
      this.heavyQueue.onIdle()
    ]);
  }

  async clearQueues() {
    this.normalQueue.clear();
    this.heavyQueue.clear();
    console.log('✓ Đã xóa toàn bộ task đang chờ trong queue');
  }
}

module.exports = SupersetClient;