// 台北北緯 25.0°N 真實日照採光模擬系統（完整實現 B5eadC7-D1I 節氣與時間軸日照核心）
import * as THREE from '../vendor/three.module.min.js';

const LAT_RAD = (25.0 * Math.PI) / 180;
const DECLINATIONS = {
  summer: 23.44,   // 夏至 6/21
  equinox: 0.0,    // 春分 / 秋分 3/21
  winter: -23.44,  // 冬至 12/21
};

export class TaipeiSunSystem {
  constructor(scene, indoorLights = [], windowGlowMats = []) {
    this.scene = scene;
    this.indoorLights = indoorLights;
    this.windowGlowMats = windowGlowMats;
    this.season = 'equinox';
    this.hour = 14.5; // 14:30 午後暖陽

    // Hemisphere ambient light
    this.hemi = new THREE.HemisphereLight(0xdff0ff, 0x8d8272, 0.72);
    scene.add(this.hemi);

    // Main sun directional light with soft PCF shadows
    this.sunLight = new THREE.DirectionalLight(0xfff5e4, 2.3);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 160;
    const d = 42;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // Gentle fill light so interior floors stay crisp and readable
    this.fillLight = new THREE.DirectionalLight(0xbcd8ff, 0.45);
    this.fillLight.position.set(-25, 22, -20);
    scene.add(this.fillLight);

    // Visible glowing sun disc in sky
    this.sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff3c4 })
    );
    scene.add(this.sunDisc);

    this.update(this.hour, this.season);
  }

  update(hour, season = this.season) {
    this.hour = hour;
    this.season = season;

    const decRad = ((DECLINATIONS[season] ?? 0) * Math.PI) / 180;
    const hourAngle = ((hour - 12) * 15 * Math.PI) / 180;

    // Solar altitude & azimuth formulas
    const sinAlt = Math.sin(LAT_RAD) * Math.sin(decRad) + Math.cos(LAT_RAD) * Math.cos(decRad) * Math.cos(hourAngle);
    const altRad = Math.asin(Math.max(-0.99, Math.min(0.99, sinAlt)));
    const cosAz = (Math.sin(decRad) - Math.sin(altRad) * Math.sin(LAT_RAD)) / (Math.cos(altRad) * Math.cos(LAT_RAD) + 1e-6);
    let azRad = Math.acos(Math.max(-1, Math.min(1, cosAz)));
    if (hour > 12) azRad = 2 * Math.PI - azRad;

    const dist = 75;
    const clampedAlt = Math.max(altRad, 0.04);
    const sx = dist * Math.cos(clampedAlt) * Math.sin(azRad);
    const sy = dist * Math.sin(clampedAlt);
    const sz = dist * Math.cos(clampedAlt) * Math.cos(azRad);

    this.sunLight.position.set(sx, Math.max(sy, 6), sz);
    this.sunLight.target.position.set(0, 14, 0);
    this.sunDisc.position.set(sx * 1.4, sy * 1.4, sz * 1.4);

    const altDeg = (altRad * 180) / Math.PI;
    const isNight = altDeg <= 1.5;
    const isGolden = altDeg > 1.5 && altDeg < 18;

    // Sky background, fog, sun color, and indoor warm reading lamps
    let skyHex = 0x7cb3e2;
    let mood = '晴朗日光';
    if (isNight) {
      skyHex = 0x0f1a2c;
      this.sunLight.intensity = 0.28;
      this.sunLight.color.setHex(0x8bb4e8);
      this.hemi.intensity = 0.36;
      this.hemi.color.setHex(0x3a5278);
      this.fillLight.intensity = 0.25;
      this.sunDisc.visible = false;
      mood = '溫潤夜讀';
    } else if (isGolden) {
      const t = (altDeg - 1.5) / 16.5;
      skyHex = new THREE.Color(0x2a3556).lerp(new THREE.Color(0xdf8f58), t * 0.7 + 0.3).getHex();
      this.sunLight.intensity = 0.95 + t * 1.1;
      this.sunLight.color.setHex(0xffb46b);
      this.hemi.intensity = 0.5 + t * 0.2;
      this.hemi.color.setHex(0xffd7b0);
      this.fillLight.intensity = 0.35;
      this.sunDisc.visible = true;
      mood = hour < 12 ? '清晨微光' : '黃金夕照';
    } else {
      const t = Math.min(1, (altDeg - 18) / 50);
      skyHex = new THREE.Color(0x8cbde8).lerp(new THREE.Color(0x6da6dd), t).getHex();
      this.sunLight.intensity = 2.0 + t * 0.55;
      this.sunLight.color.setHex(0xfff6e8);
      this.hemi.intensity = 0.74;
      this.hemi.color.setHex(0xdff1ff);
      this.fillLight.intensity = 0.45;
      this.sunDisc.visible = true;
      mood = hour < 11.5 ? '晨間採光' : hour < 14 ? '正午陽光' : '午後暖陽';
    }

    this.scene.background = new THREE.Color(skyHex);
    if (this.scene.fog) this.scene.fog.color.setHex(skyHex);

    // Auto-brighten warm interior reading lights at dusk/night
    const lampBoost = isNight ? 1.85 : isGolden ? 1.25 : 0.72;
    this.indoorLights.forEach((l) => {
      l.intensity = (l.userData.baseIntensity || 1.2) * lampBoost;
    });
    const winGlow = isNight ? 0.85 : isGolden ? 0.42 : 0.08;
    this.windowGlowMats.forEach((m) => {
      m.emissiveIntensity = winGlow;
    });

    return {
      altDeg: Math.max(0, altDeg).toFixed(1),
      mood,
      isNight,
      timeStr: formatHour(hour),
    };
  }
}

export function formatHour(h) {
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  const fh = mm === 60 ? hh + 1 : hh;
  const fm = mm === 60 ? 0 : mm;
  return `${String(fh).padStart(2, '0')}:${String(fm).padStart(2, '0')}`;
}
