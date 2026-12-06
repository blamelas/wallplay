// Original vector icon set — hand-authored, no stock icons, no emoji.
const svg = (body: string, viewBox = '0 0 24 24') =>
  `<svg viewBox="${viewBox}" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;

const S = 2.1;
const line = (d: string) =>
  `<path d="${d}" stroke="currentColor" stroke-width="${S}" stroke-linecap="round" stroke-linejoin="round"/>`;
const fill = (d: string) => `<path d="${d}" fill="currentColor"/>`;

export const icons = {
  play: svg(fill('M8.2 5.4c0-1.1 1.2-1.8 2.1-1.2l8.1 5.1c.9.5.9 1.9 0 2.4l-8.1 5.1c-.9.6-2.1-.1-2.1-1.2V5.4Z')),
  pause: svg(
    `<rect x="6" y="5" width="4" height="14" rx="1.6" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.6" fill="currentColor"/>`,
  ),
  close: svg(`${line('M6 6l12 12')}${line('M18 6L6 18')}`),
  gear: svg(
    `${line('M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z')}<path d="M19.1 13.5c.1-.5.1-1 0-1.5l1.6-1.2-1.7-2.9-1.9.7c-.4-.3-.9-.6-1.4-.8L15.4 5h-3.4l-.3 2c-.5.2-1 .4-1.4.8l-1.9-.7-1.7 2.9L8.3 11c-.1.5-.1 1 0 1.5l-1.6 1.2 1.7 2.9 1.9-.7c.4.3.9.6 1.4.8l.3 2h3.4l.3-2c.5-.2 1-.4 1.4-.8l1.9.7 1.7-2.9-1.6-1.2Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>`,
  ),
  speaker: svg(
    `${fill('M4 9.5h3L12 5.5v13l-5-4H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z')}${line('M16 8.5a5 5 0 0 1 0 7')}${line('M18.8 5.8a9 9 0 0 1 0 12.4')}`,
  ),
  mute: svg(
    `${fill('M4 9.5h3L12 5.5v13l-5-4H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z')}${line('M16 9.5l5 5')}${line('M21 9.5l-5 5')}`,
  ),
  fullscreen: svg(
    `${line('M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9')}${line('M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9')}${line('M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15')}${line('M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15')}`,
  ),
  camera: svg(
    `${line('M4 8.5h3l1.2-2.2h7.6L17 8.5h3A1.5 1.5 0 0 1 21.5 10v8A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18v-8A1.5 1.5 0 0 1 4 8.5Z')}<circle cx="12" cy="14" r="3.4" stroke="currentColor" stroke-width="2"/>`,
  ),
  cameraOff: svg(
    `${line('M4 8.5h3l1.2-2.2h7.6L17 8.5h3A1.5 1.5 0 0 1 21.5 10v8A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18v-8A1.5 1.5 0 0 1 4 8.5Z')}${line('M4 4l16 16')}`,
  ),
  shield: svg(
    `${line('M12 3.2 19 6v5.4c0 4.3-2.8 7.7-7 9.4-4.2-1.7-7-5.1-7-9.4V6l7-2.8Z')}${line('M9 11.8l2.1 2.2L15.4 9.6')}`,
  ),
  star: svg(
    fill('M12 2.9l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1L3.2 9.3l6.1-.8L12 2.9Z'),
  ),
  heart: svg(
    fill('M12 20.3s-8.2-4.7-8.2-10.2A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.2 3.1c0 5.5-8.2 10.2-8.2 10.2Z'),
  ),
  sparkle: svg(
    `${fill('M12 2.5l1.8 5.9 5.9 1.8-5.9 1.8L12 17.9l-1.8-5.9L4.3 10.2l5.9-1.8L12 2.5Z')}${fill('M19 15.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9.9-2.6Z')}`,
  ),
  home: svg(
    `${line('M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-8.5Z')}${line('M9.5 20.5v-6h5v6')}`,
  ),
  restart: svg(
    `${line('M4.5 11a7.5 7.5 0 1 1 2.4 6.3')}${line('M4.5 5.5V11H10')}`,
  ),
  download: svg(
    `${line('M12 3.5v11')}${line('M7.5 10.5 12 15l4.5-4.5')}${line('M4.5 19.5h15')}`,
  ),
  lock: svg(
    `<rect x="5" y="10.5" width="14" height="10" rx="2.5" stroke="currentColor" stroke-width="2"/>${line('M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5')}`,
  ),
  sun: svg(
    `<circle cx="12" cy="12" r="4.2" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map((d) => { const a = (d * Math.PI) / 180; return `<line x1="${12 + Math.cos(a) * 7.5}" y1="${12 + Math.sin(a) * 7.5}" x2="${12 + Math.cos(a) * 9.8}" y2="${12 + Math.sin(a) * 9.8}"/>`; }).join('')}</g>`,
  ),
  moon: svg(fill('M20.5 14.5A8.6 8.6 0 0 1 9.5 3.5a8.7 8.7 0 1 0 11 11Z')),
  arrowLeft: svg(`${line('M19 12H5')}${line('M11 6l-6 6 6 6')}`),
  arrowRight: svg(`${line('M5 12h14')}${line('M13 6l6 6-6 6')}`),
  shuffle: svg(
    `${line('M4 7h3.2c4.5 0 5.1 10 9.6 10H20')}${line('M4 17h3.2c1.7 0 2.9-1.4 4-3')}${line('M16 4l4 3-4 3')}${line('M16 14l4 3-4 3')}`,
  ),
  volume: svg(
    `${fill('M3 9h3.5L12 4.5v15L6.5 15H3a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1Z')}${line('M15.5 9.5a4 4 0 0 1 0 5')}`,
  ),
  timer: svg(`${line('M12 7v5l3.5 2')}<circle cx="12" cy="13" r="8" stroke="currentColor" stroke-width="2"/>${line('M9 2.5h6')}`),
  leaf: svg(`${line('M20 4C11 4 4 9 4 16c0 1.5.4 2.7 1 3.6C8 12 12.8 8.4 20 4Z')}${line('M4 20c2.5-3 6-5 10-6')}`),
  check: svg(line('M5 12.5l4.3 4.3L19 7')),
  info: svg(`<circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="2"/>${line('M12 11v5.5')}<circle cx="12" cy="7.8" r="1.2" fill="currentColor"/>`),
  refresh: svg(`${line('M20 12a8 8 0 1 1-2.3-5.6')}${line('M20 4v4.4h-4.4')}`),
  expand: svg(`${line('M4 9V4h5')}${line('M15 4h5v5')}${line('M20 15v5h-5')}${line('M9 20H4v-5')}`),
  user: svg(`<circle cx="12" cy="8" r="3.5" stroke="currentColor" stroke-width="2"/>${line('M5 20c.6-4 3.4-6 7-6s6.4 2 7 6')}`),
  globe: svg(`<circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="2"/>${line('M3.5 12h17')}${line('M12 3.5c2.5 2.6 3.8 5.4 3.8 8.5S14.5 18.4 12 20.5c-2.5-2.1-3.8-5.4-3.8-8.5S9.5 6.1 12 3.5Z')}`),
  note: svg(`${fill('M9 18.2a3.2 3.2 0 1 1-2-3V5.6c0-.7.5-1.3 1.1-1.5l8.4-2.1c.8-.2 1.5.4 1.5 1.2v12.2a3.2 3.2 0 1 1-2-3V7.2L9 9v9.2Z')}`),
} as const;

export type IconName = keyof typeof icons;

/** Movement pictograms — bigger, chunky, readable across a room. */
export const moveIcons = {
  jump: svg(
    `<circle cx="12" cy="5" r="2.3" fill="currentColor"/><g stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${line('M12 8v5')}${line('M12 13l-2.8 5')}${line('M12 13l2.8 5')}${line('M12 9.5 8.6 7')}${line('M12 9.5 15.4 7')}</g><path d="M5 19.5h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>`,
  ),
  duck: svg(
    `<circle cx="12" cy="9.5" r="2.3" fill="currentColor"/><g stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${line('M12 12v3.4')}${line('M12 15.4l-2.6 3.6')}${line('M12 15.4l2.6 3.6')}${line('M12 12.6 8.5 11')}${line('M12 12.6l3.5-1.6')}</g><path d="M5 19.5h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>`,
  ),
  lean: svg(
    `<circle cx="9.5" cy="5" r="2.3" fill="currentColor"/><g stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${line('M10 8l1.5 5')}${line('M11.5 13l-3 4.5')}${line('M11.5 13l3.5 3')}${line('M10.5 9.5 7 8.5')}${line('M10.5 9.5l4.5-1.5')}</g><path d="M4 19.5h15" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>`,
  ),
  reach: svg(
    `<circle cx="12" cy="6.5" r="2.3" fill="currentColor"/><g stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${line('M12 9.5v5')}${line('M12 14.5l-2.6 4.3')}${line('M12 14.5l2.6 4.3')}${line('M12 10.5 7.8 5.5')}${line('M12 10.5l4.2-5')}</g>`,
  ),
  arms: svg(
    `<circle cx="12" cy="6.5" r="2.3" fill="currentColor"/><g stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${line('M12 9.5v5')}${line('M12 14.5l-2.2 4.3')}${line('M12 14.5l2.2 4.3')}${line('M12 10 4.5 9')}${line('M12 10l7.5-1')}</g>`,
  ),
  run: svg(
    `<circle cx="14" cy="5" r="2.3" fill="currentColor"/><g stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${line('M13.5 8l-1.5 4')}${line('M12 12l-3 2.5')}${line('M12 12l3.5 2.5')}${line('M13.5 9 9 7')}${line('M13.5 9 18.5 8.5')}${line('M9 14.5l-3 4')}${line('M15.5 14.5l2.5 4')}</g>`,
  ),
  dance: svg(
    `<circle cx="12" cy="5.5" r="2.2" fill="currentColor"/><g stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${line('M12 8.5v4')}${line('M12 12.5l-3 5')}${line('M12 12.5l3.5 5')}${line('M12 9.5 6.5 7.5')}${line('M12 9.5l6-3')}</g>`,
  ),
} as const;

export type MoveIcon = keyof typeof moveIcons;

export function moveIcon(name: MoveIcon): string {
  return moveIcons[name] ?? moveIcons.jump;
}

export const brandMark = `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <linearGradient id="bm-wall" x1="8" y1="6" x2="56" y2="60" gradientUnits="userSpaceOnUse">
      <stop stop-color="#FFE49A"/><stop offset=".55" stop-color="#FFBE63"/><stop offset="1" stop-color="#FF8A6B"/>
    </linearGradient>
  </defs>
  <rect x="5" y="7" width="54" height="50" rx="14" fill="url(#bm-wall)"/>
  <rect x="12.5" y="14.5" width="39" height="35" rx="8.5" fill="#2A183F"/>
  <path d="M32 19.5l3.2 6.9 7.6 1-5.6 5.3 1.4 7.5L32 36.6l-6.6 3.6 1.4-7.5-5.6-5.3 7.6-1L32 19.5Z" fill="#FFD166"/>
  <circle cx="24.5" cy="42.5" r="2" fill="#7BE0C3"/>
  <circle cx="39.5" cy="42.5" r="2" fill="#FF7A5C"/>
</svg>`;

export const pip = (mood: 'happy' | 'sleep' | 'wow' = 'happy') => {
  const eyes =
    mood === 'sleep'
      ? `<path d="M44 55q5 4 10 0M72 55q5 4 10 0" stroke="#2A183F" stroke-width="4" stroke-linecap="round" fill="none"/>`
      : mood === 'wow'
        ? `<circle cx="49" cy="55" r="5" fill="#2A183F"/><circle cx="77" cy="55" r="5" fill="#2A183F"/><circle cx="50.6" cy="53.2" r="1.6" fill="#fff"/><circle cx="78.6" cy="53.2" r="1.6" fill="#fff"/>`
        : `<circle cx="49" cy="55" r="4.4" fill="#2A183F"/><circle cx="77" cy="55" r="4.4" fill="#2A183F"/><circle cx="50.5" cy="53.4" r="1.4" fill="#fff"/><circle cx="78.5" cy="53.4" r="1.4" fill="#fff"/>`;
  const mouth =
    mood === 'wow'
      ? `<ellipse cx="63" cy="69" rx="5.5" ry="6.5" fill="#2A183F"/>`
      : `<path d="M56 67q7 7 14 0" stroke="#2A183F" stroke-width="4" stroke-linecap="round" fill="none"/>`;
  return `<svg viewBox="0 0 126 126" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <ellipse cx="63" cy="112" rx="34" ry="6" fill="rgba(20,10,35,.25)"/>
    <path d="M63 22c2-8 8-12 14-12-1 7-5 11-10 13" fill="#7BE0C3"/>
    <path d="M62 21c-6-2-9-7-9-12 6 1 9 5 10 10" fill="#7BE0C3"/>
    <circle cx="63" cy="10.5" r="6.5" fill="#FFD166"/>
    <path d="M22 64c0-20 18-36 41-36s41 16 41 36c0 21-17 34-41 34S22 85 22 64Z" fill="#FFF4DD"/>
    <path d="M26 70c4 13 17 23 34 24-17 5-34-3-40-13-2-4 1-9 6-11Z" fill="#F5E2C2"/>
    <circle cx="37" cy="66" r="6.5" fill="#FFB3A0" opacity=".6"/>
    <circle cx="89" cy="66" r="6.5" fill="#FFB3A0" opacity=".6"/>
    ${eyes}
    ${mouth}
    <path d="M32 90c-6 2-9 7-8 11 5 0 9-4 10-9" fill="#FFF4DD"/>
    <path d="M94 90c6 2 9 7 8 11-5 0-9-4-10-9" fill="#FFF4DD"/>
    <path d="M50 96c4 3 22 3 26 0" stroke="#E8D4B4" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
};

export const movementHint = (id: MoveIcon) => moveIcons[id] ?? moveIcons.jump;
