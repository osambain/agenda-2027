(function () {
  "use strict";

  var MOIS = [
    "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
    "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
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

  function carteEvenement(ev) {
    var parties = String(ev.date || "").split("-");
    var jour = parties[2] || "";
    var moisNum = parseInt(parties[1], 10);
    var couleur = couleurCategorie(ev.categorie);
    var meta = [];
    if (ev.heure) meta.push("🕐 " + escapeHtml(ev.heure));
    if (ev.lieu) meta.push("📍 " + escapeHtml(ev.lieu));

    var html = '<article class="evenement" style="--couleur-categorie:' + couleur + '">';
    html += '<div class="date-bloc"><div class="jour">' + escapeHtml(jour) + '</div>';
    html += '<div class="mois">' + (MOIS[moisNum - 1] || "").slice(0, 4) + '</div></div>';
    html += '<div class="contenu">';
    html += '<h3>' + escapeHtml(ev.titre) + ' <span class="badge">' + escapeHtml(labelCategorie(ev.categorie)) + '</span></h3>';
    if (meta.length) html += '<div class="meta">' + meta.join(" <span>·</span> ") + '</div>';
    if (ev.description) html += '<p class="description">' + escapeHtml(ev.description) + '</p>';
    html += '</div></article>';
    return html;
  }

  function renderAnnee() {
    var data = window.AGENDA;
    var conteneur = document.getElementById("annee");
    if (!conteneur || !data) return;

    var titreEl = document.getElementById("titre-page");
    if (titreEl) titreEl.textContent = data.titre;
    document.title = data.titre;
    var anneeEl = document.getElementById("annee-entete");
    if (anneeEl) anneeEl.textContent = data.annee;

    var parMois = {};
    (data.evenements || []).forEach(function (ev) {
      var moisNum = parseInt(String(ev.date || "").split("-")[1], 10);
      if (moisNum >= 1 && moisNum <= 12) {
        (parMois[moisNum] = parMois[moisNum] || []).push(ev);
      }
    });

    var html = "";
    for (var m = 1; m <= 12; m++) {
      var evs = trierEvenements(parMois[m] || []);
      html += '<section class="carte-mois" id="mois-' + m + '">';
      html += '<h3>' + MOIS[m - 1] + ' <span class="nb">' + evs.length + '</span></h3>';
      if (evs.length) {
        html += '<ul>';
        evs.forEach(function (ev) {
          var jour = String(ev.date).split("-")[2];
          html += '<li><span class="jour">' + escapeHtml(jour) + '</span>' +
                  '<span class="titre-ev">' + escapeHtml(ev.titre) + '</span></li>';
        });
        html += '</ul>';
      } else {
        html += '<p class="vide">Aucun événement ce mois-ci.</p>';
      }
      html += '</section>';
    }
    conteneur.innerHTML = html;
  }

  window.AgendaUI = {
    renderAnnee: renderAnnee,
    carteEvenement: carteEvenement,
    trierEvenements: trierEvenements,
    escapeHtml: escapeHtml,
    couleurCategorie: couleurCategorie,
    labelCategorie: labelCategorie,
    MOIS: MOIS
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderAnnee);
  } else {
    renderAnnee();
  }
})();
