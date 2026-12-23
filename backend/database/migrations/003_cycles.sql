ALTER TABLE plans
  ADD COLUMN cycle_anchor DATE NULL,
  ADD COLUMN cycle_weeks SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  ADD CONSTRAINT valid_cycle CHECK (cycle_weeks >= 1 AND (cycle_weeks = 1 OR cycle_anchor IS NOT NULL));
