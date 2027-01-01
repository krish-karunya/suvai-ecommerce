import { AdminUserModel } from "./admin-user";
import { AiDraftLogModel } from "./ai-draft-log";
import { AuditLogModel } from "./audit-log";
import { AuthSessionModel } from "./auth-session";
import { BlockedMobileModel } from "./blocked-mobile";
import { CategoryModel } from "./category";
import { CounterModel } from "./counter";
import { CustomerModel } from "./customer";
import { DeliveryAreaModel } from "./delivery-area";
import { DishModel } from "./dish";
import { IngredientModel } from "./ingredient";
import { OrderModel } from "./order";
import { ProductModel } from "./product";
import { RateLimitModel } from "./rate-limit";
import { RecipeModel } from "./recipe";
import { ShopSettingsModel } from "./shop-settings";
import { StockMovementModel } from "./stock-movement";
import { VariantModel } from "./variant";

/** All 18 collections (database §1.1), for the index script and the demo-data clean-up. */
export const ALL_MODELS = [
  CategoryModel,
  ProductModel,
  VariantModel,
  StockMovementModel,
  IngredientModel,
  DishModel,
  RecipeModel,
  AiDraftLogModel,
  DeliveryAreaModel,
  ShopSettingsModel,
  CustomerModel,
  BlockedMobileModel,
  AdminUserModel,
  AuthSessionModel,
  OrderModel,
  CounterModel,
  RateLimitModel,
  AuditLogModel,
] as const;

export {
  AdminUserModel,
  AiDraftLogModel,
  AuditLogModel,
  AuthSessionModel,
  BlockedMobileModel,
  CategoryModel,
  CounterModel,
  CustomerModel,
  DeliveryAreaModel,
  DishModel,
  IngredientModel,
  OrderModel,
  ProductModel,
  RateLimitModel,
  RecipeModel,
  ShopSettingsModel,
  StockMovementModel,
  VariantModel,
};
