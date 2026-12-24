// Assemble grids.json (lu par le jeu) à partir de la collection, du dictionnaire et des définitions.
// Usage : node tools/build-grids.mjs
// S'il manque des définitions, la liste est écrite dans tools/data/missing.txt et rien n'est modifié.
import fs from 'node:fs';
import crypto from 'node:crypto';

const data = f => JSON.parse(fs.readFileSync(new URL(`./data/${f}`, import.meta.url), 'utf8'));
const grids = data('collection.json').grids;
const orig = new Map(data('dictionary.json'));
const defs = data('definitions.json');
// Définitions écrites pour une grille précise (numéro affiché dans le jeu) ; elles priment sur definitions.json.
const byGrid = data('definitions-by-grid.json');
// Niveau difficile (ou unique, avant la grille 161) et niveau facile.
const defOf = (word, i) => byGrid[i + 1]?.[word] ?? defs[word];
const easyByGrid = data('definitions-easy-by-grid.json');
const easyOf = (word, i) => easyByGrid[i + 1]?.[word] ?? defs[word];
const hasLevels = i => !!byGrid[i + 1];
const changed = fs.existsSync(new URL('./data/last-changes.json', import.meta.url)) ? data('last-changes.json').changed : [];
// On garde aussi les grilles remplacées lors des générations précédentes.
const previous = fs.existsSync(new URL('../grids.json', import.meta.url))
  ? JSON.parse(fs.readFileSync(new URL('../grids.json', import.meta.url), 'utf8')).legacyReset || [] : [];

const missing = [...new Set(grids.flatMap((g, i) => g.slots.map(s => s.word).filter(w => !defOf(w, i))))].sort();
if (missing.length) {
  fs.writeFileSync(new URL('./data/missing.txt', import.meta.url), missing.map(w => `${w}=${orig.get(w) || ''}`).join('\n') + '\n');
  console.log(`${missing.length} mot(s) sans définition, listés dans tools/data/missing.txt. grids.json n'est pas modifié.`);
  process.exit(1);
}
fs.rmSync(new URL('./data/missing.txt', import.meta.url), { force: true });

// Règle, à partir de la grille 161 : un mot ne reprend jamais une définition déjà utilisée pour lui dans une grille précédente.
const UNIQUE_FROM = 161, used = new Set(), repeated = [];
grids.forEach((g, i) => g.slots.forEach(s => {
  for (const def of hasLevels(i) ? [defOf(s.word, i), easyOf(s.word, i)] : [defOf(s.word, i)]) {
    const key = `${s.word}=${def}`;
    if (i + 1 >= UNIQUE_FROM && used.has(key)) repeated.push(`grille ${i + 1} : ${key}`);
    used.add(key);
  }
}));
if (repeated.length) {
  console.log(`${repeated.length} définition(s) déjà utilisée(s) pour le même mot, à réécrire dans tools/data/definitions-by-grid.json (difficile) ou definitions-easy-by-grid.json (facile). grids.json n'est pas modifié.\n${repeated.join('\n')}`);
  process.exit(1);
}

// Niveau moyen : la moitié des mots en devinette, chacun croisant au moins deux mots à définition directe (ou tous ses croisements s'il en a moins).
function riddlesForMedium(g) {
  const n = g.slots.length, cross = g.slots.map((a, x) => g.slots.map((b, y) => y).filter(y => y !== x && g.slots[y].cells.some(c => a.cells.includes(c))));
  const hard = new Set(), ok = () => [...hard].every(x => cross[x].filter(y => !hard.has(y)).length >= Math.min(2, cross[x].length));
  for (const x of g.slots.map((_, k) => k).sort((a, b) => cross[b].length - cross[a].length || a - b)) {
    if (hard.size >= n / 2) break;
    hard.add(x);
    if (!ok()) hard.delete(x);
  }
  return hard;
}

// L'identifiant d'une grille permet au jeu d'oublier la progression d'une grille qui a été remplacée.
const id = g => crypto.createHash('sha1').update(g.slots.map(s => s.word).join(',') + g.mask.join('')).digest('hex').slice(0, 10);
const out = {
  version: 2,
  // Grilles remplacées depuis la version 1 (dont la progression enregistrée sans identifiant doit être oubliée).
  legacyReset: [...new Set([...previous, ...changed])].sort((x, y) => x - y),
  // def : devinette (ou définition unique) ; e : définition facile ; m = 1 : devinette aussi au niveau moyen.
  grids: grids.map((g, i) => {
    const medium = hasLevels(i) ? riddlesForMedium(g) : null;
    return {
      id: id(g),
      mask: g.mask,
      slots: g.slots.map((s, k) => ({ ...s, o: orig.get(s.word) || s.word.toLowerCase(), def: defOf(s.word, i),
        ...(medium && { e: easyOf(s.word, i) }), ...(medium?.has(k) && { m: 1 }) }))
    };
  })
};
fs.writeFileSync(new URL('../grids.json', import.meta.url), JSON.stringify(out));
console.log(`grids.json écrit : ${out.grids.length} grilles.`);
