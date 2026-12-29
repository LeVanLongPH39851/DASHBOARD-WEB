const path = require("path");
const cluster = require("cluster");
const crypto = require("crypto");
const dotenv = require("dotenv");

// Tự động nhận diện môi trường:
// - Khi chạy "npm run dev": nạp .env.development
// - Khi chạy bằng Docker hoặc "npm start": nạp .env.production
const isDev =
  process.env.npm_lifecycle_event === "dev" ||
  process.env.NODE_ENV === "development";

const envFile = isDev ? ".env.development" : ".env.production";
dotenv.config({ path: path.resolve(__dirname, envFile) });
dotenv.config(); // fallback nạp thêm .env nếu tồn tại

const WORKER_COUNT = Math.max(1, Number(process.env.BACKEND_WORKERS || 5));
const TOTAL_CONCURRENCY = Math.max(
  1,
  Number(process.env.SUPERSET_TOTAL_CONCURRENCY || 200),
);
const CONCURRENCY_PER_WORKER = Math.max(
  1,
  Number(
    process.env.SUPERSET_CONCURRENCY_PER_WORKER ||
      Math.floor(TOTAL_CONCURRENCY / WORKER_COUNT),
  ),
);

function startPrimary() {
  console.log(
    `[Backend] Chế độ: ${isDev ? "Development (dev)" : "Production (pro)"} | Đã nạp file: ${envFile}`,
  );
  console.log(
    `🚀 Primary PID ${process.pid}: khởi chạy ${WORKER_COUNT} worker (mỗi worker max ${CONCURRENCY_PER_WORKER} request đồng thời, tổng max ${WORKER_COUNT * CONCURRENCY_PER_WORKER} query đồng thời)`,
  );

  let isShuttingDown = false;
  const pendingKillAggregations = new Map();

  const handleWorkerMessage = (senderWorker, msg) => {
    if (!msg || typeof msg !== "object") return;

    if (msg.type === "KILL_USER_REQUESTS") {
      const { requestId, userId } = msg;
      const aliveWorkers = Object.values(cluster.workers).filter(
        (w) => w && w.isConnected(),
      );

      if (aliveWorkers.length === 0) {
        senderWorker.send({
          type: "KILL_USER_SUMMARY",
          requestId,
          killedCount: 0,
        });
        return;
      }

      const timer = setTimeout(() => {
        const entry = pendingKillAggregations.get(requestId);
        if (!entry) return;
        pendingKillAggregations.delete(requestId);
        if (entry.senderWorker.isConnected()) {
          entry.senderWorker.send({
            type: "KILL_USER_SUMMARY",
            requestId,
            killedCount: entry.killedCount,
          });
        }
      }, 2000);

      pendingKillAggregations.set(requestId, {
        senderWorker,
        remaining: aliveWorkers.length,
        killedCount: 0,
        timer,
      });

      for (const worker of aliveWorkers) {
        worker.send({ type: "KILL_USER_DO", requestId, userId });
      }
      return;
    }

    if (msg.type === "KILL_USER_DONE") {
      const entry = pendingKillAggregations.get(msg.requestId);
      if (!entry) return;
      entry.killedCount += Number(msg.killedCount || 0);
      entry.remaining -= 1;

      if (entry.remaining <= 0) {
        clearTimeout(entry.timer);
        pendingKillAggregations.delete(msg.requestId);
        if (entry.senderWorker.isConnected()) {
          entry.senderWorker.send({
            type: "KILL_USER_SUMMARY",
            requestId: msg.requestId,
            killedCount: entry.killedCount,
          });
        }
      }
    }
  };

  const spawnWorker = () => {
    const worker = cluster.fork();
    worker.on("message", (msg) => handleWorkerMessage(worker, msg));
  };

  for (let i = 0; i < WORKER_COUNT; i += 1) {
    spawnWorker();
  }

  cluster.on("exit", (worker, code, signal) => {
    if (isShuttingDown) {
      if (Object.keys(cluster.workers).length === 0) {
        process.exit(0);
      }
      return;
    }
    console.error(
      `⚠️  Worker PID ${worker.process.pid} thoát (code=${code}, signal=${signal}), đang khởi động lại...`,
    );
    spawnWorker();
  });

  const shutdown = (signal) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    for (const worker of Object.values(cluster.workers)) {
      if (worker) {
        worker.process.kill(signal);
      }
    }
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

function startWorker() {
  if (!cluster.isWorker) {
    console.log(
      `[Backend] Chế độ: ${isDev ? "Development (dev)" : "Production (pro)"} | Đã nạp file: ${envFile}`,
    );
  }
  const express = require("express");
  const cors = require("cors");
  const mysql = require("mysql2/promise");
  const { buildCacheKey, getCache, setCache } = require("./redis");
  const otpRoutes = require("./otp_email_and_role/routes/otp.routes");
  const roleRoutes = require("./otp_email_and_role/routes/role.routes");
  const dataPermissionRoutes = require("./otp_email_and_role/routes/data-permission.routes");
  const internalAuth = require("./otp_email_and_role/middlewares/internal-auth");

  const pool = mysql.createPool({
    host: "100.100.10.3",
    port: 9030,
    user: "Ami_doris",
    password: "Ami@123#@!",
    database: "",
    waitForConnections: true,
    connectionLimit: 10, // Tối đa 10 connection
    queueLimit: 0,
  });

  const { callAPIWithUser, killUserRequests } = require("./api");

  const app = express();

  // Cho phép React gọi từ localhost:3000 hoặc 5173
  app.use(
    cors({
      origin: true,
      credentials: true,
    }),
  );
  app.use(express.json());

  // Endpoint cho React gọi
  app.post("/api/superset", async (req, res) => {
    try {
      const { url, payload, user_id } = req.body;
      // Lấy cookie từ request của frontend (ưu tiên headers.cookie, hoặc sessionCookie nếu truyền trong body)
      const sessionCookie =
        req.headers.cookie || req.body.sessionCookie || null;

      // Nếu payload chứa user_id → tạo cache key từ payload KHÔNG có user_id
      // (strip cả top-level user_id lẫn filter user_id trong queries[].filters[])
      // → nhiều user khác nhau vẫn hit cùng cache key nếu cùng bộ filter
      let cacheKey = null;
      if (user_id && payload.force !== true) {
        cacheKey = buildCacheKey(payload);

        // Kiểm tra cache trước
        const cached = await getCache(cacheKey);
        if (cached) {
          console.log(`⚡ Cache hit: key=${cacheKey}`);
          return res.json({ ...cached, from_cache: true });
        }
        console.log(`🔍 Cache miss: key=${cacheKey}`);
      }

      // Gọi Superset API với sessionCookie từ request frontend (gắn user_id để có thể kill sau)
      const result = await callAPIWithUser(
        url,
        payload,
        user_id,
        sessionCookie,
      );

      const responseData = {
        success: true,
        data: result.result[1]
          ? [...result.result[0].data, ...result.result[1].data]
          : result.result[0].data,
        colnames: result.result[1]
          ? [
              ...new Set([
                ...result.result[0].colnames,
                ...result.result[1].colnames,
              ]),
            ]
          : result.result[0].colnames,
        rowcount: result.result[1]
          ? result.result[0].rowcount + result.result[1].rowcount
          : result.result[0].rowcount,
      };

      // Lưu vào Redis nếu có cacheKey
      if (cacheKey) {
        const ttl = parseInt(process.env.REDIS_TTL || "3600");
        await setCache(cacheKey, responseData, ttl);
      }

      res.json(responseData);
      console.log("✅ Trả data về React");
    } catch (error) {
      if (error.name === "AbortError" || error.message?.includes("abort")) {
        return res.status(499).json({
          success: false,
          killed: true,
          error: "Request bị hủy bởi người dùng",
        });
      }
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  });

  // Endpoint để query PROCESSLIST từ Doris
  app.post("/api/doris/processlist", async (req, res) => {
    let connection;
    try {
      const { user_id } = req.body;

      if (!user_id) {
        return res.status(400).json({
          success: false,
          error: "user_id là bắt buộc",
        });
      }

      console.log(`📥 Query PROCESSLIST cho user_id: ${user_id}`);

      // Kết nối đến Doris
      connection = await pool.getConnection();

      // Thực hiện query PROCESSLIST
      const [rows] = await connection.execute(
        `SELECT * FROM information_schema.PROCESSLIST WHERE COMMAND = 'Query' AND Info like ?`,
        [`%${user_id}%`],
      );

      console.log(
        `✅ Query PROCESSLIST thành công, kết quả: ${rows.length} hàng`,
      );

      // Nếu có kết quả (length > 0), thực hiện KILL QUERY
      const killResults = [];
      if (rows.length > 0) {
        console.log(`🔥 Bắt đầu kill ${rows.length} query...`);

        for (const row of rows) {
          try {
            const queryId = row.QUERY_ID;
            console.log(`  Killing QUERY_ID: ${queryId}`);

            await connection.query(`KILL QUERY '${queryId}'`);

            killResults.push({
              queryId,
              status: "killed",
              info: row.Info,
            });

            console.log(`  ✅ Killed QUERY_ID: ${queryId}`);
          } catch (killError) {
            console.log(
              `  ⚠️  Lỗi kill QUERY_ID ${row.QUERY_ID}: ${killError.message}`,
            );
            killResults.push({
              queryId: row.QUERY_ID,
              status: "error",
              error: killError.message,
              info: row.Info,
            });
          }
        }

        console.log(`🏁 Hoàn tất kill, tổng cộng: ${killResults.length} query`);
      }

      res.json({
        success: true,
        processlist: rows,
        killResults: killResults,
        count: rows.length,
        killedCount: killResults.filter((r) => r.status === "killed").length,
      });
    } catch (error) {
      console.error("❌ Lỗi Doris:", error.message);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    } finally {
      if (connection) {
        connection.release();
      }
    }
  });

  // Endpoint để kill tất cả request đang chạy của một user_id (đồng bộ trên tất cả worker)
  const pendingKillSummary = new Map();

  if (cluster.isWorker) {
    process.on("message", (msg) => {
      if (!msg || typeof msg !== "object") return;

      if (msg.type === "KILL_USER_DO") {
        const killedCount = killUserRequests(msg.userId);
        if (typeof process.send === "function") {
          process.send({
            type: "KILL_USER_DONE",
            requestId: msg.requestId,
            killedCount,
          });
        }
        return;
      }

      if (msg.type === "KILL_USER_SUMMARY") {
        const resolveFn = pendingKillSummary.get(msg.requestId);
        if (resolveFn) {
          pendingKillSummary.delete(msg.requestId);
          resolveFn(Number(msg.killedCount || 0));
        }
      }
    });
  }

  function killUserAcrossWorkers(userId) {
    if (!cluster.isWorker || typeof process.send !== "function") {
      return Promise.resolve(killUserRequests(userId));
    }

    return new Promise((resolve) => {
      const requestId = crypto.randomUUID();
      const timer = setTimeout(() => {
        if (pendingKillSummary.has(requestId)) {
          pendingKillSummary.delete(requestId);
          resolve(killUserRequests(userId));
        }
      }, 2500);

      pendingKillSummary.set(requestId, (totalKilled) => {
        clearTimeout(timer);
        resolve(totalKilled);
      });

      process.send({
        type: "KILL_USER_REQUESTS",
        requestId,
        userId,
      });
    });
  }

  app.post("/api/kill-user", async (req, res) => {
    try {
      const { user_id } = req.body;

      if (!user_id) {
        return res.status(400).json({
          success: false,
          error: "user_id là bắt buộc",
        });
      }

      console.log(`🔪 Kill request: nhận lệnh kill cho user_id: ${user_id}`);

      const killedCount = await killUserAcrossWorkers(user_id);

      console.log(
        `✅ Đã gửi lệnh abort cho ${killedCount} request của user_id: ${user_id}`,
      );

      res.json({
        success: true,
        user_id,
        killedCount,
        message:
          killedCount > 0
            ? `Đã abort ${killedCount} request của user_id: ${user_id}`
            : `Không có request nào đang chạy cho user_id: ${user_id}`,
      });
    } catch (error) {
      console.error("❌ Lỗi kill-user:", error.message);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  });

  // Endpoint cho ChatBot
  app.post("/api/chatbot", async (req, res) => {
    try {
      const { message } = req.body;
      console.log(`💬 ChatBot nhận: "${message}"`);

      // Gọi API query
      const apiResponse = await fetch("http://100.100.11.2:8010/api/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: message,
          no_llm: false,
          execute: true,
        }),
      });

      const data = await apiResponse.json();
      console.log(
        "✅ ChatBot API trả về:",
        JSON.stringify(data).substring(0, 200),
      );

      res.json({
        success: true,
        reply: data,
      });
    } catch (error) {
      console.error("❌ Lỗi ChatBot:", error.message);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  });

  // Endpoint cho ChatBot Accuracy v2.2
  app.post("/api/v2/query", async (req, res) => {
    try {
      const CHATBOT_TARGET =
        process.env.CHATBOT_SERVICE_URL || "http://100.100.11.2:8010";
      console.log(
        `💬 [/api/v2/query] Forwarding to ${CHATBOT_TARGET}/api/v2/query:`,
        JSON.stringify(req.body),
      );

      const apiResponse = await fetch(`${CHATBOT_TARGET}/api/v2/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(req.body),
      });

      const data = await apiResponse.json();
      console.log(`✅ [/api/v2/query] Status ${apiResponse.status}`);

      res.status(apiResponse.status).json(data);
    } catch (error) {
      console.error("❌ Lỗi [/api/v2/query]:", error.message);
      res.status(500).json({
        request_id: "",
        status: "failed",
        reply: "Không thể kết nối đến máy chủ trợ lý AI.",
        error: {
          code: "dependency_unavailable",
          retryable: true,
        },
        data: null,
        clarification: null,
        meta: {},
      });
    }
  });

  app.use("/internal/auth/otp", internalAuth, otpRoutes);
  app.use("/internal/auth/role", internalAuth, roleRoutes);
  app.use("/internal/auth/data-permissions", internalAuth, dataPermissionRoutes);

  // Health check
  app.get(["/health", "/api/health"], (req, res) => {
    res.json({ status: "OK", message: "Server đang chạy" });
  });

  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(
      `🚀 Worker PID ${process.pid} chạy tại http://localhost:${PORT} (max ${CONCURRENCY_PER_WORKER} request/core) | API: http://localhost:${PORT}/api/superset`,
    );
  });
}

if (WORKER_COUNT > 1 && cluster.isPrimary) {
  startPrimary();
} else {
  startWorker();
}
