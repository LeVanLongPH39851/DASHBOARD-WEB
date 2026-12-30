const test = require("node:test");
const assert = require("node:assert/strict");
const {
  hashPassword,
  verifyPassword,
} = require("../otp_email_and_role/utils/password.util");

test("hashPassword sinh chuỗi băm scrypt và verifyPassword xác thực khớp mật khẩu", async () => {
  const sampleFixture = "TestPass@2026!";
  const hashed = await hashPassword(sampleFixture);

  assert.match(hashed, /^scrypt:32768:8:1\$/);
  assert.equal(await verifyPassword(sampleFixture, hashed), true);
  assert.equal(await verifyPassword("WrongPass@2026!", hashed), false);
});

test("verifyPassword từ chối dữ liệu hash sai định dạng hoặc rỗng", async () => {
  assert.equal(await verifyPassword("any", ""), false);
  assert.equal(await verifyPassword("any", null), false);
  assert.equal(await verifyPassword("any", "invalid-hash-format"), false);
});
