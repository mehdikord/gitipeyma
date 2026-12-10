-- AlterTable
-- The languages a service is published in (["fa", "en", "tr"]); existing services start with all three.
ALTER TABLE `services` ADD COLUMN `active_languages` JSON NOT NULL DEFAULT ('["fa", "en", "tr"]') AFTER `is_active`;
