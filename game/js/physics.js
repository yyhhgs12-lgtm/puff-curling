// Puff Curling — stone physics: friction, curl, collisions, rules cleanup, scoring.
(function () {
  var C = Puff.Config;

  function makeStone(team, x, y) {
    return {
      team: team, x: x, y: y, vx: 0, vy: 0, spin: 0,
      radius: C.stoneRadius, out: false, ready: false,
      seed: Math.random() * Math.PI * 2
    };
  }

  function speedOf(s) { return Math.hypot(s.vx, s.vy); }

  // Advance every moving stone by dt seconds. `sweeping` lowers friction for
  // the player's sliding stone. Returns collision events for sound/particles.
  function stepStones(stones, dt, sweeping, sweptStone) {
    var events = [];
    var i, s, speed;

    for (i = 0; i < stones.length; i++) {
      s = stones[i];
      if (s.out || s.ready) continue;
      speed = speedOf(s);
      if (speed <= 0) continue;

      // Curl: spin bends the path sideways, stronger as the stone slows.
      if (s.spin !== 0 && speed > 12) {
        var curlScale = Puff.clamp(260 / Math.max(speed, 90), 0.55, 1.6);
        var bend = s.spin * C.curlAccel * curlScale * (sweeping && s === sweptStone ? 0.35 : 1);
        s.vx += (-s.vy / speed) * bend * dt;
        s.vy += (s.vx / speed) * bend * dt;
      }

      // Ice friction opposes motion.
      var friction = C.friction * (sweeping && s === sweptStone ? C.sweepFrictionScale : 1);
      var newSpeed = Math.max(0, speed - friction * dt);
      if (newSpeed < C.stopSpeed) newSpeed = 0;
      if (speed > 0) { s.vx *= newSpeed / speed; s.vy *= newSpeed / speed; }

      s.x += s.vx * dt;
      s.y += s.vy * dt;

      // Out of bounds: side lines and back line remove the stone.
      if (s.y - s.radius < C.sheet.top - 6 || s.y + s.radius > C.sheet.bottom + 6 ||
          s.x - s.radius > C.backLineX || s.x + s.radius < C.sheet.left) {
        s.out = true; s.vx = 0; s.vy = 0;
        events.push({ type: 'out', stone: s });
      }
    }

    // Elastic stone-on-stone collisions (equal mass).
    for (i = 0; i < stones.length; i++) {
      for (var j = i + 1; j < stones.length; j++) {
        var a = stones[i], b = stones[j];
        if (a.out || b.out || a.ready || b.ready) continue;
        var dx = b.x - a.x, dy = b.y - a.y;
        var d = Math.hypot(dx, dy), minD = a.radius + b.radius;
        if (d === 0 || d >= minD) continue;
        var nx = dx / d, ny = dy / d;
        var overlap = (minD - d) / 2;
        a.x -= nx * overlap; a.y -= ny * overlap;
        b.x += nx * overlap; b.y += ny * overlap;
        var rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          var impulse = -(1 + C.restitution) * rel / 2;
          a.vx -= impulse * nx; a.vy -= impulse * ny;
          b.vx += impulse * nx; b.vy += impulse * ny;
          a.spin *= 0.4; b.spin = a.spin;
          events.push({ type: 'hit', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: Math.abs(rel) });
        }
      }
    }
    return events;
  }

  function allStopped(stones) {
    return stones.every(function (s) { return s.out || s.ready || speedOf(s) === 0; });
  }

  // Hog-line rule: a delivered stone that stops short of the hog line is removed.
  function applyHogRule(stones) {
    var removed = [];
    stones.forEach(function (s) {
      if (!s.out && !s.ready && s.x + s.radius < C.hogLineX) {
        s.out = true; removed.push(s);
      }
    });
    return removed;
  }

  function houseDistance(s) { return Puff.dist(s.x, s.y, C.house.x, C.house.y); }
  function inHouse(s) { return !s.out && houseDistance(s) <= C.house.outer + s.radius; }

  // End scoring: the team owning the closest stone scores one point for each
  // of its stones nearer the button than the opponent's best stone.
  function scoreEnd(stones) {
    var live = stones.filter(inHouse);
    if (!live.length) return { team: null, points: 0, best: null };
    live.sort(function (a, b) { return houseDistance(a) - houseDistance(b); });
    var winner = live[0].team;
    var opponentBest = Infinity;
    live.forEach(function (s) {
      if (s.team !== winner) opponentBest = Math.min(opponentBest, houseDistance(s));
    });
    var points = live.filter(function (s) {
      return s.team === winner && houseDistance(s) < opponentBest;
    }).length;
    return { team: winner, points: points, best: live[0] };
  }

  // Simulate a throw for the dotted aim preview (no collisions, stops at first contact).
  function previewPath(x, y, vx, vy, spin, stones) {
    var ghost = makeStone('player', x, y);
    ghost.vx = vx; ghost.vy = vy; ghost.spin = spin;
    var points = [];
    var dt = 1 / 30;
    for (var t = 0; t < 8; t += dt) {
      stepStones([ghost], dt, false, null);
      if (t % (dt * 3) < dt) points.push({ x: ghost.x, y: ghost.y });
      var hit = stones.some(function (s) {
        return !s.out && !s.ready && Puff.dist(ghost.x, ghost.y, s.x, s.y) < ghost.radius + s.radius;
      });
      if (hit || ghost.out || speedOf(ghost) === 0) break;
    }
    points.push({ x: ghost.x, y: ghost.y, end: true });
    return points;
  }

  Puff.Physics = {
    makeStone: makeStone, speedOf: speedOf, stepStones: stepStones,
    allStopped: allStopped, applyHogRule: applyHogRule,
    houseDistance: houseDistance, inHouse: inHouse,
    scoreEnd: scoreEnd, previewPath: previewPath
  };
})();
