(function () {
  "use strict";

  var MOIS = [
    "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
    "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
  ];

  var JOURS = ["DI", "LU", "MA", "ME", "JE", "VE", "SA"];

  var COULEURS_MOIS = [
    "#243b6b", "#5b3a6e", "#1f4e79", "#2e6153", "#6b4226", "#4a4a72",
    "#155e63", "#6e3a52", "#3a5a40", "#5a4632", "#43385f", "#5f3636"
  ];

  function escapeHtml(texte) {
    return String(texte == null ? "" : texte)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function couleurCategorie(cle) {
    var cats = (window.AGENDA && window.AGENDA.categories) || {};
    return (cats[cle] && cats[cle].couleur) || "#64748b";
  }

  function labelCategorie(cle) {
    var cats = (window.AGENDA && window.AGENDA.categories) || {};
    return (cats[cle] && cats[cle].label) || cle || "Autre";
  }

  function trierEvenements(liste) {
    return liste.slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return (a.heure || "") < (b.heure || "") ? -1 : 1;
    });
  }

  function joursDansMois(annee, mois) {
    return new Date(annee, mois, 0).getDate();
  }

  function abregeJour(annee, mois, jour) {
    return JOURS[new Date(annee, mois - 1, jour).getDay()];
  }

  function renderAnnee() {
    var data = window.AGENDA;
    var conteneur = document.getElementById("planner");
    if (!conteneur || !data) return;

    var titreEl = document.getElementById("titre-page");
    if (titreEl) titreEl.textContent = data.titre;
    document.title = data.titre;
    var anneeEl = document.getElementById("annee-entete");
    if (anneeEl) anneeEl.textContent = data.annee;

    var parDate = {};
    (data.evenements || []).forEach(function (ev) {
      if (ev.date) parDate[ev.date] = ev;
    });

    var html = "";
    for (var m = 1; m <= 12; m++) {
      var nbJours = joursDansMois(data.annee, m);
      var couleur = COULEURS_MOIS[m - 1];
      html += '<section class="mois-col" id="mois-' + m + '" style="--couleur-mois:' + couleur + '">';
      html += '<h3>' + MOIS[m - 1] + '</h3>';

      for (var j = 1; j <= nbJours; j++) {
        var iso = data.annee + "-" +
          (m < 10 ? "0" + m : m) + "-" +
          (j < 10 ? "0" + j : j);
        var abrev = abregeJour(data.annee, m, j);
        var weekend = (abrev === "SA" || abrev === "DI") ? " weekend" : "";
        var ev = parDate[iso];
        if (ev) {
          var couleurEv = couleurCategorie(ev.categorie);
          var texte = ev.titre + (ev.lieu ? " — " + ev.lieu : "");
          html += '<div class="jour-ligne evenement" style="--ev:' + couleurEv + '" title="' +
            escapeHtml(ev.titre) + '">' +
            '<span class="jr">' + abrev + '</span>' +
            '<span class="num">' + j + '</span>' +
            '<span class="txt">' + escapeHtml(texte) + '</span>' +
            '</div>';
        } else {
          html += '<div class="jour-ligne' + weekend + '">' +
            '<span class="jr">' + abrev + '</span>' +
            '<span class="num">' + j + '</span>' +
            '<span class="txt"></span>' +
            '</div>';
        }
      }
      html += '</section>';
    }
    conteneur.innerHTML = html;

    var legende = document.getElementById("legende");
    if (legende) {
      var cats = data.categories || {};
      var htmlLeg = "";
      Object.keys(cats).forEach(function (cle) {
        htmlLeg += '<span class="legende-item">' +
          '<span class="pastille" style="background:' + cats[cle].couleur + '"></span>' +
          escapeHtml(cats[cle].label) + '</span>';
      });
      legende.innerHTML = htmlLeg;
    }
  }

  window.AgendaUI = {
    renderAnnee: renderAnnee,
    trierEvenements: trierEvenements,
    escapeHtml: escapeHtml,
    couleurCategorie: couleurCategorie,
    labelCategorie: labelCategorie,
    MOIS: MOIS,
    JOURS: JOURS
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderAnnee);
  } else {
    renderAnnee();
  }
})();
