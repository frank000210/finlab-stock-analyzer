// 高解析程序化 Canvas 紋理工廠（真實還原力行分館磁磚、水磨石、書脊、四季壁畫與招牌）
import * as THREE from '../vendor/three.module.min.js';

const cache = new Map();

function makeCanvas(w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function getWhiteTileTexture(repeatX = 6, repeatY = 6) {
  const key = `whiteTile_${repeatX}_${repeatY}`;
  if (cache.has(key)) return cache.get(key);
  const tex = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e5e3dc';
    ctx.fillRect(0, 0, w, h);
    const step = 16;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const shade = 232 + Math.floor(((x * 7 + y * 13) % 15) - 7);
        ctx.fillStyle = `rgb(${shade},${shade - 1},${shade - 5})`;
        ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
      }
    }
    ctx.strokeStyle = 'rgba(130,128,120,0.42)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= w; i += step) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  cache.set(key, tex);
  return tex;
}

export function getTerrazzoTexture(repeatX = 10, repeatY = 8) {
  const key = `terrazzo_${repeatX}_${repeatY}`;
  if (cache.has(key)) return cache.get(key);
  const tex = makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#dcdad2';
    ctx.fillRect(0, 0, w, h);
    // Subtle tile grid
    ctx.strokeStyle = 'rgba(145,142,134,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= w; i += 128) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
    // Granite / terrazzo speckles
    const colors = ['#c4c1b8', '#b0ada4', '#eceae2', '#9c9a92', '#cfc9bc'];
    let seed = 42;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < 4500; i++) {
      ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
      const x = rand() * w;
      const y = rand() * h;
      const r = 0.8 + rand() * 2.2;
      ctx.fillRect(x, y, r, r);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  cache.set(key, tex);
  return tex;
}

export function getWoodTexture(tone = 'warm') {
  const key = `wood_${tone}`;
  if (cache.has(key)) return cache.get(key);
  const palettes = {
    warm: ['#c69156', '#b88246', '#d3a268', '#9e6b35'],
    walnut: ['#734828', '#5f3a1e', '#845532', '#4c2d16'],
    light: ['#dec196', '#d2b285', '#e7cea7', '#be9b6b'],
  };
  const pal = palettes[tone] || palettes.warm;
  const tex = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = pal[0];
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      const n = Math.sin(y * 0.14) * 0.5 + Math.cos(y * 0.05) * 0.5;
      ctx.fillStyle = n > 0.2 ? pal[2] : n < -0.2 ? pal[1] : pal[0];
      ctx.globalAlpha = 0.35;
      ctx.fillRect(0, y, w, 2);
    }
    ctx.globalAlpha = 0.18;
    ctx.strokeStyle = pal[3];
    for (let i = 0; i < 24; i++) {
      ctx.beginPath();
      const yy = (i / 24) * h;
      ctx.moveTo(0, yy);
      ctx.bezierCurveTo(w * 0.33, yy + Math.sin(i) * 5, w * 0.66, yy - Math.cos(i) * 5, w, yy);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  cache.set(key, tex);
  return tex;
}

export function getBookRowTexture(style = 'general') {
  const key = `books_${style}`;
  if (cache.has(key)) return cache.get(key);
  const palettes = {
    general: ['#2b4c7e', '#8b3a3a', '#3a6b5c', '#c9933b', '#4d5d73', '#d8d2c5', '#6b4975', '#b5633f', '#263849', '#e2dac9'],
    children: ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#8b5cf6', '#f97316', '#06b6d4', '#facc15', '#ffffff'],
    taiwan: ['#2f5d50', '#7c4d34', '#394867', '#b88b4a', '#8c3b3b', '#e6dfd3', '#4f6d7a', '#a26769', '#586f6b', '#d9c5b2'],
  };
  const pal = palettes[style] || palettes.general;
  const tex = makeCanvas(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#24292e';
    ctx.fillRect(0, 0, w, h);
    let x = 2;
    let seed = style.length * 131 + 17;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    while (x < w - 4) {
      if (rand() < 0.08) { x += 8 + rand() * 14; continue; } // small gap
      const bw = 7 + Math.floor(rand() * 13);
      const bh = 80 + Math.floor(rand() * 42);
      const col = pal[Math.floor(rand() * pal.length)];
      ctx.fillStyle = col;
      ctx.fillRect(x, h - bh, bw - 1, bh);
      // spine highlight + library call number label near bottom
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x + 1, h - bh + 2, 2, bh - 4);
      ctx.fillStyle = '#f8f7f2';
      ctx.fillRect(x + 1, h - 22, bw - 3, 12);
      ctx.fillStyle = '#475569';
      ctx.fillRect(x + 2, h - 18, bw - 5, 2);
      ctx.fillRect(x + 2, h - 14, bw - 6, 2);
      // title stripe
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(x + 2, h - bh + 12, bw - 5, Math.min(28, bh * 0.3));
      x += bw;
    }
  });
  cache.set(key, tex);
  return tex;
}

export function getFacadeSignTexture() {
  if (cache.has('facadeSign')) return cache.get('facadeSign');
  const tex = makeCanvas(1024, 128, (ctx, w, h) => {
    ctx.fillStyle = '#e7e5de';
    ctx.fillRect(0, 0, w, h);
    // Subtle tile lines
    ctx.strokeStyle = 'rgba(130,128,120,0.28)';
    for (let x = 0; x < w; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    // Taipei Library open-book emblem
    ctx.save();
    ctx.translate(105, 64);
    ctx.strokeStyle = '#3b3730';
    ctx.lineWidth = 6;
    ctx.strokeRect(-26, -24, 52, 48);
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(0, 24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-18, -10); ctx.lineTo(-6, -10); ctx.moveTo(6, -10); ctx.lineTo(18, -10); ctx.stroke();
    ctx.restore();
    // Classic bronze embossed lettering
    ctx.font = 'bold 54px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillText('台 北 市 立 圖 書 館 力 行 分 館', w * 0.54 + 3, h * 0.52 + 3);
    ctx.fillStyle = '#3d372e';
    ctx.fillText('台 北 市 立 圖 書 館 力 行 分 館', w * 0.54, h * 0.52);
  });
  cache.set('facadeSign', tex);
  return tex;
}

export function getHangingSignTexture(title, subtitle, bg = '#14171c', fg = '#f8fafc') {
  const key = `sign_${title}_${bg}`;
  if (cache.has(key)) return cache.get(key);
  const tex = makeCanvas(768, 192, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = bg === '#14171c' ? 'rgba(255,255,255,0.22)' : 'rgba(30,41,59,0.2)';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 54px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    ctx.fillText(title, w / 2, subtitle ? h * 0.40 : h * 0.5);
    if (subtitle) {
      ctx.font = '600 28px "Inter", "Segoe UI", sans-serif';
      ctx.globalAlpha = 0.88;
      ctx.fillText(subtitle, w / 2, h * 0.74);
    }
  });
  cache.set(key, tex);
  return tex;
}

export function getFourSeasonsMuralTexture() {
  if (cache.has('seasonsMural')) return cache.get('seasonsMural');
  const tex = makeCanvas(1024, 384, (ctx, w, h) => {
    const pw = w / 4;
    // Spring (Lush green forest trail)
    const g1 = ctx.createLinearGradient(0, 0, 0, h);
    g1.addColorStop(0, '#1e4620'); g1.addColorStop(0.5, '#3b8c3e'); g1.addColorStop(1, '#265c29');
    ctx.fillStyle = g1; ctx.fillRect(0, 0, pw, h);
    ctx.fillStyle = '#a7f3d0';
    for (let i = 0; i < 6; i++) ctx.fillRect(30 + i * 26, h - 24 - i * 26, 80, 12);

    // Summer (Turquoise ocean & beach)
    const g2 = ctx.createLinearGradient(0, 0, 0, h);
    g2.addColorStop(0, '#38bdf8'); g2.addColorStop(0.45, '#06b6d4'); g2.addColorStop(0.75, '#7dd3fc'); g2.addColorStop(1, '#f3e5c3');
    ctx.fillStyle = g2; ctx.fillRect(pw, 0, pw, h);

    // Autumn (Maple leaves against blue sky)
    const g3 = ctx.createLinearGradient(0, 0, 0, h);
    g3.addColorStop(0, '#60a5fa'); g3.addColorStop(0.6, '#bae6fd'); g3.addColorStop(1, '#7c2d12');
    ctx.fillStyle = g3; ctx.fillRect(pw * 2, 0, pw, h);
    const mapleColors = ['#ea580c', '#dc2626', '#f59e0b', '#c2410c'];
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = mapleColors[i % 4];
      ctx.beginPath();
      ctx.arc(pw * 2 + ((i * 53) % pw), (i * 37) % h, 6 + (i % 7), 0, Math.PI * 2);
      ctx.fill();
    }

    // Winter (Snowy pines)
    const g4 = ctx.createLinearGradient(0, 0, 0, h);
    g4.addColorStop(0, '#94a3b8'); g4.addColorStop(0.45, '#e2e8f0'); g4.addColorStop(1, '#f8fafc');
    ctx.fillStyle = g4; ctx.fillRect(pw * 3, 0, pw, h);
    ctx.fillStyle = '#334155';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      const tx = pw * 3 + 30 + i * 48;
      ctx.moveTo(tx, h * 0.25); ctx.lineTo(tx - 24, h * 0.72); ctx.lineTo(tx + 24, h * 0.72); ctx.closePath(); ctx.fill();
    }

    // Vertical poetic calligraphy labels like photo_01
    const labels = ['春 意 盎 然', '夏 日 碧 海', '秋 楓 似 火', '冬 雪 皚 皚'];
    ctx.font = 'bold 34px "Noto Serif TC", "DFKai-SB", serif';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.textAlign = 'center';
    labels.forEach((txt, idx) => {
      const cx = pw * idx + pw * 0.5;
      txt.split(' ').forEach((ch, ci) => {
        ctx.fillText(ch, cx, 78 + ci * 46);
      });
    });
  });
  cache.set('seasonsMural', tex);
  return tex;
}

export function getShelfNumberCardTexture(code) {
  const key = `shelfNum_${code}`;
  if (cache.has(key)) return cache.get(key);
  const tex = makeCanvas(160, 220, (ctx, w, h) => {
    ctx.fillStyle = '#f5f3ec';
    ctx.fillRect(0, 0, w, h);
    // Top number badge
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(102, 8, 50, 38);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(code), 127, 36);
    // Classification notice card
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.fillRect(14, 62, 132, 134);
    ctx.strokeRect(14, 62, 132, 134);
    ctx.fillStyle = '#1e3a5f';
    ctx.fillRect(14, 62, 132, 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('中文圖書分類', 80, 80);
    // Color blocks like real TPML sign
    const cols = ['#facc15', '#34d399', '#60a5fa', '#f87171'];
    cols.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(24 + i * 28, 152, 24, 28);
    });
  });
  cache.set(key, tex);
  return tex;
}

export function getClockTexture() {
  if (cache.has('clock')) return cache.get('clock');
  const tex = makeCanvas(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.beginPath(); ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fillStyle = '#b91c1c'; ctx.fill();
    ctx.beginPath(); ctx.arc(64, 64, 51, 0, Math.PI * 2);
    ctx.fillStyle = '#faf8f2'; ctx.fill();
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(a) * 40, 64 + Math.sin(a) * 40);
      ctx.lineTo(64 + Math.cos(a) * 47, 64 + Math.sin(a) * 47);
      ctx.stroke();
    }
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(64, 32); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(90, 64); ctx.stroke();
  });
  cache.set('clock', tex);
  return tex;
}

export function getCeilingGridTexture() {
  if (cache.has('ceiling')) return cache.get('ceiling');
  const tex = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#eceee9';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#c9cdc5';
    ctx.lineWidth = 2;
    for (let i = 0; i <= w; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
    // Recessed fluorescent grille light panel
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(68, 68, 120, 56);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    for (let x = 80; x < 188; x += 16) {
      ctx.beginPath(); ctx.moveTo(x, 68); ctx.lineTo(x, 124); ctx.stroke();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  cache.set(keyOrDefault('ceiling'), tex);
  return tex;
}

function keyOrDefault(k) { return k; }

export function getRiverTexture() {
  if (cache.has('river')) return cache.get('river');
  const tex = makeCanvas(512, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#2a6f87'); g.addColorStop(0.5, '#35849c'); g.addColorStop(1, '#235e73');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(205, 240, 255, 0.22)';
    ctx.lineWidth = 2;
    for (let y = 8; y < h; y += 16) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 32) {
        const yy = y + Math.sin((x + y) * 0.04) * 3;
        if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  cache.set('river', tex);
  return tex;
}
