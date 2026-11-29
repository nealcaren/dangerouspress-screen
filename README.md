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
  reader/img/<case>__<key>.jpg  # Black-press clippings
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
- **Clippings:** 1,711 numbered Black-press clippings (at most 10 per case), cut from 1,924 successful crops out of 1,998 candidates. The 74 failures are page scans missing from pages.dangerouspress.org (HTTP 404), mostly the *Chicago Broad Ax*. Those sources show their text instead.
- **Pending sources:** 1,099 numbered sources with no clipping yet (at most 5 per case: white press, and Black papers held only at LoC such as the *Kansas City Sun* and *Denver Star*). They show their text, a "clipping pending" note and a Chronicling America link. Whole-page LoC OCR is cut to windows around the quoted passages. Sources that are not numbered still open in the desk with their text.
- **Validator:** 0 errors. 229 warnings are `linked_cases` IDs that have no dossier (fight IDs from the gate files); they show as plain text. Two sources (The Crisis, an NAACP annual report) have no page link.

## Stage 2: white-press clippings

These need the RV tools `scripts/events/writeups/white_clips.py` and `white_trim.py` (in `dangerouspress-racialviolence` on office). Copy them into boan the same way `47_site_clips.py` was copied; do not modify the RV repo.

1. **Job list.** Extend `46_site_export.py --jobs` with a white job file: every numbered `pending` source, with its LoC identifiers (lccn, date, ed, seq, parsed from the source `id` or the text header URL, as `url_of()` already does), its quotes and the saved text. American Stories article IDs (`snXXXX/date/pN/aN`, 707 sources) map to the LoC page `seq-N`.
2. **Fetch and cut, on office or Longleaf, never the laptop.** LoC page images and word coordinates (ALTO) come from chroniclingamerica.loc.gov or loc.gov, which rate-limit hard. Run single-threaded with a delay and backoff, cache every page, and expect roughly 1,100 pages (about 1,876 white sources in all if every source gets a clipping). Longleaf suits a long, throttled job: put the cache in `/work`.
3. **Output.** Write `clips_white/clips.json` and `img/` in the same shape as the Black-press clips. Then, in `46_site_export.py`, give `pending` sources an `img` when a white clipping exists, keeping the text in a `<details>` element as the reader already does for Black-press clippings. The reader needs no change beyond dropping the pending note when `img` is set, which `reader.js` already does: `img` takes precedence.
4. **Images.** These are 141 MB now and will grow. Before publishing on GitHub Pages, consider rvweb's `scripts/r2_images.py` approach: upload to the pages.dangerouspress.org R2 bucket under a new prefix and rewrite `img` to full URLs.

## Status

Local only: no remote, nothing pushed. The dossiers are drafts written by research agents, and outcomes were audited by agents; no dossier has had full human review.
