/**
 * Country reference data based on ISO 3166-1 alpha-2 codes.
 *
 * Classification used for the country challenge (see ARCHITECTURE.md):
 * - "sovereign": the 193 UN member states plus the 2 UN observer states (VA, PS) = 195
 * - "partially-recognized": TW and XK (XK is a user-assigned code, not official ISO)
 * - "territory": dependent territories and special areas with their own ISO code
 *
 * German display names are produced offline by Intl.DisplayNames (built into the browser).
 */

export type CountryCategory = 'sovereign' | 'partially-recognized' | 'territory';

export interface Country {
  code: string;
  name: string;
  flag: string;
  category: CountryCategory;
}

const ISO_CODES = `AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS
BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET
FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO
IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH
MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM
PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG
TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW`
  .split(/\s+/)
  .filter(Boolean);

const TERRITORIES = new Set(
  `AS AI AQ AW AX BL BM BQ BV CC CK CW CX EH FK FO GF GG GI GL GP GS GU HK HM IM IO JE KY MF MO MP MQ MS NC NF NU
PF PM PN PR RE SH SJ SX TC TF TK UM VG VI WF YT`
    .split(/\s+/)
    .filter(Boolean),
);

const PARTIALLY_RECOGNIZED = new Set(['TW', 'XK']);

const EXTRA_CODES = ['XK'];

const FALLBACK_NAMES: Record<string, string> = { XK: 'Kosovo' };

let displayNames: Intl.DisplayNames | null = null;
try {
  displayNames = new Intl.DisplayNames(['de'], { type: 'region' });
} catch {
  displayNames = null;
}

/** Converts a two-letter code to its emoji flag (regional indicator symbols). */
export function flagEmoji(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return '';
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

function categoryOf(code: string): CountryCategory {
  if (PARTIALLY_RECOGNIZED.has(code)) return 'partially-recognized';
  if (TERRITORIES.has(code)) return 'territory';
  return 'sovereign';
}

function nameOf(code: string): string {
  const fallback = FALLBACK_NAMES[code];
  if (fallback) return fallback;
  try {
    return displayNames?.of(code) ?? code;
  } catch {
    return code;
  }
}

export const COUNTRIES: readonly Country[] = [...ISO_CODES, ...EXTRA_CODES]
  .map((code) => ({ code, name: nameOf(code), flag: flagEmoji(code), category: categoryOf(code) }))
  .sort((a, b) => a.name.localeCompare(b.name, 'de'));

const BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]));

export function getCountry(code: string | null | undefined): Country | undefined {
  if (!code) return undefined;
  return BY_CODE.get(code.toUpperCase());
}

export function isKnownCountryCode(code: string): boolean {
  return BY_CODE.has(code.toUpperCase());
}

/** Countries counted in the default challenge total (UN members + observer states). */
export const CHALLENGE_COUNTRIES = COUNTRIES.filter((c) => c.category === 'sovereign');
