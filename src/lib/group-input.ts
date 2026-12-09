/** Helpers purs pour les groupes : code d'invitation et validation des saisies. */

// 32 symboles (sans I, O, 0, 1 pour éviter les confusions) : `byte & 31` reste uniforme.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const INVITE_CODE_LENGTH = 6;
export const MAX_MEMBERS = 30;
export const NAME_MAX = 30;

export function generateInviteCode(): string {
  const bytes = new Uint8Array(INVITE_CODE_LENGTH);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b & 31]).join("");
}

/** Met en majuscules et retire espaces, tirets, etc. (« abc-d3f » → « ABCD3F »). */
export function normalizeInviteCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function isValidInviteCode(code: string): boolean {
  return /^[A-HJ-NP-Z2-9]{6}$/.test(code);
}

/** Nettoie un nom (espaces, longueur). Retourne null s'il est vide ou trop long. */
export function cleanName(raw: string, max = NAME_MAX): string | null {
  const name = raw.normalize("NFC").replace(/\s+/g, " ").trim();
  return name.length >= 1 && name.length <= max ? name : null;
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
