(() => {
  "use strict";

  const defaultPalette = { ice: "118,194,255", silver: "213,241,255", gold: "255,203,140" };
  const winterMist = [
    { x: 0.04, y: 0.20, width: 0.67, height: 0.61, tone: "blue", opacity: 0.050 },
    { x: 0.94, y: 0.14, width: 0.59, height: 0.48, tone: "violet", opacity: 0.043 },
    { x: 1.04, y: 0.59, width: 0.51, height: 0.56, tone: "blue", opacity: 0.031 },
    { x: -0.02, y: 0.70, width: 0.55, height: 0.40, tone: "violet", opacity: 0.028 },
    { x: 0.23, y: -0.06, width: 0.49, height: 0.36, tone: "blue", opacity: 0.023 },
  ];

  const between = (min, max) => min + Math.random() * (max - min);
  const meteorInterval = () => between(3.4, 7.2);
  const rgba = (color, alpha) => `rgba(${color},${alpha})`;

  function makeStars() {
    let seed = 3461;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const twinkle = () => ({ phase: random() * Math.PI * 2, rate: 0.68 + random() * 1.1 });
    const points = Array.from({ length: 108 }, (_, index) => ({
      x: 0.018 + (0.12 + index * 0.618034 + random() * 0.047) % 1 * 0.964,
      y: 0.026 + (0.08 + index * 0.754878 + random() * 0.056) % 1 * 0.927,
      size: 0.53 + random() ** 2 * 1.04,
      opacity: 0.18 + random() * 0.36,
      ...twinkle(),
    }));
    const accents = Array.from({ length: 13 }, (_, index) => ({
      x: 0.5 + (index % 2 ? 1 : -1) * (0.17 + random() * 0.286),
      y: 0.067 + (0.27 + index * 0.437262 + random() * 0.073) % 1 * 0.754,
      size: 10 + random() * 7,
      opacity: 0.43 + random() * 0.29,
      warm: random() < 0.24,
      ...twinkle(),
    }));
    const bokeh = Array.from({ length: 15 }, (_, index) => ({
      x: 0.5 + (index % 2 ? 1 : -1) * (0.24 + random() * 0.265),
      y: 0.085 + (0.11 + index * 0.4381 + random() * 0.071) % 1 * 0.72,
      size: 9 + random() ** 1.55 * 26,
      opacity: 0.07 + random() * 0.095,
      drift: 0.10 + random() * 0.17,
      phase: random() * Math.PI * 2,
      warm: random() < 0.48,
    }));
    return { points, accents, bokeh };
  }

  function mixColor(from, to, amount) {
    const target = to.split(",").map(Number);
    return from.split(",").map((channel, index) =>
      Math.round(Number(channel) * (1 - amount) + target[index] * amount)).join(",");
  }

  function makeSoftLight(color) {
    const sprite = document.createElement("canvas");
    sprite.width = 80;
    sprite.height = 80;
    const context = sprite.getContext("2d");
    const halo = context.createRadialGradient(40, 40, 0, 40, 40, 40);
    halo.addColorStop(0, rgba(color, 0.84));
    halo.addColorStop(0.30, rgba(color, 0.52));
    halo.addColorStop(0.65, rgba(color, 0.12));
    halo.addColorStop(1, rgba(color, 0));
    context.fillStyle = halo;
    context.fillRect(0, 0, 80, 80);
    return sprite;
  }

  function makeStarSprite(color) {
    const sprite = document.createElement("canvas");
    sprite.width = 48;
    sprite.height = 48;
    const context = sprite.getContext("2d");
    const halo = context.createRadialGradient(24, 24, 0, 24, 24, 24);
    halo.addColorStop(0, rgba(color, 0.55));
    halo.addColorStop(0.22, rgba(color, 0.17));
    halo.addColorStop(1, rgba(color, 0));
    context.fillStyle = halo;
    context.fillRect(0, 0, 48, 48);

    context.fillStyle = rgba(color, 0.95);
    context.beginPath();
    context.moveTo(24, 7);
    context.quadraticCurveTo(25.5, 22, 36, 24);
    context.quadraticCurveTo(25.5, 26, 24, 41);
    context.quadraticCurveTo(22.5, 26, 12, 24);
    context.quadraticCurveTo(22.5, 22, 24, 7);
    context.fill();
    return sprite;
  }

  function starPulse(star, time) {
    return (0.5 + 0.5 * Math.sin(time * star.rate + star.phase)) ** 2;
  }

  function makeMeteor(start) {
    const direction = Math.random() < 0.5 ? 1 : -1;
    const distance = between(0.14, 0.29) * direction;
    const drop = between(0.075, 0.18);
    return {
      start,
      x: (direction > 0 ? between(0.01, 0.24) : between(0.76, 0.99)),
      y: between(0.06, 0.38),
      duration: between(0.76, 1.32),
      distance,
      drop,
      tail: between(0.48, 0.79),
      size: between(0.8, 1.45),
      tone: Math.random() < 0.22 ? "gold" : "ice",
    };
  }

  function drawMeteor(context, meteor, progress, width, height, scale, palette) {
    const horizontal = width * meteor.distance;
    const vertical = height * meteor.drop;
    const opacity = Math.min(1, progress * 9, (1 - progress) * 4.8);
    const tail = Math.hypot(horizontal, vertical) * meteor.tail * (0.25 + opacity * 0.75);
    const radius = meteor.size * scale;
    const color = palette?.[meteor.tone] ?? defaultPalette[meteor.tone];
    const highlight = palette?.silver ?? defaultPalette.silver;

    context.save();
    context.translate(meteor.x * width + horizontal * progress, meteor.y * height + vertical * progress);
    context.rotate(Math.atan2(vertical, horizontal));

    const gradient = context.createLinearGradient(-tail, 0, 0, 0);
    gradient.addColorStop(0, rgba(color, 0));
    gradient.addColorStop(0.40, rgba(color, 0.20));
    gradient.addColorStop(0.83, rgba(color, 0.78));
    gradient.addColorStop(1, rgba(highlight, 1));

    context.globalAlpha = opacity * 0.38;
    context.fillStyle = gradient;
    context.beginPath();
    context.moveTo(-tail, 0);
    context.quadraticCurveTo(-tail * 0.11, -radius * 4.6, 0, -radius);
    context.lineTo(0, radius);
    context.quadraticCurveTo(-tail * 0.11, radius * 4.6, -tail, 0);
    context.fill();

    context.globalAlpha = opacity * 0.92;
    context.beginPath();
    context.moveTo(-tail, 0);
    context.lineTo(0, -radius * 0.64);
    context.lineTo(radius * 1.45, 0);
    context.lineTo(0, radius * 0.64);
    context.fill();

    const aura = context.createRadialGradient(0, 0, 0, 0, 0, radius * 10);
    aura.addColorStop(0, rgba(highlight, 0.81));
    aura.addColorStop(0.19, rgba(color, 0.46));
    aura.addColorStop(0.45, rgba(color, 0.13));
    aura.addColorStop(1, rgba(color, 0));
    context.fillStyle = aura;
    context.beginPath();
    context.arc(0, 0, radius * 10, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  window.createChristmasSky = (context) => {
    const { points, accents, bokeh } = makeStars();
    const sprites = new Map();
    const softLights = new Map();
    const winterTones = new WeakMap();
    let meteors = [];
    let nextMeteor = 1.55;
    let previousTime = 0;

    function getWinterTones(palette) {
      if (!winterTones.has(palette)) {
        winterTones.set(palette, {
          blue: mixColor("53,85,169", palette.ice ?? defaultPalette.ice, 0.16),
          violet: mixColor("94,71,157", palette.silver ?? defaultPalette.silver, 0.13),
          frost: mixColor("157,190,240", palette.silver ?? defaultPalette.silver, 0.32),
          ivory: mixColor("255,237,206", palette.gold ?? defaultPalette.gold, 0.24),
        });
      }
      return winterTones.get(palette);
    }

    function drawSoftLight(color, x, y, width, height, opacity) {
      if (!softLights.has(color)) softLights.set(color, makeSoftLight(color));
      context.globalAlpha = opacity;
      context.drawImage(softLights.get(color), x - width / 2, y - height / 2, width, height);
    }

    function drawWinterAir(time, width, height, scale, tones) {
      for (const mist of winterMist) {
        drawSoftLight(tones[mist.tone], mist.x * width, mist.y * height,
          mist.width * width, mist.height * height, mist.opacity);
      }

      const count = Math.min(bokeh.length, Math.max(6, Math.round(width * height / 100000)));
      const sizeScale = Math.max(0.76, Math.min(1.14, scale));
      for (let index = 0; index < count; index++) {
        const light = bokeh[index];
        const drift = time * light.drift + light.phase;
        const size = light.size * sizeScale;
        const x = light.x * width + Math.cos(drift) * Math.min(15, width * 0.014);
        const y = light.y * height + Math.sin(drift * 0.8) * Math.min(11, height * 0.012);
        const opacity = light.opacity * (0.85 + Math.sin(drift * 1.32) * 0.15);
        drawSoftLight(light.warm ? tones.ivory : tones.frost, x, y, size, size, opacity);
      }
    }

    function drawStars(time, width, height, scale, silver, ivory) {
      const area = width * height;
      const pointCount = Math.min(points.length, Math.max(26, Math.round(area / 14000)));
      const accentCount = Math.min(accents.length, Math.max(5, Math.round(area / 140000)));
      const starScale = Math.max(0.8, Math.min(1.22, scale));
      context.fillStyle = rgba(silver, 1);

      for (let index = 0; index < pointCount; index++) {
        const star = points[index];
        const pulse = starPulse(star, time);
        const size = star.size * starScale * (0.84 + pulse * 0.27);
        context.globalAlpha = star.opacity * (0.25 + pulse * 0.75);
        context.fillRect(star.x * width - size / 2, star.y * height - size / 2, size, size);
      }

      for (let index = 0; index < accentCount; index++) {
        const star = accents[index];
        const pulse = starPulse(star, time);
        const size = star.size * starScale * (0.78 + pulse * 0.29);
        const color = star.warm ? ivory : silver;
        if (!sprites.has(color)) sprites.set(color, makeStarSprite(color));
        context.globalAlpha = star.opacity * (0.23 + pulse * 0.77);
        context.drawImage(sprites.get(color), star.x * width - size / 2, star.y * height - size / 2, size, size);
      }
    }

    return {
      draw(time, width, height, scale, palette, reducedMotion = false) {
        const tones = getWinterTones(palette ?? defaultPalette);
        const airTime = reducedMotion ? 0 : time;
        context.save();
        context.globalCompositeOperation = "lighter";
        drawWinterAir(airTime, width, height, scale, tones);
        drawStars(airTime, width, height, scale, palette?.silver ?? defaultPalette.silver, tones.ivory);

        if (!reducedMotion) {
          if (time < previousTime) {
            meteors = [];
            nextMeteor = time + meteorInterval();
          }
          previousTime = time;

          meteors = meteors.filter((meteor) => time < meteor.start + meteor.duration);
          if (time >= nextMeteor) {
            meteors.push(makeMeteor(time));
            nextMeteor = time + meteorInterval();
          }
          for (const meteor of meteors) {
            drawMeteor(context, meteor, (time - meteor.start) / meteor.duration, width, height, scale, palette);
          }
        }

        context.restore();
      },
    };
  };
})();

(() => {
  "use strict";

  function sprite(width, height, paint) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    paint(canvas.getContext("2d"));
    return canvas;
  }

  const dustColors = [
    "rgba(134,199,255,0.57)", "rgba(178,224,255,0.74)",
    "rgba(241,252,255,0.92)", "rgba(255,217,155,0.92)",
  ];
  const wingShapes = [{
    root: [4, 0],
    contour: [
      [28, 0, 58, -2, 72, 13], [83, 25, 76, 36, 67, 40],
      [67, 48, 61, 55, 51, 53], [46, 59, 38, 55, 34, 50],
      [26, 50, 20, 44, 15, 33], [9, 25, 6, 11, 4, 0],
    ],
    veins: [
      [22, 7, 45, 7, 70, 24], [25, 10, 46, 26, 65, 39],
      [21, 15, 40, 33, 50, 52], [18, 18, 22, 34, 31, 48],
    ],
    highlights: [[64, 23, 3.3], [49, 45, 3.5, true], [32, 40, 2.6], [58, 35, 2.7, true], [38, 49, 2.4]],
    dustArea: [82, 0, 57, 155],
    tint: [65, 48, "rgba(160,150,236,0.21)", "rgba(175,215,255,0.09)"],
  }, {
    root: [3, 0],
    contour: [
      [17, -18, 42, -57, 77, -65], [89, -69, 99, -63, 99, -52],
      [100, -38, 94, -31, 87, -24], [91, -18, 83, -12, 77, -9],
      [79, -3, 68, 5, 59, 8], [46, 15, 28, 11, 3, 0],
    ],
    veins: [
      [21, -15, 55, -48, 86, -60], [29, -12, 63, -30, 96, -47],
      [28, -7, 64, -18, 85, -24], [25, -2, 52, -1, 75, -7],
      [23, 3, 41, 12, 60, 7],
    ],
    highlights: [[86, -57, 3.8], [67, -44, 3.5, true], [90, -43, 2.9], [76, -31, 3.4], [72, -17, 3.1, true], [54, -4, 2.5], [56, -29, 2.8]],
    dustArea: [100, -68, 80, 265],
    tint: [86, -54, "rgba(115,190,255,0.22)", "rgba(162,223,255,0.12)"],
  }];

  function seededRandom(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function mote(context, x, y, radius, color) {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fillStyle = color;
    context.fill();
  }

  function dustTrace(context, x, y, [x1, y1, x2, y2, x3, y3], count, spread, random) {
    for (let i = 0; i < count; i += 1) {
      const t = (i + random()) / count;
      const from = 1 - t;
      const xPoint = from ** 3 * x + 3 * from ** 2 * t * x1 + 3 * from * t ** 2 * x2 + t ** 3 * x3;
      const yPoint = from ** 3 * y + 3 * from ** 2 * t * y1 + 3 * from * t ** 2 * y2 + t ** 3 * y3;
      const color = random() < 0.72 ? dustColors[1] : dustColors[2];
      mote(context, xPoint, yPoint + (random() - 0.5) * spread, 0.85 + random() ** 2 * 1.5, color);
    }
  }

  function paintWingDust(context, shape, random) {
    context.beginPath();
    context.moveTo(...shape.root);
    for (const curve of shape.contour) context.bezierCurveTo(...curve);
    context.closePath();

    const [endX, endY, middle, tip] = shape.tint;
    const haze = context.createLinearGradient(6, 0, endX, endY);
    haze.addColorStop(0, "rgba(203,238,255,0.33)");
    haze.addColorStop(0.52, middle);
    haze.addColorStop(1, tip);
    context.fillStyle = haze;
    context.fill();
    context.lineWidth = 1.15;
    context.strokeStyle = "rgba(185,225,255,0.28)";
    context.stroke();

    context.save();
    context.clip();
    const [width, top, height, count] = shape.dustArea;
    for (let i = 0; i < count; i += 1) {
      const color = dustColors[Math.floor(random() ** 1.6 * dustColors.length)];
      mote(context, random() * width, top + random() * height, 0.8 + random() ** 2 * 1.95, color);
    }

    let [x, y] = shape.root;
    for (const curve of shape.contour) {
      const count = Math.ceil(Math.hypot(curve[4] - x, curve[5] - y) / 3.3);
      dustTrace(context, x, y, curve, count, 5, random);
      [x, y] = curve.slice(4);
    }
    for (const curve of shape.veins) dustTrace(context, 11, 1, curve, 21, 6, random);
    for (const [x, y, size, warm] of shape.highlights) {
      mote(context, x, y, size * 0.65, warm ? dustColors[3] : dustColors[2]);
    }
    context.restore();
  }

  function makeWing() {
    const base = sprite(106, 144, (context) => {
      context.translate(1, 74);
      context.lineJoin = "round";
      const random = seededRandom(0xc7a6e);
      for (const shape of wingShapes) paintWingDust(context, shape, random);
    });
    const twinkles = [0, 1].map((group) => sprite(106, 144, (context) => {
      context.translate(1, 74);
      for (const { highlights } of wingShapes) {
        for (let i = group; i < highlights.length; i += 2) {
          const [x, y, size, warm] = highlights[i];
          const radius = size * 2.55;
          const light = context.createRadialGradient(x, y, 0, x, y, radius);
          const rgb = warm ? "255,202,128" : "148,213,255";
          light.addColorStop(0, `rgba(${rgb},0.88)`);
          light.addColorStop(0.44, `rgba(${rgb},0.31)`);
          light.addColorStop(1, `rgba(${rgb},0)`);
          mote(context, x, y, radius, light);
          mote(context, x, y, size * 0.86, warm ? "#fff2ce" : "#f4fcff");
        }
      }
    }));
    return { base, twinkles };
  }

  function makeBody() {
    return sprite(62, 124, (context) => {
      context.translate(31, 72);
      context.lineCap = "round";
      context.strokeStyle = "rgba(237,248,244,0.92)";
      context.lineWidth = 1.9;
      context.beginPath();
      context.moveTo(-2, -20);
      context.bezierCurveTo(-6, -30, -5, -35, -16, -44);
      context.moveTo(2, -20);
      context.bezierCurveTo(6, -30, 5, -35, 16, -44);
      context.stroke();

      const shimmer = context.createLinearGradient(-6, 0, 7, 0);
      shimmer.addColorStop(0, "rgba(103,164,197,0.94)");
      shimmer.addColorStop(0.42, "rgba(250,255,241,1)");
      shimmer.addColorStop(0.71, "rgba(255,217,150,0.94)");
      shimmer.addColorStop(1, "rgba(188,158,174,0.86)");
      context.beginPath();
      context.moveTo(0, -22);
      context.bezierCurveTo(8, -22, 9, -10, 6, 1);
      context.bezierCurveTo(5, 10, 6, 21, 0, 28);
      context.bezierCurveTo(-6, 21, -5, 10, -6, 1);
      context.bezierCurveTo(-9, -10, -8, -22, 0, -22);
      context.closePath();
      context.fillStyle = shimmer;
      context.fill();

      context.beginPath();
      for (const x of [-16, 16]) {
        context.moveTo(x + 2.2, -44);
        context.arc(x, -44, 2.2, 0, Math.PI * 2);
      }
      context.fillStyle = "#fff1cc";
      context.fill();
    });
  }

  function makeGlow() {
    return sprite(104, 104, (context) => {
      const light = context.createRadialGradient(52, 52, 0, 52, 52, 52);
      light.addColorStop(0, "rgba(183,233,252,0.47)");
      light.addColorStop(0.34, "rgba(147,188,245,0.20)");
      light.addColorStop(0.71, "rgba(145,145,238,0.062)");
      light.addColorStop(1, "rgba(145,145,238,0)");
      context.fillStyle = light;
      context.fillRect(0, 0, 104, 104);
    });
  }

  window.createChristmasButterfly = (context) => {
    const wing = makeWing();
    const body = makeBody();
    const glow = makeGlow();

    function drawWing(side, opening, stroke, heading, opacity, time) {
      const facing = side * heading;
      const brightness = opacity * (0.9 + facing * 0.085);
      context.save();
      context.scale(side, 1);
      context.rotate(-0.041 + stroke * 0.083 + facing * 0.087);
      context.scale(opening * (0.94 + facing * 0.095), 0.94 + 0.06 * opening);
      context.globalAlpha = brightness;
      context.drawImage(wing.base, -1, -74);
      context.globalCompositeOperation = "lighter";
      context.globalAlpha = brightness * (0.55 + 0.32 * Math.sin(time * 2.18 + side * 0.73));
      context.drawImage(wing.twinkles[0], -1, -74);
      context.globalAlpha = brightness * (0.53 + 0.32 * Math.sin(time * 1.72 + side * 0.92 + 2.63));
      context.drawImage(wing.twinkles[1], -1, -74);
      context.restore();
    }

    return {
      draw(x, y, size, wingPhase, tilt, heading, opacity, hover = 0, time = 0) {
        if (!(size > 0) || !(opacity > 0.01)) return;
        const settling = Math.min(1, Math.max(0, hover));
        const opening = 0.825 + 0.015 * settling + Math.cos(wingPhase) * (0.158 - 0.098 * settling);
        const stroke = Math.sin(wingPhase) * (1 - settling * 0.56);
        const facing = Math.min(1, Math.max(-1, heading));
        const scale = size / 200;

        context.save();
        context.translate(x, y);
        context.rotate(tilt * (1 - settling * 0.28));
        context.scale(scale, scale);
        context.globalCompositeOperation = "lighter";
        context.globalAlpha = opacity * (0.26 + opening * 0.12);
        context.drawImage(glow, -144, -118, 288, 224);

        context.globalCompositeOperation = "source-over";
        drawWing(-1, opening, stroke, facing, opacity, time);
        drawWing(1, opening, stroke, facing, opacity, time);
        context.globalAlpha = opacity;
        context.drawImage(body, -31 + facing * 3.4, -72);
        context.restore();
      },
    };
  };
})();
