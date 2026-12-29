/* Pictogrammes par thème (vélo, piéton, voiture…), affichés dans l'en-tête des cartes et sur les chiffres clés.
   Un seul jeu de dessins ; chaque indicateur y renvoie par son identifiant. */
(function () {
  "use strict";
  const D = {
    accident: '<path d="M12 3.5l9 15.5H3z"/><path d="M12 10v4"/><path d="M12 16.8v.1"/>',
    tue: '<path d="M12 3v18M6 9h12"/>',
    lit: '<path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="1.7"/>',
    pansement: '<g transform="rotate(-40 12 12)"><rect x="2.5" y="8.5" width="19" height="7" rx="3.5"/><rect x="9" y="8.5" width="6" height="7"/></g>',
    pourcent: '<path d="M18 5L6 19"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>',
    entonnoir: '<path d="M3.5 5h17l-6.5 7.5V19l-4-2v-4.5z"/>',
    calendrier: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    tendance: '<path d="M3 19h18M5 15l4-4 3 3 6-7"/>',
    horloge: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
    soleil: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
    repere: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
    route: '<path d="M8 3L5 21M16 3l3 18M12 4v3M12 10.5v3M12 17v3"/>',
    vitesse: '<path d="M4 17a8.5 8.5 0 1 1 16 0"/><path d="M12 17l4-6"/><circle cx="12" cy="17" r="1"/>',
    carrefour: '<path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6"/>',
    mairie: '<path d="M3 21h18M5 21V10M19 21V10M9 21V10M15 21V10M2.5 10L12 4l9.5 6z"/>',
    axe: '<path d="M3 18h18"/><path d="M6 18v-5M10 18V8M14 18v-3M18 18v-7"/>',
    personnes: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.3"/><path d="M16 14.2A5 5 0 0 1 21 20"/>',
    femme: '<circle cx="12" cy="9" r="5"/><path d="M12 14v7M9 18h6"/>',
    bouclier: '<path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6z"/><path d="M8.7 12l2.5 2.5L15.5 10"/>',
    mallette: '<rect x="3" y="7.5" width="18" height="12" rx="2"/><path d="M9 7.5V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5v2M3 13h18"/>',
    choc: '<path d="M12 3l1.8 4.6 4.7-2.1-2.1 4.7L21 12l-4.6 1.8 2.1 4.7-4.7-2.1L12 21l-1.8-4.6-4.7 2.1 2.1-4.7L3 12l4.6-1.8-2.1-4.7 4.7 2.1z"/>',
    manoeuvre: '<path d="M7 20v-8a4 4 0 0 1 4-4h7M15 4l3 4-3 4"/>',
    arbre: '<path d="M12 21v-6"/><path d="M12 3.5c-3.5 0-6 2.5-6 5.5 0 2 1 3.4 2.5 4 .3.1.5.4.5.7h6c0-.3.2-.6.5-.7 1.5-.6 2.5-2 2.5-4 0-3-2.5-5.5-6-5.5z"/>',
    cible: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
    voiture: '<path d="M4 15v-3l1.7-4.3A2 2 0 0 1 7.6 6.5h8.8a2 2 0 0 1 1.9 1.2L20 12v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M4 12h16"/><circle cx="7.5" cy="16.5" r="1.7"/><circle cx="16.5" cy="16.5" r="1.7"/>',
    moto: '<circle cx="6" cy="16.5" r="3"/><circle cx="18" cy="16.5" r="3"/><path d="M6 16.5l3.5-6h4.5l4 6M9.5 10.5L8 7.5H5.5M14 10.5l1-3h2.5"/>',
    velo: '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-6.5h6L18 16M10 9.5l1.5 6.5L16 9.5M8.5 9.5h3M16 9.5l-1-3h2.5"/>',
    pieton: '<circle cx="12.5" cy="4.5" r="2"/><path d="M12.4 7.5l-1 6.5-3 7M11.4 14l3.1 3 .5 4M12.2 9l-3.2 3M12.2 9l3.3 3"/>',
    trottinette: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.5 18h7M18 18L16 5M13.5 5h5"/>',
    pluie: '<path d="M7 15a4 4 0 0 1 .5-8 5.5 5.5 0 0 1 10.5 1.5A3.3 3.3 0 0 1 17.5 15z"/><path d="M8 18l-1 2.5M12 18l-1 2.5M16 18l-1 2.5"/>',
    goutte: '<path d="M12 3.5s-5 5.5-5 9a5 5 0 0 0 10 0c0-3.5-5-9-5-9z"/>',
    pont: '<path d="M3 20h18M5 20v-7a7 7 0 0 1 14 0v7M9 20v-7M15 20v-7"/>',
  };
  const DE = {
    G01: "accident", G02: "tue", G03: "lit", G04: "pansement", G05: "pourcent", G06: "pourcent", G07: "entonnoir", G08: "tue",
    Q01: "calendrier", Q02: "tendance", Q03: "calendrier", Q04: "horloge", Q05: "soleil", Q06: "calendrier", Q07: "tendance",
    O02: "repere", O03: "repere", O04: "route", O05: "route", O06: "vitesse", O07: "carrefour", O08: "mairie", O09: "axe", O11: "axe",
    U01: "personnes", U02: "femme", U03: "personnes", U04: "bouclier", U05: "mallette",
    C01: "choc", C02: "manoeuvre", C03: "arbre", C04: "cible",
    V01: "voiture", V02: "voiture", V03: "moto", V04: "velo", V05: "pieton", V06: "trottinette",
    K01: "pluie", K02: "goutte", K03: "pont",
  };
  const nom = (id) => DE[id] || null;
  const interieur = (id) => D[DE[id]] || "";
  /* pictogramme autonome (HTML) ; taille en pixels */
  const html = (id, taille) => D[DE[id]]
    ? `<svg class="pic" width="${taille || 20}" height="${taille || 20}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${D[DE[id]]}</svg>`
    : "";
  /* pictogramme imbriqué dans un dessin SVG, en haut à gauche */
  const dansSvg = (id, x, y, taille) => D[DE[id]]
    ? `<svg class="pic-k" x="${x}" y="${y}" width="${taille}" height="${taille}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${D[DE[id]]}</svg>`
    : "";
  window.Pictos = { nom, interieur, html, dansSvg };
})();
