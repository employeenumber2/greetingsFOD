// The printed globe is drawn once at high resolution, then scaled by the layout.
(async () => {
  const sky = document.querySelector('#stars');
  let seed = 7353;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  for (let i = 0; i < 160; i++) {
    const x = random() * 700 + 10;
    const y = random() * 594 + 8;
    if (Math.hypot(x - 360, y - 305) > 355) continue;
    const star = document.createElementNS(sky.namespaceURI, 'circle');
    star.setAttribute('cx', x);
    star.setAttribute('cy', y);
    star.setAttribute('r', 0.45 + 1.6 * random() ** 5);
    sky.append(star);
  }

  const canvas = document.querySelector('#planet');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  await document.fonts.load('14px Shavian').catch(() => {});
  const radius = 247;
  ctx.scale(2, 2);
  ctx.translate(360, 305);
  ctx.rotate(-0.18);
  ctx.fillStyle = '#fcfcfa';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // Cast a glancing light across the surface. The denser hemisphere
  // uses tiny ink marks under the letters to deepen the shadow.
  function shade(x, y, z) {
    const light = -0.63 * x - 0.69 * y + 0.34 * z;
    return Math.max(0, Math.min(1, (0.94 - light) * 1.02));
  }

  const ink = '#121311';
  ctx.fillStyle = ink;
  for (let y = -radius; y < radius; y += 1.2) {
    for (let x = -radius; x < radius; x += 1.2) {
      const z = Math.sqrt(1 - (x*x + y*y) / radius**2);
      if (!z) continue;
      const value = shade(x / radius, y / radius, z);
      if (random() > 0.87 * value ** 3.7 + 0.02) continue;
      const size = 0.38 + random() * 0.8 + value * 0.68;
      ctx.fillRect(x + random() - 1, y + random() - 1, size, size);
    }
  }

  // Lay out each line along a parallel of latitude. Project the glyph
  // tangents as well as their positions, so they turn away at the limb.
  const step = 11 / radius;
  const tilt = 0.24;
  const sin = Math.sin(tilt), cos = Math.cos(tilt);
  ctx.font = '13px Shavian';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = ink;
  ctx.lineJoin = 'round';
  for (let lat = -Math.PI/2 + step/2; lat < Math.PI/2; lat += step) {
    const r = Math.cos(lat);
    const h = Math.sin(lat);
    const arc = 8.2 / (radius * r);
    for (let lon = -Math.PI + random() * arc; lon < Math.PI; lon += arc) {
      const a = Math.sin(lon), b = Math.cos(lon);
      const x = r * a, y = h * cos + r * b * sin, z = r * b * cos - h * sin;
      if (z < 0) continue;
      const value = shade(x, y, z);
      const letter = String.fromCodePoint(0x10450 + Math.floor(random() * 48));
      ctx.save();
      ctx.translate(x * radius, y * radius);
      ctx.transform(b, -a * sin, -h * a, r * cos - h * b * sin, 0, 0);
      ctx.globalAlpha = Math.min(1, 0.26 + value * 1.4 + random() * 0.4);
      ctx.fillText(letter, 0, 0, 8.1);
      ctx.lineWidth = Math.max(0.01, value * 1.9 - 0.1 + random() * 0.38);
      ctx.strokeText(letter, 0, 0, 8.1);
      ctx.restore();
    }
  }
})();
