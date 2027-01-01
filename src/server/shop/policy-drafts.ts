/**
 * Starter text for the policy pages (DEC-71), written from the PRD's rules. The owner edits
 * it in Settings → Policies, and a CA checks the final wording before launch (PL-03). The
 * first line marks it as a draft until someone takes that line out.
 */

import { DRAFT_MARKER } from "@/shared/policies";

export { DRAFT_MARKER, isDraftText } from "@/shared/policies";

export const POLICY_TITLES = {
  terms: "Terms of use",
  privacy: "Privacy policy",
  cancellation: "Cancellation & returns",
} as const;

const TERMS = `${DRAFT_MARKER}

These terms apply when you use the SUVAI website of our shop in Arni, Tamil Nadu. By creating an account or placing an order, you agree to them.

## Your account
- You need an account to place an order. One mobile number has one account.
- Keep your password to yourself. If you forget it, call or WhatsApp the shop from your registered number and we'll give you a temporary password.
- You can delete your account at any time in Account → Security.

## Prices and orders
- All prices are in rupees. The price you pay is the one shown when you place the order; we check prices and stock again at that moment.
- If a price or the stock changes while you shop, we show you the new total before you place the order.
- Dish quantities and cooking guides are suggestions for home cooking. Check the labels of packed products for ingredients and allergens.
- We may refuse or cancel an order, for example when an item runs out or the address is outside our delivery areas. We'll tell you why.

## Payment
We take payment on delivery only, in cash or by UPI at the door. We don't take card or online payments on the website.

## Delivery
We deliver only to the areas listed on the Delivery information page, with the charge shown at checkout. Delivery times are our best estimate and may change on busy days.

## Cancellation
See Cancellation & returns.

## Contact and complaints
For any question or complaint, call or WhatsApp the shop, or write to our grievance officer (About & Contact page).

## Law
These terms follow the laws of India. [To be confirmed with our CA: the courts that handle disputes.]
`;

const PRIVACY = `${DRAFT_MARKER}

This policy explains which details SUVAI keeps about you and why.

## What we keep
- Your name and mobile number, to run your account and call you about deliveries.
- Your delivery addresses, when you save them or place an order.
- Your orders: the items, amounts, status and payment.
- Your Google account's email and ID, only if you choose "Continue with Google".
- Your password only in a scrambled form that nobody can read, not even the shop.

We don't ask for card or bank details, and we don't use your details for advertising.

## Who sees your details
- The shop's owner and family members who run the orders.
- Our service providers, only to run the website: website hosting, the database and image storage. They may not use your details for anything else.
- We never send your details to any AI service. AI is used only to help the shop write recipes.

## How long we keep them
Your account stays until you delete it. Order details are kept for the shop's records for [to be set with our CA] and then removed.

## Your choices
- Change your name and addresses in Account.
- Delete your account in Account → Security. Past orders then keep only their amounts and items, with your details removed.
- To correct your mobile number, or for anything else, contact the shop or our grievance officer.

## Changes
If we change this policy, we'll ask you to accept the new version at your next checkout.
`;

const CANCELLATION = `${DRAFT_MARKER}

## Cancelling an order
- You can cancel an order yourself in My orders while it is still "Placed", before the shop accepts it.
- Once the shop has accepted it, please call or WhatsApp the shop to cancel.
- You pay only on delivery, so there is nothing to refund for a cancelled order.

## When the shop changes or cancels an order
If an item runs short, the shop calls you first and changes the order only if you agree. If the shop can't deliver your order, it is cancelled and you are told why.

## Checking your delivery
Please check your items when they arrive. [To be confirmed with our CA: how items that are missing, damaged or wrong are replaced or taken back, and by when to tell the shop.]

## Questions
Call or WhatsApp the shop with your order number.
`;

export const POLICY_DRAFTS = { terms: TERMS, privacy: PRIVACY, cancellation: CANCELLATION } as const;

/** What customers see for a page: the saved text, or the draft while nothing is saved. */
export function policyText(saved: string | null | undefined, page: keyof typeof POLICY_DRAFTS): string {
  return saved?.trim() ? saved : POLICY_DRAFTS[page];
}
