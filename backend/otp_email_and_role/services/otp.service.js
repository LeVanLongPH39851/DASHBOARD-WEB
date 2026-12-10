const crypto = require("crypto");
const otpRedis = require("../config/otp.redis");
const { createHttpError } = require("../config/roles.config");
const emailService = require("./email.service");
const { AUDIT_ACTIONS, logAudit } = require("./audit.service");

const OTP_PREFIX = "auth_otp:";
const OTP_TTL = Number(process.env.OTP_EXPIRES_IN || 300);
const MAX_ATTEMPTS = Number(process.env.OTP_MAX_ATTEMPTS || 5);

const RESEND_LUA_SCRIPT = `
  local raw = redis.call("GET", KEYS[1])
  if not raw then
    return 0
  end

  local data = cjson.decode(raw)
  data.otpHash = ARGV[1]
  data.attempts = 0

  redis.call("SET", KEYS[1], cjson.encode(data), "EX", tonumber(ARGV[2]))
  return 1
`;

const VERIFY_LUA_SCRIPT = `
  local raw = redis.call("GET", KEYS[1])
  if not raw then
    return {"NOT_FOUND"}
  end

  local data = cjson.decode(raw)

  if data.attempts >= tonumber(ARGV[2]) then
    redis.call("DEL", KEYS[1])
    return {"MAX_ATTEMPTS"}
  end

  if data.otpHash ~= ARGV[1] then
    data.attempts = data.attempts + 1

    if data.attempts >= tonumber(ARGV[2]) then
      redis.call("DEL", KEYS[1])
      return {"MAX_ATTEMPTS"}
    end

    redis.call("SET", KEYS[1], cjson.encode(data), "KEEPTTL")
    return {"INVALID"}
  end

  redis.call("DEL", KEYS[1])
  return {"SUCCESS", cjson.encode(data)}
`;

function hashOtp(challengeId, otp) {
  return crypto
    .createHash("sha256")
    .update(`${challengeId}:${otp}`)
    .digest("hex");
}

function maskEmail(email) {
  const [name, domain] = String(email || "").split("@");
  if (!domain) return "***";
  return `${name.slice(0, 2)}***@${domain}`;
}

// Tạo OTP và gửi email
async function createOtp({ email, sessionCookie, user }) {
  if (!email || !sessionCookie || !user) {
    throw createHttpError(400, "Thiếu thông tin tạo OTP");
  }

  const challengeId = crypto.randomUUID();
  const otp = crypto.randomInt(100000, 1000000).toString();
  const redisKey = `${OTP_PREFIX}${challengeId}`;

  const data = {
    otpHash: hashOtp(challengeId, otp),
    sessionCookie,
    user,
    email,
    attempts: 0,
  };

  const expiresAt = new Date(Date.now() + OTP_TTL * 1000);
  await otpRedis.set(redisKey, JSON.stringify(data), "EX", OTP_TTL);

  try {
    await emailService.sendOtpEmail(email, otp, expiresAt);
  } catch (error) {
    await otpRedis.del(redisKey);
    console.error("[OTP Email Error]", error.message);
    throw createHttpError(500, "Không thể gửi email OTP");
  }

  await logAudit({
    userId: user?.id,
    action: AUDIT_ACTIONS.AUTH_OTP_SEND,
    targetType: "USER",
    targetId: user?.id,
    description: `Gửi mã OTP đăng nhập tới email ${maskEmail(email)}`,
    metadata: {
      challenge_id: challengeId,
      username: user?.username,
      email: maskEmail(email),
    },
  });

  return {
    challengeId,
    email: maskEmail(email),
    expiresIn: OTP_TTL,
  };
}

// Gửi lại OTP mới và làm mới TTL
async function resendOtp(challengeId) {
  if (!challengeId) {
    throw createHttpError(400, "Thiếu challengeId");
  }

  const redisKey = `${OTP_PREFIX}${challengeId}`;
  const raw = await otpRedis.get(redisKey);

  if (!raw) {
    throw createHttpError(400, "OTP không tồn tại hoặc đã hết hạn");
  }

  const data = JSON.parse(raw);
  if (!data.email) {
    throw createHttpError(400, "Không tìm thấy email nhận OTP");
  }

  const otp = crypto.randomInt(100000, 1000000).toString();
  const newOtpHash = hashOtp(challengeId, otp);
  const expiresAt = new Date(Date.now() + OTP_TTL * 1000);

  const updated = await otpRedis.eval(
    RESEND_LUA_SCRIPT,
    1,
    redisKey,
    newOtpHash,
    String(OTP_TTL),
  );

  if (Number(updated) !== 1) {
    throw createHttpError(400, "OTP không tồn tại hoặc đã hết hạn");
  }

  try {
    await emailService.sendOtpEmail(data.email, otp, expiresAt);
  } catch (error) {
    await otpRedis.set(redisKey, raw, "KEEPTTL").catch(() => {});
    console.error("[OTP Resend Email Error]", error.message);
    throw createHttpError(500, "Không thể gửi lại email OTP");
  }

  await logAudit({
    userId: data.user?.id,
    action: AUDIT_ACTIONS.AUTH_OTP_RESEND,
    targetType: "USER",
    targetId: data.user?.id,
    description: `Gửi lại mã OTP đăng nhập tới email ${maskEmail(data.email)}`,
    metadata: {
      challenge_id: challengeId,
      username: data.user?.username,
      email: maskEmail(data.email),
    },
  });

  return {
    challengeId,
    email: maskEmail(data.email),
    expiresIn: OTP_TTL,
  };
}

// Xác minh OTP nguyên tử qua Redis Lua Script
async function verifyOtp(challengeId, otp) {
  if (!challengeId || !/^\d{6}$/.test(otp || "")) {
    throw createHttpError(400, "Challenge ID hoặc OTP không hợp lệ");
  }

  const redisKey = `${OTP_PREFIX}${challengeId}`;
  const inputHash = hashOtp(challengeId, otp);

  const result = await otpRedis.eval(
    VERIFY_LUA_SCRIPT,
    1,
    redisKey,
    inputHash,
    String(MAX_ATTEMPTS),
  );

  const status = result[0];

  if (status === "NOT_FOUND") {
    throw createHttpError(400, "OTP không tồn tại hoặc đã hết hạn");
  }
  if (status === "MAX_ATTEMPTS") {
    await logAudit({
      action: AUDIT_ACTIONS.AUTH_OTP_VERIFY_FAILED,
      targetType: "OTP_CHALLENGE",
      targetId: challengeId,
      description: "Nhập sai OTP vượt quá số lần cho phép",
      metadata: { challenge_id: challengeId, reason: "MAX_ATTEMPTS" },
    });
    throw createHttpError(400, "Bạn đã nhập sai OTP quá số lần cho phép");
  }
  if (status === "INVALID") {
    await logAudit({
      action: AUDIT_ACTIONS.AUTH_OTP_VERIFY_FAILED,
      targetType: "OTP_CHALLENGE",
      targetId: challengeId,
      description: "Nhập mã OTP không chính xác",
      metadata: { challenge_id: challengeId, reason: "INVALID_OTP" },
    });
    throw createHttpError(400, "OTP không chính xác");
  }

  const data = JSON.parse(result[1]);

  await logAudit({
    userId: data.user?.id,
    action: AUDIT_ACTIONS.AUTH_OTP_VERIFY_SUCCESS,
    targetType: "USER",
    targetId: data.user?.id,
    description: `Tài khoản "${data.user?.username || data.user?.id}" xác thực OTP và đăng nhập thành công`,
    metadata: {
      challenge_id: challengeId,
      username: data.user?.username,
      email: maskEmail(data.email),
    },
  });

  return {
    sessionCookie: data.sessionCookie,
    user: data.user,
  };
}

module.exports = {
  createOtp,
  resendOtp,
  verifyOtp,
};
