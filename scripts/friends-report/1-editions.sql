-- Completion and depth, per edition.
SELECT edition,
  COUNT(DISTINCT reader) AS readers,
  COUNT(DISTINCT IF(event_name='edition_start', reader, NULL)) AS started,
  COUNT(DISTINCT IF(event_name='edition_complete', reader, NULL)) AS finished,
  ROUND(SAFE_DIVIDE(COUNT(DISTINCT IF(event_name='edition_complete', reader, NULL)),
                    COUNT(DISTINCT IF(event_name='edition_start', reader, NULL))) * 100) AS pct_finished,
  COUNT(DISTINCT IF(event_name IN ('backstory_click','backstory_page','backstory_open_app'), reader, NULL)) AS opened_backstory,
  COUNT(DISTINCT IF(event_name='lies_revealed', reader, NULL)) AS revealed_lies,
  COUNT(DISTINCT IF(event_name IN ('story_shared','backstory_shared'), reader, NULL)) AS shared,
  COUNT(DISTINCT IF(event_name='alert_open', reader, NULL)) AS came_from_alert
FROM e WHERE edition IS NOT NULL
GROUP BY edition ORDER BY edition DESC
