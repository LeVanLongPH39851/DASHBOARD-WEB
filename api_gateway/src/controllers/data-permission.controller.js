const supersetService = require("../services/superset.service");
const cacheService = require("../services/cache.service");
const backendService = require("../services/backend.service");
const {
  DASHBOARD_ROUTES,
  MAPPED_DASHBOARD_IDS,
} = require("../config/dashboards");

function sendGatewayError(res, error, fallbackMessage, defaultStatus = 500) {
  if (res.headersSent) return res;

  const status =
    error.response?.status || error.statusCode || error.status || defaultStatus;
  const backendMessage =
    typeof error.response?.data === "object"
      ? error.response?.data?.message || error.response?.data?.error
      : null;
  const isGenericAxiosMessage = /^Request failed with status code \d+$/i.test(
    error.message || "",
  );
  const message =
    backendMessage ||
    (!isGenericAxiosMessage ? error.message : null) ||
    fallbackMessage;
  const fieldErrors = error.response?.data?.fieldErrors || error.fieldErrors;

  return res.status(status).json({
    status: "error",
    message,
    ...(fieldErrors ? { fieldErrors } : {}),
  });
}

async function fetchSupersetDashboardMap(sessionCookie) {
  try {
    const supersetDashboards =
      await supersetService.getDashboards(sessionCookie);
    return new Map(
      (supersetDashboards || []).map((item) => [Number(item.id), item]),
    );
  } catch (error) {
    console.warn(
      "[DataPermission Superset Dashboards Warning]",
      error.message,
    );
    return new Map();
  }
}

function buildEnrichedDashboards(dashboardIds, supersetMap) {
  const uniqueIds = Array.from(
    new Set(
      (dashboardIds || [])
        .map((id) => Number(id))
        .filter((id) => Number.isSafeInteger(id) && Boolean(DASHBOARD_ROUTES[id])),
    ),
  );

  return uniqueIds.map((id) => {
    const routeInfo = DASHBOARD_ROUTES[id];
    const supersetItem = supersetMap.get(id);
    return {
      id,
      dashboard_title:
        supersetItem?.dashboard_title ||
        routeInfo?.description ||
        routeInfo?.slug ||
        `Dashboard #${id}`,
      slug: routeInfo?.slug || "",
      path: routeInfo?.path || "",
      description: routeInfo?.description || "",
      updated_at: routeInfo?.updated_at || "",
    };
  });
}

async function invalidateDataPermissionCaches() {
  await cacheService.invalidateActions([
    "data_permissions_v2",
    "data_permission_metadata_v3",
    "data_permissions_my_rules",
  ]);
}

/**
 * GET /api/data-permissions/metadata
 * Trả về danh sách user & dashboard hợp lệ theo phạm vi vai trò:
 * - admin_ami: tất cả user cấp dưới (trừ chính mình & admin_ami cùng cấp) & tất cả dashboard hệ thống
 * - super_admin: user cấp dưới (dưới cấp hệ thống) do mình tạo ra & dashboard mình quản lý hoặc được xem
 */
async function getMetadataController(req, res) {
  try {
    const userId = req.user.profile.id;
    const sessionCookie = req.sessionCookie;
    const cacheKey = cacheService.buildKey("data_permission_metadata_v3", userId);

    const cached = await cacheService.getCache(cacheKey);
    if (cached) {
      return res.status(200).json(cached);
    }

    const metadata = await backendService.getDataPermissionMetadata(userId);
    const canViewAll = Boolean(metadata.can_view_all_dashboards);
    const allowedDashboardIds = canViewAll
      ? MAPPED_DASHBOARD_IDS
      : (metadata.allowed_dashboard_ids || [])
          .map(Number)
          .filter((id) => Boolean(DASHBOARD_ROUTES[id]));

    const supersetMap =
      allowedDashboardIds.length > 0
        ? await fetchSupersetDashboardMap(sessionCookie)
        : new Map();
    const dashboards = buildEnrichedDashboards(allowedDashboardIds, supersetMap);

    const responseData = {
      status: "success",
      is_system: Boolean(metadata.is_system),
      is_admin_ami: Boolean(metadata.is_admin_ami),
      actor_role: metadata.actor_role,
      can_view_all_dashboards: canViewAll,
      users: metadata.users || [],
      dashboards,
      column_options: metadata.column_options || [],
    };

    await cacheService.setCache(cacheKey, responseData);
    return res.status(200).json(responseData);
  } catch (error) {
    console.error("[DataPermission Metadata Error]", error.message);
    return sendGatewayError(
      res,
      error,
      "Không thể lấy dữ liệu khởi tạo phân quyền dữ liệu",
    );
  }
}

/**
 * GET /api/data-permissions
 */
async function listRulesController(req, res) {
  try {
    const userId = req.user.profile.id;
    const sessionCookie = req.sessionCookie;
    const cacheKey = cacheService.buildKey("data_permissions_v2", userId);

    const cached = await cacheService.getCache(cacheKey);
    if (cached) {
      return res.status(200).json(cached);
    }

    const result = await backendService.listDataPermissions(userId);
    const rules = Array.isArray(result.rules) ? result.rules : [];

    const neededDashboardIds = [];
    rules.forEach((rule) => {
      if (!rule.apply_all_dashboards && Array.isArray(rule.dashboard_ids)) {
        rule.dashboard_ids.forEach((id) => neededDashboardIds.push(Number(id)));
      }
    });

    const supersetMap =
      neededDashboardIds.length > 0
        ? await fetchSupersetDashboardMap(sessionCookie)
        : new Map();

    const enrichedRules = rules.map((rule) => ({
      ...rule,
      dashboards: rule.apply_all_dashboards
        ? []
        : buildEnrichedDashboards(rule.dashboard_ids || [], supersetMap),
    }));

    const responseData = {
      status: "success",
      is_system: Boolean(result.is_system),
      is_admin_ami: Boolean(result.is_admin_ami),
      actor_role: result.actor_role,
      total: enrichedRules.length,
      rules: enrichedRules,
    };

    await cacheService.setCache(cacheKey, responseData);
    return res.status(200).json(responseData);
  } catch (error) {
    console.error("[DataPermission List Error]", error.message);
    return sendGatewayError(
      res,
      error,
      "Không thể lấy danh sách phân quyền dữ liệu",
    );
  }
}

/**
 * POST /api/data-permissions
 */
async function createRuleController(req, res) {
  try {
    const userId = req.user.profile.id;
    const result = await backendService.createDataPermission({
      ...(req.body || {}),
      actorUserId: userId,
    });

    await invalidateDataPermissionCaches();
    return res.status(201).json(result);
  } catch (error) {
    console.error("[DataPermission Create Error]", error.message);
    return sendGatewayError(
      res,
      error,
      "Không thể tạo phân quyền dữ liệu mới",
    );
  }
}

/**
 * PUT /api/data-permissions/:id
 */
async function updateRuleController(req, res) {
  try {
    const userId = req.user.profile.id;
    const ruleId = req.params.id;
    const result = await backendService.updateDataPermission(ruleId, {
      ...(req.body || {}),
      actorUserId: userId,
    });

    await invalidateDataPermissionCaches();
    return res.status(200).json(result);
  } catch (error) {
    console.error("[DataPermission Update Error]", error.message);
    return sendGatewayError(
      res,
      error,
      "Không thể cập nhật phân quyền dữ liệu",
    );
  }
}

/**
 * PATCH /api/data-permissions/:id/toggle
 */
async function toggleRuleController(req, res) {
  try {
    const userId = req.user.profile.id;
    const ruleId = req.params.id;
    const result = await backendService.toggleDataPermission(ruleId, {
      ...(req.body || {}),
      actorUserId: userId,
    });

    await invalidateDataPermissionCaches();
    return res.status(200).json(result);
  } catch (error) {
    console.error("[DataPermission Toggle Error]", error.message);
    return sendGatewayError(
      res,
      error,
      "Không thể thay đổi trạng thái phân quyền dữ liệu",
    );
  }
}

/**
 * DELETE /api/data-permissions/:id
 */
async function deleteRuleController(req, res) {
  try {
    const userId = req.user.profile.id;
    const ruleId = req.params.id;
    const result = await backendService.deleteDataPermission(ruleId, userId);

    await invalidateDataPermissionCaches();
    return res.status(200).json(result);
  } catch (error) {
    console.error("[DataPermission Delete Error]", error.message);
    return sendGatewayError(res, error, "Không thể xóa phân quyền dữ liệu");
  }
}

/**
 * GET /api/data-permissions/my-rules
 * Trả về các quy tắc phân quyền dữ liệu đang bật áp dụng cho user hiện tại
 */
async function getMyRulesController(req, res) {
  try {
    const userId = req.user.profile.id;
    const rawDashId = req.query?.dashboardId;
    const dashboardId =
      rawDashId !== undefined && rawDashId !== null && rawDashId !== ""
        ? Number(rawDashId)
        : null;
    const validDashId =
      Number.isSafeInteger(dashboardId) && dashboardId > 0
        ? dashboardId
        : null;

    const cacheKey = cacheService.buildKey(
      "data_permissions_my_rules",
      userId,
      validDashId || "all",
    );
    const cached = await cacheService.getCache(cacheKey);
    if (cached) {
      return res.status(200).json(cached);
    }

    const result = await backendService.getMyDataPermissions(
      userId,
      validDashId,
    );
    const responseData = {
      status: "success",
      rules: Array.isArray(result?.rules) ? result.rules : [],
    };

    await cacheService.setCache(cacheKey, responseData);
    return res.status(200).json(responseData);
  } catch (error) {
    console.error("[DataPermission My Rules Error]", error.message);
    return sendGatewayError(
      res,
      error,
      "Không thể lấy phân quyền dữ liệu của tài khoản",
    );
  }
}

module.exports = {
  getMetadataController,
  listRulesController,
  getMyRulesController,
  createRuleController,
  updateRuleController,
  toggleRuleController,
  deleteRuleController,
};
