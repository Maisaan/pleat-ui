(() => {
  if (!window.__errs) {
    window.__errs = [];
    const orig = console.error;
    console.error = (...a) => { window.__errs.push(a.map(String).join(" ").slice(0, 300)); orig(...a); };
    window.addEventListener("error", (e) => window.__errs.push("onerror: " + e.message));
  }
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
  window.__state = () => {
    const pleat = document.querySelector('[data-slot="pleat-table"]');
    const cont = pleat && pleat.querySelector(':scope > [data-slot="table-container"]');
    const frameEl = document.getElementById("stress-frame");
    return {
      layout: pleat && pleat.dataset.layout,
      pleatW: pleat && pleat.clientWidth,
      overflow: cont ? cont.scrollWidth - cont.clientWidth : null,
      pleatOverflow: pleat ? pleat.scrollWidth - pleat.clientWidth : null,
      frameOverflow: frameEl ? frameEl.scrollWidth - frameEl.clientWidth : null,
      docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  };
  window.__sweep = async (from, to, step, opts = {}) => {
    const el = document.getElementById("stress-frame");
    const out = [];
    for (let w = from; step > 0 ? w <= to : w >= to; w += step) {
      el.style.width = w + "px";
      const seen = [];
      for (let i = 0; i < (opts.frames || 4); i++) { await frame(); seen.push(document.querySelector('[data-slot="pleat-table"]')?.dataset.layout); }
      const s = window.__state();
      const flips = seen.filter((v, i) => i && v !== seen[i - 1]).length;
      out.push({ w, ...s, flips });
    }
    const bad = out.filter((r) => r.overflow > 0 || r.pleatOverflow > 0 || r.flips > 1);
    const transitions = out.filter((r, i) => i && r.layout !== out[i - 1].layout).map((r) => `${r.w}:${r.layout}`);
    return { first: out[0], transitions, bad: bad.slice(0, 15), badCount: bad.length, errs: window.__errs.slice(-5) };
  };

})()
window.__scenarioNames = ["basic","empty","one","onecol","onecolLong","twocol","wide24","allRequired","noOptional","allPinned","pinnedLong","tinyTitle","hugeWidthOptional","hugeWidthRequired","hugeWidthPinned","hugeTitleMin","longStrings","longRequired","intl","multiline","manyDetails","dupIds","spacedIds","demoShort","demoLong"];
window.__sweepAll = async (names, from = 240, to = 1400, step = 10) => {
  const results = {};
  for (const name of names) {
    window.__setScenario(name);
    await new Promise((r) => setTimeout(r, 300));
    window.__errs = [];
    results[name] = await window.__sweep(from, to, step, { frames: 3 });
  }
  return results;
};
