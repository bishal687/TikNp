import * as THREE from 'three';

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createChiyaFrothTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
  grad.addColorStop(0, '#E8A86C');
  grad.addColorStop(0.5, '#C97B3E');
  grad.addColorStop(0.85, '#9F5824');
  grad.addColorStop(1, '#753D14');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Milk froth swirl
  ctx.strokeStyle = 'rgba(255, 240, 220, 0.42)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 2.5; a += 0.15) {
      const r = 10 + a * 12;
      const x = 128 + Math.cos(a + i * 2.1) * r;
      const y = 128 + Math.sin(a + i * 2.1) * r;
      if (a === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Cardamom / masala spice specks
  for (let i = 0; i < 45; i++) {
    const angle = i * 2.4;
    const rad = ((i * 37) % 95) + 8;
    ctx.fillStyle = i % 3 === 0 ? '#3E1C06' : '#5E2E0E';
    ctx.beginPath();
    ctx.arc(128 + Math.cos(angle) * rad, 128 + Math.sin(angle) * rad, (i % 3) + 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBambooWeaveTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  ctx.fillStyle = '#C89B54';
  ctx.fillRect(0, 0, 256, 256);

  const step = 16;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const odd = ((x / step + y / step) % 2) === 0;
      ctx.fillStyle = odd ? '#DFB66E' : '#A87C38';
      ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
      ctx.fillStyle = 'rgba(72, 42, 10, 0.25)';
      ctx.fillRect(x, y, step, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSelRotiTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  ctx.fillStyle = '#C86D1F';
  ctx.fillRect(0, 0, 256, 256);

  // Crispy fried golden speckles & bubbles
  for (let i = 0; i < 220; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const r = (i % 5) + 1.5;
    ctx.fillStyle = i % 3 === 0 ? '#E89B3C' : i % 2 === 0 ? '#8E3E0B' : '#F4B95E';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDhakaWeaveTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  ctx.fillStyle = '#1B0C28';
  ctx.fillRect(0, 0, 256, 256);

  const cell = 32;
  const palette = ['#F23868', '#FFD166', '#25F4EE', '#FFFFFF', '#E11D48'];
  for (let y = 0; y < 256; y += cell) {
    for (let x = 0; x < 256; x += cell) {
      const idx = (x / cell + y / cell) % palette.length;
      const cx = x + cell / 2;
      const cy = y + cell / 2;
      // Outer diamond
      ctx.fillStyle = palette[idx];
      ctx.beginPath();
      ctx.moveTo(cx, y + 2);
      ctx.lineTo(x + cell - 2, cy);
      ctx.lineTo(cx, y + cell - 2);
      ctx.lineTo(x + 2, cy);
      ctx.closePath();
      ctx.fill();

      // Inner diamond
      ctx.fillStyle = palette[(idx + 2) % palette.length];
      ctx.beginPath();
      ctx.moveTo(cx, y + 8);
      ctx.lineTo(x + cell - 8, cy);
      ctx.lineTo(cx, y + cell - 8);
      ctx.lineTo(x + 8, cy);
      ctx.closePath();
      ctx.fill();

      // Center dot
      ctx.fillStyle = '#FFD166';
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWoodGrainTexture(baseHex = '#5B2C16', streakHex = '#38180A'): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = streakHex;
  for (let i = 0; i < 42; i++) {
    ctx.lineWidth = 1.2 + (i % 3);
    ctx.beginPath();
    const y0 = (i / 42) * 256;
    ctx.moveTo(0, y0);
    for (let x = 0; x <= 256; x += 16) {
      ctx.lineTo(x, y0 + Math.sin(x * 0.04 + i) * 5);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNewariBrickTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  ctx.fillStyle = '#7A271A';
  ctx.fillRect(0, 0, 256, 256);

  const rowH = 16;
  const colW = 32;
  for (let r = 0; r < 256 / rowH; r++) {
    const offset = (r % 2) * (colW / 2);
    for (let c = -1; c < 256 / colW + 1; c++) {
      const shade = (r * 7 + c * 13) % 3;
      ctx.fillStyle = shade === 0 ? '#9E3422' : shade === 1 ? '#872B1C' : '#B1422C';
      ctx.fillRect(c * colW + offset + 1, r * rowH + 1, colW - 2, rowH - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRadialGlowTexture(innerRgba = 'rgba(255,255,255,1)', outerRgba = 'rgba(255,255,255,0)'): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128);
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.45, innerRgba.replace(/[\d.]+\)$/, '0.55)'));
  grad.addColorStop(1, outerRgba);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128);
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRadialAlphaTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128);
  const grad = ctx.createRadialGradient(64, 64, 16, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.72)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createRangoliTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512);
  const cx = 256;
  const cy = 256;

  // Deep festive base disc
  ctx.fillStyle = '#2B0816';
  ctx.fillRect(0, 0, 512, 512);

  // Outer marigold & vermilion rings
  const ringColors = ['#F59E0B', '#F23868', '#FFD166', '#25F4EE', '#A855F7'];
  const radii = [242, 212, 178, 138, 94];
  radii.forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = ringColors[idx];
    ctx.lineWidth = idx === 0 ? 12 : 8;
    ctx.stroke();
  });

  // 16 lotus / mandala petals
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? '#F23868' : '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(0, -82);
    ctx.quadraticCurveTo(28, -145, 0, -206);
    ctx.quadraticCurveTo(-28, -145, 0, -82);
    ctx.fill();

    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(0, -172, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Inner 8-point star
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? '#25F4EE' : '#FFD166';
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(18, -68);
    ctx.lineTo(0, -90);
    ctx.lineTo(-18, -68);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Center golden bindi
  const centerGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
  centerGrad.addColorStop(0, '#FFF7CC');
  centerGrad.addColorStop(0.6, '#FFD166');
  centerGrad.addColorStop(1, '#D97706');
  ctx.fillStyle = centerGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

