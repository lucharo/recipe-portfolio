-- How many times the AI was asked on each day (UTC). Nothing about who asked, or what.
CREATE TABLE IF NOT EXISTS ai_calls (
  day TEXT PRIMARY KEY,
  calls INTEGER NOT NULL
) STRICT;
