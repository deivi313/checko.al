UPDATE orders SET status = 'confirmed' WHERE status = 'out_for_delivery';

ALTER TABLE orders
  MODIFY COLUMN status ENUM('pending','confirmed','delivered','cancelled') NOT NULL DEFAULT 'pending';
