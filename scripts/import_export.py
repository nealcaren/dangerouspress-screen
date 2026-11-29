#!/usr/bin/env python3
"""Import the research export into the site: validate a staged copy, swap it into campaigns/, rebuild the shells.

  python3 scripts/import_export.py [--src ~/GitHub/dangerouspress-culture/boan/data/site_export/screen] [--allow-removals]

The export (boan scripts/46_site_export.py) is replaced whole; do not edit files under campaigns/ except the reader
index.html shell, which build_site.py writes. Refuses an export in which public case IDs disappear (old links would
break) unless --allow-removals.
"""
import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COLL = "campaigns"
DEFAULT = Path.home() / "GitHub/dangerouspress-culture/boan/data/site_export/screen"


def ids(base):
    f = base / "reader/data.json"
    return {e["id"] for e in json.loads(f.read_text())["episodes"]} if f.exists() else set()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=str(DEFAULT))
    ap.add_argument("--allow-removals", action="store_true")
    a = ap.parse_args()
    src, stage, live = Path(a.src).expanduser(), ROOT / ".staging" / COLL, ROOT / COLL
    if not (src / "manifest.json").exists():
        sys.exit(f"no export at {src}")
    if stage.exists():
        shutil.rmtree(stage)
    stage.parent.mkdir(exist_ok=True)
    subprocess.run(["rsync", "-a", "--delete", f"{src}/", f"{stage}/"], check=True)
    gone = ids(live) - ids(stage)
    if gone and not a.allow_removals:
        sys.exit(f"{len(gone)} public IDs would disappear, e.g. {sorted(gone)[:5]}; rerun with --allow-removals")
    shutil.copy2(ROOT / "templates/reader.html", stage / "reader/index.html")   # placeholder until build_site.py
    r = subprocess.run([sys.executable, str(ROOT / "scripts/check_pages.py"), str(stage)])
    if r.returncode:
        sys.exit("validation failed; the live copy is unchanged")
    old = ROOT / ".staging" / f"{COLL}.old"
    if old.exists():
        shutil.rmtree(old)
    if live.exists():
        live.rename(old)
    stage.rename(live)
    if old.exists():
        shutil.rmtree(old)
    subprocess.run([sys.executable, str(ROOT / "scripts/build_site.py")], check=True)
    print("imported", src, "->", live)


if __name__ == "__main__":
    main()
