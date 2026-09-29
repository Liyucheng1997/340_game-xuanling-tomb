// Minimal line icons for the HUD (24×24, stroke = currentColor).
const P = {
  shovel: 'M15.5 3.5l5 5-3 3-5-5z M13.5 8.5L4 18l2 2 9.5-9.5 M3 21l3-3',
  hoof: 'M7 20c0-7 2-12 5-15 3 3 5 8 5 15z M9.5 16h5 M8 20h8',
  flare: 'M5 19l9-9 M14 10l2-2 M18 3v2 M21 6h-2 M19.5 4.5l-1.5 1.5 M16 3.5l.5 1.5 M20.5 8l-1.5-.5',
  rice: 'M6 10c-2 4-1 9 6 11 7-2 8-7 6-11z M7 10h10 M9 6l3 4 3-4',
  bandage: 'M4 15l11-11 5 5-11 11z M10.5 10.5l3 3 M8.5 12.5l1 1 M12.5 8.5l1 1',
  lamp: 'M8 4h8l-1 5H9z M9 9l-1 3h8l-1-3 M12 12v8 M9 20h6',
  battery: 'M6 7h11v10H6z M17 10h2v4h-2 M8 10v4 M11 10v4',
  sound: 'M4 9v6h4l5 4V5L8 9z M16 9c2 2 2 4 0 6 M19 6c4 4 4 8 0 12',
  gear: 'M12 8a4 4 0 100 8 4 4 0 000-8z M12 2v3 M12 19v3 M2 12h3 M19 12h3 M4.9 4.9l2.1 2.1 M17 17l2.1 2.1 M4.9 19.1L7 17 M17 7l2.1-2.1',
  book: 'M4 4h6a3 3 0 013 3v13a2 2 0 00-2-2H4z M20 4h-6a3 3 0 00-3 3v13a2 2 0 012-2h7z',
};
export const icon = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[name]}"/></svg>`;
