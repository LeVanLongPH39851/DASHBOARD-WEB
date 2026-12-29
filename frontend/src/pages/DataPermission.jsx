import React, { useCallback, useEffect, useMemo, useState } from "react";
import Header from "../components/layouts/headers/Header";
import Footer from "../components/layouts/footers/Footer";
import Loading from "../components/commons/Loading";
import { DashboardFilterProvider } from "../context/DashboardFilterContext";
import useCurrentUser from "../hooks/useCurrentUser";
import {
  createDataPermission,
  deleteDataPermission,
  getDataPermissionMetadata,
  getDataPermissions,
  toggleDataPermission,
  updateDataPermission,
} from "../services/authService";
import { clearMyDataPermissionsCache } from "../api/postChartWithPermissions";

const ROLE_BADGE_MAP = {
  admin_ami: {
    label: "Admin AMI",
    cls: "bg-[#20A7C9]/15 text-[#20A7C9] dark:text-[#5bd6d8] border-[#20A7C9]/30",
  },
  super_admin: {
    label: "Super Admin",
    cls: "bg-[#7367f0]/15 text-[#7367f0] dark:text-[#a59ff8] border-[#7367f0]/30",
  },
  group_admin: {
    label: "Group Admin",
    cls: "bg-background-ave-reach-percent dark:bg-[#f2994a]/20 text-color-ave-reach-percent dark:text-[#f6b26b] border-[#f2994a]/30",
  },
  group_member: {
    label: "Member",
    cls: "bg-background-succes-type-1 dark:bg-background-succes-type-1-dark text-color-succes-type-1 dark:text-color-succes-type-1-dark border-[#0cb7a9]/30",
  },
};

function getRoleBadge(roleCode) {
  const key = String(roleCode || "").toLowerCase();
  return (
    ROLE_BADGE_MAP[key] || {
      label: roleCode || "User",
      cls: "bg-background-black-4 dark:bg-background-white-8 text-color-black-70 dark:text-color-white-80 border-border-black-10 dark:border-background-white-15",
    }
  );
}

function formatDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

function getRuleInitials(ruleName) {
  const words = String(ruleName || "PQ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0] || ""}${words[1][0] || ""}`.toUpperCase();
  }
  return String(ruleName || "PQ")
    .slice(0, 2)
    .toUpperCase();
}

function getUserInitials(user) {
  const name = user?.full_name || user?.username || "U";
  const parts = String(name).trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] || ""}${parts[parts.length - 1][0] || ""}`.toUpperCase();
  }
  return String(name).slice(0, 2).toUpperCase();
}

function parseValuesFromText(rawText) {
  return String(rawText || "")
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

const EMPTY_FORM = {
  rule_name: "",
  description: "",
  column_name: "",
  operator: "IN",
  allowed_values: [],
  user_ids: [],
  dashboard_ids: [],
  apply_all_dashboards: false,
  is_active: true,
};

const DataPermissionContent = () => {
  const { user } = useCurrentUser();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [rules, setRules] = useState([]);
  const [metadata, setMetadata] = useState({
    is_system: false,
    is_admin_ami: false,
    actor_role: "",
    can_view_all_dashboards: false,
    users: [],
    dashboards: [],
  });
  const [loadError, setLoadError] = useState("");
  const [toast, setToast] = useState(null);

  // Bộ lọc hiển thị
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // all | active | inactive
  const [operatorFilter, setOperatorFilter] = useState("all"); // all | IN | NOT IN
  const [dashboardFilter, setDashboardFilter] = useState("all"); // all | __all_dashboards__ | <id>

  // Modal Chi tiết
  const [detailRule, setDetailRule] = useState(null);

  // Modal Tạo / Sửa
  const [formOpen, setFormOpen] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [valueInput, setValueInput] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [dashboardSearch, setDashboardSearch] = useState("");
  const [formErrors, setFormErrors] = useState({});
  const [formSubmitError, setFormSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Toggle status đang xử lý
  const [togglingId, setTogglingId] = useState(null);

  // Modal Xóa
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const showToast = useCallback((type, message) => {
    setToast({ type, message, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const fetchAllData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setLoadError("");

    try {
      const [metaRes, listRes] = await Promise.all([
        getDataPermissionMetadata(),
        getDataPermissions(),
      ]);

      setMetadata({
        is_system: Boolean(metaRes?.is_system),
        is_admin_ami: Boolean(metaRes?.is_admin_ami),
        actor_role: metaRes?.actor_role || listRes?.actor_role || "",
        can_view_all_dashboards: Boolean(metaRes?.can_view_all_dashboards),
        users: Array.isArray(metaRes?.users) ? metaRes.users : [],
        dashboards: Array.isArray(metaRes?.dashboards)
          ? metaRes.dashboards
          : [],
      });

      setRules(Array.isArray(listRes?.rules) ? listRes.rules : []);
    } catch (error) {
      const msg =
        error?.response?.data?.message ||
        error?.message ||
        "Không thể tải danh sách phân quyền dữ liệu";
      setLoadError(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAllData(false);
  }, [fetchAllData]);

  const isSystemScope = Boolean(metadata.is_system || metadata.is_admin_ami);

  // Thống kê KPI
  const kpiStats = useMemo(() => {
    const total = rules.length;
    const active = rules.filter((r) => Boolean(r.is_active)).length;
    const inactive = total - active;
    return { total, active, inactive };
  }, [rules]);

  // Lọc danh sách rule
  const filteredRules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return rules.filter((rule) => {
      if (statusFilter === "active" && !rule.is_active) return false;
      if (statusFilter === "inactive" && rule.is_active) return false;
      if (operatorFilter !== "all" && rule.operator !== operatorFilter) {
        return false;
      }

      if (dashboardFilter === "__all_dashboards__") {
        if (!rule.apply_all_dashboards) return false;
      } else if (dashboardFilter !== "all") {
        const dashId = Number(dashboardFilter);
        const matchDash =
          rule.apply_all_dashboards ||
          (Array.isArray(rule.dashboard_ids) &&
            rule.dashboard_ids.map(Number).includes(dashId));
        if (!matchDash) return false;
      }

      if (!q) return true;

      const valuesMatch = (rule.allowed_values || []).some((val) =>
        String(val).toLowerCase().includes(q),
      );
      const usersMatch = (rule.users || []).some(
        (u) =>
          String(u.full_name || "")
            .toLowerCase()
            .includes(q) ||
          String(u.username || "")
            .toLowerCase()
            .includes(q) ||
          String(u.email || "")
            .toLowerCase()
            .includes(q),
      );
      const dashboardsMatch = (rule.dashboards || []).some(
        (d) =>
          String(d.dashboard_title || "")
            .toLowerCase()
            .includes(q) ||
          String(d.description || "")
            .toLowerCase()
            .includes(q),
      );

      return (
        String(rule.rule_name || "")
          .toLowerCase()
          .includes(q) ||
        String(rule.description || "")
          .toLowerCase()
          .includes(q) ||
        String(rule.column_name || "")
          .toLowerCase()
          .includes(q) ||
        valuesMatch ||
        usersMatch ||
        dashboardsMatch
      );
    });
  }, [rules, searchQuery, statusFilter, operatorFilter, dashboardFilter]);

  const hasActiveFilter =
    Boolean(searchQuery.trim()) ||
    statusFilter !== "all" ||
    operatorFilter !== "all" ||
    dashboardFilter !== "all";

  const clearAllFilters = () => {
    setSearchQuery("");
    setStatusFilter("all");
    setOperatorFilter("all");
    setDashboardFilter("all");
  };

  // Lọc user & dashboard bên trong Modal Tạo / Sửa
  // (Phòng vệ thêm ở UI: admin_ami loại trừ admin_ami; super_admin loại trừ admin_ami và super_admin cùng cấp)
  const assignableModalUsers = useMemo(() => {
    const list = metadata.users || [];
    if (isSystemScope) {
      return list.filter(
        (u) => String(u.role_code || "").toLowerCase() !== "admin_ami",
      );
    }
    return list.filter((u) => {
      const code = String(u.role_code || "").toLowerCase();
      return code !== "admin_ami" && code !== "super_admin";
    });
  }, [metadata.users, isSystemScope]);

  const filteredModalUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return assignableModalUsers;
    return assignableModalUsers.filter(
      (u) =>
        String(u.full_name || "")
          .toLowerCase()
          .includes(q) ||
        String(u.username || "")
          .toLowerCase()
          .includes(q) ||
        String(u.email || "")
          .toLowerCase()
          .includes(q) ||
        String(u.role_code || "")
          .toLowerCase()
          .includes(q),
    );
  }, [assignableModalUsers, userSearch]);

  const filteredModalDashboards = useMemo(() => {
    const q = dashboardSearch.trim().toLowerCase();
    const list = metadata.dashboards || [];
    if (!q) return list;
    return list.filter(
      (d) =>
        String(d.dashboard_title || "")
          .toLowerCase()
          .includes(q) ||
        String(d.description || "")
          .toLowerCase()
          .includes(q) ||
        String(d.slug || "")
          .toLowerCase()
          .includes(q),
    );
  }, [metadata.dashboards, dashboardSearch]);

  // Mở Modal Tạo mới
  const openCreateModal = () => {
    setEditingRule(null);
    setFormData({
      ...EMPTY_FORM,
      apply_all_dashboards: false,
    });
    setValueInput("");
    setUserSearch("");
    setDashboardSearch("");
    setFormErrors({});
    setFormSubmitError("");
    setFormOpen(true);
  };

  // Mở Modal Sửa
  const openEditModal = (rule) => {
    setEditingRule(rule);
    setFormData({
      rule_name: rule.rule_name || "",
      description: rule.description || "",
      column_name: rule.column_name || "",
      operator: rule.operator === "NOT IN" ? "NOT IN" : "IN",
      allowed_values: Array.isArray(rule.allowed_values)
        ? [...rule.allowed_values]
        : [],
      user_ids: Array.isArray(rule.user_ids) ? rule.user_ids.map(Number) : [],
      dashboard_ids: Array.isArray(rule.dashboard_ids)
        ? rule.dashboard_ids.map(Number)
        : [],
      apply_all_dashboards: isSystemScope
        ? Boolean(rule.apply_all_dashboards)
        : false,
      is_active: Boolean(rule.is_active),
    });
    setValueInput("");
    setUserSearch("");
    setDashboardSearch("");
    setFormErrors({});
    setFormSubmitError("");
    setFormOpen(true);
  };

  const closeFormModal = () => {
    if (submitting) return;
    setFormOpen(false);
    setEditingRule(null);
    setFormErrors({});
    setFormSubmitError("");
  };

  // Thêm giá trị vào allowed_values
  const appendAllowedValues = (items) => {
    const incoming = Array.isArray(items) ? items : parseValuesFromText(items);
    if (incoming.length === 0) return;

    setFormData((prev) => {
      const existingSet = new Set(prev.allowed_values);
      const next = [...prev.allowed_values];
      incoming.forEach((item) => {
        const clean = String(item || "").trim();
        if (clean && !existingSet.has(clean)) {
          existingSet.add(clean);
          next.push(clean);
        }
      });
      return { ...prev, allowed_values: next };
    });

    setFormErrors((prev) => {
      if (!prev.allowed_values) return prev;
      const copy = { ...prev };
      delete copy.allowed_values;
      return copy;
    });
  };

  const handleAddValueInput = () => {
    if (!valueInput.trim()) return;
    appendAllowedValues(parseValuesFromText(valueInput));
    setValueInput("");
  };

  const handleValueKeyDown = (e) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      handleAddValueInput();
    }
  };

  const handleRemoveValue = (valToRemove) => {
    setFormData((prev) => ({
      ...prev,
      allowed_values: prev.allowed_values.filter((v) => v !== valToRemove),
    }));
  };

  const toggleUserSelection = (uid) => {
    const numId = Number(uid);
    setFormData((prev) => {
      const exists = prev.user_ids.includes(numId);
      return {
        ...prev,
        user_ids: exists
          ? prev.user_ids.filter((id) => id !== numId)
          : [...prev.user_ids, numId],
      };
    });
    setFormErrors((prev) => {
      if (!prev.user_ids) return prev;
      const copy = { ...prev };
      delete copy.user_ids;
      return copy;
    });
  };

  const toggleAllFilteredUsers = (selectAll) => {
    const targetIds = filteredModalUsers.map((u) => Number(u.id));
    setFormData((prev) => {
      if (selectAll) {
        return {
          ...prev,
          user_ids: Array.from(new Set([...prev.user_ids, ...targetIds])),
        };
      }
      const removeSet = new Set(targetIds);
      return {
        ...prev,
        user_ids: prev.user_ids.filter((id) => !removeSet.has(id)),
      };
    });
    setFormErrors((prev) => {
      if (!prev.user_ids) return prev;
      const copy = { ...prev };
      delete copy.user_ids;
      return copy;
    });
  };

  const toggleDashboardSelection = (dashId) => {
    const numId = Number(dashId);
    setFormData((prev) => {
      const exists = prev.dashboard_ids.includes(numId);
      return {
        ...prev,
        dashboard_ids: exists
          ? prev.dashboard_ids.filter((id) => id !== numId)
          : [...prev.dashboard_ids, numId],
      };
    });
    setFormErrors((prev) => {
      if (!prev.dashboard_ids) return prev;
      const copy = { ...prev };
      delete copy.dashboard_ids;
      return copy;
    });
  };

  const toggleAllFilteredDashboards = (selectAll) => {
    const targetIds = filteredModalDashboards.map((d) => Number(d.id));
    setFormData((prev) => {
      if (selectAll) {
        return {
          ...prev,
          dashboard_ids: Array.from(
            new Set([...prev.dashboard_ids, ...targetIds]),
          ),
        };
      }
      const removeSet = new Set(targetIds);
      return {
        ...prev,
        dashboard_ids: prev.dashboard_ids.filter((id) => !removeSet.has(id)),
      };
    });
    setFormErrors((prev) => {
      if (!prev.dashboard_ids) return prev;
      const copy = { ...prev };
      delete copy.dashboard_ids;
      return copy;
    });
  };

  // Validate form trước khi submit
  const validateForm = (payloadValues) => {
    const errs = {};
    if (!payloadValues.rule_name.trim()) {
      errs.rule_name = "Vui lòng nhập tên phân quyền";
    }
    if (!payloadValues.column_name.trim()) {
      errs.column_name = "Vui lòng chọn hoặc nhập tên cột";
    } else if (
      !/^[A-Za-z0-9_.\s/-]{1,100}$/.test(payloadValues.column_name.trim())
    ) {
      errs.column_name =
        "Tên cột chỉ gồm chữ, số, _, ., -, / (tối đa 100 ký tự)";
    }
    if (payloadValues.allowed_values.length === 0) {
      errs.allowed_values = "Vui lòng thêm ít nhất 1 giá trị dữ liệu";
    }
    if (payloadValues.user_ids.length === 0) {
      errs.user_ids = "Vui lòng chọn ít nhất 1 user áp dụng";
    }
    if (
      !payloadValues.apply_all_dashboards &&
      payloadValues.dashboard_ids.length === 0
    ) {
      errs.dashboard_ids = "Vui lòng chọn ít nhất 1 dashboard áp dụng";
    }
    return errs;
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    if (submitting) return;

    // Gộp luôn text còn sót trong ô nhập giá trị nếu user chưa bấm Enter/Thêm
    const pendingValues = parseValuesFromText(valueInput);
    const mergedValues = Array.from(
      new Set([...formData.allowed_values, ...pendingValues]),
    );

    const payload = {
      rule_name: formData.rule_name.trim(),
      description: formData.description.trim(),
      column_name: formData.column_name.trim(),
      operator: formData.operator === "NOT IN" ? "NOT IN" : "IN",
      allowed_values: mergedValues,
      user_ids: formData.user_ids.map(Number),
      dashboard_ids: formData.apply_all_dashboards
        ? []
        : formData.dashboard_ids.map(Number),
      apply_all_dashboards: isSystemScope
        ? Boolean(formData.apply_all_dashboards)
        : false,
      is_active: Boolean(formData.is_active),
    };

    const clientErrs = validateForm(payload);
    if (Object.keys(clientErrs).length > 0) {
      setFormErrors(clientErrs);
      setFormSubmitError(
        "Vui lòng kiểm tra lại các trường thông tin bên dưới.",
      );
      return;
    }

    setSubmitting(true);
    setFormErrors({});
    setFormSubmitError("");

    try {
      if (editingRule) {
        await updateDataPermission(editingRule.id, payload);
        showToast(
          "success",
          `Đã cập nhật phân quyền "${payload.rule_name}" thành công.`,
        );
      } else {
        await createDataPermission(payload);
        showToast(
          "success",
          `Đã tạo phân quyền "${payload.rule_name}" thành công.`,
        );
      }
      setFormOpen(false);
      setEditingRule(null);
      setValueInput("");
      clearMyDataPermissionsCache();
      await fetchAllData(true);
    } catch (error) {
      const apiErrs = error?.response?.data?.fieldErrors;
      const msg =
        error?.response?.data?.message ||
        error?.message ||
        "Không thể lưu phân quyền dữ liệu";
      if (apiErrs && typeof apiErrs === "object") {
        setFormErrors(apiErrs);
      }
      setFormSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Bật / Tắt nhanh trạng thái rule
  const handleToggleRule = async (rule) => {
    if (togglingId) return;
    const nextActive = !rule.is_active;
    setTogglingId(rule.id);

    try {
      await toggleDataPermission(rule.id, nextActive);
      clearMyDataPermissionsCache();
      setRules((prev) =>
        prev.map((item) =>
          item.id === rule.id ? { ...item, is_active: nextActive } : item,
        ),
      );
      if (detailRule?.id === rule.id) {
        setDetailRule((prev) =>
          prev ? { ...prev, is_active: nextActive } : prev,
        );
      }
      showToast(
        "success",
        nextActive
          ? `Đã bật quy tắc "${rule.rule_name}".`
          : `Đã tạm tắt quy tắc "${rule.rule_name}".`,
      );
    } catch (error) {
      const msg =
        error?.response?.data?.message ||
        error?.message ||
        "Không thể thay đổi trạng thái quy tắc";
      showToast("error", msg);
    } finally {
      setTogglingId(null);
    }
  };

  // Xóa rule
  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);

    try {
      await deleteDataPermission(deleteTarget.id);
      const removedName = deleteTarget.rule_name;
      setDeleteTarget(null);
      if (detailRule?.id === deleteTarget.id) {
        setDetailRule(null);
      }
      showToast("success", `Đã xóa phân quyền "${removedName}".`);
      clearMyDataPermissionsCache();
      await fetchAllData(true);
    } catch (error) {
      const msg =
        error?.response?.data?.message ||
        error?.message ||
        "Không thể xóa phân quyền dữ liệu";
      showToast("error", msg);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col font-family-be-vietnam-pro bg-background-dashboard dark:bg-background-dashboard-dark transition-all duration-300">
      <Header username={user?.username} />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-20 max-md:top-13 right-6 max-lg:right-4 max-md:right-3 z-50 animate-pop-in duration-300 max-w-md max-md:max-w-[calc(100vw-24px)]">
          <div
            className={`flex items-center gap-3 px-4 py-3 rounded-2xl shadow-xl backdrop-blur-md border text-xs max-md:text-[11px] font-semibold ${
              toast.type === "error"
                ? "bg-gradient-to-r from-[#eb5757]/95 to-[#f87171]/95 text-white border-white/20"
                : "bg-gradient-to-r from-[#20A7C9]/95 to-[#2fc4c6]/95 text-white border-white/20"
            }`}
          >
            <svg
              className="w-4 h-4 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              viewBox="0 0 24 24"
            >
              {toast.type === "error" ? (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              ) : (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M5 13l4 4L19 7"
                />
              )}
            </svg>
            <span className="flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-xs opacity-80 hover:opacity-100 px-1 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 w-full max-w-[1600px] mx-auto px-8 max-lg:px-6 max-md:px-4 py-6 max-lg:py-4.5 max-md:py-3">
        <div className="space-y-5 max-lg:space-y-4 max-md:space-y-3">
            {/* Executive Header & KPI Bar */}
            <section className="shine-auto animate-fade-up relative overflow-hidden rounded-2xl bg-background-light dark:bg-background-chart-dark border border-border-black-10 dark:border-background-white-15 p-6 max-lg:p-4.5 max-md:p-3.5 shadow-component">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#20A7C9] via-[#7367f0] to-[#0cb7a9] animate-gradient-shift" />

              <div className="flex flex-row max-md:flex-col items-center max-md:items-start justify-between gap-4 max-lg:gap-3 max-md:gap-2.5 pb-5 max-lg:pb-3.5 mb-5 max-lg:mb-3.5 border-b border-border-black-10 dark:border-background-white-15">
                <div className="flex items-center gap-4 max-lg:gap-3">
                  <div className="relative w-12 h-12 max-lg:w-10 max-lg:h-10 rounded-2xl p-[2px] overflow-hidden shrink-0 shadow-sm">
                    <div className="pointer-events-none absolute -inset-1/2 bg-[conic-gradient(from_0deg,#20A7C9,#7367f0,#f2994a,#2fc4c6,#20A7C9)] animate-spin-slow opacity-90" />
                    <div className="relative w-full h-full rounded-[14px] bg-gradient-to-br from-[#20A7C9] to-[#7367f0] text-white flex items-center justify-center">
                      <svg
                        className="w-6 h-6 max-lg:w-5 max-lg:h-5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        viewBox="0 0 24 24"
                      >
                        <ellipse cx="12" cy="5" rx="8" ry="3" />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5"
                        />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M4 11v6c0 1.66 3.58 3 8 3 .73 0 1.44-.04 2.11-.11M18 15l2 2 4-4"
                        />
                      </svg>
                    </div>
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2 max-lg:gap-1.5">
                      <h1 className="text-2xl max-lg:text-xl max-md:text-lg font-bold text-color-black-100 dark:text-color-white-90 tracking-tight">
                        Phân quyền dữ liệu
                      </h1>
                      <span
                        style={{ animationDelay: "100ms" }}
                        className="animate-pop-in inline-flex items-center gap-1.5 px-2.5 max-lg:px-2 py-0.5 rounded-full text-[11px] max-lg:text-[10px] font-semibold bg-background-ave-reach dark:bg-[#21b8b8]/20 text-color-ave-reach dark:text-[#5bd6d8] border border-[#21b8b8]/30"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0cb7a9] animate-pulse" />
                        {isSystemScope
                          ? "Admin AMI · Toàn hệ thống"
                          : "Super Admin · Theo phạm vi quản lý"}
                      </span>
                    </div>
                    <p className="text-xs max-lg:text-[11px] text-color-black-50 dark:text-color-white-50 mt-0.5">
                      {isSystemScope
                        ? "Xem và thêm, sửa, xóa toàn bộ phân quyền dữ liệu trên hệ thống (áp dụng cho user cấp dưới, trừ chính bạn và Admin AMI cùng cấp)."
                        : "Chỉ xem và thêm, sửa, xóa các phân quyền dữ liệu do chính bạn tạo (áp dụng cho user bạn tạo và dashboard bạn quản lý/được xem)."}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 max-lg:gap-2 self-auto max-md:self-start shrink-0">
                  <button
                    type="button"
                    onClick={() => fetchAllData(true)}
                    disabled={refreshing}
                    className="group/refresh inline-flex items-center gap-1.5 px-3.5 max-lg:px-2.5 py-2 max-lg:py-1.5 rounded-xl border border-border-black-10 dark:border-background-white-15 bg-background-dashboard dark:bg-background-white-8 hover:border-color-neotam hover:-translate-y-0.5 text-color-black-70 dark:text-color-white-80 text-xs max-lg:text-[11px] font-semibold transition-all duration-200 cursor-pointer disabled:opacity-60"
                    title="Làm mới dữ liệu"
                  >
                    <svg
                      className={`w-3.5 h-3.5 transition-transform duration-500 group-hover/refresh:rotate-180 ${refreshing ? "animate-spin text-[#20A7C9]" : ""}`}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 0 0 4.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 0 1-15.357-2m15.357 2H15"
                      />
                    </svg>
                    <span>Làm mới</span>
                  </button>

                  <button
                    type="button"
                    onClick={openCreateModal}
                    disabled={loading}
                    className="shine relative overflow-hidden inline-flex items-center gap-1.5 px-4 max-lg:px-3 py-2 max-lg:py-1.5 rounded-xl bg-gradient-to-r from-[#20A7C9] to-[#2fc4c6] text-white text-xs max-lg:text-[11px] font-bold shadow-xs hover:opacity-95 hover:-translate-y-0.5 disabled:opacity-60 transition-all duration-200 cursor-pointer"
                  >
                    <svg
                      className="w-4 h-4 max-lg:w-3.5 max-lg:h-3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M12 4.5v15m7.5-7.5h-15"
                      />
                    </svg>
                    <span>Tạo phân quyền mới</span>
                  </button>
                </div>
              </div>

              {/* 3 KPI Stat Cards */}
              <div className="grid grid-cols-3 max-md:grid-cols-1 gap-3.5 max-lg:gap-2.5 max-md:gap-1.5">
                <div
                  style={{ animationDelay: "80ms" }}
                  className="animate-fade-up flex items-center justify-between p-3.5 max-lg:p-2.5 max-md:p-2 rounded-xl max-lg:rounded-lg bg-background-dashboard dark:bg-background-white-8 border border-border-black-10 dark:border-background-white-15 hover:border-[#20A7C9]/40 hover:-translate-y-1 hover:shadow-md transition-all duration-300"
                >
                  <div>
                    <p className="text-[11px] max-lg:text-[10px] max-md:text-[9.5px] font-semibold text-color-black-50 dark:text-color-white-50 uppercase tracking-wider">
                      Tổng quy tắc
                    </p>
                    <p className="text-xl max-lg:text-lg max-md:text-base font-extrabold text-color-black-100 dark:text-color-white-90 mt-0.5">
                      {kpiStats.total}
                    </p>
                  </div>
                  <div className="w-9 h-9 max-lg:w-8 max-lg:h-8 max-md:w-7 max-md:h-7 rounded-xl max-lg:rounded-lg bg-background-ave-reach dark:bg-[#21b8b8]/20 text-color-ave-reach dark:text-[#5bd6d8] flex items-center justify-center shrink-0">
                    <svg
                      className="w-4.5 h-4.5 max-lg:w-4 max-lg:h-4 max-md:w-3.5 max-md:h-3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M4 6h16M4 12h16M4 18h10"
                      />
                    </svg>
                  </div>
                </div>

                <div
                  style={{ animationDelay: "140ms" }}
                  className="animate-fade-up flex items-center justify-between p-3.5 max-lg:p-2.5 max-md:p-2 rounded-xl max-lg:rounded-lg bg-background-dashboard dark:bg-background-white-8 border border-border-black-10 dark:border-background-white-15 hover:border-[#0cb7a9]/40 hover:-translate-y-1 hover:shadow-md transition-all duration-300"
                >
                  <div>
                    <p className="text-[11px] max-lg:text-[10px] max-md:text-[9.5px] font-semibold text-color-black-50 dark:text-color-white-50 uppercase tracking-wider">
                      Đang bật
                    </p>
                    <p className="text-xl max-lg:text-lg max-md:text-base font-extrabold text-color-neotam dark:text-[#5bd6d8] mt-0.5">
                      {kpiStats.active}
                    </p>
                  </div>
                  <div className="w-9 h-9 max-lg:w-8 max-lg:h-8 max-md:w-7 max-md:h-7 rounded-xl max-lg:rounded-lg bg-background-succes-type-1 dark:bg-background-succes-type-1-dark text-color-succes-type-1 dark:text-color-succes-type-1-dark flex items-center justify-center shrink-0">
                    <svg
                      className="w-4.5 h-4.5 max-lg:w-4 max-lg:h-4 max-md:w-3.5 max-md:h-3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                  </div>
                </div>

                <div
                  style={{ animationDelay: "200ms" }}
                  className="animate-fade-up flex items-center justify-between p-3.5 max-lg:p-2.5 max-md:p-2 rounded-xl max-lg:rounded-lg bg-background-dashboard dark:bg-background-white-8 border border-border-black-10 dark:border-background-white-15 hover:border-[#eb5757]/40 hover:-translate-y-1 hover:shadow-md transition-all duration-300"
                >
                  <div>
                    <p className="text-[11px] max-lg:text-[10px] max-md:text-[9.5px] font-semibold text-color-black-50 dark:text-color-white-50 uppercase tracking-wider">
                      Đang tạm tắt
                    </p>
                    <p className="text-xl max-lg:text-lg max-md:text-base font-extrabold text-color-rating dark:text-[#f87171] mt-0.5">
                      {kpiStats.inactive}
                    </p>
                  </div>
                  <div className="w-9 h-9 max-lg:w-8 max-lg:h-8 max-md:w-7 max-md:h-7 rounded-xl max-lg:rounded-lg bg-background-rating dark:bg-[#eb5757]/20 text-color-rating dark:text-[#f87171] flex items-center justify-center shrink-0">
                    <svg
                      className="w-4.5 h-4.5 max-lg:w-4 max-lg:h-4 max-md:w-3.5 max-md:h-3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M10 9v6m4-6v6m7-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0z"
                      />
                    </svg>
                  </div>
                </div>
              </div>
            </section>

            {/* Filter & Search Command Bar */}
            <section
              style={{ animationDelay: "120ms" }}
              className="animate-fade-up flex flex-row max-md:flex-col items-center max-md:items-stretch justify-between gap-3 max-lg:gap-2.5 max-md:gap-2 p-4 max-lg:p-3 max-md:p-2.5 rounded-2xl bg-background-light dark:bg-background-chart-dark border border-border-black-10 dark:border-background-white-15 shadow-component"
            >
              <div className="relative flex-1 max-w-md max-md:max-w-none">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 max-lg:pl-3 max-md:pl-2.5 pointer-events-none text-color-black-50 dark:text-color-white-50">
                  <svg
                    className="w-4 h-4 max-lg:w-3.5 max-lg:h-3 max-md:w-3 max-md:h-3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm tên quy tắc, cột, giá trị (VTV2...), user, dashboard..."
                  className="w-full pl-9 max-lg:pl-8 max-md:pl-7 pr-8 max-lg:pr-7 max-md:pr-6 py-2 max-lg:py-1.5 max-md:py-1 rounded-xl text-sm max-lg:text-xs max-md:text-[11px] bg-background-search dark:bg-background-white-8 border border-border-black-10 dark:border-background-white-15 text-color-black-100 dark:text-color-white-90 placeholder:text-color-black-50 dark:placeholder:text-color-white-50 focus:outline-none focus:border-color-neotam transition"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 max-lg:pr-2.5 text-color-black-50 hover:text-color-black-100 dark:text-color-white-50 dark:hover:text-color-white-90 cursor-pointer text-xs"
                  >
                    ✕
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 max-lg:gap-1.5 max-md:gap-1.5">
                <select
                  value={dashboardFilter}
                  onChange={(e) => setDashboardFilter(e.target.value)}
                  className="max-w-[220px] max-md:max-w-none max-md:flex-1 px-3 max-lg:px-2.5 max-md:px-2 py-1.5 max-lg:py-1 max-md:py-1 rounded-xl text-xs max-lg:text-[11px] max-md:text-[10px] font-semibold bg-background-search dark:bg-background-white-8 border border-border-black-10 dark:border-background-white-15 text-color-black-70 dark:text-color-white-80 focus:outline-none focus:border-color-neotam cursor-pointer"
                >
                  <option
                    value="all"
                    className="bg-background-light dark:bg-background-dark text-color-black-100 dark:text-color-white-90"
                  >
                    Tất cả Dashboard
                  </option>
                  {isSystemScope && (
                    <option
                      value="__all_dashboards__"
                      className="bg-background-light dark:bg-background-dark text-color-black-100 dark:text-color-white-90"
                    >
                      Áp dụng toàn bộ Dashboard
                    </option>
                  )}
                  {metadata.dashboards.map((dash) => (
                    <option
                      key={dash.id}
                      value={String(dash.id)}
                      className="bg-background-light dark:bg-background-dark text-color-black-100 dark:text-color-white-90"
                    >
                      {dash.dashboard_title}
                    </option>
                  ))}
                </select>

                <select
                  value={operatorFilter}
                  onChange={(e) => setOperatorFilter(e.target.value)}
                  className="px-3 max-lg:px-2.5 max-md:px-2 py-1.5 max-lg:py-1 max-md:py-1 rounded-xl text-xs max-lg:text-[11px] max-md:text-[10px] font-semibold bg-background-search dark:bg-background-white-8 border border-border-black-10 dark:border-background-white-15 text-color-black-70 dark:text-color-white-80 focus:outline-none focus:border-color-neotam cursor-pointer"
                >
                  <option
                    value="all"
                    className="bg-background-light dark:bg-background-dark text-color-black-100 dark:text-color-white-90"
                  >
                    Mọi điều kiện
                  </option>
                  <option
                    value="IN"
                    className="bg-background-light dark:bg-background-dark text-color-black-100 dark:text-color-white-90"
                  >
                    IN (Cho phép)
                  </option>
                  <option
                    value="NOT IN"
                    className="bg-background-light dark:bg-background-dark text-color-black-100 dark:text-color-white-90"
                  >
                    NOT IN (Loại trừ)
                  </option>
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 max-lg:px-2.5 max-md:px-2 py-1.5 max-lg:py-1 max-md:py-1 rounded-xl text-xs max-lg:text-[11px] max-md:text-[10px] font-semibold bg-background-search dark:bg-background-white-8 border border-border-black-10 dark:border-background-white-15 text-color-black-70 dark:text-color-white-80 focus:outline-none focus:border-color-neotam cursor-pointer"
                >
                  <option
                    value="all"
                    className="bg-background-light dark:bg-background-dark text-color-black-100 dark:text-color-white-90"
                  >
                    Mọi trạng thái
                  </option>
                  <option
                    value="active"
                    className="bg-background-light dark:bg-background-dark text-color-black-100 dark:text-color-white-90"
                  >
                    Đang bật
                  </option>
                  <option
                    value="inactive"
                    className="bg-background-light dark:bg-background-dark text-color-black-100 dark:text-color-white-90"
                  >
                    Tạm tắt
                  </option>
                </select>

                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="px-3 max-lg:px-2.5 max-md:px-2 py-1.5 max-lg:py-1 max-md:py-1 rounded-xl text-xs max-lg:text-[11px] max-md:text-[10px] font-semibold text-color-error hover:bg-color-error/10 transition cursor-pointer"
                  >
                    Đặt lại
                  </button>
                )}
              </div>
            </section>

            {/* Error Banner */}
            {loadError && (
              <div className="p-4 max-lg:p-3 max-md:p-2.5 rounded-2xl max-lg:rounded-xl bg-background-rating dark:bg-[#eb5757]/15 border border-[#eb5757]/30 text-color-rating dark:text-[#f87171] text-xs max-lg:text-[11px] max-md:text-[10px] flex items-center justify-between gap-3">
                <span className="font-semibold">{loadError}</span>
                <button
                  type="button"
                  onClick={() => fetchAllData(false)}
                  className="text-xs max-lg:text-[11px] font-bold underline hover:no-underline shrink-0 cursor-pointer"
                >
                  Thử lại
                </button>
              </div>
            )}

            {/* Data Permissions Directory Table (giống Users.jsx, đầy đủ 3 màn & Dark Mode) */}
            <section
              style={{ animationDelay: "180ms" }}
              className="animate-fade-up rounded-2xl max-lg:rounded-xl max-md:rounded-lg bg-background-light dark:bg-background-chart-dark border border-border-black-10 dark:border-background-white-15 shadow-component overflow-hidden"
            >
              {loading ? (
                <div className="p-6 max-lg:p-4 max-md:p-3 flex flex-col items-center justify-center overflow-hidden">
                  <Loading height="360px" />
                </div>
              ) : filteredRules.length === 0 ? (
                <div className="py-16 max-md:py-10 flex flex-col items-center justify-center text-center px-4 animate-fade-up">
                  <div className="w-14 h-14 max-md:w-12 max-md:h-12 rounded-2xl bg-background-ave-reach dark:bg-[#21b8b8]/20 text-color-ave-reach dark:text-[#5bd6d8] flex items-center justify-center mb-3 animate-float-slow">
                    <svg
                      className="w-7 h-7 max-md:w-6 max-md:h-6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      viewBox="0 0 24 24"
                    >
                      <ellipse cx="12" cy="5" rx="8" ry="3" />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6"
                      />
                    </svg>
                  </div>
                  <h3 className="text-sm max-md:text-xs font-bold text-color-black-100 dark:text-color-white-90">
                    {hasActiveFilter
                      ? "Không tìm thấy quy tắc phù hợp với bộ lọc"
                      : "Chưa có phân quyền dữ liệu nào"}
                  </h3>
                  <p className="text-xs max-md:text-[11px] text-color-black-50 dark:text-color-white-50 mt-1 max-w-md mx-auto">
                    {hasActiveFilter
                      ? "Thử thay đổi từ khóa tìm kiếm hoặc đặt lại bộ lọc để xem toàn bộ danh sách."
                      : "Nhấn nút “Tạo phân quyền mới” để cấu hình cột dữ liệu, giá trị được xem, danh sách user và dashboard áp dụng."}
                  </p>
                  <div className="mt-3 flex items-center justify-center gap-2.5">
                    {hasActiveFilter ? (
                      <button
                        type="button"
                        onClick={clearAllFilters}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-color-neotam dark:text-[#5bd6d8] bg-background-ave-reach dark:bg-[#21b8b8]/15 cursor-pointer"
                      >
                        Xóa bộ lọc
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={openCreateModal}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#20A7C9] to-[#2fc4c6] cursor-pointer"
                      >
                        + Tạo phân quyền mới
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto divTable">
                  <table className="w-full text-left text-xs max-lg:text-[11px] max-md:text-[10px] text-nowrap">
                    <thead className="bg-background-dashboard dark:bg-background-white-8/50 text-color-black-50 dark:text-color-white-50 uppercase tracking-wider border-b border-border-black-10 dark:border-background-white-15">
                      <tr>
                        <th
                          scope="col"
                          className="px-5 max-lg:px-3.5 max-md:px-2.5 py-3.5 max-lg:py-2.5 max-md:py-2 font-bold"
                        >
                          Tên phân quyền
                        </th>
                        <th
                          scope="col"
                          className="px-4 max-lg:px-3 max-md:px-2 py-3.5 max-lg:py-2.5 max-md:py-2 font-bold"
                        >
                          Cột &amp; Giá trị
                        </th>
                        <th
                          scope="col"
                          className="px-4 max-lg:px-3 max-md:px-2 py-3.5 max-lg:py-2.5 max-md:py-2 font-bold"
                        >
                          Dashboard áp dụng
                        </th>
                        <th
                          scope="col"
                          className="px-4 max-lg:px-3 max-md:px-2 py-3.5 max-lg:py-2.5 max-md:py-2 font-bold"
                        >
                          User áp dụng
                        </th>
                        <th
                          scope="col"
                          className="px-4 max-lg:px-3 max-md:px-2 py-3.5 max-lg:py-2.5 max-md:py-2 font-bold"
                        >
                          Trạng thái
                        </th>
                        <th
                          scope="col"
                          className="px-4 max-lg:px-3 max-md:px-2 py-3.5 max-lg:py-2.5 max-md:py-2 font-bold"
                        >
                          Khởi tạo
                        </th>
                        <th
                          scope="col"
                          className="px-5 max-lg:px-3.5 max-md:px-2.5 py-3.5 max-lg:py-2.5 max-md:py-2 font-bold text-right"
                        >
                          Thao tác
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-black-10/70 dark:divide-background-white-8">
                      {filteredRules.map((rule, idx) => {
                        const values = rule.allowed_values || [];
                        const dashboards = rule.dashboards || [];
                        const users = rule.users || [];
                        const userTotal = rule.user_ids?.length || users.length;
                        const isToggling = togglingId === rule.id;
                        const canManageRule = rule.can_manage !== false;
                        const initials = getRuleInitials(rule.rule_name);

                        return (
                          <tr
                            key={rule.id}
                            style={{
                              animationDelay: `${Math.min(idx * 35 + 220, 680)}ms`,
                            }}
                            className="animate-fade-up group/row hover:bg-background-dashboard/80 dark:hover:bg-background-white-8/50 transition-colors"
                          >
                            {/* Tên phân quyền (giống cột Tài khoản của Users.jsx) */}
                            <td className="px-5 max-lg:px-3.5 max-md:px-2.5 py-3.5 max-lg:py-2.5 max-md:py-2">
                              <button
                                type="button"
                                onClick={() => setDetailRule(rule)}
                                className="flex items-center gap-3 max-lg:gap-2.5 max-md:gap-2 text-left cursor-pointer"
                              >
                                <div className="relative shrink-0">
                                  <div className="w-9 h-9 max-lg:w-8.5 max-lg:h-8.5 max-md:w-7.5 max-md:h-7.5 rounded-xl max-lg:rounded-lg max-md:rounded-md flex items-center justify-center font-bold text-xs max-md:text-[10px] bg-gradient-to-br from-[#20A7C9] to-[#7367f0] text-white transition-transform duration-200 group-hover/row:scale-105">
                                    {initials}
                                  </div>
                                  <span
                                    className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 max-md:w-2 max-md:h-2 rounded-full border-2 border-background-light dark:border-background-chart-dark ${
                                      rule.is_active
                                        ? "bg-[#0cb7a9] animate-pulse"
                                        : "bg-color-error"
                                    }`}
                                  />
                                </div>
                                <div className="min-w-0 max-w-[230px] max-lg:max-w-[180px] max-md:max-w-[140px]">
                                  <div className="font-bold text-color-black-100 dark:text-color-white-90 text-sm max-lg:text-[13px] max-md:text-xs truncate group-hover/row:text-color-neotam dark:group-hover/row:text-[#5bd6d8] transition-colors">
                                    {rule.rule_name}
                                  </div>
                                  <p className="text-[11px] max-md:text-[10px] text-color-black-50 dark:text-color-white-50 truncate">
                                    {rule.description || `Quy tắc #${rule.id}`}
                                  </p>
                                </div>
                              </button>
                            </td>

                            {/* Cột & Giá trị */}
                            <td className="px-4 max-lg:px-3 max-md:px-2 py-3.5 max-lg:py-2.5 max-md:py-2">
                              <div className="flex items-center gap-1.5 max-md:gap-1 flex-wrap max-w-[280px] max-lg:max-w-[220px] max-md:max-w-[180px]">
                                <span className="inline-flex items-center px-2 max-md:px-1.5 py-0.5 rounded-md text-[10px] max-md:text-[9px] font-mono font-semibold bg-background-black-4 dark:bg-white/10 text-color-black-70 dark:text-color-white-80">
                                  {rule.column_name}
                                </span>
                                <span
                                  className={`inline-flex items-center px-2 max-md:px-1.5 py-0.5 rounded-md text-[10px] max-md:text-[9px] font-semibold ${
                                    rule.operator === "NOT IN"
                                      ? "bg-background-rating dark:bg-[#eb5757]/15 text-color-rating dark:text-[#f87171]"
                                      : "bg-background-succes-type-1 dark:bg-background-succes-type-1-dark text-color-succes-type-1 dark:text-color-succes-type-1-dark"
                                  }`}
                                >
                                  {rule.operator === "NOT IN"
                                    ? "NOT IN"
                                    : "IN"}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 flex-wrap mt-1 max-w-[280px] max-lg:max-w-[220px] max-md:max-w-[180px]">
                                {values.slice(0, 3).map((val) => (
                                  <span
                                    key={val}
                                    className="inline-flex items-center px-2 max-md:px-1.5 py-0.5 rounded-md text-[10px] max-md:text-[9px] font-semibold bg-[#20A7C9]/15 text-[#20A7C9] dark:text-[#5bd6d8]"
                                  >
                                    {val}
                                  </span>
                                ))}
                                {values.length > 3 && (
                                  <button
                                    type="button"
                                    onClick={() => setDetailRule(rule)}
                                    className="inline-flex items-center px-2 max-md:px-1.5 py-0.5 rounded-md text-[10px] max-md:text-[9px] font-semibold bg-background-black-4 dark:bg-background-white-8 text-color-black-50 dark:text-color-white-50 hover:text-color-neotam cursor-pointer"
                                  >
                                    +{values.length - 3}
                                  </button>
                                )}
                              </div>
                            </td>

                            {/* Dashboard áp dụng */}
                            <td className="px-4 max-lg:px-3 max-md:px-2 py-3.5 max-lg:py-2.5 max-md:py-2">
                              {rule.apply_all_dashboards ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 max-md:px-2 py-1 max-md:py-0.5 rounded-full text-[11px] max-md:text-[10px] font-semibold bg-[#7367f0]/15 text-[#7367f0] dark:text-[#a59ff8] border border-[#7367f0]/30">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#7367f0]" />
                                  Tất cả Dashboard
                                </span>
                              ) : (
                                <div className="flex items-center gap-1 flex-wrap max-w-[240px] max-lg:max-w-[190px] max-md:max-w-[160px]">
                                  {dashboards.slice(0, 2).map((dash) => (
                                    <span
                                      key={dash.id}
                                      className="inline-flex items-center px-2 max-md:px-1.5 py-0.5 rounded-md text-[10px] max-md:text-[9px] font-semibold bg-[#7367f0]/15 text-[#7367f0] dark:text-[#a59ff8] truncate max-w-[200px]"
                                    >
                                      {dash.dashboard_title}
                                    </span>
                                  ))}
                                  {dashboards.length > 2 && (
                                    <button
                                      type="button"
                                      onClick={() => setDetailRule(rule)}
                                      className="inline-flex items-center px-2 max-md:px-1.5 py-0.5 rounded-md text-[10px] max-md:text-[9px] font-semibold bg-background-black-4 dark:bg-background-white-8 text-color-black-50 dark:text-color-white-50 hover:text-color-neotam cursor-pointer"
                                    >
                                      +{dashboards.length - 2}
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>

                            {/* User áp dụng */}
                            <td className="px-4 max-lg:px-3 max-md:px-2 py-3.5 max-lg:py-2.5 max-md:py-2">
                              <button
                                type="button"
                                onClick={() => setDetailRule(rule)}
                                className="text-left group/users cursor-pointer"
                              >
                                <div className="flex items-center gap-1 flex-wrap">
                                  {users.slice(0, 2).map((u) => (
                                    <span
                                      key={u.id}
                                      className="inline-flex items-center px-2 max-md:px-1.5 py-0.5 rounded-full text-[11px] max-md:text-[10px] font-semibold bg-background-ave-reach dark:bg-[#21b8b8]/20 text-color-ave-reach dark:text-[#5bd6d8] border border-[#21b8b8]/30"
                                    >
                                      @{u.username || u.full_name}
                                    </span>
                                  ))}
                                  {userTotal > 2 && (
                                    <span className="inline-flex items-center px-2 max-md:px-1.5 py-0.5 rounded-full text-[10px] max-md:text-[9px] font-semibold bg-background-black-4 dark:bg-background-white-8 text-color-black-50 dark:text-color-white-50">
                                      +{userTotal - 2}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] max-md:text-[10px] text-color-black-50 dark:text-color-white-50 mt-0.5 group-hover/users:text-color-neotam">
                                  Tổng: {userTotal} tài khoản
                                </div>
                              </button>
                            </td>

                            {/* Trạng thái (pill bấm để bật/tắt nhanh, đồng bộ style Users.jsx) */}
                            <td className="px-4 max-lg:px-3 max-md:px-2 py-3.5 max-lg:py-2.5 max-md:py-2">
                              <button
                                type="button"
                                role="switch"
                                aria-checked={Boolean(rule.is_active)}
                                disabled={isToggling || !canManageRule}
                                onClick={() =>
                                  canManageRule && handleToggleRule(rule)
                                }
                                title={
                                  !canManageRule
                                    ? "Bạn không có quyền thay đổi quy tắc này"
                                    : rule.is_active
                                      ? "Nhấn để tạm tắt"
                                      : "Nhấn để kích hoạt"
                                }
                                className={`inline-flex items-center gap-1.5 px-2.5 max-md:px-2 py-0.5 rounded-full text-[11px] max-md:text-[10px] font-semibold transition ${
                                  canManageRule
                                    ? "hover:opacity-85 cursor-pointer"
                                    : "opacity-75 cursor-not-allowed"
                                } disabled:opacity-60 ${
                                  rule.is_active
                                    ? "bg-background-succes-type-1 dark:bg-background-succes-type-1-dark text-color-succes-type-1 dark:text-color-succes-type-1-dark"
                                    : "bg-background-rating dark:bg-[#eb5757]/15 text-color-rating dark:text-[#f87171]"
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    rule.is_active
                                      ? "bg-[#0cb7a9] animate-pulse"
                                      : "bg-color-rating"
                                  }`}
                                />
                                {isToggling
                                  ? "Đang lưu..."
                                  : rule.is_active
                                    ? "Đang bật"
                                    : "Tạm tắt"}
                              </button>
                            </td>

                            {/* Khởi tạo */}
                            <td className="px-4 max-lg:px-3 max-md:px-2 py-3.5 max-lg:py-2.5 max-md:py-2">
                              <div className="text-color-black-100 dark:text-color-white-90 font-semibold text-xs max-md:text-[11px]">
                                {rule.created_by_info?.full_name ||
                                  rule.created_by_info?.username ||
                                  `User #${rule.created_by}`}
                              </div>
                              <div className="text-[11px] max-md:text-[10px] text-color-black-50 dark:text-color-white-50 font-mono">
                                {formatDateTime(rule.created_at)}
                              </div>
                            </td>

                            {/* Thao tác (icon không viền đồng bộ Users.jsx) */}
                            <td className="px-5 max-lg:px-3.5 max-md:px-2.5 py-3.5 max-lg:py-2.5 max-md:py-2 text-right">
                              <div className="inline-flex items-center gap-1.5 max-md:gap-1">
                                <button
                                  type="button"
                                  onClick={() => setDetailRule(rule)}
                                  className="w-7 h-7 max-md:w-6.5 max-md:h-6.5 rounded-lg flex items-center justify-center text-color-ave-reach dark:text-[#5bd6d8] hover:bg-background-ave-reach dark:hover:bg-[#21b8b8]/20 transition cursor-pointer"
                                  title="Chi tiết"
                                >
                                  <svg
                                    className="w-4 h-4 max-md:w-3.5 max-md:h-3.5"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    viewBox="0 0 24 24"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                                    />
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                                    />
                                  </svg>
                                </button>

                                {canManageRule && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openEditModal(rule)}
                                      className="w-7 h-7 max-md:w-6.5 max-md:h-6.5 rounded-lg flex items-center justify-center text-color-rating-percent dark:text-[#a59ff8] hover:bg-background-rating-percent dark:hover:bg-[#7367f0]/20 transition cursor-pointer"
                                      title="Chỉnh sửa"
                                    >
                                      <svg
                                        className="w-4 h-4 max-md:w-3.5 max-md:h-3.5"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        viewBox="0 0 24 24"
                                      >
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                        />
                                      </svg>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => setDeleteTarget(rule)}
                                      className="w-7 h-7 max-md:w-6.5 max-md:h-6.5 rounded-lg flex items-center justify-center text-color-rating dark:text-[#f87171] hover:bg-background-rating dark:hover:bg-[#eb5757]/20 transition cursor-pointer"
                                      title="Xóa"
                                    >
                                      <svg
                                        className="w-4 h-4 max-md:w-3.5 max-md:h-3.5"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        viewBox="0 0 24 24"
                                      >
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                        />
                                      </svg>
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Table Footer (giống Users.jsx) */}
              <div className="px-5 max-lg:px-3.5 max-md:px-2.5 py-3 max-lg:py-2.5 max-md:py-2 bg-background-dashboard/70 dark:bg-background-chart-dark/70 border-t border-border-black-10 dark:border-background-white-15 flex items-center justify-between text-xs max-lg:text-[11px] max-md:text-[10px] text-color-black-50 dark:text-color-white-50">
                <span>
                  Hiển thị <strong>{filteredRules.length}</strong> /{" "}
                  <strong>{rules.length}</strong> phân quyền
                </span>
                <span className="font-medium">VTV Ratings</span>
              </div>
            </section>
        </div>
      </main>

      {/* Modal Chi tiết Rule */}
      {detailRule && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 max-lg:p-3 max-md:p-2"
          onClick={() => setDetailRule(null)}
        >
          <div
            className="animate-scale-in relative overflow-hidden w-full max-w-2xl max-lg:max-w-xl max-md:max-w-[96vw] max-h-[90vh] flex flex-col rounded-2xl max-lg:rounded-xl max-md:rounded-lg bg-background-light dark:bg-background-dark border border-border-black-10 dark:border-background-white-15 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-1 bg-gradient-to-r from-[#20A7C9] via-[#7367f0] to-[#0cb7a9]" />

            <div className="px-6 max-lg:px-4.5 max-md:px-3.5 py-4 max-lg:py-3 max-md:py-2.5 border-b border-border-black-10 dark:border-background-white-15 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 max-lg:gap-2.5 max-md:gap-2">
                <div className="w-10 h-10 max-lg:w-8.5 max-lg:h-8.5 max-md:w-7.5 max-md:h-7.5 rounded-xl max-lg:rounded-lg flex items-center justify-center font-bold text-xs max-md:text-[10px] bg-gradient-to-br from-[#20A7C9] to-[#7367f0] text-white shrink-0">
                  {getRuleInitials(detailRule.rule_name)}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base max-lg:text-sm max-md:text-xs font-bold text-color-black-100 dark:text-color-white-90">
                      {detailRule.rule_name}
                    </h2>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] max-md:text-[10px] font-semibold ${
                        detailRule.is_active
                          ? "bg-background-succes-type-1 dark:bg-background-succes-type-1-dark text-color-succes-type-1 dark:text-color-succes-type-1-dark"
                          : "bg-background-rating dark:bg-[#eb5757]/15 text-color-rating dark:text-[#f87171]"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          detailRule.is_active
                            ? "bg-[#0cb7a9] animate-pulse"
                            : "bg-color-rating"
                        }`}
                      />
                      {detailRule.is_active ? "Đang bật" : "Tạm tắt"}
                    </span>
                  </div>
                  {detailRule.description && (
                    <p className="text-xs max-lg:text-[11px] max-md:text-[10px] text-color-black-50 dark:text-color-white-50 mt-0.5">
                      {detailRule.description}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailRule(null)}
                className="w-7 h-7 max-lg:w-6 max-lg:h-6 rounded-lg flex items-center justify-center text-color-black-50 hover:text-color-black-100 dark:text-color-white-50 dark:hover:text-color-white-90 hover:bg-background-black-4 dark:hover:bg-background-white-8 transition cursor-pointer text-xs max-md:text-[10px]"
              >
                ✕
              </button>
            </div>

            <div className="p-6 max-lg:p-4.5 max-md:p-3.5 overflow-y-auto space-y-4 max-lg:space-y-3 max-md:space-y-2.5 flex-1">
              {/* Cột & điều kiện */}
              <div className="rounded-xl max-lg:rounded-lg bg-background-dashboard dark:bg-background-white-8 p-4 max-lg:p-3 max-md:p-2.5 border border-border-black-10 dark:border-background-white-15 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs max-md:text-[11px] text-color-black-50 dark:text-color-white-50">
                      Cột dữ liệu:
                    </span>{" "}
                    <code className="px-2 py-0.5 rounded-md text-xs max-md:text-[11px] font-mono font-bold bg-background-light dark:bg-background-white-15 text-color-black-100 dark:text-color-white-90">
                      {detailRule.column_name}
                    </code>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-md text-xs max-md:text-[11px] font-bold ${
                      detailRule.operator === "NOT IN"
                        ? "bg-background-rating dark:bg-[#eb5757]/15 text-color-rating dark:text-[#f87171]"
                        : "bg-background-succes-type-1 dark:bg-background-succes-type-1-dark text-color-succes-type-1 dark:text-color-succes-type-1-dark"
                    }`}
                  >
                    {detailRule.operator === "NOT IN"
                      ? "NOT IN (Loại trừ các giá trị sau)"
                      : "IN (Chỉ cho phép xem các giá trị sau)"}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(detailRule.allowed_values || []).map((val) => (
                    <span
                      key={val}
                      className="px-2.5 py-1 rounded-full text-xs max-md:text-[11px] font-semibold bg-[#20A7C9]/15 text-[#20A7C9] dark:text-[#5bd6d8] border border-[#20A7C9]/30"
                    >
                      {val}
                    </span>
                  ))}
                </div>
              </div>

              {/* Dashboard */}
              <div>
                <h4 className="text-xs max-md:text-[11px] font-bold uppercase tracking-wider text-color-black-50 dark:text-color-white-50 mb-2">
                  Dashboard áp dụng
                </h4>
                {detailRule.apply_all_dashboards ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs max-md:text-[11px] font-semibold bg-[#7367f0]/15 text-[#7367f0] dark:text-[#a59ff8] border border-[#7367f0]/30">
                    Áp dụng cho tất cả Dashboard trên hệ thống
                  </span>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {(detailRule.dashboards || []).map((d) => (
                      <span
                        key={d.id}
                        className="px-3 py-1 rounded-xl text-xs max-md:text-[11px] font-semibold bg-background-dashboard dark:bg-background-white-8 border border-border-black-10 dark:border-background-white-15 text-color-black-100 dark:text-color-white-90"
                      >
                        {d.dashboard_title}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Users */}
              <div>
                <h4 className="text-xs max-md:text-[11px] font-bold uppercase tracking-wider text-color-black-50 dark:text-color-white-50 mb-2">
                  User áp dụng ({detailRule.user_ids?.length || 0})
                </h4>
                <div className="grid grid-cols-2 max-md:grid-cols-1 gap-2">
                  {(detailRule.users || []).map((u) => {
                    const roleBadge = getRoleBadge(u.role_code);
                    return (
                      <div
                        key={u.id}
                        className="flex items-center gap-2.5 p-2 rounded-xl bg-background-dashboard dark:bg-background-white-8 border border-border-black-10 dark:border-background-white-15"
                      >
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#20A7C9] to-[#7367f0] text-white text-xs font-bold flex items-center justify-center shrink-0">
                          {getUserInitials(u)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-color-black-100 dark:text-color-white-90 truncate">
                            {u.full_name}
                          </div>
                          <div className="text-[11px] text-color-black-50 dark:text-color-white-50 font-mono truncate">
                            @{u.username}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${roleBadge.cls}`}
                        >
                          {roleBadge.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Audit info */}
              <div className="grid grid-cols-2 max-md:grid-cols-1 gap-2 pt-3 border-t border-border-black-10 dark:border-background-white-15 text-xs max-md:text-[11px] text-color-black-50 dark:text-color-white-50">
                <div>
                  Tạo bởi:{" "}
                  <span className="font-semibold text-color-black-100 dark:text-color-white-90">
                    {detailRule.created_by_info?.full_name ||
                      detailRule.created_by_info?.username ||
                      `User #${detailRule.created_by}`}
                  </span>{" "}
                  ({formatDateTime(detailRule.created_at)})
                </div>
                <div>
                  Cập nhật gần nhất:{" "}
                  <span className="font-semibold text-color-black-100 dark:text-color-white-90">
                    {detailRule.updated_by_info?.full_name ||
                      detailRule.updated_by_info?.username ||
                      "—"}
                  </span>{" "}
                  ({formatDateTime(detailRule.updated_at)})
                </div>
              </div>
            </div>

            <div className="px-6 max-lg:px-4.5 max-md:px-3.5 py-3.5 max-md:py-2.5 border-t border-border-black-10 dark:border-background-white-15 flex items-center justify-end gap-2.5 bg-background-dashboard/70 dark:bg-background-white-8">
              {detailRule.can_manage !== false && (
                <button
                  type="button"
                  onClick={() => {
                    const target = detailRule;
                    setDetailRule(null);
                    openEditModal(target);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#20A7C9] to-[#2fc4c6] hover:opacity-95 cursor-pointer"
                >
                  Chỉnh sửa quy tắc
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetailRule(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-border-black-10 dark:border-background-white-15 text-color-black-70 dark:text-color-white-80 hover:bg-background-black-4 dark:hover:bg-background-white-8 cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tạo / Chỉnh sửa Phân quyền dữ liệu */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 max-lg:p-3 max-md:p-2"
          onClick={closeFormModal}
        >
          <div
            className="animate-scale-in relative overflow-hidden w-full max-w-3xl max-lg:max-w-2xl max-md:max-w-[96vw] max-h-[92vh] max-lg:max-h-[90vh] flex flex-col rounded-2xl max-lg:rounded-xl max-md:rounded-lg bg-background-light dark:bg-background-dark border border-border-black-10 dark:border-background-white-15 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`h-1 bg-gradient-to-r ${
                editingRule
                  ? "from-[#7367f0] to-[#9e95f5]"
                  : "from-[#20A7C9] via-[#7367f0] to-[#0cb7a9]"
              }`}
            />

            {/* Header Modal */}
            <div className="px-6 max-lg:px-4.5 max-md:px-3.5 py-4 max-lg:py-3 max-md:py-2.5 border-b border-border-black-10 dark:border-background-white-15 flex items-center justify-between gap-3 max-lg:gap-2">
              <div className="min-w-0">
                <h2 className="text-base max-lg:text-sm max-md:text-xs font-bold text-color-black-100 dark:text-color-white-90 truncate">
                  {editingRule
                    ? `Chỉnh sửa: ${editingRule.rule_name}`
                    : "Tạo phân quyền dữ liệu mới"}
                </h2>
                <p className="text-xs max-lg:text-[11px] max-md:text-[10px] text-color-black-50 dark:text-color-white-50 mt-0.5">
                  {isSystemScope
                    ? "Admin AMI: áp dụng cho các user cấp dưới (không áp dụng cho chính bạn và Admin AMI cùng cấp) và toàn bộ dashboard."
                    : "Super Admin: chỉ chọn được user do bạn tạo và dashboard bạn quản lý hoặc được xem."}
                </p>
              </div>
              <button
                type="button"
                onClick={closeFormModal}
                disabled={submitting}
                className="w-7 h-7 max-lg:w-6 max-lg:h-6 max-md:w-5.5 max-md:h-5.5 rounded-lg flex items-center justify-center text-color-black-50 hover:text-color-black-100 dark:text-color-white-50 dark:hover:text-color-white-90 hover:bg-background-black-4 dark:hover:bg-background-white-8 transition cursor-pointer text-sm max-lg:text-xs max-md:text-[10px] shrink-0"
              >
                ✕
              </button>
            </div>

            {/* Form Body */}
            <form
              onSubmit={handleSubmitForm}
              className="flex flex-col flex-1 min-h-0 text-xs max-lg:text-[11px] max-md:text-[10px]"
            >
              <div className="p-6 max-lg:p-4.5 max-md:p-3.5 overflow-y-auto space-y-4 max-lg:space-y-3 max-md:space-y-2.5 flex-1 divTable">
                {formSubmitError && (
                  <div className="px-3.5 max-lg:px-3 max-md:px-2.5 py-2.5 max-lg:py-2 max-md:py-1.5 rounded-xl max-lg:rounded-lg text-xs max-lg:text-[11px] max-md:text-[10px] font-semibold bg-background-rating dark:bg-[#eb5757]/15 border border-[#eb5757]/30 text-color-rating dark:text-[#f87171]">
                    {formSubmitError}
                  </div>
                )}

                {/* Tên + Trạng thái */}
                <div className="grid grid-cols-12 max-md:grid-cols-1 gap-3.5 max-lg:gap-2.5 max-md:gap-2">
                  <div className="col-span-8 max-md:col-span-1">
                    <label className="block text-xs max-lg:text-[11px] max-md:text-[10px] font-semibold text-color-black-70 dark:text-color-white-80 mb-1.5 max-lg:mb-1">
                      Tên phân quyền <span className="text-color-error">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.rule_name}
                      onChange={(e) => {
                        setFormData((prev) => ({
                          ...prev,
                          rule_name: e.target.value,
                        }));
                        setFormErrors((prev) => ({
                          ...prev,
                          rule_name: undefined,
                        }));
                      }}
                      placeholder="VD: Nhóm kênh giải trí VTV2 - VTV3"
                      className={`w-full px-3.5 max-lg:px-3 max-md:px-2.5 py-2 max-lg:py-1.5 max-md:py-1 rounded-xl max-lg:rounded-lg text-xs max-lg:text-[11px] max-md:text-[10px] bg-background-search dark:bg-background-white-8 border text-color-black-100 dark:text-color-white-90 placeholder:text-color-black-50 dark:placeholder:text-color-white-50 focus:outline-none transition ${
                        formErrors.rule_name
                          ? "border-color-error"
                          : "border-border-black-10 dark:border-background-white-15 focus:border-color-neotam"
                      }`}
                    />
                    {formErrors.rule_name && (
                      <p className="text-[11px] max-lg:text-[10px] max-md:text-[9px] text-color-error mt-1">
                        {formErrors.rule_name}
                      </p>
                    )}
                  </div>

                  <div className="col-span-4 max-md:col-span-1">
                    <label className="block text-xs max-lg:text-[11px] max-md:text-[10px] font-semibold text-color-black-70 dark:text-color-white-80 mb-1.5 max-lg:mb-1">
                      Trạng thái
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({
                          ...prev,
                          is_active: !prev.is_active,
                        }))
                      }
                      className={`w-full px-3.5 max-lg:px-3 max-md:px-2.5 py-2 max-lg:py-1.5 max-md:py-1 rounded-xl max-lg:rounded-lg text-xs max-lg:text-[11px] max-md:text-[10px] font-semibold border flex items-center justify-between cursor-pointer transition-colors ${
                        formData.is_active
                          ? "bg-background-succes-type-1 dark:bg-background-succes-type-1-dark border-[#0cb7a9]/40 text-color-succes-type-1 dark:text-color-succes-type-1-dark"
                          : "bg-background-search dark:bg-background-white-8 border-border-black-10 dark:border-background-white-15 text-color-black-50 dark:text-color-white-50"
                      }`}
                    >
                      <span>{formData.is_active ? "Đang bật" : "Tạm tắt"}</span>
                      <span
                        className={`w-8 h-4.5 max-lg:w-7 max-lg:h-4 rounded-full relative transition-colors ${
                          formData.is_active
                            ? "bg-[#0cb7a9]"
                            : "bg-color-gray"
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 w-3.5 h-3.5 max-lg:w-3 max-lg:h-3 rounded-full bg-white transition-all ${
                            formData.is_active
                              ? "left-4 max-lg:left-3.5"
                              : "left-0.5"
                          }`}
                        />
                      </span>
                    </button>
                  </div>
                </div>

                {/* Mô tả */}
                <div>
                  <label className="block text-xs max-lg:text-[11px] max-md:text-[10px] font-semibold text-color-black-70 dark:text-color-white-80 mb-1.5 max-lg:mb-1">
                    Mô tả quy tắc
                  </label>
                  <input
                    type="text"
                    value={formData.description}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    placeholder="Ghi chú phạm vi áp dụng cho nhóm user hoặc đối tác..."
                    className="w-full px-3.5 max-lg:px-3 max-md:px-2.5 py-2 max-lg:py-1.5 max-md:py-1 rounded-xl max-lg:rounded-lg text-xs max-lg:text-[11px] max-md:text-[10px] bg-background-search dark:bg-background-white-8 border border-border-black-10 dark:border-background-white-15 text-color-black-100 dark:text-color-white-90 placeholder:text-color-black-50 dark:placeholder:text-color-white-50 focus:outline-none focus:border-color-neotam transition"
                  />
                </div>

                {/* Cột dữ liệu & Điều kiện */}
                <div className="grid grid-cols-12 max-md:grid-cols-1 gap-3.5 max-lg:gap-2.5 max-md:gap-2">
                  <div className="col-span-7 max-md:col-span-1">
                    <label className="block text-xs max-lg:text-[11px] max-md:text-[10px] font-semibold text-color-black-70 dark:text-color-white-80 mb-1.5 max-lg:mb-1">
                      Cột dữ liệu áp dụng{" "}
                      <span className="text-color-error">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.column_name}
                      onChange={(e) => {
                        setFormData((prev) => ({
                          ...prev,
                          column_name: e.target.value,
                        }));
                        setFormErrors((prev) => ({
                          ...prev,
                          column_name: undefined,
                        }));
                      }}
                      placeholder="Nhập tên cột dữ liệu..."
                      className={`w-full px-3.5 max-lg:px-3 max-md:px-2.5 py-2 max-lg:py-1.5 max-md:py-1 rounded-xl max-lg:rounded-lg text-xs max-lg:text-[11px] max-md:text-[10px] font-mono bg-background-search dark:bg-background-white-8 border text-color-black-100 dark:text-color-white-90 placeholder:text-color-black-50 dark:placeholder:text-color-white-50 focus:outline-none transition ${
                        formErrors.column_name
                          ? "border-color-error"
                          : "border-border-black-10 dark:border-background-white-15 focus:border-color-neotam"
                      }`}
                    />

                    {formErrors.column_name && (
                      <p className="text-[11px] max-lg:text-[10px] max-md:text-[9px] text-color-error mt-1">
                        {formErrors.column_name}
                      </p>
                    )}
                  </div>

                  <div className="col-span-5 max-md:col-span-1">
                    <label className="block text-xs max-lg:text-[11px] max-md:text-[10px] font-semibold text-color-black-70 dark:text-color-white-80 mb-1.5 max-lg:mb-1">
                      Điều kiện lọc
                    </label>
                    <div className="grid grid-cols-2 gap-2 max-lg:gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setFormData((prev) => ({ ...prev, operator: "IN" }))
                        }
                        className={`px-3 max-lg:px-2 py-2 max-lg:py-1.5 max-md:py-1 rounded-xl max-lg:rounded-lg text-xs max-lg:text-[11px] max-md:text-[10px] font-bold border text-center cursor-pointer transition-all ${
                          formData.operator === "IN"
                            ? "bg-background-succes-type-1 dark:bg-background-succes-type-1-dark border-[#0cb7a9] text-color-succes-type-1 dark:text-color-succes-type-1-dark shadow-xs"
                            : "bg-background-search dark:bg-background-white-8 border-border-black-10 dark:border-background-white-15 text-color-black-50 dark:text-color-white-50"
                        }`}
                      >
                        IN · Cho phép xem
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            operator: "NOT IN",
                          }))
                        }
                        className={`px-3 max-lg:px-2 py-2 max-lg:py-1.5 max-md:py-1 rounded-xl max-lg:rounded-lg text-xs max-lg:text-[11px] max-md:text-[10px] font-bold border text-center cursor-pointer transition-all ${
                          formData.operator === "NOT IN"
                            ? "bg-background-rating dark:bg-[#eb5757]/20 border-[#eb5757] text-color-rating dark:text-[#f87171] shadow-xs"
                            : "bg-background-search dark:bg-background-white-8 border-border-black-10 dark:border-background-white-15 text-color-black-50 dark:text-color-white-50"
                        }`}
                      >
                        NOT IN · Loại trừ
                      </button>
                    </div>
                  </div>
                </div>

                {/* Danh sách giá trị được xem */}
                <div className="rounded-xl max-lg:rounded-lg p-3.5 max-lg:p-3 max-md:p-2.5 bg-background-dashboard dark:bg-background-white-8 border border-border-black-10 dark:border-background-white-15 space-y-2.5 max-lg:space-y-2 max-md:space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs max-lg:text-[11px] max-md:text-[10px] font-semibold text-color-black-70 dark:text-color-white-80">
                      Giá trị dữ liệu ({formData.allowed_values.length}){" "}
                      <span className="text-color-error">*</span>
                    </label>
                    {formData.allowed_values.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            allowed_values: [],
                          }))
                        }
                        className="text-[11px] max-lg:text-[10px] max-md:text-[9.5px] font-semibold text-color-rating dark:text-[#f87171] hover:underline cursor-pointer"
                      >
                        Xóa toàn bộ giá trị
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2 max-lg:gap-1.5">
                    <input
                      type="text"
                      value={valueInput}
                      onChange={(e) => setValueInput(e.target.value)}
                      onKeyDown={handleValueKeyDown}
                      placeholder="Nhập giá trị rồi nhấn Enter hoặc Thêm..."
                      className="flex-1 px-3 max-lg:px-2.5 py-2 max-lg:py-1.5 max-md:py-1 rounded-xl max-lg:rounded-lg text-xs max-lg:text-[11px] max-md:text-[10px] bg-background-light dark:bg-background-chart-dark border border-border-black-10 dark:border-background-white-15 text-color-black-100 dark:text-color-white-90 placeholder:text-color-black-50 dark:placeholder:text-color-white-50 focus:outline-none focus:border-color-neotam transition"
                    />
                    <button
                      type="button"
                      onClick={handleAddValueInput}
                      className="px-3.5 max-lg:px-3 max-md:px-2.5 py-2 max-lg:py-1.5 max-md:py-1 rounded-xl max-lg:rounded-lg text-xs max-lg:text-[11px] max-md:text-[10px] font-bold text-white bg-gradient-to-r from-[#20A7C9] to-[#2fc4c6] hover:opacity-95 cursor-pointer shrink-0 transition"
                    >
                      + Thêm
                    </button>
                  </div>

                  {/* Các chip đã chọn */}
                  {formData.allowed_values.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 max-lg:gap-1 pt-1">
                      {formData.allowed_values.map((val) => (
                        <span
                          key={val}
                          className="inline-flex items-center gap-1.5 max-lg:gap-1 px-2.5 max-lg:px-2 py-1 max-lg:py-0.5 rounded-full text-xs max-lg:text-[11px] max-md:text-[10px] font-semibold bg-[#20A7C9]/15 text-[#20A7C9] dark:text-[#5bd6d8] border border-[#20A7C9]/30"
                        >
                          <span>{val}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveValue(val)}
                            className="hover:text-color-error font-bold leading-none cursor-pointer"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] max-lg:text-[10px] max-md:text-[9.5px] text-color-black-50 dark:text-color-white-50 italic">
                      Chưa có giá trị nào được thêm. Có thể dán nhiều giá trị
                      cách nhau bởi dấu phẩy (,).
                    </p>
                  )}

                  {formErrors.allowed_values && (
                    <p className="text-[11px] max-lg:text-[10px] max-md:text-[9px] text-color-error">
                      {formErrors.allowed_values}
                    </p>
                  )}
                </div>

                {/* Dashboard áp dụng & User áp dụng */}
                <div className="grid grid-cols-2 max-lg:grid-cols-2 max-md:grid-cols-1 gap-4 max-lg:gap-3 max-md:gap-2.5">
                  {/* Dashboard Selector */}
                  <div className="rounded-xl max-lg:rounded-lg p-3.5 max-lg:p-3 max-md:p-2.5 bg-background-dashboard dark:bg-background-white-8 border border-border-black-10 dark:border-background-white-15 flex flex-col">
                    <div className="flex items-center justify-between gap-2 mb-2 max-lg:mb-1.5">
                      <label className="text-xs max-lg:text-[11px] max-md:text-[10px] font-semibold text-color-black-70 dark:text-color-white-80">
                        Dashboard áp dụng{" "}
                        {!formData.apply_all_dashboards && (
                          <span>({formData.dashboard_ids.length})</span>
                        )}{" "}
                        <span className="text-color-error">*</span>
                      </label>
                      {!formData.apply_all_dashboards &&
                        filteredModalDashboards.length > 0 && (
                          <div className="flex items-center gap-2 max-lg:gap-1.5 text-[11px] max-lg:text-[10px]">
                            <button
                              type="button"
                              onClick={() => toggleAllFilteredDashboards(true)}
                              className="text-color-neotam dark:text-[#5bd6d8] font-semibold hover:underline cursor-pointer"
                            >
                              Chọn hết
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleAllFilteredDashboards(false)}
                              className="text-color-black-50 dark:text-color-white-50 hover:underline cursor-pointer"
                            >
                              Bỏ chọn
                            </button>
                          </div>
                        )}
                    </div>

                    {isSystemScope && (
                      <label className="flex items-center gap-2 max-lg:gap-1.5 p-2 max-lg:p-1.5 mb-2 max-lg:mb-1.5 rounded-lg bg-[#7367f0]/12 border border-[#7367f0]/30 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.apply_all_dashboards}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setFormData((prev) => ({
                              ...prev,
                              apply_all_dashboards: checked,
                            }));
                            setFormErrors((prev) => ({
                              ...prev,
                              dashboard_ids: undefined,
                            }));
                          }}
                          className="accent-[#7367f0] w-4 h-4 max-lg:w-3.5 max-lg:h-3.5 rounded shrink-0"
                        />
                        <span className="text-xs max-lg:text-[11px] max-md:text-[10px] font-semibold text-[#7367f0] dark:text-[#a59ff8]">
                          Áp dụng cho tất cả Dashboard
                        </span>
                      </label>
                    )}

                    {!formData.apply_all_dashboards && (
                      <>
                        <input
                          type="text"
                          value={dashboardSearch}
                          onChange={(e) => setDashboardSearch(e.target.value)}
                          placeholder="Tìm dashboard..."
                          className="w-full px-3 max-lg:px-2.5 py-1.5 max-lg:py-1 mb-2 max-lg:mb-1.5 rounded-lg text-xs max-lg:text-[11px] max-md:text-[10px] bg-background-light dark:bg-background-chart-dark border border-border-black-10 dark:border-background-white-15 text-color-black-100 dark:text-color-white-90 placeholder:text-color-black-50 dark:placeholder:text-color-white-50 focus:outline-none focus:border-color-neotam transition"
                        />
                        <div className="max-h-52 max-lg:max-h-44 max-md:max-h-40 overflow-y-auto space-y-1.5 max-lg:space-y-1 pr-1 divTable">
                          {filteredModalDashboards.length === 0 ? (
                            <p className="text-xs max-lg:text-[11px] max-md:text-[10px] text-color-black-50 dark:text-color-white-50 py-4 max-lg:py-3 text-center">
                              {metadata.dashboards.length === 0
                                ? "Bạn chưa được gán dashboard nào để chọn."
                                : "Không tìm thấy dashboard phù hợp."}
                            </p>
                          ) : (
                            filteredModalDashboards.map((dash) => {
                              const checked = formData.dashboard_ids.includes(
                                Number(dash.id),
                              );
                              return (
                                <label
                                  key={dash.id}
                                  className={`flex items-start gap-2.5 max-lg:gap-2 p-2 max-lg:p-1.5 rounded-lg border cursor-pointer transition-colors ${
                                    checked
                                      ? "bg-[#20A7C9]/12 border-[#20A7C9]/50"
                                      : "bg-background-light dark:bg-background-chart-dark border-border-black-10 dark:border-background-white-15 hover:border-[#20A7C9]/40"
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      toggleDashboardSelection(dash.id)
                                    }
                                    className="mt-0.5 accent-[#20A7C9] w-4 h-4 max-lg:w-3.5 max-lg:h-3.5 rounded shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <div className="text-xs max-lg:text-[11px] max-md:text-[10px] font-semibold text-color-black-100 dark:text-color-white-90">
                                      {dash.dashboard_title}
                                    </div>
                                    {dash.description && (
                                      <div className="text-[11px] max-lg:text-[10px] max-md:text-[9px] text-color-black-50 dark:text-color-white-50 truncate">
                                        {dash.description}
                                      </div>
                                    )}
                                  </div>
                                </label>
                              );
                            })
                          )}
                        </div>
                      </>
                    )}

                    {formErrors.dashboard_ids && (
                      <p className="text-[11px] max-lg:text-[10px] max-md:text-[9px] text-color-error mt-1.5">
                        {formErrors.dashboard_ids}
                      </p>
                    )}
                  </div>

                  {/* User Selector */}
                  <div className="rounded-xl max-lg:rounded-lg p-3.5 max-lg:p-3 max-md:p-2.5 bg-background-dashboard dark:bg-background-white-8 border border-border-black-10 dark:border-background-white-15 flex flex-col">
                    <div className="flex items-center justify-between gap-2 mb-2 max-lg:mb-1.5">
                      <label className="text-xs max-lg:text-[11px] max-md:text-[10px] font-semibold text-color-black-70 dark:text-color-white-80">
                        User áp dụng ({formData.user_ids.length}){" "}
                        <span className="text-color-error">*</span>
                      </label>
                      {filteredModalUsers.length > 0 && (
                        <div className="flex items-center gap-2 max-lg:gap-1.5 text-[11px] max-lg:text-[10px]">
                          <button
                            type="button"
                            onClick={() => toggleAllFilteredUsers(true)}
                            className="text-color-neotam dark:text-[#5bd6d8] font-semibold hover:underline cursor-pointer"
                          >
                            Chọn hết
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleAllFilteredUsers(false)}
                            className="text-color-black-50 dark:text-color-white-50 hover:underline cursor-pointer"
                          >
                            Bỏ chọn
                          </button>
                        </div>
                      )}
                    </div>

                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Tìm tên, username, email, role..."
                      className="w-full px-3 max-lg:px-2.5 py-1.5 max-lg:py-1 mb-1.5 rounded-lg text-xs max-lg:text-[11px] max-md:text-[10px] bg-background-light dark:bg-background-chart-dark border border-border-black-10 dark:border-background-white-15 text-color-black-100 dark:text-color-white-90 placeholder:text-color-black-50 dark:placeholder:text-color-white-50 focus:outline-none focus:border-color-neotam transition"
                    />
                    <p className="text-[11px] max-lg:text-[10px] max-md:text-[9px] text-color-black-50 dark:text-color-white-50 mb-2 max-lg:mb-1.5">
                      {isSystemScope
                        ? "Không áp dụng cho chính bạn và Admin AMI cùng cấp."
                        : "Chỉ hiển thị các user cấp dưới (Group Admin, Member) do chính bạn tạo ra."}
                    </p>

                    <div className="max-h-56 max-lg:max-h-48 max-md:max-h-40 overflow-y-auto space-y-1.5 max-lg:space-y-1 pr-1 divTable">
                      {filteredModalUsers.length === 0 ? (
                        <p className="text-xs max-lg:text-[11px] max-md:text-[10px] text-color-black-50 dark:text-color-white-50 py-4 max-lg:py-3 text-center">
                          {assignableModalUsers.length === 0
                            ? isSystemScope
                              ? "Chưa có user cấp dưới nào khả dụng."
                              : "Bạn chưa tạo user cấp dưới nào (Group Admin / Member)."
                            : "Không tìm thấy user phù hợp."}
                        </p>
                      ) : (
                        filteredModalUsers.map((u) => {
                          const checked = formData.user_ids.includes(
                            Number(u.id),
                          );
                          const roleBadge = getRoleBadge(u.role_code);
                          return (
                            <label
                              key={u.id}
                              className={`flex items-center gap-2.5 max-lg:gap-2 p-2 max-lg:p-1.5 rounded-lg border cursor-pointer transition-colors ${
                                checked
                                  ? "bg-[#20A7C9]/12 border-[#20A7C9]/50"
                                  : "bg-background-light dark:bg-background-chart-dark border-border-black-10 dark:border-background-white-15 hover:border-[#20A7C9]/40"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleUserSelection(u.id)}
                                className="accent-[#20A7C9] w-4 h-4 max-lg:w-3.5 max-lg:h-3.5 rounded shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-xs max-lg:text-[11px] max-md:text-[10px] font-semibold text-color-black-100 dark:text-color-white-90 truncate">
                                  {u.full_name}
                                </div>
                                <div className="text-[11px] max-lg:text-[10px] max-md:text-[9px] text-color-black-50 dark:text-color-white-50 truncate font-mono">
                                  @{u.username}
                                  {u.email ? ` · ${u.email}` : ""}
                                </div>
                              </div>
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[10px] max-lg:text-[9px] font-semibold border shrink-0 ${roleBadge.cls}`}
                              >
                                {roleBadge.label}
                              </span>
                            </label>
                          );
                        })
                      )}
                    </div>

                    {formErrors.user_ids && (
                      <p className="text-[11px] max-lg:text-[10px] max-md:text-[9px] text-color-error mt-1.5">
                        {formErrors.user_ids}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Footer Modal */}
              <div className="px-6 max-lg:px-4.5 max-md:px-3.5 py-3.5 max-lg:py-2.5 max-md:py-2 border-t border-border-black-10 dark:border-background-white-15 flex items-center justify-end gap-2.5 max-lg:gap-2 max-md:gap-1.5 bg-background-dashboard/70 dark:bg-background-white-8">
                <button
                  type="button"
                  onClick={closeFormModal}
                  disabled={submitting}
                  className="px-4 max-lg:px-3 max-md:px-2.5 py-2 max-lg:py-1.5 max-md:py-1 rounded-xl max-lg:rounded-lg text-xs max-lg:text-[11px] max-md:text-[10px] font-semibold border border-border-black-10 dark:border-background-white-15 text-color-black-70 dark:text-color-white-80 hover:bg-background-black-4 dark:hover:bg-background-white-8 cursor-pointer disabled:opacity-60 transition"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 max-lg:px-3.5 max-md:px-3 py-2 max-lg:py-1.5 max-md:py-1 rounded-xl max-lg:rounded-lg text-xs max-lg:text-[11px] max-md:text-[10px] font-bold text-white bg-gradient-to-r from-[#20A7C9] to-[#2fc4c6] hover:opacity-95 shadow-xs cursor-pointer disabled:opacity-60 transition"
                >
                  {submitting
                    ? "Đang lưu..."
                    : editingRule
                      ? "Lưu thay đổi"
                      : "Tạo phân quyền"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Xác nhận Xóa */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 max-lg:p-3 max-md:p-2"
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <div
            className="animate-scale-in relative overflow-hidden w-full max-w-md rounded-2xl max-lg:rounded-xl max-md:rounded-lg bg-background-light dark:bg-background-dark border border-border-black-10 dark:border-background-white-15 p-6 max-lg:p-4 max-md:p-3 shadow-2xl text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#eb5757] to-[#f87171]" />

            <div className="relative w-11 h-11 max-lg:w-9 max-lg:h-9 max-md:w-8 max-md:h-8 rounded-2xl max-lg:rounded-xl max-md:rounded-lg bg-color-error/15 text-color-error flex items-center justify-center mx-auto mb-3 max-lg:mb-2 border border-color-error/30">
              <span className="animate-ping absolute inline-flex h-8 w-8 max-lg:h-6 max-lg:w-6 rounded-2xl bg-color-error/25" />
              <svg
                className="relative w-5 h-5 max-lg:w-4 max-lg:h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"
                />
              </svg>
            </div>

            <h3 className="text-base max-lg:text-sm max-md:text-xs font-bold text-color-black-100 dark:text-color-white-90">
              Xác nhận xóa phân quyền &ldquo;{deleteTarget.rule_name}&rdquo;?
            </h3>
            <p className="text-xs max-lg:text-[11px] max-md:text-[10px] leading-relaxed text-color-black-50 dark:text-color-white-50 mt-1.5 mb-4 max-lg:mb-3 max-md:mb-2">
              Quy tắc lọc cột{" "}
              <code className="font-mono text-color-black-100 dark:text-color-white-90">
                {deleteTarget.column_name}
              </code>{" "}
              sẽ bị xóa vĩnh viễn và không thể khôi phục.
            </p>

            <div className="flex items-center justify-center gap-2.5 max-lg:gap-2 max-md:gap-1.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="px-4 max-lg:px-3 max-md:px-2.5 py-2 max-lg:py-1.5 max-md:py-1 rounded-xl max-lg:rounded-lg text-xs max-lg:text-[11px] max-md:text-[10px] font-semibold border border-border-black-10 dark:border-background-white-15 text-color-black-70 dark:text-color-white-80 hover:bg-background-black-4 dark:hover:bg-background-white-8 transition cursor-pointer disabled:opacity-60"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="px-5 max-lg:px-4 max-md:px-3 py-2 max-lg:py-1.5 max-md:py-1 rounded-xl max-lg:rounded-lg text-xs max-lg:text-[11px] max-md:text-[10px] font-semibold bg-color-error text-white hover:opacity-95 transition cursor-pointer disabled:opacity-60"
              >
                {deleting ? "Đang xóa..." : "Xác nhận xóa"}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="mt-auto w-full max-w-[1600px] mx-auto px-8 max-lg:px-6 max-md:px-4 pb-6 max-lg:pb-4.5 max-md:pb-3 bg-background-dashboard dark:bg-background-dashboard-dark transition-all duration-300">
        <Footer color="text-color-black-100 dark:text-color-white-90" />
      </div>
    </div>
  );
};

const DataPermission = () => (
  <DashboardFilterProvider>
    <DataPermissionContent />
  </DashboardFilterProvider>
);

export default DataPermission;
