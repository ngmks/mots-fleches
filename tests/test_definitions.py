"""Définitions : niveaux, autre définition, liste, lisibilité de chaque texte et flèches de toutes les grilles."""
from commun import GRILLES, TAILLES, charger, partie, recharger, taper

DEUX = [n for n, g in enumerate(GRILLES) if g['slots'][0].get('e')]
N = DEUX[0]


def lancer(b):
    affichees = lambda: sorted(q.evaluate("[...document.querySelectorAll('.d')].map(d=>d.textContent)"))
    attendues = lambda n, niveau: sorted(s['e'] if niveau == 1 or niveau == 2 and not s.get('m') else s['def'] for s in GRILLES[n]['slots'])
    barre = lambda: q.inner_text('#ctext')

    q = b.ouvrir(partie(N))
    b.verifie('niveau moyen par défaut', affichees() == attendues(N, 2))
    avant = barre()
    q.click('#b-alt')
    autre = barre()
    s = next(x for x in GRILLES[N]['slots'] if avant in (x['e'], x['def']))
    b.verifie('autre définition du même mot', {avant, autre} == {s['e'], s['def']} and autre in affichees())
    taper(q, 'Z')
    recharger(q)
    b.verifie('autre définition gardée', autre in affichees())
    b.verifie('ni indice ni erreur', q.evaluate("n=>{const s=JSON.parse(localStorage['mf-store']).g[n];return !s.hc&&!s.w&&!s.e}", N))
    for niveau in (1, 3, 2):
        q.click('#b-list')
        q.click(f'#lvl [data-l="{niveau}"]')
        q.click('#l-back')
        faux = []
        for n in DEUX:
            charger(q, n)
            if affichees() != attendues(n, niveau):
                faux.append(n + 1)
        b.verifie(f'niveau {niveau} sur toutes les grilles', not faux, faux)
    charger(q, 0)
    b.verifie('pas de bouton sans deuxième définition', not q.is_visible('#b-alt'))

    # Liste : ouverte sur le mot en cours, difficulté et fermeture toujours accessibles.
    for (l, h), marge in zip(TAILLES, (59, 20, 20)):
        q = b.ouvrir(partie(N), largeur=l, hauteur=h, marge=marge)
        q.locator('.L').first.click()
        caches = 0
        for _ in GRILLES[N]['slots']:
            q.click('#b-list')
            caches += not q.evaluate("""()=>{const L=document.getElementById('list'),n=L.querySelector('li.now');if(!n)return false;
              const a=n.getBoundingClientRect(),b=L.querySelector('.lvs').getBoundingClientRect();
              return n.querySelector('span').textContent===document.getElementById('ctext').textContent&&a.top>=b.bottom&&a.bottom<=L.clientHeight}""")
            q.click('#l-back')
            q.click('#next')
        b.verifie(f'mot en cours visible à l\'ouverture ({l})', caches == 0, f'{caches} caché(s)')
        q.click('#b-list')
        q.evaluate("document.getElementById('list').scrollTop=9999")
        q.wait_for_timeout(80)
        b.verifie(f'difficulté et croix visibles en bas de liste ({l})', q.evaluate("""()=>[...document.querySelectorAll('#lvl button,#l-back')].every(x=>{
          const r=x.getBoundingClientRect();return x.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})"""))

    # Lisibilité : chaque définition, dans ses deux versions, dans la case et dans la barre.
    # Le WebKit de Linux ne coupe pas les mots en fin de ligne : la largeur des cases n'y est pas jugée, Chrome s'en charge.
    # 2 px sont tolérés en hauteur : à 320 px de large, trois textes rognent le bas de leur dernière ligne et restent lisibles.
    for l, h in TAILLES:
        q = b.ouvrir(largeur=l, hauteur=h)
        r = q.evaluate("""total=>{const $=i=>document.getElementById(i),B=$('b-list'),A=$('b-alt'),coupes=[],fleches=[];let n=0;
          const m=document.createElement('div');m.style.cssText='width:40px;font:16px sans-serif;-webkit-hyphens:auto;hyphens:auto';m.textContent='anticonstitutionnellement';
          document.body.append(m);const coupe=m.offsetHeight>40;m.remove();
          for(let g=0;g<total;g++){$('e-next').dataset.g=g;$('e-next').click();
            for(const d of [...document.querySelectorAll('.d')]){d.click();for(let i=0;i<(A.hidden?1:2);i++){if(!A.hidden)A.click();n++;
              if(d.scrollHeight>d.clientHeight+2||coupe&&d.scrollWidth>d.clientWidth+1)coupes.push([g+1,'case',d.textContent]);
              if(B.scrollHeight>B.clientHeight||B.scrollWidth>B.clientWidth)coupes.push([g+1,'barre',d.textContent])}}
            for(const L of document.querySelectorAll('.L')){const R=[...L.querySelectorAll('.ar')].map(a=>a.getBoundingClientRect());
              for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++)if(Math.min(R[i].right,R[j].right)-Math.max(R[i].left,R[j].left)>3&&Math.min(R[i].bottom,R[j].bottom)-Math.max(R[i].top,R[j].top)>3)fleches.push(g+1)}}
          return {n,coupes,fleches}}""", len(GRILLES))
        b.verifie(f'{r["n"]} définitions affichées en entier ({l})', not r['coupes'], f'{len(r["coupes"])} : {r["coupes"][:8]}')
        b.verifie(f'aucune flèche superposée ({l})', not r['fleches'], r['fleches'][:8])
