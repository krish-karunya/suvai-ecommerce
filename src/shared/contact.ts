/** Links and display text for Indian mobile numbers stored as +91XXXXXXXXXX. */
const INDIAN_MOBILE = /^\+91(\d{5})(\d{5})$/;

/** "+919000000000" → "+91 90000 00000"; anything else is shown as stored. */
export function formatMobile(phone: string): string {
  return phone.replace(INDIAN_MOBILE, "+91 $1 $2");
}

export function telHref(phone: string): string {
  return `tel:${phone}`;
}

/** wa.me takes the number without the plus sign. */
export function whatsappHref(phone: string): string {
  return `https://wa.me/${phone.replace(/\D/g, "")}`;
}

/** "lakshmi•••@gmail.com": enough for the customer to recognise their own account (C11, C18). */
export function maskEmail(email: string): string {
  const [local = "", domain = ""] = email.split("@");
  const shown = local.slice(0, Math.min(7, Math.max(1, Math.floor(local.length / 2))));
  return `${shown}•••@${domain}`;
}
