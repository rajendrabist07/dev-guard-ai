import React from 'react';

/**
 * Custom SVG pipeline diagram in the diff-gutter visual language.
 * Shows the 4 deterministic-first stages: Webhook/Diff -> Static Tools -> Nonce Isolation -> Check Run & Comment.
 */
export function PipelineDiagram() {
  return (
    <div
      tabIndex={0}
      aria-label="Four-stage deterministic pipeline diagram"
      className="w-full overflow-x-auto rounded-[6px] border border-[var(--border)] bg-[var(--surface-1)] p-4 sm:p-6"
    >
      <svg
        viewBox="0 0 920 176"
        className="w-full min-w-[680px] h-auto"
        role="img"
        aria-label="DevGuard 4-stage pipeline: HMAC Webhook Ingestion, Deterministic AST and OSV Tools, Nonce-Isolated LLM Synthesis, and GitHub Check Run plus Patched PR Comment"
      >
        {/* Stage 1 */}
        <g transform="translate(8, 16)">
          <rect width="200" height="144" rx="4" fill="var(--surface-2)" stroke="var(--border)" />
          <line x1="32" y1="16" x2="32" y2="128" stroke="var(--border)" />
          <text x="16" y="34" fill="var(--text-3)" fontSize="12" fontFamily="monospace" textAnchor="middle">01</text>
          <rect x="44" y="22" width="4" height="14" rx="1" fill="var(--text-1)" />
          <text x="56" y="33" fill="var(--text-1)" fontSize="13" fontWeight="600" fontFamily="sans-serif">HMAC &amp; Queue</text>
          <text x="44" y="60" fill="var(--text-2)" fontSize="12" fontFamily="monospace">- verify x-hub-sig</text>
          <text x="44" y="80" fill="var(--text-2)" fontSize="12" fontFamily="monospace">+ dedupe delivery_id</text>
          <text x="44" y="100" fill="var(--text-2)" fontSize="12" fontFamily="monospace">+ QStash fan-out</text>
          <text x="44" y="122" fill="var(--text-3)" fontSize="12" fontFamily="monospace">base .devguard.yml</text>
        </g>

        {/* Connector 1->2 */}
        <path d="M 212 88 L 236 88" stroke="var(--border-strong)" strokeWidth="1.5" strokeDasharray="3 3" />
        <polygon points="236,84 244,88 236,92" fill="var(--border-strong)" />

        {/* Stage 2 */}
        <g transform="translate(246, 16)">
          <rect width="200" height="144" rx="4" fill="var(--surface-2)" stroke="var(--border)" />
          <line x1="32" y1="16" x2="32" y2="128" stroke="var(--border)" />
          <text x="16" y="34" fill="var(--text-3)" fontSize="12" fontFamily="monospace" textAnchor="middle">02</text>
          <rect x="44" y="22" width="4" height="14" rx="1" fill="var(--critical)" />
          <text x="56" y="33" fill="var(--text-1)" fontSize="13" fontWeight="600" fontFamily="sans-serif">Deterministic Tools</text>
          <text x="44" y="60" fill="var(--text-2)" fontSize="12" fontFamily="monospace">+ AST (13 CWEs)</text>
          <text x="44" y="80" fill="var(--text-2)" fontSize="12" fontFamily="monospace">+ OSV lockfile CVE</text>
          <text x="44" y="100" fill="var(--text-2)" fontSize="12" fontFamily="monospace">+ CI test invariants</text>
          <text x="44" y="122" fill="var(--pass-text)" fontSize="12" fontFamily="monospace">verdict locked here</text>
        </g>

        {/* Connector 2->3 */}
        <path d="M 450 88 L 474 88" stroke="var(--border-strong)" strokeWidth="1.5" strokeDasharray="3 3" />
        <polygon points="474,84 482,88 474,92" fill="var(--border-strong)" />

        {/* Stage 3 */}
        <g transform="translate(484, 16)">
          <rect width="200" height="144" rx="4" fill="var(--surface-2)" stroke="var(--border)" />
          <line x1="32" y1="16" x2="32" y2="128" stroke="var(--border)" />
          <text x="16" y="34" fill="var(--text-3)" fontSize="12" fontFamily="monospace" textAnchor="middle">03</text>
          <rect x="44" y="22" width="4" height="14" rx="1" fill="var(--warning)" />
          <text x="56" y="33" fill="var(--text-1)" fontSize="13" fontWeight="600" fontFamily="sans-serif">Zero-Trust LLM</text>
          <text x="44" y="60" fill="var(--text-2)" fontSize="12" fontFamily="monospace">- redact secrets</text>
          <text x="44" y="80" fill="var(--text-2)" fontSize="12" fontFamily="monospace">+ nonce boundary</text>
          <text x="44" y="100" fill="var(--text-2)" fontSize="12" fontFamily="monospace">+ Zod + ID check</text>
          <text x="44" y="122" fill="var(--warning-text)" fontSize="12" fontFamily="monospace">cannot alter verdict</text>
        </g>

        {/* Connector 3->4 */}
        <path d="M 688 88 L 712 88" stroke="var(--border-strong)" strokeWidth="1.5" strokeDasharray="3 3" />
        <polygon points="712,84 720,88 712,92" fill="var(--border-strong)" />

        {/* Stage 4 */}
        <g transform="translate(722, 16)">
          <rect width="190" height="144" rx="4" fill="var(--surface-2)" stroke="var(--border)" />
          <line x1="32" y1="16" x2="32" y2="128" stroke="var(--border)" />
          <text x="16" y="34" fill="var(--text-3)" fontSize="12" fontFamily="monospace" textAnchor="middle">04</text>
          <rect x="44" y="22" width="4" height="14" rx="1" fill="var(--pass)" />
          <text x="56" y="33" fill="var(--text-1)" fontSize="13" fontWeight="600" fontFamily="sans-serif">GitHub Output</text>
          <text x="44" y="60" fill="var(--text-2)" fontSize="12" fontFamily="monospace">+ Check Run (SHA)</text>
          <text x="44" y="80" fill="var(--text-2)" fontSize="12" fontFamily="monospace">+ 1 PATCHed summary</text>
          <text x="44" y="100" fill="var(--text-2)" fontSize="12" fontFamily="monospace">+ fingerprinted inline</text>
          <text x="44" y="122" fill="var(--pass-text)" fontSize="12" fontFamily="monospace">resolved auto-marked</text>
        </g>
      </svg>
    </div>
  );
}
