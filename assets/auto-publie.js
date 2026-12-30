// ===== Publication automatique =====
// Dès qu'une donnée est modifiée sur une page (OP, agenda, achats, charges,
// tableau de bord, back office), la publication sur GitHub est programmée
// ~20 secondes après la dernière modification, sans cliquer sur le bouton.
// Une petite pastille en bas à droite montre l'état et permet d'activer /
// désactiver la fonction (le réglage est mémorisé sur cet appareil).
(function () {
  var CLE_AUTO = "agenda-2027-auto-publi";
  var CLE_TOKEN = "agenda-2027-token";
  var DELAI_MS = 20000; // délai après la dernière modification
  // Clés locales qui ne déclenchent pas de publication (session, jeton, etc.)
  var CLES_EXCLUES = [
    "agenda-2027-token", "agenda-2027-acces", "agenda-2027-admin",
    "agenda-2027-nom", "agenda-2027-code-admin-pending", "agenda-2027-login-admin-pending"
  ];

  var minuterie = null;
  var enCours = false;
  var CLE_ECRIT = "agenda-2027-ecrit-le"; // date du dernier enregistrement local de données
  var CLE_VU = "agenda-2027-datemaj";    // dernière dateMaj de data.js vue/sur cet appareil

  function lire(cle) { try { return localStorage.getItem(cle); } catch (e) { return null; } }
  function ecrire(cle, val) { try { localStorage.setItem(cle, val); } catch (e) { /* ignore */ } }
  function lireJson(cle, defaut) {
    try { var v = localStorage.getItem(cle); return v === null ? defaut : JSON.parse(v); }
    catch (e) { return defaut; }
  }
  function ecrireJson(cle, val) { ecrire(cle, JSON.stringify(val)); }
  function actif() { return lire(CLE_AUTO) !== "0"; }
  function boutonPublie() { return document.getElementById("btn-export"); }

  function heure() {
    var d = new Date();
    function n(x) { return (x < 10 ? "0" : "") + x; }
    return n(d.getHours()) + ":" + n(d.getMinutes());
  }

  // ----- Pastille d'état -----
  function pastille() { return document.getElementById("auto-publie-pastille"); }

  function majPastille(etat, detail) {
    var el = pastille();
    if (!el) return;
    el.classList.remove("ap-ok", "ap-attente", "ap-cours", "ap-erreur", "ap-jeton", "ap-off");
    var texte;
    if (etat === "off") { texte = "⬆ Auto : désactivé"; el.classList.add("ap-off"); }
    else if (etat === "attente") { texte = "⏳ Publication automatique bientôt…"; el.classList.add("ap-attente"); }
    else if (etat === "cours") { texte = "⬆ Publication en cours…"; el.classList.add("ap-cours"); }
    else if (etat === "ok") { texte = "✅ Publié à " + heure(); el.classList.add("ap-ok"); }
    else if (etat === "erreur") { texte = "⚠️ " + String(detail || "échec").slice(0, 60); el.classList.add("ap-erreur"); }
    else if (etat === "jeton") { texte = "🔑 Jeton absent — cliquez sur ⬆ Publier"; el.classList.add("ap-jeton"); }
    else { texte = "⬆ Auto : activé"; }
    el.textContent = texte;
    el.title = "Publication automatique : après chaque modification, la mise à jour est publiée sur GitHub toute seule (~20 s). " +
      "Cliquez ici pour activer ou désactiver.";
  }

  function creerPastille() {
    if (pastille() || !boutonPublie()) return;
    var el = document.createElement("div");
    el.id = "auto-publie-pastille";
    el.addEventListener("click", function () {
      var nouveau = actif() ? "0" : "1";
      ecrire(CLE_AUTO, nouveau);
      if (nouveau === "0" && minuterie) { clearTimeout(minuterie); minuterie = null; }
      majPastille(nouveau === "0" ? "off" : "");
    });
    document.body.appendChild(el);
    majPastille(actif() ? "" : "off");
  }

  // ----- Programmation -----
  function publierMaintenant() {
    minuterie = null;
    if (enCours || !actif()) return;
    installerFusionAvantPublication();
    if (typeof window.publierPageSilencieux !== "function") return;
    enCours = true;
    majPastille("cours");
    try {
      window.publierPageSilencieux();
    } catch (e) {
      enCours = false;
      majPastille("erreur", e && e.message);
    }
  }

  // Enrobe la publication de la page : on fusionne d'abord les données plus
  // récentes de GitHub (autre appareil), puis on publie la copie locale.
  function installerFusionAvantPublication() {
    if (typeof window.publierPageSilencieux !== "function") return;
    if (window.publierPageSilencieux.__fusion) return;
    var original = window.publierPageSilencieux;
    var enfonce = false;
    window.publierPageSilencieux = function () {
      if (enfonce) { original(); return; }
      enfonce = true;
      fusionnerDepuisGitHub().then(function () {
        enfonce = false;
        original();
      }).catch(function () {
        enfonce = false;
        original();
      });
    };
    window.publierPageSilencieux.__fusion = true;
  }

  // ===== Garde anti-écrasement (avant chaque publication) =====
  // Avant d'écrire data.js sur GitHub, on compare avec la version EN LIGNE :
  //  1. on ne publie JAMAIS une copie qui aurait perdu l'empreinte du code
  //     responsable (signe d'une page périmée non actualisée) ;
  //  2. on récupère les éléments présents en ligne mais absents de la copie
  //     locale (autre appareil) pour ne jamais effacer le travail des autres.
  window.gardeAntiEcrasement = function (contenuLocal, repLive) {
    return new Promise(function (resoudre) {
      try {
        if (!repLive || !repLive.ok || !repLive.json || !repLive.json.content) {
          resoudre(contenuLocal); // fichier absent en ligne : première publication
          return;
        }
        var texteLive = decodeURIComponent(escape(atob(String(repLive.json.content).replace(/\s/g, ""))));
        function parser(t) {
          try {
            return JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
          } catch (e) { return null; }
        }
        var live = parser(texteLive), local = parser(contenuLocal);
        if (!live || !local) { resoudre(contenuLocal); return; }
        // 1. Sécurité : l'empreinte du code responsable ne doit jamais disparaître
        if (live.codeAdminHash && (!local.codeAdminHash || local.codeAdmin)) {
          resoudre(null); // signalé par la promesse rejetée ci-dessous
          return;
        }
        function cleDe(x) {
          if (!x || typeof x !== "object") return "";
          if (x.id) return String(x.id);
          if (x.nom) return "n:" + x.nom;
          if (x.num && x.date) return "o:" + x.num + "@" + x.date;
          if (x.titre && x.date) return "e:" + x.titre + "@" + x.date;
          return "";
        }
        // Pierres tombales actives (publiées + locales, sans les annulations) :
        // un élément supprimé ne doit jamais revenir ni être republié.
        var tombes = {};
        ((live.suppr) || []).concat((local.suppr) || []).forEach(function (id) { if (id) tombes[id] = true; });
        var retraits = [];
        try { retraits = JSON.parse(localStorage.getItem("agenda-2027-suppr-retraits") || "[]") || []; } catch (e0) { retraits = []; }
        var retrait = {};
        retraits.forEach(function (r) { if (r) retrait[r] = true; });
        function tombe(x) {
          var k = cleDe(x);
          if (!k) return false;
          if (retrait[k] || retrait["op:" + k]) return false;
          return !!(tombes[k] || tombes["op:" + k]);
        }
        function fusionner(cle) {
          if (!live[cle] || !live[cle].length) return 0;
          if (!local[cle]) {
            local[cle] = live[cle].filter(function (x) { return !tombe(x); });
            return local[cle].length;
          }
          var ids = {};
          local[cle].forEach(function (x) { var k = cleDe(x); if (k) ids[k] = true; });
          var ajouts = 0;
          live[cle].forEach(function (x) {
            var k = cleDe(x);
            if (k && !ids[k] && !tombe(x)) { local[cle].push(x); ids[k] = true; ajouts++; }
          });
          return ajouts;
        }
        ["ops", "prestations", "clients", "achats", "charges", "evenements", "materiel"].forEach(fusionner);
        // Purge des éléments supprimés qui traînent encore dans la copie locale
        // (appareil non actualisé) : ils ne seront pas republiés.
        ["ops", "prestations", "clients", "achats", "charges", "evenements", "materiel"].forEach(function (cle) {
          if (local[cle] && local[cle].length) {
            local[cle] = local[cle].filter(function (x) { return !tombe(x); });
          }
        });
        // Visiteurs : on garde ceux en ligne (empreintes comprises), sauf les
        // visiteurs supprimés (pierres tombales « v: ») qui ne reviennent pas.
        function tombeVisiteur(nom) {
          if (!nom) return false;
          if (retrait["v:" + nom]) return false;
          return !!tombes["v:" + nom];
        }
        if (live.visiteurs && live.visiteurs.length) {
          if (!local.visiteurs) {
            local.visiteurs = live.visiteurs.filter(function (v) { return v && v.nom && !tombeVisiteur(v.nom); });
          } else {
            var noms = {};
            local.visiteurs.forEach(function (v) { if (v && v.nom) noms[v.nom] = true; });
            live.visiteurs.forEach(function (v) {
              if (v && v.nom && !noms[v.nom] && !tombeVisiteur(v.nom)) local.visiteurs.push(v);
            });
          }
        }
        // Purge des visiteurs supprimés qui traîneraient dans la copie locale :
        // ils ne seront pas republiés.
        if (local.visiteurs && local.visiteurs.length) {
          local.visiteurs = local.visiteurs.filter(function (v) { return v && v.nom && !tombeVisiteur(v.nom); });
        }
        // Historique TVA / salaires / paiements : ne jamais perdre des clés
        if (live.suivi) {
          if (!local.suivi) local.suivi = live.suivi;
          else {
            Object.keys(live.suivi).forEach(function (k) {
              if (local.suivi[k] === undefined) local.suivi[k] = live.suivi[k];
            });
          }
        }
        // Pierres tombales publiées : union, sauf annulations locales (élément
        // recréé) — une suppression publiée par un autre appareil ne doit
        // jamais être annulée par erreur.
        var supprFinale = {};
        ((local.suppr) || []).concat((live.suppr) || []).forEach(function (id) {
          if (id && !retrait[id]) supprFinale[id] = true;
        });
        local.suppr = Object.keys(supprFinale).sort();
        // Les codes visiteurs ne sont jamais publiés en clair
        if (local.visiteurs && local.visiteurs.length) {
          local.visiteurs.forEach(function (v) {
            if (v && !v.codeHash && v.code && window.hacherCode) {
              try { v.codeHash = window.hacherCode(String(v.code)); } catch (e2) { /* ignore */ }
            }
            if (v) delete v.code;
          });
        }
        var nouveau = contenuLocal.slice(0, contenuLocal.indexOf("{")) +
          JSON.stringify(local, null, 2) +
          contenuLocal.slice(contenuLocal.lastIndexOf("}") + 1);
        resoudre(nouveau);
      } catch (e) {
        resoudre(contenuLocal); // en cas d'imprévu, on ne bloque pas la publication
      }
    }).then(function (contenuFinal) {
      if (contenuFinal === null) {
        throw new Error("Page périmée : rechargez la page (Ctrl+Maj+R) avant de publier");
      }
      return contenuFinal;
    });
  };

  // ===== Suppressions d'événements (pierres tombales partagées) =====
  // Quand un appareil supprime un événement, son identifiant est publié dans
  // data.js (liste « suppr »). Tous les appareils masquent alors cet événement
  // même si leur copie locale date d'avant la suppression — il ne peut plus
  // être ressuscité par une publication d'un autre appareil.
  window.idsSupprPublies = function () {
    var ids = {};
    ((window.AGENDA && window.AGENDA.suppr) || []).forEach(function (id) { if (id) ids[id] = true; });
    try {
      (JSON.parse(localStorage.getItem("agenda-2027-suppr") || "[]") || []).forEach(function (id) { if (id) ids[id] = true; });
    } catch (e) { /* ignore */ }
    return ids;
  };
  window.listeSupprPubliee = function () {
    return Object.keys(window.tombeSuppr ? window.tombeSuppr() : window.idsSupprPublies()).sort();
  };
  window.filtrerSuppr = function (liste) {
    var ids = window.idsSupprPublies();
    return (liste || []).filter(function (ev) { return ev && ev.id && !ids[ev.id]; });
  };
  // Absorbe les suppressions publiées par un autre appareil dans la liste locale.
  // Les pierres tombales ne sont JAMAIS annulées automatiquement : un élément
  // qui réapparaît en ligne le fait seulement parce qu'un appareil pas encore
  // à jour l'a republiée — il sera de nouveau purgé à la publication suivante.
  // Une suppression n'est levée que volontairement (retirerSupprime, à la
  // re-création d'un élément de même clé).
  function absorberSuppr(publiees, frais) {
    var loc = lireJson("agenda-2027-suppr", []);
    var connu = {};
    loc.forEach(function (id) { if (id) connu[id] = true; });
    // Nouvelles pierres tombales publiées par un autre appareil
    if (!publiees || !publiees.length) return;
    var ajoutsSuppr = 0;
    var quand2 = lireJson("agenda-2027-suppr-quand", {});
    publiees.forEach(function (id) {
      if (id && !connu[id]) {
        loc.push(id); connu[id] = true; ajoutsSuppr++;
        quand2[id] = Date.now(); // date d'absorption (valeur prudente par défaut)
      }
    });
    if (ajoutsSuppr) {
      ecrireJson("agenda-2027-suppr", loc);
      ecrireJson("agenda-2027-suppr-quand", quand2);
    }
  }

  window.absorberSuppr = absorberSuppr; // exposé pour les tests et les pages

  // ===== Suppressions de TOUS les éléments (pierres tombales partagées) =====
  // OP, clients, prestations, achats, charges : quand un appareil supprime un
  // élément, sa clé est publiée dans data.js (liste « suppr »). Tous les
  // appareils masquent alors cet élément, et il ne peut plus être ressuscité
  // par une publication d'un appareil non actualisé.
  // Clé unique d'un élément, toutes collections confondues.
  window.cleSuppression = function (x) {
    if (!x || typeof x !== "object") return String(x || "");
    if (x.id) return String(x.id);
    if (x.nom) return "n:" + x.nom;
    if (x.num && x.date) return "o:" + x.num + "@" + x.date;
    if (x.titre && x.date) return "e:" + x.titre + "@" + x.date;
    return "";
  };
  // Marque un élément comme supprimé (liste locale, puis publiée).
  window.marquerSupprime = function (x) {
    var cle = (typeof x === "string") ? x : window.cleSuppression(x);
    if (!cle) return;
    var loc = lireJson("agenda-2027-suppr", []);
    if (loc.indexOf(cle) < 0) {
      loc.push(cle);
      ecrireJson("agenda-2027-suppr", loc);
      var quand = lireJson("agenda-2027-suppr-quand", {});
      quand[cle] = Date.now();
      ecrireJson("agenda-2027-suppr-quand", quand);
    }
    // si cette clé avait été annulée (élément recréé), la suppression redevient active
    var retraits = lireJson("agenda-2027-suppr-retraits", []);
    var pos = retraits.indexOf(cle);
    if (pos >= 0) { retraits.splice(pos, 1); ecrireJson("agenda-2027-suppr-retraits", retraits); }
    if (window.autoPublierNotifier) { try { window.autoPublierNotifier("agenda-2027-suppr"); } catch (e) { /* ignore */ } }
  };
  // Annule la suppression (élément recréé) : la pierre tombale locale est
  // retirée et ne sera plus republiée.
  window.retirerSupprime = function (x) {
    var cle = (typeof x === "string") ? x : window.cleSuppression(x);
    if (!cle) return;
    var loc = lireJson("agenda-2027-suppr", []);
    var pos = loc.indexOf(cle);
    if (pos >= 0) {
      loc.splice(pos, 1);
      ecrireJson("agenda-2027-suppr", loc);
    }
    var retraits = lireJson("agenda-2027-suppr-retraits", []);
    if (retraits.indexOf(cle) < 0) {
      retraits.push(cle);
      ecrireJson("agenda-2027-suppr-retraits", retraits);
    }
    if (window.autoPublierNotifier) { try { window.autoPublierNotifier("agenda-2027-suppr"); } catch (e2) { /* ignore */ } }
  };
  // Ensemble ACTIF des pierres tombales : publiées + locales, sans les annulations.
  window.tombeSuppr = function () {
    var ids = {};
    ((window.AGENDA && window.AGENDA.suppr) || []).forEach(function (id) { if (id) ids[id] = true; });
    try {
      (JSON.parse(localStorage.getItem("agenda-2027-suppr") || "[]") || []).forEach(function (id) { if (id) ids[id] = true; });
    } catch (e) { /* ignore */ }
    try {
      (JSON.parse(localStorage.getItem("agenda-2027-suppr-retraits") || "[]") || []).forEach(function (r) { if (r) delete ids[r]; });
    } catch (e2) { /* ignore */ }
    return ids;
  };
  // Cet élément est-il supprimé ? (gère aussi l'ancien format « op:<id> »)
  window.cleTombee = function (x) {
    if (!x) return false;
    var k = (typeof x === "string") ? x : (window.cleSuppression ? window.cleSuppression(x) : "");
    if (!k) return false;
    var ids = window.tombeSuppr();
    return !!(ids[k] || ids["op:" + k]);
  };
  // Filtre une liste : retire les éléments supprimés.
  window.filtrerSupprCles = function (liste) {
    return (liste || []).filter(function (x) { return x && !window.cleTombee(x); });
  };

  // ===== Année de travail partagée entre toutes les pages =====
  // Le sélecteur ‹ 2027 › du planning mémorise l'année choisie : le tableau
  // de bord, les fiches OP, les achats et les charges suivent la même année.
  window.ANNEE_AGENDA_MIN = 2027;
  window.ANNEE_AGENDA_MAX = 2031;
  window.CLE_ANNEE_AFFICHEE = "agenda-2027-annee-affichee";
  window.anneeAgendaLocale = function () {
    try {
      var v = parseInt(window.localStorage.getItem(window.CLE_ANNEE_AFFICHEE), 10);
      if (v >= window.ANNEE_AGENDA_MIN && v <= window.ANNEE_AGENDA_MAX) return v;
    } catch (e) { /* stockage indisponible */ }
    return (window.AGENDA && Number(window.AGENDA.annee)) || window.ANNEE_AGENDA_MIN;
  };
  window.definirAnneeAgendaLocale = function (a) {
    a = Number(a) || 0;
    if (a < window.ANNEE_AGENDA_MIN) a = window.ANNEE_AGENDA_MIN;
    if (a > window.ANNEE_AGENDA_MAX) a = window.ANNEE_AGENDA_MAX;
    try { window.localStorage.setItem(window.CLE_ANNEE_AFFICHEE, String(a)); } catch (e2) { /* ignore */ }
    return a;
  };
  window.majSelecteurAnnee = function () {
    var span = document.getElementById("annee-affichee-partage");
    if (span) span.textContent = window.anneeAgendaLocale();
    var sel = document.getElementById("selecteur-annee-partage");
    if (sel) {
      var bts = sel.querySelectorAll("button[data-sens]");
      var a = window.anneeAgendaLocale();
      if (bts[0]) bts[0].disabled = a <= window.ANNEE_AGENDA_MIN;
      if (bts[1]) bts[1].disabled = a >= window.ANNEE_AGENDA_MAX;
    }
  };
  window.changerAnneeAffichee = function (a) {
    var v = window.definirAnneeAgendaLocale(a);
    window.majSelecteurAnnee();
    if (typeof window.anneeAfficheeChangee === "function") {
      try { window.anneeAfficheeChangee(v); } catch (e3) { /* la page se réaffichera */ }
    }
    return v;
  };
  // Ajoute ‹ année › dans un conteneur (élément ou id) ; cliquer appelle
  // window.changerAnneeAffichee, que chaque page relie à son réaffichage.
  window.injecterSelecteurAnnee = function (conteneur) {
    var cible = (typeof conteneur === "string") ? document.getElementById(conteneur) : conteneur;
    if (!cible || document.getElementById("selecteur-annee-partage")) return null;
    var bloc = document.createElement("div");
    bloc.className = "selecteur-annee";
    bloc.id = "selecteur-annee-partage";
    bloc.innerHTML =
      '<button type="button" data-sens="-1" title="Année précédente">‹</button>' +
      '<span id="annee-affichee-partage">' + window.anneeAgendaLocale() + '</span>' +
      '<button type="button" data-sens="1" title="Année suivante">›</button>';
    cible.appendChild(bloc);
    bloc.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-sens]");
      if (!b) return;
      window.changerAnneeAffichee(window.anneeAgendaLocale() + Number(b.getAttribute("data-sens")));
    });
    window.majSelecteurAnnee();
    return bloc;
  };

  // Un même jour ne doit pas afficher deux fois la même option (ex. créée
  // une fois sans client puis recréée avec le client) : on garde la version
  // la plus complète (celle qui porte le client). Ne touche pas aux OP.
  window.dedupliquerOptions = function (liste) {
    var parCle = {};
    (liste || []).forEach(function (ev) {
      if (!ev || ev.categorie !== "option" || !ev.date) return;
      var cle = ev.date + "|" + (ev.titre || "");
      var actuel = parCle[cle];
      if (!actuel || (!actuel.client && ev.client)) parCle[cle] = ev;
    });
    var gardes = {};
    return (liste || []).filter(function (ev) {
      if (!ev || ev.categorie !== "option" || !ev.date) return true;
      var cle = ev.date + "|" + (ev.titre || "");
      if (parCle[cle] !== ev) return false; // doublon : version moins complète
      if (gardes[cle]) return false; // même objet deux fois
      gardes[cle] = true;
      return true;
    });
  };

  // ===== Visiteurs : fusion, normalisation et absorption =====
  // La liste affichée/publiée = les visiteurs locaux (éventuellement modifiés
  // ici, non encore publiés) COMPLÉTÉS par ceux publiés depuis un autre appareil.
  window.visiteursFusionnes = function (locaux, publiees) {
    var res = (locaux && locaux.length !== undefined ? locaux.slice() : []);
    var noms = {};
    res.forEach(function (v) { if (v && v.nom) noms[v.nom] = true; });
    (publiees || []).forEach(function (v) {
      if (v && v.nom && !noms[v.nom]) { res.push(v); noms[v.nom] = true; }
    });
    return res;
  };
  // Les codes visiteurs ne quittent JAMAIS l'appareil en clair : on publie
  // uniquement leur empreinte (codeHash).
  window.visiteursNormalises = function (liste) {
    return (liste || []).map(function (v) {
      if (!v || !v.nom) return null;
      var out = {};
      Object.keys(v).forEach(function (k) { out[k] = v[k]; });
      if (!out.codeHash && out.code && window.hacherCode) {
        try { out.codeHash = window.hacherCode(String(out.code)); } catch (e) { /* ignore */ }
      }
      delete out.code;
      return out;
    }).filter(function (v) { return v && v.nom; });
  };
  // ===== Pierres tombales des VISITEURS (clé « v: » + nom, sans collision
  // avec les clients « n: ») : une suppression de visiteur est publiée et ne
  // peut plus être ressuscitée par la fusion des autres appareils.
  window.cleTombeeVisiteur = function (nom) {
    var n = String(nom || "");
    if (!n) return false;
    var ids = window.tombeSuppr ? window.tombeSuppr() : {};
    return !!ids["v:" + n];
  };

  // Liste de visiteurs épurée des visiteurs supprimés (affichage + connexion)
  window.filtrerVisiteursSuppr = function (liste) {
    return (liste || []).filter(function (v) {
      return v && v.nom && !(window.cleTombeeVisiteur && window.cleTombeeVisiteur(v.nom));
    });
  };

  // Absorbe les visiteurs publiés par un autre appareil (ajoutatif : ne
  // modifie jamais un visiteur déjà présent localement ; ne fait jamais
  // revenir un visiteur supprimé).
  function absorberVisiteurs(publiees) {
    if (!publiees || !publiees.length) return;
    var loc = lireJson("agenda-2027-visiteurs", null);
    if (loc === null || loc.length === undefined) {
      ecrireJson("agenda-2027-visiteurs", publiees.filter(function (v) {
        return v && v.nom && !(window.cleTombeeVisiteur && window.cleTombeeVisiteur(v.nom));
      }));
      return;
    }
    var noms = {};
    loc.forEach(function (v) { if (v && v.nom) noms[v.nom] = true; });
    var ajouts = 0;
    publiees.forEach(function (v) {
      if (v && v.nom && !noms[v.nom] && !(window.cleTombeeVisiteur && window.cleTombeeVisiteur(v.nom))) {
        loc.push(v); noms[v.nom] = true; ajouts++;
      }
    });
    if (ajouts) ecrireJson("agenda-2027-visiteurs", loc);
  }

  // ===== Bandeau « mise à jour disponible » =====
  // Quand une page a des modifications locales non publiées, elle ne peut pas
  // adopter automatiquement les données plus récentes d'un autre appareil :
  // on prévient l'utilisateur, qui recharge d'un appui.
  function banniereMaj() {
    if (document.getElementById("bandeau-maj")) return;
    var b = document.createElement("div");
    b.id = "bandeau-maj";
    b.textContent = "🔄 Une mise à jour a été publiée depuis un autre appareil — appuyez ici pour l'afficher";
    b.addEventListener("click", function () {
      try { localStorage.setItem("agenda-2027-force-adopt", "1"); } catch (e) { /* ignore */ }
      location.reload();
    });
    document.body.appendChild(b);
  }

  // ===== Resynchronisation à l'ouverture de la page =====
  // Chaque appareil garde une copie locale des données. Si un autre appareil
  // a publié depuis (dateMaj de data.js plus récente), on récupère GitHub
  // pour ne pas travailler (ni republier) sur une copie périmée.
  function chargerAgendaFrais() {
    return fetch("assets/data.js?sync=" + Date.now(), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.text() : null; })
      .then(function (code) {
        if (!code) return null;
        try {
          var contexte = {};
          return new Function("window", code + "\n;return window.AGENDA;")(contexte);
        } catch (e) { return null; }
      })
      .catch(function () { return null; });
  }

  function adopterDonnees(frais) {
    function epure(liste) { return window.filtrerSupprCles ? window.filtrerSupprCles(liste) : (liste || []); }
    ecrire("agenda-2027-ops", JSON.stringify(epure(frais.ops || [])));
    ecrire("agenda-2027-societes", JSON.stringify(epure(frais.clients || [])));
    ecrire("agenda-2027-achats", JSON.stringify(epure(frais.achats || [])));
    ecrire("agenda-2027-charges", JSON.stringify(epure(frais.charges || [])));
    if (frais.prestations) ecrire("agenda-2027-prestations", JSON.stringify(epure(frais.prestations)));
    if (frais.suivi) ecrire("agenda-2027-divers", JSON.stringify(frais.suivi));
    fusionnerEvenementsDistants(frais.evenements || []);
  }

  function cleDe(x) { return (x && (x.id || x.nom)) || ""; }

  // Ajoute les événements présents sur GitHub mais absents de ce device
  // (ils passent par la liste locale des ajouts, fusionnée par la page).
  function fusionnerEvenementsDistants(dists) {
    var locaux = lireJson("agenda-2027-ajouts", []);
    var ids = {};
    locaux.forEach(function (ev) { var k = cleDe(ev); if (k) ids[k] = true; });
    var ajoutes = 0;
    (dists || []).forEach(function (ev) {
      var k = cleDe(ev);
      if (k && !ids[k] && !(window.cleTombee && window.cleTombee(ev))) { locaux.push(ev); ids[k] = true; ajoutes++; }
    });
    if (ajoutes) ecrireJson("agenda-2027-ajouts", locaux);
  }

  // Avant chaque publication : si un autre appareil a publié des données que
  // ce device n'a pas encore, on les fusionne dans la copie locale pour ne
  // jamais écraser le travail de l'autre appareil.
  function fusionnerListe(cleLocale, dists) {
    var locaux = lireJson(cleLocale, null);
    if (locaux === null) { // aucune copie locale : on prend GitHub (épuré) tel quel
      ecrireJson(cleLocale, window.filtrerSupprCles ? window.filtrerSupprCles(dists) : (dists || []));
      return;
    }
    var ids = {};
    locaux.forEach(function (x) { var k = cleDe(x); if (k) ids[k] = true; });
    var ajouts = 0;
    (dists || []).forEach(function (x) {
      var k = cleDe(x);
      if (k && !ids[k] && !(window.cleTombee && window.cleTombee(x))) { locaux.push(x); ids[k] = true; ajouts++; }
    });
    if (ajouts) ecrireJson(cleLocale, locaux);
  }

  function fusionnerDepuisGitHub() {
    return chargerAgendaFrais().then(function (frais) {
      if (!frais || !frais.dateMaj) return;
      absorberSuppr(frais.suppr, frais); // les suppressions des autres appareils, toujours
      absorberVisiteurs(frais.visiteurs); // les nouveaux visiteurs, toujours
      // On fusionne si cette version de data.js n'a jamais été vue ici :
      // un autre appareil a publié entre-temps. Les éléments inconnus sont
      // ajoutés à la copie locale (les nôtres, déjà présents, sont gardés).
      if (lire(CLE_VU) === frais.dateMaj) return;
      fusionnerListe("agenda-2027-ops", frais.ops);
      fusionnerListe("agenda-2027-societes", frais.clients);
      fusionnerListe("agenda-2027-achats", frais.achats);
      fusionnerListe("agenda-2027-charges", frais.charges);
      if (frais.prestations) fusionnerListe("agenda-2027-prestations", frais.prestations);
      fusionnerEvenementsDistants(frais.evenements);
      ecrire(CLE_VU, frais.dateMaj);
    });
  }

  // ===== Synchronisation avec GitHub =====
  // Chaque appareil garde une copie locale des données. Les suppressions
  // publiées par un autre appareil sont absorbées À CHAQUE vérification ; les
  // nouvelles données ne sont adoptées qu'au démarrage / au retour sur
  // l'onglet (avec rechargement), jamais pendant que l'utilisateur travaille.
  // adoptionAutorisee = true au démarrage / retour sur l'onglet ; false pour
  // la vérification périodique (on absorbe les suppressions et on prévient).
  function synchroniser(adoptionAutorisee) {
    var t0 = Date.now();
    return chargerAgendaFrais().then(function (frais) {
      if (!frais || !frais.dateMaj) return;
      absorberSuppr(frais.suppr, frais); // les suppressions des autres appareils, toujours
      absorberVisiteurs(frais.visiteurs); // les nouveaux visiteurs, toujours
      var vu = lire(CLE_VU);
      if (vu === frais.dateMaj) return; // rien de nouveau depuis la dernière visite
      var vuT = new Date(vu).getTime() || 0;
      var remoteT = new Date(frais.dateMaj).getTime() || 0;
      if (vuT && remoteT <= vuT + 1000) return; // déjà vu (notre propre publication comprise)
      // Vérification périodique : on n'adopte pas automatiquement (l'utilisateur
      // travaille peut-être), on affiche le bandeau « mise à jour disponible ».
      if (!adoptionAutorisee) { banniereMaj(); return; }
      // si la réponse met trop longtemps à arriver, l'utilisateur a pu commencer
      // à saisir : on ne touche plus à rien
      if (Date.now() - t0 > 15000) { banniereMaj(); return; }
      // Reprise forcée demandée depuis le bandeau : on adopte les données
      // distantes même si des écritures locales sont en attente.
      if (lire("agenda-2027-force-adopt") === "1") {
        try { localStorage.removeItem("agenda-2027-force-adopt"); } catch (e2) { /* ignore */ }
        ecrire(CLE_VU, frais.dateMaj);
        adopterDonnees(frais);
        location.reload();
        return;
      }
      var ecrit = parseInt(lire(CLE_ECRIT) || "0", 10);
      if (ecrit > remoteT) { banniereMaj(); return; }
      ecrire(CLE_VU, frais.dateMaj);
      adopterDonnees(frais);
      location.reload(); // recharge pour afficher les données à jour
    });
  }
  function syncAuDemarrage() { return synchroniser(true); }
  // Vérification manuelle/périodique : jamais de rechargement automatique.
  window.synchroniserMaintenant = function () { return enCours ? null : synchroniser(false); };

  // Appelée par les pages à chaque enregistrement de donnée (ecrireJson).
  window.autoPublierNotifier = function (cle) {
    if (!cle || CLES_EXCLUES.indexOf(cle) !== -1) return;
    ecrire(CLE_ECRIT, String(Date.now()));
    if (!boutonPublie()) return;
    creerPastille();
    if (!actif()) return;
    if (!lire(CLE_TOKEN)) { majPastille("jeton"); return; }
    if (enCours) return;
    majPastille("attente");
    if (minuterie) clearTimeout(minuterie);
    minuterie = setTimeout(publierMaintenant, DELAI_MS);
  };

  // Appelée par la page quand une publication silencieuse se termine.
  window.autoPublieTermine = function (resultat, message) {
    enCours = false;
    if (resultat === "ok") { ecrire(CLE_VU, new Date().toISOString()); majPastille("ok"); }
    else if (resultat === "erreur") majPastille("erreur", message);
    else majPastille(actif() ? "" : "off");
  };

  // Mobile : Safari fige la page (et le minuteur de 20 s) dès qu'on change
  // d'application ou qu'on verrouille l'écran. Pour ne jamais perdre une
  // modification en attente, on publie immédiatement au moment où l'on
  // quitte la page.
  // Retour sur l'onglet : on revérifie GitHub (un autre appareil a peut-être
  // publié pendant ce temps) — à ce moment-là rien n'est en cours de saisie.
  function publierSiEnAttente() {
    if (minuterie) {
      clearTimeout(minuterie);
      minuterie = null;
      publierMaintenant();
    }
  }
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") publierSiEnAttente();
    else syncAuDemarrage();
  });
  window.addEventListener("pagehide", publierSiEnAttente);

  // Styles de la pastille
  var style = document.createElement("style");
  style.textContent =
    "#auto-publie-pastille{position:fixed;right:12px;bottom:12px;z-index:9999;" +
    "background:#1f2937;color:#f9fafb;font-size:.75rem;padding:6px 10px;border-radius:999px;" +
    "box-shadow:0 2px 8px rgba(0,0,0,.35);cursor:pointer;user-select:none;max-width:280px;}" +
    "#auto-publie-pastille.ap-off{background:#6b7280;}" +
    "#auto-publie-pastille.ap-attente{background:#92400e;}" +
    "#auto-publie-pastille.ap-cours{background:#1d4ed8;}" +
    "#auto-publie-pastille.ap-ok{background:#15803d;}" +
    "#auto-publie-pastille.ap-erreur{background:#b91c1c;}" +
    "#auto-publie-pastille.ap-jeton{background:#b45309;}" +
    "#bandeau-maj{position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:9998;" +
    "background:#eff6ff;color:#1e3a8a;border:1px solid #93c5fd;border-radius:10px;padding:10px 18px;" +
    "font-size:.9rem;font-weight:600;box-shadow:0 4px 14px rgba(0,0,0,.15);max-width:92vw;" +
    "text-align:center;cursor:pointer;}" +
    "@media print{#auto-publie-pastille{display:none;}#bandeau-maj{display:none;}}";
  document.head.appendChild(style);

  function auDemarrage() {
    creerPastille();
    // La barre (et son bouton ⬆) peut être injectée après coup (page planning).
    setTimeout(creerPastille, 1500);
    setTimeout(installerFusionAvantPublication, 2000);
    syncAuDemarrage();
    // Vérification périodique : si un autre appareil publie (ex. suppression
    // d'une OP) pendant que cette page reste ouverte, on l'apprend en 1 minute.
    setInterval(function () { if (!enCours) synchroniser(false); }, 60000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", auDemarrage);
  else auDemarrage();
})();
