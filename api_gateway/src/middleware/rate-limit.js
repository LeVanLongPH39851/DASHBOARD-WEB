const rateLimit = require("express-rate-limit");

const DIRECT_BACKEND_PATHS = [
  "/api/superset",
  "/api/doris/processlist",
  "/api/kill-user",
  "/api/v2/query",
];

function isDirectBackendRoute(req) {
  const url = (req.originalUrl || req.url || "").split("?")[0];
  return DIRECT_BACKEND_PATHS.some(
    (p) => url === p || url.startsWith(`${p}/`),
  );
}

// Rate Limit toàn bộ API (bỏ qua các route forward trực tiếp tới backend)
const globalRateLimit = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 60000),

  limit: Number(process.env.RATE_LIMIT_MAX || 100),

  standardHeaders: true,

  legacyHeaders: false,

  skip: (req) => isDirectBackendRoute(req),

  message: {
    status: 429,
    message: "Too many requests",
  },
});

// Rate Limit riêng cho Login
const loginRateLimit = rateLimit({
  windowMs: Number(process.env.LOGIN_RATE_LIMIT_WINDOW_MS || 900000),

  limit: Number(process.env.LOGIN_RATE_LIMIT_MAX || 10),

  standardHeaders: true,

  legacyHeaders: false,

  skipSuccessfulRequests: true,

  message: {
    status: 429,
    message: "Too many login attempts",
  },
});

module.exports = {
  globalRateLimit,
  loginRateLimit,
  isDirectBackendRoute,
  DIRECT_BACKEND_PATHS,
};
