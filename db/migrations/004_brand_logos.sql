ALTER TABLE brands
  ADD COLUMN logo_url VARCHAR(500) NULL AFTER slug,
  ADD COLUMN logo_public_id VARCHAR(255) NULL AFTER logo_url;
