/**
 * Deterministic Unicode phonetic pronunciation / romanization helper for
 * non-Latin prayer scripts in `src/data/prayers.ts`.
 *
 * IMPORTANT (per `AGENTS.md`):
 * Never invent or machine-translate a prayer text. Output from this module is
 * strictly a reading-aloud pronunciation guide shown beneath the authentic
 * prayer text ONLY when "Show speaking guide" is toggled on, clearly labeled
 * "Speaking guide".
 */

const NON_LATIN_LETTER_RE = /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u;

export function hasNonLatinScript(text: string): boolean {
  return NON_LATIN_LETTER_RE.test(text);
}

function normalizeLookupKey(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function cleanSpacing(out: string): string {
  return out
    .replace(/[ \t]+/g, ' ')
    .replace(/ +([,.;:!?])/g, '$1')
    .replace(/([‘“(]) +/g, '$1')
    .trim();
}

function capitalizeLikeSource(result: string, capitalizeFirst: boolean): string {
  if (!capitalizeFirst || !result) return result;
  const idx = result.search(/\p{L}/u);
  if (idx === -1) return result;
  return result.slice(0, idx) + result[idx].toUpperCase() + result.slice(idx + 1);
}

// ---------------------------------------------------------------------------
// 1. Curated exact vowelized / phonetic guides for unvowelized, logographic,
//    and unspaced historical-orthography scripts (`ar`, `fa`, `ur`, `zh-Hans`,
//    `zh-Hant`, `ja`, `th`, `my`) aligned 1-to-1 with `src/data/prayers.ts`.
// ---------------------------------------------------------------------------

const CURATED_LINES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  ar: {
    'أبانا الذي في السماوات،': 'Abānā lladhī fī s-samāwāt,',
    'ليتقدّس اسمك،': 'li-yataqaddas ismuk,',
    'ليأتِ ملكوتك،': 'li-ya’ti malakūtuk,',
    'لتكن مشيئتك، كما في السماء كذلك على الأرض.': 'li-takun mashī’atuk, kamā fī s-samā’ kadhālika ‘alā l-arḍ.',
    'خبزنا كفافنا أعطنا اليوم،': 'Khubzanā kafāfanā a‘ṭinā l-yawm,',
    'واغفر لنا ذنوبنا كما نغفر نحن أيضاً لمن أساء إلينا،':
      'wa-ghfir lanā dhunūbanā kamā naghfiru naḥnu ayḍan li-man asā’a ilaynā,',
    'ولا تدخلنا في تجربة،': 'wa-lā tudkhilnā fī tajribah,',
    'لكن نجّنا من الشرير.': 'lākin najjinā mina sh-shirrīr.',
    'آمين.': 'Āmīn.',
  },
  fa: {
    'ای پدر ما که در آسمانی،': 'Ey Pedar-e mā ke dar āsemānī,',
    'نام تو مقدّس باد.': 'nām-e to moqaddas bād.',
    'پادشاهی تو بیاید.': 'Pādshāhī-ye to biyāyad.',
    'ارادۀ تو، چنانکه در آسمان انجام می‌شود، بر زمین نیز به انجام رسد.':
      'Erāde-ye to, chenān-ke dar āsemān anjām mī-shavad, bar zamīn nīz be anjām resad.',
    'نان روزانۀ ما را امروز به ما عطا فرما.': 'Nān-e rūzāne-ye mā rā emrūz be mā ‘atā farmā.',
    'و قرضهای ما را ببخش، چنانکه ما نیز قرضداران خود را می‌بخشیم.':
      'Va qarzhā-ye mā rā bebakhsh, chenān-ke mā nīz qarzdārān-e khod rā mī-bakhshīm.',
    'و ما را در آزمایش میاور،': 'Va mā rā dar āzmāyesh mayāvar,',
    'بلکه از آن شریر رهاییمان ده.': 'balke az ān sharrīr rahāyī-mān deh.',
    'زیرا پادشاهی و قدرت و جلال، تا ابد از آنِ توست.': 'Zīrā pādshāhī va qodrat va jalāl, tā abad az ān-e tost.',
    'آمین.': 'Āmīn.',
  },
  ur: {
    'اَے ہمارے باپ تُو جو آسمان پر ہے': 'Ai hamāre Bāp tū jo āsmān par hai,',
    'تیرا نام پاک مانا جائے۔': 'terā nām pāk mānā jāe.',
    'تیری بادشاہی آئے۔': 'Terī bādshāhī āe.',
    'تیری مرضی جَیسی آسمان پر پُوری ہوتی ہے زمِین پر بھی ہو۔':
      'Terī marzī jaisī āsmān par pūrī hotī hai zamīn par bhī ho.',
    'ہماری روز کی روٹی آج ہمیں دے۔': 'Hamārī roz kī roṭī āj hamen de.',
    'اور جِس طرح ہم نے اپنے قرض داروں کو مُعاف کِیا ہے تُو بھی ہمارے قرض ہمیں مُعاف کر۔':
      'Aur jis tarah ham ne apne qarz-dāron ko mu‘āf kiyā hai tū bhī hamāre qarz hamen mu‘āf kar.',
    'اور ہمیں آزمایش میں نہ لا': 'Aur hamen āzmāish men na lā,',
    'بلکہ بُرائی سے بچا': 'balki burāī se bachā,',
    'کیونکہ بادشاہی اور قُدرت اور جلال ہمیشہ تیرے ہی ہیں۔':
      'kyūnki bādshāhī aur qudrat aur jalāl hamesha tere hī hain.',
    'آمِین۔': 'Āmīn.',
  },
  'zh-Hans': {
    '我们的天父，': 'Wǒmen de Tiānfù,',
    '愿你的名受显扬；': 'yuàn Nǐ de míng shòu xiǎnyáng;',
    '愿你的国来临；': 'yuàn Nǐ de guó láilín;',
    '愿你的旨意奉行在人间，如同在天上。': 'yuàn Nǐ de zhǐyì fèngxíng zài rénjiān, rútóng zài tiānshàng.',
    '求你今天赏给我们日用的食粮；': 'Qiú Nǐ jīntiān shǎng gěi wǒmen rìyòng de shíliáng;',
    '求你宽恕我们的罪过，如同我们宽恕别人一样；':
      'qiú Nǐ kuānshù wǒmen de zuìguò, rútóng wǒmen kuānshù biérén yīyàng;',
    '不要让我们陷于诱惑；': 'bùyào ràng wǒmen xiànyú yòuhuò;',
    '但救我们免于凶恶。': 'dàn jiù wǒmen miǎnyú xiōng’è.',
    '阿们。': 'Āmén.',
  },
  'zh-Hant': {
    '我們的天父，': 'Wǒmen de Tiānfù,',
    '願祢的名受顯揚；': 'yuàn Nǐ de míng shòu xiǎnyáng;',
    '願祢的國來臨；': 'yuàn Nǐ de guó láilín;',
    '願祢的旨意奉行在人間，如同在天上。': 'yuàn Nǐ de zhǐyì fèngxíng zài rénjiān, rútóng zài tiānshàng.',
    '求祢今天賞給我們日用的食糧；': 'Qiú Nǐ jīntiān shǎng gěi wǒmen rìyòng de shíliáng;',
    '求祢寬恕我們的罪過，如同我們寬恕別人一樣；':
      'qiú Nǐ kuānshù wǒmen de zuìguò, rútóng wǒmen kuānshù biérén yīyàng;',
    '不要讓我們陷於誘惑；': 'bùyào ràng wǒmen xiànyú yòuhuò;',
    '但救我們免於凶惡。': 'dàn jiù wǒmen miǎnyú xiōng’è.',
    '阿們。': 'Āmén.',
  },
  ja: {
    '天におられるわたしたちの父よ、': 'Ten ni orareru watashitachi no Chichi yo,',
    'み名が聖とされますように。': 'mi-na ga sei to saremasu yō ni.',
    'み国が来ますように。': 'Mi-kuni ga kimasu yō ni.',
    'みこころが天に行われるとおり地にも行われますように。':
      'Mi-kokoro ga ten ni okonawareru tōri chi ni mo okonawaremasu yō ni.',
    'わたしたちの日ごとの糧を今日もお与えください。': 'Watashitachi no higoto no kate o kyō mo o-atae kudasai.',
    'わたしたちの罪をおゆるしください。わたしたちも人をゆるします。':
      'Watashitachi no tsumi o o-yurushi kudasai. Watashitachi mo hito o yurushimasu.',
    'わたしたちを誘惑におちいらせず、': 'Watashitachi o yūwaku ni ochiirasezu,',
    '悪からお救いください。': 'aku kara o-sukui kudasai.',
    'アーメン。': 'Āmen.',
  },
  th: {
    'ข้าแต่พระบิดาแห่งข้าพระองค์ทั้งหลาย ผู้ทรงสถิตในสวรรค์':
      'Khā tae Phra Bidā haeng khā-phra-ong thang-lāi, phū song sathit nai sawan,',
    'ขอให้พระนามของพระองค์เป็นที่เคารพสักการะ': 'khō hai phra-nām khōng Phra-ong pen thī khaorop sakkāra,',
    'ขอให้แผ่นดินของพระองค์มาตั้งอยู่': 'khō hai phaen-din khōng Phra-ong mā tang yū,',
    'ขอให้เป็นไปตามพระทัยของพระองค์ ในสวรรค์เป็นอย่างไรก็ให้เป็นไปอย่างนั้นในแผ่นดินโลก':
      'khō hai pen pai tām phra-thai khōng Phra-ong, nai sawan pen yāng-rai kō hai pen pai yāng-nan nai phaen-din lōk.',
    'ขอทรงโปรดประทานอาหารประจำวันแก่ข้าพระองค์ทั้งหลายในกาลวันนี้':
      'Khō song prōt prathān āhān pracham wan kae khā-phra-ong thang-lāi nai kān wan-nī,',
    'และขอทรงโปรดยกบาปผิดของข้าพระองค์ เหมือนข้าพระองค์ยกโทษผู้ที่ทำผิดต่อข้าพระองค์นั้น':
      'lae khō song prōt yok bāp-phit khōng khā-phra-ong, muean khā-phra-ong yok thōt phū thī tham phit tō khā-phra-ong nan,',
    'และขออย่านำข้าพระองค์เข้าไปในการทดลอง': 'lae khō yā nam khā-phra-ong khao pai nai kān thotlōng,',
    'แต่ขอให้พ้นจากซึ่งชั่วร้าย': 'tae khō hai phon chāk sueng chua-rāi,',
    'เหตุว่าราชอำนาจ และฤทธิ์เดช และพระสิริเป็นของพระองค์สืบๆไปเป็นนิตย์':
      'hēt wā rātcha-amnāt lae rit-dēt lae phra-siri pen khōng Phra-ong suep-suep pai pen nit,',
    'อาเมน': 'Āmēn.',
  },
  my: {
    'ကောင်းကင်ဘုံ၌ရှိတော်မူသောအကျွန်ုပ်တို့အဘ': 'Kaung-kin-boun hnai shi-daw-mu-thaw akyaw-nok-to Aba,',
    'ကိုယ်တော်၏ နာမတော်အား ရိုသေလေးမြတ်ခြင်း ရှိပါစေသော။':
      'ko-daw-i nāma-daw-ā yo-thē lē-myat-chin shi-bā-zē-thaw.',
    'နိုင်ငံတော် တည်ထောင်ပါစေသော။': 'Naing-ngan-daw ti-htaung-bā-zē-thaw.',
    'အလိုတော်သည် ကောင်းကင်ဘုံ၌ ပြည့်စုံသကဲ့သို့ မြေကြီးပေါ်မှာ ပြည့်စုံပါစေသော။':
      'Alo-daw-thi kaung-kin-boun hnai pyi-zoun tha-kai-tho myē-gyī paw-hmā pyi-zoun-bā-zē-thaw.',
    'အသက်မွေးလောက်သောအစာကို အကျွန်ုပ်တို့အား ယနေ့ ပေးသနားတော်မူပါ။':
      'Athet-mwē-lauk-thaw asā-ko akyaw-nok-to-ā ya-nē pē-thanā-daw-mu-bā.',
    'သူတစ်ပါးသည် အကျွန်ုပ်တို့ကို ပြစ်မှားသောအပြစ်များကို အကျွန်ုပ်တို့သည် လွှတ်သကဲ့သို့ အကျွန်ုပ်တို့၏အပြစ်များကို လွှတ်တော်မူပါ။':
      'Thu-tā-bā-thi akyaw-nok-to-ko pyit-hmā-thaw apyit-myā-ko akyaw-nok-to-thi hlut tha-kai-tho akyaw-nok-to-i apyit-myā-ko hlut-daw-mu-bā.',
    'အပြစ်သွေးဆောင်ရာသို့ မလိုက်မပါစေဘဲ၊': 'Apyit thwē-saung-yā-tho ma-laik ma-pā-zē-bai,',
    'မကောင်းသောအမှုအရာမှလည်း ကယ်နုတ်တော်မူပါ။': 'ma-kaung-thaw ahmu-ayā-hma-le kai-nok-daw-mu-bā.',
    'အစိုးပိုင်သောအခွင့်နှင့် ဘုန်းတန်ခိုးအာနုဘော်သည် ကမ္ဘာအဆက်ဆက် ကိုယ်တော်၌ရှိပါ၏။':
      'Aso-paing-thaw ahkwin-hnin boun-tan-kho ānu-baw-thi kambā a-thet-thet ko-daw-hnai shi-bā-i.',
    'အာမင်။': 'Āmin.',
  },
};

// ---------------------------------------------------------------------------
// 2. Cyrillic (`ru`, `uk`, `bg`, `sr`, `mk`, `be`, `mn`, `kk`)
// ---------------------------------------------------------------------------

const CYRILLIC_BASE: Readonly<Record<string, string>> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  е: 'e',
  ё: 'yo',
  ж: 'zh',
  з: 'z',
  и: 'i',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ъ: '',
  ы: 'y',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
  // Extended Slavic
  і: 'i',
  ї: 'yi',
  є: 'ye',
  ґ: 'g',
  ў: 'w',
  ј: 'j',
  љ: 'lj',
  њ: 'nj',
  ћ: 'ć',
  ђ: 'đ',
  џ: 'dž',
  ѓ: 'gj',
  ќ: 'kj',
  ѕ: 'dz',
  ѝ: 'i',
  ѐ: 'e',
  // Kazakh & Mongolian
  ә: 'ä',
  ғ: 'gh',
  қ: 'q',
  ң: 'ng',
  ө: 'ö',
  ұ: 'u',
  ү: 'ü',
  һ: 'h',
};

const CYRILLIC_LANG_OVERRIDES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  uk: { г: 'h', и: 'y', і: 'i' },
  be: { г: 'h', і: 'i' },
  bg: { ъ: 'a', щ: 'sht' },
  sr: { ж: 'ž', х: 'h', ц: 'c', ч: 'č', ш: 'š', ј: 'j' },
  mk: { х: 'h', ј: 'j', џ: 'dzh' },
  mn: { ж: 'j', й: 'i' },
  kk: { ж: 'zh', х: 'kh', и: 'i', і: 'i' },
};

function romanizeCyrillic(text: string, lang: string): string {
  const overrides = CYRILLIC_LANG_OVERRIDES[lang] ?? {};
  // Pre-compose accented Macedonian/Church vowels like `нè` / `ѐ`
  const chars = Array.from(text);
  let out = '';

  for (let i = 0; i < chars.length; i++) {
    const raw = chars[i];
    const lower = raw.toLowerCase();
    const isUpper = raw !== lower && raw.toUpperCase() === raw;

    // Belarusian/Ukrainian digraphs `дж`, `дз`
    if ((lang === 'be' || lang === 'uk') && lower === 'д' && i + 1 < chars.length) {
      const nextLower = chars[i + 1].toLowerCase();
      if (nextLower === 'ж') {
        out += isUpper ? 'Dzh' : 'dzh';
        i++;
        continue;
      }
      if (nextLower === 'з') {
        out += isUpper ? 'Dz' : 'dz';
        i++;
        continue;
      }
    }

    let mapped: string | undefined;
    if (lower === 'е' && (lang === 'ru' || lang === 'be' || lang === 'mn')) {
      const prev = i > 0 ? chars[i - 1].toLowerCase() : '';
      const atBoundary =
        !prev || !/\p{Script=Cyrillic}/u.test(prev) || 'аеёиоуыэюяієїўъьөүә'.includes(prev);
      mapped = atBoundary && lang === 'mn' ? 'ye' : atBoundary && lang === 'ru' ? 'ye' : 'e';
      // Keep Russian liturgical "Отче" -> "Otche", "небесах" -> "nebesakh", "есть" -> "yest"
    } else {
      mapped = overrides[lower] !== undefined ? overrides[lower] : CYRILLIC_BASE[lower];
    }

    if (mapped !== undefined) {
      if (!mapped) continue;
      const nextIsLower = i + 1 < chars.length && chars[i + 1] === chars[i + 1].toLowerCase();
      if (isUpper) {
        out += nextIsLower ? mapped[0].toUpperCase() + mapped.slice(1) : mapped.toUpperCase();
      } else {
        out += mapped;
      }
    } else if (raw === 'è' || raw === 'ѐ') {
      out += 'e';
    } else {
      out += raw;
    }
  }
  return cleanSpacing(out);
}

// ---------------------------------------------------------------------------
// 3. Greek (`el` — polytonic Gospel Greek & modern monotonic)
// ---------------------------------------------------------------------------

const GREEK_SINGLE: Readonly<Record<string, string>> = {
  α: 'a',
  β: 'b',
  γ: 'g',
  δ: 'd',
  ε: 'e',
  ζ: 'z',
  η: 'ē',
  θ: 'th',
  ι: 'i',
  κ: 'k',
  λ: 'l',
  μ: 'm',
  ν: 'n',
  ξ: 'x',
  ο: 'o',
  π: 'p',
  ρ: 'r',
  σ: 's',
  ς: 's',
  τ: 't',
  υ: 'y',
  φ: 'ph',
  χ: 'ch',
  ψ: 'ps',
  ω: 'ō',
};

const GREEK_DIGRAPHS: Readonly<Record<string, string>> = {
  ου: 'ou',
  αι: 'ai',
  ει: 'ei',
  οι: 'oi',
  υι: 'yi',
  αυ: 'au',
  ευ: 'eu',
  ηυ: 'ēu',
  γγ: 'ng',
  γκ: 'nk',
  γξ: 'nx',
  γχ: 'nch',
};

interface DecomposedGreekLetter {
  base: string;
  isUpper: boolean;
  rough: boolean;
  diaeresis: boolean;
}

function parseGreekCluster(ch: string): DecomposedGreekLetter | null {
  const nfd = ch.normalize('NFD');
  const first = nfd[0];
  if (!first) return null;
  const lower = first.toLowerCase();
  if (!(lower in GREEK_SINGLE)) return null;
  const marks = nfd.slice(1);
  return {
    base: lower,
    isUpper: first !== lower && first.toUpperCase() === first,
    rough: marks.includes('\u0314'),
    diaeresis: marks.includes('\u0308'),
  };
}

function romanizeGreek(text: string): string {
  // Replace Greek middle dot `·` (`\u00B7` / `\u0387`) with `;` and question mark `\u037E` with `?`
  const normalizedPunct = text.replace(/[\u00B7\u0387]/g, ';').replace(/\u037E/g, '?');
  const chars = Array.from(normalizedPunct);
  let out = '';

  for (let i = 0; i < chars.length; i++) {
    const cur = parseGreekCluster(chars[i]);
    if (!cur) {
      out += chars[i];
      continue;
    }

    const next = i + 1 < chars.length ? parseGreekCluster(chars[i + 1]) : null;
    if (next && !next.diaeresis) {
      const pair = cur.base + next.base;
      const digraph = GREEK_DIGRAPHS[pair];
      if (digraph) {
        const rough = cur.rough || next.rough;
        const body = (rough ? 'h' : '') + digraph;
        out += capitalizeLikeSource(body, cur.isUpper);
        i++;
        continue;
      }
    }

    if (cur.base === 'ρ' && cur.rough) {
      out += capitalizeLikeSource('rh', cur.isUpper);
      continue;
    }

    const single = GREEK_SINGLE[cur.base] ?? cur.base;
    const body = (cur.rough ? 'h' : '') + single;
    out += capitalizeLikeSource(body, cur.isUpper);
  }

  return cleanSpacing(out);
}

// ---------------------------------------------------------------------------
// 4. Vocalized Hebrew (`he` — niqqud-aware Israeli liturgical pronunciation)
// ---------------------------------------------------------------------------

const HEBREW_LETTERS = new Set(Array.from('אבגדהוזחטיכךלמםנןסעפףצץקרשת'));

interface HebrewCluster {
  letter: string;
  dagesh: boolean;
  shinDot: boolean;
  sinDot: boolean;
  vowels: string[];
}

function parseHebrewWord(word: string): HebrewCluster[] {
  const nfd = word.normalize('NFD');
  const clusters: HebrewCluster[] = [];
  for (const ch of nfd) {
    if (HEBREW_LETTERS.has(ch)) {
      clusters.push({
        letter: ch,
        dagesh: false,
        shinDot: false,
        sinDot: false,
        vowels: [],
      });
    } else if (clusters.length > 0) {
      const top = clusters[clusters.length - 1];
      const cp = ch.codePointAt(0) ?? 0;
      if (cp === 0x05bc) top.dagesh = true;
      else if (cp === 0x05c1) top.shinDot = true;
      else if (cp === 0x05c2) top.sinDot = true;
      else if (cp >= 0x05b0 && cp <= 0x05bb) top.vowels.push(ch);
      else if (cp === 0x05c7) top.vowels.push('\u05b8'); // qamats qatan -> o/a
    }
  }
  return clusters;
}

function hebrewConsonantSound(c: HebrewCluster): string {
  switch (c.letter) {
    case 'א':
    case 'ע':
      return '';
    case 'ב':
      return c.dagesh ? 'b' : 'v';
    case 'ג':
      return 'g';
    case 'ד':
      return 'd';
    case 'ה':
      return 'h';
    case 'ו':
      return 'v';
    case 'ז':
      return 'z';
    case 'ח':
      return 'kh';
    case 'ט':
      return 't';
    case 'י':
      return 'y';
    case 'כ':
    case 'ך':
      return c.dagesh ? 'k' : 'kh';
    case 'ל':
      return 'l';
    case 'מ':
    case 'ם':
      return 'm';
    case 'נ':
    case 'ן':
      return 'n';
    case 'ס':
      return 's';
    case 'פ':
    case 'ף':
      return c.dagesh ? 'p' : 'f';
    case 'צ':
    case 'ץ':
      return 'ts';
    case 'ק':
      return 'k';
    case 'ר':
      return 'r';
    case 'ש':
      return c.sinDot ? 's' : 'sh';
    case 'ת':
      return 't';
    default:
      return '';
  }
}

function mapHebrewVowelMark(mark: string): string {
  switch (mark) {
    case '\u05b1': // hataf segol
    case '\u05b5': // tsere
    case '\u05b6': // segol
      return 'e';
    case '\u05b2': // hataf patach
    case '\u05b7': // patach
    case '\u05b8': // qamats
      return 'a';
    case '\u05b3': // hataf qamats
    case '\u05b9': // holam
    case '\u05ba': // holam haser
      return 'o';
    case '\u05b4': // hiriq
      return 'i';
    case '\u05bb': // qubuts
      return 'u';
    default:
      return '';
  }
}

function romanizeHebrewWord(rawWord: string): string {
  const clusters = parseHebrewWord(rawWord);
  if (clusters.length === 0) return rawWord;

  let out = '';
  for (let i = 0; i < clusters.length; i++) {
    const cur = clusters[i];
    const next = i + 1 < clusters.length ? clusters[i + 1] : null;
    const isLast = i === clusters.length - 1;

    // Mater lectionis `ו` (vav as holam male `וֹ` or shuruq `וּ`) when not word-initial consonant:
    if (cur.letter === 'ו' && i > 0) {
      if (cur.dagesh && cur.vowels.length === 0) {
        out += 'u';
        continue;
      }
      if (cur.vowels.includes('\u05b9') && cur.vowels.length === 1) {
        if (!out.endsWith('o')) out += 'o';
        continue;
      }
    }

    // Word-initial `וּ` conjunction ("u-selakh" = וּסְלַח)
    if (cur.letter === 'ו' && i === 0 && cur.dagesh && cur.vowels.length === 0) {
      out += 'u';
      continue;
    }

    // Mater lectionis `י` (yod without own vowels after i / e / a)
    if (cur.letter === 'י' && cur.vowels.length === 0 && !cur.dagesh && i > 0) {
      if (out.endsWith('e')) {
        out += 'i'; // tsere-yod -> `ei` (e.g. חֲטָאֵינוּ -> khata’einu, לִידֵי -> lidei)
      } else if (out.endsWith('a') || out.endsWith('o') || out.endsWith('u')) {
        out += 'y';
      }
      // After `i` (hiriq-yod, e.g. אָבִינוּ), silent mater lectionis (`i` already emitted)
      continue;
    }

    // Silent final `ה` without mappiq/vowels
    if (cur.letter === 'ה' && isLast && !cur.dagesh && cur.vowels.length === 0) {
      continue;
    }

    // Furtive patach on final `חַ` / `עַ` / `הַּ` (e.g. וּסְלַח stays `slakh` when patach is on preceding lamed, whereas רוּחַ -> ruakh)
    if (
      isLast &&
      (cur.letter === 'ח' || cur.letter === 'ע') &&
      cur.vowels.length === 1 &&
      cur.vowels[0] === '\u05b7' &&
      !out.endsWith('a')
    ) {
      out += 'a' + hebrewConsonantSound(cur);
      continue;
    }

    // Glottal stop separator when `א` or `ע` carries a vowel directly after another vowel
    let cons = hebrewConsonantSound(cur);
    if ((cur.letter === 'א' || cur.letter === 'ע') && i > 0 && /[aeiou]$/.test(out) && cur.vowels.length > 0) {
      cons = '’';
    }

    out += cons;

    // Vowels on this cluster
    const hasSheva = cur.vowels.includes('\u05b0');
    const fullVowels = cur.vowels.filter((v) => v !== '\u05b0');

    if (fullVowels.length > 0) {
      for (const vm of fullVowels) {
        out += mapHebrewVowelMark(vm);
      }
    } else if (hasSheva && !isLast) {
      // Vocal sheva (sheva na): word-initial, after another sheva, or on a geminated dagesh-forte letter (after aprefix)
      const prev = i > 0 ? clusters[i - 1] : null;
      const prevHadSheva = Boolean(prev?.vowels.includes('\u05b0'));
      const isInitial = i === 0;
      const isGeminatedInternal = cur.dagesh && i > 0 && !'בגדכפת'.includes(cur.letter);
      const nextSameLetter = Boolean(next && next.letter === cur.letter);
      if (isInitial || prevHadSheva || isGeminatedInternal || nextSameLetter) {
        out += 'e';
      }
    }
  }

  return out;
}

function romanizeHebrew(text: string): string {
  const tokens = text.split(/(\s+|[,.;:!?־-])/);
  let firstWordDone = false;
  const mapped = tokens.map((tok) => {
    if (!/[\u0590-\u05FF]/.test(tok)) return tok === '־' ? '-' : tok;
    const rom = romanizeHebrewWord(tok);
    if (!firstWordDone && rom) {
      firstWordDone = true;
      return capitalizeLikeSource(rom, true);
    }
    return rom;
  });
  return cleanSpacing(mapped.join(''));
}

// ---------------------------------------------------------------------------
// 5. Korean Hangul (`ko` — Revised Romanization with liaison)
// ---------------------------------------------------------------------------

const HANGUL_INITIALS = [
  'g',
  'kk',
  'n',
  'd',
  'tt',
  'r',
  'm',
  'b',
  'pp',
  's',
  'ss',
  '',
  'j',
  'jj',
  'ch',
  'k',
  't',
  'p',
  'h',
] as const;

const HANGUL_MEDIALS = [
  'a',
  'ae',
  'ya',
  'yae',
  'eo',
  'e',
  'yeo',
  'ye',
  'o',
  'wa',
  'wae',
  'oe',
  'yo',
  'u',
  'wo',
  'we',
  'wi',
  'yu',
  'eu',
  'ui',
  'i',
] as const;

const HANGUL_FINALS = [
  '',
  'k',
  'k',
  'k',
  'n',
  'n',
  'n',
  't',
  'l',
  'k',
  'm',
  'l',
  'l',
  'l',
  'p',
  'l',
  'm',
  'p',
  'p',
  't',
  't',
  'ng',
  't',
  't',
  'k',
  't',
  'p',
  't',
] as const;

// Liaison value when final consonant moves onto a following empty initial `ㅇ` (index 11)
const HANGUL_LIAISON: Readonly<Record<number, { stay: string; move: string }>> = {
  1: { stay: '', move: 'g' }, // ㄱ
  2: { stay: '', move: 'kk' }, // ㄲ
  4: { stay: '', move: 'n' }, // ㄴ
  7: { stay: '', move: 'd' }, // ㄷ
  8: { stay: '', move: 'r' }, // ㄹ
  9: { stay: 'l', move: 'g' }, // ㄺ
  10: { stay: 'l', move: 'm' }, //ㄻ
  16: { stay: '', move: 'm' }, // ㅁ
  17: { stay: '', move: 'b' }, // ㅂ
  18: { stay: 'b', move: 's' }, // ㅄ
  19: { stay: '', move: 's' }, // ㅅ
  20: { stay: '', move: 'ss' }, // ㅆ
  22: { stay: '', move: 'j' }, // ㅈ
  23: { stay: '', move: 'ch' }, // ㅊ
  24: { stay: '', move: 'k' }, // ㅋ
  25: { stay: '', move: 't' }, // ㅌ
  26: { stay: '', move: 'p' }, // ㅍ
};

interface HangulSyllable {
  init: number;
  med: number;
  fin: number;
}

function decomposeHangul(ch: string): HangulSyllable | null {
  const cp = ch.codePointAt(0) ?? 0;
  if (cp < 0xac00 || cp > 0xd7a3) return null;
  const offset = cp - 0xac00;
  return {
    init: Math.floor(offset / 588),
    med: Math.floor((offset % 588) / 28),
    fin: offset % 28,
  };
}

function romanizeHangulWord(word: string): string {
  const chars = Array.from(word);
  const syls = chars.map(decomposeHangul);
  let out = '';
  let carryOnset = '';

  for (let i = 0; i < chars.length; i++) {
    const s = syls[i];
    if (!s) {
      out += chars[i];
      carryOnset = '';
      continue;
    }

    const next = i + 1 < chars.length ? syls[i + 1] : null;
    let onset: string;
    if (carryOnset) {
      onset = carryOnset;
      carryOnset = '';
    } else if (s.init === 5 && i > 0 && syls[i - 1]?.fin === 8) {
      // ㄹ + ㄹ -> ll
      onset = 'l';
    } else {
      onset = HANGUL_INITIALS[s.init];
    }

    // Add hyphen before empty initial `ㅇ` when previous syllable ended in `ng` (`땅에서도` -> `ttang-eseodo`)
    if (s.init === 11 && !onset && i > 0 && syls[i - 1]?.fin === 21) {
      onset = '-';
    }

    const vowel = HANGUL_MEDIALS[s.med];
    let coda: string = HANGUL_FINALS[s.fin];

    if (next && next.init === 11 && s.fin > 0) {
      const liaison = HANGUL_LIAISON[s.fin];
      if (liaison) {
        coda = liaison.stay;
        carryOnset = liaison.move;
      }
    } else if (next && next.init === 18 && (s.fin === 1 || s.fin === 7 || s.fin === 17 || s.fin === 19 || s.fin === 22)) {
      // Consonant + ㅎ aspiration (`잘못한` -> `jalmothan`, `깨끗한` -> `kkaekkeuthan`)
      coda = '';
      carryOnset = s.fin === 1 ? 'k' : s.fin === 17 ? 'p' : 't';
    }

    out += onset + vowel + coda;
  }

  return out;
}

function romanizeKorean(text: string): string {
  const parts = text.split(/(\s+)/);
  let firstDone = false;
  const mapped = parts.map((part) => {
    if (!/[\uAC00-\uD7A3]/.test(part)) return part;
    const rom = romanizeHangulWord(part);
    if (!firstDone && rom) {
      firstDone = true;
      return capitalizeLikeSource(rom, true);
    }
    return rom;
  });
  return cleanSpacing(mapped.join(''));
}

// ---------------------------------------------------------------------------
// 6. Ethiopic / Amharic (`am` — Unicode fidel `U+1200..U+137F`)
// ---------------------------------------------------------------------------

type EthiopicRow = readonly [number, string] | readonly [number, string, readonly string[]];

// Base consonant onset for each 8-codepoint row (or special row) in Ethiopic block
const ETHIOPIC_ROWS: readonly EthiopicRow[] = [
  [0x1200, 'h', ['a', 'u', 'i', 'a', 'e', 'i', 'o']], // ሀ
  [0x1208, 'l'], // ለ
  [0x1210, 'h', ['a', 'u', 'i', 'a', 'e', 'i', 'o']], // ሐ
  [0x1218, 'm'], // መ
  [0x1220, 's'], // ሠ
  [0x1228, 'r'], // ረ
  [0x1230, 's'], // ሰ
  [0x1238, 'sh'], // ሸ
  [0x1240, 'k’'], // ቀ
  [0x1250, 'k’'], // ቐ
  [0x1260, 'b'], // በ
  [0x1268, 'v'], // ቨ
  [0x1270, 't'], // ተ
  [0x1278, 'ch'], // ቸ
  [0x1280, 'h', ['a', 'u', 'i', 'a', 'e', 'i', 'o']], // ኀ
  [0x1290, 'n'], // ነ
  [0x1298, 'ny'], // ኘ
  [0x12a0, '', ['a', 'u', 'i', 'a', 'e', 'i', 'o']], // አ
  [0x12a8, 'k'], // ከ
  [0x12b8, 'kh'], // ኸ
  [0x12c8, 'w', ['e', 'u', 'i', 'a', 'ē', 'i', 'o']], // ወ
  [0x12d0, '', ['a', 'u', 'i', 'a', 'ē', 'i', 'o']], // ዐ
  [0x12d8, 'z'], // ዘ
  [0x12e0, 'zh'], // ዠ
  [0x12e8, 'y', ['e', 'u', 'i', 'a', 'ē', 'i', 'o']], // የ
  [0x12f0, 'd'], // ደ
  [0x1300, 'j'], // ጀ
  [0x1308, 'g'], // ገ
  [0x1320, 't’'], // ጠ
  [0x1328, 'ch’'], // ጨ
  [0x1330, 'p’'], // ጵ
  [0x1338, 'ts’'], // ጸ
  [0x1340, 'ts’'], // ፀ
  [0x1348, 'f'], // ፈ
  [0x1350, 'p'], // ፐ
];

const DEFAULT_ETHIOPIC_VOWELS = ['e', 'u', 'i', 'a', 'ē', 'i', 'o', 'wa'] as const;

const ETHIOPIC_LABIAL_EXTRAS: Readonly<Record<number, string>> = {
  0x1248: 'k’we',
  0x124a: 'k’wi',
  0x124b: 'k’wa',
  0x124c: 'k’wē',
  0x124d: 'k’wi',
  0x1288: 'hwe',
  0x128a: 'hwi',
  0x128b: 'hwa',
  0x128c: 'hwē',
  0x128d: 'hwi',
  0x12b0: 'kwe',
  0x12b2: 'kwi',
  0x12b3: 'kwa',
  0x12b4: 'kwē',
  0x12b5: 'kwi',
  0x1310: 'gwe',
  0x1312: 'gwi',
  0x1313: 'gwa',
  0x1314: 'gwē',
  0x1315: 'gwi',
};

const ETHIOPIC_PUNCT: Readonly<Record<string, string>> = {
  '፡': ' ',
  '።': '.',
  '፣': ',',
  '፤': ';',
  '፥': ',',
  '፦': ':',
  '፧': '?',
};

function ethiopicOrderOf(cp: number): number {
  if (cp < 0x1200 || cp > 0x1357) return -1;
  return cp % 8;
}

function romanizeEthiopicWord(word: string): string {
  const chars = Array.from(word);
  let out = '';

  for (let idx = 0; idx < chars.length; idx++) {
    const ch = chars[idx];
    if (ETHIOPIC_PUNCT[ch] !== undefined) {
      out += ETHIOPIC_PUNCT[ch];
      continue;
    }
    const cp = ch.codePointAt(0) ?? 0;
    if (ETHIOPIC_LABIAL_EXTRAS[cp]) {
      out += ETHIOPIC_LABIAL_EXTRAS[cp];
      continue;
    }

    let matched = false;
    for (const [base, onset, customVowels] of ETHIOPIC_ROWS) {
      if (cp >= base && cp <= base + 7) {
        const order = cp - base;
        if (order === 5 && onset) {
          // 6th order (`ሳድስ` sadis): bare consonant at word end (`ሆይ` -> `hoy`, `ይቀደስ` -> `yik’edes`),
          // epenthetic `i` when word-initial (`ስምህ` -> `simih`, `ይቀደስ` -> `yik’edes`) or before another 6th-order consonant (`አባታችን` -> `Abatachin`).
          const nextChar = idx + 1 < chars.length ? chars[idx + 1] : '';
          const nextIsEnd = !nextChar || Boolean(ETHIOPIC_PUNCT[nextChar]);
          const nextOrder = nextChar ? ethiopicOrderOf(nextChar.codePointAt(0) ?? 0) : -1;
          const prevOrder = idx > 0 ? ethiopicOrderOf(chars[idx - 1].codePointAt(0) ?? 0) : -1;

          if (nextIsEnd) {
            out += onset;
          } else if (idx === 0 || nextOrder === 5 || prevOrder === 5) {
            out += onset + 'i';
          } else {
            out += onset;
          }
        } else {
          const vowel = customVowels?.[order] ?? DEFAULT_ETHIOPIC_VOWELS[order] ?? 'a';
          out += onset + vowel;
        }
        matched = true;
        break;
      }
    }

    if (!matched) {
      out += ch;
    }
  }

  return out;
}

function romanizeAmharic(text: string): string {
  const parts = text.split(/(\s+)/);
  let firstDone = false;
  const mapped = parts.map((p) => {
    if (!/[\u1200-\u137F]/.test(p)) return p;
    const rom = romanizeEthiopicWord(p);
    if (!firstDone && rom) {
      firstDone = true;
      return capitalizeLikeSource(rom, true);
    }
    return rom;
  });
  return cleanSpacing(mapped.join(''));
}

// ---------------------------------------------------------------------------
// 7. Armenian (`hy`) & Georgian (`ka`)
// ---------------------------------------------------------------------------

const ARMENIAN_MAP: Readonly<Record<string, string>> = {
  ա: 'a',
  բ: 'b',
  գ: 'g',
  դ: 'd',
  ե: 'e',
  զ: 'z',
  է: 'ē',
  ը: 'ë',
  թ: 't’',
  ժ: 'zh',
  ի: 'i',
  լ: 'l',
  խ: 'kh',
  ծ: 'ts',
  կ: 'k',
  հ: 'h',
  ձ: 'dz',
  ղ: 'gh',
  ճ: 'ch',
  մ: 'm',
  յ: 'h',
  ն: 'n',
  շ: 'sh',
  ո: 'o',
  չ: 'ch’',
  պ: 'p',
  ջ: 'j',
  ռ: 'rr',
  ս: 's',
  վ: 'v',
  տ: 't',
  ր: 'r',
  ց: 'ts’',
  ւ: 'w',
  փ: 'p’',
  ք: 'k’',
  օ: 'ō',
  ֆ: 'f',
  և: 'ev',
};

function romanizeArmenian(text: string): string {
  const punctNormalized = text
    .replace(/։/g, '.')
    .replace(/՝/g, ',')
    .replace(/՞/g, '?')
    .replace(/՜/g, '!');
  const chars = Array.from(punctNormalized);
  let out = '';

  for (let i = 0; i < chars.length; i++) {
    const raw = chars[i];
    const lower = raw.toLowerCase();
    const isUpper = raw !== lower && raw.toUpperCase() === raw;
    const prev = i > 0 ? chars[i - 1].toLowerCase() : '';
    const next = i + 1 < chars.length ? chars[i + 1].toLowerCase() : '';
    const atWordStart = !prev || !/[\u0530-\u058F]/.test(prev);
    const atWordEnd = !next || !/[\u0530-\u058F]/.test(next);

    // Digraphs: `ու` -> `u`, `իւ` -> `iu`, `եւ` -> `ev`
    if (lower === 'ո' && next === 'ւ') {
      out += capitalizeLikeSource('u', isUpper);
      i++;
      continue;
    }
    if (lower === 'ի' && next === 'ւ') {
      out += capitalizeLikeSource('iu', isUpper);
      i++;
      continue;
    }
    if (lower === 'ե' && next === 'ւ') {
      out += capitalizeLikeSource('ev', isUpper);
      i++;
      continue;
    }
    // Word-initial `ո` (when not `ով` "ov") is pronounced `vo` (e.g. `որ` -> `vor`, `որպէս` -> `vorpēs`)
    if (lower === 'ո' && atWordStart && next && next !== 'վ') {
      out += capitalizeLikeSource('vo', isUpper);
      continue;
    }
    // Classical/liturgical `յ`: word-initial before vowel (`յերկինս`, `յաւիտեանս`) -> `h`, word-final silent or `y`
    if (lower === 'յ') {
      const val = atWordStart ? 'h' : atWordEnd ? 'y' : 'y';
      out += capitalizeLikeSource(val, isUpper);
      continue;
    }

    const mapped = ARMENIAN_MAP[lower];
    if (mapped !== undefined) {
      out += capitalizeLikeSource(mapped, isUpper);
    } else {
      out += raw;
    }
  }

  return cleanSpacing(out);
}

const GEORGIAN_MAP: Readonly<Record<string, string>> = {
  ა: 'a',
  ბ: 'b',
  გ: 'g',
  დ: 'd',
  ე: 'e',
  ვ: 'v',
  ზ: 'z',
  თ: 't',
  ი: 'i',
  კ: 'k’',
  ლ: 'l',
  მ: 'm',
  ნ: 'n',
  ო: 'o',
  პ: 'p’',
  ჟ: 'zh',
  რ: 'r',
  ს: 's',
  ტ: 't’',
  უ: 'u',
  ფ: 'p',
  ქ: 'k',
  ღ: 'gh',
  ყ: 'q’',
  შ: 'sh',
  ჩ: 'ch',
  ც: 'ts',
  ძ: 'dz',
  წ: 'ts’',
  ჭ: 'ch’',
  ხ: 'kh',
  ჯ: 'j',
  ჰ: 'h',
};

function romanizeGeorgian(text: string): string {
  let out = '';
  for (const ch of text) {
    out += GEORGIAN_MAP[ch] ?? ch;
  }
  return capitalizeLikeSource(cleanSpacing(out), true);
}

// ---------------------------------------------------------------------------
// 8. Indic Abugidas (`hi`, `mr`, `ne`, `bn`, `pa`, `gu`, `ta`, `te`, `kn`, `ml`, `si`)
// ---------------------------------------------------------------------------

// Standard ISCII-aligned Unicode block offsets (`+0x00..0x7F`) shared across
// Devanagari (0x0900), Bengali (0x0980), Gurmukhi (0x0A00), Gujarati (0x0A80),
// Tamil (0x0B80), Telugu (0x0C00), Kannada (0x0C80), and Malayalam (0x0D00).
const INDIC_INDEPENDENT_VOWELS: Readonly<Record<number, string>> = {
  0x04: 'a',
  0x05: 'a',
  0x06: 'ā',
  0x07: 'i',
  0x08: 'ī',
  0x09: 'u',
  0x0a: 'ū',
  0x0b: 'ri',
  0x0c: 'li',
  0x0d: 'e',
  0x0e: 'e',
  0x0f: 'ē',
  0x10: 'ai',
  0x11: 'o',
  0x12: 'o',
  0x13: 'ō',
  0x14: 'au',
  0x60: 'rī',
  0x61: 'lī',
  0x72: 'e',
};

const INDIC_MATRAS: Readonly<Record<number, string>> = {
  0x3e: 'ā',
  0x3f: 'i',
  0x40: 'ī',
  0x41: 'u',
  0x42: 'ū',
  0x43: 'ri',
  0x44: 'rī',
  0x45: 'e',
  0x46: 'e',
  0x47: 'ē',
  0x48: 'ai',
  0x49: 'o',
  0x4a: 'o',
  0x4b: 'ō',
  0x4c: 'au',
  0x57: 'au',
  0x62: 'li',
  0x63: 'lī',
};

const INDIC_CONSONANTS: Readonly<Record<number, string>> = {
  0x15: 'k',
  0x16: 'kh',
  0x17: 'g',
  0x18: 'gh',
  0x19: 'ng',
  0x1a: 'ch',
  0x1b: 'chh',
  0x1c: 'j',
  0x1d: 'jh',
  0x1e: 'ny',
  0x1f: 't',
  0x20: 'th',
  0x21: 'd',
  0x22: 'dh',
  0x23: 'n',
  0x24: 't',
  0x25: 'th',
  0x26: 'd',
  0x27: 'dh',
  0x28: 'n',
  0x29: 'n', // Tamil ன
  0x2a: 'p',
  0x2b: 'ph',
  0x2c: 'b',
  0x2d: 'bh',
  0x2e: 'm',
  0x2f: 'y',
  0x30: 'r',
  0x31: 'r', // Tamil/Malayalam/Telugu ற/റ
  0x32: 'l',
  0x33: 'l',
  0x34: 'zh', // Tamil ழ / Malayalam ഴ
  0x35: 'v',
  0x36: 'sh',
  0x37: 'sh',
  0x38: 's',
  0x39: 'h',
  // Precomposed nukta consonants
  0x58: 'q',
  0x59: 'kh',
  0x5a: 'gh',
  0x5b: 'z',
  0x5c: 'r',
  0x5d: 'rh',
  0x5e: 'f',
  0x5f: 'y',
};

const INDIC_NUKTA_OVERRIDES: Readonly<Record<number, string>> = {
  0x15: 'q',
  0x16: 'kh',
  0x17: 'gh',
  0x1c: 'z',
  0x21: 'r',
  0x22: 'rh',
  0x2b: 'f',
  0x2f: 'y',
  0x33: 'l',
  0x36: 'sh',
  0x38: 'sh',
};

const MALAYALAM_CHILLU: Readonly<Record<number, string>> = {
  0x0d7a: 'n',
  0x0d7b: 'n',
  0x0d7c: 'r',
  0x0d7d: 'l',
  0x0d7e: 'l',
  0x0d7f: 'k',
};

function indicBlockBase(cp: number): number | null {
  if (cp >= 0x0900 && cp <= 0x097f) return 0x0900; // Devanagari
  if (cp >= 0x0980 && cp <= 0x09ff) return 0x0980; // Bengali
  if (cp >= 0x0a00 && cp <= 0x0a7f) return 0x0a00; // Gurmukhi
  if (cp >= 0x0a80 && cp <= 0x0aff) return 0x0a80; // Gujarati
  if (cp >= 0x0b80 && cp <= 0x0bff) return 0x0b80; // Tamil
  if (cp >= 0x0c00 && cp <= 0x0c7f) return 0x0c00; // Telugu
  if (cp >= 0x0c80 && cp <= 0x0cff) return 0x0c80; // Kannada
  if (cp >= 0x0d00 && cp <= 0x0d7f) return 0x0d00; // Malayalam
  return null;
}

function romanizeIndic(text: string, lang: string): string {
  // Strip ZWJ / ZWNJ (common in Nepali e.g. `स्‍वर्गमा`) and normalize Devanagari dandas `।` / `॥`
  const cleaned = text
    .replace(/[\u200C\u200D]/g, '')
    .replace(/॥/g, '.')
    .replace(/।/g, '.');
  const cps = Array.from(cleaned);
  const schwaDeleteFinal = ['hi', 'mr', 'ne', 'gu', 'pa', 'bn'].includes(lang);

  let out = '';
  let doubleNext = false;

  for (let i = 0; i < cps.length; i++) {
    const ch = cps[i];
    const cp = ch.codePointAt(0) ?? 0;

    if (MALAYALAM_CHILLU[cp]) {
      out += MALAYALAM_CHILLU[cp];
      continue;
    }

    const base = indicBlockBase(cp);
    if (base === null) {
      out += ch;
      doubleNext = false;
      continue;
    }

    const off = cp - base;

    // Gurmukhi addak (`ੱ`, +0x71) geminates the next consonant
    if (base === 0x0a00 && off === 0x71) {
      doubleNext = true;
      continue;
    }

    // Gurmukhi tippi (`ੰ`, +0x70) or candrabindu/anusvara (`+0x01`, `+0x02`)
    if (off === 0x01 || off === 0x02 || (base === 0x0a00 && off === 0x70)) {
      // Homorganic nasal (`m` before labial p/b/m, `n` otherwise; word-final nasalization `n`)
      const nextCp = i + 1 < cps.length ? (cps[i + 1].codePointAt(0) ?? 0) : 0;
      const nextBase = indicBlockBase(nextCp);
      const nextOff = nextBase !== null ? nextCp - nextBase : -1;
      if (nextOff >= 0x2a && nextOff <= 0x2e) {
        out += 'm';
      } else if ((lang === 'ml' || lang === 'ta' || lang === 'te' || lang === 'kn' || lang === 'mr') && nextOff === -1) {
        out += 'm'; // Dravidian & Marathi final anusvara `-am` (e.g. `ആമേൻ` uses chillu, `രാജ്യവും` -> `rājyamum`)
      } else {
        out += 'n';
      }
      continue;
    }

    // Visarga (`+0x03`, e.g. Bengali `পিতঃ` -> `pitah`)
    if (off === 0x03) {
      out += base === 0x0b80 ? 'k' : 'h';
      continue;
    }

    // Bengali khanda-ta (`ৎ`, +0x4e)
    if (base === 0x0980 && off === 0x4e) {
      out += 't';
      continue;
    }

    // Digits (`+0x66..0x6f`)
    if (off >= 0x66 && off <= 0x6f) {
      out += String(off - 0x66);
      continue;
    }

    // Gurmukhi `ੲ` (0x72) / `ੳ` (0x73) vowel bearers with following matra
    if (base === 0x0a00 && (off === 0x72 || off === 0x73)) {
      const nextCp = i + 1 < cps.length ? (cps[i + 1].codePointAt(0) ?? 0) : 0;
      if (indicBlockBase(nextCp) === base && INDIC_MATRAS[nextCp - base]) {
        out += INDIC_MATRAS[nextCp - base];
        i++;
      } else {
        out += off === 0x73 ? 'u' : 'e';
      }
      continue;
    }

    // Independent vowel
    if (INDIC_INDEPENDENT_VOWELS[off] !== undefined) {
      out += INDIC_INDEPENDENT_VOWELS[off];
      doubleNext = false;
      continue;
    }

    // Consonant
    if (INDIC_CONSONANTS[off] !== undefined) {
      let cons = INDIC_CONSONANTS[off];
      // Bengali `ব` (+0x2c) & `ভ` (+0x2d), `ব` after virama is `w`/`b`, `ভ` is `bh`; Bengali has no separate `v` (+0x35 unused)
      if (base === 0x0980 && off === 0x38) cons = 'sh'; // Bengali স/শ

      // Check for following nukta (`+0x3c`)
      if (i + 1 < cps.length) {
        const nCp = cps[i + 1].codePointAt(0) ?? 0;
        if (indicBlockBase(nCp) === base && nCp - base === 0x3c) {
          cons = INDIC_NUKTA_OVERRIDES[off] ?? cons;
          i++;
        }
      }

      if (doubleNext && cons) {
        cons = cons[0] + cons;
        doubleNext = false;
      }

      // Inspect following code point for virama (`+0x4d`) or dependent vowel matra
      const afterCp = i + 1 < cps.length ? (cps[i + 1].codePointAt(0) ?? 0) : 0;
      const afterBase = indicBlockBase(afterCp);
      const afterOff = afterBase === base ? afterCp - base : -1;

      // Special `ज` + `ञ` (`ज्ञ` -> `gy` in Hindi/Nepali/Punjabi, `dny` in Marathi, `jn` in South/Bengali)
      if (
        off === 0x1c &&
        afterOff === 0x4d &&
        i + 2 < cps.length &&
        indicBlockBase(cps[i + 2].codePointAt(0) ?? 0) === base &&
        (cps[i + 2].codePointAt(0) ?? 0) - base === 0x1e
      ) {
        cons = lang === 'mr' ? 'dny' : lang === 'hi' || lang === 'ne' ? 'gy' : 'jn';
        i += 2;
        const postJnyaCp = i + 1 < cps.length ? (cps[i + 1].codePointAt(0) ?? 0) : 0;
        const postOff = indicBlockBase(postJnyaCp) === base ? postJnyaCp - base : -1;
        if (postOff === 0x4d) {
          out += cons;
          i++;
        } else if (INDIC_MATRAS[postOff] !== undefined) {
          out += cons + INDIC_MATRAS[postOff];
          i++;
        } else {
          out += cons + 'a';
        }
        continue;
      }

      if (afterOff === 0x4d) {
        // Virama suppresses inherent vowel
        out += cons;
        i++;
      } else if (INDIC_MATRAS[afterOff] !== undefined) {
        out += cons + INDIC_MATRAS[afterOff];
        i++;
      } else {
        // Inherent `a`: drop word-finally in modern Indo-Aryan (`hi`, `mr`, `ne`, `gu`, `pa`, `bn`)
        // unless word is a single consonant or preceded by a virama cluster (e.g. `पवित्र` -> `pavitra`, `स्वर्ग` -> `svarga` / `svarg`)
        const nextIsLetter =
          afterBase !== null &&
          (INDIC_CONSONANTS[afterOff] !== undefined ||
            INDIC_INDEPENDENT_VOWELS[afterOff] !== undefined ||
            afterOff === 0x01 ||
            afterOff === 0x02 ||
            afterOff === 0x03 ||
            afterOff === 0x70 ||
            afterOff === 0x71);

        const prevCp = i > 0 ? (cps[i - 1].codePointAt(0) ?? 0) : 0;
        const prevWasVirama = indicBlockBase(prevCp) === base && prevCp - base === 0x4d;
        const prevWasLetter = indicBlockBase(prevCp) === base;

        if (schwaDeleteFinal && !nextIsLetter && prevWasLetter && !prevWasVirama) {
          out += cons;
        } else {
          out += cons + 'a';
        }
      }
      continue;
    }

    if (INDIC_MATRAS[off] !== undefined) {
      out += INDIC_MATRAS[off];
    }
  }

  return capitalizeLikeSource(cleanSpacing(out), true);
}

// Sinhala (`si` — `U+0D80..U+0DFF`)
const SINHALA_INDEPENDENT_VOWELS: Readonly<Record<number, string>> = {
  0x0d85: 'a',
  0x0d86: 'ā',
  0x0d87: 'ä',
  0x0d88: 'ǟ',
  0x0d89: 'i',
  0x0d8a: 'ī',
  0x0d8b: 'u',
  0x0d8c: 'ū',
  0x0d8d: 'ri',
  0x0d91: 'e',
  0x0d92: 'ē',
  0x0d93: 'ai',
  0x0d94: 'o',
  0x0d95: 'ō',
  0x0d96: 'au',
};

const SINHALA_CONSONANTS: Readonly<Record<number, string>> = {
  0x0d9a: 'k',
  0x0d9b: 'kh',
  0x0d9c: 'g',
  0x0d9d: 'gh',
  0x0d9e: 'ng',
  0x0d9f: 'nga',
  0x0da0: 'ch',
  0x0da1: 'chh',
  0x0da2: 'j',
  0x0da3: 'jh',
  0x0da4: 'ny',
  0x0da5: 'jny',
  0x0da6: 'nj',
  0x0da7: 't',
  0x0da8: 'th',
  0x0da9: 'd',
  0x0daa: 'dh',
  0x0dab: 'n',
  0x0dac: 'nd',
  0x0dad: 't',
  0x0dae: 'th',
  0x0daf: 'd',
  0x0db0: 'dh',
  0x0db1: 'n',
  0x0db3: 'nd',
  0x0db4: 'p',
  0x0db5: 'ph',
  0x0db6: 'b',
  0x0db7: 'bh',
  0x0db8: 'm',
  0x0db9: 'mb',
  0x0dba: 'y',
  0x0dbb: 'r',
  0x0dbd: 'l',
  0x0dc0: 'v',
  0x0dc1: 'sh',
  0x0dc2: 'sh',
  0x0dc3: 's',
  0x0dc4: 'h',
  0x0dc5: 'l',
  0x0dc6: 'f',
};

const SINHALA_MATRAS: Readonly<Record<number, string>> = {
  0x0dcf: 'ā',
  0x0dd0: 'ä',
  0x0dd1: 'ǟ',
  0x0dd2: 'i',
  0x0dd3: 'ī',
  0x0dd4: 'u',
  0x0dd6: 'ū',
  0x0dd8: 'ri',
  0x0dd9: 'e',
  0x0dda: 'ē',
  0x0ddb: 'ai',
  0x0ddc: 'o',
  0x0ddd: 'ō',
  0x0dde: 'au',
  0x0df2: 'rī',
};

function romanizeSinhala(text: string): string {
  const cleaned = text.replace(/[\u200C\u200D]/g, '');
  const cps = Array.from(cleaned);
  let out = '';

  for (let i = 0; i < cps.length; i++) {
    const ch = cps[i];
    const cp = ch.codePointAt(0) ?? 0;

    if (cp === 0x0d82) {
      out += 'ng';
      continue;
    }
    if (cp === 0x0d83) {
      out += 'h';
      continue;
    }
    if (SINHALA_INDEPENDENT_VOWELS[cp] !== undefined) {
      out += SINHALA_INDEPENDENT_VOWELS[cp];
      continue;
    }
    if (SINHALA_CONSONANTS[cp] !== undefined) {
      const cons = SINHALA_CONSONANTS[cp];
      const nextCp = i + 1 < cps.length ? (cps[i + 1].codePointAt(0) ?? 0) : 0;
      if (nextCp === 0x0dca) {
        // Al-lakuna (virama)
        out += cons;
        i++;
      } else if (SINHALA_MATRAS[nextCp] !== undefined) {
        out += cons + SINHALA_MATRAS[nextCp];
        i++;
      } else {
        out += cons + 'a';
      }
      continue;
    }
    if (SINHALA_MATRAS[cp] !== undefined) {
      out += SINHALA_MATRAS[cp];
      continue;
    }
    out += ch;
  }

  return capitalizeLikeSource(cleanSpacing(out), true);
}

// ---------------------------------------------------------------------------
// 9. Deterministic Fallbacks for `ar`/`fa`/`ur`, `zh`, `ja`, `th`, `my`
//    (used when arbitrary non-curated strings are passed to `getSpeakingGuideLine`)
// ---------------------------------------------------------------------------

const ARABIC_CHAR_FALLBACK: Readonly<Record<string, string>> = {
  ا: 'ā',
  أ: 'a',
  إ: 'i',
  آ: 'ā',
  ٱ: 'a',
  ب: 'b',
  پ: 'p',
  ت: 't',
  ة: 'ah',
  ۀ: '-ye',
  ٹ: 'ṭ',
  ث: 'th',
  ج: 'j',
  چ: 'ch',
  ح: 'ḥ',
  خ: 'kh',
  د: 'd',
  ڈ: 'ḍ',
  ذ: 'dh',
  ر: 'r',
  ڑ: 'ṛ',
  ز: 'z',
  ژ: 'zh',
  س: 's',
  ش: 'sh',
  ص: 'ṣ',
  ض: 'ḍ',
  ط: 'ṭ',
  ظ: 'ẓ',
  ع: '‘',
  غ: 'gh',
  ف: 'f',
  ق: 'q',
  ك: 'k',
  ک: 'k',
  گ: 'g',
  ل: 'l',
  م: 'm',
  ن: 'n',
  ں: 'n',
  ه: 'h',
  ہ: 'h',
  ھ: 'h',
  و: 'ū',
  ؤ: 'u’',
  ي: 'ī',
  ى: 'ā',
  ی: 'ī',
  ے: 'e',
  ئ: '’i',
  ء: '’',
  'َ': 'a',
  'ِ': 'i',
  'ُ': 'u',
  'ً': 'an',
  'ٍ': 'in',
  'ٌ': 'un',
  '،': ',',
  '؛': ';',
  '؟': '?',
  '۔': '.',
};

function romanizePersoArabicFallback(text: string): string {
  const cleaned = text.replace(/[\u200C\u200D\u0640\u0651\u0652]/g, '');
  let out = '';
  for (const ch of cleaned) {
    out += ARABIC_CHAR_FALLBACK[ch] ?? ch;
  }
  return capitalizeLikeSource(cleanSpacing(out), true);
}

const CJK_PINYIN_FALLBACK: Readonly<Record<string, string>> = {
  我: 'wǒ',
  们: 'men',
  們: 'men',
  的: 'de',
  天: 'tiān',
  父: 'fù',
  愿: 'yuàn',
  願: 'yuàn',
  你: 'nǐ',
  祢: 'nǐ',
  禰: 'nǐ',
  名: 'míng',
  受: 'shòu',
  显: 'xiǎn',
  顯: 'xiǎn',
  扬: 'yáng',
  揚: 'yáng',
  国: 'guó',
  國: 'guó',
  来: 'lái',
  來: 'lái',
  临: 'lín',
  臨: 'lín',
  旨: 'zhǐ',
  意: 'yì',
  奉: 'fèng',
  行: 'xíng',
  在: 'zài',
  人: 'rén',
  间: 'jiān',
  間: 'jiān',
  如: 'rú',
  同: 'tóng',
  上: 'shàng',
  求: 'qiú',
  今: 'jīn',
  赏: 'shǎng',
  賞: 'shǎng',
  给: 'gěi',
  給: 'gěi',
  日: 'rì',
  用: 'yòng',
  食: 'shí',
  粮: 'liáng',
  糧: 'liáng',
  宽: 'kuān',
  寬: 'kuān',
  恕: 'shù',
  罪: 'zuì',
  过: 'guò',
  過: 'guò',
  别: 'bié',
  別: 'bié',
  一: 'yī',
  样: 'yàng',
  樣: 'yàng',
  不: 'bù',
  要: 'yào',
  让: 'ràng',
  讓: 'ràng',
  陷: 'xiàn',
  于: 'yú',
  於: 'yú',
  诱: 'yòu',
  誘: 'yòu',
  惑: 'huò',
  但: 'dàn',
  救: 'jiù',
  免: 'miǎn',
  凶: 'xiōng',
  恶: 'è',
  惡: 'è',
  阿: 'ā',
};

const CJK_PUNCT_MAP: Readonly<Record<string, string>> = {
  '，': ', ',
  '；': '; ',
  '。': '. ',
  '、': ', ',
  '！': '! ',
  '？': '? ',
  '：': ': ',
};

function romanizeChineseFallback(text: string): string {
  const parts: string[] = [];
  for (const ch of text) {
    if (CJK_PUNCT_MAP[ch]) {
      parts.push(CJK_PUNCT_MAP[ch]);
    } else if (CJK_PINYIN_FALLBACK[ch]) {
      const prev = parts[parts.length - 1] ?? '';
      if (prev && !/\s$/.test(prev)) parts.push(' ');
      parts.push(CJK_PINYIN_FALLBACK[ch]);
    } else {
      parts.push(ch);
    }
  }
  return capitalizeLikeSource(cleanSpacing(parts.join('')), true);
}

const KANA_MAP: Readonly<Record<string, string>> = {
  あ: 'a',
  い: 'i',
  う: 'u',
  え: 'e',
  お: 'o',
  か: 'ka',
  き: 'ki',
  く: 'ku',
  け: 'ke',
  こ: 'ko',
  が: 'ga',
  ぎ: 'gi',
  ぐ: 'gu',
  げ: 'ge',
  ご: 'go',
  さ: 'sa',
  し: 'shi',
  す: 'su',
  せ: 'se',
  そ: 'so',
  ざ: 'za',
  じ: 'ji',
  ず: 'zu',
  ぜ: 'ze',
  ぞ: 'zo',
  た: 'ta',
  ち: 'chi',
  つ: 'tsu',
  て: 'te',
  と: 'to',
  だ: 'da',
  ぢ: 'ji',
  づ: 'zu',
  で: 'de',
  ど: 'do',
  な: 'na',
  に: 'ni',
  ぬ: 'nu',
  ね: 'ne',
  の: 'no',
  は: 'ha',
  ひ: 'hi',
  ふ: 'fu',
  へ: 'he',
  ほ: 'ho',
  ば: 'ba',
  び: 'bi',
  ぶ: 'bu',
  べ: 'be',
  ぼ: 'bo',
  ぱ: 'pa',
  ぴ: 'pi',
  ぷ: 'pu',
  ぺ: 'pe',
  ぽ: 'po',
  ま: 'ma',
  み: 'mi',
  む: 'mu',
  め: 'me',
  も: 'mo',
  や: 'ya',
  ゆ: 'yu',
  よ: 'yo',
  ら: 'ra',
  り: 'ri',
  る: 'ru',
  れ: 're',
  ろ: 'ro',
  わ: 'wa',
  ゐ: 'wi',
  ゑ: 'we',
  を: 'o',
  ん: 'n',
};

const KANA_YOON: Readonly<Record<string, string>> = {
  きゃ: 'kya',
  きゅ: 'kyu',
  きょ: 'kyo',
  ぎゃ: 'gya',
  ぎゅ: 'gyu',
  ぎょ: 'gyo',
  しゃ: 'sha',
  しゅ: 'shu',
  しょ: 'sho',
  じゃ: 'ja',
  じゅ: 'ju',
  じょ: 'jo',
  ちゃ: 'cha',
  ちゅ: 'chu',
  ちょ: 'cho',
  にゃ: 'nya',
  にゅ: 'nyu',
  にょ: 'nyo',
  ひゃ: 'hya',
  ひゅ: 'hyu',
  ひょ: 'hyo',
  びゃ: 'bya',
  びゅ: 'byu',
  びょ: 'byo',
  ぴゃ: 'pya',
  ぴゅ: 'pyu',
  ぴょ: 'pyo',
  みゃ: 'mya',
  みゅ: 'myu',
  みょ: 'myo',
  りゃ: 'rya',
  りゅ: 'ryu',
  りょ: 'ryo',
};

const JA_KANJI_FALLBACK: Readonly<Record<string, string>> = {
  今日: 'kyō',
  誘惑: 'yūwaku',
  日: 'hi',
  天: 'ten',
  父: 'chichi',
  名: 'na',
  聖: 'sei',
  国: 'kuni',
  来: 'ki',
  行: 'okona',
  地: 'chi',
  糧: 'kate',
  与: 'ata',
  罪: 'tsumi',
  人: 'hito',
  悪: 'aku',
  救: 'suku',
};

function katakanaToHiragana(s: string): string {
  return Array.from(s)
    .map((ch) => {
      const cp = ch.codePointAt(0) ?? 0;
      return cp >= 0x30a1 && cp <= 0x30f6 ? String.fromCodePoint(cp - 0x60) : ch;
    })
    .join('');
}

function romanizeJapaneseFallback(text: string): string {
  let pre = text;
  for (const [k, v] of Object.entries(JA_KANJI_FALLBACK)) {
    pre = pre.split(k).join(` ${v} `);
  }
  const hira = Array.from(katakanaToHiragana(pre));
  let out = '';
  let geminate = false;

  for (let i = 0; i < hira.length; i++) {
    const ch = hira[i];
    if (CJK_PUNCT_MAP[ch]) {
      out += CJK_PUNCT_MAP[ch];
      continue;
    }
    if (ch === 'っ') {
      geminate = true;
      continue;
    }
    if (ch === 'ー') {
      if (out.endsWith('a')) out = out.slice(0, -1) + 'ā';
      else if (out.endsWith('i')) out = out.slice(0, -1) + 'ī';
      else if (out.endsWith('u')) out = out.slice(0, -1) + 'ū';
      else if (out.endsWith('e')) out = out.slice(0, -1) + 'ē';
      else if (out.endsWith('o')) out = out.slice(0, -1) + 'ō';
      continue;
    }
    const pair = i + 1 < hira.length ? ch + hira[i + 1] : '';
    if (pair && KANA_YOON[pair]) {
      const syl = KANA_YOON[pair];
      out += geminate ? syl[0] + syl : syl;
      geminate = false;
      i++;
      continue;
    }
    const syl = KANA_MAP[ch];
    if (syl !== undefined) {
      out += geminate && syl ? syl[0] + syl : syl;
      geminate = false;
    } else {
      out += ch;
      geminate = false;
    }
  }

  return capitalizeLikeSource(cleanSpacing(out), true);
}

const THAI_CONSONANTS: Readonly<Record<string, string>> = {
  ก: 'k',
  ข: 'kh',
  ฃ: 'kh',
  ค: 'kh',
  ฅ: 'kh',
  ฆ: 'kh',
  ง: 'ng',
  จ: 'ch',
  ฉ: 'ch',
  ช: 'ch',
  ซ: 's',
  ฌ: 'ch',
  ญ: 'y',
  ฎ: 'd',
  ฏ: 't',
  ฐ: 'th',
  ฑ: 'th',
  ฒ: 'th',
  ณ: 'n',
  ด: 'd',
  ต: 't',
  ถ: 'th',
  ท: 'th',
  ธ: 'th',
  น: 'n',
  บ: 'b',
  ป: 'p',
  ผ: 'ph',
  ฝ: 'f',
  พ: 'ph',
  ฟ: 'f',
  ภ: 'ph',
  ม: 'm',
  ย: 'y',
  ร: 'r',
  ฤ: 'ri',
  ล: 'l',
  ว: 'w',
  ศ: 's',
  ษ: 's',
  ส: 's',
  ห: 'h',
  ฬ: 'l',
  อ: '',
  ฮ: 'h',
};

const THAI_PREPOSED_VOWELS: Readonly<Record<string, string>> = {
  เ: 'ē',
  แ: 'ae',
  โ: 'ō',
  ใ: 'ai',
  ไ: 'ai',
};

const THAI_POST_VOWELS: Readonly<Record<string, string>> = {
  ะ: 'a',
  'ั': 'a',
  า: 'ā',
  ำ: 'am',
  'ิ': 'i',
  'ี': 'ī',
  'ึ': 'ue',
  'ื': 'ue',
  'ุ': 'u',
  'ู': 'ū',
  '็': 'o',
  ๆ: '',
};

function romanizeThaiFallback(text: string): string {
  const chars = Array.from(text);
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    // Tone marks (`่ ้ ๊ ๋`) and thanthakhat (`์` silent killer)
    if ('่้๊๋'.includes(ch)) continue;
    if (ch === '์') continue;
    if (i + 1 < chars.length && chars[i + 1] === '์') {
      i++;
      continue;
    }
    if (THAI_PREPOSED_VOWELS[ch] !== undefined && i + 1 < chars.length && THAI_CONSONANTS[chars[i + 1]] !== undefined) {
      out += THAI_CONSONANTS[chars[i + 1]] + THAI_PREPOSED_VOWELS[ch];
      i++;
      continue;
    }
    if (THAI_CONSONANTS[ch] !== undefined) {
      const next = i + 1 < chars.length ? chars[i + 1] : '';
      const hasPost = THAI_POST_VOWELS[next] !== undefined;
      out += THAI_CONSONANTS[ch] + (hasPost ? '' : 'a');
      continue;
    }
    if (THAI_POST_VOWELS[ch] !== undefined) {
      out += THAI_POST_VOWELS[ch];
      continue;
    }
    out += ch;
  }
  return capitalizeLikeSource(cleanSpacing(out), true);
}

const MYANMAR_CONSONANTS: Readonly<Record<string, string>> = {
  က: 'k',
  ခ: 'hk',
  ဂ: 'g',
  ဃ: 'gh',
  င: 'ng',
  စ: 's',
  ဆ: 'hs',
  ဇ: 'z',
  ဈ: 'z',
  ဉ: 'ny',
  ည: 'ny',
  ဋ: 't',
  ဌ: 'ht',
  ဍ: 'd',
  ဎ: 'dh',
  ဏ: 'n',
  တ: 't',
  ထ: 'ht',
  ဒ: 'd',
  ဓ: 'dh',
  န: 'n',
  ပ: 'p',
  ဖ: 'hp',
  ဗ: 'b',
  ဘ: 'bh',
  မ: 'm',
  ယ: 'y',
  ရ: 'y',
  လ: 'l',
  ဝ: 'w',
  သ: 'th',
  ဟ: 'h',
  ဠ: 'l',
  အ: '',
};

const MYANMAR_MARKS: Readonly<Record<string, string>> = {
  'ါ': 'ā',
  'ာ': 'ā',
  'ိ': 'i',
  'ီ': 'ī',
  'ု': 'u',
  'ူ': 'ū',
  'ေ': 'ē',
  'ဲ': 'ai',
  'ံ': 'n',
  '့': '',
  'း': '',
  'ျ': 'y',
  'ြ': 'y',
  'ွ': 'w',
  'ှ': 'h',
  '၌': 'hnai',
  '၏': 'i',
  '၍': 'ywē',
  '၎': 'la-gaung',
  '၊': ',',
  '။': '.',
};

function romanizeBurmeseFallback(text: string): string {
  const chars = Array.from(text);
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === '\u103A' || ch === '\u1039') continue; // asat / virama
    if (MYANMAR_CONSONANTS[ch] !== undefined) {
      const next = i + 1 < chars.length ? chars[i + 1] : '';
      if (next === '\u103A') {
        out += MYANMAR_CONSONANTS[ch];
        i++;
      } else if (MYANMAR_MARKS[next] !== undefined && 'ါာိီုူေဲ'.includes(next)) {
        out += MYANMAR_CONSONANTS[ch] + MYANMAR_MARKS[next];
        i++;
      } else {
        out += MYANMAR_CONSONANTS[ch] + 'a';
      }
      continue;
    }
    if (MYANMAR_MARKS[ch] !== undefined) {
      out += MYANMAR_MARKS[ch];
      continue;
    }
    out += ch;
  }
  return capitalizeLikeSource(cleanSpacing(out), true);
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

const CYRILLIC_IDS = new Set(['ru', 'uk', 'bg', 'sr', 'mk', 'be', 'mn', 'kk']);
const INDIC_IDS = new Set(['hi', 'mr', 'ne', 'bn', 'pa', 'gu', 'ta', 'te', 'kn', 'ml']);

/**
 * Returns a deterministic Latin phonetic reading-aloud guide for `text` in
 * `langId` (accepts either a `PrayerText.id` like `'zh-Hans'` / `'el'` or a
 * BCP 47 tag like `'zh-CN'` / `'el-GR'`), or `null` when `text` is already
 * written in the Latin alphabet.
 */
export function getSpeakingGuideLine(text: string, langId: string): string | null {
  const trimmed = text.trim();
  if (!trimmed || !hasNonLatinScript(trimmed)) return null;

  const rawId = langId.trim();
  const baseLang = rawId.toLowerCase().replace('_', '-').split('-')[0];
  const canonicalId =
    rawId === 'zh-Hans' || rawId === 'zh-Hant'
      ? rawId
      : rawId.toLowerCase() === 'zh-tw' || rawId.toLowerCase() === 'zh-hk'
        ? 'zh-Hant'
        : baseLang === 'zh'
          ? 'zh-Hans'
          : baseLang;

  // 1. Check curated line table first (exact liturgical vowelization / pinyin / romaji / phonetics)
  const key = normalizeLookupKey(trimmed);
  const curatedTable = CURATED_LINES[canonicalId];
  if (curatedTable && curatedTable[key]) {
    return curatedTable[key];
  }
  if (canonicalId.startsWith('zh')) {
    const otherZh = canonicalId === 'zh-Hans' ? CURATED_LINES['zh-Hant'] : CURATED_LINES['zh-Hans'];
    if (otherZh && otherZh[key]) return otherZh[key];
  }

  // 2. Deterministic Unicode script romanizers
  if (CYRILLIC_IDS.has(canonicalId) || /\p{Script=Cyrillic}/u.test(trimmed)) {
    return romanizeCyrillic(trimmed, CYRILLIC_IDS.has(canonicalId) ? canonicalId : 'ru');
  }
  if (canonicalId === 'el' || /\p{Script=Greek}/u.test(trimmed)) {
    return romanizeGreek(trimmed);
  }
  if (canonicalId === 'he' || /\p{Script=Hebrew}/u.test(trimmed)) {
    return romanizeHebrew(trimmed);
  }
  if (canonicalId === 'ko' || /\p{Script=Hangul}/u.test(trimmed)) {
    return romanizeKorean(trimmed);
  }
  if (canonicalId === 'am' || /\p{Script=Ethiopic}/u.test(trimmed)) {
    return romanizeAmharic(trimmed);
  }
  if (canonicalId === 'hy' || /\p{Script=Armenian}/u.test(trimmed)) {
    return romanizeArmenian(trimmed);
  }
  if (canonicalId === 'ka' || /\p{Script=Georgian}/u.test(trimmed)) {
    return romanizeGeorgian(trimmed);
  }
  if (canonicalId === 'si' || /\p{Script=Sinhala}/u.test(trimmed)) {
    return romanizeSinhala(trimmed);
  }
  if (INDIC_IDS.has(canonicalId)) {
    return romanizeIndic(trimmed, canonicalId);
  }
  if (
    /[\u0900-\u0D7F]/u.test(trimmed)
  ) {
    return romanizeIndic(trimmed, 'hi');
  }
  if (canonicalId === 'ar' || canonicalId === 'fa' || canonicalId === 'ur' || /\p{Script=Arabic}/u.test(trimmed)) {
    return romanizePersoArabicFallback(trimmed);
  }
  if (canonicalId === 'ja' || /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(trimmed)) {
    return romanizeJapaneseFallback(trimmed);
  }
  if (canonicalId.startsWith('zh') || /\p{Script=Han}/u.test(trimmed)) {
    return romanizeChineseFallback(trimmed);
  }
  if (canonicalId === 'th' || /\p{Script=Thai}/u.test(trimmed)) {
    return romanizeThaiFallback(trimmed);
  }
  if (canonicalId === 'my' || /\p{Script=Myanmar}/u.test(trimmed)) {
    return romanizeBurmeseFallback(trimmed);
  }

  return null;
}
