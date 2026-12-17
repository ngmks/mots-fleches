// Rapport de ressemblance d'une collection de grilles.
// Usage : node tools/similarity-report.mjs [grids.json] [--min-len 4] [--json]
import fs from 'node:fs';
import { analyze, check, DEFAULTS } from './similarity.mjs';

const args = process.argv.slice(2);
const file = args.find(a => !a.startsWith('--')) || 'grids.json';
const minLen = args.includes('--min-len') ? +args[args.indexOf('--min-len') + 1] : DEFAULTS.minLen;
const asJson = args.includes('--json');
const grids = JSON.parse(fs.readFileSync(file, 'utf8')).grids;
const opts = { minLen };
const { pairs, nearest, repeated } = analyze(grids, opts);

// Simule un tri après génération : on garde les grilles dans l'ordre, on écarte celles qui dépassent la limite.
function simulate(limits) {
  const kept = [], rejected = [];
  grids.forEach((g, i) => (check(g, kept, limits, opts).ok ? kept.push(g) : rejected.push(i + 1)));
  return rejected;
}

if (asJson) {
  console.log(JSON.stringify({ pairs: pairs.slice(0, 50), nearest, repeated }, null, 1));
  process.exit(0);
}

const pct = x => `${Math.round(x * 100)} %`;
const n = grids.length;
console.log(`${n} grilles, ${pairs.length} paires comparées, mots de ${minLen} lettres et plus.\n`);

console.log('Score global des paires :');
for (const [lo, hi] of [[0, .1], [.1, .2], [.2, .3], [.3, .4], [.4, .5], [.5, 1.01]]) {
  const k = pairs.filter(p => p.score >= lo && p.score < hi).length;
  console.log(`  ${pct(lo).padStart(5)} à ${pct(Math.min(hi, 1)).padStart(5)} : ${String(k).padStart(5)} paires`);
}

console.log('\nMots communs par paire :');
const byShared = {};
pairs.forEach(p => { byShared[p.shared.length] = (byShared[p.shared.length] || 0) + 1; });
Object.keys(byShared).map(Number).sort((a, b) => a - b).forEach(k => console.log(`  ${k} mot(s) : ${byShared[k]} paires`));

console.log('\nLes 10 paires les plus proches :');
pairs.slice(0, 10).forEach(p => console.log(
  `  grilles ${p.a + 1} et ${p.b + 1} : score ${pct(p.score)} (mots ${pct(p.words)}, masque ${pct(p.mask)}, lettres ${pct(p.letters)}) ${p.shared.join(', ')}`));

const near = nearest.map(x => x.score).sort((a, b) => a - b);
console.log(`\nVoisine la plus proche de chaque grille : médiane ${pct(near[Math.floor(n / 2)])}, maximum ${pct(near[n - 1])}.`);

console.log(`\nMots répétés : ${repeated.length} mots apparaissent dans plusieurs grilles.`);
console.log('  ' + repeated.slice(0, 20).map(r => `${r.word} ×${r.count}`).join(', '));

console.log('\nGrilles écartées selon le seuil (tri dans l\'ordre de la collection) :');
for (const maxScore of [0.2, 0.25, 0.3, 0.35]) console.log(`  score > ${pct(maxScore)} : ${simulate({ maxScore }).length} grilles`);
for (const maxShared of [1, 2, 3]) console.log(`  plus de ${maxShared} mot(s) commun(s) avec une même grille : ${simulate({ maxShared }).length} grilles`);
for (const maxWordUses of [2, 3, 4]) console.log(`  un mot déjà présent dans ${maxWordUses} grilles : ${simulate({ maxWordUses }).length} grilles`);
