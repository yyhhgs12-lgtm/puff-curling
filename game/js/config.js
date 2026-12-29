// Puff Curling — shared constants and board geometry.
// The sheet runs left (hack) to right (house) on a 1280x720 canvas.
window.Puff = window.Puff || {};

Puff.Config = {
  width: 1280,
  height: 720,

  // Ice sheet bounds (top-down view).
  sheet: { left: 64, right: 1216, top: 146, bottom: 646 },
  centerY: 396,

  // House (target rings) and key lines.
  house: { x: 1022, y: 396, outer: 118, middle: 78, inner: 38, button: 13 },
  hackX: 176,          // delivery position
  hogLineX: 796,       // a stone must fully cross this line to stay in play
  backLineX: 1164,     // a stone fully past this line is removed
  teeLineX: 1022,

  stoneRadius: 19,
  stonesPerEnd: 4,
  totalEnds: 4,

  // Physics tuning (pixels / seconds).
  friction: 92,        // ice deceleration
  sweepFrictionScale: 0.42, // sweeping melts friction -> much longer glide
  curlAccel: 7.5,      // lateral bend from spin
  restitution: 0.93,   // stone-on-stone bounciness (take-outs stay lively)
  stopSpeed: 5,

  minThrowSpeed: 150,
  maxThrowSpeed: 640,

  teams: {
    player: { name: 'You', label: 'Pink', main: '#ff8fb5', deep: '#e45d93', soft: '#ffd9e7' },
    ai:     { name: 'AI',  label: 'Blue', main: '#7db3f2', deep: '#4a7fd4', soft: '#d7e9ff' }
  },

  difficulty: {
    rookie: { label: 'Rookie', angleError: 0.050, powerError: 0.075, takeoutChance: 0.25 },
    pro:    { label: 'Pro',    angleError: 0.022, powerError: 0.038, takeoutChance: 0.65 },
    master: { label: 'Master', angleError: 0.009, powerError: 0.016, takeoutChance: 0.92 }
  }
};

Puff.otherTeam = function (team) { return team === 'player' ? 'ai' : 'player'; };
Puff.clamp = function (v, lo, hi) { return Math.max(lo, Math.min(hi, v)); };
Puff.dist = function (ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); };
