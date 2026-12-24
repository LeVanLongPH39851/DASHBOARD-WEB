import { useEffect, useRef } from "react";
import * as useCallApi from "./useCallApiLocal";

const HOOKS = [
  { hook: useCallApi.useChart878, dataKey: "chart878Data" },
  { hook: useCallApi.useChart879, dataKey: "chart879Data" },
  { hook: useCallApi.useChart880, dataKey: "chart880Data" },
  { hook: useCallApi.useChart894, dataKey: "chart894Data" },
  { hook: useCallApi.useChart895, dataKey: "chart895Data" },
  { hook: useCallApi.useChart896, dataKey: "chart896Data" },
  { hook: useCallApi.useChart1217, dataKey: "chart1217Data" },
  { hook: useCallApi.useChart1218, dataKey: "chart1218Data" },
  { hook: useCallApi.useChart1222, dataKey: "chart1222Data" },
  { hook: useCallApi.useChart1228, dataKey: "chart1228Data" },
  { hook: useCallApi.useChart1230, dataKey: "chart1230Data" },
  { hook: useCallApi.useChart1231, dataKey: "chart1231Data" },
  { hook: useCallApi.useChart1233, dataKey: "chart1233Data" },
  { hook: useCallApi.useChart1291, dataKey: "chart1291Data" },
  { hook: useCallApi.useChart1292, dataKey: "chart1292Data" },
  { hook: useCallApi.useChart1293, dataKey: "chart1293Data" },
  { hook: useCallApi.useChart1294, dataKey: "chart1294Data" },
  { hook: useCallApi.useChart1296, dataKey: "chart1296Data" },
  { hook: useCallApi.useChart1297, dataKey: "chart1297Data" },
  { hook: useCallApi.useChart1298, dataKey: "chart1298Data" },
  { hook: useCallApi.useChart1307, dataKey: "chart1307Data" },
  { hook: useCallApi.useChart1309, dataKey: "chart1309Data" },
  { hook: useCallApi.useChart1313, dataKey: "chart1313Data" },
  { hook: useCallApi.useChart1314, dataKey: "chart1314Data" },
  { hook: useCallApi.useChart1315, dataKey: "chart1315Data" },
  { hook: useCallApi.useChart1316, dataKey: "chart1316Data" },
  { hook: useCallApi.useChart1318, dataKey: "chart1318Data" },
  { hook: useCallApi.useChart1323, dataKey: "chart1323Data" },
  { hook: useCallApi.useChart1324, dataKey: "chart1324Data" },
  { hook: useCallApi.useChart1325, dataKey: "chart1325Data" },
  { hook: useCallApi.useChart1327, dataKey: "chart1327Data" },
  { hook: useCallApi.useChart1328, dataKey: "chart1328Data" },
  { hook: useCallApi.useChart1329, dataKey: "chart1329Data" },
  { hook: useCallApi.useChart1330, dataKey: "chart1330Data" },
  { hook: useCallApi.useChart1331, dataKey: "chart1331Data" },
  { hook: useCallApi.useChart1332, dataKey: "chart1332Data" },
  { hook: useCallApi.useChart1333, dataKey: "chart1333Data" },
  { hook: useCallApi.useChart1334, dataKey: "chart1334Data" },
  { hook: useCallApi.useChart1335, dataKey: "chart1335Data" },
  { hook: useCallApi.useChart1336, dataKey: "chart1336Data" },
  { hook: useCallApi.useChart1337, dataKey: "chart1337Data" },
  { hook: useCallApi.useMaxInsertReturnApi, dataKey: "maxInsertData" },
  { hook: useCallApi.useFilterChannelReturnApi, dataKey: "filterChannelData" },
  {
    hook: useCallApi.useFilterProvinceReturnApi,
    dataKey: "filterProvinceData",
  },
];

export const useDashboardData = () => {
  // console.log("useDashboardData");

  const hookResults = HOOKS.map(({ hook }) => hook());
  const hasLoggedRef = useRef(false);

  const data = {};
  const isLoading = {};
  const hasError = {};
  const refetchMap = {};

  HOOKS.forEach(({ dataKey }, index) => {
    data[dataKey] = hookResults[index].data;
    isLoading[dataKey] = hookResults[index].loading;
    hasError[dataKey] = hookResults[index].error;
    refetchMap[dataKey] = hookResults[index].refetch;
  });

  const anyLoading = Object.values(isLoading).some(Boolean);
  const allDataLoaded = Object.values(data).every((value) => value != null);

  useEffect(() => {
    if (!hasLoggedRef.current && allDataLoaded && !anyLoading) {
      Object.entries(data).forEach(([key, value]) => {
        console.log(`${key}:`, value);
      });
      hasLoggedRef.current = true;
    }
  }, [allDataLoaded, anyLoading]);

  const refetch = (key) => {
    if (!refetchMap[key]) {
      console.warn(`Không tìm thấy API với key: ${key}`);
      return Promise.resolve(null);
    }
    return refetchMap[key](true).catch((err) => {
      console.error(`Lỗi khi refetch ${key}:`, err);
      return null;
    });
  };

  return {
    ...data,
    isLoading,
    hasError,
    refetch,
  };
};
