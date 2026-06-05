(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const jumpBtn = document.getElementById("jumpBtn");
  const duckBtn = document.getElementById("duckBtn");

  const VIRTUAL_W = 960;
  const VIRTUAL_H = 540;
  let scale = 1;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    scale = Math.min(canvas.width / VIRTUAL_W, canvas.height / VIRTUAL_H);
  }
  window.addEventListener("resize", resize);
  resize();

  const saveKey = "rickRollRunner_v110_save";
  const save = JSON.parse(localStorage.getItem(saveKey) || '{"high":0,"played":0}');
  let state = "title";
  let paused = false;
  let frame = 0;
  let speed = 5.8;
  let score = 0;
  let messageTimer = 0;
  let message = "";
  let unlocked1987 = false;
  // Original enhanced 8-bit dance-pop soundtrack engine.
  // 80s synth-pop/chiptune inspired, but not a copy of any copyrighted melody.
  let audioCtx = null;
  let musicOn = localStorage.getItem("rrr_v112_music") !== "off";
  let musicTimer = null;
  let musicStep = 0;
  let musicEnergy = 0;

  // Brighter dance-pop harmony with an active octave-style bass.
  const roots = [0, 5, 9, 7]; // I - IV - vi - V style feel
  const bassPattern = [0,12,0,7, 0,12,0,5, 0,12,7,5, 0,5,7,12];

  // Original hook patterns: upbeat, bouncy, 80s-style, not copied from any song.
  const verseLead = [
    12,12,14,16, 19,16,14,12,
    9,12,14,16, 14,12,9,7,
    12,14,16,19, 21,19,16,14,
    12,9,7,9, 12,14,12,7
  ];

  const chorusLead = [
    19,19,21,23, 21,19,16,14,
    16,19,21,19, 16,14,12,14,
    16,16,19,21, 23,21,19,16,
    14,16,19,16, 14,12,9,12
  ];

  const counterLead = [
    7,9,12,9, 7,5,7,9,
    12,9,7,5, 7,9,12,14
  ];

  function noteFreq(semi, octaveBase = 220) {
    return octaveBase * Math.pow(2, semi / 12);
  }

  function beep(freq, dur, type = "square", gain = 0.035, detune = 0) {
    if (!audioCtx || !musicOn) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const vol = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    osc.detune.value = detune;
    vol.gain.setValueAtTime(0.0001, now);
    vol.gain.exponentialRampToValueAtTime(gain, now + 0.008);
    vol.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(vol);
    vol.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  function noiseHit(dur = 0.04, gain = 0.025) {
    if (!audioCtx || !musicOn) return;
    const bufferSize = audioCtx.sampleRate * dur;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    const src = audioCtx.createBufferSource();
    const vol = audioCtx.createGain();
    vol.gain.value = gain;
    src.buffer = buffer;
    src.connect(vol);
    vol.connect(audioCtx.destination);
    src.start();
  }

  function arp(rootSemi, step) {
    const shape = [0,4,7,12,7,4,12,7];
    return rootSemi + shape[step % shape.length];
  }

  function musicTick() {
    if (!audioCtx || !musicOn || paused || state === "title") return;

    const step = musicStep++;
    const section = Math.floor(step / 32) % 4;
    const chorus = section === 1 || section === 3 || musicEnergy > 0;
    const root = roots[Math.floor(step / 16) % roots.length];

    const bassSemi = root + bassPattern[step % bassPattern.length];
    const leadList = chorus ? chorusLead : verseLead;
    const leadSemi = root + leadList[step % leadList.length];
    const counterSemi = root + counterLead[step % counterLead.length];

    // Bass: punchy triangle/square blend
    if (step % 2 === 0) {
      beep(noteFreq(bassSemi, 55), 0.105, "square", chorus ? 0.032 : 0.026);
      beep(noteFreq(bassSemi, 55), 0.105, "triangle", chorus ? 0.018 : 0.013);
    }

    // Chord arpeggio sparkle
    beep(noteFreq(arp(root, step), 220), 0.045, "square", chorus ? 0.016 : 0.011);

    // Lead hook
    if (step % 2 === 1) {
      beep(noteFreq(leadSemi, 220), 0.10, "square", chorus ? 0.039 : 0.030);
      if (chorus) beep(noteFreq(leadSemi, 220), 0.08, "square", 0.012, 8);
    }

    // Counter melody on chorus
    if (chorus && step % 4 === 0) {
      beep(noteFreq(counterSemi, 220), 0.12, "triangle", 0.018);
    }

    // Drums: kick/snare/hat imitation using noise + low beep
    if (step % 4 === 0) beep(82, 0.055, "sawtooth", 0.035);
    if (step % 4 === 2) noiseHit(0.05, chorus ? 0.027 : 0.020);
    if (step % 2 === 1) noiseHit(0.018, 0.010);

    // Mini fill at phrase end
    if (step % 32 === 31) {
      noiseHit(0.08, 0.04);
      beep(noteFreq(root + 24, 220), 0.06, "square", 0.025);
    }

    if (musicEnergy > 0) musicEnergy--;
  }

  function startAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      musicTimer = setInterval(musicTick, 145);
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
  }

  function boostMusicEnergy() {
    musicEnergy = 64;
  }

  function toggleMusic() {
    musicOn = !musicOn;
    localStorage.setItem("rrr_v112_music", musicOn ? "on" : "off");
    showMessage(musicOn ? "MUSIC ON" : "MUSIC OFF", 60);
    if (musicOn) startAudio();
  }

  function sfxJump() { startAudio(); beep(660, 0.06, "square", 0.045); beep(990, 0.05, "square", 0.025); }
  function sfxPickup() { startAudio(); beep(880, 0.05, "square", 0.035); beep(1320, 0.06, "square", 0.035); }
  function sfxCrash() { startAudio(); noiseHit(0.2, 0.08); beep(110, 0.18, "sawtooth", 0.05); }


  const groundY = 430;
  const player = {
    x: 120, y: groundY - 58, w: 34, h: 58, vy: 0, duck: false, alive: true, runFrame: 0
  };

  let obstacles = [];
  let notes = [];
  let goldRecords = [];
  let obstaclesSpawned = 0;
  let spawnTimer = 0;
  let noteTimer = 0;

  const achievements = {
    firstJump: false,
    score500: false,
    secret1987: false,
    collector: false
  };

  function px(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function text(t, x, y, size = 18, color = "#fff", align = "left") {
    ctx.fillStyle = color;
    ctx.font = `${size}px monospace`;
    ctx.textAlign = align;
    ctx.fillText(t, x, y);
    ctx.textAlign = "left";
  }

  function showMessage(t, dur = 120) {
    message = t;
    messageTimer = dur;
  }

  function reset() {
    startAudio();
    state = "play";
    paused = false;
    speed = 5.8;
    score = 0;
    frame = 0;
    obstacles = [];
    notes = [];
    goldRecords = [];
    obstaclesSpawned = 0;
    spawnTimer = 40;
    noteTimer = 100;
    unlocked1987 = false;
    player.x = 120;
    player.y = groundY - 58;
    player.vy = 0;
    player.duck = false;
    player.alive = true;
    showMessage("RICK ROLL RUNNER v1.15", 80);
  }

  function jump() {
    if (state === "title" || state === "gameover") {
      reset();
      return;
    }
    if (paused || state !== "play") return;
    if (player.y >= groundY - player.h - 1) {
      player.vy = -14.5;
      achievements.firstJump = true;
      sfxJump();
    }
  }

  function setDuck(v) {
    if (state !== "play") return;
    player.duck = v;
  }

  window.addEventListener("keydown", e => {
    if (e.code === "Space") { e.preventDefault(); jump(); }
    if (e.code === "ArrowDown") setDuck(true);
    if (e.key.toLowerCase() === "p") paused = !paused;
    if (e.key.toLowerCase() === "m") toggleMusic();
  });
  window.addEventListener("keyup", e => {
    if (e.code === "ArrowDown") setDuck(false);
  });

  jumpBtn.addEventListener("pointerdown", e => { e.preventDefault(); jump(); });
  duckBtn.addEventListener("pointerdown", e => { e.preventDefault(); setDuck(true); });
  duckBtn.addEventListener("pointerup", e => { e.preventDefault(); setDuck(false); });
  duckBtn.addEventListener("pointercancel", e => { e.preventDefault(); setDuck(false); });

  function obstacleType() {
    return ["mic", "cassette", "vinyl", "boombox"][Math.floor(Math.random() * 4)];
  }

  function addObstacle() {
    obstaclesSpawned++;

    // Every 20 obstacles, spawn a golden record bonus instead of a normal hazard.
    // Touching/landing on this gives +100 points and does NOT end the game.
    if (obstaclesSpawned % 20 === 0) {
      goldRecords.push({
        x: VIRTUAL_W + 30,
        y: groundY - 46,
        w: 46,
        h: 46,
        taken: false,
        spin: 0
      });
      showMessage("GOLDEN RECORD AHEAD!", 70);
      return;
    }

    const t = obstacleType();
    const base = {
      mic: { w: 30, h: 56 },
      cassette: { w: 56, h: 34 },
      vinyl: { w: 42, h: 42 },
      boombox: { w: 66, h: 44 }
    }[t];
    const flying = score > 650 && Math.random() < 0.18;
    obstacles.push({
      t,
      x: VIRTUAL_W + 30,
      y: flying ? groundY - base.h - 70 : groundY - base.h,
      w: base.w,
      h: base.h,
      flying
    });
  }

  function addNote() {
    notes.push({ x: VIRTUAL_W + 20, y: groundY - 120 - Math.random() * 90, r: 8, taken: false });
  }

  function collide(a, b) {
    const aw = a.duck ? a.w + 8 : a.w;
    const ah = a.duck ? 34 : a.h;
    const ay = a.duck ? a.y + 24 : a.y;
    return a.x < b.x + b.w && a.x + aw > b.x && ay < b.y + b.h && ay + ah > b.y;
  }

  function drawSky() {
    const night = Math.floor(score / 900) % 2 === 1;
    const grad = ctx.createLinearGradient(0, 0, 0, VIRTUAL_H);
    grad.addColorStop(0, night ? "#09051f" : "#263a72");
    grad.addColorStop(1, night ? "#17103a" : "#ff6b9a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);

    for (let i = 0; i < 60; i++) {
      const sx = (i * 173 - frame * 0.35) % VIRTUAL_W;
      const sy = 22 + ((i * 47) % 170);
      px(sx, sy, 2, 2, night ? "#fff" : "rgba(255,255,255,.35)");
    }

    px(760, 70, 38, 38, night ? "#fff6b0" : "#ffe45c");
    if (night) px(750, 66, 24, 44, "#09051f");
  }


  const cityFont = {
    "A":["01110","10001","10001","11111","10001","10001","10001"],
    "E":["11111","10000","10000","11110","10000","10000","11111"],
    "G":["01111","10000","10000","10111","10001","10001","01110"],
    "I":["11111","00100","00100","00100","00100","00100","11111"],
    "N":["10001","11001","10101","10011","10001","10001","10001"],
    "O":["01110","10001","10001","10001","10001","10001","01110"],
    "P":["11110","10001","10001","11110","10000","10000","10000"],
    "R":["11110","10001","10001","11110","10100","10010","10001"],
    "U":["10001","10001","10001","10001","10001","10001","01110"],
    "V":["10001","10001","10001","10001","10001","01010","00100"],
    "Y":["10001","10001","01010","00100","00100","00100","00100"],
    "!":["00100","00100","00100","00100","00100","00000","00100"],
    " ":["000","000","000","000","000","000","000"]
  };

  function drawWindowLetter(ch, x, y, cell, on = "#ffd85c", off = "#11152b") {
    const map = cityFont[ch] || cityFont[" "];
    for (let row = 0; row < map.length; row++) {
      for (let col = 0; col < map[row].length; col++) {
        const lit = map[row][col] === "1";
        px(x + col * cell, y + row * cell, cell - 1, cell - 1, lit ? on : off);
      }
    }
  }

  function drawCityWindowMessage(offset) {
    const phraseRows = ["NEVER GONNA","GIVE YOU UP!"];
    const cell = 6;
    const letterGap = 6;
    const rowGap = 10;
    const buildingX = 275 - (offset % 1850);
    const buildingY = 82;
    const buildingW = 430;
    const buildingH = 310;

    // repeat the message building so it scrolls back into view
    for (let repeat = 0; repeat < 2; repeat++) {
      const bx = buildingX + repeat * 1850;
      if (bx > VIRTUAL_W + 100 || bx + buildingW < -100) continue;

      px(bx - 18, buildingY - 18, buildingW + 36, buildingH + 36, "#07071a");
      px(bx - 12, buildingY - 12, buildingW + 24, buildingH + 24, "#11113a");
      px(bx - 4, buildingY - 4, buildingW + 8, buildingH + 8, "#080820");

      for (let yy = buildingY; yy < buildingY + buildingH; yy += 18) {
        for (let xx = bx; xx < bx + buildingW; xx += 18) {
          if (((xx + yy + frame) % 9) === 0) px(xx, yy, 8, 10, "#273060");
        }
      }

      let y = buildingY + 12;
      for (const rowText of phraseRows) {
        let rowWidth = 0;
        for (const ch of rowText) rowWidth += (cityFont[ch][0].length * cell) + letterGap;
        let x0 = bx + (buildingW - rowWidth) / 2;
        for (const ch of rowText) {
          drawWindowLetter(ch, x0, y, cell, "#ffd85c", "#151735");
          x0 += (cityFont[ch][0].length * cell) + letterGap;
        }
        y += 7 * cell + rowGap;
      }
    }
  }


  function drawCityLayer(offset, y, color, neon, heightBase) {
    for (let i = -2; i < 16; i++) {
      const bw = 70 + ((i * 19) % 40);
      const bh = heightBase + ((i * 43) % 110);
      const bx = i * 90 - (offset % 90);
      px(bx, y - bh, bw, bh, color);
      for (let wx = bx + 10; wx < bx + bw - 8; wx += 18) {
        for (let wy = y - bh + 16; wy < y - 12; wy += 26) {
          if (((wx + wy + i) % 5) !== 0) px(wx, wy, 8, 8, neon);
        }
      }
      if (i % 3 === 0) {
        px(bx + 10, y - bh - 22, bw - 20, 18, "#16102c");
        const signs=["NEVER GONNA","MAKE YOU CRY","SAY GOODBYE","WEVE KNOWN","FOR SO LONG","AND HURT YOU","TELL A LIE"];
        text(signs[Math.abs(i)%signs.length], bx + 6, y - bh - 8, 9, i % 2 ? "#00ffff" : "#ff2bf6");
      }
    }
  }

  function drawGround() {
    px(0, groundY, VIRTUAL_W, 110, "#171717");
    px(0, groundY, VIRTUAL_W, 8, "#5b3aff");
    for (let i = -1; i < 30; i++) px(i * 48 - (frame * speed * 0.8 % 48), groundY + 42, 26, 4, "#ffd85c");
    for (let i = -1; i < 22; i++) px(i * 58 - (frame * speed % 58), groundY + 88, 30, 3, "#333");
  }

  function drawRunner() {
    const p = player;
    const duck = p.duck && p.y >= groundY - p.h - 1;
    const y = duck ? p.y + 18 : p.y;
    const leg = Math.floor(frame / 7) % 4;
    const coat = "#08080b";
    const outline = "#020206";
    const skin = "#f1b07a";
    const hair = "#e24418";
    const white = "#f5f5e8";
    const shade = "#202026";

    // shadow
    px(p.x - 3, groundY - 4, duck ? 46 : 42, 5, "rgba(0,0,0,.45)");

    // head and hair
    px(p.x + 10, y + 2, 18, 18, outline);
    px(p.x + 8, y, 20, 10, hair);
    px(p.x + 12, y + 10, 16, 12, skin);
    px(p.x + 24, y + 13, 3, 3, "#000");

    // torso
    px(p.x + 6, y + 24, 28, duck ? 20 : 26, outline);
    px(p.x + 8, y + 24, 24, duck ? 18 : 24, coat);
    px(p.x + 14, y + 25, 10, duck ? 16 : 21, white);
    px(p.x + 15, y + 28, 8, 3, "#111");
    px(p.x + 15, y + 35, 8, 3, "#111");

    // coat tails
    if (!duck) {
      px(p.x + 4, y + 42, 8, 12, shade);
      px(p.x + 28, y + 42, 8, 12, shade);
    }

    // arms
    if (p.y < groundY - p.h - 4) {
      px(p.x + 2, y + 26, 8, 7, coat);
      px(p.x + 30, y + 20, 8, 7, coat);
    } else if (leg === 0 || leg === 2) {
      px(p.x + 1, y + 28, 8, 6, coat);
      px(p.x + 31, y + 34, 8, 6, coat);
    } else {
      px(p.x + 1, y + 34, 8, 6, coat);
      px(p.x + 31, y + 28, 8, 6, coat);
    }

    // legs
    if (duck) {
      px(p.x + 14, y + 43, 22, 8, outline);
      px(p.x + 16, y + 43, 18, 6, "#050507");
    } else if (p.y < groundY - p.h - 4) {
      px(p.x + 10, y + 50, 8, 12, outline);
      px(p.x + 23, y + 48, 8, 14, outline);
    } else {
      const a = [0, 5, 0, -5][leg];
      px(p.x + 10, y + 48, 8, 14 + a, outline);
      px(p.x + 24, y + 48, 8, 14 - a, outline);
      px(p.x + 8, y + 60 + a, 13, 5, "#111");
      px(p.x + 23, y + 60 - a, 13, 5, "#111");
    }
  }

  function drawMic(o) {
    px(o.x + 10, o.y + 20, 8, 32, "#cfd2ff");
    px(o.x + 6, o.y + 50, 20, 5, "#8c8fb5");
    px(o.x + 5, o.y + 2, 20, 24, "#202030");
    px(o.x + 8, o.y + 5, 14, 18, "#d9d9ff");
    px(o.x + 10, o.y + 8, 10, 3, "#5757aa");
    px(o.x + 10, o.y + 15, 10, 3, "#5757aa");
  }

  function drawCassette(o) {
    px(o.x, o.y, 56, 34, "#151525");
    px(o.x + 3, o.y + 3, 50, 28, "#00c8ff");
    px(o.x + 7, o.y + 8, 42, 8, "#f7f2b1");
    px(o.x + 11, o.y + 20, 10, 10, "#101020");
    px(o.x + 35, o.y + 20, 10, 10, "#101020");
    px(o.x + 14, o.y + 23, 4, 4, "#eee");
    px(o.x + 38, o.y + 23, 4, 4, "#eee");
  }

  function drawVinyl(o) {
    px(o.x + 2, o.y + 2, 38, 38, "#0d0d14");
    ctx.fillStyle = "#0d0d14"; ctx.beginPath(); ctx.arc(o.x + 21, o.y + 21, 21, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff2bf6"; ctx.beginPath(); ctx.arc(o.x + 21, o.y + 21, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(o.x + 21, o.y + 21, 3, 0, Math.PI * 2); ctx.fill();
    px(o.x + 5, o.y + 10, 8, 3, "#33334d");
    px(o.x + 28, o.y + 28, 7, 3, "#33334d");
  }

  function drawGoldenRecord(o) {
    const cx = o.x + 23;
    const cy = o.y + 23;
    ctx.fillStyle = "#4a3300";
    ctx.beginPath(); ctx.arc(cx, cy, 23, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd85c";
    ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff3a6";
    ctx.beginPath(); ctx.arc(cx, cy, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff8c00";
    ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
    // Pixel shine and spin marks
    px(o.x + 8 + ((frame >> 2) % 10), o.y + 7, 10, 3, "#fffbd1");
    px(o.x + 28 - ((frame >> 2) % 8), o.y + 34, 8, 3, "#a66a00");
    text("+100", o.x - 1, o.y - 8, 12, "#ffd85c");
  }

  function drawBoombox(o) {
    px(o.x, o.y + 6, 66, 38, "#111122");
    px(o.x + 4, o.y + 10, 58, 30, "#ffd447");
    px(o.x + 8, o.y + 16, 16, 16, "#121212");
    px(o.x + 42, o.y + 16, 16, 16, "#121212");
    px(o.x + 29, o.y + 18, 8, 3, "#111");
    px(o.x + 28, o.y + 25, 10, 4, "#111");
    px(o.x + 18, o.y, 30, 7, "#cfd2ff");
  }

  function drawObstacle(o) {
    if (o.t === "mic") drawMic(o);
    if (o.t === "cassette") drawCassette(o);
    if (o.t === "vinyl") drawVinyl(o);
    if (o.t === "boombox") drawBoombox(o);
  }

  function drawNote(n) {
    px(n.x, n.y, 5, 24, "#ffd85c");
    px(n.x + 5, n.y + 2, 12, 6, "#ffd85c");
    ctx.fillStyle = "#ffd85c";
    ctx.beginPath(); ctx.arc(n.x, n.y + 24, 8, 0, Math.PI * 2); ctx.fill();
  }

  function drawUI() {
    text("SCORE " + Math.floor(score), 22, 32, 20);
    text("HIGH " + save.high, 22, 58, 18);
    text("P PAUSE | M MUSIC | SPACE JUMP | ↓ DUCK", 585, 32, 15, "#d7d7ff");
    text("MUSIC " + (musicOn ? "ON" : "OFF"), 22, 84, 16, "#ffd85c");
    if (messageTimer > 0) {
      text(message, VIRTUAL_W / 2, 95, 24, "#00ffff", "center");
    }
    if (paused) {
      px(0, 0, VIRTUAL_W, VIRTUAL_H, "rgba(0,0,0,.55)");
      text("PAUSED", VIRTUAL_W / 2, 220, 44, "#fff", "center");
      text("Press P to continue", VIRTUAL_W / 2, 260, 20, "#00ffff", "center");
    }
  }

  function update() {
    if (state !== "play" || paused) return;

    frame++;
    score += 0.16;
    speed += 0.0009;

    if (Math.floor(score) > 0 && Math.floor(score) % 500 === 0 && messageTimer <= 0) {
      achievements.score500 = true;
      showMessage("YOU GOT RICK ROLLED!", 80);
      boostMusicEnergy();
    }

    if (score >= 1987 && !unlocked1987) {
      unlocked1987 = true;
      achievements.secret1987 = true;
      showMessage("SECRET 1987 MODE UNLOCKED", 140);
      boostMusicEnergy();
    }

    player.h = player.duck ? 40 : 58;
    player.vy += 0.72;
    player.y += player.vy;
    const floorY = groundY - player.h;
    if (player.y > floorY) {
      player.y = floorY;
      player.vy = 0;
    }

    spawnTimer--;
    if (spawnTimer <= 0) {
      addObstacle();
      spawnTimer = Math.max(56, 116 - speed * 6 - Math.random() * 28);
    }

    noteTimer--;
    if (noteTimer <= 0) {
      addNote();
      noteTimer = 145 + Math.random() * 130;
    }

    obstacles.forEach(o => o.x -= speed);
    goldRecords.forEach(g => { g.x -= speed; g.spin += 0.25; });
    notes.forEach(n => n.x -= speed);
    obstacles = obstacles.filter(o => o.x + o.w > -20);
    goldRecords = goldRecords.filter(g => g.x + g.w > -20 && !g.taken);
    notes = notes.filter(n => n.x > -30 && !n.taken);

    for (const n of notes) {
      if (player.x < n.x + 16 && player.x + player.w > n.x && player.y < n.y + 32 && player.y + player.h > n.y) {
        n.taken = true;
        score += 35;
        sfxPickup();
        achievements.collector = true;
        showMessage("+35 MUSIC NOTE", 40);
      }
    }

    for (const g of goldRecords) {
      if (collide(player, g)) {
        g.taken = true;
        score += 100;
        sfxPickup();
        boostMusicEnergy();
        showMessage("GOLDEN RECORD +100!", 80);
      }
    }

    for (const o of obstacles) {
      if (collide(player, o)) {
        state = "gameover";
        save.played++;
        save.high = Math.max(save.high, Math.floor(score));
        localStorage.setItem(saveKey, JSON.stringify(save));
        sfxCrash();
      }
    }

    if (messageTimer > 0) messageTimer--;
  }

  function renderVirtual() {
    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.translate((canvas.width - VIRTUAL_W * scale) / 2, (canvas.height - VIRTUAL_H * scale) / 2);
    ctx.scale(scale, scale);

    drawSky();
    drawCityLayer(frame * speed * 0.14, 350, "#120b30", "#3451ff", 120);
    drawCityLayer(frame * speed * 0.28, 385, "#191045", "#00ffff", 150);
    drawCityLayer(frame * speed * 0.44, 420, "#241350", "#ff2bf6", 125);
    drawCityWindowMessage(frame * speed * 0.20);
    drawGround();

    if (state === "title") {
      drawRunner();
      text("RICK ROLL RUNNER", VIRTUAL_W / 2, 130, 44, "#fff", "center");
      text("v1.14 Billboard Lyrics Edition", VIRTUAL_W / 2, 168, 20, "#00ffff", "center");
      text("Tap or press SPACE to start", VIRTUAL_W / 2, 220, 24, "#ffd85c", "center");
      text("Press M to toggle original 8-bit soundtrack", VIRTUAL_W / 2, 246, 16, "#fff", "center");
      text("Avoid microphones, cassettes, vinyls and boomboxes.", VIRTUAL_W / 2, 260, 17, "#eee", "center");
      text("Collect music notes and golden records. Duck under flying obstacles.", VIRTUAL_W / 2, 284, 17, "#eee", "center");
      text("High Score: " + save.high, VIRTUAL_W / 2, 330, 20, "#fff", "center");
      ctx.restore();
      return;
    }

    goldRecords.forEach(drawGoldenRecord);
    obstacles.forEach(drawObstacle);
    notes.forEach(drawNote);
    drawRunner();
    drawUI();

    if (state === "gameover") {
      px(0, 0, VIRTUAL_W, VIRTUAL_H, "rgba(0,0,0,.55)");
      text("GAME OVER", VIRTUAL_W / 2, 190, 46, "#fff", "center");
      text("Score: " + Math.floor(score), VIRTUAL_W / 2, 235, 24, "#ffd85c", "center");
      text("High Score: " + save.high, VIRTUAL_W / 2, 265, 20, "#00ffff", "center");
      text("Tap or SPACE to restart", VIRTUAL_W / 2, 315, 22, "#fff", "center");
    }

    ctx.restore();
  }

  function loop() {
    requestAnimationFrame(loop);
    update();
    renderVirtual();
  }

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./service-worker.js").catch(() => {}));
  }

  loop();
})();
