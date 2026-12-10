ALTER TABLE orders
  ADD COLUMN customer_email VARCHAR(255) NULL AFTER user_id;

UPDATE orders o
JOIN users u ON u.id = o.user_id
SET o.customer_email = u.email;

ALTER TABLE orders
  MODIFY COLUMN user_id BIGINT UNSIGNED NULL,
  MODIFY COLUMN customer_email VARCHAR(255) NOT NULL,
  ADD KEY idx_orders_customer_email (customer_email);
