(function () {
  "use strict";

  var MOIS = [
    "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
    "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
  ];

  var JOURS = ["DI", "LU", "MA", "ME", "JE", "VE", "SA"];

  /* Vacances scolaires zone C (Paris) — calendrier officiel 2026-2027 (arrêté du 22 octobre 2025).
     Le départ a lieu après la classe le 1er jour indiqué, la reprise le matin du jour de fin + 1. */
  var VACANCES_SCOLAIRES = [
    { debut: "2026-10-17", fin: "2026-11-01", nom: "Vacances de la Toussaint" },
    { debut: "2026-12-19", fin: "2027-01-03", nom: "Vacances de Noël" },
    { debut: "2027-02-06", fin: "2027-02-21", nom: "Vacances d'hiver" },
    { debut: "2027-04-03", fin: "2027-04-18", nom: "Vacances de printemps" },
    { debut: "2027-05-06", fin: "2027-05-07", nom: "Ascension + pont" },
    { debut: "2027-07-03", fin: "2027-09-01", nom: "Grandes vacances" },
    /* Saison 2027-2028 (arrêté du 21 juillet 2026) — seule la partie en 2027 s'affiche sur ce planning */
    { debut: "2027-10-23", fin: "2027-11-07", nom: "Vacances de la Toussaint" },
    { debut: "2027-12-18", fin: "2028-01-02", nom: "Vacances de Noël" },
    { debut: "2028-02-12", fin: "2028-02-27", nom: "Vacances d'hiver" },
    { debut: "2028-04-15", fin: "2028-05-01", nom: "Vacances de printemps" }
  ];

  function vacancesPour(iso) {
    for (var i = 0; i < VACANCES_SCOLAIRES.length; i++) {
      var v = VACANCES_SCOLAIRES[i];
      if (iso >= v.debut && iso <= v.fin) return v;
    }
    return null;
  }

  /* Jours fériés métropolitains — calculés pour n'importe quelle année
     (dates fixes + Pâques calculé par l'algorithme de Butcher).
     Valable pour 2027 et toutes les années suivantes, sans saisie manuelle. */
  var FERIES_FIXES = {
    "01-01": "Jour de l'an",
    "05-01": "Fête du Travail",
    "05-08": "Victoire 1945",
    "07-14": "Fête nationale",
    "08-15": "Assomption",
    "11-01": "Toussaint",
    "11-11": "Armistice 1918",
    "12-25": "Noël"
  };
  var FERIES_PAR_AN = {}; // mémoire { année -> { "MM-JJ": nom } }

  function paques(annee) {
    // Algorithme de Butcher (valable pour le calendrier grégorien)
    var a = annee % 19, b = Math.floor(annee / 100), c = annee % 100;
    var d = Math.floor(b / 4), e = b % 4;
    var f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    var h = (19 * a + b - d - g + 15) % 30;
    var i = Math.floor(c / 4), k = c % 4;
    var l = (32 + 2 * e + 2 * i - h - k) % 7;
    var m = Math.floor((a + 11 * h + 22 * l) / 451);
    var mois = Math.floor((h + l - 7 * m + 114) / 31);
    var jour = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(annee, mois - 1, jour);
  }

  function isoDe(an, mo, jo) {
    return an + "-" + (mo < 10 ? "0" + mo : mo) + "-" + (jo < 10 ? "0" + jo : jo);
  }

  function feriesDeLAnnee(annee) {
    if (FERIES_PAR_AN[annee]) return FERIES_PAR_AN[annee];
    var res = {};
    Object.keys(FERIES_FIXES).forEach(function (mmjj) {
      res[annee + "-" + mmjj] = FERIES_FIXES[mmjj];
    });
    var p = paques(annee);
    function ajouter(decalage, nom) {
      var d = new Date(p.getFullYear(), p.getMonth(), p.getDate() + decalage);
      res[isoDe(d.getFullYear(), d.getMonth() + 1, d.getDate())] = nom;
    }
    ajouter(1, "Lundi de Pâques");
    ajouter(39, "Ascension");
    ajouter(50, "Lundi de Pentecôte");
    FERIES_PAR_AN[annee] = res;
    return res;
  }

  function feriesPour(iso) {
    var an = parseInt(String(iso || "").slice(0, 4), 10);
    if (!an) return null;
    return feriesDeLAnnee(an)[iso] || null;
  }

  var COULEURS_MOIS = [
    "#243b6b", "#5b3a6e", "#1f4e79", "#2e6153", "#6b4226", "#4a4a72",
    "#155e63", "#6e3a52", "#3a5a40", "#5a4632", "#43385f", "#5f3636"
  ];

  var CLE_AJOUTS = "agenda-2027-ajouts";
  var CLE_MOIS_PREC = "agenda-2027-mois-prec";
  var CLE_SUPPR = "agenda-2027-suppr";
  var CLE_ACCES = "agenda-2027-acces";
  var CLE_ADMIN = "agenda-2027-admin";
  var CLE_MOIS = "agenda-2027-mois-masques";
  var CLE_TOKEN = "agenda-2027-token";
  var CLE_OPS = "agenda-2027-ops";
  var CLE_SOCIETES = "agenda-2027-societes";
  var CLE_ACHATS = "agenda-2027-achats";
  var CLE_CHARGES = "agenda-2027-charges";
  var CLE_VISITEURS = "agenda-2027-visiteurs";
  var CLE_NOM = "agenda-2027-nom";
  var ABACUS_BASE = "https://abacus.jasoncameron.dev";
  var ABACUS_NS = "agenda-2027-osambain";

  var HTML_BARRE =
    '<div class="barre-ajout">' +
      '<form id="form-rapide" class="form-rapide">' +
        '<input type="date" id="fr-date" required title="Date de début">' +
        '<input type="date" id="fr-datefin" title="Date de fin (optionnelle)">' +
        '<select id="fr-categorie" title="Type d\'événement"></select>' +
        '<select id="fr-client" hidden title="Client concerné — visible par vous et par le client uniquement"></select>' +
        '<input type="text" id="fr-titre" required maxlength="60" placeholder="Titre de l\'événement">' +
        '<button type="submit" class="btn-primaire">Ajouter</button>' +
      '</form>' +
      '<div class="boutons-barre">' +
        '<button type="button" id="btn-sauvegarde" class="btn-secondaire" title="Télécharger une copie de secours du data.js">⬇ Sauvegarde locale</button>' +
        '<button type="button" id="btn-export" class="btn-primaire" title="Envoyer les changements sur GitHub pour tous les visiteurs">⬆ Publier sur GitHub</button>' +
      '</div>' +
    '<div id="liste-mois-masques" class="liste-mois-masques" hidden></div>' +
    '<p class="aide">Cliquez sur une case vide : ajouter · glissez d\'une date à une autre : plage · case colorée : supprimer · nom du mois : masquer · « Publier » rend tout visible pour les visiteurs.</p>';

  function lireJson(cle, defaut) {
    try {
      var v = JSON.parse(localStorage.getItem(cle));
      return v == null ? defaut : v;
    } catch (e) {
      return defaut;
    }
  }

  function ecrireJson(cle, valeur) {
    try { localStorage.setItem(cle, JSON.stringify(valeur)); } catch (e) { /* stockage indisponible */ }
    if (window.autoPublierNotifier) { try { window.autoPublierNotifier(cle); } catch (e2) { /* ignore */ } }
  }

  function ajoutsLocaux() { return lireJson(CLE_AJOUTS, []); }
  function supprLocales() { return lireJson(CLE_SUPPR, []); }

  function getOps() {
    var locaux = lireJson(CLE_OPS, null);
    var liste = (locaux && locaux.length) ? locaux : ((window.AGENDA && window.AGENDA.ops) || []).slice();
    // les OP supprimées (pierres tombales publiées) ne sont jamais affichées
    return window.filtrerSupprCles ? window.filtrerSupprCles(liste) : liste;
  }

  function getClients() {
    var locaux = lireJson(CLE_SOCIETES, null);
    var liste = (locaux && locaux.length) ? locaux : ((window.AGENDA && (window.AGENDA.clients || window.AGENDA.societes)) || []).slice();
    return window.filtrerSupprCles ? window.filtrerSupprCles(liste) : liste;
  }

  function getAchats() {
    var locaux = lireJson(CLE_ACHATS, null);
    if (locaux && locaux.length !== undefined) return locaux;
    return ((window.AGENDA && window.AGENDA.achats) || []).slice();
  }

  function getCharges() {
    var locaux = lireJson(CLE_CHARGES, null);
    if (locaux && locaux.length !== undefined) return locaux;
    return ((window.AGENDA && window.AGENDA.charges) || []).slice();
  }

  function getVisiteurs() {
    var locaux = lireJson(CLE_VISITEURS, null);
    var publiees = ((window.AGENDA && window.AGENDA.visiteurs) || []);
    var liste = (window.visiteursFusionnes
      ? window.visiteursFusionnes(locaux, publiees)
      : ((locaux && locaux.length !== undefined) ? locaux : publiees.slice()));
    // Un visiteur supprimé (pierre tombale « v: ») n'apparaît plus et ne peut
    // plus se connecter, même si une copie locale traîne sur l'appareil
    if (window.filtrerVisiteursSuppr) liste = window.filtrerVisiteursSuppr(liste);
    // Codes toujours sous forme d'empreinte — jamais en clair
    return (window.visiteursNormalises ? window.visiteursNormalises(liste) : liste);
  }

  function visiteurDeCode(code) {
    var c = String(code || "").trim();
    if (!c) return null;
    var liste = getVisiteurs();
    for (var i = 0; i < liste.length; i++) {
      // Codes publiés sous forme d'empreinte (codeHash) — jamais en clair
      if (window.hacherCode && liste[i].codeHash && liste[i].codeHash === window.hacherCode(c)) return liste[i];
      if (String(liste[i].code || "").trim() === c) return liste[i];
    }
    return null;
  }

  // Deux slugs diffèrent-ils d'un seul caractère (lettre oubliée, en trop,
  // remplacée) ? Sert à tolérer une petite faute de frappe dans le nom saisi
  // sur l'écran de connexion (ex. « Apprcraft » pour « Appcraft »).
  function aUneLettrePres(a, b) {
    a = String(a || ""); b = String(b || "");
    if (!a || !b || a === b) return false;
    if (Math.abs(a.length - b.length) > 1) return false;
    var diff = 0, i = 0, j = 0;
    while (i < a.length && j < b.length) {
      if (a.charAt(i) === b.charAt(j)) { i++; j++; continue; }
      if (++diff > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else { i++; j++; }
    }
    diff += (a.length - i) + (b.length - j);
    return diff === 1;
  }

  function suggereNom(nomSaisi) {
    var cible = slugVisiteur(nomSaisi);
    if (!cible) return "";
    var liste = getVisiteurs();
    for (var i = 0; i < liste.length; i++) {
      if (aUneLettrePres(cible, slugVisiteur(liste[i].nom))) return liste[i].nom;
    }
    return "";
  }

  function visiteurParNom(nom) {
    var cible = slugVisiteur(nom);
    if (!cible || cible === "visiteur") return null;
    var liste = getVisiteurs();
    for (var i = 0; i < liste.length; i++) {
      if (slugVisiteur(liste[i].nom) === cible) return liste[i];
    }
    return null;
  }

  function slugVisiteur(nom) {
    return String(nom || "")
      .toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "visiteur";
  }

  function nomConnecte() {
    var nom = "";
    try { nom = localStorage.getItem(CLE_NOM) || ""; } catch (e) { /* ignore */ }
    if (nom) return nom;
    var code = "";
    try { code = localStorage.getItem(CLE_ACCES) || ""; } catch (e) { /* ignore */ }
    var v = visiteurDeCode(code);
    return v ? (v.nom || "") : "";
  }

  function opsTriees() {
    return getOps().slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return (a.id || "") < (b.id || "") ? -1 : 1;
    });
  }

  function codeAccesValeur() { return String((window.AGENDA && window.AGENDA.codeAcces) || "").trim(); }
  // Empreinte du code responsable publiée dans data.js (le code lui-même n'est jamais publié)
  function codeAdminValeur() { return String((window.AGENDA && window.AGENDA.codeAdminHash) || "").trim(); }
  function loginAdminValeur() { return String((window.AGENDA && window.AGENDA.loginAdmin) || "").trim(); }

  function accesOk() {
    var code = "";
    try { code = localStorage.getItem(CLE_ACCES) || ""; } catch (e) { return false; }
    if (codeAdminValeur() && window.hacherCode && window.hacherCode(code) === codeAdminValeur()) return true;
    if (window.codeAdminCorrespond && window.codeAdminCorrespond(code)) return true;
    return !!visiteurDeCode(code);
  }

  function adminOk() {
    var code = codeAdminValeur();
    try { var flag = localStorage.getItem(CLE_ADMIN) || ""; } catch (e) { return false; }
    if (code) return (window.codeAdminAutorise ? window.codeAdminAutorise(flag) : flag === code);
    // Repli : données publiées sans empreinte (publication depuis un appareil
    // non actualisé) — on fait confiance à la session déjà validée sur cet
    // appareil. Un visiteur n'a jamais ce flag, donc aucune faille.
    return !!flag;
  }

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

  function enIso(d) {
    return d.getFullYear() + "-" +
      (d.getMonth() + 1 < 10 ? "0" + (d.getMonth() + 1) : d.getMonth() + 1) + "-" +
      (d.getDate() < 10 ? "0" + d.getDate() : d.getDate());
  }

  function joursEvenement(ev) {
    if (!ev.date) return [];
    var dates = [ev.date];
    if (ev.dateFin && ev.dateFin >= ev.date) {
      var courant = new Date(ev.date + "T00:00:00");
      while (enIso(courant) < ev.dateFin) {
        courant.setDate(courant.getDate() + 1);
        dates.push(enIso(courant));
      }
    }
    return dates;
  }

  function evenementsFusionnes() {
    // Suppressions locales + pierres tombales publiées par les autres appareils
    var suppr = (window.idsSupprPublies && window.idsSupprPublies()) || {};
    var base = ((window.AGENDA && window.AGENDA.evenements) || []).filter(function (ev) {
      return !suppr[ev.id];
    });
    var resultat = base.concat(ajoutsLocaux().filter(function (ev) {
      return ev && ev.id && !suppr[ev.id]; // une option supprimée ne revient pas
    }));
    var vus = {};
    resultat = resultat.filter(function (ev) {
      if (!ev || !ev.id) return true;
      if (vus[ev.id]) return false;
      vus[ev.id] = true;
      return true;
    });
    // Deux fois la même option le même jour (ex. recréée avec le client) :
    // on n'affiche que la version la plus complète.
    if (window.dedupliquerOptions) resultat = window.dedupliquerOptions(resultat);
    opsTriees().forEach(function (op, i) {
      var id = "op:" + op.id;
      if (suppr[id]) return;
      resultat.push({
        id: id,
        date: op.date,
        dateFin: op.dateFin || "",
        heure: "",
        titre: op.commentaire ? op.commentaire : "OP " + (i + 1),
        lieu: "",
        categorie: "op",
        // Même règle que les options : le client n'est affiché que pour le
        // responsable et pour le visiteur qui porte le nom de ce client.
        client: op.client || "",
        description: ""
      });
    });
    return resultat;
  }

  // ===== Export du planning vers le calendrier du téléphone (fichier .ics) =====
  // Format iCalendar standard : le fichier téléchargé s'ouvre dans l'app
  // Calendrier d'iPhone ou d'Android et y ajoute tous les événements et OP.
  function icsEchappe(t) {
    return String(t || "")
      .replace(/\\/g, "\\\\")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,")
      .replace(/\r?\n/g, "\\n");
  }
  function icsDate(iso) { return String(iso || "").replace(/-/g, ""); }
  function icsAjouteJour(iso) {
    var d = new Date(iso + "T12:00:00");
    d.setDate(d.getDate() + 1); // DTEND est exclusif dans le format iCalendar
    function n(x) { return (x < 10 ? "0" : "") + x; }
    return d.getFullYear() + n(d.getMonth() + 1) + n(d.getDate());
  }
  // Mémoire des OP déjà exportées vers le calendrier : elles ne sont pas
  // réexportées (pas de doublons lors d'un nouvel import dans le téléphone).
  var CLE_ICS_OPS = "agenda-2027-ics-ops";
  function icsOpsDejaExportees() {
    try { return JSON.parse(localStorage.getItem(CLE_ICS_OPS) || "[]") || []; } catch (e) { return []; }
  }
  function icsMemoriserOps(ids) {
    if (!ids || !ids.length) return;
    var deja = icsOpsDejaExportees();
    ids.forEach(function (id) { if (id && deja.indexOf(id) < 0) deja.push(id); });
    try { localStorage.setItem(CLE_ICS_OPS, JSON.stringify(deja)); } catch (e2) { /* ignore */ }
  }
  function exporterIcs() {
    function n2(x) { return (x < 10 ? "0" : "") + x; }
    var aujourdhui = new Date();
    var isoJour = aujourdhui.getFullYear() + "-" + n2(aujourdhui.getMonth() + 1) + "-" + n2(aujourdhui.getDate());
    var partirDuJour = confirm("Exporter uniquement à partir d'aujourd'hui (" + isoJour.split("-").reverse().join("/") + ") ?\n\n" +
      "OK = à partir d'aujourd'hui — les OP déjà exportées une fois sont exclues (pas de doublons dans le calendrier)\n" +
      "Annuler = tout l'agenda, y compris le passé et les OP déjà exportées (pour un nouveau téléphone)");
    var lignes = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Agenda 2027//FR", "CALSCALE:GREGORIAN"];
    var horodatage = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    var nombre = 0;
    var opsExportees = [];
    var dejaExportees = icsOpsDejaExportees();
    // Fiches OP complètes : pour ajouter ville, lieu et société aux OP confirmées
    var opsParId = {};
    (opsTriees ? opsTriees() : []).forEach(function (op) { if (op && op.id) opsParId["op:" + op.id] = op; });
    evenementsFusionnes().forEach(function (ev) {
      if (!ev || !ev.date) return;
      if (ev.categorie === "perso") return; // événements personnels : jamais exportés
      var fin = ev.dateFin || ev.date;
      if (partirDuJour && fin < isoJour) return; // passé : ignoré
      var estOp = !!(ev.id && String(ev.id).indexOf("op:") === 0);
      var idOp = estOp ? String(ev.id).slice(3) : "";
      if (partirDuJour && estOp && dejaExportees.indexOf(idOp) >= 0) return; // OP déjà exportée une fois
      var opObj = estOp ? (opsParId[ev.id] || null) : null;
      var autorise = !ev.client || voitClient(ev); // même règle de visibilité que le planning
      nombre++;
      lignes.push("BEGIN:VEVENT");
      lignes.push("UID:" + icsEchappe(ev.id || "ev-" + ev.date + "-" + nombre) + "@agenda-2027");
      lignes.push("DTSTAMP:" + horodatage);
      lignes.push("DTSTART;VALUE=DATE:" + icsDate(ev.date));
      lignes.push("DTEND;VALUE=DATE:" + (ev.dateFin ? icsAjouteJour(ev.dateFin) : icsAjouteJour(ev.date)));
      // Options : le client apparaît dans le titre, comme sur le planning
      lignes.push("SUMMARY:" + icsEchappe((ev.categorie === "option" && ev.client && autorise) ? "[" + ev.client + "] " + ev.titre : ev.titre));
      // OP confirmées : lieu + ville dans le lieu du rendez-vous
      var lieuTxt = "";
      if (opObj) lieuTxt = (opObj.lieu || "") + (opObj.lieu && opObj.ville ? " - " : "") + (opObj.ville || "");
      else if (ev.lieu) lieuTxt = ev.lieu;
      if (lieuTxt) lignes.push("LOCATION:" + icsEchappe(lieuTxt));
      // OP confirmées : société et client en description
      var desc = ev.description || "";
      if (opObj && autorise) {
        if (opObj.societe) desc = (desc ? desc + "\n" : "") + "Société : " + opObj.societe;
        if (opObj.client && opObj.client !== opObj.societe) desc = (desc ? desc + "\n" : "") + "Client : " + opObj.client;
      }
      if (desc) lignes.push("DESCRIPTION:" + icsEchappe(desc));
      lignes.push("END:VEVENT");
      if (estOp) opsExportees.push(idOp);
    });
    lignes.push("END:VCALENDAR");
    if (!nombre) {
      alert(partirDuJour
        ? "Rien de nouveau à exporter : il n'y a ni événement ni OP à venir non encore exportée.\n\nAstuce : répondez Annuler à la question pour tout réexporter (nouveau téléphone)."
        : "Aucun événement à exporter pour le moment.");
      return;
    }
    var blob = new Blob([lignes.join("\r\n") + "\r\n"], { type: "text/calendar;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "agenda-2027.ics";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      try { document.body.removeChild(a); URL.revokeObjectURL(a.href); } catch (e) { /* ignore */ }
    }, 1000);
    if (partirDuJour) icsMemoriserOps(opsExportees); // mémorise après un export réussi
  }

  /* ---------- Sélecteur d'année (2027 -> 2031) ----------
     Le planning affiche l'année de l'agenda par défaut ; les boutons ‹ ›
     permettent de parcourir les années suivantes. Les événements, OP,
     fériés et vacances s'affichent automatiquement selon leurs dates. */
  var ANNEE_MIN = (window.ANNEE_AGENDA_MIN != null) ? window.ANNEE_AGENDA_MIN : 2027;
  var ANNEE_MAX = (window.ANNEE_AGENDA_MAX != null) ? window.ANNEE_AGENDA_MAX : 2031;
  // L'année choisie est mémorisée et partagée avec les autres pages
  // (tableau de bord, fiches OP, achats, charges) via auto-publie.js.
  function anneeRendue() {
    if (window.anneeAgendaLocale) return window.anneeAgendaLocale();
    return Number((window.AGENDA && window.AGENDA.annee) || 2027) || 2027;
  }
  function changerAnnee(a) {
    if (window.changerAnneeAffichee) window.changerAnneeAffichee(a);
    else renderAnnee();
  }
  function installerSelecteurAnnee() {
    var sel = document.getElementById("selecteur-annee");
    if (!sel) return;
    sel.hidden = false;
    sel.addEventListener("click", function (e) {
      if (e.target.closest("#btn-annee-prec")) changerAnnee(anneeRendue() - 1);
      else if (e.target.closest("#btn-annee-suiv")) changerAnnee(anneeRendue() + 1);
    });
  }

  var masquesRuntime = null;

  function initMasques() {
    var publies = ((window.AGENDA && window.AGENDA.moisMasques) || []).slice();
    if (adminOk()) {
      var locaux = lireJson(CLE_MOIS, null);
      if (locaux && locaux.length) {
        locaux.forEach(function (m) {
          if (publies.indexOf(m) < 0) publies.push(m);
        });
      }
    }
    masquesRuntime = publies;
  }

  function moisMasque(m) {
    return masquesRuntime && masquesRuntime.indexOf(m) >= 0;
  }

  function basculerMois(m) {
    if (!adminOk()) return;
    var i = masquesRuntime.indexOf(m);
    if (i >= 0) masquesRuntime.splice(i, 1); else masquesRuntime.push(m);
    ecrireJson(CLE_MOIS, masquesRuntime);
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

    var annee = anneeRendue();
    var titreEl = document.getElementById("titre-page");
    if (titreEl) titreEl.textContent = "Agenda " + annee;
    document.title = "Agenda " + annee;
    var anneeEl = document.getElementById("annee-entete");
    if (anneeEl) anneeEl.textContent = annee;
    var anneeAff = document.getElementById("annee-affichee");
    if (anneeAff) anneeAff.textContent = annee;
    var btnP = document.getElementById("btn-annee-prec");
    if (btnP) btnP.disabled = annee <= ANNEE_MIN;
    var btnS = document.getElementById("btn-annee-suiv");
    if (btnS) btnS.disabled = annee >= ANNEE_MAX;

    var parDate = {};
    evenementsFusionnes().forEach(function (ev) {
      joursEvenement(ev).forEach(function (iso) {
        if (!parDate[iso]) parDate[iso] = [];
        parDate[iso].push(ev);
      });
    });

    var html = "";
    // Novembre et décembre de l'année précédente : masqués par défaut, le
    // responsable peut les afficher (bouton sous le planning) pour vérifier
    // les OP facturées/payées sur l'année suivante (ex. facture 2026 payée en 2027)
    var anneePrec = annee - 1;
    var listeMois = [];
    // Nov.–déc. de l'année précédente : uniquement sur la première année du
    // sélecteur (2027) ; pour 2028 et au-delà, il suffit de revenir avec ‹
    if (annee === ANNEE_MIN && moisPrecVisibles()) {
      listeMois.push({ an: anneePrec, m: 11, hors: true }, { an: anneePrec, m: 12, hors: true });
    }
    for (var mm = 1; mm <= 12; mm++) listeMois.push({ an: annee, m: mm });
    for (var im = 0; im < listeMois.length; im++) {
      var it = listeMois[im];
      var m = it.m;
      var anMois = it.an;
      var estMasque = !it.hors && moisMasque(m);
      if (estMasque) continue;
      var couleur = COULEURS_MOIS[m - 1];
      html += '<section class="mois-col' + (it.hors ? " mois-hors-annee" : "") + '" id="mois-' + m + '" style="--couleur-mois:' + couleur + '">';
      if (it.hors) {
        html += '<h3 title="' + escapeHtml(MOIS[m - 1] + " " + anMois) + '">' +
          MOIS[m - 1] + '<span class="h3-annee">' + anMois + '</span></h3>';
      } else {
        html += '<h3 class="' + (adminOk() ? "clic" : "") + '" data-mois="' + m + '" title="' +
          (adminOk() ? "Cliquer pour masquer ce mois" : escapeHtml(MOIS[m - 1])) + '">' +
          MOIS[m - 1] + '</h3>';
      }
      {
        var nbJours = joursDansMois(anMois, m);
        for (var j = 1; j <= nbJours; j++) {
          var iso = anMois + "-" +
            (m < 10 ? "0" + m : m) + "-" +
            (j < 10 ? "0" + j : j);
          var abrev = abregeJour(anMois, m, j);
          var weekend = (abrev === "SA" || abrev === "DI") ? " weekend" : "";
          var vacances = vacancesPour(iso);
          var classeVac = vacances ? " vacances" : "";
          var feries = feriesPour(iso);
          var classeFerie = feries ? " ferie" : "";
          var evs = parDate[iso];

          if (evs && evs.length) {
            var ev = evs[0];
            var couleurEv = couleurCategorie(ev.categorie);
            var titres = evs.map(function (e) {
              // Client d'abord, pour repérer d'un coup d'œil pour qui est l'option
              return ((e.client && voitClient(e)) ? "[" + e.client + "] " : "") + e.titre;
            }).join(" · ");
            var texte = titres + (ev.lieu ? " — " + ev.lieu : "");
            var infobulle = ev.dateFin && ev.dateFin !== ev.date
              ? titres + " (du " + ev.date + " au " + ev.dateFin + ")"
              : titres;
            var action = ev.id && ev.id.indexOf("op:") === 0
              ? "cliquer pour ouvrir la fiche OP"
              : "cliquer pour supprimer";
            var infobulleCompl = infobulle + " — " + action;
            if (feries) infobulleCompl = "Jour férié : " + feries + " — " + infobulleCompl;
            if (vacances) infobulleCompl = "Vacances scolaires (zone Paris) : " + vacances.nom + " — " + infobulleCompl;
            html += '<div class="jour-ligne evenement clic' + classeVac + classeFerie + '" style="--ev:' + couleurEv + '" data-date="' + iso + '"' +
              ' data-ev-id="' + escapeHtml(ev.id) + '" title="' + escapeHtml(infobulleCompl) + '">' +
              '<span class="jr">' + abrev + '</span>' +
              '<span class="num">' + j + '</span>' +
              '<span class="txt">' + escapeHtml(texte) + '</span>' +
              '</div>';
          } else {
            var titreJour = "Cliquer pour ajouter un événement le " + j + "/" + m;
            if (feries) titreJour = "Jour férié : " + feries + " — " + titreJour;
            if (vacances) titreJour = "Vacances scolaires (zone Paris) : " + vacances.nom + " — " + titreJour;
            html += '<div class="jour-ligne' + classeVac + classeFerie + weekend + ' clic" data-date="' + iso + '"' +
              ' title="' + escapeHtml(titreJour) + '">' +
              '<span class="jr">' + abrev + '</span>' +
              '<span class="num">' + j + '</span>' +
              '<span class="txt"></span>' +
              '</div>';
          }
        }
      }
      html += '</section>';
    }
    conteneur.innerHTML = html;
    majListeMoisMasques();
  }

  // Affichage des mois de l'année précédente (nov./déc. 2026) : masqués par
  // défaut, préférence mémorisée sur l'appareil du responsable
  function moisPrecVisibles() {
    try { return localStorage.getItem(CLE_MOIS_PREC) === "1"; } catch (e) { return false; }
  }

  function basculerMoisPrec() {
    try {
      if (localStorage.getItem(CLE_MOIS_PREC) === "1") localStorage.removeItem(CLE_MOIS_PREC);
      else localStorage.setItem(CLE_MOIS_PREC, "1");
    } catch (e) { /* stockage indisponible */ }
  }

  function majListeMoisMasques() {
    var panneau = document.getElementById("liste-mois-masques");
    if (!panneau) return;
    if (!adminOk()) {
      panneau.hidden = true;
      panneau.innerHTML = "";
      return;
    }
    var boutons = (masquesRuntime || []).slice().sort(function (a, b) { return a - b; }).map(function (m) {
      return '<button type="button" class="btn-secondaire btn-mini" data-mois="' + m + '">' +
        MOIS[m - 1] + ' ✕</button>';
    }).join("");
    var etiquette = (masquesRuntime || []).length ? '<span class="etiquette">Mois masqués (cliquer pour réafficher) :</span>' : '';
    var btnPrec = "";
    if (anneeRendue() === ANNEE_MIN) {
      var anneePrecTxt = anneeRendue() - 1;
      btnPrec = '<button type="button" class="btn-secondaire btn-mini" id="btn-mois-prec">' +
        (moisPrecVisibles() ? 'Masquer nov.–déc. ' + anneePrecTxt : 'Afficher nov.–déc. ' + anneePrecTxt) + '</button>';
    }
    panneau.innerHTML = etiquette + boutons + (boutons ? ' ' : '') + btnPrec;
    panneau.hidden = false;
  }

  function installerListeMoisMasques() {
    var panneau = document.getElementById("liste-mois-masques");
    if (!panneau) return;
    panneau.addEventListener("click", function (e) {
      var prec = e.target.closest("#btn-mois-prec");
      if (prec) {
        basculerMoisPrec();
        renderAnnee();
        return;
      }
      var bouton = e.target.closest("button[data-mois]");
      if (!bouton) return;
      basculerMois(parseInt(bouton.getAttribute("data-mois"), 10));
      renderAnnee();
    });
  }

  // Le nom du client d'une option n'est visible que du responsable et du
  // visiteur qui porte le même nom que ce client (ex. visiteur « Netkin »
  // voit les options client « Netkin », mais pas celles de « Quizzbox »).
  function voitClient(ev) {
    if (adminOk()) return true;
    var nom = nomConnecte();
    if (!nom || !ev || !ev.client) return false;
    return String(ev.client).toLowerCase() === String(nom).toLowerCase();
  }

  function remplirClients() {
    var select = document.getElementById("fr-client");
    if (!select) return;
    var clients = getClients().slice().sort(function (a, b) {
      return String(a.nom || "").localeCompare(String(b.nom || ""));
    });
    // Le client ne voit son nom sur le planning que si son compte visiteur
    // porte exactement le même nom : on l'indique dans le menu.
    var comptes = {};
    getVisiteurs().forEach(function (v) {
      if (v && v.nom) comptes[String(v.nom).toLowerCase()] = true;
    });
    select.innerHTML = '<option value="">— Client —</option>' + clients.map(function (c) {
      var nom = c.nom || "";
      var lie = comptes[nom.toLowerCase()];
      var etiquette = nom + (lie ? " — compte lié ✓" : " — aucun compte visiteur ⚠");
      return '<option value="' + escapeHtml(nom) + '" title="' + escapeHtml(lie
        ? "Le visiteur « " + nom + " » verra son nom sur les options et OP qui le concernent"
        : "Aucun compte visiteur ne porte ce nom : créez-le sur la page MDP pour que « " + nom + " » voie son nom sur le planning") + '">' +
        escapeHtml(etiquette) + '</option>';
    }).join("");
  }

  function remplirCategories() {
    var select = document.getElementById("fr-categorie");
    if (!select) return;
    var cats = window.AGENDA.categories || {};
    select.innerHTML = Object.keys(cats).filter(function (cle) {
      return cle !== "op";
    }).map(function (cle) {
      return '<option value="' + cle + '">' + escapeHtml(cats[cle].label) + '</option>';
    }).join("");
  }

  function installerClicsPlanner() {
    var conteneur = document.getElementById("planner");
    if (!conteneur) return;

    // ----- Glisser d'une date de début à une date de fin pour pré-remplir le formulaire -----
    var glisseDebut = null;
    var glisseFin = null;
    var glisseActif = false;
    var ignorerClic = false;

    function surbrillancePlage() {
      var cellules = conteneur.querySelectorAll(".jour-ligne");
      Array.prototype.forEach.call(cellules, function (cellule) {
        var d = cellule.getAttribute("data-date");
        var dedans = false;
        if (glisseDebut && glisseFin) {
          var d1 = glisseDebut < glisseFin ? glisseDebut : glisseFin;
          var d2 = glisseDebut < glisseFin ? glisseFin : glisseDebut;
          dedans = d >= d1 && d <= d2;
        }
        cellule.classList.toggle("plage-selection", dedans);
      });
    }

    function arreterGlisse() {
      glisseActif = false;
      glisseDebut = null;
      glisseFin = null;
      surbrillancePlage();
    }

    conteneur.addEventListener("mousedown", function (e) {
      if (!adminOk() || e.button !== 0) return;
      var ligne = e.target.closest(".jour-ligne");
      // Glisser uniquement depuis une case vide (les jours occupés gardent leur clic)
      if (!ligne || ligne.getAttribute("data-ev-id")) return;
      glisseDebut = ligne.getAttribute("data-date");
      glisseFin = glisseDebut;
      glisseActif = true;
      e.preventDefault(); // évite la sélection de texte pendant le glisser
      surbrillancePlage();
    });

    conteneur.addEventListener("mousemove", function (e) {
      if (!glisseActif) return;
      var ligne = e.target.closest(".jour-ligne");
      if (!ligne) return;
      var d = ligne.getAttribute("data-date");
      if (d && d !== glisseFin) {
        glisseFin = d;
        surbrillancePlage();
      }
    });

    conteneur.addEventListener("mouseleave", function () {
      if (glisseActif) arreterGlisse();
    });

    document.addEventListener("mouseup", function () {
      if (!glisseActif) return;
      var debut = glisseDebut;
      var fin = glisseFin;
      arreterGlisse();
      if (!debut || !fin) return;
      var d1 = debut < fin ? debut : fin;
      var d2 = debut < fin ? fin : debut;
      // Le clic qui suit la souris ne doit pas déclencher l'action du jour d'arrivée
      ignorerClic = true;
      setTimeout(function () { ignorerClic = false; }, 0);
      preRemplirForm(d1, d2);
    });

    conteneur.addEventListener("click", function (e) {
      if (!adminOk()) return;
      if (ignorerClic) { ignorerClic = false; return; }
      var entete = e.target.closest("h3.clic");
      if (entete) {
        basculerMois(parseInt(entete.getAttribute("data-mois"), 10));
        renderAnnee();
        return;
      }
      var ligne = e.target.closest(".jour-ligne");
      if (!ligne) return;
      var date = ligne.getAttribute("data-date");
      var evId = ligne.getAttribute("data-ev-id");

      if (evId) {
        if (evId.indexOf("op:") === 0) {
          // Clic sur une OP : ouvrir directement sa fiche dans Fiches OP (même onglet)
          window.location.href = "op.html?op=" + encodeURIComponent(evId.slice(3));
          return;
        }
        if (!confirm("Supprimer l'événement du " + date + " ?")) return;
        if (evId.indexOf("local-") === 0) {
          ecrireJson(CLE_AJOUTS, ajoutsLocaux().filter(function (ev) { return ev.id !== evId; }));
        }
        var suppr = supprLocales();
        if (suppr.indexOf(evId) < 0) { suppr.push(evId); ecrireJson(CLE_SUPPR, suppr); }
        renderAnnee();
      } else {
        preRemplirForm(date);
      }
    });
  }

  function preRemplirForm(dateIso, dateFinIso) {
    var champDate = document.getElementById("fr-date");
    var champTitre = document.getElementById("fr-titre");
    var champFin = document.getElementById("fr-datefin");
    if (champDate) champDate.value = dateIso || "";
    if (champFin) champFin.value = dateFinIso || dateIso || "";
    if (champTitre) champTitre.focus();
    var barre = document.querySelector(".barre-ajout");
    if (barre) barre.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function installerBarreAdmin() {
    var main = document.querySelector("main");
    if (!main || document.getElementById("form-rapide")) return;
    main.insertAdjacentHTML("afterbegin", HTML_BARRE);
    installerListeMoisMasques();
    remplirCategories();
    remplirClients();

    // Barre de navigation unifiée (visibles uniquement pour le responsable)
    if (window.navInjecter) window.navInjecter();

    var form = document.getElementById("form-rapide");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!adminOk()) return;
      var date = document.getElementById("fr-date").value;
      var dateFin = document.getElementById("fr-datefin").value;
      var titre = document.getElementById("fr-titre").value.trim();
      var categorie = document.getElementById("fr-categorie").value;
      var champClient = document.getElementById("fr-client");
      var client = (champClient && !champClient.hidden) ? champClient.value : "";
      if (!date || !titre) return;
      if (dateFin && dateFin < date) {
        alert("La date de fin doit être postérieure ou égale à la date de début.");
        return;
      }
      if (categorie === "op") {
        effacerBrouillon();
        window.location.href = "op.html?date=" + encodeURIComponent(date);
        return;
      }
      var ajouts = ajoutsLocaux();
      ajouts.push({
        id: "local-" + Date.now(),
        date: date,
        dateFin: dateFin || "",
        titre: titre,
        lieu: "",
        categorie: categorie,
        client: client,
        description: ""
      });
      ecrireJson(CLE_AJOUTS, ajouts);
      effacerBrouillon();
      document.getElementById("fr-titre").value = "";
      document.getElementById("fr-datefin").value = "";
      renderAnnee();
      var cellule = document.querySelector('.jour-ligne[data-date="' + date + '"]');
      if (cellule) cellule.scrollIntoView({ behavior: "smooth", block: "center" });
    });

    var champDate = document.getElementById("fr-date");
    var champFin = document.getElementById("fr-datefin");
    champDate.addEventListener("change", function () {
      if (champDate.value) champFin.value = champDate.value;
    });

    var champTitre = document.getElementById("fr-titre");
    var champCategorie = document.getElementById("fr-categorie");
    var champClientBarre = document.getElementById("fr-client");
    // Le choix du client n'apparaît que pour les Options.
    function majChampClient() {
      if (!champClientBarre) return;
      var option = champCategorie.value === "option";
      champClientBarre.hidden = !option;
      if (!option) champClientBarre.value = "";
    }
    document.getElementById("fr-categorie").addEventListener("change", function () {
      if (this.value === "op") {
        champTitre.removeAttribute("required");
        champTitre.placeholder = "Numérotation automatique — la fiche s'ouvre à l'ajout";
      } else {
        champTitre.setAttribute("required", "");
        champTitre.placeholder = "Titre de l'événement";
      }
      majChampClient();
    });
    majChampClient();

    // Brouillon : la saisie en cours est mémorisée sur l'appareil et retrouvée
    // après un rechargement de la page (éjection d'inactivité, actualisation…).
    var CLE_BROUILLON = "agenda-2027-brouillon";
    var IDS_BROUILLON = ["fr-date", "fr-datefin", "fr-titre", "fr-categorie", "fr-client"];
    function sauverBrouillon() {
      var b = {};
      IDS_BROUILLON.forEach(function (idc) {
        var el = document.getElementById(idc);
        if (el) b[idc] = el.value;
      });
      try { localStorage.setItem(CLE_BROUILLON, JSON.stringify(b)); } catch (e) { /* ignore */ }
    }
    function effacerBrouillon() {
      try { localStorage.removeItem(CLE_BROUILLON); } catch (e) { /* ignore */ }
    }
    form.addEventListener("input", sauverBrouillon);
    form.addEventListener("change", sauverBrouillon);
    (function restaurerBrouillon() {
      var b = lireJson(CLE_BROUILLON, null);
      if (!b) return;
      var quelqueChose = false;
      IDS_BROUILLON.forEach(function (idc) {
        var el = document.getElementById(idc);
        if (el && b[idc]) { el.value = b[idc]; quelqueChose = true; }
      });
      if (quelqueChose && b["fr-categorie"] === "op") {
        champTitre.removeAttribute("required");
        champTitre.placeholder = "Numérotation automatique — la fiche s'ouvre à l'ajout";
      }
      majChampClient();
    })();

    function construireContenuData() {
      var data = window.AGENDA;
      var exportData = {
        titre: data.titre,
        annee: data.annee,
        codeAcces: data.codeAcces,
        codeAdminHash: data.codeAdminHash || (data.codeAdmin && window.hacherCode ? window.hacherCode(data.codeAdmin) : ""),
        codeAdminHashFinances: data.codeAdminHashFinances || "",
        loginAdmin: data.loginAdmin || "",
        dateMaj: new Date().toISOString(),
        moisMasques: masquesRuntime.slice().sort(function (a, b) { return a - b; }),
        categories: data.categories,
        suppr: (window.listeSupprPubliee ? window.listeSupprPubliee() : []),
        visiteurs: getVisiteurs(),
        ops: getOps(),
        prestations: (function () {
          var loc = lireJson("agenda-2027-prestations", null);
          if (loc && loc.length !== undefined) return loc;
          return (((window.AGENDA && window.AGENDA.prestations)) || []).slice();
        })(),
        clients: getClients(),
        achats: getAchats(),
        charges: getCharges(),
        evenements: trierEvenements(evenementsFusionnes()).filter(function (ev) {
          return !(ev.id && ev.id.indexOf("op:") === 0);
        }).map(function (ev) {
          return {
            id: ev.id, date: ev.date, dateFin: ev.dateFin || "",
            heure: ev.heure || "", titre: ev.titre, lieu: ev.lieu || "",
            categorie: ev.categorie, client: ev.client || "", description: ev.description || ""
          };
        })
      };
      return "// =====================================================================\n" +
        "// DONNÉES DE L'AGENDA — GÉNÉRÉ DEPUIS LA PAGE PLANNING\n" +
        "// =====================================================================\n\n" +
        "window.AGENDA = " + JSON.stringify(exportData, null, 2) + ";\n";
    }

    function telechargerSauvegarde() {
      if (!adminOk()) return;
      var blob = new Blob([construireContenuData()], { type: "text/javascript;charset=utf-8" });
      var lien = document.createElement("a");
      lien.href = URL.createObjectURL(blob);
      lien.download = "data.js";
      document.body.appendChild(lien);
      lien.click();
      document.body.removeChild(lien);
      URL.revokeObjectURL(lien.href);
      alert("Copie de secours data.js téléchargée.\n\nPour publier manuellement : remplacez assets/data.js sur GitHub par ce fichier.");
    }

    function obtenirToken(silencieux) {
      var token = "";
      try { token = localStorage.getItem(CLE_TOKEN) || ""; } catch (e) { /* ignore */ }
      if (token) return token;
      if (silencieux) return null;
      var saisie = prompt("Publication directe sur GitHub\n\n" +
        "Collez votre jeton d'accès personnel (il commence par github_pat_...).\n" +
        "Il sera stocké uniquement sur cet appareil.\n\n" +
        "Création du jeton (une seule fois) :\n" +
        "1. github.com/settings/personal-access-tokens/new\n" +
        "2. Repository access : Only select repositories → osambain/agenda-2027\n" +
        "3. Permissions : Contents → Read and write\n" +
        "4. Generate → copier le jeton");
      if (saisie == null) return null;
      token = saisie.trim();
      if (!token) return null;
      try { localStorage.setItem(CLE_TOKEN, token); } catch (e) { /* ignore */ }
      return token;
    }

    function publierSurGitHub(silencieux) {
      if (!adminOk()) {
        if (silencieux && window.autoPublieTermine) window.autoPublieTermine("ignore");
        return;
      }
      var token = obtenirToken(!!silencieux);
      if (!token) {
        if (silencieux && window.autoPublieTermine) window.autoPublieTermine("ignore");
        return;
      }
      var contenu = construireContenuData();
      var bouton = document.getElementById("btn-export");
      bouton.disabled = true;
      bouton.textContent = "Publication en cours…";
      var entetes = {
        "Accept": "application/vnd.github+json",
        "Authorization": "Bearer " + token,
        "Content-Type": "application/json"
      };
      var url = "https://api.github.com/repos/osambain/agenda-2027/contents/assets/data.js";
      fetch(url, { headers: entetes })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, json: j }; }); })
        .then(function (rep) {
          if (!rep.ok && rep.json.message !== "Not Found") {
            throw new Error(rep.json.message || "Accès refusé (jeton ?)");
          }
          var passe = window.gardeAntiEcrasement ? window.gardeAntiEcrasement(contenu, rep) : Promise.resolve(contenu);
return passe.then(function (contenuFinal) {
  var corps = {
              message: "Mise à jour du planning depuis la page web",
              content: btoa(unescape(encodeURIComponent(contenuFinal)))
            };
            if (rep.ok && rep.json.sha) corps.sha = rep.json.sha;
            return fetch(url, { method: "PUT", headers: entetes, body: JSON.stringify(corps) })
              .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, json: j }; }); });
});
        })
        .then(function (rep) {
          if (!rep.ok) throw new Error(rep.json.message || "Échec de la publication");
          if (silencieux) { if (window.autoPublieTermine) window.autoPublieTermine("ok"); }
          else alert("✅ Publié sur GitHub !\n\nLes visiteurs verront la mise à jour dans environ 1 minute.");
        })
        .catch(function (err) {
          if (silencieux) { if (window.autoPublieTermine) window.autoPublieTermine("erreur", err && err.message); }
          else alert("Publication impossible : " + err.message + "\n\n" +
            "Vérifiez : jeton valide et non expiré, permission Contents = Read and write, dépôt osambain/agenda-2027 sélectionné.\n" +
            "Le jeton mémorisé a été effacé : il sera redemandé au prochain essai.");
          if (!(err && err.message && err.message.indexOf("périmée") !== -1)) {
            try { localStorage.removeItem(CLE_TOKEN); } catch (e2) { /* ignore */ }
          }
        })
        .then(function () {
          bouton.disabled = false;
          bouton.textContent = "⬆ Publier sur GitHub";
        });
    }

    window.publierPageSilencieux = function () { publierSurGitHub(true); };
    document.getElementById("btn-export").addEventListener("click", function () { publierSurGitHub(false); });
    document.getElementById("btn-sauvegarde").addEventListener("click", telechargerSauvegarde);
  }

  // ===== Bouton « Vérifier MAJ » (visiteurs et responsable) =====

  function chargerAgendaFrais() {
    return fetch("assets/data.js?maj=" + Date.now(), { cache: "no-store" })
      .then(function (r) {
        if (!r.ok) throw new Error("fichier data.js inaccessible (code " + r.status + ")");
        return r.text();
      })
      .then(function (code) {
        var contexte = { AGENDA: null };
        new Function("window", code + "\n;return window.AGENDA;")(contexte);
        if (!contexte.AGENDA) throw new Error("format de données inattendu");
        return contexte.AGENDA;
      });
  }

  function appliquerAgendaFrais(frais) {
    window.AGENDA = frais;
    var titre = document.getElementById("titre-page");
    var annee = document.getElementById("annee-entete");
    if (titre && frais.titre) titre.textContent = frais.titre;
    if (annee && frais.annee) annee.textContent = frais.annee;
    demarrerApplication();
  }

  function verifierMiseAJour(bouton, modeVerrou) {
    if (!bouton || bouton.dataset.enCours === "1") return;
    bouton.dataset.enCours = "1";
    var libelleInitial = bouton.textContent;
    bouton.textContent = "⟳ Vérification…";
    chargerAgendaFrais()
      .then(function (frais) {
        var identique = JSON.stringify(frais) === JSON.stringify(window.AGENDA);
        if (identique) {
          bouton.textContent = "✓ Déjà à jour";
        } else {
          appliquerAgendaFrais(frais);
          bouton.textContent = "✓ Mise à jour appliquée";
          if (modeVerrou) {
            var msg = document.getElementById("verrou-erreur");
            if (msg) msg.textContent = "Nouvelle version chargée — réessayez votre code d'accès.";
          }
        }
        setTimeout(function () {
          bouton.textContent = libelleInitial;
          bouton.dataset.enCours = "";
        }, 4000);
      })
      .catch(function (err) {
        bouton.textContent = "⚠ Échec";
        setTimeout(function () {
          bouton.textContent = libelleInitial;
          bouton.dataset.enCours = "";
        }, 4000);
        alert("Vérification impossible : " + err.message);
      });
  }

  function installerBoutonMaj() {
    var bouton = document.getElementById("btn-maj");
    if (bouton) {
      bouton.addEventListener("click", function () {
        verifierMiseAJour(bouton, false);
      });
    }
    var boutonIcs = document.getElementById("btn-ics");
    if (boutonIcs) boutonIcs.addEventListener("click", exporterIcs);
    var lienVerrou = document.getElementById("lien-maj-verrou");
    if (lienVerrou) {
      lienVerrou.addEventListener("click", function (e) {
        e.preventDefault();
        verifierMiseAJour(lienVerrou, true);
      });
    }
  }

  // ===== Pied de page : dernière mise à jour + visiteur connecté =====

  function formaterDateFr(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    try {
      return d.toLocaleString("fr-FR", {
        day: "2-digit", month: "2-digit", year: "numeric",
        hour: "2-digit", minute: "2-digit"
      });
    } catch (e) {
      var p = function (n) { return (n < 10 ? "0" : "") + n; };
      return p(d.getDate()) + "/" + p(d.getMonth() + 1) + "/" + d.getFullYear() +
        " à " + p(d.getHours()) + ":" + p(d.getMinutes());
    }
  }

  function majPiedPage() {
    var emplMaj = document.getElementById("derniere-maj");
    if (emplMaj) {
      var iso = (window.AGENDA && window.AGENDA.dateMaj) || "";
      if (iso) {
        emplMaj.textContent = "Dernière mise à jour : " + formaterDateFr(iso);
        emplMaj.hidden = false;
      } else {
        emplMaj.hidden = true;
      }
    }
    var emplNom = document.getElementById("nom-visiteur");
    var nom = "";
    if (emplNom) {
      nom = adminOk() ? (loginAdminValeur() || "Responsable") : nomConnecte();
      if (nom) {
        emplNom.textContent = "Connecté : " + nom;
        emplNom.hidden = false;
      } else {
        emplNom.hidden = true;
      }
    }
    // Bouton « Changer mon code » : visiteur connecté uniquement (le
    // responsable gère tous les codes sur la page MDP).
    var btnCode = document.getElementById("btn-changer-code");
    if (btnCode) btnCode.hidden = !(nom && !adminOk() && visiteurParNom(nom));
  }

  // ===== Changer son propre code (visiteur, sur cet appareil) =====
  // Le visiteur tape son code actuel puis deux fois le nouveau. La nouvelle
  // empreinte est mémorisée dans la liste LOCALE des visiteurs, qui prime sur
  // la liste publiée pour son nom (fusion « locaux d'abord »). Le changement
  // est donc immédiat sur cet appareil, sans intervention du responsable.
  function installerChangerCode() {
    var btn = document.getElementById("btn-changer-code");
    if (!btn) return;
    btn.addEventListener("click", function () {
      if (adminOk()) return; // le responsable passe par la page MDP
      var nom = nomConnecte();
      var v = nom ? visiteurParNom(nom) : null;
      if (!v) { alert("Impossible de trouver votre compte visiteur."); return; }
      var actuel = prompt("Changer mon code \u2014 étape 1/3\n\nTapez votre code actuel :");
      if (actuel == null) return;
      actuel = String(actuel).trim();
      var hashActuel = window.hacherCode ? window.hacherCode(actuel) : "";
      var codeSession = "";
      try { codeSession = localStorage.getItem(CLE_ACCES) || ""; } catch (e0) { /* ignore */ }
      var okActuel = (v.codeHash && v.codeHash === hashActuel) || (!v.codeHash && v.code === actuel) ||
        (actuel && actuel === codeSession);
      if (!okActuel) { alert("Code actuel incorrect \u2014 rien n'a été modifié."); return; }
      var nouveau = prompt("Étape 2/3\n\nNouveau code (6 caractères minimum) :");
      if (nouveau == null) return;
      nouveau = String(nouveau).trim();
      if (nouveau.length < 6) { alert("Le nouveau code doit contenir au moins 6 caractères \u2014 rien n'a été modifié."); return; }
      var confirmation = prompt("Étape 3/3\n\nConfirmez le nouveau code :");
      if (confirmation == null) return;
      if (String(confirmation).trim() !== nouveau) { alert("Les deux saisies ne correspondent pas \u2014 rien n'a été modifié."); return; }
      var hash = window.hacherCode ? window.hacherCode(nouveau) : "";
      if (!hash) { alert("Impossible de chiffrer le code \u2014 rien n'a été modifié."); return; }
      // Liste locale : uniquement l'entrée du visiteur (la liste publiée
      // complète le reste). L'absorption est additive : cette entrée tiendra.
      var loc = lireJson(CLE_VISITEURS, null);
      if (!loc || loc.length === undefined) loc = [];
      var trouve = false;
      for (var i = 0; i < loc.length; i++) {
        if (loc[i] && slugVisiteur(loc[i].nom || "") === slugVisiteur(v.nom)) {
          loc[i] = { nom: loc[i].nom, codeHash: hash }; trouve = true; break;
        }
      }
      if (!trouve) loc.push({ nom: v.nom, codeHash: hash });
      ecrireJson(CLE_VISITEURS, loc);
      try { localStorage.setItem(CLE_ACCES, nouveau); } catch (e1) { /* ignore */ }
      alert("\u2705 Code modifié !\n\nVotre nouveau code fonctionne dès maintenant sur cet appareil (l'ancien ne marche plus ici).\n\nSur un autre appareil, utilisez encore votre ancien code : il reste valable tant que le responsable n'a pas mis à jour votre code sur la page MDP.");
    });
  }

  // ===== Suivi des consultations (compteur externe Abacus, sans inscription) =====

  function enregistrerConsultation() {
    var nom = nomConnecte();
    if (!nom) return; // code générique ou responsable : pas de suivi nominatif
    try {
      fetch(ABACUS_BASE + "/hit/" + ABACUS_NS + "/" + encodeURIComponent(slugVisiteur(nom)), {
        cache: "no-store"
      }).catch(function () { /* service indisponible : on ignore */ });
    } catch (e) { /* ignore */ }
  }

  function installerVerrou() {
    var verrou = document.getElementById("verrou");
    var form = document.getElementById("form-verrou");
    if (!verrou || !form) return;

    function traiterConnexion(nomSaisi, codeSaisi) {
      var v = visiteurParNom(nomSaisi);
      var hashSaisi = window.hacherCode ? window.hacherCode(codeSaisi) : "";
      if (!v && nomSaisi) {
        // Petite faute de frappe dans le nom ? Si le code personnel correspond
        // à un visiteur dont le nom est à une lettre près, on accepte.
        var parCode = visiteurDeCode(codeSaisi);
        if (parCode && aUneLettrePres(slugVisiteur(nomSaisi), slugVisiteur(parCode.nom))) v = parCode;
      }
      if (v && ((v.codeHash && v.codeHash === hashSaisi) || (!v.codeHash && v.code === codeSaisi))) {
        // Connexion nominative : nom enregistré au back office + code personnel
        try {
          localStorage.setItem(CLE_ACCES, codeSaisi);
          localStorage.setItem(CLE_NOM, v.nom || "");
        } catch (err) { /* stockage indisponible */ }
        document.body.classList.remove("verrouille");
        verrou.hidden = true;
        demarrerApplication();
        enregistrerConsultation();
        return true;
      }
      // Responsable : comparaison de l'empreinte du code saisi (avec repli sur
      // le code en clair si les données publiées ne sont pas encore à jour).
      var flagAdmin = "";
      try { flagAdmin = localStorage.getItem(CLE_ADMIN) || ""; } catch (err) { /* ignore */ }
      var adminValide = (codeAdminValeur() && hashSaisi === codeAdminValeur()) ||
        (window.AGENDA && window.AGENDA.codeAdmin && codeSaisi === window.AGENDA.codeAdmin) ||
        (flagAdmin && hashSaisi && hashSaisi === flagAdmin) ||
        (window.codeAdminCorrespond && !!window.codeAdminCorrespond(codeSaisi));
      if (adminValide && (!nomSaisi || (loginAdminValeur() && slugVisiteur(nomSaisi) === slugVisiteur(loginAdminValeur())))) {
        try {
          var refConnexion = window.codeAdminCorrespond ? window.codeAdminCorrespond(codeSaisi) : null;
          localStorage.setItem(CLE_ACCES, codeSaisi);
          localStorage.setItem(CLE_ADMIN, refConnexion || hashSaisi || codeSaisi);
          localStorage.removeItem(CLE_NOM);
        } catch (err) { /* stockage indisponible */ }
        document.body.classList.remove("verrouille");
        verrou.hidden = true;
        demarrerApplication();
        return true;
      }
      return false;
    }

    function montrerErreur(nomSaisi, codeSaisi) {
      var erreur = document.getElementById("verrou-erreur");
      var champNom = document.getElementById("nom-acces");
      var champ = document.getElementById("code-acces");
      var v = visiteurParNom(nomSaisi);
      if (erreur) {
        if (v) erreur.textContent = "Code incorrect pour ce nom. Demandez le code à l'organisateur.";
        else if (nomSaisi) {
          var suggestion = suggereNom(nomSaisi);
          erreur.textContent = suggestion
            ? "Nom inconnu. Voulez-vous dire « " + suggestion + " » ? (corrigez le nom et resaisissez votre code)"
            : "Nom inconnu ou code incorrect. Demandez à l'organisateur de créer votre accès.";
        }
        else erreur.textContent = "Code incorrect. Demandez le code à l'organisateur.";
      }
      if (champ) champ.value = "";
      if (nomSaisi && champNom) champNom.focus();
      else if (champ) champ.focus();
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var champNom = document.getElementById("nom-acces");
      var champ = document.getElementById("code-acces");
      var erreur = document.getElementById("verrou-erreur");
      if (erreur) erreur.textContent = "";
      var nomSaisi = String((champNom && champNom.value) || "").trim();
      var codeSaisi = String((champ && champ.value) || "").trim();
      if (traiterConnexion(nomSaisi, codeSaisi)) return;
      // 2e chance : recharger les données publiées à jour (cache navigateur périmé ?)
      chargerAgendaFrais()
        .then(function (frais) {
          window.AGENDA = frais;
          if (traiterConnexion(nomSaisi, codeSaisi)) return;
          montrerErreur(nomSaisi, codeSaisi);
        })
        .catch(function () {
          montrerErreur(nomSaisi, codeSaisi);
        });
    });
  }

  function installerModeAdmin() {
    var lien = document.getElementById("lien-responsable");
    if (!lien) return;
    lien.addEventListener("click", function (e) {
      e.preventDefault();
      if (adminOk()) {
        if (!confirm("Le mode responsable est déjà actif sur cet appareil.\n\nOK : le désactiver sur cet appareil.")) return;
        try { localStorage.removeItem(CLE_ADMIN); } catch (err) { /* ignore */ }
        appliquerModeAdmin();
        return;
      }
      var saisie = prompt("Espace responsable\n\nSaisissez le code responsable :");
      if (saisie == null) return;
      var hashSaisie = window.hacherCode ? window.hacherCode(saisie) : "";
      if ((codeAdminValeur() && hashSaisie === codeAdminValeur()) ||
          (window.AGENDA && window.AGENDA.codeAdmin && saisie === window.AGENDA.codeAdmin) ||
          (window.codeAdminCorrespond && !!window.codeAdminCorrespond(saisie))) {
        var refSaisie = window.codeAdminCorrespond ? window.codeAdminCorrespond(saisie) : null;
        try { localStorage.setItem(CLE_ADMIN, refSaisie || hashSaisie || saisie); } catch (err) { /* ignore */ }
        appliquerModeAdmin();
      } else {
        alert("Code responsable incorrect.");
      }
    });
  }

  function installerDeconnexion() {
    var lien = document.getElementById("lien-deconnexion");
    if (!lien) return;
    lien.addEventListener("click", function (e) {
      e.preventDefault();
      if (!confirm("Se déconnecter de cet appareil ?\n\nIl faudra ressaisir le code d'accès pour consulter le planning.")) return;
      try {
        localStorage.removeItem(CLE_ACCES);
        localStorage.removeItem(CLE_ADMIN);
        localStorage.removeItem(CLE_NOM);
      } catch (err) { /* ignore */ }
      appliquerModeAdmin();
      document.body.classList.add("verrouille");
      var verrou = document.getElementById("verrou");
      if (verrou) verrou.hidden = false;
      var champ = document.getElementById("code-acces");
      var champNom = document.getElementById("nom-acces");
      if (champ) { champ.value = ""; }
      if (champNom) { champNom.value = ""; champNom.focus(); } else if (champ) { champ.focus(); }
    });
  }

  function appliquerModeAdmin() {
    var mode = adminOk();
    if (mode) {
      initMasques();
      installerBarreAdmin();
    } else {
      var barre = document.querySelector(".barre-ajout");
      var aide = document.querySelector(".aide");
      if (barre) barre.remove();
      if (aide) aide.remove();
      masquesRuntime = ((window.AGENDA && window.AGENDA.moisMasques) || []).slice();
    }
    renderAnnee();
  }

  function demarrerApplication() {
    initMasques();
    installerSelecteurAnnee(); // visiteurs comme responsable
    // Les autres pages (tableau de bord, fiches OP…) réagissent au changement
    // d'année ; ici, on réaffiche le planning quand l'année change.
    window.anneeAfficheeChangee = function () { renderAnnee(); };
    renderAnnee();
    installerClicsPlanner();
    appliquerModeAdmin();
    majPiedPage();
  }

  function initialiser() {
    installerVerrou();
    installerChangerCode();
    installerModeAdmin();
    installerDeconnexion();
    installerBoutonMaj();
    if (!accesOk()) {
      document.body.classList.add("verrouille");
      var verrou = document.getElementById("verrou");
      if (verrou) verrou.hidden = false;
      var champ = document.getElementById("code-acces");
      if (champ) champ.focus();
      return;
    }
    demarrerApplication();
    enregistrerConsultation();
  }

  window.AgendaUI = {
    renderAnnee: renderAnnee,
    trierEvenements: trierEvenements,
    evenementsFusionnes: evenementsFusionnes,
    escapeHtml: escapeHtml,
    couleurCategorie: couleurCategorie,
    labelCategorie: labelCategorie,
    MOIS: MOIS,
    JOURS: JOURS
  };

  // ===== Déconnexion automatique après inactivité (visiteurs et responsable) =====
  // Page ouverte sans aucune activité pendant TEMPO_INACTIVITE_MS → avertissement
  // 1 minute avant, puis éjection : retour au verrou de connexion, plus aucun
  // accès actif sur l'appareil (code visiteur et mode responsable effacés).
  var TEMPO_INACTIVITE_MS = 15 * 60 * 1000; // 15 minutes sans activité
  var PREVIENT_AVANT_MS = 60 * 1000;        // avertissement 1 minute avant l'éjection

  var derniereActivite = Date.now();
  var bandeauInactif = null;

  function creerBandeauInactif() {
    if (!document.body) return;
    bandeauInactif = document.createElement("div");
    bandeauInactif.id = "bandeau-inactif";
    bandeauInactif.hidden = true;
    bandeauInactif.setAttribute("role", "alert");
    document.body.appendChild(bandeauInactif);
  }

  function montrerAvertissement(secondes) {
    if (!bandeauInactif) creerBandeauInactif();
    if (!bandeauInactif) return;
    bandeauInactif.innerHTML = "⏳ Inactivité — déconnexion automatique dans <strong>" + secondes +
      " s</strong>. Bougez la souris ou touchez l'écran pour rester connecté.";
    bandeauInactif.hidden = false;
  }

  function cacherAvertissement() {
    if (bandeauInactif) bandeauInactif.hidden = true;
  }

  function ejecterParInactivite() {
    try {
      localStorage.removeItem(CLE_ACCES);
      localStorage.removeItem(CLE_ADMIN);
      localStorage.removeItem(CLE_NOM);
    } catch (e) { /* stockage indisponible */ }
    location.reload(); // le rechargement réaffiche le verrou de connexion
  }

  function verifierInactivite() {
    if (!accesOk()) return; // page verrouillée : rien à protéger
    var inactif = Date.now() - derniereActivite;
    if (inactif >= TEMPO_INACTIVITE_MS) { ejecterParInactivite(); return; }
    if (inactif >= TEMPO_INACTIVITE_MS - PREVIENT_AVANT_MS) {
      montrerAvertissement(Math.ceil((TEMPO_INACTIVITE_MS - inactif) / 1000));
    } else {
      cacherAvertissement();
    }
  }

  function demarrerInactivite() {
    if (!accesOk()) return; // page verrouillée : rien à protéger
    // Toute interaction compte comme une activité
    ["mousemove", "mousedown", "keydown", "touchstart", "scroll", "wheel"].forEach(function (ev) {
      document.addEventListener(ev, function () { derniereActivite = Date.now(); });
    });
    if (!bandeauInactif) creerBandeauInactif();
    setInterval(verifierInactivite, 5000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialiser);
    document.addEventListener("DOMContentLoaded", demarrerInactivite);
  } else {
    initialiser();
    demarrerInactivite();
  }
})();
