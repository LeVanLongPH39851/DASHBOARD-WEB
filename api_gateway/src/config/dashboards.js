const DASHBOARD_ROUTES = {
  58: {
    id: 58,
    slug: "rating",
    path: "/dashboard/rating",
    description: "Tổng quan về các Kênh truyền hình VTV trên phạm vi Toàn quốc",
    updated_at: "21:00:00 11/12/2026",
  },
  67: {
    id: 67,
    slug: "world-cup-2026",
    path: "/dashboard/world-cup-2026",
    description: "WC thì thôi không cần, chắc bỏ đi, ko dùng nữa",
    updated_at: "03:00:00 11/12/2026",
  },
  64: {
    id: 64,
    slug: "brand",
    path: "/dashboard/brand",
    description:
      "Báo cáo hiệu quả quảng cáo của từng Nhãn hàng (đo lường trên VTVGo)",
    updated_at: "11:50:00 11/12/2026",
  },
  62: {
    id: 62,
    slug: "spot",
    path: "/dashboard/spot",
    description:
      "Báo cáo tổng hợp hiệu quả kinh doanh Quảng cáo (đo lường trên VTVGo)",
    updated_at: "14:00:00 11/12/2026",
  },
  80: {
    id: 80,
    slug: "vietnam-today",
    path: "/dashboard/vietnam-today",
    description:
      "Theo dõi hiệu suất của VIETNAM TODAY trên các nền tảng phát sóng và truyền thông",
    updated_at: "12:00:00 11/12/2026",
  },
  75: {
    id: 75,
    slug: "survey",
    path: "/dashboard/survey",
    description: "Kết quả khảo sát quốc tế về kênh VIETNAM TODAY năm 2026",
    updated_at: "12:59:00 11/12/2026",
  },
  83: {
    id: 83,
    slug: "local",
    path: "/dashboard/local",
    description: "Truyền Hình Địa Phương",
    updated_at: "12:59:00 21/12/2026",
  },
};

const MAPPED_DASHBOARD_IDS = Object.keys(DASHBOARD_ROUTES).map(Number);

function resolveDashboardTarget(target) {
  if (!target) return null;

  const trimmed = String(target).trim().toLowerCase();
  const asNum = Number(trimmed);

  if (Number.isInteger(asNum) && DASHBOARD_ROUTES[asNum]) {
    return DASHBOARD_ROUTES[asNum];
  }

  for (const item of Object.values(DASHBOARD_ROUTES)) {
    if (item.slug.toLowerCase() === trimmed) {
      return item;
    }
  }

  return null;
}

module.exports = {
  DASHBOARD_ROUTES,
  MAPPED_DASHBOARD_IDS,
  resolveDashboardTarget,
};
