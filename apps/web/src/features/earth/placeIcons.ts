/**
 * Silhouettes in a 24 by 24 box. Shapes are filled, `line` paths are stroked and `cut` paths draw
 * dark detail inside a shape.
 */
export const placeIcons = {
  'eiffel-tower':
    '<path d="M11.5 1.5h1l.6 7c.4 4.3 2.3 8.9 5.9 13.5h-3.6c-.5-2.8-1.6-4.3-3.4-4.3s-2.9 1.5-3.4 4.3H5c3.6-4.6 5.5-9.2 5.9-13.5z"/><path class="cut" d="M10 9.5h4M8.2 15h7.6"/>',
  'pyramids-of-giza':
    '<path d="M9 4.5 17.5 20.5H.5z"/><path d="M17.7 11 23.5 20.5h-4.3l-3.3-6.3z"/>',
  'great-wall':
    '<path d="M7.5 13.5V4h2v1.8h1.5V4h2v1.8h1.5V4h2v9.5z"/><path d="M.5 18 7 14.7h10l6.5 3.3v4H.5z"/><path class="cut" d="M1 19.2l6.5-3h9l6.5 3"/><path class="cut wide" d="M12 8.5v2.7"/>',
  'taj-mahal':
    '<path d="M12 2c.3 2.2 4.8 3.9 4.8 7.4 0 1.2-.5 2.1-1.1 2.8H18v9.3h-3.5V17a2.5 2.5 0 0 0-5 0v4.5H6v-9.3h2.3c-.6-.7-1.1-1.6-1.1-2.8C7.2 5.9 11.7 4.2 12 2z"/><path d="M2 8l1-2 1 2v13.5H2zM20 8l1-2 1 2v13.5h-2z"/>',
  'statue-of-liberty':
    '<path d="M9 10h5l2.3 12H6.7z"/><circle cx="11.3" cy="7" r="2"/><path class="line" d="M13.5 11 17 5M8.3 5.4 7 4.3M10 4.2l-.5-1.7M12.5 4.2l.5-1.7"/><path d="M17.3 1c1.5 1.5 1.5 3.3 0 4.3-1.5-1-1.5-2.8 0-4.3z"/>',
  'machu-picchu':
    '<path d="M14.5 2c1.7 1.5 3.5 6 5.5 10.5H8.5C11 10 12.5 3.5 14.5 2z"/><path d="M6 14h15v2H6zM3.5 17.2H22v2H3.5zM1 20.4h22v2H1z"/>',
  'christ-the-redeemer':
    '<circle cx="12" cy="3.7" r="2"/><path d="M1 7h22v2.6l-7.2 1.2L16.5 22h-9l.7-11.2L1 9.6z"/>',
  colosseum:
    '<path d="M1.5 21V9.5C5 6.5 11 5.5 15 6v3.5c3 .2 5.5 1 7.5 2V21z"/><path class="cut" d="M2 14.2c6-1.4 14-1.4 20 0"/><path class="cut wide" d="M5.5 21v-3.3M10 21v-3.5M14.5 21v-3.5M19 21v-3.3M5.5 11.8v-1M10 11v-1.5"/>',
  'sydney-opera-house':
    '<path d="M1.5 17.5C2 12.8 4.3 9.8 7.8 8.3c.8 3.3.3 6.5-.8 9.2zM8.2 17.5C9.4 11.5 12 7.5 16 5c1.4 4.5.7 9-.9 12.5zM16.4 17.5c1-4 2.9-6.5 6-8 .7 3 .2 5.8-.7 8z"/><path d="M1 19h22v2.2H1z"/>',
  'mount-fuji':
    '<path d="M9 5h6l2.5 4.7-2.3 1.5-1.7-1.5-1.5 1.8-1.5-1.8-1.7 1.5-2.3-1.5z"/><path d="m5.7 11.4 3.2 2 1.6-1.4 1.5 1.8 1.5-1.8 1.6 1.4 3.2-2L23.5 20.5H.5z"/>',
  'easter-island':
    '<path d="M8 2h8.5l.7 6.5 2 5-2 1.2.2 2.8-2.2 1V22H6.5l.8-8z"/><path class="cut wide" d="M12.3 9.3h4"/><path class="cut" d="M14 15.7h3M9.5 9v5"/>',
  'angkor-wat':
    '<path d="M12 1.5c2 2.7 3 5.3 3 9v5H9v-5c0-3.7 1-6.3 3-9zM4.8 7c1.5 2 2.3 4 2.3 6.5v2H2.5v-2C2.5 11 3.3 9 4.8 7zM19.2 7c1.5 2 2.3 4 2.3 6.5v2h-4.6v-2c0-2.5.8-4.5 2.3-6.5z"/><path d="M2 16.7h20v2H2zM.5 20h23v2H.5z"/>',
  'golden-gate-bridge':
    '<path d="M5.5 3h2.5v18.5H5.5zM16 3h2.5v18.5H16zM.5 15h23v2.3H.5z"/><path class="line" d="M.7 13Q5 11 6.7 4 12 21 17.3 4 19 11 23.3 13"/>',
  kilimanjaro:
    '<path d="M8 8.5 10 7l2 .8L14 7l2.2 1.6 1.3 2-2.5 1-1.5-.9-1.5 1.3-1.7-1.2-1.6 1.1-2.2-1.3z"/><path d="m5.3 12.2 3.5 1.8 1.6-1.2 1.6 1.2 1.6-1.3 1.5 1 3.5-1.4L23.5 19.5H.5z"/>',
  uluru:
    '<path d="M1 18.5c.2-4.8 1.8-8.6 5-9.3 4.2-1 9.8-1 12.5.3 2.8 1.3 4.2 5 4.5 9z"/><path class="cut" d="M6.5 11.5c-.8 2-1 4-1 7M11 11c-.5 2-.7 4.5-.6 7.5M15.5 11.3c.5 2 .7 4 .6 7.2"/>',
  stonehenge:
    '<path d="M1 6h10v3.2H1zM13 6h10v3.2H13zM2 10.3h2.9V21H2zM7.1 10.3H10V21H7.1zM14 10.3h2.9V21H14zM19.1 10.3H22V21h-2.9z"/>',
  'grand-canyon':
    '<path d="M.5 4.5h7V9h1.7v5h1.6v7.5H.5zM23.5 4.5h-6V9h-1.7v5h-1.9v7.5h9.6z"/><path class="cut" d="M.5 9h7M.5 14h9M17.5 9h6M15 14h8.5"/>',
} satisfies Record<string, string>
