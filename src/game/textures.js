import * as THREE from 'three';

function createCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function configureRepeat(canvas, rx = 1, ry = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 4;
  return tex;
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createRoadTexture(world) {
  const w = 512;
  const h = 512;
  const c = createCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = seededRand(world.id.length * 917 + 13);

  ctx.fillStyle = world.roadColor;
  ctx.fillRect(0, 0, w, h);

  // Subtle earthen variation & grain
  for (let i = 0; i < 4200; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 1 + rng() * 3.5;
    const shade = rng() > 0.5 ? 'rgba(255,245,225,0.08)' : 'rgba(65,38,18,0.11)';
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, r, r * (1.2 + rng()));
  }

  // Cobble / brick patterns for Himachal & UP
  if (world.roadStyle === 'cobble') {
    for (let row = 0; row < 16; row++) {
      const offset = (row % 2) * 16;
      for (let col = -1; col < 17; col++) {
        const x = col * 32 + offset;
        const y = row * 32;
        ctx.fillStyle = rng() > 0.5 ? 'rgba(220,226,232,0.18)' : 'rgba(60,68,78,0.16)';
        ctx.fillRect(x + 2, y + 2, 28, 28);
        ctx.strokeStyle = 'rgba(40,45,52,0.22)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, 30, 30);
      }
    }
  } else if (world.roadStyle === 'brick') {
    for (let row = 0; row < 20; row++) {
      const offset = (row % 2) * 20;
      for (let col = -1; col < 14; col++) {
        const x = col * 40 + offset;
        const y = row * 25.6;
        ctx.fillStyle = rng() > 0.45 ? 'rgba(180,92,62,0.22)' : 'rgba(110,60,38,0.16)';
        ctx.fillRect(x + 2, y + 2, 36, 21);
      }
    }
  } else if (world.roadStyle === 'sandstone') {
    for (let row = 0; row < 8; row++) {
      const y = row * 64;
      ctx.strokeStyle = 'rgba(130,80,38,0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }

  // Three distinct runner lane tracks (cartwheel/foot worn paths)
  const laneCenters = [w * 0.225, w * 0.5, w * 0.775];
  laneCenters.forEach((cx) => {
    const grad = ctx.createLinearGradient(cx - 46, 0, cx + 46, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, 'rgba(255,245,220,0.16)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 46, 0, 92, h);

    // Subtle tire ruts
    ctx.fillStyle = 'rgba(55,32,14,0.14)';
    ctx.fillRect(cx - 26, 0, 8, h);
    ctx.fillRect(cx + 18, 0, 8, h);
  });

  // Lane separator dashes (subtle lime/chalk country markings)
  ctx.fillStyle = 'rgba(255,248,225,0.48)';
  const dividers = [w * 0.362, w * 0.638];
  dividers.forEach((dx) => {
    for (let y = 18; y < h; y += 64) {
      ctx.fillRect(dx - 3, y, 6, 30);
    }
  });

  // Decorative village curb edges
  ctx.fillStyle = world.roadEdgeColor;
  ctx.fillRect(0, 0, 28, h);
  ctx.fillRect(w - 28, 0, 28, h);

  // Subtle folk stripe along edge curb
  ctx.fillStyle = world.themeColor;
  for (let y = 0; y < h; y += 64) {
    ctx.fillRect(24, y, 8, 32);
    ctx.fillRect(w - 32, y, 8, 32);
  }
  ctx.fillStyle = '#fff5e0';
  for (let y = 32; y < h; y += 64) {
    ctx.fillRect(24, y, 8, 32);
    ctx.fillRect(w - 32, y, 8, 32);
  }

  return configureRepeat(c, 1, 2.2, true);
}

export function createGroundTexture(world) {
  const w = 256;
  const h = 256;
  const c = createCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = seededRand(world.id.charCodeAt(0) * 131 + 7);

  ctx.fillStyle = world.groundColor;
  ctx.fillRect(0, 0, w, h);

  if (world.ambientStyle === 'farm') {
    // Striped agricultural furrows!
    for (let y = 0; y < h; y += 16) {
      ctx.fillStyle = y % 32 === 0 ? world.groundColor : '#5e962d';
      ctx.fillRect(0, y, w, 16);
      if (rng() > 0.4) {
        ctx.fillStyle = 'rgba(242, 202, 25, 0.22)';
        ctx.fillRect(0, y + 3, w, 5);
      }
    }
  } else if (world.ambientStyle === 'desert') {
    // Wind-rippled sand dunes
    for (let y = 0; y < h; y += 22) {
      ctx.fillStyle = 'rgba(255,232,196,0.16)';
      ctx.beginPath();
      for (let x = 0; x <= w; x += 16) {
        const wy = y + Math.sin((x / w) * Math.PI * 2 + y * 0.08) * 5;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.lineTo(w, y + 10);
      ctx.lineTo(0, y + 10);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Organic speckles / tufts
  for (let i = 0; i < 1200; i++) {
    const x = rng() * w;
    const y = rng() * h;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2 + rng() * 3, 2 + rng() * 3);
  }

  return configureRepeat(c, 5, 2.5, true);
}

export function createBuildingFacadeTexture(baseColor, trimColor, style = 'haveli') {
  const w = 256;
  const h = 256;
  const c = createCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = seededRand(baseColor.charCodeAt(1) * 55 + style.length * 17);

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, w, h);

  // Subtle plaster grain
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(60,30,10,0.07)';
    ctx.fillRect(rng() * w, rng() * h, 4, 4);
  }

  // Decorative top cornice & folk band
  ctx.fillStyle = trimColor;
  ctx.fillRect(0, 0, w, 18);
  ctx.fillRect(0, h - 18, w, 18);
  ctx.fillRect(0, h * 0.48, w, 10);

  // Geometric Rajasthani / Indian triangle border motif
  ctx.fillStyle = 'rgba(130,36,24,0.32)';
  for (let x = 0; x < w; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 18);
    ctx.lineTo(x + 12, 32);
    ctx.lineTo(x + 24, 18);
    ctx.closePath();
    ctx.fill();
  }

  // Arched jharokha windows
  const cols = style === 'hut' ? 2 : 3;
  const rows = style === 'hut' ? 1 : 2;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const cx = (col + 0.5) * (w / cols);
      const cy = rows === 1 ? h * 0.52 : r === 0 ? h * 0.3 : h * 0.74;
      const ww = 38;
      const wh = 48;

      // Trim arch
      ctx.fillStyle = trimColor;
      ctx.beginPath();
      ctx.arc(cx, cy - 8, ww * 0.62, Math.PI, 0);
      ctx.lineTo(cx + ww * 0.62, cy + wh * 0.52);
      ctx.lineTo(cx - ww * 0.62, cy + wh * 0.52);
      ctx.closePath();
      ctx.fill();

      // Recessed dark window / warm glow
      ctx.fillStyle = rng() > 0.35 ? '#3b2420' : '#ffd170';
      ctx.beginPath();
      ctx.arc(cx, cy - 7, ww * 0.44, Math.PI, 0);
      ctx.lineTo(cx + ww * 0.44, cy + wh * 0.42);
      ctx.lineTo(cx - ww * 0.44, cy + wh * 0.42);
      ctx.closePath();
      ctx.fill();

      // Wood shutters / lattice bars
      ctx.strokeStyle = '#7c4324';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 22);
      ctx.lineTo(cx, cy + wh * 0.42);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStripedTexture(colorA, colorB, vertical = false) {
  const c = createCanvas(128, 128);
  const ctx = c.getContext('2d');
  const count = 8;
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    if (vertical) ctx.fillRect(i * (128 / count), 0, 128 / count, 128);
    else ctx.fillRect(0, i * (128 / count), 128, 128 / count);
  }
  return configureRepeat(c, 1, 1, true);
}

export function createStrawTexture() {
  const c = createCanvas(128, 128);
  const ctx = c.getContext('2d');
  const rng = seededRand(404);
  ctx.fillStyle = '#dfb04a';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 420; i++) {
    ctx.strokeStyle = rng() > 0.5 ? '#f5cf6e' : '#b38126';
    ctx.lineWidth = 1.5;
    const x = rng() * 128;
    const y = rng() * 128;
    const len = 10 + rng() * 20;
    const ang = (rng() - 0.5) * 0.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  return configureRepeat(c, 2, 1, true);
}

export function createSkyGradientTexture(topColor, horizonColor) {
  const c = createCanvas(32, 256);
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, topColor);
  grad.addColorStop(0.36, topColor);
  grad.addColorStop(0.55, horizonColor);
  grad.addColorStop(1.0, horizonColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSignTexture(text, bg = '#d62828', fg = '#fff7e6', border = '#ffd166') {
  const c = createCanvas(256, 96);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 86);
  ctx.fillStyle = fg;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 50);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCoinFaceTexture() {
  const c = createCanvas(128, 128);
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(48, 42, 8, 64, 64, 62);
  grad.addColorStop(0, '#fff7a8');
  grad.addColorStop(0.5, '#ffd026');
  grad.addColorStop(1, '#c97b00');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = '#9a5800';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.stroke();

  // Lotus / star emblem
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? 32 : 14;
    const x = 64 + Math.cos(a) * r;
    const y = 64 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWaterTexture(color = '#2ea8a0') {
  const c = createCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 32; i++) {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    const y = (i / 32) * 256;
    const x = (i * 47) % 256;
    ctx.fillRect(x, y, 64, 4);
  }
  return configureRepeat(c, 2, 2, true);
}

export function createRailTieTexture() {
  const c = createCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#736559';
  ctx.fillRect(0, 0, 256, 256);
  const rng = seededRand(88);
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(220,210,195,0.16)' : 'rgba(40,35,30,0.22)';
    ctx.fillRect(rng() * 256, rng() * 256, 4, 4);
  }
  // Wooden sleepers
  ctx.fillStyle = '#5c3c24';
  for (let y = 12; y < 256; y += 32) {
    ctx.fillRect(14, y, 228, 12);
    ctx.fillStyle = '#3f2817';
    ctx.fillRect(14, y + 9, 228, 3);
    ctx.fillStyle = '#5c3c24';
  }
  // Steel rails
  ctx.fillStyle = '#b9c2cc';
  ctx.fillRect(58, 0, 12, 256);
  ctx.fillRect(186, 0, 12, 256);
  ctx.fillStyle = '#6f7782';
  ctx.fillRect(70, 0, 4, 256);
  ctx.fillRect(198, 0, 4, 256);

  return configureRepeat(c, 1, 2.2, true);
}
