// Ressemblance entre grilles de mots fléchés.
//
// Une grille a la forme utilisée dans grids.json :
//   { mask: [81 × 0|1] (1 = case de définition), slots: [{ cells: [index…], word: 'MOT', … }] }
//
// Trois mesures, chacune entre 0 (rien en commun) et 1 (identique) :
//   - mots    : part des mots significatifs (minLen lettres et plus) que les deux grilles partagent,
//               rapportée à la plus petite des deux grilles ;
//   - masque  : recouvrement des cases de définition (indice de Jaccard) ;
//   - lettres : part des cases où les deux solutions ont la même lettre au même endroit.
// Le score global est leur moyenne pondérée (poids réglables).

export const DEFAULTS = {
  minLen: 4,                                        // mots plus courts ignorés (ET, OS, ILE… reviennent forcément)
  weights: { words: 0.6, mask: 0.25, letters: 0.15 }
};

// Prépare une grille une seule fois pour accélérer les comparaisons répétées.
export function profile(grid, opts = {}) {
  const { minLen } = { ...DEFAULTS, ...opts };
  const words = new Set(grid.slots.map(s => s.word).filter(w => w.length >= minLen));
  const clues = new Set();
  grid.mask.forEach((m, i) => { if (m) clues.add(i); });
  const letters = new Array(81).fill('');
  for (const s of grid.slots) s.cells.forEach((c, p) => { letters[c] = s.word[p]; });
  return { words, clues, letters };
}

const asProfile = (g, opts) => (g.words instanceof Set ? g : profile(g, opts));

// Compare deux grilles (ou deux profils). Renvoie le détail et le score global.
export function compare(a, b, opts = {}) {
  const o = { ...DEFAULTS, ...opts, weights: { ...DEFAULTS.weights, ...(opts.weights || {}) } };
  const A = asProfile(a, o), B = asProfile(b, o);

  const shared = [...A.words].filter(w => B.words.has(w)).sort();
  const words = Math.min(A.words.size, B.words.size) ? shared.length / Math.min(A.words.size, B.words.size) : 0;

  let inter = 0;
  for (const i of A.clues) if (B.clues.has(i)) inter++;
  const union = A.clues.size + B.clues.size - inter;
  const mask = union ? inter / union : 1;

  let same = 0, both = 0;
  for (let i = 0; i < 81; i++) {
    if (A.letters[i] && B.letters[i]) { both++; if (A.letters[i] === B.letters[i]) same++; }
  }
  const letters = both ? same / both : 0;

  const w = o.weights, tot = w.words + w.mask + w.letters;
  const score = (w.words * words + w.mask * mask + w.letters * letters) / tot;
  return { score, words, mask, letters, shared };
}

// Analyse toute une collection : chaque paire, la grille la plus proche de chacune, les mots trop répétés.
export function analyze(grids, opts = {}) {
  const P = grids.map(g => profile(g, opts));
  const pairs = [];
  const nearest = grids.map(() => ({ index: -1, score: -1 }));
  for (let i = 0; i < P.length; i++) {
    for (let j = i + 1; j < P.length; j++) {
      const r = compare(P[i], P[j], opts);
      pairs.push({ a: i, b: j, ...r });
      if (r.score > nearest[i].score) nearest[i] = { index: j, score: r.score };
      if (r.score > nearest[j].score) nearest[j] = { index: i, score: r.score };
    }
  }
  pairs.sort((x, y) => y.score - x.score);

  const uses = new Map();
  P.forEach((p, i) => p.words.forEach(w => uses.set(w, [...(uses.get(w) || []), i])));
  const repeated = [...uses].map(([word, gridsUsing]) => ({ word, count: gridsUsing.length, grids: gridsUsing }))
    .filter(x => x.count > 1).sort((x, y) => y.count - x.count || x.word.localeCompare(y.word));

  return { pairs, nearest, repeated };
}

// Contrôle d'une grille candidate pendant la génération, contre les grilles déjà retenues.
//   limits.maxScore      : score global maximal toléré avec n'importe quelle grille retenue ;
//   limits.maxShared     : nombre maximal de mots significatifs en commun avec une même grille ;
//   limits.maxWordUses   : nombre maximal de grilles retenues pouvant déjà contenir un même mot.
// Renvoie { ok, reasons } ; usage typique : if (!check(cand, kept, limits).ok) on régénère.
export function check(candidate, kept, limits = {}, opts = {}) {
  const C = asProfile(candidate, opts), reasons = [];
  const counts = new Map();
  for (const k of kept) {
    const K = asProfile(k, opts);
    const r = compare(C, K, opts);
    if (limits.maxScore != null && r.score > limits.maxScore) reasons.push(`score ${r.score.toFixed(2)} > ${limits.maxScore}`);
    if (limits.maxShared != null && r.shared.length > limits.maxShared) reasons.push(`${r.shared.length} mots communs (${r.shared.join(', ')})`);
    if (limits.maxWordUses != null) for (const w of C.words) if (K.words.has(w)) counts.set(w, (counts.get(w) || 0) + 1);
  }
  if (limits.maxWordUses != null) for (const [w, n] of counts) if (n >= limits.maxWordUses) reasons.push(`${w} déjà dans ${n} grilles`);
  return { ok: reasons.length === 0, reasons };
}
