/*
 * Kado: the shared engine of every animated card.
 *
 * A card page holds its scene (an <svg id="scene">) and calls Kado.start(cfg):
 *   cfg.texts  {fr, en, ht}: sub, mine, mineSub, title, msgs[3], waText, and one hint per step
 *   cfg.steps  [{ el: '#star', hint: 'star', run: function (api) { ...; return msBeforeNextStep; } }]
 *              the last step reveals the message once its delay is over
 *   cfg.tune   [[frequency, beats], ...] played on the first tap (sound can be turned off)
 *   cfg.snow   true for falling snow
 *   cfg.reset  function () that puts the scene back as it was (for "See my card")
 *   cfg.paint  function (name, lang) to write the sender's name inside the scene
 *
 * The link carries everything: ?de=Name&m=0..2&l=fr|en|ht. Nothing is stored anywhere.
 */
(function () {
  'use strict';

  var COMMON = {
    fr: {
      with: 'Avec toute mon affection,', make: 'Envoie-la à ton tour avec ton prénom', namePh: 'Ton prénom ici', ok: 'OK',
      pick: 'Choisis ton message :', done: 'Ta carte est prête !', wa: 'Envoyer sur WhatsApp', copy: 'Copier le lien',
      copied: 'Lien copié !', share: 'Partager', preview: 'Voir ma carte', sound: 'Son', home: 'Kado',
      note: 'Rien n\'est enregistré : ton prénom voyage seulement dans le lien.', needName: 'Écris d\'abord ton prénom.',
      from: 'De : ', others: 'Autres cartes', games: 'Jouer ensemble : Soirée Jeux'
    },
    en: {
      with: 'With all my love,', make: 'Send your own with your name', namePh: 'Your name here', ok: 'OK',
      pick: 'Pick your message:', done: 'Your card is ready!', wa: 'Send on WhatsApp', copy: 'Copy the link',
      copied: 'Link copied!', share: 'Share', preview: 'See my card', sound: 'Sound', home: 'Kado',
      note: 'Nothing is saved: your name only travels in the link.', needName: 'Type your name first.',
      from: 'From: ', others: 'More cards', games: 'Play together: Soirée Jeux'
    },
    ht: {
      with: 'Avèk tout afeksyon m,', make: 'Voye pa w la ak non w', namePh: 'Non w la a', ok: 'OK',
      pick: 'Chwazi mesaj ou :', done: 'Kat ou a pare !', wa: 'Voye sou WhatsApp', copy: 'Kopye lyen an',
      copied: 'Lyen an kopye !', share: 'Pataje', preview: 'Gade kat mwen', sound: 'Son', home: 'Kado',
      note: 'Nou pa anrejistre anyen : non w vwayaje sèlman nan lyen an.', needName: 'Ekri non w anvan.',
      from: 'De : ', others: 'Lòt kat', games: 'Jwe ansanm : Soirée Jeux'
    }
  };
  var GAMES_URL = 'https://fun.gamer.gd/';

  function clean(s) { return String(s || '').replace(/[\u0000-\u001F\u007F<>"]/g, '').trim().slice(0, 24); }
  function $(id) { return document.getElementById(id); }
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in attrs) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { e.appendChild(c); });
    return e;
  }

  function start(cfg) {
    var Q = new URLSearchParams(location.search);
    var NAME = clean(Q.get('de')) || clean(window.KADO_DEMO);
    var MSG = Math.max(0, Math.min(2, parseInt(Q.get('m'), 10) || 0));
    var LANG = Q.get('l') || ((navigator.language || 'fr').indexOf('en') === 0 ? 'en' : 'fr');
    if (!COMMON[LANG]) LANG = 'fr';
    var T = Object.assign({}, COMMON[LANG], cfg.texts[LANG]);
    var stage = $('stage'), scene = $('scene');

    // ---------- overlay: corner buttons, name, hint, message card, "make yours" sheet ----------
    stage.appendChild(h('div', { class: 'corner' }, [
      h('button', { type: 'button', id: 'sound', 'aria-pressed': 'true' }),
      h('a', { href: './' + (LANG !== 'fr' ? '?l=' + LANG : ''), id: 'home', text: T.home })
    ]));
    stage.appendChild(h('div', { class: 'top', id: 'top' }, [h('p', { class: 'name', id: 'who' }), h('p', { class: 'sub', id: 'whoSub' })]));
    stage.appendChild(h('div', { class: 'hint', id: 'hint', 'aria-live': 'polite' }));
    stage.appendChild(h('div', { class: 'card', id: 'card', 'aria-live': 'polite' }, [
      h('h1', { id: 'cTitle' }), h('p', { id: 'cMsg' }), h('p', { class: 'with', id: 'cWith' }), h('div', { class: 'sign', id: 'cSign' })
    ]));
    var radios = T.msgs.map(function (m, k) {
      var r = h('input', { type: 'radio', name: 'm', value: String(k) });
      if (k === 0) r.checked = true;
      return h('label', {}, [r, document.createTextNode(m)]);
    });
    stage.appendChild(h('div', { class: 'sheet', id: 'sheet' }, [
      h('form', { class: 'make', id: 'make' }, [
        h('h2', { text: T.make }),
        h('div', { class: 'row' }, [
          h('input', { id: 'mName', maxlength: '24', autocomplete: 'given-name', placeholder: T.namePh, 'aria-label': T.namePh }),
          h('button', { class: 'btn go', type: 'submit', text: T.ok })
        ]),
        h('div', { class: 'msgs' }, [h('div', { class: 'small', text: T.pick })].concat(radios))
      ]),
      h('div', { class: 'done', id: 'done', hidden: '' }, [
        h('h2', { text: T.done }),
        h('div', { class: 'link', id: 'link' }),
        h('div', { class: 'actions' }, [
          h('a', { class: 'btn wa wide', id: 'wa', target: '_blank', rel: 'noopener', text: T.wa }),
          h('button', { class: 'btn', type: 'button', id: 'copy', text: T.copy }),
          h('button', { class: 'btn', type: 'button', id: 'share', text: T.share }),
          h('a', { class: 'btn wide', id: 'preview', href: '#', text: T.preview })
        ]),
        h('p', { class: 'small', text: T.note })
      ]),
      h('div', { class: 'more' }, [
        h('a', { href: './' + (LANG !== 'fr' ? '?l=' + LANG : ''), text: T.others }),
        h('a', { href: GAMES_URL, target: '_blank', rel: 'noopener', text: T.games })
      ])
    ]));
    stage.appendChild(h('div', { class: 'toast', id: 'toast' }));

    function paintTexts() {
      document.documentElement.lang = LANG;
      if (NAME) document.title = NAME + ' ' + T.sub;
      $('who').textContent = NAME || T.mine;
      $('whoSub').textContent = NAME ? T.sub : T.mineSub;
      $('cTitle').textContent = T.title; $('cMsg').textContent = T.msgs[MSG]; $('cWith').textContent = T.with; $('cSign').textContent = NAME;
      if (cfg.paint) cfg.paint(NAME ? T.from + NAME : '', LANG);
    }
    paintTexts();

    // ---------- canvas: snow, sparkles, fireworks ----------
    var cv = $('fx'), cx = cv.getContext('2d'), W = 0, H = 0, dpr = Math.min(2, window.devicePixelRatio || 1);
    function size() { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    size(); window.addEventListener('resize', size);
    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var flakes = [];
    for (var i = 0; cfg.snow && i < 90; i++) flakes.push({ x: Math.random(), y: Math.random(), r: Math.random() * 2.2 + .6, s: Math.random() * .4 + .25, d: Math.random() * 6 });
    var sparks = [], rockets = [];
    function point(x, y) { var m = scene.getScreenCTM(); return { x: m.a * x + m.e, y: m.d * y + m.f }; }
    function burst(x, y, n, spread, colors, gravity) {
      var p = point(x, y);
      for (var k = 0; k < n; k++) {
        var a = Math.random() * Math.PI * 2, v = Math.random() * spread + spread * .3;
        sparks.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - spread * .4 * (gravity == null ? 1 : 0), g: gravity == null ? .05 : gravity, life: 1, c: colors[k % colors.length], r: Math.random() * 2 + 1 });
      }
    }
    var FW = [['#ffd56b', '#fff3c4'], ['#ff5a8a', '#ffd1e0'], ['#5ad1ff', '#e0f7ff'], ['#7cff8a', '#ffffff'], ['#c08aff', '#ffd56b']];
    // a rocket rises from (x, fromY) then bursts at (x, y), all in scene coordinates
    function firework(x, y, fromY) {
      var a = point(x, fromY == null ? 800 : fromY), b = point(x, y);
      rockets.push({ x: a.x, y: a.y, ty: b.y, vy: -(a.y - b.y) / 38, c: FW[Math.floor(Math.random() * FW.length)], sx: x, sy: y });
    }
    function frame(t) {
      cx.clearRect(0, 0, W, H);
      cx.fillStyle = '#fff';
      flakes.forEach(function (f) {
        if (!still) { f.y += f.s / H * 2.4; f.x += Math.sin(t / 1400 + f.d) * .0004; if (f.y > 1) { f.y = -.02; f.x = Math.random(); } }
        cx.globalAlpha = .75; cx.beginPath(); cx.arc(f.x * W, f.y * H, f.r, 0, 7); cx.fill();
      });
      for (var k = rockets.length - 1; k >= 0; k--) {
        var r = rockets[k]; r.y += r.vy;
        cx.globalAlpha = 1; cx.fillStyle = '#fff3c4'; cx.beginPath(); cx.arc(r.x, r.y, 2, 0, 7); cx.fill();
        cx.globalAlpha = .4; cx.fillRect(r.x - .8, r.y, 1.6, 14);
        if (r.y <= r.ty) { rockets.splice(k, 1); burst(r.sx, r.sy, 70, 2.6, r.c, .025); }
      }
      for (k = sparks.length - 1; k >= 0; k--) {
        var p = sparks[k]; p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= .985; p.vy *= .995; p.life -= .011;
        if (p.life <= 0) { sparks.splice(k, 1); continue; }
        cx.globalAlpha = p.life; cx.fillStyle = p.c; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.fill();
      }
      cx.globalAlpha = 1;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    // ---------- sound: a short public-domain tune and a chime, only after a tap ----------
    var audio = null, soundOn = true;
    function ctx() { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); return audio; }
    function tune() {
      if (!soundOn || !cfg.tune) return;
      try {
        var a = ctx(), now = a.currentTime + .05, beat = cfg.beat || .19;
        cfg.tune.forEach(function (n) {
          var o = a.createOscillator(), g = a.createGain();
          o.type = 'triangle'; o.frequency.value = n[0];
          g.gain.setValueAtTime(.0001, now); g.gain.exponentialRampToValueAtTime(.18, now + .02); g.gain.exponentialRampToValueAtTime(.0001, now + n[1] * beat * .95);
          o.connect(g); g.connect(a.destination); o.start(now); o.stop(now + n[1] * beat);
          now += n[1] * beat;
        });
      } catch (e) { /* no sound: fine */ }
    }
    function chime() {
      if (!soundOn) return;
      try {
        var a = ctx();
        [1047, 1319, 1568, 2093].forEach(function (f, k) {
          var o = a.createOscillator(), g = a.createGain(), t0 = a.currentTime + k * .08;
          o.frequency.value = f; g.gain.setValueAtTime(.12, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + .6);
          o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + .6);
        });
      } catch (e) { }
    }
    function boom() {
      if (!soundOn) return;
      try {
        var a = ctx(), len = a.sampleRate * .5, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
        for (var k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / len, 3);
        var s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter();
        f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = .35;
        s.buffer = buf; s.connect(f); f.connect(g); g.connect(a.destination); s.start();
      } catch (e) { }
    }
    function paintSound() { $('sound').textContent = (soundOn ? '🔊 ' : '🔇 ') + T.sound; $('sound').setAttribute('aria-pressed', soundOn ? 'true' : 'false'); }
    paintSound();
    $('sound').addEventListener('click', function () { soundOn = !soundOn; paintSound(); });

    // ---------- the story: step by step, then the message, then "make yours" ----------
    var api = { burst: burst, firework: firework, chime: chime, tune: tune, boom: boom, point: point, stage: stage, scene: scene, later: later };
    var timers = [];
    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
    function hint(text) { var e = $('hint'); e.hidden = !text; e.textContent = text || ''; }
    function toast(text) { var e = $('toast'); e.textContent = text; e.classList.add('show'); setTimeout(function () { e.classList.remove('show'); }, 1600); }
    var steps = cfg.steps.map(function (s) { return Object.assign({ node: document.querySelector(s.el) }, s); });
    var at = 0, busy = false;
    function arm() {
      steps.forEach(function (s, k) { s.node.classList.toggle('wait', k !== at); });
      hint(steps[at] ? T[steps[at].hint] : '');
    }
    function go(k) {
      if (busy || k !== at) return;
      busy = true; hint('');
      steps.forEach(function (s) { s.node.classList.add('wait'); });
      if (k === 0) { tune(); $('top').classList.add('gone'); }
      var wait = steps[k].run(api) || 0;
      later(function () {
        busy = false; at = k + 1;
        if (at < steps.length) { arm(); return; }
        if (NAME) $('card').classList.add('show');
        later(function () { $('sheet').classList.add('show'); }, NAME ? 2200 : 200);
      }, wait);
    }
    steps.forEach(function (s, k) {
      s.node.setAttribute('data-step', '');
      s.node.setAttribute('tabindex', '0');
      s.node.setAttribute('role', 'button');
      s.node.addEventListener('click', function () { go(k); });
      s.node.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(k); } });
    });
    arm();

    // ---------- make your own card ----------
    var url = '', pending = null;
    $('make').addEventListener('submit', function (e) {
      e.preventDefault();
      var name = clean($('mName').value);
      if (!name) { toast(T.needName); $('mName').focus(); return; }
      var m = +(document.querySelector('input[name="m"]:checked') || { value: 0 }).value;
      url = location.origin + location.pathname + '?de=' + encodeURIComponent(name) + (m ? '&m=' + m : '') + (LANG !== 'fr' ? '&l=' + LANG : '');
      pending = { name: name, m: m };
      $('link').textContent = url;
      $('wa').href = 'https://wa.me/?text=' + encodeURIComponent(T.waText + url);
      $('preview').href = url;
      $('share').hidden = !navigator.share;
      $('make').hidden = true; $('done').hidden = false;
    });
    $('copy').addEventListener('click', function () {
      function done() { toast(T.copied); }
      function fallback() { var r = document.createRange(); r.selectNodeContents($('link')); var s = getSelection(); s.removeAllRanges(); s.addRange(r); try { document.execCommand('copy'); done(); } catch (err) { } }
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, fallback); else fallback();
    });
    $('share').addEventListener('click', function () { navigator.share({ title: T.title, text: T.waText, url: url }).catch(function () { }); });
    // "See my card": replay the whole story with the new name, without leaving the page
    $('preview').addEventListener('click', function (e) {
      if (!pending) return;
      e.preventDefault();
      timers.forEach(clearTimeout); timers = [];
      NAME = pending.name; MSG = pending.m;
      try { history.replaceState(null, '', url); } catch (err) { }
      paintTexts();
      $('card').classList.remove('show'); $('sheet').classList.remove('show'); $('top').classList.remove('gone');
      $('make').hidden = false; $('done').hidden = true; $('mName').value = '';
      if (cfg.reset) cfg.reset();
      at = 0; busy = false; arm();
    });
  }

  window.Kado = { start: start };
})();
