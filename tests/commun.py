"""Outils partagés par les tests : ouverture du jeu, saisie, lecture de l'écran, bilan.

Le jeu est servi depuis le dépôt à une adresse fictive et GoatCounter est toujours bloqué ou simulé :
aucun test ne contacte le vrai site ni ne fausse le compteur d'appareils.
"""
import json
import pathlib
import shutil

RACINE = pathlib.Path(__file__).resolve().parent.parent
GRILLES = json.loads((RACINE / 'grids.json').read_text())['grids']
ADRESSE = 'http://jeu.test/'
TAILLES = ((390, 844), (375, 667), (320, 568))


def solution(n):
    """Lettres de la grille d'indice n (0 = grille 1), « . » pour les cases de définition."""
    v = ['.'] * 81
    for s in GRILLES[n]['slots']:
        for c, lettre in zip(s['cells'], s['word']):
            v[c] = lettre
    return v


def partie(n, lettres='.' * 81, **champs):
    """Sauvegarde d'une seule grille, au format de localStorage."""
    return {'cur': n, 'g': {str(n): {'id': GRILLES[n]['id'], 'v': ''.join(lettres), **champs}}}


def terminees(nombre):
    """Sauvegarde où les premières grilles sont terminées, avec indices et erreurs variés."""
    g = {}
    for n in range(nombre):
        v = solution(n)
        cases = [i for i, x in enumerate(v) if x != '.']
        indice = n % 3 == 0
        g[str(n)] = {'id': GRILLES[n]['id'], 'v': ''.join(v), 'd': 1, 't': 300 + n * 37 % 240, 'e': n % 4,
                     'c': 1766000000000 + n * 1000000, 'r': cases[:2] if indice else [], 'hc': 2 if indice else 0,
                     'w': 0, 'h': [], 'a': [], 'p': {}}
    return {'cur': nombre - 1, 'g': g}


def navigateur(p, moteur):
    if moteur == 'webkit':
        return p.webkit.launch()
    chemin = shutil.which('google-chrome') or shutil.which('chromium')
    return p.chromium.launch(executable_path=chemin) if chemin else p.chromium.launch()


class Banc:
    """Un navigateur et le bilan des contrôles d'un test."""

    def __init__(self, nav, moteur, nom):
        self.nav, self.moteur, self.nom = nav, moteur, nom
        self.reussis, self.echecs, self.erreurs, self.contextes = 0, [], [], []

    def verifie(self, intitule, condition, detail=''):
        if condition:
            self.reussis += 1
        else:
            self.echecs.append(intitule)
            print(f'  ÉCHEC [{self.moteur}] {self.nom} : {intitule} {detail}')

    def ouvrir(self, sauvegarde=None, largeur=390, hauteur=844, horloge=False, marge=0, bloque=None, attendre='.L'):
        """Ouvre le jeu. horloge : temps simulé ; marge : hauteur de la zone de l'heure ; bloque(url) : requêtes à refuser."""
        c = self.nav.new_context(viewport={'width': largeur, 'height': hauteur}, service_workers='block', color_scheme='dark')
        self.contextes.append(c)

        def servir(r):
            url = r.request.url
            if not url.startswith(ADRESSE) or (bloque and bloque(url)):
                return r.abort()
            r.fulfill(path=RACINE / (url.split('?')[0][len(ADRESSE):] or 'index.html'))
        c.route('**/*', servir)
        if sauvegarde:
            texte = json.dumps(json.dumps(sauvegarde))
            c.add_init_script(f"if(!localStorage.getItem('mf-store'))localStorage.setItem('mf-store',{texte})")
        q = c.new_page()
        q.on('pageerror', lambda e: self.erreurs.append(str(e)))
        if horloge:
            q.clock.install()
        q.goto(ADRESSE)
        q.wait_for_selector(attendre)
        if marge:
            q.add_style_tag(content=f':root{{--safe-t:{marge}px!important}}')
        if horloge:
            q.clock.run_for(300)
        else:
            q.evaluate('document.fonts.ready')
            q.wait_for_timeout(150)
        return q

    def fermer(self):
        for c in self.contextes:
            c.close()


def charger(q, n):
    """Affiche la grille d'indice n sans passer par « Mes grilles »."""
    q.evaluate("n=>{const b=document.getElementById('e-next');b.dataset.g=n;b.click()}", n)


def recharger(q):
    q.reload()
    q.wait_for_selector('.L')


def aller(q, n, mot):
    k = next(i for i, s in enumerate(GRILLES[n]['slots']) if s['word'] == mot)
    q.evaluate("k=>document.querySelector(`.d[data-s='${k}']`).click()", k)


def taper(q, texte):
    for lettre in texte:
        q.keyboard.press(lettre)


def indice(q, bouton, horloge=False):
    """Appui long sur un bouton d'indice, puis confirmation."""
    attend = q.clock.run_for if horloge else q.wait_for_timeout
    r = q.locator(bouton).bounding_box()
    q.mouse.move(r['x'] + 20, r['y'] + 20)
    q.mouse.down()
    attend(700)
    q.mouse.up()
    attend(400)
    q.locator('#hmenu label').click()
    attend(350)


def etat(q, n):
    """Ce que le joueur voit et ce qui est enregistré pour la grille d'indice n."""
    q.wait_for_timeout(40)
    return q.evaluate("""n=>{const s=(JSON.parse(localStorage['mf-store']||'{"g":{}}').g||{})[n]||{},$=i=>document.getElementById(i),nb=c=>document.querySelectorAll(c).length;
      return {erreurs:s.e||0,mots:parseInt($('ptext').textContent),info:$('cinfo').textContent,bouton:$('bd-t').textContent,
      brouillon:$('b-draft').getAttribute('aria-pressed')==='true',vertes:nb('.L.lock'),rouges:nb('.L.bad'),essai:nb('.L.draft'),
      devoilees:nb('.L.hint'),triees:nb('.L.aid'),fin:document.body.classList.contains('fin'),
      indices:!document.querySelector('.hints').classList.contains('off'),
      mot:[...document.querySelectorAll('#dash i')].map(i=>i.textContent||'_').join('')}}""", n)
