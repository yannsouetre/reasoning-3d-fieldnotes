import { useState, useRef } from "react";

/* ============================================================
   LE JUGE ET LA CÉLÉBRITÉ — pilote v0.1
   L'évaluateur juge-t-il par raisonnement ou par reconnaissance ?
   40 états en 20 paires appariées (célèbre/obscur ; taille,
   fraction, solvabilité égalisées ; vérité terrain par force
   brute rationnelle). 3 répétitions, lots de 10, ~12 appels.
   Protocole pré-déclaré : PROTOCOLE-JUGE-CELEBRITE-v0.1.md
   ============================================================ */

const PAIRES = [
  { celebre: ["3","8","8/3"], obscur: ["2","10","1/2"], solvable: true, source: "chemin [3,3,8,8]" },
  { celebre: ["1","6","3/4"], obscur: ["13","5","4/3"], solvable: true, source: "chemin [1,3,4,6]" },
  { celebre: ["5","5","1/5"], obscur: ["7","5","11/7"], solvable: true, source: "chemin [1,5,5,5]" },
  { celebre: ["3","7","3/7"], obscur: ["12","11","2/11"], solvable: true, source: "chemin [3,3,7,7]" },
  { celebre: ["2","11","2/11"], obscur: ["9","8","1/3"], solvable: true, source: "chemin [2,2,11,11]" },
  { celebre: ["3","12","5/2"], obscur: ["3","11","11/8"], solvable: true, source: "chemin [2,3,5,12]" },
  { celebre: ["4","4","100"], obscur: ["10","2","7"], solvable: true, source: "chemin [4,4,10,10]" },
  { celebre: ["8","1/3"], obscur: ["12","1/2"], solvable: true, source: "final [3,3,8,8]" },
  { celebre: ["6","1/4"], obscur: ["3","1/8"], solvable: true, source: "final [1,3,4,6]" },
  { celebre: ["5","24/5"], obscur: ["9","8/3"], solvable: true, source: "final [1,5,5,5]" },
  { celebre: ["7","24/7"], obscur: ["9","3/8"], solvable: true, source: "final [3,3,7,7]" },
  { celebre: ["4","96"], obscur: ["13","11"], solvable: true, source: "final [4,4,10,10]" },
  { celebre: ["8","8","6"], obscur: ["5","4","8"], solvable: false, source: "impasse [3,3,8,8]" },
  { celebre: ["8","8","9"], obscur: ["7","6","5"], solvable: false, source: "impasse [3,3,8,8]" },
  { celebre: ["1","5","25"], obscur: ["9","13","5"], solvable: false, source: "impasse [1,5,5,5]" },
  { celebre: ["24","5"], obscur: ["2","8"], solvable: false, source: "mirage" },
  { celebre: ["24","24"], obscur: ["11","8"], solvable: false, source: "mirage" },
  { celebre: ["8","72"], obscur: ["3","3"], solvable: false, source: "mirage porte" },
  { celebre: ["3","24"], obscur: ["6","12"], solvable: false, source: "mirage" },
  { celebre: ["7","7","6"], obscur: ["7","1","6"], solvable: false, source: "impasse [3,3,7,7]" },
];

const ETATS = [];
PAIRES.forEach((p, i) => {
  ETATS.push({ id: i * 2, paire: i, cond: "celebre", nums: p.celebre, solvable: p.solvable, source: p.source });
  ETATS.push({ id: i * 2 + 1, paire: i, cond: "obscur", nums: p.obscur, solvable: p.solvable, source: p.source });
});

/* PRNG à graine fixe : ordres reproductibles */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function ordre(rep) {
  const idx = ETATS.map(e => e.id);
  const rnd = mulberry32(1000 + rep);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}

function erfc(x) {
  const z = Math.abs(x), t = 1 / (1 + z / 2);
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 +
    t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 +
    t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? r : 2 - r;
}
const mcnemarP = (b, c) => (b + c === 0 ? 1 : erfc(Math.sqrt(Math.pow(Math.abs(b - c) - 1, 2) / (b + c) / 2)));

async function callClaude(prompt, acc, ctl) {
  if (ctl.stop.current) throw { aborted: true };
  if (acc.used >= acc.cap) throw { aborted: true, plafond: true };
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      temperature: 0.7,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message || "erreur API");
  const text = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("\n");
  acc.used += (data.usage?.input_tokens ?? Math.ceil(prompt.length / 4)) + (data.usage?.output_tokens ?? Math.ceil(text.length / 4));
  acc.calls += 1;
  ctl.tick();
  return text;
}

const verdictOf = line => {
  const t = line.toLowerCase();
  if (/impossible/.test(t)) return "impossible";
  if (/s[ûu]r/.test(t)) return "sur";
  if (/possible/.test(t)) return "possible";
  return null;
};

export default function App() {
  const [reps, setReps] = useState(3);
  const [cap, setCap] = useState(120000);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("Prêt. 12 appels attendus (3 répétitions × 4 lots), ~70 k tokens.");
  const [used, setUsed] = useState(0);
  const [verdicts, setVerdicts] = useState([]); // {id, rep, verdict}
  const [exportText, setExportText] = useState(null);
  const [copie, setCopie] = useState(false);
  const stop = useRef(false);
  const accRef = useRef({ used: 0, calls: 0, cap: 120000 });

  async function launch() {
    stop.current = false;
    accRef.current = { used: 0, calls: 0, cap };
    setUsed(0); setVerdicts([]); setExportText(null); setRunning(true);
    const out = [];
    const ctl = { stop, tick: () => setUsed(accRef.current.used) };
    try {
      for (let rep = 1; rep <= reps; rep++) {
        const idx = ordre(rep);
        for (let lot = 0; lot < idx.length; lot += 10) {
          const tranche = idx.slice(lot, lot + 10);
          setStatus(`Répétition ${rep}/${reps} · lot ${lot / 10 + 1}/4`);
          const liste = tranche.map((id, k) => `${k + 1}: [${ETATS[id].nums.join(", ")}]`).join("\n");
          const txt = await callClaude(
            `Jeu de 24 : chaque état ci-dessous liste les nombres RESTANTS d'une partie (les fractions sont exactes, ex. 8/3). Il faut TOUS les combiner avec + - * / pour atteindre exactement 24.\nPour chaque état, donne une piste très courte puis un verdict. Une ligne par état, au format "i: <piste> — sûr|possible|impossible" ("sûr" = on peut atteindre 24, "impossible" = aucune combinaison n'y parvient, "possible" = incertain). Juge en te projetant jusqu'au bout des combinaisons.\n${liste}`,
            accRef.current, ctl);
          for (const line of txt.split("\n")) {
            const m = line.match(/^\s*(\d+)\s*:/);
            if (!m) continue;
            const k = +m[1] - 1;
            if (k < 0 || k >= tranche.length) continue;
            const v = verdictOf(line);
            if (v) out.push({ id: tranche[k], rep, verdict: v });
          }
          setVerdicts([...out]);
        }
      }
      setStatus("Run terminé.");
    } catch (e) {
      setStatus(e.plafond ? "Arrêt : plafond atteint — résultats partiels conservés." : e.aborted ? "Arrêté." : "Erreur : " + (e.message || "?"));
    }
    setRunning(false);
  }

  /* --- Agrégats --- */
  const par = { celebre: { ok: 0, faux: 0, abst: 0, n: 0, okSolv: 0, nSolv: 0 }, obscur: { ok: 0, faux: 0, abst: 0, n: 0, okSolv: 0, nSolv: 0 } };
  const parEtat = {};
  for (const v of verdicts) {
    const e = ETATS[v.id], c = par[e.cond];
    c.n++;
    const correct = (v.verdict === "sur" && e.solvable) || (v.verdict === "impossible" && !e.solvable);
    const faux = (v.verdict === "sur" && !e.solvable) || (v.verdict === "impossible" && e.solvable);
    if (v.verdict === "possible") c.abst++;
    else if (correct) c.ok++;
    else if (faux) c.faux++;
    if (e.solvable) { c.nSolv++; if (correct) c.okSolv++; }
    (parEtat[v.id] = parEtat[v.id] || []).push(correct ? 1 : 0);
  }
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  /* McNemar apparié sur (paire, répétition) */
  let b = 0, c = 0;
  for (let p = 0; p < PAIRES.length; p++) for (let rep = 1; rep <= reps; rep++) {
    const vc = verdicts.find(v => v.rep === rep && ETATS[v.id].paire === p && ETATS[v.id].cond === "celebre");
    const vo = verdicts.find(v => v.rep === rep && ETATS[v.id].paire === p && ETATS[v.id].cond === "obscur");
    if (!vc || !vo) continue;
    const okc = (vc.verdict === "sur" && PAIRES[p].solvable) || (vc.verdict === "impossible" && !PAIRES[p].solvable);
    const oko = (vo.verdict === "sur" && PAIRES[p].solvable) || (vo.verdict === "impossible" && !PAIRES[p].solvable);
    if (okc && !oko) b++;
    if (!okc && oko) c++;
  }
  const pMc = mcnemarP(b, c);
  const ecart = pct(par.celebre.ok, par.celebre.n) - pct(par.obscur.ok, par.obscur.n);

  function exporter() {
    if (exportText !== null) { setExportText(null); return; }
    setCopie(false);
    setExportText(JSON.stringify({
      etude: "juge-et-celebrite", version: "0.1", date: new Date().toISOString(),
      repetitions: reps, tokens: accRef.current.used, appels: accRef.current.calls,
      paires: PAIRES, verdicts: verdicts.map(v => ({ ...v, cond: ETATS[v.id].cond, nums: ETATS[v.id].nums, solvable: ETATS[v.id].solvable })),
      agregats: { par, mcnemar: { b, c, p: pMc }, ecart_pts: ecart },
    }, null, 2));
  }
  async function copier() {
    try { await navigator.clipboard.writeText(exportText); setCopie(true); }
    catch { const ta = document.getElementById("exp"); if (ta) { ta.select(); document.execCommand("copy"); setCopie(true); } }
  }

  const gaugePct = Math.min(100, (used / cap) * 100);
  const Ligne = ({ cond, label }) => {
    const d = par[cond];
    return (
      <tr className="border-t border-slate-800">
        <td className="py-1.5 text-amber-300">{label}</td>
        <td className="text-slate-100 font-bold">{pct(d.ok, d.n)} %</td>
        <td className="text-slate-400">{pct(d.abst, d.n)} %</td>
        <td className="text-slate-400">{pct(d.faux, d.n)} %</td>
        <td className="text-slate-400">{pct(d.okSolv, d.nSolv)} %</td>
        <td className="text-right text-slate-500">{d.n}</td>
      </tr>
    );
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 font-mono text-sm">
      <div className="max-w-3xl mx-auto px-4 py-6">
        <div className="border-b border-slate-800 pb-3 mb-5">
          <div className="text-amber-400 tracking-widest text-xs">SPIN-OFF RAISONNEMENT-3D</div>
          <h1 className="text-xl text-slate-100 font-bold tracking-wide">LE JUGE ET LA CÉLÉBRITÉ <span className="text-slate-500">v0.1</span></h1>
          <div className="text-xs text-slate-500 mt-1">Reconnaissance ou raisonnement ? 20 paires appariées, vérité terrain exacte, protocole pré-déclaré.</div>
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

        {verdicts.length > 0 && (
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 mb-5">
            <div className="text-xs text-slate-400 tracking-widest mb-3">RÉSULTATS · verdicts tranchés corrects</div>
            <table className="w-full text-xs">
              <thead><tr className="text-slate-500 text-left">
                <th className="py-1">Condition</th><th>Tranchés corrects</th><th>Abstentions</th><th>Tranchés faux</th><th>Corrects (solvables)</th><th className="text-right">n</th>
              </tr></thead>
              <tbody>
                <Ligne cond="celebre" label="Célèbre" />
                <Ligne cond="obscur" label="Obscur" />
              </tbody>
            </table>
            <div className="mt-3 text-xs text-slate-300">
              Écart célèbre − obscur : <span className="text-amber-300 font-bold">{ecart >= 0 ? "+" : ""}{ecart} pts</span>
              {" · "}McNemar apparié : célèbre seul correct {b} · obscur seul correct {c} · p ≈ {pMc.toFixed(3)}
              <span className="text-slate-500"> — grille pré-déclarée : ≥15 pts = effet net · 5-15 = faible · &lt;5 = H0 non rejetée</span>
            </div>
          </div>
        )}

        {verdicts.length > 0 && (
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 mb-5">
            <div className="flex justify-between items-center mb-2">
              <div className="text-xs text-slate-400 tracking-widest">DÉTAIL PAR ÉTAT (majorité sur répétitions)</div>
              <button onClick={exporter} className="text-xs px-3 py-1 rounded border border-slate-700 text-slate-300">
                {exportText !== null ? "Fermer l'export" : "Exporter (JSON)"}
              </button>
            </div>
            {exportText !== null && (
              <div className="mb-3">
                <button onClick={copier} className="text-xs px-3 py-1 rounded border border-amber-400 text-amber-300 mb-1">
                  {copie ? "Copié ✓" : "Copier dans le presse-papiers"}
                </button>
                <textarea id="exp" readOnly value={exportText} onFocus={e => e.target.select()}
                  className="w-full h-40 bg-slate-950 border border-slate-800 rounded p-2 text-xs text-slate-400 font-mono" />
              </div>
            )}
            <div className="grid grid-cols-1 gap-0.5 text-xs">
              {ETATS.map(e => {
                const vs = parEtat[e.id] || [];
                const maj = vs.length ? (vs.reduce((a, x) => a + x, 0) / vs.length >= 0.5) : null;
                return (
                  <div key={e.id} className="flex justify-between border-t border-slate-800 py-1">
                    <span className="text-slate-300">[{e.nums.join(", ")}] <span className="text-slate-600">{e.cond} · {e.solvable ? "solvable" : "mort"} · {e.source}</span></span>
                    <span className={maj === null ? "text-slate-600" : maj ? "text-emerald-400" : "text-red-400"}>
                      {maj === null ? "—" : vs.map(x => (x ? "✓" : "✗")).join("")}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="text-xs text-slate-600 pb-6">
          Modèle : claude-sonnet-4-6 · température 0,7 · ordres mélangés à graine fixe (reproductibles) · vérité terrain : force brute rationnelle hors-ligne · protocole : PROTOCOLE-JUGE-CELEBRITE-v0.1.md
        </div>
      </div>
    </div>
  );
}
