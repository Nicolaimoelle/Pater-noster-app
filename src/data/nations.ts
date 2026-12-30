import countries from './countries.generated.json';
import { getPrayer, type PrayerText } from './prayers';

export interface Country {
  a2: string;
  name: string;
  onMap: boolean;
}

export const COUNTRIES: readonly Country[] = countries as Country[];
const COUNTRY_BY_A2 = new Map(COUNTRIES.map((c) => [c.a2, c]));

/**
 * Which prepared prayer texts belong to each nation, most-used first.
 * Only list a language when the text in `prayers.ts` is the one that nation
 * actually prays. Countries not listed fall back to English, and say so.
 */
export const NATION_LANGUAGES: Readonly<Record<string, readonly string[]>> = {
  // Europe
  DK: ['da'], FO: ['da'], GL: ['da'], IS: ['is'],
  SE: ['sv'], NO: ['nb'], SJ: ['nb'], BV: ['nb'], FI: ['fi', 'sv'], AX: ['sv'],
  EE: ['et'], LV: ['lv'], LT: ['lt'],
  GB: ['en'], IE: ['en'], IM: ['en'], JE: ['en'], GG: ['en'], GI: ['en', 'es-ES'], MT: ['mt', 'en'],
  DE: ['de'], AT: ['de'], LI: ['de'], CH: ['de', 'fr', 'it'], LU: ['fr', 'de'],
  FR: ['fr'], MC: ['fr'], BE: ['nl', 'fr', 'de'], NL: ['nl'],
  IT: ['it'], SM: ['it'], VA: ['la', 'it'],
  ES: ['es-ES'], AD: ['es-ES', 'fr'], PT: ['pt'],
  PL: ['pl'], CZ: ['cs'], SK: ['sk'], HU: ['hu'], SI: ['sl'],
  HR: ['hr'], BA: ['sr', 'hr'], RS: ['sr'], ME: ['sr'], AL: ['sq'], XK: ['sq', 'sr'], MK: ['mk'],
  RO: ['ro'], MD: ['ro', 'ru'], BG: ['bg'], GR: ['el'], CY: ['el'],
  RU: ['ru'], BY: ['be', 'ru'], UA: ['uk'],
  // Americas
  US: ['en', 'es-419'], CA: ['en', 'fr'], PM: ['fr'], BM: ['en'],
  MX: ['es-419'], GT: ['es-419'], HN: ['es-419'], SV: ['es-419'], NI: ['es-419'], CR: ['es-419'],
  PA: ['es-419'], CU: ['es-419'], DO: ['es-419'], PR: ['es-419', 'en'],
  CO: ['es-419'], VE: ['es-419'], EC: ['es-419'], PE: ['es-419'], BO: ['es-419'],
  CL: ['es-419'], AR: ['es-419'], UY: ['es-419'], PY: ['es-419'],
  BR: ['pt'], SR: ['nl'], AW: ['nl', 'es-419', 'en'], CW: ['nl', 'es-419', 'en'],
  BQ: ['nl', 'es-419', 'en'], SX: ['nl', 'en'],
  HT: ['ht', 'fr'], GF: ['fr'], GP: ['fr'], MQ: ['fr'], MF: ['fr'], BL: ['fr'],
  JM: ['en'], BS: ['en'], BZ: ['en', 'es-419'], GY: ['en'], TT: ['en'], BB: ['en'],
  AG: ['en'], DM: ['en'], GD: ['en'], KN: ['en'], LC: ['en'], VC: ['en'],
  VI: ['en', 'es-419'], VG: ['en'], KY: ['en'], TC: ['en'], AI: ['en'], MS: ['en'],
  FK: ['en'], GS: ['en'],
  // Africa
  NG: ['en', 'yo', 'ig', 'ha'], GH: ['en'], LR: ['en'], SL: ['en'], GM: ['en'],
  ZA: ['en', 'zu', 'xh', 'af', 'tn', 'st'], NA: ['en', 'af'],
  BW: ['tn', 'en'], ZW: ['en'], ZM: ['en'], MW: ['en'], LS: ['st', 'en'], SZ: ['en'], SS: ['en'],
  ET: ['am'], KE: ['sw', 'en'], TZ: ['sw', 'en'], UG: ['en', 'lg', 'sw'],
  AO: ['pt'], MZ: ['pt'], GW: ['pt'], CV: ['pt'], ST: ['pt'], GQ: ['es-ES', 'fr'],
  SN: ['fr'], CI: ['fr'], ML: ['fr'], BF: ['fr'], NE: ['fr', 'ha'], TD: ['fr', 'ar'], CF: ['fr'],
  CG: ['fr'], CD: ['fr', 'sw'], GA: ['fr'], GN: ['fr'], BJ: ['fr', 'yo'], TG: ['fr'],
  CM: ['fr', 'en'], MG: ['mg', 'fr'], DJ: ['fr', 'ar'], BI: ['rn', 'fr'], RW: ['rw', 'fr', 'en', 'sw'],
  KM: ['fr', 'ar'], SC: ['en', 'fr'], MU: ['en', 'fr'], RE: ['fr'], YT: ['fr'],
  SH: ['en'], IO: ['en'], TF: ['fr'], HM: ['en'],
  EG: ['ar'], LY: ['ar'], TN: ['ar', 'fr'], DZ: ['ar', 'fr'], MA: ['ar', 'fr'], SD: ['ar', 'en'],
  MR: ['ar', 'fr'], EH: ['ar'],
  // Middle East & Caucasus
  TR: ['tr'], AM: ['hy'], GE: ['ka'], IR: ['fa'], IL: ['he', 'ar'],
  LB: ['ar', 'fr'], SY: ['ar'], JO: ['ar'], PS: ['ar'], IQ: ['ar'], SA: ['ar'], AE: ['ar'],
  KW: ['ar'], QA: ['ar'], BH: ['ar'], OM: ['ar'], YE: ['ar'],
  // Asia & Pacific
  PH: ['tl', 'en'], ID: ['id'], MY: ['ms', 'en', 'ta'], BN: ['ms', 'en'], TL: ['pt', 'id'], VN: ['vi'],
  CN: ['zh-Hans'], TW: ['zh-Hant'], HK: ['zh-Hant', 'en'], MO: ['zh-Hant', 'pt'],
  SG: ['en', 'zh-Hans', 'ms', 'ta'], KR: ['ko'], KP: ['ko'], JP: ['ja'], MN: ['mn'],
  IN: ['en', 'hi', 'ml', 'ta', 'te', 'bn', 'mr', 'gu', 'kn', 'pa'],
  NP: ['ne'], PK: ['ur', 'en'], BD: ['bn'], LK: ['si', 'ta', 'en'],
  TH: ['th'], MM: ['my'],
  KZ: ['kk', 'ru'], KG: ['ru'],
  AU: ['en'], NZ: ['en'], NF: ['en'], CX: ['en'], CC: ['en'],
  PG: ['tpi', 'en'], FJ: ['fj', 'en'], SB: ['en'], VU: ['en', 'fr'],
  NC: ['fr'], PF: ['fr'], WF: ['fr'], WS: ['sm', 'en'], TO: ['to', 'en'], KI: ['en'], TV: ['en'],
  NR: ['en'], FM: ['en'], MH: ['en'], PW: ['en'], GU: ['en'], AS: ['sm', 'en'], MP: ['en'],
  CK: ['en'], NU: ['en'], TK: ['en'], PN: ['en'], UM: ['en'],
};

export interface NationContent {
  country: Country;
  prayers: PrayerText[];
  /** True when none of this nation's own languages is prepared yet. */
  usingFallback: boolean;
}

export function getCountry(a2: string): Country | undefined {
  return COUNTRY_BY_A2.get(a2);
}

export function getNationContent(a2: string): NationContent | undefined {
  const country = COUNTRY_BY_A2.get(a2);
  if (!country) return undefined;
  const ids = NATION_LANGUAGES[a2];
  if (ids && ids.length) return { country, prayers: ids.map(getPrayer), usingFallback: false };
  return { country, prayers: [getPrayer('en')], usingFallback: true };
}

export function hasOwnLanguage(a2: string): boolean {
  return Boolean(NATION_LANGUAGES[a2]?.length);
}

/** Emoji flag from an ISO alpha-2 code (regional indicator letters). */
export function flagEmoji(a2: string): string {
  return String.fromCodePoint(...[...a2.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

/** Best guess at the visitor's own country from the browser language, e.g. "da-DK" → "DK". */
export function guessCountry(languages: readonly string[]): string | undefined {
  for (const tag of languages) {
    const region = tag.split('-').find((part, i) => i > 0 && /^[A-Z]{2}$/i.test(part));
    if (region && COUNTRY_BY_A2.has(region.toUpperCase())) return region.toUpperCase();
  }
  return undefined;
}
