-- Retention: of readers who finished an edition, how many opened another one within 7 days.
-- Plus the anti-metric: sessions per reader per day (reported, never a goal).
, done AS (SELECT reader, edition, MIN(day) AS day FROM e WHERE event_name='edition_complete' GROUP BY 1,2),
nxt AS (SELECT reader, edition, MIN(day) AS day FROM e WHERE event_name='edition_start' GROUP BY 1,2),
ret AS (
  SELECT d.reader, d.edition,
    LOGICAL_OR(n.edition > d.edition AND DATE_DIFF(n.day, d.day, DAY) BETWEEN 0 AND 7) AS came_back
  FROM done d LEFT JOIN nxt n USING (reader) GROUP BY 1,2),
sess AS (SELECT reader, day, COUNT(DISTINCT session) AS s FROM e WHERE session IS NOT NULL GROUP BY 1,2)
SELECT
  (SELECT COUNT(*) FROM ret) AS finished_an_edition,
  (SELECT COUNTIF(came_back) FROM ret) AS came_back_within_7_days,
  (SELECT COUNT(DISTINCT reader) FROM e) AS readers_total,
  (SELECT ROUND(AVG(s), 2) FROM sess) AS ANTI_METRIC_sessions_per_reader_day
