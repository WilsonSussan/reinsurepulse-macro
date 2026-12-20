/* ============================================================
   ReinsurePulse — application logic
   Live feeds (FX, earthquakes, GDACS, reinsurance news) + caching
   for "away 3 hours" + curated learning + knowledge-base Q&A.
   ============================================================ */
(function () {
  "use strict";

  const D = window.RE_DATA;
  const $ = (s) => document.querySelector(s);
  const el = (id) => document.getElementById(id);

  // ---------- Theme (in-memory; iframe blocks localStorage) ----------
  let theme = "dark";
  function applyTheme(theme) {
    document.documentElement.classList.toggle("light", theme === "light");
    const icon = el("themeIcon");
    if (theme === "light") {
      icon.innerHTML = '<circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>';
    } else {
      icon.innerHTML = '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>';
    }
  }
  applyTheme(theme);
  el("themeToggle").addEventListener("click", () => {
    theme = theme === "dark" ? "light" : "dark";
    applyTheme(theme);
  });

  // ---------- In-memory cache (iframe blocks localStorage; fresh fetch on load
  // means the latest events are always shown on return, even after hours away) ----------
  let _cache = {};
  function readCache() { return _cache; }
  function writeCache(obj) { _cache = obj; }

  // ---------- Navigation ----------
  const navItems = document.querySelectorAll(".nav-item");
  const views = document.querySelectorAll(".view");
  function showView(name) {
    navItems.forEach((n) => n.classList.toggle("active", n.dataset.view === name));
    views.forEach((v) => v.classList.toggle("active", v.id === "view-" + name));
    el("sidebar").classList.remove("open");
    el("overlay").classList.remove("show");
    window.scrollTo(0, 0);
  }
  navItems.forEach((n) => n.addEventListener("click", () => showView(n.dataset.view)));
  // in-page jump links (e.g. "What Moved & Why", "Reinsurance news")
  document.addEventListener("click", (e) => {
    const j = e.target.closest("[data-jump]");
    if (j) { e.preventDefault(); showView(j.dataset.jump); }
  });
  el("menuToggle").addEventListener("click", () => {
    el("sidebar").classList.add("open");
    el("overlay").classList.add("show");
  });
  el("overlay").addEventListener("click", () => {
    el("sidebar").classList.remove("open");
    el("overlay").classList.remove("show");
  });

  // ---------- Helpers ----------
  function esc(s) {
    return String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }
  function stripHtml(s) {
    const d = document.createElement("div");
    d.innerHTML = s || "";
    return (d.textContent || "").replace(/\s+/g, " ").trim();
  }
  function timeAgo(dateStr) {
    if (!dateStr) return "";
    const t = new Date(dateStr).getTime();
    if (isNaN(t)) return "";
    const m = Math.max(0, Math.floor((Date.now() - t) / 60000));
    if (m < 1) return "just now";
    if (m < 60) return m + "m ago";
    const h = Math.floor(m / 60);
    if (h < 24) return h + "h ago";
    return Math.floor(h / 24) + "d ago";
  }
  function relTime(dateStr) {
    if (!dateStr) return "";
    const t = new Date(dateStr).getTime();
    if (isNaN(t)) return "";
    return new Date(t).toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) + " · " +
      new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  }
  function updatedText(id, dateStr) {
    el(id).textContent = dateStr ? "Last updated " + relTime(dateStr) + " (" + timeAgo(dateStr) + ")" : "Loading…";
  }

  // ============================================================
  //  MACRO DATA LAYER
  //  Live, keyless, CORS-enabled sources (all verified):
  //   - US Treasury daily yield curve (HTML table, CORS *)
  //   - ECB yield curve (euro-area AAA govt, 2/5/10/30Y)
  //   - ECB reference FX (EUR/GBP, EUR/USD, EUR/JPY, EUR/CHF, EUR/INR)
  //   - Gold & silver (gold-api.com)
  //  Brent / VIX / CPI / GDP / BoE-Fed policy rates have no clean
  //  keyless endpoint — shown as official-source link cards.
  // ============================================================
  const MACRO = { yields: {}, fx: {}, metals: {}, asOf: {} };

  function cellsOf(trHtml) {
    const cells = []; let m; const re = /<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g;
    while ((m = re.exec(trHtml))) cells.push(m[1].replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim());
    return cells;
  }

  async function fetchTreasury() {
    const yr = new Date().getFullYear();
    const url = "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve&field_tdr_date_value=" + yr;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error("Treasury " + res.status);
    const html = await res.text();
    const rows = []; let m; const rr = /<tr[^>]*>([\s\S]*?)<\/tr>/g;
    while ((m = rr.exec(html))) rows.push(m[1]);
    const parsed = rows.map(cellsOf).filter((c) => c.length > 1);
    const header = parsed.find((c) => c.some((x) => /date/i.test(x))) || parsed[0] || [];
    const data = parsed.filter((c) => /^\d{2}\/\d{2}\/\d{4}$/.test(c[0]));
    if (!data.length) throw new Error("Treasury no rows");
    const latest = data[data.length - 1], prev = data[data.length - 2] || latest;
    const histRows = data.slice(-30);
    const targets = { "2 Yr": "US2Y", "5 Yr": "US5Y", "10 Yr": "US10Y", "30 Yr": "US30Y" };
    const out = { date: latest[0] };
    for (const [label, key] of Object.entries(targets)) {
      let idx = -1;
      for (let i = header.length - 1; i >= 0; i--) {
        if (header[i] === label) { const v = parseFloat(latest[i]); if (!isNaN(v)) { idx = i; break; } }
      }
      if (idx >= 0) {
        const hist = histRows.map(r => parseFloat(r[idx])).filter(v => !isNaN(v));
        out[key] = { cur: parseFloat(latest[idx]), prev: parseFloat(prev[idx]), hist };
      }
    }
    return out;
  }

  function ecbObsValues(j) {
    const o = (j.structure.dimensions || {}).observation;
    if (!o) return [];
    if (Array.isArray(o)) {
      if (o.length && o[0] && Array.isArray(o[0].values)) return o[0].values;
      return o;
    }
    return Array.isArray(o.values) ? o.values : [];
  }

  async function fetchECBYields() {
    const base = "https://data-api.ecb.europa.eu/service/data/YC/B.U2.EUR.4F.G_N_C.SV_C_YM.";
    const mats = { SR_2Y: "EU2Y", SR_5Y: "EU5Y", SR_10Y: "EU10Y", SR_30Y: "EU30Y" };
    const entries = await Promise.all(Object.entries(mats).map(async ([m, key]) => {
      try {
        const res = await fetch(base + m + "?lastNObservations=31&format=jsondata", { cache: "no-store" });
        if (!res.ok) throw new Error("ECB " + res.status);
        const j = await res.json();
        const s = j.dataSets[0].series; const k = Object.keys(s)[0];
        const o = s[k].observations; const keys = Object.keys(o).sort();
        const cur = o[keys[keys.length - 1]][0], prev = o[keys[keys.length - 2]][0];
        const vals = ecbObsValues(j);
        const date = vals[+keys[keys.length - 1]] ? vals[+keys[keys.length - 1]].id : "";
        const hist = keys.map(kk => o[kk][0]).filter(v => v != null && !isNaN(v));
        return [key, { cur, prev, date, hist }];
      } catch (e) { return [key, null]; }
    }));
    const out = {}; entries.forEach(([k, v]) => { if (v) out[k] = v; }); return out;
  }

  async function fetchECBFx() {
    const base = "https://data-api.ecb.europa.eu/service/data/EXR/D.";
    const pairs = { GBP: "EURGBP", USD: "EURUSD", JPY: "EURJPY", CHF: "EURCHF", INR: "EURINR", AUD: "EURAUD", CAD: "EURCAD", SEK: "EURSEK" };
    const entries = await Promise.all(Object.entries(pairs).map(async ([ccy, key]) => {
      try {
        const res = await fetch(base + ccy + ".EUR.SP00.A?lastNObservations=31&format=jsondata", { cache: "no-store" });
        if (!res.ok) throw new Error("ECB FX " + res.status);
        const j = await res.json();
        const s = j.dataSets[0].series; const k = Object.keys(s)[0];
        const o = s[k].observations; const keys = Object.keys(o).sort();
        const cur = o[keys[keys.length - 1]][0], prev = o[keys[keys.length - 2]][0];
        const vals = ecbObsValues(j);
        const date = vals[+keys[keys.length - 1]] ? vals[+keys[keys.length - 1]].id : "";
        const hist = keys.map(kk => o[kk][0]).filter(v => v != null && !isNaN(v));
        return [key, { cur, prev, date, hist }];
      } catch (e) { return [key, null]; }
    }));
    const out = {}; entries.forEach(([k, v]) => { if (v) out[k] = v; });
    if (out.EURUSD && out.EURGBP) {
      const hist = out.EURUSD.hist.map((u, i) => { const g = out.EURGBP.hist[i]; return g ? u / g : null; }).filter(v => v != null);
      out.GBPUSD = { cur: out.EURUSD.cur / out.EURGBP.cur, prev: out.EURUSD.prev / out.EURGBP.prev, date: out.EURUSD.date, derived: true, hist };
    }
    // Cross-rates derived from the ECB's daily EUR reference rates.
    // EUR/USD ÷ EUR/INR = USD per INR; the reciprocal gives INR per USD.
    if (out.EURUSD && out.EURINR) {
      const hist = out.EURUSD.hist.map((u, i) => {
        const r = out.EURINR.hist[i];
        return r ? u / r : null;
      }).filter(v => v != null);
      const inrUsd = out.EURUSD.cur / out.EURINR.cur;
      const inrUsdPrev = out.EURUSD.prev / out.EURINR.prev;
      const usdInrHist = hist.map(v => v ? 1 / v : null).filter(v => v != null);
      out.INRUSD = { cur: inrUsd, prev: inrUsdPrev, date: out.EURUSD.date, derived: true, hist };
      out.USDINR = { cur: 1 / inrUsd, prev: 1 / inrUsdPrev, date: out.EURUSD.date, derived: true, hist: usdInrHist };
    }
    return out;
  }

  async function fetchGold() {
    const get = async (sym) => {
      const res = await fetch("https://api.gold-api.com/price/" + sym, { cache: "no-store" });
      if (!res.ok) throw new Error("Gold " + res.status);
      const j = await res.json();
      return { cur: j.price, date: j.updatedAt };
    };
    const [xau, xag] = await Promise.all([get("XAU").catch(() => null), get("XAG").catch(() => null)]);
    const out = {}; if (xau) out.XAU = xau; if (xag) out.XAG = xag; return out;
  }

  function dirOf(chg) { return chg > 1e-9 ? "up" : chg < -1e-9 ? "down" : "flat"; }
  function arrow(d) { return d === "up" ? "▲" : d === "down" ? "▼" : "■"; }
  function fmt2(n) { return n == null || isNaN(n) ? "—" : n.toFixed(2); }
  function fmt4(n) { return n == null || isNaN(n) ? "—" : n.toFixed(4); }
  function fmtDate(s) {
    if (!s) return "—";
    let d, m, y;
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) { y = s.slice(0,4); m = s.slice(5,7); d = s.slice(8,10); }
    else if (/^\d{2}\/\d{2}\/\d{4}/.test(s)) { d = s.slice(0,2); m = s.slice(3,5); y = s.slice(6,10); }
    else return s.slice(0,10);
    return d + "/" + m + "/" + y;
  }

  function sparkline(hist, dir) {
    if (!hist || hist.length < 2) return "";
    const w = 76, h = 22, pad = 2;
    const min = Math.min(...hist), max = Math.max(...hist), rng = (max - min) || 1, n = hist.length;
    const pts = hist.map((v, i) => {
      const x = pad + (i / (n - 1)) * (w - pad * 2);
      const y = h - pad - ((v - min) / rng) * (h - pad * 2);
      return x.toFixed(1) + "," + y.toFixed(1);
    }).join(" ");
    const color = dir === "down" ? "var(--down)" : dir === "flat" ? "var(--text-mute)" : "var(--up)";
    return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  }

  function renderYields() {
    const order = [["US2Y","US 2-Year"],["US5Y","US 5-Year"],["US10Y","US 10-Year"],["US30Y","US 30-Year"],["EU2Y","Euro-area 2-Year"],["EU5Y","Euro-area 5-Year"],["EU10Y","Euro-area 10-Year"],["EU30Y","Euro-area 30-Year"]];
    el("yieldTable").innerHTML = `<table class="macro-table"><thead><tr><th>Instrument</th><th>Yield %</th><th>Prev %</th><th>Chg (bp)</th><th>Dir</th><th>30D</th><th>As of</th><th>Src</th></tr></thead><tbody>` +
      order.map(([k, lbl]) => {
        const d = MACRO.yields[k];
        if (!d) return `<tr><td class="inst">${lbl}<small>US Treasury / ECB</small></td><td colspan="7" class="skel">Live data unavailable</td></tr>`;
        const chg = (d.cur - d.prev) * 100; const dir = dirOf(chg);
        const isUS = k.startsWith("US");
        const src = isUS ? "Treasury" : "ECB";
        const srcUrl = isUS ? "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve" : "https://www.ecb.europa.eu/stats/financial_markets_and_interest_rates/euro_area_yield_curves/html/index.en.html";
        return `<tr><td class="inst">${lbl}<small>${src}</small></td><td class="val">${fmt2(d.cur)}</td><td class="val" style="color:var(--text-mute)">${fmt2(d.prev)}</td><td class="val ch ${dir === 'up' ? 'pos' : dir === 'down' ? 'neg' : 'flat'}">${chg >= 0 ? "+" : ""}${chg.toFixed(1)}</td><td class="dir ch ${dir === 'up' ? 'pos' : dir === 'down' ? 'neg' : 'flat'}">${arrow(dir)}</td><td class="spark-cell">${sparkline(d.hist, dir)}</td><td class="src-cell">${esc(fmtDate(d.date || (isUS ? MACRO.yields.date : "")))}</td><td class="src-cell"><a href="${srcUrl}" target="_blank" rel="noopener">${src}</a></td></tr>`;
      }).join("") + `</tbody></table>`;
  }

  function renderFxGold() {
    const rows = [["EURGBP","EUR / GBP",4],["GBPUSD","GBP / USD",4],["EURUSD","EUR / USD",4],["USDINR","USD / INR",2],["INRUSD","INR / USD",6],["EURJPY","EUR / JPY",2],["EURCHF","EUR / CHF",4],["EURINR","EUR / INR",2],["EURAUD","EUR / AUD",4],["EURCAD","EUR / CAD",4],["EURSEK","EUR / SEK",4],["XAU","Gold (XAU)",2],["XAG","Silver (XAG)",2]];
    el("fxGoldTable").innerHTML = `<table class="macro-table"><thead><tr><th>Instrument</th><th>Value</th><th>Prev</th><th>Chg %</th><th>Dir</th><th>30D</th><th>As of</th><th>Src</th></tr></thead><tbody>` +
      rows.map(([k, lbl, dp]) => {
        if (k === "XAU" || k === "XAG") {
          const d = MACRO.metals[k]; if (!d) return `<tr><td class="inst">${lbl}<small>gold-api</small></td><td colspan="7" class="skel">Live data unavailable</td></tr>`;
          return `<tr><td class="inst">${lbl}<small>$/oz</small></td><td class="val">$${fmt2(d.cur)}</td><td class="val" style="color:var(--text-mute)">—</td><td class="ch flat">—</td><td class="dir ch flat">■</td><td class="spark-cell">${sparkline(d.hist, "flat")}</td><td class="src-cell">${esc(fmtDate(d.date))}</td><td class="src-cell"><a href="https://gold-api.com" target="_blank" rel="noopener">gold</a></td></tr>`;
        }
        const d = MACRO.fx[k];
        if (!d) return `<tr><td class="inst">${lbl}<small>ECB</small></td><td colspan="7" class="skel">Live data unavailable</td></tr>`;
        const chg = d.prev ? (d.cur - d.prev) / d.prev * 100 : 0; const dir = dirOf(chg);
        return `<tr><td class="inst">${lbl}<small>${d.derived ? "derived" : "ECB"}</small></td><td class="val">${dp === 6 ? d.cur.toFixed(6) : dp === 4 ? fmt4(d.cur) : fmt2(d.cur)}</td><td class="val" style="color:var(--text-mute)">${dp === 6 ? d.prev.toFixed(6) : dp === 4 ? fmt4(d.prev) : fmt2(d.prev)}</td><td class="val ch ${dir === 'up' ? 'pos' : dir === 'down' ? 'neg' : 'flat'}">${chg >= 0 ? "+" : ""}${chg.toFixed(2)}</td><td class="dir ch ${dir === 'up' ? 'pos' : dir === 'down' ? 'neg' : 'flat'}">${arrow(dir)}</td><td class="spark-cell">${sparkline(d.hist, dir)}</td><td class="src-cell">${esc(fmtDate(d.date))}</td><td class="src-cell"><a href="https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html" target="_blank" rel="noopener">ECB</a></td></tr>`;
      }).join("") + `</tbody></table>`;
  }

  function renderMacroKpis() {
    const k = (id) => MACRO.yields[id] ? { v: fmt2(MACRO.yields[id].cur), ch: (MACRO.yields[id].cur - MACRO.yields[id].prev) * 100, u: "bp", src: id.startsWith("US") ? "Treasury" : "ECB" } : null;
    const f = (id) => MACRO.fx[id] ? { v: id === "INRUSD" ? MACRO.fx[id].cur.toFixed(6) : fmt4(MACRO.fx[id].cur), ch: MACRO.fx[id].prev ? (MACRO.fx[id].cur - MACRO.fx[id].prev) / MACRO.fx[id].prev * 100 : 0, u: "%", src: MACRO.fx[id].derived ? "ECB cross-rate" : "ECB" } : null;
    const g = (id) => MACRO.metals[id] ? { v: "$" + fmt2(MACRO.metals[id].cur), ch: null, u: "", src: "gold-api" } : null;
    const cards = [
      { l: "US 10Y", d: k("US10Y") },
      { l: "Euro 10Y", d: k("EU10Y") },
      { l: "GBP / USD", d: f("GBPUSD") },
      { l: "Gold", d: g("XAU") },
      { l: "EUR / GBP", d: f("EURGBP") },
      { l: "INR / USD", d: f("INRUSD") },
    ];
    el("macroKpis").innerHTML = cards.map((c) => {
      if (!c.d) return `<div class="kpi"><div class="kpi-label">${c.l}</div><div class="kpi-value" style="color:var(--text-mute)">—</div><div class="kpi-sub">unavailable</div></div>`;
      const dir = c.d.ch == null ? "flat" : dirOf(c.d.ch);
      const chgTxt = c.d.ch == null ? "" : (c.d.ch >= 0 ? "+" : "") + c.d.ch.toFixed(c.l.includes("10Y") ? 1 : 2) + c.d.u;
      return `<div class="kpi"><div class="kpi-label">${c.l}</div><div class="kpi-value">${c.d.v}</div><div class="kpi-sub" style="color:${dir === 'up' ? 'var(--up)' : dir === 'down' ? 'var(--down)' : 'var(--text-mute)'}">${chgTxt} ${dir !== 'flat' ? arrow(dir) : ""} · ${c.d.src}</div></div>`;
    }).join("");
  }

  const OFFICIAL = [
    { tag: "Policy rate", name: "BoE Bank Rate", note: "UK base rate — Sterling money-market & discount-rate backdrop.", url: "https://www.bankofengland.co.uk/monetary-policy/the-interest-rate-bank-rate" },
    { tag: "Benchmark", name: "SONIA", note: "Sterling overnight index — basis for GBP swaps & discounting.", url: "https://www.bankofengland.co.uk/markets/sonia-benchmark" },
    { tag: "Gilts", name: "UK gilt yields", note: "UK govt bond yields 2/5/10/30Y (BoE yield-curve data, not via API).", url: "https://www.bankofengland.co.uk/statistics/yield-curves" },
    { tag: "Policy rate", name: "Fed funds rate", note: "US policy upper bound — USD funding & global rates anchor.", url: "https://www.federalreserve.gov/monetarypolicy/openmarket.htm" },
    { tag: "Policy rate", name: "ECB key rates", note: "MRO / deposit facility / marginal lending — euro-area policy.", url: "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/key_ecb_interest_rates/html/index.en.html" },
    { tag: "Commodity", name: "Brent crude", note: "Energy inflation & energy-sector claims exposure.", url: "https://www.eia.gov/dnav/pet/pet_pri_spt_s1_d.htm" },
    { tag: "Volatility", name: "VIX", note: "Equity implied volatility — risk-on/off & capital sentiment.", url: "https://www.cboe.com/tradable_products/vix/" },
    { tag: "Indicator", name: "UK CPI (ONS)", note: "UK inflation — BoE target & reserve inflation-adjustment.", url: "https://www.ons.gov.uk/economy/inflationandpriceindices" },
    { tag: "Indicator", name: "US CPI (BLS)", note: "US inflation — Fed target & global rate expectations.", url: "https://www.bls.gov/cpi/" },
    { tag: "Indicator", name: "UK GDP (ONS)", note: "UK growth — exposure base & premium trends.", url: "https://www.ons.gov.uk/economy/grossdomesticproductgdp" },
    { tag: "Indicator", name: "US GDP (BEA)", note: "US growth — the largest single insurance market.", url: "https://www.bea.gov/data/gdp/gross-domestic-product" },
    { tag: "Indicator", name: "UK payrolls (ONS)", note: "UK wages/employment — wage inflation & claims severity.", url: "https://www.ons.gov.uk/employmentandlabourmarket/peopleinwork/earningsandworkinghours" },
    { tag: "Indicator", name: "US payrolls (BLS)", note: "US nonfarm payrolls — key Fed input.", url: "https://www.bls.gov/news.release/empsit.toc.htm" },
    { tag: "Calendar", name: "Economic calendar", note: "Actual / forecast / previous & importance — Trading Economics.", url: "https://tradingeconomics.com/calendar" },
    { tag: "Calendar", name: "Investing calendar", note: "Alternative free calendar with forecasts & importance.", url: "https://www.investing.com/economic-calendar/" },
  ];
  function renderOfficial() {
    el("officialLinks").innerHTML = OFFICIAL.map((o) =>
      `<div class="off-card"><div class="off-tag">${o.tag}</div><div class="off-name">${esc(o.name)}</div><div class="off-note">${esc(o.note)}</div><a class="off-link" href="${esc(o.url)}" target="_blank" rel="noopener">Open official source →</a></div>`
    ).join("");
  }

  // ============================================================
  //  CONCEPT GLOSSARY — macro + reinsurance terms
  //  Each term: plain English + why it matters to a reinsurer.
  // ============================================================
  const GLOSSARY = [
    { t: "Yield curve", g: "macro", d: "A plot of government-bond yields across maturities (2Y→30Y). Normally upward-sloping; an inverted curve (short > long) signals recession fears.", w: "Reinsurers hold long-duration assets to match long-tail liabilities; the curve shape drives both investment income and the discount rate on reserves." },
    { t: "Basis points (bp)", g: "macro", d: "One hundredth of a percent (0.01%). A 25 bp cut = 0.25%.", w: "The unit for rate and yield moves — a 10 bp shift on a gilt portfolio is real money." },
    { t: "Risk-free rate", g: "macro", d: "The return on a default-free asset, proxied by government bond yields.", w: "Under Solvency II the risk-free curve is built from sovereign yields — it directly discounts your technical provisions." },
    { t: "Duration", g: "macro", d: "A bond's price sensitivity to yield changes, in years. Higher duration = more price volatility.", w: "Asset-liability duration matching limits how much a rate move shifts your balance sheet." },
    { t: "SONIA", g: "macro", d: "Sterling Overnight Index Average — the BoE's benchmark overnight GBP rate.", w: "The base for GBP swaps and discounting; relevant to GBP-denominated reserves and funding." },
    { t: "Inflation surprise", g: "macro", d: "Actual inflation deviating from market/central-bank expectations.", w: "Claims inflation erodes real reserves; surprises force reserve strengthening and hit underwriting profit." },
    { t: "Brent crude", g: "macro", d: "The benchmark for two-thirds of the world's traded crude oil.", w: "Energy-price moves feed headline inflation and energy-sector claims/underwriting exposure." },
    { t: "VIX", g: "macro", d: "CBOE Volatility Index — implied volatility of S&P 500 options, a fear gauge.", w: "A risk-off spike tightens capacity and raises the cost of retrocession and capital." },
    { t: "FX translation", g: "macro", d: "Converting assets/liabilities in foreign currencies into the reporting currency.", w: "Cross-border reinsurers face FX gains/losses on un-matched positions; net open positions need limits." },
    { t: "Reverse charge (VAT)", g: "macro", d: "A cross-border VAT mechanism where the buyer accounts for VAT, not the seller.", w: "Material for UK-EU reinsurance invoicing and recovery of input tax." },
    { t: "Combined ratio", g: "reinsurance", d: "Losses + expenses as a % of earned premium. Below 100% = underwriting profit.", w: "The core underwriting KPI; investment income is what lets a 105% ratio still be profitable." },
    { t: "Investment income", g: "reinsurance", d: "Return earned on the float — premiums held before claims are paid.", w: "Reinsurers are large investors; investment income offsets the combined ratio and drives total return." },
    { t: "Float", g: "reinsurance", d: "Money held between receiving premiums and paying claims.", w: "Bigger, longer-tail float = more investable assets and more investment income." },
    { t: "Long-tail reserves", g: "reinsurance", d: "Reserves for claims that develop over many years (casualty, asbestos).", w: "Heavily discounted by the risk-free curve; sensitive to rate and inflation assumptions." },
    { t: "Discounting of reserves", g: "reinsurance", d: "Valuing future claim payments at present value using a discount rate.", w: "Lower risk-free rates raise the present value of reserves, increasing the capital held." },
    { t: "Solvency II", g: "reinsurance", d: "The EU prudential regime — risk-based capital requirements for insurers/reinsurers.", w: "Sets the SCR, risk-free curve, and reporting basis for European-domicled reinsurers." },
    { t: "Solvency capital requirement (SCR)", g: "reinsurance", d: "The capital an insurer must hold to survive a 1-in-200-year shock.", w: "Rate, equity and credit moves feed the SCR; volatility in markets directly moves capital needs." },
    { t: "Retrocession", g: "reinsurance", d: "Reinsurance bought by a reinsurer to lay off risk.", w: "Hardens in line with primary capacity; a key lever for net retained lines." },
    { t: "Premium float / capacity", g: "reinsurance", d: "The capital and written premium available to write risk in a given period.", w: "Tightens after losses or market shocks — driving a hard market and higher rates." },
    { t: "Claims inflation", g: "reinsurance", d: "The rise in the cost of settling claims over time, beyond general inflation.", w: "Erodes real reserves on long-tail lines; closely tied to wage and medical inflation." },
    { t: "Cat exposure", g: "reinsurance", d: "Aggregated natural-peril exposure (wind, quake, flood) on the book.", w: "Drives cat reinsurance pricing and capital; monitored against event ROL and PML." },
    { t: "Hard / soft market", g: "reinsurance", d: "A hard market = rising rates, tighter terms, less capacity; soft = the opposite.", w: "After large losses or capital shocks the market hardens — the underwriting cycle reinsurers trade on." },
    { t: "Treaty vs facultative", g: "reinsurance", d: "A treaty covers a whole book automatically; facultative is per-risk, individually placed.", w: "Determines capacity, admin overhead and how earnings scale with premium volume." },
    { t: "Loss ratio", g: "reinsurance", d: "Incurred losses as a % of earned premium.", w: "A pure underwriting profitability signal before expenses." },
    { t: "Terminal rate", g: "macro", d: "The market-implied final central-bank rate in a cycle.", w: "Anchors expectations for investment yield and reserve discounting over the cycle." },
  ];

  function renderGlossary(filter) {
    const q = (filter || "").trim().toLowerCase();
    const list = GLOSSARY.filter(c => !q || c.t.toLowerCase().includes(q) || c.d.toLowerCase().includes(q) || c.w.toLowerCase().includes(q));
    const tag = (g) => g === "macro" ? `<span class="tier t2">macro</span>` : `<span class="tier t1">reinsurance</span>`;
    el("glossaryList").innerHTML = list.length ? list.map(c =>
      `<div class="gcard"><div class="gcard-top">${tag(c.g)}<b>${esc(c.t)}</b></div><div class="gcard-def">${esc(c.d)}</div><div class="gcard-why"><span class="gcard-wlbl">Why it matters:</span> ${esc(c.w)}</div></div>`
    ).join("") : `<div class="qa-empty">No concept matches \"${esc(filter)}\".</div>`;
  }
  function initGlossary() {
    renderGlossary("");
    const inp = el("glossarySearch");
    if (inp) inp.addEventListener("input", (e) => renderGlossary(e.target.value));
  }

  // ============================================================
  //  ALERTS & WATCHLIST (local, localStorage, open-tab only)
  // ============================================================
  const ALERT_INSTR = [
    ["US10Y", "US 10Y yield %", "yields", 2], ["US30Y", "US 30Y yield %", "yields", 2],
    ["EU10Y", "Euro 10Y yield %", "yields", 2], ["EU30Y", "Euro 30Y yield %", "yields", 2],
    ["GBPUSD", "GBP / USD", "fx", 4], ["EURGBP", "EUR / GBP", "fx", 4],
    ["EURUSD", "EUR / USD", "fx", 4], ["EURJPY", "EUR / JPY", "fx", 2],
    ["XAU", "Gold $/oz", "metals", 2], ["XAG", "Silver $/oz", "metals", 2],
  ];
  const ALERTS_KEY = "reinsurepulse.alerts.v1";
  function loadAlerts() { try { return JSON.parse(localStorage.getItem(ALERTS_KEY) || "[]"); } catch { return []; } }
  function saveAlerts(a) { try { localStorage.setItem(ALERTS_KEY, JSON.stringify(a)); } catch {} }
  function alertValue(id) {
    if (ALERT_INSTR.find(x => x[0] === id)) {
      const cat = ALERT_INSTR.find(x => x[0] === id)[2];
      const d = cat === "metals" ? MACRO.metals[id] : (cat === "fx" ? MACRO.fx[id] : MACRO.yields[id]);
      return d ? d.cur : null;
    }
    return null;
  }
  function populateAlertInstruments() {
    const sel = el("alInstrument"); if (!sel) return;
    sel.innerHTML = `<option value="">Select instrument…</option>` + ALERT_INSTR.map(([id, lbl]) => `<option value="${id}">${lbl}</option>`).join("");
  }
  function renderAlerts() {
    const list = loadAlerts();
    const box = el("alertList");
    if (!box) return;
    box.innerHTML = list.length ? list.map(a => {
      const v = alertValue(a.id); const triggered = v != null && ((a.dir === "above" && v > a.th) || (a.dir === "below" && v < a.th));
      const lbl = (ALERT_INSTR.find(x => x[0] === a.id) || [])[1] || a.id;
      return `<div class="alert-row ${triggered ? "on" : ""}"><div class="alert-row-top"><b>${lbl}</b> <span class="alert-cond">${a.dir === "above" ? "rises above" : "falls below"} <span class="alert-th">${a.th}</span></span> <span class="alert-cur">now: ${v == null ? "—" : v.toFixed(4)}</span></div><div class="alert-row-status">${v == null ? "awaiting data" : triggered ? "ALERT TRIGGERED" : "watching"}</div><button class="alert-del" data-del="${a.uid}" title="Remove">×</button></div>`;
    }).join("") : `<div class="qa-empty">No alerts yet — add one above.</div>`;
    box.querySelectorAll(".alert-del").forEach(b => b.addEventListener("click", () => {
      const uid = b.getAttribute("data-del");
      saveAlerts(loadAlerts().filter(a => String(a.uid) !== String(uid)));
      renderAlerts();
    }));
  }
  function fireAlertBanner(hit) {
    const box = el("alertBanner"); if (!box) return;
    box.style.display = "block";
    box.innerHTML = `<b>Alert triggered:</b> ${hit.map(h => h.label + " is " + (h.dir === "above" ? "above" : "below") + " " + h.th + " (now " + h.val.toFixed(4) + ")").join(" · ")} <span class="alert-banner-x">×</span>`;
    box.querySelector(".alert-banner-x").addEventListener("click", () => { box.style.display = "none"; });
    if ("Notification" in window && Notification.permission === "granted") {
      try { new Notification("ReinsurePulse alert", { body: hit.map(h => h.label + " " + (h.dir === "above" ? ">" : "<") + " " + h.th).join("; ") }); } catch {}
    }
  }
  function checkAlerts() {
    const list = loadAlerts(); if (!list.length) return;
    const hit = [];
    list.forEach(a => {
      const v = alertValue(a.id); if (v == null) return;
      const trig = (a.dir === "above" && v > a.th) || (a.dir === "below" && v < a.th);
      if (trig && !a.fired) { const lbl = (ALERT_INSTR.find(x => x[0] === a.id) || [])[1] || a.id; hit.push({ id: a.id, label: lbl, dir: a.dir, th: a.th, val: v }); a.fired = true; }
      if (!trig && a.fired) a.fired = false;
    });
    if (hit.length) { saveAlerts(list); fireAlertBanner(hit); }
    renderAlerts();
  }
  function initAlerts() {
    populateAlertInstruments();
    renderAlerts();
    const addBtn = el("alAdd");
    if (addBtn) addBtn.addEventListener("click", () => {
      // Request notification permission on a user gesture (browser requirement).
      if ("Notification" in window && Notification.permission === "default") {
        try { Notification.requestPermission(); } catch {}
      }
      const id = el("alInstrument").value, dir = el("alDirection").value, th = parseFloat(el("alThreshold").value);
      if (!id || isNaN(th)) { const b = el("alertBanner"); b.style.display = "block"; b.innerHTML = "<b>Choose an instrument</b> and enter a numeric threshold."; return; }
      const list = loadAlerts().filter(a => !(a.id === id && a.dir === dir));
      list.push({ uid: Date.now() + "" + Math.floor(Math.random() * 1000), id, dir, th, fired: false });
      saveAlerts(list);
      el("alThreshold").value = "";
      renderAlerts(); checkAlerts();
    });
  }

  // ---------- Macro load pipeline ----------
  async function loadMacro() {
    renderOfficial();
    initGlossary();
    initAlerts();
    const t = fetchTreasury().then((d) => { Object.assign(MACRO.yields, d); }).catch(() => {}),
      e = fetchECBYields().then((d) => { Object.assign(MACRO.yields, d); }).catch(() => {}),
      x = fetchECBFx().then((d) => { Object.assign(MACRO.fx, d); }).catch(() => {}),
      g = fetchGold().then((d) => { Object.assign(MACRO.metals, d); }).catch(() => {});
    await Promise.all([t, e, x, g]);
    MACRO.asOf.treasury = MACRO.yields.date; MACRO.asOf.ecb = (MACRO.yields.EU10Y || {}).date; MACRO.asOf.fx = (MACRO.fx.EURUSD || {}).date; MACRO.asOf.gold = (MACRO.metals.XAU || {}).date;
    renderYields(); renderFxGold(); renderMacroKpis(); populateWhyPicker(); checkAlerts();
    const parts = [];
    if (MACRO.asOf.treasury) parts.push("US Treasuries as of " + MACRO.asOf.treasury);
    if (MACRO.asOf.ecb) parts.push("ECB yields as of " + MACRO.asOf.ecb);
    if (MACRO.asOf.fx) parts.push("FX as of " + MACRO.asOf.fx);
    if (MACRO.asOf.gold) parts.push("gold updated " + (MACRO.asOf.gold || "").slice(0, 10));
    el("macroUpdated").innerHTML = parts.length ? `Live · <span style="color:var(--up)">●</span> ${esc(parts.join(" · "))}` : `<span style="color:var(--warn)">●</span> Live sources unreachable from this preview — data will load when the site is opened in your browser.`;
  }

  // ============================================================
  //  WHAT MOVED & WHY — explanation engine
  //  Never presents interpretation as fact. Each statement is tier-labelled.
  // ============================================================
  const MACRO_KB = {
    US10Y: { name: "US 10-Year Treasury yield", what: "the benchmark 10-year US government bond yield.", drivers: ["Expectations of higher future Fed policy rates", "Stronger growth or inflation expectations", "Increased Treasury issuance / higher term premium", "Flight-to-safety flows (push yields down)"], impact: "US Treasury yields anchor global discount rates, USD funding costs and fixed-income valuations. A sharp rise lifts the risk-free curve used to discount long-tail reserves, and can raise investment income on new purchases while marking down existing bond holdings." },
    US2Y: { name: "US 2-Year Treasury yield", what: "the 2-year US government bond yield — most sensitive to near-term Fed policy expectations.", drivers: ["Markets repricing near-term Fed rate decisions", "Front-end inflation surprises", "Flight to safety on recession fears (pushes yield down)"], impact: "The 2Y is a proxy for expected Fed policy over ~2 years. Moves feed into short-dated asset reinvestment yields and front-end GBP swap spreads via the EUR/USD basis." },
    US5Y: { name: "US 5-Year Treasury yield", what: "the 5-year US government bond yield.", drivers: ["Medium-term growth and inflation expectations", "Fed policy path beyond the near term", "Term-premium dynamics"], impact: "Sits between the policy-sensitive 2Y and the long-duration 10Y — relevant to medium-dated insurer asset reinvestment and ALM duration matching." },
    US30Y: { name: "US 30-Year Treasury yield", what: "the 30-year US government bond yield — the long-duration benchmark.", drivers: ["Long-term inflation expectations", "Pension/insurer demand for long-duration assets", "Long-end Treasury supply", "Recession vs. growth regime shifts"], impact: "The long end most directly affects duration matching for long-tail liability books. Reinsurers with long-dated liabilities watch this for matching asset valuations." },
    EU10Y: { name: "Euro-area 10-year government yield", what: "the ECB yield-curve 10-year for AAA-rated euro-area central government bonds (a Bund-equivalent benchmark).", drivers: ["ECB policy-rate expectations", "Euro-area growth and inflation outlook", "Flight to safety into euro core bonds", "Sovereign supply across the bloc"], impact: "Drives EUR discount rates and euro-area reinsurer investment income. Moves alongside Bunds and influence EUR/GBP cross-currency basis." },
    EU2Y: { name: "Euro-area 2-year yield", what: "the 2-year AAA euro-area government yield.", drivers: ["ECB deposit-facility-rate expectations", "Near-term euro-area inflation surprises"], impact: "Proxy for ECB policy path; feeds short-dated EUR reinvestment yields and EUR swap discounting." },
    EU5Y: { name: "Euro-area 5-year yield", what: "the 5-year AAA euro-area government yield.", drivers: ["Medium-term ECB stance", "Euro-area growth and inflation"], impact: "Medium-dated EUR reinvestment reference for euro-denominated liabilities." },
    EU30Y: { name: "Euro-area 30-year yield", what: "the 30-year AAA euro-area government yield.", drivers: ["Long-term inflation expectations", "Insurer/pension demand for long EUR duration", "Euro-area sovereign supply"], impact: "Long-end EUR discounting for long-tail EUR liabilities; key for EUR ALM and Solvency II discount-curve construction." },
    EURGBP: { name: "EUR / GBP exchange rate", what: "how many pounds one euro buys (ECB reference rate).", drivers: ["BoE vs ECB relative policy-rate expectations", "UK vs euro-area growth/inflation divergence", "Risk sentiment and sterling positioning", "Brexit/UK fiscal and current-account dynamics"], impact: "A GBP that moves against EUR creates currency gains/losses on cross-border premiums and claims between GBP and EUR books. Match assets and liabilities by currency; set net open-position limits." },
    EURUSD: { name: "EUR / USD exchange rate", what: "how many dollars one euro buys (ECB reference rate).", drivers: ["Fed vs ECB relative policy expectations", "US vs euro-area growth divergence", "Risk-on/off flows (dollar safe-haven status)", "US Treasury/Euro yield differential"], impact: "The primary EUR/USD reference for USD-denominated reinsurance recoveries and premiums. Moves affect USD reserve valuation vs EUR reporting currency." },
    GBPUSD: { name: "GBP / USD exchange rate", what: "how many dollars one pound buys (derived from ECB EUR rates).", drivers: ["BoE vs Fed relative policy expectations", "UK vs US growth and inflation divergence", "Risk sentiment and dollar safe-haven flows", "UK fiscal and external-balance dynamics"], impact: "Affects USD value of GBP-denominated premiums/recoveries and the reporting of USD assets in GBP. A weakening pound raises the GBP value of USD recoveries but also the USD cost of GBP claims." },
    EURJPY: { name: "EUR / JPY exchange rate", what: "how many yen one euro buys (ECB reference rate).", drivers: ["ECB vs Bank of Japan policy divergence", "Risk sentiment (yen safe-haven flows)", "Japan yield-curve-control / policy shifts"], impact: "Relevant to Japanese reinsurer capacity and JPY cross-currency exposure on treaties with Japanese cedents or capacity providers." },
    EURCHF: { name: "EUR / CHF exchange rate", what: "how many Swiss francs one euro buys (ECB reference rate).", drivers: ["SNB policy and FX-intervention stance", "Risk-off flows into the franc", "Euro-area vs Swiss growth differential"], impact: "The franc is a classic safe-haven; sharp moves signal risk-off, relevant to capacity and capital sentiment in the reinsurance market." },
    EURINR: { name: "EUR / INR exchange rate", what: "how many Indian rupees one euro buys (ECB reference rate).", drivers: ["RBI policy and intervention", "India current-account and oil-import dynamics", "Risk sentiment toward emerging markets", "EUR/USD and USD/INR pass-through"], impact: "Relevant to India-linked business (fronting, cedents, offshore operations) and INR-denominated premium/claim flows." },
    XAU: { name: "Gold spot price", what: "the USD spot price of one troy ounce of gold.", drivers: ["Real interest-rate expectations (lower real rates lift gold)", "Inflation and safe-haven demand", "Central-bank gold purchases", "USD strength (stronger dollar pressures gold)"], impact: "A risk-off and inflation-hedge signal; large moves often coincide with capital flight to safety, which can tighten reinsurance capacity." },
    XAG: { name: "Silver spot price", what: "the USD spot price of one troy ounce of silver.", drivers: ["Industrial demand and precious-metal sentiment", "Gold/precious-metal correlations", "Risk-on/off flows"], impact: "A secondary precious-metals sentiment indicator; less directly material but useful as a cross-check on risk appetite." },
  };
  const WHY_EVIDENCE = [
    { label: "Fed FOMC calendar & minutes", url: "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm" },
    { label: "ECB monetary-policy meetings", url: "https://www.ecb.europa.eu/press/calendars/mgcgc/html/index.en.html" },
    { label: "BoE Monetary Policy Committee", url: "https://www.bankofengland.co.uk/monetary-policy/upcoming-mpc-dates" },
    { label: "US CPI (BLS)", url: "https://www.bls.gov/cpi/" },
    { label: "UK CPI (ONS)", url: "https://www.ons.gov.uk/economy/inflationandpriceindices" },
    { label: "US payrolls (BLS)", url: "https://www.bls.gov/news.release/empsit.toc.htm" },
    { label: "Economic calendar (Trading Economics)", url: "https://tradingeconomics.com/calendar" },
    { label: "Reinsurance news headlines", url: "#news" },
  ];

  function macroPoint(key) {
    if (MACRO.yields[key]) { const d = MACRO.yields[key]; return { cur: d.cur, prev: d.prev, unit: "%", chg: (d.cur - d.prev) * 100, chgUnit: "bp", date: d.date, src: key.startsWith("US") ? "US Treasury" : "ECB yield curve", srcUrl: key.startsWith("US") ? "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve" : "https://www.ecb.europa.eu/stats/financial_markets_and_interest_rates/euro_area_yield_curves/html/index.en.html" }; }
    if (MACRO.fx[key]) { const d = MACRO.fx[key]; return { cur: d.cur, prev: d.prev, unit: "", chg: d.prev ? (d.cur - d.prev) / d.prev * 100 : 0, chgUnit: "%", date: d.date, src: "ECB reference rate", srcUrl: "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html" }; }
    if (MACRO.metals[key]) { const d = MACRO.metals[key]; return { cur: d.cur, prev: null, unit: "$/oz", chg: null, chgUnit: "", date: d.date, src: "gold-api", srcUrl: "https://gold-api.com" }; }
    return null;
  }

  const WHY_ORDER = ["US2Y","US5Y","US10Y","US30Y","EU2Y","EU5Y","EU10Y","EU30Y","EURGBP","GBPUSD","EURUSD","EURJPY","EURCHF","EURINR","XAU","XAG"];
  function populateWhyPicker() {
    const pick = el("whyPicker"); if (!pick) return;
    const avail = WHY_ORDER.filter((k) => macroPoint(k));
    pick.innerHTML = avail.map((k) => `<option value="${k}">${MACRO_KB[k].name}</option>`).join("");
    if (avail.length) pick.value = avail.includes("US10Y") ? "US10Y" : avail[0];
  }
  function renderWhy(key) {
    const kb = MACRO_KB[key]; if (!kb) return;
    const d = macroPoint(key); const box = el("whyResult");
    if (!d) { box.innerHTML = `<div class="qa-empty">No live data for ${esc(kb.name)} yet — open the site in your browser or refresh.</div>`; return; }
    const dp = key.startsWith("X") ? 2 : (MACRO.fx[key] ? 4 : 2);
    const valStr = (key.startsWith("X") ? "$" : "") + d.cur.toFixed(dp) + (d.unit ? " " + d.unit : "");
    const dir = dirOf(d.chg || 0);
    const chgStr = d.chg == null ? "no previous value published" : (d.chg >= 0 ? "+" : "") + d.chg.toFixed(key.startsWith("US") || key.startsWith("EU") ? 1 : 2) + " " + d.chgUnit;
    const dirWord = d.chg == null ? "stood at" : (dir === "up" ? "rose" : dir === "down" ? "fell" : "barely moved");
    box.innerHTML = `<div class="why-block">
      <div class="why-row"><div class="why-label">What happened <span class="tier-inline t1">Tier 1 · fact</span></div><div class="why-body"><strong>${esc(kb.name)}</strong> ${dirWord} to <span class="mono">${esc(valStr)}</span> on <span class="mono">${esc(d.date || "—")}</span>.</div></div>
      <div class="why-row"><div class="why-label">Market move <span class="tier-inline t1">Tier 1 · fact</span></div><div class="why-body">Change versus previous published value: <span class="mono">${esc(chgStr)}</span>. <span class="mono" style="color:${dir === 'up' ? 'var(--up)' : dir === 'down' ? 'var(--down)' : 'var(--text-mute)'}">${arrow(dir)}</span></div></div>
      <div class="why-row"><div class="why-label">What normally drives this <span class="tier-inline t3">Tier 3 · interpretation</span></div><div class="why-body">${esc(kb.name)} is ${esc(kb.what)} Common drivers:<ul>${kb.drivers.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>These are the generic forces that normally move this market — <strong>not today's cause</strong>.</div></div>
      <div class="why-row"><div class="why-label">Evidence needed to establish why <span class="tier-inline t2">Tier 2 · sources</span></div><div class="why-body">To establish the real driver, check the latest releases against the move:<ul>${WHY_EVIDENCE.map((s) => `<li><a href="${s.url}" ${s.url === "#news" ? "data-jump=\"news\"" : "target=\"_blank\" rel=\"noopener\""}>${esc(s.label)}</a></li>`).join("")}</ul></div></div>
      <div class="why-row"><div class="why-label">Why it matters to a reinsurer <span class="tier-inline t3">Tier 3 · interpretation</span></div><div class="why-body">${kb.impact}</div></div>
      <div class="why-row"><div class="why-label">Source</div><div class="why-body"><a href="${esc(d.srcUrl)}" target="_blank" rel="noopener">${esc(d.src)}</a></div></div>
    </div>`;
  }
  function initWhy() {
    el("whyBtn").addEventListener("click", () => renderWhy(el("whyPicker").value));
    el("whyPicker").addEventListener("change", () => renderWhy(el("whyPicker").value));
  }

  // ---------- Earthquakes (USGS — CORS-enabled) ----------
  async function fetchQuakes() {
    const url = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson";
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error("USGS " + res.status);
    return res.json();
  }
  function renderQuakes(data) {
    const feats = (data.features || []).slice();
    feats.sort((a, b) => (b.properties.mag || 0) - (a.properties.mag || 0));
    const top = feats.slice(0, 16);
    const cls = (m) => m >= 6 ? "red" : m >= 5 ? "orange" : m >= 4 ? "yellow" : "green";
    el("quakeList").innerHTML = top.length ? top.map((f) => {
      const p = f.properties;
      return `<a class="cat-item" href="${esc(p.url)}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit">
        <span class="cat-mag ${cls(p.mag)}">${(p.mag || 0).toFixed(1)}</span>
        <span style="flex:1;min-width:0"><span class="cat-place">${esc(p.place || "Unknown")}</span><span class="cat-detail"> · ${relTime(new Date(p.time).toISOString())}</span></span>
        <span class="cat-type">USGS</span>
      </a>`;
    }).join("") : `<div class="empty-state">No significant earthquakes in the past day.</div>`;
    el("catBadge").textContent = feats.length;
  }

  // ---------- GDACS (rss2json) ----------
  async function fetchRSS(name, feedUrl) {
    const u = "https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(feedUrl);
    const res = await fetch(u, { cache: "no-store" });
    if (!res.ok) throw new Error("RSS " + res.status);
    const j = await res.json();
    if (j.status !== "ok") throw new Error("RSS status " + (j.message || ""));
    return j.items || [];
  }
  function renderGDACS(items) {
    const top = items.slice(0, 14);
    el("gdacsList").innerHTML = top.length ? top.map((it) => {
      let level = "info", lbl = "Alert";
      const t = it.title || "";
      if (/^red/i.test(t)) { level = "down"; lbl = "Red"; }
      else if (/^orange/i.test(t)) { level = "cat"; lbl = "Orange"; }
      else if (/^green/i.test(t)) { level = "up"; lbl = "Green"; }
      const title = t.replace(/^(red|orange|green)\s*/i, "");
      return `<a class="cat-item" href="${esc(it.link)}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit">
        <span class="cat-mag ${level === 'info' ? 'green' : level}" style="width:auto;padding:3px 8px;font-size:9px">${lbl}</span>
        <span style="flex:1;min-width:0"><span class="cat-place">${esc(stripHtml(title))}</span><span class="cat-detail"> · ${timeAgo(it.pubDate)}</span></span>
        <span class="cat-type">GDACS</span>
      </a>`;
    }).join("") : `<div class="empty-state">No GDACS alerts.</div>`;
  }
  function renderNews(items, containerId, source) {
    const c = el(containerId);
    if (!items.length) { c.innerHTML = `<div class="empty-state">No headlines.</div>`; return; }
    c.innerHTML = items.slice(0, 12).map((it) => {
      const snip = (function () { const s = stripHtml(it.description); return s.length > 150 ? s.slice(0, 150).replace(/\s+\S*$/, "") + "…" : s; })();
      return `<a class="news-item" href="${esc(it.link)}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit">
        <div class="news-meta"><div class="news-date">${relTime(it.pubDate)}</div><span class="news-tag">${source}</span></div>
        <div style="flex:1;min-width:0"><div class="news-title">${esc(stripHtml(it.title))}</div>${snip ? `<div class="news-snippet">${esc(snip)}</div>` : ""}<div class="news-src">${source}</div></div>
      </a>`;
    }).join("");
  }

  // ---------- Topbar meta ----------
  function renderMeta() {
    const now = new Date();
    const time = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    const date = now.toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short" });
    const uk = new Date(now.toLocaleString("en-GB", { timeZone: "Europe/London" }));
    const open = uk.getDay() >= 1 && uk.getDay() <= 5 && uk.getHours() >= 8 && uk.getHours() < 17;
    el("topbarMeta").innerHTML = `
      <div class="meta-item"><span class="meta-label">London</span><span class="meta-value">${date} · ${time}</span></div>
      <div class="meta-item"><span class="meta-label">UK Market</span><span class="meta-value" style="color:${open ? 'var(--up)' : 'var(--text-mute)'}">${open ? "Open" : "Closed"}</span></div>
    `;
  }

  // ---------- Learning ----------
  function renderLearning() {
    const idx = D.todayIndex();
    const today = D.CURRICULUM[idx];
    el("todayLesson").innerHTML = `
      <div class="lesson-card">
        <div class="lesson-day">Day ${idx + 1} of ${D.CURRICULUM.length} · Today's tidbit</div>
        <div class="lesson-title">${esc(today.title)}</div>
        <span class="lesson-domain">${today.domain}</span>
        <div class="lesson-body"><p>${esc(today.body)}</p></div>
      </div>`;
    el("curriculumGrid").innerHTML = D.CURRICULUM.map((c, i) =>
      `<div class="curriculum-chip ${i === idx ? "active" : ""}" data-i="${i}">
        <div class="c-day">Day ${i + 1} · ${c.domain}</div>
        <div class="c-title">${esc(c.title)}</div>
      </div>`
    ).join("");
    document.querySelectorAll(".curriculum-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const c = D.CURRICULUM[+chip.dataset.i];
        el("todayLesson").innerHTML = `<div class="lesson-card"><div class="lesson-day">Day ${(+chip.dataset.i) + 1} · ${c.domain}</div><div class="lesson-title">${esc(c.title)}</div><span class="lesson-domain">${c.domain}</span><div class="lesson-body"><p>${esc(c.body)}</p></div></div>`;
      });
    });
  }

  // ---------- COO toolkit ----------
  function renderCOO() {
    el("marketWatch").innerHTML = D.MARKET_WATCH.map((m) =>
      `<li><a href="${esc(m.url)}" target="_blank" rel="noopener">${esc(m.name)}</a><div class="ll-note">${esc(m.note)}</div></li>`
    ).join("");
    el("renewalTable").innerHTML = `<tr><th>Date</th><th>Season</th><th>Notes</th></tr>` +
      D.RENEWAL_CALENDAR.map((r) => `<tr><td class="num">${esc(r.date)}</td><td>${esc(r.name)}</td><td style="color:var(--text-dim)">${esc(r.note)}</td></tr>`).join("");
    el("regTable").innerHTML = `<tr><th>Authority</th><th>Notes</th></tr>` +
      D.REGULATORS.map((r) => `<tr><td><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.name)}</a><div style="font-size:11px;color:var(--text-mute);margin-top:2px">${esc(r.role)}</div></td><td style="color:var(--text-dim)">${esc(r.note)}</td></tr>`).join("");
  }

  // ---------- Q&A ----------
  function answerQA(query) {
    const q = query.toLowerCase().trim();
    if (!q) return null;
    let best = null, bestScore = 0;
    D.KNOWLEDGE.forEach((k) => {
      let score = 0;
      k.keywords.forEach((kw) => {
        if (q.includes(kw.toLowerCase())) score += kw.split(" ").length * 2 + 1;
      });
      k.q.toLowerCase().split(/\W+/).forEach((w) => { if (w.length > 3 && q.includes(w)) score += 1; });
      if (score > bestScore) { bestScore = score; best = k; }
    });
    return bestScore > 0 ? best : null;
  }
  function runQA(query) {
    const box = el("qaResult");
    const k = answerQA(query);
    if (!k) {
      box.innerHTML = `<div class="qa-answer"><div class="qa-q">No direct match</div><div class="qa-q-text">${esc(query)}</div>
        <div class="qa-a-text">That topic isn't in the curated knowledge base yet. Try one of the suggested topics below, or ask me directly in chat — I'll research the live answer for you (current sanctions, a specific broker's status, country-specific access rules, etc.).</div></div>`;
      return;
    }
    box.innerHTML = `<div class="qa-answer"><div class="qa-q">Your question</div><div class="qa-q-text">${esc(query)}</div>
      <div class="qa-a-text">${esc(k.a)}</div>
      <div class="qa-sources">From the ReinsurePulse knowledge base · topic: ${esc(k.q)}</div></div>`;
  }
  function initQA() {
    const chips = ["When do I need a fronting company?", "Sanctions in reinsurance", "How to read a treaty statement", "Cayman CIMA regulation", "Dubai DIFC / DFSA rules", "Evaluate a capacity provider", "Parametric insurance", "Reinsurance renewal seasons"];
    el("qaChips").innerHTML = chips.map((c) => `<span class="qa-chip">${esc(c)}</span>`).join("");
    el("qaChips").addEventListener("click", (e) => {
      if (e.target.classList.contains("qa-chip")) { el("qaInput").value = e.target.textContent; runQA(e.target.textContent); }
    });
    el("qaBtn").addEventListener("click", () => runQA(el("qaInput").value));
    el("qaInput").addEventListener("keydown", (e) => { if (e.key === "Enter") runQA(el("qaInput").value); });
  }

  // ---------- Skeletons ----------
  function skeletons() {
    ["feed-artemis", "feed-reins", "feed-ij"].forEach((id) => {
      el(id).innerHTML = Array(5).fill('<div class="news-item" style="display:block"><div class="skeleton sk-line" style="width:30%"></div><div class="skeleton sk-line"></div><div class="skeleton sk-line" style="width:80%"></div></div>').join("");
    });
    el("quakeList").innerHTML = Array(6).fill('<div class="skeleton sk-line" style="margin:10px 12px"></div>').join("");
    el("gdacsList").innerHTML = Array(6).fill('<div class="skeleton sk-line" style="margin:10px 12px"></div>').join("");
    el("yieldTable").innerHTML = `<div class="skeleton sk-line" style="margin:10px 12px"></div>`.repeat(8);
    el("fxGoldTable").innerHTML = `<div class="skeleton sk-line" style="margin:10px 12px"></div>`.repeat(8);
    el("macroKpis").innerHTML = Array(5).fill('<div class="kpi"><div class="skeleton sk-line" style="width:50%"></div><div class="skeleton sk-line" style="width:70%;height:24px;margin-top:6px"></div></div>').join("");
  }

  // ---------- Load pipeline: cache first, then live ----------
  function renderFromCache(c) {
    if (!c) return;
    if (c.quakes) renderQuakes(c.quakes);
    if (c.gdacs) renderGDACS(c.gdacs);
    if (c.artemis) renderNews(c.artemis, "feed-artemis", "Artemis");
    if (c.reins) renderNews(c.reins, "feed-reins", "ReNews");
    if (c.ij) renderNews(c.ij, "feed-ij", "InsJournal");
    updatedText("newsUpdated", c.newsDate);
    updatedText("catUpdated", c.catDate);
  }

  async function loadAll() {
    renderMeta();
    renderLearning();
    renderCOO();
    initQA();
    initWhy();
    skeletons();
    const cache = readCache();
    renderFromCache(cache);
    loadMacro(); // live macro data (Treasury/ECB/gold) — renders when resolved

    const now = new Date().toISOString();
    const tasks = [
      fetchQuakes().then((d) => { renderQuakes(d); return { key: "quakes", val: d, date: now }; }).catch((e) => null),
      fetchRSS("gdacs", "https://www.gdacs.org/xml/rss.xml").then((d) => { renderGDACS(d); return { key: "gdacs", val: d, date: now }; }).catch((e) => null),
      fetchRSS("artemis", "https://www.artemis.bm/feed/").then((d) => { renderNews(d, "feed-artemis", "Artemis"); return { key: "artemis", val: d, date: now }; }).catch((e) => null),
      fetchRSS("reins", "https://www.reinsurancene.ws/feed/").then((d) => { renderNews(d, "feed-reins", "ReNews"); return { key: "reins", val: d, date: now }; }).catch((e) => null),
      fetchRSS("ij", "https://www.insurancejournal.com/feed/").then((d) => { renderNews(d, "feed-ij", "InsJournal"); return { key: "ij", val: d, date: now }; }).catch((e) => null),
    ];

    const results = await Promise.all(tasks);
    const next = { ...cache };
    let newsDate = cache.newsDate, catDate = cache.catDate;
    results.forEach((r) => {
      if (!r) return;
      next[r.key] = r.val;
      if (["artemis", "reins", "ij"].includes(r.key)) { next[r.key + "Date"] = r.date; newsDate = r.date; }
      if (["quakes", "gdacs"].includes(r.key)) { catDate = r.date; }
    });
    next.newsDate = next.newsDate || newsDate;
    next.catDate = next.catDate || catDate;
    writeCache(next);
    updatedText("newsUpdated", next.newsDate);
    updatedText("catUpdated", next.catDate);
  }

  el("refreshBtn").addEventListener("click", () => {
    el("refreshBtn").style.transform = "rotate(360deg)";
    el("refreshBtn").style.transition = "transform 0.6s ease";
    setTimeout(() => { el("refreshBtn").style.transform = ""; }, 650);
    loadAll();
  });

  loadAll();
  setInterval(renderMeta, 60000);
  // auto-refresh feeds every 30 minutes
  setInterval(loadAll, 30 * 60 * 1000);

  // Register service worker so the app installs and opens offline (shell only).
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }
})();
