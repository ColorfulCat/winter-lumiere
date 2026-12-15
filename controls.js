(() => {
  'use strict';

  const root = document.documentElement;
  const canvas = document.getElementById('scene');
  const effectButtons = document.querySelectorAll('[data-effect]');
  const effectDisclosure = {
    button: document.getElementById('show-effects'),
    panel: document.getElementById('effect-picker'),
  };
  const themeDisclosure = {
    button: document.getElementById('show-themes'),
    panel: document.getElementById('theme-picker'),
  };
  const disclosures = [effectDisclosure, themeDisclosure];
  const shotButtons = effectDisclosure.panel.querySelectorAll('[data-shot]');
  const themeChoices = themeDisclosure.panel.querySelectorAll('[data-theme-choice]');
  const pauseButton = document.getElementById('pause');
  const replayButton = document.getElementById('replay');
  const endShotButton = document.getElementById('end-shot');
  const fullscreenButton = document.getElementById('fullscreen');
  const controlDeck = document.querySelector('.control-dock');
  const landscape = document.querySelector('.landscape');
  const lakeImage = landscape.querySelector('img');
  const status = document.getElementById('scene-status');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const effectNames = { orbit: '环绕', glow: '流光', snow: '飘雪', fairy: '蝴蝶', fireworks: '自动烟花' };
  const shotNames = { gather: '聚合', burst: '绽放', celebration: '圣诞烟花', flythrough: '第一视角' };
  const themeNames = { ice: '冰蓝', gold: '暖金', violet: '星紫', red: '绯红', green: '松绿' };
  const themeStorageKey = 'christmas-tree-theme';
  const effectStoragePrefix = 'christmas-tree-effect-';
  // Let <picture> fetch only the selected source. Keep the previous layer
  // painted until the replacement has decoded, even on rapid rotations.
  async function revealLandscape() {
    const src = lakeImage.currentSrc;
    if (!src) return;
    try {
      await lakeImage.decode();
    } catch {
      if (!lakeImage.complete || !lakeImage.naturalWidth) return;
    }
    if (src !== lakeImage.currentSrc) return;
    const portrait = lakeImage.naturalHeight > lakeImage.naturalWidth;
    landscape.style.setProperty(portrait ? '--lake-tall' : '--lake-wide', `url("${src}")`);
    if (landscape.classList.contains('is-ready')) landscape.classList.add('can-blend');
    landscape.classList.toggle('is-portrait', portrait);
    landscape.classList.add('is-ready');
  }

  lakeImage.addEventListener('load', revealLandscape);
  if (lakeImage.complete) revealLandscape();

  const scene = window.createChristmasScene?.(canvas, { reducedMotion: reducedMotion.matches });
  let lastShot = 'gather';
  let manualShot = null;
  let paused = false;

  function setPaused(value) {
    if (paused === value) return;
    paused = value;
    scene.setPaused(paused);

    const label = paused ? '继续动效' : '暂停动效';
    pauseButton.setAttribute('aria-pressed', String(paused));
    pauseButton.setAttribute('aria-label', label);
    pauseButton.title = label;
  }

  function setDisclosureOpen({ button, panel }, open, returnFocus = false) {
    const changed = panel.hidden === open;
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (returnFocus) button.focus();
    if (changed) scheduleControlsIdle();
  }

  function toggleDisclosure(disclosure, firstChoice) {
    const open = disclosure.panel.hidden;
    if (open) {
      for (const other of disclosures) {
        if (other !== disclosure && !other.panel.hidden) setDisclosureOpen(other, false);
      }
    }
    setDisclosureOpen(disclosure, open);
    if (open) firstChoice.focus();
  }

  function savedPreference(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function savePreference(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // The preference still applies on this page.
    }
  }

  function savedTheme() {
    const theme = savedPreference(themeStorageKey);
    return Object.hasOwn(themeNames, theme) ? theme : 'gold';
  }

  function applyTheme(theme) {
    root.dataset.theme = theme;
    themeDisclosure.button.title = `主题，当前为${themeNames[theme]}`;
    themeDisclosure.button.setAttribute('aria-label', themeDisclosure.button.title);
    scene.setTheme(theme);
    for (const choice of themeChoices) {
      choice.setAttribute('aria-pressed', String(choice.dataset.themeChoice === theme));
    }
  }

  function finishManualShot(shot) {
    if (manualShot !== shot) return false;
    manualShot = null;
    controlDeck.inert = false;
    endShotButton.hidden = true;
    root.removeAttribute('data-shot-playing');
    scene.setAmbientSuspended(false);
    if (shot.returnFocus) shot.returnFocus.focus({ preventScroll: true });
    scheduleControlsIdle();
    return true;
  }

  function cancelShot() {
    if (!manualShot) return;
    if (manualShot.timer !== null) clearTimeout(manualShot.timer);
    else scene.stop();
    finishManualShot(manualShot);
    status.textContent = '已退出动效。';
  }

  function queueShot(shot, replay = false) {
    if (manualShot) return;
    setDisclosureOpen(effectDisclosure, false);
    setDisclosureOpen(themeDisclosure, false);
    scene.setAmbientSuspended(true);

    const playing = { timer: null, returnFocus: usingKeyboard ? (replay ? replayButton : effectDisclosure.button) : null };
    manualShot = playing;
    if (controlDeck.contains(document.activeElement)) document.activeElement.blur();
    controlDeck.inert = true;
    root.setAttribute('data-shot-playing', shot);
    endShotButton.hidden = reducedMotion.matches;
    if (usingKeyboard) endShotButton.focus({ preventScroll: true });
    scheduleControlsIdle();
    status.textContent = `即将播放${shotNames[shot]}。按 Escape 可退出。`;

    playing.timer = setTimeout(() => {
      if (manualShot !== playing) return;
      playing.timer = null;
      setPaused(false);
      lastShot = shot;
      if (reducedMotion.matches && shot === 'celebration') {
        const greeting = document.createElement('span');
        greeting.lang = 'en';
        greeting.textContent = 'Merry Christmas!';
        status.replaceChildren('已选择圣诞烟花动效。', greeting);
      } else if (reducedMotion.matches && shot === 'flythrough') {
        status.textContent = '已按你的减少动态效果设置保留静态视角。';
      } else {
        status.textContent = reducedMotion.matches
          ? `已选择${shotNames[shot]}动效。`
          : `正在${replay ? '重播' : '播放'}${shotNames[shot]}动效。`;
      }
      try {
        scene.play(shot, () => {
          if (finishManualShot(playing) && !reducedMotion.matches) {
            status.textContent = `${shotNames[shot]}动效已播放完毕。`;
          }
        });
      } catch (error) {
        finishManualShot(playing);
        throw error;
      }
    }, reducedMotion.matches ? 0 : 260);
  }

  function dismissDisclosureIfOutside({ target }) {
    for (const disclosure of disclosures) {
      const { button, panel } = disclosure;
      if (!panel.hidden && !panel.contains(target) && !button.contains(target)) {
        setDisclosureOpen(disclosure, false);
      }
    }
  }

  if (scene) {
    pauseButton.hidden = reducedMotion.matches;
    applyTheme(savedTheme());

    for (const button of effectButtons) {
      const { effect } = button.dataset;
      const storageKey = `${effectStoragePrefix}${effect}`;
      const preference = savedPreference(storageKey);
      const enabled = preference === 'true' || (preference === null && ['fairy', 'snow'].includes(effect));
      button.setAttribute('aria-pressed', String(enabled));
      scene.setEffect(effect, enabled);

      button.addEventListener('click', () => {
        const enabled = button.getAttribute('aria-pressed') !== 'true';
        button.setAttribute('aria-pressed', String(enabled));
        scene.setEffect(effect, enabled);
        savePreference(storageKey, String(enabled));
        status.textContent = `已${enabled ? '开启' : '关闭'}${effectNames[effect]}。`;
      });
    }
    scene.play(lastShot);
    endShotButton.addEventListener('click', cancelShot);

    effectDisclosure.button.addEventListener('click', () => {
      toggleDisclosure(effectDisclosure, shotButtons[0]);
    });

    themeDisclosure.button.addEventListener('click', () => {
      const selected = Array.from(themeChoices).find(choice => choice.dataset.themeChoice === root.dataset.theme);
      toggleDisclosure(themeDisclosure, selected ?? themeChoices[0]);
    });

    for (const button of shotButtons) {
      button.addEventListener('click', () => queueShot(button.dataset.shot));
    }

    for (const choice of themeChoices) {
      choice.addEventListener('click', () => {
        const theme = choice.dataset.themeChoice;
        applyTheme(theme);
        savePreference(themeStorageKey, theme);
        setDisclosureOpen(themeDisclosure, false, true);
        status.textContent = `已切换至${themeNames[theme]}。`;
      });
    }

    replayButton.addEventListener('click', () => queueShot(lastShot, true));

    document.addEventListener('click', dismissDisclosureIfOutside);
    document.addEventListener('focusin', dismissDisclosureIfOutside);

    let touchPointerId = null;
    let tap = null;

    function resetPointer() {
      tap = null;
      touchPointerId = null;
      scene.setPointer(0, 0, false);
    }

    pauseButton.addEventListener('click', () => {
      if (reducedMotion.matches || manualShot) return;
      if (!paused) resetPointer();
      setPaused(!paused);
      status.textContent = paused ? '动效已暂停。' : '动效已继续。';
    });

    function updatePointer(event) {
      if (paused || reducedMotion.matches) return;
      if (event.pointerType === 'touch' ? event.pointerId !== touchPointerId : touchPointerId !== null) return;
      if (tap && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) >= 9) tap = null;

      const bounds = canvas.getBoundingClientRect();
      if (bounds.width === 0 || bounds.height === 0) return;
      const x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
      const y = ((event.clientY - bounds.top) / bounds.height) * 2 - 1;
      scene.setPointer(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)), true);
    }

    function endPointer(event) {
      if (event.pointerType === 'touch' ? event.pointerId === touchPointerId : touchPointerId === null) {
        resetPointer();
      }
    }

    canvas.addEventListener('pointerdown', (event) => {
      tap = event.isPrimary && event.button === 0 && !manualShot && disclosures.every(d => d.panel.hidden)
        ? { x: event.clientX, y: event.clientY, id: event.pointerId } : null;
      if (paused || reducedMotion.matches || event.pointerType !== 'touch' || !event.isPrimary) return;
      touchPointerId = event.pointerId;
      updatePointer(event);
    }, { passive: true });
    canvas.addEventListener('pointermove', updatePointer, { passive: true });
    canvas.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'touch') endPointer(event);
    });
    canvas.addEventListener('pointerup', (event) => {
      if (tap?.id === event.pointerId && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) < 9) {
        const rect = canvas.getBoundingClientRect();
        scene.spark((tap.x - rect.left) / rect.width, (tap.y - rect.top) / rect.height);
      }
      tap = null;
      if (event.pointerType !== 'mouse') endPointer(event);
    });
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('lostpointercapture', (event) => {
      if (event.pointerType === 'touch') endPointer(event);
    });
    window.addEventListener('blur', resetPointer);

    reducedMotion.addEventListener('change', ({ matches }) => {
      if (matches) resetPointer();
      scene.setReducedMotion(matches);
      if (matches) setPaused(false);
      pauseButton.hidden = matches;
    });
  } else {
    document.body.setAttribute('data-scene-unavailable', '');
    for (const button of effectButtons) button.disabled = true;
    for (const { button } of disclosures) button.disabled = true;
    pauseButton.disabled = true;
    replayButton.disabled = true;
    status.textContent = '当前浏览器无法绘制粒子场景。';
  }

  const supportsStandardFullscreen = typeof root.requestFullscreen === 'function'
    && typeof document.exitFullscreen === 'function' && document.fullscreenEnabled !== false;
  const supportsWebkitFullscreen = typeof root.webkitRequestFullscreen === 'function'
    && typeof document.webkitExitFullscreen === 'function' && document.webkitFullscreenEnabled !== false;
  const navigationKeys = new Set(['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter', ' ', 'Escape']);
  let preferImmersive = !supportsStandardFullscreen && !supportsWebkitFullscreen;
  let immersive = false;
  let fullscreenRequestPending = false;
  let fullscreenRequestTimer = null;
  let controlsIdleTimer = null;
  let presentationActive = false;
  let usingKeyboard = true;
  let pointerId;
  let pointerX;
  let pointerY;

  function isNativeFullscreen() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function isPresenting() {
    return immersive || isNativeFullscreen();
  }

  function keepControlsVisible(focusTarget) {
    if (disclosures.some(({ panel }) => !panel.hidden)) return true;
    if (!usingKeyboard || !focusTarget ||
      (focusTarget !== endShotButton && focusTarget !== fullscreenButton && !controlDeck.contains(focusTarget))) return false;
    try {
      return focusTarget.matches(':focus-visible');
    } catch {
      return true;
    }
  }

  function scheduleControlsIdle(focusTarget = document.activeElement) {
    clearTimeout(controlsIdleTimer);
    controlsIdleTimer = null;
    if (!isPresenting() || keepControlsVisible(focusTarget)) return;

    controlsIdleTimer = setTimeout(() => {
      controlsIdleTimer = null;
      if (keepControlsVisible(document.activeElement)) return;
      if (isPresenting()) root.setAttribute('data-controls-hidden', '');
    }, 3000);
  }

  function noteControlActivity() {
    if (isPresenting()) root.removeAttribute('data-controls-hidden');
    scheduleControlsIdle();
  }

  function syncFullscreenButton() {
    const active = isPresenting();
    controlDeck.hidden = active;
    if (active && !presentationActive) {
      for (const disclosure of disclosures) setDisclosureOpen(disclosure, false);
    }
    const mode = immersive || (!active && preferImmersive) ? '沉浸模式' : '全屏';
    const label = `${active ? '退出' : '进入'}${mode}`;
    fullscreenButton.setAttribute('aria-pressed', String(active));
    fullscreenButton.setAttribute('aria-label', label);
    fullscreenButton.title = label;
    if (presentationActive !== active || !active) {
      root.removeAttribute('data-controls-hidden');
      scheduleControlsIdle();
    }
    presentationActive = active;
  }

  function finishFullscreenRequest() {
    clearTimeout(fullscreenRequestTimer);
    fullscreenRequestTimer = null;
    fullscreenRequestPending = false;
  }

  function enterImmersive() {
    finishFullscreenRequest();
    preferImmersive = true;
    immersive = true;
    syncFullscreenButton();
    status.textContent = '已进入沉浸模式。';
  }

  function exitImmersive() {
    immersive = false;
    syncFullscreenButton();
    status.textContent = '已退出沉浸模式。';
  }

  function handleFullscreenChange() {
    finishFullscreenRequest();
    if (isNativeFullscreen()) {
      immersive = false;
      preferImmersive = false;
    }
    syncFullscreenButton();
  }

  function handleFullscreenError() {
    if (fullscreenRequestPending) enterImmersive();
  }

  function trackPointer({ pointerId: nextId, clientX, clientY, isTrusted }) {
    if (isTrusted === false) return;
    if (pointerId === nextId && pointerX === clientX && pointerY === clientY) return;
    pointerId = nextId;
    pointerX = clientX;
    pointerY = clientY;
    usingKeyboard = false;
    noteControlActivity();
  }

  document.addEventListener('pointermove', trackPointer, { passive: true });
  document.addEventListener('pointerdown', ({ pointerId: nextId, clientX, clientY, isTrusted }) => {
    if (isTrusted === false) return;
    usingKeyboard = false;
    pointerId = nextId;
    pointerX = clientX;
    pointerY = clientY;
    noteControlActivity();
  }, { capture: true, passive: true });
  document.addEventListener('focusin', ({ target }) => {
    if (usingKeyboard) scheduleControlsIdle(target);
  });
  document.addEventListener('focusout', ({ relatedTarget }) => {
    if (usingKeyboard && !relatedTarget) scheduleControlsIdle(null);
  });
  document.addEventListener('keydown', (event) => {
    if (event.isTrusted === false) return;
    if (navigationKeys.has(event.key)) {
      usingKeyboard = true;
      noteControlActivity();
    }
    if (event.key !== 'Escape') return;
    const activeDisclosure = disclosures.find(({ panel }) => !panel.hidden);
    if (activeDisclosure) {
      event.preventDefault();
      setDisclosureOpen(activeDisclosure, false, true);
    } else if (manualShot) {
      event.preventDefault();
      cancelShot();
    } else if (immersive) {
      event.preventDefault();
      exitImmersive();
    }
  }, { capture: true });

  document.addEventListener('fullscreenchange', handleFullscreenChange);
  document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
  document.addEventListener('fullscreenerror', handleFullscreenError);
  document.addEventListener('webkitfullscreenerror', handleFullscreenError);
  fullscreenButton.addEventListener('click', async () => {
    if (fullscreenRequestPending) return;
    if (immersive) {
      exitImmersive();
      return;
    }
    if (isNativeFullscreen()) {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.webkitExitFullscreen();
        syncFullscreenButton();
      } catch {
        status.textContent = '当前浏览器无法退出全屏。';
      }
      return;
    }
    if (preferImmersive) {
      enterImmersive();
      return;
    }

    fullscreenRequestPending = true;
    try {
      if (supportsStandardFullscreen) {
        await root.requestFullscreen();
        if (isNativeFullscreen()) handleFullscreenChange();
        else handleFullscreenError();
      } else {
        root.webkitRequestFullscreen();
        if (fullscreenRequestPending) {
          fullscreenRequestTimer = setTimeout(handleFullscreenError, 1000);
        }
      }
    } catch {
      handleFullscreenError();
    }
  });
  syncFullscreenButton();
})();
