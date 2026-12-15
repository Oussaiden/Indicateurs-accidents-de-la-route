/* Formats à la française et petits outils. Aucun calcul métier : seulement de la mise en forme. */
(function () {
  "use strict";
  const nf0 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0, useGrouping: "always" });
  const nf1 = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: "always" });
  const NBSP = " ";

  const Fmt = {
    NBSP,
    n(v) { return v == null ? "n/d" : Number.isInteger(v) ? nf0.format(v) : nf1.format(v); },
    n1(v) { return nf1.format(v); },
    pct(v) { return nf1.format(v) + NBSP + "%"; },
    signe(v) { return (v > 0 ? "+" : v < 0 ? "−" : "") + nf1.format(Math.abs(v)); },
    date(iso) {
      const d = new Date(iso);
      return isNaN(d) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
    },
    esc(s) {
      return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    },
    court(s, max) { return s.length > max ? s.slice(0, max - 1) + "…" : s; },
    /* Graduation « ronde » d'un axe : renvoie le maximum et le pas. */
    echelle(max, cibles) {
      cibles = cibles || 4;
      if (!(max > 0)) return { max: 1, pas: 1 };
      const brut = max / cibles;
      const p = Math.pow(10, Math.floor(Math.log10(brut)));
      const f = brut / p;
      const pas = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
      return { max: Math.ceil(max / pas) * pas, pas };
    },
  };
  window.Fmt = Fmt;
})();
