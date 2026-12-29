const dataPermissionService = require("../services/data-permission.service");

function parsePositiveInt(value) {
  if (value === undefined || value === null || value === "") return null;
  const num = Number(value);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

function handleControllerError(err, res, defaultMsg) {
  console.error("[DataPermission Controller Error]", err.message);

  if (err.code === "23505") {
    return res.status(409).json({
      status: "error",
      message: "Tên phân quyền dữ liệu đã tồn tại",
      fieldErrors: { rule_name: "Tên phân quyền này đã được sử dụng" },
    });
  }

  const status = err.status || err.statusCode || 500;
  return res.status(status).json({
    status: "error",
    message: err.message || defaultMsg || "Lỗi xử lý tại máy chủ Backend",
    fieldErrors: err.fieldErrors || undefined,
  });
}

function extractActorId(req) {
  return parsePositiveInt(
    req.body?.actorUserId ??
      req.query?.actorUserId ??
      req.body?.userId ??
      req.query?.userId,
  );
}

async function getMetadata(req, res) {
  const actorUserId = extractActorId(req);
  if (!actorUserId) {
    return res.status(400).json({
      status: "error",
      message: "actorUserId phải là số nguyên dương hợp lệ",
    });
  }

  try {
    const result = await dataPermissionService.getMetadata(actorUserId);
    return res.status(200).json({
      status: "success",
      ...result,
    });
  } catch (error) {
    return handleControllerError(
      error,
      res,
      "Không thể lấy thông tin cấu hình phân quyền dữ liệu",
    );
  }
}

async function listRules(req, res) {
  const actorUserId = extractActorId(req);
  if (!actorUserId) {
    return res.status(400).json({
      status: "error",
      message: "actorUserId phải là số nguyên dương hợp lệ",
    });
  }

  try {
    const result = await dataPermissionService.listDataPermissions(actorUserId);
    return res.status(200).json({
      status: "success",
      ...result,
    });
  } catch (error) {
    return handleControllerError(
      error,
      res,
      "Không thể lấy danh sách phân quyền dữ liệu",
    );
  }
}

async function createRule(req, res) {
  const actorUserId = extractActorId(req);
  if (!actorUserId) {
    return res.status(400).json({
      status: "error",
      message: "actorUserId phải là số nguyên dương hợp lệ",
    });
  }

  try {
    const result = await dataPermissionService.createDataPermission(
      actorUserId,
      req.body,
    );
    return res.status(201).json({
      status: "success",
      ...result,
    });
  } catch (error) {
    return handleControllerError(
      error,
      res,
      "Không thể tạo phân quyền dữ liệu",
    );
  }
}

async function updateRule(req, res) {
  const actorUserId = extractActorId(req);
  const ruleId = parsePositiveInt(req.params?.id ?? req.body?.id);

  if (!actorUserId || !ruleId) {
    return res.status(400).json({
      status: "error",
      message: "actorUserId và id phải là số nguyên dương hợp lệ",
    });
  }

  try {
    const result = await dataPermissionService.updateDataPermission(
      actorUserId,
      ruleId,
      req.body,
    );
    return res.status(200).json({
      status: "success",
      ...result,
    });
  } catch (error) {
    return handleControllerError(
      error,
      res,
      "Không thể cập nhật phân quyền dữ liệu",
    );
  }
}

async function toggleRule(req, res) {
  const actorUserId = extractActorId(req);
  const ruleId = parsePositiveInt(req.params?.id ?? req.body?.id);

  if (!actorUserId || !ruleId) {
    return res.status(400).json({
      status: "error",
      message: "actorUserId và id phải là số nguyên dương hợp lệ",
    });
  }

  try {
    const nextActive = req.body?.is_active ?? req.body?.isActive;
    const result = await dataPermissionService.toggleDataPermission(
      actorUserId,
      ruleId,
      nextActive,
    );
    return res.status(200).json({
      status: "success",
      ...result,
    });
  } catch (error) {
    return handleControllerError(
      error,
      res,
      "Không thể thay đổi trạng thái phân quyền dữ liệu",
    );
  }
}

async function deleteRule(req, res) {
  const actorUserId = extractActorId(req);
  const ruleId = parsePositiveInt(
    req.params?.id ?? req.body?.id ?? req.query?.id,
  );

  if (!actorUserId || !ruleId) {
    return res.status(400).json({
      status: "error",
      message: "actorUserId và id phải là số nguyên dương hợp lệ",
    });
  }

  try {
    const result = await dataPermissionService.deleteDataPermission(
      actorUserId,
      ruleId,
    );
    return res.status(200).json({
      status: "success",
      ...result,
    });
  } catch (error) {
    return handleControllerError(
      error,
      res,
      "Không thể xóa phân quyền dữ liệu",
    );
  }
}

async function getMyRules(req, res) {
  const userId = extractActorId(req);
  if (!userId) {
    return res.status(400).json({
      status: "error",
      message: "userId phải là số nguyên dương hợp lệ",
    });
  }

  const dashboardId = parsePositiveInt(req.query?.dashboardId);

  try {
    const result = await dataPermissionService.getUserActiveDataPermissions(
      userId,
      dashboardId,
    );
    return res.status(200).json({
      status: "success",
      ...result,
    });
  } catch (error) {
    return handleControllerError(
      error,
      res,
      "Không thể lấy phân quyền dữ liệu áp dụng cho tài khoản",
    );
  }
}

module.exports = {
  getMetadata,
  listRules,
  getMyRules,
  createRule,
  updateRule,
  toggleRule,
  deleteRule,
};
