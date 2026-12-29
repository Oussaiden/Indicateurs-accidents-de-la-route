/* Moteur d'affichage générique : un rendu par TYPE de visuel, jamais par indicateur.
   Il reçoit des données déjà calculées (site/data/*.json) et ne fait que les dessiner. */
(function () {
  "use strict";
  const F = window.Fmt, esc = F.esc, NB = F.NBSP;
  let W = 600; // largeur de dessin : 600 pour les cartes petites et moyennes, 980 pour les larges

  const tip = (t) => `data-tip="${esc(t)}"`;
  const svg = (w, h, inner, label) =>
    `<svg viewBox="0 0 ${w} ${h}" style="max-width:${w}px;margin:0 auto" role="img" aria-label="${esc(label)}" focusable="false">${inner}</svg>`;
  const liste = (paires, max) => paires.slice(0, max || 14).map((p) => `${p[0]} : ${p[1]}`).join(" ; ");
  const partTxt = (v) => F.pct(v);
  const fillSeq = (pct) => `style="fill:color-mix(in srgb, var(--brand) ${pct}%, var(--surface))"`;

  /* ------------------------------------------------------------ chiffre clé */
  function delta(meta, p, ctx) {
    const x = p.var != null ? p.var : p.dpts;
    if (x == null) return { cls: "neutre", txt: p.per || ctx.periodeNom };
    const bon = meta.sens === "baisse_bonne" ? x < 0 : meta.sens === "hausse_bonne" ? x > 0 : null;
    const cls = x === 0 || bon === null ? "neutre" : bon ? "bon" : "mauvais";
    const fleche = x > 0 ? "▲" : x < 0 ? "▼" : "■";
    const u = p.var != null ? NB + "%" : NB + "pt";
    return { cls, txt: `${fleche} ${F.signe(x)}${u} par rapport à ${ctx.annPrec}` };
  }

  function chiffre(meta, p, ctx) {
    const d = delta(meta, p, ctx);
    const inner =
      `<text x="150" y="72" text-anchor="middle" class="gros" ${tip(`${meta.nom} : ${F.n(p.v)} ${meta.unite}`)}>${F.n(p.v)}</text>` +
      `<text x="150" y="98" text-anchor="middle" class="unite">${esc(meta.unite)}</text>` +
      `<text x="150" y="126" text-anchor="middle" class="delta ${d.cls}">${esc(d.txt)}</text>` +
      (window.Pictos ? window.Pictos.dansSvg(meta.id, 12, 10, 34) : "");
    return { svg: svg(300, 140, inner, `${meta.nom} : ${F.n(p.v)} ${meta.unite}. ${d.txt}`), libelle: "" };
  }

  /* ------------------------------------------------------------ jauge */
  function jauge(meta, p, ctx) {
    const [mn, mx] = meta.echelle || [0, 100];
    const frac = Math.max(0, Math.min(1, (p.v - mn) / (mx - mn)));
    const cx = 150, cy = 108, r = 86;
    const a = Math.PI * (1 - frac);
    const x = cx + r * Math.cos(a), y = cy - r * Math.sin(a);
    const d = delta(meta, p, ctx);
    const inner =
      `<path d="M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r} ${cy}" class="jauge-fond"/>` +
      (frac > 0 ? `<path d="M${cx - r} ${cy} A${r} ${r} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}" class="jauge-val" ${tip(`${meta.nom} : ${F.pct(p.v)}`)}/>` : "") +
      `<text x="${cx}" y="${cy - 14}" text-anchor="middle" class="gros">${F.n(p.v)}${NB}%</text>` +
      `<text x="${cx - r}" y="${cy + 18}" text-anchor="middle" class="petit">${mn}${NB}%</text>` +
      `<text x="${cx + r}" y="${cy + 18}" text-anchor="middle" class="petit">${mx}${NB}%</text>` +
      `<text x="${cx}" y="${cy + 40}" text-anchor="middle" class="delta ${d.cls}">${esc(d.txt)}</text>`;
    return { svg: svg(300, 160, inner, `${meta.nom} : ${F.pct(p.v)} sur une échelle de ${mn} à ${mx} %. ${d.txt}`), libelle: "" };
  }

  /* ------------------------------------------------------------ courbe */
  function courbe(meta, p, ctx) {
    const multi = p.series.length > 1;
    const cmp = p.series.some((s) => s.prec);          // comparaison avec l'année précédente (N-1)
    const h = multi || cmp ? 292 : 252, L = 56, R = 18, T = 16, B = multi || cmp ? 70 : 40;
    const n = p.labels.length;
    const maxv = Math.max(1, ...p.series.flatMap((s) => s.v.concat(s.prec || [])));
    const e = F.echelle(maxv);
    const iw = W - L - R, ih = h - T - B;
    const X = (i) => L + (n === 1 ? iw / 2 : (iw * i) / (n - 1));
    const Y = (v) => T + ih * (1 - v / e.max);
    const an = ctx && ctx.periodeNom, an1 = ctx && ctx.annPrec;
    let g = "";
    for (let t = 0; t <= e.max + 1e-9; t += e.pas) {
      g += `<line x1="${L}" x2="${W - R}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}" class="grille"/>` +
           `<text x="${L - 8}" y="${(Y(t) + 4).toFixed(1)}" text-anchor="end" class="axe">${F.n(t)}</text>`;
    }
    const pas = n > 12 ? 2 : 1;
    p.labels.forEach((l, i) => {
      if (i % pas === 0) g += `<text x="${X(i).toFixed(1)}" y="${h - B + 18}" text-anchor="middle" class="axe">${esc(l)}</text>`;
    });
    const chemin = (vals) => vals.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join(" ");
    const somme = (vals) => vals.reduce((a, b) => a + b, 0);
    let avant = "", lignes = "", pts = "", leg = "", lx = L;
    p.series.forEach((s, k) => {
      const c = (k % 8) + 1;
      if (s.prec) {   // année précédente : pointillés, derrière l'année en cours
        avant += `<path d="${chemin(s.prec)}" class="ligne prec k${c}"/>`;
        s.prec.forEach((v, i) => {
          avant += `<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="3.5" class="point prec f${c}" tabindex="-1" ${tip(`${p.labels[i]} ${an1}${multi ? " · " + s.nom : ""} : ${F.n(v)} ${meta.unite}`)}/>`;
        });
      }
      lignes += `<path d="${chemin(s.v)}" class="ligne k${c}"/>`;
      s.v.forEach((v, i) => {
        const ecart = s.prec && s.prec[i] ? `, ${v >= s.prec[i] ? "+" : "−"}${F.n(Math.abs(Math.round(1000 * (v - s.prec[i]) / s.prec[i]) / 10))} % par rapport à ${an1}` : "";
        pts += `<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="4" class="point f${c}" tabindex="-1" ${tip(`${p.labels[i]}${cmp ? " " + an : ""}${multi ? " · " + s.nom : ""} : ${F.n(v)} ${meta.unite}${ecart}`)}/>`;
      });
      if (multi) {
        leg += `<rect x="${lx}" y="${h - 22}" width="12" height="12" rx="3" class="f${c}"/><text x="${lx + 18}" y="${h - 12}" class="axe">${esc(s.nom)}</text>`;
        lx += 36 + s.nom.length * 6.6;
      }
    });
    if (cmp) {          // légende : trait plein = année choisie, pointillés = année précédente
      const s0 = p.series[0], c0 = multi ? 8 : 1, tot = somme(s0.v), tot1 = s0.prec ? somme(s0.prec) : 0;
      const var1 = !multi && tot1 ? ` (${tot >= tot1 ? "+" : "−"}${F.n(Math.abs(Math.round(1000 * (tot - tot1) / tot1) / 10))} %)` : "";
      const y = multi ? h - 42 : h - 22, x0 = multi ? L : L;
      leg += `<line x1="${x0}" x2="${x0 + 26}" y1="${y - 4}" y2="${y - 4}" class="ligne ${multi ? "neutre" : "k" + c0}"/><text x="${x0 + 34}" y="${y}" class="axe">${esc(an)}${multi ? "" : " : " + F.n(tot) + " " + meta.unite}</text>`;
      const x1 = x0 + 52 + (multi ? 0 : 86 + String(F.n(tot)).length * 7);
      leg += `<line x1="${x1}" x2="${x1 + 26}" y1="${y - 4}" y2="${y - 4}" class="ligne prec ${multi ? "neutre" : "k" + c0}"/><text x="${x1 + 34}" y="${y}" class="axe">${esc(an1)}${multi ? " (pointillés)" : " : " + F.n(tot1) + " " + meta.unite}${esc(var1 ? " · évolution" + var1 : "")}</text>`;
    }
    const lib = `${meta.nom}. ` + liste(p.labels.map((l, i) => [l, multi ? p.series.map((s) => `${s.nom} ${F.n(s.v[i])}${s.prec ? " (" + an1 + " : " + F.n(s.prec[i]) + ")" : ""}`).join(", ") : F.n(p.series[0].v[i]) + (p.series[0].prec ? " (" + an1 + " : " + F.n(p.series[0].prec[i]) + ")" : "")]), 14);
    return { svg: svg(W, h, g + avant + lignes + pts + leg, lib), libelle: "" };
  }

  /* ------------------------------------------------------------ barres horizontales (et pareto) */
  function barres(meta, p, ctx, pareto) {
    const n = p.cat.length, rowH = 30, T = pareto ? 24 : 6, labW = 214, right = pareto ? 168 : 124;
    const h = T + n * rowH + 6, barW = W - labW - right, max = Math.max(1, ...p.v);
    let inner = pareto ? `<text x="${W - 6}" y="14" text-anchor="end" class="axe">Part cumulée</text>` : "";
    p.cat.forEach((c, i) => {
      const y = T + i * rowH, bw = Math.max(p.v[i] > 0 ? 3 : 0, (barW * p.v[i]) / max);
      const t = `${c} : ${F.n(p.v[i])} ${meta.unite} (${partTxt(p.part[i])}${pareto ? ", cumul " + partTxt(p.cumul[i]) : ""})`;
      inner += `<text x="${labW - 8}" y="${y + 19}" text-anchor="end" class="etiq">${esc(F.court(c, 32))}<title>${esc(c)}</title></text>` +
        `<rect x="${labW}" y="${y + 5}" width="${bw.toFixed(1)}" height="19" rx="4" class="f1" ${tip(t)}/>` +
        `<text x="${labW + bw + 8}" y="${y + 19}" class="val">${F.n(p.v[i])}${pareto ? "" : `<tspan class="axe"> · ${partTxt(p.part[i])}</tspan>`}</text>` +
        (pareto ? `<text x="${W - 6}" y="${y + 19}" text-anchor="end" class="axe">${partTxt(p.cumul[i])}</text>` : "");
    });
    const lib = `${meta.nom}. ` + liste(p.cat.map((c, i) => [c, F.n(p.v[i])]), 12);
    return { svg: svg(W, h, inner, lib), libelle: "" };
  }

  /* ------------------------------------------------------------ colonnes verticales */
  function colonnes(meta, p) {
    const n = p.cat.length, L = 56, R = 12, T = 22;
    const iw0 = W - L - R, slot = iw0 / n;
    const rot = Math.max(...p.cat.map((c) => c.length)) * 6.4 > slot - 4;
    const B = rot ? 78 : 40, h = 250 + (rot ? 38 : 0), ih = h - T - B;
    const e = F.echelle(Math.max(1, ...p.v));
    const Y = (v) => T + ih * (1 - v / e.max);
    let g = "";
    for (let t = 0; t <= e.max + 1e-9; t += e.pas) {
      g += `<line x1="${L}" x2="${W - R}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}" class="grille"/>` +
           `<text x="${L - 8}" y="${(Y(t) + 4).toFixed(1)}" text-anchor="end" class="axe">${F.n(t)}</text>`;
    }
    p.cat.forEach((c, i) => {
      const bw = slot * 0.62, x = L + slot * i + (slot - bw) / 2, y = Y(p.v[i]);
      const t = `${c} : ${F.n(p.v[i])} ${meta.unite} (${partTxt(p.part[i])})`;
      g += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(0, Y(0) - y).toFixed(1)}" rx="4" class="f1" ${tip(t)}/>`;
      if (n <= 12) g += `<text x="${(x + bw / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" class="val">${F.n(p.v[i])}</text>`;
      const lx = L + slot * i + slot / 2;
      g += rot
        ? `<text x="${lx.toFixed(1)}" y="${h - B + 14}" text-anchor="end" transform="rotate(-35 ${lx.toFixed(1)} ${h - B + 14})" class="axe">${esc(c)}</text>`
        : `<text x="${lx.toFixed(1)}" y="${h - B + 18}" text-anchor="middle" class="axe">${esc(c)}</text>`;
    });
    return { svg: svg(W, h, g, `${meta.nom}. ` + liste(p.cat.map((c, i) => [c, F.n(p.v[i])]), 12)), libelle: "" };
  }

  /* ------------------------------------------------------------ barres empilées (parts) */
  const TEXTE_CLAIR = new Set([1, 6, 7, 8]);
  function empile(meta, p) {
    const n = p.cat.length, rowH = 36, T = 40, labW = 150, right = 96, barW = W - labW - right;
    const h = T + n * rowH + 8;
    let inner = "", lx = 4;
    p.series.forEach((s, k) => {
      inner += `<rect x="${lx}" y="6" width="12" height="12" rx="3" class="f${(k % 8) + 1}"/><text x="${lx + 18}" y="16" class="axe">${esc(s.nom)}</text>`;
      lx += 38 + s.nom.length * 6.6;
    });
    p.cat.forEach((c, i) => {
      const y = T + i * rowH;
      inner += `<text x="${labW - 8}" y="${y + 21}" text-anchor="end" class="etiq">${esc(F.court(c, 22))}</text>`;
      let x = labW;
      p.series.forEach((s, k) => {
        const w = (barW * s.p[i]) / 100, col = (k % 8) + 1;
        if (w > 0) {
          const t = `${c} · ${s.nom} : ${F.n(s.v[i])} ${meta.unite} (${partTxt(s.p[i])})`;
          inner += `<rect x="${x.toFixed(1)}" y="${y + 6}" width="${Math.max(0, w - 2).toFixed(1)}" height="24" rx="3" class="f${col}" ${tip(t)}/>`;
          if (w > 38) inner += `<text x="${(x + w / 2 - 1).toFixed(1)}" y="${y + 23}" text-anchor="middle" class="dans ${TEXTE_CLAIR.has(col) ? "blanc" : "noir"}">${F.n1(s.p[i])}${NB}%</text>`;
        }
        x += w;
      });
      inner += `<text x="${W - 4}" y="${y + 23}" text-anchor="end" class="axe">n${NB}=${NB}${F.n(p.totaux[i])}</text>`;
    });
    const lib = `${meta.nom}. ` + p.cat.map((c, i) => `${c} : ` + p.series.map((s) => `${s.nom} ${partTxt(s.p[i])}`).join(", ")).join(" ; ");
    return { svg: svg(W, h, inner, lib), libelle: "" };
  }

  /* ------------------------------------------------------------ carte de chaleur */
  function chaleur(meta, p) {
    const L = 76, T = 24, R = 6, nl = p.lignes.length, nc = p.colonnes.length;
    const cw = (W - L - R) / nc, ch = 28, h = T + nl * ch + 44;
    let inner = "";
    p.colonnes.forEach((c, j) => {
      if (j % 3 === 0) inner += `<text x="${(L + cw * j + cw / 2).toFixed(1)}" y="${T - 8}" text-anchor="middle" class="axe">${esc(c)}</text>`;
    });
    p.lignes.forEach((l, i) => {
      inner += `<text x="${L - 8}" y="${T + i * ch + 18}" text-anchor="end" class="etiq">${esc(l)}</text>`;
      p.colonnes.forEach((c, j) => {
        const v = p.v[i][j], pct = p.max ? 6 + (84 * v) / p.max : 6;
        inner += `<rect x="${(L + cw * j + 1).toFixed(1)}" y="${T + i * ch + 1}" width="${(cw - 2).toFixed(1)}" height="${ch - 2}" rx="3" ${fillSeq(pct.toFixed(0))} ${tip(`${l}, ${c} : ${F.n(v)} ${meta.unite}`)}/>`;
      });
    });
    const gy = T + nl * ch + 14;
    inner += `<text x="${L}" y="${gy + 11}" class="axe">0</text><rect x="${L + 20}" y="${gy}" width="120" height="12" rx="3" style="fill:url(#deg)"/>` +
             `<text x="${L + 148}" y="${gy + 11}" class="axe">${F.n(p.max)} ${esc(meta.unite)}</text>`;
    const defs = `<defs><linearGradient id="deg"><stop offset="0" style="stop-color:color-mix(in srgb, var(--brand) 6%, var(--surface))"/><stop offset="1" style="stop-color:color-mix(in srgb, var(--brand) 90%, var(--surface))"/></linearGradient></defs>`;
    return { svg: svg(W, h, defs + inner, `${meta.nom}. Carte de chaleur jour × heure, maximum ${F.n(p.max)} ${meta.unite}.`), libelle: "" };
  }

  /* ------------------------------------------------------------ entonnoir */
  function entonnoir(meta, p) {
    const n = p.cat.length, rowH = 44, labW = 186, right = 118, zone = W - labW - right;
    const max = Math.max(1, p.v[0]), h = n * rowH + 8;
    let inner = "";
    p.cat.forEach((c, i) => {
      const y = 4 + i * rowH, bw = Math.max(3, (zone * p.v[i]) / max), x = labW + (zone - bw) / 2;
      inner += `<text x="${labW - 8}" y="${y + 27}" text-anchor="end" class="etiq">${esc(c)}</text>` +
        `<rect x="${x.toFixed(1)}" y="${y + 4}" width="${bw.toFixed(1)}" height="30" rx="5" class="f${(i % 8) + 1}" ${tip(`${c} : ${F.n(p.v[i])} (${partTxt(p.part[i])} du total des usagers)`)}/>` +
        `<text x="${labW + zone + 10}" y="${y + 25}" class="val">${F.n(p.v[i])}<tspan class="axe"> · ${partTxt(p.part[i])}</tspan></text>`;
    });
    return { svg: svg(W, h, inner, `${meta.nom}. ` + liste(p.cat.map((c, i) => [c, F.n(p.v[i])]), 6)), libelle: "" };
  }

  /* ------------------------------------------------------------ liste classée (tri par colonne, filtre) */
  function listeClassee(meta, p) {
    const id = "lst-" + meta.id;
    const html = `<div class="liste">
      <div class="liste-barre"><label class="sr" for="${id}-q">Filtrer la liste</label>
        <input type="search" id="${id}-q" placeholder="Filtrer par nom…" autocomplete="off"><span class="liste-n" aria-live="polite"></span></div>
      <div class="liste-wrap" tabindex="0" role="region" aria-label="${esc(meta.nom)}"><table>
        <thead><tr>${p.colonnes.map((c, k) => `<th scope="col" aria-sort="none" class="${k > 1 ? "num" : ""}"><button type="button" class="tri" data-k="${k}">${esc(c)}<span class="tri-f" aria-hidden="true"></span></button></th>`).join("")}</tr></thead>
        <tbody></tbody>${p.pied ? "<tfoot></tfoot>" : ""}</table></div></div>`;
    return { svg: html, libelle: "", apres: (el) => brancherListe(el, p) };
  }
  function brancherListe(el, p) {
    const num = p.colonnes.map((_, k) => p.lignes.length > 0 && typeof p.lignes[0][k] === "number");
    const tb = el.querySelector("tbody"), pied = el.querySelector("tfoot"), q = el.querySelector("input"), n = el.querySelector(".liste-n");
    const etat = { k: -1, dir: -1 };
    const cel = (x, k) => `<td class="${num[k] ? "num" : ""}">${num[k] ? F.n(x) : esc(x)}</td>`;
    const ligne = (r) => `<tr>${r.map((x, k) => (k === 0 ? `<th scope="row">${esc(x)}</th>` : cel(x, k))).join("")}</tr>`;
    function afficher() {
      const f = q.value.trim().toLowerCase();
      const l = p.lignes.map((r, i) => [r, i]).filter(([r]) => !f || r.some((x, k) => !num[k] && String(x).toLowerCase().includes(f)));
      if (etat.k >= 0) {
        l.sort(([a, ia], [b, ib]) => {
          const x = a[etat.k], y = b[etat.k];
          const c = num[etat.k] ? (x == null ? -1 : x) - (y == null ? -1 : y) : String(x).localeCompare(String(y), "fr");
          return c * etat.dir || ia - ib;
        });
      }
      tb.innerHTML = l.map(([r]) => ligne(r)).join("") || `<tr><td colspan="${p.colonnes.length}" class="vide">Aucune ligne ne correspond.</td></tr>`;
      if (pied) pied.innerHTML = ligne(p.pied);
      n.textContent = `${F.n(l.length)} sur ${F.n(p.lignes.length)}`;
      el.querySelectorAll("th[aria-sort]").forEach((th, k) => {
        th.setAttribute("aria-sort", etat.k === k ? (etat.dir > 0 ? "ascending" : "descending") : "none");
        th.querySelector(".tri-f").textContent = etat.k === k ? (etat.dir > 0 ? " ▲" : " ▼") : "";
      });
    }
    el.querySelectorAll(".tri").forEach((b) => b.addEventListener("click", () => {
      const k = Number(b.dataset.k);
      if (etat.k === k) etat.dir = -etat.dir; else { etat.k = k; etat.dir = num[k] ? -1 : 1; }
      afficher();
    }));
    q.addEventListener("input", afficher);
    afficher();
  }

  /* ------------------------------------------------------------ axe routier : une ligne, un trait par point de repère (PR) */
  const AXE_CHOIX = {};        // axe choisi par indicateur (mémorisé le temps de la visite)
  let axeN = 0;
  const axeCourant = (meta, p) => p.axes.find((a) => a.nom === AXE_CHOIX[meta.id]) || p.axes[0];

  /* « PR 47, de 300 à 399 m » : position d'une tranche le long de l'axe (pos est en tranches de `pas` mètres) */
  const posTxt = (pas, pos) => { const m = pos * pas, d = m % 1000; return pas >= 1000 ? `PR ${Math.floor(m / 1000)}` : `PR ${Math.floor(m / 1000)}, de ${d} à ${d + pas - 1} m`; };
  const kmTxt = (km) => F.n(Math.round(km * 10) / 10);
  const classeT = (t) => (t >= 2 ? "tue" : t === 1 ? "t1" : "f1");

  function profilAxe(meta, a, pas, coms) {
    const L = 56, R = 18, T = 18, iw = W - L - R, ih = 212;
    /* Regroupement à l'affichage : tranches de 100 m sur un axe court, plus larges sur un axe long, pour que les traits restent lisibles. */
    const brut = a.pk, k0 = Math.min(...brut.map((x) => x[0])), k1 = Math.max(...brut.map((x) => x[0]));
    const k = [1, 2, 5, 10, 20, 50, 100].find((q) => (k1 - k0 + 1) / q <= Math.floor(iw / 5)) || 200;
    const reg = new Map();
    brut.forEach(([pos, n, t, ci]) => { const g = Math.floor(pos / k), e = reg.get(g) || { n: 0, t: 0, c: {} }; e.n += n; e.t += t; e.c[ci] = (e.c[ci] || 0) + n; reg.set(g, e); });
    const tr = [...reg.entries()].sort((p, q) => p[0] - q[0]).map(([g, e]) => [g, e.n, e.t, +Object.entries(e.c).sort((p, q) => q[1] - p[1])[0][0]]);
    const pas2 = pas * k, pk = pas2 / 1000;
    const km = (x) => x * pk;
    const xs = tr.map((x) => km(x[0]));
    let lo = Math.min(...xs), hi = Math.max(...xs) + pk;
    if (hi - lo < 4) { const m = (lo + hi) / 2; lo = m - 2; hi = m + 2; }
    const maxn = Math.max(...tr.map((x) => x[1]));
    const e = F.echelle(maxn);
    const X = (k) => L + (iw * (k - lo)) / (hi - lo);
    const Y = (n) => T + ih * (1 - n / e.max);
    const y0 = Y(0);
    const r = Math.max(1.8, Math.min(4.5, (iw / ((hi - lo) / pk)) * 0.45));
    let g = "";
    for (let t = 0; t <= e.max + 1e-9; t += e.pas) {
      g += `<line x1="${L}" x2="${W - R}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}" class="grille"/><text x="${L - 8}" y="${(Y(t) + 4).toFixed(1)}" text-anchor="end" class="axe">${F.n(t)}</text>`;
    }
    const pasKm = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((s) => (hi - lo) / s <= 14) || 1000;
    let rep = "";
    for (let t = Math.ceil(lo / pasKm) * pasKm; t <= hi; t += pasKm) {
      rep += `<line x1="${X(t).toFixed(1)}" x2="${X(t).toFixed(1)}" y1="${y0 + 6}" y2="${y0 + 12}" class="repere"/><text x="${X(t).toFixed(1)}" y="${y0 + 26}" text-anchor="middle" class="axe">${t}</text>`;
    }
    const route = `<line x1="${X(lo).toFixed(1)}" x2="${X(hi).toFixed(1)}" y1="${y0 + 2}" y2="${y0 + 2}" class="route"/><line x1="${X(lo).toFixed(1)}" x2="${X(hi).toFixed(1)}" y1="${y0 + 2}" y2="${y0 + 2}" class="route-axe"/>`;
    /* bande des communes traversées : une commune par suite de tranches ; la frontière entre deux communes est au milieu du vide qui les sépare */
    const segs = [];
    tr.forEach(([pos, , , ci]) => {
      const d = km(pos), f = d + pk, prec = segs[segs.length - 1];
      if (prec && prec.ci === ci) prec.f = f;
      else if (prec) { const mid = (prec.f + d) / 2; prec.f = mid; segs.push({ ci, d: mid, f }); }
      else segs.push({ ci, d, f });
    });
    /* Une bande fine pour l'étendue de chaque commune, et son nom écrit à la verticale dessous (comme sur un profil de course).
       Les communes les plus longues sont nommées en premier ; une commune trop proche d'une autre n'a que son infobulle. */
    const yb = y0 + 34, haut = 12, yt = yb + haut + 8, MAXC = 26, ECART = 16;
    const et = segs.map((s) => { const x1 = X(s.d), x2 = X(s.f), nom = coms[s.ci] || ""; return { s, x1, x2, w: x2 - x1, nom, cx: (x1 + x2) / 2 }; });
    const posees = [];
    et.slice().sort((p, q) => q.w - p.w).forEach((o) => { if (o.nom && posees.every((x) => Math.abs(x - o.cx) >= ECART)) { o.lab = true; posees.push(o.cx); } });
    const court = (n) => (n.length > MAXC ? n.slice(0, MAXC - 1) + "…" : n);
    const longueur = Math.max(0, ...et.filter((o) => o.lab).map((o) => court(o.nom).length * 6.6));
    let bande = "", fond = "";
    et.forEach((o, n) => {
      if (n % 2 === 0) fond += `<rect x="${o.x1.toFixed(1)}" y="${T}" width="${Math.max(0.5, o.w).toFixed(1)}" height="${ih}" class="seg-bg"/>`;
      bande += `<rect x="${o.x1.toFixed(1)}" y="${yb}" width="${Math.max(0.5, o.w - 1).toFixed(1)}" height="${haut}" rx="2" class="seg-c s${n % 2}" ${tip(`${o.nom || "Commune inconnue"} : du km ${kmTxt(o.s.d)} au km ${kmTxt(o.s.f)}`)}/>`;
      if (o.lab) { const x = (o.cx - 4).toFixed(1); bande += `<text x="${x}" y="${yt}" transform="rotate(90 ${x} ${yt})" class="axe seg-t">${esc(court(o.nom))}</text>`; }
    });
    const h = yt + longueur + 38;
    let tiges = "", pts = "";
    tr.forEach(([pos, n, t, ci]) => {
      const x = X(km(pos) + pk / 2).toFixed(1), y = Y(n).toFixed(1), cl = classeT(t);
      tiges += `<line x1="${x}" x2="${x}" y1="${y0 - 3}" y2="${y}" class="tige ${cl}"/>`;
      pts += `<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}" class="point ${cl}" tabindex="-1" ${tip(`${a.nom}${coms[ci] ? ` · ${coms[ci]}` : ""}, ${posTxt(pas2, pos)} : ${F.n(n)} accident${n > 1 ? "s" : ""}${t ? `, ${F.n(t)} tué${t > 1 ? "s" : ""}` : ", aucun tué"}`)}/>`;
    });
    const leg = [["f1", "Aucun tué", 0], ["t1", "1 tué", 100], ["tue", "2 tués ou plus", 190]].map(([cl, txt, dx]) =>
      `<circle cx="${L + dx}" cy="${h - 18}" r="5" class="point ${cl}"/><text x="${L + dx + 12}" y="${h - 14}" class="axe">${txt}</text>`).join("") +
      `<text x="${W - R}" y="${h - 14}" text-anchor="end" class="axe">Point kilométrique (km) · tranches de ${pas2 >= 1000 ? F.n(pas2 / 1000) + " km" : pas2 + " m"}</text>`;
    const lib = `${meta.nom} : ${a.nom}, ${F.n(a.n)} accidents, du km ${kmTxt(lo)} au km ${kmTxt(hi)}. ` +
      liste(tr.slice().sort((x, y) => y[1] - x[1]).map((x) => [posTxt(pas2, x[0]), F.n(x[1])]), 6);
    return svg(W, h, fond + g + route + bande + tiges + pts + rep + leg, lib);
  }

  function axe(meta, p) {
    if (!p.axes.length) return { svg: `<p class="vide">Aucun accident n'est placé sur un axe pour ce territoire et cette période.</p>`, libelle: "" };
    const id = "axe-" + meta.id + "-" + ++axeN, a0 = axeCourant(meta, p);
    const html = `<div class="axe-v"><div class="axe-barre"><label for="${id}">Axe</label><select id="${id}">${p.axes.map((a) => `<option value="${esc(a.nom)}" ${a === a0 ? "selected" : ""}>${esc(a.nom)} · ${F.n(a.n)} accident${a.n > 1 ? "s" : ""}</option>`).join("")}</select>` +
      `<span class="axe-s" aria-live="polite"></span></div><div class="axe-g"></div></div>`;
    return { svg: html, libelle: "", apres: (el) => {
      const sel = el.querySelector("select"), zone = el.querySelector(".axe-g"), s = el.querySelector(".axe-s");
      const dessiner = () => {
        const a = p.axes.find((x) => x.nom === sel.value) || p.axes[0];
        AXE_CHOIX[meta.id] = a.nom;
        zone.innerHTML = profilAxe(meta, a, p.pas, p.coms);
        const k = a.pk.map((x) => x[0] * p.pas / 1000);
        s.textContent = `${F.n(a.n)} accident${a.n > 1 ? "s" : ""}, ${F.n(a.tues)} tué${a.tues > 1 ? "s" : ""}, du km ${kmTxt(Math.min(...k))} au km ${kmTxt(Math.max(...k) + p.pas / 1000)}`;
      };
      sel.addEventListener("change", dessiner);
      dessiner();
    } };
  }

  /* ------------------------------------------------------------ tableau (vue accessible) et exports */
  function tableau(meta, p, ctx) {
    const v = meta.visuel;
    const u = meta.unite;
    if (v === "chiffre" || v === "jauge") {
      return { head: ["Indicateur", `Valeur (${u})`], rows: [[meta.nom, p.v]] };
    }
    if (v === "courbe") {
      const cols = p.series.flatMap((s) => (s.prec ? [{ nom: s.nom + (ctx && ctx.periodeNom ? ` ${ctx.periodeNom}` : ""), v: s.v }, { nom: s.nom + (ctx && ctx.annPrec ? ` ${ctx.annPrec}` : " N-1"), v: s.prec }] : [{ nom: s.nom, v: s.v }]));
      return { head: ["", ...cols.map((s) => s.nom + (cols.length > 1 ? "" : ` (${u})`))], rows: p.labels.map((l, i) => [l, ...cols.map((s) => s.v[i])]) };
    }
    if (v === "empile") {
      return { head: ["", ...p.series.map((s) => s.nom + " (n)"), "Total"], rows: p.cat.map((c, i) => [c, ...p.series.map((s) => s.v[i]), p.totaux[i]]) };
    }
    if (v === "chaleur") {
      return { head: ["", ...p.colonnes], rows: p.lignes.map((l, i) => [l, ...p.v[i]]) };
    }
    if (v === "liste") {
      return { head: p.colonnes, rows: p.pied ? [...p.lignes, p.pied] : p.lignes };
    }
    if (v === "axe") {
      const a = p.axes.length ? axeCourant(meta, p) : null;
      return { head: ["Axe", "Position (PR + distance)", "Commune", "Accidents", "Tués"], rows: a ? a.pk.map(([pos, n, t, ci]) => [a.nom, posTxt(p.pas, pos), p.coms[ci], n, t]) : [] };
    }
    const head = ["Catégorie", `Valeur (${u})`, "Part (%)"].concat(v === "pareto" ? ["Part cumulée (%)"] : []);
    const rows = p.cat.map((c, i) => [c, p.v[i], p.part[i]].concat(v === "pareto" ? [p.cumul[i]] : []));
    if (p.nd && p.nd.n) rows.push(["Non renseigné", p.nd.n, p.nd.part].concat(v === "pareto" ? [""] : []));
    return { head, rows };
  }

  /* Format « long » pour les exports CSV : [catégorie, série, valeur]. */
  function longues(meta, p, ctx) {
    const v = meta.visuel;
    if (v === "chiffre" || v === "jauge") return [[meta.nom, "", p.v]];
    if (v === "courbe") return p.series.flatMap((s) => p.labels.map((l, i) => [l, s.nom, s.v[i]]).concat(s.prec ? p.labels.map((l, i) => [l, s.nom + " " + (ctx && ctx.annPrec ? ctx.annPrec : "N-1"), s.prec[i]]) : []));
    if (v === "empile") return p.series.flatMap((s) => p.cat.map((c, i) => [c, s.nom, s.v[i]]));
    if (v === "chaleur") return p.lignes.flatMap((l, i) => p.colonnes.map((c, j) => [l, c, p.v[i][j]]));
    if (v === "axe") return p.axes.flatMap((a) => a.pk.flatMap(([pos, n, t, ci]) => { const c = `${a.nom} · ${posTxt(p.pas, pos)}${p.coms[ci] ? " · " + p.coms[ci] : ""}`; return [[c, "accidents", n], [c, "tués", t]]; }));
    if (v === "liste") {
      const rows = p.pied ? [...p.lignes, p.pied] : p.lignes;
      return rows.flatMap((r) => p.colonnes.slice(2).map((c, k) => [r[0], c, r[k + 2]]));
    }
    const out = p.cat.map((c, i) => [c, "", p.v[i]]);
    if (p.nd && p.nd.n) out.push(["Non renseigné", "", p.nd.n]);
    return out;
  }

  const RENDUS = { chiffre, jauge, courbe, barres: (m, p, c) => barres(m, p, c, false), pareto: (m, p, c) => barres(m, p, c, true),
    colonnes, empile, chaleur, entonnoir, liste: listeClassee, axe };
  const NOMS_TYPES = { chiffre: "Chiffre clé", jauge: "Jauge", courbe: "Courbe", barres: "Barres", pareto: "Classement cumulé",
    colonnes: "Histogramme", empile: "Barres empilées", chaleur: "Carte de chaleur", entonnoir: "Entonnoir", liste: "Liste classée", axe: "Axe routier" };
  const LECTURE = {
    chiffre: "Le grand nombre est la valeur sur la période choisie. La flèche compare avec l'année précédente (seulement quand une année précise est choisie).",
    jauge: "L'arc se remplit en proportion de la valeur sur l'échelle indiquée à ses deux extrémités.",
    courbe: "Chaque point est une valeur ; survolez-le pour la lire. L'axe vertical commence à zéro.",
    barres: "Chaque barre est une catégorie, du plus fréquent au moins fréquent (sauf ordre naturel). Le pourcentage est la part du total.",
    pareto: "Les catégories sont triées de la plus fréquente à la moins fréquente. La colonne de droite cumule leurs parts : elle montre combien de catégories suffisent à couvrir l'essentiel.",
    colonnes: "Chaque colonne est une catégorie ordonnée (âge, jour, vitesse…). Sa hauteur est le nombre d'accidents ou de personnes.",
    empile: "Chaque barre représente 100 % d'une catégorie, découpée selon la gravité. Les pourcentages comparent les catégories entre elles ; l'effectif total est indiqué à droite.",
    chaleur: "Plus une case est foncée, plus le nombre est élevé. Lignes : jours de la semaine ; colonnes : heures.",
    entonnoir: "Chaque barre est une étape ; sa largeur est proportionnelle au nombre de personnes. Le pourcentage est la part par rapport à la première étape.",
    axe: "La ligne grise est la route, graduée en kilomètres. Chaque trait vertical regroupe les accidents d'une tranche de 100 m : sa hauteur est le nombre d'accidents, sa couleur le nombre de personnes tuées (bleu : aucune, orange : une, rouge : deux ou plus). La bande sous la ligne indique les communes traversées. Choisissez l'axe dans la liste ; survolez un point pour lire le détail.",
    liste: "Cliquez sur un en-tête de colonne pour trier, une deuxième fois pour inverser. Le champ « Filtrer » cherche dans les noms. La dernière ligne regroupe ce qui n'est pas listé.",
  };

  window.Visuels = {
    rendre(meta, payload, ctx) { W = ctx.taille === "l" ? 980 : 600; return RENDUS[meta.visuel](meta, payload, ctx); },
    tableau, longues, NOMS_TYPES, LECTURE,
  };
})();
