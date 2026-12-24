export const filterChannelPayload = {
  url: `${import.meta.env.VITE_API_DOMAIN}/api/v1/chart/data`,
  payload: {
    datasource: {
      id: 264,
      type: "table",
    },
    force: false,
    form_data: {
      adhoc_filters: [],
      dashboardId: 56,
      datasource: "264__table",
      defaultToFirstItem: false,
      enableEmptyFilter: false,
      extra_filters: [],
      extra_form_data: {
        time_range:
          'DATEADD(DATETIME("today"),-1, DAY) : DATEADD(DATETIME("today"),-1, SECOND)',
      },
      force: false,
      granularity_sqla: null,
      groupby: ["channel_name_tvd"],
      inverseSelection: false,
      inView: true,
      metrics: ["count"],
      multiSelect: true,
      native_filter_id: "NATIVE_FILTER-q6dA4vslK99LJuomLM1Qt",
      result_format: "json",
      result_type: "full",
      row_limit: 1000,
      searchAllOptions: false,
      showSearch: true,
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
        columns: ["channel_name_tvd"],
        custom_form_data: {},
        custom_params: {},
        extras: {
          having: "",
          where: "",
        },
        filters: [],
        granularity: null,
        metrics: [],
        order_desc: true,
        orderby: [["channel_name_tvd", true]],
        row_limit: 1000,
        series_limit: 0,
        time_range:
          'DATEADD(DATETIME("today"),-1, DAY) : DATEADD(DATETIME("today"),-1, SECOND)',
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
