import axiosClient from "./axiosClient";
import { fetchCurrentUser } from "../hooks/useCurrentUser";

const apiRoute = import.meta.env.VITE_API_ROUTE;

const SLUG_TO_DASHBOARD_ID = {
  rating: 58,
  "world-cup-2026": 67,
  brand: 64,
  spot: 62,
  "vietnam-today": 80,
  survey: 75,
  local: 83,
};

const CACHE_TTL_MS = 30 * 1000;

let cachedUserKey = null;
let cachedRules = null;
let cachedAt = 0;
let inFlightUserKey = null;
let inFlightPromise = null;

export function clearMyDataPermissionsCache() {
  cachedUserKey = null;
  cachedRules = null;
  cachedAt = 0;
  inFlightUserKey = null;
  inFlightPromise = null;
}

export async function getMyActiveDataPermissions() {
  const currentUser = await fetchCurrentUser().catch(() => null);
  const meId =
    currentUser?.id ?? currentUser?.user_id ?? currentUser?.profile?.id;
  const userKey = meId ? String(meId) : "__session__";
  const now = Date.now();

  if (
    cachedUserKey === userKey &&
    Array.isArray(cachedRules) &&
    now - cachedAt < CACHE_TTL_MS
  ) {
    return cachedRules;
  }

  if (inFlightUserKey === userKey && inFlightPromise) {
    return inFlightPromise;
  }

  inFlightUserKey = userKey;
  inFlightPromise = axiosClient
    .get("/api/data-permissions/my-rules")
    .then((res) => {
      const rules = Array.isArray(res?.data?.rules) ? res.data.rules : [];
      cachedUserKey = userKey;
      cachedRules = rules;
      cachedAt = Date.now();
      return rules;
    })
    .catch((err) => {
      console.warn(
        "[DataPermission Filter Warning]",
        err?.response?.data?.message || err?.message,
      );
      return [];
    })
    .finally(() => {
      if (inFlightUserKey === userKey) {
        inFlightUserKey = null;
        inFlightPromise = null;
      }
    });

  return inFlightPromise;
}

export function resolveDashboardIdFromLocation(defaultDashboardId) {
  if (typeof window === "undefined") return defaultDashboardId;

  const pathname = String(window.location.pathname || "").toLowerCase();
  const segments = pathname.split("/").filter(Boolean);

  if (segments[0] === "dashboard" && segments[1]) {
    const asNum = Number(segments[1]);
    if (Number.isInteger(asNum) && asNum > 0) {
      return asNum;
    }
    if (SLUG_TO_DASHBOARD_ID[segments[1]]) {
      return SLUG_TO_DASHBOARD_ID[segments[1]];
    }
  }

  for (const [slug, id] of Object.entries(SLUG_TO_DASHBOARD_ID)) {
    if (segments[0] === slug) {
      return id;
    }
  }

  return defaultDashboardId;
}

export function buildDataPermissionFilters(rules, dashboardId) {
  if (!Array.isArray(rules) || rules.length === 0) return [];

  const targetDashId = Number(dashboardId);
  const grouped = new Map();

  rules.forEach((rule) => {
    const appliesToDashboard =
      Boolean(rule?.apply_all_dashboards) ||
      (Number.isInteger(targetDashId) &&
        targetDashId > 0 &&
        Array.isArray(rule?.dashboard_ids) &&
        rule.dashboard_ids.map(Number).includes(targetDashId));

    if (!appliesToDashboard) return;

    const col = String(rule?.column_name || "").trim();
    const op =
      String(rule?.operator || "IN")
        .trim()
        .toUpperCase() === "NOT IN"
        ? "NOT IN"
        : "IN";
    const values = Array.isArray(rule?.allowed_values)
      ? rule.allowed_values.map((v) => String(v ?? "").trim()).filter(Boolean)
      : [];

    if (!col || values.length === 0) return;

    const groupKey = `${col}::${op}`;
    if (!grouped.has(groupKey)) {
      grouped.set(groupKey, { col, op, values: new Set() });
    }
    const bucket = grouped.get(groupKey);
    values.forEach((v) => bucket.values.add(v));
  });

  return Array.from(grouped.values()).map((bucket) => ({
    col: bucket.col,
    op: bucket.op,
    val: Array.from(bucket.values),
  }));
}

export function injectDataPermissionFilters(payloadObj, permissionFilters) {
  const next = structuredClone(payloadObj);

  if (
    !Array.isArray(permissionFilters) ||
    permissionFilters.length === 0 ||
    !Array.isArray(next?.payload?.queries)
  ) {
    return next;
  }

  next.payload.queries = next.payload.queries.map((q) => ({
    ...q,
    filters: Array.isArray(q.filters)
      ? [...q.filters, ...permissionFilters]
      : [...permissionFilters],
  }));

  return next;
}

export function createPostChart(buildPayloadWithFilters, defaultDashboardId) {
  return async (
    basePayload,
    appliedFilters,
    disibledFilters = [],
    force = false,
  ) => {
    const builtPayload = appliedFilters
      ? buildPayloadWithFilters(basePayload, appliedFilters, disibledFilters)
      : basePayload;

    const myRules = await getMyActiveDataPermissions();
    const activeDashboardId =
      resolveDashboardIdFromLocation(defaultDashboardId);
    const permissionFilters = buildDataPermissionFilters(
      myRules,
      activeDashboardId,
    );
    const finalPayload = injectDataPermissionFilters(
      builtPayload,
      permissionFilters,
    );

    if (force && finalPayload?.payload) {
      finalPayload.payload.force = true;
      if (finalPayload.payload.form_data) {
        finalPayload.payload.form_data.force = true;
      }
    }

    try {
      const userId = sessionStorage.getItem("user_id");
      const requestBody = {
        ...finalPayload,
        user_id: userId,
      };
      return await axiosClient.post(apiRoute, requestBody);
    } catch {
      return { data: {} };
    }
  };
}
