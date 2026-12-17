// Street map of one day (src/data/day-maps.json), loaded only when the visitor opens it:
// MapLibre with OpenFreeMap tiles (free, no key), labels in English where OpenStreetMap has them.
// Numbered pins match the stop numbers in the list; a click on a pin opens that stop.
type Pt = { stop?: number; n?: number; ll: [number, number]; label: string; via?: boolean };

export async function openDayMap(box: HTMLElement, pts: Pt[], onPin: (n: number) => void) {
  if (box.dataset.ready) return;
  box.dataset.ready = '1';
  // If the street map can't load (blocked tiles, slow network in China), show the stops as a list with map links instead of an empty box
  let loaded = false;
  const fail = () => { if (!loaded && !box.dataset.fallback) fallback(box, pts, () => { delete box.dataset.ready; delete box.dataset.fallback; box.innerHTML = ''; openDayMap(box, pts, onPin); }); };
  const timer = setTimeout(fail, 9000);
  let maplibregl: any;
  try {
    [{ default: maplibregl }] = await Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl.css')]);
  } catch { clearTimeout(timer); fail(); return; }
  if (box.dataset.fallback) return;
  const map = new maplibregl.Map({
    container: box, style: 'https://tiles.openfreemap.org/styles/liberty',
    bounds: bounds(pts), fitBoundsOptions: { padding: 50, maxZoom: 16 },
    cooperativeGestures: true, attributionControl: { compact: true },
  });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');
  map.on('error', () => { if (!loaded) { clearTimeout(timer); fail(); } });
  map.on('style.load', () => {
    loaded = true; clearTimeout(timer);
    // English names (Chinese where there is none) — the city's own labels are in Chinese
    for (const l of map.getStyle().layers) {
      if (l.type === 'symbol' && map.getLayoutProperty(l.id, 'text-field')) {
        map.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name']]);
      }
    }
    map.addSource('day', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: pts.map((p) => [p.ll[1], p.ll[0]]) } } });
    map.addLayer({ id: 'day-line', type: 'line', source: 'day', paint: { 'line-color': '#34483E', 'line-width': 3, 'line-dasharray': [1.5, 1.5] } });
  });
  for (const p of pts) {
    if (p.via) continue; // the line passes here, no marker
    const el = document.createElement('button');
    el.type = 'button';
    el.className = p.stop ? 'dm-pin' : 'dm-dot';
    el.textContent = p.stop ? String(p.n ?? p.stop) : '';
    el.title = p.label; el.setAttribute('aria-label', p.label);
    new maplibregl.Marker({ element: el }).setLngLat([p.ll[1], p.ll[0]])
      .setPopup(new maplibregl.Popup({ offset: 16, closeButton: false }).setText(p.label)).addTo(map);
    if (p.stop) el.addEventListener('click', () => onPin(p.stop!));
  }
}
const bounds = (pts: Pt[]): [[number, number], [number, number]] => {
  const la = pts.map((p) => p.ll[0]), lo = pts.map((p) => p.ll[1]);
  return [[Math.min(...lo), Math.min(...la)], [Math.max(...lo), Math.max(...la)]];
};

// Fallback: numbered stops, each with Amap and Google Maps (coordinates are WGS-84)
// Rough distance and time to the next stop (straight line x1.25), the same estimate as the plan's move lines
const legTxt = (a: Pt, b: Pt, he: boolean) => {
  const R = 6371, r = Math.PI / 180, [la1, lo1] = a.ll, [la2, lo2] = b.ll;
  const h = Math.sin((la2 - la1) * r / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin((lo2 - lo1) * r / 2) ** 2;
  const km = 2 * R * Math.asin(Math.sqrt(h)) * 1.25;
  const walk = km <= 1.5, min = Math.max(1, Math.round(walk ? km / 4.5 * 60 : km / 20 * 60 + 5));
  const d = km < 1 ? (he ? `${Math.round(km * 10) * 100} מ׳` : `${Math.round(km * 10) * 100} m`) : (he ? `${km.toFixed(1)} ק״מ` : `${km.toFixed(1)} km`);
  return he ? `${walk ? 'ברגל' : 'במונית'} · כ־${d} · כ־${min} דק׳ (אומדן)` : `${walk ? 'Walk' : 'Taxi'} · about ${d} · about ${min} min (estimate)`;
};
function fallback(box: HTMLElement, pts: Pt[], retry: () => void) {
  box.dataset.fallback = '1';
  const he = document.documentElement.lang === 'he';
  const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);
  const stops = pts.filter((p) => !p.via);
  const rows = stops.map((p, i) => {
    const [la, lo] = p.ll;
    const amap = `https://uri.amap.com/marker?position=${lo},${la}&name=${encodeURIComponent(p.label)}&coordinate=wgs84&callnative=1`;
    const gm = `https://www.google.com/maps/search/?api=1&query=${la},${lo}`;
    return `<li><span class="dmf-n${p.stop ? '' : ' dot'}">${p.n ?? p.stop ?? ''}</span><span class="dmf-b"><bdi class="dmf-l">${esc(p.label)}</bdi><span class="dmf-a"><a href="${amap}" target="_blank" rel="noopener">Amap</a> · <a href="${gm}" target="_blank" rel="noopener">Google Maps</a></span></span></li>`
      + (i < stops.length - 1 ? `<li class="dmf-leg">${legTxt(p, stops[i + 1], he)}</li>` : '');
  }).join('');
  box.innerHTML = `<div class="dmf"><p>${he ? 'המפה לא נטענה כאן. אלה התחנות של היום, כל אחת עם קישור למפה:' : "The map didn't load here. These are the day's stops, each with a map link:"}</p><ol>${rows}</ol><button type="button" class="dmf-re">${he ? 'נסו לטעון שוב את המפה' : 'Try loading the map again'}</button></div>`;
  box.querySelector('.dmf-re')!.addEventListener('click', retry);
}
