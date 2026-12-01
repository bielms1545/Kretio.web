const base = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  viewBox: '0 0 24 24',
  'aria-hidden': true,
}

export const Check = () => (
  <svg {...base} viewBox="0 0 16 16" stroke="#101318" strokeWidth={2.6}>
    <path d="M3.5 8.5l3 3 6-7" />
  </svg>
)
export const Star = ({ filled = false }: { filled?: boolean }) => (
  <svg {...base} fill={filled ? 'currentColor' : 'none'}>
    <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
  </svg>
)
export const Trash = () => (
  <svg {...base}>
    <path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13" />
  </svg>
)
export const Pin = ({ filled = false }: { filled?: boolean }) => (
  <svg {...base} fill={filled ? 'currentColor' : 'none'}>
    <path d="M9 3h6l-1 6 3 3v2H7v-2l3-3zM12 14v7" />
  </svg>
)
export const ChevronL = () => (
  <svg {...base}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
)
export const ChevronR = () => (
  <svg {...base}>
    <path d="M9 5l7 7-7 7" />
  </svg>
)
export const Arrow = () => (
  <svg {...base}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)
export const X = () => (
  <svg {...base}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
)

// Navegación
export const IcToday = () => (
  <svg {...base}>
    <rect x="4" y="4" width="16" height="16" rx="3" />
    <path d="M8 12l3 3 5-6" />
  </svg>
)
export const IcGoals = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="8" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="12" cy="12" r="0.8" fill="currentColor" />
  </svg>
)
export const IcDiary = () => (
  <svg {...base}>
    <path d="M6 3.5h11a1 1 0 011 1v15a1 1 0 01-1 1H6a1.5 1.5 0 01-1.5-1.5v-14A1.5 1.5 0 016 3.5z" />
    <path d="M8.5 8h6M8.5 11.5h6" />
  </svg>
)
export const IcQuotes = () => (
  <svg {...base}>
    <path d="M10 7H6.5A1.5 1.5 0 005 8.5V12h4.5v.5c0 2-1 3.5-3 4M19 7h-3.5A1.5 1.5 0 0014 8.5V12h4.5v.5c0 2-1 3.5-3 4" />
  </svg>
)
export const IcStats = () => (
  <svg {...base}>
    <path d="M4 20h16M7 16v-5M12 16V7M17 16v-8" />
  </svg>
)
export const IcHabits = () => (
  <svg {...base}>
    <path d="M12 3c2.5 3 5 5.5 5 9.5a5 5 0 01-10 0c0-1.7.7-3 1.8-4.2.2 1.6 1 2.7 2.2 3.2-.4-3 .3-5.8 1-8.5z" />
  </svg>
)
export const IcSettings = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" />
  </svg>
)
