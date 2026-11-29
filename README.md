# Contesting the Screen (working title)

A static site of dossiers for every city and state campaign against race-degrading plays and films that the research project has reconstructed: *The Clansman* on stage (1905–1910) and *The Birth of a Nation*, *The Nigger* and other films (1915–1917). It is modelled on the racial-violence atlas (`~/GitHub/dangerouspress-rvweb`); the code was copied and adapted, and that repo is unchanged.

- **Atlas**, `atlas/` (the site root redirects there). One mark per dossier at its 1910 county. State-level campaigns are squares at the state; national, Hawaii and foreign cases are listed but not mapped. Colour shows the final outcome. Counted cases are filled dots, and flagged dossiers (duplicate, redated, uncontested, not a case, legislative, out of scope, nonrace, review) are rings. You can filter by film, era, initiator, status, state and outcome, and search. A timeline shows the stage era by year and the film era by quarter. Select a case to read its account in the side panel. Links take the form `atlas/#case=<id>`.
- **Reader**, `campaigns/reader/`. An index of all dossiers, filterable by era, film, status and outcome, plus a two-pane reader for each case. The left pane has the account with its citations, the facts, a coverage strip, the campaign timeline, disputed points, linked cases, the dossier's codes, the final audited codes (with the final ruling text where there is one), open questions and every source. The right pane is the clipping desk. Links take the form `campaigns/reader/#<id>`, or `#<id>-<sourcekey>` to open a given source.

**Why one collection with an era filter, not two.** Case IDs are unique across eras, and some dossiers cross eras. For example, several `clansman-play-1915` IDs are 1905–07 fights, and the `johnson-jeffries-1915` cases are redated to 1910. One collection keeps every link on a single map and in a single reader. Era is a field (`1905-10` or `1915-17`, from the dossier's span start: before 1912 is the stage era), and it appears as a chip and a filter.

All paths are relative, so the site works under a GitHub Pages project path. It was tested by serving `~/GitHub` and opening `/dangerouspress-screen/atlas/`.

## Layout

```text
index.html                      # redirect to atlas/ (build_site.py)
atlas/index.html, view.json     # the atlas page (templates/atlas.html) and where the collection is (build_site.py)
atlas/basemap-ac0d9ef44493.json # 1910 counties, states and nation as SVG paths (copied from rvweb)
assets/                         # atlas.js, reader.js, site.js, atlas.css, reader.css, theme.css (adapted from rvweb)
templates/                      # page shells: atlas.html, reader.html
scripts/build_site.py           # writes the shells and view.json; stamps assets with content hashes
scripts/import_export.py        # rsync the research export to .staging/, validate, swap into campaigns/, rebuild
scripts/check_pages.py          # validator
campaigns/                      # THE EXPORT (replaced whole on import; do not edit by hand)
  manifest.json                 # export id, titles, header texts, counts, research revision/input hash
  atlas/data.json               # one entry per case: place, county (ahcb), x/y on the base map, film, era, outcome, status...
  reader/data.json              # reader index and labels
  reader/index.html             # reader shell (build_site.py)
  cases/<id>.json               # {id, atlas: {text}, reader: full record}
  reader/text/tNN.json          # source texts, 16 shards keyed by case id then source key
  reader/img/<case>__<key>.jpg  # clippings: Black press (Dangerous Press scans) and white press / LoC (LoC scans)
docs/rvweb-data-export-spec.md  # the rvweb contract this follows (copy)
```

The case files follow the rvweb contract (`id`, `atlas.text`, `reader`), with a campaign-specific reader record. It holds `summary` (narrative paragraphs with `cites` to source keys), `sources` (with `k`, clipping number `n`, `press`, `paper`, `date`, `page`, `url`, `note`, `quotes`, `img`, `pending`, `err`), `timeline`, `linked`, `conflicts`, `uncovered`, `codes`, `final` (audit, ladder, initiator, ruling) and `status` (status, note, `of` for a duplicate's target, `run`, `bill_outcome`).

## Rebuild

The research side is `~/GitHub/dangerouspress-culture/boan/`. Heavy steps run on office (`ssh office`), never on the laptop.

```sh
# 1. (once, or when county assignment changes) county/state points on the rvweb base map: office, geopandas
scp boan/scripts/48_site_geo.py office:screen_build/
ssh office 'cd ~/screen_build && export PATH=$HOME/.local/bin:$PATH && uv run 48_site_geo.py --out site_geo.json'
scp office:screen_build/site_geo.json ~/GitHub/dangerouspress-culture/boan/data/site_export/

# 2. clipping candidates (laptop, seconds): up to 14 Black-press Dangerous Press sources per case, most central first
cd ~/GitHub/dangerouspress-culture/boan
python3 scripts/46_site_export.py --jobs            # -> data/site_export/clip_jobs.json

# 3. cut the clippings on office (page JSON and scans cached in ~/screen_build/.page_cache; the RV page cache is read, never written)
scp scripts/47_site_clips.py data/site_export/clip_jobs.json office:screen_build/
ssh office 'cd ~/screen_build && export PATH=$HOME/.local/bin:$PATH && uv run 47_site_clips.py clip_jobs.json out --workers 8'
rsync -a office:screen_build/out/ data/site_export/clips/

# 4. export (laptop, ~10 s) and import
python3 scripts/46_site_export.py                   # -> data/site_export/screen/ (staged, swapped whole)
cd ~/GitHub/dangerouspress-screen
python3 scripts/import_export.py                    # validate, swap into campaigns/, rebuild shells
python3 -m http.server 8000                         # http://localhost:8000/ (the pages fetch JSON; a server is required)
```

`47_site_clips.py` reuses results for clippings it has already cut, so rerunning it only retries the failures (`--redo` re-cuts everything). After editing `assets/` or `templates/`, run `python3 scripts/build_site.py`. To validate the live copy, run `python3 scripts/check_pages.py`.

## What the export contains (2026-11-28 export)

- **Dossiers:** 342, every entry in `cases/_index.json`. 277 are counted cases (`ok`). The rest are 25 duplicate, 11 uncontested, 9 redated, 8 not_a_case, 7 legislative, 2 out_of_scope, 2 nonrace and 1 review.
- **By era:** 77 in the stage era, 1905–10 (65 *Clansman* 1905–08, plus the 1910 Johnson–Jeffries and redated cases); 265 in the film era, 1915–17.
- **On the map:** 328 dossiers. 14 are not mapped: national (`state-us-*`), Hawaii, Havana and Windsor. Suffolk, Va. (Nansemond County, absent from the AHCB 1910 file) sits at the Virginia state point, with a note.
- **Sources and citations:** 4,428 sources and 15,257 citations, all resolving.
- **Final audited codes:** 282 cases, with final ruling text on 38.
- **Clippings:** 1,747 numbered Black-press clippings (at most 10 per case; 1,711 before the *Broad Ax* page-server fix), cut from the Dangerous Press scans. Failures are page scans missing from pages.dangerouspress.org (HTTP 404); those sources show their text instead. White-press / LoC clippings (stage 2, below): 1,064, cut from LoC page scans (counts at the end of this file).
- **Pending sources:** 1,068 numbered sources still without a clipping (of 1,099; at most 5 per case: white press, and Black papers held only at LoC such as the *Kansas City Sun* and *Denver Star*). They show their text, a "clipping pending" note and a Chronicling America link. Whole-page LoC OCR is cut to windows around the quoted passages. Sources that are not numbered still open in the desk with their text.
- **Validator:** 0 errors. 229 warnings are `linked_cases` IDs that have no dossier (fight IDs from the gate files); they show as plain text. Two sources (The Crisis, an NAACP annual report) have no page link.

## Stage 2: white-press clippings (LoC page scans)

Every numbered "pending" source (white press, and Black papers held only at LoC: 1,097 sources on 886 pages; two non-LoC sources, *The Crisis* and an NAACP report, have no page) gets a clipping cut from its Library of Congress page scan by `boan/scripts/49_white_clips.py` on office. It adapts the RV tools (`white_clips.py`, `white_trim.py`, `longleaf/clip_specs.py` and as-reocr `gated/crop.py`, copied into `boan/scripts/white_clips/`; the RV repos are unchanged). The export gives such a source `img` and drops `pending`; the reader then shows the clipping with the OCR text in a `<details>` element.

How the item is found on the scan:

- **American Stories article ids** (`snXXXX/date/pN/aN`, 395 sources): AS's own boxes for the article, looked up on Longleaf by `clip_specs.py` in an srun job, as RV does. Where the bulk GLM re-read already cut the pieces they come back from Longleaf and no scan is downloaded. A tall clipping that is a column of briefs is trimmed to the paragraphs holding the quote by `white_trim.py` (Apple Vision OCR on office).
- **Whole LoC pages** (`loc_film.sqlite` pids, 702 sources, plus AS ids without boxes): the page's ALTO file (LoC OCR with word coordinates; `chroniclingamerica.loc.gov/lccn/<lccn>/<date>/ed-N/seq-N/ocr.xml` redirects to tile.loc.gov storage, and when it 404s the loc.gov resource JSON names the file). Each quote is aligned on the ALTO text (rapidfuzz, cutoff 80; head and tail of a long quote). The clipping is the column region around the matched lines: the ALTO text blocks holding them (clamped to the hit lines ± 8 lines, snapped to line edges, when a block is a whole column), plus a headline block set just above. Quotes in different columns or far apart become separate pieces stacked in reading order. The saved source text is this same LoC OCR, so quotes match closely and the match itself checks that the right page was fetched. A source with no matching quote gets the block with the most film-word hits (`how: alto-keyword`). This beats AS boxes for these pages because the pid names a page, not an article, and AS page numbers do not reliably map to LoC seq numbers.

LoC limits requests per public IP: one fetch process at a time (a lock file; the RV clip lock is also taken, shared, when present), 0.5 storage requests/s, 0.25/s for page links, and a 65-minute pause on any 429 (the RV limiter). ALTO files are cached gzipped; each JP2 is decoded at about 3,600 px high, cut and deleted. Masters (900 px, q85) stay in `~/screen_build/white/masters`; the site copy is 640 px wide, q70, as RV publishes (about 100 KB each, so roughly 110 MB for all of them).

```sh
cd ~/GitHub/dangerouspress-culture/boan
python3 scripts/46_site_export.py --jobs                    # also writes data/site_export/white_jobs.json
rsync -a scripts/49_white_clips.py scripts/white_clips office:screen_build/
scp data/site_export/white_jobs.json office:screen_build/white/
ssh office 'cd ~/screen_build && export PATH=$HOME/.local/bin:$PATH && uv run 49_white_clips.py specs white'   # AS boxes (Longleaf srun)
ssh office 'cd ~/screen_build && export PATH=$HOME/.local/bin:$PATH && nohup uv run 49_white_clips.py run white > white/run.log 2>&1 &'
ssh office 'tail -3 ~/screen_build/white/run.log'           # progress (~12 s a page)
ssh office 'cd ~/screen_build && ~/.local/bin/uv run 49_white_clips.py status white'
rsync -a office:screen_build/white/out/ data/site_export/clips_white/
python3 scripts/46_site_export.py                           # pending sources with a clipping get img
cd ~/GitHub/dangerouspress-screen && python3 scripts/import_export.py && python3 scripts/check_pages.py
```

`run` is resumable: it skips sources already clipped or already failed and saves `out/clips.json` after every page; `--retry` retries the failures, `--limit N` runs a pilot, `--only <case or source id>` reruns one. Results carry `how` (`as`, `as-bulk`, `+trim`, `alto-quote`, `alto-keyword`) and `err` for failures. Images could later move to the pages.dangerouspress.org R2 bucket (rvweb's `scripts/r2_images.py`) if the repo grows too large.

## Status

Published: https://nealcaren.github.io/dangerouspress-screen/ (GitHub Pages from `main`, repo github.com/nealcaren/dangerouspress-screen). The dossiers are drafts written by research agents, and outcomes were audited by agents; no dossier has had full human review.


## Counts (2026-11-29, after stage 2)

342 campaign dossiers (328 on the map), 4,428 sources, 15,257 citations, 2,811 clippings: 1,747 Black-press (Dangerous Press scans) and 1,064 white-press (LoC scans: 390 by American Stories boxes, 671 by ALTO quote match, 3 by keyword fallback). 33 white-press sources failed (12 image errors, 11 empty regions, 10 ALTO not fetched) and keep their text; The Crisis and NAACP reports have no LoC page. Reader images: 233 MB.
