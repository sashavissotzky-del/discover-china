// Route names for visitors: a name in the page language (the dashboard has English names only),
// and how many changes of city (transfers inside China) a route has — what people compare first.
import type { Lang } from '../i18n/ui';
import transport from '../data/transport.json';

const NAMES: Record<string, { he: string; en: string }> = {
  A: { he: 'מדרום לצפון', en: 'South to North' },
  B: { he: 'עיר והרים', en: 'City + Mountains' },
  C: { he: 'נהרות וכפרים', en: 'Rivers & Countryside' },
  E: { he: 'המסלול הקלאסי', en: "Experts' Classic" },
  D: { he: 'הסיבוב הגדול', en: 'The Grand Tour' },
};
export const routeName = (id: string, lang: Lang) => NAMES[id]?.[lang] ?? id;
const LEGS = transport.legs as Record<string, { intl?: number }>;
export const transfers = (legs: string[]) => legs.filter((l) => LEGS[l] && !LEGS[l].intl).length;

// Tag next to the name: the dashboard's "★ מומלץ" does not say for whom; this does
const TAGS: Record<string, { he: string; en: string }> = {
  A: { he: '★ מומלץ · הכי מגוון', en: '★ Recommended · the most varied' },
};
export const routeTag = (id: string, lang: Lang) => TAGS[id]?.[lang];
