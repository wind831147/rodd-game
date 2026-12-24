#!/usr/bin/env node
/**
 * High-Speed SVG -> Production Icon & 46px HUD Stress-Test Sheet Renderer
 * Uses @resvg/resvg-js + sharp installed in rod-idle-3d/node_modules.
 *
 * Usage:
 *   npm --prefix rod-idle-3d run icon:render -- \
 *     --in a.svg,b.svg,c.svg \
 *     --out-dir public/icons/skills \
 *     [--sheet preview_sheet.png] \
 *     [--format jpg|webp|png] \
 *     [--quality 92] \
 *     [--size 512]
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';

const require = createRequire(
  path.resolve(process.cwd(), 'package.json'),
);
const { Resvg } = require('@resvg/resvg-js');
const sharp = require('sharp');

function parseArgs(argv) {
  const opts = {
    inFiles: [],
    outDir: null,
    sheet: null,
    format: 'jpg',
    quality: 92,
    size: 512,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--in' && argv[i + 1]) {
      opts.inFiles.push(...argv[++i].split(',').map((s) => s.trim()).filter(Boolean));
    } else if (a === '--out-dir' && argv[i + 1]) {
      opts.outDir = argv[++i];
    } else if (a === '--sheet' && argv[i + 1]) {
      opts.sheet = argv[++i];
    } else if (a === '--format' && argv[i + 1]) {
      opts.format = argv[++i].toLowerCase();
    } else if (a === '--quality' && argv[i + 1]) {
      opts.quality = Number(argv[++i]) || 92;
    } else if (a === '--size' && argv[i + 1]) {
      opts.size = Number(argv[++i]) || 512;
    }
  }
  return opts;
}

function roundedMaskSvg(size, radius) {
  return Buffer.from(
    `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="#fff"/></svg>`,
  );
}

function readyOverlaySvg(size) {
  return Buffer.from(`
    <svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
      <rect x="0.75" y="0.75" width="${size - 1.5}" height="${size - 1.5}" rx="9" ry="9" fill="none" stroke="rgba(251,191,36,0.78)" stroke-width="1.5"/>
      <rect x="${size - 24}" y="${size - 14}" width="21" height="11" rx="3" fill="rgba(9,12,18,0.85)" stroke="rgba(148,163,184,0.45)" stroke-width="0.8"/>
      <text x="${size - 13.5}" y="${size - 5.5}" font-family="Segoe UI, Arial, sans-serif" font-size="7.5" font-weight="800" fill="#e0f2fe" text-anchor="middle">Lv.5</text>
    </svg>
  `);
}

function cdOverlaySvg(size) {
  const curtainY = Math.round(size * 0.42);
  return Buffer.from(`
    <svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="${curtainY}" width="${size}" height="${size - curtainY}" fill="rgba(2,6,23,0.68)"/>
      <line x1="0" y1="${curtainY}" x2="${size}" y2="${curtainY}" stroke="rgba(226,232,240,0.72)" stroke-width="1.5"/>
      <rect x="0.75" y="0.75" width="${size - 1.5}" height="${size - 1.5}" rx="9" ry="9" fill="none" stroke="rgba(148,163,184,0.5)" stroke-width="1.5"/>
      <text x="${size / 2}" y="${size / 2 + 4.5}" font-family="Segoe UI, Arial, sans-serif" font-size="12" font-weight="900" fill="#fef08a" stroke="rgba(0,0,0,0.9)" stroke-width="2.2" paint-order="stroke" text-anchor="middle">3.2s</text>
    </svg>
  `);
}

function labelBannerSvg(width, height, title) {
  return Buffer.from(`
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <text x="${width / 2}" y="20" font-family="Segoe UI, Arial, sans-serif" font-size="14" font-weight="800" fill="#f8fafc" text-anchor="middle">${title}</text>
      <text x="${width / 2}" y="38" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" fill="#94a3b8" text-anchor="middle">256px Detail  |  46px Ready / CD</text>
    </svg>
  `);
}

async function main() {
  const t0 = performance.now();
  const opts = parseArgs(process.argv.slice(2));

  if (opts.inFiles.length === 0) {
    console.error('Error: --in <svg1,svg2,...> is required.');
    process.exit(1);
  }
  if (opts.outDir) {
    fs.mkdirSync(opts.outDir, { recursive: true });
  }

  const rendered = [];
  for (const inputPath of opts.inFiles) {
    const absIn = path.resolve(inputPath);
    const svgText = fs.readFileSync(absIn, 'utf8');
    const baseName = path.basename(absIn, path.extname(absIn));

    const resvg = new Resvg(svgText, {
      fitTo: { mode: 'width', value: opts.size },
    });
    const pngBuffer = resvg.render().asPng();

    if (opts.outDir) {
      const ext = opts.format === 'jpeg' ? 'jpg' : opts.format;
      const outPath = path.resolve(opts.outDir, `${baseName}.${ext}`);
      let pipe = sharp(pngBuffer).resize(opts.size, opts.size, { fit: 'cover' });
      if (ext === 'jpg') pipe = pipe.jpeg({ quality: opts.quality, mozjpeg: true });
      else if (ext === 'webp') pipe = pipe.webp({ quality: opts.quality });
      else pipe = pipe.png();
      await pipe.toFile(outPath);
      const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
      console.log(`EXPORT: ${outPath} (${opts.size}x${opts.size}, ${kb} KB)`);
    }

    rendered.push({ baseName, pngBuffer });
  }

  if (opts.sheet) {
    const colW = 288;
    const padX = 24;
    const padY = 24;
    const detailSize = 256;
    const hudSize = 46;
    const sheetW = padX * 2 + rendered.length * colW;
    const sheetH = padY * 2 + 46 + detailSize + 24 + hudSize + 16;

    const composites = [];
    for (let i = 0; i < rendered.length; i++) {
      const { baseName, pngBuffer } = rendered[i];
      const colLeft = padX + i * colW;
      const detailLeft = colLeft + Math.round((colW - detailSize) / 2);
      const detailTop = padY + 46;

      // Column title
      composites.push({
        input: labelBannerSvg(colW, 44, baseName),
        left: colLeft,
        top: padY,
      });

      // 256px rounded detail preview
      const detailTile = await sharp(pngBuffer)
        .resize(detailSize, detailSize)
        .composite([{ input: roundedMaskSvg(detailSize, 18), blend: 'dest-in' }])
        .png()
        .toBuffer();
      composites.push({ input: detailTile, left: detailLeft, top: detailTop });

      // 46px Ready mobile button
      const readyTile = await sharp(pngBuffer)
        .resize(hudSize, hudSize)
        .composite([
          { input: roundedMaskSvg(hudSize, 9), blend: 'dest-in' },
          { input: readyOverlaySvg(hudSize), blend: 'over' },
        ])
        .png()
        .toBuffer();

      // 46px Cooldown mobile button (grayscale + dim + curtain + 3.2s)
      const cdTile = await sharp(pngBuffer)
        .resize(hudSize, hudSize)
        .grayscale()
        .modulate({ brightness: 0.45 })
        .composite([
          { input: roundedMaskSvg(hudSize, 9), blend: 'dest-in' },
          { input: cdOverlaySvg(hudSize), blend: 'over' },
        ])
        .png()
        .toBuffer();

      const hudTop = detailTop + detailSize + 20;
      const hudPairLeft = colLeft + Math.round((colW - (hudSize * 2 + 18)) / 2);
      composites.push({ input: readyTile, left: hudPairLeft, top: hudTop });
      composites.push({ input: cdTile, left: hudPairLeft + hudSize + 18, top: hudTop });
    }

    const absSheet = path.resolve(opts.sheet);
    fs.mkdirSync(path.dirname(absSheet), { recursive: true });
    await sharp({
      create: {
        width: sheetW,
        height: sheetH,
        channels: 4,
        background: { r: 15, g: 20, b: 30, alpha: 1 },
      },
    })
      .composite(composites)
      .png()
      .toFile(absSheet);

    const kb = (fs.statSync(absSheet).size / 1024).toFixed(1);
    console.log(`SHEET:  ${absSheet} (${sheetW}x${sheetH}, ${kb} KB)`);
  }

  console.log(`DONE in ${Math.round(performance.now() - t0)} ms`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
