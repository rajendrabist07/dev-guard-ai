import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const directories = ['app', 'components', 'lib', 'docs', 'evals', 'scripts', '.github', '__tests__', 'e2e', 'actions'];
const rootFiles = ['README.md', 'CONTRIBUTING.md', 'FAILURE_MODES.md', 'CHANGELOG.md'];
const textExtensions = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.md', '.mdx', '.css', '.json', '.yml', '.yaml', '.html', '.svg', '.txt']);
const pictographic = /\p{Extended_Pictographic}/u;
const violations = [];

async function scanFile(filePath) {
  const source = await readFile(filePath, 'utf8');
  source.split(/\r?\n/).forEach((line, index) => {
    if (pictographic.test(line)) violations.push(`${filePath}:${index + 1}: pictographic character found`);
  });
}

async function scanDirectory(directory) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const filePath = path.join(directory, entry.name);
    if (entry.isDirectory()) await scanDirectory(filePath);
    else if (textExtensions.has(path.extname(entry.name))) await scanFile(filePath);
  }
}

for (const directory of directories) await scanDirectory(directory);
for (const filePath of rootFiles) {
  try {
    await scanFile(filePath);
  } catch {
    // Root docs can be absent in forks.
  }
}

if (violations.length) {
  console.error(violations.join('\n'));
  process.exitCode = 1;
} else {
  console.log('No pictographic characters found in repository source, tests, docs, or workflow text.');
}
