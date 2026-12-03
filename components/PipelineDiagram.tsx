import React from 'react';

/**
 * Custom SVG pipeline diagram in the diff-gutter visual language.
 * Shows the 4 deterministic-first stages: Webhook/Diff -> Static Tools -> Nonce Isolation -> Check Run & Comment.
 */
export function PipelineDiagram() {
  return (
    <div tabIndex={0} aria-label="Four-stage deterministic pipeline diagram" className="w-full overflow-x-auto rounded-xl border border-white/[0.08] bg-[#111114] p-4 sm:p-6">
      <svg
        viewBox="0 0 920 176"
        className="w-full min-w-[680px] h-auto"
        role="img"
        aria-label="DevGuard AI 4-stage pipeline: HMAC Webhook Ingestion, Deterministic AST and OSV Tools, Nonce-Isolated LLM Synthesis, and GitHub Check Run plus Patched PR Comment"
      >
        {/* Stage 1 */}
        <g transform="translate(8, 16)">
          <rect width="200" height="144" rx="10" fill="#18181c" stroke="rgba(255,255,255,0.10)" />
          <line x1="32" y1="16" x2="32" y2="128" stroke="rgba(255,255,255,0.08)" />
          <text x="16" y="34" fill="#a1a1aa" fontSize="11" fontFamily="monospace" textAnchor="middle">01</text>
          <rect x="44" y="22" width="6" height="14" rx="2" fill="#818cf8" />
          <text x="58" y="33" fill="#fafafa" fontSize="13" fontWeight="600" fontFamily="sans-serif">HMAC &amp; Queue</text>
          <text x="44" y="60" fill="#a1a1aa" fontSize="11.5" fontFamily="monospace">- verify x-hub-sig</text>
          <text x="44" y="80" fill="#a1a1aa" fontSize="11.5" fontFamily="monospace">+ dedupe delivery_id</text>
          <text x="44" y="100" fill="#a1a1aa" fontSize="11.5" fontFamily="monospace">+ QStash chunk fan-out</text>
          <text x="44" y="122" fill="#818cf8" fontSize="11" fontFamily="monospace">base-branch .devguard.yml</text>
        </g>

        {/* Connector 1->2 */}
        <path d="M 212 88 L 236 88" stroke="#818cf8" strokeWidth="1.5" strokeDasharray="3 3" />
        <polygon points="236,84 244,88 236,92" fill="#818cf8" />

        {/* Stage 2 */}
        <g transform="translate(246, 16)">
          <rect width="200" height="144" rx="10" fill="#18181c" stroke="rgba(255,255,255,0.10)" />
          <line x1="32" y1="16" x2="32" y2="128" stroke="rgba(255,255,255,0.08)" />
          <text x="16" y="34" fill="#a1a1aa" fontSize="11" fontFamily="monospace" textAnchor="middle">02</text>
          <rect x="44" y="22" width="6" height="14" rx="2" fill="#f43f5e" />
          <text x="58" y="33" fill="#fafafa" fontSize="13" fontWeight="600" fontFamily="sans-serif">Deterministic Tools</text>
          <text x="44" y="60" fill="#d4d4d8" fontSize="11.5" fontFamily="monospace">+ AST (13 CWE classes)</text>
          <text x="44" y="80" fill="#d4d4d8" fontSize="11.5" fontFamily="monospace">+ OSV.dev lockfile CVE</text>
          <text x="44" y="100" fill="#d4d4d8" fontSize="11.5" fontFamily="monospace">+ CI test invariants</text>
          <text x="44" y="122" fill="#22c55e" fontSize="11" fontFamily="monospace">verdict locked here</text>
        </g>

        {/* Connector 2->3 */}
        <path d="M 450 88 L 474 88" stroke="#818cf8" strokeWidth="1.5" strokeDasharray="3 3" />
        <polygon points="474,84 482,88 474,92" fill="#818cf8" />

        {/* Stage 3 */}
        <g transform="translate(484, 16)">
          <rect width="200" height="144" rx="10" fill="#18181c" stroke="rgba(255,255,255,0.10)" />
          <line x1="32" y1="16" x2="32" y2="128" stroke="rgba(255,255,255,0.08)" />
          <text x="16" y="34" fill="#a1a1aa" fontSize="11" fontFamily="monospace" textAnchor="middle">03</text>
          <rect x="44" y="22" width="6" height="14" rx="2" fill="#f59e0b" />
          <text x="58" y="33" fill="#fafafa" fontSize="13" fontWeight="600" fontFamily="sans-serif">Zero-Trust LLM</text>
          <text x="44" y="60" fill="#a1a1aa" fontSize="11.5" fontFamily="monospace">- redact secrets first</text>
          <text x="44" y="80" fill="#a1a1aa" fontSize="11.5" fontFamily="monospace">+ nonce diff boundary</text>
          <text x="44" y="100" fill="#a1a1aa" fontSize="11.5" fontFamily="monospace">+ Zod + ID ref check</text>
          <text x="44" y="122" fill="#f59e0b" fontSize="11" fontFamily="monospace">cannot alter verdict</text>
        </g>

        {/* Connector 3->4 */}
        <path d="M 688 88 L 712 88" stroke="#818cf8" strokeWidth="1.5" strokeDasharray="3 3" />
        <polygon points="712,84 720,88 712,92" fill="#818cf8" />

        {/* Stage 4 */}
        <g transform="translate(722, 16)">
          <rect width="190" height="144" rx="10" fill="#18181c" stroke="rgba(255,255,255,0.10)" />
          <line x1="32" y1="16" x2="32" y2="128" stroke="rgba(255,255,255,0.08)" />
          <text x="16" y="34" fill="#a1a1aa" fontSize="11" fontFamily="monospace" textAnchor="middle">04</text>
          <rect x="44" y="22" width="6" height="14" rx="2" fill="#22c55e" />
          <text x="58" y="33" fill="#fafafa" fontSize="13" fontWeight="600" fontFamily="sans-serif">GitHub Output</text>
          <text x="44" y="60" fill="#d4d4d8" fontSize="11.5" fontFamily="monospace">+ Check Run (SHA)</text>
          <text x="44" y="80" fill="#d4d4d8" fontSize="11.5" fontFamily="monospace">+ 1 PATCHed summary</text>
          <text x="44" y="100" fill="#d4d4d8" fontSize="11.5" fontFamily="monospace">+ fingerprinted inline</text>
          <text x="44" y="122" fill="#22c55e" fontSize="11" fontFamily="monospace">resolved auto-marked</text>
        </g>
      </svg>
    </div>
  );
}
