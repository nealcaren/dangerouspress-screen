#!/usr/bin/env python3
"""Validate a campaigns export (live or staged): manifest and counts, safe unique IDs, atlas-to-reader links, case
files, every citation (narrative, timeline, disputed points), numbered clippings, every image path, every text shard
entry, source dates, status and duplicate targets, map coordinates and county ids against the base map.

  python3 scripts/check_pages.py [campaigns]      # exit 1 on any error; warnings are printed but pass
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def main():
    base = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "campaigns"
    err, warn = [], []
    m = json.loads((base / "manifest.json").read_text(encoding="utf-8"))
    for k in ("schema_version", "export_id", "generated_at", "atlas_title", "reader_title", "atlas_dek", "reader_intro",
              "atlas_count", "reader_count"):
        if k not in m:
            err.append(f"manifest: missing {k}")
    rd = json.loads((base / "reader/data.json").read_text(encoding="utf-8"))
    ad = json.loads((base / "atlas/data.json").read_text(encoding="utf-8"))
    bm = ROOT / "atlas" / f"basemap-{ad['basemap']}.json"
    counties = set(json.loads(bm.read_text())["counties"]) if bm.exists() else set()
    if not counties:
        err.append(f"base map {bm.name} missing")
    E = rd["episodes"]
    ids = [e["id"] for e in E]
    if len(ids) != len(set(ids)):
        err.append("reader: duplicate ids")
    for i in ids:
        if not re.fullmatch(r"[a-z0-9-]+", i):
            (warn if re.fullmatch(r"[a-z0-9.-]+", i) else err).append(f"id not in [a-z0-9-]: {i}")
    if m.get("reader_count") != len(E):
        err.append(f"manifest reader_count {m.get('reader_count')} != {len(E)}")
    on_map = [e for e in ad["episodes"] if e.get("x") is not None]
    if m.get("atlas_count") != len(on_map):
        err.append(f"manifest atlas_count {m.get('atlas_count')} != {len(on_map)}")
    dirs = [e["dir"] for e in ad["episodes"]]
    if sorted(dirs) != sorted(ids):
        err.append("atlas dirs and reader ids differ")
    for e in ad["episodes"]:
        if e.get("x") is not None and not (0 <= e["x"] <= ad["w"] and 0 <= e["y"] <= ad["h"]):
            err.append(f"{e['dir']}: point off the map ({e['x']}, {e['y']})")
        if e.get("ahcb") is not None and str(e["ahcb"]) not in counties:
            err.append(f"{e['dir']}: ahcb {e['ahcb']} not in base map")
        if e.get("x") is None:
            warn.append(f"{e['dir']}: not on the map ({e.get('locnote') or 'no point'})")
    shards, n_cites, n_img, n_src = {}, 0, 0, 0
    idset = set(ids)
    for ent in E:
        f = base / "cases" / f"{ent['id']}.json"
        if not f.exists():
            err.append(f"{ent['id']}: no case file"); continue
        c = json.loads(f.read_text(encoding="utf-8"))
        r = c.get("reader") or {}
        if c.get("id") != ent["id"] or r.get("id") != ent["id"]:
            err.append(f"{ent['id']}: case file id mismatch")
        if not (c.get("atlas") or {}).get("text"):
            warn.append(f"{ent['id']}: no atlas narrative")
        keys = {s["k"] for s in r.get("sources", [])}
        if len(keys) != len(r.get("sources", [])):
            err.append(f"{ent['id']}: duplicate source keys")
        cited = [k for s in r.get("summary", []) for k in s.get("cites") or []]
        cited += [k for e in r.get("timeline", []) for k in e.get("cites") or []]
        cited += [k for x in r.get("conflicts", []) for v in x.get("versions", []) for k in v.get("cites") or []]
        n_cites += len(cited)
        for k in cited:
            if k not in keys:
                err.append(f"{ent['id']}: cites {k}, not a source")
        ns = sorted(s["n"] for s in r["sources"] if s.get("n"))
        if ns != list(range(1, len(ns) + 1)):
            err.append(f"{ent['id']}: clipping numbers {ns}")
        sh = shards.setdefault(r["tx"], json.loads((base / f"reader/text/t{r['tx']:02d}.json").read_text(encoding="utf-8"))
                               if (base / f"reader/text/t{r['tx']:02d}.json").exists() else None)
        if sh is None:
            err.append(f"{ent['id']}: text shard t{r['tx']:02d} missing")
        for s in r["sources"]:
            n_src += 1
            if s.get("img"):
                n_img += 1
                if not (base / "reader" / s["img"]).is_file():
                    err.append(f"{ent['id']}/{s['k']}: image {s['img']} missing")
            if sh is not None and s["k"] not in sh.get(ent["id"], {}):
                err.append(f"{ent['id']}/{s['k']}: no text in shard")
            if not re.fullmatch(r"\d{4}-\d\d-\d\d", s.get("date") or ""):
                warn.append(f"{ent['id']}/{s['k']}: source date {s.get('date')!r}")
            if not s.get("url"):
                warn.append(f"{ent['id']}/{s['k']}: no page link ({s.get('aid')})")
        st = r.get("status") or {}
        if st.get("status") == "duplicate" and st.get("of") not in idset:
            err.append(f"{ent['id']}: duplicate of {st.get('of')}, not a published case")
        for x in r.get("linked", []):
            if x.get("id") not in idset:
                warn.append(f"{ent['id']}: linked case {x.get('id')} not published")
        if ent.get("n_clips") != r.get("n_clips") or ent.get("title") != r.get("title") or ent.get("status") != st.get("status"):
            err.append(f"{ent['id']}: index and case file disagree")
    imgs = {p.name for p in (base / "reader/img").glob("*.jpg")}
    if len(imgs) != n_img:
        warn.append(f"{len(imgs)} image files for {n_img} image references")
    for w in warn[:25]:
        print("warn:", w)
    if len(warn) > 25:
        kinds = {}
        for w in warn:
            k = re.sub(r"^[^:]+: ", "", w).split(" (")[0].split(" ")[0:2]
            kinds[" ".join(k)] = kinds.get(" ".join(k), 0) + 1
        print(f"warn: ... {len(warn)} warnings in all:", kinds)
    for e in err[:50]:
        print("ERROR:", e)
    print(f"{base}: {len(E)} cases, {len(on_map)} on the map, {n_src} sources, {n_cites} citations, {n_img} clippings;"
          f" {len(err)} errors, {len(warn)} warnings")
    sys.exit(1 if err else 0)


if __name__ == "__main__":
    main()
