export const filterProvincePayload = {
  url: `${import.meta.env.VITE_API_DOMAIN}/api/v1/chart/data`,
  payload: {
    datasource: {
      id: 263,
      type: "table",
    },
    force: false,
    form_data: {
      adhoc_filters: [
        {
          clause: "WHERE",
          comparator: "Không rõ",
          datasourceWarning: false,
          expressionType: "SIMPLE",
          filterOptionName: "filter_at3bs0dcw1t_491pzvxhs0c",
          isExtra: false,
          isNew: false,
          operator: "!=",
          operatorId: "NOT_EQUALS",
          sqlExpression: null,
          subject: "province_name",
        },
      ],
      dashboardId: 56,
      datasource: "263__table",
      defaultToFirstItem: false,
      enableEmptyFilter: false,
      extra_filters: [],
      extra_form_data: {},
      force: false,
      groupby: ["province_name"],
      inverseSelection: false,
      inView: true,
      metrics: ["count"],
      multiSelect: true,
      native_filter_id: "NATIVE_FILTER-5-zUUSzE-s5VFLrg8j1u5",
      result_format: "json",
      result_type: "full",
      row_limit: 1000,
      searchAllOptions: false,
      showSearch: true,
      sortAscending: false,
      sortMetric: "view",
      type: "NATIVE_FILTER",
      url_params: {
        native_filters_key:
          "HTzxQyLrUmqugIqLQXPzdVcp1E-I0jafuIX8lYS0TiXL7fWmfimeNcy8YWCFbky1",
      },
      viz_type: "filter_select",
    },
    queries: [
      {
        annotation_layers: [],
        applied_time_extras: {},
        columns: ["province_name"],
        custom_form_data: {},
        custom_params: {},
        extras: {
          having: "",
          where: "",
        },
        filters: [
          {
            col: "province_name",
            op: "!=",
            val: "Không rõ",
          },
        ],
        metrics: ["view"],
        order_desc: true,
        orderby: [["view", false]],
        row_limit: 1000,
        series_limit: 0,
        url_params: {
          native_filters_key:
            "HTzxQyLrUmqugIqLQXPzdVcp1E-I0jafuIX8lYS0TiXL7fWmfimeNcy8YWCFbky1",
        },
      },
    ],
    result_format: "json",
    result_type: "full",
  },
};
