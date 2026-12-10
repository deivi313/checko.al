import 'server-only';
import { DataTypes } from 'sequelize';
import { getSequelize } from './index';

// Table structure is owned by db/migrations/*.sql (CHECK constraints, indexes ...).
// These models map onto it; they never call sequelize.sync().
function defineOrderCancellationRequest() {
  const T = DataTypes;
  return getSequelize().define('OrderCancellationRequest', {
    id: { type: T.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    orderId: { type: T.BIGINT.UNSIGNED, allowNull: false },
    userId: { type: T.BIGINT.UNSIGNED, allowNull: false },
    status: { type: T.ENUM('pending', 'approved', 'denied'), allowNull: false, defaultValue: 'pending' },
    requestedAt: { type: T.DATE, allowNull: false, defaultValue: T.NOW },
    reviewedAt: { type: T.DATE, allowNull: true },
    reviewedBy: { type: T.BIGINT.UNSIGNED, allowNull: true },
  }, { tableName: 'order_cancellation_requests', timestamps: false });
}

function build() {
  const sq = getSequelize();
  const T = DataTypes;
  const pk = { type: T.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true } as const;
  const fk = (allowNull = false) => ({ type: T.BIGINT.UNSIGNED, allowNull });
  const locale = T.ENUM('en', 'sq', 'it');

  const User = sq.define('User', {
    id: pk,
    name: { type: T.STRING(80), allowNull: false },
    email: { type: T.STRING(255), allowNull: false, unique: true },
    passwordHash: { type: T.STRING(255), allowNull: false },
    role: { type: T.ENUM('user', 'admin'), allowNull: false, defaultValue: 'user' },
    isActive: { type: T.BOOLEAN, allowNull: false, defaultValue: true },
  }, { tableName: 'users' });

  const Session = sq.define('Session', {
    id: { type: T.STRING(64), primaryKey: true },
    userId: fk(),
    ip: { type: T.STRING(45), allowNull: true },
    userAgent: { type: T.STRING(255), allowNull: true },
    expiresAt: { type: T.DATE, allowNull: false },
  }, { tableName: 'sessions', updatedAt: false });

  const PasswordResetToken = sq.define('PasswordResetToken', {
    id: pk,
    userId: fk(),
    tokenHash: { type: T.STRING(64), allowNull: false },
    expiresAt: { type: T.DATE, allowNull: false },
    usedAt: { type: T.DATE, allowNull: true },
  }, { tableName: 'password_reset_tokens', updatedAt: false });

  const Address = sq.define('Address', {
    id: pk,
    userId: fk(),
    fullName: { type: T.STRING(120), allowNull: false },
    phone: { type: T.STRING(30), allowNull: false },
    addressLine: { type: T.STRING(255), allowNull: false },
    city: { type: T.STRING(100), allowNull: false },
    isDefault: { type: T.BOOLEAN, allowNull: false, defaultValue: true },
  }, { tableName: 'addresses' });

  const Category = sq.define('Category', {
    id: pk,
    sortOrder: { type: T.INTEGER, allowNull: false, defaultValue: 0 },
    isActive: { type: T.BOOLEAN, allowNull: false, defaultValue: true },
  }, { tableName: 'categories' });

  const CategoryTranslation = sq.define('CategoryTranslation', {
    id: pk,
    categoryId: fk(),
    locale: { type: locale, allowNull: false },
    name: { type: T.STRING(120), allowNull: false },
    slug: { type: T.STRING(160), allowNull: false },
  }, { tableName: 'category_translations', timestamps: false });

  const Brand = sq.define('Brand', {
    id: pk,
    name: { type: T.STRING(120), allowNull: false, unique: true },
    slug: { type: T.STRING(160), allowNull: false, unique: true },
    logoUrl: { type: T.STRING(500), allowNull: true },
    logoPublicId: { type: T.STRING(255), allowNull: true },
  }, { tableName: 'brands' });

  const Product = sq.define('Product', {
    id: pk,
    categoryId: fk(),
    brandId: fk(),
    priceCents: { type: T.INTEGER.UNSIGNED, allowNull: false },
    imageUrl: { type: T.STRING(500), allowNull: true },
    imagePublicId: { type: T.STRING(255), allowNull: true },
    isWeeklyDeal: { type: T.BOOLEAN, allowNull: false, defaultValue: false },
    isActive: { type: T.BOOLEAN, allowNull: false, defaultValue: true },
  }, { tableName: 'products' });

  const ProductTranslation = sq.define('ProductTranslation', {
    id: pk,
    productId: fk(),
    locale: { type: locale, allowNull: false },
    title: { type: T.STRING(200), allowNull: false },
    slug: { type: T.STRING(220), allowNull: false },
    info: { type: T.TEXT, allowNull: false },
  }, { tableName: 'product_translations', timestamps: false });

  const Inventory = sq.define('Inventory', {
    id: pk,
    productId: fk(),
    quantity: { type: T.INTEGER, allowNull: false, defaultValue: 0 },
    lowStockThreshold: { type: T.INTEGER, allowNull: false, defaultValue: 5 },
  }, { tableName: 'inventory', createdAt: false });

  const InventoryMovement = sq.define('InventoryMovement', {
    id: pk,
    productId: fk(),
    orderId: fk(true),
    userId: fk(true),
    type: { type: T.ENUM('initial', 'restock', 'adjustment', 'sale', 'cancel_restore'), allowNull: false },
    quantityChange: { type: T.INTEGER, allowNull: false },
    quantityAfter: { type: T.INTEGER, allowNull: false },
    note: { type: T.STRING(255), allowNull: true },
  }, { tableName: 'inventory_movements', updatedAt: false });

  const Order = sq.define('Order', {
    id: pk,
    orderNumber: { type: T.STRING(30), allowNull: false, unique: true },
    userId: fk(true),
    customerEmail: { type: T.STRING(255), allowNull: false },
    status: { type: T.ENUM('pending', 'confirmed', 'delivered', 'cancelled'), allowNull: false, defaultValue: 'pending' },
    subtotalCents: { type: T.INTEGER.UNSIGNED, allowNull: false },
    totalCents: { type: T.INTEGER.UNSIGNED, allowNull: false },
    archivedAt: { type: T.DATE, allowNull: true, field: 'archived_at' },
    shipFullName: { type: T.STRING(120), allowNull: false },
    shipPhone: { type: T.STRING(30), allowNull: false },
    shipAddress: { type: T.STRING(255), allowNull: false },
    shipCity: { type: T.STRING(100), allowNull: false },
    notes: { type: T.STRING(500), allowNull: true },
    locale,
    cancelledAt: { type: T.DATE, allowNull: true },
  }, { tableName: 'orders' });

  const OrderCancellationRequest = defineOrderCancellationRequest();

  const OrderItem = sq.define('OrderItem', {
    id: pk,
    orderId: fk(),
    productId: fk(),
    productTitle: { type: T.STRING(200), allowNull: false },
    unitPriceCents: { type: T.INTEGER.UNSIGNED, allowNull: false },
    quantity: { type: T.INTEGER.UNSIGNED, allowNull: false },
    lineTotalCents: { type: T.INTEGER.UNSIGNED, allowNull: false },
  }, { tableName: 'order_items', timestamps: false });

  const Payment = sq.define('Payment', {
    id: pk,
    orderId: fk(),
    method: { type: T.ENUM('cod'), allowNull: false, defaultValue: 'cod' },
    status: { type: T.ENUM('pending', 'collected', 'void'), allowNull: false, defaultValue: 'pending' },
    amountCents: { type: T.INTEGER.UNSIGNED, allowNull: false },
    collectedAt: { type: T.DATE, allowNull: true },
  }, { tableName: 'payments', updatedAt: false });

  const Review = sq.define('Review', {
    id: pk,
    userId: fk(),
    rating: { type: T.TINYINT.UNSIGNED, allowNull: false },
    comment: { type: T.STRING(1000), allowNull: false, defaultValue: '' },
  }, { tableName: 'reviews' });

  const ContactMessage = sq.define('ContactMessage', {
    id: pk,
    name: { type: T.STRING(80), allowNull: false },
    email: { type: T.STRING(255), allowNull: false },
    message: { type: T.STRING(1500), allowNull: false },
    ip: { type: T.STRING(45), allowNull: true },
  }, { tableName: 'contact_messages', updatedAt: false });

  // ---- associations (the real FOREIGN KEYs live in the SQL migration) ----
  User.hasMany(Session, { foreignKey: 'userId' });
  Session.belongsTo(User, { foreignKey: 'userId' });
  User.hasMany(PasswordResetToken, { foreignKey: 'userId' });
  User.hasMany(Address, { foreignKey: 'userId' });
  Address.belongsTo(User, { foreignKey: 'userId' });
  User.hasMany(Order, { foreignKey: 'userId' });
  Order.belongsTo(User, { foreignKey: 'userId' });
  User.hasOne(Review, { foreignKey: 'userId' });
  Review.belongsTo(User, { foreignKey: 'userId' });

  Category.hasMany(CategoryTranslation, { foreignKey: 'categoryId', as: 'translations' });
  CategoryTranslation.belongsTo(Category, { foreignKey: 'categoryId' });
  Category.hasMany(Product, { foreignKey: 'categoryId' });
  Product.belongsTo(Category, { foreignKey: 'categoryId' });
  Brand.hasMany(Product, { foreignKey: 'brandId' });
  Product.belongsTo(Brand, { foreignKey: 'brandId' });

  Product.hasMany(ProductTranslation, { foreignKey: 'productId', as: 'translations' });
  ProductTranslation.belongsTo(Product, { foreignKey: 'productId' });
  Product.hasOne(Inventory, { foreignKey: 'productId', as: 'inventory' });
  Inventory.belongsTo(Product, { foreignKey: 'productId' });
  Product.hasMany(InventoryMovement, { foreignKey: 'productId' });
  InventoryMovement.belongsTo(Product, { foreignKey: 'productId' });
  InventoryMovement.belongsTo(User, { foreignKey: 'userId', as: 'actor' });
  InventoryMovement.belongsTo(Order, { foreignKey: 'orderId' });

  Order.hasMany(OrderItem, { foreignKey: 'orderId', as: 'items' });
  Order.hasMany(OrderCancellationRequest, { foreignKey: 'orderId', as: 'cancellationRequests' });
  OrderCancellationRequest.belongsTo(Order, { foreignKey: 'orderId' });
  OrderCancellationRequest.belongsTo(User, { foreignKey: 'userId' });
  OrderCancellationRequest.belongsTo(User, { foreignKey: 'reviewedBy', as: 'reviewer' });
  OrderItem.belongsTo(Order, { foreignKey: 'orderId' });
  OrderItem.belongsTo(Product, { foreignKey: 'productId' });
  Product.hasMany(OrderItem, { foreignKey: 'productId' });
  Order.hasOne(Payment, { foreignKey: 'orderId', as: 'payment' });
  Payment.belongsTo(Order, { foreignKey: 'orderId' });
  Order.hasMany(InventoryMovement, { foreignKey: 'orderId' });

  return {
    User, Session, PasswordResetToken, Address, Category, CategoryTranslation, Brand,
    Product, ProductTranslation, Inventory, InventoryMovement, Order, OrderCancellationRequest, OrderItem, Payment, Review, ContactMessage,
  };
}

const g = globalThis as unknown as { __models?: ReturnType<typeof build> };
type RefreshableOrderModel = ReturnType<typeof build>['Order'] & { refreshAttributes(): void };

export function getModels() {
  // Next dev preserves this global across HMR, so add newly introduced models to the existing registry.
  if (!g.__models) return (g.__models = build());
  const order = g.__models.Order as RefreshableOrderModel;
  if (!order.rawAttributes.archivedAt || order.rawAttributes.archivedAt.field !== 'archived_at') {
    order.rawAttributes.archivedAt = { type: DataTypes.DATE, allowNull: true, field: 'archived_at' };
    order.refreshAttributes();
  }
  if (!g.__models.OrderCancellationRequest) {
    const request = defineOrderCancellationRequest();
    g.__models.Order.hasMany(request, { foreignKey: 'orderId', as: 'cancellationRequests' });
    request.belongsTo(g.__models.Order, { foreignKey: 'orderId' });
    request.belongsTo(g.__models.User, { foreignKey: 'userId' });
    request.belongsTo(g.__models.User, { foreignKey: 'reviewedBy', as: 'reviewer' });
    g.__models.OrderCancellationRequest = request;
  }
  return g.__models;
}
