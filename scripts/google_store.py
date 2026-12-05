"""Record public U.S. product-page price facts for reviewed Google Store variants."""
import hashlib
import json
import re
import sqlite3
import urllib.request
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path

BASE = "https://store.google.com"
ROBOTS_HASH = "9620ee231bb74c437f13a0fa520c12561e17c7ad8d694e77439c9fc790f30da4"
PRODUCTS = [
    ("pixel-8a", "refurbished_pixel_8a", "Pixel 8a", 128, "refurbished"),
    ("pixel-8", "refurbished_pixel_8", "Pixel 8", 128, "refurbished"),
    ("pixel-8-pro", "refurbished_pixel_8_pro", "Pixel 8 Pro", 128, "refurbished"),
    ("pixel-9-pro", "refurbished_pixel_9_pro", "Pixel 9 Pro", 128, "refurbished"),
    ("pixel-9", "refurbished_pixel_9", "Pixel 9", 128, "refurbished"),
    ("pixel-10a", "pixel_10a", "Pixel 10a", 128, "new"),
    ("pixel-11", "pixel_11", "Pixel 11", 256, "new"),
]

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None

def read(url):
    request = urllib.request.Request(url, headers={
        "User-Agent": "Phonewise/1.0 (+https://phonewise-guide.pages.dev/method/)",
        "Accept-Language": "en-US,en;q=0.8",
    })
    with urllib.request.build_opener(NoRedirect).open(request, timeout=18) as response:
        return response.read(16_000_000).decode("utf-8")

class PageText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip = False
        self.words = []

    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style", "noscript"}:
            self.skip = True

    def handle_endtag(self, tag):
        if tag in {"script", "style", "noscript"}:
            self.skip = False

    def handle_data(self, data):
        if not self.skip and data.strip():
            self.words.append(data.strip())

def quote(html, model, storage, condition):
    page = PageText()
    page.feed(html)
    text = " ".join(" ".join(page.words).split())
    price = r"\$([\d,]+(?:\.\d{2})?)"
    if condition == "new":
        exact = rf"{re.escape(model)} [\w -]+ {storage}\s?GB \(Unlocked\) Add to cart"
        if not re.search(exact, text):
            return None
        base = re.search(rf"Choose your storage space\s+1\s+{storage}\s?GB(?:\s*\|[^$]*?)?\s+From "+price, text)
        unlocked = re.search(r"Unlocked Works with any major carrier "+price+r" or ", text)
        if not base or not unlocked or base[1] != unlocked[1]:
            return None
        return float(unlocked[1].replace(",", ""))
    if not re.search(r"Refurbished (?:Google )?"+re.escape(model)+r" Original Retail Price", text) or "Unlocked and compatible with any carrier" not in text:
        return None
    match = re.search(rf"Choose your storage space\s+1\s+{storage}\s?GB "+price+r"(?: \d+\s?(?:GB|TB)(?: \$[\d,.]+)?)* Add to cart", text)
    return float(match[1].replace(",", "")) if match else None

def main():
    now = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00","Z")
    observations = []
    try:
        robots = read(BASE+"/robots.txt").replace("\r\n","\n").strip().encode()
        if hashlib.sha256(robots).hexdigest() != ROBOTS_HASH:
            print("Google Store crawler instructions changed. Review before refreshing observations.")
            return
    except OSError as exc:
        print("Could not confirm Google Store crawler rules:",type(exc).__name__)
        return
    for ident, slug, label, storage, condition in PRODUCTS:
        url = BASE+"/us/config/"+slug+"?hl=en-US"
        try:
            amount = quote(read(url), label, storage, condition)
        except (OSError, UnicodeError) as exc:
            print(ident, "unavailable:",type(exc).__name__)
            continue
        if amount is None or not 0 < amount < 10000:
            print(ident, "omitted: current price and exact variant could not be confirmed")
            continue
        offer = dict(id=ident, condition=condition, price=amount, seen=now, url=url, seller="Google Store", origin="manufacturer")
        if condition == "new" and now < "2026-12-06T07:59:00Z":
            offer["ends"] = "2026-12-06T07:59:00Z"
        observations.append(offer)
    output = Path("data/editorial.json")
    temp = output.with_suffix(".tmp")
    temp.write_text(json.dumps(observations, indent=2)+"\n", encoding="utf-8")
    temp.replace(output)
    with sqlite3.connect("data/observations.sqlite") as db:
        db.execute("CREATE TABLE IF NOT EXISTS daily_low (id TEXT, condition TEXT, date TEXT, price REAL NOT NULL, PRIMARY KEY (id, condition, date))")
        db.executemany("INSERT INTO daily_low VALUES (?,?,?,?) ON CONFLICT(id,condition,date) DO UPDATE SET price=MIN(price,excluded.price)", [(o["id"],o["condition"],now[:10],o["price"]) for o in observations])
        history = [dict(zip(("id","condition","date","price"),row)) for row in db.execute("SELECT id,condition,date,price FROM daily_low ORDER BY date,id,condition")]
    Path("data/manufacturer-history.json").write_text(json.dumps(history, indent=2)+"\n",encoding="utf-8")
    print(f"Verified {len(observations)} of {len(PRODUCTS)} U.S. Google Store configurations.")

if __name__ == "__main__":
    main()

