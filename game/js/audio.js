// Puff Curling — tiny WebAudio synth: stone clicks, sweeping swishes, score chimes.
(function () {
  var ctx = null, master = null, muted = false, lastSweepAt = 0;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted || !ensure()) return;
    var t = ctx.currentTime;
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  function noise(dur, gain, filterFreq) {
    if (muted || !ensure()) return;
    var t = ctx.currentTime;
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource(); src.buffer = buffer;
    var filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = filterFreq || 1800; filter.Q.value = 0.8;
    var g = ctx.createGain(); g.gain.value = gain || 0.15;
    src.connect(filter); filter.connect(g); g.connect(master);
    src.start(t);
  }

  Puff.Audio = {
    unlock: function () { ensure(); },
    setMuted: function (m) { muted = m; },
    isMuted: function () { return muted; },
    throwStone: function () { noise(0.35, 0.10, 900); tone(320, 0.25, 'sine', 0.05, 520); },
    hit: function (power) {
      var g = Puff.clamp(power / 320, 0.05, 0.4);
      tone(2100, 0.09, 'triangle', g, 1400);
      noise(0.06, g * 0.7, 3200);
    },
    sweep: function () {
      var now = performance.now();
      if (now - lastSweepAt < 140) return;
      lastSweepAt = now;
      noise(0.16, 0.09, 2400);
    },
    score: function () { [660, 880, 1100].forEach(function (f, i) {
      setTimeout(function () { tone(f, 0.28, 'sine', 0.16); }, i * 110);
    }); },
    sad: function () { tone(392, 0.3, 'sine', 0.12, 330); },
    click: function () { tone(760, 0.07, 'sine', 0.1); }
  };
})();
