"""Add a day map for every day-plan day that has none yet, from the stop coordinates in geo.json.
Days already in day-maps.json (hand-made, often from Amap points) are left alone.
Pin numbers follow the stop's place in the day (hotel and travel stops count, as on the page).
Stops without coordinates are skipped, so the map's count says how many it shows.
Run: python3 tools/geo/auto-daymaps.py   (prints what it added and what is missing)"""
import json, math, os
D = os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'data')
J = lambda f: json.load(open(os.path.join(D, f), encoding='utf-8'))
plans, geo, maps = J('dayplans.json'), J('geo.json'), J('day-maps.json')
def km(a, b):
    x = math.radians(b[1] - a[1]) * math.cos(math.radians((a[0] + b[0]) / 2)); y = math.radians(b[0] - a[0])
    return 6371 * math.hypot(x, y)
missing = []
for c, v in plans.items():
    for day in v['days']:
        if day['id'] in maps.get(c, {}):
            continue
        pts = []
        for k, s in enumerate(day['stops']):
            if s.get('hotel') or not isinstance(s.get('n'), str):
                continue
            g = geo[c]['places'].get(s['n'])
            if not g:
                missing.append(f"{c} {day['id']}: {s['n']} ({s.get('z', '')})"); continue
            zh = s.get('z') or ''
            pts.append({"stop": k + 1, "ll": [g[0], g[1]], **({"v": s['v']} if s.get('v') else {}),
                        "label": {"he": f"{s['n']} {zh}".strip(), "en": f"{s['n']} {zh}".strip()}})
        places = [s for s in day['stops'] if not s.get('hotel') and isinstance(s.get('n'), str)]
        if not pts or (len(places) > 1 and len(pts) * 2 <= len(places)):
            if pts: print(f"skipped {c} {day['id']}: only {len(pts)} of {len(places)} stops have coordinates")
            continue
        for a, b in zip(pts, pts[1:]):
            if km(a['ll'], b['ll']) > 80:
                print(f"check distance {c} {day['id']}: {km(a['ll'], b['ll']):.0f} km")
        maps.setdefault(c, {})[day['id']] = {"auto": True, "points": pts}
        print(f"added {c} {day['id']}: {len(pts)} stops")
open(os.path.join(D, 'day-maps.json'), 'w', encoding='utf-8').write(json.dumps(maps, ensure_ascii=False, indent=2) + '\n')
print('\nmissing coordinates:\n' + '\n'.join(missing))
