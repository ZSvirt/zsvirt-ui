CREATE TABLE zstack_ui.zs_customer_locale_pack (
  locale VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
  revision CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  template_revision CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  overrides MEDIUMBLOB NOT NULL,
  updated_by VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  updated_at DATETIME(3) NOT NULL
) ENGINE=InnoDB;
