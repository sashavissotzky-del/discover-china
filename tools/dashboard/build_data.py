"""Turn the raw dashboard dump (dashboard-raw.json) into organised content files in src/data/.

Every text that contains Hebrew becomes {"he": "...", "en": null}: "en": null marks text
still waiting for an English translation. Names that are already English/Chinese stay plain.

Run:  python3 tools/dashboard/build_data.py <dashboard-raw.json> <out_dir>
"""
import json, os, re, sys

HEB = re.compile(r'[֐-׿]')


_FIX_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "text-fixes.json")
FIXES = json.load(open(_FIX_PATH, encoding="utf-8"))["fixes"] if os.path.exists(_FIX_PATH) else []
FIX_USED = set()


def apply_fixes(v):
    """Rewrite internal notes for visitors (see text-fixes.json). Applied to the raw dump."""
    if isinstance(v, str):
        for i, (old, new) in enumerate(FIXES):
            if old in v:
                v = v.replace(old, new); FIX_USED.add(i)
        return v
    if isinstance(v, list):
        return [apply_fixes(x) for x in v]
    if isinstance(v, dict):
        return {k: apply_fixes(x) for k, x in v.items()}
    return v


def tr(v):
    """Wrap every Hebrew string (recursively) as a translatable text."""
    if isinstance(v, str):
        return {"he": v, "en": None} if HEB.search(v) else v
    if isinstance(v, list):
        return [tr(x) for x in v]
    if isinstance(v, dict):
        return {k: tr(x) for k, x in v.items()}
    return v


TIER_NAMES = {"0.75": "budget", "1": "recommended", "1.8": "luxury"}


def build(raw):
    d = raw
    out = {}

    # --- Cities --------------------------------------------------------------
    cities = {}
    for cid in d["DO"]:
        c = d["C"][cid]
        cities[cid] = {
            "name": c["en"], "zh": c["zh"], "ll": c["ll"], "images": c["img"],
            "map": {"x": c["x"], "y": c["y"], "dx": c["dx"], "dy": c["dy"], "anchor": c["a"]},
            "color": d["CCOL"][cid], "gradient": d["PH"][cid],
            "weather": {"temp": d["W"][cid][0], "desc": tr(d["W"][cid][1])},
            "hotelArea": tr(d["H"][cid]["area"]),
            "hotelBaseCNY": d["HOT"][cid],
            "mainStreet": d["CITYX"]["ANCH"][cid],
            "mustSee": d["MUST"][cid],
            "highlights": tr(d["PLAN"][cid]),
            "distances": {
                "from": tr(d["DIST"][cid]["from"]),
                **({"fromNote": tr(d["DIST"][cid]["fromNote"])} if "fromNote" in d["DIST"][cid] else {}),
                **({"mapQuery": d["DIST"][cid]["fq"]} if "fq" in d["DIST"][cid] else {}),
                "rows": [{"name": tr(r[0]), "km": tr(r[1]), "time": tr(r[2]), "mapQuery": r[3],
                          **({"zh": r[4]} if len(r) > 4 else {})} for r in d["DIST"][cid]["rows"]],
            },
        }
        # Districts (only some cities): name, short hint, and which places are in each (see places[].area)
        if cid in d.get("DSTN", {}):
            cities[cid]["districts"] = {k: {"name": n, "hint": tr(d["DSTH"].get(k, ""))} for k, n in d["DSTN"][cid].items()}
    out["cities"] = cities

    # --- Places (the cards in "יעדים") ---------------------------------------
    # Photos added on the site for places that have none in the dashboard (files in public/img/site/, see images-site.json)
    PLACE_IMG = {"sh": {"7 RIVERLIGHT": "sh_7rl", "FATCOW Burger": "sh_fatcow", "Micang POP": "sh_micang", "APOLI ITABAKERY": "sh_apoli", "Shanghai Wild Animal Park": "sh_wildpark", "Matcha Wang": "sh_matchawang", "HEYTEA (Hi Tea)": "sh_heytea", "Starbucks Reserve Roastery": "sh_sbux", "BOTTEGA": "sh_bottega", "Xibo · Xinjiang": "sh_xibo", "Puyuwan SPA": "sh_puyu"}}
    # Alex's own photo instead of the dashboard one
    PLACE_IMG_OVERRIDE = {"sh": {"Shanghai Disneyland": "sh_disney", "Global Harbor": "sh_gharbor"}}
    # Alex's own tip instead of the dashboard one, for one place only (text-fixes.json would change every place with the same text)
    PLACE_TIP = {"sh": {"Global Harbor": "איך מגיעים: 普陀区中山北路3300号, מטרו Jinshajiang Road, קווים 3, 4 ו־13. כמה יציאות מובילות ישר לקניון. פתוח 10:00–22:00.\nלאכול: ההמבורגר היפני שאנחנו אוהבים ב־肉肉大米 (קומה B1, חנות B1166), בייגלה של Auntie Anne's שנאפה במקום, כופתאות ב־喜家德 וארוחת בראנץ׳ ב־baker&spice. ועוד הרבה מסעדות מעניינות ודוכני אוכל בכל הקניון.\nלשתות: תה הלימון זוכה הפרסים של 麒麟大口茶 DAKOTEA, Molly Tea, Peet's ו־Starbucks Reserve.\nמשחקים: משחקייה לקטנים בקומה 2. לגדולים יותר PARTY DAY בקומה 4: VR, קיר טיפוס, אומגה ומסלול חבלים, כ־¥171 לאדם.\nקניות: Hollister, Nike, Adidas, Timberland, GAP, LEGO, MINISO ועוד הרבה.\nמזכרת מקורית: בחנות של Stanley אפשר לחרוט על הבקבוק שם או תמונה אישית.", "Wukang Road": "מסלול הליכה: מתחילים ב־APOLI ITABAKERY, עוברים ליד Wukang Mansion והולכים צפונה לאורך הרחוב, בין וילות ובתי דירות בסגנון אירופי מימי הזיכיון הצרפתי (בעיקר שנות ה־20 וה־30) וחנויות וינטג׳. בדרך: גלידה ב־FLUFFY ICE CREAM, מאצ׳ה ב־THE MATCHA TOKYO וחנות הבשמים 观夏. בקצה הרחוב פונים ל־Anfu Road: צהריים ב־RAC, חנות הדגל של adidas Originals ו־HARMAY. רחוב שקט מתחת לעצים, הכי נעים ברגל.", "Nanjing Road": "הכי נוח להתחיל ב־People's Square וללכת מזרחה לאורך הטיילת עד הבונד, כ־1.8 ק״מ. בדרך: Rourou Dami, Beigel Tree ו־Qiba Lengmian. בערב אפשר לעלות לגג של EDITION לנוף ולקוקטייל. המלונות המומלצים בהליכה."}}
    places = {}
    for cid in d["DO"]:
        places[cid] = [{
            "name": p[0], "zh": p[1], "cat": p[2], "desc": tr(p[3]), "time": tr(p[4]),
            "tips": tr(PLACE_TIP.get(cid, {}).get(p[0]) or p[5]), "img": PLACE_IMG_OVERRIDE.get(cid, {}).get(p[0]) or p[6] or PLACE_IMG.get(cid, {}).get(p[0], ""), **({"mapQuery": p[7]} if len(p) > 7 else {}),
            **({"area": d["DSTP"][cid][p[0]].split(",")} if p[0] in d.get("DSTP", {}).get(cid, {}) else {}),
        } for p in d["P"][cid]]
    # Places added on the site only (places-extra.json): appended, so a new dashboard export keeps them
    extra = json.load(open(os.path.join(os.path.dirname(__file__), "places-extra.json"), encoding="utf-8"))
    for cid, lst in extra.items():
        if cid.startswith("_"):
            continue
        have = {p["name"] for p in places.get(cid, [])}
        places.setdefault(cid, []).extend(p for p in lst if p["name"] not in have)
    out["places"] = places

    # --- Practical info (hours, tickets) — only verified sources -------------
    out["practical"] = {name: {
        "hours": tr(v.get("h")), "booking": tr(v.get("b")), "advice": tr(v.get("a")),
        "source": v.get("src"), "checked": tr(v.get("d")), **({"closedMonday": v["mon"]} if "mon" in v else {}),
    } for name, v in d["PR"].items()}

    # --- Hotels ---------------------------------------------------------------
    hotels = {}
    for cid in d["DO"]:
        hotels[cid] = {TIER_NAMES[t]: [{
            "label": tr(h[0]), "name": h[1], "rating": tr(h[2]), "price": tr(h[3]),
            "url": h[4], "mapQuery": h[5], "ll": h[6],
        } for h in lst] for t, lst in d["H"][cid]["tiers"].items()}
    out["hotels"] = hotels
    out["hotel-lookups"] = {
        "verifiedLocation": d["HVER"], "tripComId": d["HTRIP"], "chineseName": d["HZH"],
        "alias": d["HALIAS"], "locationNote": tr(d["GNOTE"]),
    }

    # --- Day plans --------------------------------------------------------------
    out["dayplans"] = {cid: tr(d["DV"][cid]) for cid in d["DO"]}
    # Days rewritten on the site (dayplans-extra.json) replace the exported day with the same id
    dx = json.load(open(os.path.join(os.path.dirname(__file__), "dayplans-extra.json"), encoding="utf-8"))
    for cid, days in dx.items():
        if cid.startswith("_"):
            continue
        for k, day in enumerate(out["dayplans"][cid]["days"]):
            if day["id"] in days:
                out["dayplans"][cid]["days"][k] = days[day["id"]]
    # One stop's text changed on the site only (text-fixes.json would change every stop with the same text):
    # _stopFixes: {city: {day id: {stop name: {field: Hebrew text}}}}
    for cid, days in dx.get("_stopFixes", {}).items():
        for day in out["dayplans"][cid]["days"]:
            for st in day.get("stops", []):
                for field, he in days.get(day["id"], {}).get(st.get("n"), {}).items():
                    st[field] = tr(he)
    out["day-routes"] = {cid: [{
        "label": tr(r[0]), "summary": r[1], "stops": r[2], "mode": r[3], "extra": tr(r[4]),
    } for r in d["DAYS"][cid]] for cid in d["DO"]}
    for cid, rs in dx.get("_routes", {}).items():
        for k, patch in rs.items():
            out["day-routes"][cid][int(k)].update(patch)

    # --- Routes and transport ---------------------------------------------------
    out["routes"] = tr(d["R"])
    out["transport"] = {
        "legs": tr(d["L"]), "matrix": tr(d["M"]),
        "modes": {"color": d["MC"], "cssClass": d["MCLS"], "label": tr(d["MLBL"]), "icon": d["IC"]},
    }

    # --- Images and credits -----------------------------------------------------
    out["images"] = {k: {"file": v, **({"credit": d["CREDIT"][k]} if k in d["CREDIT"] else {})}
                     for k, v in d["IMG"].items()}
    out["images-extra-credits"] = {k: v for k, v in d["CREDIT"].items() if k not in d["IMG"]}

    # --- Community tips (RedNote) — INTERNAL: summarise before showing publicly ---
    # Not stored in the public repository: the source is the RedNote research docs in the Claude project.
    if "RNP" in d:
        out["community-internal"] = tr({"byCity": d["RNP"], "levels": d["RNPLV"],
                                        "yangshuo": d["RN"]["ys"], "yangshuoLevels": d["RNLV"]})

    # --- Calendar, money, labels --------------------------------------------------
    out["holidays"] = tr(d["_HOL"])
    out["settings"] = {
        "cityOrder": d["DO"], "fx": tr(d["FX"]), "categories": tr(d["CAT"]),
        "stopImages": {**d["STOPIMG"], **json.load(open(os.path.join(os.path.dirname(__file__), "dayplans-extra.json"), encoding="utf-8")).get("_stopImages", {})}, "stopIconColors": d["DVCOL"],
        "mapInsets": tr(d["CITYX"]["INSET"]), "allPlacesQuery": d["CITYX"]["ALLQ"],
        "bookingLabels": tr(d["BKLBL"]), "bookingColors": d["BKC5"], "bookingFilters": tr(d["BKCF"]),
        "hebrewWeekdays": d["HEB_D"],
    }
    return out


def untr(v):
    if isinstance(v, dict) and set(v.keys()) == {"he", "en"}:
        return v["he"]
    if isinstance(v, list):
        return [untr(x) for x in v]
    if isinstance(v, dict):
        return {k: untr(x) for k, x in v.items()}
    return v


if __name__ == "__main__":
    raw = apply_fixes(json.load(open(sys.argv[1], encoding="utf-8")))
    for i, (old, _) in enumerate(FIXES):
        if i not in FIX_USED:
            print("text-fix no longer matches (dashboard already fixed? delete it):", old)
    out_dir = sys.argv[2]
    os.makedirs(out_dir, exist_ok=True)
    for name, data in build(raw).items():
        with open(os.path.join(out_dir, name + ".json"), "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=1)
            f.write("\n")
    print("wrote", len(build(raw)), "files to", out_dir)
