// Remplace ou ajoute des grilles en évitant les répétitions (règles : tools/rules.mjs).
//
// Usage :
//   node tools/generate.mjs --replace 108-200   remplace ces grilles, sans toucher aux autres
//   node tools/generate.mjs --add 20            ajoute 20 grilles à la fin
// Nécessite gcc (le moteur tools/engine.c est compilé au lancement).
// Écrit tools/data/collection.json, puis lancer : node tools/build-grids.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { RULES, allowedWords } from './rules.mjs';

const args = process.argv.slice(2), arg = n => (args.includes(n) ? args[args.indexOf(n) + 1] : null);
const url = f => new URL(`./data/${f}`, import.meta.url), load = f => JSON.parse(fs.readFileSync(url(f), 'utf8'));
const old = load('collection.json').grids, common = load('common.json');
// Seuls les mots courants sont proposés (common.json, du plus au moins fréquent) ; les 7 000 premiers sont préférés.
const dict = common, favorite = new Set(common.slice(0, 7000));
const fam = load('families.json');

const todo = [];
if (arg('--replace')) { const [a, b] = arg('--replace').split('-').map(Number); for (let i = a; i <= (b || a); i++) todo.push(i - 1); }
if (arg('--add')) for (let k = 0; k < +arg('--add'); k++) todo.push(old.length + k);
if (!todo.length) { console.log('Rien à faire : voir l\'usage en tête de fichier.'); process.exit(1); }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mf-')), exe = path.join(tmp, 'engine');
execFileSync('gcc', ['-O3', '-march=native', '-w', '-o', exe, fileURLToPath(new URL('./engine.c', import.meta.url)), '-lm']);

const ids = new Map(), keyId = k => (ids.has(k) ? ids.get(k) : (ids.set(k, ids.size + 1), ids.size));
const grids = old.slice(); for (const i of todo) grids[i] = null;
// Les anciennes dispositions remplacées restent interdites, pour ne pas les retrouver.
const masks = new Set(old.map(g => g.mask.join('')));

// Lance une recherche par processeur et garde la première grille trouvée.
function search(two, three, seconds) {
  return new Promise(done => {
    const kids = []; let left = os.cpus().length;
    for (let n = left; n > 0; n--) {
      const kid = spawn(exe, [path.join(tmp, 'w'), path.join(tmp, 'm'), String(crypto.randomInt(2 ** 31)), String(seconds), String(two), String(three)], { stdio: ['ignore', 'pipe', 'ignore'] });
      let out = ''; kid.stdout.on('data', d => { out += d; });
      kid.on('close', code => { if (code === 0 && out.trim()) { done(out.trim()); kids.forEach(k => k.kill()); } else if (--left === 0) done(''); });
      kids.push(kid);
    }
  });
}
async function run(words, two, three, seconds) {
  fs.writeFileSync(path.join(tmp, 'w'), words.map(w => [w, favorite.has(w) ? 1 : 0, ...(fam[w] || []).slice(0, 6).map(keyId)].join(' ')).join('\n') + '\n');
  fs.writeFileSync(path.join(tmp, 'm'), [...masks].join('\n') + '\n');
  const out = await search(two, three, seconds);
  if (!out) return null;
  const [mask, ...slots] = out.split(' ');
  return { mask: [...mask].map(Number), slots: slots.map(s => {
    const [dir, type, start, owner, word] = s.split(':'), step = dir === 'h' ? 1 : 9;
    return { cells: [...word].map((_, p) => +start + p * step), dir, owner: +owner, type, word };
  }) };
}

// Reprise après interruption : --resume fichier.jsonl (lignes { i, g } écrites par une exécution précédente).
if (arg('--resume')) for (const l of fs.readFileSync(arg('--resume'), 'utf8').trim().split('\n')) {
  const { i, g } = JSON.parse(l); if (!grids[i]) { grids[i] = g; masks.add(g.mask.join('')); fs.appendFileSync(path.join(tmp, 'done.jsonl'), l + '\n'); }
}
for (const i of todo) {
  if (grids[i]) continue;
  const t0 = Date.now(); let g = null, level = '';
  // Règles strictes d'abord ; assouplies par étapes seulement si aucune grille n'est trouvée.
  g = await run(allowedWords(dict, grids, i, fam), RULES.maxTwo, RULES.maxThree, 45);
  while (!g) { level = ' (familles : écart 12)'; g = await run(allowedWords(dict, grids, i, fam, { ...RULES, familyUses: 9, familyGap: 12 }), RULES.maxTwo, RULES.maxThree, 90); }
  grids[i] = g; masks.add(g.mask.join(''));
  fs.appendFileSync(path.join(tmp, 'done.jsonl'), JSON.stringify({ i, g }) + '\n');   // secours en cas d'interruption
  console.log(`grille ${i + 1} : ${((Date.now() - t0) / 1000).toFixed(0)} s${level}`);
}
fs.writeFileSync(url('collection.json'), '{"grids": [\n' + grids.map(g => JSON.stringify(g)).join(',\n') + '\n]}\n');
fs.writeFileSync(url('last-changes.json'), JSON.stringify({ changed: todo.filter(i => i < old.length) }) + '\n');
fs.rmSync(tmp, { recursive: true });
console.log(`Collection écrite : ${grids.length} grilles.`);
