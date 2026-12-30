"""Partie complète sur la grille 144 : saisie, effacement, indices, erreur, fin, grille suivante, thème."""
from commun import GRILLES, TAILLES, aller, etat, indice, partie, recharger, solution, taper, terminees

N = 143


def lancer(b):
    s = terminees(N)
    v = ['.'] * 81
    for mot in ('ADORABLE', 'EVALUANT', 'ANNEXE', 'NU'):
        m = next(x for x in GRILLES[N]['slots'] if x['word'] == mot)
        for c, l in zip(m['cells'], mot):
            v[c] = l
    s['g'].update(partie(N, v, t=95)['g'])
    s['cur'] = N
    q = b.ouvrir(s)
    b.verifie('partie reprise avec 4 mots', etat(q, N)['mots'] == 4)
    aller(q, N, 'BUNKER')
    depart = etat(q, N)['mot']
    b.verifie('lettres croisées déjà là', depart == 'BU__E_', depart)
    b.verifie('14 lettres au clavier', q.locator('#kb button').count() == 14)

    touche = q.evaluate("[...document.querySelectorAll('#kb button:not(.used)')].map(x=>x.dataset.k).find(k=>!'BUNKER'.includes(k))")
    q.locator(f'#kb button[data-k={touche}]:not(.used)').first.click()
    b.verifie('lettre posée', etat(q, N)['mot'] == f'BU{touche}_E_')
    q.locator('#dash span').nth(2).click()
    b.verifie('un appui enlève la lettre', etat(q, N)['mot'] == depart)
    q.locator('#dash span').nth(0).click()
    b.verifie('une lettre verrouillée reste', etat(q, N)['mot'] == depart)

    q.locator('#dash span').nth(2).click()
    indice(q, '#h-cell')
    e = etat(q, N)
    b.verifie('lettre dévoilée et marquée', e['mot'] == 'BUN_E_' and e['devoilees'] == 1, e)
    q.locator('#dash span').nth(2).click()
    b.verifie('une lettre dévoilée reste', etat(q, N)['mot'] == 'BUN_E_')
    q.locator('#dash span').nth(3).click()
    indice(q, '#h-fix')
    b.verifie('tri : seules les lettres du mot restent', q.evaluate("[...document.querySelectorAll('#kb button:not(.used)')].map(x=>x.dataset.k).sort().join('')") == 'KR')
    q.locator('#dash span').nth(5).click()
    q.locator('#kb button[data-k=R]:not(.used)').first.click()
    b.verifie('lettre posée après tri marquée', etat(q, N)['triees'] == 1)
    q.locator('#dash span').nth(3).click()
    taper(q, 'Z')
    e = etat(q, N)
    b.verifie('mot faux : rouge, une erreur, on reste dessus', e['rouges'] > 0 and e['erreurs'] == 1 and e['mot'] == 'BUNZER', e)

    for _ in range(25):
        if etat(q, N)['fin']:
            break
        if not etat(q, N)['indices']:
            q.click('#next')
        indice(q, '#h-word')
        if not etat(q, N)['fin']:
            q.click('#next')
    e = etat(q, N)
    b.verifie('grille terminée', e['fin'] and e['mots'] == len(GRILLES[N]['slots']), e)
    recharger(q)
    b.verifie('fin conservée après rechargement', etat(q, N)['fin'])
    b.verifie('grille suivante proposée', q.inner_text('#e-next') == f'Jouer la grille {N + 2}')
    q.click('#e-pick')
    q.click('[data-f=todo]')
    b.verifie('filtre À faire', q.locator('#gl button').count() == len(GRILLES) - N - 1)
    q.click('#p-stat')
    b.verifie('statistiques affichées', q.locator('#stats .facts li').count() >= 4)
    q.click('#p-back')
    q.click('#b-theme')
    b.verifie('thème changé et gardé', q.evaluate("document.documentElement.dataset.theme===localStorage.getItem('mf-theme')"))

    # Une collection entièrement terminée ne doit rien proposer ; une collection agrandie propose la suite.
    q = b.ouvrir(terminees(len(GRILLES)))
    b.verifie('tout terminé : pas de grille suivante', not q.is_visible('#e-next'))
    q = b.ouvrir(terminees(len(GRILLES) - 1))
    q.click('#e-next')
    b.verifie('nouvelle grille ouverte', q.inner_text('#gname') == f'Grille {len(GRILLES)}')

    for l, h in TAILLES:
        q = b.ouvrir(largeur=l, hauteur=h)
        b.verifie(f'pas de débordement en largeur ({l})', q.evaluate('document.documentElement.scrollWidth<=innerWidth'))
