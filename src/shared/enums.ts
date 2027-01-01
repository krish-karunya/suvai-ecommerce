/** Fixed value lists from the database design, shared by the Zod schemas and the database models. */

export const CATEGORY_TYPES = ["PRODUCT", "DISH"] as const;

export const VARIANT_KINDS = ["PACK", "LOOSE"] as const;
/** Packs are stored in these units; forms may offer kg and l, saved as 1000 g or ml. */
export const PACK_UNITS = ["g", "ml", "piece", "bunch", "packet"] as const;
export const SELL_UNITS = ["kg", "l", "piece"] as const;
export const STOCK_UNITS = ["pack", "g", "ml", "piece"] as const;

export const STOCK_MOVEMENT_TYPES = [
  "RECEIVED",
  "ADJUSTMENT",
  "WRITE_OFF",
  "RESERVED",
  "RELEASED",
  "SOLD",
] as const;

export const INGREDIENT_BASE_UNITS = ["g", "ml", "piece", "bunch"] as const;
export const CONVERSION_UNITS = ["tsp", "tbsp", "cup", "piece", "bunch", "g", "ml"] as const;
export const RECIPE_UNITS = ["g", "kg", "ml", "l", "tsp", "tbsp", "cup", "piece", "bunch"] as const;

export const MEAL_TYPES = ["BREAKFAST", "LUNCH", "DINNER", "SNACKS"] as const;
export const DISH_STATUSES = ["DRAFT", "PUBLISHED", "HIDDEN"] as const;
export const RECIPE_STATUSES = ["DRAFT", "APPROVED", "PUBLISHED", "RETIRED"] as const;
export const RECIPE_SOURCES = ["MANUAL", "AI"] as const;
export const SCALING_RULES = ["LINEAR", "FIXED", "WHOLE"] as const;
export const ALLERGENS = ["MILK", "PEANUT", "TREE_NUTS", "GLUTEN", "SOY", "SESAME", "MUSTARD"] as const;
export const AI_DRAFT_RESULTS = ["SUCCESS", "INVALID", "QUOTA", "ERROR"] as const;

export const CHARGE_MODES = ["FIXED", "PER_AREA"] as const;

export const ACTOR_TYPES = ["ADMIN", "CUSTOMER", "SYSTEM"] as const;
export const ACCOUNT_TYPES = ["CUSTOMER", "ADMIN"] as const;
export const CUSTOMER_STATUSES = ["ACTIVE", "DISABLED"] as const;
export const ADDRESS_LABELS = ["HOME", "WORK", "OTHER"] as const;
export const REVOKE_REASONS = [
  "LOGOUT",
  "LOGOUT_ALL",
  "PASSWORD_CHANGE",
  "RESET",
  "DISABLED",
  "REUSE",
  "DELETED",
] as const;

/** PRD §7.2. */
export const ORDER_STATUSES = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
  "REJECTED",
  "DELIVERY_FAILED",
] as const;
export const PAYMENT_STATUSES = ["PENDING", "PAID", "VOID"] as const;
export const PAYMENT_METHODS = ["CASH", "UPI_AT_DOOR"] as const;
export const LINE_SOURCES = ["DISH_PLAN", "MANUAL"] as const;
export const DATA_REMOVAL_REASONS = ["REQUEST", "RETENTION"] as const;

export const AUDIT_ACTIONS = [
  "SIGNIN_OK",
  "SIGNIN_FAIL",
  "LOCKOUT",
  "PASSWORD_RESET",
  "TOKEN_REUSE",
  "CUSTOMER_DISABLE",
  "CUSTOMER_MOBILE_CHANGE",
  "BLOCK",
  "UNBLOCK",
  "DATA_REMOVED",
  "SETTINGS_UPDATE",
  "PRICE_CHANGE",
  "RECIPE_APPROVE",
  "RECIPE_PUBLISH",
  "ADMIN_ACCOUNT_CHANGE",
  "DEMO_REMOVED",
] as const;
