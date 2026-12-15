(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const maxFlakes = 280;
  const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
  const between = (min, max) => min + Math.random() * (max - min);

  function smooth(value) {
    const t = clamp(value);
    return t * t * (3 - 2 * t);
  }

  function makeSprite(kind) {
    const image = document.createElement("canvas");
    image.width = image.height = 48;
    const ink = image.getContext("2d");
    const glow = ink.createRadialGradient(24, 24, 0, 24, 24, 24);
    if (kind === "soft") {
      // A defocused flake has a soft disk instead of a bright pinprick.
      glow.addColorStop(0, "rgba(221,241,255,.85)");
      glow.addColorStop(0.32, "rgba(207,231,255,.69)");
      glow.addColorStop(0.62, "rgba(179,216,249,.26)");
    } else {
      glow.addColorStop(0, kind === "crystal" ? "rgba(213,242,255,.46)" : "rgba(240,250,255,.93)");
      glow.addColorStop(0.23, "rgba(189,223,247,.55)");
      glow.addColorStop(0.55, "rgba(140,191,225,.14)");
    }
    glow.addColorStop(1, "rgba(116,173,212,0)");
    ink.fillStyle = glow;
    ink.fillRect(0, 0, 48, 48);

    if (kind === "crystal") {
      ink.strokeStyle = "rgba(234,249,255,.87)";
      ink.lineWidth = 2.15;
      ink.lineCap = "round";
      ink.translate(24, 24);
      ink.beginPath();
      for (let ray = 0; ray < 6; ray++) {
        ink.moveTo(0, 0);
        ink.lineTo(0, -17);
        ink.moveTo(-5, -12);
        ink.lineTo(0, -8);
        ink.lineTo(5, -12);
        ink.rotate(TAU / 6);
      }
      ink.stroke();
    }
    return image;
  }

  function makeFlake(progress, foreground = false) {
    const near = Math.random();
    const crystal = !foreground && near > 0.64 && near < 0.93 && Math.random() < 0.18;
    return {
      x: between(-0.018, 1.018),
      progress,
      phase: between(0, TAU),
      sway: between(0.28, 0.93),
      drift: foreground ? between(0.032, 0.074) : between(0.008, 0.035) * (0.5 + near),
      wind: foreground ? between(-0.17, 0.09) : between(-0.045, 0.043),
      flutter: between(0.68, 1.68),
      gust: between(0.17, 0.35),
      speed: foreground ? 0.112 + near * 0.063 : (0.024 + near ** 1.6 * 0.055) * between(0.84, 1.16),
      radius: foreground ? 10 + near * 14 : (1.18 + near ** 2.4 * 5.4) * (crystal ? 1.55 : 1),
      crystal,
      alpha: foreground ? 0.21 - near * 0.12 : between(0.43, 0.83) * (0.78 + near * 0.28),
      age: 0,
    };
  }

  function advanceFlakes(flakes, delta) {
    let remaining = 0;
    for (const flake of flakes) {
      flake.age += delta;
      const flutter = flake.age * flake.flutter + flake.phase;
      const speed = flake.speed * (1 + flake.gust * Math.sin(flutter) + 0.08 * Math.sin(flutter * 0.51));
      flake.progress += delta * speed;
      if (flake.progress < 1.032) flakes[remaining++] = flake;
    }
    flakes.length = remaining;
  }

  window.createChristmasSnow = (context) => {
    const powder = makeSprite("powder");
    const crystal = makeSprite("crystal");
    const soft = makeSprite("soft");
    const flakes = [];
    const foreground = [];
    let nextNear = 0;
    let showForeground = false;
    let spawnBudget = 0;
    let strength = 0;
    let stillFlakes;

    function drawFlakes(visibleFlakes, width, height, scale, amount) {
      const near = visibleFlakes === foreground;
      const driftWidth = Math.min(width, height * 1.25);
      context.save();
      context.globalCompositeOperation = "lighter";
      for (const flake of visibleFlakes) {
        const sway = flake.age * flake.sway + flake.phase;
        const meander = flake.drift * (Math.sin(sway) + Math.sin(sway * 0.62 + flake.phase) * 0.31);
        const x = width * flake.x + driftWidth * (meander + flake.wind * flake.progress);
        const y = height * flake.progress;
        const radius = flake.radius * scale;
        const rise = smooth((flake.progress + 0.009) / 0.082);
        const fade = 1 - smooth((flake.progress - 0.88) / 0.151);
        let opacity = flake.alpha * rise * fade * amount * smooth(flake.age * 2.4);
        if (near) {
          // Ease the closest layer out over the illuminated tree and its reflection.
          const cone = Math.min(width * 0.45, height * 0.27) * smooth((flake.progress - 0.12) / 0.64);
          const clearance = Math.abs(x - width / 2) - cone;
          opacity *= 0.17 + 0.83 * smooth(clearance / (radius * 4));
        }
        if (opacity < 0.008 || x < -radius || x > width + radius) continue;
        context.globalAlpha = opacity;
        context.drawImage(near ? soft : flake.crystal ? crystal : powder, x - radius, y - radius, radius * 2, radius * 2);
      }
      context.restore();
    }

    return {
      draw(delta, width, height, scale, enabled, reducedMotion) {
        showForeground = !reducedMotion;
        if (!reducedMotion && delta > 0) {
          strength = clamp(strength + delta * (enabled ? 1.5 : -2.5));
          if (enabled) {
            if (flakes.length === 0) {
              const earlyFlakes = Math.round(clamp(width * 0.135, 54, 208));
              for (let index = 0; index < earlyFlakes; index++) flakes.push(makeFlake(between(0.08, 0.91)));
              const earlyNear = Math.round(clamp(width / 420, 1, 4));
              for (let i = 0; i < earlyNear; i++) foreground.push(makeFlake(between(0.08, 0.91), true));
            }
            nextNear -= delta;
            if (nextNear <= 0) {
              if (foreground.length < 7) foreground.push(makeFlake(-0.025, true));
              nextNear = between(0.8, 1.8) * clamp(940 / width, 1, 2.2);
            }
            spawnBudget += delta * clamp(width * 0.007, 2.8, 11);
            const count = Math.floor(spawnBudget);
            spawnBudget -= count;
            for (let index = 0; index < count && flakes.length < maxFlakes; index++) flakes.push(makeFlake(-0.025));
          } else {
            spawnBudget = 0;
            if (!strength) {
              flakes.length = foreground.length = 0;
              nextNear = 0;
            }
          }

          advanceFlakes(flakes, delta);
          advanceFlakes(foreground, delta);
        }

        let visibleFlakes = reducedMotion && !enabled ? [] : flakes;
        if (reducedMotion && enabled && flakes.length === 0) {
          stillFlakes ??= Array.from({ length: 18 }, () => ({ ...makeFlake(between(0.08, 0.91)), age: 1 }));
          visibleFlakes = stillFlakes;
        }
        if (visibleFlakes.length === 0) return;

        drawFlakes(visibleFlakes, width, height, scale, reducedMotion ? 1 : strength);
      },
      drawForeground(width, height, scale) {
        if (showForeground && foreground.length) drawFlakes(foreground, width, height, scale, strength);
      },
    };
  };
})();
