// Street map of one day (src/data/day-maps.json), loaded only when the visitor opens it:
// MapLibre with OpenFreeMap tiles (free, no key), labels in English where OpenStreetMap has them.
// Numbered pins match the stop numbers in the list; a click on a pin opens that stop.
type Pt = { stop?: number; ll: [number, number]; label: string; via?: boolean };

export async function openDayMap(box: HTMLElement, pts: Pt[], onPin: (n: number) => void) {
  if (box.dataset.ready) return;
  box.dataset.ready = '1';
  const [{ default: maplibregl }] = await Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl.css')]);
  const map = new maplibregl.Map({
    container: box, style: 'https://tiles.openfreemap.org/styles/liberty',
    bounds: bounds(pts), fitBoundsOptions: { padding: 50, maxZoom: 16 },
    cooperativeGestures: true, attributionControl: { compact: true },
  });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');
  map.on('style.load', () => {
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
    el.textContent = p.stop ? String(p.stop) : '';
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
