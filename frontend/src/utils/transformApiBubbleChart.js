const normalizeText = (value) =>
  String(value ?? "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .trim();

const toFiniteNumber = (value, fallback = 0) => {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
};

/**
 * Chuyển đổi dữ liệu Superset API sang định dạng dùng cho BubbleChart.
 *
 * @param {Array<Object>} apiData - Mảng bản ghi từ Superset (`data.data`)
 * @param {Array<string>} colnames - Tên cột từ Superset (`data.colnames`)
 * @param {Object} options - Tùy chọn ánh xạ cột và sắp xếp
 * @returns {{ items: Array<Object>, meta: Object }}
 */
export const transformBubbleChartData = (
  apiData = [],
  colnames = [],
  options = {},
) => {
  if (!Array.isArray(apiData) || apiData.length === 0) {
    return { items: [], meta: {} };
  }

  const columns =
    Array.isArray(colnames) && colnames.length > 0
      ? colnames
      : Object.keys(apiData[0] || {});

  if (columns.length < 3) {
    return { items: [], meta: {} };
  }

  const {
    entityKey = columns[0],
    xKey = columns[1],
    yKey = columns[2],
    sizeKey = columns[3] || columns[2],
    sortBy = "size",
    limit = null,
    minX = null,
    minY = null,
  } = options;

  const items = [];

  apiData.forEach((row) => {
    if (!row || row[entityKey] === null || row[entityKey] === undefined) {
      return;
    }

    const name = normalizeText(row[entityKey]);
    if (!name) return;

    const x = toFiniteNumber(row[xKey], null);
    const y = toFiniteNumber(row[yKey], null);
    if (x === null || y === null) return;

    if (minX !== null && x < minX) return;
    if (minY !== null && y < minY) return;

    const size = Math.max(0, toFiniteNumber(row[sizeKey], 0));

    items.push({
      name,
      x,
      y,
      size,
      raw: row,
    });
  });

  if (sortBy === "x" || sortBy === "y" || sortBy === "size") {
    items.sort((a, b) => b[sortBy] - a[sortBy]);
  } else if (sortBy === "name") {
    items.sort((a, b) => a.name.localeCompare(b.name));
  }

  const finalItems =
    typeof limit === "number" && limit > 0 ? items.slice(0, limit) : items;

  return {
    items: finalItems,
    meta: {
      entityKey,
      xKey,
      yKey,
      sizeKey,
    },
  };
};
