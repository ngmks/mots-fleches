"""Lance les tests du jeu dans WebKit (moteur de Safari) et dans Chrome.

  python3 tests/lancer.py                       tout
  python3 tests/lancer.py brouillon chrono      seulement ces tests
  python3 tests/lancer.py --moteur webkit       un seul moteur

Installation : pip install playwright, puis python3 -m playwright install webkit chromium
"""
import argparse
import importlib
import pathlib
import sys
import time

from playwright.sync_api import sync_playwright

from commun import Banc, navigateur

noms = sorted(f.stem[5:] for f in pathlib.Path(__file__).parent.glob('test_*.py'))
a = argparse.ArgumentParser()
a.add_argument('tests', nargs='*', help=', '.join(noms))
a.add_argument('--moteur', choices=('webkit', 'chrome'))
o = a.parse_args()
inconnus = set(o.tests) - set(noms)
if inconnus:
    a.error(f'test inconnu : {", ".join(inconnus)} (disponibles : {", ".join(noms)})')

rate = False
with sync_playwright() as p:
    for moteur in (o.moteur,) if o.moteur else ('webkit', 'chrome'):
        nav = navigateur(p, moteur)
        for nom in o.tests or noms:
            b, t = Banc(nav, moteur, nom), time.time()
            try:
                importlib.import_module(f'test_{nom}').lancer(b)
            except Exception as e:
                b.echecs.append('interrompu')
                print(f'  ÉCHEC [{moteur}] {nom} : interrompu, {type(e).__name__} : {str(e)[:300]}')
            b.verifie('aucune erreur JavaScript', not b.erreurs, b.erreurs[:3])
            b.fermer()
            rate |= bool(b.echecs)
            print(f'{moteur:7} {nom:12} {b.reussis} réussis, {len(b.echecs)} échec(s), {time.time() - t:.0f} s')
        nav.close()
print('ÉCHEC' if rate else 'Tout est bon.')
sys.exit(rate)
