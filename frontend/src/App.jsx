import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useParams,
  useLocation,
} from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import DashboardList from "./pages/DashboardList";
import RolePermission from "./pages/RolePermission";
import Users from "./pages/Users";
import DataPermission from "./pages/DataPermission";
import UserInfo from "./pages/UserInfo";
import DashboardSpot from "./pages/DashboardSpot";
import DashboardBrand from "./pages/DashboardBrand";
import DashboardWorldCup from "./pages/DashboardWorldCup";
import VietnamToday from "./pages/VietnamToday.jsx";
import DashboardVietnamToday from "./pages/DashboardVietnamToday.jsx";
import DashboardLocal from "./pages/DashboardLocal.jsx";
import BaoTri from "./pages/BaoTri";
import Login from "./pages/Login";
import {
  checkDashboardAccess,
  getDashboards,
  getMe,
} from "./services/authService";

const DASHBOARD_COMPONENT_BY_SLUG = {
  rating: Dashboard,
  "world-cup-2026": DashboardWorldCup,
  brand: DashboardBrand,
  spot: DashboardSpot,
  "vietnam-today": DashboardVietnamToday,
  survey: VietnamToday,
  local: DashboardLocal,
};

const GLOBAL_ADMIN_ROLES = ["admin_ami", "super_admin", "group_admin"];
const HIGH_ADMIN_ROLES = ["admin_ami", "super_admin"];

const ProtectedRoute = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(null);

  useEffect(() => {
    let isMounted = true;

    getMe()
      .then((res) => {
        if (isMounted) {
          setIsAuthenticated(Boolean(res?.status === "success" && res?.user));
        }
      })
      .catch(() => {
        if (isMounted) {
          setIsAuthenticated(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  if (isAuthenticated === null) {
    return null;
  }

  return isAuthenticated ? children : <Navigate to="/" replace />;
};

// Chỉ 3 Admin ở Global (admin_ami, super_admin, group_admin trong user_global_roles) mới được vào /groups (và /role-permission)
const ProtectedAdminRoute = ({ children }) => {
  const [authState, setAuthState] = useState({
    loading: true,
    isAuthenticated: false,
    isGlobalAdmin: false,
  });

  useEffect(() => {
    let isMounted = true;

    getMe()
      .then((res) => {
        if (!isMounted) return;
        const isAuth = Boolean(res?.status === "success" && res?.user);
        const globalRoles = Array.isArray(res?.user?.global_roles)
          ? res.user.global_roles
          : [];
        const isAdmin = globalRoles.some((r) =>
          GLOBAL_ADMIN_ROLES.includes(String(r).toLowerCase()),
        );
        setAuthState({
          loading: false,
          isAuthenticated: isAuth,
          isGlobalAdmin: isAuth && isAdmin,
        });
      })
      .catch(() => {
        if (isMounted) {
          setAuthState({
            loading: false,
            isAuthenticated: false,
            isGlobalAdmin: false,
          });
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  if (authState.loading) {
    return null;
  }

  if (!authState.isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  if (!authState.isGlobalAdmin) {
    return <Navigate to="/dashboards" replace />;
  }

  return children;
};

// Chỉ admin_ami và super_admin mới được vào /data-permissions
const ProtectedHighAdminRoute = ({ children }) => {
  const [authState, setAuthState] = useState({
    loading: true,
    isAuthenticated: false,
    isHighAdmin: false,
  });

  useEffect(() => {
    let isMounted = true;

    getMe()
      .then((res) => {
        if (!isMounted) return;
        const isAuth = Boolean(res?.status === "success" && res?.user);
        const globalRoles = Array.isArray(res?.user?.global_roles)
          ? res.user.global_roles
          : [];
        const isHighAdmin = globalRoles.some((r) =>
          HIGH_ADMIN_ROLES.includes(String(r).toLowerCase()),
        );
        setAuthState({
          loading: false,
          isAuthenticated: isAuth,
          isHighAdmin: isAuth && isHighAdmin,
        });
      })
      .catch(() => {
        if (isMounted) {
          setAuthState({
            loading: false,
            isAuthenticated: false,
            isHighAdmin: false,
          });
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  if (authState.loading) {
    return null;
  }

  if (!authState.isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  if (!authState.isHighAdmin) {
    return <Navigate to="/dashboards" replace />;
  }

  return children;
};

// Kiểm tra quyền xem từng Dashboard cụ thể qua API Gateway khi user gõ /dashboard/spot hoặc /dashboard/62
const ProtectedDashboardRoute = ({ fixedTarget }) => {
  const params = useParams();
  const location = useLocation();
  const target = fixedTarget || params.target;

  const [state, setState] = useState({
    loading: true,
    unauthenticated: false,
    allowed: false,
    dashboard: null,
  });

  useEffect(() => {
    let isMounted = true;

    setState({
      loading: true,
      unauthenticated: false,
      allowed: false,
      dashboard: null,
    });

    checkDashboardAccess(target)
      .then((res) => {
        if (!isMounted) return;
        if (res?.status === "success" && res?.allowed && res?.dashboard) {
          setState({
            loading: false,
            unauthenticated: false,
            allowed: true,
            dashboard: res.dashboard,
          });
        } else {
          setState({
            loading: false,
            unauthenticated: false,
            allowed: false,
            dashboard: null,
          });
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        const status = err.response?.status;
        setState({
          loading: false,
          unauthenticated: status === 401,
          allowed: false,
          dashboard: null,
        });
      });

    return () => {
      isMounted = false;
    };
  }, [target]);

  if (state.loading) {
    return null;
  }

  if (state.unauthenticated) {
    return <Navigate to="/" replace />;
  }

  if (!state.allowed || !state.dashboard) {
    return <Navigate to="/dashboards" replace />;
  }

  // Nếu người dùng gõ /dashboard/62 (hoặc /spot) thì chuẩn hóa URL về /dashboard/spot
  if (location.pathname !== state.dashboard.path) {
    return <Navigate to={state.dashboard.path} replace />;
  }

  const Component = DASHBOARD_COMPONENT_BY_SLUG[state.dashboard.slug];
  return Component ? <Component /> : <Navigate to="/dashboards" replace />;
};

const PublicRoute = ({ children }) => {
  const [authState, setAuthState] = useState({
    loading: true,
    isAuthenticated: false,
    redirectPath: "/dashboards",
  });

  useEffect(() => {
    let isMounted = true;

    async function checkAuth() {
      try {
        const res = await getMe();
        if (!isMounted) return;

        if (res?.status === "success" && res?.user) {
          let targetPath = "/dashboards";
          try {
            const defaultDashId = localStorage.getItem("default_dashboard_id");
            if (defaultDashId) {
              targetPath = `/dashboard/${defaultDashId}`;
            } else {
              const dashRes = await getDashboards();
              const mapped = dashRes?.dashboards || [];
              if (mapped.length === 1) {
                targetPath = mapped[0].path;
              }
            }
          } catch {
            // fallback về /dashboards
          }

          if (isMounted) {
            setAuthState({
              loading: false,
              isAuthenticated: true,
              redirectPath: targetPath,
            });
          }
        } else {
          setAuthState({
            loading: false,
            isAuthenticated: false,
            redirectPath: "/dashboards",
          });
        }
      } catch {
        if (isMounted) {
          setAuthState({
            loading: false,
            isAuthenticated: false,
            redirectPath: "/dashboards",
          });
        }
      }
    }

    checkAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  if (authState.loading) {
    return null;
  }

  return authState.isAuthenticated ? (
    <Navigate to={authState.redirectPath} replace />
  ) : (
    children
  );
};

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          }
        />
        <Route
          path="/dashboards"
          element={
            <ProtectedRoute>
              <DashboardList />
            </ProtectedRoute>
          }
        />
        {/* Chuyển hướng tương thích từ /dashboard về /dashboards */}
        <Route
          path="/dashboard"
          element={<Navigate to="/dashboards" replace />}
        />
        <Route
          path="/groups"
          element={
            <ProtectedAdminRoute>
              <RolePermission />
            </ProtectedAdminRoute>
          }
        />
        {/* Chuyển hướng tương thích từ /role-permission về /groups */}
        <Route
          path="/role-permission"
          element={<Navigate to="/groups" replace />}
        />
        <Route
          path="/users"
          element={
            <ProtectedAdminRoute>
              <Users />
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="/data-permissions"
          element={
            <ProtectedHighAdminRoute>
              <DataPermission />
            </ProtectedHighAdminRoute>
          }
        />
        <Route
          path="/user-info"
          element={
            <ProtectedRoute>
              <UserInfo />
            </ProtectedRoute>
          }
        />
        {/* Cho phép truy cập bằng cả /dashboard/spot, /dashboard/rating... lẫn /dashboard/62, /dashboard/58... */}
        <Route
          path="/dashboard/:target"
          element={<ProtectedDashboardRoute />}
        />

        {/* Tương thích các đường dẫn cũ (cũng kiểm tra quyền qua API Gateway và chuẩn hóa sang /dashboard/...) */}
        <Route
          path="/rating"
          element={<ProtectedDashboardRoute fixedTarget="rating" />}
        />
        <Route
          path="/spot"
          element={<ProtectedDashboardRoute fixedTarget="spot" />}
        />
        <Route
          path="/brand"
          element={<ProtectedDashboardRoute fixedTarget="brand" />}
        />
        <Route
          path="/world-cup-2026"
          element={<ProtectedDashboardRoute fixedTarget="world-cup-2026" />}
        />
        <Route
          path="/survey"
          element={<ProtectedDashboardRoute fixedTarget="survey" />}
        />
        <Route
          path="/vietnam-today"
          element={<ProtectedDashboardRoute fixedTarget="vietnam-today" />}
        />
        <Route
          path="/local"
          element={<ProtectedDashboardRoute fixedTarget="local" />}
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
