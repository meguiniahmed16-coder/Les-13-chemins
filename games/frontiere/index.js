// La frontière · chapitre 10, « La deuxième guerre ».
// Suivre Fadi et Samer à travers les herbes, s'arrêter quand ils s'arrêtent,
// courir quand ils courent. La chute dans la tranchée appartient au récit :
// elle arrive toujours. Aucun combat, aucune visée, aucun chronomètre.
// Adaptateur pour futurs-jeux.js : createGame({container, scene, reducedMotion, complete}).

const WALK = 78, RUN = 250, FOLLOW = 58, LOST = 430, GRACE = 0.9, CAUGHT_AFTER = 0.55;
const TRENCH_X = 3320, TRENCH_W = 118, WIRE_X = 3560, BORDER_X = 3700, CAR_STOP = 4080;
// Haltes de Fadi : x, durée, soldats qui regardent le champ.
const STOPS = [
  {x: 640, wait: 3.0, watch: false, say: 'Fadi lève la main. On écoute.'},
  {x: 1300, wait: 3.6, watch: true, say: 'Un militaire turc tourne la tête vers le champ.'},
  {x: 1960, wait: 4.0, watch: true, say: 'Nous passons entre deux militaires. Ne bouge plus.'}
];
const CHECKPOINTS = [0, 860, 1520, 2240];
const RUN_START = 2420;
const SOLDIERS = [{x: 1180}, {x: 1560}, {x: 1800}];

const C = {
  ink: '#2d4237', cream: '#f7eedb', gold: '#b99a67', earth: '#6b5138', earthDark: '#3f2e1f',
  grass: '#a99a5e', grassDark: '#7d7440', grassLight: '#cdbd7c', sky1: '#f3d7b0', sky2: '#b9c6c9'
};

export function createGame({container, reducedMotion = false, complete = () => false} = {}) {
  const doc = container.ownerDocument, win = doc.defaultView;
  const root = doc.createElement('div');
  root.className = 'frontiere-game';
  root.innerHTML = `
    <style>
      .frontiere-game{position:relative;width:100%;font-family:'DM Sans',system-ui,sans-serif;color:${C.ink};user-select:none;-webkit-user-select:none}
      .frontiere-game canvas{display:block;width:100%;touch-action:none;cursor:pointer;background:${C.sky2}}
      .frontiere-game .fr-line{position:absolute;left:12px;right:12px;top:10px;margin:0;padding:8px 12px;background:rgba(247,238,219,.9);border:1px solid ${C.gold};border-radius:6px;font-size:15px;line-height:1.35;pointer-events:none;transition:opacity .3s}
      .frontiere-game .fr-line:empty{opacity:0}
      .frontiere-game .fr-hint{position:absolute;left:0;right:0;bottom:10px;text-align:center;font-size:14px;font-weight:600;color:${C.cream};text-shadow:0 1px 3px rgba(0,0,0,.7);pointer-events:none}
      .frontiere-game .fr-card{position:absolute;inset:0;display:grid;place-items:center;background:rgba(45,66,55,.78);padding:18px}
      .frontiere-game .fr-card[hidden]{display:none}
      .frontiere-game .fr-card div{max-width:520px;background:${C.cream};border:1px solid ${C.gold};border-radius:8px;padding:20px 22px;text-align:center}
      .frontiere-game .fr-card h2{font:600 28px/1.1 'Cormorant Garamond',Georgia,serif;margin:0 0 10px}
      .frontiere-game .fr-card p{margin:0 0 12px;font-size:16px;line-height:1.45}
      .frontiere-game button{font:600 16px 'DM Sans',system-ui,sans-serif;min-height:44px;padding:0 20px;border-radius:6px;border:1px solid ${C.gold};background:${C.ink};color:${C.cream};cursor:pointer}
      .frontiere-game button:focus-visible{outline:3px solid ${C.gold};outline-offset:2px}
      @media (max-width:600px){.frontiere-game .fr-line{font-size:13px;padding:6px 9px}.frontiere-game .fr-card h2{font-size:24px}.frontiere-game .fr-card p{font-size:15px}}
    </style>
    <canvas aria-hidden="true"></canvas>
    <p class="fr-line" role="status" aria-live="polite"></p>
    <p class="fr-hint"></p>
    <div class="fr-card"><div><h2></h2><p class="fr-text"></p><button type="button"></button></div></div>`;
  container.append(root);
  const canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d');
  const lineEl = root.querySelector('.fr-line'), hintEl = root.querySelector('.fr-hint');
  const card = root.querySelector('.fr-card'), cardTitle = card.querySelector('h2'), cardText = card.querySelector('.fr-text'), cardBtn = card.querySelector('button');

  // ---------- state ----------
  let W = 800, H = 420, S = 1, raf = 0, last = 0, paused = true, destroyed = false, finished = false;
  let hold = false, keyHold = false, t = 0, shake = 0;
  const st = {};
  function reset(cp) {
    const fromRun = cp >= RUN_START - 200;
    Object.assign(st, {
      phase: fromRun ? 'walk' : 'walk', px: cp, py: 0, pAnim: 0, pMoving: false,
      fadi: {x: cp + FOLLOW * 2 + 30, anim: 0, mode: 'walk', look: 0},
      samer: {x: cp + FOLLOW + 10, anim: 0, mode: 'walk', look: 0},
      stopIdx: STOPS.findIndex(s => s.x > cp + FOLLOW * 2 + 30), stopT: 0, moveInStop: 0,
      runT: -1, runHesitate: 0, climb: 0, fallT: 0, wireT: -1, endT: -1, carX: 0, camX: cp - W * 0.3,
      checkpoint: cp, soldierLook: 0
    });
    if (st.stopIdx < 0) st.stopIdx = STOPS.length;
    say(cp === 0 ? 'Kilis, à l’aube. Fadi ouvre la marche, Samer le suit.' : 'Repris au dernier repère.');
  }
  let lineTimer = 0;
  function say(text, hold = 4) { lineEl.textContent = text; lineTimer = hold; }
  function hint(text) { if (hintEl.textContent !== text) hintEl.textContent = text; }

  function showCard(title, text, button, onClick) {
    cardTitle.textContent = title; cardText.textContent = text; cardBtn.textContent = button;
    card.hidden = false; cardBtn.onclick = () => { card.hidden = true; onClick(); canvas.focus?.(); };
    setTimeout(() => { if (!card.hidden) cardBtn.focus(); }, 30);
  }
  function fail(reason) {
    if (st.phase === 'failed') return;
    st.phase = 'failed'; hold = keyHold = false;
    const cp = CHECKPOINTS.filter(c => c <= st.px).pop() ?? 0;
    const back = st.runT >= 0 ? RUN_START - 180 : cp;
    showCard('On recommence au repère', reason, 'Reprendre', () => reset(back));
  }

  // ---------- input ----------
  const isHolding = () => hold || keyHold;
  function climbTap() {
    if (st.phase === 'trench' && st.fallT > 1.1) {
      st.climb = Math.min(1, st.climb + 0.22);
      if (st.climb >= 1) { st.phase = 'out'; say('Je me relève, je grimpe pour en sortir.'); }
    } else if (st.phase === 'wire' && st.wireT < 0) {
      st.wireT = 0; say('Il faut passer par-dessus les barbelés.');
    }
  }
  let downY = 0;
  const onDown = e => { if (paused || !card.hidden) return; hold = true; downY = e.clientY; canvas.setPointerCapture?.(e.pointerId); climbTap(); e.preventDefault(); };
  const onUp = e => { if (hold && st.phase === 'trench' && downY - e.clientY > 30) climbTap(); hold = false; };
  const onKey = (e, down) => {
    if (!card.hidden) return;
    if ([' ', 'ArrowRight', 'd', 'D'].includes(e.key)) { keyHold = down; e.preventDefault(); if (down && !e.repeat) climbTap(); }
    if (['ArrowUp', 'w', 'W', 'z', 'Z'].includes(e.key) && down && !e.repeat) { climbTap(); e.preventDefault(); }
  };
  const kd = e => onKey(e, true), ku = e => onKey(e, false);
  canvas.addEventListener('pointerdown', onDown);
  win.addEventListener('pointerup', onUp); win.addEventListener('pointercancel', onUp);
  root.tabIndex = -1;
  win.addEventListener('keydown', kd); win.addEventListener('keyup', ku);
  const blur = () => { hold = keyHold = false; };
  win.addEventListener('blur', blur);

  // ---------- layout ----------
  function resize() {
    const w = Math.max(280, container.clientWidth || 800);
    W = w; H = Math.round(Math.min(560, Math.max(330, w * 0.58)));
    const dpr = Math.min(win.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); S = H / 420;
  }
  const ro = new win.ResizeObserver(resize); ro.observe(container); resize();

  // ---------- simulation ----------
  function companions(dt) {
    const f = st.fadi, s = st.samer, stop = STOPS[st.stopIdx];
    if (st.phase === 'walk') {
      if (f.mode === 'walk') {
        f.x += WALK * 0.93 * dt;
        if (stop && f.x >= stop.x) { f.mode = 'stop'; s.mode = 'stop'; st.stopT = 0; st.moveInStop = 0; say(stop.say, stop.wait + 1); }
        if (st.stopIdx >= STOPS.length && f.x >= RUN_START) { st.phase = 'run'; st.runT = 0; f.mode = s.mode = 'run'; say('Et puis, sans prévenir, ils se mettent à courir.', 3); }
      } else if (f.mode === 'stop') {
        st.stopT += dt;
        if (stop.watch) st.soldierLook = Math.min(1, st.soldierLook + dt * 1.5);
        if (st.stopT > stop.wait) { f.mode = s.mode = 'walk'; st.stopIdx++; st.soldierLook = 0; say('Samer fait un signe de la tête : on repart.', 2.5); }
      }
      if (s.mode === 'walk') s.x = Math.min(s.x + WALK * 0.95 * dt, f.x - FOLLOW);
      f.look = f.mode === 'stop' ? Math.sin(t * 2.2) : 0;
      s.look = f.mode === 'stop' ? -0.6 : 0;
    } else if (st.phase === 'run' || st.phase === 'trench' || st.phase === 'out') {
      const goal = TRENCH_X + TRENCH_W + 70;
      if (f.x < goal) f.x = Math.min(goal, f.x + RUN * 0.96 * dt);
      if (s.x < goal - 40) s.x = Math.min(goal - 40, s.x + RUN * 0.95 * dt);
      f.mode = f.x >= goal ? 'wait' : 'run'; s.mode = s.x >= goal - 40 ? 'wait' : 'run';
    } else if (st.phase === 'wire' || st.phase === 'syria' || st.phase === 'end') {
      const goalF = st.phase === 'wire' ? WIRE_X + 70 : CAR_STOP - 150, goalS = goalF - 52;
      const sp = WALK * dt;
      if (f.x < goalF) f.x = Math.min(goalF, f.x + sp); if (s.x < goalS) s.x = Math.min(goalS, s.x + sp);
      f.mode = f.x < goalF ? 'walk' : 'wait'; s.mode = s.x < goalS ? 'walk' : 'wait';
    }
    for (const c of [f, s]) if (c.mode === 'walk' || c.mode === 'run') c.anim += dt * (c.mode === 'run' ? 11 : 6.5);
  }
  function player(dt) {
    const holding = isHolding();
    if (st.phase === 'walk') {
      const limit = st.samer.x - FOLLOW;
      st.pMoving = holding && st.px < limit - 1;
      if (st.pMoving) { st.px = Math.min(limit, st.px + WALK * dt); st.pAnim += dt * 6.5; }
      const stop = STOPS[st.stopIdx];
      if (st.fadi.mode === 'stop' && st.stopT > GRACE && holding) {
        st.moveInStop += dt;
        if (st.moveInStop > CAUGHT_AFTER) fail(stop.watch ? 'Tu as bougé pendant que le militaire regardait. Fadi et Samer s’étaient arrêtés : observe-les, et attends qu’ils repartent.' : 'Fadi avait levé la main. Quand ils s’arrêtent, tu t’arrêtes aussi.');
      }
      if (st.fadi.mode === 'walk' && st.samer.x - st.px > LOST) fail('Les herbes hautes se sont refermées : tu les as perdus de vue. Quand ils repartent, suis-les.');
      for (const c of CHECKPOINTS) if (c > st.checkpoint && st.px >= c) { st.checkpoint = c; if (c > 0) say('Repère atteint.', 1.8); }
    } else if (st.phase === 'run') {
      st.runT += dt;
      if (holding) { st.px += RUN * dt; st.pAnim += dt * 11; st.runHesitate = 0; }
      else if (st.runT > 1.4) st.runHesitate += dt;
      if (st.runHesitate > 1.2 || st.samer.x - st.px > LOST + 120) fail('Ils couraient, et tu es resté sur place. Au signal, cours avec eux : maintiens appuyé.');
      if (st.px >= TRENCH_X + 20) { st.phase = 'trench'; st.fallT = 0; st.climb = 0; shake = reducedMotion ? 0 : 1; say('Je filme en courant. Je ne vois pas la tranchée. Je m’écroule au fond.', 4); }
    } else if (st.phase === 'trench') {
      st.fallT += dt;
      st.px = Math.min(TRENCH_X + TRENCH_W / 2, st.px + 60 * dt);
    } else if (st.phase === 'out') {
      st.px += WALK * 1.1 * dt; st.pAnim += dt * 6.5;
      if (st.px >= WIRE_X - 40) { st.phase = 'wire'; st.wireT = -1; }
    } else if (st.phase === 'wire') {
      if (st.wireT >= 0) {
        st.wireT += dt; st.px = WIRE_X - 40 + Math.min(1, st.wireT / 1.2) * 90; st.pAnim += dt * 4;
        if (st.wireT > 1.3) { st.phase = 'syria'; say('Nous sommes en territoire syrien.', 4); }
      }
    } else if (st.phase === 'syria') {
      const goal = CAR_STOP - 260;
      if (st.px < goal) { st.px = Math.min(goal, st.px + WALK * dt); st.pAnim += dt * 6.5; }
      else { st.phase = 'end'; st.endT = 0; st.carX = CAR_STOP + W; }
    } else if (st.phase === 'end') {
      st.endT += dt;
      st.carX = Math.max(CAR_STOP, st.carX - 190 * dt);
      if (st.endT > 1 && st.endT - dt <= 1) say('Quelques minutes plus tard, une Renault 12 apparaît. À son bord, deux hommes.', 5);
      if (st.endT > 6 && st.endT - dt <= 6) say('Fadi prend la parole. Le visage du conducteur s’illumine : son nom est très célèbre dans la région.', 6);
      if (st.endT > 12 && !finished) {
        finished = true;
        showCard('La frontière', 'J’ai bien fait d’engager ce mec. Tu as traversé en restant avec eux : en t’arrêtant quand ils s’arrêtaient, en courant quand ils couraient.', 'Terminer la scène', () => complete());
      }
    }
  }
  function hints() {
    if (!card.hidden) return hint('');
    const touch = win.matchMedia?.('(pointer: coarse)').matches;
    const holdWord = touch ? 'Maintiens le doigt' : 'Maintiens appuyé (souris ou espace)';
    if (st.phase === 'walk') hint(st.fadi.mode === 'stop' ? 'Ils se sont arrêtés. Relâche et attends.' : holdWord + ' pour avancer, relâche pour attendre.');
    else if (st.phase === 'run') hint(isHolding() ? '' : 'Cours ! ' + holdWord + '.');
    else if (st.phase === 'trench') hint(st.fallT > 1.1 ? (touch ? 'Tape plusieurs fois, ou glisse vers le haut, pour grimper.' : 'Tape plusieurs fois (clic, espace ou flèche haut) pour grimper.') : '');
    else if (st.phase === 'wire') hint(st.wireT < 0 ? 'Touche une fois pour enjamber les barbelés.' : '');
    else hint('');
  }

  // ---------- drawing ----------
  const groundY = () => H * 0.8;
  const sx = x => (x - st.camX) * S;
  function rng(i) { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); }
  function drawSky() {
    const g = ctx.createLinearGradient(0, 0, 0, H * 0.7);
    g.addColorStop(0, '#9fb3bc'); g.addColorStop(0.55, C.sky1); g.addColorStop(1, '#f6e3c2');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,236,200,.85)'; ctx.beginPath(); ctx.arc(W * 0.78 - st.camX * S * 0.02, H * 0.42, 26 * S, 0, 7); ctx.fill();
  }
  function hills(par, base, amp, color, seed) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W + 20; x += 20) {
      const wx = (x / S + st.camX * par) / 160 + seed;
      ctx.lineTo(x, base - (Math.sin(wx) * 0.6 + Math.sin(wx * 2.3 + 1) * 0.3) * amp * S);
    }
    ctx.lineTo(W, H); ctx.fill();
  }
  function drawFar() {
    hills(0.15, H * 0.6, 22, '#b7b7a0', 0); hills(0.3, H * 0.66, 16, '#a9a580', 3);
    // poste de douane au loin
    const px = (1600 - st.camX * 0.3) * S;
    ctx.fillStyle = '#857f69'; ctx.fillRect(px, H * 0.6 - 26 * S, 70 * S, 26 * S);
    ctx.fillRect(px + 80 * S, H * 0.6 - 46 * S, 10 * S, 46 * S); ctx.fillRect(px + 72 * S, H * 0.6 - 54 * S, 26 * S, 10 * S);
    ctx.fillStyle = '#9c9580'; ctx.fillRect(px - 260 * S, H * 0.6 - 4 * S, 600 * S, 3 * S);
  }
  function drawGround() {
    const gy = groundY();
    ctx.fillStyle = C.grassDark; ctx.fillRect(0, gy - 6 * S, W, H - gy + 6 * S);
    // tranchée
    const tx = sx(TRENCH_X), tw = TRENCH_W * S, depth = 70 * S;
    if (tx < W && tx + tw > 0) {
      ctx.fillStyle = C.earthDark; ctx.beginPath(); ctx.moveTo(tx, gy - 4 * S); ctx.lineTo(tx + 22 * S, gy + depth); ctx.lineTo(tx + tw - 22 * S, gy + depth); ctx.lineTo(tx + tw, gy - 4 * S); ctx.fill();
      ctx.fillStyle = C.earth; ctx.beginPath(); ctx.moveTo(tx + tw, gy - 4 * S); ctx.lineTo(tx + tw - 22 * S, gy + depth); ctx.lineTo(tx + tw - 8 * S, gy + depth); ctx.lineTo(tx + tw + 6 * S, gy - 2 * S); ctx.fill();
    }
    // chemin de terre côté syrien
    const sxp = sx(BORDER_X);
    if (sxp < W) { ctx.fillStyle = '#b39a6c'; ctx.fillRect(Math.max(0, sxp), gy - 2 * S, W, 10 * S); }
  }
  function grassLayer(par, density, hMin, hMax, color, yOff, seedBase) {
    const gy = groundY() + yOff * S, start = Math.floor((st.camX * par) / density) - 2, n = Math.ceil(W / S / density) + 4;
    ctx.strokeStyle = color; ctx.lineWidth = 2.2 * S; ctx.lineCap = 'round';
    for (let i = start; i < start + n; i++) {
      const wx = i * density;
      if (par === 1 && wx > TRENCH_X - 6 && wx < TRENCH_X + TRENCH_W + 6) continue;
      if (wx > BORDER_X + 40) continue;
      const x = (wx - st.camX * par) * S, r = rng(i + seedBase), h = (hMin + r * (hMax - hMin)) * S;
      const sway = reducedMotion ? 0 : Math.sin(t * 1.3 + i * 0.7) * 3 * S;
      const bend = (10 + r * 14) * S + sway;
      ctx.beginPath(); ctx.moveTo(x, gy); ctx.quadraticCurveTo(x + bend * 0.2, gy - h * 0.6, x + bend, gy - h); ctx.stroke();
    }
  }
  function drawWire() {
    const x = sx(WIRE_X), gy = groundY();
    if (x < -60 || x > W + 60) return;
    ctx.strokeStyle = '#4a4a44'; ctx.lineWidth = 3 * S;
    for (const o of [-30, 30]) { ctx.beginPath(); ctx.moveTo(x + o * S, gy); ctx.lineTo(x + o * S, gy - 46 * S); ctx.stroke(); }
    ctx.lineWidth = 1.4 * S; ctx.strokeStyle = '#5d5d55';
    for (let k = 0; k < 3; k++) {
      ctx.beginPath(); const y = gy - (12 + k * 13) * S;
      for (let i = 0; i <= 12; i++) ctx.lineTo(x + (-34 + i * 5.7) * S, y + (i % 2 ? -3 : 3) * S);
      ctx.stroke();
    }
  }
  function drawSoldier(o, i) {
    const x = (o.x - st.camX * 0.82) * S, base = groundY() - 34 * S, Z = S * 1.25;
    if (x < -60 || x > W + 60) return;
    const near = STOPS[st.stopIdx]?.watch && st.fadi.mode === 'stop';
    const facing = near ? st.soldierLook : 0;
    if (facing > 0.05) { // regard tourné vers le champ
      ctx.fillStyle = `rgba(255,236,170,${0.32 * facing})`;
      ctx.beginPath(); ctx.moveTo(x, base - 39 * Z); ctx.lineTo(x - 190 * S, H); ctx.lineTo(x + 30 * S, H); ctx.fill();
    }
    ctx.fillStyle = '#4e5640';
    ctx.fillRect(x - 5 * Z, base - 34 * Z, 10 * Z, 22 * Z);
    ctx.fillRect(x - 5 * Z, base - 12 * Z, 4 * Z, 12 * Z); ctx.fillRect(x + 1 * Z, base - 12 * Z, 4 * Z, 12 * Z);
    ctx.beginPath(); ctx.arc(x - facing * 2 * Z, base - 39 * Z, 5 * Z, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x - facing * 2 * Z, base - 42 * Z, 6.5 * Z, 3.5 * Z, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#3b3f30'; ctx.lineWidth = 2 * Z; ctx.beginPath(); ctx.moveTo(x - 6 * Z, base - 32 * Z); ctx.lineTo(x + 2 * Z, base - 14 * Z); ctx.stroke();
  }
  function person(xw, y, anim, mode, look, kind, alpha = 1) {
    const x = sx(xw), gy = groundY() + y * S;
    if (x < -60 || x > W + 60) return;
    const Z = S * 1.4;
    ctx.save(); ctx.globalAlpha = alpha;
    const crouch = mode === 'stop' ? 1 : 0, runK = mode === 'run' ? 1 : 0;
    const k = kind === 'samer' ? 1.12 : kind === 'fadi' ? 0.96 : 1;
    const body = kind === 'samer' ? '#3f5a3c' : kind === 'fadi' ? '#5d6670' : '#7a4a2e';
    const legL = Math.sin(anim) * (mode === 'walk' ? 0.5 : runK ? 0.9 : 0), legR = -legL;
    const hip = gy - (30 - crouch * 12) * Z * k, sh = hip - (26 - crouch * 4) * Z * k, lean = (runK * 8 + crouch * 6) * Z;
    ctx.strokeStyle = '#33302a'; ctx.lineWidth = 6 * Z * k; ctx.lineCap = 'round';
    for (const [i, a] of [legL, legR].entries()) {
      ctx.beginPath(); ctx.moveTo(x, hip);
      if (crouch) { const o = i ? -5 : 4; ctx.lineTo(x + (11 + o) * Z * k, hip + 4 * Z * k); ctx.lineTo(x + (2 + o) * Z * k, gy); }
      else { ctx.lineTo(x + Math.sin(a) * 14 * Z * k, hip + 15 * Z * k); ctx.lineTo(x + Math.sin(a) * 18 * Z * k, gy); }
      ctx.stroke();
    }
    ctx.strokeStyle = body; ctx.lineWidth = 13 * Z * k;
    ctx.beginPath(); ctx.moveTo(x, hip); ctx.lineTo(x + lean, sh); ctx.stroke();
    if (kind === 'ahmed') { ctx.fillStyle = '#5b4632'; ctx.fillRect(x + lean - 13 * Z, sh + 2 * Z, 8 * Z, 18 * Z); } // sac à dos
    if (kind === 'fadi') { ctx.strokeStyle = '#b99a67'; ctx.lineWidth = 4 * Z; ctx.beginPath(); ctx.moveTo(x + lean - 5 * Z, sh + 3 * Z); ctx.lineTo(x + lean + 5 * Z, sh + 3 * Z); ctx.stroke(); }
    // bras
    ctx.strokeStyle = body; ctx.lineWidth = 5 * Z * k;
    const armA = mode === 'walk' || runK ? Math.sin(anim) * (runK ? 1.1 : 0.5) : 0;
    const raise = kind === 'fadi' && crouch && st.stopT < 1.6 && st.phase === 'walk';
    ctx.beginPath(); ctx.moveTo(x + lean, sh + 3 * Z);
    if (raise) ctx.lineTo(x + lean + 8 * Z, sh - 18 * Z);
    else if (kind === 'ahmed' && st.phase === 'run') ctx.lineTo(x + lean + 16 * Z, sh + 8 * Z);
    else ctx.lineTo(x + lean + Math.sin(armA) * 14 * Z, sh + 22 * Z * k);
    ctx.stroke();
    if (kind === 'ahmed') { ctx.fillStyle = '#222'; const cx = st.phase === 'run' ? x + lean + 16 * Z : x + lean + Math.sin(armA) * 14 * Z; const cy = st.phase === 'run' ? sh + 4 * Z : sh + 20 * Z * k; ctx.fillRect(cx - 4 * Z, cy - 3 * Z, 9 * Z, 7 * Z); ctx.fillStyle = '#556'; ctx.fillRect(cx + 5 * Z, cy - 1.5 * Z, 3 * Z, 3 * Z); }
    // tête
    const hx = x + lean + look * 2 * Z, hy = sh - 10 * Z * k;
    ctx.fillStyle = '#b98763'; ctx.beginPath(); ctx.arc(hx, hy, 8 * Z * k, 0, 7); ctx.fill();
    ctx.fillStyle = kind === 'ahmed' ? '#2a2018' : '#1f1a16';
    ctx.beginPath(); ctx.arc(hx - look * 1.5 * Z, hy - 3 * Z * k, 8.2 * Z * k, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
    if (kind === 'samer') { ctx.beginPath(); ctx.arc(hx + 1 * Z, hy + 3 * Z, 6.5 * Z, 0.1, Math.PI - 0.1); ctx.fill(); }
    ctx.restore();
  }
  function drawCar() {
    if (st.phase !== 'end') return;
    const x = sx(st.carX), gy = groundY();
    ctx.fillStyle = '#d8c9a0'; ctx.fillRect(x, gy - 34 * S, 120 * S, 22 * S);
    ctx.beginPath(); ctx.moveTo(x + 22 * S, gy - 34 * S); ctx.lineTo(x + 34 * S, gy - 54 * S); ctx.lineTo(x + 86 * S, gy - 54 * S); ctx.lineTo(x + 100 * S, gy - 34 * S); ctx.fill();
    ctx.fillStyle = '#8fa3a8'; ctx.fillRect(x + 37 * S, gy - 51 * S, 22 * S, 15 * S); ctx.fillRect(x + 62 * S, gy - 51 * S, 22 * S, 15 * S);
    ctx.fillStyle = '#2b2622'; ctx.beginPath(); ctx.arc(x + 48 * S, gy - 43 * S, 5 * S, 0, 7); ctx.arc(x + 73 * S, gy - 43 * S, 5 * S, 0, 7); ctx.fill();
    ctx.fillStyle = '#222'; for (const o of [24, 96]) { ctx.beginPath(); ctx.arc(x + o * S, gy - 10 * S, 10 * S, 0, 7); ctx.fill(); }
    if (st.endT > 6) { ctx.fillStyle = 'rgba(255,230,150,.6)'; ctx.beginPath(); ctx.arc(x + 48 * S, gy - 43 * S, 9 * S, 0, 7); ctx.fill(); }
  }
  function drawViewfinder() {
    if (st.phase !== 'run') return;
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2;
    const m = 18, L = 26;
    for (const [x, y, dx, dy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) { ctx.beginPath(); ctx.moveTo(x + dx * L, y); ctx.lineTo(x, y); ctx.lineTo(x, y + dy * L); ctx.stroke(); }
    if (Math.floor(t * 2) % 2) { ctx.fillStyle = '#d2342a'; ctx.beginPath(); ctx.arc(W - 60, 52, 6, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#fff'; ctx.font = '600 13px DM Sans, sans-serif'; ctx.fillText('REC', W - 50, 57);
    ctx.restore();
  }
  function draw() {
    // camera
    let target = st.px - W / S * 0.32;
    if (st.phase === 'end') target = Math.min(st.px - W / S * 0.25, CAR_STOP + 120 - W / S);
    st.camX += (target - st.camX) * Math.min(1, 0.08 * 60 / 60);
    const trenchDrop = st.phase === 'trench' ? Math.min(1, st.fallT * 3) * (1 - st.climb) * 46 : 0;
    ctx.save();
    if (shake > 0) { ctx.translate((Math.random() - 0.5) * 10 * shake, (Math.random() - 0.5) * 10 * shake); }
    if (st.phase === 'run' && !reducedMotion) { ctx.translate(W / 2, H / 2); ctx.rotate(Math.sin(t * 9) * 0.012); ctx.translate(-W / 2, -H / 2); }
    ctx.translate(0, -trenchDrop * S * 0.6);
    drawSky(); drawFar();
    SOLDIERS.forEach(drawSoldier);
    drawGround();
    grassLayer(0.85, 9, 26, 46, C.grassDark, -10, 50);
    grassLayer(1, 7, 34, 58, C.grass, 0, 0);
    drawWire(); drawCar();
    // personnages
    const dist = st.samer.x - st.px, fade = st.phase === 'walk' ? Math.max(0.15, Math.min(1, 1.25 - dist / LOST)) : 1;
    person(st.fadi.x, 0, st.fadi.anim, st.fadi.mode, st.fadi.look, 'fadi', fade);
    person(st.samer.x, 0, st.samer.anim, st.samer.mode, st.samer.look, 'samer', fade);
    let pMode = st.phase === 'run' ? 'run' : (st.pMoving || st.phase === 'out' || st.phase === 'syria' || (st.phase === 'wire' && st.wireT >= 0)) ? 'walk' : 'idle';
    let py = 0;
    if (st.phase === 'trench') { py = Math.min(1, st.fallT * 3) * (1 - st.climb) * 62; pMode = st.fallT < 0.4 ? 'run' : 'idle'; }
    if (st.phase === 'wire' && st.wireT >= 0) py = -Math.sin(Math.min(1, st.wireT / 1.2) * Math.PI) * 16;
    if (st.fadi.mode === 'stop' && !st.pMoving && st.phase === 'walk') pMode = 'stop';
    person(st.px, py, st.pAnim, pMode, 0, 'ahmed');
    grassLayer(1.25, 11, 40, 70, C.grassLight, 30, 99); // herbes au premier plan
    grassLayer(1.5, 8, 30, 60, C.grassDark, 70, 7);
    ctx.restore();
    drawViewfinder();
  }

  // ---------- loop ----------
  function frame(now) {
    if (destroyed) return;
    raf = win.requestAnimationFrame(frame);
    if (paused) { last = now; return; }
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; t += dt;
    if (card.hidden && st.phase !== 'failed') { companions(dt); player(dt); }
    if (lineTimer > 0) { lineTimer -= dt; if (lineTimer <= 0 && st.phase !== 'end') lineEl.textContent = ''; }
    shake = Math.max(0, shake - dt * 1.6);
    hints(); draw();
  }

  reset(0);
  draw();
  showCard('La frontière', 'Kilis, à l’aube. Toi, tu as un passeport ; eux n’en ont pas. Tu as choisi de passer par les champs avec Fadi et Samer. Observe-les : tu ne sais pas où est le danger, eux le savent.', 'Commencer', () => {});

  return {
    start() { paused = false; last = 0; if (!raf) raf = win.requestAnimationFrame(frame); },
    pause() { paused = true; hold = keyHold = false; },
    resume() { paused = false; last = 0; },
    destroy() {
      destroyed = true; paused = true; win.cancelAnimationFrame(raf); ro.disconnect();
      canvas.removeEventListener('pointerdown', onDown); win.removeEventListener('pointerup', onUp); win.removeEventListener('pointercancel', onUp);
      win.removeEventListener('keydown', kd); win.removeEventListener('keyup', ku); win.removeEventListener('blur', blur);
      root.remove();
    },
    // Accès de test, sans effet sur la sauvegarde.
    _debug: {state: () => st, jump(cp) { card.hidden = true; reset(cp); }, setPhase(p, x) { card.hidden = true; st.phase = p; if (x !== undefined) { st.px = x; st.fadi.x = x + 200; st.samer.x = x + 150; } }}
  };
}
