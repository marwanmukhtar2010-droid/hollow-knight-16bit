/* ===== 20-audio: مُركّب صوتي وموسيقى أصلية عبر WebAudio (بدون ملفات صوتية) ===== */
(function () {
  "use strict";
  const HK = window.HK, U = HK.U;

  /* ---------- أدوات تأليف الألحان (بيانات Tracker) ---------- */
  const S = 16; // عدد الخطوات في كل مازورة (16th notes)
  const ev = (bar, beat, note, beats, vel = 0.85) => [bar * S + Math.round(beat * 4), note, Math.max(1, Math.round(beats * 4)), vel];
  const padBar = (bar, tones, dur = 15.5, vel = 0.85) => tones.map((m, i) => [bar * S, m, dur, vel - i * 0.04]);
  const bassBar = (bar, root, pat) => pat.map((p) => [bar * S + p[0], root + p[1], p[2], p[3]]);
  const arpBar = (bar, tones, octave, pattern, vel = 0.55) => {
    const out = [];
    for (let s = 0; s < 16; s++) {
      const p = pattern[s % pattern.length];
      if (p === null) continue;
      const note = tones[p % tones.length] + octave;
      out.push([bar * S + s, note, 0.85, vel * (s % 4 === 0 ? 1 : s % 2 === 0 ? 0.82 : 0.68)]);
    }
    return out;
  };
  const percBar = (bar, step, vel = 0.5) => [[bar * S + step, 60, 1, vel]];
  const flat = (arrs) => [].concat(...arrs);

  function buildCavern() {
    const prog = [
      { root: 38, tones: [50, 57, 65] }, // Dm
      { root: 46, tones: [46, 53, 62] }, // Bb
      { root: 41, tones: [53, 57, 60] }, // F
      { root: 48, tones: [48, 55, 64] }, // C
      { root: 38, tones: [50, 57, 65] }, // Dm
      { root: 46, tones: [46, 53, 62] }, // Bb
      { root: 43, tones: [55, 58, 62] }, // Gm
      { root: 45, tones: [52, 57, 61, 64] }, // A
    ];
    const bassPat = [[0, 0, 4.5, 0.9], [6, 0, 2, 0.55], [8, 0, 3, 0.8], [12, 7, 3, 0.62], [14.5, 0, 1.5, 0.5]];
    const arpPat = [0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, null];
    const pads = flat(prog.map((c, b) => padBar(b, c.tones)));
    const bass = flat(prog.map((c, b) => bassBar(b, c.root, bassPat)));
    const arp = flat(prog.map((c, b) => arpBar(b, c.tones, 12, arpPat, 0.5)));
    const bells = flat(prog.map((c, b) => [[b * S, c.tones[c.tones.length - 1] + 12, 6, 0.5]]));
    const lead = [
      ev(0, 0, 69, 1.5), ev(0, 1.5, 74, 0.5), ev(0, 2, 72, 1), ev(0, 3, 69, 1),
      ev(1, 0, 70, 1.5), ev(1, 1.5, 69, 0.5), ev(1, 2, 65, 2),
      ev(2, 0, 65, 1), ev(2, 1, 67, 1), ev(2, 2, 69, 1.5), ev(2, 3.5, 72, 0.5),
      ev(3, 0, 64, 1), ev(3, 1, 67, 1), ev(3, 2, 72, 2),
      ev(4, 0, 74, 1.5), ev(4, 1.5, 76, 0.5), ev(4, 2, 77, 1), ev(4, 3, 76, 1),
      ev(5, 0, 74, 1.5), ev(5, 1.5, 72, 0.5), ev(5, 2, 70, 1), ev(5, 3, 69, 1),
      ev(6, 0, 67, 1), ev(6, 1, 70, 1), ev(6, 2, 74, 1), ev(6, 3, 72, 1),
      ev(7, 0, 73, 1.5), ev(7, 1.5, 76, 0.5), ev(7, 2, 69, 2),
    ];
    const kick = flat([0, 1, 2, 3, 4, 5, 6, 7].map((b) => [...percBar(b, 0, 0.55), ...percBar(b, 8, 0.4)]));
    const hat = flat([0, 1, 2, 3, 4, 5, 6, 7].map((b) => [...percBar(b, 2, 0.4), ...percBar(b, 6, 0.32), ...percBar(b, 10, 0.42), ...percBar(b, 14, 0.34)]));
    return {
      bpm: 84, stepsPerBeat: 4, totalSteps: 8 * S,
      layers: [
        { inst: "pad", gain: 0.27, notes: pads },
        { inst: "bass", gain: 0.3, notes: bass },
        { inst: "pluck", gain: 0.27, notes: arp },
        { inst: "bell", gain: 0.2, notes: bells },
        { inst: "flute", gain: 0.31, notes: lead },
        { inst: "kick", gain: 0.55, notes: kick },
        { inst: "hat", gain: 0.75, notes: hat },
      ],
    };
  }

  function buildMenu() {
    const prog = [
      { root: 45, tones: [57, 60, 64] }, // Am
      { root: 41, tones: [53, 57, 60] }, // F
      { root: 48, tones: [55, 60, 64] }, // C
      { root: 43, tones: [55, 59, 62] }, // G
      { root: 45, tones: [57, 60, 64] }, // Am
      { root: 41, tones: [53, 57, 60] }, // F
      { root: 38, tones: [53, 57, 62] }, // Dm
      { root: 40, tones: [52, 56, 59] }, // E
    ];
    const pads = flat(prog.map((c, b) => padBar(b, c.tones, 15.5, 0.8)));
    const bass = flat(prog.map((c, b) => [[b * S, c.root, 7, 0.55], [b * S + 8, c.root, 6, 0.42]]));
    const arpPat = [0, null, 1, null, 2, null, 1, null, 0, null, 1, null, 2, null, 1, null];
    const arp = flat(prog.map((c, b) => arpBar(b, c.tones, 12, arpPat, 0.36)));
    const lead = [
      ev(0, 0, 69, 2), ev(0, 2, 72, 1), ev(0, 3, 71, 1),
      ev(1, 0, 69, 3), ev(1, 3, 65, 1),
      ev(2, 0, 67, 2), ev(2, 2, 64, 2),
      ev(3, 0, 62, 3), ev(3, 3, 67, 1),
      ev(4, 0, 69, 2), ev(4, 2, 76, 1), ev(4, 3, 74, 1),
      ev(5, 0, 72, 2), ev(5, 2, 69, 2),
      ev(6, 0, 65, 1), ev(6, 1, 69, 1), ev(6, 2, 74, 2),
      ev(7, 0, 71, 1.5), ev(7, 1.5, 68, 0.5), ev(7, 2, 64, 2),
    ];
    return {
      bpm: 60, stepsPerBeat: 4, totalSteps: 8 * S,
      layers: [
        { inst: "pad", gain: 0.3, notes: pads },
        { inst: "bass", gain: 0.26, notes: bass },
        { inst: "pluck", gain: 0.24, notes: arp },
        { inst: "bell", gain: 0.3, notes: lead },
      ],
    };
  }

  function buildGrove() {
    const prog = [
      { root: 38, tones: [57, 62, 66] }, // D
      { root: 47, tones: [54, 59, 62] }, // Bm
      { root: 43, tones: [55, 59, 62] }, // G
      { root: 45, tones: [57, 61, 64] }, // A
      { root: 38, tones: [57, 62, 66] }, // D
      { root: 47, tones: [54, 59, 62] }, // Bm
      { root: 40, tones: [55, 59, 64] }, // Em
      { root: 45, tones: [57, 61, 64] }, // A
    ];
    const bassPat = [[0, 0, 2.5, 0.9], [4, 0, 1.5, 0.6], [6, 7, 1.5, 0.6], [8, 0, 2.5, 0.85], [12, 7, 1.5, 0.62], [14, 12, 1.5, 0.55]];
    const pads = flat(prog.map((c, b) => padBar(b, c.tones, 15.5, 0.68)));
    const bass = flat(prog.map((c, b) => bassBar(b, c.root, bassPat)));
    const arpPat = [0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 2, 1, 2];
    const arp = flat(prog.map((c, b) => arpBar(b, c.tones, 12, arpPat, 0.46)));
    const lead = [
      ev(0, 0, 78, 1.5), ev(0, 1.5, 76, 0.5), ev(0, 2, 74, 1), ev(0, 3, 69, 1),
      ev(1, 0, 71, 1.5), ev(1, 1.5, 74, 0.5), ev(1, 2, 78, 2),
      ev(2, 0, 79, 1), ev(2, 1, 78, 1), ev(2, 2, 74, 1.5), ev(2, 3.5, 71, 0.5),
      ev(3, 0, 73, 1.5), ev(3, 1.5, 76, 0.5), ev(3, 2, 69, 2),
      ev(4, 0, 69, 1), ev(4, 1, 74, 1), ev(4, 2, 78, 1), ev(4, 3, 76, 1),
      ev(5, 0, 74, 1.5), ev(5, 1.5, 78, 0.5), ev(5, 2, 83, 2),
      ev(6, 0, 79, 1), ev(6, 1, 76, 1), ev(6, 2, 71, 1), ev(6, 3, 74, 1),
      ev(7, 0, 76, 1.5), ev(7, 1.5, 73, 0.5), ev(7, 2, 69, 2),
    ];
    const kick = flat([0, 1, 2, 3, 4, 5, 6, 7].map((b) => [...percBar(b, 0, 0.5), ...percBar(b, 8, 0.38)]));
    const hat = flat([0, 1, 2, 3, 4, 5, 6, 7].map((b) => [...percBar(b, 2, 0.34), ...percBar(b, 6, 0.28), ...percBar(b, 10, 0.36), ...percBar(b, 14, 0.3)]));
    return {
      bpm: 92, stepsPerBeat: 4, totalSteps: 8 * S,
      layers: [
        { inst: "pad", gain: 0.22, notes: pads },
        { inst: "bass", gain: 0.3, notes: bass },
        { inst: "pluck", gain: 0.26, notes: arp },
        { inst: "flute", gain: 0.31, notes: lead },
        { inst: "kick", gain: 0.5, notes: kick },
        { inst: "hat", gain: 0.7, notes: hat },
      ],
    };
  }

  // مُنشئ مقطوعات عام (للمناطق الجديدة)
  function genericTrack(prog, bpm, arpPat, lead, bassPat, perc) {
    const pads = flat(prog.map((c, b) => padBar(b, c.tones, 15.5, 0.72)));
    const bass = flat(prog.map((c, b) => bassBar(b, c.root, bassPat)));
    const arp = flat(prog.map((c, b) => arpBar(b, c.tones, 12, arpPat, 0.42)));
    const layers = [
      { inst: "pad", gain: 0.24, notes: pads },
      { inst: "bass", gain: 0.28, notes: bass },
      { inst: "pluck", gain: 0.26, notes: arp },
      { inst: "flute", gain: 0.3, notes: lead },
    ];
    if (perc) {
      const kick = flat(prog.map((c, b) => [...percBar(b, 0, 0.5), ...percBar(b, 8, 0.38)]));
      const hat = flat(prog.map((c, b) => [...percBar(b, 2, 0.34), ...percBar(b, 6, 0.28), ...percBar(b, 10, 0.36), ...percBar(b, 14, 0.3)]));
      const snr = flat(prog.map((c, b) => percBar(b, 4, 0.4)));
      layers.push({ inst: "kick", gain: 0.5, notes: kick }, { inst: "hat", gain: 0.7, notes: hat }, { inst: "snare", gain: 0.5, notes: snr });
    }
    return { bpm, stepsPerBeat: 4, totalSteps: prog.length * S, layers };
  }

  function buildTown() {
    const prog = [
      { root: 41, tones: [53, 57, 60] }, { root: 45, tones: [57, 60, 64] },
      { root: 43, tones: [55, 59, 62] }, { root: 38, tones: [50, 54, 57] },
      { root: 41, tones: [53, 57, 60] }, { root: 45, tones: [57, 60, 64] },
      { root: 46, tones: [53, 58, 62] }, { root: 40, tones: [52, 56, 59] },
    ];
    const lead = [
      ev(0, 0, 69, 2), ev(0, 2, 72, 1), ev(0, 3, 74, 1),
      ev(1, 0, 76, 1.5), ev(1, 2, 74, 1), ev(1, 3, 72, 1.5),
      ev(2, 0, 71, 2), ev(2, 2, 74, 1), ev(2, 3, 71, 1),
      ev(3, 0, 69, 3), ev(3, 3, 66, 1),
      ev(4, 0, 69, 2), ev(4, 2, 72, 1), ev(4, 3, 74, 1),
      ev(5, 0, 79, 1.5), ev(5, 2, 76, 1), ev(5, 3, 74, 1.5),
      ev(6, 0, 74, 2), ev(6, 2, 70, 1), ev(6, 3, 74, 1),
      ev(7, 0, 73, 2.5), ev(7, 3, 71, 1.5),
    ];
    return genericTrack(prog, 72, [0, null, 1, null, 2, null, 1, null], lead, [[0, 0, 6, 0.85], [8, 0, 5, 0.6]], false);
  }

  function buildCrossroads() {
    const prog = [
      { root: 38, tones: [50, 57, 62] }, { root: 46, tones: [46, 53, 60] },
      { root: 41, tones: [53, 57, 60] }, { root: 43, tones: [55, 59, 62] },
      { root: 38, tones: [50, 57, 62] }, { root: 46, tones: [46, 53, 60] },
      { root: 39, tones: [51, 55, 58] }, { root: 45, tones: [52, 57, 61] },
    ];
    const lead = [
      ev(0, 0, 74, 1.5), ev(0, 2, 72, 1), ev(0, 3, 69, 1.5),
      ev(1, 0, 70, 2), ev(1, 2, 65, 2),
      ev(2, 0, 69, 1), ev(2, 1, 72, 1), ev(2, 2, 74, 1.5), ev(2, 3.5, 72, 0.5),
      ev(3, 0, 71, 2), ev(3, 3, 67, 1),
      ev(4, 0, 74, 1.5), ev(4, 2, 77, 1), ev(4, 3, 74, 1),
      ev(5, 0, 72, 2), ev(5, 2, 70, 1), ev(5, 3, 69, 1.5),
      ev(6, 0, 67, 2), ev(6, 2, 70, 1), ev(6, 3, 67, 1),
      ev(7, 0, 73, 2.5), ev(7, 3, 69, 1.5),
    ];
    return genericTrack(prog, 88, [0, 1, 2, 1, 0, 1, 2, null], lead, [[0, 0, 4, 0.9], [8, 0, 3, 0.8], [12, 7, 2, 0.6]], true);
  }

  function buildBoss() {
    const prog = [
      { root: 36, tones: [48, 51, 55] }, { root: 36, tones: [48, 51, 55] },
      { root: 39, tones: [51, 54, 58] }, { root: 38, tones: [50, 53, 57] },
      { root: 36, tones: [48, 51, 55] }, { root: 36, tones: [48, 51, 55] },
      { root: 41, tones: [53, 56, 60] }, { root: 43, tones: [55, 59, 62] },
    ];
    const lead = [
      ev(0, 0, 72, 1), ev(0, 1, 71, 0.5), ev(0, 1.5, 72, 1), ev(0, 2.5, 75, 0.5), ev(0, 3, 72, 1),
      ev(1, 0, 70, 1.5), ev(1, 2, 68, 0.5), ev(1, 2.5, 70, 1.5),
      ev(2, 0, 74, 1), ev(2, 1, 73, 0.5), ev(2, 1.5, 74, 1), ev(2, 3, 78, 1),
      ev(3, 0, 77, 1.5), ev(3, 2, 74, 0.5), ev(3, 2.5, 72, 1.5),
      ev(4, 0, 72, 1), ev(4, 1, 71, 0.5), ev(4, 1.5, 72, 1), ev(4, 2.5, 75, 0.5), ev(4, 3, 72, 1),
      ev(5, 0, 79, 1.5), ev(5, 2, 77, 0.5), ev(5, 2.5, 75, 1.5),
      ev(6, 0, 77, 1), ev(6, 2, 74, 1), ev(6, 3, 72, 1),
      ev(7, 0, 71, 2), ev(7, 2.5, 74, 1.5),
    ];
    return genericTrack(prog, 118, [0, 0, 1, 0, 2, 0, 1, 0], lead, [[0, 0, 3, 0.95], [4, 0, 2, 0.7], [8, 0, 3, 0.9], [12, 7, 2, 0.7]], true);
  }

  function buildFungal() {
    const prog = [
      { root: 36, tones: [48, 55, 62] }, { root: 39, tones: [51, 58, 63] },
      { root: 41, tones: [53, 60, 65] }, { root: 36, tones: [48, 55, 62] },
      { root: 43, tones: [55, 62, 67] }, { root: 41, tones: [53, 60, 65] },
      { root: 38, tones: [50, 57, 62] }, { root: 36, tones: [48, 55, 60] },
    ];
    const lead = [
      ev(0, 0, 72, 1.5), ev(0, 1.5, 74, 0.5), ev(0, 2, 76, 1), ev(0, 3, 74, 1),
      ev(1, 0, 75, 1.5), ev(1, 2, 74, 1), ev(1, 3, 72, 1.5),
      ev(2, 0, 77, 1), ev(2, 1, 76, 1), ev(2, 2, 74, 1.5), ev(2, 3.5, 72, 0.5),
      ev(3, 0, 72, 2), ev(3, 3, 69, 1),
      ev(4, 0, 79, 1.5), ev(4, 2, 77, 1), ev(4, 3, 76, 1),
      ev(5, 0, 75, 1.5), ev(5, 2, 74, 1), ev(5, 3, 72, 1.5),
      ev(6, 0, 71, 2), ev(6, 2, 69, 1), ev(6, 3, 71, 1),
      ev(7, 0, 72, 2.5), ev(7, 3, 67, 1.5),
    ];
    return genericTrack(prog, 96, [0, 2, 1, 2], lead, [[0, 0, 3, 0.9], [4, 0, 2, 0.55], [8, 0, 3, 0.85], [12, 7, 2, 0.6]], true);
  }

  function buildFog() {
    const prog = [
      { root: 38, tones: [50, 57, 64] }, { root: 43, tones: [55, 62, 69] },
      { root: 45, tones: [57, 64, 69] }, { root: 41, tones: [53, 57, 62] },
      { root: 38, tones: [50, 57, 64] }, { root: 43, tones: [55, 62, 69] },
      { root: 40, tones: [52, 59, 64] }, { root: 45, tones: [57, 61, 66] },
    ];
    const lead = [
      ev(0, 0, 74, 2), ev(0, 2, 76, 1), ev(0, 3, 79, 1),
      ev(1, 0, 81, 1.5), ev(1, 2, 79, 1), ev(1, 3, 76, 1.5),
      ev(2, 0, 81, 2), ev(2, 2, 76, 1), ev(2, 3, 74, 1),
      ev(3, 0, 72, 2), ev(3, 3, 74, 1),
      ev(4, 0, 74, 1.5), ev(4, 2, 79, 1), ev(4, 3, 81, 1),
      ev(5, 0, 83, 1.5), ev(5, 2, 81, 1), ev(5, 3, 79, 1.5),
      ev(6, 0, 76, 2), ev(6, 2, 74, 1), ev(6, 3, 76, 1),
      ev(7, 0, 78, 2.5), ev(7, 3, 76, 1.5),
    ];
    return genericTrack(prog, 80, [0, 1, 2, 1, 0, 2, 1, 2], lead, [[0, 0, 5, 0.85], [8, 0, 4, 0.6], [12, 7, 2, 0.55]], false);
  }

  function buildCity() {
    const prog = [
      { root: 41, tones: [53, 60, 65] }, { root: 48, tones: [55, 60, 64] },
      { root: 46, tones: [53, 58, 63] }, { root: 43, tones: [55, 59, 62] },
      { root: 41, tones: [53, 60, 65] }, { root: 48, tones: [55, 60, 64] },
      { root: 44, tones: [52, 56, 61] }, { root: 40, tones: [52, 59, 64] },
    ];
    const lead = [
      ev(0, 0, 77, 1.5), ev(0, 2, 76, 1), ev(0, 3, 74, 1.5),
      ev(1, 0, 72, 2), ev(1, 2, 67, 1), ev(1, 3, 72, 1),
      ev(2, 0, 74, 1.5), ev(2, 2, 70, 1), ev(2, 3, 74, 1),
      ev(3, 0, 71, 2), ev(3, 3, 67, 1.5),
      ev(4, 0, 77, 1.5), ev(4, 2, 81, 1), ev(4, 3, 79, 1),
      ev(5, 0, 76, 2), ev(5, 2, 74, 1), ev(5, 3, 72, 1.5),
      ev(6, 0, 73, 2), ev(6, 2, 71, 1), ev(6, 3, 68, 1),
      ev(7, 0, 71, 2.5), ev(7, 3, 64, 1.5),
    ];
    return genericTrack(prog, 76, [0, null, 1, 2], lead, [[0, 0, 6, 0.8], [8, 0, 5, 0.55]], false);
  }

  function buildCrystal() {
    const prog = [
      { root: 45, tones: [57, 64, 69] }, { root: 52, tones: [59, 66, 71] },
      { root: 40, tones: [52, 59, 64] }, { root: 47, tones: [55, 62, 67] },
      { root: 45, tones: [57, 64, 69] }, { root: 52, tones: [59, 66, 71] },
      { root: 49, tones: [56, 61, 66] }, { root: 43, tones: [55, 59, 62] },
    ];
    const lead = [
      ev(0, 0, 81, 1), ev(0, 1, 83, 0.5), ev(0, 1.5, 81, 1), ev(0, 2.5, 79, 0.5), ev(0, 3, 76, 1),
      ev(1, 0, 83, 1.5), ev(1, 2, 81, 0.5), ev(1, 2.5, 79, 1.5),
      ev(2, 0, 76, 1), ev(2, 1, 79, 0.5), ev(2, 1.5, 81, 1), ev(2, 3, 83, 1),
      ev(3, 0, 79, 1.5), ev(3, 2, 76, 0.5), ev(3, 2.5, 74, 1.5),
      ev(4, 0, 81, 1), ev(4, 1, 83, 0.5), ev(4, 1.5, 81, 1), ev(4, 2.5, 84, 0.5), ev(4, 3, 81, 1),
      ev(5, 0, 88, 1.5), ev(5, 2, 86, 0.5), ev(5, 2.5, 83, 1.5),
      ev(6, 0, 85, 1), ev(6, 2, 83, 1), ev(6, 3, 81, 1),
      ev(7, 0, 79, 2), ev(7, 2.5, 76, 1.5),
    ];
    return genericTrack(prog, 104, [0, 1, 2, 1], lead, [[0, 0, 3, 0.9], [6, 7, 2, 0.6], [8, 0, 3, 0.85], [14, 12, 2, 0.55]], true);
  }

  const MUSIC = { cavern: buildCavern(), menu: buildMenu(), grove: buildGrove(), town: buildTown(), crossroads: buildCrossroads(), boss: buildBoss(), fungal: buildFungal(), fog: buildFog(), city: buildCity(), crystal: buildCrystal() };

  /* ---------- محرك الصوت ---------- */
  const A = (HK.Audio = {
    ctx: null, ready: false, musicVol: 0.7, sfxVol: 0.8, duckFactor: 1,
    master: null, musicBus: null, sfxBus: null, waves: {}, noiseBuf: null,
    active: [], currentId: null, seqTimer: null, noiseCursor: 0,

    init() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = (this.ctx = new AC());
      this.master = ctx.createGain(); this.master.gain.value = 0.9;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 16; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.22;
      this.master.connect(comp); comp.connect(ctx.destination);
      this.musicBus = ctx.createGain(); this.musicBus.gain.value = this.musicVol * 0.9 * this.duckFactor; this.musicBus.connect(this.master);
      this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = this.sfxVol; this.sfxBus.connect(this.master);

      const mk = (duty) => {
        const n = 32, real = new Float32Array(n), imag = new Float32Array(n);
        for (let i = 1; i < n; i++) real[i] = (4 / (i * Math.PI)) * Math.sin(i * Math.PI * duty);
        return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
      };
      this.waves.p12 = mk(0.125); this.waves.p25 = mk(0.25); this.waves.p50 = mk(0.5);

      const len = Math.floor(ctx.sampleRate * 1.2);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      this.ready = true;
    },

    async unlock() {
      this.init();
      if (!this.ctx) return;
      try { if (this.ctx.state !== "running") await this.ctx.resume(); } catch (e) { /* ignore */ }
      this._pullVolumes();
      this._startSeq();
    },

    _pullVolumes() {
      if (!this.ready) return;
      const t = this.ctx.currentTime;
      this.sfxBus.gain.setTargetAtTime(this.sfxVol, t, 0.03);
      this.musicBus.gain.setTargetAtTime(this.musicVol * 0.9 * this.duckFactor, t, 0.06);
    },

    setVolumes(music, sfx) { this.musicVol = music; this.sfxVol = sfx; this._pullVolumes(); },
    duck(f) { this.duckFactor = f; this._pullVolumes(); },

    /* ---- التسلسل الموسيقي ---- */
    _spawn(id) {
      const track = MUSIC[id];
      if (!track) return;
      const ctx = this.ctx;
      const gain = ctx.createGain();
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(1, now + 0.6);
      gain.connect(this.musicBus);
      this.active.push({ id, track, gain, step: 0, nextTime: now + 0.1, fading: false, end: 0 });
    },

    _fadeAll() {
      if (!this.ready) return;
      const now = this.ctx.currentTime;
      for (const st of this.active) {
        if (st.fading) continue;
        st.fading = true; st.end = now + 0.45;
        try {
          st.gain.gain.cancelScheduledValues(now);
          st.gain.gain.setValueAtTime(Math.max(0.0001, st.gain.gain.value), now);
          st.gain.gain.linearRampToValueAtTime(0.0001, now + 0.4);
        } catch (e) { /* ignore */ }
      }
    },

    setMusic(id) {
      if (this.currentId === id && (this.active.some((s) => !s.fading) || !this.ready)) return;
      this.currentId = id;
      if (!this.ready) return;
      this._fadeAll();
      if (id) this._spawn(id);
      this._startSeq();
    },

    stopMusic() {
      this.currentId = null;
      if (this.ready) this._fadeAll();
    },

    _startSeq() {
      if (!this.ready || this.seqTimer) return;
      if (!this.active.length && this.currentId) this._spawn(this.currentId);
      this.seqTimer = setInterval(() => this._tick(), 35);
    },

    _tick() {
      if (!this.ready) return;
      const ctx = this.ctx, now = ctx.currentTime;
      for (let i = this.active.length - 1; i >= 0; i--) {
        const st = this.active[i];
        if (st.fading && now > st.end) { try { st.gain.disconnect(); } catch (e) { /* ignore */ } this.active.splice(i, 1); }
      }
      if (ctx.state !== "running") return;
      for (const st of this.active) {
        if (st.fading) continue;
        const tr = st.track;
        const stepDur = 60 / tr.bpm / (tr.stepsPerBeat || 4);
        if (st.nextTime < now - 0.4) st.nextTime = now + 0.06;
        let guard = 0;
        while (st.nextTime < now + 0.16 && guard++ < 24) {
          this._step(st, st.step, st.nextTime, stepDur);
          st.step = (st.step + 1) % tr.totalSteps;
          st.nextTime += stepDur;
        }
      }
    },

    _step(st, step, t, stepDur) {
      for (const layer of st.track.layers) {
        const notes = layer.notes;
        for (let i = 0; i < notes.length; i++) {
          const evn = notes[i];
          if (evn[0] !== step) continue;
          const vel = (evn[3] === undefined ? 0.8 : evn[3]) * layer.gain;
          this._note(layer.inst, st.gain, evn[1], t, evn[2] * stepDur, vel);
        }
      }
    },

    _osc(type, f, t, end) {
      const o = this.ctx.createOscillator();
      if (this.waves[type]) o.setPeriodicWave(this.waves[type]); else o.type = type;
      o.frequency.setValueAtTime(f, t);
      o.start(t); o.stop(end);
      return o;
    },

    _env(t, peak, a, d, s, dur, r) {
      const g = this.ctx.createGain();
      const p = Math.max(0.0001, peak);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(p, t + a);
      g.gain.linearRampToValueAtTime(Math.max(0.0001, p * s), t + a + d);
      const holdEnd = Math.max(t + a + d, t + dur);
      g.gain.setValueAtTime(Math.max(0.0001, p * s), holdEnd);
      g.gain.exponentialRampToValueAtTime(0.0001, holdEnd + r);
      g.__end = holdEnd + r + 0.06;
      return g;
    },

    _noise(t, dur, type, freq, q) {
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q || 0.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      src.connect(f); f.connect(g);
      src.start(t, (this.noiseCursor = (this.noiseCursor + 0.13) % 0.9));
      src.stop(t + dur + 0.05);
      return g;
    },

    _note(inst, dest, midi, t, dur, vel) {
      const ctx = this.ctx;
      const f = 440 * Math.pow(2, (midi - 69) / 12);
      const mkEnd = (eff, rel) => t + Math.max(dur, eff) + rel + 0.08;
      if (inst === "pad") {
        const end = mkEnd(dur, 0.55);
        const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(760, t); lp.Q.value = 0.4;
        const g = this._env(t, vel * 0.5, 0.32, 0.3, 0.82, dur, 0.5);
        lp.connect(g); g.connect(dest);
        for (const det of [-6, 7]) {
          const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(f, t); o.detune.setValueAtTime(det, t);
          o.connect(lp); o.start(t); o.stop(end);
        }
        return;
      }
      if (inst === "pulse" || inst === "pluck" || inst === "flute") {
        const end = mkEnd(dur, 0.14);
        const lp = ctx.createBiquadFilter(); lp.type = "lowpass";
        lp.frequency.setValueAtTime(inst === "pluck" ? 1900 : 2300, t); lp.Q.value = 0.5;
        const g = inst === "pluck"
          ? this._env(t, vel * 0.95, 0.005, 0.12, 0.28, dur, 0.09)
          : inst === "flute"
            ? this._env(t, vel * 0.95, 0.055, 0.06, 0.84, dur, 0.15)
            : this._env(t, vel * 0.9, 0.012, 0.07, 0.64, dur, 0.1);
        const o = this._osc(inst === "pluck" ? "p12" : "p25", f, t, end);
        if (inst === "flute") {
          const lfo = ctx.createOscillator(); lfo.frequency.setValueAtTime(5.2, t);
          const lg = ctx.createGain(); lg.gain.setValueAtTime(5.5, t);
          lfo.connect(lg); lg.connect(o.detune); lfo.start(t); lfo.stop(end);
        }
        o.connect(lp); lp.connect(g); g.connect(dest);
        return;
      }
      if (inst === "bass") {
        const end = mkEnd(dur, 0.1);
        const g = this._env(t, vel * 1.25, 0.008, 0.08, 0.82, dur, 0.07);
        const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(430, t);
        const o = this._osc("triangle", f, t, end);
        o.connect(lp); lp.connect(g); g.connect(dest);
        const o2 = this._osc("p50", f, t, end);
        const g2 = this._env(t, vel * 0.22, 0.01, 0.08, 0.6, dur, 0.06);
        o2.connect(g2); g2.connect(dest);
        return;
      }
      if (inst === "bell") {
        const end = mkEnd(dur, 0.45);
        const o = ctx.createOscillator(); o.type = "sine"; o.frequency.setValueAtTime(f, t);
        const mod = ctx.createOscillator(); mod.type = "sine"; mod.frequency.setValueAtTime(f * 3.01, t);
        const mg = ctx.createGain();
        mg.gain.setValueAtTime(f * 2.4, t); mg.gain.exponentialRampToValueAtTime(1, t + 0.24);
        mod.connect(mg); mg.connect(o.frequency);
        const g = this._env(t, vel * 1.15, 0.004, 0.42, 0.16, dur, 0.38);
        o.connect(g); g.connect(dest);
        o.start(t); mod.start(t); o.stop(end); mod.stop(end);
        return;
      }
      if (inst === "kick") {
        const o = ctx.createOscillator(); o.type = "sine";
        o.frequency.setValueAtTime(145, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.11);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * 1.2, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.24);
        return;
      }
      if (inst === "hat") {
        const g = this._noise(t, 0.06, "highpass", 6500, 0.6);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * 0.55, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
        g.connect(dest);
        return;
      }
      if (inst === "snare") {
        const g = this._noise(t, 0.14, "bandpass", 1700, 0.9);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * 0.6, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
        g.connect(dest);
        const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.setValueAtTime(175, t);
        const g2 = ctx.createGain(); g2.gain.setValueAtTime(vel * 0.4, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
        o.connect(g2); g2.connect(dest); o.start(t); o.stop(t + 0.1);
        return;
      }
    },

    /* ---- المؤثرات الصوتية ---- */
    _blip(f0, f1, dur, type, gain, delay = 0, lp = 0) {
      const ctx = this.ctx, t = ctx.currentTime + 0.004 + delay;
      const o = this._osc(type, f0, t, t + dur + 0.04);
      if (f1 !== undefined && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      let node = o;
      if (lp) { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = lp; o.connect(f); node = f; }
      node.connect(g); g.connect(this.sfxBus);
    },

    _burst(dur, type, f0, f1, q, gain, delay = 0) {
      const ctx = this.ctx, t = ctx.currentTime + 0.004 + delay;
      const g = this._noise(t, dur, type, f0, q);
      if (f1 && f1 !== f0) g.__filter && 0;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      g.connect(this.sfxBus);
    },

    sfx(name) {
      if (!this.ready || !this.ctx || this.ctx.state !== "running") return;
      switch (name) {
        case "jump": this._blip(310, 560, 0.11, "p25", 0.2, 0, 2400); break;
        case "land": this._burst(0.09, "lowpass", 520, 0, 0.7, 0.2); break;
        case "slash": this._burst(0.13, "bandpass", 2600, 0, 1.1, 0.24); this._blip(880, 320, 0.07, "p50", 0.07, 0, 2200); break;
        case "slashHit": this._burst(0.1, "lowpass", 1500, 0, 0.8, 0.34); this._blip(190, 70, 0.12, "triangle", 0.32); break;
        case "pogo": this._blip(520, 900, 0.11, "p25", 0.22, 0, 2600); this._blip(260, 430, 0.08, "triangle", 0.16); break;
        case "dash": this._burst(0.2, "bandpass", 900, 0, 0.7, 0.3); this._blip(240, 520, 0.1, "p25", 0.1, 0, 1800); break;
        case "hurt":
          this._blip(330, 85, 0.3, "sawtooth", 0.26, 0, 1100);
          this._burst(0.16, "bandpass", 700, 0, 0.8, 0.25);
          break;
        case "enemyDie": this._blip(620, 130, 0.22, "p25", 0.22, 0, 2000); this._burst(0.16, "lowpass", 1300, 0, 0.7, 0.22); break;
        case "spell":
          this._blip(200, 480, 0.12, "sawtooth", 0.2, 0, 1500);
          this._blip(480, 190, 0.22, "sawtooth", 0.2, 0.1, 1600);
          this._burst(0.26, "bandpass", 1400, 0, 0.9, 0.2);
          break;
        case "spellHit": this._burst(0.18, "lowpass", 900, 0, 0.8, 0.32); this._blip(160, 60, 0.16, "triangle", 0.32); break;
        case "castFail": this._blip(170, 110, 0.07, "p50", 0.13, 0, 900); break;
        case "focusStart": this._blip(280, 520, 0.3, "triangle", 0.11, 0, 1400); break;
        case "focusBreak": this._blip(240, 120, 0.12, "p50", 0.1, 0, 900); break;
        case "heal":
          [72, 76, 79, 84].forEach((m, i) => this._blip(440 * Math.pow(2, (m - 69) / 12), undefined, 0.34, "sine", 0.17, i * 0.055));
          break;
        case "geo": this._blip(1320, 1700, 0.06, "sine", 0.12); this._blip(1760, 2100, 0.08, "sine", 0.09, 0.045); break;
        case "bench":
          [65, 69, 72, 77].forEach((m, i) => this._blip(440 * Math.pow(2, (m - 69) / 12), undefined, 0.5, "sine", 0.13, i * 0.09));
          break;
        case "gate": this._burst(0.45, "bandpass", 600, 0, 0.8, 0.22); this._blip(330, 660, 0.4, "p25", 0.08, 0, 1800); break;
        case "uiClick": this._blip(660, 740, 0.05, "p25", 0.11, 0, 2200); break;
        case "uiMove": this._blip(440, 440, 0.035, "p25", 0.07, 0, 1800); break;
        case "death":
          this._blip(240, 55, 0.7, "sawtooth", 0.26, 0, 650);
          this._burst(0.5, "bandpass", 500, 0, 0.7, 0.22);
          break;
        case "respawn":
          [69, 72, 76, 81].forEach((m, i) => this._blip(440 * Math.pow(2, (m - 69) / 12), undefined, 0.4, "sine", 0.12, i * 0.07));
          break;
        case "error": this._blip(160, 110, 0.12, "p50", 0.16, 0, 900); this._blip(160, 100, 0.16, "p50", 0.16, 0.14, 900); break;
        case "bossRoar": this._blip(140, 60, 0.55, "sawtooth", 0.3, 0, 700); this._burst(0.4, "lowpass", 700, 0, 0.8, 0.28); break;
        case "bossDie": [60, 63, 67, 72].forEach((m, i) => this._blip(440 * Math.pow(2, (m - 69) / 12), undefined, 0.4, "triangle", 0.2, i * 0.08)); break;
        case "buy": this._blip(990, 1320, 0.09, "sine", 0.16); this._blip(1320, 1760, 0.12, "sine", 0.14, 0.07); break;
        case "charmGet": [72, 76, 79, 84, 88].forEach((m, i) => this._blip(440 * Math.pow(2, (m - 69) / 12), undefined, 0.3, "sine", 0.15, i * 0.06)); break;
        case "grub": this._blip(880, 1100, 0.12, "sine", 0.15); this._blip(1100, 1320, 0.16, "sine", 0.13, 0.1); break;
        case "spit": this._burst(0.12, "bandpass", 1200, 0, 1.2, 0.18); break;
        default: break;
      }
    },
  });
})();
