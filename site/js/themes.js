/* Thèmes de couleurs au choix du client.
   Un thème change : la couleur principale (boutons, liens, sélections), la teinte du fond et l'ordre des couleurs des graphiques.
   Reprise du site de démonstration d'origine. Les ordres de couleurs ont été validés (séparation des couleurs pour les daltoniens, clair et sombre) : ne pas les modifier à la légère.
   Le thème « Océan » est celui du site : aucune variable n'est alors forcée, la feuille de style s'applique telle quelle. */
(function () {
  'use strict';

  // teintes de base (clair / sombre) — mêmes valeurs que les couleurs de la feuille de style
  const L = { blue: '#257de0', orange: '#f47230', teal: '#00b894', amber: '#f2a600', pink: '#ee7fac', green: '#008a17', violet: '#6a4ce2', red: '#ec4647', rose: '#d6336c' };
  const D = { blue: '#338ced', orange: '#e76624', teal: '#00a888', amber: '#d28e05', pink: '#e24d8b', green: '#0aac23', violet: '#9887ef', red: '#eb6263', rose: '#e8589a' };

  const THEMES = [
    { id: 'ocean', nom: 'Océan', desc: 'Bleu sobre et rassurant. Le thème de départ.', order: 'blue orange teal amber pink green violet red' },
    { id: 'lagon', nom: 'Lagon', desc: 'Turquoise frais, inspiré du lagon.', order: 'teal orange blue amber pink green violet red',
      light: { brand: '#0b7a75', h: '#086560', soft: '#e0f5f2', focus: '#0b7a75', bg: '#f1f7f7', land: '#e4eeee' },
      dark: { brand: '#3cc9b4', h: '#6fdac9', soft: '#12302d', focus: '#6fdac9', bg: '#0a1010', land: '#1d2828' } },
    { id: 'corail', nom: 'Corail', desc: 'Orangé chaleureux et dynamique.', order: 'orange teal amber pink blue green violet red',
      light: { brand: '#b83e0b', h: '#9c3409', soft: '#fdece3', focus: '#b83e0b', bg: '#fbf5f1', land: '#f3e8e0' },
      dark: { brand: '#ff9a6b', h: '#ffb592', soft: '#3a2216', focus: '#ffb592', bg: '#110d0b', land: '#2a221d' } },
    { id: 'foret', nom: 'Forêt', desc: 'Vert posé, pour une image naturelle.', order: 'green blue orange teal amber pink violet red',
      light: { brand: '#19713a', h: '#135a2e', soft: '#e3f3e8', focus: '#19713a', bg: '#f2f7f3', land: '#e5eee7' },
      dark: { brand: '#5fd08a', h: '#86dfa6', soft: '#12301e', focus: '#86dfa6', bg: '#0a100c', land: '#1e2822' } },
    { id: 'violet', nom: 'Violet', desc: 'Indigo moderne et créatif.', order: 'violet orange teal amber pink green blue red',
      light: { brand: '#5b3fd0', h: '#4a30b3', soft: '#eeeafd', focus: '#5b3fd0', bg: '#f6f4fb', land: '#ebe8f4' },
      dark: { brand: '#a99bf3', h: '#c2b8f7', soft: '#25203f', focus: '#c2b8f7', bg: '#0d0c12', land: '#25222f' } },
    { id: 'rose', nom: 'Rose', desc: 'Rose soutenu, doux et expressif.', order: 'rose orange teal amber blue green violet red',
      light: { brand: '#b8265f', h: '#9a1f50', soft: '#fde8f0', focus: '#b8265f', bg: '#fbf4f7', land: '#f2e6ec' },
      dark: { brand: '#f27fb0', h: '#f69bc3', soft: '#3b1a29', focus: '#f69bc3', bg: '#110c0f', land: '#2a2024' } },
  ];
  const byId = {}; THEMES.forEach((t) => { byId[t.id] = t; });

  const colors = (t, dark) => t.order.split(' ').map((k) => (dark ? D : L)[k]);
  const VARS = ['--brand', '--brand-h', '--brand-soft', '--focus', '--bg', '--land', '--s1', '--s2', '--s3', '--s4', '--s5', '--s6', '--s7', '--s8'];
  // applique un thème ; dark = le site est-il en affichage sombre ?
  function apply(id, dark) {
    const t = byId[id] || byId.ocean, root = document.documentElement;
    root.setAttribute('data-palette', t.id);
    VARS.forEach((v) => root.style.removeProperty(v));
    if (t.id === 'ocean') return t;
    const p = dark ? t.dark : t.light, s = colors(t, dark);
    root.style.setProperty('--brand', p.brand); root.style.setProperty('--brand-h', p.h); root.style.setProperty('--brand-soft', p.soft);
    root.style.setProperty('--focus', p.focus); root.style.setProperty('--bg', p.bg); root.style.setProperty('--land', p.land);
    s.forEach((c, i) => root.style.setProperty('--s' + (i + 1), c));
    return t;
  }
  // couleurs de l'aperçu d'un thème (indépendant du thème actif) : brand, fond, 4 couleurs de séries
  function swatch(id, dark) {
    const t = byId[id] || byId.ocean, s = colors(t, dark);
    const p = t.id === 'ocean' ? (dark ? { brand: '#6aabf1', bg: '#0b0d10' } : { brand: '#2370cd', bg: '#f4f6f9' }) : (dark ? t.dark : t.light);
    return { brand: p.brand, bg: p.bg, series: s.slice(0, 4) };
  }
  window.THEMES = { list: THEMES, apply: apply, swatch: swatch, has: (id) => !!byId[id] };
})();
