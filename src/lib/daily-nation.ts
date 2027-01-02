import { COUNTRIES, getCountry, getNationContent, hasOwnLanguage } from '../data/nations';

const SHORT_NAMES: Readonly<Record<string, string>> = {
  'United States of America': 'United States',
  'United Kingdom of Great Britain and Northern Ireland': 'United Kingdom',
  'Tanzania, United Republic of': 'Tanzania',
  'Congo, Democratic Republic of the': 'DR Congo',
  'Korea, Republic of': 'South Korea',
  'Bolivia (Plurinational State of)': 'Bolivia',
  'Venezuela (Bolivarian Republic of)': 'Venezuela',
  'Moldova, Republic of': 'Moldova',
  'Iran (Islamic Republic of)': 'Iran',
  'Russian Federation': 'Russia',
  'Syrian Arab Republic': 'Syria',
  'Viet Nam': 'Vietnam',
  "Lao People's Democratic Republic": 'Laos',
  'Holy See': 'Vatican City',
  'Palestine, State of': 'Palestine',
  'Taiwan, Province of China': 'Taiwan',
  'Micronesia (Federated States of)': 'Micronesia',
};

/** Keeps long UN/ISO country names concise so mobile pills and cards stay on a single clean line. */
export function shortCountryName(nameOrA2: string): string {
  const byCode = /^[A-Z]{2}$/.test(nameOrA2) ? getCountry(nameOrA2)?.name : undefined;
  const raw = byCode ?? nameOrA2;
  return SHORT_NAMES[raw] ?? raw;
}

export interface DailyNationInvitation {
  a2: string;
  countryName: string;
  endonym: string;
  englishLanguage: string;
}

const CURATED_DAILY_NATIONS: readonly string[] = [
  'KE',
  'DK',
  'GR',
  'VA',
  'BR',
  'PH',
  'UA',
  'NG',
  'MX',
  'DE',
  'ET',
  'KR',
  'RO',
  'FR',
  'IT',
  'ZA',
  'IN',
  'GH',
  'PL',
  'EG',
  'ID',
  'SE',
  'NO',
  'FI',
  'ES',
  'PT',
  'UG',
  'TZ',
  'CO',
  'IE',
];

/**
 * Deterministic, zero-streak "Nation of the Day" invitation rotating calmly
 * across verified languages around the world by local calendar day.
 */
export function getDailyNationInvitation(now = new Date(), excludeA2?: string): DailyNationInvitation {
  const dayNumber = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);
  const prepared = CURATED_DAILY_NATIONS.filter((a2) => hasOwnLanguage(a2));
  const pool = prepared.length > 0 ? prepared : COUNTRIES.filter((c) => hasOwnLanguage(c.a2)).map((c) => c.a2);
  let pick = pool[Math.abs(dayNumber) % pool.length] ?? 'KE';
  if (excludeA2 && pick === excludeA2.toUpperCase() && pool.length > 1) {
    pick = pool[(Math.abs(dayNumber) + 1) % pool.length] ?? pick;
  }
  const content = getNationContent(pick);
  const prayer = content?.prayers[0];
  return {
    a2: pick,
    countryName: shortCountryName(content?.country.name ?? pick),
    endonym: prayer?.endonym ?? 'Kiswahili',
    englishLanguage: prayer?.english ?? 'Swahili',
  };
}
