import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');
const APP_DIR = path.join(ROOT, 'app');

const BG_COLOR = '#0A0A0B';
const FG_COLOR = '#EDEDEF';

function buildIconSvg(paddingRatio: number, size: number): Buffer {
  // 32x32 mark geometry scaled inside a square canvas with paddingRatio margin on each side
  const innerSize = size * (1 - paddingRatio * 2);
  const offset = (size - innerSize) / 2;
  const scale = innerSize / 32;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none">
  <rect width="${size}" height="${size}" fill="${BG_COLOR}" />
  <g transform="translate(${offset.toFixed(2)}, ${offset.toFixed(2)}) scale(${scale.toFixed(4)})">
    <path d="M8 5h7a11 11 0 0 1 0 22H8V5Z" stroke="${FG_COLOR}" stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter" />
    <path d="M13 16h8" stroke="${FG_COLOR}" stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter" />
  </g>
</svg>`;

  return Buffer.from(svg, 'utf8');
}

async function main() {
  fs.mkdirSync(PUBLIC_DIR, { recursive: true });

  const targets: Array<{ outPath: string; size: number; paddingRatio: number }> = [
    { outPath: path.join(APP_DIR, 'apple-icon.png'), size: 180, paddingRatio: 0.14 },
    { outPath: path.join(APP_DIR, 'icon.png'), size: 512, paddingRatio: 0.14 },
    { outPath: path.join(PUBLIC_DIR, 'icon-192.png'), size: 192, paddingRatio: 0.14 },
    { outPath: path.join(PUBLIC_DIR, 'icon-512.png'), size: 512, paddingRatio: 0.14 },
    // Maskable: mark strictly within central 80% safe zone (at least 10% padding on each edge; use 20% for crisp safety)
    { outPath: path.join(PUBLIC_DIR, 'icon-maskable-512.png'), size: 512, paddingRatio: 0.20 },
  ];

  for (const target of targets) {
    const svgBuf = buildIconSvg(target.paddingRatio, target.size);
    await sharp(svgBuf)
      .png({ compressionLevel: 9 })
      .toFile(target.outPath);
    console.log(`Generated ${path.relative(ROOT, target.outPath)} (${target.size}x${target.size})`);
  }
}

main().catch((err) => {
  console.error('Icon generation failed:', err);
  process.exit(1);
});
