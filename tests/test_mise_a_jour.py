"""Mise à jour : bouton du bandeau, progression gardée, hors ligne, écran d'erreur.

Se joue sur une copie temporaire du jeu, servie lentement pour provoquer les conflits avec le service worker.
Variable MAJ=30 pour répéter davantage : l'ancien défaut n'apparaissait qu'une fois sur trois, dans WebKit.
"""
import http.server
import os
import pathlib
import re
import shutil
import tempfile
import threading
import time

from commun import RACINE, partie


def lancer(b):
    dossier = pathlib.Path(tempfile.mkdtemp(prefix='mf-maj-'))
    for f in ('index.html', 'sw.js', 'version.json', 'grids.json', 'manifest.webmanifest'):
        shutil.copy(RACINE / f, dossier / f)
    for d in ('fonts', 'icons'):
        shutil.copytree(RACINE / d, dossier / d)

    class Lent(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **k):
            super().__init__(*a, directory=str(dossier), **k)

        def do_GET(self):
            if 'grids.json' in self.path:
                time.sleep(1.2)
            try:
                super().do_GET()
            except (BrokenPipeError, ConnectionResetError):
                pass

        def log_message(self, *a):
            pass

    serveur = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Lent)
    threading.Thread(target=serveur.serve_forever, daemon=True).start()

    def publier(n):
        for f, motif, texte in (('index.html', r"APP_VERSION='\d+", f"APP_VERSION='{n}"), ('sw.js', r'mf-v\d+', f'mf-v{n}'), ('version.json', r'\d+', str(n))):
            p = dossier / f
            t, faits = re.subn(motif, texte, p.read_text(), count=1)
            assert faits == 1, f'numéro de version introuvable dans {f}'
            p.write_text(t)

    try:
        c = b.nav.new_context(viewport={'width': 390, 'height': 844})
        b.contextes.append(c)
        c.route('https://**', lambda r: r.abort())
        publier(1000)
        q = c.new_page()
        q.goto(f'http://127.0.0.1:{serveur.server_port}/')
        q.wait_for_selector('.L', timeout=20000)
        q.wait_for_timeout(4000)
        q.locator('.L').nth(3).click()
        q.keyboard.press('E')
        q.wait_for_timeout(200)
        rates, essais = [], int(os.environ.get('MAJ', 6))
        for n in range(1001, 1001 + essais):
            publier(n)
            q.evaluate("document.getElementById('upd').hidden=false")
            q.click('#upd-go')
            try:
                q.wait_for_function("n=>document.getElementById('ver')?.textContent.includes('Version '+n)&&document.querySelector('.L')", arg=n, timeout=30000)
            except Exception:
                rates.append(n)
            q.wait_for_timeout(2500)
        b.verifie(f'{essais} mises à jour de suite', not rates, f'ratées : {rates}')
        b.verifie('lettre conservée', 'E' in q.inner_text('#grid').split('\n'))
        serveur.shutdown()
        serveur.server_close()
        q.reload()
        q.wait_for_selector('.L', timeout=30000)
        b.verifie('jouable hors ligne', q.locator('.L').count() > 0)
    finally:
        serveur.server_close()
        shutil.rmtree(dossier, ignore_errors=True)

    panne = {'oui': True}
    q = b.ouvrir(partie(160), bloque=lambda url: panne['oui'] and 'grids.json' in url, attendre='#veil button')
    panne['oui'] = False
    q.click('#veil button')
    q.wait_for_selector('.L')
    b.verifie('bouton Réessayer', q.locator('.L').count() > 0)
