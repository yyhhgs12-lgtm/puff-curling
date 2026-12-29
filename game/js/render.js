// Puff Curling — all canvas art: macaron ice sheet, mochi stones, seal referee.
// Everything is drawn in code; the game ships zero image assets.
(function () {
  var C = Puff.Config;

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function star(ctx, x, y, r, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (var i = 0; i < 8; i++) {
      var ang = (i / 8) * Math.PI * 2;
      var rad = i % 2 === 0 ? r : r * 0.38;
      var px = x + Math.cos(ang) * rad, py = y + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawBackground(ctx, time) {
    var g = ctx.createLinearGradient(0, 0, C.width, C.height);
    g.addColorStop(0, '#ffe3f1');
    g.addColorStop(0.55, '#d9ecff');
    g.addColorStop(1, '#d8fff3');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, C.width, C.height);
    // drifting pastel bubbles
    for (var i = 0; i < 26; i++) {
      var bx = (i * 173 + 60) % C.width;
      var by = (i * 97 + Math.sin(time / 1600 + i) * 10 + 40) % C.height;
      ctx.beginPath();
      ctx.arc(bx, by, 7 + (i % 4) * 5, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.35)' : 'rgba(255,183,213,0.30)';
      ctx.fill();
    }
  }

  function drawSheet(ctx) {
    var s = C.sheet;
    // soft shadow + mint ice slab
    ctx.save();
    ctx.shadowColor = 'rgba(110,90,170,0.35)';
    ctx.shadowBlur = 26; ctx.shadowOffsetY = 10;
    roundRect(ctx, s.left, s.top, s.right - s.left, s.bottom - s.top, 34);
    var ice = ctx.createLinearGradient(s.left, s.top, s.right, s.bottom);
    ice.addColorStop(0, '#eafff6');
    ice.addColorStop(0.5, '#d9f7ec');
    ice.addColorStop(1, '#e3f2ff');
    ctx.fillStyle = ice;
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRect(ctx, s.left, s.top, s.right - s.left, s.bottom - s.top, 34);
    ctx.clip();
    // star-pattern watermark on the ice
    for (var x = s.left + 46; x < s.right; x += 92) {
      for (var y = s.top + 40; y < s.bottom; y += 84) {
        star(ctx, x + ((y / 84) % 2) * 40, y, 9, '#ffffff', 0.5);
      }
    }
    // centre line
    ctx.strokeStyle = 'rgba(140,180,220,0.55)';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 12]);
    ctx.beginPath(); ctx.moveTo(s.left, C.centerY); ctx.lineTo(s.right, C.centerY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // house rings (the target) — pink / white / blue / button
    var rings = [
      [C.house.outer, '#8fc3f5'], [C.house.middle, '#ffffff'],
      [C.house.inner, '#ffb3cd'], [C.house.button, '#ffffff']
    ];
    rings.forEach(function (ring) {
      ctx.beginPath();
      ctx.arc(C.house.x, C.house.y, ring[0], 0, Math.PI * 2);
      ctx.fillStyle = ring[1]; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3; ctx.stroke();
    });
    ctx.beginPath();
    ctx.arc(C.house.x, C.house.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#e45d93'; ctx.fill();

    // lines: hog, tee, back + labels judges can read at a glance
    function vline(x, color, label, labelY) {
      ctx.strokeStyle = color; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x, s.top + 8); ctx.lineTo(x, s.bottom - 8); ctx.stroke();
      ctx.font = '800 15px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.strokeText(label, x, labelY);
      ctx.fillStyle = color;
      ctx.fillText(label, x, labelY);
    }
    vline(C.hogLineX, '#f2a65a', 'HOG LINE', s.top + 30);
    vline(C.teeLineX, 'rgba(140,170,220,0.8)', 'HOUSE', s.top + 30);
    vline(C.backLineX, '#b49ae0', 'BACK', s.top + 30);

    // hack (delivery foothold)
    ctx.fillStyle = '#b49ae0';
    roundRect(ctx, C.hackX - 26, C.centerY - 7, 34, 14, 7); ctx.fill();
    ctx.font = '800 14px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HACK', C.hackX - 8, C.centerY + 42);

    // sheet border
    roundRect(ctx, s.left, s.top, s.right - s.left, s.bottom - s.top, 34);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 5; ctx.stroke();
  }

  function drawBrushTrail(ctx, trail) {
    trail.forEach(function (p) {
      var a = Puff.clamp(p.life, 0, 1);
      ctx.save();
      ctx.globalAlpha = a * 0.95;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x - 16, p.y); ctx.lineTo(p.x + 16, p.y); ctx.stroke();
      ctx.restore();
      star(ctx, p.x + 20, p.y - 12, 7.5, '#ffb703', a);
    });
  }

  // A round mochi-like stone: strawberry daifuku (pink) vs blueberry mochi (blue),
  // handle drawn as two little ears with an arc between them.
  function drawStone(ctx, s, isActive, time) {
    var team = C.teams[s.team];
    var r = s.radius;
    var bob = isActive ? Math.sin(time / 240) * 1.6 : 0;
    ctx.save();
    ctx.translate(s.x, s.y + bob);
    // shadow
    ctx.beginPath(); ctx.ellipse(3, r * 0.82, r * 0.95, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(90,110,160,0.25)'; ctx.fill();
    if (isActive) { // pulsing ready ring
      ctx.beginPath(); ctx.arc(0, 0, r + 8 + Math.sin(time / 200) * 2.5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,209,102,0.95)'; ctx.lineWidth = 4; ctx.stroke();
    }
    // body
    var body = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.2, 0, 0, r * 1.15);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.45, team.soft);
    body.addColorStop(1, team.main);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = body; ctx.fill();
    ctx.strokeStyle = team.deep; ctx.lineWidth = 3; ctx.stroke();
    // team stripe
    ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0.25 * Math.PI, 0.75 * Math.PI);
    ctx.strokeStyle = team.deep; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke();
    // handle ears
    ctx.fillStyle = team.deep;
    ctx.beginPath(); ctx.arc(-r * 0.42, -r * 0.62, r * 0.24, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.42, -r * 0.62, r * 0.24, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -r * 0.42, r * 0.46, Math.PI * 1.08, Math.PI * 1.92);
    ctx.strokeStyle = team.deep; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.stroke();
    // face
    ctx.fillStyle = '#5a4a72';
    ctx.beginPath(); ctx.arc(-r * 0.34, r * 0.05, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.34, r * 0.05, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, r * 0.18, r * 0.2, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.strokeStyle = '#5a4a72'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = 'rgba(255,140,175,0.65)';
    ctx.beginPath(); ctx.ellipse(-r * 0.58, r * 0.28, r * 0.2, r * 0.12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.58, r * 0.28, r * 0.2, r * 0.12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawAimPreview(ctx, points) {
    if (!points || points.length < 2) return;
    points.forEach(function (p, i) {
      if (p.end) {
        ctx.beginPath(); ctx.arc(p.x, p.y, C.stoneRadius, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(228,93,147,0.85)'; ctx.lineWidth = 3;
        ctx.setLineDash([6, 6]); ctx.stroke(); ctx.setLineDash([]);
        return;
      }
      ctx.beginPath(); ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(228,93,147,0.75)'; ctx.fill();
    });
  }

  function drawBroom(ctx, x, y, angle, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.sin(time / 45) * 0.35);
    ctx.strokeStyle = '#c98d5e'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-34, -52); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    roundRect(ctx, -17, -4, 34, 15, 7); ctx.fill();
    ctx.strokeStyle = '#f2a65a'; ctx.lineWidth = 2.5;
    for (var i = -12; i <= 12; i += 6) {
      ctx.beginPath(); ctx.moveTo(i, 10); ctx.lineTo(i, 17); ctx.stroke();
    }
    ctx.restore();
  }

  // Chubby seal referee in the corner; expression follows the match mood.
  function drawSeal(ctx, mood, time) {
    var x = 128, y = 582 + Math.sin(time / 500) * 2.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath(); ctx.ellipse(0, 26, 44, 12, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(90,110,160,0.22)'; ctx.fill();
    // tail flippers
    ctx.fillStyle = '#c9d6ea';
    ctx.beginPath(); ctx.ellipse(-40, 16, 17, 9, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(40, 16, 17, 9, 0.6, 0, Math.PI * 2); ctx.fill();
    // body + belly
    var body = ctx.createRadialGradient(-12, -18, 8, 0, 0, 58);
    body.addColorStop(0, '#ffffff'); body.addColorStop(1, '#dbe7f7');
    ctx.beginPath(); ctx.ellipse(0, 0, 42, 38, 0, 0, Math.PI * 2);
    ctx.fillStyle = body; ctx.fill();
    ctx.strokeStyle = '#a9bedd'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 13, 24, 19, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff'; ctx.fill();
    // side flippers (clap when celebrating)
    var flap = mood === 'celebrate' ? Math.sin(time / 90) * 0.7 : 0.15;
    ctx.fillStyle = '#c9d6ea';
    ctx.save(); ctx.translate(-38, 2); ctx.rotate(-0.7 - flap);
    ctx.beginPath(); ctx.ellipse(-10, 0, 15, 7.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.save(); ctx.translate(38, 2); ctx.rotate(0.7 + flap);
    ctx.beginPath(); ctx.ellipse(10, 0, 15, 7.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    // face by mood
    ctx.fillStyle = '#5a4a72'; ctx.strokeStyle = '#5a4a72'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    if (mood === 'celebrate' || mood === 'happy') {
      ctx.beginPath(); ctx.arc(-14, -12, 6, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.beginPath(); ctx.arc(14, -12, 6, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -2, 7, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    } else if (mood === 'worried') {
      ctx.beginPath(); ctx.arc(-14, -13, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(14, -13, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, 6, 5, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-20, -24); ctx.lineTo(-8, -19); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(20, -24); ctx.lineTo(8, -19); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(-14, -13, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(14, -13, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -4, 5.5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    }
    // nose, whiskers, blush
    ctx.fillStyle = '#ff8fb5';
    ctx.beginPath(); ctx.ellipse(0, -7, 4.6, 3.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(120,130,160,0.7)'; ctx.lineWidth = 1.6;
    [-1, 1].forEach(function (side) {
      for (var i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(side * 10, -6 + i * 4);
        ctx.lineTo(side * 30, -9 + i * 5);
        ctx.stroke();
      }
    });
    ctx.fillStyle = 'rgba(255,140,175,0.55)';
    ctx.beginPath(); ctx.ellipse(-24, -3, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(24, -3, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
    // referee whistle + label
    ctx.fillStyle = '#ffd166';
    roundRect(ctx, -7, 16, 14, 8, 4); ctx.fill();
    ctx.font = '800 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8a6fb8';
    ctx.fillText('SEAL REFEREE', 0, 52);
    ctx.restore();
  }

  function drawParticles(ctx, particles) {
    particles.forEach(function (p) {
      star(ctx, p.x, p.y, p.size, p.color, Puff.clamp(p.life, 0, 1));
    });
  }

  // Full frame. `view` carries transient input visuals from main.js.
  function draw(ctx, state, view, time) {
    drawBackground(ctx, time);
    drawSheet(ctx);
    drawBrushTrail(ctx, state.brushTrail);
    if (view.aimPoints) drawAimPreview(ctx, view.aimPoints);
    state.stones.forEach(function (s) {
      if (!s.out) drawStone(ctx, s, s === state.activeStone && state.phase === 'aiming', time);
    });
    if (view.sweeping && state.activeStone) {
      var s = state.activeStone;
      drawBroom(ctx, s.x + 44, s.y - 6, 0.2, time);
      ctx.font = '900 22px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e45d93';
      ctx.fillText('SWEEP! 🧹', s.x + 40, s.y - 58);
    }
    drawParticles(ctx, state.particles);
    drawSeal(ctx, state.sealMood, time);
  }

  Puff.Render = { draw: draw, roundRect: roundRect, star: star };
})();
