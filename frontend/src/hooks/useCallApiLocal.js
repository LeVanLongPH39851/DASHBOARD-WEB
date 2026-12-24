import { useApi } from "./useApi";
import * as getChart from "../api/dashboardApiLocal";
import {
  useDashboardFilters,
  useDashboardCrossFilters,
} from "../context/DashboardFilterContext";

const createChartHook =
  (apiFn, keyMain = "") =>
  () => {
    const { appliedFilters } = useDashboardFilters();
    const { crossFilters } = useDashboardCrossFilters();

    const shouldSkip =
      crossFilters?.skipNext === keyMain ||
      (crossFilters?.main && keyMain === crossFilters.main);

    // Only pass appliedFilters to useApi, not crossFilters
    // crossFilters is only used for shouldSkip logic
    return useApi(apiFn, [appliedFilters], { shouldSkip });
  };

export const useChart878 = () => createChartHook(getChart.chart878)();

export const useChart879 = () => createChartHook(getChart.chart879)();

export const useChart880 = () => createChartHook(getChart.chart880)();

export const useChart894 = () => createChartHook(getChart.chart894)();

export const useChart895 = () => createChartHook(getChart.chart895)();

export const useChart896 = () => createChartHook(getChart.chart896)();

export const useChart1217 = () => createChartHook(getChart.chart1217)();

export const useChart1218 = () => createChartHook(getChart.chart1218)();

export const useChart1222 = () => createChartHook(getChart.chart1222)();

export const useChart1228 = () => createChartHook(getChart.chart1228)();

export const useChart1230 = () => createChartHook(getChart.chart1230)();

export const useChart1231 = () => createChartHook(getChart.chart1231)();

export const useChart1233 = () => createChartHook(getChart.chart1233)();

export const useChart1291 = () => createChartHook(getChart.chart1291)();

export const useChart1292 = () => createChartHook(getChart.chart1292)();

export const useChart1293 = () => createChartHook(getChart.chart1293)();

export const useChart1294 = () => createChartHook(getChart.chart1294)();

export const useChart1296 = () => createChartHook(getChart.chart1296)();

export const useChart1297 = () => createChartHook(getChart.chart1297)();

export const useChart1298 = () => createChartHook(getChart.chart1298)();

export const useChart1307 = () => createChartHook(getChart.chart1307)();

export const useChart1309 = () => createChartHook(getChart.chart1309)();

export const useChart1313 = () => createChartHook(getChart.chart1313)();

export const useChart1314 = () => createChartHook(getChart.chart1314)();

export const useChart1315 = () => createChartHook(getChart.chart1315)();

export const useChart1316 = () => createChartHook(getChart.chart1316)();

export const useChart1318 = () => createChartHook(getChart.chart1318)();

export const useChart1323 = () => createChartHook(getChart.chart1323)();

export const useChart1324 = () => createChartHook(getChart.chart1324)();

export const useChart1325 = () => createChartHook(getChart.chart1325)();

export const useChart1327 = () => createChartHook(getChart.chart1327)();

export const useChart1328 = () => createChartHook(getChart.chart1328)();

export const useChart1329 = () => createChartHook(getChart.chart1329)();

export const useChart1330 = () => createChartHook(getChart.chart1330)();

export const useChart1331 = () => createChartHook(getChart.chart1331)();

export const useChart1332 = () => createChartHook(getChart.chart1332)();

export const useChart1333 = () => createChartHook(getChart.chart1333)();

export const useChart1334 = () => createChartHook(getChart.chart1334)();

export const useChart1335 = () => createChartHook(getChart.chart1335)();

export const useChart1336 = () => createChartHook(getChart.chart1336)();

export const useChart1337 = () => createChartHook(getChart.chart1337)();

export const useMaxInsertReturnApi = () => {
  return useApi(getChart.getMaxInsert);
};

export const useFilterChannelReturnApi = () => {
  return useApi(getChart.getFilterChannel);
};

export const useFilterProvinceReturnApi = () => {
  return useApi(getChart.getFilterProvince);
};
