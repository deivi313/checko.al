import { z } from 'zod';
import { MAX_CART_LINES, MAX_LINE_QTY, ORDER_STATUSES } from '@/lib/constants';

// Every message below is a translation code (messages/*.json -> "validation.<code>"), not display text.

// ---------- primitives ----------
const text = (min: number, max: number, minMsg = 'required') =>
  z.string().trim().min(min, minMsg).max(max, 'too_long');

const optionalText = (max: number) => z.string().trim().max(max, 'too_long').default('');

export const emailSchema = z.string().trim().toLowerCase().min(1, 'required').max(255, 'too_long').email('email_invalid');

export const passwordSchema = z
  .string()
  .min(10, 'password_short')
  .max(128, 'password_long')
  .regex(/[A-Za-z]/, 'password_weak')
  .regex(/\d/, 'password_weak');

const phoneSchema = z.string().trim().regex(/^\+?[0-9 ()\-]{6,20}$/, 'phone_invalid');

const checkbox = z.preprocess((v) => v === 'on' || v === 'true' || v === true, z.boolean());

const intString = (min: number, max: number, msg = 'number_invalid') =>
  z.string().trim().regex(/^-?\d+$/, msg).transform(Number).pipe(z.number().int(msg).min(min, msg).max(max, msg));

const idString = z.string().trim().regex(/^\d{1,12}$/, 'required').transform(Number).pipe(z.number().int().positive('required'));

/** Prices are whole ALL amounts, stored as integers. */
const priceSchema = z
  .string()
  .trim()
  .regex(/^\d{1,9}$/, 'price_invalid')
  .transform(Number)
  .pipe(z.number().int().min(1, 'price_invalid').max(100_000_000, 'price_invalid'));

// ---------- auth ----------
export const registerSchema = z.object({ name: text(2, 80), email: emailSchema, password: passwordSchema });
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, 'required').max(128, 'password_long') });
export const forgotSchema = z.object({ email: emailSchema });
const confirmPasswordSchema = z.string().min(1, 'required').max(128, 'password_long');
export const resetSchema = z.object({
  token: z.string().min(20).max(100),
  password: passwordSchema,
  confirmPassword: confirmPasswordSchema,
}).refine((data) => data.password === data.confirmPassword, {
  path: ['confirmPassword'],
  message: 'password_mismatch',
});
export const resetCodeSchema = z.object({
  email: emailSchema,
  code: z.string().regex(/^\d{6}$/, 'verification_code_invalid'),
  password: passwordSchema,
  confirmPassword: confirmPasswordSchema,
}).refine((data) => data.password === data.confirmPassword, {
  path: ['confirmPassword'],
  message: 'password_mismatch',
});

// ---------- profile ----------
export const profileSchema = z.object({
  name: text(2, 80),
  fullName: text(2, 120),
  phone: phoneSchema,
  address: text(5, 255),
  city: text(2, 100),
});
export const changePasswordSchema = z.object({
  code: z.string().regex(/^\d{6}$/, 'verification_code_invalid'),
  newPassword: passwordSchema,
  confirmPassword: confirmPasswordSchema,
}).refine((data) => data.newPassword === data.confirmPassword, {
  path: ['confirmPassword'],
  message: 'password_mismatch',
});

// ---------- checkout ----------
export const cartItemsSchema = z
  .array(z.object({
    productId: z.number().int().positive(),
    quantity: z.number().int().min(1).max(MAX_LINE_QTY),
  }))
  .min(1, 'cart_empty')
  .max(MAX_CART_LINES, 'cart_too_large');

export const checkoutSchema = z.object({
  fullName: text(2, 120),
  email: emailSchema,
  phone: phoneSchema,
  address: text(5, 255),
  city: text(2, 100),
  notes: optionalText(500),
  saveDetails: checkbox,
});

export const reviewSchema = z.object({
  rating: intString(1, 5, 'rating_invalid'),
  comment: optionalText(1000),
});

// ---------- contact form ----------
export const contactSchema = z.object({
  name: text(2, 80),
  email: emailSchema,
  message: z.string().trim().min(10, 'message_short').max(1500, 'too_long'),
});

// ---------- admin ----------
export const categorySchema = z.object({
  nameEn: text(2, 120),
  nameSq: optionalText(120),
  nameIt: optionalText(120),
  sortOrder: intString(0, 9999).default(0),
  isActive: checkbox,
});

const cloudinaryUrl = z.string().trim().max(500).url('image_invalid');
const bundledProductImage = z.string().regex(/^\/images\/products\/[a-z0-9-]+\.webp$/, 'image_invalid');

export const brandSchema = z.object({
  name: text(2, 120),
  imageUrl: z.union([cloudinaryUrl, z.literal('')]).default(''),
  imagePublicId: z.string().trim().max(255).default(''),
});

export const productSchema = z.object({
  titleEn: text(2, 200),
  titleSq: optionalText(200),
  titleIt: optionalText(200),
  infoEn: optionalText(5000),
  infoSq: optionalText(5000),
  infoIt: optionalText(5000),
  brandId: idString,
  categoryId: idString,
  price: priceSchema,
  weeklyDeal: checkbox,
  isActive: checkbox,
  imageUrl: z.union([cloudinaryUrl, bundledProductImage, z.literal('')]).default(''),
  imagePublicId: z.string().trim().max(255).default(''),
});

export const productCreateSchema = productSchema.extend({
  quantity: intString(0, 1_000_000, 'quantity_invalid'),
});

export const inventoryAdjustSchema = z.object({
  productId: idString,
  delta: intString(-100_000, 100_000, 'quantity_invalid').refine((n) => n !== 0, 'quantity_invalid'),
  note: optionalText(255),
});

export const thresholdSchema = z.object({
  productId: idString,
  threshold: intString(0, 100_000, 'quantity_invalid'),
});

export const orderStatusSchema = z.object({
  orderId: idString,
  status: z.enum(ORDER_STATUSES),
});

export const cancellationReviewSchema = z.object({
  id: idString,
  decision: z.enum(['approved', 'denied']),
});

export const idOnlySchema = z.object({ id: idString });
