// One line-icon set (stroke 1.8, one colour), as in the dashboard Design System. Shared by Icon.astro and page scripts.
export const ICONS = {
  home: 'M3 10.5 12 3l9 7.5M5 9v11h5v-6h4v6h5V9',
  pin: 'M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Zm0-8.5a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6Z',
  route: 'M6 19a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm12-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM8.5 16.5H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5',
  check: 'M9 11l2.5 2.5L16 9M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z',
  suitcase: 'M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M4 7h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Zm4 0v13m8-13v13',
  wallet: 'M4 7h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2h11v3M16 13.5h.01',
  chat: 'M20 12a7 7 0 0 1-10.3 6.2L4 20l1.6-4.6A7 7 0 1 1 20 12Zm-11-.5h.01m3 0h.01m3 0h.01',
  nav: 'M21 3 3 10.5l7.5 3 3 7.5L21 3Z',
  shield: 'M12 3 5 5.5v6c0 4.4 3 8 7 9.5 4-1.5 7-5.1 7-9.5v-6L12 3Zm-3 9 2 2 4-4',
  // Ways of travelling (one colour, instead of colour emoji)
  t_walk: 'M13 4.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM7 21l3-7 3 3v4M10 14l1-6 4 3h3M11 8l-3 2-1 3',
  t_taxi: 'M5 17H3v-4.5L5 8h14l2 4.5V17h-2M7 17h10M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM10 5h4v3h-4zM3 12.5h18',
  t_car: 'M5 17H3v-4.5L5 8h14l2 4.5V17h-2M7 17h10M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM3 12.5h18',
  t_train: 'M8 3h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm-3 7h14M9 14h.01M15 14h.01M9 17l-2 4m8-4 2 4M12 3v7',
  t_metro: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8 16V8l4 5 4-5v8',
  t_bus: 'M6 3h12a2 2 0 0 1 2 2v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a2 2 0 0 1 2-2Zm-2 8h16M8 15h.01M16 15h.01M7 18v2m10-2v2',
  t_plane: 'M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2Z',
  t_bike: 'M5.5 18a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm13 0a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM5.5 14.5 9 7h5m-5 0 3.5 7.5h-7M15 5h2l1.5 9.5',
  t_scooter: 'M6 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm12 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM8 16h8l2-9h3M14 7h-4',
  // Home-page trip card
  i_warn: 'M12 3 2 20h20L12 3Zm0 6v5m0 3h.01',
  i_cal: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm-1 5h16M8 3v4m8-4v4',
  i_news: 'M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1Zm14-2a4 4 0 0 1 0 6',
  i_unlock: 'M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1Zm2 0V7a4 4 0 0 1 7.5-2',
  i_back: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  // Day-plan stops with no photo
  s_bed: 'M3 19V6m0 8h18v5M3 14h18m0 0v-2.5A2.5 2.5 0 0 0 18.5 9H11v5M7 12a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z',
  s_boat: 'M3 16.5c1.5 1.3 3 1.3 4.5 0s3-1.3 4.5 0 3 1.3 4.5 0 3-1.3 4.5 0M5 13l1-4h12l1 4M9 9V6h6v3M12 3v3',
  // Place categories (generic line icons)
  c_sight: 'M3 21h18M4 10h16M12 3 4 7v3h16V7l-8-4ZM6 10v8m4-8v8m4-8v8m4-8v8',
  c_nature: 'M3 20h18L14 7l-4 7-2-3-5 9Z',
  c_fun: 'M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4L12 3Zm6 11 .9 2.1L21 17l-2.1.9L18 20l-.9-2.1L15 17l2.1-.9L18 14Z',
  c_food: 'M5 8h14l-1 12H6L5 8Zm4 0V6a3 3 0 0 1 6 0v2',
  c_taste: 'M4 3l9 9M8 3l9 9M4 13h16a8 8 0 0 1-16 0Z',
  c_eat: 'M3 12h18a9 9 0 0 1-18 0Zm5-3V5m4 4V4m4 5V5',
  c_cafe: 'M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9Zm12 1h1.5a2.5 2.5 0 0 1 0 5H16M8 3v3m4-3v3',
  c_mall: 'M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.4a1 1 0 0 0 1-.8L21 8H6.2M10 20.5h.01M17 20.5h.01',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v4.5l3 2',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-9-9h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z',
};
export type IconName = keyof typeof ICONS;
/** Inline SVG markup, for scripts that build HTML */
export const iconSvg = (n: string, size = 18) => `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${(ICONS as any)[n] || ''}"/></svg>`;
