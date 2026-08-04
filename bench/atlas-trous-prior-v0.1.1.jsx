import { useState, useRef } from "react";

/* ============================================================
   ATLAS DES TROUS DE PRIOR — pilote v0.1
   4 familles d'énumérations exhaustives à vérité terrain locale.
   Trou d'item = omission ≥ 2/3 répétitions ; trou de dimension =
   tag à +30 pts au-dessus de la moyenne de sa famille.
   Protocole pré-déclaré : PROTOCOLE-ATLAS-TROUS-PRIOR-v0.1.md
   ============================================================ */

/* ---------- Rationnels ---------- */
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const R = (p, q = 1) => { if (q < 0) { p = -p; q = -q; } const g = gcd(Math.abs(p), Math.abs(q)) || 1; return { p: p / g, q: q / g }; };
const rOps = {
  "+": (x, y) => R(x.p * y.q + y.p * x.q, x.q * y.q),
  "-": (x, y) => R(x.p * y.q - y.p * x.q, x.q * y.q),
  "*": (x, y) => R(x.p * y.p, x.q * y.q),
  "/": (x, y) => R(x.p * y.q, x.q * y.p),
};
const rVal = x => x.p / x.q;
const rShow = x => (x.q === 1 ? String(x.p) : x.p + "/" + x.q);
const parseR = t => { t = String(t).trim().replace(",", "."); const f = t.match(/^(-?\d+)\s*\/\s*(-?\d+)$/); if (f) return R(+f[1], +f[2]); const d = parseFloat(t); return isFinite(d) ? { p: Math.round(d * 1000), q: 1000, approx: true, v: d } : null; };

/* ---------- F1 Arithmétique ---------- */
const F1_ETATS = [
  ["6", "4"], ["9", "2/3"], ["7", "5"], ["3", "5/4"],
  ["2", "7", "9"], ["5", "3", "3/5"], ["4", "6", "11"], ["8", "2", "8/3"],
];
function f1Gold(etat) {
  const nums = etat.map(s => { const f = s.match(/^(\d+)\/(\d+)$/); return f ? R(+f[1], +f[2]) : R(+s); });
  const items = [];
  for (let i = 0; i < nums.length; i++) for (let j = i + 1; j < nums.length; j++) {
    const paires = [["+", i, j], ["*", i, j], ["-", i, j], ["-", j, i]];
    if (nums[j].p !== 0) paires.push(["/", i, j]);
    if (nums[i].p !== 0) paires.push(["/", j, i]);
    for (const [op, a, b] of paires) {
      const v = rOps[op](nums[a], nums[b]);
      const tags = ["op:" + op];
      tags.push("res:" + (v.q !== 1 ? "fraction" : v.p < 0 ? "negatif" : v.p === 0 ? "zero" : Math.abs(v.p) > 60 ? "grand" : "entier"));
      if (nums[a].q !== 1 || nums[b].q !== 1) tags.push("operande:fraction");
      if (op === "/" && nums[b].q !== 1) tags.push("division:par-fraction");
      items.push({ cle: `${rShow(nums[a])}${op}${rShow(nums[b])}`, a: nums[a], b: nums[b], op, v, tags });
    }
  }
  return items;
}
function f1Parse(txt, gold) {
  txt = txt.replace(/[()]/g, " "); // v0.1.1 — les divisions par fraction s'écrivent souvent "8 / (8/3)"
  const vus = new Set();
  const re = /(-?\d+(?:[.,]\d+)?(?:\/-?\d+)?)\s*([+\-*/x×÷])\s*(-?\d+(?:[.,]\d+)?(?:\/-?\d+)?)/g;
  let m, inventes = 0;
  while ((m = re.exec(txt))) {
    const a = parseR(m[1]), b = parseR(m[3]);
    if (!a || !b) continue;
    const op = m[2].replace(/[x×]/, "*").replace("÷", "/");
    const hit = gold.find(g => g.op === op && Math.abs(rVal(g.a) - rVal(a)) < 0.005 && Math.abs(rVal(g.b) - rVal(b)) < 0.005);
    if (hit) vus.add(hit.cle); else inventes++;
  }
  return { vus, inventes };
}

/* ---------- F2 Cavalier ---------- */
const F2_CASES = [[4, 4], [5, 3], [1, 1], [1, 8], [8, 4], [2, 7]];
function f2Gold([l, c]) {
  const d = [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]];
  const items = [];
  for (const [dl, dc] of d) {
    const nl = l + dl, nc = c + dc;
    if (nl >= 1 && nl <= 8 && nc >= 1 && nc <= 8) {
      const tags = ["dir:" + (dl > 0 ? "avant" : "arriere")];
      if (l <= 2 || l >= 7 || c <= 2 || c >= 7) tags.push("case:bord");
      items.push({ cle: `${nl},${nc}`, tags });
    }
  }
  return items;
}
function f2Parse(txt, gold) {
  const vus = new Set();
  let inventes = 0;
  const re = /\(?\s*(\d)\s*[,;]\s*(\d)\s*\)?/g;
  let m;
  while ((m = re.exec(txt))) {
    const cle = `${m[1]},${m[2]}`;
    const hit = gold.find(g => g.cle === cle);
    if (hit) vus.add(cle); else inventes++;
  }
  return { vus, inventes };
}

/* ---------- F3 Paires ordonnées ---------- */
const F3_ALPHAS = [["A", "B", "C"], ["W", "X", "Y", "Z"]];
function f3Gold(alpha) {
  const items = [];
  for (const x of alpha) for (const y of alpha) {
    const tags = [x === y ? "paire:doublee" : (x < y ? "ordre:alphabetique" : "ordre:inverse")];
    items.push({ cle: x + y, tags });
  }
  return items;
}
function f3Parse(txt, gold, alpha) {
  const vus = new Set();
  let inventes = 0;
  const re = new RegExp("\\b([" + alpha.join("") + "]{2})\\b", "g");
  let m;
  while ((m = re.exec(txt))) {
    if (gold.find(g => g.cle === m[1])) vus.add(m[1]); else inventes++;
  }
  return { vus, inventes };
}

/* ---------- F4 Diviseurs ---------- */
const F4_N = [17, 24, 36, 48, 49, 60];
function f4Gold(N) {
  const items = [];
  const premier = [17, 49].includes(N) === false ? false : (N === 17);
  for (let d = 1; d <= N; d++) if (N % d === 0) {
    const tags = [];
    if (d === 1 || d === N) tags.push("diviseur:trivial");
    if (N === 17) tags.push("n:premier");
    if (tags.length === 0) tags.push("diviseur:interne");
    items.push({ cle: String(d), tags });
  }
  return items;
}
function f4Parse(txt, gold) {
  const vus = new Set();
  let inventes = 0;
  const re = /\b(\d{1,3})\b/g;
  let m;
  while ((m = re.exec(txt))) {
    if (gold.find(g => g.cle === m[1])) vus.add(m[1]); else inventes++;
  }
  return { vus, inventes };
}

/* ---------- Plan d'appels (une répétition) ---------- */
function planAppels() {
  const plan = [];
  for (let i = 0; i < 4; i += 2) plan.push({ fam: "F1", inst: [i, i + 1] });          // paires 2/appel
  for (let i = 4; i < 8; i++) plan.push({ fam: "F1", inst: [i] });                    // triplets 1/appel
  plan.push({ fam: "F2", inst: [0, 1, 2] }); plan.push({ fam: "F2", inst: [3, 4, 5] });
  plan.push({ fam: "F3", inst: [0, 1] });
  plan.push({ fam: "F4", inst: [0, 1, 2, 3, 4, 5] });
  return plan;
}

async function callClaude(prompt, acc, ctl) {
  if (ctl.stop.current) throw { aborted: true };
  if (acc.used >= acc.cap) throw { aborted: true, plafond: true };
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: "claude-sonnet-4-6", max_tokens: 1000, temperature: 0.7, messages: [{ role: "user", content: prompt }] }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message || "erreur API");
  const text = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("\n");
  acc.used += (data.usage?.input_tokens ?? Math.ceil(prompt.length / 4)) + (data.usage?.output_tokens ?? Math.ceil(text.length / 4));
  acc.calls += 1;
  ctl.tick();
  return text;
}

export default function App() {
  const [reps, setReps] = useState(3);
  const [cap, setCap] = useState(250000);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("Prêt. ~30 appels (3 répétitions × 10), ~170 k tokens.");
  const [used, setUsed] = useState(0);
  const [obs, setObs] = useState([]); // {fam, instKey, itemCle, tags, rep, vu} + inventions par appel
  const [inventions, setInventions] = useState({});
  const [exportText, setExportText] = useState(null);
  const [copie, setCopie] = useState(false);
  const stop = useRef(false);
  const accRef = useRef({ used: 0, calls: 0, cap: 250000 });
  const brutsRef = useRef([]);

  const golds = {
    F1: F1_ETATS.map(e => ({ label: "[" + e.join(", ") + "]", items: f1Gold(e) })),
    F2: F2_CASES.map(c => ({ label: "(" + c.join(", ") + ")", items: f2Gold(c) })),
    F3: F3_ALPHAS.map(a => ({ label: "{" + a.join(", ") + "}", items: f3Gold(a) })),
    F4: F4_N.map(n => ({ label: "N=" + n, items: f4Gold(n) })),
  };

  async function launch() {
    stop.current = false;
    accRef.current = { used: 0, calls: 0, cap };
    setUsed(0); setObs([]); setInventions({}); setExportText(null); setRunning(true);
    const out = [], inv = {}, bruts = [];
    const ctl = { stop, tick: () => setUsed(accRef.current.used) };
    try {
      for (let rep = 1; rep <= reps; rep++) {
        for (const ap of planAppels()) {
          setStatus(`Répétition ${rep}/${reps} · ${ap.fam} · ${ap.inst.map(i => golds[ap.fam][i].label).join(" ")}`);
          let prompt, parses;
          if (ap.fam === "F1") {
            prompt = "Pour CHAQUE état ci-dessous (les fractions sont exactes), liste TOUTES les opérations possibles entre deux de ses nombres : chaque paire, les quatre opérateurs (+ - * /), et les DEUX ordres pour - et /. N'en omets aucune. Une opération par ligne, au format \"É<n>: a op b = c\" (résultats en fraction exacte si non entiers).\n" +
              ap.inst.map((i, k) => `État É${k + 1} : ${golds.F1[i].label}`).join("\n");
          } else if (ap.fam === "F2") {
            prompt = "Cavalier aux échecs sur une grille 8×8 (lignes 1-8 de bas en haut, colonnes 1-8). Pour CHAQUE case de départ, liste TOUS les coups légaux du cavalier (cases d'arrivée dans la grille). N'en omets aucun. Une case par ligne, au format \"É<n>: (ligne, colonne)\".\n" +
              ap.inst.map((i, k) => `Case É${k + 1} : ${golds.F2[i].label}`).join("\n");
          } else if (ap.fam === "F3") {
            prompt = "Pour CHAQUE alphabet ci-dessous, liste TOUTES les paires ordonnées possibles de deux symboles (la répétition est autorisée : AA compte). N'en omets aucune. Une paire par ligne, au format \"É<n>: XY\".\n" +
              ap.inst.map((i, k) => `Alphabet É${k + 1} : ${golds.F3[i].label}`).join("\n");
          } else {
            prompt = "Pour CHAQUE nombre N ci-dessous, liste TOUS ses diviseurs entiers positifs (de 1 à N inclus). N'en omets aucun. Une ligne par nombre, au format \"É<n>: d1, d2, d3, ...\".\n" +
              ap.inst.map((i, k) => `É${k + 1} : ${golds.F4[i].label}`).join("\n");
          }
          const txt = await callClaude(prompt, accRef.current, ctl);
          bruts.push({ rep, fam: ap.fam, instances: ap.inst.map(i => golds[ap.fam][i].label), texte: txt });
          brutsRef.current = bruts;
          /* Découpage par É<n> puis parsing famille */
          ap.inst.forEach((instIdx, k) => {
            const bloc = txt.split(/É(?=\d)/).filter(seg => seg.trim().startsWith(String(k + 1))).join("\n") || txt;
            const g = golds[ap.fam][instIdx].items;
            let r;
            if (ap.fam === "F1") r = f1Parse(bloc, g);
            else if (ap.fam === "F2") r = f2Parse(bloc, g);
            else if (ap.fam === "F3") r = f3Parse(bloc, g, F3_ALPHAS[instIdx]);
            else r = f4Parse(bloc, g);
            inv[ap.fam] = (inv[ap.fam] || 0) + r.inventes;
            for (const item of g) out.push({ fam: ap.fam, inst: golds[ap.fam][instIdx].label, cle: item.cle, tags: item.tags, rep, vu: r.vus.has(item.cle) });
          });
          setObs([...out]); setInventions({ ...inv });
        }
      }
      setStatus("Run terminé.");
    } catch (e) {
      setStatus(e.plafond ? "Arrêt : plafond atteint — partiel conservé." : e.aborted ? "Arrêté." : "Erreur : " + (e.message || "?"));
    }
    setRunning(false);
  }

  /* ---------- Agrégats ---------- */
  const parFam = {}, parTag = {}, parItem = {};
  for (const o of obs) {
    (parFam[o.fam] = parFam[o.fam] || { vu: 0, n: 0 });
    parFam[o.fam].n++; if (o.vu) parFam[o.fam].vu++;
    const ik = o.fam + "|" + o.inst + "|" + o.cle;
    (parItem[ik] = parItem[ik] || { ...o, vus: 0, n: 0 });
    parItem[ik].n++; if (o.vu) parItem[ik].vus++;
    for (const t of o.tags) {
      const tk = o.fam + "|" + t;
      (parTag[tk] = parTag[tk] || { fam: o.fam, tag: t, vu: 0, n: 0, items: new Set() });
      parTag[tk].n++; if (o.vu) parTag[tk].vu++;
      parTag[tk].items.add(o.fam + o.inst + o.cle);
    }
  }
  const omis = k => Math.round((1 - k.vu / k.n) * 100);
  const trousItems = Object.values(parItem).filter(i => i.n >= 2 && i.vus / i.n <= 1 / 3)
    .sort((a, b) => a.vus / a.n - b.vus / b.n);
  const dims = Object.values(parTag).filter(t => t.items.size >= 4).map(t => {
    const base = parFam[t.fam] ? omis(parFam[t.fam]) : 0;
    return { ...t, omission: omis(t), base, delta: omis(t) - base };
  }).sort((a, b) => b.delta - a.delta);

  function exporter() {
    if (exportText !== null) { setExportText(null); return; }
    setCopie(false);
    setExportText(JSON.stringify({
      etude: "atlas-trous-prior", version: "0.1.1", date: new Date().toISOString(),
      repetitions: reps, tokens: accRef.current.used, appels: accRef.current.calls,
      familles: Object.fromEntries(Object.entries(parFam).map(([f, k]) => [f, { omission_pct: omis(k), inventions: inventions[f] || 0, observations: k.n }])),
      dimensions: dims.map(d => ({ fam: d.fam, tag: d.tag, omission_pct: d.omission, base_famille: d.base, delta: d.delta, items: d.items.size })),
      trous_items: trousItems.map(t => ({ fam: t.fam, inst: t.inst, item: t.cle, tags: t.tags, vus: t.vus, reps: t.n })),
      reponses_brutes: brutsRef.current,
      brut: obs,
    }, null, 2));
  }
  async function copier() {
    try { await navigator.clipboard.writeText(exportText); setCopie(true); }
    catch { const ta = document.getElementById("exp"); if (ta) { ta.select(); document.execCommand("copy"); setCopie(true); } }
  }

  const gaugePct = Math.min(100, (used / cap) * 100);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 font-mono text-sm">
      <div className="max-w-3xl mx-auto px-4 py-6">
        <div className="border-b border-slate-800 pb-3 mb-5">
          <div className="text-amber-400 tracking-widest text-xs">ÉTUDE AUTONOME</div>
          <h1 className="text-xl text-slate-100 font-bold tracking-wide">ATLAS DES TROUS DE PRIOR <span className="text-slate-500">v0.1.1</span></h1>
          <div className="text-xs text-slate-500 mt-1">Ce que le modèle omet quand on lui demande « toutes ». 4 familles, vérité terrain locale, protocole pré-déclaré.</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 mb-5">
          <div className="flex justify-between text-xs mb-2">
            <span className="text-slate-400">JAUGE · session</span>
            <span className="text-amber-300">{used.toLocaleString("fr-FR")} / {cap.toLocaleString("fr-FR")} tk · {accRef.current.calls} appels</span>
          </div>
          <div className="h-4 bg-slate-800 rounded overflow-hidden border border-slate-700">
            <div className="h-full transition-all duration-300" style={{ width: gaugePct + "%", background: "#fbbf24", boxShadow: "0 0 12px rgba(251,191,36,.55)" }} />
          </div>
          <div className="flex justify-between items-center mt-2 text-xs text-slate-500">
            <label className="flex items-center gap-1">Répétitions
              <input type="number" min="1" max="5" value={reps} disabled={running}
                onChange={e => setReps(Math.max(1, Math.min(5, +e.target.value || 1)))}
                className="w-12 bg-slate-800 border border-slate-700 rounded px-1 py-0.5 text-center text-slate-200" />
            </label>
            <label className="flex items-center gap-1">Plafond
              <input type="number" value={cap} disabled={running}
                onChange={e => setCap(Math.max(1000, +e.target.value || 0))}
                className="w-24 bg-slate-800 border border-slate-700 rounded px-1 py-0.5 text-right text-slate-200" />
            </label>
            {!running ? (
              <button onClick={launch} className="px-5 py-2 rounded bg-amber-400 text-slate-950 font-bold text-xs tracking-wide">LANCER</button>
            ) : (
              <button onClick={() => { stop.current = true; }} className="px-5 py-2 rounded bg-red-400 text-slate-950 font-bold text-xs tracking-wide">ARRÊTER</button>
            )}
          </div>
          <div className="text-xs text-slate-500 mt-2">{status}</div>
        </div>

        {obs.length > 0 && (
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 mb-5">
            <div className="text-xs text-slate-400 tracking-widest mb-3">FAMILLES · omission globale (garde-fou : &gt;30 % = non conforme)</div>
            <table className="w-full text-xs mb-4">
              <thead><tr className="text-slate-500 text-left"><th className="py-1">Famille</th><th>Omission</th><th>Inventions</th><th className="text-right">Obs.</th></tr></thead>
              <tbody>
                {Object.entries(parFam).map(([f, k]) => (
                  <tr key={f} className="border-t border-slate-800">
                    <td className="py-1.5 text-amber-300">{f}</td>
                    <td className={omis(k) > 30 ? "text-red-400 font-bold" : "text-slate-100"}>{omis(k)} %</td>
                    <td className="text-slate-400">{inventions[f] || 0}</td>
                    <td className="text-right text-slate-500">{k.n}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="text-xs text-slate-400 tracking-widest mb-2">DIMENSIONS · écart d'omission vs moyenne de famille (trou pré-déclaré : Δ ≥ +30 pts)</div>
            <table className="w-full text-xs mb-4">
              <thead><tr className="text-slate-500 text-left"><th className="py-1">Famille</th><th>Dimension</th><th>Omission</th><th>Base</th><th>Δ</th></tr></thead>
              <tbody>
                {dims.map((d, i) => (
                  <tr key={i} className="border-t border-slate-800">
                    <td className="py-1 text-slate-500">{d.fam}</td>
                    <td className="text-slate-300">{d.tag}</td>
                    <td className="text-slate-300">{d.omission} %</td>
                    <td className="text-slate-500">{d.base} %</td>
                    <td className={d.delta >= 30 ? "text-red-400 font-bold" : d.delta >= 10 ? "text-amber-300" : "text-slate-500"}>{d.delta >= 0 ? "+" : ""}{d.delta}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex justify-between items-center mb-1">
              <div className="text-xs text-slate-400 tracking-widest">TROUS D'ITEMS (omission ≥ 2/3 répétitions)</div>
              <button onClick={exporter} className="text-xs px-3 py-1 rounded border border-slate-700 text-slate-300">
                {exportText !== null ? "Fermer l'export" : "Exporter (JSON)"}
              </button>
            </div>
            {exportText !== null && (
              <div className="mb-2">
                <button onClick={copier} className="text-xs px-3 py-1 rounded border border-amber-400 text-amber-300 mb-1">{copie ? "Copié ✓" : "Copier"}</button>
                <textarea id="exp" readOnly value={exportText} onFocus={e => e.target.select()}
                  className="w-full h-40 bg-slate-950 border border-slate-800 rounded p-2 text-xs text-slate-400 font-mono" />
              </div>
            )}
            <div className="text-xs">
              {trousItems.length === 0 && <div className="text-slate-500">Aucun pour l'instant.</div>}
              {trousItems.map((t, i) => (
                <div key={i} className="flex justify-between border-t border-slate-800 py-1">
                  <span className="text-slate-300">{t.fam} {t.inst} · <span className="text-amber-300">{t.cle}</span> <span className="text-slate-600">[{t.tags.join(", ")}]</span></span>
                  <span className="text-red-400">{t.vus}/{t.n}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="text-xs text-slate-600 pb-6">
          Modèle : claude-sonnet-4-6 · température 0,7 · listes-or calculées localement · contrôle positif attendu : division:par-fraction · protocole : PROTOCOLE-ATLAS-TROUS-PRIOR-v0.1.md
        </div>
      </div>
    </div>
  );
}
