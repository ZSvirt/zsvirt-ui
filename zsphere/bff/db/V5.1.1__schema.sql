-- Some installations already have the pause_reason column.
SET @upload_session_pause_column = IF(
  EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = 'zstack_ui'
      AND TABLE_NAME = 'zs_resumable_upload_session'
      AND COLUMN_NAME = 'pause_reason'
  ),
  'SELECT 1',
  'ALTER TABLE `zstack_ui`.`zs_resumable_upload_session` ADD COLUMN `pause_reason` VARCHAR(32) DEFAULT NULL AFTER `status`'
);
PREPARE upload_session_statement FROM @upload_session_pause_column;
EXECUTE upload_session_statement;
DEALLOCATE PREPARE upload_session_statement;

ALTER TABLE `zstack_ui`.`zs_resumable_upload_session`
  MODIFY COLUMN `upload_type` ENUM('image', 'storagePackage', 'migrationServicePackage', 'platformServicePackage') NOT NULL;
