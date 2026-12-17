// City names in Hebrew, for headings on the Hebrew pages (the data has English + Chinese only).
// The English and Chinese names stay next to them: they are what you search, copy and see on signs.
export const HE_CITY: Record<string, string> = {
  bj: 'בייג׳ינג', sh: 'שנגחאי', gz: 'גואנגג׳ואו', gl: 'גווילין', ys: 'יאנגשואו', ckg: 'צ׳ונגצ׳ינג', zjj: 'ג׳אנגג׳יאג׳יה',
};

/** The city's name for headings and text in the page language: Hebrew on Hebrew pages, English otherwise. */
export const cityName = (id: string, en: string, lang: string) => (lang === 'he' && HE_CITY[id]) || en;

/** Inside Hebrew sentences, a city on its own is written in Hebrew ("3 לילות ב־Chongqing" → "ב־צ׳ונגצ׳ינג").
 *  Names that are part of a longer English name stay as they are: Beijing Road, Guilin West, Shanghai Tower,
 *  Universal Studios Beijing, Visiting Beijing Parks. */
const EN_HE: Record<string, string> = { Beijing: HE_CITY.bj, Shanghai: HE_CITY.sh, Guangzhou: HE_CITY.gz, Guilin: HE_CITY.gl, Yangshuo: HE_CITY.ys, Chongqing: HE_CITY.ckg, Zhangjiajie: HE_CITY.zjj };
/** A Hebrew prefix letter joins a Hebrew city name without the hyphen: ב־שנגחאי → בשנגחאי */
const HE_PREFIX = /(^|[\s(״"])([ובלמהכש]{1,3})־(?=[\u2066-\u2068]?(בייג׳ינג|שנגחאי|גואנגג׳ואו|גווילין|יאנגשואו|צ׳ונגצ׳ינג|ג׳אנגג׳יאג׳יה))/g;
export const heJoin = (s: string) => s.replace(HE_PREFIX, '$1$2');
export const heCities = (s: string) =>
  s.replace(/(?<![A-Za-z][’'.]?\s)(?<![A-Za-z])(?:(?<=(?:^|[\s(״"])([ובלמהכש]{1,3})־))?\b(Beijing|Shanghai|Guangzhou|Guilin|Yangshuo|Chongqing|Zhangjiajie)\b(?![’']?s?\s?[A-Z0-9])(?!\w)/g, (_m, _p, c: string) => EN_HE[c])
    // a Hebrew prefix joins the Hebrew name without the hyphen: ב־Chongqing → בצ׳ונגצ׳ינג
    .replace(/\bTel Aviv\b/g, 'תל אביב')
    .replace(HE_PREFIX, '$1$2');

// Where Alex's family has been (15.12.2026, from her questionnaire): Shanghai is home, every place on its page is one they visited. The other cities are planned in depth for future trips.
export const LIVED = new Set(['sh']);

// Weather line before the page script fills in the trip's month (or today's): the build month's averages from climate.json,
// not a fixed month (Alex, 17.12: the site is for every season, not only August). The site is rebuilt daily.
import climate from '../data/climate.json';
const MONTHS: Record<string, string[]> = {
  he: ['בינואר', 'בפברואר', 'במרץ', 'באפריל', 'במאי', 'ביוני', 'ביולי', 'באוגוסט', 'בספטמבר', 'באוקטובר', 'בנובמבר', 'בדצמבר'],
  en: ['in January', 'in February', 'in March', 'in April', 'in May', 'in June', 'in July', 'in August', 'in September', 'in October', 'in November', 'in December'],
};
export function monthWx(id: string, lang: string): { month: string; temp: string } | null {
  const m = new Date().getMonth(), c = (climate as any)[id]?.[m];
  return c ? { month: MONTHS[lang === 'he' ? 'he' : 'en'][m], temp: `${c[0]}–${c[1]}°` } : null;
}
