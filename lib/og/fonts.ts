import fs from 'fs';
import path from 'path';

export interface SatoriFontConfig {
  name: string;
  data: Buffer;
  weight: 400 | 500 | 600;
  style: 'normal';
}

let cachedFonts: SatoriFontConfig[] | null = null;

/**
 * Loads bundled TrueType fonts for Satori ImageResponse rendering with graceful fallback.
 */
export function getOgFonts(): SatoriFontConfig[] {
  if (cachedFonts) return cachedFonts;

  const fontsDir = path.join(process.cwd(), 'assets', 'fonts');
  const specs: Array<{ file: string; name: string; weight: 400 | 500 | 600 }> = [
    { file: 'Inter-Regular.ttf', name: 'Inter', weight: 400 },
    { file: 'Inter-SemiBold.ttf', name: 'Inter', weight: 600 },
    { file: 'JetBrainsMono-Medium.ttf', name: 'JetBrains Mono', weight: 500 },
  ];

  const loaded: SatoriFontConfig[] = [];
  for (const spec of specs) {
    const fullPath = path.join(fontsDir, spec.file);
    if (fs.existsSync(fullPath)) {
      loaded.push({
        name: spec.name,
        data: fs.readFileSync(fullPath),
        weight: spec.weight,
        style: 'normal',
      });
    }
  }

  cachedFonts = loaded;
  return loaded;
}
