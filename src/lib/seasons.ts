/**
 * Saisons : un trimestre civil, en heure de Paris (T1 janv.–mars, … T4 oct.–déc.).
 * Rien à gérer à la main : une partie appartient à la saison de sa date de fin.
 *
 * Une saison est identifiée par une clé « 2026-T4 ». La même clé est calculée en SQL par
 * `SEASON_KEY_SQL` : les deux doivent toujours donner le même résultat.
 */

const SEASON_TZ = "Europe/Paris";

const KEY_RE = /^(\d{4})-T([1-4])$/;

export const isSeasonKey = (value: unknown): value is string => typeof value === "string" && KEY_RE.test(value);

/** Expression SQL de la clé de saison d'une colonne timestamptz (ex. `matches.finished_at`). */
export const seasonKeySql = (column: string) => `to_char(${column} at time zone '${SEASON_TZ}', 'YYYY-"T"Q')`;

export function seasonKeyOf(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: SEASON_TZ, year: "numeric", month: "numeric" }).formatToParts(date);
  const year = Number(parts.find((p) => p.type === "year")!.value);
  const month = Number(parts.find((p) => p.type === "month")!.value);
  return `${year}-T${Math.ceil(month / 3)}`;
}

function parse(key: string): { year: number; quarter: number } {
  const m = KEY_RE.exec(key);
  if (!m) throw new Error(`Clé de saison invalide : ${key}`);
  return { year: Number(m[1]), quarter: Number(m[2]) };
}

/** « T4 2026 » */
export function seasonLabel(key: string): string {
  const { year, quarter } = parse(key);
  return `T${quarter} ${year}`;
}

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

/** « oct. – déc. 2026 » */
export function seasonPeriod(key: string): string {
  const { year, quarter } = parse(key);
  return `${MONTHS[(quarter - 1) * 3]} – ${MONTHS[quarter * 3 - 1]} ${year}`;
}

/** Du plus récent au plus ancien. */
export const compareSeasonsDesc = (a: string, b: string) => (a < b ? 1 : a > b ? -1 : 0);

export function previousSeasonKey(key: string): string {
  const { year, quarter } = parse(key);
  return quarter === 1 ? `${year - 1}-T4` : `${year}-T${quarter - 1}`;
}

/** Une saison est terminée quand la saison courante est plus récente. */
export const isPastSeason = (key: string, now: Date = new Date()) => key < seasonKeyOf(now);
