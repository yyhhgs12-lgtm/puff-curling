// Puff Curling — game flow, input, sweeping, demo scenes and self-test hooks.
(function () {
  var C = Puff.Config, Phys = Puff.Physics;
  var canvas = document.getElementById('game-canvas');
  var ctx = canvas.getContext('2d');
  var els = {
    end: document.getElementById('hud-end'),
    score: document.getElementById('hud-score'),
    hammer: document.getElementById('hud-hammer'),
    turn: document.getElementById('hud-turn'),
    stones: document.getElementById('hud-stones'),
    hint: document.getElementById('hint-text'),
    curl: document.getElementById('curl-indicator'),
    powerFill: document.getElementById('power-fill'),
    menu: document.getElementById('menu-overlay'),
    summary: document.getElementById('summary-overlay'),
    summaryTitle: document.getElementById('summary-title'),
    summaryBody: document.getElementById('summary-body'),
    summaryScore: document.getElementById('summary-score'),
    nextBtn: document.getElementById('btn-next'),
    muteBtn: document.getElementById('btn-mute')
  };

  var state = freshState('pro');
  var view = { aimPoints: null, sweeping: false };
  var input = {
    dragging: false, dragStart: null, dragNow: null, curl: 0,
    mouse: { x: 0, y: 0 }, lastMouseX: null, lastMouseAt: 0,
    sweepEnergy: 0, sweepHeld: false
  };
  var demoMode = new URLSearchParams(location.search).get('demo');
  var frozen = false;

  function freshState(difficulty) {
    return {
      phase: 'menu', // menu | aiming | aiThinking | sliding | endSummary | gameOver
      difficulty: difficulty || 'pro',
      end: 1, scores: { player: 0, ai: 0 },
      hammer: 'player', pendingHammer: 'player',
      currentTeam: 'ai', thrown: { player: 0, ai: 0 },
      stones: [], activeStone: null,
      brushTrail: [], particles: [],
      aiTimer: 0, aiShot: null, settleTimer: 0,
      sealMood: 'neutral', lastResult: null, message: ''
    };
  }

  /* ---------------- match flow ---------------- */

  function startMatch() {
    var difficulty = state.difficulty;
    state = freshState(difficulty);
    els.menu.classList.add('hidden');
    els.summary.classList.add('hidden');
    startEnd();
    setHint('Your stone is ready — drag on the ice to aim, release to throw.');
    syncHud();
  }

  function startEnd() {
    state.stones = [];
    state.brushTrail = [];
    state.thrown = { player: 0, ai: 0 };
    state.hammer = state.pendingHammer;
    state.currentTeam = Puff.otherTeam(state.hammer); // hammer throws last
    setupTurn();
  }

  function setupTurn() {
    if (state.thrown.player >= C.stonesPerEnd && state.thrown.ai >= C.stonesPerEnd) {
      finishEnd();
      return;
    }
    var stone = Phys.makeStone(state.currentTeam, C.hackX, C.centerY);
    stone.ready = true;
    state.stones.push(stone);
    state.activeStone = stone;
    view.aimPoints = null;
    input.dragging = false;
    input.sweepEnergy = 0;
    if (state.currentTeam === 'player') {
      state.phase = 'aiming';
      setHint('Your turn — drag to aim (dotted line = predicted curl), release to throw. A/D sets curl.');
    } else {
      state.phase = 'aiThinking';
      state.aiTimer = 1.0;
      state.aiShot = Puff.AI.chooseShot(state);
      setHint('AI is lining up a ' + state.aiShot.intent + '…');
    }
    updateSealMood();
    syncHud();
  }

  function throwActive(vx, vy, spin) {
    var s = state.activeStone;
    if (!s) return;
    s.ready = false;
    s.vx = vx; s.vy = vy; s.spin = spin;
    state.phase = 'sliding';
    view.aimPoints = null;
    els.powerFill.style.width = '0%';
    Puff.Audio.throwStone();
    setHint(s.team === 'player'
      ? 'Wiggle the mouse fast in front of your stone to SWEEP! 🧹'
      : 'AI stone away… watch the curl!');
    syncHud();
  }

  function finishThrow() {
    var removed = Phys.applyHogRule(state.stones);
    if (removed.length) {
      spawnParticles(removed[0].x, removed[0].y, '#f2a65a', 8);
      setHint('Hogged! A stone that stops short of the HOG LINE is removed.');
    }
    state.thrown[state.currentTeam]++;
    state.activeStone = null;
    view.sweeping = false;
    state.currentTeam = Puff.otherTeam(state.currentTeam);
    setupTurn();
  }

  function finishEnd() {
    var result = Phys.scoreEnd(state.stones);
    state.lastResult = result;
    if (result.team) {
      state.scores[result.team] += result.points;
      // Scoring team leads off next end; the other team keeps/gets the hammer.
      state.pendingHammer = Puff.otherTeam(result.team);
    }
    // Blank end: hammer stays where it is.
    var isFinal = state.end >= C.totalEnds;
    state.phase = isFinal ? 'gameOver' : 'endSummary';
    state.sealMood = result.team === 'player' ? 'celebrate' : (result.team === 'ai' ? 'worried' : 'neutral');
    if (result.team === 'player') Puff.Audio.score();
    if (result.team === 'ai') Puff.Audio.sad();

    var who = result.team ? C.teams[result.team].name : null;
    els.summaryTitle.textContent = isFinal ? '🏆 Final Result' : 'End ' + state.end + ' complete';
    var body = result.team
      ? (result.team === 'player' ? '🎉 You score ' : '🤖 AI scores ') + result.points +
        (result.points === 1 ? ' point' : ' points') + ' — closest stone to the button wins the end.'
      : 'Blank end — no stones in the house, nobody scores. Hammer stays put.';
    if (!isFinal) {
      body += ' Next end, ' + C.teams[state.pendingHammer].name + ' holds the Hammer 🔨.';
    } else {
      body += state.scores.player === state.scores.ai
        ? ' It is a draw — the seal referee declares everyone adorable.'
        : (state.scores.player > state.scores.ai
          ? ' You win the match! The seal is doing a happy flap. 🦭'
          : ' AI wins this time. Rematch?');
    }
    els.summaryBody.textContent = body;
    els.summaryScore.textContent =
      'Score — You ' + state.scores.player + ' : ' + state.scores.ai + ' AI' +
      ' · End ' + state.end + ' / ' + C.totalEnds +
      (isFinal
        ? ' · Hammer: ' + C.teams[state.hammer].name
        : ' · Next Hammer: ' + C.teams[state.pendingHammer].name);
    els.nextBtn.textContent = isFinal ? 'Play Again 再来一局' : 'Next End 下一局';
    els.summary.classList.remove('hidden');
    setHint('End ' + state.end + ' scored. ' + (who ? who + ' takes the points.' : 'Blank end.'));
    syncHud();
  }

  function nextStep() {
    Puff.Audio.unlock(); Puff.Audio.click();
    if (state.phase === 'gameOver') { startMatch(); return; }
    if (state.phase !== 'endSummary') return;
    state.end++;
    els.summary.classList.add('hidden');
    startEnd();
    syncHud();
  }

  /* ---------------- per-frame update ---------------- */

  function update(dt) {
    // brush trail + particles always decay
    state.brushTrail.forEach(function (p) { p.life -= dt * 0.55; });
    state.brushTrail = state.brushTrail.filter(function (p) { return p.life > 0; });
    state.particles.forEach(function (p) {
      p.life -= dt * 1.4; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt;
    });
    state.particles = state.particles.filter(function (p) { return p.life > 0; });

    if (state.phase === 'aiThinking') {
      state.aiTimer -= dt;
      if (state.aiShot) {
        view.aimPoints = Phys.previewPath(C.hackX, C.centerY,
          state.aiShot.vx, state.aiShot.vy, state.aiShot.spin, state.stones);
      }
      if (state.aiTimer <= 0 && state.aiShot) {
        var shot = state.aiShot;
        state.aiShot = null;
        throwActive(shot.vx, shot.vy, shot.spin);
      }
      return;
    }

    if (state.phase !== 'sliding') return;

    // Sweeping: fast side-to-side mouse wiggle in front of the player's stone
    // (holding S works too, for trackpads).
    input.sweepEnergy = Math.max(0, input.sweepEnergy - dt * 2.6);
    var sweeping = state.activeStone && state.activeStone.team === 'player' &&
      (input.sweepEnergy > 0.25 || input.sweepHeld) &&
      Phys.speedOf(state.activeStone) > 30;
    view.sweeping = !!sweeping;
    if (sweeping) {
      var s = state.activeStone;
      state.brushTrail.push({ x: s.x + 42, y: s.y + (Math.random() * 26 - 13), life: 1 });
      if (state.brushTrail.length > 90) state.brushTrail.shift();
      Puff.Audio.sweep();
    }

    var events = Phys.stepStones(state.stones, dt, sweeping, state.activeStone);
    events.forEach(function (e) {
      if (e.type === 'hit') {
        Puff.Audio.hit(e.power);
        spawnParticles(e.x, e.y, '#ffd166', Math.min(14, 4 + e.power / 26));
        if (e.power > 150) state.sealMood = 'happy';
      }
      if (e.type === 'out') spawnParticles(e.stone.x, e.stone.y, '#b49ae0', 7);
    });

    if (Phys.allStopped(state.stones)) {
      state.settleTimer += dt;
      if (state.settleTimer > 0.45) {
        state.settleTimer = 0;
        finishThrow();
      }
    } else {
      state.settleTimer = 0;
    }
  }

  function spawnParticles(x, y, color, count) {
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2, sp = 30 + Math.random() * 90;
      state.particles.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
        size: 4 + Math.random() * 6, color: color, life: 0.7 + Math.random() * 0.5
      });
    }
  }

  function updateSealMood() {
    var diff = state.scores.player - state.scores.ai;
    state.sealMood = diff > 0 ? 'happy' : (diff < 0 ? 'worried' : 'neutral');
  }

  /* ---------------- HUD / hints ---------------- */

  function setHint(text) { els.hint.textContent = text; }

  function syncHud() {
    els.end.textContent = 'End ' + state.end + ' / ' + C.totalEnds;
    els.score.innerHTML = 'Score&nbsp; <b class="pink">You ' + state.scores.player +
      '</b> — <b class="blue">' + state.scores.ai + ' AI</b>';
    els.hammer.textContent = state.phase === 'endSummary'
      ? 'Next Hammer: ' + C.teams[state.pendingHammer].name + ' 🔨'
      : 'Hammer: ' + C.teams[state.hammer].name + ' 🔨';
    var turnText = {
      menu: 'Welcome!', aiming: 'Your turn 🎯', aiThinking: 'AI thinking…',
      sliding: state.activeStone && state.activeStone.team === 'player' ? 'Sweep! 🧹' : 'Stone sliding…',
      endSummary: 'End scored', gameOver: 'Match over 🏆'
    }[state.phase] || '';
    els.turn.textContent = turnText;
    // remaining-stone dots for both teams
    var html = '';
    ['player', 'ai'].forEach(function (team) {
      for (var i = 0; i < C.stonesPerEnd; i++) {
        html += '<span class="dot ' + team + (i < state.thrown[team] ? ' spent' : '') + '"></span>';
      }
      if (team === 'player') html += '<span style="width:8px"></span>';
    });
    els.stones.innerHTML = html;
    els.curl.textContent = 'Curl: ' +
      (input.curl < 0 ? 'Left ↩' : input.curl > 0 ? 'Right ↪' : 'Straight') + ' (A / D)';
  }

  /* ---------------- input ---------------- */

  function canvasPos(evt) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (evt.clientX - rect.left) * C.width / rect.width,
      y: (evt.clientY - rect.top) * C.height / rect.height
    };
  }

  function aimVector() {
    if (!input.dragStart || !input.dragNow) return null;
    var dx = input.dragNow.x - input.dragStart.x;
    var dy = input.dragNow.y - input.dragStart.y;
    var drag = Math.hypot(dx, dy);
    if (drag < 14) return null;
    var power = Puff.clamp(drag / 340, 0, 1);
    var speed = C.minThrowSpeed + power * (C.maxThrowSpeed - C.minThrowSpeed);
    return { vx: dx / drag * speed, vy: dy / drag * speed, power: power, speed: speed };
  }

  canvas.addEventListener('pointerdown', function (evt) {
    Puff.Audio.unlock();
    var pos = canvasPos(evt);
    input.mouse = pos;
    if (state.phase === 'aiming') {
      input.dragging = true;
      input.dragStart = pos;
      input.dragNow = pos;
      canvas.setPointerCapture(evt.pointerId);
    }
  });

  canvas.addEventListener('pointermove', function (evt) {
    var pos = canvasPos(evt);
    var now = performance.now();
    // Sweep detection: quick horizontal reversals near the sliding stone.
    if (state.phase === 'sliding' && state.activeStone && state.activeStone.team === 'player') {
      var s = state.activeStone;
      var inFront = pos.x > s.x - 30 && pos.x < s.x + 190 && Math.abs(pos.y - s.y) < 130;
      if (inFront && input.lastMouseX !== null && now > input.lastMouseAt) {
        var vx = Math.abs(pos.x - input.lastMouseX) / Math.max(now - input.lastMouseAt, 1) * 1000;
        if (vx > 650) input.sweepEnergy = Math.min(1.4, input.sweepEnergy + vx / 2600);
      }
    }
    input.lastMouseX = pos.x;
    input.lastMouseAt = now;
    input.mouse = pos;

    if (input.dragging && state.phase === 'aiming') {
      input.dragNow = pos;
      var aim = aimVector();
      if (aim) {
        view.aimPoints = Phys.previewPath(C.hackX, C.centerY, aim.vx, aim.vy, input.curl, state.stones);
        els.powerFill.style.width = Math.round(aim.power * 100) + '%';
        setHint('Power ' + Math.round(aim.power * 100) + '% — release to throw, Esc to cancel.');
      } else {
        view.aimPoints = null;
        els.powerFill.style.width = '0%';
      }
    }
  });

  canvas.addEventListener('pointerup', function () {
    if (!input.dragging) return;
    input.dragging = false;
    if (state.phase !== 'aiming') return;
    var aim = aimVector();
    input.dragStart = input.dragNow = null;
    if (aim && aim.vx > 40) {
      throwActive(aim.vx, aim.vy, input.curl);
    } else {
      view.aimPoints = null;
      els.powerFill.style.width = '0%';
      setHint('Drag to the right to aim toward the house, then release.');
    }
  });

  canvas.addEventListener('wheel', function (evt) {
    if (state.phase !== 'aiming') return;
    evt.preventDefault();
    input.curl = Puff.clamp(input.curl + (evt.deltaY > 0 ? 1 : -1), -1, 1);
    syncHud();
  }, { passive: false });

  document.addEventListener('keydown', function (evt) {
    var key = evt.key.toLowerCase();
    if (key === 'm') toggleMute();
    else if (key === 'r') { Puff.Audio.unlock(); startMatch(); }
    else if (key === 'a' || key === 'arrowleft') { input.curl = Puff.clamp(input.curl - 1, -1, 1); syncHud(); }
    else if (key === 'd' || key === 'arrowright') { input.curl = Puff.clamp(input.curl + 1, -1, 1); syncHud(); }
    else if (key === 's') input.sweepHeld = true;
    else if (key === 'escape' && input.dragging) {
      input.dragging = false; input.dragStart = input.dragNow = null;
      view.aimPoints = null; els.powerFill.style.width = '0%';
    } else if (key === ' ' || key === 'enter') {
      evt.preventDefault();
      Puff.Audio.unlock();
      if (state.phase === 'menu') startMatch();
      else if (state.phase === 'endSummary' || state.phase === 'gameOver') nextStep();
    }
  });
  document.addEventListener('keyup', function (evt) {
    if (evt.key.toLowerCase() === 's') input.sweepHeld = false;
  });

  function toggleMute() {
    Puff.Audio.setMuted(!Puff.Audio.isMuted());
    els.muteBtn.textContent = Puff.Audio.isMuted() ? '🔇' : '🔊';
  }
  els.muteBtn.addEventListener('click', function () { Puff.Audio.unlock(); toggleMute(); });
  document.getElementById('btn-restart').addEventListener('click', function () {
    Puff.Audio.unlock(); Puff.Audio.click(); startMatch();
  });
  document.getElementById('btn-start').addEventListener('click', function () {
    Puff.Audio.unlock(); Puff.Audio.click(); startMatch();
  });
  els.nextBtn.addEventListener('click', nextStep);
  document.querySelectorAll('.difficulty-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.difficulty-btn').forEach(function (b) { b.classList.remove('selected'); });
      btn.classList.add('selected');
      state.difficulty = btn.dataset.difficulty;
      Puff.Audio.unlock(); Puff.Audio.click();
    });
  });

  /* ---------------- demo scenes for screenshots (real rendering, staged state) ---------------- */

  function placeStone(team, x, y, vx, vy, spin) {
    var s = Phys.makeStone(team, x, y);
    s.vx = vx || 0; s.vy = vy || 0; s.spin = spin || 0;
    state.stones.push(s);
    return s;
  }

  function setupDemo(mode) {
    state = freshState('pro');
    els.menu.classList.add('hidden');
    state.end = 2;
    state.scores = { player: 3, ai: 2 };
    state.hammer = 'player';
    state.pendingHammer = 'player';
    frozen = true;

    if (mode === 'cover' || mode === 'score') {
      placeStone('player', 1012, 382);
      placeStone('ai', 1078, 452);
      placeStone('player', 968, 448);
      placeStone('ai', 1108, 352);
      placeStone('player', 906, 330);   // guard
      placeStone('ai', 872, 470);
      state.thrown = { player: 3, ai: 3 };
      // a visible brush trail sweeping toward the house
      for (var i = 0; i < 16; i++) {
        state.brushTrail.push({ x: 700 + i * 13, y: 396 + Math.sin(i * 1.4) * 22, life: 0.35 + i / 22 });
      }
      state.sealMood = 'happy';
      if (mode === 'cover') {
        state.phase = 'aiming';
        state.currentTeam = 'player';
        var ready = placeStone('player', C.hackX, C.centerY);
        ready.ready = true;
        state.activeStone = ready;
        view.aimPoints = Phys.previewPath(C.hackX, C.centerY, 430, -26, 1, state.stones);
        els.powerFill.style.width = '62%';
        setHint('End 2 — you hold the Hammer. Drag to aim, release to throw!');
      } else {
        state.phase = 'endSummary';
        state.thrown = { player: 4, ai: 4 };
        state.pendingHammer = 'ai'; // player scored, so AI holds next end's hammer
        els.summaryTitle.textContent = 'End 2 complete';
        els.summaryBody.textContent = '🎉 You score 2 points — closest stone to the button wins the end. Next end, AI holds the Hammer 🔨.';
        els.summaryScore.textContent = 'Score — You 5 : 2 AI · End 2 / 4 · Next Hammer: AI';
        els.nextBtn.textContent = 'Next End 下一局';
        els.summary.classList.remove('hidden');
        state.scores = { player: 5, ai: 2 };
        state.sealMood = 'celebrate';
        setHint('End 2 scored. You take the points.');
      }
    } else if (mode === 'aim') {
      placeStone('ai', 1036, 410);
      placeStone('player', 962, 352);
      placeStone('ai', 908, 452);
      state.thrown = { player: 1, ai: 2 };
      state.phase = 'aiming';
      state.currentTeam = 'player';
      var readyAim = placeStone('player', C.hackX, C.centerY);
      readyAim.ready = true;
      state.activeStone = readyAim;
      input.curl = 1;
      view.aimPoints = Phys.previewPath(C.hackX, C.centerY, 468, -34, 1, state.stones);
      els.powerFill.style.width = '74%';
      setHint('Power 74% — dotted line previews the curl. Release to throw!');
    } else if (mode === 'sweep') {
      placeStone('ai', 1044, 372);
      placeStone('player', 986, 446);
      state.thrown = { player: 1, ai: 1 };
      state.phase = 'sliding';
      state.currentTeam = 'player';
      var sliding = placeStone('player', 648, 404, 300, -14, 1);
      state.activeStone = sliding;
      view.sweeping = true;
      for (var j = 0; j < 18; j++) {
        state.brushTrail.push({ x: 470 + j * 14, y: 404 + Math.sin(j * 1.5) * 24, life: 0.3 + j / 24 });
      }
      state.sealMood = 'happy';
      setHint('Wiggle the mouse fast in front of your stone to SWEEP! 🧹');
    }
    syncHud();
  }

  /* ---------------- automated self-test (?autotest=1) ---------------- */

  function runAutotest() {
    var results = [];
    function check(name, ok, detail) {
      results.push({ name: name, ok: !!ok, detail: detail || '' });
    }
    // 1. friction stops a draw near the house
    var probe = Phys.makeStone('player', C.hackX, C.centerY);
    probe.vx = Puff.AI.drawSpeed(C.house.x - C.hackX);
    for (var t = 0; t < 12 && Phys.speedOf(probe) > 0; t += 1 / 60) {
      Phys.stepStones([probe], 1 / 60, false, null);
    }
    check('draw stops near house', Math.abs(probe.x - C.house.x) < 60, 'x=' + Math.round(probe.x));

    // 2. sweeping stretches the same throw
    function glide(sweep) {
      var s = Phys.makeStone('player', C.hackX, C.centerY);
      s.vx = 380;
      for (var i = 0; i < 900 && Phys.speedOf(s) > 0; i++) {
        Phys.stepStones([s], 1 / 60, sweep, s);
      }
      return s.x;
    }
    check('sweeping extends glide', glide(true) > glide(false) + 120,
      'swept=' + Math.round(glide(true)) + ' plain=' + Math.round(glide(false)));

    // 3. collision transfers momentum (take-out)
    var shooter = Phys.makeStone('player', 900, C.centerY); shooter.vx = 300;
    var victim = Phys.makeStone('ai', 1000, C.centerY);
    for (var k = 0; k < 240; k++) Phys.stepStones([shooter, victim], 1 / 60, false, null);
    check('take-out moves victim', victim.x > 1060, 'victim x=' + Math.round(victim.x));

    // 4. scoring + hammer logic via a full simulated end
    startMatch();
    var guard = 0;
    while (state.phase !== 'endSummary' && state.phase !== 'gameOver' && guard++ < 40000) {
      if (state.phase === 'aiming') {
        var speed = Puff.AI.drawSpeed(C.house.x - C.hackX) * (0.97 + Math.random() * 0.05);
        throwActive(speed, (Math.random() - 0.5) * 26, Math.random() < 0.5 ? -1 : 1);
      }
      if (state.phase === 'aiThinking') state.aiTimer = 0;
      update(1 / 60);
    }
    check('full end completes', state.phase === 'endSummary' || state.phase === 'gameOver',
      'phase=' + state.phase + ' score=' + state.scores.player + ':' + state.scores.ai);
    check('all 8 stones thrown', state.thrown.player === 4 && state.thrown.ai === 4,
      JSON.stringify(state.thrown));
    check('hammer assigned for next end', state.pendingHammer === 'player' || state.pendingHammer === 'ai',
      'pendingHammer=' + state.pendingHammer);

    var passed = results.filter(function (r) { return r.ok; }).length;
    var box = document.getElementById('autotest-result');
    box.hidden = false;
    box.textContent = 'AUTOTEST ' + passed + '/' + results.length + ' ' + JSON.stringify(results);
    document.title = 'AUTOTEST ' + passed + '/' + results.length;
  }

  /* ---------------- boot + render loop ---------------- */

  var params = new URLSearchParams(location.search);
  if (demoMode) setupDemo(demoMode);
  else syncHud();
  if (params.get('autotest') === '1') runAutotest();

  var last = performance.now();
  function frame(now) {
    var dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!frozen) update(dt);
    Puff.Render.draw(ctx, state, view, now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Exposed for debugging and automated checks.
  window.PuffGame = {
    getState: function () { return state; },
    startMatch: startMatch,
    throwActive: throwActive,
    update: update
  };
})();
