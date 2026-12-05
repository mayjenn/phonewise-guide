"""Check the public digiCircle retail inventory index once per refresh."""
import json
import re
import urllib.robotparser
from datetime import datetime, timezone
from pathlib import Path
from google_store import PageText, read

BASE = "https://www.digicircle.com"
INDEX = BASE + "/ols_index_dn.php"
STANDARD_GRADES = {
    "Item is near mint cosmetically, almost like new condition!",
    "Item is in mint/like new cosmetic condition!",
    "Item in excellent cosmetic condition with just some very minor sign of use.",
    "Item has some noticeable wear but overall very good condition and works great.",
    "Item has very noticeable scratches/scuffs/wear resulted from normal use but works great.",
}


def words(html):
    parser = PageText()
    parser.feed(html)
    return " ".join(" ".join(parser.words).split())


def catalog_models():
    models = {}
    for filename in ("catalog", "apple-expanded", "pixel-plus", "android-us-expanded"):
        for p in json.loads(Path("data", filename + ".json").read_text(encoding="utf-8-sig")):
            if p["brand"] not in {"Apple", "Google", "Samsung"} or not p.get("storage"):
                continue
            name = p["name"].removeprefix(p["brand"] + " ")
            models[(p["brand"], name.casefold(), p["storage"])] = p["id"]
    return models


def listings(html, models, seen):
    results = {}
    for row in re.split(r"<tr\b", html, flags=re.I):
        header, boundary, body = row.partition('block" style="display:none;">')
        if not boundary:
            continue
        title = re.search(r"\b(Apple|Google|Samsung) ([^|]+?) (\d+)GB - [^|]+ \|", words(header))
        if not title:
            continue
        brand, name, storage = title.groups()
        if brand == "Samsung":
            model = re.fullmatch(r"(.+?)(?: 5G)? (?:SM-)?[A-Z]\d{3,4}U1?", name)
            if not model:
                continue
            name = model[1]
        ident = models.get((brand, name.casefold(), int(storage)))
        if not ident:
            continue
        for entry in re.split(r'<span id="dc_atc_line_\d+">', body)[1:]:
            item = re.split(r"<br\s*/?>|</div>", entry, maxsplit=1, flags=re.I)[0]
            link = re.search(r'<a href="(/ols_buy_dn\.php\?_SN=[A-Za-z0-9]+)"', item)
            description = re.search(r'color="grey" title="([^"]+)"', item)
            if not description or description[1] not in STANDARD_GRADES or 'class="dc-atc-btn"' not in item:
                continue
            icons = re.findall(r'<(?:img|image)\b[^>]*\bsrc="([^"]+)"', item, re.I)
            if not link or not all(re.search(r"/(?:unlocked\.gif|logo_[\w-]+\.gif)$", src, re.I) for src in icons):
                continue
            # The parenthesized figure is the ordinary list price. The smaller
            # first figure assumes the retailer's highest membership discount.
            facts = re.fullmatch(r"Add to Cart (LIKE NEW|EXCELLENT\+\+|EXCELLENT|VERY GOOD|GOOD) \$[\d,.]+ \(\$([\d,]+\.\d{2})\) UNLOCKED", words(item))
            if not facts:
                continue
            price = float(facts[2].replace(",", ""))
            if not 0 < price < 10000 or (ident in results and results[ident]["price"] <= price):
                continue
            results[ident] = dict(id=ident, condition="used", price=price, grade=facts[1].title(),
                                  url=BASE + link[1], seller="digiCircle", seen=seen, shippingKnown=False)
    return sorted(results.values(), key=lambda o: o["id"])


def main():
    robots = urllib.robotparser.RobotFileParser()
    try:
        robots.parse(read(BASE + "/robots.txt").replace("\r", "").splitlines())
        if not robots.can_fetch("Phonewise", INDEX):
            print("Used retail index unavailable under current crawler guidance.")
            return
        html = read(INDEX)
    except (OSError, UnicodeError) as exc:
        print("Used price check unavailable:", type(exc).__name__)
        return
    now = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    rows = listings(html, catalog_models(), now)
    dest = Path("data/used-listings.json")
    temp = dest.with_suffix(".tmp")
    temp.write_text(json.dumps(rows, indent=2) + "\n", encoding="utf-8")
    temp.replace(dest)
    print(f"Recorded used item prices for {len(rows)} model and storage combinations.")


if __name__ == "__main__":
    main()
