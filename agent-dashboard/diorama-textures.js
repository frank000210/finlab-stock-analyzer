// Procedural PBR Textures & Studio RoomEnvironment for Architectural Isometric Diorama
import * as THREE from './three.module.min.js';

function drawRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function createStudioEnvMap(renderer, isLight) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(isLight ? 0xeef4fc : 0x1c2432);

  // Soft studio ceiling & side softboxes for clean architectural reflections
  const makePanel = (color, intensity, w, h, pos, rot) => {
    const mat = new THREE.MeshBasicMaterial({ color });
    mat.color.multiplyScalar(intensity);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    envScene.add(mesh);
  };
  if (isLight) {
    makePanel(0xffffff, 2.2, 24, 24, [0, 14, 0], [Math.PI / 2, 0, 0]);
    makePanel(0xfff7e8, 1.8, 16, 12, [-14, 7, 10], [0, Math.PI / 3, 0]);
    makePanel(0xdbeafe, 1.5, 16, 12, [14, 7, 8], [0, -Math.PI / 3, 0]);
    makePanel(0xf5e6d2, 0.9, 26, 26, [0, -8, 0], [-Math.PI / 2, 0, 0]);
  } else {
    makePanel(0xffe7c2, 1.3, 20, 20, [0, 14, 0], [Math.PI / 2, 0, 0]);
    makePanel(0x6fa8dc, 0.9, 14, 10, [-14, 6, 8], [0, Math.PI / 3, 0]);
    makePanel(0xffd29d, 1.0, 14, 10, [14, 6, 8], [0, -Math.PI / 3, 0]);
    makePanel(0x28303d, 0.5, 24, 24, [0, -8, 0], [-Math.PI / 2, 0, 0]);
  }

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

export function makeOakFloorTex() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#dba970';
  ctx.fillRect(0, 0, 1024, 1024);

  const plankH = 64;
  const tones = ['#dfb07a', '#d6a268', '#e3b884', '#cfa066', '#dcac74'];
  for (let row = 0; row < 1024 / plankH; row++) {
    const y = row * plankH;
    const offset = (row % 3) * 180 + ((row * 53) % 90);
    for (let x = -offset; x < 1024; x += 340) {
      const idx = Math.abs(row * 7 + Math.floor(x / 100)) % tones.length;
      ctx.fillStyle = tones[idx];
      ctx.fillRect(x, y, 340, plankH);

      // Fine oak grain lines
      ctx.strokeStyle = 'rgba(155, 108, 56, 0.11)';
      ctx.lineWidth = 1.5;
      for (let g = 0; g < 6; g++) {
        const gy = y + 7 + g * 9.5;
        ctx.beginPath();
        ctx.moveTo(x + 2, gy);
        ctx.bezierCurveTo(x + 110, gy + ((g % 2) ? 2.5 : -2.5), x + 230, gy - 2, x + 338, gy);
        ctx.stroke();
      }
      // Vertical joint seam
      ctx.strokeStyle = 'rgba(130, 90, 48, 0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + plankH);
      ctx.stroke();
    }
    // Horizontal plank seam
    ctx.strokeStyle = 'rgba(130, 90, 48, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.4, 1.4);
  return tex;
}

export function makeWindowFoliageTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#eefbe8');
  bg.addColorStop(0.55, '#dff6cc');
  bg.addColorStop(1, '#c6eca4');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Soft sunlit bokeh foliage clusters matching the reference window
  const greens = ['#7bc943', '#96db52', '#5fae32', '#b9ec79', '#ffffff', '#68ba39'];
  for (let i = 0; i < 110; i++) {
    const x = ((i * 97) % 520) - 4;
    const y = ((i * 61 + (i % 5) * 33) % 520) - 4;
    const r = 14 + (i % 5) * 9;
    ctx.fillStyle = greens[i % greens.length];
    ctx.globalAlpha = i % 6 === 4 ? 0.45 : 0.62;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.2, r * 0.78, (i * 0.5) % Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Bright sunlit glow overlay
  const sun = ctx.createRadialGradient(220, 120, 20, 220, 160, 320);
  sun.addColorStop(0, 'rgba(255,255,245,0.62)');
  sun.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeSoftShadowTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  g.addColorStop(0, 'rgba(34, 54, 92, 0.36)');
  g.addColorStop(0.55, 'rgba(34, 54, 92, 0.16)');
  g.addColorStop(1, 'rgba(34, 54, 92, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export function makeMainBoardCanvas() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 576;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas: c, tex };
}

export function paintMainBoard(board, stats) {
  const ctx = board.canvas.getContext('2d');
  const W = 1024, H = 576;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // Subtle top bar
  ctx.fillStyle = '#f1f6fd';
  ctx.fillRect(0, 0, W, 62);
  ctx.fillStyle = '#1e3a5f';
  ctx.font = '800 26px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('FRANK AGENT STUDIO · 即時戰情白板', 32, 32);

  ctx.textAlign = 'right';
  ctx.fillStyle = stats.simMode ? '#2563eb' : '#0f766e';
  ctx.font = '700 20px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.fillText(
    (stats.simMode ? '🎭 模擬移動預覽中' : '● LIVE SYNC') + '  ·  REV #' + (stats.revision || 0),
    W - 32,
    32
  );

  // 3 Clean Content Panels (inspired by the reference 3-panel display)
  const cards = [
    {
      x: 34, bg: '#eef7f4', border: '#99d5c9', title: '實作協作中',
      big: String(stats.working), sub: 'Agent 專注開發', col: '#0f766e',
      bar: Math.min(1, stats.working / Math.max(1, stats.total))
    },
    {
      x: 362, bg: '#eef4ff', border: '#a8c6fa', title: '待命／已完成',
      big: stats.idle + ' / ' + stats.done, sub: '待命準備 · 總控驗收', col: '#1d4ed8',
      bar: Math.min(1, (stats.done + stats.working) / Math.max(1, stats.total))
    },
    {
      x: 690, bg: stats.blocked > 0 ? '#fef2f2' : '#f4f7fb',
      border: stats.blocked > 0 ? '#fca5a5' : '#cbd5e1',
      title: stats.blocked > 0 ? '卡關／待核准' : 'Sprint 任務進度',
      big: stats.blocked > 0 ? String(stats.blocked) : (stats.doneTasks + '/' + stats.totalTasks),
      sub: stats.blocked > 0 ? '請點擊警示人物處理' : '已完成 / 總任務數',
      col: stats.blocked > 0 ? '#dc2626' : '#334155',
      bar: stats.totalTasks > 0 ? stats.doneTasks / stats.totalTasks : 0.75
    }
  ];

  cards.forEach((cd) => {
    drawRoundRect(ctx, cd.x, 88, 300, 386, 20);
    ctx.fillStyle = cd.bg;
    ctx.fill();
    ctx.strokeStyle = cd.border;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#475569';
    ctx.font = '700 24px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    ctx.fillText(cd.title, cd.x + 150, 146);

    ctx.fillStyle = cd.col;
    ctx.font = '900 84px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    ctx.fillText(cd.big, cd.x + 150, 260);

    ctx.fillStyle = '#475569';
    ctx.font = '700 21px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    ctx.fillText(cd.sub, cd.x + 150, 344);

    // Progress bar
    drawRoundRect(ctx, cd.x + 34, 396, 232, 22, 11);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.26)';
    ctx.fill();
    drawRoundRect(ctx, cd.x + 34, 396, Math.max(24, 232 * cd.bar), 22, 11);
    ctx.fillStyle = cd.col;
    ctx.fill();
  });

  // Bottom interactive toolbar strip (teal bar matching reference screen)
  ctx.fillStyle = '#18847a';
  ctx.fillRect(0, H - 64, W, 64);
  ctx.fillStyle = '#e6fffa';
  ctx.font = '700 22px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Sprint：' + (stats.sprintLabel || '進行中'), 32, H - 31);
  ctx.textAlign = 'right';
  ctx.fillText('成員 ' + stats.total + ' 位  ·  點擊任一 3D 人物檢視任務', W - 32, H - 31);

  board.tex.needsUpdate = true;
}

export function makeControlMonitorTex(variant) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 320);
  ctx.fillStyle = '#e8f1fc';
  ctx.fillRect(0, 0, 512, 42);
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '800 18px "Noto Sans TC", sans-serif';
  ctx.fillText(variant === 0 ? 'AGENT 狀態分佈' : 'SPRINT 交付監控', 18, 27);

  // Pie chart on right
  const cx = 365, cy = 180, r = 82;
  const slices = variant === 0
    ? [['#38bdf8', 0.42], ['#34d399', 0.34], ['#fbbf24', 0.24]]
    : [['#2563eb', 0.55], ['#10b981', 0.30], ['#f59e0b', 0.15]];
  let ang = -Math.PI / 2;
  slices.forEach(([col, frac]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, ang, ang + frac * Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ang += frac * Math.PI * 2;
  });
  ctx.beginPath();
  ctx.arc(cx, cy, 38, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  // Left horizontal bars
  const widths = variant === 0 ? [175, 140, 195, 115] : [190, 160, 130, 175];
  const barCols = ['#38bdf8', '#34d399', '#60a5fa', '#fbbf24'];
  widths.forEach((w, i) => {
    drawRoundRect(ctx, 28, 78 + i * 52, 210, 22, 11);
    ctx.fillStyle = '#f1f5f9';
    ctx.fill();
    drawRoundRect(ctx, 28, 78 + i * 52, w, 22, 11);
    ctx.fillStyle = barCols[i];
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makePillSignTex(iconText, labelText, iconCol, textCol) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 148;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 148);

  // Soft outer glow + crisp white pill
  ctx.save();
  ctx.shadowColor = 'rgba(59, 130, 246, 0.22)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  drawRoundRect(ctx, 18, 16, 476, 112, 56);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  drawRoundRect(ctx, 18, 16, 476, 112, 56);
  ctx.strokeStyle = 'rgba(147, 197, 253, 0.65)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Icon badge
  ctx.fillStyle = iconCol || '#0ea5e9';
  ctx.font = '700 46px "Segoe UI Emoji", "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(iconText, 118, 74);

  // Label text
  ctx.fillStyle = textCol || '#1e3a8a';
  ctx.font = '900 50px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(labelText, 166, 76);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
