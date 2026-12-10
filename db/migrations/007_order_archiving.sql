ALTER TABLE orders
  ADD COLUMN archived_at DATETIME NULL,
  ADD KEY idx_orders_archived_created (archived_at, created_at);
