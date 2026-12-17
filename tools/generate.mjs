// Génère ou répare la collection de grilles en respectant les règles de ressemblance.
//
// Usage :
//   node tools/generate.mjs --fix          remplace, à leur place, les grilles qui enfreignent les règles
//   node tools/generate.mjs --add 20       ajoute 20 grilles à la fin
// Options : --max-shared 2  --max-word-uses 3  --dry (affiche sans écrire)
//
// Règles (vérifiées dans l'ordre de la collection, les premières grilles sont prioritaires) :
//   1. une disposition des cases de définition n'est jamais utilisée deux fois ;
//   2. un mot significatif (4 lettres et plus) apparaît au plus dans --max-word-uses grilles ;
//   3. deux grilles partagent au plus --max-shared mots significatifs.
// Les règles 1 et 2 sont appliquées pendant la génération, la règle 3 juste après.
//
// Écrit tools/data/collection.json, puis lancer : node tools/build-grids.mjs
import fs from 'node:fs';
import crypto from 'node:crypto';
import { createEngine } from './engine.mjs';
import { profile, check, DEFAULTS } from './similarity.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => (args.includes(name) ? +args[args.indexOf(name) + 1] : def);
const RULES = { maxShared: opt('--max-shared', 2), maxWordUses: opt('--max-word-uses', 3) };
const ADD = opt('--add', 0), FIX = args.includes('--fix'), DRY = args.includes('--dry');
const COLLECTION = new URL('./data/collection.json', import.meta.url);
const DICT = new URL('./data/dictionary.json', import.meta.url);

const grids = JSON.parse(fs.readFileSync(COLLECTION, 'utf8')).grids;
const maskKey = g => g.mask.join('');

// Vérifie une grille contre celles déjà retenues : règles de ressemblance + disposition unique.
function verdict(g, kept) {
  const r = check(g, kept, RULES);
  if (kept.some(k => maskKey(k) === maskKey(g))) r.reasons.unshift('disposition déjà utilisée');
  return { ok: r.reasons.length === 0, reasons: r.reasons };
}

// 1. Repère les grilles non conformes.
const kept = [], bad = [];
grids.forEach((g, i) => {
  const v = verdict(g, kept);
  if (v.ok) kept.push(g); else bad.push(i);
  if (!v.ok) console.log(`grille ${i + 1} non conforme : ${v.reasons.slice(0, 3).join(' ; ')}`);
});
console.log(`${grids.length - bad.length} grilles conformes, ${bad.length} à remplacer.`);
const todo = [...(FIX ? bad : []), ...Array.from({ length: ADD }, (_, k) => grids.length + k)];
if (!todo.length || DRY) process.exit(0);

// 2. Génère les remplaçantes, une par une, en tenant compte de tout ce qui est déjà retenu.
const engine = createEngine();
engine.build(JSON.parse(fs.readFileSync(DICT, 'utf8')).map(([n]) => n));
const final = grids.slice();
for (const i of bad) final[i] = null;
const retained = () => final.filter(Boolean);

for (const i of todo) {
  const t0 = Date.now();
  for (let attempt = 1; ; attempt++) {
    const all = retained();
    const usedMasks = new Set(all.map(maskKey));
    const uses = new Map();
    for (const g of all) for (const w of profile(g).words) uses.set(w, (uses.get(w) || 0) + 1);
    const banned = new Set([...uses].filter(([, n]) => n >= RULES.maxWordUses).map(([w]) => w));
    const g = engine.generate(crypto.randomInt(2 ** 31), { usedMasks, banned });
    if (!g) continue;
    const cand = { mask: g.mask, slots: g.slots };
    const v = verdict(cand, all);
    if (!v.ok) { console.log(`  grille ${i + 1}, essai ${attempt} refusé : ${v.reasons[0]}`); continue; }
    final[i] = cand;
    console.log(`grille ${i + 1} générée en ${Math.round((Date.now() - t0) / 1000)} s (${attempt} essai(s))`);
    break;
  }
  // Sauvegarde après chaque grille : une grille pas encore remplacée garde provisoirement l'ancienne version.
  fs.writeFileSync(COLLECTION, '{"grids": [\n' + final.map((g, k) => g || grids[k]).filter(Boolean)
    .map(g => JSON.stringify(g)).join(',\n') + '\n]}\n');
}
console.log(`Collection écrite : ${final.length} grilles. Remplacées ou ajoutées : ${todo.map(i => i + 1).join(', ')}.`);
fs.writeFileSync(new URL('./data/last-changes.json', import.meta.url), JSON.stringify({ changed: todo }) + '\n');
