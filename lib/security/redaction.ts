/**
 * Central Secret Redaction & Output Escaping Utilities
 *
 * Ensures no detected secrets (API keys, tokens, private keys, JWTs, connection strings,
 * or credential assignments) ever leave the system to external LLM providers (Groq, Gemini)
 * or appear in GitHub PR comments / Check Runs / logs.
 */

const SECRET_PATTERNS: Array<{ name: string; regex: RegExp; replacement?: string }> = [
  // PEM Private Keys (multiline)
  {
    name: 'pem-private-key',
    regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/g,
    replacement: '[REDACTED_PRIVATE_KEY]',
  },
  // AWS Access Keys
  {
    name: 'aws-access-key',
    regex: /\b(?:AKIA|ASIA|AROA|AIDA)[0-9A-Z]{16}\b/g,
  },
  // GitHub Tokens (classic, OAuth, user-to-server, server-to-server, refresh, fine-grained PAT)
  {
    name: 'github-token',
    regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{16,}\b/g,
  },
  {
    name: 'github-pat',
    regex: /\bgithub_pat_[A-Za-z0-9_]{16,}\b/g,
  },
  // Groq API Keys
  {
    name: 'groq-api-key',
    regex: /\bgsk_[A-Za-z0-9_-]{16,}\b/g,
  },
  // Google / Gemini API Keys
  {
    name: 'google-api-key',
    regex: /\bAIza[0-9A-Za-z_-]{30,}\b/g,
  },
  // OpenAI / Anthropic / Stripe secret keys
  {
    name: 'sk-api-key',
    regex: /\b(?:sk|rk)_(?:live|test|proj)_[A-Za-z0-9_-]{12,}\b/g,
  },
  {
    name: 'sk-ant-key',
    regex: /\bsk-ant-[A-Za-z0-9_-]{16,}\b/g,
  },
  // Slack tokens
  {
    name: 'slack-token',
    regex: /\bxox[bpoa]-[0-9A-Za-z-]{10,}\b/g,
  },
  // JWTs
  {
    name: 'jwt',
    regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
  },
  // Connection strings with embedded credentials (postgres://user:pass@host)
  {
    name: 'connection-string-password',
    regex: /\b((?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqp):\/\/[^:\s/@]+:)([^@\s]+)(@[^\s'"]+)/gi,
    replacement: '$1[REDACTED_SECRET]$3',
  },
  // Bearer / Token headers
  {
    name: 'auth-header',
    regex: /\b(Bearer|Token)\s+[A-Za-z0-9_\-.=]{8,}/gi,
    replacement: '$1 [REDACTED_SECRET]',
  },
  // Generic key/secret/password/token assignments in code or config
  {
    name: 'credential-assignment',
    regex: /\b((?:password|passwd|pwd|secret|api_?key|access_?key|private_?key|auth_?token|client_?secret|signing_?secret|webhook_?secret)\s*[:=]\s*['"`])([^'"`\n]{6,})(['"`])/gi,
    replacement: '$1[REDACTED_SECRET]$3',
  },
];

/**
 * Redacts all known secret patterns from a string.
 */
export function redactSecrets(input: string): string {
  if (!input || typeof input !== 'string') return '';
  let result = input;
  for (const { regex, replacement } of SECRET_PATTERNS) {
    // Reset lastIndex for safety in case of stateful regexes
    regex.lastIndex = 0;
    result = result.replace(regex, replacement ?? '[REDACTED_SECRET]');
  }
  return result;
}

/**
 * Recursively redacts secrets from strings, arrays, and plain objects.
 */
export function redactObjectSecrets<T>(input: T): T {
  if (typeof input === 'string') {
    return redactSecrets(input) as unknown as T;
  }
  if (Array.isArray(input)) {
    return input.map((item) => redactObjectSecrets(item)) as unknown as T;
  }
  if (input !== null && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input)) {
      out[k] = redactObjectSecrets(v);
    }
    return out as T;
  }
  return input;
}

export function stripPictographicCharacters(input: string): string {
  return input.replace(/[\p{Extended_Pictographic}\uFE0E\uFE0F\u200D]/gu, '');
}

/**
 * Sanitizes and escapes untrusted text before rendering in GitHub comments/annotations:
 * 1. Redacts all secrets so tokens/keys are never echoed back.
 * 2. Neutralizes dangerous HTML tags (<script>, <iframe>, event handlers) and escapes angle brackets
 *    outside safe inline code if needed.
 */
export function sanitizeGitHubText(input: string): string {
  if (!input || typeof input !== 'string') return '';
  return stripPictographicCharacters(redactSecrets(input))
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '[removed-script]')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '[removed-iframe]')
    .replace(/<(script|iframe|object|embed|form|style)\b[^>]*>/gi, '&lt;$1&gt;')
    .replace(/\bon\w+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/javascript\s*:/gi, 'blocked-uri:');
}
