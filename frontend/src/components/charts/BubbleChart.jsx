import React, { memo, useRef, useMemo, useState, useCallback } from "react";
import ReactECharts from "echarts-for-react";

import NameChart from "../layouts/components/NameChart";
import Loading from "../commons/Loading";
import LoadingWorldCup from "../commons/LoadingWorldCup";
import NoData from "../commons/NoData";

import { formatKMB } from "../../utils/formatNumber";
import { LABEL_METRIC } from "../../utils/label";

import {
  useDashboardFilters,
  useDarkMode,
  useScreenLg,
  useScreenMd,
  useDashboardCrossFilters,
} from "../../context/DashboardFilterContext";

const EMPTY_ARRAY = [];

const DEFAULT_PALETTE = [
  "#0EA5E9",
  "#8B5CF6",
  "#10B981",
  "#F59E0B",
  "#EC4899",
  "#14B8A6",
  "#6366F1",
  "#F97316",
  "#06B6D4",
  "#84CC16",
  "#E11D48",
  "#3B82F6",
  "#A855F7",
  "#22C55E",
  "#EAB308",
  "#EF4444",
  "#64748B",
  "#0284C7",
  "#7C3AED",
  "#059669",
  "#D97706",
  "#DB2777",
  "#0D9488",
  "#4F46E5",
];

const DEFAULT_FONT_SIZE = {
  legend: 12,
  tooltip: 12,
  axisLabel: 12,
  dataLabel: 11,
};

const DEFAULT_FONT_WEIGHT = {
  legend: 500,
  tooltip: 400,
  axisLabel: 400,
  dataLabel: 500,
};

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });

const hexToRgb = (hex) => {
  if (typeof hex !== "string") return null;
  const cleaned = hex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(cleaned)) return null;
  const full =
    cleaned.length === 3
      ? cleaned
          .split("")
          .map((c) => c + c)
          .join("")
      : cleaned;
  const int = parseInt(full, 16);
  return {
    r: (int >> 16) & 255,
    g: (int >> 8) & 255,
    b: int & 255,
  };
};

const buildBubbleFill = (color, opacity = 0.85) => {
  const rgb = hexToRgb(color);
  if (!rgb) return color;

  const mix = (channel, target, ratio) =>
    Math.round(channel + (target - channel) * ratio);

  const highlight = `rgba(${mix(rgb.r, 255, 0.55)}, ${mix(rgb.g, 255, 0.55)}, ${mix(rgb.b, 255, 0.55)}, ${Math.min(1, opacity + 0.12)})`;
  const mid = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${opacity})`;
  const edge = `rgba(${mix(rgb.r, 15, 0.18)}, ${mix(rgb.g, 23, 0.18)}, ${mix(rgb.b, 42, 0.18)}, ${Math.min(1, opacity + 0.08)})`;

  return {
    type: "radial",
    x: 0.35,
    y: 0.32,
    r: 0.78,
    colorStops: [
      { offset: 0, color: highlight },
      { offset: 0.55, color: mid },
      { offset: 1, color: edge },
    ],
  };
};

/**
 * Component BubbleChart dựa trên ECharts (hỗ trợ Dark Mode, Responsive,
 * Zoom, Legend cuộn All/Inv, Quadrant trung bình, CrossFilter và Export Excel/PNG).
 */
const BubbleChart = ({
  data,
  height = 420,
  fontSize = DEFAULT_FONT_SIZE,
  fontFamily = '"Be Vietnam Pro", sans-serif',
  fontWeight = DEFAULT_FONT_WEIGHT,

  nameChart = "",
  description = false,
  displayName = true,
  fullScreen = false,
  refetch = undefined,

  xAxisLabel,
  yAxisLabel,

  colors = null,
  opacity = 0.85,
  minBubbleSize = 14,
  maxBubbleSize = 54,

  showLegend = true,
  legendTop = false,
  left = 175,

  showLabel = true,
  topLabelsCount = 6,
  showAverageLines = true,
  enableZoom = true,

  KMB = false,
  decimals = 0,
  xMin = null,
  yMin = null,

  crossFilter = false,
  keyChart = false,
  onBubbleClick,
}) => {
  const chartRef = useRef(null);

  const { appliedFilters, setAppliedFilters } = useDashboardFilters();
  const { value: darkMode } = useDarkMode();
  const { value: screenLg } = useScreenLg();
  const { value: screenMd } = useScreenMd();
  const { crossFilters, setCrossFilters } = useDashboardCrossFilters();

  const [selectedMap, setSelectedMap] = useState({});

  const isLoading = data === "isLoading";

  const rawItems = useMemo(() => {
    if (!data || isLoading) return EMPTY_ARRAY;
    if (Array.isArray(data)) return data;
    if (Array.isArray(data.items)) return data.items;
    return EMPTY_ARRAY;
  }, [data, isLoading]);

  const meta =
    !isLoading && data && !Array.isArray(data) ? data.meta || {} : {};

  const resolvedFontSize = { ...DEFAULT_FONT_SIZE, ...fontSize };
  const resolvedFontWeight = { ...DEFAULT_FONT_WEIGHT, ...fontWeight };

  const chartHeight = screenMd ? 300 : screenLg ? 360 : height;

  const axisFontSize = screenMd
    ? 10.5
    : screenLg
      ? 11
      : resolvedFontSize.axisLabel;

  const legendFontSize = screenMd
    ? 10.5
    : screenLg
      ? 11
      : resolvedFontSize.legend;

  const textColor = darkMode
    ? "rgba(255, 255, 255, 0.85)"
    : "rgba(97, 94, 131, 1)";
  const mainTextColor = darkMode ? "#f1f5f9" : "#1e1b39";
  const splitLineColor = darkMode
    ? "rgba(255, 255, 255, 0.14)"
    : "rgba(229, 229, 239, 1)";
  const axisLineColor = darkMode
    ? "rgba(255, 255, 255, 0.2)"
    : "rgba(0, 0, 0, 0.22)";

  const formatMetricValue = useCallback(
    (value, compact = KMB) => {
      if (!Number.isFinite(value)) return "—";
      if (compact) {
        return (value < 0 ? "-" : "") + formatKMB(Math.abs(value));
      }
      return value.toLocaleString(undefined, {
        maximumFractionDigits: decimals,
      });
    },
    [KMB, decimals],
  );

  // Sắp xếp item theo size giảm dần để Legend hiển thị kênh lớn lên đầu
  const items = useMemo(() => {
    return [...rawItems]
      .filter(
        (item) =>
          item &&
          item.name &&
          Number.isFinite(Number(item.x)) &&
          Number.isFinite(Number(item.y)),
      )
      .map((item) => ({
        ...item,
        x: Number(item.x),
        y: Number(item.y),
        size: Number.isFinite(Number(item.size))
          ? Math.max(0, Number(item.size))
          : Math.max(0, Number(item.y)),
      }))
      .sort((a, b) => b.size - a.size);
  }, [rawItems]);

  const colorMap = useMemo(() => {
    const palette =
      Array.isArray(colors) && colors.length > 0 ? colors : DEFAULT_PALETTE;
    const isColorObject =
      colors && typeof colors === "object" && !Array.isArray(colors);

    return items.reduce((acc, item, index) => {
      acc[item.name] =
        item.color ||
        (isColorObject && colors[item.name]) ||
        palette[index % palette.length];
      return acc;
    }, {});
  }, [items, colors]);

  // Tính min/max để scale diện tích bong bóng và giới hạn trục không âm
  const sizeStats = useMemo(() => {
    if (!items.length) {
      return { minSize: 0, maxSize: 0, avgX: 0, avgY: 0, minX: 0, minY: 0 };
    }

    let minSize = Infinity;
    let maxSize = -Infinity;
    let minX = Infinity;
    let minY = Infinity;
    let sumX = 0;
    let sumY = 0;

    items.forEach((item) => {
      minSize = Math.min(minSize, item.size);
      maxSize = Math.max(maxSize, item.size);
      minX = Math.min(minX, item.x);
      minY = Math.min(minY, item.y);
      sumX += item.x;
      sumY += item.y;
    });

    return {
      minSize,
      maxSize,
      avgX: sumX / items.length,
      avgY: sumY / items.length,
      minX,
      minY,
    };
  }, [items]);

  const resolvedBubbleBounds = useMemo(() => {
    const minPx = screenMd
      ? Math.max(8, minBubbleSize - 4)
      : screenLg
        ? Math.max(10, minBubbleSize - 2)
        : minBubbleSize;
    const maxPx = screenMd
      ? Math.max(24, maxBubbleSize - 18)
      : screenLg
        ? Math.max(32, maxBubbleSize - 10)
        : maxBubbleSize;

    return { minPx, maxPx };
  }, [minBubbleSize, maxBubbleSize, screenMd, screenLg]);

  const getBubbleDiameter = useCallback(
    (sizeVal) => {
      const { minSize, maxSize } = sizeStats;
      const { minPx, maxPx } = resolvedBubbleBounds;
      if (maxSize <= minSize) {
        return (minPx + maxPx) / 2;
      }
      const ratio = Math.sqrt(
        Math.max(0, sizeVal - minSize) / (maxSize - minSize),
      );
      return minPx + ratio * (maxPx - minPx);
    },
    [sizeStats, resolvedBubbleBounds],
  );

  // Danh sách các bong bóng nổi bật nhất để hiện nhãn mặc định tránh rối
  const topLabelNames = useMemo(() => {
    if (!showLabel || topLabelsCount === 0) return new Set();
    const visibleItems = items.filter(
      (item) => selectedMap[item.name] !== false,
    );
    if (topLabelsCount === null || topLabelsCount === undefined) {
      return new Set(visibleItems.map((item) => item.name));
    }
    const effectiveCount = screenMd
      ? Math.min(3, topLabelsCount)
      : screenLg
        ? Math.min(4, topLabelsCount)
        : topLabelsCount;
    return new Set(
      visibleItems.slice(0, effectiveCount).map((item) => item.name),
    );
  }, [items, selectedMap, showLabel, topLabelsCount, screenMd, screenLg]);

  const isMainChart = Boolean(keyChart) && crossFilters?.main === keyChart;
  const activeEntity =
    crossFilter && isMainChart ? appliedFilters?.[crossFilter]?.[0] : undefined;

  const handleLegendSelectChanged = useCallback((params) => {
    if (params?.selected) {
      setSelectedMap(params.selected);
    }
  }, []);

  const handleBubbleClick = useCallback(
    (params) => {
      if (
        params.componentType !== "series" ||
        params.seriesType !== "scatter"
      ) {
        return;
      }

      const clickedName = params.seriesName || params.name;
      const clickedItem = items.find((item) => item.name === clickedName);
      if (clickedItem) {
        onBubbleClick?.(clickedItem);
      }

      if (!crossFilter || !clickedName) return;

      const shouldClear =
        activeEntity !== undefined && activeEntity === clickedName;

      setAppliedFilters((previous) => {
        const current = previous || {};
        if (shouldClear) {
          const next = { ...current };
          delete next[crossFilter];
          return next;
        }
        return {
          ...current,
          [crossFilter]: [clickedName],
        };
      });

      if (!keyChart) return;

      setCrossFilters((previous) => {
        const current = previous || {};
        if (shouldClear) {
          const next = { ...current };
          delete next[keyChart];
          if (next.main === keyChart) {
            delete next.main;
          }
          return { ...next, skipNext: keyChart };
        }
        return {
          ...current,
          [keyChart]: crossFilter.endsWith("s")
            ? `${crossFilter.slice(0, -1)}Filters`
            : `${crossFilter}Filters`,
          main: keyChart,
          skipNext: null,
        };
      });
    },
    [
      items,
      onBubbleClick,
      crossFilter,
      activeEntity,
      keyChart,
      setAppliedFilters,
      setCrossFilters,
    ],
  );

  const onEvents = useMemo(
    () => ({
      click: handleBubbleClick,
      legendselectchanged: handleLegendSelectChanged,
    }),
    [handleBubbleClick, handleLegendSelectChanged],
  );

  // Trả dữ liệu dạng { labels, series } để NameChart export Excel
  const getEChartsData = useCallback(() => {
    const instance = chartRef.current?.getEchartsInstance();
    const legendSelected =
      instance?.getOption?.()?.legend?.[0]?.selected || selectedMap;

    const visibleItems = items.filter(
      (item) => legendSelected[item.name] !== false,
    );

    const xName = xAxisLabel || LABEL_METRIC[meta.xKey] || meta.xKey || "X";
    const yName = yAxisLabel || LABEL_METRIC[meta.yKey] || meta.yKey || "Y";
    const sizeName = LABEL_METRIC[meta.sizeKey] || meta.sizeKey || "";

    const exportSeries = [
      {
        name: xName,
        data: visibleItems.map((item) => item.x),
      },
      {
        name: yName,
        data: visibleItems.map((item) => item.y),
      },
    ];

    if (sizeName && sizeName !== yName && sizeName !== xName) {
      exportSeries.push({
        name: sizeName,
        data: visibleItems.map((item) => item.size),
      });
    }

    return {
      labels: visibleItems.map((item) => item.name),
      series: exportSeries,
    };
  }, [
    items,
    selectedMap,
    xAxisLabel,
    yAxisLabel,
    meta.xKey,
    meta.yKey,
    meta.sizeKey,
  ]);

  const option = useMemo(() => {
    const xTitle = xAxisLabel || LABEL_METRIC[meta.xKey] || meta.xKey || "";
    const yTitle = yAxisLabel || LABEL_METRIC[meta.yKey] || meta.yKey || "";
    const sizeTitle = LABEL_METRIC[meta.sizeKey] || meta.sizeKey || "";
    const resolvedXMin =
      xMin !== null && xMin !== undefined
        ? xMin
        : sizeStats.minX >= 0
          ? 0
          : undefined;
    const resolvedYMin =
      yMin !== null && yMin !== undefined
        ? yMin
        : sizeStats.minY >= 0
          ? 0
          : undefined;

    const isVerticalLegend = showLegend && !legendTop && !screenMd;
    const legendWidth = isVerticalLegend
      ? screenLg
        ? Math.max(135, left - 25)
        : left
      : 0;
    const hasSelection = activeEntity !== undefined && activeEntity !== null;

    const seriesList = items.map((item, idx) => {
      const baseColor = colorMap[item.name] || DEFAULT_PALETTE[0];
      const diameter = getBubbleDiameter(item.size);
      const isSelected = hasSelection && activeEntity === item.name;
      const shouldShowLabel =
        isSelected || (!hasSelection && topLabelNames.has(item.name));
      const itemOpacity = hasSelection ? (isSelected ? 1 : 0.22) : 1;

      const rank = idx + 1;

      return {
        name: item.name,
        type: "scatter",
        symbol: "circle",
        symbolSize: diameter,
        data: [
          {
            name: item.name,
            value: [item.x, item.y, item.size, rank],
          },
        ],
        itemStyle: {
          color: buildBubbleFill(baseColor, opacity),
          borderColor: isSelected
            ? darkMode
              ? "#5eead4"
              : "#0f172a"
            : darkMode
              ? "rgba(15, 23, 42, 0.8)"
              : "rgba(255, 255, 255, 0.9)",
          borderWidth: isSelected ? 2.5 : 1.5,
          shadowBlur: isSelected ? 18 : 10,
          shadowColor: isSelected
            ? baseColor
            : darkMode
              ? "rgba(0, 0, 0, 0.45)"
              : "rgba(15, 23, 42, 0.14)",
          opacity: itemOpacity,
        },
        labelLayout: {
          hideOverlap: true,
        },
        label: {
          show: shouldShowLabel,
          position: "top",
          distance: 5,
          formatter: item.name,
          fontSize: screenMd
            ? 10
            : screenLg
              ? 10.5
              : resolvedFontSize.dataLabel,
          fontWeight: isSelected ? 600 : resolvedFontWeight.dataLabel,
          fontFamily,
          color: mainTextColor,
          backgroundColor: darkMode
            ? "rgba(15, 23, 42, 0.72)"
            : "rgba(255, 255, 255, 0.82)",
          padding: [2, 6],
          borderRadius: 6,
        },
        emphasis: {
          focus: "series",
          scale: 1.18,
          itemStyle: {
            borderColor: darkMode ? "#ffffff" : "#0f172a",
            borderWidth: 2,
            shadowBlur: 20,
            shadowColor: baseColor,
            opacity: 1,
          },
          label: {
            show: true,
            position: "top",
            distance: 6,
            formatter: item.name,
            fontSize: screenMd
              ? 10.5
              : screenLg
                ? 11.5
                : resolvedFontSize.dataLabel + 1,
            fontWeight: 600,
            fontFamily,
            color: mainTextColor,
            backgroundColor: darkMode
              ? "rgba(15, 23, 42, 0.92)"
              : "rgba(255, 255, 255, 0.96)",
            borderColor: baseColor,
            borderWidth: 1,
            padding: [3, 8],
            borderRadius: 6,
          },
        },
        // Gắn đường tham chiếu trung bình ở series đầu tiên để không bị vẽ trùng
        ...(idx === 0 &&
          showAverageLines &&
          items.length > 1 && {
            markLine: {
              silent: true,
              symbol: ["none", "none"],
              lineStyle: {
                type: "dashed",
                width: 1,
                color: darkMode
                  ? "rgba(148, 163, 184, 0.45)"
                  : "rgba(100, 116, 139, 0.45)",
              },
              label: {
                show: !screenMd,
                fontSize: screenLg ? 10 : 10.5,
                fontFamily,
                color: darkMode ? "#cbd5e1" : "#475569",
                backgroundColor: darkMode
                  ? "rgba(15, 23, 42, 0.85)"
                  : "rgba(248, 250, 252, 0.9)",
                padding: [2, 6],
                borderRadius: 4,
              },
              data: [
                {
                  xAxis: sizeStats.avgX,
                  label: {
                    position: "insideEndTop",
                    formatter: `${xTitle ? `TB ${xTitle}` : "TB"}: ${formatMetricValue(sizeStats.avgX)}`,
                  },
                },
                {
                  yAxis: sizeStats.avgY,
                  label: {
                    position: "insideEndTop",
                    formatter: `${yTitle ? `TB ${yTitle}` : "TB"}: ${formatMetricValue(sizeStats.avgY)}`,
                  },
                },
              ],
            },
          }),
      };
    });

    const legendData = items.map((item) => {
      const color = colorMap[item.name] || DEFAULT_PALETTE[0];
      const isSelected = hasSelection && activeEntity === item.name;
      return {
        name: item.name,
        icon: "circle",
        itemStyle: {
          color,
          opacity: hasSelection ? (isSelected ? 1 : 0.4) : 1,
        },
        textStyle: {
          opacity: hasSelection ? (isSelected ? 1 : 0.4) : 1,
        },
      };
    });

    return {
      animationDuration: 450,
      animationEasingUpdate: "cubicOut",
      textStyle: { fontFamily },

      tooltip: {
        trigger: "item",
        confine: true,
        backgroundColor: darkMode ? "#152232" : "#ffffff",
        borderColor: darkMode ? "#334155" : "#e2e8f0",
        borderWidth: 1,
        padding: 0,
        extraCssText:
          "border-radius:12px;box-shadow:0 12px 32px rgba(15,23,42,0.16);overflow:hidden;",
        formatter: (params) => {
          const [xVal, yVal, sizeVal, rank] = params.value || [];
          const name = params.seriesName || params.name;
          const color = colorMap[name] || DEFAULT_PALETTE[0];

          const showSizeRow =
            Boolean(sizeTitle) && sizeTitle !== xTitle && sizeTitle !== yTitle;

          const tooltipBodySize = screenMd
            ? 10.5
            : screenLg
              ? 11
              : resolvedFontSize.tooltip;
          const tooltipTitleSize = screenMd
            ? 11
            : screenLg
              ? 12
              : resolvedFontSize.tooltip + 1;
          const tooltipRankSize = screenMd ? 9.5 : screenLg ? 10 : 10.5;
          const tooltipPadding = screenMd
            ? "8px 10px"
            : screenLg
              ? "10px 12px"
              : "12px 14px";
          const tooltipMinWidth = screenMd ? 150 : screenLg ? 170 : 185;

          return `
            <div style="padding:${tooltipPadding};min-width:${tooltipMinWidth}px;font-family:${escapeHtml(fontFamily)};">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid ${darkMode ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)"};">
                <div style="display:flex;align-items:center;gap:8px;">
                  <span style="width:10px;height:10px;border-radius:50%;background:${escapeHtml(color)};display:inline-block;flex-shrink:0;"></span>
                  <span style="font-weight:600;font-size:${tooltipTitleSize}px;color:${mainTextColor};">${escapeHtml(name)}</span>
                </div>
                <span style="font-size:${tooltipRankSize}px;font-weight:600;color:${darkMode ? "#94a3b8" : "#64748b"};">#${rank}</span>
              </div>
              <div style="display:flex;flex-direction:column;gap:5px;font-size:${tooltipBodySize}px;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;">
                  <span style="color:${darkMode ? "#94a3b8" : "#64748b"};">${escapeHtml(xTitle || "X")}:</span>
                  <span style="font-weight:600;color:${mainTextColor};">${escapeHtml(formatMetricValue(xVal))}</span>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;">
                  <span style="color:${darkMode ? "#94a3b8" : "#64748b"};">${escapeHtml(yTitle || "Y")}:</span>
                  <span style="font-weight:600;color:${mainTextColor};">${escapeHtml(formatMetricValue(yVal))}</span>
                </div>
                ${
                  showSizeRow
                    ? `
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;">
                    <span style="color:${darkMode ? "#94a3b8" : "#64748b"};">${escapeHtml(sizeTitle)}:</span>
                    <span style="font-weight:600;color:${mainTextColor};">${escapeHtml(formatMetricValue(sizeVal))}</span>
                  </div>
                `
                    : ""
                }
              </div>
            </div>
          `;
        },
      },

      legend: {
        show: showLegend,
        type: "scroll",
        orient: isVerticalLegend ? "vertical" : "horizontal",
        top: isVerticalLegend ? 8 : 0,
        bottom: isVerticalLegend ? (enableZoom ? 42 : 12) : undefined,
        left: 0,
        right: isVerticalLegend ? undefined : 0,
        width: isVerticalLegend ? legendWidth : undefined,
        align: "left",
        itemWidth: screenMd ? 10 : screenLg ? 12 : 13,
        itemHeight: screenMd ? 10 : screenLg ? 12 : 13,
        itemGap: isVerticalLegend ? 8 : 10,
        pageIconColor: darkMode ? "#e2e8f0" : "#334155",
        pageIconInactiveColor: darkMode ? "#475569" : "#cbd5e1",
        pageTextStyle: {
          color: textColor,
          fontSize: legendFontSize,
          fontFamily,
        },
        data: legendData,
        selected: selectedMap,
        textStyle: {
          fontSize: legendFontSize,
          color: textColor,
          fontWeight: resolvedFontWeight.legend,
          fontFamily,
          width: isVerticalLegend ? Math.max(85, legendWidth - 36) : undefined,
          overflow: isVerticalLegend ? "truncate" : "none",
        },
        selector: [
          { type: "all", title: "All" },
          { type: "inverse", title: "Inv" },
        ],
        selectorPosition: isVerticalLegend ? "start" : "end",
        selectorItemGap: 5,
        selectorButtonGap: 8,
        selectorLabel: {
          show: true,
          padding: [3, 8],
          borderRadius: 10,
          borderColor: darkMode
            ? "rgba(255, 255, 255, 0.2)"
            : "rgba(229, 229, 239, 1)",
          color: mainTextColor,
          fontWeight: 400,
          fontFamily,
          fontSize: legendFontSize,
        },
      },

      grid: {
        left: isVerticalLegend
          ? legendWidth + (screenLg ? 12 : 16)
          : yTitle
            ? screenMd
              ? 11
              : 16
            : screenMd
              ? 8
              : 16,
        right: screenMd ? 14 : screenLg ? 20 : 28,
        top: !showLegend
          ? screenMd
            ? 14
            : 20
          : isVerticalLegend
            ? 18
            : screenMd
              ? 40
              : 46,
        bottom: enableZoom
          ? !screenMd
            ? !screenLg
              ? xTitle
                ? "42px"
                : "30px"
              : xTitle
                ? "37px"
                : "25px"
            : xTitle
              ? "32px"
              : "20px"
          : xTitle
            ? "24px"
            : "1%",
        containLabel: true,
      },

      dataZoom: enableZoom
        ? [
            {
              type: "slider",
              show: true,
              xAxisIndex: 0,
              filterMode: "none",
              bottom: 0,
              left: isVerticalLegend
                ? legendWidth + (screenLg ? 18 : 24)
                : screenMd
                  ? 14
                  : 24,
              right: screenMd ? 14 : 24,
              height: !screenMd ? (!screenLg ? 20 : 15) : 10,
              borderRadius: 8,
              backgroundColor: darkMode
                ? "rgb(31, 60, 72)"
                : "rgb(223, 249, 245)",
              borderColor: darkMode
                ? "rgb(38, 128, 136)"
                : "rgb(205, 240, 246)",
              brushSelect: false,
              showDetail: false,
              handleSize: "100%",
              handleStyle: {
                color: "rgb(42, 198, 193)",
                borderColor: darkMode ? "rgba(28, 37, 52, 1)" : "#ffffff",
              },
              fillerColor: darkMode
                ? "rgb(38, 128, 136)"
                : "rgb(205, 240, 246)",
              dataBackground: {
                lineStyle: { opacity: 0.25, color: "rgb(42, 198, 193)" },
                areaStyle: { opacity: 0.15, color: "rgb(42, 198, 193)" },
              },
            },
            {
              type: "inside",
              xAxisIndex: 0,
              filterMode: "none",
              zoomOnMouseWheel: true,
              moveOnMouseMove: true,
              moveOnMouseWheel: false,
            },
            {
              type: "inside",
              yAxisIndex: 0,
              filterMode: "none",
              zoomOnMouseWheel: false,
              moveOnMouseMove: true,
            },
          ]
        : [],

      xAxis: {
        type: "value",
        name: xTitle,
        nameLocation: "middle",
        nameGap: !screenMd ? 25 : 24,
        nameTextStyle: {
          fontSize: axisFontSize,
          fontWeight: 500,
          fontFamily,
          color: textColor,
        },
        scale: resolvedXMin === undefined,
        min: resolvedXMin,
        boundaryGap: [resolvedXMin !== undefined ? 0 : "8%", "10%"],
        axisLine: {
          show: true,
          lineStyle: { color: axisLineColor },
        },
        axisTick: { show: true, lineStyle: { color: axisLineColor } },
        splitLine: {
          show: true,
          lineStyle: {
            color: splitLineColor,
            type: "dashed",
            width: 1,
          },
        },
        axisLabel: {
          formatter: (val) => formatMetricValue(val, KMB || screenMd),
          fontSize: axisFontSize,
          fontWeight: resolvedFontWeight.axisLabel,
          fontFamily,
          color: textColor,
        },
      },

      yAxis: {
        type: "value",
        name: yTitle,
        nameLocation: "middle",
        nameGap: screenMd ? 30 : screenLg ? 36 : 42,
        nameTextStyle: {
          fontSize: axisFontSize,
          fontWeight: 500,
          fontFamily,
          color: textColor,
        },
        scale: resolvedYMin === undefined,
        min: resolvedYMin,
        boundaryGap: [resolvedYMin !== undefined ? 0 : "8%", "12%"],
        axisLine: {
          show: true,
          lineStyle: { color: axisLineColor },
        },
        axisTick: { show: true, lineStyle: { color: axisLineColor } },
        splitLine: {
          show: true,
          lineStyle: {
            color: splitLineColor,
            type: "dashed",
            width: 1,
          },
        },
        axisLabel: {
          formatter: (val) => formatMetricValue(val, KMB || screenMd),
          fontSize: axisFontSize,
          fontWeight: resolvedFontWeight.axisLabel,
          fontFamily,
          color: textColor,
        },
      },

      series: seriesList,
    };
  }, [
    showLegend,
    legendTop,
    screenMd,
    screenLg,
    left,
    activeEntity,
    items,
    colorMap,
    getBubbleDiameter,
    topLabelNames,
    opacity,
    darkMode,
    resolvedFontSize.dataLabel,
    resolvedFontSize.tooltip,
    resolvedFontWeight.dataLabel,
    resolvedFontWeight.legend,
    resolvedFontWeight.axisLabel,
    fontFamily,
    mainTextColor,
    showAverageLines,
    sizeStats.avgX,
    sizeStats.avgY,
    sizeStats.minX,
    sizeStats.minY,
    xAxisLabel,
    yAxisLabel,
    meta.xKey,
    meta.yKey,
    meta.sizeKey,
    KMB,
    formatMetricValue,
    enableZoom,
    textColor,
    legendFontSize,
    selectedMap,
    axisFontSize,
    xMin,
    yMin,
    axisLineColor,
    splitLineColor,
  ]);

  const wrapperClassName = displayName
    ? "p-6 max-lg:p-5 max-md:p-4 bg-background-light dark:bg-background-chart-dark dark:border-background-white-15 transition-all duration-300 border border-border-black-10 rounded-2xl shadow-component"
    : "";

  const isWorldCup =
    typeof window !== "undefined" &&
    window.location.pathname.includes("/world-cup-2026");

  const hasData = items.length > 0;

  let content;
  if (isLoading) {
    content = isWorldCup ? (
      <LoadingWorldCup height={chartHeight} />
    ) : (
      <Loading height={chartHeight} />
    );
  } else if (!hasData) {
    content = <NoData height={chartHeight} />;
  } else {
    content = (
      <ReactECharts
        ref={chartRef}
        option={option}
        onEvents={onEvents}
        notMerge={true}
        style={{
          height: chartHeight,
          width: "100%",
        }}
        opts={{
          renderer: "canvas",
          locale: "VN",
        }}
      />
    );
  }

  return (
    <div className={wrapperClassName}>
      <NameChart
        nameChart={nameChart}
        description={description}
        display={displayName}
        fullScreen={fullScreen}
        refetch={refetch}
        getChartData={!isLoading && hasData ? getEChartsData : undefined}
      />

      {content}
    </div>
  );
};

export default memo(BubbleChart);
