import React, { memo, useRef, useCallback } from "react";
import ReactECharts from "echarts-for-react";
import NameChart from "../layouts/components/NameChart";
import Loading from "../commons/Loading";
import LoadingWorldCup from "../commons/LoadingWorldCup";
import {
  useDashboardFilters,
  useDarkMode,
  useScreenLg,
  useScreenMd,
  useDashboardCrossFilters,
} from "../../context/DashboardFilterContext";
import { formatKMB } from "../../utils/formatNumber";
import NoData from "../commons/NoData";
import { LABEL_METRIC } from "../../utils/label";

const BarChart = ({
  data,
  height,
  fontSize,
  fontFamily,
  colors,
  fontWeight,
  nameChart,
  description,
  orientation,
  displayName = true,
  enableZoom = true, // Option bật/tắt zoom
  maxVisibleItems = 12,
  colorZoom = "yellow",
  suffix = "",
  overflow = false,
  formatterValue = 0,
  heightPlus = 0,
  showPercent = false,
  crossFilter = false,
  keyChart = false,
  stack = false,
  isPercent = false,
  refetch = undefined,
}) => {
  const { value: darkMode, setValue: setDarkMode } = useDarkMode();
  const { value: screenLg, setValue: setScreenLg } = useScreenLg();
  const { value: screenMd, setValue: setScreenMd } = useScreenMd();
  const { appliedFilters, setAppliedFilters } = useDashboardFilters();
  const { crossFilters, setCrossFilters } = useDashboardCrossFilters();

  // console.log("BarChart " + nameChart);

  if (data === "isLoading") {
    return (
      <div
        className={`${displayName ? "p-6 max-md:p-4 bg-background-light dark:bg-background-chart-dark dark:border-background-white-15 transition-all duration-300 border border-border-black-10 rounded-2xl shadow-component" : ""}`}
      >
        <NameChart
          nameChart={nameChart}
          description={description}
          display={displayName}
          refetch={refetch}
        />
        {window.location.pathname.includes("/world-cup-2026") ? (
          <LoadingWorldCup
            height={(!screenMd ? (!screenLg ? height : 300) : 220) + heightPlus}
          />
        ) : (
          <Loading
            height={(!screenMd ? (!screenLg ? height : 300) : 220) + heightPlus}
          />
        )}
      </div>
    );
  } else if (!data) {
    return (
      <div
        className={`${displayName ? "p-6 max-md:p-4 bg-background-light dark:bg-background-chart-dark dark:border-background-white-15 transition-all duration-300 border border-border-black-10 rounded-2xl shadow-component" : ""}`}
      >
        <NameChart
          nameChart={nameChart}
          description={description}
          display={displayName}
          refetch={refetch}
        />
        <NoData
          height={(!screenMd ? (!screenLg ? height : 300) : 220) + heightPlus}
        />
      </div>
    );
  }

  const { labels = [], series: rawSeries = [] } = data;
  const series =
    isPercent && Array.isArray(rawSeries)
      ? rawSeries.map((item) => ({
          ...item,
          data: Array.isArray(item?.data)
            ? item.data.map((val) =>
                typeof val === "number" ? val * 100 : Number(val || 0) * 100,
              )
            : item?.data,
        }))
      : rawSeries;

  const chartRef = useRef(null);

  const isHorizontal = orientation === "horizontal";

  const parseDate = (dateStr) => {
    if (!dateStr || typeof dateStr !== "string") return new Date(0);

    // Split dd/mm/yyyy
    const [day, month, year] = dateStr.split("/").map(Number);
    return new Date(year, month - 1, day); // month 0-indexed
  };

  // Detect ngày từ labels
  const hasDates = labels.some((label) => /^\d{2}\/\d{2}\/\d{4}$/.test(label));

  const hasTimebands = labels.some((label) => {
    const match = label.match(/^(\d{2})-(\d{2})$/);
    if (!match) return false;

    const start = Number(match[1]);
    const end = Number(match[2]);

    return (
      start >= 0 && start <= 23 && end >= 0 && end <= 23 && end === start + 1
    );
  });

  const parseNumericLabel = (label) => {
    const numMatch = label.match(/^[\d\s,.+-]+$/); // Chỉ chứa số, space, dấu thập phân, dấu ±
    return numMatch
      ? parseFloat(label.replace(/[^\d.,-]/g, "").replace(",", "."))
      : NaN;
  };

  // Detect labels dạng số chuỗi
  const hasNumericLabels = labels.some((label) => {
    const num = parseNumericLabel(label);
    return !isNaN(num);
  });

  // Sắp xếp series: khi có stack thì sort theo tổng số bên trong stack giảm dần
  const orderedSeries = React.useMemo(() => {
    if (!stack || !Array.isArray(series) || series.length <= 1) {
      return series;
    }

    return [...series].sort((a, b) => {
      const totalA = (a.data || []).reduce(
        (sum, v) => sum + (Number(v) || 0),
        0,
      );
      const totalB = (b.data || []).reduce(
        (sum, v) => sum + (Number(v) || 0),
        0,
      );
      return totalB - totalA;
    });
  }, [series, stack]);

  const sorted = React.useMemo(() => {
    // Khi có stack: sort labels theo tổng số bên trong stack giảm dần (trừ trường hợp labels là ngày dd/mm/yyyy)
    if (stack) {
      if (hasDates) {
        return labels
          .map((label, index) => {
            const total = series.reduce(
              (sum, s) => sum + (Number(s.data?.[index]) || 0),
              0,
            );
            return { label, index, total, date: parseDate(label) };
          })
          .sort((a, b) => a.date - b.date);
      }

      return labels
        .map((label, index) => {
          const total = series.reduce(
            (sum, s) => sum + (Number(s.data?.[index]) || 0),
            0,
          );
          return { label, index, total };
        })
        .sort((a, b) => b.total - a.total);
    }

    if (hasDates) {
      // Sort theo ngày tăng dần
      return labels
        .map((label, index) => {
          const total = series.reduce(
            (sum, s) => sum + (Number(s.data?.[index]) || 0),
            0,
          );
          return { label, index, total, date: parseDate(label) };
        })
        .sort((a, b) => a.date - b.date);
    }

    if (hasTimebands) {
      return labels
        .map((label, index) => {
          const match = label.match(/^(\d{2})-(\d{2})$/);
          const start = match ? Number(match[1]) : 0;
          const total = series.reduce(
            (sum, s) => sum + (Number(s.data?.[index]) || 0),
            0,
          );
          return { label, index, total, start };
        })
        .sort((a, b) => a.start - b.start);
    }

    if (hasNumericLabels) {
      return labels
        .map((label, index) => {
          const num = parseNumericLabel(label);
          const total = series.reduce(
            (sum, s) => sum + (Number(s.data?.[index]) || 0),
            0,
          );
          return { label, index, total, num: isNaN(num) ? 0 : num };
        })
        .sort((a, b) => a.num - b.num);
    }

    // Default: Sort by total giảm dần
    return labels
      .map((label, index) => {
        const total = series.reduce(
          (sum, s) => sum + (Number(s.data?.[index]) || 0),
          0,
        );
        return { label, index, total };
      })
      .sort((a, b) => b.total - a.total);
  }, [labels, series, stack, hasDates, hasTimebands, hasNumericLabels]);

  const sortedLabels = sorted.map((i) => i.label);
  const sortedSeries = React.useMemo(() => {
    const baseSeries = orderedSeries.map((s) => ({
      ...s,
      data: sorted.map((i) => s.data?.[i.index] || 0),
    }));

    if (!showPercent) return baseSeries;

    return baseSeries.map((s, seriesIdx) => ({
      ...s,
      originalData: baseSeries[seriesIdx].data, // ✅ giữ value gốc nếu cần tooltip
      data: baseSeries[seriesIdx].data.map((value, dataIndex) => {
        const total = baseSeries.reduce(
          (sum, item) => sum + (item.data?.[dataIndex] || 0),
          0,
        );
        return total > 0 ? Number(((value / total) * 100).toFixed(2)) : 0;
      }),
    }));
  }, [orderedSeries, sorted, showPercent]);

  const topSeriesIndex = sortedSeries.length - 1;

  // Tính toán có cần dataZoom hay không
  const needsScroll =
    maxVisibleItems != true
      ? enableZoom && sortedLabels.length > maxVisibleItems
      : true;
  const zoomEndPercent =
    maxVisibleItems != true
      ? needsScroll
        ? Math.round((maxVisibleItems / sortedLabels.length) * 100)
        : 100
      : 100;

  // ✅ SỬA ĐOẠN NÀY
  const getEChartsData = useCallback(() => {
    if (!chartRef.current) {
      return { labels: sortedLabels, series: sortedSeries };
    }

    try {
      const instance = chartRef.current.getEchartsInstance();
      const option = instance.getOption();

      // ✅ lấy trạng thái legend hiện tại
      const legendSelected = option.legend?.[0]?.selected || {};

      // ✅ lấy dataZoom hiện tại
      const dataZoom = option.dataZoom?.[0];

      let startIndex = 0;
      let endIndex = sortedLabels.length;

      // ✅ tính range đúng theo zoom
      if (needsScroll && dataZoom) {
        const start = dataZoom.start ?? 0;
        const end = dataZoom.end ?? 100;

        startIndex = Math.floor((start / 100) * sortedLabels.length);

        // ✅ FIX: phải ceil để không bị mất item cuối
        endIndex = Math.ceil((end / 100) * sortedLabels.length);

        // ✅ FIX: không vượt quá length
        endIndex = Math.min(endIndex, sortedLabels.length);
      }

      // ✅ labels đang hiển thị
      const visibleLabels = sortedLabels.slice(startIndex, endIndex);

      // ✅ FIX: lấy data từ sortedSeries gốc thay vì option.series
      const visibleSeries = sortedSeries
        .filter((seriesItem) => legendSelected[seriesItem.name] !== false)
        .map((seriesItem) => ({
          name: seriesItem.name,

          // ✅ FIX: slice đúng range zoom
          data: seriesItem.data.slice(startIndex, endIndex),
        }));

      return {
        labels: visibleLabels,
        series: visibleSeries,
      };
    } catch (error) {
      console.error("Lỗi lấy BarChart data:", error);

      return {
        labels: sortedLabels,
        series: sortedSeries,
      };
    }
  }, [sortedLabels, sortedSeries, needsScroll]);

  const DEFAULT_COLORS = [
    "#5470c6",
    "#91cc75",
    "#fac858",
    "#ee6666",
    "#73c0de",
    "#3ba272",
    "#fc8452",
    "#9a60b4",
    "#ea7ccc",
    "#c23531",
  ];

  const getSeriesColor = (seriesItem, idx) => {
    if (Array.isArray(colors)) {
      return colors[idx];
    }

    if (colors && typeof colors === "object") {
      return (
        colors[seriesItem.name] || colors[seriesItem.label] || DEFAULT_COLORS[0]
      );
    }

    return DEFAULT_COLORS[idx % DEFAULT_COLORS.length];
  };

  const formatPercentValue = (value, total) => {
    if (!total || total <= 0) return `0.${"0".repeat(2)}%`;
    return `${((value / total) * 100).toFixed(2)}%`;
  };

  const getVisibleEdgeIndexes = (dataIndex) => {
    let posFirst = -1;
    let posLast = -1;
    let negFirst = -1;
    let negLast = -1;

    sortedSeries.forEach((seriesItem, idx) => {
      const value = Number(seriesItem.data?.[dataIndex] || 0);
      if (value > 0) {
        if (posFirst === -1) posFirst = idx;
        posLast = idx;
      } else if (value < 0) {
        if (negFirst === -1) negFirst = idx;
        negLast = idx;
      }
    });

    return { posFirst, posLast, negFirst, negLast };
  };

  const [activeBar, setActiveBar] = React.useState("");
  const [inActiveBar, setInActiveBar] = React.useState(false);
  const [click, setClick] = React.useState(false);

  const onEvents = {
    click: (params) => {
      if (params.componentType === "series" && crossFilter) {
        if (stack) {
          var crossFilterValue = params.seriesName;
        } else {
          var crossFilterValue = params.name.replace("\n", " ");
        }
        const crossFilterValues = [
          crossFilter === "timebands"
            ? crossFilterValue.replace(
                /(\d{1,2})\s*-\s*(\d{1,2})/g,
                (_, a, b) => `${Number(a)}h - ${Number(b)}h`,
              )
            : crossFilterValue,
        ];
        if (appliedFilters?.[crossFilter]?.[0] !== crossFilterValues[0]) {
          const transformed = {
            ...appliedFilters,
            [crossFilter]: crossFilterValues,
          };
          setAppliedFilters(transformed);

          if (keyChart) {
            if (crossFilters) {
              setCrossFilters({
                ...crossFilters,
                [keyChart]: crossFilter.slice(0, -1) + "Filters",
                main: keyChart,
                skipNext: null,
              });
            } else {
              setCrossFilters({
                [keyChart]: crossFilter.slice(0, -1) + "Filters",
                main: keyChart,
                skipNext: null,
              });
            }
          }
          setClick(true);
          setActiveBar((prev) =>
            prev === crossFilterValue ? "" : crossFilterValue,
          );
          setInActiveBar((prev) =>
            activeBar === crossFilterValue ? false : true,
          );
        } else if (click) {
          setClick(false);
          const { [crossFilter]: removed, ...rest } = appliedFilters || {};
          setAppliedFilters(rest);
          if (keyChart) {
            if (crossFilters) {
              const { [keyChart]: _, main: __, ...rest } = crossFilters;
              setCrossFilters({ ...rest, skipNext: keyChart });
            }
          }
          setActiveBar((prev) =>
            prev === crossFilterValue ? "" : crossFilterValue,
          );
          setInActiveBar((prev) =>
            activeBar === crossFilterValue ? false : true,
          );
        }
      }
    },
  };

  const legendData = sortedSeries.map((s) => {
    const isActive = activeBar === s.name;
    const isDim = inActiveBar && crossFilters?.main === keyChart;

    return {
      name: s.name,
      icon: "circle",
      itemStyle: {
        opacity: isActive ? 1 : isDim ? 0.5 : 1,
      },
      textStyle: {
        opacity: isActive ? 1 : isDim ? 0.5 : 1,
      },
    };
  });

  // ECHARTS OPTION
  const option = {
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow", shadowStyle: { opacity: 0.1 } },
      backgroundColor: "rgba(255, 255, 255, 1)",
      borderWidth: 0,
      textStyle: {
        fontSize: !screenMd
          ? !screenLg
            ? fontSize.tooltip
            : "11px"
          : "10.5px",
        color: "rgba(0, 0, 0, 0.7)",
        fontWeight: fontWeight.tooltip,
        fontFamily: fontFamily,
      },
      formatter: (params) => {
        const visibleParams = params
          .filter(
            (p) =>
              p.value &&
              p.value !== 0 &&
              p.value !== null &&
              p.value !== undefined,
          )
          .sort((a, b) => b.value - a.value);

        const total = visibleParams.reduce((sum, p) => sum + p.value, 0);
        const absTotal = visibleParams.reduce(
          (sum, p) => sum + Math.abs(p.value),
          0,
        );

        if (visibleParams.length === 0) return "";

        return `
          <div style="padding: ${!screenMd ? (!screenLg ? "12" : "11") : "4"}px ${!screenMd ? (!screenLg ? "16" : "15") : "8"}px; box-shadow: 0 ${!screenMd ? (!screenLg ? "4" : "3") : "2"}px ${!screenMd ? (!screenLg ? "12" : "11") : "4"}px rgba(0,0,0,0.1);">
            <div style="font-weight: 500; font-size: ${!screenMd ? (!screenLg ? "13" : "12") : "11"}px; color: rgba(0, 0, 0, 0.7);">
              ${visibleParams[0].name}
            </div>
            ${visibleParams
              .map((p) => {
                const percent =
                  absTotal > 0
                    ? ((Math.abs(p.value) / absTotal) * 100).toFixed(2)
                    : 0;
                return `
                <div style="margin: 2px 0; display: flex; align-items: center;">
                  ${p.marker}
                  <span style="font-weight: 500; font-size: ${!screenMd ? (!screenLg ? "12" : "11") : "10.5"}px; margin-right: 4px; color: rgba(0, 0, 0, 0.7);">${LABEL_METRIC[p.seriesName] || p.seriesName}:</span> 
                  <span style="font-size: ${!screenMd ? (!screenLg ? "12" : "11") : "10.5"}px; font-weight: 400; color: rgba(0, 0, 0, 0.7);">
                    ${(isPercent && p.value > 0 ? "+" : "") + p.value.toLocaleString(undefined, { maximumFractionDigits: showPercent || isPercent ? 2 : formatterValue })}${showPercent || isPercent ? "%" : ""} ${suffix} ${topSeriesIndex != 0 ? ` <span style="font-size: ${!screenMd ? (!screenLg ? "11" : "10.5") : "10"}px;">(${percent}%)</span>` : ""}
                  </span>
                </div>
              `;
              })
              .join("")}
            ${
              topSeriesIndex != 0
                ? `
              <hr style="margin: ${!screenMd ? (!screenLg ? "5" : "4.5") : "4"}px 0; border: none; height: 1px; background: rgba(0, 0, 0, 0.1);">
              <div style="font-weight: 600; color: #059669; font-size: ${!screenMd ? (!screenLg ? "12" : "11") : "10.5"}px;">
                <span>Tổng:</span> <span>${total.toLocaleString(undefined, { maximumFractionDigits: showPercent || isPercent ? 2 : formatterValue })}${showPercent || isPercent ? "%" : ""} ${suffix}</span>
              </div>
            `
                : ""
            }
          </div>
        `;
      },
    },

    // Thêm dataZoom nếu enableZoom = true
    dataZoom: needsScroll
      ? [
          {
            type: "slider",
            show: true,
            [isHorizontal ? "yAxisIndex" : "xAxisIndex"]: 0,
            start: 0,
            end: zoomEndPercent,
            [isHorizontal ? "right" : "bottom"]: isHorizontal ? 0 : 0,
            [isHorizontal ? "width" : "height"]: !screenMd
              ? !screenLg
                ? 20
                : 15
              : 10,
            brushSelect: false,
            handleSize: "100%",
            backgroundColor:
              colorZoom == "yellow"
                ? !darkMode
                  ? "rgba(255, 247, 217, 1)"
                  : "rgb(62, 63, 45)"
                : !darkMode
                  ? "rgba(254, 226, 226, 1)"
                  : "rgb(45, 29, 29)",
            borderColor:
              colorZoom == "yellow"
                ? !darkMode
                  ? "rgb(252, 233, 167)"
                  : "rgb(159, 135, 39)"
                : !darkMode
                  ? "rgba(255, 185, 187, 1)"
                  : "rgb(153, 80, 80)",
            borderRadius: 8,
            handleStyle: {
              color:
                colorZoom == "yellow"
                  ? "rgba(255, 204, 0, 1)"
                  : "rgba(255, 56, 60, 1)",
              borderColor: !darkMode
                ? "rgba(255, 255, 255, 1)"
                : "rgba(28, 37, 52, 1)",
            },
            textStyle: {
              fontSize: !screenMd
                ? !screenLg
                  ? fontSize.axisLabel
                  : "11px"
                : "10.5px",
              color: !darkMode
                ? "rgba(0, 0, 0, 0.7)"
                : "rgba(255, 255, 255, 0.8)",
              fontWeight: 500,
              fontFamily: fontFamily,
            },
            emphasis: {
              handleStyle: {
                color: !darkMode
                  ? "rgba(255, 255, 255, 1)"
                  : "rgba(28, 37, 52, 1)",
                borderColor:
                  colorZoom == "yellow"
                    ? "rgba(255, 204, 0, 1)"
                    : "rgba(255, 56, 60, 1)",
              },
            },
            fillerColor:
              colorZoom == "yellow"
                ? !darkMode
                  ? "rgb(252, 233, 167)"
                  : "rgb(159, 135, 39)"
                : darkMode
                  ? "rgb(153, 80, 80)"
                  : "rgba(255, 185, 187, 1)",
            dataBackground: {
              lineStyle: {
                color:
                  colorZoom == "yellow"
                    ? "rgba(255, 204, 0, 1)"
                    : "rgba(255, 56, 60, 1)",
                opacity: 0.2,
              },
              areaStyle: {
                color:
                  colorZoom == "yellow"
                    ? "rgba(255, 204, 0, 1)"
                    : "rgba(255, 56, 60, 1)",
                opacity: 0.2,
              },
            },
          },
          {
            type: "inside",
            [isHorizontal ? "yAxisIndex" : "xAxisIndex"]: 0,
            start: 0,
            end: zoomEndPercent,
            zoomOnMouseWheel: true,
            moveOnMouseMove: true,
            moveOnMouseWheel: false,
          },
        ]
      : [],

    legend: {
      type: "scroll", // ✅ Cho phép cuộn ngang
      show: topSeriesIndex !== 0 ? true : false,
      top: needsScroll && !isHorizontal ? 0 : 0,
      left: 0,
      itemWidth: !screenMd ? (!screenLg ? 14 : 12) : 10,
      itemHeight: !screenMd ? (!screenLg ? 14 : 12) : 10,
      itemGap: 10,
      data: legendData,
      formatter: (name) => LABEL_METRIC[name] || name,
      textStyle: {
        fontSize: !screenMd ? (!screenLg ? fontSize.legend : "11px") : "10.5px",
        color: !darkMode ? "rgba(30, 27, 57, 1)" : "rgba(255, 255, 255, 0.8)",
        fontWeight: fontWeight.legend,
        letterSpacing: "0.1px",
        fontFamily: fontFamily,
      },
      icon: "circle",
    },

    grid: {
      left: !screenMd ? "1%" : "1.5%",
      right: isHorizontal
        ? needsScroll
          ? !screenMd
            ? !screenLg
              ? "12%"
              : "11%"
            : "10%"
          : !screenMd
            ? !screenLg
              ? "10%"
              : "9.5%"
            : "9%"
        : "1%",
      bottom: isHorizontal
        ? "1%"
        : needsScroll
          ? !screenMd
            ? !screenLg
              ? "30px"
              : "25px"
            : "20px"
          : "1%",
      top:
        topSeriesIndex !== 0
          ? !screenMd
            ? !screenLg
              ? 39
              : 37
            : isHorizontal
              ? 27
              : 36
          : !isHorizontal
            ? "6%"
            : "1%",
      containLabel: true,
    },

    xAxis: isHorizontal
      ? {
          type: "value",
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: {
            show: true,
            lineStyle: {
              color: !darkMode ? "rgba(229, 229, 239, 1)" : "rgb(61, 69, 82)",
              type: "dashed",
              width: 1,
              opacity: 1,
            },
          },
          axisLabel: {
            formatter: (v) =>
              (showPercent || isPercent
                ? `${Number(v).toFixed(0)}%`
                : !screenMd
                  ? v.toLocaleString(undefined, { maximumFractionDigits: 0 })
                  : formatKMB(v)) +
              " " +
              suffix,
            fontSize: !screenMd
              ? !screenLg
                ? fontSize.axisLabel
                : "11px"
              : "10.5px",
            color: !darkMode
              ? "rgba(0, 0, 0, 0.7)"
              : "rgba(255, 255, 255, 0.8)",
            fontWeight: fontWeight.axisLabel,
            fontFamily: fontFamily,
          },
        }
      : {
          type: "category",
          data: sortedLabels,
          axisLine: {
            show: true,
            lineStyle: {
              color: !darkMode
                ? "rgba(0, 0, 0, 0.2)"
                : "rgba(255, 255, 255, 0.2)",
            },
          },
          axisTick: { show: false },
          axisLabel: {
            fontSize: !screenMd
              ? !screenLg
                ? fontSize.axisLabel
                : "11px"
              : "10.5px",
            color: !darkMode
              ? "rgba(0, 0, 0, 0.7)"
              : "rgba(255, 255, 255, 0.8)",
            fontWeight: fontWeight.axisLabel,
            rotate: 0,
            interval: "auto",
            fontFamily: fontFamily,
          },
          splitLine: { show: false },
        },

    yAxis: isHorizontal
      ? {
          type: "category",
          data: sortedLabels,
          inverse: true,
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: {
            formatter: (value) => {
              if (typeof value !== "string" || !overflow || !screenMd)
                return value;
              return value.length > 15 ? value.slice(0, 15) + "..." : value;
            },
            // show:  !screenMd ? true : false,
            fontSize: !screenMd
              ? !screenLg
                ? fontSize.axisLabel
                : "11px"
              : "10.5px",
            color: !darkMode
              ? "rgba(0, 0, 0, 0.7)"
              : "rgba(255, 255, 255, 0.8)",
            fontWeight: fontWeight.axisLabel,
            fontFamily: fontFamily,
          },
          splitLine: { show: false },
        }
      : {
          type: "value",
          axisLine: {
            show: true,
            lineStyle: {
              color: !darkMode
                ? "rgba(0, 0, 0, 0.2)"
                : "rgba(255, 255, 255, 0.2)",
            },
          },
          axisTick: { show: false },
          splitLine: {
            show: true,
            lineStyle: {
              color: !darkMode ? "rgba(229, 229, 239, 1)" : "rgb(61, 69, 82)",
              type: "dashed",
              width: 1,
              opacity: 1,
            },
          },
          axisLabel: {
            formatter: (v) =>
              (showPercent || isPercent
                ? `${Number(v).toFixed(0)}%`
                : !screenMd
                  ? v.toLocaleString(undefined, { maximumFractionDigits: 0 })
                  : formatKMB(v)) +
              " " +
              suffix,
            fontSize: !screenMd
              ? !screenLg
                ? fontSize.axisLabel
                : "11px"
              : "10.5px",
            color: !darkMode
              ? "rgba(0, 0, 0, 0.7)"
              : "rgba(255, 255, 255, 0.8)",
            fontWeight: fontWeight.axisLabel,
            fontFamily: fontFamily,
          },
        },

    series: sortedSeries.map((s, idx) => ({
      ...s,
      type: "bar",
      stack: "total",
      barWidth: "70%",
      barMaxWidth: !screenMd ? (!screenLg ? 300 : 250) : 200,
      barGap: 0,
      barCategoryGap: "25%",
      itemStyle: {
        color: getSeriesColor(s, idx),
      },
      data: s.data.map((value, dataIndex) => {
        const activeSeries = stack
          ? s.name
          : sortedLabels[dataIndex].replace("\n", " ");

        const { posFirst, posLast, negFirst, negLast } =
          getVisibleEdgeIndexes(dataIndex);
        const numValue = Number(value || 0);
        const isActive = activeBar === activeSeries;

        let barBorderRadius = [0, 0, 0, 0];

        if (numValue > 0) {
          if (posFirst === posLast) {
            barBorderRadius = isHorizontal ? [8, 8, 8, 8] : [8, 8, 0, 0];
          } else if (idx === posFirst) {
            barBorderRadius = isHorizontal ? [8, 0, 0, 8] : [0, 0, 0, 0];
          } else if (idx === posLast) {
            barBorderRadius = isHorizontal ? [0, 8, 8, 0] : [8, 8, 0, 0];
          }
        } else if (numValue < 0) {
          if (negFirst === negLast) {
            barBorderRadius = isHorizontal ? [8, 8, 8, 8] : [0, 0, 8, 8];
          } else if (idx === negFirst) {
            barBorderRadius = isHorizontal ? [0, 8, 8, 0] : [0, 0, 0, 0];
          } else if (idx === negLast) {
            barBorderRadius = isHorizontal ? [8, 0, 0, 8] : [0, 0, 8, 8];
          }
        }

        return {
          value: numValue,
          itemStyle: {
            barBorderRadius,
            borderWidth: isActive && numValue > 0 ? (stack ? 1 : 2) : 0,
            borderColor: isActive ? "rgba(255, 255, 255, 1)" : "transparent",
            shadowBlur: isActive ? 15 : 0,
            shadowColor: isActive
              ? !darkMode
                ? "rgba(0,0,0,0.15)"
                : "rgba(255,255,255,0.2)"
              : "transparent",
            opacity: isActive
              ? 1
              : inActiveBar && crossFilters?.main === keyChart
                ? 0.5
                : 1,
          },
          label: {
            opacity: isActive
              ? 1
              : inActiveBar && crossFilters?.main === keyChart
                ? 0.5
                : 1,
            ...(!showPercent && numValue < 0
              ? {
                  position: isHorizontal ? "left" : "bottom",
                  offset: isHorizontal
                    ? [!screenMd ? (!screenLg ? -3 : -2) : 0, 0]
                    : [0, !screenMd ? (!screenLg ? 3 : 2) : 0],
                }
              : {}),
          },
          emphasis: {
            label: {
              opacity: 1,
            },
          },
        };
      }),
      emphasis: {
        itemStyle: {
          shadowBlur: 15,
          shadowColor: !darkMode ? "rgba(0,0,0,0.15)" : "rgba(255,255,255,0.2)",
          opacity: 0.9,
        },
      },
      label: {
        show: true,
        position: showPercent ? "inside" : isHorizontal ? "right" : "top",
        offset: showPercent
          ? [0, -1]
          : isHorizontal
            ? [!screenMd ? (!screenLg ? 3 : 2) : 0, 0]
            : [0, !screenMd ? (!screenLg ? -3 : -2) : 0],
        formatter: (params) => {
          const dataIndex = params.dataIndex;
          const seriesIndex = params.seriesIndex;

          // Lấy chart instance
          const chartInstance = chartRef.current?.getEchartsInstance();
          if (!chartInstance) return "";

          // Tính tổng của các series đang hiển thị
          let total = 0;
          let absTotal = 0;
          let highestPositiveIndex = -1;
          let highestNegativeIndex = -1;

          // Lấy option hiện tại để check series nào đang visible
          const currentOption = chartInstance.getOption();
          const legendSelected = currentOption.legend?.[0]?.selected || {};

          // Tính tổng các series visible và tìm series ngoài cùng cho cả phần dương / âm
          sortedSeries.forEach((ss, i) => {
            const seriesName = ss.name;
            if (legendSelected[seriesName] !== false) {
              const value = Number(ss.data?.[dataIndex] || 0);
              total += value;
              absTotal += Math.abs(value);
              if (value > 0) highestPositiveIndex = i;
              if (value < 0) highestNegativeIndex = i;
            }
          });

          const currentValue = Number(
            sortedSeries[seriesIndex]?.data?.[dataIndex] || 0,
          );
          if (currentValue === 0 || absTotal === 0) return "";

          if (showPercent) {
            const percent = ((Math.abs(currentValue) / absTotal) * 100).toFixed(
              2,
            );
            return `${percent}%`;
          }

          const targetSeriesIndex =
            total >= 0
              ? highestPositiveIndex !== -1
                ? highestPositiveIndex
                : highestNegativeIndex
              : highestNegativeIndex !== -1
                ? highestNegativeIndex
                : highestPositiveIndex;

          if (
            seriesIndex === targetSeriesIndex &&
            (total !== 0 || absTotal > 0)
          ) {
            return (
              (!screenMd || formatterValue > 0 || isPercent
                ? (isPercent && total > 0 ? "+" : "") +
                  total.toLocaleString(undefined, {
                    maximumFractionDigits: isPercent ? 2 : formatterValue,
                  }) +
                  (isPercent ? "%" : "")
                : (total < 0 ? "-" : "") + formatKMB(Math.abs(total))) +
              " " +
              suffix
            );
          }
          return "";
        },
        fontSize: !screenMd
          ? !screenLg
            ? fontSize.dataLabel
            : "11px"
          : "10.5px",
        fontWeight: fontWeight.dataLabel,
        fontFamily: fontFamily,
        color: !darkMode ? "rgba(0, 0, 0, 0.7)" : "rgba(255, 255, 255, 0.8)",
        shadowBlur: 4,
        shadowColor: !darkMode ? "rgba(0, 0, 0, 0.1)" : "rgba(0, 0, 0, 4)",
      },
    })),
  };

  return (
    <div
      className={`${displayName ? "p-6 max-md:p-4 bg-background-light dark:bg-background-chart-dark dark:border-background-white-15 transition-all duration-300 border border-border-black-10 rounded-2xl shadow-component" : ""}`}
    >
      <NameChart
        nameChart={nameChart}
        description={description}
        display={displayName}
        getChartData={getEChartsData}
        refetch={refetch}
      />
      <ReactECharts
        ref={chartRef}
        option={option}
        onEvents={onEvents}
        style={{
          height: (!screenMd ? (!screenLg ? height : 300) : 220) + heightPlus,
          width: "100%",
        }}
        opts={{
          renderer: "canvas",
          locale: "VN",
        }}
      />
    </div>
  );
};

export default React.memo(BarChart);
