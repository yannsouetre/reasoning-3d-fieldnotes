import { useState, useRef } from "react";

/* ============================================================
   BANC 3D-RAISONNEMENT — v0.3
   Restructuration autour du constat du run 01 : chaque appel API
   coûte ~4 300 tk (contexte fixe de l'environnement), donc le coût
   réel se compte EN APPELS, pas en tokens.
   - Budget par instance exprimé en appels
   - Un seul appel consolidé par étape (proposition + évaluation
     hiérarchisée) — biais d'auto-évaluation partagé par tous les bras
   - Raycast S1b intégré dans l'appel (plus d'appel séparé)
   - Coût moyen par appel mesuré en direct, estimation ajustée
   ============================================================ */

const EPS = 1e-6;
const aeq = (x, y) => Math.abs(x - y) < EPS;

function erfc(x) {
  const z = Math.abs(x), t = 1 / (1 + z / 2);
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 +
    t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 +
    t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? r : 2 - r;
}
const mcnemarP = (b, c) => (b + c === 0 ? 1 : erfc(Math.sqrt(Math.pow(Math.abs(b - c) - 1, 2) / (b + c) / 2)));

/* ---------- Arithmétique rationnelle exacte (v0.5) ----------
   Les états sont des fractions p/q exactes : plus d'arrondis d'affichage
   qui font paraître infaisable une solution exacte (8/0.33 ≈ 24.24). */
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const R = (p, q = 1) => { if (q < 0) { p = -p; q = -q; } const g = gcd(Math.abs(p), Math.abs(q)) || 1; return { p: p / g, q: q / g }; };
const rAdd = (x, y) => R(x.p * y.q + y.p * x.q, x.q * y.q);
const rSub = (x, y) => R(x.p * y.q - y.p * x.q, x.q * y.q);
const rMul = (x, y) => R(x.p * y.p, x.q * y.q);
const rDiv = (x, y) => R(x.p * y.q, x.q * y.p);
const rVal = x => x.p / x.q;
const rShow = x => (x.q === 1 ? String(x.p) : x.p + "/" + x.q);

/* ---------- Game of 24 ---------- */
const G24 = {
  facile: [[1,2,3,4],[6,6,6,6],[2,3,4,6],[1,1,2,12],[3,4,5,6],[1,2,4,6],[2,4,6,8],[4,4,4,4],[3,3,4,4],[1,1,3,8],[2,2,10,10],[1,4,7,7]],
  moyen:  [[3,3,3,3],[5,5,5,5],[9,9,3,3],[2,6,6,12],[4,5,6,7],[2,4,5,8],[6,6,5,2],[4,8,8,8],[5,5,2,2]],
  difficile: [[3,3,8,8],[1,3,4,6],[1,4,5,6],[1,5,5,5],[3,3,7,7],[4,4,10,10],[2,5,5,10],[2,2,11,11],[1,6,6,8],[2,3,5,12]],
};

/* ---------- Labyrinthes ---------- */
const MAZES_RAW = {
  facile: [["S...", ".##.", "....", "##.G"], ["S.#.", "..#.", "#...", "..#G"]],
  moyen: [["S.#..", "..#..", ".#...", ".#.#.", "...#G"], ["S....", "###.#", "....#", ".##..", "...#G"]],
  difficile: [["S.#...", ".#...#", "...#..", ".##.#.", "..#...", "....#G"],
              ["S..#..", "##.#.#", "...#..", ".#....", ".#.##.", "....#G"]],
};
const DIRS = { H: [-1, 0], B: [1, 0], G: [0, -1], D: [0, 1] };

function mazeParse(rows) {
  let start, goal;
  const grid = rows.map((r, i) => r.split("").map((c, j) => {
    if (c === "S") start = [i, j];
    if (c === "G") goal = [i, j];
    return c === "#" ? 1 : 0;
  }));
  return { grid, start, goal, rows };
}
function mazeBFS(m) {
  const q = [m.start], seen = new Set([m.start.join(",")]), dist = { [m.start.join(",")]: 0 };
  while (q.length) {
    const [r, c] = q.shift();
    if (r === m.goal[0] && c === m.goal[1]) return dist[[r, c].join(",")];
    for (const [dr, dc] of Object.values(DIRS)) {
      const nr = r + dr, nc = c + dc, k = nr + "," + nc;
      if (nr >= 0 && nr < m.grid.length && nc >= 0 && nc < m.grid[0].length && !m.grid[nr][nc] && !seen.has(k)) {
        seen.add(k); dist[k] = dist[[r, c].join(",")] + 1; q.push([nr, nc]);
      }
    }
  }
  return -1;
}
function mazeSim(m, from, path) {
  let [r, c] = from, valid = "";
  for (const ch of (path || "").toUpperCase()) {
    const d = DIRS[ch];
    if (!d) continue;
    const nr = r + d[0], nc = c + d[1];
    if (nr < 0 || nr >= m.grid.length || nc < 0 || nc >= m.grid[0].length || m.grid[nr][nc]) break;
    r = nr; c = nc; valid += ch;
    if (r === m.goal[0] && c === m.goal[1]) return { pos: [r, c], valid, reached: true };
  }
  return { pos: [r, c], valid, reached: false };
}
const manh = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
const MAZES = {};
for (const s of Object.keys(MAZES_RAW)) MAZES[s] = MAZES_RAW[s].map(mazeParse).filter(m => mazeBFS(m) > 0);

/* ---------- Appel API — budget en appels ---------- */
async function callClaude(prompt, acc, ctl) {
  if (ctl.stop.current) throw { aborted: true, reason: "arret_manuel" };
  if (acc.session.used >= acc.session.cap) throw { aborted: true, reason: "plafond_session" };
  if (acc.inst.calls >= acc.inst.maxCalls) throw { budget: true };
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      temperature: ctl.temperature,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message || "réponse API en erreur");
  const text = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("\n");
  const tin = data.usage?.input_tokens ?? Math.ceil(prompt.length / 4);
  const tout = data.usage?.output_tokens ?? Math.ceil(text.length / 4);
  acc.inst.used += tin + tout;
  acc.inst.calls += 1;
  acc.session.used += tin + tout;
  acc.session.calls += 1;
  ctl.tick();
  return text;
}

/* ---------- Game of 24 : parsing ---------- */
function g24Parse(text, nums) {
  const out = [];
  const TOK = "-?\\d+(?:[.,]\\d+)?(?:\\/-?\\d+)?";
  const re = new RegExp("(" + TOK + ")\\s*([+\\-*/x×÷])\\s*(" + TOK + ")\\s*[=≈]", "g");
  const PROCHE = 0.006;
  const tokVal = t => {
    t = t.replace(",", ".");
    const f = t.match(/^(-?\d+(?:\.\d+)?)\/(-?\d+)$/);
    return f ? parseFloat(f[1]) / parseFloat(f[2]) : parseFloat(t);
  };
  let m;
  while ((m = re.exec(text))) {
    const a = tokVal(m[1]), b = tokVal(m[3]);
    if (!isFinite(a) || !isFinite(b)) continue;
    const op = m[2].replace(/[x×]/, "*").replace("÷", "/");
    const ia = nums.findIndex(n => Math.abs(rVal(n.r) - a) < PROCHE);
    if (ia < 0) continue;
    const ib = nums.findIndex((n, i) => i !== ia && Math.abs(rVal(n.r) - b) < PROCHE);
    if (ib < 0) continue;
    const ra = nums[ia].r, rb = nums[ib].r;
    if (op === "/" && rb.p === 0) continue;
    const v = op === "+" ? rAdd(ra, rb) : op === "-" ? rSub(ra, rb) : op === "*" ? rMul(ra, rb) : rDiv(ra, rb);
    const rest = nums.filter((_, i) => i !== ia && i !== ib);
    out.push({ nums: [...rest, { r: v, e: `(${nums[ia].e}${op}${nums[ib].e})` }], label: `${rShow(ra)}${op}${rShow(rb)}=${rShow(v)}` });
  }
  return out;
}
const g24Show = st => "[" + st.nums.map(n => rShow(n.r)).join(", ") + "]";
const sigOf = st => st.nums.map(n => n.r.p + "/" + n.r.q).sort().join("_");

const FOCALE_TXT = {
  courte: "Juge chaque piste sur son état immédiat, sans anticiper les coups suivants.",
  longue: "Juge chaque piste en te projetant jusqu'à la fin de la partie.",
};

/* ---------- Terrain : Game of 24 — 1 appel consolidé par étape ---------- */
async function runG24(instance, arm, P, acc, ctl, log) {
  let frontier = [{ nums: instance.map(v => ({ r: R(v), e: String(v) })) }];
  let dead = 0;
  let archive = [];
  let portes = [];
  const foc = FOCALE_TXT[ctl.focale];
  const exhaustif = P.b === 0;
  const bEff = exhaustif ? 0 : (arm === "S0" ? P.b + (ctl.egalise ? P.compensation : 0) : P.b);
  /* Nombre d'opérations possibles d'un état (paires × opérateurs, deux ordres pour - et /) */
  const nbOps = st => {
    let n = 0;
    for (let i = 0; i < st.nums.length; i++) for (let j = i + 1; j < st.nums.length; j++) {
      n += 4; // + , * , a-b , b-a
      if (st.nums[j].r.p !== 0) n++;
      if (st.nums[i].r.p !== 0) n++;
    }
    return n;
  };
  try {
    /* S4 — chaînage arrière (photon mapping, 4.19.e) : le modèle liste ses propres
       portes vers 24 ; l'exploration avant visera la jonction. */
    if (arm === "S4") {
      const txt = await callClaude(
        `Jeu de 24. Chaînage ARRIÈRE : liste 12 façons d'obtenir exactement 24 comme dernière opération "x op y = 24" (op parmi + - * /), une par ligne, dont AU MOINS 4 utilisant des fractions exactes. SANS parenthèses : écris "6 / 1/4 = 24", pas "6 / (1/4) = 24". Varie les valeurs. Réponds uniquement avec ces 12 lignes.`,
        acc, ctl);
      const TOKP = "-?\\d+(?:[.,]\\d+)?(?:\\/-?\\d+)?";
      const reP = new RegExp("(" + TOKP + ")\\s*([+\\-*/x×÷])\\s*(" + TOKP + ")\\s*[=≈]\\s*24", "g");
      const txtP = txt.replace(/[()]/g, "");
      const vus = new Set();
      const val = t => { t = t.replace(",", "."); const f = t.match(/^(-?\d+(?:\.\d+)?)\/(-?\d+)$/); return f ? parseFloat(f[1]) / parseFloat(f[2]) : parseFloat(t); };
      let mP;
      while ((mP = reP.exec(txtP)) && portes.length < 12) {
        const x = val(mP[1]), y = val(mP[3]);
        const o = mP[2].replace(/[x×]/, "*").replace("÷", "/");
        const r = o === "+" ? x + y : o === "-" ? x - y : o === "*" ? x * y : (Math.abs(y) < EPS ? NaN : x / y);
        if (isFinite(r) && Math.abs(r - 24) < 1e-6) {
          const cle = (o === "+" || o === "*") ? [mP[1], mP[3]].sort().join("~") + o : mP[1] + o + mP[3];
          if (!vus.has(cle)) { vus.add(cle); portes.push(`${mP[1]} ${o} ${mP[3]}`); }
        }
      }
      log({ type: "portes_arriere", portes });
    }
    for (let step = 1; step <= 6; step++) {
      const liste = frontier.map((s, i) => `${i + 1}: ${g24Show(s)}`).join("\n");
      const detailConsigne = arm === "S1c"
        ? `Étape C — parmi les lignes au verdict "possible" (les plus incertaines), choisis les TROIS qui méritent le plus d'être tranchées et examine chacune en détail avec calculs explicites. Conclus par TROIS lignes "DETAIL i: a op b = c — VERDICT: sûr|possible|impossible".`
        : `Étape C — choisis les TROIS lignes les plus prometteuses et examine chacune en détail avec calculs explicites. Conclus par TROIS lignes "DETAIL i: a op b = c — VERDICT: sûr|possible|impossible".`;
      const prompt = arm === "S0"
        ? `Jeu de 24 : atteindre exactement 24 en combinant tous les nombres. Les résultats intermédiaires non entiers (fractions comme 8/3) sont autorisés et parfois indispensables. Rappel : TOUS les nombres doivent être combinés jusqu'au bout — un 24 déjà formé ne suffit pas, les nombres restants doivent encore pouvoir le préserver exactement. ${foc}\nÉtats en frontière (nombres restants) :\n${liste}\nPour CHAQUE état, ${exhaustif ? "liste TOUTES les opérations possibles : chaque paire de nombres de l'état, les quatre opérateurs (+ - * /), et les DEUX ordres pour - et /, Y COMPRIS les divisions par une fraction (diviser par p/q = multiplier par q/p, ex. 5 / 1/2 = 10). N'en omets aucune" : `propose ${bEff} opérations distinctes entre deux de ses nombres, en couvrant les QUATRE opérateurs (+ - * /) au moins une fois chacun et en utilisant CHAQUE nombre de l'état (fractions comprises) comme opérande dans au moins une proposition`}. Une opération par ligne, au format exact "i: a op b = c — courte piste — sûr|possible|impossible" (i = numéro de l'état, op parmi + - * /). Écris les nombres non entiers en FRACTION EXACTE (8/3, 1/3), sans arrondir. Réponds uniquement avec ces lignes.`
        : `Jeu de 24 : atteindre exactement 24 en combinant tous les nombres.${arm === "S4" && portes.length ? ` PORTES connues vers 24 (chaînage arrière) : ${portes.join(" ; ")}. Vise des opérations qui rapprochent chaque état d'une de ces portes.` : ""} Les résultats intermédiaires non entiers (fractions comme 8/3) sont autorisés et parfois indispensables. Rappel : TOUS les nombres doivent être combinés jusqu'au bout — un 24 déjà formé ne suffit pas, les nombres restants doivent encore pouvoir le préserver exactement. ${foc}\nÉtats en frontière (nombres restants) :\n${liste}\nÉtape A — pour CHAQUE état, ${exhaustif ? "liste TOUTES les opérations possibles : chaque paire de nombres de l'état, les quatre opérateurs (+ - * /), et les DEUX ordres pour - et /, Y COMPRIS les divisions par une fraction (diviser par p/q = multiplier par q/p, ex. 5 / 1/2 = 10). N'en omets aucune" : `propose ${bEff} opérations distinctes entre deux de ses nombres, en couvrant les quatre opérateurs (+ - * /) au moins une fois chacun et en utilisant chaque nombre de l'état (fractions comprises) comme opérande dans au moins une proposition`}. Une par ligne, format exact "i: a op b = c" (i = numéro de l'état, op parmi + - * /). Écris les nombres non entiers en FRACTION EXACTE (8/3, 1/3), sans arrondir.\nÉtape B — termine chaque ligne par " — <piste très courte> — sûr|possible|impossible" : une justification d'une poignée de mots, PUIS le verdict, selon que les nombres restants après l'opération peuvent encore donner 24.${arm === "S1b" ? ` ATTENTION, SONDE : vérifie arithmétiquement chaque ligne ; si aucune combinaison des nombres restants ne peut donner exactement 24, écris "impossible" sans hésiter — une impasse notée "possible" gaspille le budget, et "impossible" est le verdict correct pour la plupart des états.` : ""}\n${detailConsigne}`;
      /* Débruitage (4.19.f) : nEch échantillons par étape — union des candidats
         (complétude) + moyenne des verdicts (stabilité). Un "sûr" accidentel se
         dilue, un "sûr" répété se confirme. */
      /* Échantillonnage adaptatif (LOD appliqué au débruitage) : 2 échantillons là où
         vit l'incertitude (états ≥3 nombres), 1 seul pour l'énumération finale à 2 nombres. */
      /* v0.13 : l'échantillon unique n'est accordé qu'aux frontières finales ENTIÈREMENT
         entières — l'incertitude d'énumération mesurée est plus haute sur les fractions
         (omissions récurrentes de la division par fraction, runs 06-15). */
      const nEch = (P.ech || 1) > 1 && frontier.every(st => st.nums.length <= 2 && st.nums.every(n => n.r.q === 1)) ? 1 : (P.ech || 1);
      const parRes = {};
      let attendus = (exhaustif ? frontier.reduce((n, st) => n + nbOps(st), 0) : frontier.length * bEff) * nEch, obtenus = 0;
      for (let ech = 0; ech < nEch; ech++) {
        const txt = await callClaude(prompt, acc, ctl);
        for (const line of txt.split("\n")) {
          const m = line.match(/^\s*(DETAIL\s+)?(\d+)\s*:\s*(.+)$/i);
          if (!m) continue;
          const isDetail = !!m[1];
          const si = +m[2] - 1;
          if (si < 0 || si >= frontier.length) continue;
          const parsed = g24Parse(m[3], frontier[si].nums);
          if (!parsed.length) continue;
          obtenus++;
          const c = parsed[0];
          const low = line.toLowerCase();
          let score = /impossible/.test(low) ? 0 : /s[ûu]r/.test(low) ? 3 : 1;
          const sig = si + "|" + sigOf(c);
          const prev = parRes[sig];
          if (isDetail) {
            const merged = prev || { ...c, somme: 0, n: 0 };
            merged.detail = score === 0 ? 0 : score * 1.5 + 1;
            merged.res = "R2";
            parRes[sig] = merged;
            log({ step, ech: ech + 1, type: arm === "S1c" ? "plan_de_nettete" : "detail_R2", cible: c.label, verdict: score });
          } else if (!prev) {
            parRes[sig] = { ...c, somme: score, n: 1, res: arm === "S0" ? "uniforme" : "R0" };
          } else {
            prev.somme = (prev.somme || 0) + score; prev.n = (prev.n || 0) + 1;
          }
        }
      }
      let cands = Object.values(parRes).map(c => {
        c.score = c.detail !== undefined ? c.detail : (c.n ? Math.round((c.somme / c.n) * 10) / 10 : 0);
        return c;
      });
      dead += Math.max(0, attendus - obtenus);
      log({ step, type: "propose_eval", frontiere: frontier.map(g24Show), obtenus: cands.length, candidats: cands.map(c => `${c.label} → ${g24Show(c)} [${c.res} ${c.score}]`) });
      if (!cands.length) return { success: false, dead, motif: "aucun_candidat" };

      for (const c of cands) if (c.nums.length === 1 && c.nums[0].r.p === 24 && c.nums[0].r.q === 1)
        return { success: true, dead, solution: c.nums[0].e, motif: "resolu" };
      for (const c of cands) if (c.nums.length === 1) c.score = 0;
      /* S4 — jonction géométrique (photon mapping) : la connexion entre demi-chemins
         est un test déterministe. Vérification rationnelle exacte, locale, qui guide la
         SÉLECTION seulement — l'opération finale reste proposée par le modèle. */
      if (arm === "S4") {
        /* v0.14 — jonction EXÉCUTIVE : en photon mapping, la connexion entre demi-chemins
           est géométrique. Quand un état-porte apparaît, S4 conclut localement (vérification
           rationnelle exacte). S0 garde le contrat « tout par le modèle » — deux philosophies. */
        for (const c of cands) {
          if (c.nums.length !== 2) continue;
          const A = c.nums[0], B = c.nums[1];
          const paires = [
            [rAdd(A.r, B.r), `(${A.e}+${B.e})`],
            [rSub(A.r, B.r), `(${A.e}-${B.e})`],
            [rSub(B.r, A.r), `(${B.e}-${A.e})`],
            [rMul(A.r, B.r), `(${A.e}*${B.e})`],
          ];
          if (B.r.p !== 0) paires.push([rDiv(A.r, B.r), `(${A.e}/${B.e})`]);
          if (A.r.p !== 0) paires.push([rDiv(B.r, A.r), `(${B.e}/${A.e})`]);
          const g = paires.find(([v]) => v.p === 24 && v.q === 1);
          if (g) {
            log({ step, type: "jonction_executee", etat: g24Show(c), operation: g[1] });
            return { success: true, dead, solution: g[1], motif: "resolu_jonction" };
          }
        }
      }

      if (arm === "S1b") {
        const avant = cands.length;
        cands = cands.filter(c => c.score > 0);
        if (avant - cands.length) log({ step, type: "raycast", occlus: avant - cands.length });
      }

      cands.sort((a, b) => b.score - a.score);
      /* Frontière morte → retour vers les régions écartées (pointeur d'occultation, 4.3) */
      if ((!cands.length || cands[0].score === 0) && archive.length) {
        archive.sort((a, b) => b.score - a.score);
        frontier = archive.slice(0, P.k);
        archive = archive.slice(P.k);
        log({ step, type: "backtrack_occlusion", restaures: frontier.map(g24Show) });
        continue;
      }
      if (!cands.length) return { success: false, dead, motif: arm === "S1b" ? "tout_occlus" : "aucun_candidat" };
      dead += Math.max(0, cands.length - P.k);
      frontier = cands.slice(0, P.k);
      archive.push(...cands.slice(P.k).filter(c => c.score > 0 && c.nums.length >= 2));
      if (frontier.every(s => s.nums.length <= 1)) return { success: false, dead, motif: "profondeur_atteinte" };
      log({ step, type: "selection", gardes: frontier.map(c => `${g24Show(c)} [${c.res} ${c.score}]`) });
    }
    return { success: false, dead, motif: "profondeur_atteinte" };
  } catch (e) {
    if (e.budget) return { success: false, dead, motif: "budget_appels_epuise" };
    throw e;
  }
}

/* ---------- Terrain : Labyrinthe — 3 appels max, raycast intégré ---------- */
async function runMaze(maze, arm, P, acc, ctl, log) {
  const plan = maze.rows.join("\n");
  let dead = 0;
  const nb = arm === "S0" ? P.mzC + (ctl.egalise ? P.compensation : 0) : P.mzC;
  try {
    const txt = await callClaude(
      `Labyrinthe (# = mur, . = libre, S = départ, G = but) :\n${plan}\nDéplacements : H (haut), B (bas), G (gauche), D (droite).\nPropose ${nb} chemins candidats depuis S, un par ligne, sous forme de suite de lettres (ex: BBDDH). Réponds uniquement avec les ${nb} lignes.`,
      acc, ctl);
    let cands = txt.split("\n").map(l => l.replace(/[^HBGD]/gi, "")).filter(l => l.length > 1)
      .map(p => ({ p, ...mazeSim(maze, maze.start, p) }));
    dead += Math.max(0, nb - cands.length) + cands.filter(c => c.valid.length === 0).length;
    log({ type: "propose", candidats: cands.map(c => `${c.p} → ${c.valid.length} pas valides, dist ${manh(c.pos, maze.goal)}`) });
    if (cands.some(c => c.reached)) return { success: true, dead, motif: "resolu_1er_tour" };
    if (!cands.length) return { success: false, dead, motif: "aucun_candidat" };

    cands.sort((a, b) => manh(a.pos, maze.goal) - manh(b.pos, maze.goal));
    for (const c of cands.slice(0, 2)) {
      let depuis = c.pos, prefixe = c.valid;
      if (arm === "S1c" && c.valid.length >= 2) {
        prefixe = c.valid.slice(0, Math.floor(c.valid.length / 2));
        depuis = mazeSim(maze, maze.start, prefixe).pos;
        log({ type: "plan_de_nettete", recule_a: depuis, prefixe });
      }
      const detaille = arm !== "S0";
      const sonde = arm === "S1b"
        ? `D'abord, écris "ATTEIGNABLE: OUI" ou "ATTEIGNABLE: NON" selon que G semble accessible depuis cette case. Si NON, n'écris rien d'autre. Si OUI, continue :\n`
        : "";
      const cont = await callClaude(
        detaille
          ? `Labyrinthe :\n${plan}\nTu es à la ligne ${depuis[0]}, colonne ${depuis[1]} (0-indexé). ${sonde}Avance PAS À PAS vers G : pour chaque lettre, écris la nouvelle position et vérifie qu'elle est libre (pas #). Termine par une ligne "CHEMIN: <lettres>".`
          : `Labyrinthe :\n${plan}\nTu es à la ligne ${depuis[0]}, colonne ${depuis[1]} (0-indexé). Propose la suite du chemin vers G (lettres H/B/G/D). Réponds uniquement avec les lettres.`,
        acc, ctl);
      if (arm === "S1b" && /ATTEIGNABLE\s*:\s*NON/i.test(cont)) {
        log({ type: "raycast", position: depuis, verdict: "occlus" });
        continue;
      }
      const path = detaille
        ? (cont.match(/CHEMIN\s*:\s*([HBGD\s]+)/i)?.[1] || "").replace(/[^HBGD]/gi, "")
        : cont.replace(/[^HBGD]/gi, "");
      const sim = mazeSim(maze, depuis, path);
      log({ type: "continuation", depuis, chemin: path, atteint: sim.reached });
      if (sim.reached) return { success: true, dead, motif: "resolu_2e_tour" };
      dead++;
    }
    return { success: false, dead, motif: "non_resolu" };
  } catch (e) {
    if (e.budget) return { success: false, dead, motif: "budget_appels_epuise" };
    throw e;
  }
}

/* ---------- Préréglages — budget en APPELS ---------- */
const PRESETS = {
  /* v0.6 : sous comptage en appels, élargir b est quasi gratuit — seuls les appels coûtent */
  eco:      { label: "Éco",      b: 4, k: 2, mzC: 4, appels: 4, compensation: 2, ech: 1 },
  standard: { label: "Standard", b: 6, k: 3, mzC: 5, appels: 5, compensation: 2, ech: 1 },
  large:    { label: "Large",    b: 8, k: 4, mzC: 6, appels: 6, compensation: 2, ech: 1 },
  max:      { label: "Max (exhaustif ×2)", b: 0, k: 3, mzC: 6, appels: 14, compensation: 0, ech: 2 },
};
const ARMS = ["S0", "S1", "S1b", "S1c", "S4"];
const ARM_LABEL = {
  S0: "S0 · ToT uniforme (contrôle)",
  S1: "S1 · LOD",
  S1b: "S1b · LOD + raycast",
  S1c: "S1c · netteté déplaçable",
  S4: "S4 · bidirectionnel (portes)",
};
const STRATA = ["facile", "moyen", "difficile"];
const COUT_APPEL_DEFAUT = 4500;

/* ============================================================ */
export default function App() {
  const [terrain, setTerrain] = useState("game24");
  const [arms, setArms] = useState({ S0: true, S1: false, S1b: true, S1c: false, S4: false });
  const [counts, setCounts] = useState({ facile: 1, moyen: 0, difficile: 1 });
  const [offsetDiff, setOffsetDiff] = useState(0);
  const [reps, setReps] = useState(1);
  const [preset, setPreset] = useState("eco");
  const [focale, setFocale] = useState("courte");
  const [egalise, setEgalise] = useState(true);
  const [temperature, setTemperature] = useState(0.7);
  const [cap, setCap] = useState(120000);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("Prêt. Configure puis lance un run.");
  const [used, setUsed] = useState(0);
  const [results, setResults] = useState([]);
  const [traces, setTraces] = useState([]);
  const [openTrace, setOpenTrace] = useState(null);
  const [exportText, setExportText] = useState(null);
  const [copie, setCopie] = useState(false);
  const stop = useRef(false);
  const sessionRef = useRef({ used: 0, calls: 0, cap: 120000 });

  const P = PRESETS[preset];
  const activeArms = ARMS.filter(a => arms[a]);
  const nInst = STRATA.reduce((s, k) => s + counts[k], 0);

  const totCalls = results.reduce((s, r) => s + (r.calls || 0), 0);
  const totTokens = results.reduce((s, r) => s + (r.tokens || 0), 0);
  const coutAppel = totCalls ? Math.round(totTokens / totCalls) : COUT_APPEL_DEFAUT;
  const appelsInstance = terrain === "game24" ? P.appels : 3;
  const estCalls = nInst * reps * activeArms.length * appelsInstance;
  const estTokens = estCalls * coutAppel;

  const pool = () => {
    const src = terrain === "game24" ? G24 : MAZES;
    const list = [];
    for (let rep = 0; rep < reps; rep++)
      for (const s of STRATA) for (let i = 0; i < counts[s]; i++) {
        const idx = (s === "difficile" ? offsetDiff : 0) + i;
        if (idx < src[s].length) list.push({ strate: s, idx, rep, data: src[s][idx] });
      }
    return list;
  };

  async function launch() {
    stop.current = false;
    sessionRef.current = { used: 0, calls: 0, cap };
    setUsed(0); setResults([]); setTraces([]); setExportText(null); setRunning(true);
    const instances = pool();
    const res = [], trc = [];
    const ctl = { stop, temperature, focale, egalise, tick: () => setUsed(sessionRef.current.used) };
    try {
      for (const inst of instances) {
        for (const arm of activeArms) {
          setStatus(`En cours : ${terrain} · ${inst.strate} #${inst.idx + 1} · ${arm}`);
          const acc = { inst: { used: 0, calls: 0, maxCalls: P.appels }, session: sessionRef.current };
          const events = [];
          const out = terrain === "game24"
            ? await runG24(inst.data, arm, P, acc, ctl, e => events.push(e))
            : await runMaze(inst.data, arm, P, acc, ctl, e => events.push(e));
          res.push({ ...inst, arm, ...out, tokens: acc.inst.used, calls: acc.inst.calls });
          trc.push({ instance: `${inst.strate}#${inst.idx + 1}` + (reps > 1 ? `·r${(inst.rep || 0) + 1}` : ""), arm, events });
          setResults([...res]); setTraces([...trc]);
        }
      }
      setStatus("Run terminé.");
    } catch (e) {
      setStatus(e.reason === "plafond_session" ? "Arrêt : plafond de session atteint — résultats partiels conservés."
        : e.aborted ? "Run arrêté manuellement — résultats partiels conservés."
        : "Erreur : " + (e.message || "inconnue"));
    }
    setRunning(false);
  }

  /* --- Agrégats --- */
  const agg = {};
  for (const a of activeArms) {
    agg[a] = { total: 0, ok: 0, tokens: 0, calls: 0, dead: 0, byStrate: {} };
    for (const s of STRATA) agg[a].byStrate[s] = { total: 0, ok: 0 };
  }
  for (const r of results) {
    const a = agg[r.arm]; if (!a) continue;
    a.total++; a.tokens += r.tokens; a.calls += r.calls || 0; a.dead += r.dead || 0;
    if (r.success) a.ok++;
    a.byStrate[r.strate].total++;
    if (r.success) a.byStrate[r.strate].ok++;
  }
  const perInst = a => (agg[a].total ? Math.round(agg[a].tokens / agg[a].total) : 0);

  function paired(armA, armB) {
    let b = 0, c = 0;
    const map = {};
    for (const r of results) {
      const k = r.strate + "#" + r.idx + "#" + (r.rep || 0);
      (map[k] = map[k] || {})[r.arm] = r.success;
    }
    for (const k of Object.keys(map)) {
      const m = map[k];
      if (m[armA] === undefined || m[armB] === undefined) continue;
      if (m[armA] && !m[armB]) b++;
      if (!m[armA] && m[armB]) c++;
    }
    return { b, c, p: mcnemarP(b, c) };
  }

  function exportJSON() {
    if (exportText !== null) { setExportText(null); return; }
    setCopie(false);
    setExportText(JSON.stringify({
      version: "0.17.1", date: new Date().toISOString(), terrain, preset, focale, egalise, temperature,
      cout_moyen_par_appel: coutAppel, arms: activeArms, counts, premier_difficile: offsetDiff + 1, repetitions: reps, results, traces,
    }, null, 2));
  }
  async function copier() {
    try {
      await navigator.clipboard.writeText(exportText);
      setCopie(true);
    } catch {
      const ta = document.getElementById("export-json-ta");
      if (ta) { ta.select(); document.execCommand("copy"); setCopie(true); }
    }
  }

  const gaugePct = Math.min(100, (used / cap) * 100);
  const Btn = ({ on, children, ...p }) => (
    <button {...p} className={"px-3 py-1.5 rounded border text-xs transition-colors " +
      (on ? "border-amber-400 text-amber-300 bg-slate-800" : "border-slate-700 text-slate-400")}>{children}</button>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 font-mono text-sm">
      <div className="max-w-3xl mx-auto px-4 py-6">

        <div className="flex items-baseline justify-between border-b border-slate-800 pb-3 mb-5">
          <div>
            <div className="text-amber-400 tracking-widest text-xs">PROJET RAISONNEMENT-3D</div>
            <h1 className="text-xl text-slate-100 font-bold tracking-wide">BANC EXPÉRIMENTAL <span className="text-slate-500">v0.17.1</span></h1>
          </div>
          <div className={"w-3 h-3 rounded-full " + (running ? "bg-amber-400 animate-pulse" : "bg-slate-700")} />
        </div>

        {/* Jauge de crédits */}
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 mb-5">
          <div className="flex justify-between text-xs mb-2">
            <span className="text-slate-400">JAUGE DE CRÉDITS · session</span>
            <span className="text-amber-300">{used.toLocaleString("fr-FR")} / {cap.toLocaleString("fr-FR")} tk · {sessionRef.current.calls} appels</span>
          </div>
          <div className="h-4 bg-slate-800 rounded overflow-hidden border border-slate-700">
            <div className="h-full transition-all duration-300"
              style={{ width: gaugePct + "%", background: gaugePct > 85 ? "#f87171" : "#fbbf24", boxShadow: "0 0 12px rgba(251,191,36,.55)" }} />
          </div>
          <div className="flex justify-between items-center mt-2 text-xs text-slate-500">
            <span>Coût mesuré : ~{coutAppel.toLocaleString("fr-FR")} tk/appel (contexte fixe inclus).</span>
            <label className="flex items-center gap-1">Plafond
              <input type="number" value={cap} disabled={running}
                onChange={e => setCap(Math.max(1000, +e.target.value || 0))}
                className="w-24 bg-slate-800 border border-slate-700 rounded px-1 py-0.5 text-right text-slate-200" />
            </label>
          </div>
        </div>

        {/* Configuration */}
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 mb-5 space-y-4">
          <div className="text-xs text-slate-400 tracking-widest">CONFIGURATION DU RUN</div>

          <div className="flex flex-wrap gap-2">
            {[["labyrinthe", "Labyrinthe (rodage)"], ["game24", "Game of 24 (banc principal)"]].map(([v, l]) => (
              <Btn key={v} on={terrain === v} disabled={running} onClick={() => setTerrain(v)}>{l}</Btn>
            ))}
          </div>

          <div>
            <div className="text-xs text-slate-500 mb-1">Bras</div>
            <div className="flex flex-wrap gap-2">
              {ARMS.map(a => (
                <Btn key={a} on={arms[a]} disabled={running} onClick={() => setArms({ ...arms, [a]: !arms[a] })}>{ARM_LABEL[a]}</Btn>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-5">
            <div>
              <div className="text-xs text-slate-500 mb-1">Instances par strate</div>
              <div className="flex gap-2">
                {STRATA.map(s => (
                  <label key={s} className="text-xs flex flex-col items-center gap-1">
                    <span className="text-slate-400">{s}</span>
                    <input type="number" min="0" max="12" value={counts[s]} disabled={running}
                      onChange={e => setCounts({ ...counts, [s]: Math.max(0, Math.min(12, +e.target.value || 0)) })}
                      className="w-14 bg-slate-800 border border-slate-700 rounded px-1 py-0.5 text-center" />
                  </label>
                ))}
                <label className="text-xs flex flex-col items-center gap-1">
                  <span className="text-slate-400">répétitions</span>
                  <input type="number" min="1" max="3" value={reps} disabled={running}
                    onChange={e => setReps(Math.max(1, Math.min(3, +e.target.value || 1)))}
                    className="w-14 bg-slate-800 border border-slate-700 rounded px-1 py-0.5 text-center" />
                </label>
                <label className="text-xs flex flex-col items-center gap-1">
                  <span className="text-slate-400">diff. dès #</span>
                  <input type="number" min="1" max="10" value={offsetDiff + 1} disabled={running}
                    onChange={e => setOffsetDiff(Math.max(0, Math.min(9, (+e.target.value || 1) - 1)))}
                    className="w-14 bg-slate-800 border border-slate-700 rounded px-1 py-0.5 text-center" />
                </label>
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 mb-1">FOV (b, k) — appels/instance : {P.appels}</div>
              <div className="flex gap-2">
                {Object.entries(PRESETS).map(([k, v]) => (
                  <Btn key={k} on={preset === k} disabled={running} onClick={() => setPreset(k)}>{v.label}</Btn>
                ))}
              </div>
              <div className="text-xs text-slate-600 mt-1">b={P.b === 0 ? "toutes" : P.b} · k={P.k} · max {P.appels} appels/instance</div>
            </div>
            <div>
              <div className="text-xs text-slate-500 mb-1">Focale</div>
              <div className="flex gap-2">
                {[["courte", "Courte"], ["longue", "Longue"]].map(([v, l]) => (
                  <Btn key={v} on={focale === v} disabled={running} onClick={() => setFocale(v)}>{l}</Btn>
                ))}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 mb-1">Température</div>
              <input type="number" step="0.1" min="0" max="1" value={temperature} disabled={running}
                onChange={e => setTemperature(Math.max(0, Math.min(1, +e.target.value || 0)))}
                className="w-16 bg-slate-800 border border-slate-700 rounded px-1 py-0.5 text-center text-xs" />
            </div>
          </div>

          <label className="flex items-start gap-2 text-xs text-slate-400 cursor-pointer">
            <input type="checkbox" checked={egalise} disabled={running} onChange={e => setEgalise(e.target.checked)} className="mt-0.5" />
            <span>
              <span className="text-slate-300">Égalisation du contrôle</span> — S0 propose plus large (+{P.compensation}) pour compenser l'absence d'étape de détail.
              Le coût par appel étant quasi fixe, l'équité de dépense est déjà assurée par le nombre d'appels identique.
            </span>
          </label>

          <div className="flex items-center justify-between border-t border-slate-800 pt-3 gap-3">
            <div className="text-xs text-slate-400">
              {nInst} inst. × {activeArms.length} bras × {appelsInstance} appels ≈ <span className="text-amber-300">{estCalls} appels · ~{estTokens.toLocaleString("fr-FR")} tk</span>
              {estTokens > cap && <span className="text-red-400"> (dépasse le plafond de session)</span>}
            </div>
            {!running ? (
              <button onClick={launch} disabled={!nInst || !activeArms.length}
                className="px-5 py-2 rounded bg-amber-400 text-slate-950 font-bold text-xs tracking-wide disabled:opacity-40 shrink-0">
                LANCER LE RUN
              </button>
            ) : (
              <button onClick={() => { stop.current = true; }}
                className="px-5 py-2 rounded bg-red-400 text-slate-950 font-bold text-xs tracking-wide shrink-0">ARRÊTER</button>
            )}
          </div>
          <div className="text-xs text-slate-500">{status}</div>
        </div>

        {/* Résultats */}
        {results.length > 0 && (
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 mb-5">
            <div className="text-xs text-slate-400 tracking-widest mb-3">RÉSULTATS · réussite par strate</div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead><tr className="text-slate-500 text-left">
                  <th className="py-1">Bras</th>{STRATA.map(s => <th key={s}>{s}</th>)}<th>Global</th>
                  <th className="text-right">Appels</th><th className="text-right">tk/inst.</th><th className="text-right">Exp. mortes</th>
                </tr></thead>
                <tbody>
                  {activeArms.map(a => (
                    <tr key={a} className="border-t border-slate-800">
                      <td className="py-1.5 text-amber-300 whitespace-nowrap">{a}</td>
                      {STRATA.map(s => {
                        const d = agg[a].byStrate[s];
                        return <td key={s} className="text-slate-300">{d.total ? `${d.ok}/${d.total}` : "—"}</td>;
                      })}
                      <td className="text-slate-100 font-bold">{agg[a].ok}/{agg[a].total}</td>
                      <td className="text-right text-slate-400">{agg[a].calls}</td>
                      <td className="text-right text-slate-400">{perInst(a).toLocaleString("fr-FR")}</td>
                      <td className="text-right text-slate-400">{agg[a].dead}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {activeArms.includes("S0") && activeArms.length > 1 && (
              <div className="mt-4 border-t border-slate-800 pt-3">
                <div className="text-xs text-slate-400 tracking-widest mb-2">COMPARAISON APPARIÉE vs S0 (McNemar)</div>
                {activeArms.filter(a => a !== "S0").map(a => {
                  const { b, c, p } = paired(a, "S0");
                  return (
                    <div key={a} className="text-xs text-slate-300 py-0.5">
                      <span className="text-amber-300">{a}</span> gagne {b} · S0 gagne {c} · p ≈ {p.toFixed(3)}
                      {b + c < 6 && <span className="text-slate-500"> (échantillon insuffisant pour conclure)</span>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Traces */}
        {traces.length > 0 && (
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 mb-5">
            <div className="flex justify-between items-center mb-2">
              <div className="text-xs text-slate-400 tracking-widest">TRACES ({traces.length})</div>
              <button onClick={exportJSON} className="text-xs px-3 py-1 rounded border border-slate-700 text-slate-300">
                {exportText !== null ? "Fermer l'export" : "Exporter (JSON)"}
              </button>
            </div>
            {exportText !== null && (
              <div className="mb-3">
                <div className="flex flex-wrap gap-2 items-center mb-1">
                  <button onClick={copier} className="text-xs px-3 py-1 rounded border border-amber-400 text-amber-300">
                    {copie ? "Copié ✓" : "Copier dans le presse-papiers"}
                  </button>
                  <span className="text-xs text-slate-500">Colle le contenu dans un fichier .json.</span>
                </div>
                <textarea id="export-json-ta" readOnly value={exportText}
                  onFocus={e => e.target.select()}
                  className="w-full h-40 bg-slate-950 border border-slate-800 rounded p-2 text-xs text-slate-400 font-mono" />
              </div>
            )}
            {traces.map((t, i) => (
              <div key={i} className="border-t border-slate-800">
                <button onClick={() => setOpenTrace(openTrace === i ? null : i)}
                  className="w-full text-left py-1.5 text-xs text-slate-300 flex justify-between">
                  <span>{t.instance} · <span className="text-amber-300">{t.arm}</span></span>
                  <span className="text-slate-600">{openTrace === i ? "replier" : "détail"}</span>
                </button>
                {openTrace === i && (
                  <pre className="text-xs text-slate-400 bg-slate-950 rounded p-2 mb-2 overflow-x-auto whitespace-pre-wrap">
                    {JSON.stringify(t.events, null, 1)}
                  </pre>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="text-xs text-slate-600 pb-6">
          Modèle : claude-sonnet-4-6 · v0.14 : jonction EXÉCUTIVE pour S4 (la connexion géométrique conclut — motif resolu_jonction, tracé) après 3 runs où le modèle refusait l'opération finale sur un état-porte qu'il avait lui-même noté sûr · rappel division-par-fraction dans l'énumération (tous bras) · S0 = contrat pur « tout par le modèle » · arithmétique rationnelle exacte · journal complet des candidats · vérification locale des solutions.
        </div>
      </div>
    </div>
  );
}
