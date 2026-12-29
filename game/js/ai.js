// Puff Curling — AI opponent: draws to the button or takes out player stones.
(function () {
  var C = Puff.Config, Phys = Puff.Physics;

  function gauss() { // roughly normal random in [-1, 1]
    return (Math.random() + Math.random() + Math.random()) / 1.5 - 1;
  }

  // Speed needed to glide `distance` and stop, given ice friction.
  function drawSpeed(distance) { return Math.sqrt(2 * C.friction * Math.max(distance, 1)); }
  // Speed needed to arrive still carrying `arrival` speed (for take-outs).
  function hitSpeed(distance, arrival) {
    return Math.sqrt(arrival * arrival + 2 * C.friction * Math.max(distance, 1));
  }

  // Choose a shot for the AI. Returns { vx, vy, spin, intent }.
  function chooseShot(state) {
    var diff = C.difficulty[state.difficulty];
    var from = { x: C.hackX, y: C.centerY };
    var playerStones = state.stones.filter(function (s) {
      return s.team === 'player' && Phys.inHouse(s);
    }).sort(function (a, b) { return Phys.houseDistance(a) - Phys.houseDistance(b); });

    var target, speed, intent;
    var wantTakeout = playerStones.length > 0 && Math.random() < diff.takeoutChance;

    if (wantTakeout) {
      // Strike the player's best stone slightly off-centre to roll toward the button.
      var victim = playerStones[0];
      target = { x: victim.x - 6, y: victim.y + (victim.y > C.house.y ? -8 : 8) };
      speed = hitSpeed(Puff.dist(from.x, from.y, target.x, target.y), 215);
      intent = 'takeout';
    } else {
      // Draw: aim at the button, or tuck behind an existing AI stone as a guard.
      var aiBest = state.stones.filter(function (s) {
        return s.team === 'ai' && Phys.inHouse(s);
      }).sort(function (a, b) { return Phys.houseDistance(a) - Phys.houseDistance(b); })[0];
      if (aiBest && Phys.houseDistance(aiBest) < 46 && state.difficulty !== 'rookie') {
        target = { x: C.house.x - 88, y: C.centerY + (Math.random() < 0.5 ? -34 : 34) }; // guard
        intent = 'guard';
      } else {
        target = { x: C.house.x + gauss() * 16, y: C.house.y + gauss() * 22 };
        intent = 'draw';
      }
      speed = drawSpeed(Puff.dist(from.x, from.y, target.x, target.y)) * 1.015;
    }

    var spin = Math.random() < 0.5 ? -1 : 1;
    // Compensate for curl: aim a little to the opposite side of the bend.
    var angle = Math.atan2(target.y - from.y, target.x - from.x) - spin * 0.045;
    angle += gauss() * diff.angleError;
    speed *= 1 + gauss() * diff.powerError;
    speed = Puff.clamp(speed, C.minThrowSpeed, C.maxThrowSpeed);

    return {
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      spin: spin,
      intent: intent
    };
  }

  Puff.AI = { chooseShot: chooseShot, drawSpeed: drawSpeed, hitSpeed: hitSpeed };
})();
