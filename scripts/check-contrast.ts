function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const themes = {
  dark: {
    surfaces: { bg: '#0A0A0B', 'surface-1': '#101012', 'surface-2': '#151518', 'surface-3': '#1B1B1F' },
    texts: {
      'text-1': '#EDEDEF',
      'text-2': '#A8A8B0',
      'text-3': '#8A8A93',
      'critical-text': '#F78387',
      'warning-text': '#F0BC63',
      'info-text': '#85B7F8',
      'pass-text': '#63CA95',
    },
    inversePair: { fg: '#0A0A0B', bg: '#EDEDEF' },
  },
  light: {
    surfaces: { bg: '#FAFAFA', 'surface-1': '#FFFFFF', 'surface-2': '#F3F3F5', 'surface-3': '#E9E9EE' },
    texts: {
      'text-1': '#0A0A0B',
      'text-2': '#484852',
      'text-3': '#5A5A64',
      'critical-text': '#A81E25',
      'warning-text': '#7D4800',
      'info-text': '#154AA1',
      'pass-text': '#11613A',
    },
    inversePair: { fg: '#FAFAFA', bg: '#0A0A0B' },
  },
};

let failed = false;

for (const [themeName, tokens] of Object.entries(themes)) {
  console.log(`\nTheme: ${themeName}`);
  for (const [surfName, surfHex] of Object.entries(tokens.surfaces)) {
    for (const [textName, textHex] of Object.entries(tokens.texts)) {
      const ratio = contrastRatio(textHex, surfHex);
      const ok = ratio >= 4.5;
      if (!ok) failed = true;
      console.log(`  ${textName} (${textHex}) on ${surfName} (${surfHex}): ${ratio.toFixed(2)}:1 [${ok ? 'PASS' : 'FAIL'}]`);
    }
  }
  const invRatio = contrastRatio(tokens.inversePair.fg, tokens.inversePair.bg);
  const invOk = invRatio >= 4.5;
  if (!invOk) failed = true;
  console.log(`  text-inverse (${tokens.inversePair.fg}) on text-1 (${tokens.inversePair.bg}): ${invRatio.toFixed(2)}:1 [${invOk ? 'PASS' : 'FAIL'}]`);
}

if (failed) {
  console.error('\nContrast check FAILED: one or more pairs < 4.5:1');
  process.exit(1);
}
console.log('\nContrast check PASSED: all pairs >= 4.5:1');
