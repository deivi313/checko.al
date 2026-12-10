-- Unverified contact submissions are kept separately until the email owner confirms.
CREATE TABLE contact_verifications (
  token_hash CHAR(64)     NOT NULL,
  name       VARCHAR(80)  NOT NULL,
  email      VARCHAR(255) NOT NULL,
  message    VARCHAR(1500) NOT NULL,
  ip         VARCHAR(45)  NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL,
  used_at    DATETIME NULL,
  PRIMARY KEY (token_hash),
  KEY idx_contact_verifications_email_created (email, created_at),
  KEY idx_contact_verifications_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
