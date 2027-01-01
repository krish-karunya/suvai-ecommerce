export interface CartSummary {
  itemCount: number;
  totalPaise: number;
}

const EMPTY_CART: CartSummary = { itemCount: 0, totalPaise: 0 };

/**
 * Item count and estimated total for the cart links in the page frame.
 * The cart itself arrives with the meal plan (TASK-022) and the cart page (TASK-024);
 * they make this hook read the cart kept on the device. Until then it is empty.
 */
export function useCartSummary(): CartSummary {
  return EMPTY_CART;
}

/** "1 item", "3 items" */
export function itemCountLabel(itemCount: number): string {
  return `${itemCount} ${itemCount === 1 ? "item" : "items"}`;
}
