import ts from 'typescript';
import { AstFinding, analyzeAst } from './ast-analyzer';

// Bidirectional control & zero-width characters (Trojan Source / CWE-1007)
const BIDI_ZERO_WIDTH_RE = /[\u202A-\u202E\u2066-\u2069\u200E\u200F\u061C\u200B-\u200D\uFEFF]/g;

/**
 * Detects hidden Unicode bidirectional control or zero-width characters (CWE-1007 / Trojan Source).
 */
export function detectTrojanSourceBidi(filePath: string, sourceCode: string): AstFinding[] {
  const findings: AstFinding[] = [];
  const lines = sourceCode.split('\n');

  lines.forEach((lineText, idx) => {
    BIDI_ZERO_WIDTH_RE.lastIndex = 0;
    const match = BIDI_ZERO_WIDTH_RE.exec(lineText);
    if (match) {
      const codePoint = match[0].codePointAt(0)?.toString(16).toUpperCase().padStart(4, '0');
      findings.push({
        ruleId: 'trojan-source-bidi',
        cwe: 'CWE-1007',
        severity: 'critical',
        message: `Hidden Unicode bidirectional or zero-width control character (U+${codePoint}) detected. Potential Trojan Source attack.`,
        suggestedFix: 'Remove invisible Unicode control characters (U+202A-U+202E, U+2066-U+2069, U+200B-U+200F, U+FEFF) from source code.',
        file: filePath,
        line: idx + 1,
        column: match.index + 1,
      });
    }
  });

  return findings;
}

/**
 * Strips bidirectional and zero-width Unicode control characters before sending excerpts to an LLM.
 */
export function stripBidiAndZeroWidth(input: string): string {
  return input.replace(BIDI_ZERO_WIDTH_RE, '');
}

/**
 * Fix Verification Loop:
 * Parses the patched code via the TypeScript compiler and re-runs deterministic AST + Trojan Source analysis
 * to verify the patch compiles cleanly and eliminates the originating finding.
 */
export function verifySuggestedPatch(params: {
  filePath: string;
  patchedCode: string;
  originatingRuleId?: string;
}): {
  verified: boolean;
  parseErrors: string[];
  remainingFindings: number;
} {
  const { filePath, patchedCode, originatingRuleId } = params;
  const scriptKind = filePath.endsWith('.tsx')
    ? ts.ScriptKind.TSX
    : filePath.endsWith('.jsx')
    ? ts.ScriptKind.JSX
    : filePath.endsWith('.js')
    ? ts.ScriptKind.JS
    : ts.ScriptKind.TS;

  const sourceFile = ts.createSourceFile(filePath, patchedCode, ts.ScriptTarget.Latest, true, scriptKind);
  const parseDiagnostics = (sourceFile as ts.SourceFile & { parseDiagnostics?: ts.Diagnostic[] }).parseDiagnostics || [];
  const parseErrors = parseDiagnostics.map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'));

  if (parseErrors.length > 0) {
    return { verified: false, parseErrors, remainingFindings: -1 };
  }

  const astFindings = [
    ...analyzeAst(filePath, patchedCode),
    ...detectTrojanSourceBidi(filePath, patchedCode),
  ];

  const matching = originatingRuleId
    ? astFindings.filter((f) => f.ruleId === originatingRuleId || f.cwe === originatingRuleId)
    : astFindings;

  return {
    verified: matching.length === 0,
    parseErrors: [],
    remainingFindings: matching.length,
  };
}
