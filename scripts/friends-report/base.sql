-- Shared CTE: one row per reader event, editor and fixture traffic excluded. {{SINCE}} = YYYYMMDD.
WITH e AS (
  SELECT PARSE_DATE('%Y%m%d', event_date) AS day, TIMESTAMP_MICROS(event_timestamp) AS event_at,
    user_pseudo_id AS reader, event_name,
    (SELECT COALESCE(value.string_value, CAST(value.int_value AS STRING)) FROM UNNEST(event_params) WHERE key='edition_date') AS edition,
    (SELECT COALESCE(value.string_value, CAST(value.int_value AS STRING)) FROM UNNEST(event_params) WHERE key='story_key') AS story,
    (SELECT value.string_value FROM UNNEST(event_params) WHERE key='story_headline') AS headline,
    (SELECT value.string_value FROM UNNEST(event_params) WHERE key='section') AS section,
    (SELECT value.int_value FROM UNNEST(event_params) WHERE key='ga_session_id') AS session,
    device.category AS device
  FROM `ntk-analytics-517921.analytics_529875826.events_*`
  WHERE _TABLE_SUFFIX >= '{{SINCE}}'
    AND NOT EXISTS (SELECT 1 FROM UNNEST(event_params) WHERE key='traffic_type' AND value.string_value='internal')
)
