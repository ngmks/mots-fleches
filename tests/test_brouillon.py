"""Brouillon : aucun indice donné au joueur tant que le mot n'est pas vérifié, croisements vérifiés normalement."""
from commun import GRILLES, aller, etat, indice, partie, recharger, solution, taper

N = 160
MOTS = {s['word']: s for s in GRILLES[N]['slots']}


def lancer(b):
    vide = partie(N)
    e = lambda: etat(q, N)
    basculer = lambda: q.click('#b-draft')

    q = b.ouvrir(vide)
    aller(q, N, 'ADORE')
    b.verifie('désactivé au départ', not e()['brouillon'])
    basculer()
    taper(q, 'ADORE')
    s = e()
    b.verifie('mot juste : rien ne le trahit', s['mots'] == s['vertes'] == s['erreurs'] == 0 and s['essai'] == 5 and s['bouton'] == 'Vérifier', s)
    q.click('#b-list')
    b.verifie('la liste ne trahit pas', q.locator('#list li.ok').count() == 0)
    q.click('#l-back')
    q.click('#b-pick')
    b.verifie('Mes grilles ne trahit pas', q.inner_text('#p-go2').startswith('0 mot'))
    q.click('#p-back')
    recharger(q)
    aller(q, N, 'ADORE')
    s = e()
    b.verifie('conservé après rechargement', s['essai'] == 5 and s['vertes'] == 0 and s['bouton'] == 'Vérifier', s)
    basculer()
    s = e()
    b.verifie('vérifié juste', s['mots'] == 1 and s['vertes'] == 5 and s['erreurs'] == 0, s)

    aller(q, N, 'ERUDIT')
    basculer()
    taper(q, 'ERUDIX')
    s = e()
    b.verifie('mot faux : aucune erreur', s['erreurs'] == s['rouges'] == 0, s)
    basculer()
    s = e()
    b.verifie('vérifié faux : une erreur', s['erreurs'] == 1 and s['rouges'] > 0 and not s['brouillon'], s)
    basculer()
    b.verifie('retour au brouillon : rouge retiré', e()['rouges'] == 0)
    basculer()
    b.verifie('revérifié sans changement : pas de deuxième erreur', e()['erreurs'] == 1)
    aller(q, N, 'EDUCATIF')
    b.verifie('réglage propre à chaque mot', not e()['brouillon'])

    # NOEUD et ADORE se croisent ; il ne manque à NOEUD que la lettre commune.
    noeud, adore = MOTS['NOEUD'], MOTS['ADORE']
    commune = (set(noeud['cells']) & set(adore['cells'])).pop()
    v = ['.'] * 81
    for c, l in zip(noeud['cells'], 'NOEUD'):
        if c != commune:
            v[c] = l
    faux = ''.join('B' if c == commune else l for c, l in zip(adore['cells'], 'ADORE'))
    croise = partie(N, v, t=5)

    q = b.ouvrir(croise)
    aller(q, N, 'ADORE')
    basculer()
    taper(q, faux)
    s = e()
    b.verifie('croisé sans brouillon et faux : une erreur', s['erreurs'] == 1 and s['rouges'] > 0, s)
    q = b.ouvrir(croise)
    aller(q, N, 'ADORE')
    basculer()
    taper(q, 'ADORE')
    s = e()
    b.verifie('croisé sans brouillon et juste : sa lettre est confirmée', s['mots'] == 1 and s['vertes'] == 5 and s['essai'] == 4 and q.locator('#dash .lock').count() == 1, s)
    for texte, intitule in ((faux, 'deux brouillons faux'), ('ADORE', 'deux brouillons justes')):
        q = b.ouvrir(croise)
        for mot in ('NOEUD', 'ADORE'):
            aller(q, N, mot)
            basculer()
        taper(q, texte)
        s = e()
        b.verifie(f'{intitule} : rien n\'est vérifié', s['mots'] == s['vertes'] == s['rouges'] == s['erreurs'] == 0, s)
    basculer()
    s = e()
    b.verifie('un seul des deux vérifié', s['mots'] == 1 and s['vertes'] == 5 and s['essai'] == 4, s)

    v = solution(N)
    v[adore['cells'][0]] = '.'
    q = b.ouvrir(partie(N, v, t=5, b=list(range(len(MOTS)))))
    aller(q, N, 'ADORE')
    taper(q, 'A')
    s = e()
    b.verifie('grille pleine au brouillon : pas terminée', not s['fin'] and s['mots'] == 0, s)
    for _ in range(len(MOTS)):
        if e()['fin']:
            break
        if e()['bouton'] != 'Vérifier':
            q.click('#next')
        basculer()
    s = e()
    b.verifie('tout vérifié : terminée sans erreur', s['fin'] and s['erreurs'] == 0, s)

    q = b.ouvrir(vide)
    aller(q, N, 'ADORE')
    basculer()
    taper(q, 'AB')
    indice(q, '#h-cell')
    s = e()
    b.verifie('indice lettre dans un brouillon', s['vertes'] == 1 and s['essai'] == 2 and s['brouillon'], s)
    indice(q, '#h-word')
    s = e()
    b.verifie('indice mot dans un brouillon', s['mots'] == 1 and s['essai'] == 0, s)
