(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const FACE = "italic 700";
  const SERIF = 'Georgia, "Times New Roman", serif';
  const fallback = { ice: "132,202,255", silver: "243,249,255", gold: "255,211,142" };
  const candlelight = "255,248,231";
  const firstLaunch = 4.48;
  const firstRelease = 10.03;
  const backgroundEnd = 13.55;
  const messageEnd = 14.6;
  const clamp = (value) => Math.max(0, Math.min(1, value));
  const ease = (value) => value * value * (3 - 2 * value);
  const rgba = (color, alpha) => `rgba(${color},${alpha})`;

  function randomSequence(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  const salvo = [
    { launch: firstLaunch, burst: 5.34, from: 0.08, x: 0.22, y: 0.32, radius: 0.275, tone: "gold" },
    { launch: 4.55, burst: 5.45, from: 0.92, x: 0.78, y: 0.30, radius: 0.286, tone: "ice" },
    { launch: 4.73, burst: 5.61, from: 0.52, x: 0.50, y: 0.44, radius: 0.227, tone: "gold" },
    { launch: 4.99, burst: 5.91, from: 0.34, x: 0.34, y: 0.18, radius: 0.198, tone: "ice" },
    { launch: 5.09, burst: 6.08, from: 0.66, x: 0.66, y: 0.21, radius: 0.210, tone: "gold" },
    { launch: 5.62, burst: 6.58, from: 0.10, x: 0.15, y: 0.59, radius: 0.226, tone: "ice" },
    { launch: 5.74, burst: 6.74, from: 0.90, x: 0.85, y: 0.56, radius: 0.234, tone: "gold" },
    { launch: 7.31, burst: 8.34, from: 0.09, x: 0.24, y: 0.37, radius: 0.218, tone: "gold" },
    { launch: 7.54, burst: 8.53, from: 0.91, x: 0.76, y: 0.34, radius: 0.213, tone: "ice" },
    { launch: 9.15, burst: 10.17, from: 0.10, x: 0.17, y: 0.49, radius: 0.221, tone: "ice" },
    { launch: 9.46, burst: 10.48, from: 0.90, x: 0.83, y: 0.52, radius: 0.223, tone: "gold" },
  ];

  function shellX(shell, width, height) {
    if (shell.interactive) return shell.x * width;
    return width * (0.5 + (shell.x - 0.5) * (width / height < 0.75 ? 0.88 : 1));
  }

  function makeSparks(seed, count) {
    const random = randomSequence(seed);
    return Array.from({ length: count }, (_, index) => {
      const angle = (index + (random() - 0.5) * 0.85) * TAU / count;
      const distance = 0.14 + random() ** 0.65 * 0.93;
      return {
        dx: Math.cos(angle) * distance,
        dy: Math.sin(angle) * distance,
        size: 0.62 + random() * 1.18,
        delay: random() * 0.17,
        duration: 1.09 + random() * 1.67,
        trail: 0.11 + random() * 0.22,
        phase: random() * TAU,
        bright: random() > 0.35,
      };
    });
  }

  function createMessage(stacked) {
    const lines = stacked ? ["Merry", "Christmas!"] : ["Merry Christmas!"];
    const mask = document.createElement("canvas");
    const ink = mask.getContext("2d", { willReadFrequently: true });
    const probeSize = 148;
    mask.width = 1000;
    ink.font = `${FACE} ${probeSize}px ${SERIF}`;
    const measured = Math.max(...lines.map((line) => ink.measureText(line).width));
    const fontSize = Math.min(stacked ? 216 : 190, probeSize * 910 / Math.max(1, measured));
    const baselines = stacked ? [fontSize * 0.89, fontSize * 1.81] : [fontSize * 0.89];
    mask.height = Math.ceil(fontSize * (stacked ? 2.14 : 1.22));
    ink.textAlign = "center";
    ink.textBaseline = "alphabetic";
    ink.fillStyle = "#fff";
    lines.forEach((line, index) => {
      const size = stacked && index === 0 ? fontSize * 0.88 : fontSize;
      ink.font = `${FACE} ${size}px ${SERIF}`;
      ink.fillText(line, mask.width / 2, baselines[index]);
    });

    const bitmap = ink.getImageData(0, 0, mask.width, mask.height).data;
    const random = randomSequence(stacked ? 38476 : 18082);
    const step = stacked ? 4 : 3;
    const groups = [[], [], []];
    let glyphTop = mask.height;
    let glyphBottom = 0;
    for (let y = 1; y < mask.height; y += step) {
      for (let x = 1; x < mask.width; x += step) {
        const px = x + Math.floor(random() * step * 0.72);
        const py = y + Math.floor(random() * step * 0.72);
        if (px >= mask.width || py >= mask.height) continue;
        const coverage = bitmap[(py * mask.width + px) * 4 + 3] / 255;
        if (coverage < 0.40) continue;
        glyphTop = Math.min(glyphTop, py);
        glyphBottom = Math.max(glyphBottom, py);

        const position = px / mask.width;
        const origin = position < 0.37 ? 0 : position > 0.63 ? 1 : 2;
        const tone = random();
        const fallDirection = position * 2 - 1;
        groups[tone < 0.23 ? 0 : tone < 0.45 ? 1 : 2].push({
          x: px,
          y: py,
          origin,
          onset: random() * 0.30 + (py / mask.height) * 0.12,
          travel: 0.61 + random() * 0.43,
          spin: (random() - 0.5) * 0.22,
          pulse: random() * TAU,
          opacity: coverage * (0.78 + random() * 0.22),
          radius: 0.70 + random() * 0.80,
          release: random() * 0.78 + py / mask.height * 0.17,
          life: 2.30 + random() * 1.25,
          speed: 4 + random() * 19,
          drift: fallDirection * (11 + random() * 20) + (random() - 0.5) * 32,
          ember: random() < 0.15,
        });
      }
    }
    if (glyphBottom <= glyphTop) {
      glyphTop = 0;
      glyphBottom = mask.height;
    }
    return { mask, groups, glyphTop, glyphBottom };
  }

  window.createChristmasFireworks = (context) => {
    const shells = salvo.map((rocket, index) => ({
      ...rocket,
      sparks: makeSparks(1977 + index * 312, index < 3 ? 166 : 132),
    }));
    const layouts = new Map();
    const wishes = [];
    const sparkLights = new Map();

    function sparkLight(color) {
      if (!sparkLights.has(color)) {
        const sprite = document.createElement("canvas");
        sprite.width = sprite.height = 48;
        const ink = sprite.getContext("2d");
        const halo = ink.createRadialGradient(24, 24, 0, 24, 24, 24);
        halo.addColorStop(0, "#fff");
        halo.addColorStop(0.12, rgba(color, 0.90));
        halo.addColorStop(0.28, rgba(color, 0.32));
        halo.addColorStop(1, rgba(color, 0));
        ink.fillStyle = halo;
        ink.fillRect(0, 0, 48, 48);
        // Theme transitions can introduce intermediate tints.
        if (sparkLights.size >= 24) sparkLights.delete(sparkLights.keys().next().value);
        sparkLights.set(color, sprite);
      }
      return sparkLights.get(color);
    }

    function drawBloom(x, y, radius, color, opacity) {
      if (opacity < 0.015) return;
      const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, rgba(color, 0.78));
      gradient.addColorStop(0.22, rgba(color, 0.35));
      gradient.addColorStop(1, rgba(color, 0));
      context.globalAlpha = opacity;
      context.fillStyle = gradient;
      context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    function rocketPoint(shell, progress, width, height) {
      const start = shell.interactive ? 1 : 1.02;
      const lift = progress * (1.38 - 0.38 * progress);
      const travel = shell.interactive ? ease(progress) : progress * progress;
      return {
        x: shell.from * width + (shellX(shell, width, height) - shell.from * width) * travel,
        y: (start + (shell.y - start) * lift) * height,
      };
    }

    function drawRocket(shell, elapsed, width, height, size, color, white) {
      const progress = clamp((elapsed - shell.launch) / (shell.burst - shell.launch));
      if (progress <= 0.003) return;
      const tint = rgba(color, 1);
      const highlight = rgba(white, 1);
      const afterglow = clamp((elapsed - shell.burst) / 0.18);
      const strength = clamp(progress * 11) * (1 - afterglow) ** 2;
      const head = rocketPoint(shell, progress, width, height);
      const tailStart = Math.max(0, progress - 0.36 * (1 - afterglow));
      const tail = rocketPoint(shell, tailStart, width, height);
      const train = context.createLinearGradient(tail.x, tail.y, head.x, head.y);
      train.addColorStop(0, rgba(color, 0));
      train.addColorStop(0.45, rgba(color, 0.35));
      train.addColorStop(0.78, rgba(color, 0.84));
      train.addColorStop(1, highlight);
      context.beginPath();
      context.moveTo(tail.x, tail.y);
      for (let step = 1; step <= 6; step++) {
        const point = rocketPoint(shell, tailStart + (progress - tailStart) * step / 6, width, height);
        context.lineTo(point.x, point.y);
      }
      context.lineCap = "round";
      context.strokeStyle = train;
      context.globalAlpha = strength * 0.28;
      context.lineWidth = size * 7.0;
      context.stroke();
      context.globalAlpha = strength * 0.92;
      context.lineWidth = size * 2.5;
      context.stroke();

      for (let index = 25; index >= 0; index--) {
        const sample = progress - index * 0.017 * (1 - afterglow);
        if (sample < 0) continue;
        const point = rocketPoint(shell, sample, width, height);
        const spread = Math.sin(index * 2.39 + progress * 7) * size * index * 0.37;
        const remaining = (1 - index / 26) * (0.84 + Math.sin(index * 2.13 + progress * 18) * 0.16);
        context.globalAlpha = remaining ** 1.56 * strength;
        context.fillStyle = index < 4 ? highlight : tint;
        const radius = size * (0.47 + remaining * 1.59);
        context.fillRect(point.x + spread - radius, point.y - radius, radius * 2, radius * 2);
      }
      drawBloom(head.x, head.y, size * 22, color, 0.82 * strength);
      drawBloom(head.x, head.y, size * 8, white, 0.88 * strength);
    }

    function drawWaterlight(shell, age, width, height, x, radius, size, lamp, tint) {
      const shore = width <= height * 0.8 ? 0.736 : 0.712;
      if (age <= 0 || age >= 2 || shell.y >= shore) return;

      // Clear the foot of the tree and soften the light over its own reflection.
      const tree = 1 - ease(clamp(Math.abs(x - width * 0.5) / Math.min(width * 0.46, height * 0.30)));
      const surface = height * (shore + (0.76 - shore) * tree);
      const strength = (1 - Math.exp(-age * 26)) * Math.exp(-age * 1.58) *
        (1 - ease(clamp((age - 1.25) / 0.75))) * (1 - tree * 0.68) * (shell.interactive ? 1 : 0.76);
      if (strength < 0.012) return;
      const length = (height - surface) * (0.95 - 0.38 * shell.y);
      const reach = radius * (0.19 + 0.81 * (1 - Math.exp(-age * 3.2)));
      context.globalAlpha = strength * 0.46;
      context.drawImage(lamp, x - reach, surface, reach * 2, length);
      context.globalAlpha = strength * 0.72;
      context.drawImage(lamp, x - reach * 0.36, surface, reach * 0.72, length * 0.68);

      // Reuse the burst's seeded phases so each column breaks up differently.
      // Ripples are longer and wider towards the viewer.
      const count = Math.min(width < 600 ? 54 : 88, Math.ceil(length * 0.62));
      const clock = (shell.burst + age) * 3;
      context.fillStyle = tint;
      for (let i = 0; i < count; i++) {
        const spark = shell.sparks[i];
        const depth = (i + spark.delay * 4) / count;
        const wave = Math.sin(depth * 58 - clock) * 0.05 + Math.cos(depth * 133 + clock) * 0.034;
        const offset = Math.sin(spark.phase) * (spark.bright ? 0.14 : 0.61) + wave;
        const glint = 0.65 + 0.35 * Math.cos(spark.phase + 2 * clock);
        const alpha = strength * glint * (1 - depth) ** 1.17 * (spark.bright ? 1 : 0.56);
        if (alpha < 0.012) continue;
        const px = x + reach * offset * (0.52 + depth);
        const py = surface + depth * length;
        const w = (2 + spark.trail * reach * 0.78) * (0.35 + depth * 1.47);
        const h = Math.max(0.65, size * spark.size * (0.54 + depth));
        context.globalAlpha = alpha * 0.64;
        context.drawImage(lamp, px - w * 2.2, py - h * 3, w * 4.4, h * 6);
        context.globalAlpha = alpha;
        context.fillRect(px - w / 2, py, w, h);
      }
    }

    function drawExplosion(shell, elapsed, width, height, size, color, white) {
      const age = elapsed - shell.burst;
      const originX = shellX(shell, width, height);
      const originY = shell.y * height;
      const radius = Math.min(width, height * 1.28) * shell.radius;
      const across = radius * (0.97 + Math.min(1.9, width / height) * 0.13);
      const rise = radius * 0.91;
      const tint = rgba(color, 1);
      const highlight = rgba(white, 1);
      const flash = (1 - clamp(age / 0.61)) ** 1.55;
      const lamp = sparkLight(color);
      drawWaterlight(shell, age, width, height, originX, radius, size, lamp, tint);
      drawBloom(originX, originY, radius * (0.43 + 0.36 * (1 - flash)), color, flash * 0.92);
      drawBloom(originX, originY, radius * 0.17, white, flash * 0.91);
      drawBloom(originX, originY, size * 13, candlelight, flash);

      for (const spark of shell.sparks) {
        const travel = age - spark.delay;
        if (travel < 0 || travel >= spark.duration) continue;
        const progress = travel / spark.duration;
        const stretch = 1 - Math.exp(-travel * 1.97);
        const gravity = radius * travel * travel * 0.112;
        const x = originX + spark.dx * across * stretch;
        const y = originY + spark.dy * rise * stretch + gravity;
        const flicker = 0.84 + Math.sin(spark.phase + travel * 21) * 0.16;
        const alpha = (1 - progress) ** 1.12 * flicker * clamp(travel * 19);
        if (alpha < 0.014) continue;
        const thickness = size * spark.size * (1.05 - progress * 0.48);

        if (spark.bright && thickness > 0.64) {
          const previous = Math.max(0, travel - spark.trail);
          const previousStretch = 1 - Math.exp(-previous * 1.97);
          context.beginPath();
          context.moveTo(originX + spark.dx * across * previousStretch,
            originY + spark.dy * rise * previousStretch + radius * previous * previous * 0.112);
          const middle = (previous + travel) * 0.50;
          const middleStretch = 1 - Math.exp(-middle * 1.97);
          context.quadraticCurveTo(
            originX + spark.dx * across * middleStretch,
            originY + spark.dy * rise * middleStretch + radius * middle * middle * 0.112,
            x, y,
          );
          context.lineCap = "round";
          context.strokeStyle = tint;
          context.globalAlpha = alpha * 0.12;
          context.lineWidth = Math.max(1.05, thickness * 3.2);
          context.stroke();
          context.globalAlpha = alpha * 0.63;
          context.lineWidth = Math.max(0.53, thickness * 0.63);
          context.stroke();
          // Cooling embers follow the same ballistic arc as the bright head.
          context.fillStyle = tint;
          const tail = Math.min(travel, spark.trail * 1.6);
          for (let dot = 1; dot <= 6; dot++) {
            const t = travel - tail * dot / 6;
            const trailStretch = 1 - Math.exp(-t * 1.97);
            const flutter = Math.sin(spark.phase * dot + travel * 7);
            const tx = originX + spark.dx * across * trailStretch + flutter * size * dot * 0.48;
            const ty = originY + spark.dy * rise * trailStretch + radius * t * t * 0.112;
            context.globalAlpha = alpha * (1 - dot / 8) * (0.69 + flutter * 0.29);
            context.fillRect(tx, ty, thickness, thickness);
          }
        }

        const halo = thickness * (spark.bright ? 7 : 4.5);
        context.globalAlpha = alpha;
        context.drawImage(lamp, x - halo, y - halo, halo * 2, halo * 2);
        context.fillStyle = spark.bright && progress < 0.69 ? highlight : tint;
        context.fillRect(x - thickness / 2, y - thickness / 2, thickness, thickness);
      }
    }

    return {
      spark(x, y, time, palette) {
        if (wishes.length >= 6) wishes.shift();
        const colors = [palette.gold, palette.silver, "255,157,116", "142,204,255", "255,202,109"];
        const heightFraction = 1 - y;
        wishes.push({
          interactive: true, x, y,
          from: x + (0.5 - x) * 0.13 * heightFraction,
          launch: time,
          burst: time + 0.27 + 0.60 * Math.sqrt(heightFraction),
          radius: 0.14 + Math.random() * 0.085,
          tint: colors[Math.floor(Math.random() * colors.length)],
          sparks: makeSparks(Math.floor(Math.random() * 1e6), 128),
        });
      },

      drawSparks(time, width, height, scale) {
        if (!wishes.length) return;
        const size = Math.max(0.8, scale);
        context.save();
        context.globalCompositeOperation = "lighter";
        for (let i = wishes.length - 1; i >= 0; i--) {
          const shell = wishes[i];
          const age = time - shell.burst;
          if (age > 2.93) {
            wishes.splice(i, 1);
            continue;
          }
          if (age < 0.18) drawRocket(shell, time, width, height, size, shell.tint, candlelight);
          if (age >= 0) drawExplosion(shell, time, width, height, size, shell.tint, candlelight);
        }
        context.restore();
      },

      drawBackground(elapsed, width, height, scale, palette) {
        if (elapsed < firstLaunch || elapsed >= backgroundEnd) return;
        const white = palette?.silver ?? fallback.silver;
        const size = Math.max(0.77, Math.min(1.73, scale));
        context.save();
        context.globalCompositeOperation = "lighter";
        for (const shell of shells) {
          if (elapsed < shell.launch) continue;
          const color = palette?.[shell.tone] ?? fallback[shell.tone];
          if (elapsed < shell.burst) drawRocket(shell, elapsed, width, height, size, color, white);
          else if (elapsed < shell.burst + 2.93) drawExplosion(shell, elapsed, width, height, size, color, white);
        }
        context.restore();
      },

      drawMessage(elapsed, width, height, scale, palette, safeTop = 0) {
        if (elapsed < 5.38 || elapsed >= messageEnd) return;
        const stacked = width / height < 0.68;
        if (!layouts.has(stacked)) layouts.set(stacked, createMessage(stacked));
        const { mask, groups, glyphTop, glyphBottom } = layouts.get(stacked);
        const available = height * (stacked ? 0.164 : 0.106) * mask.width / (glyphBottom - glyphTop);
        const displayWidth = Math.min(width * (stacked ? 0.87 : 0.73), available, 920);
        const ratio = displayWidth / mask.width;
        const left = (width - displayWidth) / 2;
        const halfGlyphHeight = (glyphBottom - glyphTop) * ratio / 2;
        const header = width < 670 ? 44 : 52;
        const clearance = Math.max(safeTop, height * 0.035, 18) + header;
        const target = height * (stacked ? 0.19 : 0.139);
        const center = width >= 1100 || height < 540 ? target : Math.max(target, clearance + halfGlyphHeight);
        const top = center - (glyphTop + glyphBottom) * ratio / 2;
        const color = [palette?.gold ?? fallback.gold, palette?.silver ?? fallback.silver, candlelight];
        const dotSize = Math.max(0.74, Math.min(2.03, ratio * 2.46));
        const driftScale = Math.max(0.56, Math.min(1.5, scale));
        const gravity = Math.min(width, height) * 0.041;
        const origins = salvo.slice(0, 3).map((shell) => shellX(shell, width, height));
        context.save();
        context.globalCompositeOperation = "lighter";

        const typeLink = ease(clamp((elapsed - 6.35) / 0.43)) * (1 - ease(clamp((elapsed - firstRelease) / 0.67)));
        if (typeLink > 0) {
          context.globalAlpha = typeLink * 0.28;
          context.drawImage(mask, left, top, displayWidth, mask.height * ratio);
        }

        for (let tone = 0; tone < groups.length; tone++) {
          const tint = rgba(color[tone], 1);
          context.fillStyle = tint;
          context.strokeStyle = tint;
          for (const mote of groups[tone]) {
            const shell = salvo[mote.origin];
            const progress = (elapsed - shell.burst - 0.045 - mote.onset) / mote.travel;
            if (progress <= 0) continue;

            const fall = Math.max(0, elapsed - firstRelease - mote.release);
            const fade = 1 - ease(clamp(fall / mote.life));
            if (fade <= 0) continue;
            const incoming = clamp(progress);
            const formed = 1 - (1 - incoming) ** 2.4;
            const curl = Math.sin(incoming * Math.PI) * mote.spin * Math.min(width, height) * (1 - incoming * 0.58);
            const sway = Math.sin(mote.pulse + elapsed * 3.2);
            const x = origins[mote.origin] * (1 - formed) + (left + mote.x * ratio) * formed + curl +
              sway * formed * 0.36 + driftScale * mote.drift * fall + Math.sin(mote.pulse + fall * 2.4) * fall * 5;
            const y = shell.y * height * (1 - formed) + (top + mote.y * ratio) * formed + curl * 0.77 +
              driftScale * mote.speed * fall + gravity * fall * fall;
            if (y > height + 16 || x < -12 || x > width + 12) continue;

            const flicker = 0.86 + Math.sin(mote.pulse + elapsed * (6.5 + mote.radius)) * 0.14;
            const opacity = mote.opacity * fade * flicker * clamp(incoming * 5);
            const size = dotSize * mote.radius * (1 + (1 - formed) * 0.17);
            context.globalAlpha = opacity;
            context.fillRect(x - size / 2, y - size / 2, size, size);
            if (mote.ember && fall > 0.09) {
              context.globalAlpha = opacity * 0.59;
              context.lineWidth = Math.max(0.48, size * 0.78);
              context.beginPath();
              context.moveTo(x, y);
              context.lineTo(x - driftScale * mote.drift * 0.094, y - (mote.speed * driftScale + gravity * fall * 2) * 0.094);
              context.stroke();
            }
          }
        }
        context.restore();
      },
    };
  };
})();
