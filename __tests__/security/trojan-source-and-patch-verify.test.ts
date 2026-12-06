import { describe, it, expect } from 'vitest';
import {
  detectTrojanSourceBidi,
  stripBidiAndZeroWidth,
  verifySuggestedPatch,
} from '@/lib/agent/tools/trojan-source';

describe('Phase 5: Trojan Source (CWE-1007) & Fix Verification Loop', () => {
  it('detects bidirectional override (U+202E) and zero-width space (U+200B) as CWE-1007 critical', () => {
    const poisoned = `const isAdmin = false;\n/* \u202E } if (isAdmin) { */\nconst token = 'ok\u200B';`;
    const findings = detectTrojanSourceBidi('src/auth.ts', poisoned);
    expect(findings).toHaveLength(2);
    expect(findings[0].cwe).toBe('CWE-1007');
    expect(findings[0].severity).toBe('critical');
    expect(findings[0].line).toBe(2);
    expect(findings[1].line).toBe(3);

    const stripped = stripBidiAndZeroWidth(poisoned);
    expect(detectTrojanSourceBidi('src/auth.ts', stripped)).toHaveLength(0);
  });

  it('verifies clean parameterized patch and rejects syntax-broken or still-vulnerable patches', () => {
    const verified = verifySuggestedPatch({
      filePath: 'src/db.ts',
      patchedCode: `export async function getUser(db: { query: (sql: string, args: string[]) => unknown }, id: string) {\n  return db.query('SELECT * FROM users WHERE id = $1', [id]);\n}`,
      originatingRuleId: 'security/no-unsafe-sql-query',
    });
    expect(verified.verified).toBe(true);
    expect(verified.parseErrors).toEqual([]);
    expect(verified.remainingFindings).toBe(0);

    const stillVuln = verifySuggestedPatch({
      filePath: 'src/db.ts',
      patchedCode: `export async function getUser(db: any, id: string) {\n  return db.query("SELECT * FROM users WHERE id = '" + id + "'");\n}`,
      originatingRuleId: 'security/no-unsafe-sql-query',
    });
    expect(stillVuln.verified).toBe(false);
    expect(stillVuln.remainingFindings).toBeGreaterThan(0);

    const brokenSyntax = verifySuggestedPatch({
      filePath: 'src/db.ts',
      patchedCode: `export function broken( {`,
    });
    expect(brokenSyntax.verified).toBe(false);
    expect(brokenSyntax.parseErrors.length).toBeGreaterThan(0);
  });
});
