export const OWNER_NAME = "Joseph Ruhangariyo";
export const OWNER_EMAIL = "josephruhangariyo96@gmail.com";
export const WHATSAPP_DISPLAY = "+250 788 328 996";
export const WHATSAPP_URL = "https://wa.me/250788328996";
export const whatsappLink = (text?: string) =>
  text ? `${WHATSAPP_URL}?text=${encodeURIComponent(text)}` : WHATSAPP_URL;