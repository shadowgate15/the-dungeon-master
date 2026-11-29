-- An unsettled Audience is null, distinct from the empty list (written before the Party had any
-- Character). SQLite cannot drop NOT NULL in place, and a table rebuild would cascade-delete every
-- `call_part` row, so swap the columns instead. Settled rows keep their Audience as stored; only a
-- pending Call and the entries waiting on one become null.
ALTER TABLE `call` ADD `audience_next` text;--> statement-breakpoint
UPDATE `call` SET `audience_next` = `audience` WHERE `state` != 'pending';--> statement-breakpoint
ALTER TABLE `call` DROP COLUMN `audience`;--> statement-breakpoint
ALTER TABLE `call` RENAME COLUMN `audience_next` TO `audience`;--> statement-breakpoint
ALTER TABLE `event` ADD `audience_next` text;--> statement-breakpoint
UPDATE `event` SET `audience_next` = `audience` WHERE `audience_call` IS NULL;--> statement-breakpoint
ALTER TABLE `event` DROP COLUMN `audience`;--> statement-breakpoint
ALTER TABLE `event` RENAME COLUMN `audience_next` TO `audience`;
