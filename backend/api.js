const SupersetClient = require('./supersetClient');

// Tạo client singleton với SUPERSET_URL từ environment
const client = new SupersetClient(
  process.env.SUPERSET_URL || 'https://ratings.vtv.vn'
);

// Export hàm đơn giản
async function callAPI(url, payload, sessionCookie = null) {
  return await client.post(url, payload, null, sessionCookie);
}

async function getAPI(url, sessionCookie = null) {
  return await client.get(url, {}, null, sessionCookie);
}

// Gọi API có gắn user_id để có thể kill sau, kèm sessionCookie từ request frontend
async function callAPIWithUser(url, payload, user_id, sessionCookie = null) {
  return await client.post(url, payload, user_id, sessionCookie);
}

async function getAPIWithUser(url, user_id, sessionCookie = null) {
  return await client.get(url, {}, user_id, sessionCookie);
}

// Kill tất cả request đang pending/running của user_id
function killUserRequests(user_id) {
  return client.killUser(user_id);
}

module.exports = {
  callAPI,
  getAPI,
  callAPIWithUser,
  getAPIWithUser,
  killUserRequests,
  client  // Export client nếu cần dùng trực tiếp
};