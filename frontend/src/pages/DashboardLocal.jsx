import React, { useCallback, useEffect, useMemo, useState } from "react";
import NumberCard from "../components/charts/NumberCard";
import FilterLocal from "../components/layouts/filters/FilterLocal";
import { METRICS, METRIC_SPOTS } from "../utils/metricInfor";
import { CUSTOM_CHART } from "../utils/customChart";
import { formatNumber } from "../utils/formatNumber";
import { transformBarChartData } from "../utils/transformApiBartChart";
import BarChart from "../components/charts/BarChart";
import { useDashboardData } from "../hooks/useDashboardDataLocal";
import ChildTabs from "../components/layouts/components/ChildTabs";
import { CUSTOM_TAB } from "../utils/customTab";
import TableChart from "../components/charts/TableChart";
import { transformTableChartData } from "../utils/transformApiTableChart";
import MixedChart from "../components/charts/MixedChart";
import { transformMixedChartData } from "../utils/transformApiMixedChart";
import ParentTabs from "../components/layouts/components/ParentTabs";
import LineChart from "../components/charts/LineChart";
import NormalTabs from "../components/layouts/components/NormalTabs";
import { transformTreeMapData } from "../utils/transformApiTreeMapChart";
import TreeMapChart from "../components/charts/TreeMapChart";
import PieChart from "../components/charts/PieChart";
import { transformPieChartData } from "../utils/transfromApiPieChart";
import Footer from "../components/layouts/footers/Footer";
import { DashboardFilterProvider } from "../context/DashboardFilterContext";
import Header from "../components/layouts/headers/Header";
import BreadCrumb from "../components/layouts/headers/BreadCrumb";
import InforTab from "../components/layouts/headers/InforTab";
import InforFilter from "../components/layouts/headers/InforFilter";
import ChatBot from "../components/layouts/components/ChatBot";
import HeatMap from "../components/charts/HeatMap";
import { transformApiHeatMapData } from "../utils/transformApiHeatMap";
import { LABEL_LOCAL } from "../utils/label";
import PivotTableChart from "../components/charts/PivotTableChart";
import BubbleChart from "../components/charts/BubbleChart";
import { transformBubbleChartData } from "../utils/transformApiBubbleChart";
import {
  useDarkMode,
  useIsOpen,
  useScreenMd,
  useHorizontal,
  useDashboardFilters,
} from "../context/DashboardFilterContext";
import NumberWithTrendChart from "../components/charts/NumberWithTrendChart";
import NameChart from "../components/layouts/components/NameChart";
import { transformNumberWithTrendData } from "../utils/transfromApiNumberWithTrendChart";
import iconOverview from "../assets/icon_overview.png";
import iconChannel from "../assets/icon_channel.png";
import iconProgram from "../assets/icon_program.png";
import iconRatingByMinute from "../assets/icon_rating_by_minute.png";
import iconOverviewDark from "../assets/icon_overview_dark.png";
import iconChannelDark from "../assets/icon_channel_dark.png";
import iconProgramDark from "../assets/icon_program_dark.png";
import iconRatingByMinuteDark from "../assets/icon_rating_by_minute_dark.png";
import iconOverviewActive from "../assets/icon_overview_active.png";
import iconChannelActive from "../assets/icon_channel_active.png";
import iconProgramActive from "../assets/icon_program_active.png";
import iconRatingByMinuteActive from "../assets/icon_rating_by_minute_active.png";
import { useCurrentUser } from "../hooks/useCurrentUser";
import { getYesterday, formatDate } from "../helpers/helper";
import iconLocal from "../assets/logo_local.png";

const DashboardContent = () => {
  const dashboard = useDashboardData();
  const { value: darkMode, setValue: setDarkMode } = useDarkMode();
  const { value: isOpen, setValue: setIsOpen } = useIsOpen();
  const { value: screenMd, setValue: setScreenMd } = useScreenMd();
  const { value: horizontal, setValue: setHorizontal } = useHorizontal();
  const { appliedFilters, setAppliedFilters } = useDashboardFilters();
  const { user, userLoading } = useCurrentUser();
  // console.log("DashboardContent");

  const scopeFilterData = useMemo(
    () => ({
      filterChannel: dashboard.isLoading.filterChannelData
        ? [{ Loading: "Loading" }]
        : dashboard.filterChannelData?.data,
      filterProvince: dashboard.isLoading.filterProvinceData
        ? [{ Loading: "Loading" }]
        : dashboard.filterProvinceData?.data,
    }),
    [
      dashboard.isLoading.filterChannelData,
      dashboard.isLoading.filterProvinceData,
    ],
  );

  return (
    <main className="font-family-be-vietnam-pro w-full h-full tracking-[0.1px] overflow-x-clip">
      <Header username={user?.username} />
      <div className="flex w-full h-full bg-background-light dark:bg-background-dark transition-all duration-300">
        <FilterLocal filters={scopeFilterData} />
        <div
          className={`${isOpen && !horizontal ? "w-[84%] max-md:w-full" : "w-full"} transition-all duration-300 bg-background-dashboard dark:bg-background-dashboard-dark`}
        >
          <BreadCrumb
            dashboardName="TRUYỀN HÌNH ĐỊA PHƯƠNG"
            icon={iconLocal}
            widthIcon="w-12 max-lg:w-8 max-md:w-7.25"
          />
          <div className="bg-background-dashboard dark:bg-background-dashboard-dark transition-all duration-300">
            <ParentTabs
              uniqueId="dashboard"
              defaultTab="overview"
              tabs={[
                {
                  id: "overview",
                  label: "Tổng quan",
                  icon: !darkMode ? iconOverview : iconOverviewDark,
                  iconActive: iconOverviewActive,
                  content: (
                    <section
                      className="bg-background-dashboard dark:bg-background-dashboard-dark transiton-all duration-300"
                      id="target_capture_overview"
                    >
                      <InforTab
                        inforTab={"Tổng quan"}
                        maxInsert={
                          dashboard?.maxInsertData?.data?.[0]?.[
                            "MAX(check_time)"
                          ]
                        }
                      />
                      <InforFilter
                        filters={scopeFilterData}
                        FilterComponent={FilterLocal}
                        nameFilter="FilterLocal"
                      />
                      <div className="px-6 max-lg:px-5 max-md:px-4 pt-6 max-lg:pt-5 max-md:pt-4">
                        <div className="w-full grid grid-cols-4 max-lg:grid-cols-4 max-md:grid-cols-2 gap-6 max-lg:gap-5 max-md:gap-4 pb-6 max-lg:pb-5 max-md:pb-4">
                          <NumberCard
                            title={"Avg.Reach"}
                            description={false}
                            value={useMemo(
                              () =>
                                !dashboard.isLoading.chart878Data
                                  ? dashboard.chart878Data?.data
                                    ? formatNumber(
                                        dashboard.chart878Data?.data[0]
                                          .ave_reach,
                                        { isPercent: false },
                                      )
                                    : "-"
                                  : "isLoading",
                              [dashboard.isLoading.chart878Data],
                            )}
                            icon={METRICS.ave_reach.icon}
                            background={METRICS.ave_reach.background}
                            widthIcon={METRICS.ave_reach.widthIcon}
                            refetch={useCallback(
                              () => dashboard.refetch("chart878Data"),
                              [dashboard.isLoading.chart878Data],
                            )}
                          />
                          <NumberCard
                            title={"Rating (người/phút)"}
                            description={false}
                            value={useMemo(
                              () =>
                                !dashboard.isLoading.chart1291Data
                                  ? dashboard.chart1291Data?.data
                                    ? formatNumber(
                                        dashboard.chart1291Data?.data[0].rating,
                                        { isPercent: false },
                                      )
                                    : "-"
                                  : "isLoading",
                              [dashboard.isLoading.chart1291Data],
                            )}
                            icon={METRICS.rating.icon}
                            background={METRICS.rating.background}
                            widthIcon={METRICS.rating.widthIcon}
                            refetch={useCallback(
                              () => dashboard.refetch("chart1291Data"),
                              [dashboard.isLoading.chart1291Data],
                            )}
                          />
                          <NumberCard
                            title={"View (lượt xem)"}
                            description={false}
                            value={useMemo(
                              () =>
                                !dashboard.isLoading.chart879Data
                                  ? dashboard.chart879Data?.data
                                    ? formatNumber(
                                        dashboard.chart879Data?.data[0]
                                          .total_view,
                                        { isPercent: false },
                                      )
                                    : "-"
                                  : "isLoading",
                              [dashboard.isLoading.chart879Data],
                            )}
                            icon={METRICS.rating.icon}
                            background={METRICS.rating.background}
                            widthIcon={METRICS.rating.widthIcon}
                            refetch={useCallback(
                              () => dashboard.refetch("chart879Data"),
                              [dashboard.isLoading.chart879Data],
                            )}
                          />
                          <NumberCard
                            title={"Thời lượng xem (phút)"}
                            description={false}
                            value={useMemo(
                              () =>
                                !dashboard.isLoading.chart880Data
                                  ? dashboard.chart880Data?.data
                                    ? formatNumber(
                                        dashboard.chart880Data?.data[0]
                                          .total_time_viewning,
                                        { isPercent: false },
                                      )
                                    : "-"
                                  : "isLoading",
                              [dashboard.isLoading.chart880Data],
                            )}
                            icon={METRIC_SPOTS.duration.icon}
                            background={METRIC_SPOTS.duration.background}
                            widthIcon={METRIC_SPOTS.duration.widthIcon}
                            refetch={useCallback(
                              () => dashboard.refetch("chart880Data"),
                              [dashboard.isLoading.chart880Data],
                            )}
                          />
                        </div>
                        <div className="w-full pb-6 max-lg:pb-5 max-md:pb-4">
                          <BubbleChart
                            data={useMemo(
                              () =>
                                !dashboard.isLoading.chart1309Data
                                  ? transformBubbleChartData(
                                      dashboard.chart1309Data?.data,
                                      dashboard.chart1309Data?.colnames,
                                    )
                                  : "isLoading",
                              [dashboard.isLoading.chart1309Data],
                            )}
                            height={450}
                            fontFamily={CUSTOM_CHART.allChart.fontFamily}
                            nameChart={"Quy mô tiếp cận & tiêu thụ của Kênh"}
                            description={false}
                            refetch={useCallback(
                              () => dashboard.refetch("chart1309Data"),
                              [dashboard.isLoading.chart1309Data],
                            )}
                          />
                        </div>
                        <div className="w-full pb-6 max-lg:pb-5 max-md:pb-4">
                          <LineChart
                            data={useMemo(
                              () =>
                                !dashboard.isLoading.chart1325Data
                                  ? transformMixedChartData(
                                      dashboard.chart1325Data?.data,
                                      "date",
                                      dashboard.chart1325Data?.colnames,
                                    )
                                  : "isLoading",
                              [dashboard.isLoading.chart1325Data],
                            )}
                            height={CUSTOM_CHART.lineChart.height}
                            fontSize={CUSTOM_CHART.lineChart.fontSize}
                            fontFamily={CUSTOM_CHART.allChart.fontFamily}
                            fontWeight={CUSTOM_CHART.lineChart.fontWeight}
                            nameChart={"Biến động khán giả theo ngày"}
                            description={false}
                            colors={CUSTOM_CHART.lineChart.colorChannel}
                            smooth={CUSTOM_CHART.lineChart.smooth}
                            symbolSize={CUSTOM_CHART.lineChart.symbolSize}
                            lineWidth={CUSTOM_CHART.lineChart.lineWidth}
                            areaStyle={true}
                            stack={CUSTOM_CHART.lineChart.stack}
                            showTopNSeries={
                              CUSTOM_CHART.lineChart
                                .lineChartPercentTimebandChannel.showTopNSeries
                            }
                            refetch={useCallback(
                              () => dashboard.refetch("chart1325Data"),
                              [dashboard.isLoading.chart1325Data],
                            )}
                          />
                        </div>
                        <div className="w-full pb-6 max-lg:pb-5 max-md:pb-4">
                          <BarChart
                            data={useMemo(
                              () =>
                                !dashboard.isLoading.chart1316Data
                                  ? transformBarChartData(
                                      dashboard.chart1316Data?.data,
                                      dashboard.chart1316Data?.colnames,
                                    )
                                  : "isLoading",
                              [dashboard.isLoading.chart1316Data],
                            )}
                            height={CUSTOM_CHART.barChart.height}
                            fontSize={CUSTOM_CHART.barChart.fontSize}
                            fontFamily={CUSTOM_CHART.allChart.fontFamily}
                            colors={
                              CUSTOM_CHART.barChart.barChartArea.rating.color
                            }
                            maxVisibleItems={true}
                            fontWeight={CUSTOM_CHART.barChart.fontWeight}
                            nameChart={"% Thay đổi so với cùng ngày tuần trước"}
                            description={false}
                            orientation={""}
                            stack={true}
                            isPercent={true}
                            colorZoom="red"
                            refetch={useCallback(
                              () => dashboard.refetch("chart1316Data"),
                              [dashboard.isLoading.chart1316Data],
                            )}
                          />
                        </div>
                        <div className="w-full grid grid-cols-2 max-md:flex-wrap max-md:grid-cols-1 gap-6 max-lg:gap-5 max-md:gap-4 pb-6 max-lg:pb-5 max-md:pb-4">
                          <BarChart
                            data={useMemo(
                              () =>
                                !dashboard.isLoading.chart1293Data
                                  ? transformBarChartData(
                                      dashboard.chart1293Data?.data,
                                      dashboard.chart1293Data?.colnames,
                                    )
                                  : "isLoading",
                              [dashboard.isLoading.chart1293Data],
                            )}
                            height={CUSTOM_CHART.barChart.height}
                            fontSize={CUSTOM_CHART.barChart.fontSize}
                            fontFamily={CUSTOM_CHART.allChart.fontFamily}
                            colors={
                              CUSTOM_CHART.barChart.barChartArea.rating.color
                            }
                            fontWeight={CUSTOM_CHART.barChart.fontWeight}
                            nameChart={"Biến động khán giả theo loại ngày"}
                            description={false}
                            orientation={""}
                            stack={true}
                            refetch={useCallback(
                              () => dashboard.refetch("chart1293Data"),
                              [dashboard.isLoading.chart1293Data],
                            )}
                          />
                          <BarChart
                            data={useMemo(
                              () =>
                                !dashboard.isLoading.chart1294Data
                                  ? transformBarChartData(
                                      dashboard.chart1294Data?.data,
                                      dashboard.chart1294Data?.colnames,
                                    )
                                  : "isLoading",
                              [dashboard.isLoading.chart1294Data],
                            )}
                            height={CUSTOM_CHART.barChart.height}
                            fontSize={CUSTOM_CHART.barChart.fontSize}
                            fontFamily={CUSTOM_CHART.allChart.fontFamily}
                            colors={
                              CUSTOM_CHART.barChart.barChartArea.rating.color
                            }
                            fontWeight={CUSTOM_CHART.barChart.fontWeight}
                            nameChart={"Biến động khán giả theo hình thức xem"}
                            description={false}
                            orientation={""}
                            stack={true}
                            refetch={useCallback(
                              () => dashboard.refetch("chart1294Data"),
                              [dashboard.isLoading.chart1294Data],
                            )}
                          />
                        </div>
                        <div className="w-full pb-6 max-lg:pb-5 max-md:pb-4">
                          <div className="px-6 max-lg:px-5 max-md:px-0 pt-4 max-lg:pt-3 max-md:pt-0 bg-background-black-4 max-md:bg-background-dashboard dark:bg-background-dark max-md:dark:bg-background-dashboard-dark rounded-2xl">
                            <ChildTabs
                              tabs={[
                                {
                                  id: "regional",
                                  label: "Vùng",
                                  content: (
                                    <div className="grid grid-cols-2 max-md:grid-cols-1 gap-6 max-md:gap-4 pb-6 max-lg:pb-5 max-md:pb-4">
                                      <BarChart
                                        data={useMemo(
                                          () =>
                                            !dashboard.isLoading.chart1296Data
                                              ? transformBarChartData(
                                                  dashboard.chart1296Data?.data,
                                                  dashboard.chart1296Data
                                                    ?.colnames,
                                                )
                                              : "isLoading",
                                          [dashboard.isLoading.chart1296Data],
                                        )}
                                        height={CUSTOM_CHART.barChart.height}
                                        fontSize={
                                          CUSTOM_CHART.barChart.fontSize
                                        }
                                        fontFamily={
                                          CUSTOM_CHART.allChart.fontFamily
                                        }
                                        colors={
                                          CUSTOM_CHART.barChart.barChartArea
                                            .rating.color
                                        }
                                        fontWeight={
                                          CUSTOM_CHART.barChart.fontWeight
                                        }
                                        nameChart={"Avg.Reach theo thị trường"}
                                        description={false}
                                        orientation={
                                          CUSTOM_CHART.barChart.barChartArea
                                            .orientation
                                        }
                                        colorZoom={
                                          CUSTOM_CHART.barChart.barChartArea
                                            .rating.colorZoom
                                        }
                                        refetch={useCallback(
                                          () =>
                                            dashboard.refetch("chart1296Data"),
                                          [dashboard.isLoading.chart1296Data],
                                        )}
                                      />
                                      <BarChart
                                        data={useMemo(
                                          () =>
                                            !dashboard.isLoading.chart1233Data
                                              ? transformBarChartData(
                                                  dashboard.chart1233Data?.data,
                                                  dashboard.chart1233Data
                                                    ?.colnames,
                                                )
                                              : "isLoading",
                                          [dashboard.isLoading.chart1233Data],
                                        )}
                                        height={CUSTOM_CHART.barChart.height}
                                        fontSize={
                                          CUSTOM_CHART.barChart.fontSize
                                        }
                                        fontFamily={
                                          CUSTOM_CHART.allChart.fontFamily
                                        }
                                        colors={
                                          CUSTOM_CHART.barChart.barChartArea
                                            .aveReach.color
                                        }
                                        fontWeight={
                                          CUSTOM_CHART.barChart.fontWeight
                                        }
                                        nameChart={"Rating theo thị trường"}
                                        description={false}
                                        orientation={
                                          CUSTOM_CHART.barChart.barChartArea
                                            .orientation
                                        }
                                        colorZoom={
                                          CUSTOM_CHART.barChart.barChartArea
                                            .aveReach.colorZoom
                                        }
                                        refetch={useCallback(
                                          () =>
                                            dashboard.refetch("chart1233Data"),
                                          [dashboard.isLoading.chart1233Data],
                                        )}
                                      />
                                    </div>
                                  ),
                                },
                                {
                                  id: "province",
                                  label: "Tỉnh/Thành",
                                  content: (
                                    <div className="grid grid-cols-2 max-md:grid-cols-1 gap-6 max-md:gap-4 pb-6 max-lg:pb-5 max-md:pb-4">
                                      <BarChart
                                        data={useMemo(
                                          () =>
                                            !dashboard.isLoading.chart1292Data
                                              ? transformBarChartData(
                                                  dashboard.chart1292Data?.data,
                                                  dashboard.chart1292Data
                                                    ?.colnames,
                                                )
                                              : "isLoading",
                                          [dashboard.isLoading.chart1292Data],
                                        )}
                                        height={CUSTOM_CHART.barChart.height}
                                        fontSize={
                                          CUSTOM_CHART.barChart.fontSize
                                        }
                                        fontFamily={
                                          CUSTOM_CHART.allChart.fontFamily
                                        }
                                        colors={
                                          CUSTOM_CHART.barChart.barChartArea
                                            .rating.color
                                        }
                                        fontWeight={
                                          CUSTOM_CHART.barChart.fontWeight
                                        }
                                        nameChart={"Avg.Reach theo thị trường"}
                                        description={false}
                                        orientation={
                                          CUSTOM_CHART.barChart.barChartArea
                                            .orientation
                                        }
                                        colorZoom={
                                          CUSTOM_CHART.barChart.barChartArea
                                            .rating.colorZoom
                                        }
                                        refetch={useCallback(
                                          () =>
                                            dashboard.refetch("chart1292Data"),
                                          [dashboard.isLoading.chart1292Data],
                                        )}
                                      />
                                      <BarChart
                                        data={useMemo(
                                          () =>
                                            !dashboard.isLoading.chart1231Data
                                              ? transformBarChartData(
                                                  dashboard.chart1231Data?.data,
                                                  dashboard.chart1231Data
                                                    ?.colnames,
                                                )
                                              : "isLoading",
                                          [dashboard.isLoading.chart1231Data],
                                        )}
                                        height={CUSTOM_CHART.barChart.height}
                                        fontSize={
                                          CUSTOM_CHART.barChart.fontSize
                                        }
                                        fontFamily={
                                          CUSTOM_CHART.allChart.fontFamily
                                        }
                                        colors={
                                          CUSTOM_CHART.barChart.barChartArea
                                            .aveReach.color
                                        }
                                        fontWeight={
                                          CUSTOM_CHART.barChart.fontWeight
                                        }
                                        nameChart={"Rating theo thị trường"}
                                        description={false}
                                        orientation={
                                          CUSTOM_CHART.barChart.barChartArea
                                            .orientation
                                        }
                                        colorZoom={
                                          CUSTOM_CHART.barChart.barChartArea
                                            .aveReach.colorZoom
                                        }
                                        refetch={useCallback(
                                          () =>
                                            dashboard.refetch("chart1231Data"),
                                          [dashboard.isLoading.chart1231Data],
                                        )}
                                      />
                                    </div>
                                  ),
                                },
                              ]}
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 max-md:grid-cols-1 gap-6 max-md:gap-4 pb-6 max-lg:pb-5 max-md:pb-4">
                          <PieChart
                            data={useMemo(
                              () =>
                                !dashboard.isLoading.chart1298Data
                                  ? transformPieChartData(
                                      dashboard.chart1298Data?.data,
                                      dashboard.chart1298Data?.colnames,
                                    )
                                  : "isLoading",
                              [dashboard.isLoading.chart1298Data],
                            )}
                            height={CUSTOM_CHART.pieChart.height}
                            fontSize={CUSTOM_CHART.pieChart.fontSize}
                            fontFamily={CUSTOM_CHART.allChart.fontFamily}
                            fontWeight={CUSTOM_CHART.pieChart.fontWeight}
                            nameChart={
                              "Hiệu suất tiếp cận (Avg.Reach) theo thiết bị"
                            }
                            description={false}
                            donut={CUSTOM_CHART.pieChart.donut}
                            innerRadius={CUSTOM_CHART.pieChart.innerRadius}
                            center={true}
                            border={false}
                            refetch={useCallback(
                              () => dashboard.refetch("chart1298Data"),
                              [dashboard.isLoading.chart1298Data],
                            )}
                          />
                          <BarChart
                            data={useMemo(
                              () =>
                                !dashboard.isLoading.chart1323Data
                                  ? transformBarChartData(
                                      dashboard.chart1323Data?.data,
                                      dashboard.chart1323Data?.colnames,
                                    )
                                  : "isLoading",
                              [dashboard.isLoading.chart1323Data],
                            )}
                            height={CUSTOM_CHART.barChart.height}
                            fontSize={CUSTOM_CHART.barChart.fontSize}
                            fontFamily={CUSTOM_CHART.allChart.fontFamily}
                            fontWeight={CUSTOM_CHART.barChart.fontWeight}
                            nameChart={
                              "Hiệu suất tiếp cận (Avg.Reach) theo thiết bị - Trong tuần/Cuối tuần"
                            }
                            description={false}
                            orientation={"horizontal"}
                            stack={true}
                            refetch={useCallback(
                              () => dashboard.refetch("chart1323Data"),
                              [dashboard.isLoading.chart1323Data],
                            )}
                          />
                          <PieChart
                            data={useMemo(
                              () =>
                                !dashboard.isLoading.chart1297Data
                                  ? transformPieChartData(
                                      dashboard.chart1297Data?.data,
                                      dashboard.chart1297Data?.colnames,
                                    )
                                  : "isLoading",
                              [dashboard.isLoading.chart1297Data],
                            )}
                            height={CUSTOM_CHART.pieChart.height}
                            fontSize={CUSTOM_CHART.pieChart.fontSize}
                            fontFamily={CUSTOM_CHART.allChart.fontFamily}
                            fontWeight={CUSTOM_CHART.pieChart.fontWeight}
                            nameChart={"Hiệu suất THỜI LƯỢNG XEM theo thiết bị"}
                            description={false}
                            donut={CUSTOM_CHART.pieChart.donut}
                            center={true}
                            innerRadius={CUSTOM_CHART.pieChart.innerRadius}
                            border={false}
                            refetch={useCallback(
                              () => dashboard.refetch("chart1297Data"),
                              [dashboard.isLoading.chart1297Data],
                            )}
                          />
                          <BarChart
                            data={useMemo(
                              () =>
                                !dashboard.isLoading.chart1324Data
                                  ? transformBarChartData(
                                      dashboard.chart1324Data?.data,
                                      dashboard.chart1324Data?.colnames,
                                    )
                                  : "isLoading",
                              [dashboard.isLoading.chart1324Data],
                            )}
                            height={CUSTOM_CHART.barChart.height}
                            fontSize={CUSTOM_CHART.barChart.fontSize}
                            fontFamily={CUSTOM_CHART.allChart.fontFamily}
                            fontWeight={CUSTOM_CHART.barChart.fontWeight}
                            nameChart={
                              "Hiệu suất THỜI LƯỢNG XEM theo thiết bị - Trong tuần/Cuối tuần"
                            }
                            description={false}
                            orientation={"horizontal"}
                            stack={true}
                            refetch={useCallback(
                              () => dashboard.refetch("chart1324Data"),
                              [dashboard.isLoading.chart1324Data],
                            )}
                          />
                        </div>
                      </div>
                      <div className="px-6 max-lg:px-5 max-md:px-4 pb-6 max-lg:pb-5 max-md:pb-19 bg-background-dashboard dark:bg-background-dashboard-dark transition-all duration-300">
                        <Footer color="text-color-black-100 dark:text-color-white-90" />
                      </div>
                    </section>
                  ),
                },
                {
                  id: "channel",
                  label: "Kênh",
                  icon: !darkMode ? iconChannel : iconChannelDark,
                  iconActive: iconChannelActive,
                  content: (
                    <section
                      className="bg-background-dashboard dark:bg-background-dashboard-dark transiton-all duration-300"
                      id="target_capture_channel"
                    >
                      <InforTab
                        inforTab={"Kênh"}
                        maxInsert={
                          dashboard?.maxInsertData?.data?.[0]?.[
                            "MAX(check_time)"
                          ]
                        }
                      />
                      <InforFilter
                        filters={scopeFilterData}
                        FilterComponent={FilterLocal}
                        nameFilter="FilterLocal"
                      />
                      <div className="px-6 max-lg:px-5 max-md:px-4 py-6 max-lg:py-5 max-md:py-4">
                        <div className="w-full grid grid-cols-4 max-lg:grid-cols-4 max-md:grid-cols-2 gap-6 max-lg:gap-5 max-md:gap-4 pb-6 max-lg:pb-5 max-md:pb-4">
                          <NumberCard
                            title={"Avg.Reach"}
                            description={false}
                            value={useMemo(
                              () =>
                                !dashboard.isLoading.chart1330Data
                                  ? dashboard.chart1330Data?.data
                                    ? formatNumber(
                                        dashboard.chart1330Data?.data[0]
                                          .ave_reach,
                                        { isPercent: false },
                                      )
                                    : "-"
                                  : "isLoading",
                              [dashboard.isLoading.chart1330Data],
                            )}
                            icon={METRICS.ave_reach.icon}
                            background={METRICS.ave_reach.background}
                            widthIcon={METRICS.ave_reach.widthIcon}
                            refetch={useCallback(
                              () => dashboard.refetch("chart1330Data"),
                              [dashboard.isLoading.chart1330Data],
                            )}
                          />
                          <NumberCard
                            title={"Phút/View"}
                            description={false}
                            value={useMemo(
                              () =>
                                !dashboard.isLoading.chart1331Data
                                  ? dashboard.chart1331Data?.data
                                    ? dashboard.chart1331Data?.data[0]?.[
                                        "minute/view"
                                      ]?.toLocaleString(undefined, {
                                        maximumFractionDigits: 2,
                                      }) || "-"
                                    : "-"
                                  : "isLoading",
                              [dashboard.isLoading.chart1331Data],
                            )}
                            icon={METRICS.rating.icon}
                            background={METRICS.rating.background}
                            widthIcon={METRICS.rating.widthIcon}
                            refetch={useCallback(
                              () => dashboard.refetch("chart1331Data"),
                              [dashboard.isLoading.chart1331Data],
                            )}
                          />
                          <NumberCard
                            title={"Phút/người/ngày"}
                            description={false}
                            value={useMemo(
                              () =>
                                !dashboard.isLoading.chart1332Data
                                  ? dashboard.chart1332Data?.data
                                    ? dashboard.chart1332Data?.data[0]?.[
                                        "minute/user/day"
                                      ]?.toLocaleString(undefined, {
                                        maximumFractionDigits: 2,
                                      }) || "-"
                                    : "-"
                                  : "isLoading",
                              [dashboard.isLoading.chart1332Data],
                            )}
                            icon={METRICS.rating.icon}
                            background={METRICS.rating.background}
                            widthIcon={METRICS.rating.widthIcon}
                            refetch={useCallback(
                              () => dashboard.refetch("chart1332Data"),
                              [dashboard.isLoading.chart1332Data],
                            )}
                          />
                          <NumberCard
                            title={"Tần suất xem"}
                            description={false}
                            value={useMemo(
                              () =>
                                !dashboard.isLoading.chart1333Data
                                  ? dashboard.chart1333Data?.data
                                    ? dashboard.chart1333Data?.data[0]?.frequency?.toLocaleString(
                                        undefined,
                                        {
                                          maximumFractionDigits: 2,
                                        },
                                      ) || "-"
                                    : "-"
                                  : "isLoading",
                              [dashboard.isLoading.chart1333Data],
                            )}
                            icon={METRIC_SPOTS.duration.icon}
                            background={METRIC_SPOTS.duration.background}
                            widthIcon={METRIC_SPOTS.duration.widthIcon}
                            refetch={useCallback(
                              () => dashboard.refetch("chart1333Data"),
                              [dashboard.isLoading.chart1333Data],
                            )}
                          />
                        </div>
                        <div className="w-full pb-6 max-lg:pb-5 max-md:pb-4">
                          <div
                            className={`p-6 max-lg:p-5 max-md:p-4 bg-background-light dark:bg-background-chart-dark dark:border-background-white-15 transition-all duration-300 border border-border-black-10 rounded-2xl shadow-component relative`}
                          >
                            <NameChart
                              nameChart={"Chỉ số đo lường kênh"}
                              description={false}
                              opacity={true}
                              fullScreen={true}
                            />
                            <ChildTabs
                              tabs={[
                                {
                                  id: "overview",
                                  label: "Tổng quan",
                                  content: (
                                    <TableChart
                                      data={useMemo(
                                        () =>
                                          !dashboard.isLoading.chart896Data
                                            ? transformTableChartData(
                                                dashboard.chart896Data?.data,
                                                dashboard.chart896Data
                                                  ?.colnames,
                                                null,
                                                [],
                                                LABEL_LOCAL,
                                              )
                                            : "isLoading",
                                        [dashboard.isLoading.chart896Data],
                                      )}
                                      height={
                                        CUSTOM_CHART.tableChart
                                          .tableChartChannel.height
                                      }
                                      fontSize={
                                        CUSTOM_CHART.tableChart.fontSize
                                      }
                                      fontFamily={
                                        CUSTOM_CHART.allChart.fontFamily
                                      }
                                      fontWeight={
                                        CUSTOM_CHART.tableChart.fontWeight
                                      }
                                      nameChart={"Chỉ số đo lường kênh"}
                                      description={false}
                                      showSTT={
                                        CUSTOM_CHART.tableChart
                                          .tableChartChannel.STT
                                      }
                                      showPagination={
                                        CUSTOM_CHART.tableChart
                                          .tableChartChannel.pagination
                                      }
                                      displayName={false}
                                      customCol={useMemo(
                                        () => ({
                                          KÊNH: {
                                            justify: "justify-center",
                                            align: "text-center",
                                            minSize: 0,
                                            maxSize: 60,
                                          },
                                        }),
                                        [],
                                      )}
                                      fullScreen={true}
                                      refetch={useCallback(
                                        () => dashboard.refetch("chart896Data"),
                                        [dashboard.isLoading.chart896Data],
                                      )}
                                    />
                                  ),
                                },
                                {
                                  id: "live/tsv",
                                  label: "Live/TSV",
                                  content: (
                                    <TableChart
                                      data={useMemo(
                                        () =>
                                          !dashboard.isLoading.chart1318Data
                                            ? transformTableChartData(
                                                dashboard.chart1318Data?.data,
                                                dashboard.chart1318Data
                                                  ?.colnames,
                                                null,
                                                [],
                                                LABEL_LOCAL,
                                              )
                                            : "isLoading",
                                        [dashboard.isLoading.chart1318Data],
                                      )}
                                      height={
                                        CUSTOM_CHART.tableChart
                                          .tableChartChannel.height
                                      }
                                      fontSize={
                                        CUSTOM_CHART.tableChart.fontSize
                                      }
                                      fontFamily={
                                        CUSTOM_CHART.allChart.fontFamily
                                      }
                                      fontWeight={
                                        CUSTOM_CHART.tableChart.fontWeight
                                      }
                                      nameChart={"Chỉ số đo lường kênh"}
                                      description={false}
                                      showSTT={
                                        CUSTOM_CHART.tableChart
                                          .tableChartChannel.STT
                                      }
                                      showPagination={
                                        CUSTOM_CHART.tableChart
                                          .tableChartChannel.pagination
                                      }
                                      displayName={false}
                                      customCol={
                                        CUSTOM_CHART.tableChart
                                          .tableChartChannel
                                          .customColChannelEvent
                                      }
                                      fullScreen={true}
                                      refetch={useCallback(
                                        () =>
                                          dashboard.refetch("chart1318Data"),
                                        [dashboard.isLoading.chart1318Data],
                                      )}
                                    />
                                  ),
                                },
                              ]}
                            />
                          </div>
                        </div>
                        <div className="w-full pb-6 max-lg:pb-5 max-md:pb-4">
                          <div className="px-6 max-lg:px-5 max-md:px-0 pt-4 max-lg:pt-3 max-md:pt-0 bg-background-black-4 max-md:bg-background-dashboard dark:bg-background-dark max-md:dark:bg-background-dashboard-dark rounded-2xl">
                            <ChildTabs
                              tabs={[
                                {
                                  id: "date",
                                  label: "Theo ngày",
                                  content: (
                                    <div className="w-full pb-6 max-lg:pb-5 max-md:pb-4 grid grid-cols-1 gap-6 max-lg:gap-5 max-md:gap-4">
                                      <LineChart
                                        data={useMemo(
                                          () =>
                                            !dashboard.isLoading.chart1218Data
                                              ? transformMixedChartData(
                                                  dashboard.chart1218Data?.data,
                                                  "date",
                                                  dashboard.chart1218Data
                                                    ?.colnames,
                                                )
                                              : "isLoading",
                                          [dashboard.isLoading.chart1218Data],
                                        )}
                                        height={CUSTOM_CHART.lineChart.height}
                                        fontSize={
                                          CUSTOM_CHART.lineChart.fontSize
                                        }
                                        fontFamily={
                                          CUSTOM_CHART.allChart.fontFamily
                                        }
                                        fontWeight={
                                          CUSTOM_CHART.lineChart.fontWeight
                                        }
                                        nameChart={
                                          "Biến động Avg.Reach kênh theo ngày"
                                        }
                                        description={false}
                                        smooth={CUSTOM_CHART.lineChart.smooth}
                                        symbolSize={
                                          CUSTOM_CHART.lineChart.symbolSize
                                        }
                                        lineWidth={
                                          CUSTOM_CHART.lineChart.lineWidth
                                        }
                                        areaStyle={
                                          CUSTOM_CHART.lineChart.areaStyle
                                        }
                                        stack={CUSTOM_CHART.lineChart.stack}
                                        showTopNSeries={
                                          CUSTOM_CHART.lineChart.showTopNSeries
                                        }
                                        refetch={useCallback(
                                          () =>
                                            dashboard.refetch("chart1218Data"),
                                          [dashboard.isLoading.chart1218Data],
                                        )}
                                      />
                                      <LineChart
                                        data={useMemo(
                                          () =>
                                            !dashboard.isLoading.chart1307Data
                                              ? transformMixedChartData(
                                                  dashboard.chart1307Data?.data,
                                                  "date",
                                                  dashboard.chart1307Data
                                                    ?.colnames,
                                                )
                                              : "isLoading",
                                          [dashboard.isLoading.chart1307Data],
                                        )}
                                        height={CUSTOM_CHART.lineChart.height}
                                        fontSize={
                                          CUSTOM_CHART.lineChart.fontSize
                                        }
                                        fontFamily={
                                          CUSTOM_CHART.allChart.fontFamily
                                        }
                                        fontWeight={
                                          CUSTOM_CHART.lineChart.fontWeight
                                        }
                                        nameChart={
                                          "Biến động Rating kênh theo ngày"
                                        }
                                        description={false}
                                        smooth={CUSTOM_CHART.lineChart.smooth}
                                        symbolSize={
                                          CUSTOM_CHART.lineChart.symbolSize
                                        }
                                        lineWidth={
                                          CUSTOM_CHART.lineChart.lineWidth
                                        }
                                        areaStyle={
                                          CUSTOM_CHART.lineChart.areaStyle
                                        }
                                        stack={CUSTOM_CHART.lineChart.stack}
                                        showTopNSeries={
                                          CUSTOM_CHART.lineChart.showTopNSeries
                                        }
                                        refetch={useCallback(
                                          () =>
                                            dashboard.refetch("chart1307Data"),
                                          [dashboard.isLoading.chart1307Data],
                                        )}
                                      />
                                    </div>
                                  ),
                                },
                                {
                                  id: "timeband",
                                  label: "Theo khung giờ",
                                  content: (
                                    <div className="w-full pb-6 max-lg:pb-5 max-md:pb-4 grid grid-cols-1 gap-6 max-lg:gap-5 max-md:gap-4">
                                      <LineChart
                                        data={useMemo(
                                          () =>
                                            !dashboard.isLoading.chart1217Data
                                              ? transformMixedChartData(
                                                  dashboard.chart1217Data?.data,
                                                  "time_band_label",
                                                  dashboard.chart1217Data
                                                    ?.colnames,
                                                )
                                              : "isLoading",
                                          [dashboard.isLoading.chart1217Data],
                                        )}
                                        height={CUSTOM_CHART.lineChart.height}
                                        fontSize={
                                          CUSTOM_CHART.lineChart.fontSize
                                        }
                                        fontFamily={
                                          CUSTOM_CHART.allChart.fontFamily
                                        }
                                        fontWeight={
                                          CUSTOM_CHART.lineChart.fontWeight
                                        }
                                        nameChart={
                                          "Biến động Avg.Reach kênh theo khung giờ"
                                        }
                                        description={false}
                                        smooth={CUSTOM_CHART.lineChart.smooth}
                                        symbolSize={
                                          CUSTOM_CHART.lineChart.symbolSize
                                        }
                                        lineWidth={
                                          CUSTOM_CHART.lineChart.lineWidth
                                        }
                                        areaStyle={
                                          CUSTOM_CHART.lineChart.areaStyle
                                        }
                                        stack={CUSTOM_CHART.lineChart.stack}
                                        showTopNSeries={
                                          CUSTOM_CHART.lineChart.showTopNSeries
                                        }
                                        refetch={useCallback(
                                          () =>
                                            dashboard.refetch("chart1217Data"),
                                          [dashboard.isLoading.chart1217Data],
                                        )}
                                      />
                                      <LineChart
                                        data={useMemo(
                                          () =>
                                            !dashboard.isLoading.chart1222Data
                                              ? transformMixedChartData(
                                                  dashboard.chart1222Data?.data,
                                                  "time_band_label",
                                                  dashboard.chart1222Data
                                                    ?.colnames,
                                                )
                                              : "isLoading",
                                          [dashboard.isLoading.chart1222Data],
                                        )}
                                        height={CUSTOM_CHART.lineChart.height}
                                        fontSize={
                                          CUSTOM_CHART.lineChart.fontSize
                                        }
                                        fontFamily={
                                          CUSTOM_CHART.allChart.fontFamily
                                        }
                                        fontWeight={
                                          CUSTOM_CHART.lineChart.fontWeight
                                        }
                                        nameChart={
                                          "Biến động Rating kênh theo khung giờ"
                                        }
                                        description={false}
                                        smooth={CUSTOM_CHART.lineChart.smooth}
                                        symbolSize={
                                          CUSTOM_CHART.lineChart.symbolSize
                                        }
                                        lineWidth={
                                          CUSTOM_CHART.lineChart.lineWidth
                                        }
                                        areaStyle={
                                          CUSTOM_CHART.lineChart.areaStyle
                                        }
                                        stack={CUSTOM_CHART.lineChart.stack}
                                        showTopNSeries={
                                          CUSTOM_CHART.lineChart.showTopNSeries
                                        }
                                        refetch={useCallback(
                                          () =>
                                            dashboard.refetch("chart1222Data"),
                                          [dashboard.isLoading.chart1222Data],
                                        )}
                                      />
                                    </div>
                                  ),
                                },
                              ]}
                            />
                          </div>
                        </div>
                        <div className="w-full pb-6 max-lg:pb-5 max-md:pb-4">
                          <LineChart
                            data={useMemo(
                              () =>
                                !dashboard.isLoading.chart1329Data
                                  ? transformMixedChartData(
                                      dashboard.chart1329Data?.data,
                                      "time_band",
                                      dashboard.chart1329Data?.colnames,
                                    )
                                  : "isLoading",
                              [dashboard.isLoading.chart1329Data],
                            )}
                            height={CUSTOM_CHART.lineChart.height}
                            fontSize={CUSTOM_CHART.lineChart.fontSize}
                            fontFamily={CUSTOM_CHART.allChart.fontFamily}
                            fontWeight={CUSTOM_CHART.lineChart.fontWeight}
                            nameChart={
                              "Biến động Avg.Reach của thiết bị theo khung giờ"
                            }
                            description={
                              CUSTOM_CHART.lineChart
                                .lineChartPercentTimebandChannel.description
                            }
                            smooth={CUSTOM_CHART.lineChart.smooth}
                            symbolSize={CUSTOM_CHART.lineChart.symbolSize}
                            lineWidth={CUSTOM_CHART.lineChart.lineWidth}
                            areaStyle={true}
                            stack={CUSTOM_CHART.lineChart.stack}
                            showTopNSeries={
                              CUSTOM_CHART.lineChart
                                .lineChartPercentTimebandChannel.showTopNSeries
                            }
                            refetch={useCallback(
                              () => dashboard.refetch("chart1329Data"),
                              [dashboard.isLoading.chart1329Data],
                            )}
                          />
                        </div>
                        <div className="w-full pb-6 max-lg:pb-5 max-md:pb-4">
                          <LineChart
                            data={useMemo(
                              () =>
                                !dashboard.isLoading.chart1328Data
                                  ? transformMixedChartData(
                                      dashboard.chart1328Data?.data,
                                      "time_band_label",
                                      dashboard.chart1328Data?.colnames,
                                    )
                                  : "isLoading",
                              [dashboard.isLoading.chart1328Data],
                            )}
                            height={CUSTOM_CHART.lineChart.height}
                            fontSize={CUSTOM_CHART.lineChart.fontSize}
                            fontFamily={CUSTOM_CHART.allChart.fontFamily}
                            fontWeight={CUSTOM_CHART.lineChart.fontWeight}
                            nameChart={"Biến động khán giả theo khung giờ"}
                            description={false}
                            smooth={CUSTOM_CHART.lineChart.smooth}
                            symbolSize={CUSTOM_CHART.lineChart.symbolSize}
                            lineWidth={CUSTOM_CHART.lineChart.lineWidth}
                            areaStyle={CUSTOM_CHART.lineChart.areaStyle}
                            stack={CUSTOM_CHART.lineChart.stack}
                            showTopNSeries={
                              CUSTOM_CHART.lineChart.showTopNSeries
                            }
                            refetch={useCallback(
                              () => dashboard.refetch("chart1328Data"),
                              [dashboard.isLoading.chart1328Data],
                            )}
                          />
                        </div>
                        <div className="w-full pb-6 max-lg:pb-5 max-md:pb-4">
                          <HeatMap
                            height={450}
                            data={useMemo(
                              () =>
                                !dashboard.isLoading.chart1327Data
                                  ? transformApiHeatMapData(
                                      dashboard.chart1327Data?.data,
                                      dashboard.chart1327Data?.colnames,
                                      "time_band",
                                      "dow",
                                    )
                                  : "isLoading",
                              [dashboard.isLoading.chart1327Data],
                            )}
                            fontFamily={CUSTOM_CHART.allChart.fontFamily}
                            nameChart="Biến động Avg.Reach kênh theo ngày và khung giờ"
                            description={false}
                            refetch={useCallback(
                              () => dashboard.refetch("chart1327Data"),
                              [dashboard.isLoading.chart1327Data],
                            )}
                          />
                        </div>
                        <div className="w-full">
                          <div className="px-6 max-lg:px-5 max-md:px-0 pt-4 max-lg:pt-3 max-md:pt-0 bg-background-black-4 max-md:bg-background-dashboard dark:bg-background-dark max-md:dark:bg-background-dashboard-dark rounded-2xl">
                            <ChildTabs
                              tabs={[
                                {
                                  id: "regional",
                                  label: "Vùng",
                                  content: (
                                    <>
                                      <div className="w-full pb-6 max-lg:pb-5 max-md:pb-4">
                                        <TableChart
                                          data={useMemo(
                                            () =>
                                              !dashboard.isLoading.chart1228Data
                                                ? transformTableChartData(
                                                    dashboard.chart1228Data
                                                      ?.data,
                                                    dashboard.chart1228Data
                                                      ?.colnames,
                                                    null,
                                                    [],
                                                    LABEL_LOCAL,
                                                  )
                                                : "isLoading",
                                            [dashboard.isLoading.chart1228Data],
                                          )}
                                          height={
                                            CUSTOM_CHART.tableChart
                                              .tableChartChannel.height
                                          }
                                          fontSize={
                                            CUSTOM_CHART.tableChart.fontSize
                                          }
                                          fontFamily={
                                            CUSTOM_CHART.allChart.fontFamily
                                          }
                                          fontWeight={
                                            CUSTOM_CHART.tableChart.fontWeight
                                          }
                                          nameChart={
                                            "Phân bố khán giả theo vùng"
                                          }
                                          description={false}
                                          showSTT={
                                            CUSTOM_CHART.tableChart
                                              .tableChartChannel.STT
                                          }
                                          showPagination={
                                            CUSTOM_CHART.tableChart
                                              .tableChartChannel.pagination
                                          }
                                          fullScreen={true}
                                          refetch={useCallback(
                                            () =>
                                              dashboard.refetch(
                                                "chart1228Data",
                                              ),
                                            [dashboard.isLoading.chart1228Data],
                                          )}
                                        />
                                      </div>
                                      <div className="w-full pb-6 max-lg:pb-5 max-md:pb-4">
                                        <PivotTableChart
                                          data={useMemo(
                                            () =>
                                              !dashboard.isLoading.chart1334Data
                                                ? dashboard.chart1334Data?.data
                                                : "isLoading",
                                            [dashboard.isLoading.chart1334Data],
                                          )}
                                          nameChart="Avg.Reach theo vùng"
                                          description={false}
                                          rowField="channel_name_tvd"
                                          columnField="regional_name"
                                          valueField={"ave_reach"}
                                          aggType="sum"
                                          height={
                                            CUSTOM_CHART.tableChart
                                              .tableChartChannel.height
                                          }
                                          fontSize={
                                            CUSTOM_CHART.tableChart.fontSize
                                          }
                                          fontFamily={
                                            CUSTOM_CHART.allChart.fontFamily
                                          }
                                          fontWeight={
                                            CUSTOM_CHART.tableChart.fontWeight
                                          }
                                          labelTables={LABEL_LOCAL}
                                          fullScreen={true}
                                          refetch={useCallback(
                                            () =>
                                              dashboard.refetch(
                                                "chart1334Data",
                                              ),
                                            [dashboard.isLoading.chart1334Data],
                                          )}
                                        />
                                      </div>
                                      <div className="w-full pb-6 max-lg:pb-5 max-md:pb-4">
                                        <PivotTableChart
                                          data={useMemo(
                                            () =>
                                              !dashboard.isLoading.chart1335Data
                                                ? dashboard.chart1335Data?.data
                                                : "isLoading",
                                            [dashboard.isLoading.chart1335Data],
                                          )}
                                          nameChart="Rating theo vùng"
                                          description={false}
                                          rowField="channel_name_tvd"
                                          columnField="regional_name"
                                          valueField={"rating"}
                                          aggType="sum"
                                          height={
                                            CUSTOM_CHART.tableChart
                                              .tableChartChannel.height
                                          }
                                          fontSize={
                                            CUSTOM_CHART.tableChart.fontSize
                                          }
                                          fontFamily={
                                            CUSTOM_CHART.allChart.fontFamily
                                          }
                                          fontWeight={
                                            CUSTOM_CHART.tableChart.fontWeight
                                          }
                                          labelTables={LABEL_LOCAL}
                                          fullScreen={true}
                                          refetch={useCallback(
                                            () =>
                                              dashboard.refetch(
                                                "chart1335Data",
                                              ),
                                            [dashboard.isLoading.chart1335Data],
                                          )}
                                        />
                                      </div>
                                    </>
                                  ),
                                },
                                {
                                  id: "province",
                                  label: "Tỉnh/Thành",
                                  content: (
                                    <>
                                      <div className="w-full pb-6 max-lg:pb-5 max-md:pb-4">
                                        <PivotTableChart
                                          data={useMemo(
                                            () =>
                                              !dashboard.isLoading.chart1230Data
                                                ? dashboard.chart1230Data?.data
                                                : "isLoading",
                                            [dashboard.isLoading.chart1230Data],
                                          )}
                                          nameChart="Phân bố khán giả theo tỉnh/thành"
                                          description={false}
                                          rowField="province_name"
                                          columnField="channel_name_tvd"
                                          valueField={useMemo(
                                            () => [
                                              "ave_reach",
                                              "rating",
                                              "total_view",
                                              "minute/view",
                                              "minute/user/day",
                                            ],
                                            [],
                                          )}
                                          aggType="sum"
                                          height={
                                            CUSTOM_CHART.tableChart
                                              .tableChartChannel.height
                                          }
                                          fontSize={
                                            CUSTOM_CHART.tableChart.fontSize
                                          }
                                          fontFamily={
                                            CUSTOM_CHART.allChart.fontFamily
                                          }
                                          fontWeight={
                                            CUSTOM_CHART.tableChart.fontWeight
                                          }
                                          metricHeaderLeft={true}
                                          labelTables={LABEL_LOCAL}
                                          fullScreen={true}
                                          refetch={useCallback(
                                            () =>
                                              dashboard.refetch(
                                                "chart1230Data",
                                              ),
                                            [dashboard.isLoading.chart1230Data],
                                          )}
                                        />
                                      </div>
                                      <div className="w-full pb-6 max-lg:pb-5 max-md:pb-4">
                                        <PivotTableChart
                                          data={useMemo(
                                            () =>
                                              !dashboard.isLoading.chart1336Data
                                                ? dashboard.chart1336Data?.data
                                                : "isLoading",
                                            [dashboard.isLoading.chart1336Data],
                                          )}
                                          nameChart="Avg.Reach theo tỉnh/thành"
                                          description={false}
                                          rowField="province_name"
                                          columnField="channel_name_tvd"
                                          valueField={"ave_reach"}
                                          aggType="sum"
                                          height={
                                            CUSTOM_CHART.tableChart
                                              .tableChartChannel.height
                                          }
                                          fontSize={
                                            CUSTOM_CHART.tableChart.fontSize
                                          }
                                          fontFamily={
                                            CUSTOM_CHART.allChart.fontFamily
                                          }
                                          fontWeight={
                                            CUSTOM_CHART.tableChart.fontWeight
                                          }
                                          labelTables={LABEL_LOCAL}
                                          fullScreen={true}
                                          refetch={useCallback(
                                            () =>
                                              dashboard.refetch(
                                                "chart1336Data",
                                              ),
                                            [dashboard.isLoading.chart1336Data],
                                          )}
                                        />
                                      </div>
                                      <div className="w-full pb-6 max-lg:pb-5 max-md:pb-4">
                                        <PivotTableChart
                                          data={useMemo(
                                            () =>
                                              !dashboard.isLoading.chart1337Data
                                                ? dashboard.chart1337Data?.data
                                                : "isLoading",
                                            [dashboard.isLoading.chart1337Data],
                                          )}
                                          nameChart="Rating theo tỉnh/thành"
                                          description={false}
                                          rowField="province_name"
                                          columnField="channel_name_tvd"
                                          valueField={"rating"}
                                          aggType="sum"
                                          height={
                                            CUSTOM_CHART.tableChart
                                              .tableChartChannel.height
                                          }
                                          fontSize={
                                            CUSTOM_CHART.tableChart.fontSize
                                          }
                                          fontFamily={
                                            CUSTOM_CHART.allChart.fontFamily
                                          }
                                          fontWeight={
                                            CUSTOM_CHART.tableChart.fontWeight
                                          }
                                          labelTables={LABEL_LOCAL}
                                          fullScreen={true}
                                          refetch={useCallback(
                                            () =>
                                              dashboard.refetch(
                                                "chart1337Data",
                                              ),
                                            [dashboard.isLoading.chart1337Data],
                                          )}
                                        />
                                      </div>
                                    </>
                                  ),
                                },
                              ]}
                            />
                          </div>
                        </div>
                      </div>
                      <div className="px-6 max-lg:px-5 max-md:px-4 pb-6 max-lg:pb-5 max-md:pb-19 bg-background-dashboard dark:bg-background-dashboard-dark transition-all duration-300">
                        <Footer color="text-color-black-100 dark:text-color-white-90" />
                      </div>
                    </section>
                  ),
                },
                {
                  id: "program",
                  label: "Chương trình",
                  icon: !darkMode ? iconProgram : iconProgramDark,
                  iconActive: iconProgramActive,
                  content: (
                    <section
                      className="bg-background-dashboard dark:bg-background-dashboard-dark transiton-all duration-300"
                      id="target_capture_program"
                    >
                      <InforTab
                        inforTab={"Chương trình"}
                        maxInsert={
                          dashboard?.maxInsertData?.data?.[0]?.[
                            "MAX(check_time)"
                          ]
                        }
                      />
                      <InforFilter
                        filters={scopeFilterData}
                        FilterComponent={FilterLocal}
                        nameFilter="FilterLocal"
                      />
                      <div className="px-6 max-lg:px-5 max-md:px-4">
                        <div className="w-full grid grid-cols-2 max-md:grid-cols-1 gap-6 max-lg:gap-5 max-md:gap-4 py-6 max-lg:py-5 max-md:py-4">
                          <PieChart
                            data={useMemo(
                              () =>
                                !dashboard.isLoading.chart1313Data
                                  ? transformPieChartData(
                                      dashboard.chart1313Data?.data,
                                      dashboard.chart1313Data?.colnames,
                                    )
                                  : "isLoading",
                              [dashboard.isLoading.chart1313Data],
                            )}
                            height={CUSTOM_CHART.pieChart.height}
                            fontSize={CUSTOM_CHART.pieChart.fontSize}
                            fontFamily={CUSTOM_CHART.allChart.fontFamily}
                            fontWeight={CUSTOM_CHART.pieChart.fontWeight}
                            nameChart={"Airtime Share"}
                            colors={CUSTOM_CHART.pieChart.colorFirstLevel}
                            donut={CUSTOM_CHART.pieChart.donut}
                            innerRadius={CUSTOM_CHART.pieChart.innerRadius}
                            refetch={useCallback(
                              () => dashboard.refetch("chart1313Data"),
                              [dashboard.isLoading.chart1313Data],
                            )}
                          />
                          <PieChart
                            data={useMemo(
                              () =>
                                !dashboard.isLoading.chart1314Data
                                  ? transformPieChartData(
                                      dashboard.chart1314Data?.data,
                                      dashboard.chart1314Data?.colnames,
                                    )
                                  : "isLoading",
                              [dashboard.isLoading.chart1314Data],
                            )}
                            height={CUSTOM_CHART.pieChart.height}
                            fontSize={CUSTOM_CHART.pieChart.fontSize}
                            fontFamily={CUSTOM_CHART.allChart.fontFamily}
                            fontWeight={CUSTOM_CHART.pieChart.fontWeight}
                            nameChart={"Viewing Time"}
                            description={false}
                            colors={CUSTOM_CHART.pieChart.colorFirstLevel}
                            donut={CUSTOM_CHART.pieChart.donut}
                            innerRadius={CUSTOM_CHART.pieChart.innerRadius}
                            refetch={useCallback(
                              () => dashboard.refetch("chart1314Data"),
                              [dashboard.isLoading.chart1314Data],
                            )}
                          />
                        </div>
                        <div className="w-full pb-6 max-lg:pb-5 max-md:pb-4">
                          <TableChart
                            data={useMemo(
                              () =>
                                !dashboard.isLoading.chart895Data
                                  ? transformTableChartData(
                                      dashboard.chart895Data?.data,
                                      dashboard.chart895Data?.colnames,
                                      ["program_name"],
                                      [],
                                      LABEL_LOCAL,
                                    )
                                  : "isLoading",
                              [dashboard.isLoading.chart895Data],
                            )}
                            height={
                              CUSTOM_CHART.tableChart.tableProgramChannel.height
                            }
                            fontSize={CUSTOM_CHART.tableChart.fontSize}
                            fontFamily={CUSTOM_CHART.allChart.fontFamily}
                            fontWeight={CUSTOM_CHART.tableChart.fontWeight}
                            nameChart={
                              CUSTOM_CHART.tableChart.tableProgramChannel
                                .programRank.name
                            }
                            description={
                              CUSTOM_CHART.tableChart.tableProgramChannel
                                .programRank.description
                            }
                            showSTT={
                              CUSTOM_CHART.tableChart.tableProgramChannel.STT
                            }
                            showPagination={
                              CUSTOM_CHART.tableChart.tableProgramChannel
                                .pagination
                            }
                            fullScreen={true}
                            customCol={useMemo(
                              () => ({
                                "CHƯƠNG TRÌNH": {
                                  weight: 600,
                                  sticky: true,
                                  minSize: 90,
                                  maxSize: 185,
                                },
                                KÊNH: {
                                  minSize: 0,
                                  maxSize: 30,
                                },
                                "MÔ TẢ": { minSize: 70 },
                                "THỂ LOẠI": {
                                  minSize: 70,
                                },
                              }),
                              [],
                            )}
                            refetch={useCallback(
                              () => dashboard.refetch("chart895Data"),
                              [dashboard.isLoading.chart895Data],
                            )}
                          />
                        </div>
                        <div className="w-full pb-6 max-lg:pb-5 max-md:pb-4">
                          <TableChart
                            data={useMemo(
                              () =>
                                !dashboard.isLoading.chart894Data
                                  ? transformTableChartData(
                                      dashboard.chart894Data?.data,
                                      dashboard.chart894Data?.colnames,
                                      [
                                        "Chương trình",
                                        "Tên/ Tập",
                                        "Ngày phát",
                                        "Kênh",
                                      ],
                                      [],
                                      LABEL_LOCAL,
                                    )
                                  : "isLoading",
                              [dashboard.isLoading.chart894Data],
                            )}
                            height={
                              CUSTOM_CHART.tableChart.tableProgramChannel.height
                            }
                            fontSize={CUSTOM_CHART.tableChart.fontSize}
                            fontFamily={CUSTOM_CHART.allChart.fontFamily}
                            fontWeight={CUSTOM_CHART.tableChart.fontWeight}
                            nameChart={
                              CUSTOM_CHART.tableChart.tableProgramChannel
                                .programDetail.name
                            }
                            description={
                              CUSTOM_CHART.tableChart.tableProgramChannel
                                .programDetail.description
                            }
                            showSTT={
                              CUSTOM_CHART.tableChart.tableProgramChannel.STT
                            }
                            showPagination={
                              CUSTOM_CHART.tableChart.tableProgramChannel
                                .pagination
                            }
                            fullScreen={true}
                            customCol={useMemo(
                              () => ({
                                "CHƯƠNG TRÌNH": {
                                  weight: 600,
                                  sticky: true,
                                  minSize: 90,
                                  maxSize: 185,
                                },
                                KÊNH: {
                                  minSize: 0,
                                  maxSize: 30,
                                },
                                "MÔ TẢ": { minSize: 70 },
                                "THỂ LOẠI": {
                                  minSize: 70,
                                },
                              }),
                              [],
                            )}
                            refetch={useCallback(
                              () => dashboard.refetch("chart894Data"),
                              [dashboard.isLoading.chart894Data],
                            )}
                          />
                        </div>
                        <div className="w-full pb-6 max-lg:pb-5 max-md:pb-4">
                          <TableChart
                            data={useMemo(
                              () =>
                                !dashboard.isLoading.chart1315Data
                                  ? transformTableChartData(
                                      dashboard.chart1315Data?.data,
                                      dashboard.chart1315Data?.colnames,
                                      null,
                                      [],
                                      LABEL_LOCAL,
                                    )
                                  : "isLoading",
                              [dashboard.isLoading.chart1315Data],
                            )}
                            height={
                              CUSTOM_CHART.tableChart.tableProgramChannel.height
                            }
                            fontSize={CUSTOM_CHART.tableChart.fontSize}
                            fontFamily={CUSTOM_CHART.allChart.fontFamily}
                            fontWeight={CUSTOM_CHART.tableChart.fontWeight}
                            nameChart={
                              CUSTOM_CHART.tableChart.tableProgramChannel
                                .programEvent.name
                            }
                            description={
                              CUSTOM_CHART.tableChart.tableProgramChannel
                                .programEvent.description
                            }
                            showSTT={
                              CUSTOM_CHART.tableChart.tableProgramChannel.STT
                            }
                            showPagination={
                              CUSTOM_CHART.tableChart.tableProgramChannel
                                .pagination
                            }
                            fullScreen={true}
                            customCol={useMemo(
                              () => ({
                                "CHƯƠNG TRÌNH": {
                                  weight: 600,
                                  sticky: true,
                                  minSize: 90,
                                  maxSize: 185,
                                },
                                KÊNH: {
                                  minSize: 0,
                                  maxSize: 30,
                                },
                                "MÔ TẢ": { minSize: 70 },
                                "THỂ LOẠI": {
                                  minSize: 70,
                                },
                              }),
                              [],
                            )}
                            refetch={useCallback(
                              () => dashboard.refetch("chart1315Data"),
                              [dashboard.isLoading.chart1315Data],
                            )}
                          />
                        </div>
                      </div>
                      <div className="px-6 max-lg:px-5 max-md:px-4 pb-6 max-lg:pb-5 max-md:pb-19 bg-background-dashboard dark:bg-background-dashboard-dark transition-all duration-300">
                        <Footer color="text-color-black-100 dark:text-color-white-90" />
                      </div>
                    </section>
                  ),
                },
              ]}
            />
          </div>
        </div>
      </div>
    </main>
  );
};

const Dashboard = () => {
  return (
    <DashboardFilterProvider>
      <DashboardContent />
      <ChatBot />
    </DashboardFilterProvider>
  );
};

export default React.memo(Dashboard);
