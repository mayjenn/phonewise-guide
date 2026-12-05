"""Normalize phone hardware facts from a local LineageOS Wiki checkout (CC BY-SA 3.0)."""
import json
import re
import subprocess
import sys
from pathlib import Path
import yaml

root = Path(sys.argv[1])
revision = subprocess.check_output(["git", "-C", str(root), "rev-parse", "HEAD"], text=True).strip()
rows = []
for file in sorted((root / "_data/devices").glob("*.yml")):
    record = yaml.safe_load(file.read_text(encoding="utf-8"))
    if record.get("type") not in {"phone", "phone (slider)", "foldable"}:
        continue
    brand, name = record["vendor"], str(record["name"])
    if not name.lower().startswith(brand.lower()) and (name[0].isdigit() or brand in {"OnePlus","Nothing","Realme","Fairphone"}):
        name = brand+" "+name
    screen = record.get("screen") or {}
    battery = record.get("battery") or {}
    if not isinstance(screen, dict):
        screen = {}
    if not isinstance(battery, dict):
        battery = {}
    storage = record.get("storage")
    base = re.match(r"^(\d+)\s*(?:GB\b|/\s*\d+)", str(storage))
    display = " · ".join(str(x) for x in [
        str(screen["size"])+" inch" if isinstance(screen.get("size"), (int,float)) else None,
        screen.get("technology"), screen.get("resolution")
    ] if x and isinstance(x, str))
    slug = re.sub("[^a-z0-9-]", "-", file.stem.lower().replace("_","-"))
    rows.append({k:v for k,v in {
        "id":"hw-"+slug,"name":name,"brand":brand,"os":"Android","directory":True,
        "storage":int(base[1]) if base else None,"storageOptions":str(storage) if storage else None,
        "chip":record.get("soc") if isinstance(record.get("soc"),str) else None,
        "display":display or None,"hz":screen.get("refresh_rate") if isinstance(screen.get("refresh_rate"),(float,int)) else None,
        "battery":str(battery["capacity"])+ " mAh reported capacity" if isinstance(battery.get("capacity"),(int,float)) else None,
        "release":str(record.get("release")) if record.get("release") else None,
        "models":[str(m) for m in (record.get("models") or [])][:20],
        "sources":["https://github.com/LineageOS/lineage_wiki/blob/"+revision+"/_data/devices/"+file.name],
    }.items() if v is not None})
doc={"attribution":"Adapted from the LineageOS Wiki by its contributors. Normalized and selected phone hardware facts. CC BY-SA 3.0.","license":"https://creativecommons.org/licenses/by-sa/3.0/","revision":revision,"phones":rows}
Path("data/hardware-directory.json").write_text(json.dumps(doc,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
print(f"Imported {len(rows)} regional phone records from {revision[:8]}.")

