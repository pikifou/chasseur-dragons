# Le son réglé par Ludiworld : python tests/son.py   (après python build.py --pwa docs)
# Vérifie, dans Chromium muet (--mute-audio, voix du navigateur remplacée) :
# - au premier lancement tout est allumé et la musique joue sur l'écran titre et dans chaque monde ;
# - chaque réglage (musique, bruitages, voix) ne coupe que sa partie ; la réglette tout en bas coupe, remontée rallume ;
# - un ancien réglage du jeu (dragon-volume, musique à 0) ne rend plus le jeu muet ;
# - dans Ludiworld : le message ludi:son est suivi, et le bouton du jeu prévient Ludiworld ;
# - la voix coupée ne lit rien (si le jeu a la lecture des textes).
# L'agent n'entend rien : ces tests regardent l'état du son (pistes, volumes), l'écoute revient à Julien.
import functools, http.server, os, socket, sys, tempfile, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('SON_PORT', '7377'))
BASE = 'http://localhost:%d' % PORT
JEU = BASE + '/docs/index.html'

STUB = """
(() => {
  window.__parle = []; window.__tais = 0;
  const voix = [{ lang: 'fr-FR', localService: true, name: 'test fr' }, { lang: 'en-US', localService: true, name: 'test en' }];
  const synth = { speak(u) { window.__parle.push(u.text); }, cancel() { window.__tais++; }, getVoices() { return voix; },
    addEventListener() {}, removeEventListener() {}, speaking: false, pending: false, paused: false };
  try { Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true }); } catch (e) {}
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
})();
"""

ok_total, ko_total = 0, 0
def verifie(nom, cond, detail=''):
    global ok_total, ko_total
    if cond: ok_total += 1; print('  ok  ', nom)
    else: ko_total += 1; print('  RATÉ', nom, detail)

def serveur():
    s = socket.socket()
    if s.connect_ex(('127.0.0.1', PORT)) == 0: sys.exit('le port %d est déjà pris' % PORT)
    s.close()
    class Muet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Muet, directory=ROOT)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv

ETAT = """() => { const s = window.__snd; return {
  ctx: s.ctx ? s.ctx.state : null, track: s.track, joue: !!s.cur,
  musique: s.musicBus ? s.musicBus.gain.value : null, bruitages: s.sfxBus ? s.sfxBus.gain.value : null,
  on: Object.assign({}, s.on), vol: Object.assign({}, s.vol), etat: window.__game.state }; }"""
# un bruitage joue-t-il ? on compte les sons fabriqués par Snd.play
SFX = """() => { const s = window.__snd; let n = 0; const t = s.tone, b = s.noiseHit;
  s.tone = function () { n++; }; s.noiseHit = function () { n++; };
  s.last = {}; s.play('heal'); s.tone = t; s.noiseHit = b; return n; }"""

def attendre(cible, fn, ms=8000):
    cible.wait_for_function(fn, timeout=ms)

def toucher_vide(page):
    # un appui sur une partie vide de l'écran titre : réveille le son (le navigateur l'exige)
    vp = page.viewport_size
    page.mouse.click(vp['width'] * .5, vp['height'] * .42)

def logique(page, x, y):
    # coordonnées du jeu (540 x 960) -> coordonnées de la page (jeu ouvert seul)
    vp = page.viewport_size; sc = min(vp['width'] / 540, vp['height'] / 960)
    return (vp['width'] - 540 * sc) / 2 + x * sc, (vp['height'] - 960 * sc) / 2 + y * sc

def nouveau(b, init=''):
    ctx = b.new_context(viewport={'width': 432, 'height': 768})
    ctx.add_init_script(STUB + init)
    page = ctx.new_page(); errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    return ctx, page, errs

def main():
    srv = serveur()
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--mute-audio', '--autoplay-policy=no-user-gesture-required'])

        print('1. Premier lancement : tout est allumé, la musique joue partout')
        ctx, page, errs = nouveau(b)
        page.goto(JEU); attendre(page, '() => window.__snd && window.__game && !document.getElementById("load").offsetParent')
        e = page.evaluate(ETAT)
        verifie('allumé au départ (musique, bruitages, voix)', e['on'] == {'musique': True, 'bruitages': True, 'voix': True}, e['on'])
        toucher_vide(page)
        attendre(page, '() => __snd.ctx && __snd.ctx.state === "running" && __snd.track === "pierre" && __snd.musicBus.gain.value > .1')
        e = page.evaluate(ETAT)
        verifie('écran titre : la musique « pierre » joue', e['track'] == 'pierre' and e['joue'] and e['musique'] > .1, e)
        verifie('écran titre : les bruitages sont ouverts', e['bruitages'] > .5 and page.evaluate(SFX) > 0, e)
        page.evaluate('() => __dragons.act("new")'); page.wait_for_timeout(300)
        page.evaluate('() => document.querySelector("#cine .go").click()')
        attendre(page, '() => __game.state !== "title"')
        for lvl, piste in [(0, 'pierre'), (3, 'glace'), (6, 'lave'), (9, 'roi')]:
            page.evaluate('n => __game.startLevel(n)', lvl)
            try: page.wait_for_function('p => __snd.track === p && !!__snd.cur', arg=piste, timeout=5000)
            except Exception: pass
            e = page.evaluate(ETAT)
            verifie('salle %d : la musique « %s » joue' % (lvl + 1, piste), e['track'] == piste and e['joue'] and e['musique'] > .1, e)
        page.evaluate('() => { __game.state = "dead"; __game.stateT = 2; }'); page.wait_for_timeout(300)
        e = page.evaluate(ETAT)
        verifie('écran perdu : la musique continue', e['joue'] and e['musique'] > .1, e)
        page.evaluate('() => { __game.state = "title"; }')

        print('2. Chaque réglage ne coupe que sa partie')
        page.evaluate('() => __dragons.act("son:musique")'); page.wait_for_timeout(300)
        e = page.evaluate(ETAT)
        verifie('musique coupée : plus de musique', not e['on']['musique'] and e['musique'] < .01, e)
        verifie('musique coupée : bruitages et voix restent', e['on']['bruitages'] and e['on']['voix'] and e['bruitages'] > .5 and page.evaluate(SFX) > 0, e)
        page.evaluate('() => __dragons.act("son:musique")'); page.wait_for_timeout(300)
        page.evaluate('() => __dragons.act("son:bruitages")'); page.wait_for_timeout(300)
        e = page.evaluate(ETAT)
        verifie('bruitages coupés : plus aucun bruitage', not e['on']['bruitages'] and e['bruitages'] < .01 and page.evaluate(SFX) == 0, e)
        verifie('bruitages coupés : la musique joue encore', e['on']['musique'] and e['musique'] > .1 and e['on']['voix'], e)
        page.evaluate('() => __dragons.act("son:bruitages")'); page.wait_for_timeout(200)
        tais = page.evaluate('() => window.__tais')
        page.evaluate('() => __dragons.act("son:voix")'); page.wait_for_timeout(300)
        e = page.evaluate(ETAT)
        verifie('voix coupée : musique et bruitages restent', not e['on']['voix'] and e['on']['musique'] and e['on']['bruitages'] and e['musique'] > .1 and e['bruitages'] > .5, e)
        verifie('voix coupée : la voix se tait tout de suite', page.evaluate('() => window.__tais') > tais)
        if page.evaluate('() => !!window.__voix'):
            n = page.evaluate('() => { window.__parle = []; __voix.dire("Bonjour"); return window.__parle.length; }')
            verifie('voix coupée : appuyer sur un texte ne lit rien', n == 0, n)
            page.evaluate('() => __dragons.act("son:voix")')
            n = page.evaluate('() => { window.__parle = []; __voix.dire("Bonjour"); return window.__parle.length; }')
            verifie('voix rallumée : le texte est lu', n == 1, n)
        else:
            print('  (cette version du jeu ne lit pas encore les textes : la lecture se vérifie après la fusion avec fete-victoire)')
            page.evaluate('() => __dragons.act("son:voix")')
        verifie('le réglage est gardé pour les jeux de Ludiworld (ludi.v1.son)', page.evaluate('() => JSON.parse(localStorage.getItem("ludi.v1.son"))') == {'musique': True, 'bruitages': True, 'voix': True})

        print('3. La réglette : tout en bas coupe, remontée rallume ; le panneau dessine l\'état')
        page.keyboard.press('m'); page.wait_for_timeout(200)
        page.screenshot(path=os.path.join(SORTIE, 'son-panneau-allume.png'))
        y = 250 + 130
        page.mouse.move(*logique(page, 150 + 290 * .7, y)); page.mouse.down()
        page.mouse.move(*logique(page, 140, y), steps=6); page.mouse.up(); page.wait_for_timeout(300)
        e = page.evaluate(ETAT)
        verifie('réglette musique tout en bas : musique coupée', not e['on']['musique'] and e['musique'] < .01, e)
        verifie('… le niveau d\'avant est gardé', abs(e['vol']['music'] - .7) < .02, e['vol'])
        verifie('… les bruitages restent', e['on']['bruitages'] and e['bruitages'] > .5, e)
        page.screenshot(path=os.path.join(SORTIE, 'son-panneau-musique-coupee.png'))
        page.mouse.move(*logique(page, 150, y)); page.mouse.down()
        page.mouse.move(*logique(page, 150 + 290 * .5, y), steps=6); page.mouse.up(); page.wait_for_timeout(300)
        e = page.evaluate(ETAT)
        verifie('réglette remontée à 50 % : musique rallumée à 50 %', e['on']['musique'] and abs(e['vol']['music'] - .5) < .05 and e['musique'] > .1, e)
        page.mouse.click(*logique(page, 270 - 175, 250 + 225 - 8)); page.wait_for_timeout(300)
        e = page.evaluate(ETAT)
        verifie('le rond des bruitages les coupe', not e['on']['bruitages'] and e['on']['musique'], e)
        page.mouse.click(*logique(page, 270 - 175, 250 + 320 - 8)); page.wait_for_timeout(300)
        e = page.evaluate(ETAT)
        verifie('le rond de la voix la coupe', not e['on']['voix'] and e['on']['musique'], e)
        page.screenshot(path=os.path.join(SORTIE, 'son-panneau-deux-coupes.png'))
        verifie('aucune erreur dans la page', not errs, errs)
        ctx.close()

        print('4. Un ancien réglage du jeu (musique à 0) ne rend plus le jeu muet')
        ctx, page, errs = nouveau(b, "try { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', 1); localStorage.setItem('dragon-volume', JSON.stringify({ music: 0, sfx: 0 })); } } catch (e) {}")
        page.goto(JEU); attendre(page, '() => window.__snd && window.__game')
        toucher_vide(page)
        attendre(page, '() => __snd.ctx && __snd.ctx.state === "running" && __snd.track === "pierre"')
        page.wait_for_timeout(500)
        e = page.evaluate(ETAT)
        verifie('ancien dragon-volume à 0 : tout est allumé', e['on'] == {'musique': True, 'bruitages': True, 'voix': True}, e['on'])
        verifie('… musique au niveau de départ et qui joue', abs(e['vol']['music'] - .7) < .01 and e['musique'] > .1, e)
        verifie('… bruitages au niveau de départ', abs(e['vol']['sfx'] - 1) < .01 and page.evaluate(SFX) > 0, e)
        verifie('aucune erreur dans la page', not errs, errs)
        ctx.close()

        print('5. Dans Ludiworld : le réglage de la maison est suivi, le bouton du jeu le change pour tous')
        ctx, page, errs = nouveau(b)
        parent = """<!doctype html><meta charset="utf-8"><body style="margin:0">
<iframe id="j" src="/docs/index.html" style="border:0;width:432px;height:768px" allow="autoplay"></iframe>
<script>window.recus = []; addEventListener('message', e => { if (e.data && e.data.type) recus.push(e.data); });
function envoyer(m) { document.getElementById('j').contentWindow.postMessage(m, location.origin); }</script>"""
        page.route(BASE + '/parent.html', lambda r: r.fulfill(status=200, content_type='text/html', body=parent))
        page.goto(BASE + '/parent.html')
        attendre(page, '() => window.recus.some(m => m.type === "ludi:hello")')
        jeu = page.frame_locator('#j'); fr = page.frames[1]
        attendre(fr, '() => window.__snd && window.__game')
        verifie('le jeu se sait dans Ludiworld (kit 0.5)', any(m.get('kit') == '0.5.0' for m in page.evaluate('() => recus') if m['type'] == 'ludi:hello'))
        page.evaluate('() => envoyer({ type: "ludi:welcome", player: { name: "Test" }, save: null, son: { musique: true, bruitages: false, voix: true } })')
        page.wait_for_timeout(300)
        e = fr.evaluate(ETAT)
        verifie('ludi:welcome : les bruitages de la maison sont coupés', not e['on']['bruitages'] and e['on']['musique'] and e['on']['voix'], e['on'])
        page.mouse.click(216, 330)
        attendre(fr, '() => __snd.ctx && __snd.ctx.state === "running" && __snd.track === "pierre"')
        page.wait_for_timeout(400)
        e = fr.evaluate(ETAT)
        verifie('… musique qui joue, aucun bruitage', e['musique'] > .1 and e['bruitages'] < .01 and fr.evaluate(SFX) == 0, e)
        page.evaluate('() => envoyer({ type: "ludi:son", son: { musique: false, bruitages: true, voix: true } })')
        page.wait_for_timeout(300)
        e = fr.evaluate(ETAT)
        verifie('ludi:son musique coupée : la musique se tait, les bruitages reviennent', e['musique'] < .01 and e['bruitages'] > .5 and fr.evaluate(SFX) > 0, e)
        page.evaluate('() => { recus.length = 0; }')
        fr.evaluate('() => __dragons.act("son:voix")'); page.wait_for_timeout(300)
        recus = [m for m in page.evaluate('() => recus') if m['type'] == 'ludi:son']
        verifie('le bouton du jeu prévient Ludiworld (ludi:son)', recus and recus[-1]['son'] == {'musique': False, 'bruitages': True, 'voix': False}, recus)
        page.evaluate('() => envoyer({ type: "ludi:son", son: { musique: true, bruitages: true, voix: true } })')
        page.wait_for_timeout(300)
        e = fr.evaluate(ETAT)
        verifie('ludi:son tout allumé : tout revient', e['on'] == {'musique': True, 'bruitages': True, 'voix': True} and e['musique'] > .1, e)
        verifie('aucune erreur dans la page', not errs, errs)
        ctx.close()

        print('6. L\'appli quittée : tout se tait ; au retour, la musique reprend')
        # le navigateur de test reste toujours « visible » : on simule la page cachée (document.hidden) et son événement
        CACHER = """h => { Object.defineProperty(document, 'hidden', { value: h, configurable: true });
          Object.defineProperty(document, 'visibilityState', { value: h ? 'hidden' : 'visible', configurable: true });
          document.dispatchEvent(new Event('visibilitychange')); }"""
        ctx, page, errs = nouveau(b)
        page.goto(JEU); attendre(page, '() => window.__snd && window.__game && !document.getElementById("load").offsetParent')
        toucher_vide(page)
        attendre(page, '() => __snd.ctx && __snd.ctx.state === "running" && __snd.track === "pierre"')
        tais = page.evaluate('() => window.__tais')
        page.evaluate(CACHER, True)
        try: attendre(page, '() => __snd.ctx.state === "suspended"', 3000)
        except Exception: pass
        verifie('écran titre, appli quittée : le son est arrêté', page.evaluate('() => __snd.ctx.state') == 'suspended', page.evaluate(ETAT))
        verifie('… et la voix se tait', page.evaluate('() => window.__tais') > tais)
        page.evaluate(CACHER, False)
        try: attendre(page, '() => __snd.ctx.state === "running"', 3000)
        except Exception: pass
        e = page.evaluate(ETAT)
        verifie('au retour : la musique reprend', e['ctx'] == 'running' and e['joue'] and e['musique'] > .1, e)
        page.evaluate('() => __dragons.act("new")'); page.wait_for_timeout(300)
        page.evaluate('() => document.querySelector("#cine .go").click()')
        attendre(page, '() => __game.state !== "title"')
        page.evaluate('() => __game.startLevel(3)')
        attendre(page, '() => __snd.track === "glace" && !!__snd.cur', 5000)
        page.evaluate(CACHER, True)
        try: attendre(page, '() => __snd.ctx.state === "suspended"', 3000)
        except Exception: pass
        verifie('en pleine partie, appli quittée : le son est arrêté et le jeu en pause', page.evaluate('() => __snd.ctx.state') == 'suspended' and page.evaluate('() => __game.paused'), page.evaluate(ETAT))
        page.evaluate(CACHER, False)
        try: attendre(page, '() => __snd.ctx.state === "running"', 3000)
        except Exception: pass
        verifie('au retour : la musique de la glace reprend', page.evaluate(ETAT)['ctx'] == 'running' and page.evaluate('() => __snd.track') == 'glace')
        verifie('aucune erreur dans la page', not errs, errs)
        ctx.close()
        b.close()
    srv.shutdown()
    print('\n%d vérifications, %d ratées' % (ok_total + ko_total, ko_total))
    sys.exit(1 if ko_total else 0)

# les captures du panneau : dans le dossier donné, sinon dans le dossier temporaire
SORTIE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'chasseur-son')
os.makedirs(SORTIE, exist_ok=True)
if __name__ == '__main__':
    main()
