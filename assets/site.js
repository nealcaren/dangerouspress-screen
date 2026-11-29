/* Loaded by the dossier reader (<coll>/reader/): the collection's manifest and the header links to the map. */
window.SITE = (() => {
  const manifest = fetch("../manifest.json", {cache: "no-cache"}).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status} for manifest.json`); return r.json(); });
  manifest.then(() => {
    const nav = document.getElementById("years");
    if (nav) nav.innerHTML = `<a href="../../atlas/">Map</a><a aria-current="page">Dossiers</a>`;
  }).catch(() => {});
  return {manifest};
})();
