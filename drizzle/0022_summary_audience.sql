UPDATE `session` SET `summary_audience` = '[]' WHERE `closed_at` IS NOT NULL AND `summary` IS NOT NULL AND `summary_audience` IS NULL;
