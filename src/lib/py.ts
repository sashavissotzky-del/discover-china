// Pinyin (with tone marks) under Chinese names, for visitors who can't read Chinese.
// Generated at build time with pinyin-pro; syllables are separated by spaces, non-Chinese runs kept as they are.
import { pinyin } from 'pinyin-pro';

const CJK = /[㐀-鿿]/;
export const py = (s?: string) => (s && CJK.test(s) ? pinyin(s, { type: 'string', nonZh: 'consecutive' }).replace(/\s+/g, ' ').trim() : '');

// Chinese names inside running text get their pinyin under them (Alex, 16.12: "pinyin everywhere").
// Returns safe HTML: the text is escaped, each run of Chinese characters becomes <ruby>漢字<rt>hàn zì</rt></ruby>.
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const zhRuby = (s?: string) => esc(s || '').replace(/[㐀-鿿](?:[⁠]?[㐀-鿿])*/g, (run) => {
  const plain = run.replace(/⁠/g, '');
  return `<ruby class="zr">${plain}<rt>${py(plain)}</rt></ruby>`;
});
