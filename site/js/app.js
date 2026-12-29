/* Application : parcours en trois temps, bibliothèque, tableau de bord composable, aide, exports.
   Aucun calcul métier : tout vient des fichiers site/data/*.json produits par construction/construire.py. */
(function () {
  "use strict";
  const F = window.Fmt, V = window.Visuels, esc = F.esc;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const CLE = "accidents-route-v1";

  const PROFILS = [
    { id: "collectivite", court: "Collectivité", nom: "Élu ou responsable de collectivité", pic: "M4 20V9l8-5 8 5v11M9 20v-6h6v6",
      desc: "Où, quand et sur quelles routes les accidents graves se concentrent.",
      cartes: ["G01", "G02", "G08", "G05", "Q02", "Q07", "O08", "O05", "Q04"] },
    { id: "curieux", court: "Grand public", nom: "Grand public ou journaliste", pic: "M4 5h16v14H4zM8 9h8M8 13h8",
      desc: "Une vue d'ensemble : combien d'accidents, quand, qui est touché, avec quels véhicules.",
      cartes: ["G01", "G02", "G03", "G08", "Q02", "G07", "Q01", "V03", "V04", "V05", "V06"] },
    { id: "vulnerables", court: "Usagers vulnérables", nom: "Piétons, cyclistes et deux-roues", pic: "M5 17a3 3 0 100-.1M19 17a3 3 0 100-.1M5 17l4-8h5l5 8M9 9l-1-3",
      desc: "Les usagers les plus exposés : gravité, équipements de sécurité, véhicules impliqués.",
      cartes: ["V03", "V04", "V05", "V06", "V02", "U03", "U04", "K02", "U01"] },
    { id: "analyste", court: "Analyste", nom: "Analyste de données", pic: "M4 19V5M4 19h16M8 15l3-4 3 2 4-6",
      desc: "Un tableau large pour explorer les circonstances, les conditions et les types de collision.",
      cartes: ["G01", "G05", "Q06", "Q03", "O03", "O06", "O09", "C01", "C02", "K01", "K03", "V01", "U01"] },
    { id: "vide", court: "Page blanche", nom: "Page blanche", pic: "M12 5v14M5 12h14",
      desc: "Je compose mon tableau de bord moi-même à partir de la bibliothèque.", cartes: [] },
  ];
  const STYLES = [
    { id: "classique", nom: "Classique", desc: "Angles arrondis et ombres légères : le rendu par défaut." },
    { id: "plat", nom: "Plat", desc: "Angles francs, aucune ombre, traits nets. Sobre et très lisible." },
    { id: "doux", nom: "Doux", desc: "Grands arrondis, ombres diffuses, boutons en pastille." },
    { id: "compact", nom: "Compact", desc: "Textes et marges réduits : plus de cartes visibles d'un coup." },
  ];
  const TAILLES = ["s", "m", "l"];
  const NOM_TAILLE = { s: "Petite", m: "Moyenne", l: "Large" };
  const LIMITES = [
    "Ces chiffres décrivent des accidents, ils n'en expliquent pas les causes : aucune responsabilité ne peut en être déduite.",
    "Les données sont anonymisées et agrégées. Les petits effectifs (moins de 5) sont signalés : ils ne forment pas une tendance.",
    "Depuis 2018, la qualification de « blessé hospitalisé » n'est pas comparable à celle des années précédentes (changement de saisie des forces de l'ordre) ; l'indicateur n'est plus labellisé depuis 2019.",
    "Seuls les accidents corporels relevés par les forces de l'ordre sont comptés : les accidents purement matériels n'y figurent pas.",
    "Les nombres sont bruts, sauf le taux de mortalité, rapporté aux habitants. Aucun indicateur ne tient compte du trafic : un territoire de passage ou touristique peut avoir un taux élevé.",
    "Les valeurs « non renseigné » sont comptées à part et affichées, jamais effacées.",
  ];

  let META, CAT, IND = {}, S;
  const CACHE = {};
  const enTableau = new Set();

  /* ------------------------------------------------------------ état */
  function etatInitial() {
    return { etape: 1, profil: null, periode: String(META.annees[META.annees.length - 1]), territoire: "FR", commune: "", onglets: [], onglet: 0, theme: "auto",
             palette: "ocean", style: "classique", biblioFerme: false };
  }
  function charge() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(CLE)); } catch (e) { /* ignoré */ }
    const base = etatInitial();
    if (!s || typeof s !== "object") return base;
    if (!META.periodes.some((p) => p.id === s.periode)) s.periode = base.periode;
    if (!META.territoires.some((t) => t.id === s.territoire)) s.territoire = "FR";
    if (typeof s.commune !== "string" || !s.territoire.startsWith("d")) s.commune = "";
    s.onglets = (Array.isArray(s.onglets) ? s.onglets : []).map((o) => ({
      nom: String(o.nom || "Mon tableau de bord"),
      cartes: (o.cartes || []).filter((c) => IND[c.id]).map((c) => ({ id: c.id, taille: TAILLES.includes(c.taille) ? c.taille : IND[c.id].taille })),
    }));
    if (!s.onglets.length) s.profil = null;
    if (!window.THEMES.has(s.palette)) s.palette = "ocean";
    if (!STYLES.some((x) => x.id === s.style)) s.style = "classique";
    s.biblioFerme = !!s.biblioFerme;
    s.onglet = Math.min(Math.max(0, s.onglet | 0), Math.max(0, s.onglets.length - 1));
    return Object.assign(base, s);
  }
  function sauve() { try { localStorage.setItem(CLE, JSON.stringify(S)); } catch (e) { /* ignoré */ } }
  const ongletCourant = () => S.onglets[S.onglet];
  const annoncer = (m) => { $("#annonce").textContent = ""; setTimeout(() => { $("#annonce").textContent = m; }, 30); };
  const nomTerritoire = (id) => META.territoires.find((t) => t.id === id).nom;
  /* Communes : un fichier par département (data/communes/<dep>.json), chargé quand on choisit un département. */
  const COMDATA = {}, COMPROM = {}, NOMCOM = {};
  function chargerCommunes(dep) {
    if (!COMPROM[dep]) COMPROM[dep] = json(`data/communes/${dep}.json`).then((d) => { COMDATA[dep] = d; d.communes.forEach(([c, n]) => { NOMCOM[c] = n; }); return d; });
    return COMPROM[dep];
  }
  const nomLieu = () => (S.commune && NOMCOM[S.commune] ? `${NOMCOM[S.commune]} · ${nomTerritoire(S.territoire)}` : nomTerritoire(S.territoire));
  const nomPeriode = (id) => META.periodes.find((p) => p.id === id).nom;

  async function json(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url} : ${r.status}`);
    return r.json();
  }
  function charger(id) {
    if (!CACHE[id]) CACHE[id] = json(`data/${id}.json`);
    /* une commune est choisie : on attend aussi le fichier de son département */
    return S && S.commune ? Promise.all([CACHE[id], chargerCommunes(S.territoire.slice(1))]).then((r) => r[0]) : CACHE[id];
  }

  /* ------------------------------------------------------------ thème */
  const sombre = () => S.theme === "sombre" || (S.theme === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  function appliqueTheme() {
    const r = document.documentElement;
    if (S.theme === "clair") r.dataset.theme = "light";
    else if (S.theme === "sombre") r.dataset.theme = "dark";
    else delete r.dataset.theme;
    renderTop();
    appliqueApparence();
  }
  /* Couleurs (6 thèmes validés) et mise en forme (4 styles) : choix propre au visiteur, mémorisé dans le navigateur. */
  function appliqueApparence() {
    window.THEMES.apply(S.palette, sombre());
    if (S.style === "classique") document.documentElement.removeAttribute("data-style");
    else document.documentElement.setAttribute("data-style", S.style);
  }

  /* ------------------------------------------------------------ apparence : couleurs et mise en forme */
  const COCHE = '<svg width="13" height="13" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10.5l4 4 8-9"/></svg>';
  function apercuCouleurs(id, dark) {
    const c = window.THEMES.swatch(id, dark), barres = [[10, 30], [30, 18], [50, 38], [70, 24]];
    return `<svg viewBox="0 0 120 62" width="100%" role="presentation" aria-hidden="true"><rect width="120" height="62" fill="${c.bg}"/>${barres.map((b, i) => `<rect x="${b[0]}" y="${52 - b[1]}" width="14" height="${b[1]}" rx="3" fill="${c.series[i]}"/>`).join("")}<rect x="94" y="10" width="18" height="8" rx="4" fill="${c.brand}"/><path d="M8 20L28 14L48 22L68 10L88 16" fill="none" stroke="${c.series[0]}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  function apercuStyle(id) {
    const c = window.THEMES.swatch(S.palette, sombre()), fond = "fill:var(--surface);";
    const grandes = [[8, 8, 50, 46], [62, 8, 50, 46]];
    const bloc = (b, rx, extra) => `<rect x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}" rx="${rx}" style="${fond}${extra}"/>`;
    const six = [[4, 5], [43, 5], [82, 5], [4, 33], [43, 33], [82, 33]];
    const cartes = {
      classique: grandes.map((b) => bloc(b, 8, "stroke:var(--grid);filter:drop-shadow(0 2px 3px rgba(16,24,40,.18))")),
      plat: grandes.map((b) => bloc(b, 1.5, "stroke:var(--line)")),
      doux: grandes.map((b) => bloc(b, 13, "filter:drop-shadow(0 5px 6px rgba(16,24,40,.22))")),
      compact: six.map((b) => bloc([b[0], b[1], 34, 24], 4, "stroke:var(--grid)")),
    }[id];
    const hauteurs = [8, 15, 11, 20];
    const marques = id === "compact"
      ? six.map((b) => [0, 1, 2].map((k) => `<rect x="${b[0] + 6 + k * 8}" y="${b[1] + 20 - [6, 9, 13][k]}" width="5" height="${[6, 9, 13][k]}" rx="1" fill="${c.series[k]}"/>`).join("")).join("")
      : [[8, 8], [62, 8]].map((b, i) => `<rect x="${b[0] + 8}" y="${b[1] + 8}" width="26" height="5" rx="2" style="fill:var(--ink3)" opacity=".45"/>` + (i
        ? `<path d="M${b[0] + 8} ${b[1] + 38}L${b[0] + 20} ${b[1] + 28}L${b[0] + 30} ${b[1] + 33}L${b[0] + 42} ${b[1] + 20}" fill="none" stroke="${c.series[1]}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
        : hauteurs.map((h, k) => `<rect x="${b[0] + 8 + k * 9}" y="${b[1] + 38 - h}" width="6" height="${h}" rx="1.5" fill="${c.series[k]}"/>`).join(""))).join("");
    return `<svg viewBox="0 0 120 62" width="100%" role="presentation" aria-hidden="true"><rect width="120" height="62" style="fill:var(--bg)"/>${cartes.join("")}${marques}</svg>`;
  }
  function ouvrirApparence() {
    const dark = sombre();
    const corps = `<h3 class="th-sec">Couleurs</h3><div class="th-grid" role="radiogroup" aria-label="Thèmes de couleurs">${window.THEMES.list.map((t) => `<label class="th-opt"><input type="radio" name="th" value="${t.id}" ${t.id === S.palette ? "checked" : ""}/><span class="th-card"><span class="th-prev">${apercuCouleurs(t.id, dark)}</span><b>${esc(t.nom)}<span class="th-on">${IC.check} Actuel</span></b><small>${esc(t.desc)}</small></span></label>`).join("")}</div>
      <h3 class="th-sec">Mise en forme<small>Formes, ombres et densité des tableaux de bord.</small></h3><div class="th-grid th-st" role="radiogroup" aria-label="Styles de mise en forme">${STYLES.map((s) => `<label class="th-opt"><input type="radio" name="sty" value="${s.id}" ${s.id === S.style ? "checked" : ""}/><span class="th-card"><span class="st-prev">${apercuStyle(s.id)}</span><b>${esc(s.nom)}<span class="th-on">${IC.check} Actuel</span></b><small>${esc(s.desc)}</small></span></label>`).join("")}</div>`;
    const d = dlg(`
      <header class="dlg-h"><div><p class="eyebrow sm">Personnaliser</p><h2 id="dlg-t">Personnaliser l'apparence</h2><p class="dlg-s">Choisissez des couleurs et une mise en forme : les deux se combinent librement. Tout change tout de suite, sur tout le site et dans les exports.</p></div><button type="button" class="ghost icon" id="dlg-x" aria-label="Fermer">${IC.x}</button></header>
      <div class="dlg-b one">${corps}</div>
      <footer class="dlg-f"><button type="button" class="primary" id="th-ok"><span>Terminer</span></button></footer>`, true);
    $$('[name="th"]', d).forEach((r) => r.addEventListener("change", () => {
      S.palette = r.value; sauve(); appliqueApparence();
      $$(".st-prev", d).forEach((el, i) => { el.innerHTML = apercuStyle(STYLES[i].id); });
      annoncer("Couleurs : " + window.THEMES.list.find((t) => t.id === r.value).nom);
    }));
    $$('[name="sty"]', d).forEach((r) => r.addEventListener("change", () => {
      S.style = r.value; sauve(); appliqueApparence();
      annoncer("Mise en forme : " + STYLES.find((s) => s.id === r.value).nom);
    }));
    $("#dlg-x").onclick = $("#th-ok").onclick = () => d.close();
  }
  /* Fenêtre unique pour l'aide, l'apparence et l'export, comme dans la démo. */
  function dlg(html, etroit) {
    const d = $("#dlg"); $("#dlg-c").innerHTML = html; d.classList.toggle("narrow", !!etroit); d.showModal(); return d;
  }
  document.addEventListener("click", (e) => {
    const d = e.target;
    if (d.tagName === "DIALOG") { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); }
  });

  /* ------------------------------------------------------------ navigation */
  /* Page « Liste des indicateurs » : hors du parcours en trois étapes, avec sa propre adresse (#indicateurs). */
  const ANCRE_LISTE = "#indicateurs", TITRE = document.title;
  let listeOuverte = false;
  function allerListe(focus) {
    if (location.hash !== ANCRE_LISTE) history.pushState(null, "", ANCRE_LISTE);
    listeOuverte = true; document.title = "Liste des indicateurs · Accidents de la route";
    [1, 2, 3].forEach((k) => { $("#vue-" + k).hidden = true; });
    $("#vue-4").hidden = false;
    renderTop(); vue4(); window.scrollTo(0, 0);
    if (focus !== false) { const h = $("#t4"); h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  function aller(n, focus) {
    if (n > 1 && !S.onglets.length) n = 1;
    listeOuverte = false; $("#vue-4").hidden = true; document.title = TITRE;
    if (location.hash === ANCRE_LISTE) history.pushState(null, "", location.pathname + location.search);
    S.etape = n;
    sauve();
    [1, 2, 3].forEach((k) => { $("#vue-" + k).hidden = k !== n; });
    renderTop();
    if (n === 1) vue1(); else if (n === 2) vue2(); else vue3();
    window.scrollTo(0, 0);
    if (focus !== false) { const h = $("#vue-" + n + " h1, #vue-" + n + " h2"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
  }

  /* ------------------------------------------------------------ barre supérieure (même structure que la démo) */
  function renderTop() {
    const etapes = [[1, "Point de vue"], [2, "Tableau de bord"], [3, "Données utilisées"]], idx = listeOuverte ? -1 : S.etape - 1;
    const p = PROFILS.find((x) => x.id === S.profil);
    const dis = (k) => (k > 1 && !S.onglets.length ? " disabled" : "");
    $("#top").innerHTML = `
      <a class="skip" href="#principal">Aller au contenu</a>
      <button class="brand" type="button" data-go="1" aria-label="Accueil"><span class="logo" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 26 26"><rect width="26" height="26" rx="7" fill="var(--brand)"/><path d="M5 19l5-8 4 5 3-4 4 7z" fill="#fff"/></svg></span><span class="brand-t"><strong>Accidents de la route</strong><small>Indicateurs de sécurité routière</small></span></button>
      <nav class="steps" aria-label="Étapes"><ol>${etapes.map(([k, nom]) => `<li><button type="button" data-go="${k}"${dis(k)} class="${k - 1 === idx ? "on" : k - 1 < idx ? "done" : ""}"${k - 1 === idx ? ' aria-current="step"' : ""}><span class="n">${k - 1 < idx ? IC.check : k}</span><span class="l">${nom}</span></button></li>`).join("")}</ol></nav>
      <div class="top-r">
        ${p ? `<button type="button" class="chip-sect" data-go="1" title="Changer de point de vue"><span class="chip-i" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${p.pic}"/></svg></span><span>${esc(p.court)}</span></button>` : ""}
        <button type="button" class="ghost kbd-btn${listeOuverte ? " on" : ""}" data-liste aria-label="Liste des indicateurs"${listeOuverte ? ' aria-current="page"' : ""}>${IC.liste}<span class="hide-s">Indicateurs</span></button>
        <button type="button" class="ghost kbd-btn" id="open-cmd" aria-label="Rechercher un indicateur (Ctrl+K)">${IC.search}<span class="hide-s">Rechercher</span><kbd>Ctrl K</kbd></button>
        <button type="button" class="ghost kbd-btn" id="palette" aria-haspopup="dialog" aria-label="Personnaliser l'apparence : couleurs et mise en forme">${IC.palette}<span class="hide-s">Apparence</span></button>
        <button type="button" class="ghost icon" id="theme" aria-label="Basculer le thème clair ou sombre" title="Thème">${sombre() ? IC.sun : IC.moon}</button>
      </div>`;
  }

  /* ------------------------------------------------------------ vue 1 : point de vue */
  let peekN = 0;
  function vue1() {
    const el = $("#vue-1"), an = META.annees;
    const carte = (p) => {
      const n = p.cartes.length ? p.cartes.length + " indicateurs pour commencer" : "Aucun indicateur au départ";
      return `<button type="button" class="act ${S.profil === p.id ? "sel" : ""}" data-profil="${p.id}" aria-label="${esc(p.nom)} : ${n}">
        <span class="act-i" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${p.pic}"/></svg></span>
        <span class="act-t">${esc(p.nom)}</span><span class="act-d">${esc(p.desc)}</span><span class="act-n">${n}</span></button>`;
    };
    el.innerHTML = `
      <section class="hero"><div class="hero-in">
        <div class="hero-l">
          <p class="eyebrow">${IC.spark} ${META.fictif ? "Données fictives de démonstration" : "Données de l'ONISR, " + an[0] + " à " + an[an.length - 1]}</p>
          <h1 id="t1">Les accidents de la route, <em>indicateur par indicateur.</em></h1>
          <p class="lede">Choisissez le point de vue qui vous ressemble : il prépare un premier tableau de bord que vous pourrez ensuite modifier librement. Chaque indicateur s'accompagne d'une aide qui explique sa définition, sa formule et la façon de le lire.</p>
          <p class="hero-n"><b>${CAT.indicateurs.length}</b> indicateurs dans le catalogue<span aria-hidden="true"> · </span><b>${CAT.familles.length}</b> familles : ${CAT.familles.map((f) => f.nom.toLowerCase()).join(", ")}, de ${an[0]} à ${an[an.length - 1]} <button type="button" class="hero-lk" data-liste>Voir la liste</button></p>
          <ol class="how"><li><b>1</b><span>Choisissez votre point de vue</span></li><li><b>2</b><span>Glissez vos indicateurs sur le tableau</span></li><li><b>3</b><span>Consultez les données utilisées</span></li></ol>
        </div>
        <div class="hero-r" aria-hidden="true"><div class="peek" id="peek"></div><p class="peek-n" id="peek-n"></p></div>
      </div></section>
      <section class="choose" aria-labelledby="choose-t">
        <div class="choose-h"><h2 id="choose-t">Quel est votre point de vue ?</h2><p>Survolez un point de vue pour en voir un aperçu. Vous pourrez toujours piocher dans tous les indicateurs.</p></div>
        <div class="acts">${PROFILS.map(carte).join("")}</div>
        <p class="legal">${META.fictif ? "Toutes les valeurs affichées sont fictives : elles imitent la structure des fichiers officiels de l'ONISR mais n'ont aucune valeur statistique." : "Source : base des accidents corporels de la circulation routière (ONISR, ministère de l'Intérieur, data.gouv.fr, Licence Ouverte)."} Le site décrit les accidents, il n'en explique pas les causes.</p>
      </section>`;
    peek(S.profil || "collectivite");
    $$(".act", el).forEach((b) => {
      b.addEventListener("mouseenter", () => peek(b.dataset.profil));
      b.addEventListener("focus", () => peek(b.dataset.profil));
      b.addEventListener("click", () => {
        const p = PROFILS.find((x) => x.id === b.dataset.profil);
        S.profil = p.id;
        S.onglets = [{ nom: p.id === "vide" ? "Mon tableau de bord" : p.nom, cartes: p.cartes.map((id) => ({ id, taille: IND[id].taille })) }];
        S.onglet = 0;
        aller(2);
      });
    });
  }
  /* Aperçu de trois indicateurs du point de vue survolé (même rendu que sur le tableau). */
  async function peek(pid) {
    const p = PROFILS.find((x) => x.id === pid), el = $("#peek"); if (!el) return;
    const bons = ["chiffre", "jauge", "courbe", "barres", "colonnes", "histogramme"];
    const ids = (p.cartes.length ? p.cartes : []).concat(["G01", "Q02", "O02"]).filter((id, i, a) => IND[id] && bons.includes(IND[id].visuel) && a.indexOf(id) === i).slice(0, 3);
    const n = ++peekN; $("#peek-n").textContent = p.nom + (META.fictif ? " (données fictives)" : "");
    const blocs = await Promise.all(ids.map(async (id, i) => {
      const m = IND[id], t = tranche(await charger(id)); if (!t || t.msg) return "";
      return `<div class="pk pk${i}"><div class="pk-t">${esc(m.nom)}</div><div class="pk-c">${V.rendre(m, t, Object.assign({}, contexteCarte(), { taille: "s" })).svg}</div></div>`;
    }));
    if (n === peekN && $("#peek") === el) el.innerHTML = blocs.join("");
  }

  /* ------------------------------------------------------------ vue 2 : bibliothèque + tableau (même structure que la démo) */
  let filtreBiblio = "", ongFam = "tous", derAnnee = "";
  const norm = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  function vue2() {
    derAnnee = /^\d{4}$/.test(S.periode) ? S.periode : String(META.annees[META.annees.length - 1]);
    $("#vue-2").innerHTML = `
      <div class="atelier${S.biblioFerme ? " lib-off" : ""}" id="atelier">
        <aside class="lib" id="lib" aria-label="Bibliothèque d'indicateurs">
          <div class="lib-rail">
            <button type="button" class="ghost icon" id="lib-expand" aria-controls="lib-panel" aria-expanded="${!S.biblioFerme}" aria-label="Déployer la bibliothèque d'indicateurs" title="Déployer la bibliothèque">${IC.panel}</button>
            <span class="rail-n" id="rail-n" title="Indicateurs sur le tableau" role="img" aria-label=""></span>
            <span class="rail-t" aria-hidden="true">Bibliothèque</span>
          </div>
          <div class="lib-panel" id="lib-panel">
            <div class="lib-h">
              <div class="lib-t"><h2>Bibliothèque</h2><button type="button" class="ghost icon" id="lib-collapse" aria-controls="lib-panel" aria-expanded="${!S.biblioFerme}" aria-label="Replier la bibliothèque d'indicateurs" title="Replier la bibliothèque">${IC.panel}</button></div>
              <p class="lib-s">Glissez un indicateur sur le tableau, ou utilisez <b>Ajouter</b>.</p>
              <label class="srch">${IC.search}<span class="sr">Filtrer les indicateurs</span><input id="q" type="search" placeholder="Filtrer : tués, nuit, vélo…" autocomplete="off" value="${esc(filtreBiblio)}" /></label>
              <div class="tabs" role="tablist" id="tabs" aria-label="Familles d'indicateurs"></div>
            </div>
            <div class="lib-b" id="lib-list" tabindex="-1"></div>
          </div>
        </aside>
        <section class="board" aria-label="Tableau de bord" id="board">
          <div class="board-h" id="board-h"></div>
          <div class="onglets" id="onglets"></div>
          <div class="grid" id="grid"></div>
        </section>
      </div>
      <button type="button" class="fab" id="fab-lib">${IC.plus}<span>Indicateurs</span></button>`;
    $("#q").addEventListener("input", (e) => { filtreBiblio = e.target.value; rendreBiblio(); });
    $("#fab-lib").addEventListener("click", () => $("#lib").classList.toggle("open"));
    $("#lib-collapse").addEventListener("click", () => setLibOff(true));
    $("#lib-expand").addEventListener("click", () => setLibOff(false));
    const zc = $("#grid");
    zc.addEventListener("dragover", (e) => { if (!glisse) return; e.preventDefault(); if (e.target === zc) zc.classList.add("drop-end"); });
    zc.addEventListener("dragleave", (e) => { if (e.target === zc) zc.classList.remove("drop-end"); });
    zc.addEventListener("drop", (e) => { if (!glisse || e._pris) return; e.preventDefault(); deposer(null); finGlisse(); });
    rendreBiblio(); rendreOnglets(); rendreCartes();
  }

  /* En-tête du tableau : titre, boutons d'action, barre de période (comme la démo). */
  function renderEntete() {
    const o = ongletCourant(), n = o.cartes.length, p = PROFILS.find((x) => x.id === S.profil);
    $("#board-h").innerHTML = `
      <div class="bh-l"><p class="eyebrow sm">${META.fictif ? "Données fictives de démonstration" : esc(META.source.nom)}</p>
        <h2 id="t2">Tableau de bord${p && p.id !== "vide" ? ` <span>${esc(p.court)}</span>` : ""}</h2>
        <p class="bh-s">${esc(nomPeriode(S.periode))} · ${esc(nomLieu())} · <b>${n}</b> ${n > 1 ? "indicateurs" : "indicateur"}</p></div>
      <div class="bh-r">
        <button type="button" class="ghost" id="reco">${IC.spark}<span>Sélection recommandée</span></button>
        <button type="button" class="ghost danger" id="vider" ${n ? "" : "disabled"}>${IC.trash}<span>Vider</span></button>
        <button type="button" class="ghost" id="export" ${n ? "" : "disabled"} aria-haspopup="dialog">${IC.export}<span>Exporter</span></button>
        <button type="button" class="primary" id="suite"><span>Données utilisées</span>${IC.arrow}</button>
      </div>
      ${perBar()}`;
    $("#reco").addEventListener("click", recommande);
    $("#vider").addEventListener("click", viderTableau);
    $("#export").addEventListener("click", ouvrirExport);
    $("#suite").addEventListener("click", () => aller(3));
    const refoc = (id) => { const f = $("#" + id); if (f) f.focus(); };
    $$("[data-per]", $("#board-h")).forEach((b) => b.addEventListener("click", () => {
      if (b.dataset.per === "tout") { if (/^\d{4}$/.test(S.periode)) derAnnee = S.periode; S.periode = "tout"; } else S.periode = derAnnee;
      sauve(); rendreCartes(); annoncer("Période : " + nomPeriode(S.periode)); refoc("per-" + b.dataset.per);
    }));
    const y = $("#per-y"), t = $("#per-t");
    if (y) y.addEventListener("change", () => { S.periode = y.value; derAnnee = y.value; sauve(); rendreCartes(); annoncer("Période : " + nomPeriode(S.periode)); refoc("per-y"); });
    const cm = $("#per-c");
    if (cm) {
      cm.addEventListener("change", () => { S.commune = cm.value; sauve(); rendreCartes(); annoncer("Commune : " + nomLieu()); refoc("per-c"); });
      const dep = S.territoire.slice(1);
      if (!COMDATA[dep]) chargerCommunes(dep).then(() => {   /* la liste des communes arrive : on réaffiche la barre */
        if (S.territoire.slice(1) !== dep) return;
        if (S.commune && !NOMCOM[S.commune]) S.commune = "";
        sauve(); rendreCartes();
      }).catch(() => {});
    }
    t.addEventListener("change", () => {
      S.territoire = t.value;
      S.commune = "";   /* un autre territoire : la commune choisie ne s'applique plus */
      sauve(); rendreCartes(); annoncer("Territoire : " + nomLieu()); refoc("per-t"); });
  }
  function perBar() {
    const tout = S.periode === "tout";
    return `<div class="per" role="group" aria-label="Période et territoire affichés">
      <span class="per-l">${IC.cal}<span>Période</span></span>
      <div class="seg" role="group" aria-label="Type de période">
        <button type="button" data-per="annee" id="per-annee" aria-pressed="${!tout}" class="${!tout ? "on" : ""}">Année</button>
        <button type="button" data-per="tout" id="per-tout" aria-pressed="${tout}" class="${tout ? "on" : ""}">Toutes les années</button></div>
      ${tout ? "" : `<label class="per-f"><span>Année</span><select id="per-y">${META.annees.slice().reverse().map((a) => `<option value="${a}" ${String(a) === S.periode ? "selected" : ""}>${a}</option>`).join("")}</select></label>`}
      <label class="per-f"><span>Territoire</span><select id="per-t">${["", "Régions", "Départements"].map((g) => { const o = META.territoires.filter((t) => t.groupe === g).map((t) => `<option value="${t.id}" ${t.id === S.territoire ? "selected" : ""}>${esc(t.nom)}</option>`).join(""); return g ? `<optgroup label="${g}">${o}</optgroup>` : o; }).join("")}</select></label>
      ${S.territoire.startsWith("d") ? `<label class="per-f"><span>Commune</span><select id="per-c"><option value="">Toutes les communes</option>${(COMDATA[S.territoire.slice(1)] ? COMDATA[S.territoire.slice(1)].communes : []).map(([c, n]) => `<option value="${c}" ${c === S.commune ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>` : ""}
    </div>`;
  }

  /* Sélection recommandée : remet les indicateurs du point de vue choisi (« Annuler » les retire). */
  function recommande() {
    const p = PROFILS.find((x) => x.id === S.profil), ids = p && p.cartes.length ? p.cartes : PROFILS[1].cartes;
    const undo = instantane();
    ongletCourant().cartes = ids.map((id) => ({ id, taille: IND[id].taille })); sauve(); toutRedessiner();
    toast("Sélection recommandée placée sur le tableau.", undo);
  }
  /* Vider : retire toutes les cartes de l'onglet courant ; « Annuler » les rétablit. */
  function viderTableau() {
    const o = ongletCourant(); if (!o.cartes.length) return;
    const undo = instantane(); o.cartes = []; sauve(); toutRedessiner();
    toast(S.onglets.length > 1 ? `Onglet « ${o.nom} » vidé.` : "Tableau de bord vidé.", undo);
  }

  /* Replier / rouvrir la bibliothèque : le choix est mémorisé dans le navigateur. */
  function setLibOff(off) {
    S.biblioFerme = off; sauve();
    $("#atelier").classList.toggle("lib-off", off);
    ["#lib-collapse", "#lib-expand"].forEach((s) => $(s).setAttribute("aria-expanded", String(!off)));
    $(off ? "#lib-expand" : "#lib-collapse").focus();
  }

  function rendreBiblio() {
    const q = norm(filtreBiblio.trim());
    const dedans = new Set(ongletCourant().cartes.map((c) => c.id));
    const nb = (f) => CAT.indicateurs.filter((i) => i.famille === f).length;
    const onglets = [["tous", "Tous", CAT.indicateurs.length]].concat(CAT.familles.map((f) => [f.id, f.nom, nb(f.id)]));
    $("#tabs").innerHTML = onglets.map(([id, nom, n]) => `<button type="button" role="tab" data-tab="${id}" aria-selected="${ongFam === id}" class="${ongFam === id ? "on" : ""}">${esc(nom)}<span class="cnt">${n}</span></button>`).join("");
    const liste = CAT.indicateurs.filter((i) => (q ? norm(i.nom + " " + i.definition).includes(q) : ongFam === "tous" || i.famille === ongFam));
    const ligne = (i) => {
      const ajoute = dedans.has(i.id), kind = KIND[i.visuel] || "line", ty = V.NOMS_TYPES[i.visuel];
      return `<div class="li ${ajoute ? "added" : ""}" draggable="true" data-glisse="${i.id}">
        <span class="li-i" title="${esc(ty)}">${ico(kind, 22)}</span>
        <button type="button" class="li-m" data-aide="${i.id}" aria-label="Voir l'aide : ${esc(i.nom)}"><span class="li-n">${esc(i.nom)}</span><span class="li-s">${esc(ty)}</span></button>
        <button type="button" class="li-a" data-bib="${i.id}" aria-pressed="${ajoute}" aria-label="${ajoute ? "Retirer" : "Ajouter"} ${esc(i.nom)}">${ajoute ? IC.check + "<span>Ajouté</span>" : IC.plus + "<span>Ajouter</span>"}</button>
      </div>`;
    };
    let html = "";
    if (q || ongFam === "tous") CAT.familles.forEach((f) => { const l = liste.filter((i) => i.famille === f.id); if (l.length) html += `<h3 class="grp">${esc(f.nom)}</h3>` + l.map(ligne).join(""); });
    else html = liste.map(ligne).join("");
    $("#lib-list").innerHTML = html || '<p class="empty-s">Aucun indicateur ne correspond.</p>';
    const n = dedans.size, rn = $("#rail-n"); rn.textContent = n; rn.setAttribute("aria-label", n + " " + (n > 1 ? "indicateurs" : "indicateur") + " sur le tableau");
    $$("[data-tab]").forEach((b) => b.addEventListener("click", () => { ongFam = b.dataset.tab; rendreBiblio(); }));
    $$("[data-bib]").forEach((b) => b.addEventListener("click", () => basculer(b.dataset.bib)));
    $$("[data-aide]").forEach((b) => b.addEventListener("click", () => ouvrirAide(IND[b.dataset.aide])));
    $$("[data-glisse]").forEach((el) => {
      el.addEventListener("dragstart", (e) => { glisse = { type: "add", id: el.dataset.glisse }; e.dataTransfer.effectAllowed = "copy"; e.dataTransfer.setData("text/plain", el.dataset.glisse); document.body.classList.add("dragging"); });
      el.addEventListener("dragend", finGlisse);
    });
  }

  function basculer(id) {
    const o = ongletCourant(), k = o.cartes.findIndex((c) => c.id === id);
    if (k >= 0) { o.cartes.splice(k, 1); annoncer("Retiré : " + IND[id].nom); }
    else { o.cartes.push({ id, taille: IND[id].taille }); annoncer("Ajouté : " + IND[id].nom); }
    sauve(); rendreOnglets(); rendreBiblio(); rendreCartes();
    if (k < 0) { const c = $(`[data-carte="${id}"]`); if (c) c.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
  }

  /* Onglets : même barre que le projet de démo (compteur, + Onglet, renommer, avancer, reculer, supprimer).
     Le nom se modifie directement dans l'onglet ; l'ajout et la suppression se défont par « Annuler ». */
  let ongletEdit = -1, toastT;
  const NOM_ONGLET_MAX = 40, ONGLETS_MAX = 12;
  const ICO = {
    line: '<path d="M2 14l4-4 3 2 4-6 4 3"/>', threshold: '<path d="M2 14l4-3 3 1 4-5 4 2"/><path d="M2 7h16" stroke-dasharray="2 2"/>',
    gauge: '<path d="M3 14a7 7 0 0 1 14 0"/><path d="M10 14l3-4"/>', card: '<rect x="3" y="4" width="14" height="12" rx="2"/><path d="M6 12l3-2 2 1 3-3"/>',
    waterfall: '<path d="M4 15V9M8 9V5M12 5v7M16 12V4" stroke-width="3"/>', pointmort: '<path d="M3 16L16 4M3 11h14"/>',
    funnel: '<path d="M3 4h14l-4 6v6l-4-2v-4z"/>', pile: '<path d="M5 16V8M10 16V5M15 16V10" stroke-width="3.5"/>',
    pareto: '<path d="M4 16V8M8 16v-5M12 16v-3M16 16v-2" stroke-width="2.5"/><path d="M3 6c4 0 8 1 14 1"/>', rang: '<path d="M3 5h12M3 10h9M3 15h6" stroke-width="3"/>',
    chaleur: '<rect x="3" y="3" width="6" height="6" rx="1" fill="currentColor" opacity=".9"/><rect x="11" y="3" width="6" height="6" rx="1" fill="currentColor" opacity=".35"/><rect x="3" y="11" width="6" height="6" rx="1" fill="currentColor" opacity=".35"/><rect x="11" y="11" width="6" height="6" rx="1" fill="currentColor" opacity=".7"/>',
    histo: '<path d="M4 16v-3M7.5 16V9M11 16V5M14.5 16v-6M18 16v-2" stroke-width="3"/>', cohorte: '<path d="M3 4c2 6 6 9 14 10M3 4c2 3 6 5 14 5"/>',
    plan: '<path d="M5 16V8M8 16V6M13 16v-6M16 16V8" stroke-width="2.5"/>', scurve: '<path d="M3 16c5 0 3-12 14-12"/>',
    nuage: '<circle cx="5" cy="13" r="1.6" fill="currentColor"/><circle cx="9" cy="9" r="1.6" fill="currentColor"/><circle cx="13" cy="11" r="1.6" fill="currentColor"/><circle cx="15" cy="5" r="1.6" fill="currentColor"/>',
    carte: '<path d="M4 4l3-1 6 2 3-1v12l-3 1-6-2-3 1z"/><path d="M7 3v12M13 5v12"/>',
  };
  const ico = (kind, s) => `<svg class="vi" width="${s || 20}" height="${s || 20}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[kind] || ICO.line}</svg>`;
  const IC = {
    grip: '<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true"><circle cx="4" cy="3" r="1.3"/><circle cx="10" cy="3" r="1.3"/><circle cx="4" cy="7" r="1.3"/><circle cx="10" cy="7" r="1.3"/><circle cx="4" cy="11" r="1.3"/><circle cx="10" cy="11" r="1.3"/></svg>',
    x: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 3l8 8M11 3l-8 8"/></svg>',
    plus: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M7 2v10M2 7h10"/></svg>',
    check: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 7.5l3 3 6-7"/></svg>',
    left: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 3L4.5 7l4 4"/></svg>',
    right: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 3l4 4-4 4"/></svg>',
    size: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2h4v4M6 12H2V8M12 2L8 6M2 12l4-4"/></svg>',
    table: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="2" y="2.5" width="10" height="9" rx="1.5"/><path d="M2 6h10M6 6v5.5"/></svg>',
    panel: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="12" height="10" rx="2"/><path d="M6.2 3v10"/></svg>',
    chart: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 11l3-4 3 2 4-6"/></svg>',
    search: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14"/></svg>',
    dice: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.8-4.1M13.5 2.5v3h-3"/></svg>',
    sun: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1"/></svg>',
    moon: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 9.5A5.5 5.5 0 0 1 6.5 3a5.5 5.5 0 1 0 6.5 6.5z"/></svg>',
    spark: '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 1l1.6 4.4L14 7l-4.4 1.6L8 13l-1.6-4.4L2 7l4.4-1.6z"/></svg>',
    arrow: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>',
    trash: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"/></svg>',
    csv: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2v8M4.5 7L8 10.5 11.5 7M2.5 13.5h11"/></svg>',
    print: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 6V2.5h7V6M4.5 11.5h-2v-5h11v5h-2M4.5 9.5h7v4h-7z"/></svg>',
    copy: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 5.5V3.5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2"/></svg>',
    cal: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="3.5" width="11" height="10" rx="2"/><path d="M2.5 7h11M5.5 2v3M10.5 2v3"/></svg>',
    palette: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 1.8a6.2 6.2 0 1 0 0 12.4c1 0 1.5-.7 1.5-1.4 0-.9-.8-1.1-.8-1.9 0-.7.6-1.2 1.4-1.2h1.4A2.6 2.6 0 0 0 14.1 7.1C14.1 4.1 11.4 1.8 8 1.8z"/><circle cx="4.9" cy="7.6" r=".7" fill="currentColor"/><circle cx="7" cy="4.8" r=".7" fill="currentColor"/><circle cx="10.2" cy="4.9" r=".7" fill="currentColor"/></svg>',
    liste: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M6 4h7.5M6 8h7.5M6 12h7.5M2.8 4h.1M2.8 8h.1M2.8 12h.1"/></svg>',
    dossier: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 4a1 1 0 0 1 1-1H5l1.2 1.5h5.3a1 1 0 0 1 1 1V10a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1z"/></svg>',
    export: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 10V2.5M4.8 5.5L8 2.3l3.2 3.2M2.5 9.5v4h11v-4"/></svg>',
  };

  /* type de visuel de ce site -> pictogramme de la démo */
  const KIND = { chiffre: "card", jauge: "gauge", courbe: "line", barres: "rang", pareto: "pareto", colonnes: "histo", empile: "pile", chaleur: "chaleur", entonnoir: "funnel", liste: "rang", axe: "line" };

  function toast(msg, undo) {
    const el = $("#toasts"); el.innerHTML = "";
    const t = document.createElement("div"); t.className = "toast";
    const m = document.createElement("span"); m.textContent = msg; t.appendChild(m);
    if (undo) { const b = document.createElement("button"); b.type = "button"; b.textContent = "Annuler"; b.addEventListener("click", () => { undo(); el.innerHTML = ""; }); t.appendChild(b); }
    el.appendChild(t); clearTimeout(toastT); toastT = setTimeout(() => { el.innerHTML = ""; }, 6000);
  }
  function instantane() {
    const snap = JSON.stringify({ o: S.onglets, a: S.onglet });
    return () => { const x = JSON.parse(snap); S.onglets = x.o; S.onglet = x.a; ongletEdit = -1; sauve(); rendreOnglets(); rendreBiblio(); rendreCartes(); };
  }
  /* glisser-déposer : une carte (poignée) ou un indicateur de la bibliothèque, vers une carte, la fin du tableau ou un onglet */
  let glisse = null;
  function finGlisse() {
    glisse = null; document.body.classList.remove("dragging");
    $$(".w.drop-before, .ong.drop").forEach((x) => x.classList.remove("drop-before", "drop"));
    const z = $("#grid"); if (z) z.classList.remove("drop-end");
  }
  function deposer(idx) {
    const g = glisse; if (!g) return; const o = ongletCourant();
    if (g.type === "move") {
      const k = o.cartes.findIndex((x) => x.id === g.id); if (k < 0) return;
      const [it] = o.cartes.splice(k, 1);
      if (idx === null) o.cartes.push(it); else o.cartes.splice(idx > k ? idx - 1 : idx, 0, it);
    } else {
      if (o.cartes.some((x) => x.id === g.id)) { annoncer(IND[g.id].nom + " est déjà sur ce tableau"); return; }
      const it = { id: g.id, taille: IND[g.id].taille };
      if (idx === null) o.cartes.push(it); else o.cartes.splice(idx, 0, it);
      annoncer("Ajouté : " + IND[g.id].nom);
    }
    sauve(); toutRedessiner();
  }
  function versOnglet(id, j) {
    const src = ongletCourant(), dst = S.onglets[j]; if (!dst || dst === src) return;
    const k = src.cartes.findIndex((x) => x.id === id); if (k < 0) return;
    const undo = instantane(); const [it] = src.cartes.splice(k, 1); dst.cartes.push(it); sauve(); toutRedessiner();
    toast(`« ${IND[id].nom} » déplacé vers l'onglet « ${dst.nom} ».`, undo);
  }
  function fermerMenu() { const m = $("#w-menu"); if (m) m.remove(); }
  function menuOnglet(id, btn) {
    fermerMenu(); const m = document.createElement("div"); m.id = "w-menu"; m.className = "w-menu"; m.setAttribute("role", "menu"); m.setAttribute("aria-label", "Déplacer vers un autre onglet");
    m.innerHTML = "<p>Déplacer vers…</p>" + S.onglets.map((o, i) => (i === S.onglet ? "" : `<button type="button" role="menuitem" data-vers="${i}">${esc(o.nom)}</button>`)).join("");
    document.body.appendChild(m); const r = btn.getBoundingClientRect();
    m.style.top = Math.round(r.bottom + 6) + "px"; m.style.left = Math.max(8, Math.min(Math.round(r.right - m.offsetWidth), innerWidth - m.offsetWidth - 8)) + "px";
    m.addEventListener("click", (e) => { const b = e.target.closest("[data-vers]"); if (b) { fermerMenu(); versOnglet(id, Number(b.dataset.vers)); } });
    m.addEventListener("keydown", (e) => {
      const bs = $$("button", m), k = bs.indexOf(document.activeElement);
      if (e.key === "Escape") { e.preventDefault(); fermerMenu(); btn.focus(); }
      else if (e.key === "ArrowDown") { e.preventDefault(); bs[(k + 1) % bs.length].focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); bs[(k - 1 + bs.length) % bs.length].focus(); }
    });
    const b0 = $("button", m); if (b0) b0.focus();
  }
  document.addEventListener("mousedown", (e) => { if (!e.target.closest("#w-menu") && !e.target.closest('[data-a="onglet"]')) fermerMenu(); });
  window.addEventListener("scroll", fermerMenu, true);
  function toutRedessiner() { rendreOnglets(); rendreBiblio(); rendreCartes(); }
  function nomLibre() { let n = S.onglets.length + 1; while (S.onglets.some((o) => o.nom === "Onglet " + n)) n++; return "Onglet " + n; }
  function ajouterOnglet() {
    if (S.onglets.length >= ONGLETS_MAX) return;
    const undo = instantane();
    S.onglets.push({ nom: nomLibre(), cartes: [] }); S.onglet = S.onglets.length - 1; ongletEdit = S.onglet;
    sauve(); toutRedessiner(); toast("Onglet ajouté : donnez-lui un nom.", undo);
  }
  function renommerOnglet(i, nom) {
    ongletEdit = -1;
    const n = String(nom == null ? "" : nom).trim().slice(0, NOM_ONGLET_MAX);
    if (n && n !== S.onglets[i].nom) { S.onglets[i].nom = n; sauve(); }
    rendreOnglets();
    const b = $$("[data-onglet]")[i]; if (b) b.focus();
  }
  function supprimerOnglet(i) {
    if (S.onglets.length < 2) return;
    const undo = instantane(), o = S.onglets[i], nb = o.cartes.length;
    S.onglets.splice(i, 1); S.onglet = Math.min(i, S.onglets.length - 1); sauve(); toutRedessiner();
    toast(`Onglet « ${o.nom} » supprimé` + (nb ? ` (${nb} ${nb > 1 ? "cartes retirées" : "carte retirée"})` : "") + ".", undo);
  }
  function deplacerOnglet(i, d) {
    const j = i + d; if (j < 0 || j >= S.onglets.length) return;
    [S.onglets[i], S.onglets[j]] = [S.onglets[j], S.onglets[i]]; S.onglet = j; sauve(); rendreOnglets();
    const b = $(".ong.on"); if (b) b.focus();
  }
  function rendreOnglets() {
    const z = $("#onglets"), n = S.onglets.length, a = S.onglet, cur = S.onglets[a];
    const tabs = S.onglets.map((o, i) => (i === ongletEdit
      ? `<input class="ong-nom" type="text" value="${esc(o.nom)}" maxlength="${NOM_ONGLET_MAX}" aria-label="Nom de l'onglet">`
      : `<button type="button" role="tab" class="ong${i === a ? " on" : ""}" data-onglet="${i}" aria-selected="${i === a}" tabindex="${i === a ? 0 : -1}" title="Double-clic pour renommer"><span class="ong-t">${esc(o.nom)}</span><span class="cnt">${o.cartes.length}</span></button>`)).join("");
    z.innerHTML = `<div class="ong-l" role="tablist" aria-label="Onglets du tableau de bord">${tabs}</div>
      <div class="ong-a">
        <button type="button" class="ghost" id="ong-add" ${n >= ONGLETS_MAX ? 'disabled title="12 onglets au maximum"' : ""}>${IC.plus}<span>Onglet</span></button>
        <button type="button" class="ghost icon" id="ong-ren" aria-label="Renommer l'onglet « ${esc(cur.nom)} »" title="Renommer">✎</button>
        <button type="button" class="ghost icon" id="ong-l" aria-label="Avancer l'onglet" title="Avancer l'onglet" ${a ? "" : "disabled"}>${IC.left}</button>
        <button type="button" class="ghost icon" id="ong-r" aria-label="Reculer l'onglet" title="Reculer l'onglet" ${a < n - 1 ? "" : "disabled"}>${IC.right}</button>
        <button type="button" class="ghost icon danger" id="ong-del" aria-label="Supprimer l'onglet « ${esc(cur.nom)} »" title="Supprimer l'onglet" ${n > 1 ? "" : "disabled"}>${IC.trash}</button>
      </div>`;
    const inp = $(".ong-nom", z);
    if (inp) {
      inp.focus(); inp.select(); let fini = false;
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { fini = true; renommerOnglet(ongletEdit, inp.value); }
        else if (e.key === "Escape") { fini = true; renommerOnglet(ongletEdit, null); }
      });
      inp.addEventListener("blur", () => { if (!fini && ongletEdit >= 0) renommerOnglet(ongletEdit, inp.value); });
    }
    $$("[data-onglet]", z).forEach((b) => {
      const i = Number(b.dataset.onglet);
      b.addEventListener("click", () => { if (i === S.onglet) return; S.onglet = i; sauve(); toutRedessiner(); const x = $(".ong.on"); if (x) x.focus(); });
      b.addEventListener("dblclick", () => { S.onglet = i; ongletEdit = i; sauve(); toutRedessiner(); });
      b.addEventListener("dragover", (e) => { if (!glisse) return; e.preventDefault(); b.classList.add("drop"); });
      b.addEventListener("dragleave", () => b.classList.remove("drop"));
      b.addEventListener("drop", (e) => {
        if (!glisse) return; e.preventDefault(); const g = glisse; finGlisse();
        if (g.type === "move") versOnglet(g.id, i);
        else { if (i !== S.onglet) { S.onglet = i; sauve(); } glisse = g; deposer(null); glisse = null; }
      });
      b.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); const j = Math.min(Math.max(i + (e.key === "ArrowRight" ? 1 : -1), 0), n - 1); if (j !== S.onglet) { S.onglet = j; sauve(); toutRedessiner(); const x = $(".ong.on"); if (x) x.focus(); } }
        else if (e.key === "F2") { S.onglet = i; ongletEdit = i; toutRedessiner(); }
      });
    });
    $("#ong-add").addEventListener("click", ajouterOnglet);
    $("#ong-ren").addEventListener("click", () => { ongletEdit = S.onglet; rendreOnglets(); });
    $("#ong-l").addEventListener("click", () => deplacerOnglet(S.onglet, -1));
    $("#ong-r").addEventListener("click", () => deplacerOnglet(S.onglet, 1));
    $("#ong-del").addEventListener("click", () => supprimerOnglet(S.onglet));
  }

  function contexteCarte() {
    const t = nomTerritoire(S.territoire), p = nomPeriode(S.periode);
    const prec = /^\d{4}$/.test(S.periode) ? String(Number(S.periode) - 1) : "";
    return { site: META, territoire: S.territoire, periodeNom: p, annPrec: prec };
  }
  /* Tailles : comme dans la démo, seuls les visuels compacts peuvent être « petits ». */
  const PETITS = ["chiffre", "jauge", "courbe", "colonnes"];
  const taillesOk = (m) => (PETITS.includes(m.visuel) ? TAILLES : TAILLES.slice(1));
  const taille = (c, m) => (taillesOk(m).includes(c.taille) ? c.taille : "m");
  const SPAN = { s: 3, m: 6, l: 12 };

  function rendreCartes() {
    const o = ongletCourant(), z = $("#grid");
    renderEntete();
    if (!o.cartes.length) {
      z.innerHTML = `<div class="empty"><div class="empty-art" aria-hidden="true"><i></i><i></i><i></i></div><h3>${S.onglets.length > 1 ? "Cet onglet est vide" : "Votre tableau de bord est vide"}</h3><p>Glissez un indicateur depuis la bibliothèque, cliquez sur <b>Ajouter</b>, ou partez d'une sélection pensée pour votre point de vue.</p><button type="button" class="primary" id="reco2">${IC.spark}<span>Placer la sélection recommandée</span></button></div>`;
      $("#reco2").addEventListener("click", recommande);
      return;
    }
    z.innerHTML = "";
    o.cartes.forEach((c, i) => {
      const m = IND[c.id], fam = CAT.familles.find((f) => f.id === m.famille), kind = KIND[m.visuel] || "line";
      const tc = taille(c, m), tabOn = enTableau.has(c.id);
      const a = document.createElement("article");
      a.className = "w s" + SPAN[tc]; a.dataset.carte = c.id;
      a.setAttribute("aria-labelledby", "ct-" + c.id);
      a.innerHTML = `
        <header class="w-h">
          <button type="button" class="grip" draggable="true" aria-label="Déplacer « ${esc(m.nom)} » (glisser, ou utiliser les flèches)">${IC.grip}</button>
          ${Pictos.nom(c.id) ? `<span class="w-p" title="${esc(m.nom)}">${Pictos.html(c.id, 20)}</span>` : ""}
          <div class="w-t"><h3 id="ct-${c.id}">${esc(m.nom)}</h3><div class="w-sub"><span class="puce"><i style="background:var(--s${fam.couleur})"></i>${esc(fam.nom)}</span></div></div>
          <div class="w-act">
            <button type="button" data-a="tab" aria-pressed="${tabOn}" aria-label="${tabOn ? "Afficher le graphique" : "Afficher les valeurs sous forme de tableau"}" title="Vue tableau">${tabOn ? IC.chart : IC.table}</button>
            <button type="button" data-a="av" aria-label="Déplacer avant" title="Avancer" ${i === 0 ? "disabled" : ""}>${IC.left}</button>
            <button type="button" data-a="re" aria-label="Déplacer après" title="Reculer" ${i === o.cartes.length - 1 ? "disabled" : ""}>${IC.right}</button>
            ${S.onglets.length > 1 ? `<button type="button" data-a="onglet" aria-haspopup="menu" aria-label="Déplacer vers un autre onglet" title="Déplacer vers un autre onglet">${IC.dossier}</button>` : ""}
            ${taillesOk(m).length > 1 ? `<button type="button" data-a="taille" aria-label="Changer la taille (actuellement ${NOM_TAILLE[tc].toLowerCase()})" title="Taille : ${NOM_TAILLE[tc].toLowerCase()}">${IC.size}</button>` : ""}
            <button type="button" data-a="del" aria-label="Retirer du tableau de bord" title="Retirer">${IC.x}</button>
          </div>
        </header>
        <div class="visuel wchart" aria-busy="true"></div>
        <div class="pied"></div>
        <footer class="w-f"><span class="kind">${ico(kind, 14)} ${esc(V.NOMS_TYPES[m.visuel])}</span><button type="button" class="lnk" data-a="aide" title="Aide sur cet indicateur" aria-label="Aide : ${esc(m.nom)}">Aide</button></footer>`;
      const grip = $(".grip", a);
      grip.addEventListener("dragstart", (e) => { glisse = { type: "move", id: c.id }; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", c.id); e.dataTransfer.setDragImage(a, 24, 24); document.body.classList.add("dragging"); });
      grip.addEventListener("dragend", finGlisse);
      a.addEventListener("dragover", (e) => { if (!glisse || (glisse.type === "move" && glisse.id === c.id)) return; e.preventDefault(); a.classList.add("drop-before"); });
      a.addEventListener("dragleave", (e) => { if (!a.contains(e.relatedTarget)) a.classList.remove("drop-before"); });
      a.addEventListener("drop", (e) => { if (!glisse) return; e.preventDefault(); e._pris = true; deposer(i); finGlisse(); });
      z.appendChild(a);
      remplir(a, Object.assign({}, c, { taille: tc }), m);
      a.addEventListener("click", (e) => {
        const b = e.target.closest("[data-a]"); if (!b) return;
        action(b.dataset.a, c, m, a);
      });
      /* double-clic sur une carte : ouvre son aide (sauf sur les boutons, listes et tableaux) */
      a.addEventListener("dblclick", (e) => {
        if (e.target.closest("button, a, input, select, .liste-wrap, .tbl-wrap")) return;
        ouvrirAide(m);
      });
    });
  }

  function tranche(data) {
    const p = data.fixe === "periode" ? "tout" : S.periode;
    if (S.commune && data.fixe !== "territoire") {   /* indicateur à l'échelle d'une commune (cinq chiffres clés, mois, années) */
      const d = COMDATA[S.territoire.slice(1)], i = d && d.tranches[data.id];
      return i ? i[`c${S.commune}|${p}`] || i[`c${S.commune}|tout`] : undefined;   /* le taux de mortalité n'existe que sur toutes les années */
    }
    const t = data.fixe === "territoire" ? "FR" : S.territoire;
    return data.tranches[`${t}|${p}`];
  }

  async function remplir(a, c, m) {
    const vis = $(".visuel", a), pied = $(".pied", a);
    try {
      const data = await charger(c.id);
      const p = tranche(data);
      vis.removeAttribute("aria-busy");
      if (!p) { vis.innerHTML = S.commune && data.fixe !== "territoire"
        ? `<p class="vide">Cet indicateur n'est pas calculé à l'échelle d'une commune : les effectifs y sont trop faibles. Choisissez « Toutes les communes » pour le voir sur le département.</p>`
        : `<p class="vide">Pas de données pour cette combinaison.</p>`; return; }
      if (p.msg) { vis.innerHTML = `<p class="vide">${esc(p.msg)}</p>`; return; }
      const ctx = contexteCarte();
      if (enTableau.has(c.id)) {
        const t = V.tableau(m, p, ctx);
        vis.innerHTML = `<div class="tbl-wrap" tabindex="0" role="region" aria-label="Tableau : ${esc(m.nom)}"><table class="tbl"><thead><tr>${t.head.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${
          t.rows.map((r) => `<tr>${r.map((x, k) => k === 0 ? `<th scope="row">${esc(x)}</th>` : `<td>${typeof x === "number" ? F.n(x) : esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
      } else {
        const rendu = V.rendre(m, p, Object.assign({}, ctx, { taille: window.innerWidth < 760 && c.taille === "l" ? "m" : c.taille }));
        vis.innerHTML = rendu.svg;
        if (rendu.apres) rendu.apres(vis);
      }
      const lignes = [];
      if (data.fixe === "territoire") lignes.push("Toutes les régions, quel que soit le territoire choisi.");
      if (data.fixe === "periode") lignes.push("Toutes les années, quelle que soit la période choisie.");
      if (p.nd && p.nd.n) lignes.push(`Non renseigné : ${F.pct(p.nd.part)} (${F.n(p.nd.n)}).`);
      if (p.petits) lignes.push(`<span class="att">⚠ ${p.petits} valeur${p.petits > 1 ? "s" : ""} inférieure${p.petits > 1 ? "s" : ""} à 5 : à interpréter avec prudence.</span>`);
      if (p.note) lignes.push(esc(p.note));
      if (p.faible != null) lignes.push(`<span class="att">⚠ Calculé sur ${p.faible} tué${p.faible > 1 ? "s" : ""} : à interpréter avec prudence.</span>`);
      if (m.rupture2019) lignes.push(`<span class="att">⚠ Blessés hospitalisés : non comparables avant 2019 (voir l'aide).</span>`);
      pied.innerHTML = lignes.join("");
    } catch (e) {
      vis.removeAttribute("aria-busy");
      vis.innerHTML = `<p class="vide">Impossible de charger cet indicateur (${esc(e.message)}). Le site doit être servi par un serveur web, voir le README.</p>`;
    }
  }

  function action(a, c, m, carte) {
    const o = ongletCourant(), i = o.cartes.findIndex((x) => x.id === c.id);
    if (a === "aide") return ouvrirAide(m);
    if (a === "onglet") return menuOnglet(c.id, $('[data-a="onglet"]', carte));
    if (a === "tab") { if (enTableau.has(c.id)) enTableau.delete(c.id); else enTableau.add(c.id); return rendreCartes(); }
    if (a === "taille") { const ok = taillesOk(m), t = taille(c, m); c.taille = ok[(ok.indexOf(t) + 1) % ok.length]; sauve(); return rendreCartes(); }
    if (a === "av" && i > 0) { [o.cartes[i - 1], o.cartes[i]] = [o.cartes[i], o.cartes[i - 1]]; sauve(); annoncer(m.nom + " avancé"); rendreCartes(); return $(`[data-carte="${c.id}"] [data-a="av"]`)?.focus(); }
    if (a === "re" && i < o.cartes.length - 1) { [o.cartes[i + 1], o.cartes[i]] = [o.cartes[i], o.cartes[i + 1]]; sauve(); annoncer(m.nom + " reculé"); rendreCartes(); return $(`[data-carte="${c.id}"] [data-a="re"]`)?.focus(); }
    if (a === "del") return basculer(c.id);
  }

  /* ------------------------------------------------------------ aide (même fenêtre que la fiche détail de la démo) */
  function ouvrirAide(m) {
    const fam = CAT.familles.find((f) => f.id === m.famille), ajoute = ongletCourant() && ongletCourant().cartes.some((c) => c.id === m.id), surTableau = S.etape === 2 && !listeOuverte;
    const sens = { baisse_bonne: "Une baisse est une bonne nouvelle.", hausse_bonne: "Une hausse est une bonne nouvelle.", neutre: "Sans jugement : une hausse ou une baisse n'est pas bonne ou mauvaise en soi." }[m.sens];
    const d = dlg(`
      <header class="dlg-h"><div><p class="eyebrow sm">${esc(fam.nom)} · ${esc(m.id)}</p><h2 id="dlg-t">${esc(m.nom)}</h2>
        <p class="dlg-s"><span class="kind">${ico(KIND[m.visuel] || "line", 16)} ${esc(V.NOMS_TYPES[m.visuel])}</span><span class="dot">·</span>Unité : ${esc(m.unite)}</p></div>
        <button type="button" class="ghost icon" id="dlg-x" aria-label="Fermer">${IC.x}</button></header>
      <div class="dlg-b">
        <div class="dlg-prev"><div class="dlg-ph"><em>${META.fictif ? "Aperçu avec données fictives" : esc(nomPeriode(S.periode))}</em></div><div class="visuel" id="dlg-chart" aria-busy="true"></div></div>
        <div class="dlg-d">
          <h3>Définition</h3><p class="rsm">${esc(m.definition)}</p>
          <h3>Formule</h3><p class="rsm">${esc(m.formule)}</p>
          <h3>Comment le lire</h3><p class="rsm">${esc(V.LECTURE[m.visuel])} ${esc(sens)}</p>
          <h3>Colonnes sources</h3><p class="hint">${m.colonnes.map((c) => `<code>${esc(c)}</code>`).join(" ")}</p>
          <p class="hint"><b>Calcul :</b> <code>calculs/${esc(m.id)}.sql</code></p>
          ${m.note ? `<p class="hint"><b>À savoir :</b> ${esc(m.note)}</p>` : ""}
          ${META.fictif ? `<p class="hint"><b>Données fictives de démonstration :</b> les valeurs affichées sont inventées, elles servent à juger le rendu du site.</p>`
            : `<p class="hint">Source : ${esc(META.source.nom)} · licence ${esc(META.source.licence)} · millésime ${esc(META.source.millesime)} · extraction du ${esc(META.source.extraction)}.</p>`}
          ${m.colonnes.some((c) => c.startsWith("population.")) ? `<p class="hint">Population : ${esc(META.source_population.nom)} · licence ${esc(META.source_population.licence)} · ${esc(META.source_population.millesime)}.</p>` : ""}
        </div>
      </div>
      <footer class="dlg-f"><button type="button" class="ghost" id="dlg-close">Fermer</button>${surTableau ? `<button type="button" class="${ajoute ? "ghost danger" : "primary"}" id="dlg-add">${ajoute ? IC.trash + "<span>Retirer du tableau</span>" : IC.plus + "<span>Ajouter au tableau de bord</span>"}</button>` : ""}</footer>`);
    $("#dlg-x").onclick = $("#dlg-close").onclick = () => d.close();
    const add = $("#dlg-add"); if (add) add.onclick = () => { d.close(); basculer(m.id); };
    charger(m.id).then((data) => {
      const vis = $("#dlg-chart"), p = tranche(data); if (!vis) return; vis.removeAttribute("aria-busy");
      if (!p || p.msg) { vis.innerHTML = `<p class="vide">${esc(p ? p.msg : "Pas de données pour cette combinaison.")}</p>`; return; }
      const rendu = V.rendre(m, p, Object.assign({}, contexteCarte(), { taille: "m" })); vis.innerHTML = rendu.svg; if (rendu.apres) rendu.apres(vis);
    }).catch(() => {});
  }
  /* ------------------------------------------------------------ exports */
  function telecharger(nom, blob) {
    const u = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = u; a.download = nom; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 2000);
  }
  const cel = (x) => { const s = x == null ? "" : String(x); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  async function lignesCsv(m) {
    const data = await charger(m.id), p = tranche(data);
    if (!p || p.msg) return [];
    const t = data.fixe === "territoire" ? "France entière" : nomLieu();
    const per = p.per || (data.fixe === "periode" ? nomPeriode("tout") : nomPeriode(S.periode));
    return V.longues(m, p, contexteCarte()).map((r) => [m.nom, t, per, META.fictif ? "oui" : "non", r[0], r[1], r[2]]);
  }
  const ENTETE = ["indicateur", "territoire", "periode", "donnees_fictives", "categorie", "serie", "valeur"];
  async function csvTableau(ids) {
    const toutes = [];
    for (const c of ongletCourant().cartes) if (!ids || ids.includes(c.id)) toutes.push(...await lignesCsv(IND[c.id]));
    const txt = "﻿" + [ENTETE, ...toutes].map((r) => r.map(cel).join(";")).join("\r\n");
    telecharger("tableau-de-bord.csv", new Blob([txt], { type: "text/csv;charset=utf-8" }));
  }

  /* Fenêtre « Exporter » : mêmes blocs que la démo (contenu à exporter, format). */
  const EX_FMT = [
    { id: "pdf", nom: "Impression ou PDF", court: "PDF", desc: "La page telle qu'elle est affichée, à imprimer ou à enregistrer en PDF depuis la fenêtre d'impression." },
    { id: "csv", nom: "Données CSV", court: "CSV", desc: "Les valeurs de chaque visuel, à ouvrir dans Excel ou à charger dans un outil de BI." },
  ];
  const ex = { scope: "all", sel: new Set(), fmt: "pdf" };
  const exIds = () => ongletCourant().cartes.map((c) => c.id).filter((id) => ex.scope === "all" || ex.sel.has(id));
  function ouvrirExport() {
    const cartes = ongletCourant().cartes, n = cartes.length; if (!n) return;
    ex.scope = "all"; ex.sel = new Set(cartes.map((c) => c.id));
    const d = dlg(`
      <header class="dlg-h"><div><p class="eyebrow sm">${META.fictif ? "Données fictives de démonstration" : esc(META.source.nom)}</p><h2 id="dlg-t">Exporter le tableau de bord</h2><p class="dlg-s" id="ex-s" aria-live="polite"></p></div><button type="button" class="ghost icon" id="dlg-x" aria-label="Fermer">${IC.x}</button></header>
      <div class="dlg-b one ex-b">
        <fieldset class="ex-fs"><legend>Contenu à exporter</legend>
          <div class="ex-two">
            <label class="ex-opt"><input type="radio" name="ex-scope" value="all" checked /><span class="ex-card"><b>Tout le tableau de bord</b><small>${n} ${n > 1 ? "visuels" : "visuel"}, dans l'ordre du tableau</small></span></label>
            <label class="ex-opt"><input type="radio" name="ex-scope" value="some" /><span class="ex-card"><b>Certains visuels</b><small>Vous cochez ceux à exporter</small></span></label>
          </div>
          <div class="ex-list" id="ex-list" hidden>
            <div class="ex-lh"><span id="ex-cnt"></span><span><button type="button" class="lnk" id="ex-all">Tout cocher</button><span class="dot">·</span><button type="button" class="lnk" id="ex-none">Tout décocher</button></span></div>
            <ul>${cartes.map((c) => { const m = IND[c.id]; return `<li><label class="ex-c"><input type="checkbox" data-ex="${c.id}" checked /><span class="ex-n">${esc(m.nom)}</span><span class="ex-k">${ico(KIND[m.visuel] || "line", 16)} ${esc(V.NOMS_TYPES[m.visuel])}</span></label></li>`; }).join("")}</ul>
          </div>
        </fieldset>
        <fieldset class="ex-fs"><legend>Format</legend>
          <div class="ex-fmts">${EX_FMT.map((f) => `<label class="ex-opt"><input type="radio" name="ex-fmt" value="${f.id}" ${f.id === ex.fmt ? "checked" : ""} /><span class="ex-card"><b>${f.nom}</b><small>${f.desc}</small></span></label>`).join("")}</div>
        </fieldset>
      </div>
      <footer class="dlg-f"><button type="button" class="ghost" id="ex-cancel">Annuler</button><button type="button" class="primary" id="ex-go">${IC.export}<span></span></button></footer>`, true);
    const sync = () => {
      const m = exIds().length, f = EX_FMT.find((x) => x.id === ex.fmt);
      $("#ex-list").hidden = ex.scope !== "some";
      $("#ex-s").textContent = m + " " + (m > 1 ? "visuels retenus" : "visuel retenu") + " sur " + n;
      $("#ex-cnt").textContent = ex.sel.size + " sur " + n + " cochés";
      const go = $("#ex-go"); go.disabled = !m; $("span", go).textContent = m ? "Exporter " + m + " " + (m > 1 ? "visuels" : "visuel") + " en " + f.court : "Aucun visuel choisi";
    };
    $$('[name="ex-scope"]', d).forEach((r) => r.addEventListener("change", () => { ex.scope = r.value; sync(); }));
    $$('[name="ex-fmt"]', d).forEach((r) => r.addEventListener("change", () => { ex.fmt = r.value; sync(); }));
    $$("[data-ex]", d).forEach((c) => c.addEventListener("change", () => { if (c.checked) ex.sel.add(c.dataset.ex); else ex.sel.delete(c.dataset.ex); sync(); }));
    const toutes = (on) => { $$("[data-ex]", d).forEach((c) => { c.checked = on; if (on) ex.sel.add(c.dataset.ex); else ex.sel.delete(c.dataset.ex); }); sync(); };
    $("#ex-all").onclick = () => toutes(true); $("#ex-none").onclick = () => toutes(false);
    $("#dlg-x").onclick = $("#ex-cancel").onclick = () => d.close();
    $("#ex-go").onclick = lanceExport;
    sync();
  }
  function lanceExport() {
    const ids = exIds(); if (!ids.length) return;
    $("#dlg").close();
    if (ex.fmt === "csv") { csvTableau(ids); return; }
    const hors = $$("#grid .w").filter((w) => !ids.includes(w.dataset.carte));
    hors.forEach((w) => w.setAttribute("data-hors", ""));
    const fin = () => { hors.forEach((w) => w.removeAttribute("data-hors")); window.removeEventListener("afterprint", fin); };
    window.addEventListener("afterprint", fin); window.print();
  }

  /* ------------------------------------------------------------ vue 3 : données utilisées (structure de l'écran « données à fournir » de la démo) */
  function vue3() {
    const o = ongletCourant(), s = META.source, e = META.effectifs, n = o.cartes.length;
    $("#vue-3").innerHTML = `
      <div class="donnees">
        <header class="dn-h">
          <div><p class="eyebrow sm">${META.fictif ? "Données fictives de démonstration" : esc(s.nom)}</p><h1 id="t3">Les données utilisées par votre tableau de bord</h1>
            <p class="lede sm">D'où viennent les chiffres du tableau de bord « ${esc(o.nom)} » : la source, les colonnes utilisées et les limites à connaître.</p></div>
          <div class="dn-act"><button type="button" class="ghost" data-go="2">${IC.left}<span>Retour au tableau</span></button>
            <button type="button" class="ghost" id="csv" ${n ? "" : "disabled"}>${IC.csv}<span>Exporter en CSV</span></button>
            <button type="button" class="ghost" id="prt">${IC.print}<span>Imprimer / PDF</span></button></div>
        </header>
        <div class="kpis4">
          <div class="stat"><b>${n}</b><span>${n > 1 ? "indicateurs choisis" : "indicateur choisi"}</span></div>
          <div class="stat"><b>${F.n(e.accidents)}</b><span>accidents</span></div>
          <div class="stat"><b>${F.n(e.usagers)}</b><span>usagers</span></div>
          <div class="stat"><b>${F.n(e.vehicules)}</b><span>véhicules</span></div>
        </div>
        <section class="card-s" aria-labelledby="src-t"><h2 id="src-t">Source</h2>
          <p><strong>${esc(s.nom)}</strong> · licence ${esc(s.licence)}</p>
          ${s.description ? `<p class="lede sm">${esc(s.description)}</p>` : ""}
          <p class="lede sm">Années couvertes : ${META.annees[0]} à ${META.annees[META.annees.length - 1]} · calculé le ${esc(F.date(META.genere))}.</p>
          <p class="lede sm"><strong>${esc(META.source_population.nom)}</strong> · licence ${esc(META.source_population.licence)} · ${esc(META.source_population.millesime)}. ${esc(META.source_population.description)}</p></section>
        <section aria-labelledby="dd"><div class="dd-h"><h2 id="dd">Indicateurs du tableau et colonnes sources</h2></div>
          ${n ? `<div class="grp-card"><h3>${esc(o.nom)}<span class="cnt">${n}</span></h3>
            <table class="inv"><thead><tr><th scope="col">Indicateur</th><th scope="col">Famille</th><th scope="col">Colonnes sources</th><th scope="col">Calcul</th></tr></thead><tbody>
            ${o.cartes.map((c) => { const m = IND[c.id], f = CAT.familles.find((x) => x.id === m.famille);
              return `<tr><td class="nm">${esc(m.nom)}<small>${esc(V.NOMS_TYPES[m.visuel])}</small></td><td>${esc(f.nom)}</td><td>${m.colonnes.map((x) => `<code>${esc(x)}</code>`).join(" ")}</td><td class="fr"><code>calculs/${esc(m.id)}.sql</code></td></tr>`; }).join("")}
            </tbody></table></div>`
          : `<div class="empty"><h3>Aucun indicateur sélectionné</h3><p>Composez d'abord votre tableau de bord pour connaître les données utilisées.</p><button type="button" class="primary" data-go="2">Composer mon tableau</button></div>`}
        </section>
        <section class="card-s" aria-labelledby="lim-t"><h2 id="lim-t">Ce que ces données ne disent pas</h2>
          <ul class="limites">${LIMITES.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></section>
      </div>`;
    const csv = $("#csv"); if (csv) csv.addEventListener("click", () => csvTableau());
    $("#prt").addEventListener("click", () => window.print());
  }

  /* ------------------------------------------------------------ vue 4 : liste de tous les indicateurs, indépendante du tableau de bord.
     Tout vient du catalogue : un nouvel indicateur y apparaît seul (résumé « resume », sinon sa définition). */
  let listeQ = "", listeFam = "tous";
  const resume = (m) => m.resume || m.definition;
  function vue4() {
    const retour = S.onglets.length ? S.etape : 1;
    $("#vue-4").innerHTML = `
      <div class="donnees">
        <header class="dn-h">
          <div><p class="eyebrow sm">${META.fictif ? "Données fictives de démonstration" : esc(META.source.nom)}</p><h1 id="t4">Liste des indicateurs</h1>
            <p class="lede sm">Les ${CAT.indicateurs.length} indicateurs du site et ce que chacun permet de voir, qu'ils soient ou non sur votre tableau de bord.</p></div>
          <div class="dn-act"><button type="button" class="ghost" data-go="${retour}">${IC.left}<span>${retour === 1 ? "Retour à l'accueil" : retour === 2 ? "Retour au tableau" : "Retour aux données"}</span></button>
            <button type="button" class="ghost" id="li-prt">${IC.print}<span>Imprimer / PDF</span></button></div>
        </header>
        <div class="li-filtres">
          <label class="srch">${IC.search}<span class="sr">Rechercher dans la liste</span><input id="li-q" type="search" placeholder="Rechercher : tués, nuit, vélo…" autocomplete="off" value="${esc(listeQ)}" /></label>
          <div class="tabs" id="li-fam" role="group" aria-label="Familles d'indicateurs"></div>
        </div>
        <div id="li-liste"></div>
      </div>`;
    $("#li-q").addEventListener("input", (e) => { listeQ = e.target.value; rendreListe(true); });
    $("#li-prt").addEventListener("click", () => window.print());
    $("#li-fam").addEventListener("click", (e) => {
      const b = e.target.closest("[data-fam]"); if (!b) return;
      listeFam = b.dataset.fam; rendreListe(true); $(`#li-fam [data-fam="${listeFam}"]`).focus();
    });
    $("#li-liste").addEventListener("click", (e) => { const b = e.target.closest("[data-fiche]"); if (b) ouvrirAide(IND[b.dataset.fiche]); });
    rendreListe();
  }
  function rendreListe(annonce) {
    const q = norm(listeQ.trim()), trouves = CAT.indicateurs.filter((m) => !q || norm(m.nom + " " + resume(m) + " " + m.definition).includes(q));
    const nb = (id) => trouves.filter((m) => id === "tous" || m.famille === id).length;
    $("#li-fam").innerHTML = [{ id: "tous", nom: "Tous" }].concat(CAT.familles).map((f) => `<button type="button" data-fam="${f.id}" aria-pressed="${listeFam === f.id}" class="${listeFam === f.id ? "on" : ""}">${esc(f.nom)}<span class="cnt">${nb(f.id)}</span></button>`).join("");
    const ligne = (m) => `<li class="li-r"><span class="w-p" aria-hidden="true">${Pictos.html(m.id, 20) || ico(KIND[m.visuel] || "line", 18)}</span>
      <div class="li-x"><h3>${esc(m.nom)}</h3><p>${esc(resume(m))}</p></div>
      <button type="button" class="lnk" data-fiche="${m.id}" aria-label="Voir la fiche : ${esc(m.nom)}">Voir la fiche</button></li>`;
    $("#li-liste").innerHTML = CAT.familles.filter((f) => listeFam === "tous" || listeFam === f.id).map((f) => {
      const l = trouves.filter((m) => m.famille === f.id);
      return l.length ? `<section class="grp-card" aria-labelledby="lf-${f.id}"><h2 id="lf-${f.id}"><i style="background:var(--s${f.couleur})"></i>${esc(f.nom)}<span class="cnt">${l.length}</span></h2><ul class="li-l">${l.map(ligne).join("")}</ul></section>` : "";
    }).join("") || '<p class="empty-s">Aucun indicateur ne correspond.</p>';
    if (annonce) { const n = nb(listeFam); annoncer(n + (n > 1 ? " indicateurs" : " indicateur")); }
  }

  /* ------------------------------------------------------------ palette de commandes (Ctrl+K), comme la démo */
  let cmdIdx = 0, cmdList = [];
  function ouvrirCmd() {
    if (!S.onglets.length) { toast("Choisissez d'abord un point de vue."); return; }
    const d = $("#cmd"); if (d.open) return;
    $("#cmd-q").value = ""; cmdIdx = 0; rendreCmd(); d.showModal(); $("#cmd-q").focus();
  }
  function rendreCmd() {
    const nq = norm($("#cmd-q").value), dedans = new Set(ongletCourant().cartes.map((c) => c.id));
    cmdList = CAT.indicateurs.filter((k) => !nq || norm(k.nom).includes(nq)).slice(0, 60);
    $("#cmd-l").innerHTML = cmdList.map((k, i) => `<li role="option" id="co${i}" aria-selected="${i === cmdIdx}" data-i="${i}" class="${i === cmdIdx ? "on" : ""}"><span class="li-i">${ico(KIND[k.visuel] || "line", 20)}</span><span class="co-n">${esc(k.nom)}<small>${esc(CAT.familles.find((f) => f.id === k.famille).nom)}</small></span><span class="co-s">${dedans.has(k.id) ? "Déjà ajouté" : "↵ Ajouter"}</span></li>`).join("") || '<li class="empty-s">Aucun résultat</li>';
    $("#cmd-q").setAttribute("aria-activedescendant", "co" + cmdIdx);
  }
  function choisirCmd(i) {
    const k = cmdList[i]; if (!k) return; $("#cmd").close();
    if (S.etape !== 2 || listeOuverte) aller(2);
    if (ongletCourant().cartes.some((c) => c.id === k.id)) toast("« " + k.nom + " » est déjà sur le tableau."); else basculer(k.id);
  }
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); ouvrirCmd(); return; }
    if ($("#cmd").open) {
      if (e.key === "ArrowDown") { e.preventDefault(); cmdIdx = Math.min(cmdList.length - 1, cmdIdx + 1); rendreCmd(); const x = $("#co" + cmdIdx); if (x) x.scrollIntoView({ block: "nearest" }); }
      else if (e.key === "ArrowUp") { e.preventDefault(); cmdIdx = Math.max(0, cmdIdx - 1); rendreCmd(); const x = $("#co" + cmdIdx); if (x) x.scrollIntoView({ block: "nearest" }); }
      else if (e.key === "Enter") { e.preventDefault(); choisirCmd(cmdIdx); }
    }
  });
  document.addEventListener("input", (e) => { if (e.target.id === "cmd-q") { cmdIdx = 0; rendreCmd(); } });
  document.addEventListener("click", (e) => { const li = e.target.closest("#cmd-l li[data-i]"); if (li) choisirCmd(Number(li.dataset.i)); });

  /* ------------------------------------------------------------ infobulles */
  function brancheInfobulles() {
    const tp = $("#tip");
    const place = (e) => {
      tp.style.left = Math.min(window.innerWidth - tp.offsetWidth - 8, e.clientX + 14) + "px";
      tp.style.top = Math.max(8, e.clientY - tp.offsetHeight - 12) + "px";
    };
    document.addEventListener("pointerover", (e) => {
      const t = e.target.closest && e.target.closest("[data-tip]");
      if (!t) { tp.hidden = true; return; }
      tp.textContent = t.dataset.tip; tp.hidden = false; place(e);
    });
    document.addEventListener("pointermove", (e) => { if (!tp.hidden) place(e); });
    document.addEventListener("pointerleave", () => { tp.hidden = true; });
    document.addEventListener("scroll", () => { tp.hidden = true; }, true);
  }

  /* ------------------------------------------------------------ démarrage */
  async function init() {
    try {
      [META, CAT] = await Promise.all([json("data/meta.json"), json("data/catalogue.json")]);
    } catch (e) {
      $("#principal").innerHTML = `<div class="empty" style="margin:40px"><h3>Les données ne sont pas chargées.</h3>
        <p>Ce site doit être servi par un petit serveur web (voir le README) : ouvrir le fichier directement ne suffit pas. Détail : ${esc(e.message)}</p></div>`;
      $("#principal").hidden = false;
      return;
    }
    CAT.indicateurs.forEach((i) => { IND[i.id] = i; });
    S = charge();
    $("#top").addEventListener("click", (e) => {
      if (e.target.closest("[data-liste]")) { allerListe(); return; }
      const g = e.target.closest("[data-go]"); if (g) { if (!g.disabled) aller(Number(g.dataset.go)); return; }
      if (e.target.closest("#open-cmd")) { ouvrirCmd(); return; }
      if (e.target.closest("#palette")) { ouvrirApparence(); return; }
      if (e.target.closest("#theme")) { S.theme = sombre() ? "clair" : "sombre"; sauve(); appliqueTheme(); }
    });
    $("#principal").addEventListener("click", (e) => { if (e.target.closest("[data-liste]")) { allerListe(); return; } const g = e.target.closest("[data-go]"); if (g && !g.disabled) aller(Number(g.dataset.go)); });
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (S.theme === "auto") { appliqueApparence(); renderTop(); } });
    appliqueTheme(); brancheInfobulles();
    const listeDemandee = location.hash === ANCRE_LISTE;
    if (listeDemandee) history.replaceState(null, "", location.pathname + location.search);
    aller(S.onglets.length ? Math.max(2, S.etape === 3 ? 3 : 2) : 1, false);
    if (listeDemandee) allerListe(false);
    window.addEventListener("popstate", () => {   /* boutons Précédent et Suivant du navigateur */
      if (location.hash === ANCRE_LISTE) allerListe(); else if (listeOuverte && !location.hash) aller(S.etape);
    });
  }
  init();
})();
