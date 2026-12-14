// Pinyin (with tone marks) under Chinese names, for visitors who can't read Chinese.
// Generated at build time with pinyin-pro; syllables are separated by spaces, non-Chinese runs kept as they are.
import { pinyin } from 'pinyin-pro';

const CJK = /[㐀-鿿]/;
export const py = (s?: string) => (s && CJK.test(s) ? pinyin(s, { type: 'string', nonZh: 'consecutive' }).replace(/\s+/g, ' ').trim() : '');
