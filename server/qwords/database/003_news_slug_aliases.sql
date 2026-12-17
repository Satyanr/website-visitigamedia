-- Run after 002 with foreign key checks enabled. DDL commits implicitly.
CREATE TABLE IF NOT EXISTS news_slug_aliases (
  `old_slug` VARCHAR(120) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `news_id` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  PRIMARY KEY (old_slug),
  FOREIGN KEY (news_id) REFERENCES news(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- IF NOT EXISTS alone does not validate a previously installed table.
SET @migration_003_ok = 0;
SET @migration_003_ok = (
  @@SESSION.foreign_key_checks = 1
  AND (SELECT COUNT(*) FROM schema_versions WHERE version IN (1, 2)) = 2
  AND NOT EXISTS (
    SELECT 1 FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'news_slug_aliases_archive'
  )
  AND EXISTS (
    SELECT 1 FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'news_slug_aliases'
      AND TABLE_TYPE = 'BASE TABLE' AND ENGINE = 'InnoDB'
      AND TABLE_COLLATION = 'utf8mb4_unicode_ci'
  )
  AND (
    SELECT COUNT(*) = 2
      AND SUM(COLUMN_NAME = 'old_slug' AND COLUMN_TYPE = 'varchar(120)') = 1
      AND SUM(COLUMN_NAME = 'news_id' AND COLUMN_TYPE = 'char(36)') = 1
      AND SUM(IS_NULLABLE = 'NO' AND CHARACTER_SET_NAME = 'ascii'
              AND COLLATION_NAME = 'ascii_bin' AND EXTRA = '') = 2
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'news_slug_aliases'
  )
  AND (
    SELECT COUNT(*) = 1
      AND SUM(INDEX_NAME = 'PRIMARY' AND COLUMN_NAME = 'old_slug' AND SUB_PART IS NULL) = 1
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'news_slug_aliases' AND NON_UNIQUE = 0
  )
  AND (
    SELECT COUNT(*) = 2 AND SUM(CONSTRAINT_TYPE = 'FOREIGN KEY') = 1
    FROM information_schema.TABLE_CONSTRAINTS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'news_slug_aliases'
  )
  AND (
    SELECT COUNT(*) = 1
      AND SUM(k.COLUMN_NAME = 'news_id' AND k.REFERENCED_TABLE_SCHEMA = DATABASE()
              AND k.REFERENCED_TABLE_NAME = 'news' AND k.REFERENCED_COLUMN_NAME = 'id'
              AND r.DELETE_RULE = 'CASCADE' AND r.UPDATE_RULE IN ('RESTRICT', 'NO ACTION')) = 1
    FROM information_schema.KEY_COLUMN_USAGE k
    JOIN information_schema.REFERENTIAL_CONSTRAINTS r
      ON r.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA AND r.TABLE_NAME = k.TABLE_NAME
      AND r.CONSTRAINT_NAME = k.CONSTRAINT_NAME
    WHERE k.TABLE_SCHEMA = DATABASE() AND k.TABLE_NAME = 'news_slug_aliases'
  )
);

INSERT INTO schema_versions (version)
SELECT 3 FROM DUAL
WHERE @migration_003_ok = 1
  AND NOT EXISTS (SELECT 1 FROM schema_versions WHERE version = 3);

-- A zero result requires review even if the SQL client reported no errors.
SELECT @migration_003_ok AS migration_003_ok,
       EXISTS (SELECT 1 FROM schema_versions WHERE version = 3) AS version_3_present;
