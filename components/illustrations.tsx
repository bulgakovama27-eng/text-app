/**
 * Две иллюстрации в стиле дизайн-документа: только три цвета, линии 2–3 px,
 * без градиентов и теней. Декоративные — aria-hidden.
 */

export function EditingFigure({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 320 240"
      role="presentation"
      aria-hidden="true"
      focusable="false"
      fill="none"
    >
      <rect
        x="88"
        y="28"
        width="136"
        height="184"
        rx="10"
        fill="var(--paper-50)"
        stroke="var(--ink-700)"
        strokeWidth="2"
      />

      <g stroke="var(--ink-300)" strokeWidth="3" strokeLinecap="round">
        <line x1="106" y1="54" x2="206" y2="54" />
        <line x1="106" y1="70" x2="190" y2="70" />
        <line x1="106" y1="86" x2="202" y2="86" />
        <line x1="106" y1="102" x2="172" y2="102" />
        <line x1="106" y1="118" x2="198" y2="118" />
        <line x1="106" y1="134" x2="184" y2="134" />
        <line x1="106" y1="150" x2="146" y2="150" />
      </g>

      <line
        x1="106"
        y1="166"
        x2="162"
        y2="166"
        stroke="var(--clay-500)"
        strokeWidth="3"
        strokeLinecap="round"
      />

      <g transform="rotate(-38 236 190)">
        <rect x="196" y="182" width="92" height="14" rx="4" fill="var(--clay-500)" />
        <polygon points="196,182 178,189 196,196" fill="var(--ink-700)" />
        <rect x="288" y="182" width="10" height="14" rx="3" fill="var(--ink-300)" />
      </g>

      <circle cx="258" cy="52" r="7" fill="var(--clay-500)" />
      <path
        d="M240 96c10-6 20-6 30 0"
        stroke="var(--ink-300)"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function NotFoundFigure({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 200 160"
      role="presentation"
      aria-hidden="true"
      focusable="false"
      fill="none"
    >
      <g transform="rotate(-9 100 82)">
        <rect
          x="52"
          y="26"
          width="96"
          height="112"
          rx="8"
          fill="var(--paper-50)"
          stroke="var(--ink-300)"
          strokeWidth="2"
        />
        <path d="M148 26v22a8 8 0 0 1-8 8h-22" stroke="var(--ink-300)" strokeWidth="2" />
        <g stroke="var(--ink-100)" strokeWidth="3" strokeLinecap="round">
          <line x1="68" y1="50" x2="126" y2="50" />
          <line x1="68" y1="66" x2="112" y2="66" />
          <line x1="68" y1="82" x2="120" y2="82" />
          <line x1="68" y1="98" x2="96" y2="98" />
        </g>
      </g>

      <g stroke="var(--clay-500)" strokeWidth="3" strokeLinecap="round">
        <path d="M22 118c-8-6-8-16 0-22" />
        <path d="M8 126c-12-9-12-25 0-34" />
      </g>

      <circle cx="166" cy="30" r="6" fill="var(--clay-500)" />
    </svg>
  );
}
