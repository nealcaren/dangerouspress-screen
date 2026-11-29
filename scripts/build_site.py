#!/usr/bin/env python3
"""Write the site shells from templates/: the root redirect, the atlas page and its view.json, and the collection's
reader shell. Shared assets get ?v=<content hash> so a browser never runs new HTML with cached code; the collection's
files carry its export id. Rerun after an import or after editing assets/ or templates/.

  python3 scripts/build_site.py
"""
import hashlib
import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COLL = "campaigns"
TITLE = "Contesting the Screen"

INDEX = """<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Contesting the Screen</title>
<script>location.replace("atlas/" + location.hash);</script>
<p><a href="atlas/">Contesting the Screen: map of campaigns</a> · <a href="campaigns/reader/">Case dossiers</a></p>
</html>
"""


def stamp(page, prefix):
    for f in sorted((ROOT / "assets").iterdir()):
        h = hashlib.sha256(f.read_bytes()).hexdigest()[:10]
        page = page.replace(f'"{prefix}assets/{f.name}"', f'"{prefix}assets/{f.name}?v={h}"')
    return page


def main():
    m = json.loads((ROOT / COLL / "manifest.json").read_text(encoding="utf-8"))
    (ROOT / "index.html").write_text(INDEX, encoding="utf-8")
    atlas = ROOT / "atlas"
    atlas.mkdir(exist_ok=True)
    page = (ROOT / "templates/atlas.html").read_text(encoding="utf-8").replace("{{TITLE}}", TITLE).replace("{{ROOT}}", "../")
    (atlas / "index.html").write_text(stamp(page, "../"), encoding="utf-8")
    view = {"root": "../", "basemaps": "", "coll": COLL, "export_id": m["export_id"], "title": m["atlas_title"],
            "dek": m["atlas_dek"]}
    (atlas / "view.json").write_text(json.dumps(view, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    page = (ROOT / "templates/reader.html").read_text(encoding="utf-8").replace("{{TITLE}}", html.escape(TITLE))
    (ROOT / COLL / "reader/index.html").write_text(stamp(page, "../../"), encoding="utf-8")
    print("built: index.html, atlas/index.html, atlas/view.json,", f"{COLL}/reader/index.html", "· export", m["export_id"])


if __name__ == "__main__":
    main()
