import fs from 'fs';
import path from 'path';

const EMOJI_RE = /\p{Extended_Pictographic}/gu;
const TARGETS = ['app', 'components', 'lib', 'docs', 'README.md'];
const EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.md', '.css']);

const hits: string[] = [];

function walk(targetPath: string) {
  if (!fs.existsSync(targetPath)) return;
  const stat = fs.statSync(targetPath);
  if (stat.isDirectory()) {
    for (const entry of fs.readdirSync(targetPath)) {
      walk(path.join(targetPath, entry));
    }
    return;
  }
  if (!EXTENSIONS.has(path.extname(targetPath))) return;
  const lines = fs.readFileSync(targetPath, 'utf8').split('\n');
  lines.forEach((line, idx) => {
    const matches = line.match(EMOJI_RE);
    if (matches) {
      hits.push(`${targetPath}:${idx + 1}: ${matches.join(' ')}`);
    }
  });
}

for (const t of TARGETS) {
  walk(path.join(process.cwd(), t));
}

if (hits.length > 0) {
  console.error(`no-emoji gate failed with ${hits.length} pictographic match(es):`);
  for (const hit of hits) {
    console.error(`  ${hit}`);
  }
  process.exit(1);
}

console.log('no-emoji gate passed: 0 pictographic symbols across app, components, lib, docs, README.md');
