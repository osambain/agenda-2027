// ===== Barre de navigation unifiée =====
// Injectée de la même façon sur toutes les pages : une seule source,
// donc le menu est toujours identique. La page où l'on se trouve est surlignée.
// Sur le planning (responsable uniquement), un bouton « + Ajouter » ouvre un
// menu : événement Option/Perso (formulaire d'ajout rapide) ou fiche OP.
(function () {
  var PAGES = [
    { href: "index.html", label: "Planning" },
    { href: "op.html", label: "Fiches OP" },
    { href: "tableau-de-bord.html", label: "Tableau de bord" },
    { href: "achats.html", label: "Achats" },
    { href: "charges.html", label: "Charges pro" },
    { href: "back-office.html", label: "Gestion des MDP" }
  ];

  function pageCourante() {
    var p = String(location.pathname.split("/").pop() || "");
    return p === "" ? "index.html" : p;
  }

  function construire() {
    var courante = pageCourante();
    var nav = document.createElement("nav");
    nav.className = "nav-unifie";
    var html = '<span class="nav-marque">Agenda 2027</span><div class="nav-liens">';
    PAGES.forEach(function (p) {
      html += '<a href="' + p.href + '"' +
        (p.href === courante ? ' class="actif" aria-current="page"' : '') +
        '>' + p.label + '</a>';
    });
    html += '</div>';
    if (courante === "index.html") {
      html +=
        '<div class="nav-ajout">' +
          '<button type="button" id="btn-nav-ajout" class="btn btn-primaire" aria-haspopup="true" aria-expanded="false">＋ Ajouter</button>' +
          '<div id="menu-nav-ajout" class="menu-deroulant">' +
            '<a href="#" id="nav-ajout-evenement">Événement (Option / Perso)</a>' +
            '<a href="op.html">Fiche OP</a>' +
          '</div>' +
        '</div>';
    }
    nav.innerHTML = html;
    return nav;
  }

  function installerMenuAjout(nav) {
    var btn = nav.querySelector("#btn-nav-ajout");
    var menu = nav.querySelector("#menu-nav-ajout");
    if (!btn || !menu) return;
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      var ouvert = menu.classList.toggle("ouvert");
      btn.setAttribute("aria-expanded", ouvert ? "true" : "false");
    });
    var lienEvenement = nav.querySelector("#nav-ajout-evenement");
    if (lienEvenement) {
      lienEvenement.addEventListener("click", function (e) {
        e.preventDefault();
        menu.classList.remove("ouvert");
        btn.setAttribute("aria-expanded", "false");
        var barre = document.querySelector(".barre-ajout");
        if (barre && barre.scrollIntoView) barre.scrollIntoView({ behavior: "smooth", block: "center" });
        var titre = document.getElementById("fr-titre");
        if (titre) titre.focus();
      });
    }
    document.addEventListener("click", function (e) {
      if (menu.classList.contains("ouvert") && !menu.contains(e.target) && e.target !== btn) {
        menu.classList.remove("ouvert");
        btn.setAttribute("aria-expanded", "false");
      }
    });
  }

  // Injection : appelée automatiquement sur les pages de gestion,
  // et par la page planning (app.js) une fois le responsable connecté.
  window.navInjecter = function () {
    try {
      var main = document.querySelector("main");
      if (!main || main.querySelector(".nav-unifie")) return;
      var nav = construire();
      main.insertBefore(nav, main.firstChild);
      installerMenuAjout(nav);
    } catch (e) {
      if (window.console && console.warn) console.warn("Navigation non injectée :", e);
    }
  };

  function auDemarrage() {
    if (pageCourante() !== "index.html") window.navInjecter();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", auDemarrage);
  else auDemarrage();
})();
