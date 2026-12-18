-- Per story, for one edition ({{EDITION}}): reported by story, never by position.
SELECT story AS story_key, ANY_VALUE(headline) AS headline,
  COUNT(DISTINCT IF(event_name='story_open', reader, NULL)) AS opened,
  COUNT(DISTINCT IF(event_name='story_read', reader, NULL)) AS read_through,
  COUNT(DISTINCT IF(event_name='section_open', reader, NULL)) AS opened_a_section,
  COUNT(DISTINCT IF(event_name IN ('backstory_click','backstory_page'), reader, NULL)) AS opened_backstory,
  COUNT(DISTINCT IF(event_name='outbound_click', reader, NULL)) AS followed_a_source
FROM e WHERE edition='{{EDITION}}' AND story IS NOT NULL
GROUP BY story ORDER BY opened DESC
