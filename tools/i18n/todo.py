"""List content texts that still need English: writes tools/i18n/todo/<file>.json (Hebrew -> "").
Also reports translations whose Hebrew no longer exists (stale). Run: python3 tools/i18n/todo.py"""
import json, glob, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
EN = json.load(open(os.path.join(ROOT, 'src/i18n/content-en.json'), encoding='utf8'))
seen, todo = set(), {}
def walk(o, f):
    if isinstance(o, dict):
        if set(o) == {'he', 'en'}:
            if isinstance(o['he'], str):
                k = o['he'].strip(); seen.add(k)
                if o['en'] is None and k not in EN: todo.setdefault(f, {}).setdefault(k, '')
            return
        for v in o.values(): walk(v, f)
    elif isinstance(o, list):
        for v in o: walk(v, f)
for p in sorted(glob.glob(os.path.join(ROOT, 'src/data/*.json'))):
    walk(json.load(open(p, encoding='utf8')), os.path.basename(p)[:-5])
out = os.path.join(ROOT, 'tools/i18n/todo'); os.makedirs(out, exist_ok=True)
for f in glob.glob(os.path.join(out, '*.json')): os.remove(f)
for f, d in todo.items():
    json.dump(d, open(os.path.join(out, f + '.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
stale = [k for k in EN if k not in seen]
print('missing:', {f: len(d) for f, d in todo.items()}, 'total', sum(len(d) for d in todo.values()))
print('stale translations (Hebrew no longer in content):', len(stale))
