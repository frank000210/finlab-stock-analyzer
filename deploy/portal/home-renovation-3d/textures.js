/**
 * Procedural Canvas Textures & PBR Material Factory (Zero external assets)
 */
(function (global) {
  function makeCanvasTex(size, drawFn, repeatX = 2, repeatY = 2) {
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");
    drawFn(ctx, size);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeWoodGrainTexture(baseHex, plankAltHex, grainRgba, planks = 8) {
    return makeCanvasTex(512, (ctx, s) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, s, s);
      const ph = s / planks;
      for (let i = 0; i < planks; i++) {
        ctx.fillStyle = i % 2 === 0 ? baseHex : plankAltHex;
        ctx.fillRect(0, i * ph, s, ph);
        ctx.strokeStyle = grainRgba;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, i * ph);
        ctx.lineTo(s, i * ph);
        ctx.stroke();

        // Fine wood streaks
        for (let g = 1; g <= 5; g++) {
          ctx.lineWidth = 1;
          ctx.beginPath();
          const gy = i * ph + (ph * g) / 6;
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(s * 0.33, gy + ((i + g) % 2 ? 3 : -3), s * 0.66, gy - 2, s, gy);
          ctx.stroke();
        }
        const jx = ((i * 173) % 400) + 50;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(jx, i * ph);
        ctx.lineTo(jx, (i + 1) * ph);
        ctx.stroke();
      }
    }, 3, 3);
  }

  function makeTileTexture(bgHex, lineHex, cells) {
    return makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = "#" + bgHex.toString(16).padStart(6, "0");
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = "#" + lineHex.toString(16).padStart(6, "0");
      ctx.lineWidth = 3;
      const step = s / cells;
      for (let i = 0; i <= cells; i++) {
        ctx.beginPath(); ctx.moveTo(i * step, 0); ctx.lineTo(i * step, s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * step); ctx.lineTo(s, i * step); ctx.stroke();
      }
    }, 3, 3);
  }

  function makeFabricTexture() {
    return makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = "#EAECEF";
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = "rgba(15, 23, 42, 0.09)";
      for (let y = 0; y < s; y += 6) {
        ctx.fillRect(0, y, s, 2);
      }
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      for (let x = 0; x < s; x += 6) {
        ctx.fillRect(x, 0, 2, s);
      }
    }, 4, 4);
  }

  function makeLeatherTexture() {
    return makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = "#F1F5F9";
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 650; i++) {
        const x = (i * 73) % s;
        const y = (i * 137) % s;
        ctx.fillStyle = i % 2 === 0 ? "rgba(15, 23, 42, 0.08)" : "rgba(255, 255, 255, 0.25)";
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }, 3, 3);
  }

  function makeMarbleTexture() {
    return makeCanvasTex(512, (ctx, s) => {
      ctx.fillStyle = "#F8FAFC";
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = "rgba(100, 116, 139, 0.25)";
      for (let v = 0; v < 9; v++) {
        ctx.lineWidth = v % 3 === 0 ? 3 : 1.4;
        ctx.beginPath();
        let y = (v * 57) % s;
        ctx.moveTo(0, y);
        for (let x = 0; x <= s; x += 64) {
          y += Math.sin((x + v * 41) * 0.025) * 18;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }, 2, 2);
  }

  function makeBrushedMetalTexture() {
    return makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = "#E2E8F0";
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        ctx.fillStyle = y % 4 === 0 ? "rgba(255,255,255,0.22)" : "rgba(15,23,42,0.06)";
        ctx.fillRect(0, y, s, 1);
      }
    }, 2, 2);
  }

  function createTextureLibrary() {
    const oakFloor = makeWoodGrainTexture("#E3C9A4", "#D9BA91", "rgba(140, 100, 60, 0.18)", 8);
    const woodNeutralOak = makeWoodGrainTexture("#F4ECE1", "#E7DAC7", "rgba(120, 80, 40, 0.22)", 6);
    const woodNeutralWalnut = makeWoodGrainTexture("#D9C7B6", "#C7B09B", "rgba(65, 38, 18, 0.28)", 6);
    const tileFloor = makeTileTexture(0xE4E8EC, 0xCBD5E1, 4);
    const kitchenFloor = makeTileTexture(0xEFECE6, 0xD6D3CD, 3);
    const outdoorFloor = makeTileTexture(0xCBD2DA, 0xAEBAC6, 4);
    const fabric = makeFabricTexture();
    const leather = makeLeatherTexture();
    const marble = makeMarbleTexture();
    const metal = makeBrushedMetalTexture();

    const matCache = new Map();

    function getFurnitureMaterial(materialId, colorHex) {
      const key = `${materialId}::${colorHex}`;
      if (matCache.has(key)) return matCache.get(key);

      const color = new THREE.Color(colorHex || "#D7B384");
      let mat;

      switch (materialId) {
        case "oak":
          mat = new THREE.MeshStandardMaterial({ color, map: woodNeutralOak, roughness: 0.65, metalness: 0.04 });
          break;
        case "walnut":
          mat = new THREE.MeshStandardMaterial({ color, map: woodNeutralWalnut, roughness: 0.58, metalness: 0.05 });
          break;
        case "fabric":
          mat = new THREE.MeshStandardMaterial({ color, map: fabric, roughness: 0.90, metalness: 0.0 });
          break;
        case "leather":
          mat = new THREE.MeshStandardMaterial({ color, map: leather, roughness: 0.42, metalness: 0.08 });
          break;
        case "marble":
          mat = new THREE.MeshStandardMaterial({ color, map: marble, roughness: 0.22, metalness: 0.08 });
          break;
        case "metal":
          mat = new THREE.MeshStandardMaterial({ color, map: metal, roughness: 0.34, metalness: 0.72 });
          break;
        case "glass":
          mat = new THREE.MeshStandardMaterial({
            color,
            roughness: 0.10,
            metalness: 0.15,
            transparent: true,
            opacity: 0.45
          });
          break;
        case "matte":
        default:
          mat = new THREE.MeshStandardMaterial({ color, roughness: 0.52, metalness: 0.03 });
          break;
      }

      matCache.set(key, mat);
      return mat;
    }

    return {
      oakFloor,
      tileFloor,
      kitchenFloor,
      outdoorFloor,
      getFurnitureMaterial
    };
  }

  global.Home3DTextures = { createTextureLibrary };
})(window);
