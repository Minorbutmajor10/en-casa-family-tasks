ALTER TABLE plans
 ADD COLUMN month_mask INT UNSIGNED NULL,
 ADD COLUMN month_anchor DATE NULL,
 ADD COLUMN cycle_months SMALLINT UNSIGNED NOT NULL DEFAULT 1,
 ADD CONSTRAINT valid_month_rotation CHECK (cycle_months>=1 AND (month_mask IS NULL OR (month_mask BETWEEN 1 AND 2147483647 AND month_anchor IS NOT NULL AND month_day IS NOT NULL)));
