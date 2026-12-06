import fs from 'fs';
import path from 'path';

const TARGETS = ['app', 'components', 'lib'];
const EXTENSIONS = new Set(['.ts', '.tsx']);
const FORBIDDEN_PATTERNS: Array<{ name: string; re: RegExp }> = [
  { name: 'DEMO_ constant', re: /\bDEMO_[A-Z0-9_]+\b/g },
  { name: 'fixtures import outside tests/evals', re: /from\s+['"][^'"]*__tests__[^'"]*['"]|from\s+['"][^'"]*fixtures[^'"]*['"]/g },
  { name: 'lorem ipsum placeholder', re: /lorem\s+ipsum/gi },
  { name: 'coming soon stub', re: /coming\s+soon/gi },
];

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
  const content = fs.readFileSync(targetPath, 'utf8');
  const lines = content.split('\n');
  lines.forEach((line, idx) => {
    for (const { name, re } of FORBIDDEN_PATTERNS) {
      re.lastIndex = 0;
      if (re.test(line)) {
        hits.push(`${path.relative(process.cwd(), targetPath)}:${idx + 1}: [${name}]`);
      }
    }
  });
}

for (const t of TARGETS) {
  walk(path.join(process.cwd(), t));
}

if (hits.length > 0) {
  console.error(`no-dummy gate failed with ${hits.length} violation(s):`);
  for (const h of hits) console.error(`  ${h}`);
  process.exit(1);
}

console.log('no-dummy gate passed: 0 dummy/fixture/placeholder violations across app, components, lib');
