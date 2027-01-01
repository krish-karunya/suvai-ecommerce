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
