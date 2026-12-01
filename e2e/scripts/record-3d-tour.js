// Record the 3D matte-clay lab auto tour as a .webm video.
// Usage: node e2e/scripts/record-3d-tour.js [baseUrl] [outDir]
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('@playwright/test');

const BASE = process.argv[2] || 'https://dashboard.43-133-44-216.sslip.io';
const OUT = path.resolve(process.argv[3] || path.join(__dirname, '../recordings'));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'] });
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: OUT, size: { width: 1280, height: 720 } },
  });
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#lab-canvas');
  await page.waitForTimeout(3000);
  await page.locator('#lab-stage-wrap').scrollIntoViewIfNeeded();
  await page.locator('#btn-lab-tour').click();
  const sec = await page.evaluate(() => window.SIMULAB_STAGE.getTourDurationSec());
  await page.waitForTimeout(Math.ceil(sec * 1000) + 1500);
  const video = page.video();
  await ctx.close();
  const file = await video.path();
  const target = path.join(OUT, 'lab3d-tour.webm');
  fs.renameSync(file, target);
  console.log(target);
  await browser.close();
})();
