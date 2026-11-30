// Search Wikimedia Commons for photos and list author, licence, size and original URL.
// Run by .github/workflows/commons-search.yml (input: query). Output goes to the run log/summary.
const query = process.argv.slice(2).join(' ') || process.env.QUERY;
const q = new URLSearchParams({
  action: 'query', format: 'json', formatversion: '2', generator: 'search', gsrnamespace: '6', gsrlimit: '20',
  gsrsearch: `${query} filetype:bitmap`, prop: 'imageinfo', iiprop: 'url|size|extmetadata',
  iiextmetadatafilter: 'Artist|LicenseShortName',
});
const r = await fetch(`https://commons.wikimedia.org/w/api.php?${q}`, {
  headers: { 'user-agent': 'DiscoverChinaCredits/1.0 (https://github.com/sashavissotzky-del/discover-china)' },
});
const d = await r.json();
const clean = (h = '') => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const rows = (d.query?.pages || []).sort((a, b) => a.index - b.index).map((p) => {
  const i = p.imageinfo[0], m = i.extmetadata || {};
  return `${p.title.slice(5)} | ${clean(m.Artist?.value)} | ${clean(m.LicenseShortName?.value)} | ${i.width}x${i.height} | ${i.url}`;
});
console.log(rows.join('\n'));
