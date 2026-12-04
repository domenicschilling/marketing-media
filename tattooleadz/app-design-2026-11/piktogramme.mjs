// Motiv-Piktogramme für Variante B (Linien im Flash-Stil, 24er Raster, Strich 1,6, runde Enden).
// Später als Vektor-Assets (SVG, „Preserve Vector Data“, Template) in die App. Zuordnung über Stichworte wie heute in RequestFacts.motifSymbol.
export const PIKTO = {
  rose: `<path d="M7 9.2c0-2.9 2.3-4.8 5-4.8s5 1.9 5 4.8c0 2.8-2.2 4.6-5 4.6S7 12 7 9.2Z"/><path d="M8.8 8.2c1.2-2 5.4-2 6.4.2M9.4 11.2c1 1.3 4.2 1.3 5.2-.4"/><path d="M12 7.4c-1 0-1.5.6-1.5 1.3 0 .7.6 1.2 1.3 1.2.6 0 1-.4 1-.9"/><path d="M12 13.8v6.4"/><path d="M12 17.3c-1.4-1.6-3.4-2-5-1.2 1.1 1.7 3.2 2.1 5 1.2Z"/><path d="M12 15.9c1.2-1.2 2.9-1.4 4.2-.7-.9 1.4-2.7 1.7-4.2.7Z"/>`,
  motte: `<path d="M12 7.6v10.2"/><path d="M12 9.2C10.3 6 4.2 4.6 4.2 8.8c0 2.6 3.4 3.6 7.8 2.4"/><path d="M12 9.2c1.7-3.2 7.8-4.6 7.8-.4 0 2.6-3.4 3.6-7.8 2.4"/><path d="M12 12.4c-2.6-.4-6 .9-5.6 3.4.3 2.1 3.6 1.7 5.6-1.6"/><path d="M12 12.4c2.6-.4 6 .9 5.6 3.4-.3 2.1-3.6 1.7-5.6-1.6"/><path d="M11.4 7.7 9.6 4.4M12.6 7.7l1.8-3.3"/>`,
  sonneMond: `<circle cx="12" cy="12" r="4.4"/><path d="M12 3.2v2M12 18.8v2M3.2 12h2M18.8 12h2M5.8 5.8l1.4 1.4M16.8 16.8l1.4 1.4M5.8 18.2l1.4-1.4M16.8 7.2l1.4-1.4"/><path d="M12 7.6a4.4 4.4 0 0 0 0 8.8 6 6 0 0 1 0-8.8Z" fill="currentColor" stroke="none"/>`,
  kompass: `<circle cx="12" cy="12" r="8.2"/><path d="M12 6.4 14 12l-2 5.6-2-5.6Z"/><path d="M12 6.4 14 12h-4Z" fill="currentColor" stroke="none"/><path d="M12 2.2v1.6M12 20.2v1.6M2.2 12h1.6M20.2 12h1.6"/>`,
  mandala: `<circle cx="12" cy="12" r="2.2"/>${[0,45,90,135,180,225,270,315].map(a=>`<path transform="rotate(${a} 12 12)" d="M12 9.6c-1.2-1.6-1.2-3.6 0-5.2 1.2 1.6 1.2 3.6 0 5.2Z"/>`).join('')}<circle cx="12" cy="12" r="8.6" stroke-dasharray="0.1 2.25"/>`,
  schrift: `<path d="M12 3.4 16.6 11 12 20.6 7.4 11Z"/><path d="M12 11v9.6"/><circle cx="12" cy="11" r="1.3"/><path d="M9.4 6.4h5.2"/>`,
  wolf: `<path d="M6.2 4.6 9 9h6l2.8-4.4 1 7.2-3.6 5.6L12 19.8l-3.2-2.4-3.6-5.6Z"/><path d="M9.6 12.4h.01M14.4 12.4h.01" stroke-width="2.2"/><path d="M11 16h2l-1 1.2Z" fill="currentColor"/>`,
  anker: `<circle cx="12" cy="5.4" r="1.8"/><path d="M12 7.2v13"/><path d="M8.6 10.2h6.8"/><path d="M5.2 14.2c0 3.4 3 6 6.8 6s6.8-2.6 6.8-6"/><path d="m4 15.4 1.2-1.4 1.6 1.2M20 15.4 18.8 14l-1.6 1.2"/>`,
  blume: `<circle cx="12" cy="9" r="1.8"/>${[0,72,144,216,288].map(a=>`<path transform="rotate(${a} 12 9)" d="M12 7.2c-1.6-1.4-1.6-3.4 0-4.4 1.6 1 1.6 3 0 4.4Z"/>`).join('')}<path d="M12 10.8v9.4"/><path d="M12 16c-1.6-1.4-3.6-1.4-4.8-.6 1.2 1.4 3.2 1.6 4.8.6Z"/>`,
  welle: `<path d="M3.6 16.4c1.6 0 2.4-1.2 3.4-1.2s1.8 1.2 3.4 1.2 2.4-1.2 3.4-1.2 1.8 1.2 3.4 1.2 2.2-1.2 3.2-1.2"/><path d="M4 13c0-4.4 3.4-8 7.8-8 2.6 0 4.6 1.4 5.2 3.4-1.8-1-4-.4-4.6 1.4-.6 2 1 3.4 2.6 3.2"/>`,
};

// Stichworte → Piktogramm (Erweiterung der bisherigen Tabelle; sonst „Motiv offen“)
export function piktoFuer(motiv) {
  if (!motiv) return null;
  const m = motiv.toLowerCase();
  const t = [
    [['rose', 'rosen'], 'rose'], [['motte', 'schmetterling', 'falter'], 'motte'], [['sonne', 'mond'], 'sonneMond'],
    [['kompass'], 'kompass'], [['mandala'], 'mandala'], [['schrift', 'lettering', 'name', 'zitat', 'spruch'], 'schrift'],
    [['wolf', 'hund'], 'wolf'], [['anker', 'schiff'], 'anker'], [['blume', 'blüte', 'strauß', 'lotus'], 'blume'], [['japan', 'welle', 'koi'], 'welle'],
  ];
  return t.find(([k]) => k.some((x) => m.includes(x)))?.[1] ?? null;
}

export const svg = (name, size = 24) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PIKTO[name]}</svg>`;
