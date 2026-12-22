// Règles de répétition entre grilles. Les numéros de grille sont des positions dans la collection (0 = première).
export const RULES = {
  // Un mot de 4 lettres et plus déjà présent dans une grille n'est jamais repris à l'identique.
  familyUses: 2,   // une famille (ARRET, ARRETA, ARRETEES…) apparaît dans 2 grilles au plus…
  familyGap: 40,   // … espacées d'au moins 40 grilles
  shortUses: { 2: 5, 3: 3 },   // un mot de 2 ou 3 lettres n'est plus choisi une fois présent dans ce nombre de grilles
  shortGap: 20,    // écart minimal, en nombre de grilles, entre deux apparitions d'un même mot court
  maxTwo: 1,       // mots de 2 lettres par grille
  maxThree: 4      // mots de 3 lettres par grille
};
// Mots écartés des nouvelles grilles (vulgaires ou violents).
export const EXCLUDED = new Set(('SALOPE SALOPES PUTAIN PUTAINS PUTE PUTES MERDE MERDES CONNARD CONNARDS CONNASSE ENCULE ENCULES BITE BITES COUILLE COUILLES CUL CULS ' +
  'CHIE CHIER CHIEE CHIEES BORDEL BORDELS NICHON NICHONS NIQUE NIQUER VIOL VIOLE VIOLER VIOLEE VIOLEES VIOLEUR VIOLEURS VIOLS PEDE PEDES NEGRE NEGRES PORNO ANAL ANALE SALAUD SALAUDS BAISER BAISEE BAISES BAISE FOUTRE FOUTU FOUTUE FOUTUS CHIANT CHIANTE VAGINAL VAGINALE ROBERT ROBERTS GOUINE GOUINES TAPETTE TAPETTES YOUPIN YOUPINS NEGRESSE BOUGNOUL SUCES BRANLE BRANLER').split(' '));

const keysOf = (w, fam) => (w.length < 4 ? [] : fam[w] || ['~' + w]);

// Mots utilisables pour la grille n° pos, compte tenu des grilles déjà en place (tableau, null = à générer).
export function allowedWords(dict, grids, pos, fam, rules = RULES) {
  const famAt = new Map(), shortAt = new Map(), seen = new Set();
  grids.forEach((g, i) => {
    if (!g) return;
    const ks = new Set();
    for (const s of g.slots) {
      if (s.word.length < 4) shortAt.set(s.word, [...(shortAt.get(s.word) || []), i]);
      else { seen.add(s.word); keysOf(s.word, fam).forEach(k => ks.add(k)); }
    }
    ks.forEach(k => famAt.set(k, [...(famAt.get(k) || []), i]));
  });
  return dict.filter(w => {
    if (EXCLUDED.has(w)) return false;
    if (w.length < 4) {
      const at = shortAt.get(w) || [];
      return at.length < rules.shortUses[w.length] && at.every(i => Math.abs(i - pos) >= rules.shortGap);
    }
    return !seen.has(w) && keysOf(w, fam).every(k => {
      const at = famAt.get(k) || [];
      return at.length < rules.familyUses && at.every(i => Math.abs(i - pos) >= rules.familyGap);
    });
  });
}
