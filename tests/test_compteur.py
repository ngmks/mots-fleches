"""Compteur d'appareils : un seul signal par appareil. Le site et GoatCounter sont simulés."""
from commun import RACINE

SITE = 'https://ngmks.github.io/mots-fleches/'
GIF = bytes.fromhex('47494638396101000100800000000000ffffff21f90401000000002c00000000010001000002024401003b')


def lancer(b):
    c = b.nav.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
    b.contextes.append(c)
    c.add_init_script("Object.defineProperty(navigator,'webdriver',{get:()=>false})")
    envois, service = [], {'marche': False}

    def compteur(r):
        if '/count?' not in r.request.url:
            return r.fulfill(headers={'Access-Control-Allow-Origin': '*'}, content_type='application/json', body='{"count":"1,234"}')
        envois.append(r.request.url)
        return r.fulfill(content_type='image/gif', body=GIF) if service['marche'] else r.abort()
    c.route('**/*', lambda r: r.abort())
    c.route(SITE + '**', lambda r: r.fulfill(path=RACINE / (r.request.url.split('?')[0][len(SITE):] or 'index.html')))
    c.route('https://mks.goatcounter.com/**', compteur)
    q = c.new_page()

    def ouvrir():
        q.goto(SITE)
        q.wait_for_timeout(2700)
    ouvrir()
    b.verifie('service en panne : appareil non marqué', len(envois) == 1 and not q.evaluate("localStorage.getItem('mf-counted')"), envois)
    service['marche'] = True
    ouvrir()
    b.verifie('nouvel essai réussi', len(envois) == 2 and q.evaluate("localStorage.getItem('mf-counted')") == '1', envois)
    ouvrir()
    b.verifie('réouverture : aucun nouvel envoi', len(envois) == 2, envois)
    q.click('#b-pick')
    q.wait_for_timeout(300)
    b.verifie('total affiché', q.inner_text('#vis').startswith('1') and 'appareils' in q.inner_text('#vis'), q.inner_text('#vis'))

    q = b.ouvrir()
    q.wait_for_timeout(2700)
    b.verifie('rien n\'est envoyé hors du vrai site', len(envois) == 2)
