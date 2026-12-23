"""Share-preview images (og:image): 1200x630 JPEG copies of the photos pages use as their preview.
Messaging apps (WhatsApp especially) don't always show WebP, so previews are JPEG.
Run after adding a city or a walk, or changing a banner:  python3 tools/images/make_og.py
"""
import json, os
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
cities = json.load(open(os.path.join(ROOT, 'src/data/cities.json'), encoding='utf-8'))
site = json.load(open(os.path.join(ROOT, 'src/data/images-site.json'), encoding='utf-8'))
ids = {'hero_ct', 'bj_js', 'ys_yulong', 'sh1'} | {c['images'][0] for c in cities.values()}
# Walks and trips: each shares its own banner photo, not the generic home picture.
walks = json.load(open(os.path.join(ROOT, 'src/data/walks.json'), encoding='utf-8'))
ids |= {w['img'] for w in walks.values() if isinstance(w, dict) and w.get('img')}
out_dir = os.path.join(ROOT, 'public/img/og'); os.makedirs(out_dir, exist_ok=True)
for i in sorted(ids):
    f = site.get(i, {}).get('file') or f'img/{i}.webp'
    src = os.path.join(ROOT, 'public', f)
    if not os.path.exists(src):
        print('missing', i); continue
    im = Image.open(src).convert('RGB')
    w, h = im.size; tw, th = (w, int(w * 630 / 1200)) if w * 630 / 1200 <= h else (int(h * 1200 / 630), h)
    l, t = (w - tw) // 2, int((h - th) * 0.45)
    im.crop((l, t, l + tw, t + th)).resize((1200, 630), Image.LANCZOS).save(os.path.join(out_dir, i + '.jpg'), 'JPEG', quality=82, optimize=True, progressive=True)
    print('og', i)
