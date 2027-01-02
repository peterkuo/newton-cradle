'use strict';

(() => {
  const el = id => document.getElementById(id);
  const langStorageKey = 'newton-cradle.language';
  const soundStorageKey = 'newton-cradle.sound';

  const stage = el('stage');
  let __swGLCache = null;
  let __swPaceId = 0;
  function __isSwGL() {
    if (__swGLCache !== null) return __swGLCache;
    try {
      const c = document.createElement('canvas');
      const g = c.getContext('webgl2') || c.getContext('webgl');
      if (!g) { __swGLCache = true; return true; }
      const dbg = g.getExtension('WEBGL_debug_renderer_info');
      const r = String((dbg && g.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) || g.getParameter(g.RENDERER) || '');
      const lose = g.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      __swGLCache = /swiftshader|subzero|llvmpipe|software|basic render|warp/i.test(r);
    } catch { __swGLCache = false; }
    return __swGLCache;
  }
  function __scheduleNextTick(fn) {
    if (__isSwGL()) {
      if (!__swPaceId) {
        __swPaceId = setTimeout(() => {
          __swPaceId = 0;
          if (!document.hidden && document.visibilityState !== 'hidden' && !rafId) rafId = requestAnimationFrame(fn);
        }, 28);
      }
      return 0;
    }
    return requestAnimationFrame(fn);
  }
  const chrome = el('chrome');
  const language = el('language');
  const dialog = el('helpDialog');
  const toast = el('toast');
  const soundBtn = el('soundBtn');
  const soundState = el('soundState');
  const soundWave1 = el('soundWave1');
  const soundWave2 = el('soundWave2');
  const soundSlash = el('soundSlash');
  const calmBtn = el('calmBtn');
  const fullscreenBtn = el('fullscreenBtn');
  const fullscreenLabel = el('fullscreenLabel');
  const shareBtn = el('share');

  // --- Toast (Top Layer R098) ---
  let toastTimer = 0;
  function showToast(message, durationMs = 1800) {
    if (!toast) return;
    clearTimeout(toastTimer);
    toast.textContent = String(message ?? '');
    if (typeof toast.showPopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      try { toast.showPopover(); } catch {}
    }
    toast.classList.add('show');
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
      if (typeof toast.hidePopover === 'function') {
        try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      }
    }, durationMs);
  }

  // --- Preferences & Language (R233 / R042 / R100) ---
  let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  if (!choice) {
    try { choice = matchLanguage(localStorage.getItem(langStorageKey)); } catch {}
  }

  let soundEnabled = true;
  try {
    const savedSound = localStorage.getItem(soundStorageKey);
    if (savedSound === '0') soundEnabled = false;
    else if (savedSound === '1') soundEnabled = true;
  } catch {}

  const verText = typeof RELEASE === 'string' ? RELEASE : 'v001';
  el('version').textContent = verText;
  const dialogVersion = el('dialogVersion');
  if (dialogVersion) dialogVersion.textContent = verText;

  language.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) {
    language.add(new Option(text.name, code));
  }

  function currentLang() {
    return choice || detectLanguage(navigator.languages, navigator.language);
  }

  function isFullscreenActive() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function syncSoundUI() {
    const t = messages[currentLang()] || messages.en;
    soundBtn.setAttribute('aria-pressed', soundEnabled ? 'true' : 'false');
    soundState.dataset.text = soundEnabled ? 'soundOn' : 'soundOff';
    soundState.textContent = soundEnabled ? t.soundOn : t.soundOff;
    if (soundWave1) soundWave1.toggleAttribute('hidden', !soundEnabled);
    if (soundWave2) soundWave2.toggleAttribute('hidden', !soundEnabled);
    if (soundSlash) soundSlash.toggleAttribute('hidden', soundEnabled);
  }

  function syncFullscreenUI() {
    if (!fullscreenBtn) return;
    const supported = Boolean(document.fullscreenEnabled || document.webkitFullscreenEnabled);
    fullscreenBtn.hidden = !supported;
    if (!supported) return;
    const t = messages[currentLang()] || messages.en;
    const active = isFullscreenActive();
    fullscreenLabel.dataset.text = active ? 'fullscreenExit' : 'fullscreenEnter';
    fullscreenLabel.textContent = active ? t.fullscreenExit : t.fullscreenEnter;
  }

  function translate() {
    const code = currentLang();
    const t = messages[code] || messages.en;
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = t.title;
    language.options[0].textContent = t.auto;
    language.value = choice || 'auto';
    for (const id of ['language', 'help', 'close']) {
      const node = el(id);
      if (node && t[id]) node.setAttribute('aria-label', t[id]);
    }
    if (stage && t.stageAria) stage.setAttribute('aria-label', t.stageAria);
    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (t[key]) node.textContent = t[key];
    }
    syncSoundUI();
    syncFullscreenUI();
    const moreApps = el('moreApps');
    if (moreApps) moreApps.setAttribute('aria-label', t.moreAppsAria);
    const fb = el('feedback');
    if (fb) {
      const params = new URLSearchParams({ app: 'newton-cradle', v: verText, lang: code });
      fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
    }
  }

  language.onchange = () => {
    choice = matchLanguage(language.value);
    try {
      if (choice) localStorage.setItem(langStorageKey, choice);
      else localStorage.removeItem(langStorageKey);
    } catch {}
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  };
  window.addEventListener('languagechange', () => { if (!choice) translate(); });

  // --- Immersive Auto-Fade Chrome (Creator Approved Exception + R243/R244 Accessible) ---
  let chromeTimer = 0;
  function canAutoHideChrome() {
    if (dialog && dialog.open) return false;
    if (chrome && chrome.contains(document.activeElement)) return false;
    return true;
  }
  function hideChrome() {
    clearTimeout(chromeTimer);
    if (!canAutoHideChrome()) return;
    chrome.classList.add('is-immersive');
  }
  function scheduleChromeHide(delayMs = 3000) {
    clearTimeout(chromeTimer);
    chromeTimer = setTimeout(() => {
      if (canAutoHideChrome()) chrome.classList.add('is-immersive');
    }, delayMs);
  }
  let stageWakeSuppressUntil = 0;
  function wakeChrome(delayMs = 3200) {
    if (chrome.classList.contains('is-immersive')) stageWakeSuppressUntil = performance.now() + 140;
    chrome.classList.remove('is-immersive');
    scheduleChromeHide(delayMs);
  }

  chrome.addEventListener('focusin', () => {
    chrome.classList.remove('is-immersive');
    clearTimeout(chromeTimer);
  });
  chrome.addEventListener('focusout', () => {
    scheduleChromeHide(3000);
  });

  const helpEl = el('help');
  helpEl.addEventListener('pointerdown', () => {
    helpEl.dataset.pointerOpen = '1';
    clearTimeout(chromeTimer);
    chrome.classList.remove('is-immersive');
  });
  helpEl.onclick = e => {
    if (e && e.detail > 0 && helpEl.dataset.pointerOpen !== '1' && performance.now() < stageWakeSuppressUntil) {
      return;
    }
    clearTimeout(chromeTimer);
    chrome.classList.remove('is-immersive');
    dialog.showModal();
    if (helpEl.dataset.pointerOpen === '1') {
      delete helpEl.dataset.pointerOpen;
      helpEl.blur();
    }
  };

  dialog.addEventListener('close', () => {
    if (document.activeElement === helpEl) helpEl.blur();
    queueMicrotask(() => {
      if (document.activeElement === helpEl) helpEl.blur();
      scheduleChromeHide(2600);
    });
    scheduleChromeHide(2600);
    requestFrame();
  });

  // Backdrop click closes dialog cleanly using bounding rect check
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    const inside = event.clientX >= r.left && event.clientX <= r.right &&
      event.clientY >= r.top && event.clientY <= r.bottom;
    if (!inside) dialog.close();
  });

  // --- Real Photo Optical Backdrop & Framing Lock (v002) ---
  const backdrop = typeof createRealBackdrop === 'function' ? createRealBackdrop({
    slug: 'newton-cradle',
    mode: 'webgl',
    dialog,
    stageEl: stage,
    showToast,
    onChange: () => requestFrame(),
    onEnterFraming: () => hideChrome(),
    onExitFraming: () => scheduleChromeHide(2600)
  }) : null;

  // --- Procedural Web Audio Steel Sphere Clack Synthesizer (R192 / R194) ---
  let audioCtx = null;
  let audioUnlocked = false;
  let audioSuspendTimer = 0;
  let lastClackAtMs = -100;
  let pendingPeakImpact = 0;
  let pendingMultiHit = 0;
  let clackFlushTimer = 0;

  function ensureAudioUnlocked() {
    audioUnlocked = true;
    if (!soundEnabled) return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      try { audioCtx = new Ctx(); } catch { return null; }
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    scheduleAudioIdleSuspend();
    return audioCtx;
  }

  function scheduleAudioIdleSuspend() {
    clearTimeout(audioSuspendTimer);
    audioSuspendTimer = setTimeout(() => {
      if (!audioCtx || audioCtx.state !== 'running') return;
      if (activePointers.size === 0 && !isMotionActive()) {
        audioCtx.suspend().catch(() => {});
      } else {
        scheduleAudioIdleSuspend();
      }
    }, 1800);
  }

  function triggerSteelClack(impactSpeed, multiCount = 1) {
    if (!soundEnabled || !audioUnlocked) return;
    const ctx = ensureAudioUnlocked();
    if (!ctx || ctx.state !== 'running') return;

    const norm = Math.min(1, Math.max(0, (impactSpeed - 0.14) / 5.6));
    if (norm <= 0.004) return;

    const now = ctx.currentTime;
    const gainScale = Math.min(0.42, 0.025 + Math.pow(norm, 1.12) * 0.36);

    const emitStrike = (t0, amp) => {
      // 1. Sub-millisecond hardened steel Hertzian contact click
      const clickDur = 0.0028;
      const sampleCount = Math.max(8, Math.floor(ctx.sampleRate * clickDur));
      const buf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        const u = i / sampleCount;
        const env = Math.exp(-u * 7.5) * Math.sin(u * Math.PI * 3.0);
        ch[i] = (env * 0.78 + (Math.random() * 2 - 1) * Math.exp(-u * 11.0) * 0.34);
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = buf;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2900 + norm * 2400, t0);
      bp.Q.setValueAtTime(1.4, t0);

      const clickGain = ctx.createGain();
      clickGain.gain.setValueAtTime(amp * 0.95, t0);
      clickGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.008);

      noiseSrc.connect(bp);
      bp.connect(clickGain);
      clickGain.connect(ctx.destination);
      noiseSrc.start(t0);
      noiseSrc.stop(t0 + 0.01);

      // 2. Inharmonic spheroidal vibration modes of solid bearing steel
      const modes = [
        [4280, 0.34, 0.019],
        [6340, 0.26, 0.015],
        [9120, 0.18 * (0.45 + 0.55 * norm), 0.011],
        [12450, 0.11 * norm, 0.008]
      ];
      for (let m = 0; m < modes.length; m++) {
        const [freq, weight, decay] = modes[m];
        if (weight <= 0.003) continue;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * (0.992 + norm * 0.016), t0);
        const peak = Math.max(0.0002, amp * weight);
        g.gain.setValueAtTime(peak, t0);
        g.gain.exponentialRampToValueAtTime(0.00008, t0 + decay);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + decay + 0.003);
      }
    };

    emitStrike(now, gainScale);
    if (multiCount > 1 && gainScale > 0.06) {
      // Subtle 1.3ms acoustic wave transit doublet across intermediate spheres
      emitStrike(now + 0.0014, gainScale * 0.36);
    }
  }

  function queueImpactSound(relVel) {
    if (!soundEnabled || !audioUnlocked || relVel < 0.15) return;
    if (relVel > pendingPeakImpact) pendingPeakImpact = relVel;
    pendingMultiHit++;
    if (clackFlushTimer) return;
    const elapsed = performance.now() - lastClackAtMs;
    const waitMs = elapsed < 11 ? 11 - elapsed : 2;
    clackFlushTimer = setTimeout(() => {
      clackFlushTimer = 0;
      const speed = pendingPeakImpact;
      const count = pendingMultiHit;
      pendingPeakImpact = 0;
      pendingMultiHit = 0;
      lastClackAtMs = performance.now();
      triggerSteelClack(speed, count);
    }, waitMs);
  }

  soundBtn.onclick = () => {
    soundEnabled = !soundEnabled;
    try { localStorage.setItem(soundStorageKey, soundEnabled ? '1' : '0'); } catch {}
    syncSoundUI();
    const t = messages[currentLang()] || messages.en;
    if (soundEnabled) {
      const ctx = ensureAudioUnlocked();
      if (ctx) {
        if (ctx.state === 'running') triggerSteelClack(2.6, 1);
        else ctx.resume().then(() => triggerSteelClack(2.6, 1)).catch(() => {});
      }
      showToast(t.soundToastOn);
    } else {
      if (audioCtx && audioCtx.state === 'running') {
        audioCtx.suspend().catch(() => {});
      }
      showToast(t.soundToastOff);
    }
  };

  if (fullscreenBtn) {
    syncFullscreenUI();
    fullscreenBtn.onclick = async () => {
      try {
        if (isFullscreenActive()) {
          if (document.exitFullscreen) await document.exitFullscreen();
          else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        } else {
          const root = document.documentElement;
          if (root.requestFullscreen) await root.requestFullscreen();
          else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
        }
      } catch {}
      syncFullscreenUI();
    };
    document.addEventListener('fullscreenchange', syncFullscreenUI);
    document.addEventListener('webkitfullscreenchange', syncFullscreenUI);
  }

  if (shareBtn) {
    shareBtn.onclick = async () => {
      const t = messages[currentLang()] || messages.en;
      const url = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : '';
      const title = t.title || document.title;
      const text = t.shareText || title;
      const summary = url ? `${text} ${url}` : text;
      if (typeof navigator.share === 'function') {
        try {
          await navigator.share(url ? { title, text, url } : { title, text });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        try {
          await navigator.clipboard.writeText(summary);
          showToast(t.shareCopied);
          return;
        } catch {}
      }
      try {
        const area = document.createElement('textarea');
        area.value = summary;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.append(area);
        area.select();
        const ok = document.execCommand('copy');
        area.remove();
        showToast(ok ? t.shareCopied : t.shareFailed);
      } catch {
        showToast(t.shareFailed);
      }
    };
  }

  // --- Newton's Cradle 3D Geometry & Hertzian Multi-Sphere Physics ---
  const BALL_COUNT = 5;
  const R_BALL = 0.22;
  const SPACING = 0.4432; // 0.7% hairline separation for ultra-crisp 1..4 solitary momentum transfer
  const Y_RAIL = 1.46;
  const Y_DECK = -0.04;
  const X_LEG = 1.22;
  const L_WIRE = 1.22;
  const Z_RAIL = 0.46;
  const G_ACCEL = 78.0; // Froude-scaled to authentic 15cm executive steel desk cradle tempo (~0.78s period)
  const K_HERTZ = 2200000.0;
  const C_HERTZ = 20.0;
  const AIR_DRAG_LIN = 0.022;
  const AIR_DRAG_QUAD = 0.0045;

  const anchorX = new Float64Array(BALL_COUNT);
  for (let i = 0; i < BALL_COUNT; i++) {
    anchorX[i] = (i - 2) * SPACING;
  }

  const theta = new Float64Array(BALL_COUNT);
  const omega = new Float64Array(BALL_COUNT);
  const alphaAcc = new Float64Array(BALL_COUNT);
  const wasTouching = new Uint8Array(BALL_COUNT - 1);

  // Active multi-touch / mouse drags: pointerId -> { leadIndex, indices: number[], targetAngle, moved, startX, startY, downAt }
  const activePointers = new Map();
  const ballLockedBy = new Int32Array(BALL_COUNT).fill(-1);

  const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let openingReleaseTimer = 0;
  if (!reducedMotion) {
    // Opening poise: 1 outer ball gently lifted and released so first impression immediately shows gleaming motion
    theta[0] = -0.48;
    ballLockedBy[0] = -99;
    openingReleaseTimer = setTimeout(() => {
      if (ballLockedBy[0] === -99) {
        ballLockedBy[0] = -1;
        requestFrame();
      }
    }, 180);
  }

  function maxSwingAngle() {
    const aspect = (viewWidth || 1) / Math.max(1, viewHeight || 1);
    return aspect < 0.72 ? 0.63 : aspect < 1.0 ? 0.75 : 0.86;
  }

  function ballPosition(i, ang = theta[i]) {
    const s = Math.sin(ang);
    const c = Math.cos(ang);
    return [anchorX[i] + L_WIRE * s, Y_RAIL - L_WIRE * c, 0.0, s, c];
  }

  function computeAccelerations(outAlpha) {
    for (let i = 0; i < BALL_COUNT; i++) {
      if (ballLockedBy[i] !== -1) {
        outAlpha[i] = 0;
        continue;
      }
      const w = omega[i];
      outAlpha[i] = -(G_ACCEL / L_WIRE) * Math.sin(theta[i]) - AIR_DRAG_LIN * w - AIR_DRAG_QUAD * w * Math.abs(w);
    }

    const diameter = 2.0 * R_BALL;
    for (let i = 0; i < BALL_COUNT - 1; i++) {
      const s1 = Math.sin(theta[i]), c1 = Math.cos(theta[i]);
      const s2 = Math.sin(theta[i + 1]), c2 = Math.cos(theta[i + 1]);
      const x1 = anchorX[i] + L_WIRE * s1;
      const y1 = Y_RAIL - L_WIRE * c1;
      const x2 = anchorX[i + 1] + L_WIRE * s2;
      const y2 = Y_RAIL - L_WIRE * c2;

      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.hypot(dx, dy);
      const delta = diameter - dist;

      if (delta > 0 && dist > 1e-8) {
        const nx = dx / dist;
        const ny = dy / dist;
        const vx1 = L_WIRE * c1 * omega[i];
        const vy1 = L_WIRE * s1 * omega[i];
        const vx2 = L_WIRE * c2 * omega[i + 1];
        const vy2 = L_WIRE * s2 * omega[i + 1];
        const relClosing = (vx1 - vx2) * nx + (vy1 - vy2) * ny;

        if (!wasTouching[i] && relClosing > 0.15) {
          queueImpactSound(relClosing);
        }
        wasTouching[i] = 1;

        const sq = Math.sqrt(delta);
        const force = Math.max(0, K_HERTZ * delta * sq + C_HERTZ * sq * relClosing);

        // Project contact force onto each pendulum's tangential unit vector t_k = (cos θ_k, sin θ_k)
        if (ballLockedBy[i] === -1) {
          const tang1 = nx * c1 + ny * s1;
          outAlpha[i] -= (force * tang1) / L_WIRE;
        }
        if (ballLockedBy[i + 1] === -1) {
          const tang2 = nx * c2 + ny * s2;
          outAlpha[i + 1] += (force * tang2) / L_WIRE;
        }
      } else {
        wasTouching[i] = 0;
      }
    }
  }

  function stepPhysics(dt) {
    const clampedDt = Math.min(0.045, Math.max(0, dt));
    if (clampedDt <= 0) return;

    // Smoothly guide any user-held ball group toward pointer target angle without overlap
    for (const drag of activePointers.values()) {
      if (!drag.indices.length) continue;
      let target = drag.targetAngle;
      const first = drag.indices[0];
      const last = drag.indices[drag.indices.length - 1];
      if (drag.directionLocked <= 0 && last < BALL_COUNT - 1) {
        target = Math.min(target, theta[last + 1]);
      }
      if (drag.directionLocked >= 0 && first > 0) {
        target = Math.max(target, theta[first - 1]);
      }
      for (const idx of drag.indices) {
        const prev = theta[idx];
        const next = prev + (target - prev) * Math.min(1, clampedDt * 42);
        theta[idx] = next;
        omega[idx] = 0;
      }
    }

    // Symplectic Velocity-Verlet at <= 0.20ms substep (~5000 Hz)
    const substeps = Math.max(16, Math.ceil(clampedDt / 0.00020));
    const h = clampedDt / substeps;
    const halfH = 0.5 * h;
    const nextAlpha = new Float64Array(BALL_COUNT);

    computeAccelerations(alphaAcc);
    for (let s = 0; s < substeps; s++) {
      for (let i = 0; i < BALL_COUNT; i++) {
        if (ballLockedBy[i] !== -1) continue;
        theta[i] += omega[i] * h + alphaAcc[i] * (halfH * h);
      }
      computeAccelerations(nextAlpha);
      for (let i = 0; i < BALL_COUNT; i++) {
        if (ballLockedBy[i] !== -1) continue;
        omega[i] += (alphaAcc[i] + nextAlpha[i]) * halfH;
        alphaAcc[i] = nextAlpha[i];
      }
    }

    // Snap micro-jitter to true rest when energy has fully dissipated
    if (activePointers.size === 0 && ballLockedBy.every(v => v === -1)) {
      let maxMotion = 0;
      for (let i = 0; i < BALL_COUNT; i++) {
        maxMotion = Math.max(maxMotion, Math.abs(theta[i]), Math.abs(omega[i]) * 0.25);
      }
      if (maxMotion < 0.00018) {
        theta.fill(0);
        omega.fill(0);
      }
    }
  }

  function isMotionActive() {
    if (activePointers.size > 0) return true;
    for (let i = 0; i < BALL_COUNT; i++) {
      if (ballLockedBy[i] !== -1) return true;
      if (Math.abs(theta[i]) > 0.00015 || Math.abs(omega[i]) > 0.00015) return true;
    }
    return false;
  }

  function calmAllSpheres(withToast = false) {
    clearTimeout(openingReleaseTimer);
    activePointers.clear();
    ballLockedBy.fill(-1);
    theta.fill(0);
    omega.fill(0);
    wasTouching.fill(0);
    stage.classList.remove('is-dragging');
    requestFrame();
    if (withToast) {
      const t = messages[currentLang()] || messages.en;
      showToast(t.calmDone);
    }
  }

  calmBtn.onclick = () => {
    calmAllSpheres(true);
  };

  globalThis.webAppCanReload = () => activePointers.size === 0 && !(backdrop && backdrop.isFraming());

  // --- Camera Setup (Studio 85mm Medium-Telephoto Slight Elevated Perspective) ---
  let viewWidth = window.innerWidth || 1280;
  let viewHeight = window.innerHeight || 800;
  let pixelRatio = 1;

  const camState = {
    pos: [0, 0, 8],
    right: [1, 0, 0],
    up: [0, 1, 0],
    fwd: [0, 0, -1],
    tanHalfFov: 0.24,
    aspect: 1.6
  };

  function normalize3(v) {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  }
  function cross3(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ];
  }

  function updateCamera() {
    const aspect = Math.max(0.25, viewWidth / Math.max(1, viewHeight));
    camState.aspect = aspect;

    // Slight front-elevated studio angle: 9.2 deg yaw, 14.2 deg elevation
    const yaw = 9.2 * (Math.PI / 180);
    const pitch = 14.2 * (Math.PI / 180);
    const target = [aspect < 0.72 ? 0.03 : 0.0, aspect < 0.75 ? 0.56 : 0.58, 0.0];

    // Medium-telephoto vertical half-FOV (~13.5 deg => ~27 deg full vertical FOV)
    const tanHalfFov = 0.242;
    camState.tanHalfFov = tanHalfFov;

    // Fit both required horizontal swing span and vertical cradle height comfortably (symmetric margin on 360px+)
    const minWorldW = aspect < 0.72 ? 3.92 : aspect < 1.0 ? 4.12 : 4.42;
    const minWorldH = aspect < 0.72 ? 2.55 : 2.52;
    const distForH = (minWorldH * 0.5) / tanHalfFov;
    const distForW = (minWorldW * 0.5) / (tanHalfFov * aspect);
    const dist = Math.max(distForH, distForW);

    const dirX = Math.sin(yaw) * Math.cos(pitch);
    const dirY = Math.sin(pitch);
    const dirZ = Math.cos(yaw) * Math.cos(pitch);

    const pos = [
      target[0] + dirX * dist,
      target[1] + dirY * dist,
      target[2] + dirZ * dist
    ];
    const fwd = normalize3([target[0] - pos[0], target[1] - pos[1], target[2] - pos[2]]);
    const right = normalize3(cross3(fwd, [0, 1, 0]));
    const up = normalize3(cross3(right, fwd));

    camState.pos = pos;
    camState.right = right;
    camState.up = up;
    camState.fwd = fwd;
  }

  function screenToRay(clientX, clientY) {
    const rect = stage.getBoundingClientRect();
    const [ox, oy] = backdrop ? backdrop.toObjectClient(clientX, clientY, rect) : [clientX, clientY];
    const nx = ((ox - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = 1 - ((oy - rect.top) / Math.max(1, rect.height)) * 2;
    const sx = nx * camState.aspect * camState.tanHalfFov;
    const sy = ny * camState.tanHalfFov;
    const rd = normalize3([
      camState.fwd[0] + sx * camState.right[0] + sy * camState.up[0],
      camState.fwd[1] + sx * camState.right[1] + sy * camState.up[1],
      camState.fwd[2] + sx * camState.right[2] + sy * camState.up[2]
    ]);
    return { ro: camState.pos, rd };
  }

  function worldToScreen(wx, wy, wz) {
    const dx = wx - camState.pos[0];
    const dy = wy - camState.pos[1];
    const dz = wz - camState.pos[2];
    const zCam = dx * camState.fwd[0] + dy * camState.fwd[1] + dz * camState.fwd[2];
    if (zCam <= 0.05) return [0, 0, 1];
    const xCam = dx * camState.right[0] + dy * camState.right[1] + dz * camState.right[2];
    const yCam = dx * camState.up[0] + dy * camState.up[1] + dz * camState.up[2];
    const ndcX = xCam / (zCam * camState.tanHalfFov * camState.aspect);
    const ndcY = yCam / (zCam * camState.tanHalfFov);
    const sx = (ndcX * 0.5 + 0.5) * viewWidth;
    const sy = (0.5 - ndcY * 0.5) * viewHeight;
    const pxPerUnit = (viewHeight * 0.5) / (zCam * camState.tanHalfFov);
    return [sx, sy, pxPerUnit];
  }

  function rayPlaneZ0(ro, rd) {
    if (Math.abs(rd[2]) < 1e-6) return [0, Y_RAIL - L_WIRE];
    const t = -ro[2] / rd[2];
    return [ro[0] + rd[0] * t, ro[1] + rd[1] * t];
  }

  function pickBallIndex(clientX, clientY, pointerType) {
    const rect = stage.getBoundingClientRect();
    const [ox, oy] = backdrop ? backdrop.toObjectClient(clientX, clientY, rect) : [clientX, clientY];
    const px = ox - rect.left;
    const py = oy - rect.top;
    const objScale = backdrop && backdrop.isActive() ? Math.max(0.4, backdrop.getPose().objScale) : 1;
    const extraMargin = (pointerType === 'touch' ? 18 : 10) / objScale;
    const minHitPx = 24 / objScale;
    let bestIdx = -1;
    let bestScore = Infinity;

    for (let i = 0; i < BALL_COUNT; i++) {
      if (ballLockedBy[i] !== -1 && ballLockedBy[i] !== -99) continue;
      const [bx, by, bz] = ballPosition(i);
      const [sx, sy, scale] = worldToScreen(bx, by, bz);
      const radPx = Math.max(minHitPx, R_BALL * scale + extraMargin);
      const d = Math.hypot(px - sx, py - sy);
      if (d <= radPx && d < bestScore) {
        bestScore = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  function assignDragGroup(pointerId, leadIdx, desiredAngle) {
    // Release old locks held by this pointer
    for (let i = 0; i < BALL_COUNT; i++) {
      if (ballLockedBy[i] === pointerId) ballLockedBy[i] = -1;
    }

    let start = leadIdx;
    let end = leadIdx;
    if (desiredAngle < -0.025) {
      // Pulling left: lift outer left spheres 0..leadIdx (up to 4 spheres; if leadIdx===4, pull all 5 or clamp)
      const cap = Math.min(leadIdx, 3);
      start = 0;
      end = cap;
      for (let i = start; i <= end; i++) {
        if (ballLockedBy[i] !== -1 && ballLockedBy[i] !== -99 && ballLockedBy[i] !== pointerId) {
          start = i + 1;
        }
      }
    } else if (desiredAngle > 0.025) {
      // Pulling right: lift outer right spheres leadIdx..4 (up to 4 spheres)
      const cap = Math.max(leadIdx, 1);
      start = cap;
      end = BALL_COUNT - 1;
      for (let i = end; i >= start; i--) {
        if (ballLockedBy[i] !== -1 && ballLockedBy[i] !== -99 && ballLockedBy[i] !== pointerId) {
          end = i - 1;
        }
      }
    }

    const indices = [];
    if (start <= end) {
      for (let i = start; i <= end; i++) {
        if (ballLockedBy[i] === -1 || ballLockedBy[i] === -99 || ballLockedBy[i] === pointerId) {
          ballLockedBy[i] = pointerId;
          omega[i] = 0;
          indices.push(i);
        }
      }
    }
    return indices;
  }

  // --- Pointer & Keyboard Interaction ---
  stage.addEventListener('pointerdown', event => {
    if (backdrop && backdrop.isFraming()) return;
    if (event.button !== undefined && event.button !== 0) return;
    ensureAudioUnlocked();

    // Release opening poise immediately on first touch
    if (ballLockedBy[0] === -99) {
      clearTimeout(openingReleaseTimer);
      ballLockedBy[0] = -1;
    }

    const hitIdx = pickBallIndex(event.clientX, event.clientY, event.pointerType);
    if (hitIdx !== -1) {
      event.preventDefault();
      try { stage.setPointerCapture(event.pointerId); } catch {}
      ballLockedBy[hitIdx] = event.pointerId;
      omega[hitIdx] = 0;
      activePointers.set(event.pointerId, {
        isBall: true,
        leadIndex: hitIdx,
        indices: [hitIdx],
        directionLocked: 0, // -1 left, +1 right
        targetAngle: theta[hitIdx],
        moved: false,
        startX: event.clientX,
        startY: event.clientY,
        downAt: performance.now()
      });
      stage.classList.add('is-dragging');
      hideChrome();
      requestFrame();
    } else {
      activePointers.set(event.pointerId, {
        isBall: false,
        indices: [],
        moved: false,
        startX: event.clientX,
        startY: event.clientY,
        downAt: performance.now()
      });
    }
  });

  stage.addEventListener('pointermove', event => {
    if (backdrop && backdrop.isFraming()) return;
    // Desktop hover near top edge gently reveals top bar when idle
    if (event.pointerType === 'mouse' && activePointers.size === 0 && event.clientY < 68) {
      wakeChrome(3200);
    }

    const drag = activePointers.get(event.pointerId);
    if (!drag) return;

    const moveDist = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
    if (moveDist > 7) drag.moved = true;
    if (!drag.isBall) return;

    const { ro, rd } = screenToRay(event.clientX, event.clientY);
    const [wx, wy] = rayPlaneZ0(ro, rd);
    const ax = anchorX[drag.leadIndex];
    const dx = wx - ax;
    const dy = Math.max(0.18, Y_RAIL - wy);
    const lim = maxSwingAngle();
    let rawAngle = Math.max(-lim, Math.min(lim, Math.atan2(dx, dy)));

    // Prevent pushing outermost single ball inward through stationary neighbors
    if (drag.leadIndex === 0 && rawAngle > 0) rawAngle = 0;
    if (drag.leadIndex === BALL_COUNT - 1 && rawAngle < 0) rawAngle = 0;

    if (drag.directionLocked === 0 && Math.abs(rawAngle) > 0.035) {
      drag.directionLocked = rawAngle < 0 ? -1 : 1;
      drag.indices = assignDragGroup(event.pointerId, drag.leadIndex, rawAngle);
    } else if (drag.directionLocked !== 0) {
      if (drag.directionLocked < 0) rawAngle = Math.min(0, rawAngle);
      else rawAngle = Math.max(0, rawAngle);
    }

    drag.targetAngle = rawAngle;
    requestFrame();
  });

  function finishPointer(event, cancelled = false) {
    const drag = activePointers.get(event.pointerId);
    if (!drag) return;
    activePointers.delete(event.pointerId);

    if (drag.isBall) {
      for (let i = 0; i < BALL_COUNT; i++) {
        if (ballLockedBy[i] === event.pointerId) {
          ballLockedBy[i] = -1;
          omega[i] = 0;
        }
      }
      if (activePointers.size === 0) stage.classList.remove('is-dragging');
      scheduleAudioIdleSuspend();
      requestFrame();
    } else if (!cancelled && !drag.moved && performance.now() - drag.downAt < 360) {
      // Short tap on empty background toggles top bar visibility cleanly
      if (chrome.classList.contains('is-immersive')) {
        wakeChrome(3500);
      } else {
        hideChrome();
      }
    }
  }

  stage.addEventListener('pointerup', event => finishPointer(event, false));
  stage.addEventListener('pointercancel', event => finishPointer(event, true));

  // Capture-phase keyboard handler wakes chrome before Tab focus traversal & provides keyboard cradle controls
  window.addEventListener('keydown', event => {
    if (backdrop && backdrop.isFraming()) return;
    if (event.key === 'Tab') {
      chrome.classList.remove('is-immersive');
      scheduleChromeHide(4500);
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (dialog && dialog.open) return;

    const activeTag = document.activeElement ? document.activeElement.tagName : '';
    const inButton = activeTag === 'BUTTON' || activeTag === 'SELECT' || activeTag === 'INPUT';

    if (event.key === '?' || (event.key === '/' && event.shiftKey)) {
      event.preventDefault();
      wakeChrome();
      dialog.showModal();
      return;
    }
    if (event.key === 'Escape') {
      wakeChrome(3800);
      return;
    }
    if (event.key === 'm' || event.key === 'M') {
      event.preventDefault();
      soundBtn.click();
      return;
    }
    if ((event.key === ' ' && !inButton) || event.key === 'r' || event.key === 'R') {
      event.preventDefault();
      calmAllSpheres(true);
      return;
    }
    if (['1', '2', '3', '4'].includes(event.key)) {
      event.preventDefault();
      ensureAudioUnlocked();
      clearTimeout(openingReleaseTimer);
      const count = Number(event.key);
      activePointers.clear();
      ballLockedBy.fill(-1);
      theta.fill(0);
      omega.fill(0);
      const liftAngle = -Math.min(0.56, maxSwingAngle() * 0.85);
      for (let i = 0; i < count; i++) {
        theta[i] = liftAngle;
      }
      hideChrome();
      requestFrame();
    }
  }, { capture: true });

  // --- WebGL 2 Analytic Studio Raytracer (with Canvas 2D Fallback) ---
  const VERT_SRC = `#version 300 es
  const vec2 POS[3] = vec2[3](
    vec2(-1.0, -1.0),
    vec2( 3.0, -1.0),
    vec2(-1.0,  3.0)
  );
  void main() {
    gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);
  }`;

  const FRAG_SRC = `#version 300 es
  precision highp float;

  uniform vec2 uRes;
  uniform vec3 uCamPos;
  uniform vec3 uCamRight;
  uniform vec3 uCamUp;
  uniform vec3 uCamFwd;
  uniform float uTanHalfFov;
  uniform vec3 uBalls[5];
  uniform vec2 uBallDir[5];
  uniform int uHasBg;
  uniform sampler2D uBgSharp;
  uniform sampler2D uBgBlur;
  uniform float uBgBlurAmt;
  uniform vec4 uBgUv;
  uniform vec4 uObjTrans;
  uniform vec3 uEnvAvg;
  uniform vec3 uEnvTop;
  uniform vec3 uEnvBot;

  out vec4 fragColor;

  const float R_BALL = 0.22;
  const float Y_RAIL = 1.46;
  const float Y_DECK = -0.04;
  const float Y_DESK = -0.318;
  const float X_LEG = 1.22;
  const float Z_RAIL = 0.46;
  const float R_TUBE = 0.033;
  const float R_BEND = 0.16;

  const vec3 BASE_C = vec3(0.0, -0.165, 0.0);
  const vec3 BASE_H = vec3(1.38, 0.125, 0.60);
  const float BASE_BEVEL = 0.032;

  const int MAT_SKY = 0;
  const int MAT_DESK = 1;
  const int MAT_WOOD = 2;
  const int MAT_CHROME = 3;
  const int MAT_BALL = 4;
  const int MAT_FOOT = 5;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float hash13(vec3 p3) {
    p3 = fract(p3 * 0.1031);
    p3 += dot(p3, p3.zyx + 31.32);
    return fract((p3.x + p3.y) * p3.z);
  }

  float vnoise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash13(i + vec3(0,0,0)), hash13(i + vec3(1,0,0)), f.x),
          mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x),
          mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  vec2 rayAABB(vec3 ro, vec3 rd, vec3 bmin, vec3 bmax) {
    vec3 invD = 1.0 / rd;
    vec3 t0s = (bmin - ro) * invD;
    vec3 t1s = (bmax - ro) * invD;
    vec3 tsmaller = min(t0s, t1s);
    vec3 tbigger = max(t0s, t1s);
    float tmin = max(max(tsmaller.x, tsmaller.y), max(tsmaller.z, 0.0));
    float tmax = min(min(tbigger.x, tbigger.y), tbigger.z);
    return vec2(tmin, tmax);
  }

  float raySphere(vec3 ro, vec3 rd, vec3 ce, float ra) {
    vec3 oc = ro - ce;
    float b = dot(oc, rd);
    float c = dot(oc, oc) - ra * ra;
    float h = b * b - c;
    if (h < 0.0) return -1.0;
    h = sqrt(h);
    float t = -b - h;
    return t > 0.0005 ? t : -1.0;
  }

  float sdRoundBox(vec3 p, vec3 b, float r) {
    vec3 q = abs(p) - (b - vec3(r));
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
  }

  float sdBaseAndFeet(vec3 p, out int subMat) {
    float dWood = sdRoundBox(p - BASE_C, BASE_H, BASE_BEVEL);
    // Four satin dark feet pads beneath corners
    vec3 fp = vec3(abs(p.x) - 1.12, p.y - (-0.304), abs(p.z) - 0.43);
    vec2 fd = abs(vec2(length(fp.xz), fp.y)) - vec2(0.085, 0.014);
    float dFoot = min(max(fd.x, fd.y), 0.0) + length(max(fd, 0.0)) - 0.004;
    if (dFoot < dWood) {
      subMat = MAT_FOOT;
      return dFoot;
    }
    subMat = MAT_WOOD;
    return dWood;
  }

  vec3 calcBaseNormal(vec3 p) {
    int dummy;
    const vec2 e = vec2(0.0008, 0.0);
    return normalize(vec3(
      sdBaseAndFeet(p + e.xyy, dummy) - sdBaseAndFeet(p - e.xyy, dummy),
      sdBaseAndFeet(p + e.yxy, dummy) - sdBaseAndFeet(p - e.yxy, dummy),
      sdBaseAndFeet(p + e.yyx, dummy) - sdBaseAndFeet(p - e.yyx, dummy)
    ));
  }

  float sdSingleArch(vec3 p, float z0) {
    float qx = abs(p.x);
    float qy = p.y;
    float qz = p.z - z0;
    float cx = X_LEG - R_BEND;
    float cy = Y_RAIL - R_BEND;
    float dTube;
    if (qx > cx && qy > cy) {
      float rXY = length(vec2(qx - cx, qy - cy)) - R_BEND;
      dTube = length(vec2(rXY, qz)) - R_TUBE;
    } else if (qy > cy) {
      dTube = length(vec2(qy - Y_RAIL, qz)) - R_TUBE;
    } else {
      float yy = clamp(qy, Y_DECK, cy);
      dTube = length(vec3(qx - X_LEG, qy - yy, qz)) - R_TUBE;
    }
    // Machined base collar ferrule at walnut deck
    vec2 cd = abs(vec2(length(vec2(qx - X_LEG, qz)), qy - (Y_DECK + 0.014))) - vec2(0.056, 0.016);
    float dCollar = min(max(cd.x, cd.y), 0.0) + length(max(cd, 0.0)) - 0.005;
    return min(dTube, dCollar);
  }

  float sdArchWithRings(vec3 p, float z0) {
    float d = sdSingleArch(p, z0);
    float ax = clamp(floor(p.x / 0.4432 + 0.5), -2.0, 2.0) * 0.4432;
    float qz = p.z - z0;
    vec2 rd = abs(vec2(length(vec2(p.y - Y_RAIL, qz)), p.x - ax)) - vec2(0.041, 0.009);
    float dRing = min(max(rd.x, rd.y), 0.0) + length(max(rd, 0.0)) - 0.003;
    return min(d, dRing);
  }

  float sdFrame(vec3 p) {
    return min(sdArchWithRings(p, Z_RAIL), sdArchWithRings(p, -Z_RAIL));
  }

  vec3 calcFrameNormal(vec3 p) {
    const vec2 e = vec2(0.0007, 0.0);
    return normalize(vec3(
      sdFrame(p + e.xyy) - sdFrame(p - e.xyy),
      sdFrame(p + e.yxy) - sdFrame(p - e.yxy),
      sdFrame(p + e.yyx) - sdFrame(p - e.yyx)
    ));
  }

  vec3 sampleRealBg(vec2 suv, float extraBlur) {
    vec2 iuv = clamp(suv * uBgUv.xy + uBgUv.zw, 0.001, 0.999);
    vec3 s = texture(uBgSharp, iuv).rgb;
    vec3 b = texture(uBgBlur, iuv).rgb;
    return mix(s, b, clamp(uBgBlurAmt + extraBlur, 0.0, 1.0));
  }

  vec2 projectToScreenUV(vec3 wp) {
    vec3 d = wp - uCamPos;
    float zc = max(0.05, dot(d, uCamFwd));
    vec2 objUv = vec2(dot(d, uCamRight), dot(d, uCamUp)) / (zc * 2.0 * uTanHalfFov);
    vec2 objFragPt = objUv * uRes.y + 0.5 * uRes;
    vec2 glFragPt = (objFragPt - 0.5 * uRes) * max(0.25, uObjTrans.z) + (vec2(0.5) + uObjTrans.xy) * uRes;
    return clamp(glFragPt / uRes, 0.002, 0.998);
  }

  // Studio Photography Softbox HDR Environment (or Real Photo Optical Reflection)
  vec3 evalStudioEnv(vec3 rd) {
    float up = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
    // Rich high-contrast studio room with negative-fill dark charcoal flags for weighty solid chrome
    vec3 sky = mix(vec3(0.16, 0.155, 0.148), vec3(0.46, 0.445, 0.42), smoothstep(0.44, 0.90, up));
    sky = mix(vec3(0.28, 0.265, 0.245), sky, smoothstep(0.16, 0.46, up));
    float horizonDark = exp(-pow((rd.y - 0.02) * 8.0, 2.0));
    sky *= (1.0 - 0.72 * horizonDark);

    vec3 softboxLights = vec3(0.0);
    // Primary overhead-front rectangular studio softbox
    if (rd.y > 0.06) {
      vec2 uvTop = rd.xz / rd.y;
      vec2 sbBox = abs(uvTop - vec2(-0.20, 0.38)) - vec2(0.72, 0.46);
      float sbMask = 1.0 - smoothstep(-0.06, 0.16, max(sbBox.x, sbBox.y));
      float seam = 1.0 - 0.12 * exp(-pow(uvTop.x + 0.20, 2.0) * 200.0);
      float centerGlow = 1.0 - 0.24 * clamp(length((uvTop - vec2(-0.20, 0.38)) * vec2(0.95, 1.25)), 0.0, 1.0);
      softboxLights += vec3(3.35, 3.25, 3.08) * sbMask * seam * centerGlow;
    }

    // Tall vertical studio stripboxes on left & right (catch vertical chrome tubes & sphere rims!)
    float vertBand = smoothstep(-0.48, -0.18, rd.y) * (1.0 - smoothstep(0.45, 0.78, rd.y));
    float leftAz = smoothstep(0.78, 0.93, dot(normalize(vec2(rd.x, rd.z)), normalize(vec2(-0.78, 0.62))));
    float rightAz = smoothstep(0.80, 0.94, dot(normalize(vec2(rd.x, rd.z)), normalize(vec2(0.80, 0.60))));
    softboxLights += vec3(1.95, 2.00, 2.08) * vertBand * leftAz;
    softboxLights += vec3(1.45, 1.38, 1.26) * vertBand * rightAz;

    if (uHasBg == 1) {
      float rx = dot(rd, uCamRight);
      float ry = dot(rd, uCamUp);
      vec2 ruv = clamp(vec2(0.5 + 0.44 * rx, 0.5 + 0.44 * ry), 0.02, 0.98);
      vec2 envUv = clamp(ruv * uBgUv.xy + uBgUv.zw, 0.002, 0.998);
      vec3 photoSrgb = mix(texture(uBgSharp, envUv).rgb, texture(uBgBlur, envUv).rgb, 0.74);
      vec3 photoLin = pow(max(photoSrgb, vec3(0.0)), vec3(2.2)) * 1.45;
      vec3 envTint = mix(vec3(1.0), clamp(pow(max(uEnvAvg, vec3(0.08)), vec3(2.2)) * 2.5 + uEnvTop * 0.15 + uEnvBot * 0.10, 0.60, 1.50), 0.28);
      return photoLin * envTint + softboxLights * 0.40;
    }

    return sky + softboxLights;
  }

  // Rich Oiled American Black Walnut 3D Procedural Cathedral Grain
  vec3 evalWalnutAlbedo(vec3 p, out float rough) {
    float n1 = vnoise3(p * vec3(1.55, 7.5, 5.2));
    float n2 = vnoise3(p * vec3(4.8, 22.0, 17.0));
    float fineFiber = vnoise3(p * vec3(3.0, 92.0, 88.0));
    float cathedralArch = (p.x * p.x) * 0.24 + sin(p.x * 1.85 + n1 * 1.9) * 0.15;
    vec2 ringCoord = vec2(p.y * 3.3 + 0.42, (p.z - 0.70) * 1.18 + cathedralArch) + 0.20 * n1 + 0.055 * n2;
    float rings = 0.5 + 0.5 * sin(length(ringCoord) * 27.0 + n1 * 3.8);
    float pores = smoothstep(0.66, 0.95, fineFiber);

    vec3 darkHeart = vec3(0.052, 0.029, 0.017);
    vec3 richWalnut = vec3(0.108, 0.062, 0.036);
    vec3 warmVein = vec3(0.145, 0.086, 0.050);
    vec3 deepPore = vec3(0.026, 0.014, 0.008);

    vec3 col = mix(darkHeart, richWalnut, smoothstep(0.12, 0.75, rings));
    col = mix(col, warmVein, smoothstep(0.72, 0.98, rings) * 0.55);
    col = mix(col, deepPore, pores * 0.42);
    rough = mix(0.22, 0.36, pores * 0.65 + (1.0 - rings) * 0.35);
    return col;
  }

  // Soft analytical shadow + ambient occlusion from the 5 spheres & walnut plinth
  float spheresOcclusion(vec3 p, vec3 lightDir) {
    float vis = 1.0;
    for (int i = 0; i < 5; i++) {
      vec3 oc = uBalls[i] - p;
      float proj = dot(oc, lightDir);
      if (proj > 0.0) {
        float d2 = max(0.0, dot(oc, oc) - proj * proj);
        float penumbra = (sqrt(d2) - R_BALL * 0.88) / (0.14 + proj * 0.22);
        vis *= mix(0.26, 1.0, clamp(penumbra, 0.0, 1.0));
      }
      // Close-range contact AO directly beneath each sphere
      float dist = length(oc);
      vis *= mix(0.45, 1.0, smoothstep(R_BALL * 1.02, R_BALL * 2.15, dist));
    }
    return vis;
  }

  float deskShadowAndAO(vec3 p) {
    // Soft overhead-right key light shadow cast by walnut plinth onto studio desk
    vec3 lDir = normalize(vec3(-0.24, 1.0, 0.28));
    float tPlinth = (-0.18 - p.y) / lDir.y;
    vec3 sampleP = p + lDir * tPlinth;
    vec2 boxD = abs(sampleP.xz) - BASE_H.xz;
    float dBox = length(max(boxD, 0.0)) + min(max(boxD.x, boxD.y), 0.0);
    float keyShadow = smoothstep(-0.18, 0.22, dBox);

    // Deep crisp contact crevice directly under the 0.028 plinth gap
    vec2 underD = abs(p.xz) - (BASE_H.xz - vec2(0.02));
    float dUnder = length(max(underD, 0.0)) + min(max(underD.x, underD.y), 0.0);
    float creviceAO = smoothstep(-0.16, 0.14, dUnder);

    float sVis = mix(0.54, 1.0, keyShadow) * mix(0.14, 1.0, creviceAO);
    return sVis * mix(0.75, 1.0, spheresOcclusion(p, normalize(vec3(-0.15, 1.0, 0.25))));
  }

  vec3 shadeDesk(vec3 p) {
    float occ = deskShadowAndAO(p);
    if (uHasBg == 1) {
      vec2 puv = projectToScreenUV(p);
      vec3 deskSrgb = sampleRealBg(puv, 0.28);
      return pow(max(deskSrgb, vec3(0.0)), vec3(2.2)) * 1.18 * occ;
    }
    float r = length(p.xz * vec2(0.42, 0.55));
    vec3 baseStone = mix(vec3(0.60, 0.57, 0.525), vec3(0.39, 0.37, 0.34), smoothstep(0.35, 3.6, r));
    float grain = (hash12(floor(p.xz * 260.0)) - 0.5) * 0.012;
    return (baseStone + grain) * occ;
  }

  // Fast secondary bounce tracer for reflections on steel spheres & oiled walnut
  bool traceSecondary(vec3 ro, vec3 rd, int ignoreBall, out float outT, out vec3 outN, out int outMat, out int outBall) {
    outT = 1e9;
    outMat = MAT_SKY;
    outBall = -1;
    outN = vec3(0.0, 1.0, 0.0);

    // 1. Spheres
    for (int i = 0; i < 5; i++) {
      if (i == ignoreBall) continue;
      float ts = raySphere(ro, rd, uBalls[i], R_BALL);
      if (ts > 0.0 && ts < outT) {
        outT = ts;
        outMat = MAT_BALL;
        outBall = i;
        outN = normalize((ro + rd * ts) - uBalls[i]);
      }
    }

    // 2. Walnut base rounded box (bounded by AABB, 12 fast steps)
    vec2 tb = rayAABB(ro, rd, vec3(-1.42, -0.32, -0.64), vec3(1.42, -0.03, 0.64));
    if (tb.x < tb.y && tb.x < outT) {
      float t = max(0.002, tb.x);
      for (int s = 0; s < 12; s++) {
        if (t > tb.y || t >= outT) break;
        vec3 p = ro + rd * t;
        float d = sdRoundBox(p - BASE_C, BASE_H, BASE_BEVEL);
        if (d < 0.0025) {
          outT = t;
          outMat = MAT_WOOD;
          outN = calcBaseNormal(p);
          break;
        }
        t += d;
      }
    }

    // 3. Chrome frame (two separate thin Z-slabs so grazing front post never starves rear post)
    for (int side = 0; side < 2; side++) {
      float z0 = side == 0 ? Z_RAIL : -Z_RAIL;
      vec2 tf = rayAABB(ro, rd, vec3(-1.32, -0.05, z0 - 0.08), vec3(1.32, 1.54, z0 + 0.08));
      if (tf.x < tf.y && tf.x < outT) {
        float t = max(0.002, tf.x);
        for (int s = 0; s < 16; s++) {
          if (t > tf.y || t >= outT) break;
          vec3 p = ro + rd * t;
          float d = sdArchWithRings(p, z0);
          if (d < 0.0025) {
            outT = t;
            outMat = MAT_CHROME;
            outN = calcFrameNormal(p);
            break;
          }
          t += d;
        }
      }
    }

    // 4. Studio desk plane
    if (rd.y < -0.0005) {
      float td = (Y_DESK - ro.y) / rd.y;
      if (td > 0.002 && td < outT && td < 14.0) {
        outT = td;
        outMat = MAT_DESK;
        outN = vec3(0.0, 1.0, 0.0);
      }
    }

    return outMat != MAT_SKY;
  }

  vec3 shadeWoodSimple(vec3 p, vec3 n, vec3 vDir) {
    float rough;
    vec3 alb = evalWalnutAlbedo(p, rough);
    vec3 keyDir = normalize(vec3(-0.22, 0.92, 0.32));
    float occ = spheresOcclusion(p, keyDir);
    float diff = max(0.0, dot(n, keyDir)) * 0.85 + 0.32 * clamp(n.y * 0.5 + 0.5, 0.0, 1.0);
    // Rim bevel sheen
    vec3 h = normalize(keyDir + vDir);
    float spec = pow(max(0.0, dot(n, h)), 38.0) * (1.0 - rough) * 0.45;
    vec3 envAmbient = uHasBg == 1 ? mix(vec3(1.0), clamp(uEnvAvg * 1.55, 0.72, 1.32), 0.24) : vec3(1.0);
    return alb * diff * (0.35 + 0.65 * occ) * 2.1 * envAmbient + vec3(0.95, 0.88, 0.78) * spec * occ;
  }

  vec3 shadeSteelReflection(vec3 ro, vec3 rd, int sourceBall) {
    float t1;
    vec3 n1;
    int m1, b1;
    if (!traceSecondary(ro, rd, sourceBall, t1, n1, m1, b1)) {
      return evalStudioEnv(rd);
    }
    vec3 p1 = ro + rd * t1;
    if (m1 == MAT_DESK) return shadeDesk(p1);
    if (m1 == MAT_WOOD) return shadeWoodSimple(p1, n1, -rd);
    if (m1 == MAT_CHROME) {
      vec3 r2 = reflect(rd, n1);
      return evalStudioEnv(r2) * vec3(0.84, 0.85, 0.87);
    }
    // Hit neighboring steel sphere -> 2nd bounce reflection for true hall-of-mirrors realism!
    vec3 rd2 = reflect(rd, n1);
    float ndv2 = max(0.0, dot(n1, -rd));
    vec3 f2 = vec3(0.77, 0.78, 0.80) + (1.0 - vec3(0.77, 0.78, 0.80)) * pow(1.0 - ndv2, 5.0);

    float t2;
    vec3 n2;
    int m2, b2;
    vec3 col2;
    if (!traceSecondary(p1 + n1 * 0.002, rd2, b1, t2, n2, m2, b2)) {
      col2 = evalStudioEnv(rd2);
    } else {
      vec3 p2 = p1 + rd2 * t2;
      if (m2 == MAT_DESK) col2 = shadeDesk(p2);
      else if (m2 == MAT_WOOD) col2 = shadeWoodSimple(p2, n2, -rd2);
      else col2 = evalStudioEnv(reflect(rd2, n2)) * vec3(0.82, 0.83, 0.85);
    }
    return col2 * f2;
  }

  // Exact ray-to-3D-segment closest approach for subpixel anti-aliased V-suspension wires
  vec3 raySegment(vec3 ro, vec3 rd, vec3 a, vec3 b) {
    vec3 u = b - a;
    vec3 w = ro - a;
    float bDot = dot(rd, u);
    float c = dot(u, u);
    float d = dot(rd, w);
    float e = dot(u, w);
    float denom = c - bDot * bDot;
    float sc, tc;
    if (denom < 1e-6) {
      tc = 0.0;
      sc = -d;
    } else {
      tc = clamp((e - bDot * d) / denom, 0.0, 1.0);
      sc = bDot * tc - d;
      if (sc < 0.0) {
        sc = 0.0;
        tc = clamp(e / c, 0.0, 1.0);
      } else {
        sc = dot(rd, (a + u * tc) - ro);
      }
    }
    vec3 pRay = ro + rd * max(0.0, sc);
    vec3 pSeg = a + u * tc;
    return vec3(sc, length(pRay - pSeg), tc);
  }

  vec3 acesTonemap(vec3 x) {
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  void main() {
    float objScale = max(0.25, uObjTrans.z);
    vec2 objFrag = (gl_FragCoord.xy - (vec2(0.5) + uObjTrans.xy) * uRes) / objScale + 0.5 * uRes;
    vec2 uv = (objFrag - 0.5 * uRes) / uRes.y;
    vec3 rd = normalize(uCamFwd + (uv.x * 2.0 * uTanHalfFov) * uCamRight + (uv.y * 2.0 * uTanHalfFov) * uCamUp);
    vec3 ro = uCamPos;

    float bestT = 1e9;
    int bestMat = MAT_SKY;
    int bestBall = -1;
    vec3 bestN = vec3(0.0, 1.0, 0.0);

    // 1. 5 Mirror Steel Spheres + Machined Eyelets
    for (int i = 0; i < 5; i++) {
      float ts = raySphere(ro, rd, uBalls[i], R_BALL);
      if (ts > 0.0 && ts < bestT) {
        bestT = ts;
        bestMat = MAT_BALL;
        bestBall = i;
        bestN = normalize((ro + rd * ts) - uBalls[i]);
      }
      vec3 eyeC = uBalls[i] + vec3(uBallDir[i].x, uBallDir[i].y, 0.0) * 0.228;
      float te = raySphere(ro, rd, eyeC, 0.023);
      if (te > 0.0 && te < bestT) {
        bestT = te;
        bestMat = MAT_CHROME;
        bestN = normalize((ro + rd * te) - eyeC);
      }
    }

    // 2. Walnut Plinth & Feet (AABB-guarded sphere trace)
    vec2 tb = rayAABB(ro, rd, vec3(-1.44, -0.33, -0.65), vec3(1.44, -0.025, 0.65));
    if (tb.x < tb.y && tb.x < bestT) {
      float t = max(0.001, tb.x);
      int subM = MAT_WOOD;
      for (int s = 0; s < 40; s++) {
        if (t > tb.y || t >= bestT) break;
        vec3 p = ro + rd * t;
        float d = sdBaseAndFeet(p, subM);
        if (d < 0.0006) {
          bestT = t;
          bestMat = subM;
          bestN = calcBaseNormal(p);
          break;
        }
        t += d;
      }
    }

    // 3. Stainless Steel Arch Frame & Collars (two thin Z-slabs so grazing front post never starves rear post)
    for (int side = 0; side < 2; side++) {
      float z0 = side == 0 ? Z_RAIL : -Z_RAIL;
      vec2 tf = rayAABB(ro, rd, vec3(-1.34, -0.05, z0 - 0.085), vec3(1.34, 1.55, z0 + 0.085));
      if (tf.x < tf.y && tf.x < bestT) {
        float t = max(0.001, tf.x);
        for (int s = 0; s < 40; s++) {
          if (t > tf.y || t >= bestT) break;
          vec3 p = ro + rd * t;
          float d = sdArchWithRings(p, z0);
          if (d < 0.0005) {
            bestT = t;
            bestMat = MAT_CHROME;
            bestN = calcFrameNormal(p);
            break;
          }
          t += d;
        }
      }
    }

    // 4. Seamless Studio Backdrop / Desk Plane
    if (rd.y < -0.0004) {
      float td = (Y_DESK - ro.y) / rd.y;
      if (td > 0.001 && td < bestT && td < 45.0) {
        bestT = td;
        bestMat = MAT_DESK;
        bestN = vec3(0.0, 1.0, 0.0);
      }
    }

    // --- Shade Primary Hit ---
    vec3 col;
    vec2 screenNorm = (gl_FragCoord.xy / uRes) - vec2(0.5, 0.54);
    float vig = clamp(length(screenNorm * vec2(0.95, 1.05)), 0.0, 1.0);
    vec3 sweepCol = mix(vec3(0.60, 0.57, 0.525), vec3(0.36, 0.34, 0.315), smoothstep(0.05, 0.92, vig));

    if (bestMat == MAT_SKY) {
      col = sweepCol;
    } else if (bestMat == MAT_DESK) {
      vec3 hitP = ro + rd * bestT;
      float occ = deskShadowAndAO(hitP);
      float grain = (hash12(floor(hitP.xz * 260.0)) - 0.5) * 0.010;
      float fade = smoothstep(1.9, 6.5, length(hitP.xz));
      vec3 deskLit = (sweepCol + grain) * occ;
      col = mix(deskLit, sweepCol, fade);
    } else if (bestMat == MAT_FOOT) {
      float ndl = max(0.0, dot(bestN, normalize(vec3(-0.3, 0.8, 0.4))));
      col = vec3(0.035, 0.034, 0.033) * (0.4 + 0.8 * ndl);
    } else if (bestMat == MAT_WOOD) {
      vec3 hitP = ro + rd * bestT;
      vec3 baseCol = shadeWoodSimple(hitP, bestN, -rd);
      // Satin clearcoat reflection on top deck of the walnut plinth
      float ndv = max(0.0, dot(bestN, -rd));
      float clearFres = 0.035 + 0.19 * pow(1.0 - ndv, 5.0);
      vec3 reflDir = reflect(rd, bestN);
      vec3 reflCol = shadeSteelReflection(hitP + bestN * 0.003, reflDir, -1);
      col = mix(baseCol, reflCol * 0.52, clearFres * smoothstep(-0.2, 0.7, bestN.y));
    } else if (bestMat == MAT_CHROME) {
      vec3 hitP = ro + rd * bestT;
      float ndv = max(0.0, dot(bestN, -rd));
      vec3 f0 = vec3(0.76, 0.77, 0.79);
      vec3 fres = f0 + (1.0 - f0) * pow(1.0 - ndv, 5.0);
      vec3 reflDir = reflect(rd, bestN);
      vec3 reflCol = shadeSteelReflection(hitP + bestN * 0.003, reflDir, -1);
      vec3 keyL = normalize(vec3(-0.24, 0.84, 0.48));
      float glint = pow(max(0.0, dot(reflDir, keyL)), 64.0) * 0.35;
      col = reflCol * fres + vec3(1.0, 0.98, 0.95) * glint;
    } else {
      // Mirror-polished hardened bearing steel sphere
      vec3 hitP = ro + rd * bestT;
      float ndv = max(0.0, dot(bestN, -rd));
      vec3 f0 = vec3(0.78, 0.79, 0.81);
      vec3 fres = f0 + (1.0 - f0) * pow(1.0 - ndv, 5.0);
      vec3 reflDir = reflect(rd, bestN);
      vec3 reflCol = shadeSteelReflection(hitP + bestN * 0.002, reflDir, bestBall);
      // Crisp micro-specular softbox bloom peak
      vec3 keyL = normalize(vec3(-0.20, 0.86, 0.46));
      float glint = pow(max(0.0, dot(reflDir, keyL)), 96.0) * 0.55;
      col = reflCol * fres + vec3(1.0, 0.98, 0.94) * glint;
    }

    // 5. Subpixel Anti-Aliased Dual V-Suspension Taut Steel Wires (10 wires)
    float pxCone = (2.0 * uTanHalfFov) / (uRes.y * objScale);
    float wireAlpha = 0.0;
    vec3 wireColor = vec3(0.0);
    vec3 lightKey = normalize(vec3(-0.28, 0.82, 0.50));

    for (int i = 0; i < 5; i++) {
      float ax = float(i - 2) * 0.4432;
      vec3 eyeTop = uBalls[i] + vec3(uBallDir[i].x, uBallDir[i].y, 0.0) * 0.238;

      for (int side = 0; side < 2; side++) {
        float zAnchor = side == 0 ? Z_RAIL : -Z_RAIL;
        vec3 topAnchor = vec3(ax, Y_RAIL - R_TUBE * 0.65, zAnchor);
        vec3 seg = raySegment(ro, rd, topAnchor, eyeTop);
        if (seg.x > 0.05 && seg.x < bestT) {
          float pxDist = seg.y / (seg.x * pxCone);
          float wireRadPx = clamp(0.0038 / (seg.x * pxCone), 0.55, 1.35);
          float a = 1.0 - smoothstep(wireRadPx - 0.35, wireRadPx + 0.72, pxDist);
          if (a > wireAlpha) {
            vec3 tang = normalize(eyeTop - topAnchor);
            float aniso = sqrt(max(0.0, 1.0 - pow(dot(tang, lightKey), 2.0)));
            float glintW = pow(aniso, 10.0);
            float depthFade = side == 0 ? 1.0 : 0.78;
            wireColor = mix(vec3(0.16, 0.165, 0.175), vec3(0.88, 0.89, 0.92), glintW * 0.75 + 0.18) * depthFade;
            wireAlpha = a;
          }
        }
      }
    }

    vec3 finalSrgb;
    if (uHasBg == 1) {
      // Bypass ACES tonemapping + gamma on real background photo so imported colors never look washed out!
      vec2 screenUV = gl_FragCoord.xy / uRes;
      if (bestMat == MAT_SKY) {
        finalSrgb = sampleRealBg(screenUV, 0.0);
      } else if (bestMat == MAT_DESK) {
        vec3 realBg = sampleRealBg(screenUV, 0.0);
        vec3 hitP = ro + rd * bestT;
        float occ = deskShadowAndAO(hitP);
        float fade = smoothstep(1.8, 5.2, length(hitP.xz));
        occ = mix(occ, 1.0, fade);
        finalSrgb = realBg * mix(1.0, occ, 0.92);
      } else {
        finalSrgb = pow(acesTonemap(col * 1.04), vec3(1.0 / 2.2));
      }
      if (wireAlpha > 0.001) {
        vec3 wireSrgb = pow(acesTonemap(wireColor * 1.04), vec3(1.0 / 2.2));
        finalSrgb = mix(finalSrgb, wireSrgb, wireAlpha * 0.92);
      }
    } else {
      col = mix(col, wireColor, wireAlpha * 0.92);
      // ACES Filmic Tone Mapping + sRGB Gamma + Sub-LSB Dither (zero gradient banding)
      col = acesTonemap(col * 1.04);
      finalSrgb = pow(col, vec3(1.0 / 2.2));
    }
    float dither = (hash12(gl_FragCoord.xy) - 0.5) / 255.0;
    fragColor = vec4(clamp(finalSrgb + dither, 0.0, 1.0), 1.0);
  }`;

  let gl = null;
  let glProg = null;
  let glVao = null;
  let glUniforms = null;
  let ctx2d = null;

  function compileShader(context, type, src) {
    const sh = context.createShader(type);
    context.shaderSource(sh, src);
    context.compileShader(sh);
    if (!context.getShaderParameter(sh, context.COMPILE_STATUS)) {
      context.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function initRenderer() {
    try {
      gl = stage.getContext('webgl2', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false
      });
    } catch {
      gl = null;
    }

    if (gl) {
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      if (vs && fs) {
        const prog = gl.createProgram();
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          glProg = prog;
          glVao = gl.createVertexArray();
          glUniforms = {
            uRes: gl.getUniformLocation(prog, 'uRes'),
            uCamPos: gl.getUniformLocation(prog, 'uCamPos'),
            uCamRight: gl.getUniformLocation(prog, 'uCamRight'),
            uCamUp: gl.getUniformLocation(prog, 'uCamUp'),
            uCamFwd: gl.getUniformLocation(prog, 'uCamFwd'),
            uTanHalfFov: gl.getUniformLocation(prog, 'uTanHalfFov'),
            uBalls: gl.getUniformLocation(prog, 'uBalls[0]'),
            uBallDir: gl.getUniformLocation(prog, 'uBallDir[0]'),
            uHasBg: gl.getUniformLocation(prog, 'uHasBg'),
            uBgSharp: gl.getUniformLocation(prog, 'uBgSharp'),
            uBgBlur: gl.getUniformLocation(prog, 'uBgBlur'),
            uBgBlurAmt: gl.getUniformLocation(prog, 'uBgBlurAmt'),
            uBgUv: gl.getUniformLocation(prog, 'uBgUv'),
            uObjTrans: gl.getUniformLocation(prog, 'uObjTrans'),
            uEnvAvg: gl.getUniformLocation(prog, 'uEnvAvg'),
            uEnvTop: gl.getUniformLocation(prog, 'uEnvTop'),
            uEnvBot: gl.getUniformLocation(prog, 'uEnvBot')
          };
          return;
        }
        gl.deleteProgram(prog);
      }
      gl = null;
    }
    ctx2d = stage.getContext('2d');
  }

  stage.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  });
  stage.addEventListener('webglcontextrestored', () => {
    initRenderer();
    resizeStage();
    requestFrame();
  });

  function resizeStage() {
    viewWidth = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 1280);
    viewHeight = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 800);
    const rawDpr = __isSwGL() ? Math.min(1, 960 / Math.max(1, viewWidth, viewHeight)) : Math.min(window.devicePixelRatio || 1, 2);
    // Guard total pixel area strictly <= 8.3 MP (well below 16.7 MP R186 limit)
    const maxScale = Math.sqrt(8_000_000 / (viewWidth * viewHeight));
    pixelRatio = Math.min(rawDpr, maxScale);
    const pw = Math.max(1, Math.round(viewWidth * pixelRatio));
    const ph = Math.max(1, Math.round(viewHeight * pixelRatio));
    if (stage.width !== pw || stage.height !== ph) {
      stage.width = pw;
      stage.height = ph;
    }
    updateCamera();
  }

  const ballPosBuf = new Float32Array(BALL_COUNT * 3);
  const ballDirBuf = new Float32Array(BALL_COUNT * 2);

  function renderWebGL() {
    for (let i = 0; i < BALL_COUNT; i++) {
      const [bx, by, bz, s, c] = ballPosition(i);
      ballPosBuf[i * 3] = bx;
      ballPosBuf[i * 3 + 1] = by;
      ballPosBuf[i * 3 + 2] = bz;
      ballDirBuf[i * 2] = s;
      ballDirBuf[i * 2 + 1] = c;
    }
    gl.viewport(0, 0, stage.width, stage.height);
    gl.useProgram(glProg);
    gl.bindVertexArray(glVao);
    gl.uniform2f(glUniforms.uRes, stage.width, stage.height);
    gl.uniform3fv(glUniforms.uCamPos, camState.pos);
    gl.uniform3fv(glUniforms.uCamRight, camState.right);
    gl.uniform3fv(glUniforms.uCamUp, camState.up);
    gl.uniform3fv(glUniforms.uCamFwd, camState.fwd);
    gl.uniform1f(glUniforms.uTanHalfFov, camState.tanHalfFov);
    gl.uniform3fv(glUniforms.uBalls, ballPosBuf);
    gl.uniform2fv(glUniforms.uBallDir, ballDirBuf);
    if (backdrop) {
      backdrop.bindWebGLTextures(gl, 0, 1);
      const bu = backdrop.getWebGLUniforms(viewWidth, viewHeight);
      gl.uniform1i(glUniforms.uHasBg, bu.active);
      gl.uniform1i(glUniforms.uBgSharp, 0);
      gl.uniform1i(glUniforms.uBgBlur, 1);
      gl.uniform1f(glUniforms.uBgBlurAmt, bu.blur);
      gl.uniform4fv(glUniforms.uBgUv, bu.uvTrans);
      gl.uniform4fv(glUniforms.uObjTrans, bu.objTrans);
      gl.uniform3fv(glUniforms.uEnvAvg, bu.envAvg);
      gl.uniform3fv(glUniforms.uEnvTop, bu.envTop);
      gl.uniform3fv(glUniforms.uEnvBot, bu.envBot);
    } else {
      gl.uniform1i(glUniforms.uHasBg, 0);
      gl.uniform4f(glUniforms.uObjTrans, 0, 0, 1, 0);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function renderCanvas2DFallback() {
    if (!ctx2d) return;
    const w = stage.width;
    const h = stage.height;
    ctx2d.save();
    ctx2d.scale(pixelRatio, pixelRatio);

    const hasRealBg = Boolean(backdrop && backdrop.draw2DBackground(ctx2d, viewWidth, viewHeight, false));
    if (!hasRealBg) {
      const bgGrad = ctx2d.createRadialGradient(
        viewWidth * 0.48, viewHeight * 0.44, viewHeight * 0.06,
        viewWidth * 0.5, viewHeight * 0.5, Math.max(viewWidth, viewHeight) * 0.75
      );
      bgGrad.addColorStop(0, '#dbd6cd');
      bgGrad.addColorStop(1, '#a6a096');
      ctx2d.fillStyle = bgGrad;
      ctx2d.fillRect(0, 0, viewWidth, viewHeight);
    } else {
      const pose = backdrop.getPose();
      ctx2d.translate(viewWidth * (0.5 + pose.objX), viewHeight * (0.5 + pose.objY));
      ctx2d.scale(pose.objScale, pose.objScale);
      ctx2d.translate(-viewWidth * 0.5, -viewHeight * 0.5);
    }

    // Draw walnut plinth
    const [bL, bT] = worldToScreen(-1.36, -0.04, 0.56);
    const [bR, bB] = worldToScreen(1.36, -0.29, 0.56);
    ctx2d.fillStyle = 'rgba(20, 18, 16, 0.24)';
    ctx2d.beginPath();
    ctx2d.roundRect(bL - 8, bT + 10, (bR - bL) + 16, Math.max(26, bB - bT + 10), 14);
    ctx2d.fill();

    const woodGrad = ctx2d.createLinearGradient(bL, bT, bL, bB);
    woodGrad.addColorStop(0, '#5a3a26');
    woodGrad.addColorStop(0.35, '#42291a');
    woodGrad.addColorStop(1, '#2a190f');
    ctx2d.fillStyle = woodGrad;
    ctx2d.beginPath();
    ctx2d.roundRect(bL, bT, bR - bL, Math.max(22, bB - bT), 10);
    ctx2d.fill();

    // Rear & front arch frames
    for (const zSide of [-Z_RAIL, Z_RAIL]) {
      const [p1x, p1y] = worldToScreen(-X_LEG, Y_DECK, zSide);
      const [p2x, p2y] = worldToScreen(-X_LEG, Y_RAIL, zSide);
      const [p3x, p3y] = worldToScreen(X_LEG, Y_RAIL, zSide);
      const [p4x, p4y] = worldToScreen(X_LEG, Y_DECK, zSide);
      ctx2d.strokeStyle = zSide < 0 ? '#8d9196' : '#cfd3d8';
      ctx2d.lineWidth = zSide < 0 ? 4.5 : 6;
      ctx2d.lineJoin = 'round';
      ctx2d.lineCap = 'round';
      ctx2d.beginPath();
      ctx2d.moveTo(p1x, p1y);
      ctx2d.lineTo(p2x, p2y);
      ctx2d.lineTo(p3x, p3y);
      ctx2d.lineTo(p4x, p4y);
      ctx2d.stroke();
    }

    // Wires & steel spheres
    for (let i = 0; i < BALL_COUNT; i++) {
      const [bx, by, bz] = ballPosition(i);
      const [sx, sy, sc] = worldToScreen(bx, by, bz);
      const rad = R_BALL * sc;

      for (const zSide of [-Z_RAIL, Z_RAIL]) {
        const [ax, ay] = worldToScreen(anchorX[i], Y_RAIL, zSide);
        ctx2d.strokeStyle = zSide < 0 ? 'rgba(75,78,82,0.7)' : 'rgba(110,114,120,0.88)';
        ctx2d.lineWidth = 1.25;
        ctx2d.beginPath();
        ctx2d.moveTo(ax, ay);
        ctx2d.lineTo(sx, sy - rad * 0.92);
        ctx2d.stroke();
      }

      const g = ctx2d.createRadialGradient(sx - rad * 0.32, sy - rad * 0.38, rad * 0.06, sx, sy, rad);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.28, '#cfd4da');
      g.addColorStop(0.62, '#555a60');
      g.addColorStop(0.86, '#8c7a6b');
      g.addColorStop(1, '#2b2e31');
      ctx2d.fillStyle = g;
      ctx2d.beginPath();
      ctx2d.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx2d.fill();
    }

    ctx2d.restore();
    void w;
    void h;
  }

  function drawScene() {
    if (gl && glProg) renderWebGL();
    else renderCanvas2DFallback();
  }

  // --- Animation Loop with True Idle Power Sleep (0% CPU/GPU at Rest) ---
  let rafId = 0;
  let lastFrameMs = 0;

  function tick(nowMs) {
    rafId = 0;
    if (document.visibilityState === 'hidden') {
      lastFrameMs = 0;
      return;
    }
    const dt = lastFrameMs > 0 ? (nowMs - lastFrameMs) * 0.001 : 1 / 60;
    lastFrameMs = nowMs;

    stepPhysics(dt);
    drawScene();

    if (isMotionActive()) {
      rafId = __scheduleNextTick(tick);
    } else {
      lastFrameMs = 0;
      scheduleAudioIdleSuspend();
    }
  }

  function requestFrame() {
    if (rafId || document.visibilityState === 'hidden') return;
    rafId = requestAnimationFrame(tick);
  }

  window.addEventListener('resize', () => {
    resizeStage();
    drawScene();
    requestFrame();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastFrameMs = 0;
      if (audioCtx && audioCtx.state === 'running') {
        audioCtx.suspend().catch(() => {});
      }
    } else {
      resizeStage();
      drawScene();
      requestFrame();
    }
  });

  window.addEventListener('pagehide', () => {
    clearTimeout(chromeTimer);
    clearTimeout(toastTimer);
    clearTimeout(audioSuspendTimer);
    clearTimeout(clackFlushTimer);
    clearTimeout(openingReleaseTimer);
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (audioCtx && audioCtx.state !== 'closed') {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
  });

  // Boot sequence
  translate();
  initRenderer();
  resizeStage();
  drawScene();
  scheduleChromeHide(3200);
  requestFrame();
})();
