#!/usr/bin/env node
// Capture real 16:9 live previews of all portal destinations into deploy/portal/previews/*.webp
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('F:\\github\\finlab-stock-analyzer\\e2e\\node_modules\\playwright');
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const WORKTREE_ROOT = path.resolve(__dirname, '../..');
const OUT_DIR = path.join(WORKTREE_ROOT, 'deploy/portal/previews');
const TMP_DIR = process.env.PREVIEW_TMP_DIR
  || 'C:\\Users\\frank\\.gemini\\antigravity\\brain\\c09b7f3e-7f27-4f6c-92f4-39da8f04218a\\scratch\\raw_previews';
const FFMPEG = process.env.FFMPEG_BIN
  || 'C:\\Users\\frank\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.0.1-full_build\\bin\\ffmpeg.exe';

const BASE_HOST = process.env.BASE_HOST || '43-133-44-216.sslip.io';

const TARGETS = [
  { slug: 'finlab', url: `https://finlab.${BASE_HOST}/`, waitMs: 3500 },
  { slug: 'finlab-admin', url: `https://finlab.${BASE_HOST}/admin`, waitMs: 1800 },
  { slug: 'portfolio', url: `https://${BASE_HOST}/portfolio/`, waitMs: 3200 },
  { slug: 'telco-refactor', url: `https://${BASE_HOST}/telco-refactor/`, waitMs: 1800 },
  { slug: 'ai-agents', url: `https://${BASE_HOST}/ai-agents/`, waitMs: 1800 },
  { slug: 'learn', url: `https://finlab.${BASE_HOST}/learn`, waitMs: 2500 },
  { slug: 'build-guide', url: `https://finlab.${BASE_HOST}/build-guide`, waitMs: 2500 },
  {
    slug: 'share',
    url: `https://${BASE_HOST}/share/`,
    waitMs: 1500,
    beforeShot: async (page) => {
      await page.evaluate(async () => {
        for (const img of document.querySelectorAll('img')) {
          img.loading = 'eager';
          if (!img.complete) {
            await new Promise((res) => { img.onload = res; img.onerror = res; setTimeout(res, 4000); });
          }
        }
      });
    },
  },
  {
    slug: 'morning-revival',
    url: `https://${BASE_HOST}/morning-revival/`,
    waitFor: '#content h2.week-title',
    waitMs: 2500,
  },
  { slug: 'kb', url: `https://kb.${BASE_HOST}/`, waitMs: 2500 },
  { slug: 'dashboard', url: `https://dashboard.${BASE_HOST}/`, waitMs: 4500 },
  {
    slug: 'sprint',
    url: `https://dashboard.${BASE_HOST}/sprint`,
    waitFor: '.sp-standup-table tbody tr',
    waitMs: 1200,
  },
  { slug: 'food', url: `https://food.${BASE_HOST}/`, waitMs: 2200 },
  { slug: 'food-admin', url: `https://food-admin.${BASE_HOST}/admin/`, waitMs: 2200 },
];

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });

  const filterSlug = process.argv[2] || '';
  const list = filterSlug ? TARGETS.filter((t) => t.slug === filterSlug) : TARGETS;
  if (!list.length) throw new Error(`Unknown slug: ${filterSlug}`);

  const browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
  });

  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    for (const item of list) {
      const page = await ctx.newPage();
      console.log(`Capturing ${item.slug} <- ${item.url}`);
      await page.goto(item.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      if (item.waitFor) {
        await page.waitForSelector(item.waitFor, { timeout: 15000 }).catch(() => {});
      }
      if (item.beforeShot) {
        await item.beforeShot(page).catch(() => {});
      }
      await page.waitForTimeout(item.waitMs || 2000);
      const rawPng = path.join(TMP_DIR, `${item.slug}.png`);
      const outWebp = path.join(OUT_DIR, `${item.slug}.webp`);
      await page.screenshot({ path: rawPng, fullPage: false });
      await page.close();

      execFileSync(FFMPEG, [
        '-y', '-i', rawPng,
        '-vf', 'scale=800:450:force_original_aspect_ratio=increase,crop=800:450',
        '-c:v', 'libwebp', '-quality', '82',
        outWebp,
      ], { stdio: 'ignore' });

      const sz = fs.statSync(outWebp).size;
      console.log(`  -> ${path.relative(WORKTREE_ROOT, outWebp)} (${Math.round(sz / 1024)} KB)`);
    }
    await ctx.close();
  } finally {
    await browser.close();
  }
})();
