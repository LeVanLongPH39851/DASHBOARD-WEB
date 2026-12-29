/**
 * QUẢN LÝ PHÂN QUYỀN DỮ LIỆU (Data Permission Service)
 * ------------------------------------------------------------
 * - Chỉ admin_ami và super_admin được phép truy cập.
 * - admin_ami: thấy & gán tất cả user (trong user_global_roles) và tất cả dashboard, quản lý mọi rule.
 * - super_admin: chỉ gán được những user do chính mình tạo (assigned_by = actorUserId)
 *   và các dashboard do mình quản lý hoặc được xem (getUserAccessibleDashboards),
 *   chỉ quản lý các rule do chính mình tạo.
 */

const {
  rolePool,
  supersetPool,
  resolveSupersetUserTable,
} = require("../config/db");
const {
  ROLES,
  HIGH_ADMIN_ROLE_CODES,
  getRoleRank,
  isSystemRole,
  hasAnyRole,
  createHttpError,
} = require("../config/roles.config");
const roleService = require("./role.service");
const { AUDIT_ACTIONS, logAudit } = require("./audit.service");

const COLUMN_NAME_REGEX = /^[A-Za-z0-9_.\s/-]{1,100}$/;
const ALLOWED_OPERATORS = ["IN", "NOT IN"];

const PRESET_COLUMN_OPTIONS = Object.freeze([
  { value: "channel_name_tvd", label: "Kênh (channel_name_tvd)" },
  { value: "province", label: "Tỉnh/TP (province)" },
  { value: "province_name", label: "Tỉnh/TP Địa phương (province_name)" },
  { value: "regional_name", label: "Vùng (regional_name)" },
  { value: "key_city", label: "Thành phố lớn (key_city)" },
  { value: "firstlevel_vn", label: "Thể loại (firstlevel_vn)" },
  { value: "program_name", label: "Chương trình (program_name)" },
  { value: "time_band", label: "Khung giờ (time_band)" },
  { value: "days_of_week", label: "Ngày trong tuần (days_of_week)" },
  { value: "event_category_name", label: "Live / TimeShift (event_category_name)" },
  { value: "brand", label: "Nhãn hàng (brand)" },
  { value: "product", label: "Sản phẩm (product)" },
  { value: "advertiser", label: "Nhà quảng cáo (advertiser)" },
  { value: "campaign_name", label: "Chiến dịch (campaign_name)" },
  { value: "ott", label: "OTT (ott)" },
  { value: "country", label: "Quốc gia (country)" },
  { value: "platform", label: "Nền tảng / Thiết bị (platform)" },
  { value: "source", label: "Nguồn (source)" },
]);

function parsePositiveIntArray(input) {
  if (!Array.isArray(input)) return [];
  return Array.from(
    new Set(
      input
        .map((v) => Number(v))
        .filter((n) => Number.isSafeInteger(n) && n > 0),
    ),
  );
}

function normalizeAllowedValues(input) {
  const arr = Array.isArray(input)
    ? input
    : typeof input === "string"
      ? input.split(/[\n,;]+/)
      : [];

  const seen = new Set();
  const result = [];

  arr.forEach((item) => {
    const str = String(item ?? "").trim();
    if (!str || seen.has(str)) return;
    seen.add(str);
    result.push(str);
  });

  return result;
}

async function getHighAdminActor(actorUserId) {
  const { rows } = await rolePool.query(
    `
      SELECT r.id AS role_id, r.role_code, r.role_name
      FROM user_global_roles ugr
      JOIN roles r ON r.id = ugr.role_id
      WHERE ugr.superset_user_id = $1
    `,
    [actorUserId],
  );

  const roles = rows.map((r) => ({
    role_id: Number(r.role_id),
    role_code: String(r.role_code || "").toLowerCase(),
    role_name: r.role_name,
    rank: getRoleRank(r.role_code),
  }));

  const roleCodes = roles.map((r) => r.role_code);
  const isSystem = roleCodes.some(isSystemRole);
  const isHighAdmin = isSystem || hasAnyRole(roleCodes, HIGH_ADMIN_ROLE_CODES);

  if (!isHighAdmin) {
    throw createHttpError(
      403,
      "Chỉ Admin AMI hoặc Super Admin mới có quyền quản lý Phân quyền dữ liệu",
    );
  }

  const actorRole = roles.slice().sort((a, b) => b.rank - a.rank)[0] || null;
  const actorRank =
    actorRole?.rank ||
    (isSystem ? getRoleRank(ROLES.ADMIN_AMI) : getRoleRank(ROLES.SUPER_ADMIN));

  return {
    actorUserId: Number(actorUserId),
    isSystem,
    isAdminAmi: isSystem || roleCodes.includes(ROLES.ADMIN_AMI),
    roleCodes,
    actorRole,
    actorRank,
  };
}

function summarizeUserRoles(rows) {
  const map = new Map();
  (rows || []).forEach((r) => {
    const uid = Number(r.superset_user_id);
    if (!uid) return;
    const rank = getRoleRank(r.role_code);
    const assignedBy = r.assigned_by ? Number(r.assigned_by) : null;
    const existing = map.get(uid);
    if (!existing) {
      map.set(uid, {
        maxRank: rank,
        assignedBySet: new Set(assignedBy ? [assignedBy] : []),
      });
    } else {
      if (rank > existing.maxRank) existing.maxRank = rank;
      if (assignedBy) existing.assignedBySet.add(assignedBy);
    }
  });
  return map;
}

async function fetchUsersDetailsByIds(userIds) {
  const cleanIds = parsePositiveIntArray(userIds);
  const map = new Map();
  if (cleanIds.length === 0) return map;

  const [roleRes, supersetRes] = await Promise.all([
    rolePool.query(
      `
        SELECT
          ugr.superset_user_id,
          ugr.assigned_by,
          r.id AS role_id,
          r.role_code,
          r.role_name
        FROM user_global_roles ugr
        JOIN roles r ON r.id = ugr.role_id
        WHERE ugr.superset_user_id = ANY($1::bigint[])
        ORDER BY r.id ASC
      `,
      [cleanIds],
    ),
    (async () => {
      try {
        const userTable = await resolveSupersetUserTable();
        const { rows } = await supersetPool.query(
          `
            SELECT id, username, first_name, last_name, email, active
            FROM ${userTable}
            WHERE id = ANY($1::int[])
          `,
          [cleanIds],
        );
        return rows;
      } catch (err) {
        console.warn("[DataPermission User Lookup Warning]", err.message);
        return [];
      }
    })(),
  ]);

  const roleMap = new Map();
  roleRes.rows.forEach((r) => {
    const uid = Number(r.superset_user_id);
    const rank = getRoleRank(r.role_code);
    const existing = roleMap.get(uid);
    if (!existing || rank > existing.rank) {
      roleMap.set(uid, {
        role_id: Number(r.role_id),
        role_code: r.role_code,
        role_name: r.role_name,
        rank,
        assigned_by: r.assigned_by ? Number(r.assigned_by) : null,
      });
    }
  });

  supersetRes.forEach((u) => {
    const uid = Number(u.id);
    const fullName = `${u.first_name || ""} ${u.last_name || ""}`.trim();
    const roleInfo = roleMap.get(uid) || {};
    map.set(uid, {
      id: uid,
      username: u.username,
      first_name: u.first_name || "",
      last_name: u.last_name || "",
      full_name: fullName || u.username,
      email: u.email || "",
      active: Boolean(u.active),
      role_code: roleInfo.role_code || null,
      role_name: roleInfo.role_name || null,
      assigned_by: roleInfo.assigned_by ?? null,
    });
  });

  // Fallback nếu user tồn tại ở roleDB nhưng không lấy được từ Superset
  cleanIds.forEach((uid) => {
    if (!map.has(uid)) {
      const roleInfo = roleMap.get(uid) || {};
      map.set(uid, {
        id: uid,
        username: `user_${uid}`,
        first_name: "",
        last_name: "",
        full_name: `User #${uid}`,
        email: "",
        active: true,
        role_code: roleInfo.role_code || null,
        role_name: roleInfo.role_name || null,
        assigned_by: roleInfo.assigned_by ?? null,
      });
    }
  });

  return map;
}

async function getScopedUsers(actor) {
  // - admin_ami: thấy toàn bộ user cấp dưới (maxRank < actorRank, loại trừ chính mình và admin_ami cùng cấp)
  // - super_admin: chỉ thấy user do chính mình tạo ra VÀ cấp bậc hệ thống thấp hơn mình (group_admin, group_member)
  const queryText = actor.isSystem
    ? `
      SELECT ugr.superset_user_id, ugr.assigned_by, r.role_code
      FROM user_global_roles ugr
      JOIN roles r ON r.id = ugr.role_id
      WHERE ugr.superset_user_id <> $1
      ORDER BY ugr.superset_user_id ASC
    `
    : `
      SELECT ugr.superset_user_id, ugr.assigned_by, r.role_code
      FROM user_global_roles ugr
      JOIN roles r ON r.id = ugr.role_id
      WHERE ugr.superset_user_id <> $1
        AND ugr.superset_user_id IN (
          SELECT superset_user_id
          FROM user_global_roles
          WHERE assigned_by = $1 AND superset_user_id <> $1
        )
      ORDER BY ugr.superset_user_id ASC
    `;

  const { rows } = await rolePool.query(queryText, [actor.actorUserId]);
  const summaryMap = summarizeUserRoles(rows);

  const targetUserIds = [];
  summaryMap.forEach((info, uid) => {
    if (uid === actor.actorUserId) return;
    if (info.maxRank >= actor.actorRank) return;
    if (!actor.isSystem && !info.assignedBySet.has(actor.actorUserId)) return;
    targetUserIds.push(uid);
  });

  if (targetUserIds.length === 0) return [];

  const detailsMap = await fetchUsersDetailsByIds(targetUserIds);
  return targetUserIds
    .map((uid) => detailsMap.get(uid))
    .filter(Boolean)
    .sort((a, b) => a.full_name.localeCompare(b.full_name, "vi"));
}

async function getMetadata(actorUserId) {
  const actor = await getHighAdminActor(actorUserId);

  const [users, dashAccess] = await Promise.all([
    getScopedUsers(actor),
    roleService.getUserAccessibleDashboards(actor.actorUserId),
  ]);

  return {
    is_system: actor.isSystem,
    is_admin_ami: actor.isAdminAmi,
    actor_role: actor.actorRole,
    users,
    can_view_all_dashboards: actor.isSystem || Boolean(dashAccess.canViewAll),
    allowed_dashboard_ids: actor.isSystem
      ? []
      : (dashAccess.dashboardIds || []).map(Number),
    column_options: PRESET_COLUMN_OPTIONS,
  };
}

function mapRuleRow(row, userDetailsMap, actor = null) {
  const userIds = (row.user_ids || []).map(Number);
  const dashboardIds = (row.dashboard_ids || []).map(Number);
  const allowedValues = Array.isArray(row.allowed_values)
    ? row.allowed_values
    : [];
  const createdById = Number(row.created_by);
  const updatedById = row.updated_by ? Number(row.updated_by) : null;
  const canManage = actor
    ? Boolean(actor.isSystem || createdById === Number(actor.actorUserId))
    : true;

  return {
    id: Number(row.id),
    rule_name: row.rule_name,
    description: row.description || "",
    column_name: row.column_name,
    operator: row.operator || "IN",
    allowed_values: allowedValues,
    user_ids: userIds,
    users: userIds.map((uid) => userDetailsMap.get(uid)).filter(Boolean),
    dashboard_ids: dashboardIds,
    apply_all_dashboards: Boolean(row.apply_all_dashboards),
    is_active: Boolean(row.is_active),
    can_manage: canManage,
    created_by: createdById,
    created_by_info: userDetailsMap.get(createdById) || null,
    updated_by: updatedById,
    updated_by_info: updatedById ? userDetailsMap.get(updatedById) || null : null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

async function listDataPermissions(actorUserId) {
  const actor = await getHighAdminActor(actorUserId);

  const queryText = actor.isSystem
    ? `SELECT * FROM data_permissions ORDER BY id DESC`
    : `SELECT * FROM data_permissions WHERE created_by = $1 ORDER BY id DESC`;

  const params = actor.isSystem ? [] : [actor.actorUserId];
  const { rows } = await rolePool.query(queryText, params);

  const allUserIds = new Set();
  rows.forEach((r) => {
    (r.user_ids || []).forEach((uid) => allUserIds.add(Number(uid)));
    if (r.created_by) allUserIds.add(Number(r.created_by));
    if (r.updated_by) allUserIds.add(Number(r.updated_by));
  });

  const userDetailsMap = await fetchUsersDetailsByIds(Array.from(allUserIds));
  const rules = rows.map((row) => mapRuleRow(row, userDetailsMap, actor));

  return {
    rules,
    is_system: actor.isSystem,
    is_admin_ami: actor.isAdminAmi,
    actor_role: actor.actorRole,
    total: rules.length,
  };
}

async function validateRuleInput(actor, rawPayload = {}, excludeRuleId = null) {
  const ruleName = String(rawPayload.rule_name ?? rawPayload.ruleName ?? "").trim();
  const description = String(rawPayload.description ?? "").trim() || null;
  const columnName = String(
    rawPayload.column_name ?? rawPayload.columnName ?? "",
  ).trim();
  const operator = String(rawPayload.operator || "IN")
    .trim()
    .toUpperCase();
  const allowedValues = normalizeAllowedValues(
    rawPayload.allowed_values ?? rawPayload.allowedValues,
  );
  const userIds = parsePositiveIntArray(
    rawPayload.user_ids ?? rawPayload.userIds,
  );
  const applyAllDashboards = Boolean(
    rawPayload.apply_all_dashboards ?? rawPayload.applyAllDashboards ?? false,
  );
  const dashboardIds = applyAllDashboards
    ? []
    : parsePositiveIntArray(
        rawPayload.dashboard_ids ?? rawPayload.dashboardIds,
      );
  const isActive =
    rawPayload.is_active !== undefined
      ? Boolean(rawPayload.is_active)
      : rawPayload.isActive !== undefined
        ? Boolean(rawPayload.isActive)
        : true;

  const fieldErrors = {};

  if (!ruleName) {
    fieldErrors.rule_name = "Tên phân quyền không được để trống";
  } else if (ruleName.length > 150) {
    fieldErrors.rule_name = "Tên phân quyền tối đa 150 ký tự";
  }

  if (!columnName) {
    fieldErrors.column_name = "Vui lòng chọn hoặc nhập tên cột dữ liệu";
  } else if (!COLUMN_NAME_REGEX.test(columnName)) {
    fieldErrors.column_name = "Tên cột không hợp lệ (tối đa 100 ký tự)";
  }

  if (!ALLOWED_OPERATORS.includes(operator)) {
    fieldErrors.operator = "Toán tử chỉ hỗ trợ IN hoặc NOT IN";
  }

  if (allowedValues.length === 0) {
    fieldErrors.allowed_values = "Vui lòng nhập ít nhất 1 giá trị dữ liệu";
  }

  if (userIds.length === 0) {
    fieldErrors.user_ids = "Vui lòng chọn ít nhất 1 người dùng áp dụng";
  }

  if (!actor.isSystem && applyAllDashboards) {
    fieldErrors.dashboard_ids =
      "Chỉ Admin AMI mới có quyền áp dụng cho tất cả Dashboard";
  }

  if (!applyAllDashboards && dashboardIds.length === 0) {
    fieldErrors.dashboard_ids = "Vui lòng chọn ít nhất 1 Dashboard áp dụng";
  }

  if (Object.keys(fieldErrors).length > 0) {
    throw createHttpError(400, "Dữ liệu phân quyền không hợp lệ", fieldErrors);
  }

  // Kiểm tra trùng tên phân quyền
  const dupRes = await rolePool.query(
    `
      SELECT id FROM data_permissions
      WHERE LOWER(rule_name) = LOWER($1)
        AND ($2::bigint IS NULL OR id <> $2::bigint)
      LIMIT 1
    `,
    [ruleName, excludeRuleId],
  );
  if (dupRes.rows.length > 0) {
    throw createHttpError(409, "Tên phân quyền đã tồn tại", {
      rule_name: "Tên phân quyền này đã được sử dụng",
    });
  }

  // Kiểm tra phạm vi user_ids và dashboard_ids theo quyền của actor
  const { rows: targetRoleRows } = await rolePool.query(
    `
      SELECT ugr.superset_user_id, ugr.assigned_by, r.role_code
      FROM user_global_roles ugr
      JOIN roles r ON r.id = ugr.role_id
      WHERE ugr.superset_user_id = ANY($1::bigint[])
    `,
    [userIds],
  );
  const userSummaryMap = summarizeUserRoles(targetRoleRows);
  const invalidUsers = userIds.filter((uid) => !userSummaryMap.has(uid));
  if (invalidUsers.length > 0) {
    throw createHttpError(
      400,
      "Một số user được chọn không tồn tại trong hệ thống phân quyền",
      { user_ids: `User ID không hợp lệ: ${invalidUsers.join(", ")}` },
    );
  }

  if (actor.isSystem) {
    const forbiddenPeerOrSelfUsers = userIds.filter((uid) => {
      const info = userSummaryMap.get(uid);
      return uid === actor.actorUserId || !info || info.maxRank >= actor.actorRank;
    });
    if (forbiddenPeerOrSelfUsers.length > 0) {
      throw createHttpError(
        403,
        "Admin AMI không thể áp dụng phân quyền dữ liệu cho chính mình hoặc các Admin AMI cùng cấp",
        {
          user_ids: `Không thể áp dụng cho chính bạn hoặc Admin AMI cùng cấp (User ID: ${forbiddenPeerOrSelfUsers.join(", ")})`,
        },
      );
    }
  } else {
    const unauthorizedUsers = userIds.filter((uid) => {
      const info = userSummaryMap.get(uid);
      return (
        uid === actor.actorUserId ||
        !info ||
        !info.assignedBySet.has(actor.actorUserId) ||
        info.maxRank >= actor.actorRank
      );
    });
    if (unauthorizedUsers.length > 0) {
      throw createHttpError(
        403,
        "Super Admin chỉ được gán những người dùng do chính bạn tạo ra và có cấp bậc hệ thống thấp hơn bạn",
        {
          user_ids: `Không có quyền gán User ID: ${unauthorizedUsers.join(", ")}`,
        },
      );
    }

    const dashAccess = await roleService.getUserAccessibleDashboards(
      actor.actorUserId,
    );

    const allowedDashSet = new Set(
      (dashAccess.dashboardIds || []).map(Number),
    );
    const unauthorizedDashboards = dashboardIds.filter(
      (did) => !allowedDashSet.has(did),
    );
    if (unauthorizedDashboards.length > 0) {
      throw createHttpError(
        403,
        "Bạn chỉ được gán các Dashboard do mình quản lý hoặc được xem",
        {
          dashboard_ids: `Không có quyền gán Dashboard ID: ${unauthorizedDashboards.join(", ")}`,
        },
      );
    }
  }

  return {
    rule_name: ruleName,
    description,
    column_name: columnName,
    operator,
    allowed_values: allowedValues,
    user_ids: userIds,
    dashboard_ids: dashboardIds,
    apply_all_dashboards: applyAllDashboards,
    is_active: isActive,
  };
}

async function getExistingRuleForActor(actor, ruleId) {
  const id = Number(ruleId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw createHttpError(400, "ID phân quyền không hợp lệ");
  }

  const { rows } = await rolePool.query(
    `SELECT * FROM data_permissions WHERE id = $1 LIMIT 1`,
    [id],
  );

  if (!rows[0]) {
    throw createHttpError(404, "Không tìm thấy phân quyền dữ liệu");
  }

  const rule = rows[0];
  if (!actor.isSystem && Number(rule.created_by) !== actor.actorUserId) {
    throw createHttpError(
      403,
      "Bạn chỉ được phép chỉnh sửa hoặc xóa phân quyền dữ liệu do bạn tạo",
    );
  }

  return rule;
}

async function createDataPermission(actorUserId, rawPayload) {
  const actor = await getHighAdminActor(actorUserId);
  const clean = await validateRuleInput(actor, rawPayload);

  const { rows } = await rolePool.query(
    `
      INSERT INTO data_permissions (
        rule_name,
        description,
        column_name,
        operator,
        allowed_values,
        user_ids,
        dashboard_ids,
        apply_all_dashboards,
        is_active,
        created_by,
        updated_by
      )
      VALUES ($1, $2, $3, $4, $5::jsonb, $6::bigint[], $7::bigint[], $8, $9, $10, $10)
      RETURNING *
    `,
    [
      clean.rule_name,
      clean.description,
      clean.column_name,
      clean.operator,
      JSON.stringify(clean.allowed_values),
      clean.user_ids,
      clean.dashboard_ids,
      clean.apply_all_dashboards,
      clean.is_active,
      actor.actorUserId,
    ],
  );

  const created = rows[0];
  const userDetailsMap = await fetchUsersDetailsByIds([
    ...clean.user_ids,
    actor.actorUserId,
  ]);

  await logAudit({
    userId: actor.actorUserId,
    action: AUDIT_ACTIONS.DATA_PERMISSION_CREATE,
    targetType: "DATA_PERMISSION",
    targetId: created.id,
    description: `Tạo phân quyền dữ liệu "${clean.rule_name}" (cột ${clean.column_name})`,
    metadata: clean,
  });

  return {
    message: "Tạo phân quyền dữ liệu thành công",
    rule: mapRuleRow(created, userDetailsMap, actor),
  };
}

async function updateDataPermission(actorUserId, ruleId, rawPayload) {
  const actor = await getHighAdminActor(actorUserId);
  const existing = await getExistingRuleForActor(actor, ruleId);
  const clean = await validateRuleInput(actor, rawPayload, existing.id);

  const { rows } = await rolePool.query(
    `
      UPDATE data_permissions
      SET
        rule_name = $1,
        description = $2,
        column_name = $3,
        operator = $4,
        allowed_values = $5::jsonb,
        user_ids = $6::bigint[],
        dashboard_ids = $7::bigint[],
        apply_all_dashboards = $8,
        is_active = $9,
        updated_by = $10,
        updated_at = NOW()
      WHERE id = $11
      RETURNING *
    `,
    [
      clean.rule_name,
      clean.description,
      clean.column_name,
      clean.operator,
      JSON.stringify(clean.allowed_values),
      clean.user_ids,
      clean.dashboard_ids,
      clean.apply_all_dashboards,
      clean.is_active,
      actor.actorUserId,
      existing.id,
    ],
  );

  const updated = rows[0];
  const userDetailsMap = await fetchUsersDetailsByIds([
    ...clean.user_ids,
    updated.created_by,
    actor.actorUserId,
  ]);

  await logAudit({
    userId: actor.actorUserId,
    action: AUDIT_ACTIONS.DATA_PERMISSION_UPDATE,
    targetType: "DATA_PERMISSION",
    targetId: updated.id,
    description: `Cập nhật phân quyền dữ liệu "${clean.rule_name}"`,
    metadata: clean,
  });

  return {
    message: "Cập nhật phân quyền dữ liệu thành công",
    rule: mapRuleRow(updated, userDetailsMap, actor),
  };
}

async function toggleDataPermission(actorUserId, ruleId, nextActive) {
  const actor = await getHighAdminActor(actorUserId);
  const existing = await getExistingRuleForActor(actor, ruleId);
  const resolvedActive =
    nextActive === undefined || nextActive === null
      ? !Boolean(existing.is_active)
      : Boolean(nextActive);

  const { rows } = await rolePool.query(
    `
      UPDATE data_permissions
      SET is_active = $1, updated_by = $2, updated_at = NOW()
      WHERE id = $3
      RETURNING *
    `,
    [resolvedActive, actor.actorUserId, existing.id],
  );

  const updated = rows[0];
  const userDetailsMap = await fetchUsersDetailsByIds([
    ...(updated.user_ids || []),
    updated.created_by,
    actor.actorUserId,
  ]);

  await logAudit({
    userId: actor.actorUserId,
    action: AUDIT_ACTIONS.DATA_PERMISSION_TOGGLE,
    targetType: "DATA_PERMISSION",
    targetId: updated.id,
    description: `${resolvedActive ? "Kích hoạt" : "Tạm tắt"} phân quyền dữ liệu "${updated.rule_name}"`,
    metadata: { is_active: resolvedActive },
  });

  return {
    message: resolvedActive
      ? "Đã kích hoạt phân quyền dữ liệu"
      : "Đã tạm tắt phân quyền dữ liệu",
    rule: mapRuleRow(updated, userDetailsMap, actor),
  };
}

async function deleteDataPermission(actorUserId, ruleId) {
  const actor = await getHighAdminActor(actorUserId);
  const existing = await getExistingRuleForActor(actor, ruleId);

  await rolePool.query(`DELETE FROM data_permissions WHERE id = $1`, [
    existing.id,
  ]);

  await logAudit({
    userId: actor.actorUserId,
    action: AUDIT_ACTIONS.DATA_PERMISSION_DELETE,
    targetType: "DATA_PERMISSION",
    targetId: existing.id,
    description: `Xóa phân quyền dữ liệu "${existing.rule_name}"`,
    metadata: {
      rule_name: existing.rule_name,
      column_name: existing.column_name,
    },
  });

  return {
    message: "Đã xóa phân quyền dữ liệu thành công",
    deleted_id: Number(existing.id),
  };
}

/**
 * Lấy danh sách phân quyền dữ liệu đang bật áp dụng cho user đang đăng nhập.
 * Dùng để chèn điều kiện filter vào truy vấn chart theo user (và dashboardId nếu truyền).
 */
async function getUserActiveDataPermissions(userId, dashboardId = null) {
  const uid = Number(userId);
  if (!Number.isSafeInteger(uid) || uid <= 0) {
    throw createHttpError(400, "userId không hợp lệ");
  }

  const dashId =
    dashboardId !== null && dashboardId !== undefined && dashboardId !== ""
      ? Number(dashboardId)
      : null;

  const { rows } = await rolePool.query(
    `
      SELECT
        id,
        rule_name,
        column_name,
        operator,
        allowed_values,
        dashboard_ids,
        apply_all_dashboards
      FROM data_permissions
      WHERE is_active = true
        AND $1::bigint = ANY(user_ids)
        AND (
          $2::bigint IS NULL
          OR apply_all_dashboards = true
          OR $2::bigint = ANY(dashboard_ids)
        )
      ORDER BY id ASC
    `,
    [uid, dashId],
  );

  return {
    rules: rows.map((row) => ({
      id: Number(row.id),
      rule_name: row.rule_name,
      column_name: row.column_name,
      operator: row.operator === "NOT IN" ? "NOT IN" : "IN",
      allowed_values: Array.isArray(row.allowed_values)
        ? row.allowed_values
        : [],
      dashboard_ids: Array.isArray(row.dashboard_ids)
        ? row.dashboard_ids.map(Number)
        : [],
      apply_all_dashboards: Boolean(row.apply_all_dashboards),
    })),
  };
}

module.exports = {
  getMetadata,
  listDataPermissions,
  getUserActiveDataPermissions,
  createDataPermission,
  updateDataPermission,
  toggleDataPermission,
  deleteDataPermission,
};
