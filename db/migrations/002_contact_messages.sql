-- Messages submitted through the contact form in the footer.
CREATE TABLE contact_messages (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name       VARCHAR(80)   NOT NULL,
  email      VARCHAR(255)  NOT NULL,
  message    VARCHAR(1500) NOT NULL,
  ip         VARCHAR(45)   NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_contact_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
