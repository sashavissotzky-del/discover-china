// City names in Hebrew, for headings on the Hebrew pages (the data has English + Chinese only).
// The English and Chinese names stay next to them: they are what you search, copy and see on signs.
export const HE_CITY: Record<string, string> = {
  bj: 'בייג׳ינג', sh: 'שנגחאי', gz: 'גואנגג׳ואו', gl: 'גווילין', ys: 'יאנגשואו', ckg: 'צ׳ונגצ׳ינג', zjj: 'ג׳אנגג׳יאג׳יה',
};

/** The city's name for headings and text in the page language: Hebrew on Hebrew pages, English otherwise. */
export const cityName = (id: string, en: string, lang: string) => (lang === 'he' && HE_CITY[id]) || en;
