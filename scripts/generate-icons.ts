import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

async function main(): Promise<void> {
  const root = process.cwd();
  const background = '#0A0A0B';
  const foreground = '#EDEDEF';
  const source = await readFile(path.join(root, 'app/icon.svg'), 'utf8');
  const mark = Buffer.from(source.replace(/<style>[\s\S]*?<\/style>/, '').replaceAll('currentColor', foreground));

  async function render(outputPath: string, size: number, markRatio: number): Promise<void> {
    const markSize = Math.round(size * markRatio);
    const left = Math.round((size - markSize) / 2);
    const top = Math.round((size - markSize) / 2);
    await sharp({
      create: { width: size, height: size, channels: 4, background },
    })
      .composite([{ input: await sharp(mark).resize(markSize, markSize).png().toBuffer(), left, top }])
      .png()
      .toFile(outputPath);
  }

  await mkdir(path.join(root, 'public'), { recursive: true });
  await render(path.join(root, 'app/icon.png'), 512, 0.92);
  await render(path.join(root, 'app/apple-icon.png'), 180, 0.68);
  await render(path.join(root, 'public/icon-192.png'), 192, 0.92);
  await render(path.join(root, 'public/icon-512.png'), 512, 0.92);
  await render(path.join(root, 'public/icon-maskable-512.png'), 512, 0.76);
  console.log('Generated app and PWA icon assets from app/icon.svg.');
}

void main();
