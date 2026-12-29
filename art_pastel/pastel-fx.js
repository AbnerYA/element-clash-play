









(function () {
  'use strict';

  var params = new URLSearchParams(location.search);
  if (params.get('theme') === 'old') return;

  var REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  var expansionArt = {"mage":"gimini版可愛設計/魔導師.jpeg","enchant":"gimini版可愛設計/附魔師.jpeg","bard":"gimini版可愛設計/吟遊詩人.jpeg","siege":"gimini版可愛設計/攻城器建師.jpeg","overlord":"gimini版可愛設計/霸王.jpeg","refine":"gimini版可愛設計/精煉專家.jpeg","forge":"gimini版可愛設計/鍛造專家.jpeg","necro":"gimini版可愛設計/死靈法師.jpeg","tavern":"gimini版可愛設計/酒館老闆.jpeg","royal":"gimini版可愛設計/皇家衛騎.jpeg?v=20261229b"};
  var CAP_META = {
    guerrilla:   { n: '暗影刺客', tag: '棄牌突襲' },
    plunder:     { n: '竊盜者',   tag: '盜取分數' },
    hold:        { n: '十字軍',   tag: '聖盾防禦' },
    investigate: { n: '戰略家',   tag: '借技謀略' },
    fort:        { n: '牧師',     tag: '聖光推回' },
    raid:        { n: '神射手',   tag: '貫穿直擊' },
    ambush:      { n: '長征騎士', tag: '衝鋒削弱' },
    muster:      { n: '召喚師',   tag: '免費增援' }
  };
  var EL_NAME = { wind: '風', earth: '地', water: '水', fire: '火' };
  var EL_EMOJI = { wind: '🌪️', earth: '🪨', water: '💧', fire: '🔥' };
  var LORD_AV = {
    bottom: 'art_pastel/lords/lord_bottom.webp',
    left:   'art_pastel/lords/lord_left.webp',
    top:    'art_pastel/lords/lord_top.webp',
    right:  'art_pastel/lords/lord_right.webp'
  };
  var PHASE_LABEL = {
    start: '開局',
    war: '開戰',
    trade: '貿易',
    bid: '研發',
    action: '出戰'
  };
  var EL_COLOR = {
    wind:  ['#6CCFB0', '#D9F5EC', '#FFFBF4'],
    earth: ['#D9A66C', '#F4DFC2', '#FFFBF4'],
    water: ['#74B4EE', '#D8ECFF', '#FFFBF4'],
    fire:  ['#EF846B', '#F7D469', '#FFF4C4'],
    gold:  ['#F7D469', '#FFF5C2', '#F4BBD0'],
    sp:    ['#C69EF0', '#F4ECFF', '#F7D469'],
    relic: ['#F7E396', '#F4BBD0', '#A8DCFA', '#AEEAD6']
  };


  var ctx = {
    uiLane: null,
    rawLane: null,
    armyId: null,
    armyEl: null,
    attacker: -1,
    flowFireAt: 0,
    flowFirePlayer: -1,
    prevPoints: null,
    prevGoal: null,
    rollRaf: 0,
    seenHand: {},
    handInited: false,
    prevBid: {},
    bidInited: false,
    aiBubbles: {},
    lastGameSeed: null,
    emptySpFlownAt: 0,
    lastOppAction: '',
    lastOppPlayer: -1,
    lastOppUrgent: false,
    activeToast: null
  };


  function fxLayer() { return document.getElementById('fx-layer'); }
  function sleep(t) { return new Promise(function (r) { setTimeout(r, Math.max(0, t | 0)); }); }
  function dur(base, mine, speed) {
    var spd = Math.max(0.5, Number(speed) || 1);
    var pace = mine ? 1 : 0.62;
    return Math.max(45, Math.round((base * pace) / spd));
  }
  function safeCleanup(node, anim, maxMs) {
    var gone = false;
    function rm() { if (!gone) { gone = true; if (node && node.parentNode) node.remove(); } }
    if (anim && anim.finished) anim.finished.then(rm, rm);
    setTimeout(rm, (maxMs || 600) + 420);
  }
  function triggerClass(el, cls, ms) {
    if (!el || REDUCED) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    setTimeout(function () { if (el) el.classList.remove(cls); }, ms || 520);
  }

  function relBox(el) {
    var vg = document.getElementById('view-game');
    if (!el || !vg) return null;
    var r = el.getBoundingClientRect();
    var g = vg.getBoundingClientRect();
    if (!r.width && !r.height) return null;
    return {
      x: r.left - g.left + r.width / 2,
      y: r.top - g.top + r.height / 2,
      w: r.width,
      h: r.height,
      left: r.left - g.left,
      top: r.top - g.top
    };
  }

  function resolveUiLane(rawLane, LANE_UI) {
    if (!rawLane) return null;
    if (rawLane === 'bl' || rawLane === 'br' || rawLane === 'tl' || rawLane === 'tr') return rawLane;
    if (LANE_UI && LANE_UI[rawLane]) return LANE_UI[rawLane];
    return null;
  }

  function isLaneVisible(uiLane) {
    if (!uiLane) return true;
    if (uiLane === 'bl' || uiLane === 'br') return true;
    var aw = document.getElementById('ed-away-lines');
    return !!(aw && aw.open);
  }

  function laneNode(uiLane) {
    if (!uiLane) return null;
    return document.getElementById('lane-' + uiLane);
  }

  function laneParts(uiLane) {
    var ln = laneNode(uiLane);
    if (!ln) return [];
    var arr = [];
    var t = ln.querySelector('.edb-track');
    var c = ln.querySelector('.edb-card');
    if (t) arr.push(t);
    if (c) arr.push(c);
    return arr;
  }

  function visibleHudEl(p, SEAT, ME) {
    if (p === ME) return document.getElementById('ed-me-box') || document.getElementById('control');
    var seat = SEAT && SEAT[p];
    if (seat) {
      var opp = document.querySelector('#ed-victory .edv-opp > span.c-' + seat);
      if (opp) return opp;
    }
    return document.getElementById('ed-victory') || document.getElementById('view-game');
  }

  function chipEl(armyId) {
    if (armyId == null) return null;
    return document.querySelector('#battle-ring .chip[data-id="' + armyId + '"]');
  }

  function laneSideCenter(uiLane, isMineSide) {
    var ln = laneNode(uiLane);
    if (!ln) return relBox(document.getElementById('ed-home-lines'));
    var side = ln.querySelector(isMineSide ? '.edb-mine' : '.edb-them');
    return relBox(side) || relBox(ln.querySelector('.edb-card')) || relBox(ln.querySelector('.edb-track'));
  }

  function laneClashCenter(uiLane) {
    var ln = laneNode(uiLane);
    if (!ln) return relBox(document.getElementById('ed-home-lines'));
    var mk = ln.querySelector('.edb-c.mk');
    var card = ln.querySelector('.edb-card');
    return relBox(card) || relBox(mk) || relBox(ln.querySelector('.edb-track'));
  }

  function findLandmarkEl(uiLane, name, isEnemySide) {
    var ln = laneNode(uiLane);
    if (!ln) return null;
    var btns = Array.prototype.slice.call(ln.querySelectorAll('.edb-lm'));
    if (!btns.length) return null;
    var prefix = isEnemySide ? '敵方' : '我方';
    if (name) {
      for (var i = 0; i < btns.length; i++) {
        var ttl = btns[i].getAttribute('title') || btns[i].getAttribute('aria-label') || '';
        if (ttl.indexOf(prefix + name) >= 0) return btns[i];
      }
    }

    var mapIdx = isEnemySide
      ? { '高地': 3, '防禦塔': 4, '主塔': 5 }
      : { '高地': 2, '防禦塔': 1, '主塔': 0 };
    var idx = mapIdx[name];
    if (idx != null && btns[idx]) return btns[idx];
    return ln.querySelector(isEnemySide ? '.edb-lm.cap:last-of-type' : '.edb-lm.lost:last-of-type') || btns[isEnemySide ? 3 : 2] || btns[0];
  }


  function mountAmbient() {
    if (REDUCED) return;


    var home = document.getElementById('view-home');
    if (home && !document.getElementById('pfx-home-dust')) {
      var hd = document.createElement('div');
      hd.id = 'pfx-home-dust';
      hd.setAttribute('aria-hidden', 'true');
      var hSpots = [
        [12, 22, 0.2, 6.8], [26, 68, 1.8, 7.6], [42, 34, 3.1, 6.4], [58, 76, 0.9, 7.2],
        [72, 28, 2.4, 8.0], [86, 62, 4.0, 6.9], [18, 84, 3.5, 7.4], [64, 48, 1.3, 6.5],
        [34, 18, 4.6, 7.8], [82, 84, 2.1, 7.1], [48, 88, 0.5, 6.7], [90, 32, 3.8, 7.5]
      ];
      for (var h = 0; h < hSpots.length; h++) {
        var hp = document.createElement('i');
        hp.style.left = hSpots[h][0] + '%';
        hp.style.top = hSpots[h][1] + '%';
        hp.style.animationDelay = (-hSpots[h][2]) + 's';
        hp.style.animationDuration = hSpots[h][3] + 's';
        hd.appendChild(hp);
      }
      home.insertBefore(hd, home.firstChild);
    }


    var ring = document.getElementById('battle-ring');
    if (ring && !document.getElementById('pfx-ambient')) {
      var wrap = document.createElement('div');
      wrap.id = 'pfx-ambient';
      wrap.setAttribute('aria-hidden', 'true');
      var spots = [
        [10, 74, 0.0, 6.2, false], [24, 52, 1.4, 7.0, false], [38, 82, 2.7, 6.6, false],
        [52, 46, 0.8, 7.4, false], [66, 78, 3.3, 6.3, false], [81, 60, 1.9, 7.1, false],
        [91, 84, 4.1, 6.7, false], [46, 66, 5.0, 6.5, false],
        [16, 26, 0.6, 4.2, true],  [32, 36, 2.1, 4.8, true],  [58, 22, 1.2, 4.4, true],
        [74, 30, 3.4, 4.6, true],  [86, 20, 2.6, 5.0, true],  [22, 86, 1.7, 4.3, true]
      ];
      for (var i = 0; i < spots.length; i++) {
        var dot = document.createElement('i');
        if (spots[i][4]) dot.className = 'star';
        dot.style.left = spots[i][0] + '%';
        dot.style.top = spots[i][1] + '%';
        dot.style.animationDelay = (-spots[i][2]) + 's';
        dot.style.animationDuration = spots[i][3] + 's';
        wrap.appendChild(dot);
      }
      ring.insertBefore(wrap, ring.firstChild);
    }


    var tb = document.getElementById('trade-board');
    if (tb && !document.getElementById('pfx-bazaar-glow')) {
      var bg = document.createElement('div');
      bg.id = 'pfx-bazaar-glow';
      bg.setAttribute('aria-hidden', 'true');
      var lamps = [[8, -14, 0, 3.8], [48, -18, 1.5, 4.5], [84, -12, 2.7, 4.1]];
      for (var l = 0; l < lamps.length; l++) {
        var lp = document.createElement('i');
        lp.style.left = lamps[l][0] + '%';
        lp.style.top = lamps[l][1] + 'px';
        lp.style.animationDelay = (-lamps[l][2]) + 's';
        lp.style.animationDuration = lamps[l][3] + 's';
        bg.appendChild(lp);
      }
      tb.insertBefore(bg, tb.firstChild);
    }


    var ctrl = document.getElementById('control');
    if (ctrl && !document.getElementById('pfx-terrace-dust')) {
      var td = document.createElement('div');
      td.id = 'pfx-terrace-dust';
      td.setAttribute('aria-hidden', 'true');
      var tSpots = [
        [8, 72, 0.4, 6.8], [22, 42, 2.2, 7.6], [38, 78, 1.1, 7.1], [54, 48, 3.4, 6.5],
        [68, 76, 1.9, 7.4], [82, 40, 4.2, 6.9], [92, 68, 2.8, 7.8], [46, 30, 0.7, 7.2]
      ];
      for (var t = 0; t < tSpots.length; t++) {
        var tp = document.createElement('i');
        tp.style.left = tSpots[t][0] + '%';
        tp.style.top = tSpots[t][1] + '%';
        tp.style.animationDelay = (-tSpots[t][2]) + 's';
        tp.style.animationDuration = tSpots[t][3] + 's';
        td.appendChild(tp);
      }
      ctrl.insertBefore(td, ctrl.firstChild);
    }
  }


  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAmbient);
  else mountAmbient();

  function clearSpotlight() {
    ['bl', 'br'].forEach(function (k) {
      laneParts(k).forEach(function (el) {
        el.classList.remove('pfx-lane-active', 'pfx-lane-dim');
      });
    });
  }

  function setActiveLane(uiLane) {
    if (uiLane !== 'bl' && uiLane !== 'br') return;
    var other = uiLane === 'bl' ? 'br' : 'bl';
    laneParts(uiLane).forEach(function (el) {
      el.classList.remove('pfx-lane-dim');
      el.classList.add('pfx-lane-active');
    });
    laneParts(other).forEach(function (el) {
      el.classList.remove('pfx-lane-active');
      el.classList.add('pfx-lane-dim');
    });
  }


  function spawnPop(pt, text, cls, ms) {
    var box = fxLayer(); if (!box || !pt || REDUCED) return;
    var el = document.createElement('div');
    el.className = 'pfx-node pfx-pop ' + (cls || '');
    el.textContent = text;
    el.style.left = pt.x + 'px';
    el.style.top = pt.y + 'px';
    box.appendChild(el);
    var d = ms || 720;
    var anim = el.animate([
      { transform: 'translate(-50%,-40%) scale(.52)', opacity: 0 },
      { transform: 'translate(-50%,-105%) scale(1.18)', opacity: 1, offset: 0.24 },
      { transform: 'translate(-50%,-135%) scale(1)', opacity: 1, offset: 0.68 },
      { transform: 'translate(-50%,-215%) scale(.92)', opacity: 0 }
    ], { duration: d, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
    safeCleanup(el, anim, d);
  }

  function spawnRing(pt, kind, ms, endScale) {
    var box = fxLayer(); if (!box || !pt || REDUCED) return;
    var el = document.createElement('div');
    el.className = 'pfx-node pfx-ring ' + (kind || '');
    el.style.left = (pt.x - 21) + 'px';
    el.style.top = (pt.y - 21) + 'px';
    box.appendChild(el);
    var d = ms || 420;
    var anim = el.animate([
      { transform: 'scale(.28)', opacity: 0.95 },
      { transform: 'scale(' + (endScale || 2.15) + ')', opacity: 0 }
    ], { duration: d, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' });
    safeCleanup(el, anim, d);
  }

  function spawnSparks(pt, paletteKey, count, ms, shape) {
    var box = fxLayer(); if (!box || !pt || REDUCED) return;
    var cols = EL_COLOR[paletteKey] || EL_COLOR.gold;
    var n = count || 6;
    var d = ms || 440;
    for (var i = 0; i < n; i++) {
      var p = document.createElement('div');
      p.className = 'pfx-node ' + (shape === 'shard' ? 'pfx-shard' : 'pfx-spark');
      p.style.background = cols[i % cols.length];
      p.style.left = (pt.x - 5) + 'px';
      p.style.top = (pt.y - 5) + 'px';
      box.appendChild(p);
      var ang = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.45;
      var dist = 22 + Math.random() * 34;
      var tx = Math.cos(ang) * dist;
      var ty = Math.sin(ang) * dist - (shape === 'shard' ? 12 : 4);
      var rot = (Math.random() - 0.5) * 260;
      var anim = p.animate([
        { transform: 'translate(0,0) rotate(0deg) scale(1.1)', opacity: 1 },
        { transform: 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px) rotate(' + rot.toFixed(0) + 'deg) scale(.2)', opacity: 0 }
      ], { duration: d, easing: 'cubic-bezier(.2,.85,.35,1)', fill: 'forwards' });
      safeCleanup(p, anim, d);
    }
  }

  function spawnClouds(pt, count, ms) {
    var box = fxLayer(); if (!box || !pt || REDUCED) return;
    var dirs = [[-22, -16], [18, -22], [24, -4], [-14, -28], [4, -12]];
    var n = count || 5;
    var d = ms || 640;
    for (var i = 0; i < n; i++) {
      var c = document.createElement('div');
      c.className = 'pfx-node pfx-cloud';
      c.style.left = (pt.x - 14) + 'px';
      c.style.top = (pt.y - 13) + 'px';
      box.appendChild(c);
      var dx = dirs[i % dirs.length][0], dy = dirs[i % dirs.length][1];
      var anim = c.animate([
        { transform: 'translate(0,0) scale(.3)', opacity: 0 },
        { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1.15)', opacity: 1, offset: 0.34 },
        { transform: 'translate(' + (dx * 1.65) + 'px,' + (dy * 1.75) + 'px) scale(1.42)', opacity: 0 }
      ], { duration: d, easing: 'ease-out', fill: 'forwards' });
      safeCleanup(c, anim, d);
    }
  }

  function spawnSlash(pt, kind, angleDeg, ms, dirSign) {
    var box = fxLayer(); if (!box || !pt || REDUCED) return;
    var s = document.createElement('div');
    s.className = 'pfx-node pfx-slash ' + (kind || 'knife');
    s.style.left = (pt.x - 39) + 'px';
    s.style.top = (pt.y - 9) + 'px';
    box.appendChild(s);
    var a = angleDeg != null ? angleDeg : -22;
    var d = ms || 340;
    var slide = (dirSign || 1) * 24;
    var anim = s.animate([
      { transform: 'translateX(' + (-slide * 0.5) + 'px) rotate(' + a + 'deg) scaleX(.18) scaleY(.7)', opacity: 0 },
      { transform: 'translateX(0) rotate(' + a + 'deg) scaleX(1.22) scaleY(1.08)', opacity: 1, offset: 0.3 },
      { transform: 'translateX(' + slide + 'px) rotate(' + a + 'deg) scaleX(1.42) scaleY(.65)', opacity: 0 }
    ], { duration: d, easing: 'cubic-bezier(.18,.88,.32,1)', fill: 'forwards' });
    safeCleanup(s, anim, d);
  }

  function spawnBolt(fromPt, toPt, ms) {
    var box = fxLayer(); if (!box || !fromPt || !toPt || REDUCED) return;
    var dx = toPt.x - fromPt.x, dy = toPt.y - fromPt.y;
    var len = Math.max(54, Math.hypot(dx, dy));
    var ang = Math.atan2(dy, dx) * 180 / Math.PI;
    var wrap = document.createElement('div');
    wrap.className = 'pfx-node pfx-bolt-svg';
    wrap.style.width = len + 'px';
    wrap.style.left = ((fromPt.x + toPt.x) / 2 - len / 2) + 'px';
    wrap.style.top = ((fromPt.y + toPt.y) / 2 - 21) + 'px';
    wrap.innerHTML =
      '<svg viewBox="0 0 120 42" width="100%" height="100%" preserveAspectRatio="none">' +
      '<polyline points="2,21 26,8 42,31 66,6 84,33 102,14 118,21" fill="none" stroke="#5A4942" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<polyline points="2,21 26,8 42,31 66,6 84,33 102,14 118,21" fill="none" stroke="#FFF4B0" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<polyline points="2,21 26,8 42,31 66,6 84,33 102,14 118,21" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
      '</svg>';
    box.appendChild(wrap);
    var d = ms || 340;
    var anim = wrap.animate([
      { transform: 'rotate(' + ang.toFixed(1) + 'deg) scaleX(.2) scaleY(1.3)', opacity: 0 },
      { transform: 'rotate(' + ang.toFixed(1) + 'deg) scaleX(1.06) scaleY(1.1)', opacity: 1, offset: 0.25 },
      { transform: 'rotate(' + ang.toFixed(1) + 'deg) scaleX(1) scaleY(.5)', opacity: 0.9, offset: 0.65 },
      { transform: 'rotate(' + ang.toFixed(1) + 'deg) scaleX(1.08) scaleY(.2)', opacity: 0 }
    ], { duration: d, easing: 'ease-out', fill: 'forwards' });
    safeCleanup(wrap, anim, d);
  }

  function spawnThunderPillar(pt, ms) {
    var box = fxLayer(); if (!box || !pt || REDUCED) return;
    var col = document.createElement('div');
    col.className = 'pfx-node pfx-thunder-col';
    col.style.left = (pt.x - 23) + 'px';
    col.style.top = (pt.y - 140) + 'px';
    box.appendChild(col);
    var d = ms || 440;
    var anim = col.animate([
      { transform: 'translateY(-70px) scaleX(.4) scaleY(.3)', opacity: 0 },
      { transform: 'translateY(0) scaleX(1.22) scaleY(1.05)', opacity: 1, offset: 0.24 },
      { transform: 'translateY(8px) scaleX(.85) scaleY(1)', opacity: 0.9, offset: 0.65 },
      { transform: 'translateY(12px) scaleX(.2) scaleY(.9)', opacity: 0 }
    ], { duration: d, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
    safeCleanup(col, anim, d);
  }

  function spawnShieldHex(pt, ms) {
    var box = fxLayer(); if (!box || !pt || REDUCED) return;
    var sh = document.createElement('div');
    sh.className = 'pfx-node pfx-shield-hex';
    sh.style.left = (pt.x - 22) + 'px';
    sh.style.top = (pt.y - 24) + 'px';
    sh.innerHTML =
      '<svg viewBox="0 0 44 48" width="44" height="48">' +
      '<path d="M22 3 L40 12 L40 27 C40 37 31 43 22 46 C13 43 4 37 4 27 L4 12 Z" fill="url(#pfxShG)" stroke="#5A4942" stroke-width="3" stroke-linejoin="round"/>' +
      '<defs><linearGradient id="pfxShG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFF2C2"/><stop offset="55%" stop-color="#E3AE68"/><stop offset="100%" stop-color="#B97B3E"/></linearGradient></defs>' +
      '<path d="M22 10 L32 15 L32 25 C32 32 26 36 22 38 C18 36 12 32 12 25 L12 15 Z" fill="none" stroke="#FFFBF4" stroke-width="2" opacity=".8"/>' +
      '</svg>';
    box.appendChild(sh);
    var d = ms || 420;
    var anim = sh.animate([
      { transform: 'scale(.35) translateY(-10px)', opacity: 0 },
      { transform: 'scale(1.18) translateY(0)', opacity: 1, offset: 0.28 },
      { transform: 'scale(1) translateY(0)', opacity: 0.95, offset: 0.72 },
      { transform: 'scale(1.26) translateY(4px)', opacity: 0 }
    ], { duration: d, easing: 'cubic-bezier(.22,1.3,.36,1)', fill: 'forwards' });
    safeCleanup(sh, anim, d);
  }

  function flyOrb(fromPt, toPt, kind, text, ms, arcH, delayMs) {
    return new Promise(function (resolve) {
      var box = fxLayer();
      if (!box || !fromPt || !toPt || REDUCED) { resolve(); return; }
      var orb = document.createElement('div');
      orb.className = 'pfx-node pfx-orb ' + (kind || 'goal');
      if (text) orb.textContent = text;
      orb.style.left = fromPt.x + 'px';
      orb.style.top = fromPt.y + 'px';
      box.appendChild(orb);
      var dx = toPt.x - fromPt.x;
      var dy = toPt.y - fromPt.y;
      var mx = dx * 0.5;
      var my = dy * 0.5 + (arcH != null ? arcH : -42);
      var d = ms || 420;
      var anim = orb.animate([
        { transform: 'translate(-50%,-50%) scale(.55)', opacity: 0 },
        { transform: 'translate(calc(-50% + ' + (dx * 0.12).toFixed(1) + 'px),calc(-50% + ' + (dy * 0.12 - 14).toFixed(1) + 'px)) scale(1.18)', opacity: 1, offset: 0.18 },
        { transform: 'translate(calc(-50% + ' + mx.toFixed(1) + 'px),calc(-50% + ' + my.toFixed(1) + 'px)) scale(1.12)', opacity: 1, offset: 0.52 },
        { transform: 'translate(calc(-50% + ' + dx.toFixed(1) + 'px),calc(-50% + ' + dy.toFixed(1) + 'px)) scale(.78)', opacity: 0.92, offset: 0.92 },
        { transform: 'translate(calc(-50% + ' + dx.toFixed(1) + 'px),calc(-50% + ' + dy.toFixed(1) + 'px)) scale(.35)', opacity: 0 }
      ], { duration: d, delay: delayMs || 0, easing: 'cubic-bezier(.25,.8,.25,1)', fill: 'forwards' });
      var done = false;
      function fin() { if (!done) { done = true; if (orb.parentNode) orb.remove(); resolve(); } }
      anim.finished.then(fin, fin);
      setTimeout(fin, d + (delayMs || 0) + 320);
    });
  }

  function spawnCutin(capId, lv, revealed, mine, speed) {
    var box = fxLayer(); if (!box || REDUCED) return;
    var meta = CAP_META[capId] || { n: '隊長', tag: '技能發動' };
    var roman = ['Ⅰ', 'Ⅱ', 'Ⅲ'][(lv || 1) - 1] || 'Ⅰ';
    var bar = document.createElement('div');
    bar.className = 'pfx-node pfx-cutin' + (revealed ? ' reveal' : '');
    bar.innerHTML =
      '<img src="' + (expansionArt[capId] || ('art_pastel/captains/' + (capId || 'fort') + '.webp')) + '" alt="">' +
      '<div class="pfx-ci-txt">' +
      '<b>' + meta.n + ' ' + roman + '！</b>' +
      '<small>' + (revealed ? '✨ 暗牌公開 · ' : '') + meta.tag + '</small>' +
      '</div>';
    box.appendChild(bar);
    var d = dur(revealed ? 780 : 620, mine, speed);
    var anim = bar.animate([
      { transform: 'rotate(-5.5deg) translateX(-115%)', opacity: 0 },
      { transform: 'rotate(-5.5deg) translateX(0)', opacity: 1, offset: 0.18 },
      { transform: 'rotate(-5.5deg) translateX(0)', opacity: 1, offset: 0.8 },
      { transform: 'rotate(-5.5deg) translateX(118%)', opacity: 0 }
    ], { duration: d, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
    safeCleanup(bar, anim, d);
  }

  function spawnVictoryConfetti() {
    var box = fxLayer(); if (!box || REDUCED) return;
    var cols = ['#F7E396', '#F4BBD0', '#A8DCFA', '#AEEAD6', '#EF846B', '#C69EF0'];
    for (var i = 0; i < 24; i++) {
      var c = document.createElement('div');
      c.className = 'pfx-node pfx-shard';
      c.style.width = (8 + (i % 3) * 3) + 'px';
      c.style.height = (6 + (i % 2) * 4) + 'px';
      c.style.background = cols[i % cols.length];
      c.style.left = (15 + Math.random() * 360) + 'px';
      c.style.top = (-12 - Math.random() * 40) + 'px';
      box.appendChild(c);
      var drift = (Math.random() - 0.5) * 90;
      var d = 1400 + Math.random() * 750;
      var anim = c.animate([
        { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
        { transform: 'translate(' + drift.toFixed(0) + 'px, 760px) rotate(' + (360 + Math.random() * 360).toFixed(0) + 'deg)', opacity: 0 }
      ], { duration: d, delay: Math.random() * 450, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'forwards' });
      safeCleanup(c, anim, d + 500);
    }
  }




  function spawnTrackGlide(fromPt, toPt, ms) {
    var box = fxLayer(); if (!box || !fromPt || !toPt || REDUCED) return;
    var dx = toPt.x - fromPt.x;
    var dy = toPt.y - fromPt.y;
    var dist = Math.hypot(dx, dy);
    if (dist < 2) return;
    var ang = Math.atan2(dy, dx) * 180 / Math.PI;
    var d = ms || 260;

    var trail = document.createElement('div');
    trail.className = 'pfx-node pfx-glide-trail';
    trail.style.left = fromPt.x + 'px';
    trail.style.top = (fromPt.y - 3.5) + 'px';
    trail.style.width = dist.toFixed(1) + 'px';
    box.appendChild(trail);
    var tAnim = trail.animate([
      { transform: 'rotate(' + ang.toFixed(1) + 'deg) scaleX(.08)', opacity: 0.95 },
      { transform: 'rotate(' + ang.toFixed(1) + 'deg) scaleX(1)', opacity: 0.9, offset: 0.58 },
      { transform: 'rotate(' + ang.toFixed(1) + 'deg) scaleX(1)', opacity: 0 }
    ], { duration: d + 160, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
    safeCleanup(trail, tAnim, d + 180);

    var flag = document.createElement('div');
    flag.className = 'pfx-node pfx-glide-flag';
    flag.style.left = (fromPt.x - 7) + 'px';
    flag.style.top = (fromPt.y - 11) + 'px';
    box.appendChild(flag);
    var fAnim = flag.animate([
      { transform: 'translate(0,0) scale(1.18)', opacity: 1 },
      { transform: 'translate(' + (dx * 0.5).toFixed(1) + 'px,' + (dy * 0.5 - 5).toFixed(1) + 'px) scale(1.3)', opacity: 1, offset: 0.5 },
      { transform: 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(1.05)', opacity: 0.95, offset: 0.86 },
      { transform: 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(.6)', opacity: 0 }
    ], { duration: d, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
    safeCleanup(flag, fAnim, d + 60);
  }


  function rollNumber(el, fromVal, toVal, ms) {
    if (!el || fromVal === toVal || REDUCED) return;
    if (typeof requestAnimationFrame !== 'function') return;
    triggerClass(el, 'pfx-num-roll', 340);
    var start = Date.now();
    var durMs = ms || 260;
    function step() {
      if (!el.isConnected && el.isConnected !== undefined) return;
      var p = Math.min(1, (Date.now() - start) / durMs);
      var eased = 1 - Math.pow(1 - p, 3);
      var cur = Math.round(fromVal + (toVal - fromVal) * eased);
      el.textContent = String(cur);
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = String(toVal);
    }
    requestAnimationFrame(step);
  }


  function spawnOppToast(pIdx, text, isDanger, SEAT, ME, speed) {
    if (pIdx === ME) return;
    ctx.lastOppPlayer = pIdx;
    ctx.lastOppAction = text;
    ctx.lastOppUrgent = !!isDanger;
    if (REDUCED) return;
    var box = fxLayer(); if (!box) return;
    if (ctx.activeToast && ctx.activeToast.parentNode) ctx.activeToast.remove();
    var seat = SEAT && SEAT[pIdx];
    var av = (seat && LORD_AV[seat]) || LORD_AV.top;
    var el = document.createElement('div');
    el.className = 'pfx-node pfx-opp-toast' + (isDanger ? ' danger' : '');
    el.innerHTML = '<img src="' + av + '" alt=""><span>' + text + '</span>';
    box.appendChild(el);
    ctx.activeToast = el;
    var d = Math.max(900, Math.round((isDanger ? 2100 : 1450) / Math.max(0.5, speed || 1)));
    var anim = el.animate([
      { transform: 'translate(-50%,-14px) scale(.86)', opacity: 0 },
      { transform: 'translate(-50%,0) scale(1.03)', opacity: 1, offset: 0.12 },
      { transform: 'translate(-50%,0) scale(1)', opacity: 1, offset: 0.82 },
      { transform: 'translate(-50%,-10px) scale(.94)', opacity: 0 }
    ], { duration: d, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
    safeCleanup(el, anim, d);
  }


  function ensureMissionBar() {
    var bar = document.getElementById('pfx-mission-bar');
    if (bar) return bar;
    var ctrl = document.getElementById('control');
    var pb = document.getElementById('phase-bar');
    if (!ctrl || !pb) return null;
    bar = document.createElement('div');
    bar.id = 'pfx-mission-bar';
    bar.setAttribute('aria-live', 'polite');
    bar.innerHTML = '<img class="pfx-mb-av" alt=""><span class="pfx-mb-badge">準備中</span><span class="pfx-mb-txt">載入戰場狀態…</span>';
    if (pb.nextSibling) ctrl.insertBefore(bar, pb.nextSibling);
    else ctrl.appendChild(bar);
    return bar;
  }

  function playerLabel(G, pIdx) {
    var pl = G && G.players && G.players[pIdx];
    return pl && pl.order ? (pl.order + 'P') : ((pIdx + 1) + 'P');
  }

  function syncMissionBar(G, pending, SEAT, ME, overridePhase) {
    var bar = ensureMissionBar();
    if (!bar || !G) return;
    var av = bar.querySelector('.pfx-mb-av');
    var badge = bar.querySelector('.pfx-mb-badge');
    var txt = bar.querySelector('.pfx-mb-txt');
    if (!badge || !txt) return;

    if (G.over) {
      bar.className = 'is-mine';
      badge.textContent = G.winner === ME ? '🏆 勝利' : '🏁 終局';
      txt.textContent = G.winner === ME ? '恭喜獲勝！可點下方檢視結算或再開一局' : (playerLabel(G, G.winner) + ' 率先達成勝利條件');
      return;
    }

    var vgEl = document.getElementById('view-game');
    var uiPhase = overridePhase || (vgEl && vgEl.dataset && vgEl.dataset.phase) || G.phase || '';
    var phName = PHASE_LABEL[uiPhase] || PHASE_LABEL[G.phase] || '回合';

    var myPrompt = pending && pending.y && pending.y.p === ME ? pending.y : null;
    var isMyTurn = G.turn === ME || !!myPrompt;

    if (isMyTurn) {
      bar.className = 'is-mine';
      badge.textContent = myPrompt && myPrompt.kind === 'startTactic' ? '開局選角' : ('你的回合·' + phName);


      var coachEl = document.getElementById('coach');
      var coachTxt = coachEl && coachEl.classList.contains('show') ? (coachEl.textContent || '').trim() : '';

      var guide = '';
      if (myPrompt) {
        var k = myPrompt.kind;
        var selN = document.querySelectorAll('#player-hand .ed-hand-card.selected').length;
        if (k === 'startTactic') guide = '請從下方議事窗挑選 1 張起始隊長';
        else if (k === 'trade') guide = '點上方貿易軌左端亮框牌（1 張得分／2 張免費）';
        else if (k === 'edTrade') guide = '選 1 張軌道牌，再點公開研發卡升星';
        else if (k === 'action') {
          if (selN === 3) guide = '已選 3 張！請點上方戰線「＋」格派兵出戰';
          else if (selN > 0) guide = '已選 ' + selN + '/3 張，再選 ' + (3 - selN) + ' 張同色手牌即可出戰';
          else guide = '選 3 張同色手牌出戰、點亮框聖物兌換，或按「結束階段」';
        }
        else if (k === 'discard') guide = '手牌超限，請在下方選擇要棄置的手牌';
        else if (k === 'tactic') guide = '請選擇要招募／升級的隊長，或按「結束階段」';
        else if (k === 'flowFire' || k === 'edFlow') guide = '🔥 流火發動：點戰線任一軍隊翻面，或略過';
        else if (k === 'draft' || k === 'recruit') guide = '請選取 2 張起始手牌加入手牌';
        else if (k === 'research' || k === 'rpick' || k === 'rextra') guide = '請點外交軌選擇要升星的屬性';
        else guide = coachTxt || '請完成目前的選擇後繼續';
      } else {
        if (uiPhase === 'war' || G.phase === 'war') guide = '⚔️ 開戰結算中，系統依序結算兩條戰線…';
        else guide = coachTxt || '等待階段切換…';
      }

      if (coachTxt && myPrompt && (coachTxt.indexOf('不足') >= 0 || coachTxt.indexOf('最多') >= 0 || coachTxt.indexOf('沒有') >= 0 || coachTxt.indexOf('正好') >= 0 || coachTxt.indexOf('不能') >= 0 || coachTxt.indexOf('展開') >= 0)) {
        guide = coachTxt;
      }
      txt.textContent = guide;
    } else {
      var actP = G.turn;
      var seat = SEAT && SEAT[actP];
      if (av && seat && LORD_AV[seat]) av.src = LORD_AV[seat];
      var urgent = ctx.lastOppPlayer === actP && ctx.lastOppUrgent;
      bar.className = 'is-opp' + (urgent ? ' is-alert' : '');
      badge.textContent = playerLabel(G, actP) + '·' + phName;
      txt.textContent = (ctx.lastOppPlayer === actP && ctx.lastOppAction)
        ? ctx.lastOppAction
        : (playerLabel(G, actP) + ' 正在進行' + phName + '…');
    }
  }


  function watchCoach() {
    var coachEl = document.getElementById('coach');
    if (!coachEl || coachEl.__pfxWatched || typeof MutationObserver === 'undefined') return;
    coachEl.__pfxWatched = true;
    var ob = new MutationObserver(function () {
      if (window.Game && window.Game.G && window.__pastelLastArgs) {
        var a = window.__pastelLastArgs;
        syncMissionBar(window.Game.G, a.pending, a.SEAT, a.ME);
      }
    });
    ob.observe(coachEl, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchCoach);
  else watchCoach();


  document.addEventListener('click', function (ev) {
    if (!ev.target || !ev.target.closest) return;
    if (ev.target.closest('#player-hand .ed-hand-card, #trade-board .trk-c, #bid-cards .rc')) {
      setTimeout(function () {
        if (window.Game && window.Game.G && window.__pastelLastArgs) {
          var a = window.__pastelLastArgs;
          syncMissionBar(window.Game.G, a.pending, a.SEAT, a.ME);
        }
      }, 20);
    }
  }, true);

  function spawnAiBubble(pIdx, text, SEAT, ME, speed) {
    if (pIdx === ME) return;
    ctx.lastOppPlayer = pIdx;
    ctx.lastOppAction = text;
    ctx.lastOppUrgent = false;
    if (window.Game && window.Game.G) syncMissionBar(window.Game.G, null, SEAT, ME);
    if (REDUCED) return;
    var box = fxLayer(); if (!box) return;
    var anchor = visibleHudEl(pIdx, SEAT, ME);
    var pt = relBox(anchor);
    if (!pt) return;
    if (ctx.aiBubbles[pIdx] && ctx.aiBubbles[pIdx].parentNode) {
      ctx.aiBubbles[pIdx].remove();
    }
    var b = document.createElement('div');
    b.className = 'pfx-node pfx-ai-bubble';
    b.textContent = text;
    b.style.left = Math.max(54, Math.min(336, pt.x)) + 'px';
    b.style.top = (pt.top + pt.h + 7) + 'px';
    box.appendChild(b);
    ctx.aiBubbles[pIdx] = b;
    var d = Math.max(520, Math.round(1080 / Math.max(0.5, speed || 1)));
    var anim = b.animate([
      { transform: 'translate(-50%,-6px) scale(.7)', opacity: 0 },
      { transform: 'translate(-50%,0) scale(1.06)', opacity: 1, offset: 0.16 },
      { transform: 'translate(-50%,0) scale(1)', opacity: 1, offset: 0.78 },
      { transform: 'translate(-50%,-6px) scale(.92)', opacity: 0 }
    ], { duration: d, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
    safeCleanup(b, anim, d);
  }


  function flyCaptainSeal(capId, toPt, speed) {
    var box = fxLayer(); if (!box || !toPt || REDUCED) return;
    var startPt = { x: 195, y: 520 };
    var med = document.createElement('div');
    med.className = 'pfx-node pfx-seal-medallion';
    med.innerHTML = '<img src="' + (expansionArt[capId] || ('art_pastel/captains/' + (capId || 'fort') + '.webp')) + '" alt="">';
    med.style.left = startPt.x + 'px';
    med.style.top = startPt.y + 'px';
    box.appendChild(med);
    var dx = toPt.x - startPt.x;
    var dy = toPt.y - startPt.y;
    var d = Math.max(240, Math.round(520 / Math.max(0.5, speed || 1)));
    var anim = med.animate([
      { transform: 'translate(-50%,-50%) scale(1.35) rotate(-14deg)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(1.18) rotate(0deg)', opacity: 1, offset: 0.2 },
      { transform: 'translate(calc(-50% + ' + (dx * 0.5).toFixed(1) + 'px),calc(-50% + ' + (dy * 0.5 - 52).toFixed(1) + 'px)) scale(.92) rotate(12deg)', opacity: 1, offset: 0.58 },
      { transform: 'translate(calc(-50% + ' + dx.toFixed(1) + 'px),calc(-50% + ' + dy.toFixed(1) + 'px)) scale(.46) rotate(0deg)', opacity: 0.9, offset: 0.92 },
      { transform: 'translate(calc(-50% + ' + dx.toFixed(1) + 'px),calc(-50% + ' + dy.toFixed(1) + 'px)) scale(.25)', opacity: 0 }
    ], { duration: d, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
    safeCleanup(med, anim, d);
    setTimeout(function () {
      spawnRing(toPt, 'relic', 420, 1.9);
      spawnSparks(toPt, 'gold', 8, 420);
      spawnPop(toPt, '🎖️ 暗牌封印!', 'big', 720);
    }, Math.round(d * 0.82));
  }


  function spawnLandingDust(pt, ms) {
    var box = fxLayer(); if (!box || !pt || REDUCED) return;
    var offsets = [[-14, 6], [14, 6], [0, 10]];
    var d = ms || 380;
    for (var i = 0; i < offsets.length; i++) {
      var u = document.createElement('div');
      u.className = 'pfx-node pfx-dust';
      u.style.left = (pt.x - 8) + 'px';
      u.style.top = (pt.y + 4) + 'px';
      box.appendChild(u);
      var ox = offsets[i][0], oy = offsets[i][1];
      var anim = u.animate([
        { transform: 'translate(0,0) scale(.35)', opacity: 0.9 },
        { transform: 'translate(' + ox + 'px,' + oy + 'px) scale(1.15)', opacity: 0.75, offset: 0.45 },
        { transform: 'translate(' + (ox * 1.55) + 'px,' + (oy * 1.3) + 'px) scale(1.35)', opacity: 0 }
      ], { duration: d, easing: 'ease-out', fill: 'forwards' });
      safeCleanup(u, anim, d);
    }
  }


  function mountVictoryCrown() {
    if (REDUCED) return;
    var hd = document.querySelector('#end-overlay .end-hd.win');
    if (!hd || hd.querySelector('.pfx-end-fx-wrap')) return;
    var wrap = document.createElement('div');
    wrap.className = 'pfx-end-fx-wrap';
    wrap.innerHTML =
      '<div class="pfx-sunburst"></div>' +
      '<svg class="pfx-crown-drop" viewBox="0 0 64 46">' +
      '<path d="M6 34 L12 12 L24 23 L32 6 L40 23 L52 12 L58 34 Z" fill="url(#pfxCrG)" stroke="#5A4942" stroke-width="3" stroke-linejoin="round"/>' +
      '<rect x="7" y="33" width="50" height="8" rx="4" fill="#E6A93B" stroke="#5A4942" stroke-width="2.8"/>' +
      '<circle cx="32" cy="19" r="3.4" fill="#EF846B" stroke="#5A4942" stroke-width="1.6"/>' +
      '<circle cx="19" cy="27" r="2.8" fill="#6CCFB0" stroke="#5A4942" stroke-width="1.5"/>' +
      '<circle cx="45" cy="27" r="2.8" fill="#74B4EE" stroke="#5A4942" stroke-width="1.5"/>' +
      '<defs><linearGradient id="pfxCrG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFF6C4"/><stop offset="100%" stop-color="#F2B84B"/></linearGradient></defs>' +
      '</svg>';
    hd.insertBefore(wrap, hd.firstChild);
  }

  function spawnAutumnLeaves() {
    var box = fxLayer(); if (!box || REDUCED) return;
    var cols = ['#E59A6B', '#D9A66C', '#E8B87D', '#C97B63'];
    for (var i = 0; i < 16; i++) {
      var lf = document.createElement('div');
      lf.className = 'pfx-node pfx-leaf';
      lf.style.background = cols[i % cols.length];
      lf.style.left = (12 + Math.random() * 366) + 'px';
      lf.style.top = (-18 - Math.random() * 60) + 'px';
      box.appendChild(lf);
      var sway = (i % 2 ? 1 : -1) * (35 + Math.random() * 45);
      var d = 2200 + Math.random() * 1100;
      var anim = lf.animate([
        { transform: 'translate(0,0) rotate(0deg)', opacity: 0 },
        { transform: 'translate(' + (sway * 0.5).toFixed(0) + 'px, 240px) rotate(140deg)', opacity: 0.9, offset: 0.32 },
        { transform: 'translate(' + (-sway * 0.35).toFixed(0) + 'px, 520px) rotate(280deg)', opacity: 0.78, offset: 0.72 },
        { transform: 'translate(' + sway.toFixed(0) + 'px, 780px) rotate(420deg)', opacity: 0 }
      ], { duration: d, delay: Math.random() * 700, easing: 'ease-in-out', fill: 'forwards' });
      safeCleanup(lf, anim, d + 800);
    }
  }

  function playSfx(name, vol) {
    if (window.SFX && typeof window.SFX.play === 'function') {
      try { window.SFX.play(name, { vol: vol }); } catch (_) {}
    }
  }


  window.__pastelFxRender = function (G, pending, SEAT, ME) {
    window.__pastelLastArgs = { pending: pending, SEAT: SEAT, ME: ME };
    mountAmbient();
    var vg = document.getElementById('view-game');
    if (vg && G) {
      vg.classList.toggle('pfx-my-turn', G.turn === ME && !G.over);
      if (G.phase !== 'war') clearSpotlight();
    }
    syncMissionBar(G, pending, SEAT, ME);

    if (!G || !G.players || !SEAT) return;


    var meAv = document.querySelector('#ed-home-lines .edb-me');
    if (meAv) meAv.classList.toggle('pfx-acting-lord', G.turn === ME && !G.over);
    for (var i = 0; i < G.players.length; i++) {
      if (i === ME) continue;
      var oppPill = document.querySelector('#ed-victory .edv-opp > span.c-' + SEAT[i]);
      if (!oppPill) continue;
      oppPill.classList.toggle('pfx-acting-lord', G.turn === i && !G.over);
    }


    var R = window.Rules;
    if (R && typeof R.winTotal === 'function') {
      for (var pIdx = 0; pIdx < G.players.length; pIdx++) {
        var pl = G.players[pIdx];
        if (!pl) continue;
        var goal = pl.winGoal != null ? pl.winGoal : (G.C && G.C.WIN) || 70;
        var remain = goal - R.winTotal(pl, G);
        var hot = !G.over && remain <= 10;
        var targetEl = pIdx === ME
          ? document.getElementById('ed-me-box')
          : document.querySelector('#ed-victory .edv-opp > span.c-' + SEAT[pIdx]);
        if (targetEl) targetEl.classList.toggle('pfx-match-point', hot);
      }
    }


    var me = G.players[ME];
    var btnRel = document.querySelector('#pastel-action-prompts .ps-btn[data-ps="rel"]');
    var btnRec = document.querySelector('#pastel-action-prompts .ps-btn[data-ps="rec"]');
    var canRel = !!document.querySelector('#ed-recruit-cards .relic-card.can-relic, #bid-cards .relic-card.can-relic');
    if (btnRel) btnRel.classList.toggle('pfx-attention', canRel && !G.over);
    if (btnRec) btnRec.classList.toggle('pfx-attention', !!(me && me.sp > 0 && !canRel && !G.over));


    var seedKey = G.seed != null ? G.seed : (G.round === 1 && !G.setupDone ? 'init' : ctx.lastGameSeed);
    if (seedKey !== ctx.lastGameSeed) {
      ctx.lastGameSeed = seedKey;
      ctx.prevPoints = null;
      ctx.prevGoal = null;
      ctx.seenHand = {};
      ctx.handInited = false;
      ctx.prevBid = {};
      ctx.bidInited = false;
    }


    if (me && R && typeof R.winTotal === 'function') {
      var curPts = R.winTotal(me, G);
      var curGoal = me.winGoal != null ? me.winGoal : ((G.C && G.C.WIN) || 70);
      var meNums = document.querySelectorAll('#ed-me-box .edv-me b');
      if (ctx.prevPoints !== null && meNums[0] && curPts !== ctx.prevPoints) {
        rollNumber(meNums[0], ctx.prevPoints, curPts, 260);
      }
      if (ctx.prevGoal !== null && meNums[1] && curGoal !== ctx.prevGoal) {
        rollNumber(meNums[1], ctx.prevGoal, curGoal, 280);
      }
      ctx.prevPoints = curPts;
      ctx.prevGoal = curGoal;
    }


    if (!REDUCED) {
      var handCards = document.querySelectorAll('#player-hand .ed-hand-card[data-id]');
      var nextSeen = {};
      var newIdx = 0;
      for (var hc = 0; hc < handCards.length; hc++) {
        var cid = handCards[hc].getAttribute('data-id');
        nextSeen[cid] = true;
        if (ctx.handInited && !ctx.seenHand[cid]) {
          handCards[hc].style.animationDelay = (newIdx * 45) + 'ms';
          triggerClass(handCards[hc], 'pfx-card-deal', 440 + newIdx * 45);
          newIdx++;
        }
      }
      ctx.seenHand = nextSeen;
      if (handCards.length > 0) ctx.handInited = true;


      var rcCards = document.querySelectorAll('#bid-cards .rc[data-slot]:not(.empty)');
      var nextBid = {};
      for (var ri = 0; ri < rcCards.length; ri++) {
        var slot = rcCards[ri].getAttribute('data-slot');
        var noEl = rcCards[ri].querySelector('.no');
        var sig = noEl ? noEl.textContent : (rcCards[ri].textContent || '').slice(0, 14);
        nextBid[slot] = sig;
        if (ctx.bidInited && ctx.prevBid[slot] && ctx.prevBid[slot] !== sig) {
          triggerClass(rcCards[ri], 'pfx-rc-flip', 500);
          var rcPt = relBox(rcCards[ri]);
          if (rcPt) spawnSparks(rcPt, 'gold', 4, 340);
        }
      }
      ctx.prevBid = nextBid;
      if (rcCards.length > 0) ctx.bidInited = true;
    }


    if (G.over && G.winner === ME) mountVictoryCrown();
  };


  window.__pastelEv = async function (e, G, SEAT, ME, speed, LANE_UI, renderFn) {
    if (!e || !e.ev) return;
    var mine = e.p === ME;
    var vg = document.getElementById('view-game');


    if (e.ev === 'turn') {
      clearSpotlight();
      ctx.uiLane = null; ctx.armyId = null; ctx.armyEl = null; ctx.attacker = -1;
      ctx.lastOppAction = ''; ctx.lastOppPlayer = e.p; ctx.lastOppUrgent = false;
      if (vg) vg.classList.toggle('pfx-my-turn', mine);
      mountAmbient();
      syncMissionBar(G, null, SEAT, ME);
      return;
    }
    if (e.ev === 'phase') {
      if (e.ph !== 'war') clearSpotlight();
      syncMissionBar(G, null, SEAT, ME, e.ph);
      return;
    }
    if (REDUCED) return;

    try {
      var uiLane = resolveUiLane(e.lane, LANE_UI);
      if (uiLane) {
        ctx.uiLane = uiLane;
        ctx.rawLane = e.lane;
      }
      var activeLane = uiLane || ctx.uiLane;
      var laneVis = isLaneVisible(activeLane);

      switch (e.ev) {


        case 'deploy': {
          if (!mine) {
            var hitHome = uiLane === 'bl' || uiLane === 'br';
            var depMsg = hitHome
              ? ('⚠️ ' + playerLabel(G, e.p) + ' 在你' + (uiLane === 'bl' ? '左線' : '右線') + '派出 ' + (EL_EMOJI[e.el] || '') + (EL_NAME[e.el] || '') + '軍！')
              : ('⚔️ 出戰' + (EL_NAME[e.el] || '') + '軍');
            if (hitHome) spawnOppToast(e.p, depMsg, true, SEAT, ME, speed);
            else spawnAiBubble(e.p, depMsg, SEAT, ME, speed);
            syncMissionBar(G, null, SEAT, ME);
          }
          if (!laneVis || !activeLane) break;
          var depLn = laneNode(activeLane);
          var emptySpBadge = mine && depLn && depLn.querySelector('.ed-empty-sp.on');
          var emptySpPt = emptySpBadge ? relBox(emptySpBadge) : null;
          var depPt = laneSideCenter(activeLane, mine);
          if (depPt) {
            setTimeout(function () {
              spawnRing(depPt, e.el || 'gold', dur(360, mine, speed), 1.85);
              spawnSparks(depPt, e.el || 'gold', 5, dur(360, mine, speed));
              spawnLandingDust(depPt, dur(380, mine, speed));
            }, dur(190, mine, speed));
          }
          if (emptySpPt) {
            ctx.emptySpFlownAt = Date.now();
            var meHud = visibleHudEl(ME, SEAT, ME);
            var meHudPt = relBox(meHud);
            if (meHudPt) {
              setTimeout(function () {
                flyOrb(emptySpPt, meHudPt, 'sp', '✦ +1 空線', dur(400, true, speed), -48, 0).then(function () {
                  triggerClass(meHud, 'pfx-hud-pop', 380);
                });
              }, dur(220, true, speed));
            }
          }
          break;
        }


        case 'startTactic': {
          if (mine) {
            var slotEl = document.querySelector('#player-tactics .my-tacs .tcard')
              || document.getElementById('player-tactics')
              || visibleHudEl(ME, SEAT, ME);
            var slotPt = relBox(slotEl);
            if (slotPt) flyCaptainSeal(e.id, slotPt, speed);
          } else {
            var oppHud = visibleHudEl(e.p, SEAT, ME);
            var oppHudPt = relBox(oppHud);
            if (oppHudPt) {
              flyOrb({ x: 195, y: 360 }, oppHudPt, 'sp', '🎴', dur(360, false, speed), -36, 0).then(function () {
                triggerClass(oppHud, 'pfx-hud-pop', 340);
              });
            }
          }
          break;
        }


        case 'tactic': {
          if (!mine) {
            spawnAiBubble(e.p, e.type === 'up' ? '⬆️ 升隊長' : '🎖️ 招募隊長', SEAT, ME, speed);
          } else {
            var tacTray = document.getElementById('player-tactics') || visibleHudEl(ME, SEAT, ME);
            var tacPt = relBox(tacTray);
            if (tacPt) {
              spawnRing(tacPt, 'relic', dur(420, true, speed), 1.9);
              spawnSparks(tacPt, 'gold', 7, dur(400, true, speed));
              spawnPop(tacPt, e.type === 'up' ? '⬆️ 隊長升級!' : '🎖️ 招募完成!', 'big', dur(700, true, speed));
            }
          }
          break;
        }


        case 'research': {
          if (mine) {
            var dipBtn = document.getElementById('ps-dip-mini')
              || document.querySelector('#pastel-action-prompts .ps-btn[data-ps="dip"]');
            var dipPt = relBox(dipBtn);
            if (dipBtn && dipPt) {
              triggerClass(dipBtn, 'pfx-sticker-boom', 580);
              spawnRing(dipPt, e.el || 'gold', dur(420, true, speed), 1.95);
              spawnSparks(dipPt, e.el || 'gold', 8, dur(420, true, speed));
              spawnPop({ x: Math.min(330, Math.max(60, dipPt.x - 18)), y: dipPt.y - 10 }, (EL_EMOJI[e.el] || '★') + ' ' + e.to + '★!', 'big', dur(780, true, speed));
            }
          } else {
            spawnAiBubble(e.p, (EL_EMOJI[e.el] || '★') + ' 升 ' + e.to + '★', SEAT, ME, speed);
          }
          break;
        }


        case 'trackTake': {
          if (!mine) {
            spawnAiBubble(e.p, e.n === 1 && e.gain ? ('💰 拿' + (EL_NAME[e.el] || '') + ' +' + e.gain) : ('🛒 拿' + (EL_NAME[e.el] || '') + '×' + (e.n || 1)), SEAT, ME, speed);
          }
          var trkSrcEl = document.querySelector('#trade-board .trk-row.el-' + e.el + ' .trk-c.next')
            || document.querySelector('#trade-board .trk-row.el-' + e.el)
            || document.getElementById('trade-board');
          var trkPt = relBox(trkSrcEl);
          var tkHud = visibleHudEl(e.p, SEAT, ME);
          var tkHudPt = relBox(tkHud);
          if (e.n === 1 && e.gain && trkPt && tkHudPt) {
            var coinN = Math.min(4, Math.max(1, e.gain));
            for (var cj = 0; cj < coinN; cj++) {
              flyOrb(trkPt, tkHudPt, 'coin', '🪙', dur(360, mine, speed), -34 - cj * 10, cj * 55);
            }
            setTimeout(function () {
              triggerClass(tkHud, 'pfx-hud-pop', 360);
              spawnSparks(tkHudPt, 'gold', 5, dur(320, mine, speed));
            }, dur(320, mine, speed));
          } else if (e.n >= 2 && trkPt) {
            var handDst = mine ? (relBox(document.getElementById('player-hand')) || tkHudPt) : tkHudPt;
            if (handDst) {
              var takeN = Math.min(3, e.n);
              for (var tk = 0; tk < takeN; tk++) {
                flyOrb(trkPt, handDst, 'card-mini', '', dur(340, mine, speed), -32 - tk * 9, tk * 65);
              }
            }
          }
          break;
        }


        case 'invCopy': {
          if (e.none) break;
          var ivEl = visibleHudEl(e.p, SEAT, ME);
          var ivPt = relBox(ivEl);
          if (ivPt) {
            spawnRing(ivPt, 'gold', dur(400, mine, speed), 1.9);
            spawnPop(ivPt, '📜 借技發動!', 'sp', dur(660, mine, speed));
          }
          break;
        }


        case 'edStrike': {
          ctx.armyId = e.army;
          ctx.armyEl = e.el;
          ctx.attacker = e.p;
          if (!laneVis) break;
          setActiveLane(activeLane);
          var ch = chipEl(e.army);
          if (ch) {
            triggerClass(ch, 'pfx-windup', dur(240, mine, speed));
            await sleep(dur(110, mine, speed));
            triggerClass(ch, mine ? 'pfx-lunge-r' : 'pfx-lunge-l', dur(260, mine, speed));
          }
          break;
        }


        case 'edAttackMarks': {
          if (!laneVis) break;
          setActiveLane(activeLane);
          var atkPt = (ctx.armyId != null && relBox(chipEl(ctx.armyId))) || laneSideCenter(activeLane, mine);
          var defPt = laneSideCenter(activeLane, !mine);
          var midPt = defPt || laneClashCenter(activeLane);
          var dir = mine ? 1 : -1;
          var isFire = ctx.armyEl === 'fire' || (e.per || 1) > 1;
          var slashMs = dur(320, mine, speed);

          if (e.knife > 0) {
            if (isFire || e.knife >= 2) {
              spawnSlash(midPt, 'fire', -26 * dir, slashMs, dir);
              spawnSlash(midPt, 'fire', 26 * dir, slashMs, dir);
              spawnSparks(midPt, 'fire', 7, dur(380, mine, speed));
              if (isFire) spawnPop(midPt, '🔥 ' + ((e.per || 1) > 1 ? '雙刀 ×' + e.knife : '烈焰斬 ×' + e.knife), 'dmg', dur(620, mine, speed));
            } else {
              spawnSlash(midPt, 'knife', -22 * dir, slashMs, dir);
              spawnSparks(midPt, 'gold', 4, dur(340, mine, speed));
            }
            playSfx('hit', mine ? 0.85 : 0.45);
          }
          if (e.pierce > 0) {
            spawnSlash(midPt, 'pierce', -12 * dir, dur(360, mine, speed), dir);
            spawnRing(midPt, 'wind', dur(380, mine, speed), 1.9);
            spawnSparks(midPt, 'wind', 6, dur(400, mine, speed), 'shard');
            spawnPop(midPt, '💨 貫穿 ×' + e.pierce, 'gain', dur(660, mine, speed));
            playSfx('clash', mine ? 0.85 : 0.45);
          }
          if (e.lightning > 0) {
            spawnBolt(atkPt || midPt, midPt, dur(320, mine, speed));
            spawnSparks(midPt, 'gold', 7, dur(380, mine, speed));
            spawnPop(midPt, '⚡ 閃電 ×' + e.lightning, 'big', dur(640, mine, speed));
            playSfx('thunder', mine ? 0.9 : 0.5);
          }
          await sleep(dur(215, mine, speed));
          break;
        }


        case 'edSteal': {
          ctx.armyId = e.army;
          ctx.armyEl = 'water';
          ctx.attacker = e.p;
          if (!laneVis) break;
          setActiveLane(activeLane);
          var wChip = chipEl(e.army);
          var myPt = relBox(wChip) || laneSideCenter(activeLane, mine);
          var foePt = laneSideCenter(activeLane, !mine);
          spawnRing(myPt, 'water', dur(400, mine, speed), 2.0);
          if (e.from && foePt && myPt) {
            await flyOrb(foePt, myPt, 'sp', '💧', dur(260, mine, speed), -26, 0);
            spawnSlash(myPt, 'water', mine ? -18 : 18, dur(280, mine, speed), mine ? 1 : -1);
            spawnPop(myPt, '💧 複製' + (EL_NAME[e.from] || '') + '刀!', 'sp', dur(640, mine, speed));
          } else {
            spawnPop(myPt, '💧 水鏡出刀!', 'sp', dur(560, mine, speed));
          }
          await sleep(dur(150, mine, speed));
          break;
        }


        case 'edShieldMark':
        case 'edEarthBreak': {
          if (!laneVis) break;
          var shPt = laneSideCenter(activeLane, mine);
          spawnShieldHex(shPt, dur(390, mine, speed));
          spawnRing(shPt, 'gold', dur(340, mine, speed), 1.65);
          if (e.ev === 'edEarthBreak') {
            spawnSparks(shPt, 'earth', 5, dur(380, mine, speed), 'shard');
            spawnPop(shPt, '🛡️ 擋刀 −1片', 'dmg', dur(580, mine, speed));
          } else {
            spawnPop(shPt, '🛡️ 擋下!', 'gain', dur(540, mine, speed));
          }
          playSfx('clash', mine ? 0.8 : 0.45);
          await sleep(dur(185, mine, speed));
          break;
        }


        case 'edCounterKnife': {
          if (!laneVis) break;
          var gChip = chipEl(e.army);
          var gPt = relBox(gChip) || laneSideCenter(activeLane, mine);
          var oppPt = laneSideCenter(activeLane, !mine);
          if (gChip) triggerClass(gChip, 'pfx-flip3d', dur(440, mine, speed));
          spawnShieldHex(gPt, dur(260, mine, speed));
          spawnSparks(gPt, 'earth', 7, dur(420, mine, speed), 'shard');
          playSfx('thunder', 0.85);
          await sleep(dur(110, mine, speed));
          spawnBolt(gPt, oppPt || gPt, dur(340, mine, speed));
          spawnPop(gPt, '⚡ 盾破反擊 ×' + (e.n || 1) + '!', 'big', dur(680, mine, speed));
          await sleep(dur(210, mine, speed));
          break;
        }


        case 'edFlip': {
          if (!laneVis) break;
          setActiveLane(activeLane);
          var fChip = chipEl(e.army);
          var fPt = relBox(fChip) || laneSideCenter(activeLane, mine);
          var isFlow = (Date.now() - ctx.flowFireAt) < 1600;
          if (isFlow && fPt) {
            ctx.flowFireAt = 0;
            var flowSrc = (ctx.flowFirePlayer === ME)
              ? (relBox(document.querySelector('#ed-me-box .edv-flow')) || relBox(document.getElementById('ed-me-box')))
              : relBox(visibleHudEl(ctx.flowFirePlayer, SEAT, ME));
            if (flowSrc) {
              playSfx('deploy', 0.8);
              await flyOrb(flowSrc, fPt, 'fire', '', dur(320, true, speed), -44, 0);
            }
          }
          if (fChip) triggerClass(fChip, 'pfx-flip3d', dur(440, mine, speed));
          spawnRing(fPt, isFlow ? 'fire' : (e.el || 'gold'), dur(360, mine, speed), 1.7);
          spawnSparks(fPt, isFlow ? 'fire' : (e.el || 'gold'), 6, dur(380, mine, speed));
          if (isFlow) spawnPop(fPt, '🔥 流火翻面!', 'big', dur(660, mine, speed));
          break;
        }


        case 'edFlipFoe': {
          if (!laneVis) break;
          var foeC = laneSideCenter(activeLane, !mine);
          spawnRing(foeC, 'wind', dur(420, mine, speed), 2.2);
          spawnSparks(foeC, 'wind', 7, dur(420, mine, speed), 'shard');
          spawnPop(foeC, '🌪️ 全軍翻面!', 'gain', dur(640, mine, speed));
          break;
        }


        case 'edMove': {
          if (!laneVis) break;
          setActiveLane(activeLane);
          var diff = (e.to || 0) - (e.from || 0);
          if (!diff) break;
          var ln = laneNode(activeLane);
          var oldMkPt = relBox(ln && ln.querySelector('.edb-c.mk'));
          if (typeof renderFn === 'function') renderFn();
          var newMkPt = relBox(ln && ln.querySelector('.edb-c.mk')) || laneClashCenter(activeLane);
          if (oldMkPt && newMkPt) {
            spawnTrackGlide(oldMkPt, newMkPt, dur(260, mine, speed));
          }
          var why = e.why || '';
          var isWildfire = why.indexOf('燎原') >= 0;
          var isThunder = why.indexOf('雷爆') >= 0;
          if (isWildfire) spawnSparks(newMkPt, 'fire', 6, dur(380, mine, speed));
          else if (isThunder) spawnSparks(newMkPt, 'gold', 6, dur(380, mine, speed));
          else spawnSparks(newMkPt, 'gold', 4, dur(300, mine, speed));
          var dirTxt = (mine ? (diff > 0 ? '推進 +' : '推回 −') : (diff > 0 ? '敵推 +' : '擊退 −')) + Math.abs(diff);
          spawnPop(newMkPt, dirTxt, (mine && diff > 0) || (!mine && diff < 0) ? 'gain' : 'dmg', dur(640, mine, speed));
          break;
        }


        case 'edLandmark':
        case 'edHold': {

          if (typeof renderFn === 'function') renderFn();
          var isLost = !!e.lost;
          var rewardVal = e.ev === 'edLandmark' ? (e.reward || 0) : (e.n || 0);
          var spVal = e.sp || 0;
          var hudEl = visibleHudEl(e.p, SEAT, ME);
          var hudPt = relBox(hudEl);

          if (!laneVis) {

            if (hudEl && hudPt && (rewardVal || spVal)) {
              triggerClass(hudEl, 'pfx-hud-pop', 360);
              spawnPop(hudPt, isLost ? ('★ +' + rewardVal) : ('★ −' + rewardVal + (spVal ? ' ✦+' + spVal : '')), isLost ? 'dmg' : 'gain', dur(560, false, speed));
            }
            if (!isLost && window.__pastelAwayAlert) {
              window.__pastelAwayAlert(playerLabel(G, e.p) + '破' + (e.name || '地標') + '！');
            }
            break;
          }

          setActiveLane(activeLane);

          var isEnemySide = false;
          if (e.ev === 'edLandmark') {
            isEnemySide = mine ? !e.recover : !!e.recover;
          } else {

            isEnemySide = mine;
          }
          var lmEl = findLandmarkEl(activeLane, e.name, isEnemySide);
          var lmPt = relBox(lmEl) || laneClashCenter(activeLane);

          if (lmEl) triggerClass(lmEl, 'pfx-lm-smash', dur(460, mine, speed));
          spawnClouds(lmPt, e.name === '主塔' ? 6 : 4, dur(620, mine, speed));
          spawnRing(lmPt, isLost ? 'fire' : 'gold', dur(440, mine, speed), e.name === '主塔' ? 2.5 : 1.9);
          spawnSparks(lmPt, isLost ? 'fire' : 'gold', e.name === '主塔' ? 10 : 6, dur(460, mine, speed));

          if (!isLost && (e.name === '防禦塔' || e.name === '主塔') && vg) {
            triggerClass(vg, 'pfx-shake', dur(300, mine, speed));
          }
          if (!isLost) playSfx('tower', mine ? 0.95 : 0.6);

          var label = isLost
            ? ('⚠️ 吐回 ' + (e.name || '地標'))
            : (e.recover ? ('🚩 收復' + e.name + '!') : ('💥 攻破' + (e.name || '地標') + '!'));
          spawnPop(lmPt, label, isLost ? 'dmg' : 'big', dur(760, mine, speed));
          if (!mine && !isLost) {
            spawnOppToast(e.p, '⚠️ ' + playerLabel(G, e.p) + (e.recover ? ' 收復' : ' 攻破我方') + (e.name || '地標') + (rewardVal ? '（需求 −' + rewardVal + '）' : '') + '！', true, SEAT, ME, speed);
            syncMissionBar(G, null, SEAT, ME);
          }

          await sleep(dur(150, mine, speed));


          var flights = [];
          if (rewardVal && lmPt && hudPt) {
            flights.push(flyOrb(lmPt, hudPt, isLost ? 'fire' : 'goal', (isLost ? '★ +' : '★ −') + rewardVal, dur(390, mine, speed), -46, 0));
          }
          if (spVal && lmPt && hudPt) {
            flights.push(flyOrb(lmPt, hudPt, 'sp', '✦ +' + spVal, dur(420, mine, speed), -62, dur(70, mine, speed)));
          }
          if (flights.length) {
            await Promise.all(flights);
            if (hudEl) triggerClass(hudEl, 'pfx-hud-pop', 400);
            if (hudPt) spawnSparks(hudPt, isLost ? 'fire' : 'gold', 5, dur(320, mine, speed));
          }
          break;
        }


        case 'edHoldTurn':
        case 'edSiege': {
          var hEl = visibleHudEl(e.p, SEAT, ME);
          var hPt = relBox(hEl);
          if (hEl && hPt && e.n) {
            triggerClass(hEl, 'pfx-hud-pop', 380);
            var isSiege = e.ev === 'edSiege';
            spawnPop(hPt, isSiege ? ('🔥 圍城 ★+' + e.n) : ('🏰 據點 ★−' + e.n), isSiege ? 'dmg' : 'gain', dur(660, mine, speed));
            await sleep(dur(160, mine, speed));
          }
          break;
        }


        case 'tacticFire': {
          if (e.deadKeep && !mine) break;
          spawnCutin(e.id, e.lv, !!e.revealed, mine, speed);
          if (e.revealed) playSfx('tactic', mine ? 0.95 : 0.65);
          if (!mine) {
            var cm = CAP_META[e.id] || { n: '隊長', tag: '' };
            spawnOppToast(e.p, '🎖️ ' + playerLabel(G, e.p) + ' 發動【' + cm.n + '】' + (e.revealed ? '（暗牌公開）' : ''), false, SEAT, ME, speed);
            syncMissionBar(G, null, SEAT, ME);
          }
          break;
        }


        case 'steal':
        case 'plunderHit':
        case 'plunderGain': {
          var fromP = e.from != null ? e.from : e.p;
          var toP = e.p;
          var fHud = visibleHudEl(fromP, SEAT, ME);
          var tHud = visibleHudEl(toP, SEAT, ME);
          var fPt2 = relBox(fHud);
          var tPt2 = relBox(tHud);
          if (e.ev === 'steal' && fPt2 && tPt2 && fromP !== toP) {
            if (fromP === ME) {
              spawnOppToast(toP, '⚠️ ' + playerLabel(G, toP) + '【竊盜者】從你偷走 ' + (e.n || 1) + ' 分！', true, SEAT, ME, speed);
              syncMissionBar(G, null, SEAT, ME);
            }
            var cnt = Math.min(3, Math.max(1, e.n || 1));
            for (var ci = 0; ci < cnt; ci++) {
              flyOrb(fPt2, tPt2, 'coin', '💰', dur(340, mine, speed), -36 - ci * 10, ci * 55);
            }
            if (tHud) setTimeout(function () { triggerClass(tHud, 'pfx-hud-pop', 380); }, dur(300, mine, speed));
            spawnPop(tPt2, '💰 +' + (e.n || 1), 'gain', dur(640, mine, speed));
          } else if (e.ev === 'plunderHit' && fPt2) {
            spawnPop(fPt2, '💰 −' + (e.n || 1), 'dmg', dur(600, mine, speed));
            if (fHud) triggerClass(fHud, 'pfx-hit', 300);
          } else if (e.ev === 'plunderGain' && tPt2) {
            spawnPop(tPt2, '💰 +' + (e.n || 1), 'gain', dur(600, mine, speed));
            if (tHud) triggerClass(tHud, 'pfx-hud-pop', 360);
          }
          break;
        }

        case 'discard': {
          if (e.p === ME && e.by != null && e.by !== ME) {
            spawnOppToast(e.by, '⚠️ ' + playerLabel(G, e.by) + '【暗影刺客】讓你棄 ' + (e.n || 1) + ' 張牌！', true, SEAT, ME, speed);
            syncMissionBar(G, null, SEAT, ME);
          }
          var vicEl = visibleHudEl(e.p, SEAT, ME);
          var vicPt = relBox(vicEl);
          if (vicPt) {
            spawnRing(vicPt, 'sp', dur(360, mine, speed), 1.6);
            spawnPop(vicPt, '🗡️ 棄牌 −' + (e.n || 1), 'dmg', dur(660, mine, speed));
            if (vicEl) triggerClass(vicEl, 'pfx-hit', 320);
          }
          break;
        }

        case 'stealCard': {
          var sFrom = relBox(visibleHudEl(e.from, SEAT, ME));
          var sTo = relBox(visibleHudEl(e.p, SEAT, ME));
          if (sFrom && sTo) {
            flyOrb(sFrom, sTo, 'card-mini', '', dur(360, mine, speed), -42, 0);
            spawnPop(sTo, '✨ 偷取手牌', 'sp', dur(620, mine, speed));
          }
          break;
        }

        case 'edWall':
        case 'hold': {
          if (laneVis && activeLane) {
            var wallPt = laneSideCenter(activeLane, mine);
            spawnShieldHex(wallPt, dur(420, mine, speed));
            spawnPop(wallPt, e.ev === 'edWall' ? '🛡️ 岩壁護盾' : ('🛡️ 防禦片 ×' + (e.n || 1)), 'gain', dur(620, mine, speed));
          }
          break;
        }

        case 'holdBlast': {
          if (laneVis && activeLane) {
            var bPt = laneSideCenter(activeLane, !mine);
            spawnRing(bPt, 'gold', dur(400, mine, speed), 2.2);
            spawnSparks(bPt, 'gold', 8, dur(420, mine, speed));
            spawnPop(bPt, '🛡️ 聖盾爆發 −' + (e.n || 1), 'big', dur(680, mine, speed));
          }
          break;
        }

        case 'ambush': {
          if (laneVis && activeLane) {
            var aPt = laneSideCenter(activeLane, e.owner === ME);
            spawnSlash(aPt, 'knife', -28, dur(320, mine, speed), mine ? 1 : -1);
            spawnSparks(aPt, 'earth', 6, dur(380, mine, speed), 'shard');
            spawnPop(aPt, '⚔️ 騎士突襲 −1片', 'dmg', dur(660, mine, speed));
          }
          break;
        }

        case 'fheal': {
          if (laneVis && activeLane) {
            var hlPt = laneClashCenter(activeLane);
            spawnRing(hlPt, 'wind', dur(440, mine, speed), 2.0);
            spawnPop(hlPt, '✨ 聖光治癒!', 'gain', dur(660, mine, speed));
          }
          break;
        }


        case 'skill': {
          var sk = e.sk || '';
          if (sk === '流火') {
            ctx.flowFireAt = Date.now();
            ctx.flowFirePlayer = e.p;
            var flEl = mine ? document.querySelector('#ed-me-box .edv-flow') : visibleHudEl(e.p, SEAT, ME);
            var flPt = relBox(flEl);
            if (flPt) {
              spawnRing(flPt, 'fire', dur(380, mine, speed), 1.8);
              spawnSparks(flPt, 'fire', 6, dur(360, mine, speed));
            }
          } else if (sk === '雷爆' && !e.unlock) {
            var thPt = (laneVis && activeLane) ? laneClashCenter(activeLane) : relBox(visibleHudEl(e.p, SEAT, ME));
            if (thPt) {
              spawnThunderPillar(thPt, dur(440, mine, speed));
              spawnSparks(thPt, 'gold', 9, dur(440, mine, speed));
              spawnPop(thPt, '⚡ 雷爆' + (e.n ? ' +' + e.n : '!'), 'big', dur(720, mine, speed));
              if (vg && laneVis) triggerClass(vg, 'pfx-shake', dur(280, mine, speed));
              playSfx('thunder', mine ? 0.95 : 0.6);
            }
          } else if (sk === '灼熱' && !e.unlock) {
            var zPt = (laneVis && activeLane) ? laneClashCenter(activeLane) : null;
            if (zPt) {
              spawnRing(zPt, 'fire', dur(360, mine, speed), 1.9);
              spawnPop(zPt, '🔥 灼熱 +2⚡!', 'big', dur(660, mine, speed));
            }
          } else if (sk === '燎原' && !e.unlock) {
            var wFrom = (laneVis && activeLane) ? laneClashCenter(activeLane) : relBox(document.getElementById('battle-ring'));
            var wTo = relBox(visibleHudEl(e.p, SEAT, ME));
            if (wFrom) {
              spawnRing(wFrom, 'fire', dur(400, mine, speed), 2.1);
              spawnPop(wFrom, '🔥 燎原 ★−' + (e.n || 3), 'big', dur(700, mine, speed));
            }
            if (wFrom && wTo) {
              flyOrb(wFrom, wTo, 'goal', '★ −' + (e.n || 3), dur(380, mine, speed), -46, 0).then(function () {
                triggerClass(visibleHudEl(e.p, SEAT, ME), 'pfx-hud-pop', 360);
              });
            }
          } else if (sk === '不朽' && !e.unlock && e.n) {
            var imEl = visibleHudEl(e.p, SEAT, ME);
            var imPt = relBox(imEl);
            if (imPt) {
              spawnRing(imPt, 'gold', dur(380, mine, speed), 1.8);
              spawnPop(imPt, '🏔️ 不朽 +' + e.n, 'gain', dur(660, mine, speed));
              triggerClass(imEl, 'pfx-hud-pop', 380);
            }
          } else if (e.unlock) {
            var unEl = visibleHudEl(e.p, SEAT, ME);
            var unPt = relBox(unEl);
            if (unPt) {
              spawnRing(unPt, 'relic', dur(460, mine, speed), 2.1);
              spawnSparks(unPt, 'relic', 8, dur(460, mine, speed));
              spawnPop(unPt, '✨ 解鎖【' + sk + '】!', 'big', dur(800, mine, speed));
              triggerClass(unEl, 'pfx-hud-pop', 420);
            }
          }
          break;
        }


        case 'edBuy':
        case 'spentBack': {
          if (!mine && e.ev === 'edBuy') {
            spawnAiBubble(e.p, '🛍️ 買 ' + ((e.cards && e.cards.length) || 1) + ' 牌', SEAT, ME, speed);
          }
          var spentBox = mine ? document.querySelector('#ed-me-box .edv-spent') : visibleHudEl(e.p, SEAT, ME);
          var mktBox = document.getElementById('trade-board');
          var pA = relBox(e.ev === 'edBuy' ? mktBox : spentBox);
          var pB = relBox(e.ev === 'edBuy' ? spentBox : mktBox);
          if (pA && pB) {
            var cardCnt = Math.min(3, Math.max(1, (e.cards && e.cards.length) || e.n || 1));
            for (var k = 0; k < cardCnt; k++) {
              flyOrb(pA, pB, 'card-mini', '', dur(320, mine, speed), -30 - k * 8, k * 55);
            }
            if (spentBox) setTimeout(function () { triggerClass(spentBox, 'pfx-hud-pop', 360); }, dur(260, mine, speed));
          }
          break;
        }

        case 'edResearch': {
          if (!mine) spawnAiBubble(e.p, '🧪 研發 #' + e.id, SEAT, ME, speed);
          var bidPt = relBox(document.getElementById('bid-cards')) || relBox(document.getElementById('bid-board'));
          var rHudEl = visibleHudEl(e.p, SEAT, ME);
          var rHudPt = relBox(rHudEl);
          if (bidPt) {
            spawnRing(bidPt, 'gold', dur(380, mine, speed), 1.8);
            spawnSparks(bidPt, 'gold', 6, dur(380, mine, speed));
          }
          if (e.sp && bidPt && rHudPt) {
            await flyOrb(bidPt, rHudPt, 'sp', '✦ +' + e.sp, dur(360, mine, speed), -42, 0);
            triggerClass(rHudEl, 'pfx-hud-pop', 360);
          }
          break;
        }

        case 'edCup': {
          if (laneVis && activeLane) {
            var cupPt = laneClashCenter(activeLane);
            spawnThunderPillar(cupPt, dur(360, mine, speed));
            spawnPop(cupPt, '⚡ 雷印推進 +' + (e.n || 1), 'big', dur(660, mine, speed));
          }
          break;
        }

        case 'edUndefended': {
          var uEl = chipEl(e.army);
          var uPt = relBox(uEl);
          if (uPt) {
            spawnRing(uPt, 'gold', dur(360, mine, speed), 1.7);
            spawnPop(uPt, '⚔️ 無人防守 +' + (e.add || 1) + '片', 'gain', dur(640, mine, speed));
          }
          break;
        }


        case 'relic': {
          if (!mine) {
            spawnOppToast(e.p, '❗ ' + playerLabel(G, e.p) + ' 換取聖物，勝利需求 −' + (e.goalCut || '') + '！', true, SEAT, ME, speed);
            syncMissionBar(G, null, SEAT, ME);
          }
          var relCard = document.querySelector('#ed-recruit-cards .relic-card[data-relic="' + e.id + '"]')
            || document.getElementById('ed-recruit')
            || document.getElementById('battle-ring');
          var relFrom = relBox(relCard);
          var relHud = visibleHudEl(e.p, SEAT, ME);
          var relTo = relBox(relHud);
          if (relFrom) {
            spawnRing(relFrom, 'relic', dur(500, mine, speed), 2.5);
            spawnSparks(relFrom, 'relic', 10, dur(480, mine, speed));
          }
          if (relFrom && relTo) {
            flyOrb(relFrom, relTo, 'relic', '✨ ★−' + (e.goalCut || ''), dur(460, mine, speed), -54, 0).then(function () {
              triggerClass(relHud, 'pfx-hud-pop', 460);
              spawnRing(relTo, 'relic', dur(420, mine, speed), 2.0);
              spawnSparks(relTo, 'relic', 8, dur(420, mine, speed));
              spawnPop(relTo, '✨ 聖物 ★−' + (e.goalCut || ''), 'big', dur(760, mine, speed));
            });
          }
          break;
        }


        case 'sp':
        case 'rpt':
        case 'first6':
        case 'rgoal': {

          if (e.ev === 'sp' && mine && (Date.now() - ctx.emptySpFlownAt) < 550) break;
          var gEl = visibleHudEl(e.p, SEAT, ME);
          var gPt2 = relBox(gEl);
          if (gEl && gPt2 && e.n) {
            triggerClass(gEl, 'pfx-hud-pop', 360);
            var txt = e.ev === 'sp' ? ('✦ +' + e.n)
              : e.ev === 'rgoal' ? ('★ −' + e.n)
              : e.ev === 'first6' ? ('🏆 首達 +' + e.n)
              : ('💰 +' + e.n);
            spawnPop(gPt2, txt, e.ev === 'sp' ? 'sp' : 'gain', dur(640, mine, speed));
          }
          break;
        }


        case 'end': {
          clearSpotlight();
          if (G && G.winner === ME) {
            spawnVictoryConfetti();
            setTimeout(mountVictoryCrown, 320);
            setTimeout(mountVictoryCrown, 1400);
          } else {
            spawnAutumnLeaves();
          }
          break;
        }
      }
    } catch (_) {

    }
  };
})();
