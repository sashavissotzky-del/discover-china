import { heJoin } from '../lib/cities';
// What to book and by when, worked out from the chosen route, trip length and landing date.
// Rules taken from the dashboard's booking list (Nov 2026), made neutral for any visitor.
// Status and notes are kept in this browser (localStorage "dc-book").

export type Cat = 'fl' | 'ht' | 'tr' | 'mv' | 'tk' | 'pr';
// k = what the date means: rec = recommended to book by · open = sales open on · chk = check on · by = sort out by
export type Kind = 'rec' | 'open' | 'chk' | 'by';
export type Item = { id: string; cat: Cat; city?: string; t: string; due: number; dn: string; on?: number; end?: number; k?: Kind; u?: string; opt?: boolean; a?: string; b?: string };
const kindOf = (x: Item): Kind => {
  if (x.opt) return 'rec';   // optional (e.g. the parade on a weekday): never 'late'
  if (x.id === 'tk_zfp' || x.id === 'tk_gdp') return 'chk';
  if (['tk_gw', 'tk_tm'].includes(x.id) || x.cat === 'fl' || x.cat === 'ht') return 'rec';
  if (['tk_ubj', 'tk_dis', 'tk_ylr'].includes(x.id)) return 'rec';
  if (['tk_prc', 'tk_ct', 'tk_2r4l', 'tk_ckgn', 'tk_wl', 'tk_yug'].includes(x.id)) return 'by';
  if (x.cat === 'tr' || x.cat === 'tk') return 'open';
  if (x.cat === 'mv') return /Li River|שיט/.test(x.t) ? 'rec' : 'by';
  return 'by';
};
// s: 0 not started, 1 in progress, 2 booked · note · h: booked hotel name
// When an item is marked (s 1 or 2) we keep what it was marked for: w = its dates then, r = the route, t = its title.
// If the plan later moves those dates or drops the item, the bookings list asks to check it instead of carrying the ✓ over.
// conf: confirmation number · fc: free cancellation until (YYYY-MM-DD) · sup: where it was booked (supplier or hotel) · tm: time (HH:MM, e.g. the train's departure) — all typed by the visitor (sup/tm added 17.12)
// Trip.com flight pages, by city: [name in the address, city code]. Only the route page opens reliably, also in the Trip.com app
// (the general /flights/ page and search links opened the app's hotel tab, Alex 18.12). Yangshuo flies from Guilin.
export const TC_CITY: Record<string, [string, string]> = { bj: ['beijing', 'bjs'], sh: ['shanghai', 'sha'], gz: ['guangzhou', 'can'], gl: ['guilin', 'kwl'], ys: ['guilin', 'kwl'], ckg: ['chongqing', 'ckg'], zjj: ['zhangjiajie', 'dyg'] };
// Home airports for the international flight (the holidays "home" choice); other homes get Google Flights only
export const TC_HOME: Record<string, [string, string]> = { il: ['tel-aviv', 'tlv'] };
export const tcFlight = (a?: [string, string], b?: [string, string]) => (a && b ? `https://www.trip.com/flights/${a[0]}-to-${b[0]}/airfares-${a[1]}-${b[1]}/` : undefined);
export type BookState = Record<string, { s?: 0 | 1 | 2; note?: string; h?: string; w?: string; r?: string; t?: string; conf?: string; fc?: string; sup?: string; tm?: string }>;
/** The dates an item stands for (empty for items with no date, e.g. the visa) */
export const itemWhen = (x: Item) => (x.on == null ? '' : `${x.on}-${x.end ?? ''}`);

// Which booking item a hotel card belongs to. In Zhangjiajie the town hotel near Tianmen is a separate booking.
export const hotelBookId = (city: string, name: string) => (city === 'zjj' && /^JI Hotel Tianmen/.test(name) ? 'ht_zjjc' : 'ht_' + city);

type Leg = { from: string; to: string; m: string };
export type BookInput = {
  lang: 'he' | 'en';
  start: number; // landing day (UTC ms)
  stops: [string, number][]; // [city, nights]
  legs: Leg[]; // domestic legs in order, recommended mode
  cityName: Record<string, string>;
  dayStops: Record<string, string[][]>; // city -> regular days -> stop names (incl. day title)
};

const DAY = 86400000;
const add = (t: number, n: number) => t + n * DAY;
const fd = (t: number) => { const d = new Date(t); return `${d.getUTCDate()}.${d.getUTCMonth() + 1}`; };
// date range kept left-to-right inside Hebrew text (Unicode isolate), so 10.1–13.1 is not shown reversed
const rng = (a: number, b: number) => `\u2066(${fd(a)}\u2060–\u2060${fd(b)})\u2069`;

// Where to book each ticket: the official site when there is one in English, otherwise the attraction's Trip.com page (checked 3.12.2026)
const LINKS: Record<string, string> = {
  "tk_fc": "https://intl.dpm.org.cn/index.html?l=en",
  "tk_sp": "https://www.bjgyol.com.cn",
  "tk_toh": "https://www.bjgyol.com.cn",
  "tk_gw": "https://en.mutianyugreatwall.com/reservation-center/tickets",
  "tk_sht": "https://www.trip.com/travel-guide/attraction/shanghai/shanghai-tower-24591219",
  "tk_cw": "https://www.trip.com/travel-guide/attraction/chongqing/yangtze-river-cableway-91483",
  "tk_zfp": "https://www.trip.com/travel-guide/attraction/zhangjiajie/zhangjiajie-national-forest-park-10559092",
  "tk_gb": "https://www.trip.com/travel-guide/attraction/cili/zhangjiajie-grand-canyon-22544507",
  "tk_tm": "https://www.trip.com/travel-guide/attraction/zhangjiajie/tianmen-mountain-national-forest-park-10558650",
  "tk_ylr": "https://www.trip.com/travel-guide/attraction/yangshuo/yulong-river-bamboo-rafting-10758988",
  "tk_prc": "https://www.trip.com/travel-guide/attraction/guangzhou/pearl-river-night-cruise-tianzi-pier-10758762",
  "tk_ct": "https://www.trip.com/travel-guide/attraction/guangzhou/canton-tower-90706",
  "tk_2r4l": "https://www.trip.com/travel-guide/attraction/guilin/two-rivers-and-four-lakes-scenic-area-76822",
  "tk_ckgn": "https://www.trip.com/travel-guide/attraction/chongqing/chaotianmen-two-rivers-night-cruise-69571118",
  "tk_wl": "https://www.trip.com/travel-guide/attraction/chongqing/three-natural-bridges-82315",
  "tk_yug": "https://www.trip.com/travel-guide/attraction/shanghai/yu-garden-75615",
  "tk_ubj": "https://www.universalbeijingresort.com/en/tickets-offers",
  "tk_dis": "https://www.shanghaidisneyresort.com/en/"
};

export function bookItems(I: BookInput): Item[] {
  const he = I.lang === 'he';
  const L = (h: string, e: string) => (he ? heJoin(h) : e);
  const night = (n: number) => (n === 1 ? L('לילה', 'night') : L('לילות', 'nights'));
  const it: Item[] = [];
  const push = (x: Item) => it.push(x);
  // City names are Latin; isolate them so Hebrew text around them keeps its order.
  const N: Record<string, string> = Object.fromEntries(Object.entries(I.cityName).map(([k, v]) => [k, `\u2068${v}\u2069`]));
  const total = I.stops.reduce((a, [, n]) => a + n, 0);
  const end = add(I.start, total);

  // Arrival day of each city, and the date of a day whose stops match a pattern
  const arr: Record<string, number> = {};
  const nights: Record<string, number> = {};
  let off = 0;
  I.stops.forEach(([c, n]) => { arr[c] = add(I.start, off); nights[c] = n; off += n; });
  const dayOf = (c: string, re: RegExp): number | null => {
    if (!(c in arr)) return null;
    const days = (I.dayStops[c] || []).slice(0, nights[c]);
    const k = days.findIndex((names) => names.some((n) => re.test(n)));
    return k >= 0 ? add(arr[c], k) : null;
  };
  const first = I.stops[0][0], last = I.stops[I.stops.length - 1][0];
  // Flights search for the landing city and date; Google fills in where you fly from
  const AIR: Record<string, string> = { bj: 'PEK', sh: 'PVG', gz: 'CAN', gl: 'KWL', ckg: 'CKG', zjj: 'DYG', ys: 'KWL' };
  const gflights = (c: string, t: number) => `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights to ${AIR[c] || c} on ${new Date(t).toISOString().slice(0, 10)}`)}`;

  push({ id: 'fl_intl', cat: 'fl', t: L(`טיסות בינלאומיות: נחיתה ב־${N[first]} (${fd(I.start)}), חזרה מ־${N[last]} (${fd(end)})`, `International flights: into ${N[first]} (${fd(I.start)}), home from ${N[last]} (${fd(end)})`),
    due: add(I.start, -150), dn: L('מומלץ כ־5 חודשים לפני. כרטיס multi-city (נוחתים בעיר אחת וטסים מאחרת)', 'Best about 5 months ahead. A multi-city ticket (in to one city, home from another)'), on: I.start, a: first, b: last, u: gflights(first, I.start) });
  push({ id: 'visa', cat: 'pr', t: L('ויזה לסין לכל הנוסעים לפי הדרכון של כל אחד, ודרכון בתוקף 6 חודשים לפחות', 'China visa for every traveller (check what your passport needs), and a passport valid for at least 6 months'),
    due: add(I.start, -75), dn: L('כ־2–3 חודשים לפני', 'About 2–3 months ahead') });

  I.stops.forEach(([c, n], j) => {
    const a = arr[c];
    const tm = c === 'zjj' ? dayOf('zjj', /Tianmen/) : null;
    if (tm && n > 1) {
      // Zhangjiajie: first hotel near the park (Wulingyuan), second in town for the Tianmen day
      const nw = Math.round((tm - a) / DAY);
      push({ id: 'ht_zjj', cat: 'ht', city: c, t: L(`מלון 1 ב־${N.zjj}: ב־Wulingyuan 武陵源, ליד הפארק · ${nw} ${night(nw)} ${rng(a, add(a, nw))}`, `Hotel 1 in Zhangjiajie: Wulingyuan 武陵源, near the park · ${nw} ${night(nw)} ${rng(a, add(a, nw))}`),
        due: add(I.start, -150), dn: L('כבר עכשיו, עם ביטול חינם', 'Now, with free cancellation'), on: a, end: add(a, nw) });
      if (n - nw > 0) push({ id: 'ht_zjjc', cat: 'ht', city: c, t: L(`מלון 2 ב־${N.zjj}: בעיר 张家界市区, ליד תחנת Zhangjiajie West · ${n - nw} ${night(n - nw)} ${rng(add(a, nw), add(a, n))}`, `Hotel 2 in Zhangjiajie: in town 张家界市区, near Zhangjiajie West station · ${n - nw} ${night(n - nw)} ${rng(add(a, nw), add(a, n))}`),
        due: add(I.start, -150), dn: L('ללילה של Tianmen', 'For the Tianmen night'), on: add(a, nw), end: add(a, n) });
    } else {
      push({ id: 'ht_' + c, cat: 'ht', city: c, t: L(`מלון ב־${N[c]} · ${n} ${night(n)} ${rng(a, add(a, n))}`, `Hotel in ${N[c]} · ${n} ${night(n)} ${rng(a, add(a, n))}`),
        due: add(I.start, -150), dn: L('כבר עכשיו, עם ביטול חינם', 'Now, with free cancellation'), on: a, end: add(a, n) });
    }
    if (j > 0) {
      const lg = I.legs[j - 1];
      const nm = he ? `${N[lg.from]} ← ${N[lg.to]}` : `${N[lg.from]} → ${N[lg.to]}`;
      const id = `lg_${lg.from}_${lg.to}`;
      if (lg.m === 'train') push({ id, cat: 'tr', city: c, t: L(`רכבת ${nm} · ${fd(a)}`, `Train ${nm} · ${fd(a)}`), due: add(a, -14), dn: L(`המכירה צפויה להיפתח ב־${fd(add(a, -14))} (חלון של 15 ימים כולל יום הנסיעה) ב־12306 או Trip.com`, `Sales expected to open ${fd(add(a, -14))} (a 15-day window including the travel day) on 12306 or Trip.com`), on: a });
      else if (lg.m === 'flight') push({ id, cat: 'fl', city: c, t: L(`טיסת פנים ${nm} · ${fd(a)}`, `Domestic flight ${nm} · ${fd(a)}`), due: add(a, -60), dn: L('מומלץ חודשיים לפני', 'Best about two months ahead'), on: a, u: tcFlight(TC_CITY[lg.from], TC_CITY[lg.to]) });
      else if (lg.m === 'boat') push({ id, cat: 'mv', city: c, t: L(`שיט Li River ${nm} · ${fd(a)}`, `Li River cruise ${nm} · ${fd(a)}`), due: add(a, -14), dn: L('להזמין מראש. לבדוק תחזית 3 ימים לפני (עונת גשמים)', 'Book ahead. Check the forecast 3 days before (rainy season)'), on: a });
      else push({ id, cat: 'mv', city: c, t: L(`הסעה ${nm} · ${fd(a)}`, `Transfer ${nm} · ${fd(a)}`), due: add(a, -3), dn: L('נהג או מונית, כמה ימים לפני', 'Driver or taxi, a few days before'), on: a });
    }
  });

  const tk = (id: string, c: string, re: RegExp, he_: string, en_: string, days: number, dnHe: string, dnEn: string) => {
    const d = dayOf(c, re);
    if (d) push({ id, cat: 'tk', city: c, t: L(`${he_} · ${fd(d)}`, `${en_} · ${fd(d)}`), due: add(d, -days), dn: L(dnHe.replace('{open}', fd(add(d, -days))), dnEn.replace('{open}', fd(add(d, -days)))), on: d });
  };
  tk('tk_fc', 'bj', /Forbidden/, 'העיר האסורה', 'Forbidden City', 7, 'נפתח ב־{open} ב־20:00 שעון בייג׳ינג. נגמר מהר', 'Opens {open} at 20:00 Beijing time. Sells out fast');
  tk('tk_tam', 'bj', /Tiananmen/, 'כיכר Tiananmen (חינם)', 'Tiananmen Square (free)', 7, 'חובה מראש: 1–7 ימים לפני, ב־WeChat 「天安门广场预约参观」, נפתח כל יום ב־12:00', 'Required: 1–7 days ahead in WeChat 「天安门广场预约参观」, opens daily at 12:00');
  tk('tk_sp', 'bj', /Summer Palace/, 'Summer Palace', 'Summer Palace', 7, '1–7 ימים לפני, באתר הרשמי (אפשר באנגלית) או ב־WeChat', '1–7 days ahead, on the official site (in English too) or in WeChat');
  tk('tk_toh', 'bj', /Temple of Heaven/, 'מקדש השמיים', 'Temple of Heaven', 7, '1–7 ימים לפני, באתר הרשמי (אפשר באנגלית) או ב־WeChat', '1–7 days ahead, on the official site (in English too) or in WeChat');
  tk('tk_gw', 'bj', /Great Wall|Mutianyu/, 'החומה · Mutianyu', 'Great Wall · Mutianyu', 5, 'אונליין מראש, כולל רכבל ומגלשה', 'Online in advance, incl. chairlift and toboggan');
  tk('tk_sht', 'sh', /Shanghai Tower|Lujiazui/, 'Shanghai Tower', 'Shanghai Tower', 2, 'רק יום־יומיים לפני, לפי מזג האוויר (אין החזר)', 'Only 1–2 days ahead, depending on the weather (no refunds)');
  tk('tk_cw', 'ckg', /Cableway|Yangtze/, 'Yangtze River Cableway', 'Yangtze River Cableway', 2, 'עד יומיים מראש, מ־7:45 ב־WeChat או Trip.com', 'Up to 2 days ahead, from 7:45, in WeChat or Trip.com');
  if ('zjj' in arr) {
    const d = dayOf('zjj', /Golden Whip|Bailong|Yuanjiajie|Tianzi|Forest Park/) || arr.zjj;
    push({ id: 'tk_zfp', cat: 'tk', city: 'zjj', t: L(`פארק Zhangjiajie · כניסה ${fd(d)}`, `Zhangjiajie park · entry ${fd(d)}`), due: add(d, -30),
      dn: L('לבדוק כחודש לפני: לפי מקור אחד ההזמנה נפתחת כחודש מראש, ולפי פוסט מ־9.2026 כ־10 ימים. שעת כניסה קבועה', 'Check about a month ahead: one source says booking opens a month before, a post from 9.2026 says about 10 days. Fixed entry time'), on: d });
  }
  tk('tk_gb', 'zjj', /Glass Bridge|Grand Canyon/, 'גשר הזכוכית', 'Glass Bridge', 30, 'נפתח 30 יום מראש, חלון של שעתיים', 'Opens 30 days ahead, two-hour slots');
  tk('tk_tm', 'zjj', /Tianmen/, 'Tianmen Mountain', 'Tianmen Mountain', 10, 'שבוע ומעלה מראש בעונה', 'A week or more ahead in season');
  // The parade usually runs only on Fridays and Saturdays: on another weekday it is optional (check the show calendar), not a deadline
  {
    const d = dayOf('ys', /Golden Dragon/);
    const wd = d === null ? -1 : new Date(d).getUTCDay();
    if (d !== null && (wd === 5 || wd === 6)) tk('tk_gdp', 'ys', /Golden Dragon/, '金龙巡游 Golden Dragon Parade', '金龙巡游 Golden Dragon Parade', 30, 'בדרך כלל רק בשישי ושבת. לבדוק תאריכים חודש מראש ולהזמין ב־i游阳朔', 'Usually Fridays and Saturdays only. Check dates a month ahead and book in i游阳朔');
    else if (d !== null) {
      const dayHe = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'][wd], dayEn = new Date(d).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });
      push({ id: 'tk_gdp', cat: 'tk', city: 'ys', opt: true, on: d, due: add(d, -30),
        t: L(`אופציונלי · \u2068金龙巡游 Golden Dragon Parade\u2069 · ${fd(d)}`, `Optional · 金龙巡游 Golden Dragon Parade · ${fd(d)}`),
        dn: L(`היום הזה יוצא ביום ${dayHe}, והמופע בדרך כלל רק בשישי ובשבת. בדקו באפליקציה \u2066i游阳朔\u2069 אם יש מופע ביום ${dayHe}. אם אין, הערב בלי המופע`, `This day falls on a ${dayEn}, and the parade usually runs only on Fridays and Saturdays. Check i游阳朔 for a ${dayEn} show; if there is none, take the evening without it`) });
    }
  }
  tk('tk_ylr', 'ys', /Yulong|Xiatang/, 'רפסודה Yulong 夏棠码头 → 骥马码头', 'Yulong bamboo raft 夏棠码头 → 骥马码头', 3, 'להזמין ב־Trip.com כמה ימים לפני. באפליקציה הרשמית המכירה נפתחת ב־20:00 בערב שלפני, ורק עם תעודה סינית. נגמר מהר בעונה', 'Book on Trip.com a few days ahead. In the official app, sales open at 20:00 the evening before and need a Chinese ID. Sells out fast in season');
  // Every "book ahead" item in the day plans has a booking here (tools/qa/bookcheck.mjs checks that each rule finds its day)
  tk('tk_ct', 'gz', /Canton Tower/, 'Canton Tower', 'Canton Tower', 2, 'אם עולים: בסוף שבוע כדאי להזמין מראש', 'If you go up: book ahead at weekends');
  tk('tk_2r4l', 'gl', /Two Rivers/, 'שיט Two Rivers & Four Lakes', 'Two Rivers & Four Lakes cruise', 1, 'מומלץ אונליין, יציאה בסביבות 20:30', 'Best online, departs around 20:30');
  tk('tk_ckgn', 'ckg', /Night Cruise/, 'שיט לילה Two Rivers', 'Two Rivers night cruise', 3, '1–3 ימים מראש', '1–3 days ahead');
  tk('tk_wl', 'ckg', /Wulong/, 'Wulong Karst', 'Wulong Karst', 1, 'לפחות שעתיים מראש', 'At least two hours ahead');
  tk('tk_yug', 'sh', /Yu Garden/, 'Yu Garden', 'Yu Garden', 2, 'אונליין', 'Online');
  tk('tk_ubj', 'bj', /Universal/, 'Universal Studios Beijing', 'Universal Studios Beijing', 30, 'כרטיס מתוארך; Universal Express לפי הצורך', 'Dated ticket; Universal Express if you want it');
  tk('tk_dis', 'sh', /Disneyland/, 'Shanghai Disneyland', 'Shanghai Disneyland', 30, 'כרטיס מתוארך, המחיר לפי היום', 'Dated ticket, price depends on the day');
  if ('gz' in arr) push({ id: 'tk_prc', cat: 'tk', city: 'gz', opt: true, t: L(`שיט ערב Pearl River · ${fd(arr.gz)}`, `Pearl River night cruise · ${fd(arr.gz)}`), due: add(arr.gz, -2), dn: L('מחליטים אחרי הנחיתה, לפי שעת ההגעה. WeChat ״珠江夜游״ או בקופה, עם דרכון', 'Decide after landing, by your arrival time. WeChat “珠江夜游” or at the ticket office, with a passport'), on: arr.gz });

  push({ id: 'pay', cat: 'pr', t: L('Alipay ו־WeChat Pay עם כרטיס אשראי זר', 'Alipay and WeChat Pay with a foreign credit card'), due: add(I.start, -30), dn: L('להגדיר ולבדוק לפני הטיסה', 'Set up and test before you fly') });
  push({ id: 'ins', cat: 'pr', t: L('ביטוח נסיעות לכל הנוסעים', 'Travel insurance for every traveller'), due: add(I.start, -30), dn: '' });
  push({ id: 'esim', cat: 'pr', t: L('eSIM לסין (עם גישה ל־Google ו־WhatsApp)', 'eSIM for China (with access to Google and WhatsApp)'), due: add(I.start, -14), dn: '' });
  push({ id: 'apps', cat: 'pr', t: L('אפליקציות: Amap 高德, Trip.com, 12306, WeChat, Alipay', 'Apps: Amap 高德, Trip.com, 12306, WeChat, Alipay'), due: add(I.start, -14), dn: L('להתקין ולהירשם מראש', 'Install and register in advance') });
  return it.map((x) => ({ ...x, k: kindOf(x), u: x.u || LINKS[x.id] || (x.cat === 'tr' ? 'https://www.trip.com/trains/china/' : x.cat === 'fl' && x.id.startsWith('lg_') ? gflights(x.city || '', x.on ?? I.start) : x.id.startsWith('lg_') && x.cat === 'mv' && /Li River/.test(x.t) ? 'https://www.trip.com/travel-guide/attraction/yangshuo/guilin-li-river-scenic-area-75898' : undefined) })).sort((a, b) => a.due - b.due);
}

const KEY = 'dc-book';
export function getBook(): BookState { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } }
export function setBook(b: BookState) { try { localStorage.setItem(KEY, JSON.stringify(b)); } catch {} }
