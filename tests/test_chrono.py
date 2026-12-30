"""Chrono, avec une horloge simulée : départ à la première lettre, pauses, reprise."""
from commun import GRILLES, indice, partie, recharger

N = 160


def lancer(b):
    def lu(intitule, *attendus):
        v = q.inner_text('#chrono')
        b.verifie(intitule, v in attendus, f'affiché {v}, attendu {attendus}')

    def visible(oui):
        q.evaluate("s=>{Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>s});document.dispatchEvent(new Event('visibilitychange'))}", 'visible' if oui else 'hidden')

    q = b.ouvrir(partie(N), horloge=True)
    q.clock.run_for(60000)
    lu('une minute sans lettre', '0:00')
    for bouton in ('#next', '#b-list', '#l-back', '#b-pick', '#p-back', '#b-draft'):
        q.click(bouton)
    q.clock.run_for(20000)
    lu('navigation et brouillon ne lancent rien', '0:00')
    q.click('#kb button:not(.used)')
    q.clock.run_for(10000)
    lu('10 s après la première lettre', '0:10')
    q.keyboard.press('Backspace')
    q.clock.run_for(5000)
    lu('lettre effacée : continue', '0:15')
    q.click('#b-pick')
    q.clock.run_for(120000)
    q.click('#p-back')
    q.clock.run_for(5000)
    lu('en pause dans Mes grilles', '0:20', '0:21')
    q.click('#b-list')
    q.clock.run_for(10000)
    q.click('#l-back')
    lu('continue dans les définitions', '0:30', '0:31')
    visible(False)
    q.clock.run_for(600000)
    visible(True)
    q.clock.run_for(300)
    lu('en pause hors du jeu', '0:30', '0:31')
    recharger(q)
    q.clock.run_for(300)
    lu('conservé à la réouverture', '0:30', '0:31')
    q.clock.run_for(900000)
    lu('cinq minutes au plus sans action', '5:30', '5:31')

    q = b.ouvrir(partie(N), horloge=True)
    q.clock.run_for(30000)
    indice(q, '#h-cell', horloge=True)
    q.clock.run_for(10000)
    lu('une lettre dévoilée lance le chrono', '0:10', '0:11')
    q = b.ouvrir(partie(N, t=42), horloge=True)
    q.clock.run_for(5000)
    lu('ancien temps d\'une grille vide remis à zéro', '0:00')
    v = ['.'] * 81
    v[GRILLES[N]['slots'][0]['cells'][0]] = 'A'
    q = b.ouvrir(partie(N, v, t=95), horloge=True)
    q.clock.run_for(5000)
    lu('grille commencée : repart tout de suite', '1:40', '1:41')
