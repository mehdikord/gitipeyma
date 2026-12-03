-- AlterTable
ALTER TABLE `services` ADD COLUMN `show_insurance` BOOLEAN NOT NULL DEFAULT false AFTER `is_highlighted`;
