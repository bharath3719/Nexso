/**
 * contact.ts — dialling and messaging the person on the other end of a record.
 *
 * The web portal renders these as <a href="tel:…"> and a wa.me link. On a phone
 * they are the point: a vendor standing outside a gate wants one tap to the
 * resident, not a number to copy. Both open the OS handler, so neither needs a
 * permission.
 *
 * Numbers reach us in every shape the product has ever stored — 'whatsapp:+91…'
 * from the webhook, '+91 98765 43210' typed by a secretary, a bare 10-digit
 * local number from an import — so every one is normalised before use rather
 * than trusted.
 */

import { Linking } from 'react-native';

/** India. The product is India-only today; see the en-IN formatting in format.ts. */
const DEFAULT_COUNTRY_CODE = '91';

/**
 * Any stored number → bare digits with a country code, or null when there is
 * nothing dialable. Mirrors normalizePhone in backend/src/routes/auth.js in
 * taking the LAST 10 digits: a valid Indian mobile can itself start with 91, so
 * stripping a leading prefix mangles those numbers.
 */
export function normalizeForDial(raw?: string | null): string | null {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length < 10) return null;
  return digits.length === 10 ? `${DEFAULT_COUNTRY_CODE}${digits}` : digits;
}

/** Opens the dialler with the number filled in. Resolves false if it could not. */
export async function callNumber(raw?: string | null): Promise<boolean> {
  const number = normalizeForDial(raw);
  if (!number) return false;
  return Linking.openURL(`tel:+${number}`).then(() => true, () => false);
}

/**
 * Opens WhatsApp on a chat with this number, optionally prefilled.
 *
 * Uses the wa.me web link rather than the whatsapp:// scheme: if WhatsApp is not
 * installed the scheme throws and the tap does nothing, whereas wa.me falls
 * through to the browser and tells the user why.
 */
export async function messageOnWhatsApp(raw?: string | null, text?: string): Promise<boolean> {
  const number = normalizeForDial(raw);
  if (!number) return false;
  const url = `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
  return Linking.openURL(url).then(() => true, () => false);
}
