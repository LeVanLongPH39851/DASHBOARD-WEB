import axiosClient from "./axiosClient";
import * as payloads from "./payload_locals";
import { buildPayloadWithFilters } from "./payload_locals/buildPayloadWithFilters";

const apiRoute = import.meta.env.VITE_API_ROUTE;

const postChart = async (
  basePayload,
  appliedFilters,
  disibledFilters = [],
  force = false,
) => {
  const finalPayload = appliedFilters
    ? buildPayloadWithFilters(basePayload, appliedFilters, disibledFilters)
    : basePayload;

  // Set force parameter if it's a manual refetch
  if (force) {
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

export const chart878 = (appliedFilters, force = false) =>
  postChart(payloads.chart878, appliedFilters, ["startTimeFilters"], force);

export const chart879 = (appliedFilters, force = false) =>
  postChart(payloads.chart879, appliedFilters, ["startTimeFilters"], force);

export const chart880 = (appliedFilters, force = false) =>
  postChart(payloads.chart880, appliedFilters, ["startTimeFilters"], force);

export const chart894 = (appliedFilters, force = false) =>
  postChart(payloads.chart894, appliedFilters, ["startTimeFilters"], force);

export const chart895 = (appliedFilters, force = false) =>
  postChart(payloads.chart895, appliedFilters, [], force);

export const chart896 = (appliedFilters, force = false) =>
  postChart(payloads.chart896, appliedFilters, ["startTimeFilters"], force);

export const chart1217 = (appliedFilters, force = false) =>
  postChart(payloads.chart1217, appliedFilters, ["startTimeFilters"], force);

export const chart1218 = (appliedFilters, force = false) =>
  postChart(payloads.chart1218, appliedFilters, ["startTimeFilters"], force);

export const chart1222 = (appliedFilters, force = false) =>
  postChart(payloads.chart1222, appliedFilters, ["startTimeFilters"], force);

export const chart1228 = (appliedFilters, force = false) =>
  postChart(payloads.chart1228, appliedFilters, ["startTimeFilters"], force);

export const chart1230 = (appliedFilters, force = false) =>
  postChart(payloads.chart1230, appliedFilters, ["startTimeFilters"], force);

export const chart1231 = (appliedFilters, force = false) =>
  postChart(payloads.chart1231, appliedFilters, ["startTimeFilters"], force);

export const chart1233 = (appliedFilters, force = false) =>
  postChart(payloads.chart1233, appliedFilters, ["startTimeFilters"], force);

export const chart1291 = (appliedFilters, force = false) =>
  postChart(payloads.chart1291, appliedFilters, ["startTimeFilters"], force);

export const chart1292 = (appliedFilters, force = false) =>
  postChart(payloads.chart1292, appliedFilters, ["startTimeFilters"], force);

export const chart1293 = (appliedFilters, force = false) =>
  postChart(payloads.chart1293, appliedFilters, ["startTimeFilters"], force);

export const chart1294 = (appliedFilters, force = false) =>
  postChart(payloads.chart1294, appliedFilters, ["startTimeFilters"], force);

export const chart1296 = (appliedFilters, force = false) =>
  postChart(payloads.chart1296, appliedFilters, ["startTimeFilters"], force);

export const chart1297 = (appliedFilters, force = false) =>
  postChart(payloads.chart1297, appliedFilters, ["startTimeFilters"], force);

export const chart1298 = (appliedFilters, force = false) =>
  postChart(payloads.chart1298, appliedFilters, ["startTimeFilters"], force);

export const chart1307 = (appliedFilters, force = false) =>
  postChart(payloads.chart1307, appliedFilters, ["startTimeFilters"], force);

export const chart1309 = (appliedFilters, force = false) =>
  postChart(payloads.chart1309, appliedFilters, ["startTimeFilters"], force);

export const chart1313 = (appliedFilters, force = false) =>
  postChart(payloads.chart1313, appliedFilters, [], force);

export const chart1314 = (appliedFilters, force = false) =>
  postChart(payloads.chart1314, appliedFilters, [], force);

export const chart1315 = (appliedFilters, force = false) =>
  postChart(payloads.chart1315, appliedFilters, [], force);

export const chart1316 = (appliedFilters, force = false) =>
  postChart(payloads.chart1316, appliedFilters, ["startTimeFilters"], force);

export const chart1318 = (appliedFilters, force = false) =>
  postChart(payloads.chart1318, appliedFilters, ["startTimeFilters"], force);

export const chart1323 = (appliedFilters, force = false) =>
  postChart(payloads.chart1323, appliedFilters, ["startTimeFilters"], force);

export const chart1324 = (appliedFilters, force = false) =>
  postChart(payloads.chart1324, appliedFilters, ["startTimeFilters"], force);

export const chart1325 = (appliedFilters, force = false) =>
  postChart(payloads.chart1325, appliedFilters, ["startTimeFilters"], force);

export const chart1327 = (appliedFilters, force = false) =>
  postChart(payloads.chart1327, appliedFilters, ["startTimeFilters"], force);

export const chart1328 = (appliedFilters, force = false) =>
  postChart(payloads.chart1328, appliedFilters, ["startTimeFilters"], force);

export const chart1329 = (appliedFilters, force = false) =>
  postChart(payloads.chart1329, appliedFilters, ["startTimeFilters"], force);

export const chart1330 = (appliedFilters, force = false) =>
  postChart(payloads.chart1330, appliedFilters, ["startTimeFilters"], force);

export const chart1331 = (appliedFilters, force = false) =>
  postChart(payloads.chart1331, appliedFilters, ["startTimeFilters"], force);

export const chart1332 = (appliedFilters, force = false) =>
  postChart(payloads.chart1332, appliedFilters, ["startTimeFilters"], force);

export const chart1333 = (appliedFilters, force = false) =>
  postChart(payloads.chart1333, appliedFilters, ["startTimeFilters"], force);

export const chart1334 = (appliedFilters, force = false) =>
  postChart(payloads.chart1334, appliedFilters, ["startTimeFilters"], force);

export const chart1335 = (appliedFilters, force = false) =>
  postChart(payloads.chart1335, appliedFilters, ["startTimeFilters"], force);

export const chart1336 = (appliedFilters, force = false) =>
  postChart(payloads.chart1336, appliedFilters, ["startTimeFilters"], force);

export const chart1337 = (appliedFilters, force = false) =>
  postChart(payloads.chart1337, appliedFilters, ["startTimeFilters"], force);

export const getMaxInsert = () => {
  const userId = sessionStorage.getItem("user_id");
  return axiosClient.post(apiRoute, {
    ...payloads.maxInsertPayload,
    user_id: userId,
  });
};

export const getFilterChannel = () => {
  const userId = sessionStorage.getItem("user_id");
  return axiosClient.post(apiRoute, {
    ...payloads.filterChannelPayload,
    user_id: userId,
  });
};

export const getFilterProvince = () => {
  const userId = sessionStorage.getItem("user_id");
  return axiosClient.post(apiRoute, {
    ...payloads.filterProvincePayload,
    user_id: userId,
  });
};
