// src/components/Filter.jsx
import React, { useState, useEffect, useCallback, useMemo } from "react";
import DateRangeFilter from "./components/DataRangeFilter";
import ButtonFilter from "./components/ButtonFilter";
import SelectMultiFilter from "./components/SelectMultiFilter";
import CheckboxMultiFilter from "./components/CheckboxMultiFilter";
import {
  getYesterday,
  getDayBeforeYesterday,
  resetUserSessionAndKillQueries,
} from "../../../helpers/helper";
import iconXBlack from "../../../assets/icon_x_black.png";
import iconXBlackDark from "../../../assets/icon_x_black_dark.png";
import iconReset from "../../../assets/icon_reset.png";
import iconResetDark from "../../../assets/icon_reset_dark.png";
import GroupFilter from "./components/GroupFilter";
import RangeFilter from "./components/RangeFilter";
import {
  useDashboardFilters,
  useDashboardFilterValues,
  useDarkMode,
  useHorizontal,
  useCurrentTab,
  useScreenMd,
  useIsOpen,
  useDashboardCrossFilters,
} from "../../../context/DashboardFilterContext";

const DISABLE_TABS = {
  overview: "overview",
  channel: "channel",
  program: "program",
};

const FilterLocal = ({ filters, horizontalFixed = false }) => {
  // console.log("Filter");

  const ALL_PLATFORMS = useMemo(
    () => [
      { value: "SMART_TV", label: "SMART_TV" },
      { value: "PC/Lap", label: "PC/Lap" },
      { value: "MOBILE", label: "MOBILE" },
      { value: "TABLET", label: "TABLET" },
    ],
    [],
  );

  const ALL_REGIONALS = useMemo(
    () => [
      { value: "Bắc Trung Bộ", label: "Bắc Trung Bộ" },
      { value: "Đồng bằng sông Cửu Long", label: "Đồng bằng sông Cửu Long" },
      { value: "Đồng bằng sông Hồng", label: "Đồng bằng sông Hồng" },
      { value: "Đông Nam Bộ", label: "Đông Nam Bộ" },
      {
        value: "Nam Trung Bộ và Tây Nguyên",
        label: "Nam Trung Bộ và Tây Nguyên",
      },
      {
        value: "Trung du và miền núi phía Bắc",
        label: "Trung du và miền núi phía Bắc",
      },
    ],
    [],
  );

  const VALUE_DEFAULT = useMemo(() => [], []);

  const DEFAULT_RANGE_HOUR = useMemo(() => ({ min: 0, max: 1439 }), []);

  const toOptions = (items = [], field) =>
    items.map((item) => ({
      value: item[field],
      label: item[field],
    }));

  const FILTER_SESSION_KEY = "dashboard_filters_locals";
  const FILTERS = "filter_sessions_locals";

  var filterSessions = JSON.parse(sessionStorage.getItem(FILTERS)) || {};
  const ALL_PROVINCES = useMemo(
    () => toOptions(filters?.filterProvince, "province_name"),
    [filters?.filterProvince],
  );
  if (ALL_PROVINCES[0]?.value) filterSessions.provinces = ALL_PROVINCES;
  const ALL_CHANNELS = useMemo(
    () => toOptions(filters?.filterChannel, "channel_name_tvd"),
    [filters?.filterChannel],
  );
  if (ALL_CHANNELS[0]?.value) filterSessions.channels = ALL_CHANNELS;

  sessionStorage.setItem(FILTERS, JSON.stringify(filterSessions));

  const { appliedFilters, setAppliedFilters } = useDashboardFilters();
  const { filterValues, setFilterValues } = useDashboardFilterValues();
  const { value: darkMode, setValue: setDarkMode } = useDarkMode();
  const { value: currentTab, setValue: setCurrentTab } = useCurrentTab();
  const { value: screenMd, setValue: setScreenMd } = useScreenMd();
  const { value: horizontal, setValue: setHorizontal } = useHorizontal();
  const { value: isOpen, setValue: setIsOpen } = useIsOpen();
  const { crossFilters, setCrossFilters } = useDashboardCrossFilters();

  useEffect(() => {
    const filterId = document.getElementById("filter");

    if (!filterId) return;

    let wasSticky = false;

    const handleScroll = () => {
      const threshold = window.innerWidth < 1025 ? 40 : 60;
      const isSticky = window.scrollY > threshold;

      if (isSticky === wasSticky) return;
      wasSticky = isSticky;

      filterId.classList.remove(
        "top-0",
        "top-15",
        "max-lg:top-13",
        "max-md:top-10",
      );

      if (isSticky) {
        filterId.classList.add("top-0");
      } else {
        filterId.classList.add("top-15", "max-lg:top-13", "max-md:top-10");
      }
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, [isOpen, horizontal]);

  useEffect(() => {
    const relatives = document.querySelectorAll(".filter-relative");

    const observers = Array.from(relatives)
      .map((relative) => {
        const absolute = relative.querySelector(".filter-absolute");
        if (!absolute) return null;

        const initialHeight = relative.dataset.initialHeight || "zero"; // lấy từ data attribute

        const updateHeight = () => {
          const isVisible =
            absolute.classList.contains("visible") &&
            absolute.classList.contains("opacity-100") &&
            absolute.classList.contains("top-0");

          relative.style.height = isVisible
            ? `${absolute.offsetHeight}px`
            : "0px";
        };

        // Set height ban đầu
        relative.style.height =
          initialHeight === "match" ? `${absolute.offsetHeight}px` : "0px";

        const resizeObserver = new ResizeObserver(updateHeight);
        resizeObserver.observe(absolute);

        const mutationObserver = new MutationObserver(updateHeight);
        mutationObserver.observe(absolute, { attributeFilter: ["class"] });

        return { resizeObserver, mutationObserver };
      })
      .filter(Boolean);

    return () =>
      observers.forEach(({ resizeObserver, mutationObserver }) => {
        resizeObserver.disconnect();
        mutationObserver.disconnect();
      });
  }, [horizontal, currentTab]);

  // Sync context → form
  useEffect(() => {
    if (!appliedFilters) return;

    resetUserSessionAndKillQueries();

    // ✅ Lookup tables: field → options array
    const lookups = {
      platforms: ALL_PLATFORMS,
      provinces: ALL_PROVINCES[0].value
        ? ALL_PROVINCES
        : sessionStorage.getItem(FILTERS) !== "{}"
          ? JSON.parse(sessionStorage.getItem(FILTERS)).provinces
          : ALL_PROVINCES,
      regionals: ALL_REGIONALS,
      channels: ALL_CHANNELS[0].value
        ? ALL_CHANNELS
        : sessionStorage.getItem(FILTERS) !== "{}"
          ? JSON.parse(sessionStorage.getItem(FILTERS)).channels
          : ALL_CHANNELS,
    };

    sessionStorage.setItem(FILTER_SESSION_KEY, JSON.stringify(appliedFilters));

    const transformed = {
      ...filterValues,
      startDate: appliedFilters.startDate || getYesterday(),
      endDate: appliedFilters.endDate || getYesterday(),
      // ✅ Generic map tất cả arrays
      ...Object.fromEntries(
        Object.entries(lookups).map(([field, options]) => [
          field,
          (appliedFilters[field] || [])
            .map((val) => options.find((item) => item.value === val))
            .filter(Boolean),
        ]),
      ),
      startHours: appliedFilters.startHours || { min: 0, max: 1439 },
    };
    setFilterValues(transformed);
  }, [appliedFilters]);

  const handleDateRangeChange = useCallback(({ startDate: s, endDate: e }) => {
    setFilterValues((prev) => ({ ...prev, startDate: s, endDate: e }));
  }, []);

  const handleDaysChange = useCallback((selectedDays) => {
    const normalizedDays = [];
    const groupMap = new Map();

    selectedDays.forEach((day) => {
      if (!day.groupId) {
        normalizedDays.push(day);
        return;
      }

      if (groupMap.has(day.groupId)) {
        const oldIndex = groupMap.get(day.groupId);
        normalizedDays[oldIndex] = day;
      } else {
        groupMap.set(day.groupId, normalizedDays.length);
        normalizedDays.push(day);
      }
    });

    setFilterValues((prev) => ({
      ...prev,
      days: normalizedDays,
    }));
  }, []);

  const handleFilterChange = useCallback((field, value) => {
    setFilterValues((prev) => ({ ...prev, [field]: value }));
  }, []);

  const createFilterChangeHandler = useCallback(
    (field) => (value) => {
      handleFilterChange(field, value);
    },
    [handleFilterChange],
  );

  const onSubmit = (e) => {
    e.preventDefault();

    if (!filterValues) {
      setAppliedFilters(null);
      return;
    }

    // ✅ Extract keys động từ filterValues (tự động tất cả array fields)
    const arrayFields = Object.keys(filterValues).filter(
      (key) => Array.isArray(filterValues[key]), // Chỉ array mới map .value
    );

    const transformed = {
      ...filterValues,
      ...Object.fromEntries(
        arrayFields.map((key) => [
          key,
          (filterValues[key] || []).map((item) => item.value),
        ]),
      ),
    };

    setAppliedFilters(transformed);

    if (screenMd) {
      setIsOpen((prev) => !prev);
    }

    setCrossFilters({ ...crossFilters, main: null, skipNext: null });
  };

  const onReset = () => {
    // THEN reset filters
    setAppliedFilters(null);
    setFilterValues(null);
    setCrossFilters(null);
    sessionStorage.removeItem(FILTER_SESSION_KEY);
    sessionStorage.removeItem(FILTERS);

    resetUserSessionAndKillQueries();

    if (screenMd) {
      setIsOpen((prev) => !prev);
    }
  };

  const COMPONENTS = useMemo(
    () => [
      <CheckboxMultiFilter
        label="Vùng"
        placeholder="Chọn vùng"
        options={ALL_REGIONALS}
        value={filterValues?.regionals || VALUE_DEFAULT}
        onChange={createFilterChangeHandler("regionals")}
        marginBottom="mb-4 max-lg:mb-3 max-md:mb-2"
      />,
      <SelectMultiFilter
        label="Tỉnh/TP"
        placeholder="Chọn Tỉnh/TP"
        options={ALL_PROVINCES}
        value={filterValues?.provinces || VALUE_DEFAULT}
        onChange={createFilterChangeHandler("provinces")}
        marginBottom="mb-4 max-lg:mb-3 max-md:mb-2"
        horizontalFixed={horizontalFixed}
      />,
    ],
    [
      filterValues?.provinces?.length,
      filterValues?.regionals?.length,
      ALL_PROVINCES,
    ],
  );

  return (
    <>
      <aside
        className={`${horizontalFixed ? "w-full" : `${!isOpen || horizontal ? "w-0" : "w-[16%] max-md:w-0"} h-full`} transition-all duration-300`}
      >
        <div
          id="filter"
          className={`${horizontalFixed ? "w-full" : `bg-background-light dark:bg-background-dark border-r border-background-line-gray dark:border-background-white-15 w-[16%] max-md:w-[65%] max-md:z-9999 overflow-y-auto fixed left-0 ${!isOpen || horizontal ? "-translate-x-full" : ""} top-15 max-lg:top-13 max-md:top-10 max-md:px-4 max-lg:px-5 px-6 pt-4 max-lg:pt-3 max-md:pt-2 pb-20 transition-all duration-300 h-full`}`}
        >
          {!horizontalFixed && (
            <div className="flex justify-between items-center h-10.5 max-lg:h-9 max-md:h-8 mb-2 max-lg:mb-1.5 max-md:mb-1">
              <span className="text-background-black-child-tab dark:text-color-white-90 transition-all duration-300 text-[16px] max-lg:text-sm max-md:text-xs font-semibold">
                Bộ lọc
              </span>
              <figure
                className="cursor-pointer transition-all duration-300 hover:rotate-180"
                onClick={() => setIsOpen((prev) => !prev)}
              >
                <img
                  src={!darkMode ? iconXBlack : iconXBlackDark}
                  className="w-3.25 max-lg:w-2.75 max-md:w-2.5"
                  alt="Icon X Black"
                />
              </figure>
            </div>
          )}
          <form
            className={`${horizontalFixed ? "flex flex-wrap gap-2 max-lg:gap-1.5 max-md:gap-1.5 max-md:grid max-md:grid-cols-2 items-center" : ""}`}
            onSubmit={onSubmit}
            onReset={onReset}
          >
            <div className="max-md:col-span-2">
              <DateRangeFilter
                startDate={filterValues?.startDate || getYesterday()}
                endDate={filterValues?.endDate || getYesterday()}
                onChange={handleDateRangeChange}
                horizontalFixed={horizontalFixed}
              />
            </div>

            <SelectMultiFilter
              label="Kênh"
              placeholder="Chọn kênh..."
              options={ALL_CHANNELS}
              value={filterValues?.channels || VALUE_DEFAULT}
              onChange={createFilterChangeHandler("channels")}
              marginBottom="mb-4 max-lg:mb-3 max-md:mb-2"
              horizontalFixed={horizontalFixed}
            />

            {currentTab == DISABLE_TABS.program && (
              <RangeFilter
                label="Giờ phát sóng"
                min={0}
                max={1439}
                step={1}
                value={filterValues?.startHours || DEFAULT_RANGE_HOUR}
                onChange={createFilterChangeHandler("startHours")}
                marginBottom={"mb-4 max-lg:mb-3 max-md:mb-2"}
                horizontalFixed={horizontalFixed}
              />
            )}

            {!horizontal ? (
              <CheckboxMultiFilter
                label="Thiết bị"
                placeholder="Chọn thiết bị"
                options={ALL_PLATFORMS}
                value={filterValues?.platforms || VALUE_DEFAULT}
                onChange={createFilterChangeHandler("platforms")}
                marginBottom="mb-4 max-lg:mb-3 max-md:mb-2"
                isEnglish={true}
              />
            ) : (
              <SelectMultiFilter
                label="Thiết bị"
                placeholder="Chọn thiết bị"
                options={ALL_PLATFORMS}
                value={filterValues?.platforms || VALUE_DEFAULT}
                onChange={createFilterChangeHandler("platforms")}
                marginBottom="mb-4 max-lg:mb-3 max-md:mb-2"
                horizontalFixed={horizontalFixed}
                isEnglish={true}
              />
            )}

            {!horizontal && (
              <GroupFilter title={"Khu vực"} components={COMPONENTS} />
            )}

            {horizontal && (
              <>
                <SelectMultiFilter
                  label="Vùng"
                  placeholder="Chọn vùng"
                  options={ALL_REGIONALS}
                  value={filterValues?.regionals || VALUE_DEFAULT}
                  onChange={createFilterChangeHandler("regionals")}
                  marginBottom="mb-4 max-lg:mb-3 max-md:mb-2"
                  horizontalFixed={horizontalFixed}
                />
                <SelectMultiFilter
                  label="Tỉnh/TP"
                  placeholder="Chọn Tỉnh/TP"
                  options={ALL_PROVINCES}
                  value={filterValues?.provinces || VALUE_DEFAULT}
                  onChange={createFilterChangeHandler("provinces")}
                  marginBottom="mb-4 max-lg:mb-3 max-md:mb-2"
                  horizontalFixed={horizontalFixed}
                />
              </>
            )}

            <div
              className={`flex justify-center items-center transition-all duration-700 bg-background-light ${!horizontalFixed ? `dark:bg-background-dark fixed bottom-0 left-0 w-[16%] max-md:w-[65%] border-r border-background-line-gray dark:border-background-white-15 ${!isOpen || horizontal ? "-translate-x-full" : ""} shadow-2xl shadow-color-black-50 dark:shadow-color-white-90 py-3 max-lg:py-2.5 max-lg:gap-2 gap-4` : "gap-1 dark:bg-background-chart-dark max-md:justify-start max-md:col-span-2"}`}
            >
              <ButtonFilter
                text={"Áp dụng bộ lọc"}
                background={"bg-background-primary"}
                color={"text-background-check-box"}
                type={"submit"}
              />
              <ButtonFilter
                text={"Đặt lại"}
                background={"bg-background-light dark:bg-transparent"}
                color={"text-background-black-90 dark:text-color-white-50"}
                type={"reset"}
                src={!darkMode ? iconReset : iconResetDark}
                alt={"Icon Reset"}
                width={"w-3 max-lg:w-2.75 max-md:w-2.5"}
              />
            </div>
          </form>
        </div>
      </aside>
    </>
  );
};

export default React.memo(FilterLocal);
