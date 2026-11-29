"""Merge a translated batch into src/i18n/content-en.json.
A batch is tools/i18n/batches/<name>.json: a JSON list of English strings in the same order as
tools/i18n/todo/<name>.json. Run: python3 tools/i18n/merge.py <name> [<name> ...]"""
import json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P = os.path.join(ROOT, 'src/i18n/content-en.json')
EN = json.load(open(P, encoding='utf8'))
for name in sys.argv[1:]:
    he = list(json.load(open(os.path.join(ROOT, 'tools/i18n/todo', name + '.json'), encoding='utf8')))
    en = json.load(open(os.path.join(ROOT, 'tools/i18n/batches', name + '.json'), encoding='utf8'))
    if len(he) != len(en): sys.exit(f'{name}: {len(he)} Hebrew texts but {len(en)} translations')
    for h, e in zip(he, en):
        if not e.strip(): sys.exit(f'{name}: empty translation for {h!r}')
        EN[h] = e.strip()
    print(f'{name}: merged {len(en)}')
json.dump(dict(sorted(EN.items())), open(P, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print('total translations:', len(EN))
