// ===== Barre de navigation unifiée =====
// Injectée de la même façon sur toutes les pages : une seule source,
// donc le menu est toujours identique. La page où l'on se trouve est surlignée.
// Les boutons d'action présents sur la page (Sauvegarde locale, Publier sur
// GitHub) sont remontés dans cette même barre, à droite des liens.
(function () {
  var PAGES = [
    { href: "index.html", label: "Planning" },
    { href: "op.html", label: "Fiches OP" },
    { href: "tableau-de-bord.html", label: "Tableau de bord" },
    { href: "achats.html", label: "Achats Pro" },
    { href: "materiel.html", label: "Matériel" },
    { href: "charges.html", label: "Charges pro" },
    { href: "back-office.html", label: "MDP" },
    { href: "prestations.html", label: "Client" }
  ];

  // Boutons d'action éventuellement présents sur la page, à intégrer à la barre
  var BOUTONS_ACTIONS = ["btn-sauvegarde", "btn-export", "btn-excel"];

  function pageCourante() {
    var p = String(location.pathname.split("/").pop() || "");
    return p === "" ? "index.html" : p;
  }

  // Le lien MDP (back office) n'est affiché qu'au responsable : il faut
  // l'empreinte du code responsable enregistrée sur cet appareil.
  function adminOkNav() {
    try {
      var h = (window.AGENDA && window.AGENDA.codeAdminHash) || "";
      var flag = localStorage.getItem("agenda-2027-admin") || "";
      if (h) return flag === h || (window.codeAdminAutorise && window.codeAdminAutorise(flag));
      // Repli : données publiées sans empreinte — on fait confiance à la
      // session déjà validée sur cet appareil (flag posé par une connexion
      // responsable réussie ; un visiteur n'a jamais ce flag).
      return !!flag;
    } catch (e) { return false; }
  }

  function construire() {
    var courante = pageCourante();
    var nav = document.createElement("nav");
    nav.className = "nav-unifie";
    // Burger : visible uniquement sur mobile (CSS) ; ouvre/ferme la liste des pages
    var html = '<button type="button" class="nav-burger" aria-label="Ouvrir le menu" aria-expanded="false">\u2630</button>';
    html += '<div class="nav-liens">';
    PAGES.forEach(function (p) {
      if (p.href === "back-office.html" && !adminOkNav()) return; // réservé au responsable
      html += '<a href="' + p.href + '"' +
        (p.href === courante ? ' class="actif" aria-current="page"' : '') +
        '>' + p.label + '</a>';
    });
    html += '</div><div class="nav-actions"></div>';
    nav.innerHTML = html;
    return nav;
  }

  // Injection : appelée automatiquement sur les pages de gestion,
  // et par la page planning (app.js) une fois le responsable connecté.
  window.navInjecter = function () {
    try {
      var main = document.querySelector("main");
      if (!main || main.querySelector(".nav-unifie")) return;
      var nav = construire();
      main.insertBefore(nav, main.firstChild);
      // Menu burger (mobile) : replie/déplie la liste des pages
      var burger = nav.querySelector(".nav-burger");
      if (burger) {
        burger.addEventListener("click", function () {
          var ouvert = nav.classList.toggle("nav-ouvert");
          burger.textContent = ouvert ? "\u2715" : "\u2630";
          burger.setAttribute("aria-label", ouvert ? "Fermer le menu" : "Ouvrir le menu");
          burger.setAttribute("aria-expanded", ouvert ? "true" : "false");
        });
      }
      // Remonte les boutons d'action de la page dans la barre (à droite).
      var actions = nav.querySelector(".nav-actions");
      if (actions) {
        BOUTONS_ACTIONS.forEach(function (id) {
          var el = document.getElementById(id);
          if (el) actions.appendChild(el);
        });
      }
      // Masque la barre d'actions devenue vide (sinon bande blanche sous le menu).
      var barre = main.querySelector(".barre-ajout");
      if (barre && !barre.querySelector("input, select, button, a, table") && !barre.textContent.trim()) {
        barre.style.display = "none";
      }
    } catch (e) {
      if (window.console && console.warn) console.warn("Navigation non injectée :", e);
    }
  };

  function auDemarrage() {
    if (pageCourante() !== "index.html") window.navInjecter();
    // Garde-fou anti-cache : le site se tient toujours à jour tout seul
    if ("serviceWorker" in navigator) {
      try { navigator.serviceWorker.register("/sw.js"); } catch (e) { /* navigateur sans support */ }
    }
    // Marqueur de version : permet de vérifier d'un coup d'œil qu'un appareil
    // affiche bien la dernière version du site.
    try {
      var VERSION_SITE = "2026.12.30-C";
      var pied = document.querySelector("footer") || document.body;
      var span = document.createElement("span");
      span.style.cssText = "opacity:.55;font-size:.72rem;margin-left:8px;";
      span.textContent = "· version " + VERSION_SITE;
      pied.appendChild(span);
    } catch (e) { /* ignore */ }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", auDemarrage);
  else auDemarrage();
})();
