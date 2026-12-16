CREATE TABLE IF NOT EXISTS news_slug_aliases (
  `old_slug` VARCHAR(120) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `news_id` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  PRIMARY KEY (old_slug),
  FOREIGN KEY (news_id) REFERENCES news(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
