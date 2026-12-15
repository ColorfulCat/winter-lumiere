(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
  const mix = (from, to, weight) => from + (to - from) * weight;
  const ease = (value) => value * value * (3 - 2 * value);
  const easeOut = (value) => 1 - (1 - value) ** 3;
  const targetFrameMs = 1000 / 60;
  const frameToleranceMs = 1.6;
  const canvasPixelBudget = 3000000;
  const burstFallStart = 0.58;
  const burstFallDuration = 1.88;
  const flythroughDuration = 15;
  const shotEnds = { gather: 3, burst: burstFallStart + burstFallDuration, celebration: 14.60, flythrough: flythroughDuration };
  const topperRadius = 31;
  const topperPulseSize = 2;
  const fireworkInterval = () => 1 + Math.random() * 4;
  const themeDuration = 800;

  const palettes = {
    ice: {
      points: ["#edfaff", "#b9e6ff", "#649fc5", "#ffe5af", "#ffffff", "#a9eee8"],
      glows: ["191,231,255", "98,198,254", "83,148,202", "255,197,115", "231,250,255", "111,210,213"],
      background: ["12,27,43", "6,15,24"],
      sky: { ice: "118,194,255", silver: "213,241,255", gold: "255,203,140" },
      star: "#f0fbff",
      facets: ["#ffffff", "#aed4e8", "#e2f6ff", "#87bddb"],
      ornaments: ["#e6faff", "#ffe9be", "#c7fff5"],
    },
    gold: {
      points: ["#fff1c1", "#ffc655", "#e48f27", "#ffae30", "#fffdf3", "#ffcf6e"],
      glows: ["255,207,104", "255,157,36", "218,87,6", "255,118,20", "255,239,175", "255,179,36"],
      background: ["97,40,4", "46,15,1"],
      sky: { ice: "255,192,91", silver: "255,242,213", gold: "255,170,55" },
      star: "#fff5d9",
      facets: ["#fff9d4", "#ee911b", "#ffdf72", "#ffbb32"],
      ornaments: ["#fff2cb", "#ffd198", "#fff0ae"],
    },
    violet: {
      points: ["#f3eaff", "#cbb3ff", "#8e71c1", "#ffc0e8", "#fff8ff", "#a7c3ff"],
      glows: ["226,194,255", "175,128,252", "125,87,182", "249,143,215", "249,222,255", "112,148,248"],
      background: ["32,17,48", "17,9,28"],
      sky: { ice: "173,139,255", silver: "236,210,255", gold: "254,145,217" },
      star: "#f8edff",
      facets: ["#ffffff", "#c3a9e8", "#f1dcff", "#a183d3"],
      ornaments: ["#f3e6ff", "#ffd1eb", "#dce5ff"],
    },
    red: {
      points: ["#ffe9e8", "#ff9b9e", "#bb4655", "#ffdc9f", "#fff7ec", "#ff7489"],
      glows: ["255,182,174", "255,106,116", "201,47,77", "255,193,112", "255,234,217", "255,77,107"],
      background: ["48,12,20", "24,5,12"],
      sky: { ice: "253,104,119", silver: "255,232,226", gold: "255,192,124", accent: "244,61,98" },
      star: "#fff4eb",
      facets: ["#ffffff", "#f4aba8", "#ffe1d2", "#db6674"],
      ornaments: ["#ffe9e4", "#ffe0aa", "#ffc1c6"],
    },
    green: {
      points: ["#e9fff0", "#a9ebc2", "#579d78", "#ffe3a2", "#f9fff5", "#73e8ad"],
      glows: ["186,255,208", "99,227,156", "60,154,111", "255,200,123", "238,255,226", "75,246,162"],
      background: ["10,36,23", "5,20,15"],
      sky: { ice: "99,221,154", silver: "233,255,233", gold: "255,205,124", accent: "80,245,152" },
      star: "#f2fff1",
      facets: ["#ffffff", "#a5e0b8", "#e1ffe6", "#75b995"],
      ornaments: ["#eaffef", "#ffe4af", "#9ff5c9"],
    },
  };

  function seededRandom(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function createGlow(channel, core = null, image) {
    if (!image) {
      image = document.createElement("canvas");
      image.width = image.height = 128;
    }
    const brush = image.getContext("2d");
    brush.globalCompositeOperation = "copy";
    const gradient = brush.createRadialGradient(64, 64, 0, 64, 64, 64);
    if (core) {
      gradient.addColorStop(0, "#fffcde");
      gradient.addColorStop(0.104, core);
      gradient.addColorStop(0.15, `rgba(${channel},.43)`);
    } else {
      gradient.addColorStop(0, `rgba(${channel},.94)`);
      gradient.addColorStop(0.09, `rgba(${channel},.64)`);
    }
    gradient.addColorStop(0.22, `rgba(${channel},.29)`);
    gradient.addColorStop(0.51, `rgba(${channel},.065)`);
    gradient.addColorStop(1, `rgba(${channel},0)`);
    brush.fillStyle = gradient;
    brush.fillRect(0, 0, 128, 128);
    return image;
  }

  function makeLights(palette, reuse) {
    return {
      glows: palette.glows.map((channel, index) => createGlow(channel, null, reuse?.glows[index])),
      lamps: palette.glows.map((channel, index) => createGlow(channel, palette.points[index], reuse?.lamps[index])),
    };
  }

  function blendPalette(from, to, amount) {
    const blend = (a, b) => {
      const hex = a.startsWith("#");
      const rgb = color => hex ? color.slice(1).match(/../g).map(c => parseInt(c, 16)) : color.split(",").map(Number);
      const end = rgb(b);
      const values = rgb(a).map((c, i) => Math.round(mix(c, end[i], amount)));
      return hex ? "#" + values.map(c => c.toString(16).padStart(2, "0")).join("") : values.join(",");
    };
    // Sky sprites are cached per theme. Keep their palette keys bounded.
    const colors = { sky: amount < 0.5 ? from.sky : to.sky, star: blend(from.star, to.star) };
    for (const group of ["points", "glows", "background", "facets", "ornaments"]) {
      colors[group] = from[group].map((value, i) => blend(value, to[group][i]));
    }
    return colors;
  }

  function helixAngle(level) {
    return -1.64 - (level - 1) * TAU * 4.16;
  }

  function helixRadius(level) {
    return 0.006 + 0.44 * level ** 1.16;
  }

  const boughTiers = [0.17, 0.236, 0.305, 0.381, 0.466, 0.557, 0.655, 0.756, 0.862, 0.925, 0.988];

  function riseDelay(level) {
    return 0.41 + (1 - level) * 2.54;
  }

  function makeParticles(random, count, layer) {
    const loose = layer !== "ribbon";
    const interior = layer === "interior";
    const branch = layer === "branch";
    const innerBough = layer === "inner-bough";
    const bough = layer === "bough" || innerBough;
    const crown = layer === "crown";
    return Array.from({ length: count }, () => {
      let level = branch ? 0.095 + random() ** 0.70 * 0.89 : random() ** 0.66;
      if (crown) level = 0.010 + level * 0.276;
      if (innerBough) level = 0.38 + level * 0.62;
      const tier = bough ? boughTiers[Math.floor(level * boughTiers.length)] : level;
      const thickness = 0.011 + tier * 0.028;
      const sectionAngle = random() * TAU;
      const sectionRadius = random() ** 0.82;
      const ring = helixRadius(tier);
      const radialOffset = loose ? (random() - 0.62) * (0.05 + level * 0.14) :
        0.005 + level * 0.026 + Math.cos(sectionAngle) * sectionRadius * thickness * 1.09;
      let yOffset = loose ? (random() - 0.5) * 0.115 :
        Math.sin(sectionAngle) * sectionRadius * thickness * 0.82;
      let radius = Math.max(0.006, ring + radialOffset);
      let angle = helixAngle(level) + (random() - 0.5) * (loose ? 1.75 : 0.045);
      if (interior) {
        angle = random() * TAU;
        radius = ring * (0.13 + Math.sqrt(random()) * 0.78);
      }
      if (branch) {
        const scallop = Math.sin(level * TAU * 2.8);
        angle = helixAngle(level) + 1.92 + scallop * 0.21 + (random() - 0.5) * 0.54;
        radius = ring * (0.73 + level * 0.13) + Math.cos(sectionAngle) * sectionRadius * thickness * 0.81;
        yOffset = 0.018 + Math.sin(sectionAngle) * sectionRadius * thickness * 0.94;
      }
      if (bough) {
        // Each tier has a whorl of branches. A pair of finer sprigs forks off
        // the bough at each joint, then curves back up towards the tip.
        const reach = random() ** 0.73;
        const spokes = Math.floor(8 + tier * 18);
        const direction = Math.floor(sectionAngle * spokes / TAU) * TAU / spokes + tier * 33;
        const profile = Math.sin(direction * 5 + tier * 3);
        const sprig = (random() > 0.5 ? 1 : -1) * sectionRadius * (1 - reach * 0.68);
        angle = direction + sprig * 0.22 + reach * 0.14;
        radius = ring * (0.12 + reach * (innerBough ? 0.70 : 0.90)) * (1 + profile * 0.08);
        level = tier - (1 - reach) ** 1.65 * (0.075 + tier * 0.13);
        yOffset = profile * reach * 0.022 - Math.abs(sprig) * 0.048 +
          (random() - 0.5) * (0.018 + tier * 0.026) - (innerBough ? 0.038 : 0);
      }
      if (crown) {
        // Overlapping whorls of needles fill the taper beneath the topper.
        const reach = random() ** 0.67;
        const whorl = Math.sin(level * TAU * 19.7 + 0.35);
        const branchProfile = 0.92 + Math.cos(sectionAngle * 5 + level * 24) * 0.08;
        angle = sectionAngle + level * 12;
        radius = ring * (0.24 + reach * 1.06) * (1 + whorl * 0.11) * branchProfile;
        yOffset = (random() - 0.5) * (0.018 + level * 0.082) -
          (1 - reach) * (0.008 + level * 0.074);
      }
      const phase = random() * TAU;
      const spread = random() ** 0.72;
      const scatterAngle = random() * TAU;
      const sizeRoll = random();
      const colorRoll = random();
      let color = colorRoll < (loose ? 0.11 : 0.036) ? 3 :
        colorRoll < 0.24 ? 1 : colorRoll < 0.43 ? 2 : colorRoll > 0.91 ? 4 : 0;
      if (branch) color = colorRoll < 0.12 ? 5 : colorRoll < 0.58 ? 1 : 0;
      if (bough) {
        color = colorRoll < (innerBough ? 0.095 : 0.055) ? 3 :
          colorRoll < 0.12 ? 5 : colorRoll < 0.55 ? 1 : colorRoll < 0.83 ? 2 : 0;
      }
      if (crown) color = colorRoll < 0.07 ? 3 : colorRoll < 0.29 ? 1 :
        colorRoll < 0.45 ? 2 : colorRoll < 0.53 ? 5 : colorRoll > 0.96 ? 4 : 0;
      const intensity = random();
      let size = 0.35 + sizeRoll ** 2.85 * (loose ? 2.08 : 1.84);
      if (bough) size = 0.68 + sizeRoll ** 3.5 * (1.92 + level * 0.70);
      if (crown) size = 0.52 + sizeRoll ** 2.82 * 1.20;
      const baseOpacity = loose ? 0.12 + intensity * 0.56 : 0.32 + intensity * 0.68;
      let opacity = baseOpacity;
      if (interior) opacity = 0.108 + intensity ** 1.55 * 0.46;
      if (branch) opacity = 0.15 + intensity ** 1.35 * 0.52;
      if (bough) opacity = 0.27 + intensity * 0.71;
      if (crown) opacity = 0.22 + intensity ** 1.22 * 0.54;
      if (!loose) {
        const insideRibbon = sectionRadius < 0.54;
        color = colorRoll < 0.08 ? 3 : colorRoll < (insideRibbon ? 0.40 : 0.61) ? 1 :
          colorRoll > 0.87 ? 4 : 0;
        size = 0.52 + sizeRoll ** 3.53 * 1.68;
        opacity = insideRibbon ? 0.61 + intensity * 0.38 : 0.33 + intensity * 0.62;
      }
      const delay = 0.10 + random() * 0.55 + (1 - level) * 0.27;
      const drift = random() * 0.7 + 0.3;

      return {
        x: Math.sin(angle) * radius,
        z: Math.cos(angle) * radius,
        level, yOffset, phase, color,
        size: size * (interior || branch ? 0.83 : 1),
        opacity,
        scatteredX: Math.cos(scatterAngle) * spread,
        scatteredY: Math.sin(scatterAngle) * spread,
        delay, drift,
        twinkleRate: 0.94 + drift * 1.45,
        shimmerPhase: level * 33,
        depthWeight: 0.5 / (ring + 0.035),
        offsetX: 0,
        offsetY: 0,
      };
    });
  }

  const ornamentLocations = [
    // Height, radial and vertical offsets, color, size, shape, and optional angular offset.
    [0.165, 0.026, -0.021, 0, 5.5, 5],
    [0.258, 0.031, -0.018, 1, 4.3, 0],
    [0.336, 0.040, 0.002, 3, 8.7, 5],
    [0.377, -0.034, 0.009, 5, 3.8, 4],
    [0.407, 0.023, 0.019, 0, 5.7, 4],
    [0.449, -0.029, -0.022, 0, 7.2, 5],
    [0.489, 0.025, -0.016, 1, 5.3, 0],
    [0.532, 0.021, 0.016, 0, 7.8, 4],
    [0.593, 0.043, -0.030, 3, 10.1, 5],
    [0.634, -0.051, 0.027, 1, 5.7, 5],
    [0.646, -0.065, 0.044, 5, 5.7, 4],
    [0.675, 0.020, 0.007, 0, 4.4, 0],
    [0.718, 0.023, -0.020, 0, 8.0, 5],
    [0.757, 0.011, 0.004, 1, 6.0, 0],
    [0.790, -0.097, 0.046, 3, 6.2, 5],
    [0.833, 0.017, -0.018, 3, 10.6, 5],
    [0.859, -0.117, 0.052, 5, 4.9, 4],
    [0.874, 0.026, -0.016, 1, 7.5, 4],
    [0.902, -0.083, -0.032, 0, 7.2, 5],
    [0.929, 0.025, 0.009, 0, 4.9, 0],
    [0.960, 0.027, -0.035, 3, 8.4, 5],
    [0.986, 0.019, 0.004, 1, 5.6, 0],
    [0.072, 0.027, -0.015, 1, 2.45, 4],
    [0.121, 0.038, -0.007, 0, 3.30, 4],
    [0.192, 0.022, 0.011, 3, 3.65, 0],
    [0.275, -0.023, 0.014, 3, 2.70, 0, 0.93],
    [0.390, -0.016, -0.027, 3, 2.55, 4, -1.02],
    [0.468, -0.053, 0.007, 3, 3.35, 0, 1.41],
    [0.573, -0.052, 0.018, 3, 3.90, 0, -1.24],
    [0.687, -0.039, -0.032, 3, 3.20, 4, 1.02],
    [0.807, -0.064, -0.012, 3, 3.55, 0, -1.38],
    [0.924, -0.032, -0.029, 3, 3.85, 0, 1.31],
  ];

  const topperAccents = [
    [-49, 11, 2.6, 1, 0.6],
    [46, 23, 2.1, 0, 2.3],
    [-23, 44, 1.9, 5, 4.2],
    [31, 64, 2.5, 3, 1.2],
    [15, 37, 1.2, 3, 2.6, 0],
    [-34, 55, 1.0, 0, 3.9, 0],
    [21, 84, 1.3, 3, 5.7, 0],
    [10, 36, 1.35, 3, 4.8, 0],
    [-16, 69, 1.05, 1, 0.3, 0],
    [29, 53, 1.25, 0, 2.9, 4],
  ];
  const ornamentStarVertices = Array.from({ length: 10 }, (_, point) => {
    const direction = point * Math.PI / 5 - Math.PI / 2;
    const distance = point % 2 === 0 ? 1.28 : 0.52;
    return [Math.cos(direction) * distance, Math.sin(direction) * distance];
  });

  // Sample the ten triangular facets so loose sparks can resolve into the star.
  const starRandom = seededRandom(91703);
  const starFragments = Array.from({ length: 180 }, (_, index) => {
    const facet = index % ornamentStarVertices.length;
    const [ax, ay] = ornamentStarVertices[facet];
    const [bx, by] = ornamentStarVertices[(facet + 1) % ornamentStarVertices.length];
    const edge = starRandom();
    const reach = Math.sqrt(starRandom()) * 0.8;
    const x = mix(ax, bx, edge) * reach;
    const y = mix(ay, by, edge) * reach;
    return {
      x, y,
      angle: Math.atan2(y, x) + (starRandom() - 0.5) * 0.45,
      distance: 0.18 + starRandom() * 0.82,
      size: 0.85 + starRandom() ** 2 * 2.75,
      phase: starRandom() * TAU,
      tone: index % 3 === 0 ? 4 : 1,
    };
  });

  // The perch height is resolved from the projected star on each screen.
  const perch = [0, 0.012, null, 1.95];
  const butterflyRoute = [
    [-0.44, 0.13, 0.53],
    [-0.32, 0.25, 0.34],
    [-0.24, 0.15, 0.075],
    perch,
    [0.225, 0.21, 0.016],
    [0.15, 0.26, 0.165, 1.28],
    [0.27, 0.20, 0.26],
    [0.44, 0.07, 0.38],
    [0.315, 0.16, 0.55, 1.9],
    [0.31, -0.28, 0.68],
    [0.01, -0.40, 0.64],
    [-0.32, -0.28, 0.73],
    [-0.46, -0.07, 0.76],
    [-0.49, 0.09, 0.66],
  ];
  const butterflyLegSeconds = 2.2;
  const perchArrival = butterflyRoute.indexOf(perch) * butterflyLegSeconds;
  const butterflyLapSeconds = butterflyRoute.reduce((total, waypoint) => total + butterflyLegSeconds + (waypoint[3] ?? 0), 0);
  const lightDeparture = 0.58;
  const spiralSeconds = 2.9;
  const dropSeconds = 0.40;
  const splashAt = lightDeparture + spiralSeconds + dropSeconds;
  const trailRandom = seededRandom(125719);
  const lightDust = Array.from({length: 112}, () => ({
    direction: trailRandom() * TAU, distance: 0.3 + 0.7 * trailRandom(),
    phase: trailRandom() * TAU, size: 0.7 + 2 * trailRandom() ** 2,
  }));
  const butterflyDustInterval = 0.104;
  const butterflyDustLifetime = 1.56;

  function butterflyCoordinate(before, start, end, after, phase, atStop, nextStop) {
    const startTangent = atStop ? 0 : (end - before) * 0.5;
    const endTangent = nextStop ? 0 : (after - start) * 0.5;
    const distance = end - start;
    return start + phase * (startTangent +
      phase * (3 * distance - 2 * startTangent - endTangent +
        phase * (startTangent + endTangent - 2 * distance)));
  }

  function butterflyFlight(time, crossWidth, perchLevel, result) {
    const count = butterflyRoute.length;
    let elapsed = ((time % butterflyLapSeconds) + butterflyLapSeconds) % butterflyLapSeconds;
    let index = 0;
    while (index < count - 1) {
      const leg = butterflyLegSeconds + (butterflyRoute[index][3] ?? 0);
      if (elapsed < leg) break;
      elapsed -= leg;
      index++;
    }
    const before = butterflyRoute[(index + count - 1) % count];
    const start = butterflyRoute[index];
    const end = butterflyRoute[(index + 1) % count];
    const after = butterflyRoute[(index + 2) % count];
    const phase = clamp((elapsed - (start[3] ?? 0)) / butterflyLegSeconds);
    const hover = start[3] && phase < 0.26 ? 1 - ease(phase / 0.26) :
      end[3] ? ease(clamp((phase - 0.72) / 0.28)) : 0;
    const sway = (Math.sin(time * 2.05) * 0.006 + Math.sin(time * 0.96 + 0.6) * 0.004) * (1 - 0.80 * hover);
    result.x = (butterflyCoordinate(before[0], start[0], end[0], after[0], phase, start[3], end[3]) + sway) * crossWidth;
    result.z = (butterflyCoordinate(before[1], start[1], end[1], after[1], phase, start[3], end[3]) +
      Math.cos(time * 1.9 + 0.4) * (0.009 - 0.007 * hover)) * crossWidth;
    result.level = butterflyCoordinate(before[2] ?? perchLevel, start[2] ?? perchLevel,
      end[2] ?? perchLevel, after[2] ?? perchLevel, phase, start[3], end[3]) +
      (Math.sin(time * 2.75 + 0.4) * 0.007 + Math.sin(time * 4.2) * 0.002) * (1 - hover) +
      Math.sin(time * 1.65) * 0.0045 * hover;
    result.hover = hover;
  }

  window.createChristmasScene = (canvas, { reducedMotion = false } = {}) => {
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) return null;

    const random = seededRandom(2425747191);
    const sky = window.createChristmasSky?.(context);
    const butterflyArt = window.createChristmasButterfly?.(context);
    const snowfall = window.createChristmasSnow?.(context);
    const fireworks = window.createChristmasFireworks?.(context);
    let theme = "gold";
    let palette = palettes[theme];
    let lights = makeLights(palette);
    const warmLightGlow = createGlow("255,183,93");
    const glowAtlases = new Map([[theme, lights]]);
    let colorTransition = null;
    let transitionLights;
    // Keep each layer and the background stable when particle budgets change.
    const ribbon = makeParticles(seededRandom(280169), 5700, "ribbon");
    const looseDust = makeParticles(seededRandom(3859281793), 1350, "halo");
    const interior = makeParticles(seededRandom(1506068325), 1800, "interior");
    const branches = makeParticles(seededRandom(2700994341), 1750, "branch");
    const outerBoughs = makeParticles(seededRandom(903127), 8600, "bough");
    const innerBoughs = makeParticles(seededRandom(704913), 2250, "inner-bough");
    const outerPerInner = outerBoughs.length / innerBoughs.length;
    // Interleave the layers so smaller screens sample both within their particle budget.
    const boughs = innerBoughs.flatMap((particle, index) => [
      ...outerBoughs.slice(Math.round(index * outerPerInner), Math.round((index + 1) * outerPerInner)),
      particle,
    ]);
    const crown = makeParticles(seededRandom(810142), 1440, "crown");
    const warmLightRandom = seededRandom(649031);
    const warmLightCount = 130;
    const warmLightLocations = Array.from({ length: warmLightCount }, (_, index) => {
      const fraction = (index + warmLightRandom()) / warmLightCount;
      const level = 0.10 + 0.87 * fraction ** 0.64;
      const offset = -helixRadius(level) * (warmLightRandom() * 0.53);
      const angle = index * TAU * 0.381966 + (warmLightRandom() - 0.5) * 0.62;
      return [level, offset, (warmLightRandom() - 0.5) * 0.044, 3,
        1.8 + warmLightRandom() ** 2 * 2.55, 0, angle - helixAngle(level)];
    });
    const ornaments = [...ornamentLocations, ...warmLightLocations].map((location, index) => {
      const [level, offset, yOffset, color, size, rays, angleOffset = 0] = location;
      const addedLight = index >= ornamentLocations.length;
      const ornamentRandom = addedLight ? warmLightRandom : random;
      const radius = helixRadius(level) + offset;
      const angle = helixAngle(level) + angleOffset + (ornamentRandom() - 0.5) * 0.3;
      const goldLight = color === 3 && size < 4.4;
      const phase = ornamentRandom() * TAU;
      // Keep neighboring lamps apart in their glow cycle as well as on the tree.
      const staggeredPhase = addedLight ? ((index * 0.618034 + phase / TAU * 0.16) % 1) * TAU : phase;
      const speed = ornamentRandom();
      const facing = angle + Math.sin(phase) * 0.48;
      return {
        x: Math.sin(angle) * radius, z: Math.cos(angle) * radius,
        level, yOffset, radius, color, size, rays, goldLight, phase: staggeredPhase,
        pulseRate: goldLight ? TAU / (6.8 + speed * 4.2) : 1.2 + speed * 1.25,
        facingX: Math.sin(facing), facingZ: Math.cos(facing),
        lean: 0.20 + Math.sin(phase * 0.87) * 0.13,
      };
    });
    const distantStars = Array.from({ length: 235 }, () => ({
      x: random() - 0.5,
      y: random(),
      size: 0.28 + random() ** 3.7 * 2.25,
      alpha: 0.08 + random() ** 2.1 * 0.43,
      driftRate: 0.26 + random() * 0.52,
      phase: random() * TAU,
      color: random() < 0.10 ? 3 : random() < 0.6 ? 1 : 0,
    }));
    const ground = Array.from({ length: 1420 }, () => {
      const angle = random() * TAU;
      const distance = random() ** 0.73;
      return {
        x: Math.cos(angle) * distance,
        z: Math.sin(angle) * distance,
        size: 0.28 + random() ** 4.5 * 3.0,
        alpha: (0.1 + random() ** 2.2 * 0.55) * (1 - distance * 0.78),
        phase: random() * TAU,
        pulseRate: 1.10 + random() * 2.12,
        color: random() < 0.055 ? 3 : random() < 0.54 ? 1 : 0,
      };
    });
    const reflectionRandom = seededRandom(572031);
    const mirror = document.createElement("canvas");
    const water = mirror.getContext("2d");
    const reflections = Array.from({ length: 110 }, () => ({
      x: reflectionRandom() * 2 - 1,
      depth: 0.15 + reflectionRandom() * 0.93,
      size: 4.5 + reflectionRandom() ** 1.35 * 26,
      light: 0.13 + reflectionRandom() * 0.41,
      phase: reflectionRandom() * TAU,
      color: reflectionRandom() < 0.44 ? 3 : reflectionRandom() < 0.67 ? 1 : 0,
    }));

    let width = 0;
    let height = 0;
    let center = 0;
    let starY = 0;
    let safeTop = 0;
    let treeTop = 0;
    let treeHeight = 0;
    let treeWidth = 0;
    let floorY = 0;
    let detail = 1;
    let scale = 1;
    let stageGlow;
    let pointerX = 0;
    let pointerY = 0;
    let pointerActive = false;
    let pointerTraced = false;
    let tracedX = 0;
    let tracedY = 0;
    const pointerTrail = {
      x: 0, y: 0, dx: 0, dy: 0, inverseLengthSquared: 0, dxUnit: 0, dyUnit: 0,
      radius: 0, radiusSquared: 0, speed: 0,
      left: 0, right: 0, top: 0, bottom: 0, response: 0, returnRate: 0,
    };
    const stardust = Array.from({ length: 84 }, () => ({ born: -Infinity, life: 0 }));
    let nextMote = 0;
    let angle = 0;
    let rotationSpeed = 0;
    let orbitEnabled = false;
    let glowEnabled = false;
    let snowEnabled = false;
    let fireworkCountdown = null;
    let lastFireworkX = null;
    let ambientSuspended = false;
    let orbitAmount = 0;
    let orbitTime = 0;
    let sweepAmount = 0;
    let sweepTime = 0;
    let sweepLevel = 1.10;
    let lastTime = performance.now();
    let shotStart = lastTime;
    let motionTime = 0;
    let skyTime = 0;
    let paused = false;
    let pausedAt = lastTime;
    let frameRequest = 0;
    let nextFrameAt = null;
    let lastRefreshAt = null;
    let refreshInterval = null;
    let redrawPending = false;
    let renderQuality = 1;
    let qualityTarget = 1;
    let averageFrameMs = targetFrameMs;
    let averageRenderMs = 0;
    let slowFrames = 0;
    let spareFrames = 0;
    let shot = "gather";
    let onShotComplete = null;
    let firstEntrance = true;
    let entranceStarted = false;
    let gatherStart = lastTime;
    let gatherRelease = 0;
    let burstCarry = 0;
    let introEnergy = 0;
    let burstEnergy = 0;
    let floorLight = 1;
    let viewCos = 1;
    let viewSin = 0;
    const incline = 0.113;
    let flythrough = null;
    const flightPoint = { x: 0, y: 0, scale: 1 };
    const topperBreath = { start: 0, duration: 5.6, peak: 0.98 };
    const butterflyPosition = { x: 0, y: 0, depth: 0, scale: 1, size: 0, tilt: 0, heading: 0, opacity: 0, hover: 0 };
    const butterflyProjection = { x: 0, y: 0, depth: 0, scale: 1 };
    const butterflyLocal = { x: 0, z: 0, level: 0, hover: 0 };
    const butterflyPrevious = { x: 0, z: 0, level: 0, hover: 0 };
    const butterflyTrail = Array.from({ length: Math.ceil(butterflyDustLifetime / butterflyDustInterval) }, (_, index) => ({
      born: -Infinity, x: 0, z: 0, level: 0,
      drift: Math.sin(index * 2.23) * 0.022,
      tone: index % 4 === 0 ? 3 : index % 2 === 0 ? 5 : 0,
      spark: index % 6 === 0,
    }));
    let butterflyEnabled = true;
    let butterflyCrossWidth = 1;
    let butterflyClock = 1.3;
    let visitAge = -Infinity;
    let travelingLevel = 0;
    let travelingWeight = 0;
    let butterflyFade = 1;
    let wingPhase = 0;
    let butterflyShownAt = 0.75;
    let lastButterflyDustAt = -Infinity;
    let nextButterflyDust = 0;

    function flightCamera(elapsed) {
      if (reducedMotion || shot !== "flythrough" || elapsed <= 0 || elapsed >= flythroughDuration) return null;
      const progress = elapsed / flythroughDuration;
      const ramp = flythroughDuration * 0.11;
      const timeFromEdge = Math.min(elapsed, flythroughDuration - elapsed);
      const rampProgress = clamp(timeFromEdge / ramp);
      // Integrating the smooth speed ramp keeps the angular velocity continuous.
      const easedTime = Math.max(0, timeFromEdge - ramp) +
        ramp * rampProgress ** 3 * (1 - rampProgress / 2);
      const travel = progress < 0.5 ? easedTime : flythroughDuration - ramp - easedTime;
      const approach = Math.sin(Math.PI * progress) ** 2;
      const rise = Math.sin(TAU * progress);
      const pitch = -0.16 + rise * (0.28 + approach * 0.13);
      const sinPitch = Math.sin(pitch);
      const cosPitch = Math.cos(pitch);
      const distance = mix(2.85, 1.83, approach) - rise * approach * 0.08;
      const target = 0.49 + rise * 0.09 - approach * 0.053;
      const focal = 2.37 - clamp((540 - width) / 360) * 0.20 - clamp((520 - height) / 280) * 0.11;
      const centerY = treeTop + treeHeight * 0.5;
      const starOffset = (starY - treeTop) / treeHeight - target;
      const starZoom = focal / (distance - starOffset * sinPitch);
      const projectedStarY = centerY + starOffset * cosPitch * treeHeight * starZoom;
      const safeStarY = safeTop + 12 + (topperRadius + topperPulseSize) * scale * starZoom;
      const overflow = safeStarY - projectedStarY;
      // Gently shift the whole projection to give the star room as the camera approaches.
      const framingOffset = (overflow + Math.hypot(overflow, 16 * scale)) * 0.5;
      return {
        yaw: TAU * travel / (flythroughDuration - ramp),
        blend: ease(rampProgress),
        distance,
        target,
        sinPitch,
        cosPitch,
        focal,
        centerY: centerY + framingOffset,
        aspect: treeWidth / treeHeight,
      };
    }

    function projectFlight(horizontal, level, depth, x, y, perspective = 1) {
      const vertical = level - flythrough.target;
      const toward = depth * flythrough.aspect;
      const cameraDepth = toward * flythrough.cosPitch + vertical * flythrough.sinPitch;
      const zoom = flythrough.focal / Math.max(0.36, flythrough.distance - cameraDepth);
      const projectedY = vertical * flythrough.cosPitch - toward * flythrough.sinPitch;
      flightPoint.x = mix(x, center + horizontal * treeWidth * zoom, flythrough.blend);
      flightPoint.y = mix(y, flythrough.centerY + projectedY * treeHeight * zoom, flythrough.blend);
      flightPoint.scale = mix(perspective, zoom, flythrough.blend);
      return flightPoint;
    }

    function projectButterfly(worldX, level, worldZ, result) {
      const horizontal = worldX * viewCos + worldZ * viewSin;
      const depth = worldZ * viewCos - worldX * viewSin;
      const perspective = 1 / (1 - depth * 0.35);
      const x = center + horizontal * treeWidth * perspective;
      const y = treeTop + (level + depth * incline) * treeHeight;
      const projected = flythrough ? projectFlight(horizontal, level, depth, x, y, perspective) : null;
      result.x = projected?.x ?? x;
      result.y = projected?.y ?? y;
      result.depth = depth;
      result.scale = projected?.scale ?? perspective;
    }

    function butterflyVisibility({ x, y, depth }, feather, treeCoverage, rise) {
      if (depth >= 0 || treeCoverage < 0.008) return 1;

      let level = (y - treeTop) / treeHeight;
      let zoom = 1;
      if (flythrough) {
        const { centerY, target, distance, focal, sinPitch, cosPitch, blend } = flythrough;
        const cameraY = (y - centerY) / treeHeight;
        const offset = cameraY * distance / (focal * cosPitch + cameraY * sinPitch);
        level = mix(level, target + offset, blend);
        zoom = mix(1, focal / (distance - offset * sinPitch), blend);
      }

      // The soft cone represents the dense boughs that the individual light points cannot hide.
      const radius = helixRadius(clamp(level)) * treeWidth * zoom;
      const edgeCover = ease(clamp((radius + feather - Math.abs(x - center)) / (2 * feather)));
      const endCover = ease(clamp((level + 0.018) / 0.074)) * (1 - ease(clamp((level - 0.96) / 0.13)));
      const depthCover = ease(clamp(-depth / 0.12));
      const grown = rise < 0 ? 1 : ease(clamp((rise - riseDelay(level)) / 0.72));
      return 1 - 0.985 * treeCoverage * edgeCover * endCover * depthCover * grown;
    }

    function clearButterflyTrail() {
      for (const star of butterflyTrail) star.born = -Infinity;
      lastButterflyDustAt = -Infinity;
      nextButterflyDust = 0;
    }

    function leaveButterflyDust(time) {
      if (time - lastButterflyDustAt < butterflyDustInterval) return;
      const star = butterflyTrail[nextButterflyDust];
      star.born = time;
      star.x = butterflyLocal.x;
      star.z = butterflyLocal.z;
      star.level = butterflyLocal.level + 0.018;
      nextButterflyDust = (nextButterflyDust + 1) % butterflyTrail.length;
      lastButterflyDustAt = time;
    }

    function updateButterfly(time, strength) {
      if (!butterflyArt || !butterflyEnabled || strength < 0.008) return null;
      const pose = butterflyPosition;
      const perchLevel = (starY - treeTop - 47 * scale) / treeHeight;
      butterflyFlight(time, butterflyCrossWidth, perchLevel, butterflyLocal);
      butterflyFlight(time - 0.10, butterflyCrossWidth, perchLevel, butterflyPrevious);
      projectButterfly(butterflyLocal.x, butterflyLocal.level, butterflyLocal.z, pose);
      projectButterfly(butterflyPrevious.x, butterflyPrevious.level, butterflyPrevious.z, butterflyProjection);
      const dx = pose.x - butterflyProjection.x;
      const dy = pose.y - butterflyProjection.y;
      pose.hover = butterflyLocal.hover;
      const flyHeading = dx / Math.hypot(dx, dy, 1.2);
      pose.heading = mix(flyHeading, Math.tanh((center - pose.x) / 53), pose.hover * 0.72);
      pose.tilt = clamp(dx * 0.031, -0.27, 0.27) * (1 - pose.hover * 0.88) + Math.sin(time * 1.5) * 0.025;
      const perched = ease(clamp(1 + visitAge)) * (1 - ease(clamp(visitAge - perch[3])));
      pose.size = clamp(42 * scale * pose.scale, 24, Math.min(52, width * 0.15)) * (1 + perched * 0.28);
      const edge = Math.min(pose.x, width - pose.x, pose.y, height - pose.y);
      const visibility = ease(clamp((edge + pose.size * 0.32) / (pose.size * 0.84)));
      const depthLight = 0.73 + 0.27 * ease(clamp((pose.depth + 0.45) / 0.72));
      pose.opacity = strength * visibility * depthLight;
      if (!reducedMotion && !paused && pose.hover < 0.82 && pose.opacity > 0.14) leaveButterflyDust(time);
      return pose.opacity >= 0.008 ? pose : null;
    }

    function drawButterflyTrail(time, front, strength, treeCoverage, rise) {
      if (!butterflyEnabled || reducedMotion || strength < 0.008) return;
      for (const star of butterflyTrail) {
        const age = time - star.born;
        if (age < 0 || age >= butterflyDustLifetime) continue;
        const progress = age / butterflyDustLifetime;
        projectButterfly(star.x + star.drift * progress, star.level + 0.027 * progress, star.z, butterflyProjection);
        const { x, y, depth } = butterflyProjection;
        if ((depth >= 0) !== front || x < -8 || x > width + 8 || y < -8 || y > height + 8) continue;
        const fade = 1 - ease(progress);
        const pulse = 0.91 + Math.sin(star.born * 26 + age * 3.4) * 0.09;
        const size = scale * (1 - progress * 0.56) * (star.spark ? 2.35 : 1.58);
        const visibility = butterflyVisibility(butterflyProjection, 5 * size, treeCoverage, rise);
        const light = strength * ease(clamp(age / 0.12)) * fade * pulse * visibility *
          (star.spark ? 0.50 : front ? 0.34 : 0.27);
        if (star.spark) glow(x, y, size * 3.8, star.tone, light * 0.38);
        point(x, y, size, star.tone, light);
      }
    }

    function drawButterfly(time, pose, treeCoverage, rise) {
      const animationTime = reducedMotion ? 0 : time;
      const opacity = pose.opacity * butterflyVisibility(pose, pose.size * 0.50, treeCoverage, rise);
      butterflyArt.draw(pose.x, pose.y, pose.size, reducedMotion ? 0 : wingPhase, pose.tilt, pose.heading, opacity, pose.hover, animationTime);
    }

    function glow(x, y, radius, color, alpha, radiusY = radius) {
      if (alpha < 0.008) return;
      context.globalAlpha = clamp(alpha);
      context.drawImage(lights.glows[color], x - radius, y - radiusY, radius * 2, radiusY * 2);
    }

    function point(x, y, radius, color, alpha) {
      if (alpha < 0.009) return;
      context.globalAlpha = clamp(alpha);
      context.fillStyle = palette.points[color];
      context.fillRect(x - radius / 2, y - radius / 2, radius, radius);
    }

    function tracePointer(delta) {
      const trail = pointerTrail;
      trail.response = 1 - Math.exp(-delta * 21);
      trail.returnRate = Math.exp(-delta * 6.4);
      if (!pointerActive) return;

      const x = (pointerX * 0.5 + 0.5) * width;
      const y = (pointerY * 0.5 + 0.5) * height;
      trail.x = pointerTraced ? tracedX : x;
      trail.y = pointerTraced ? tracedY : y;
      trail.dx = x - trail.x;
      trail.dy = y - trail.y;
      tracedX = x;
      tracedY = y;
      pointerTraced = true;

      const lengthSquared = trail.dx * trail.dx + trail.dy * trail.dy;
      const length = Math.sqrt(lengthSquared);
      trail.inverseLengthSquared = 1 / Math.max(1, lengthSquared);
      trail.dxUnit = trail.dx / Math.max(1, length);
      trail.dyUnit = trail.dy / Math.max(1, length);
      trail.radius = Math.min(width * 0.19, clamp(72 * scale, 45, 92));
      trail.radiusSquared = trail.radius * trail.radius;
      trail.speed = clamp(length / (trail.radius * 0.57));
      trail.left = Math.min(x, trail.x) - trail.radius;
      trail.right = Math.max(x, trail.x) + trail.radius;
      trail.top = Math.min(y, trail.y) - trail.radius;
      trail.bottom = Math.max(y, trail.y) + trail.radius;
      if (length < 1 || ambientSuspended) return;

      // Sample by distance so a fast swipe still leaves a continuous trail.
      const count = Math.min(15, Math.ceil(length / (6 * scale)));
      for (let i = 0; i < count; i++) {
        const t = (i + Math.random()) / count;
        const mote = stardust[nextMote];
        mote.born = motionTime;
        mote.x = trail.x + trail.dx * t;
        mote.y = trail.y + trail.dy * t;
        mote.vx = (Math.random() - 0.5) * 43 - trail.dxUnit * 14;
        mote.vy = -Math.random() * 39 - trail.dyUnit * 12;
        mote.life = 0.38 + Math.random() * 0.61;
        mote.size = 1.15 + Math.random() * 2.35;
        mote.shine = nextMote % 5 === 0;
        nextMote = (nextMote + 1) % stardust.length;
      }
    }

    function drawStardust(time) {
      for (const mote of stardust) {
        const age = time - mote.born;
        if (age >= mote.life) continue;
        const fade = 1 - age / mote.life;
        const x = mote.x + scale * mote.vx * age;
        const y = mote.y + scale * (mote.vy + 46 * age) * age;
        const size = mote.size * scale * (0.48 + fade * 0.52);
        glow(x, y, size * 5, 1, fade * 0.72);
        if (mote.shine) glint(x, y, size * 2.15, 4, fade, age);
        else point(x, y, size * 0.63, 0, fade);
      }
    }

    function disturbParticle(particle, x, y) {
      const trail = pointerTrail;
      if (pointerActive && x > trail.left && x < trail.right && y > trail.top && y < trail.bottom) {
        const along = clamp(((x - trail.x) * trail.dx + (y - trail.y) * trail.dy) * trail.inverseLengthSquared);
        const dx = x - (trail.x + trail.dx * along);
        const dy = y - (trail.y + trail.dy * along);
        const distanceSquared = dx * dx + dy * dy;
        if (distanceSquared < trail.radiusSquared) {
          const distance = Math.sqrt(distanceSquared);
          const influence = ease(1 - distance / trail.radius);
          const push = trail.radius * (0.28 + trail.speed * 0.15) * influence;
          const direction = push / Math.max(7, distance);
          const sweep = push * trail.speed * 0.30;
          particle.offsetX = mix(particle.offsetX, dx * direction + trail.dxUnit * sweep, trail.response);
          particle.offsetY = mix(particle.offsetY, dy * direction + trail.dyUnit * sweep, trail.response);
          return influence;
        }
      }

      particle.offsetX *= trail.returnRate;
      particle.offsetY *= trail.returnRate;
      if (Math.abs(particle.offsetX) + Math.abs(particle.offsetY) < 0.07) {
        particle.offsetX = particle.offsetY = 0;
      }
      return 0;
    }

    function starPath(x, y, size, inner, rotation, rayCount, widthRatio = 1) {
      context.beginPath();
      for (let ray = 0; ray < rayCount * 2; ray++) {
        const direction = rotation + (ray * Math.PI) / rayCount;
        const distance = ray % 2 === 0 ? size : inner;
        const edgeX = x + Math.cos(direction) * distance * widthRatio;
        const edgeY = y + Math.sin(direction) * distance;
        if (ray === 0) context.moveTo(edgeX, edgeY);
        else context.lineTo(edgeX, edgeY);
      }
      context.closePath();
    }

    function ornamentStarPath(x, y, size, ornament, depthSlope, verticalScale) {
      const facing = ornament.facingZ * viewCos - ornament.facingX * viewSin;
      const side = ornament.facingX * viewCos + ornament.facingZ * viewSin;
      // Leave a narrow luminous edge visible as a double-sided ornament turns sideways.
      const visibleWidth = Math.hypot(facing, 0.24);
      const edgeSlope = -side * depthSlope * facing / visibleWidth;
      const leanX = side * ornament.lean;
      const leanY = verticalScale * Math.sqrt(1 - ornament.lean ** 2) + facing * ornament.lean * depthSlope;
      context.beginPath();
      for (let index = 0; index < ornamentStarVertices.length; index++) {
        const [u, v] = ornamentStarVertices[index];
        const edgeX = x + (u * visibleWidth + v * leanX) * size;
        const edgeY = y + (u * edgeSlope + v * leanY) * size;
        if (index === 0) context.moveTo(edgeX, edgeY);
        else context.lineTo(edgeX, edgeY);
      }
      context.closePath();
    }

    function topperBrightness(time) {
      if (reducedMotion) return 0.89;
      const breath = topperBreath;
      if (time >= breath.start + breath.duration) {
        breath.start += breath.duration;
        breath.duration = 5.2 + Math.random() * 1.05;
        breath.peak = 0.92 + Math.random() * 0.08;
      }
      const progress = clamp((time - breath.start) / breath.duration);
      const inhale = 0.43;
      const phase = progress < inhale ? progress / inhale :
        1 + (progress - inhale) / (1 - inhale);
      const envelope = (1 - Math.cos(Math.PI * phase)) * 0.5;
      return mix(0.58, breath.peak, envelope);
    }

    function drawTopperAccents(x, y, time, strength, starScale) {
      if (strength < 0.015) return;
      for (const [offsetX, offsetY, size, color, phase, rays = 4] of topperAccents) {
        const pulse = (0.5 + Math.sin(time * 1.16 + phase) * 0.5) ** 1.48;
        const light = strength * (0.28 + pulse * 0.72);
        const posX = x + (offsetX + Math.sin(time * 0.43 + phase) * 1.5) * starScale;
        const posY = y + (offsetY + Math.sin(time * 0.54 + phase) * 1.1) * starScale;
        const radius = size * starScale * (0.82 + pulse * 0.18);
        glow(posX, posY, radius * 4.2, color, light * 0.62);
        if (rays) {
          context.globalAlpha = light;
          context.fillStyle = palette.points[color];
          starPath(posX, posY, radius * 1.54, radius * 0.31, -Math.PI / 2, rays);
          context.fill();
        } else point(posX, posY, radius, color, light * 0.8);
      }
    }

    function glint(x, y, length, tone, opacity, rotation = 0) {
      if (opacity < 0.025) return;
      context.globalAlpha = clamp(opacity);
      context.fillStyle = palette.points[tone];
      starPath(x, y, length, length * 0.071, rotation, 4);
      context.fill();
    }

    function drawStarFragments(time, spread, gathering) {
      const radius = topperRadius * scale;
      const extent = Math.min(treeWidth * 0.39, treeHeight * 0.34);
      const strength = ease(clamp(spread * 8)) * (1 - 0.38 * spread);
      for (const fragment of starFragments) {
        const travel = spread * fragment.distance;
        const direction = fragment.angle + (gathering ? travel * 5.6 : 0);
        const dx = Math.cos(direction) * extent * travel;
        const dy = gathering
          ? travel * treeHeight * (0.42 + Math.sin(direction) * 0.14)
          : travel * extent * Math.sin(direction) + 0.36 * extent * travel ** 2;
        const x = center + fragment.x * radius + dx;
        const y = starY + fragment.y * radius + dy;
        const light = strength * (0.76 + 0.24 * Math.sin(time * 9 + fragment.phase));
        const size = fragment.size * scale;
        glow(x, y, size * 5.2, fragment.tone, light * 0.78);
        if (fragment.size > 3) glint(x, y, size * 1.65, 4, light, direction);
        else point(x, y, size, 0, light);
      }
    }

    function animateTopper(time, elapsed, showTime) {
      let opacity = 1;
      let ignition = 0;
      if (showTime >= 0) {
        opacity = ease(clamp((showTime - 3.58) / 0.77));
        ignition = ease(clamp((showTime - 3.65) / 0.54)) * (1 - ease(clamp((showTime - 4.27) / 0.71)));
      } else if (!reducedMotion && (shot === "gather" || shot === "burst")) {
        const gathering = shot === "gather";
        let spread = burstEnergy;
        let peak = 2.06;
        if (gathering) {
          const scatter = firstEntrance ? 1 : ease(clamp(elapsed / 0.36));
          const arrival = firstEntrance ? 1.95 : 2.55;
          spread = scatter * (1 - ease(clamp((elapsed - (arrival - 1.9)) / 1.9)));
          peak = arrival - 0.05;
        }
        if (spread > 0) drawStarFragments(time, spread, gathering);
        opacity = 1 - ease(clamp(spread * 3.2));
        ignition = ease(clamp(1 - Math.abs(elapsed - peak) / 0.4));
      }
      const landing = ease(clamp((visitAge + 0.08) / 0.44)) * (1 - ease(clamp((visitAge - 0.45) / 1.1)));
      drawTopper(time, opacity, Math.max(ignition, landing));
      if (landing > 0) {
        const light = landing * scale;
        glow(center, starY, 218 * light, 3, 0.48 * landing, 122 * light);
        glint(center, starY, 109 * light, 0, landing * 0.42, time * 0.48);
        glint(center, starY, 66 * light, 4, landing * 0.57, time * 0.48 + Math.PI / 4);
        for (let i = 0; i < 48; i++) {
          const mote = lightDust[i];
          const radius = (24 + easeOut(clamp(visitAge / 1.64)) * 94 * mote.distance) * scale;
          const x = center + radius * Math.cos(mote.direction);
          const y = starY + radius * Math.sin(mote.direction) + visitAge * 30 * scale;
          const pulse = landing * (0.66 + Math.sin(mote.phase + time * 7) * 0.34);
          glow(x, y, mote.size * scale * 3.4, 3, pulse);
          point(x, y, mote.size * scale, 4, pulse);
        }
      }
    }

    function drawTopper(time, opacity, ignition) {
      if (opacity < 0.008) return;
      const anchor = flythrough ?
        projectFlight(0, (starY - treeTop) / treeHeight, 0, center, starY) :
        { x: center, y: starY, scale: 1 };
      const { x: starX, y } = anchor;
      const starScale = scale * anchor.scale * (1 + ignition * 0.13);
      const brightness = mix(topperBrightness(time), 1, ignition);
      const expansion = (brightness - 0.5) * 2;
      const size = (topperRadius + expansion * topperPulseSize) * starScale;
      const haloSize = size * (0.88 + expansion * 0.17);
      const bloom = opacity * (0.71 + expansion * 0.37) * (1 + ignition * 0.19);
      const luminance = opacity * (0.8 + 0.2 * brightness);

      glow(starX, y, haloSize * 5.9, 2, bloom * 0.49);
      glow(starX, y + haloSize * 0.64, haloSize * 3.3, 3, bloom * 0.18, haloSize * 2.95);
      glow(starX, y, haloSize * 3.18, 1, bloom * 0.84);
      glow(starX, y, haloSize * 1.96, 0, bloom * 0.96);

      for (let ray = 0; ray < 12; ray++) {
        const length = size * (1.45 + 0.81 * Math.sin(ray * 17 + time * 0.83));
        glint(starX, y, length, 0, bloom * 0.048, ray * 0.131 + time * 0.05);
      }
      const corners = ornamentStarVertices.map(([u, v]) =>
        ({ x: starX + u * size * 0.8, y: y + v * size * 0.8 }));

      context.globalCompositeOperation = "source-over";
      context.globalAlpha = luminance;
      context.beginPath();
      corners.forEach((corner, index) => {
        if (index === 0) context.moveTo(corner.x, corner.y);
        else context.lineTo(corner.x, corner.y);
      });
      context.closePath();
      context.fillStyle = palette.star;
      context.fill();
      context.strokeStyle = palette.star;
      context.lineWidth = 1.4 * starScale;
      context.stroke();

      const { facets } = palette;
      for (let index = 0; index < corners.length; index++) {
        const start = corners[index];
        const end = corners[(index + 1) % corners.length];
        context.fillStyle = facets[index % facets.length];
        context.beginPath();
        context.moveTo(starX, y);
        context.lineTo(start.x, start.y);
        context.lineTo(end.x, end.y);
        context.closePath();
        context.fill();
      }
      context.globalCompositeOperation = "lighter";
      glow(starX, y, size * 1.26, 4, bloom * 0.86);
      glint(starX, y, size * 2.55, 0, bloom * 0.15);
      glint(starX, y, size * 1.17, 4, bloom * 0.80);
      drawTopperAccents(starX, y, time, opacity * (0.64 + expansion * 0.26), starScale);
    }

    function drawBackdrop(time) {
      context.globalCompositeOperation = "source-over";
      context.globalAlpha = 1;
      context.fillStyle = "#000";
      context.fillRect(0, 0, width, height);

      context.fillStyle = stageGlow;
      context.globalAlpha = 0.48 + floorLight * 0.52;
      context.fillRect(0, 0, width, height);

      context.globalCompositeOperation = "lighter";
      for (const star of distantStars) {
        const x = center + star.x * width + Math.sin(time * star.driftRate + star.phase) * 2 * scale;
        const y = star.y * height + Math.cos(time * star.driftRate * 0.54 + star.phase) * scale;
        const edge = Math.sin(star.y * Math.PI) ** 0.55;
        const alpha = star.alpha * edge * (0.74 + 0.26 * Math.sin(time * 0.95 + star.phase));
        if (star.size > 1.4) glow(x, y, star.size * 4.9 * scale, star.color, alpha * 0.38);
        point(x, y, star.size * scale, star.color, alpha);
      }
    }

    function drawFloor(time) {
      const floorWidth = Math.min(width * 0.55, treeWidth * 1.05);
      const floorLevel = (floorY - treeTop) / treeHeight;
      const floorRatio = floorWidth / treeWidth;
      const position = flythrough ? projectFlight(0, floorLevel, 0, center, floorY) : null;
      const poolY = position?.y ?? floorY;
      const poolScale = position?.scale ?? 1;
      glow(center, poolY + 5 * scale, floorWidth * 0.90 * poolScale, 2,
        0.13 + 0.22 * floorLight, treeHeight * 0.15 * poolScale);
      glow(center, poolY, floorWidth * 0.65 * poolScale, 1,
        0.09 + 0.17 * floorLight, treeHeight * 0.06 * poolScale);
      glow(center, poolY + 6 * scale, floorWidth * 0.47 * poolScale, 3,
        0.055 + 0.19 * floorLight, treeHeight * 0.055 * poolScale);

      const groundCount = Math.ceil(ground.length * detail * (reducedMotion ? 1 : renderQuality));
      for (let index = 0; index < groundCount; index++) {
        const speck = ground[index];
        const wave = Math.sin(time * speck.pulseRate + speck.phase);
        const twinkle = (0.5 + wave * 0.5) ** 1.8;
        let x = center + speck.x * floorWidth * (1 + speck.z * 0.17) + wave * 0.9 * scale;
        let y = floorY + speck.z * treeHeight * 0.135 + Math.cos(time * 0.74 + speck.phase) * scale;
        const alpha = speck.alpha * (0.24 + floorLight * 0.37 + twinkle * 0.43);
        let size = speck.size * scale * (0.84 + speck.z * 0.47) * (0.94 + twinkle * 0.19);
        if (flythrough) {
          const projected = projectFlight((speck.x * viewCos + speck.z * viewSin) * floorRatio, floorLevel,
            (speck.z * viewCos - speck.x * viewSin) * floorRatio, x, y);
          x = projected.x;
          y = projected.y;
          size *= Math.min(3.5, projected.scale);
        }
        if (speck.size > 1.55) glow(x, y, size * 4.1, speck.color, alpha * (0.34 + twinkle * 0.29));
        point(x, y, size, speck.color, alpha);
      }

      for (const reflection of reflections) {
        const { depth, phase } = reflection;
        const reach = reflection.x * (0.48 - depth * 0.17);
        let x = center + reach * floorWidth;
        let y = floorY + depth * treeHeight * 0.194;
        let radius = reflection.size * scale * (0.65 + depth * 0.72);
        if (flythrough) {
          const projected = projectFlight((reach * viewCos + depth * viewSin) * floorRatio, floorLevel,
            (depth * viewCos - reach * viewSin) * floorRatio, x, y);
          x = projected.x;
          y = projected.y;
          radius *= Math.min(3.5, projected.scale);
        }
        const pulse = 0.56 + Math.sin(time * 1.6 + phase) * 0.44;
        const light = reflection.light * floorLight * pulse * (1 - depth * 0.91);
        glow(x, y, radius, reflection.color, light, 2.1 * scale);
      }
    }

    function drawLake(time) {
      const visibility = 1 - (flythrough?.blend ?? 0);
      if (visibility < 0.01 || floorY >= height) return;
      // Reflect only the lights. The mountain painting has its own reflections.
      const span = Math.min(width, treeWidth * 1.36);
      const bank = center - span / 2;
      const distance = Math.min(height - floorY, treeHeight * 0.61);
      const dpr = canvas.width / width;
      water.drawImage(canvas, bank * dpr, (floorY - distance) * dpr, span * dpr, distance * dpr,
        0, 0, mirror.width, mirror.height);
      const row = distance / mirror.height;
      for (let i = 0; i < mirror.height; i++) {
        const depth = i / mirror.height;
        const wave = Math.sin(i * 0.43 - time * 2.1) + Math.sin(i * 2.3 - time * 1.45);
        const shift = wave * (2 + depth * 10) * scale;
        const sample = Math.round(clamp(i + wave * (1.8 + depth * 3.2), 0, mirror.height - 1));
        context.globalAlpha = visibility * (0.39 + 0.14 * Math.cos(i * 1.4 + time)) * (1 - depth) ** 2.3;
        context.drawImage(mirror, 0, mirror.height - 1 - sample, mirror.width, 1,
          bank + shift, floorY + i * row, span, row + 0.5);
      }
    }

    function lightLevel(age) {
      const t = clamp((age - lightDeparture) / spiralSeconds);
      return t * (1.32 - 0.32 * t);
    }

    // Project the moving light and its afterglow on the same helix as the garland.
    function drawTravelingLight() {
      if (visitAge < lightDeparture || visitAge > splashAt + 0.54) return;
      context.save();
      const strength = ease(clamp((visitAge - lightDeparture) / 0.18));
      let previousX, previousY;
      for (let i = lightDust.length - 1; i >= 0; i--) {
        const behind = i / lightDust.length;
        const age = visitAge - 0.54 * behind;
        if (age < lightDeparture || age > splashAt) continue;
        const level = lightLevel(age);
        const radius = helixRadius(level) + 0.006 + level * 0.039;
        const azimuth = helixAngle(level);
        const dx = Math.sin(azimuth) * viewCos + Math.cos(azimuth) * viewSin;
        const dz = Math.cos(azimuth) * viewCos - Math.sin(azimuth) * viewSin;
        const drop = clamp((age - splashAt + dropSeconds) / dropSeconds);
        const x = center + treeWidth * radius * dx / (1 - radius * dz * 0.35) * (1 - ease(drop));
        const y = mix(treeTop + (level + radius * dz * incline) * treeHeight, floorY, drop * drop)
          - (treeTop - starY) * (1 - ease(clamp(level * 16)));
        const visibility = mix(0.14, 1, ease(clamp(0.66 + dz))) + drop * 0.4;
        const alpha = clamp(strength * (1 - behind) ** 1.6 * visibility);
        const size = (1 - behind * 0.84) * scale;
        if (previousX !== undefined) {
          context.beginPath();
          context.moveTo(previousX, previousY);
          context.lineTo(x, y);
          context.lineWidth = size * 2.7;
          context.strokeStyle = "#ffdc82";
          context.globalAlpha = alpha;
          context.stroke();
        }
        previousX = x;
        previousY = y;
        glow(x, y, 20 * size, 3, alpha * 0.44);
        glow(x, y, 6.4 * size, 4, alpha * 0.82);
        if (i === 0) {
          glow(x, y, 85 * size, 3, alpha);
          glow(x, y, 28 * size, 0, alpha);
          glint(x, y, 31 * size, 4, alpha, age * 1.86);
        } else {
          const mote = lightDust[i];
          const distance = (1 + 35 * behind) * mote.distance * scale;
          const px = x + Math.sin(mote.phase) * distance;
          const py = y + Math.cos(mote.phase) * distance + behind * 13 * scale;
          point(px, py, mote.size * scale, 4, alpha);
          glow(px, py, mote.size * scale * 3.6, 3, alpha);
        }
      }
      context.restore();
    }

    function drawGoldenRipple(age) {
      if (age < 0 || age > 2.76) return;
      context.save();
      const impact = (1 - clamp(age / 0.98)) ** 2;
      const extent = Math.min(width * 0.495, treeWidth * 0.94);
      const expansion = clamp(age / 2.45);
      const radius = extent * (1 - (1 - expansion) ** 2.1);
      const depth = Math.min(0.19, height * 0.112 / extent);
      const flash = (rx, ry, alpha) => {
        context.globalAlpha = clamp(alpha);
        context.drawImage(warmLightGlow, center - rx, floorY - ry, rx * 2, ry * 2);
      };
      flash(treeWidth * 0.47, scale * 95, impact);
      flash(treeWidth * 0.66, scale * 23, impact);
      // Break the ellipse into short glints so the wave follows the lake texture.
      for (let ring = 0; ring < 3; ring++) {
        const t = (age - ring * 0.17) / 2.4;
        if (t <= 0 || t >= 1) continue;
        const r = extent * (1 - (1 - t) ** 2.1);
        const energy = (1 - t) ** 1.45 * (1 - ring * 0.29);
        for (let i = 0; i < 196; i++) {
          const a = (i + ring * 0.41) * TAU / 196;
          const z = Math.sin(a);
          const noise = 0.68 + 0.32 * Math.cos(i * 41.35 + age * 7);
          const tremor = Math.sin(i * 0.76 + age * 3.42) * 0.9 + Math.sin(i * 9.3 - age * 2.5);
          const x = center + Math.cos(a) * r;
          const y = floorY + r * depth * (z < 0 ? z * 0.51 : z) + tremor * scale;
          const alpha = energy * noise * (z < 0 ? 0.25 : 1);
          const size = scale * (6 + 19 * noise) * (0.36 + 0.64 * Math.abs(z));
          context.globalAlpha = alpha;
          context.drawImage(warmLightGlow, x - size, y - 4 * scale, 2 * size, 8 * scale);
          if (z >= 0) glow(x, y, size * 0.68, 4, alpha, 1.4 * scale);
        }
      }
      for (const mote of lightDust) {
        const z = Math.sin(mote.direction);
        const t = clamp(age / (0.35 + mote.distance * 0.87));
        const lift = 4 * t * (1 - t) * 49 * scale * mote.distance;
        const x = center + Math.cos(mote.direction) * radius * mote.distance;
        const y = floorY + z * radius * depth * mote.distance - lift;
        const alpha = (1 - expansion) ** 2 * (0.7 + 0.3 * Math.sin(mote.phase + age * 13));
        glow(x, y, mote.size * 4.8 * scale, 3, alpha);
        point(x, y, mote.size * scale, 4, alpha);
      }
      context.restore();
    }

    function sweepLight(level) {
      const sweep = sweepAmount > 0.003 ? sweepAmount * ease(clamp(1 - Math.abs(level - sweepLevel) * 6.5)) : 0;
      if (!travelingWeight) return sweep;
      const band = ease(clamp(1 - Math.abs(level - travelingLevel) * 10));
      return mix(sweep, band * 0.80, travelingWeight);
    }

    const orbitTracks = [
      { level: 0.40, gap: 0.12, phase: 0, speed: 0.66, length: 1.72, tilt: 0.24, color: 1 },
      { level: 0.64, gap: 0.13, phase: 2.16, speed: 0.57, length: 1.90, tilt: 1.07, color: 3 },
      { level: 0.87, gap: 0.15, phase: 4.29, speed: 0.47, length: 2.02, tilt: 2.28, color: 5 },
    ];
    const orbitRandom = seededRandom(703162);
    const orbitSparks = orbitTracks.map(() => Array.from({ length: 35 }, () => ({
      travel: orbitRandom() ** 0.86,
      phase: orbitRandom() * TAU,
      spread: 0.35 + orbitRandom() * 0.65,
      size: 0.55 + orbitRandom() * 1.28,
      shimmer: 1.3 + orbitRandom() * 2.4,
    })));

    function orbitProjection(angle, track, radius, span) {
      const depth = Math.cos(angle);
      const perspective = 1 / (1 - depth * radius * 0.34);
      return {
        x: center + Math.sin(angle) * span * perspective,
        y: treeTop + (track.level + depth * radius * incline +
          Math.sin(angle + track.tilt) * 0.054) * treeHeight,
        depth,
        perspective,
      };
    }

    function orbitLayer(depth, front) {
      const near = ease(clamp((depth + 0.15) / 0.30));
      return front ? near * (0.84 + clamp(depth) * 0.16) : (1 - near) * (0.36 + (1 + depth) * 0.09);
    }

    function drawOrbit(time, strength, front) {
      if (strength < 0.008) return;
      context.save();
      context.lineCap = "butt";
      for (let index = 0; index < orbitTracks.length; index++) {
        const track = orbitTracks[index];
        const radius = helixRadius(track.level) + track.gap;
        const span = Math.min(treeWidth * radius, width * 0.427);
        const angle = time * track.speed + track.phase;
        const head = orbitProjection(angle, track, radius, span);
        const sections = Math.round(clamp(span * 0.24, 38, 60));
        let previous = head;
        context.strokeStyle = palette.points[track.color];

        for (let segment = 1; segment <= sections; segment++) {
          const progress = segment / sections;
          const next = orbitProjection(angle - progress * track.length, track, radius, span);
          const taper = (1 - progress + 0.5 / sections) ** 1.7;
          const opacity = strength * taper * orbitLayer((previous.depth + next.depth) * 0.5, front);
          if (opacity > 0.012) {
            context.globalAlpha = opacity * 0.90;
            context.lineWidth = scale * (0.38 + taper * 2.05) * next.perspective;
            context.beginPath();
            context.moveTo(previous.x, previous.y);
            context.lineTo(next.x, next.y);
            context.stroke();
          }
          previous = next;
        }

        for (const spark of orbitSparks[index]) {
          const sway = time * spark.shimmer + spark.phase;
          const travel = clamp(spark.travel + Math.sin(sway * 0.36) * 0.044);
          const anchor = orbitProjection(angle - travel * track.length, track, radius, span);
          const opacity = strength * orbitLayer(anchor.depth, front) * (1 - travel) ** 0.85 *
            (0.36 + 0.48 * (0.5 + Math.cos(sway) * 0.5) ** 2);
          if (opacity < 0.012) continue;
          const dispersion = (2 + travel * 12) * spark.spread * scale;
          const x = anchor.x + Math.cos(sway + spark.phase) * dispersion;
          const y = anchor.y + Math.sin(sway * 0.74 + spark.phase) * dispersion * 0.66;
          const size = spark.size * scale * anchor.perspective * (1 - travel * 0.45);
          point(x, y, size, track.color, opacity);
        }

        const headLight = strength * orbitLayer(head.depth, front);
        if (headLight > 0.012) {
          const spread = scale * head.perspective;
          glow(head.x, head.y, 25 * spread, track.color, headLight * 0.84);
          glow(head.x, head.y, 9.3 * spread, 0, headLight * 0.67);
          context.globalAlpha = headLight;
          context.fillStyle = palette.points[4];
          context.beginPath();
          context.arc(head.x, head.y, (front ? 1.9 : 1.4) * spread, 0, TAU);
          context.fill();
        }
      }
      context.restore();
    }

    function drawRibbon(particles, time, elapsed, loose, rise) {
      const scatterWidth = Math.min(width * 0.52, treeWidth * 0.98);
      const scatterHeight = Math.min(height * 0.46, treeHeight * 0.72);
      const settleY = treeTop + treeHeight * 0.50;
      const outward = firstEntrance ? 1 : ease(clamp(elapsed / 0.36));
      const release = rise >= 0 ? ease(clamp(rise / 0.39)) : 0;
      const launchY = treeTop + treeHeight * 0.87;
      const quality = reducedMotion ? 1 : renderQuality;
      const count = Math.ceil(particles.length * detail * quality);
      const intensity = (loose ? 1.13 : 1.03) / Math.sqrt(quality);
      const driftScale = (particles === looseDust ? 7.5 : loose ? 2.2 : 0.8) * scale;
      const shimmerTime = time * 3.5;
      const hasSweep = sweepAmount > 0.003 || travelingWeight > 0;
      const rearLight = loose ? 0.29 : 0.085;
      const frontLight = 1 - rearLight;
      for (let index = 0; index < count; index++) {
        const particle = particles[index];
        const depth = particle.z * viewCos - particle.x * viewSin;
        let perspective = 1 / (1 - depth * 0.35);
        const projectedX = particle.x * viewCos + particle.z * viewSin;
        const viewDepth = clamp(depth * particle.depthWeight + 0.5);
        const twinkle = Math.sin(time * particle.twinkleRate + particle.phase);
        const shimmer = Math.sin(particle.shimmerPhase - shimmerTime + depth * 4);
        const drift = twinkle * driftScale;
        let x = center + projectedX * treeWidth * perspective + drift;
        let y = treeTop + (particle.level + particle.yOffset + depth * incline) * treeHeight + drift * 0.38;
        if (flythrough) {
          const position = projectFlight(projectedX + drift / treeWidth,
            particle.level + particle.yOffset + drift * 0.38 / treeHeight, depth, x, y, perspective);
          x = position.x;
          y = position.y;
          perspective = position.scale;
        }
        let alpha = particle.opacity * (rearLight + viewDepth * frontLight) *
          (0.82 + twinkle * 0.16 + shimmer * 0.07);
        if (particle.level > 0.72) {
          const pulse = 0.5 + twinkle * 0.5;
          alpha *= 0.90 + 0.27 * pulse * (0.42 + pulse * 0.58);
        }

        if (introEnergy > 0) {
          const delay = particle.delay + (firstEntrance ? -0.3 : 0.25);
          const travel = ease(clamp((elapsed - delay) / (1.5 + particle.drift * 0.34)));
          const remaining = outward * (1 - travel) * introEnergy * (firstEntrance && particle.phase < 4.1 ? 0 : 1);
          const twist = remaining * 1.18;
          const twistCos = Math.cos(twist);
          const twistSin = Math.sin(twist);
          const dx = (particle.scatteredX * twistCos - particle.scatteredY * twistSin) * scatterWidth;
          const dy = (particle.scatteredX * twistSin + particle.scatteredY * twistCos) * scatterHeight;
          x = mix(x, center + dx, remaining);
          y = mix(y, settleY + dy, remaining);
          alpha *= 1 - remaining * 0.47;
          const wave = (1 - Math.min(1, Math.abs(travel - 0.85) * 6)) * 0.50 * introEnergy;
          alpha += wave * particle.opacity;
        }

        if (burstEnergy > 0) {
          const expansion = burstEnergy * (0.36 + particle.drift * 0.64);
          x += (particle.scatteredX * scatterWidth + projectedX * treeWidth * 0.40) * expansion;
          y += (particle.scatteredY * scatterHeight + (particle.level - 0.55) * treeHeight * 0.33) * expansion;
          alpha *= (0.82 + burstEnergy * 0.36);
        }

        if (release > 0) {
          const progress = clamp((rise - riseDelay(particle.level) - (particle.delay - 0.35) * 0.26) / 0.70);
          const remaining = release * (1 - ease(progress));
          const launchX = center + particle.scatteredX * scatterWidth * (0.66 + particle.level * 0.26);
          const altitude = launchY + particle.scatteredY * treeHeight * (0.12 + particle.level * 0.09);
          x = mix(x, launchX, remaining);
          y = mix(y, altitude, remaining);
          alpha *= 1 - remaining * 0.79;
          const wave = Math.max(0, 1 - Math.abs(progress - 0.68) * 3.8);
          alpha += wave * release * particle.opacity * 0.48;
        }

        if (!flythrough && !reducedMotion && (pointerActive || particle.offsetX || particle.offsetY)) {
          const influence = disturbParticle(particle, x, y);
          x += particle.offsetX;
          y += particle.offsetY;
          alpha *= 1 + influence * 0.18;
        }

        const light = hasSweep ? sweepLight(particle.level) : 0;
        const color = light > 0.34 && particle.phase < light * 3.4 ? 3 : particle.color;
        const size = particle.size * scale * (0.84 + viewDepth * 0.51) * perspective *
          (1 + light * 0.18) * (0.98 + (1 - quality) * 0.32);
        const headroom = particles === crown ? 0.99 : 0.68 + 0.32 * clamp(particle.level * 1.68);
        const depthLight = 0.65 + 0.44 * viewDepth;
        alpha *= (1 + light * 0.83) * intensity * headroom * depthLight * (loose ? 1.07 : 0.74);
        if (size > 1.42) {
          const radius = size * (3.28 + 0.47 * viewDepth);
          context.globalAlpha = clamp(alpha);
          context.drawImage(lights.lamps[color], x - radius, y - radius, radius * 2, radius * 2);
        } else point(x, y, size, color, alpha);
      }
    }

    // The fine strands follow the same cone and camera as the particle ribbon.
    // Only the near half of each turn catches the light.
    function drawGarland(time, strength, rise) {
      if (strength < 0.01) return;
      const steps = 480;
      const start = rise < 0 ? 0 : clamp(1 - (rise - 0.94) / 2.54);
      context.save();
      context.lineCap = "round";
      for (let strand = -1; strand <= 1; strand++) {
        const main = strand === 0;
        context.beginPath();
        let drawing = false;
        for (let index = Math.floor(start * steps); index <= steps; index++) {
          const level = index / steps;
          const twist = time * 0.74 + level * 47 + strand;
          const radial = helixRadius(level) + 0.006 + level * 0.039;
          const radius = radial + strand * (0.011 + 0.009 * Math.cos(twist));
          const angle = helixAngle(level);
          const sx = Math.sin(angle) * radius;
          const sz = Math.cos(angle) * radius;
          const depth = sz * viewCos - sx * viewSin;
          if (depth < -0.08 * radius) {
            drawing = false;
            continue;
          }
          const horizontal = sx * viewCos + sz * viewSin;
          const vertical = level + strand * (0.006 + 0.012 * Math.sin(twist));
          const perspective = 1 / (1 - depth * 0.35);
          let x = center + horizontal * treeWidth * perspective;
          let y = treeTop + (vertical + depth * incline) * treeHeight;
          if (flythrough) {
            const p = projectFlight(horizontal, vertical, depth, x, y, perspective);
            x = p.x;
            y = p.y;
          }
          if (drawing) context.lineTo(x, y);
          else context.moveTo(x, y);
          drawing = true;
          if (!main || index % 2) continue;
          const pulse = (0.5 + 0.5 * Math.cos(level * 37 + time * 2.4)) ** 6;
          const light = strength * (0.23 + 0.77 * level) * (0.62 + pulse * 0.38);
          glow(x, y, (13 + pulse * 9) * scale, 1, light * 0.31);
          if (index % 4 === 0) {
            const spark = (0.5 + 0.5 * Math.cos(level * 31 + time * 2.8)) ** 9;
            const energy = strength * (0.50 + 0.50 * ease(clamp(level * 4)));
            glow(x, y, (8 + 9 * spark) * scale, 0, energy);
            glow(x, y, (4 + 3 * spark) * scale, 4, energy);
            point(x, y, (2.4 + 1.7 * spark) * scale, 4, energy);
            // Preserve the strand's open path while drawing a tiny crossed flare.
            if (index % 12 === 0 && spark > 0.25) {
              context.save();
              context.translate(x, y);
              context.rotate(0.22);
              glow(0, 0, 18 * scale, 4, spark * energy, scale);
              glow(0, 0, 1.3 * scale, 4, spark * energy, 16 * scale);
              context.restore();
            }
          }
        }
        context.strokeStyle = palette.points[main ? 4 : 0];
        context.globalAlpha = strength * (main ? 0.64 : 0.28);
        context.lineWidth = Math.max(0.48, scale * (main ? 1.32 : 0.68));
        context.stroke();
      }
      context.restore();
    }

    function drawOrnaments(time, opacity, rise) {
      if (opacity < 0.008) return;
      const [silver, warm, accent] = palette.ornaments;
      const treeDepthSlope = incline * treeHeight / treeWidth;
      const depthSlope = flythrough ? mix(treeDepthSlope, -flythrough.sinPitch, flythrough.blend) : treeDepthSlope;
      const verticalScale = flythrough ? mix(1, flythrough.cosPitch, flythrough.blend) : 1;
      for (const ornament of ornaments) {
        const depth = ornament.z * viewCos - ornament.x * viewSin;
        let perspective = 1 / (1 - depth * 0.35);
        const projectedX = ornament.x * viewCos + ornament.z * viewSin;
        const viewDepth = clamp((depth / ornament.radius + 1) * 0.5);
        const animation = time * ornament.pulseRate + ornament.phase;
        const fivePointed = ornament.rays === 5;
        let light;
        if (ornament.goldLight) {
          const cycle = (animation / TAU) % 1;
          const pulse = cycle < 0.41 ? ease(cycle / 0.41) : ease((1 - cycle) / 0.59);
          light = 0.47 + 0.53 * pulse;
        } else {
          const wave = Math.sin(animation);
          light = fivePointed ? 0.30 + 0.70 * (0.5 + wave * 0.5) ** 1.7 : 0.84 + wave * 0.16;
        }
        let x = center + projectedX * treeWidth * perspective * (1 + burstEnergy * 0.53);
        let y = treeTop + (ornament.level + ornament.yOffset + depth * incline +
          (ornament.level - 0.48) * burstEnergy * 0.18) * treeHeight;
        if (flythrough) {
          const position = projectFlight(projectedX, ornament.level + ornament.yOffset, depth, x, y, perspective);
          x = position.x;
          y = position.y;
          perspective = position.scale;
        }
        const radius = ornament.size * scale * perspective * (0.80 + viewDepth * 0.35) *
          (fivePointed ? 0.91 + light * 0.14 : 1);
        const revealed = rise < 0 ? 1 : ease(clamp((rise - riseDelay(ornament.level) - 0.24) / 0.58));
        const alpha = clamp(opacity * revealed * light * (0.57 + viewDepth * 0.43) *
          (1 + sweepLight(ornament.level) * 0.7));
        if (alpha < 0.008) continue;

        if (ornament.goldLight) {
          const halo = radius * (4.46 + light * 2.04);
          context.globalAlpha = alpha * 0.93;
          context.drawImage(warmLightGlow, x - halo, y - halo, halo * 2, halo * 2);
          glow(x, y, radius * 3.6, 3, alpha);
          const flicker = (0.5 + Math.sin(ornament.phase + time * 2.05) * 0.5) ** 5;
          glint(x, y, radius * (1 + flicker * 3.1), 4, alpha * flicker, 0.18);
        } else {
          glow(x, y, radius * 6.4, ornament.color, alpha * 0.48);
          glow(x, y, radius * 2.2, ornament.color, alpha * 0.86);
        }
        context.globalAlpha = alpha;
        context.fillStyle = ornament.goldLight ? "#ffe3ad" :
          ornament.color === 3 ? warm : ornament.color === 5 ? accent : silver;
        if (fivePointed) {
          ornamentStarPath(x, y, radius, ornament, depthSlope, verticalScale);
        } else if (ornament.rays) {
          starPath(x, y, radius * 1.28, radius * 0.25, -Math.PI / 2, ornament.rays);
        } else {
          context.beginPath();
          context.arc(x, y, radius * 0.62, 0, TAU);
        }
        context.fill();
      }
    }

    function updateFrameQuality(frameMs, renderMs) {
      if (frameMs <= 0 || frameMs > 250) return;
      averageFrameMs = mix(averageFrameMs, frameMs, 0.13);
      averageRenderMs = mix(averageRenderMs, renderMs, 0.16);
      if (averageFrameMs > 17.9 || averageRenderMs > 11.2) {
        spareFrames = 0;
        if (++slowFrames >= 8) {
          qualityTarget = Math.max(0.46, qualityTarget - 0.14);
          slowFrames = 0;
        }
        return;
      }

      slowFrames = 0;
      if (averageFrameMs < 17.4 && averageRenderMs < 8.2) {
        if (++spareFrames >= 150) {
          qualityTarget = Math.min(1, qualityTarget + 0.07);
          spareFrames = 0;
        }
      } else {
        spareFrames = 0;
      }
    }

    function scheduleFrame(redraw = false) {
      redrawPending ||= redraw;
      if (!frameRequest) frameRequest = requestAnimationFrame(tick);
    }

    function tick(now) {
      frameRequest = 0;
      const running = !reducedMotion && !paused;
      if (running) {
        const gap = lastRefreshAt === null ? 0 : now - lastRefreshAt;
        if (gap > 0 && gap < 48) refreshInterval = mix(refreshInterval ?? gap, gap, 0.14);
        lastRefreshAt = now;
      }
      // At native 60 Hz (including 59.94 Hz), paint each refresh without skipping for phase jitter.
      const nativeCadence = refreshInterval !== null && refreshInterval >= 16.25;
      const due = nativeCadence || nextFrameAt === null || now + frameToleranceMs >= nextFrameAt;
      if (running ? due : redrawPending) {
        const frameMs = now - lastTime;
        if (running) {
          // Keep the 60 Hz deadline aligned across faster displays and skip missed paints.
          if (nativeCadence || nextFrameAt === null || now - nextFrameAt > 250) {
            nextFrameAt = now + targetFrameMs;
          } else {
            const intervals = 1 + Math.floor((now + frameToleranceMs - nextFrameAt) / targetFrameMs);
            nextFrameAt += intervals * targetFrameMs;
          }
        }
        redrawPending = false;
        const started = performance.now();
        render(now);
        if (running) updateFrameQuality(frameMs, performance.now() - started);
      }
      if (!reducedMotion && !paused) scheduleFrame();
    }

    function resetFramePacing() {
      nextFrameAt = null;
      lastRefreshAt = null;
      refreshInterval = null;
    }

    function updateAutoFireworks(seconds) {
      if (fireworkCountdown === null || ambientSuspended || paused || document.hidden) return;
      fireworkCountdown -= seconds;
      if (fireworkCountdown > 0) return;

      // Choose a clear patch of sky on either side of the tree at the burst height.
      const margin = Math.min(width, height * 1.28) * 0.17;
      const y = mix(Math.min(0.3, (safeTop + margin) / height), 0.5, Math.random());
      const level = clamp((y * height - treeTop) / treeHeight);
      const clearance = Math.max(42 * scale, treeWidth * (helixRadius(level) + 0.03));
      const nearest = Math.max(margin, center - clearance - margin);
      const edge = mix(margin, nearest, Math.random()) / width;
      const rightChance = lastFireworkX === null ? 0.5 : lastFireworkX < 0.5 ? 0.78 : 0.22;
      const x = Math.random() < rightChance ? 1 - edge : edge;
      lastFireworkX = x;
      fireworks?.spark(x, y, motionTime, palette.sky);
      fireworkCountdown = fireworkInterval();
    }

    function updateTheme(now) {
      if (!colorTransition) return;
      const progress = clamp((now - colorTransition.start) / themeDuration);
      if (progress >= 1 || paused || reducedMotion) {
        palette = palettes[theme];
        lights = glowAtlases.get(theme);
        colorTransition = null;
      } else {
        palette = blendPalette(colorTransition.from, palettes[theme], ease(progress));
        transitionLights = makeLights(palette, transitionLights);
        lights = transitionLights;
      }
      updateStageGlow();
    }

    function render(now) {
      const frameTime = paused ? pausedAt : now;
      const frameInterval = Math.max(0, (frameTime - lastTime) / 1000);
      const delta = Math.min(0.10, frameInterval);
      const elapsed = (frameTime - shotStart) / 1000;
      const gatherElapsed = (frameTime - gatherStart) / 1000;
      lastTime = frameTime;
      updateTheme(now);

      if (reducedMotion) {
        angle = introEnergy = burstEnergy = 0;
        orbitAmount = orbitEnabled ? 1 : 0;
        sweepAmount = glowEnabled ? 1 : 0;
        sweepLevel = 0.68;
        floorLight = 1;
      } else {
        renderQuality = mix(renderQuality, qualityTarget, 1 - Math.exp(-delta * 7));
        motionTime += delta;
        skyTime += frameInterval;
        updateAutoFireworks(frameInterval);
        tracePointer(delta);
        const orbitActive = orbitEnabled && !ambientSuspended;
        const glowActive = glowEnabled && !ambientSuspended;
        rotationSpeed = mix(rotationSpeed, orbitActive ? 0.25 : 0, 1 - Math.exp(-delta * 2.5));
        angle = (angle + rotationSpeed * delta + TAU + Math.PI) % TAU - Math.PI;
        orbitAmount = mix(orbitAmount, orbitActive ? 1 : 0, 1 - Math.exp(-delta * 4.0));
        if (orbitActive || orbitAmount > 0.008) orbitTime += delta;
        sweepAmount = mix(sweepAmount, glowActive ? 1 : 0, 1 - Math.exp(-delta * 7.2));
        if (glowActive || sweepAmount > 0.003) sweepTime += delta;
        sweepLevel = 1.10 - (sweepTime % 3.15) * 0.42;
        introEnergy = gatherElapsed >= shotEnds.gather ? 0 : shot === "gather" ? 1 :
          gatherRelease * (1 - ease(clamp(elapsed / 0.55)));
        const explosion = shot === "burst" ? easeOut(clamp(elapsed / 0.72)) *
          (1 - ease(clamp((elapsed - burstFallStart) / burstFallDuration))) : 0;
        burstEnergy = Math.max(explosion, burstCarry * (1 - ease(clamp(elapsed / 0.55))));
        const entranceLight = ease(clamp((gatherElapsed - 0.50) / 1.8));
        floorLight = 1 - (1 - entranceLight) * introEnergy * 0.60 - burstEnergy * 0.35;
      }

      const sceneTime = reducedMotion ? 0 : motionTime;
      flythrough = flightCamera(elapsed);
      const cameraAngle = angle + Math.sin(sceneTime * 0.34) * 0.063 + (flythrough?.yaw ?? 0);
      viewCos = Math.cos(cameraAngle);
      viewSin = Math.sin(cameraAngle);

      const celebrating = shot === "celebration";
      const showTime = celebrating ? reducedMotion ? 7.25 : elapsed : -1;
      const showFireworks = showTime >= 4.48 && showTime < shotEnds.celebration;
      const rise = celebrating && !reducedMotion && showTime < 4.1 ? showTime : -1;
      const orbitStrength = orbitAmount * 0.88;
      if (!reducedMotion) {
        butterflyFade = clamp(butterflyFade + delta * (ambientSuspended ? -4.5 : 2));
        if (butterflyEnabled && !ambientSuspended) butterflyClock += delta;
      }
      const butterflyTime = reducedMotion ? 1.2 : butterflyClock;
      visitAge = butterflyEnabled && !ambientSuspended && !reducedMotion
        ? butterflyTime % butterflyLapSeconds - perchArrival : -Infinity;
      travelingLevel = lightLevel(visitAge);
      travelingWeight = ease(clamp((visitAge - lightDeparture) / 0.24)) * ease(clamp((splashAt - visitAge) / dropSeconds));
      const butterflyEntrance = reducedMotion || paused ? 1 : ease(clamp((sceneTime - butterflyShownAt) / 0.72));
      const fireworksEmphasis = ease(clamp((showTime - 3.8) / 2.4)) * (1 - ease(clamp((showTime - 11.7) / 2.6)));
      const butterflyStrength = butterflyEntrance * ease(butterflyFade);
      const butterfly = updateButterfly(butterflyTime, butterflyStrength);
      if (butterfly && !reducedMotion) wingPhase += delta * TAU * mix(5.1, 1.04, butterfly.hover);
      const treeCoverage = (1 - burstEnergy) * (1 - introEnergy * (1 - ease(clamp((gatherElapsed - 1.2) / 1.8))));

      drawBackdrop(sceneTime);
      sky?.draw(skyTime, width, height, scale, palette.sky, reducedMotion);
      if (showFireworks) fireworks?.drawBackground(showTime, width, height, scale, palette.sky);
      drawFloor(sceneTime);
      snowfall?.draw(reducedMotion ? 0 : delta, width, height, scale, snowEnabled, reducedMotion);
      // Pin the tree to the waterline while making room for the greeting.
      if (fireworksEmphasis > 0) {
        const zoom = 1 - fireworksEmphasis * (width < 700 ? 0.29 : 0.24);
        context.save();
        context.translate(center, floorY);
        context.scale(zoom, zoom);
        context.translate(-center, -floorY);
      }
      drawButterflyTrail(butterflyTime, false, butterflyStrength, treeCoverage, rise);
      if (butterfly && butterfly.depth < 0) drawButterfly(butterflyTime, butterfly, treeCoverage, rise);
      drawOrbit(orbitTime, orbitStrength, false);
      drawRibbon(boughs, sceneTime, gatherElapsed, true, rise);
      drawRibbon(interior, sceneTime, gatherElapsed, true, rise);
      drawRibbon(looseDust, sceneTime, gatherElapsed, true, rise);
      drawRibbon(branches, sceneTime, gatherElapsed, true, rise);
      drawRibbon(crown, sceneTime, gatherElapsed, true, rise);
      drawRibbon(ribbon, sceneTime, gatherElapsed, false, rise);
      drawOrbit(orbitTime, orbitStrength, true);
      const visibility = 1 - (1 - ease(clamp((gatherElapsed - (firstEntrance ? 0 : 0.82)) / 1.20))) * introEnergy;
      drawGarland(sceneTime, visibility * (1 - burstEnergy) ** 3, rise);
      drawOrnaments(sceneTime, visibility * (1 - burstEnergy * 0.56), rise);
      drawTravelingLight();
      drawButterflyTrail(butterflyTime, true, butterflyStrength, treeCoverage, rise);
      animateTopper(sceneTime, elapsed, showTime);
      if (butterfly && butterfly.depth >= 0) drawButterfly(butterflyTime, butterfly, treeCoverage, rise);
      if (fireworksEmphasis > 0) context.restore();
      drawLake(sceneTime);
      drawGoldenRipple(visitAge - splashAt);
      if (!reducedMotion) {
        fireworks?.drawSparks(sceneTime, width, height, scale);
        drawStardust(sceneTime);
        snowfall?.drawForeground(width, height, scale);
      }
      if (showFireworks) fireworks?.drawMessage(showTime, width, height, scale, palette.sky, safeTop);

      context.globalAlpha = 1;
      context.globalCompositeOperation = "source-over";
      const shotFinished = reducedMotion || elapsed >= shotEnds[shot];
      if (shotFinished && !reducedMotion) shot = null;
      if (onShotComplete && shotFinished) {
        const complete = onShotComplete;
        onShotComplete = null;
        complete();
      }
    }

    function updateStageGlow() {
      const glowRadius = Math.min(treeHeight * 0.70, width * 0.59);
      const [centerColor, edgeColor] = palette.background;
      stageGlow = context.createRadialGradient(center, height * 0.56, 0, center, height * 0.56, glowRadius);
      stageGlow.addColorStop(0, `rgba(${centerColor},.55)`);
      stageGlow.addColorStop(0.45, `rgba(${edgeColor},.58)`);
      stageGlow.addColorStop(1, "rgba(0,0,0,0)");
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      safeTop = Number.parseFloat(window.getComputedStyle?.(canvas)?.getPropertyValue("--scene-safe-top")) || 0;
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(canvasPixelBudget / (width * height)));
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

      center = width / 2;
      starY = Math.max(safeTop + 42, height * (width < 660 && height > 575 ? 0.187 : 0.127));
      const endY = height * 0.718;
      treeHeight = Math.max(64, endY - starY);
      scale = clamp(treeHeight / 540, 0.48, 1.45);
      treeTop = starY + 23 * scale;
      treeHeight -= 23 * scale;
      treeWidth = Math.min(treeHeight * 0.97, width * 0.91);
      butterflyCrossWidth = clamp((width - 48) / (treeWidth * 1.11), 0.52, 1);
      floorY = endY + treeHeight * 0.066;
      mirror.width = Math.max(1, Math.round(treeWidth * 0.47));
      mirror.height = Math.max(1, Math.round((height - floorY) * 0.64));
      detail = Math.min(width < 560 ? 0.64 : 1, clamp(treeHeight / 400, 0.44, 1));
      pointerTraced = false;
      for (const mote of stardust) mote.born = -Infinity;

      updateStageGlow();
      scheduleFrame(true);
    }

    window.addEventListener("resize", resize);
    document.addEventListener("fullscreenchange", resize);
    document.addEventListener("webkitfullscreenchange", resize);
    resize();

    return {
      spark(x, y) {
        if (paused || reducedMotion || ambientSuspended) return;
        fireworks?.spark(clamp(x), clamp(y), motionTime, palette.sky);
      },
      stop() {
        shot = null;
        onShotComplete = null;
        gatherRelease = burstCarry = 0;
        scheduleFrame(true);
      },
      play(nextShot, onComplete = null) {
        const now = paused ? pausedAt : performance.now();
        if (nextShot === "gather") {
          firstEntrance = !entranceStarted;
          entranceStarted = true;
          gatherStart = now;
        }
        gatherRelease = introEnergy;
        burstCarry = burstEnergy;
        shot = nextShot;
        shotStart = now;
        onShotComplete = onComplete;
        scheduleFrame(true);
      },
      setEffect(effect, enabled) {
        if (effect === "orbit") orbitEnabled = enabled;
        if (effect === "glow") {
          if (enabled && !glowEnabled && sweepAmount < 0.003) sweepTime = 0;
          glowEnabled = enabled;
        }
        if (effect === "snow") snowEnabled = enabled;
        if (effect === "fireworks") fireworkCountdown = enabled ? fireworkInterval() : null;
        if (reducedMotion) scheduleFrame(true);
        if (effect === "fairy" && butterflyEnabled !== enabled) {
          butterflyEnabled = enabled;
          clearButterflyTrail();
          if (enabled) {
            butterflyClock = 1.3;
            butterflyShownAt = motionTime;
          }
          scheduleFrame(true);
        }
      },
      setAmbientSuspended(suspended) {
        if (ambientSuspended === suspended) return;
        ambientSuspended = suspended;
        if (suspended) rotationSpeed = orbitAmount = sweepAmount = 0;
        // Let the butterfly approach the star again after an interrupted visit.
        if (!suspended && butterflyFade === 0 && butterflyClock % butterflyLapSeconds < perchArrival + splashAt + 2.8) {
          butterflyClock = 1.3;
          clearButterflyTrail();
        }
        if (!reducedMotion && !paused) scheduleFrame();
      },
      setTheme(nextTheme) {
        if (nextTheme === theme || !Object.hasOwn(palettes, nextTheme)) return;
        theme = nextTheme;
        if (!glowAtlases.has(theme)) glowAtlases.set(theme, makeLights(palettes[theme]));
        // Restore stored colors on first paint. Later changes start at the currently visible hue.
        colorTransition = { from: palette, start: entranceStarted ? performance.now() : -Infinity };
        updateTheme(performance.now());
        scheduleFrame(true);
      },
      setPointer(x, y, active) {
        pointerActive = active && !reducedMotion && !paused;
        pointerX = pointerActive ? clamp(x, -1, 1) : 0;
        pointerY = pointerActive ? clamp(y, -1, 1) : 0;
        if (!pointerActive) pointerTraced = false;
      },
      setPaused(value) {
        if (value === paused) return;
        paused = value;
        if (paused) {
          pausedAt = lastTime;
          pointerActive = pointerTraced = false;
          pointerX = pointerY = 0;
          if (frameRequest) redrawPending = true;
          return;
        }
        const now = performance.now();
        const pausedDuration = now - pausedAt;
        gatherStart += pausedDuration;
        shotStart += pausedDuration;
        lastTime = now;
        resetFramePacing();
        scheduleFrame(true);
      },
      setReducedMotion(value) {
        reducedMotion = value;
        if (!reducedMotion && !onShotComplete) shot = null;
        if (reducedMotion) {
          clearButterflyTrail();
          for (const mote of stardust) mote.born = -Infinity;
          pointerActive = pointerTraced = false;
          pointerX = pointerY = 0;
          for (const layer of [boughs, interior, looseDust, branches, crown, ribbon]) {
            for (const particle of layer) particle.offsetX = particle.offsetY = 0;
          }
        }
        lastTime = paused ? pausedAt : performance.now();
        resetFramePacing();
        scheduleFrame(true);
      },
    };
  };
})();
