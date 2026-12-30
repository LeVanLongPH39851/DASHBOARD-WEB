const test = require("node:test");
const assert = require("node:assert/strict");
const {
  ROLES,
  normalizeRoleCode,
  hasAllowedRole,
  getPermissionsForRoles,
} = require("../src/config/roles");

test("normalizeRoleCode chuẩn hóa khoảng trắng và chữ thường", () => {
  assert.equal(normalizeRoleCode("  SUPER_ADMIN "), "super_admin");
  assert.equal(normalizeRoleCode(null), "");
});

test("hasAllowedRole cấp toàn quyền cho admin_ami và kiểm tra đúng role yêu cầu", () => {
  assert.equal(hasAllowedRole([ROLES.ADMIN_AMI], [ROLES.SUPER_ADMIN]), true);
  assert.equal(hasAllowedRole([ROLES.GROUP_MEMBER], [ROLES.GROUP_ADMIN]), false);
  assert.equal(hasAllowedRole(["GROUP_ADMIN"], [ROLES.GROUP_ADMIN]), true);
});

test("getPermissionsForRoles gộp danh sách quyền không trùng lặp", () => {
  const memberPerms = getPermissionsForRoles([ROLES.GROUP_MEMBER]);
  assert.deepEqual(memberPerms, ["dashboard.view"]);

  const combinedPerms = getPermissionsForRoles([
    ROLES.GROUP_MEMBER,
    ROLES.GROUP_ADMIN,
  ]);
  assert.equal(combinedPerms.includes("member.create"), true);
  assert.equal(combinedPerms.includes("dashboard.view"), true);
});
