(function () {
  "use strict";

  var CLE_ADMIN = "agenda-2027-admin";
  var CLE_TOKEN = "agenda-2027-token";
  var CLE_OPS = "agenda-2027-ops";
  var CLE_SOCIETES = "agenda-2027-societes";
  var CLE_AJOUTS = "agenda-2027-ajouts";
  var CLE_SUPPR = "agenda-2027-suppr";
  var CLE_ACHATS = "agenda-2027-achats";
  var CLE_CHARGES = "agenda-2027-charges";
  var CLE_VISITEURS = "agenda-2027-visiteurs";
  var CLE_DIVERS = "agenda-2027-divers";

  var COULEURS = [
    "#2563eb", "#e07a3f", "#2e7d32", "#8b5cf6", "#0ea5e9", "#f59e0b",
    "#ef4444", "#14b8a6", "#64748b", "#ec4899", "#84cc16", "#a855f7"
  ];

  function lireJson(cle, defaut) {
    try {
      var v = JSON.parse(localStorage.getItem(cle));
      return v == null ? defaut : v;
    } catch (e) { return defaut; }
  }

  function ecrireJson(cle, valeur) {
    try { localStorage.setItem(cle, JSON.stringify(valeur)); } catch (e) { /* ignore */ }
    if (window.autoPublierNotifier) { try { window.autoPublierNotifier(cle); } catch (e2) { /* ignore */ } }
  }

  // Empreinte du code responsable publiée dans data.js (le code lui-même n'est jamais publié)
  function codeAdminValeur() { return String((window.AGENDA && window.AGENDA.codeAdminHash) || "").trim(); }

  function adminOk() {
    var code = codeAdminValeur();
    try { var flag = localStorage.getItem(CLE_ADMIN) || ""; } catch (e) { return false; }
    if (code) return (window.codeAdminAutorise ? window.codeAdminAutorise(flag) : flag === code);
    // Repli : données publiées sans empreinte (publication depuis un appareil
    // non actualisé) — on fait confiance à la session déjà validée sur cet
    // appareil. Un visiteur n'a jamais ce flag, donc aucune faille.
    return !!flag;
  }

  function migrerOp(op) {
    var out = {};
    for (var k in op) out[k] = op[k];
    if (!out.client && out.societe) { out.client = out.societe; out.societe = ""; }
    return out;
  }

  function opsCourantes() {
    var loc = lireJson(CLE_OPS, null);
    var base = (loc && loc.length !== undefined) ? loc : ((window.AGENDA && window.AGENDA.ops) || []).slice();
    // les OP supprimées (pierres tombales publiées) ne sont jamais affichées
    if (window.filtrerSupprCles) base = window.filtrerSupprCles(base);
    return base.map(migrerOp);
  }

  function normaliserClient(c) {
    if (typeof c === "string") c = { nom: c };
    return {
      nom: c.nom || "", societe: c.societe || "", ville: c.ville || "",
      lieu: c.lieu || "", region: c.region || "", forfait: c.forfait || "", frais: c.frais || ""
    };
  }

  function clientsCourants() {
    var base = ((window.AGENDA && (window.AGENDA.clients || window.AGENDA.societes)) || []).map(normaliserClient);
    var loc = lireJson(CLE_SOCIETES, null);
    if (loc) {
      loc.map(normaliserClient).forEach(function (c) {
        for (var i = 0; i < base.length; i++) {
          if (base[i].nom === c.nom) { base[i] = c; return; }
        }
        base.push(c);
      });
    }
    return base;
  }

  function parserMontant(v) {
    if (v == null) return null;
    var s = String(v).replace(/[\s€]/g, "").replace(",", ".");
    if (!s) return null;
    var n = parseFloat(s);
    return isNaN(n) ? null : n;
  }

  function formaterEuro(n) {
    return n.toFixed(2).replace(".", ",") + " €";
  }

  /* Euro arrondi à l'unité supérieure, sans décimales (salaire mensuel, camemberts) */
  function formaterEuroEntier(n) {
    return Math.ceil(n) + " €";
  }

  function formaterDate(d) {
    var p = String(d || "").split("-");
    return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : (d || "");
  }

  // Trimestre avec année (ex. « T4 2026 ») : l'URSSAF étant payée en décalé,
  // le trimestre qui compte est celui de l'encaissement (date de paiement).
  function trimestreDeDate(iso) {
    var p = String(iso || "").split("-");
    var m = parseInt(p[1], 10);
    if (!m || m < 1 || m > 12 || !p[0]) return "";
    return "T" + (Math.floor((m - 1) / 3) + 1) + " " + p[0];
  }

  // Trimestre « en cours » : celui de la date du jour dans l'année de l'agenda.
  // Avant l'année → T1 ; après l'année → T4.
  // Mois « en cours » de l'agenda : avant l'année → janvier, après → décembre, sinon le mois réel
  // Année affichée : celle choisie au sélecteur ‹ 2027 › (partagée entre les
  // pages), à défaut l'année de l'agenda publiée.
  function anneeAffichee() {
    if (window.anneeAgendaLocale) return window.anneeAgendaLocale();
    return (window.AGENDA && Number(window.AGENDA.annee)) || 2027;
  }

  function moisAgendaEnCours() {
    var annee = anneeAffichee();
    var auj = new Date();
    if (auj.getFullYear() < annee) return 1;
    if (auj.getFullYear() > annee) return 12;
    return auj.getMonth() + 1;
  }

  function trimestreEnCours() {
    var maintenant = new Date();
    var annee = anneeAffichee();
    var y = maintenant.getFullYear();
    if (y < annee) return 1;
    if (y > annee) return 4;
    return Math.floor(maintenant.getMonth() / 3) + 1;
  }

  function calculsOp(op) {
    var forfait = parserMontant(op.forfait);
    if (forfait == null) return null;
    var frais = parserMontant(op.frais) || 0;
    var tva = forfait * 0.20;
    var charges = forfait * 0.256;
    return {
      totalHt: forfait + frais,
      tva: tva,
      montant: forfait + frais + tva,
      charges: charges,
      benefice: forfait - charges
    };
  }

  function regionOp(op) {
    if (op.region) return op.region;
    var fiche = null;
    clientsCourants().forEach(function (c) { if (c.nom === op.client) fiche = c; });
    if (fiche && fiche.region) return fiche.region;
    if (window.regionDeVille) {
      var r = window.regionDeVille(op.ville);
      if (r) return r;
    }
    return "Non renseignée";
  }

  function opsTriees() {
    return opsCourantes().slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return (a.dateFin || "") < (b.dateFin || "") ? -1 : 1;
    });
  }

  function escapeHtml(t) {
    return String(t == null ? "" : t)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  // CA par statut, ventilés par mois (montant facturé, TVA incluse) :
  // - Prévu   : toutes les OP, au mois de leur date (planifié)
  // - Facturé : OP dont la facture est envoyée, au mois de l'envoi
  // - Payé    : OP payées, au mois du paiement
  function caParStatut(ops) {
    // CA = forfait HT uniquement ; les frais de déplacement (remboursés) n'en font pas partie
    var prevu = [0], facture = [0], paye = [0];
    for (var i = 1; i <= 12; i++) { prevu.push(0); facture.push(0); paye.push(0); }
    ops.forEach(function (op) {
      var ca = parserMontant(op.forfait);
      if (ca == null) return;
      var mp = parseInt(String(op.date || "").slice(5, 7), 10);
      if (mp >= 1 && mp <= 12 && anneeDeSite(op.date)) prevu[mp] += ca;
      var me = moisDe(op.envoi);
      if (me && anneeDeSite(op.envoi)) facture[me] += ca;
      var my = moisDe(op.paiement);
      if (my && anneeDeSite(op.paiement)) paye[my] += ca;
    });
    return { prevu: prevu, facture: facture, paye: paye };
  }

  // Report : OP des années précédentes payées dans l'année de l'agenda (ex. facture 2026 payée en 2027)
  function reportAnneePrecedente(ops) {
    var parMois = [0], total = 0;
    for (var i = 1; i <= 12; i++) parMois.push(0);
    var annee = anneeAffichee();
    ops.forEach(function (op) {
      if (!op.paiement || !anneeDeSite(op.paiement)) return;
      var anOp = parseInt(String(op.date || "").slice(0, 4), 10) || 0;
      if (!anOp || anOp >= annee) return;
      var ca = parserMontant(op.forfait) || 0;
      var my = moisDe(op.paiement);
      if (my) parMois[my] += ca;
      total += ca;
    });
    return { parMois: parMois, total: total };
  }

  function somme12(t) { var s = 0; for (var i = 1; i <= 12; i++) s += t[i]; return s; }

  function majKpis(ops) {
    var tot = { nb: ops.length, nbCalc: 0, ca: 0, frais: 0, tva: 0, charges: 0, benef: 0, facture: 0, paye: 0, tvaMois: 0, chargesPaye: 0 };
    ops.forEach(function (op) {
      var c = calculsOp(op);
      if (!c) return;
      tot.nbCalc++;
      tot.ca += parserMontant(op.forfait);
      tot.frais += parserMontant(op.frais) || 0;
      tot.tva += c.tva;
      tot.charges += c.charges;
      tot.benef += c.benefice;
      tot.facture += c.montant;
      if (op.paiement) { tot.paye += c.montant; tot.chargesPaye += c.charges; }
      var md = parseInt(String(op.date || "").slice(5, 7), 10);
      if (md === m) tot.tvaMois += c.tva;
    });
    // Paiements en attente :
    // - forfait TTC des factures envoyées (envoi renseigné) sans date de paiement ;
    // - frais de déplacement non remboursés — ils peuvent être payés avant ou
    //   après la facture, ils suivent leur propre date « paiement des frais »
    //   leur propre date « paiement des frais » — qu'ils soient réglés avant
    //   ou après la facture.
    var attNb = 0, attNbFrais = 0, attTtc = 0, attFrais = 0;
    ops.forEach(function (op) {
      var c = calculsOp(op);
      if (!c) return;
      var frais = parserMontant(op.frais) || 0;
      if (op.envoi && !op.paiement) { attNb++; attTtc += (c.montant - frais); }
      if (frais > 0 && !op.paiementFrais) { attNbFrais++; attFrais += frais; }
    });
    var attMontant = attTtc + attFrais;
    var attSous;
    if (!attNb && !attNbFrais) attSous = "aucune facture en attente";
    else if (attNb && attNbFrais) attSous = attNb + " facture" + (attNb > 1 ? "s" : "") + " + frais non encaissés";
    else if (attNb) attSous = attNb + " facture" + (attNb > 1 ? "s" : "") + " envoyée" + (attNb > 1 ? "s" : "") + ", non encaissée" + (attNb > 1 ? "s" : "");
    else attSous = "frais de déplacement non encaissés";
    var carteAttente = ["Paiements en attente", formaterEuro(attMontant), ((attNb || attNbFrais) ? "kpi-attente" : ""), attSous];
    var items = [];
    // Salaire mensuel du mois en cours (avant/après l'année de l'agenda : 1er/dernier mois)
    // = Bénéfice du mois − Charge + invest du mois (charges annuelles ÷ 12)
    var m = moisAgendaEnCours();
    var parMois = sommesParMois(ops);
    var salaireMois = parMois[m].benef - chargesDuMois(m);
    // Salaire moyen sur l'année = (Bénéfice annuel − Charge + invest annuel) ÷ 12
    var salaireMoyen = (beneficeCol(sommesParTrimestre(ops), "annee") - chargesTotalAnnee()) / 12;
    // Rendu d'une carte
    function kpiHtml(it) {
      return '<div class="kpi' + (it[2] ? " " + it[2] : "") + '"><div class="libelle">' + escapeHtml(it[0]) + '</div>' +
        (it[1] ? '<div class="valeur">' + escapeHtml(it[1]) + '</div>' : '') +
        (it[3] ? '<div class="sous">' + escapeHtml(it[3]) + '</div>' : '') + '</div>';
    }
    // Deux carrés jumeaux : mois en cours + moyenne mensuelle sur l'année (mêmes indicateurs, même ordre)
    var bs = caParStatut(ops);
    var rep = reportAnneePrecedente(ops);
    var annee = anneeAffichee();
    var libReport = "dont report " + (annee - 1) + " : " + formaterEuro(rep.parMois[m]);
    var libReportTotal = "dont report " + (annee - 1) + " : " + formaterEuro(rep.total);
    var cartesMois = [
      ["CA Prévu", formaterEuro(bs.prevu[m])],
      ["CA Facturé", formaterEuro(bs.facture[m])],
      // Report affiché sous CA Payé quand des OP d'avant 2027 sont payées en 2027
      ["CA Payé", formaterEuro(bs.paye[m]), null, rep.parMois[m] ? libReport : null],
      ["Charges pro du mois", formaterEuro(chargesDuMois(m))],
      // Fond vert dès que le salaire mensuel atteint 2 500 € (taille normale :
      // l'indicateur « Paiements en attente » est placé juste à côté)
      ["Salaire Mensuel", formaterEuroEntier(salaireMois), (salaireMois >= 2500 ? "kpi-vert" : "")],
      carteAttente
    ];
    var cartesMoyenne = [
      ["CA Prévu", formaterEuro(somme12(bs.prevu) / 12)],
      ["CA Facturé", formaterEuro(somme12(bs.facture) / 12)],
      ["CA Payé", formaterEuro(somme12(bs.paye) / 12), null, rep.total ? libReportTotal : null],
      ["Charges pro", formaterEuro(chargesTotalAnnee() / 12)],
      ["Salaire Moyen / mois", formaterEuroEntier(salaireMoyen), (salaireMoyen >= 2500 ? "kpi-vert " : "") + "kpi-salaire"]
    ];
    function grp(cartes, legende) {
      return '<div class="kpi-groupe"><div class="kpi-legende">' + escapeHtml(legende) + '</div>' + cartes.map(kpiHtml).join("") + '</div>';
    }
    document.getElementById("kpis").innerHTML =
      grp(cartesMois, "Mois en cours : " + MOIS_COURTS[m - 1]) +
      grp(cartesMoyenne, "Moyenne " + annee) +
      items.map(kpiHtml).join("");
  }

  function donut(conteneur, groupes, uniteEuro, etiquettes) {
    var el = document.getElementById(conteneur);
    if (!el) return;
    var liste = groupes.filter(function (g) { return g.value > 0; });
    if (!liste.length) {
      el.innerHTML = '<p class="aide">Aucune donnée pour l\u2019instant — renseignez le forfait des OP.</p>';
      return;
    }
    var total = liste.reduce(function (s, g) { return s + g.value; }, 0);
    var rayon = 70, cx = 100, cy = 100, epaisseur = 36, vue = "0 0 200 200";
    if (etiquettes) { rayon = 70; cx = 200; cy = 120; epaisseur = 40; vue = "0 0 400 240"; }
    var circonference = 2 * Math.PI * rayon;
    var cumul = 0;
    var milieux = [];
    var arcs = liste.map(function (g, i) {
      var part = g.value / total;
      var longueur = part * circonference;
      milieux.push((cumul + longueur / 2) / circonference * 360); // angle depuis le haut, sens horaire
      var arc = '<circle r="' + rayon + '" cx="' + cx + '" cy="' + cy + '" fill="none"' +
        ' stroke="' + COULEURS[i % COULEURS.length] + '" stroke-width="' + epaisseur + '"' +
        ' stroke-dasharray="' + longueur + ' ' + (circonference - longueur) + '"' +
        ' stroke-dashoffset="' + (-cumul) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')"></circle>';
      cumul += longueur;
      return arc;
    }).join("");
    var cotes = "";
    if (etiquettes) {
      // Étiquettes espacées : à gauche et à droite, on écarte verticalement les
      // libellés trop proches (26 px minimum) pour qu'ils ne se chevauchent plus
      var ECAUX = 26, Y_MIN = 18, Y_MAX = 222;
      var pos = liste.map(function (g, i) {
        var rad = (milieux[i] - 90) * Math.PI / 180;
        var co = Math.cos(rad), si = Math.sin(rad);
        return { g: g, co: co, si: si,
          x1: cx + (rayon + epaisseur / 2) * co, y1: cy + (rayon + epaisseur / 2) * si,
          xCoude: cx + (co >= 0 ? 1 : -1) * (rayon + epaisseur / 2 + 9),
          y: cy + si * (rayon + epaisseur / 2 + 16) };
      });
      [true, false].forEach(function (aDroite) {
        var groupe = pos.filter(function (p) { return (p.co >= 0) === aDroite; });
        groupe.sort(function (a, b) { return a.y - b.y; });
        var k;
        for (k = 1; k < groupe.length; k++) {
          if (groupe[k].y < groupe[k - 1].y + ECAUX) groupe[k].y = groupe[k - 1].y + ECAUX;
        }
        for (k = groupe.length - 1; k >= 0; k--) {
          var maxY = Y_MAX - (groupe.length - 1 - k) * ECAUX;
          if (groupe[k].y > maxY) groupe[k].y = maxY;
          if (k < groupe.length - 1 && groupe[k].y > groupe[k + 1].y - ECAUX) groupe[k].y = groupe[k + 1].y - ECAUX;
          if (groupe[k].y < Y_MIN) groupe[k].y = Y_MIN;
        }
      });
      cotes = pos.map(function (p) {
        var pourcent = Math.round((p.g.value / total) * 100);
        var anchor = p.co >= 0 ? "start" : "end";
        var xTexte = p.xCoude + (p.co >= 0 ? 4 : -4);
        return '<polyline points="' + p.x1.toFixed(1) + ',' + p.y1.toFixed(1) + ' ' + p.xCoude.toFixed(1) + ',' + p.y.toFixed(1) + ' ' + xTexte.toFixed(1) + ',' + p.y.toFixed(1) + '" fill="none" stroke="#94a3b8" stroke-width="1"></polyline>' +
          '<text x="' + (xTexte + (p.co >= 0 ? 1 : -1)).toFixed(1) + '" y="' + (p.y - 5).toFixed(1) + '" text-anchor="' + anchor + '" font-size="11.5" font-weight="700" fill="#0f172a">' + escapeHtml(p.g.label) + '</text>' +
          '<text x="' + (xTexte + (p.co >= 0 ? 1 : -1)).toFixed(1) + '" y="' + (p.y + 7).toFixed(1) + '" text-anchor="' + anchor + '" font-size="10.5" font-weight="600" fill="#334155">' + pourcent + ' %</text>';
      }).join("");
    }
    var legende = '<ul class="legende">' + liste.map(function (g, i) {
      var pourcent = Math.round((g.value / total) * 100);
      var valeur = uniteEuro ? formaterEuroEntier(g.value) : String(g.value);
      var sup = (g.nb != null) ? ' · ' + g.nb + ' OP · ' + formaterEuroEntier(g.parOp) + '/OP' : '';
      return '<li><span class="pastille" style="background:' + COULEURS[i % COULEURS.length] + '"></span>' +
        '<span class="nom">' + escapeHtml(g.label) + '</span>' +
        '<span class="val">' + escapeHtml(valeur + sup) + ' · ' + pourcent + ' %</span></li>';
    }).join("") + '</ul>';
    if (etiquettes) {
      el.innerHTML = '<svg viewBox="' + vue + '" role="img" style="width:100%;max-width:460px;">' + arcs + cotes + '</svg>';
    } else {
      el.innerHTML = '<svg viewBox="0 0 200 200" role="img">' + arcs + '</svg>' + legende;
    }
  }

  function majDonuts(ops) {
    // Vision de l'année 2027 uniquement : les OP d'autres années (ex. 2026) sont exclues
    var ops = ops.filter(function (op) { return anneeDeSite(op.date); });
    var parClient = {};
    var parRegion = {};
    ops.forEach(function (op) {
      var c = calculsOp(op);
      if (!c) return;
      var client = op.client || "Sans client";
      parClient[client] = (parClient[client] || 0) + c.benefice;
      var region = regionOp(op);
      parRegion[region] = (parRegion[region] || 0) + c.benefice;
    });
    // Clients et régions : bénéfice, indications à côté des tranches
    donut("donut-clients", Object.keys(parClient).map(function (k) {
      return { label: k, value: parClient[k] };
    }), true, true);
    donut("donut-regions", Object.keys(parRegion).map(function (k) {
      return { label: k, value: parRegion[k] };
    }), true, true);
  }

  // ===== Synthèse par trimestre + vue mensuelle =====
  // Seules les OP PAYÉES sont comptées, au mois/trimestre de leur date de
  // paiement (aucun remplacement par la date d'OP).
  // Exception : le « Montant facturé » / « Facture » est compté au mois /
  // trimestre de la DATE D'ENVOI de la facture (OP payées comme envoyées).

  function moisDe(iso) {
    return parseInt(String(iso || "").slice(5, 7), 10) || 0;
  }

  // True si la date ISO appartient à l'année du site (2027) — évite qu'une OP de 2026
  // payée fin décembre 2026 soit comptée dans le mois de décembre 2027
  function anneeDeSite(iso) {
    var a = parseInt(String(iso || "").slice(0, 4), 10) || 0;
    return a === anneeAffichee();
  }

  function sommesParTrimestre(ops) {
    function vide() { return { nb: 0, facture: 0, frais: 0, tva: 0, ca: 0, charges: 0, benef: 0 }; }
    var t = { 1: vide(), 2: vide(), 3: vide(), 4: vide() };
    ops.forEach(function (op) {
      var c = calculsOp(op);
      if (!c) return;
      // « Facture » : toute OP dont la facture a été envoyée, au trimestre de l'envoi
      var me = moisDe(op.envoi);
      if (me && anneeDeSite(op.envoi)) t[Math.floor((me - 1) / 3) + 1].facture += c.montant;
      var m = moisDe(op.paiement);
      if (!m || !anneeDeSite(op.paiement)) return; // OP non payée ou payée hors 2027 : pas comptée
      var L = t[Math.floor((m - 1) / 3) + 1];
      L.nb++;
      L.ca += parserMontant(op.forfait);
      L.frais += parserMontant(op.frais) || 0;
      L.tva += c.tva;
      L.charges += c.charges;
      L.benef += c.benefice;
    });
    return t;
  }

  // ===== Vue mensuelle (OP payées, par date de paiement) =====

  var MOIS_COURTS = ["Janv", "Févr", "Mars", "Avril", "Mai", "Juin", "Juil", "Août", "Sept", "Oct", "Nov", "Déc"];

  function sommesParMois(ops) {
    function vide() { return { nb: 0, facture: 0, paye: 0, ca: 0, frais: 0, tva: 0, charges: 0, benef: 0 }; }
    var t = [];
    for (var i = 1; i <= 12; i++) t[i] = vide();
    ops.forEach(function (op) {
      var c = calculsOp(op);
      if (!c) return;
      // « Montant facturé » : toute OP dont la facture a été envoyée, au mois de l'envoi
      var me = moisDe(op.envoi);
      if (me && anneeDeSite(op.envoi)) t[me].facture += c.montant;
      var m = moisDe(op.paiement);
      if (!m || !anneeDeSite(op.paiement)) return; // OP non payée ou payée hors 2027 : pas comptée
      var L = t[m];
      L.nb++;
      L.ca += parserMontant(op.forfait);
      L.frais += parserMontant(op.frais) || 0;
      L.tva += c.tva;
      L.charges += c.charges;
      L.benef += c.benefice;
      L.paye += c.montant;
    });
    return t;
  }

  function majMensuel(ops) {
    var corps = document.getElementById("tbody-mensuel");
    var tetes = document.getElementById("thead-mensuel");
    if (!corps || !tetes) return;
    var t = sommesParMois(ops);
    var moisActuel = anneeAffichee() === (new Date()).getFullYear() ? (new Date()).getMonth() + 1 : 0;
    // En-tête : 12 mois + Total, le mois en cours est surligné
    tetes.innerHTML = '<tr><th></th>' + MOIS_COURTS.map(function (nom, i) {
      return '<th' + (i + 1 === moisActuel ? ' class="mois-courant"' : '') + '>' + nom + '</th>';
    }).join("") + '<th>Total</th></tr>';
    function ligne(label, key, forte) {
      var total = 0;
      var cellules = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (m) {
        total += t[m][key];
        var txt = key === "nb"
          ? (t[m].nb ? String(t[m].nb) : "")
          : (t[m][key] ? formaterEuro(t[m][key]) : "—");
        return '<td' + (m === moisActuel ? ' class="mois-courant"' : '') + '>' + txt + '</td>';
      }).join("");
      var totalTxt = key === "nb" ? String(total) : formaterEuro(total);
      return '<tr><td>' + (forte ? '<strong>' + label + '</strong>' : label) + '</td>' + cellules +
        '<td><strong>' + totalTxt + '</strong></td></tr>';
    }
    var totalOps = 0;
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].forEach(function (m) { totalOps += t[m].nb; });
    if (!totalOps) {
      corps.innerHTML = '<tr><td colspan="14" class="vide">Aucune OP avec forfait renseigné.</td></tr>';
      return;
    }
    // Ligne spéciale : charges pro réelles du mois (achats datés + charges pro)
    function ligneChargesPro() {
      var cellules = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (m) {
        var v = chargesDuMois(m);
        return '<td' + (m === moisActuel ? ' class="mois-courant"' : '') + '>' + (v ? formaterEuro(v) : "—") + '</td>';
      }).join("");
      return '<tr><td>Charges pro</td>' + cellules +
        '<td><strong>' + formaterEuro(chargesTotalAnnee()) + '</strong></td></tr>';
    }
    // Bénéfice net : bénéfice des OP du mois − charges pro du mois
    function ligneBeneficeNet() {
      var total = 0;
      var cellules = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (m) {
        var v = t[m].benef - chargesDuMois(m);
        total += v;
        return '<td' + (m === moisActuel ? ' class="mois-courant"' : '') + '>' + (v ? formaterEuro(v) : "—") + '</td>';
      }).join("");
      return '<tr><td><strong>Bénéfice net</strong></td>' + cellules +
        '<td><strong>' + formaterEuro(total) + '</strong></td></tr>';
    }
    corps.innerHTML =
      ligne("Nb OP", "nb") +
      ligne("Montant facturé", "facture") +
      ligne("Encaissé (payé)", "paye") +
      ligne("CA (forfaits)", "ca") +
      ligne("Frais de déplacement", "frais") +
      ligne("TVA collectée 20 %", "tva") +
      ligne("Charges sociales (25,6 %)", "charges") +
      ligneChargesPro() +
      ligneBeneficeNet();
  }

  // ===== Suivi des frais de déplacement facturés =====
  // - Prévus    : frais des OP de 2027, au mois de la date d'OP
  // - Facturés  : frais envoyés avec la facture, au mois de l'ENVOI de la facture
  // - Payés     : au mois de la date « Paiement des frais » de l'OP
  //               (les frais sont payés indépendamment de la facture :
  //               avant ou après — leur propre date fait foi)

  function fraisParMois(ops) {
    function vide() { return { prevu: 0, facture: 0, paye: 0 }; }
    var t = [];
    for (var i = 1; i <= 12; i++) t[i] = vide();
    ops.forEach(function (op) {
      var frais = parserMontant(op.frais) || 0;
      if (!frais) return; // OP sans frais de déplacement : rien à suivre
      var mp = moisDe(op.date);
      if (mp && anneeDeSite(op.date)) t[mp].prevu += frais;
      var me = moisDe(op.envoi);
      if (me && anneeDeSite(op.envoi)) t[me].facture += frais;
      var mf = moisDe(op.paiementFrais);
      if (mf && anneeDeSite(op.paiementFrais)) t[mf].paye += frais;
    });
    return t;
  }

  function majFrais(ops) {
    var corps = document.getElementById("tbody-frais");
    var tetes = document.getElementById("thead-frais");
    if (!corps || !tetes) return;
    var t = fraisParMois(ops);
    var moisActuel = anneeAffichee() === (new Date()).getFullYear() ? (new Date()).getMonth() + 1 : 0;
    tetes.innerHTML = '<tr><th></th>' + MOIS_COURTS.map(function (nom, i) {
      return '<th' + (i + 1 === moisActuel ? ' class="mois-courant"' : '') + '>' + nom + '</th>';
    }).join("") + '<th>Total</th></tr>';
    var quelqueChose = false;
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].forEach(function (m) {
      if (t[m].prevu || t[m].facture || t[m].paye) quelqueChose = true;
    });
    if (!quelqueChose) {
      corps.innerHTML = '<tr><td colspan="14" class="vide">Aucun frais de déplacement renseigné pour 2027.</td></tr>';
      return;
    }
    function ligne(label, key) {
      var total = 0;
      var cellules = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (m) {
        total += t[m][key];
        return '<td' + (m === moisActuel ? ' class="mois-courant"' : '') + '>' +
          (t[m][key] ? formaterEuro(t[m][key]) : "\u2014") + '</td>';
      }).join("");
      return '<tr><td>' + label + '</td>' + cellules +
        '<td><strong>' + formaterEuro(total) + '</strong></td></tr>';
    }
    corps.innerHTML =
      ligne("Frais prévus", "prevu") +
      ligne("Frais facturés (envoi facture)", "facture") +
      ligne("Frais payés", "paye");
  }

  // ===== Charges pro (page Charges) : total à l'année et par mois =====

  function achatsHTTotal() {
    var loc = lireJson(CLE_ACHATS, null);
    var achats = (loc && loc.length !== undefined) ? loc : ((window.AGENDA && window.AGENDA.achats) || []);
    var total = 0;
    achats.forEach(function (a) { total += parserMontant(a.ht) || 0; });
    return total;
  }

  // TVA déductible : somme de la TVA de la page Achats
  function achatsTvaDuMois(m) {
    var loc = lireJson(CLE_ACHATS, null);
    var achats = (loc && loc.length !== undefined) ? loc : ((window.AGENDA && window.AGENDA.achats) || []);
    var total = 0;
    achats.forEach(function (a) {
      var ma = parseInt(String(a.date || "").slice(5, 7), 10);
      if (ma === m) total += parserMontant(a.tva) || 0;
    });
    return total;
  }

  function achatsTvaTotal() {
    var loc = lireJson(CLE_ACHATS, null);
    var achats = (loc && loc.length !== undefined) ? loc : ((window.AGENDA && window.AGENDA.achats) || []);
    var total = 0;
    achats.forEach(function (a) { if (anneeDeSite(a.date)) total += parserMontant(a.tva) || 0; }); // achats de 2027 uniquement
    return total;
  }

  function chargesTotalAnnee() {
    var loc = lireJson(CLE_CHARGES, null);
    var charges = (loc && loc.length !== undefined) ? loc : ((window.AGENDA && window.AGENDA.charges) || []);
    var total = achatsHTTotal();
    charges.forEach(function (c) {
      total += (parserMontant(c.prix) || 0) * (c.recurrence === "Mois" ? 12 : 1);
    });
    return total;
  }

  function chargesParMois() {
    return chargesTotalAnnee() / 12;
  }

  // ===== Charges réelles d'un mois donné (pour le salaire mensuel) =====

  var MOIS_NOMS_NUM = {
    janvier: 1, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6,
    juillet: 7, aout: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12
  };

  function achatsListe() {
    var loc = lireJson(CLE_ACHATS, null);
    return (loc && loc.length !== undefined) ? loc : ((window.AGENDA && window.AGENDA.achats) || []);
  }

  function moisDeRecurrence(nom) {
    var n = String(nom || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return MOIS_NOMS_NUM[n] || 0;
  }

  // Charges du mois m :
  //  - achats HT et frais de déplacement dont la DATE tombe sur ce mois
  //  - charges pro mensuelles (récurrence « Mois »)
  //  - charges pro ponctuelles dont la récurrence est ce mois (ex. « Décembre »)
  //  - charges « Année » (ponctuelles sans mois) réparties sur 12 (prix ÷ 12 par mois)
  // Année d'une date ISO (0 si absente)
  function anneeDe(iso) {
    return parseInt(String(iso || "").slice(0, 4), 10) || 0;
  }

  // an optionnel : filtre les achats sur cette année (défaut = année affichée).
  // Seuls les achats DATÉS entrent dans un mois précis.
  function chargesDuMois(m, an) {
    var anF = (an != null) ? an : anneeAffichee();
    var total = 0;
    achatsListe().forEach(function (a) {
      var am = parseInt(String(a.date || "").slice(5, 7), 10);
      if (am !== m) return;
      if (anF != null && anneeDe(a.date) && anneeDe(a.date) !== anF) return;
      total += parserMontant(a.ht) || 0;
    });
    var loc = lireJson(CLE_CHARGES, null);
    var charges = (loc && loc.length !== undefined) ? loc : ((window.AGENDA && window.AGENDA.charges) || []);
    charges.forEach(function (c) {
      var p = parserMontant(c.prix) || 0;
      if (c.recurrence === "Mois") total += p;
      else if (c.recurrence === "Année") total += p / 12;
      else if (moisDeRecurrence(c.recurrence) === m) total += p;
    });
    return total;
  }

  function diversCourants() {
    var loc = lireJson(CLE_DIVERS, null);
    if (loc) return loc;
    var base = (window.AGENDA && window.AGENDA.suivi) || {};
    return { rev: base.rev || {}, inv: base.inv || {}, sal: base.sal || {}, tvaHist: base.tvaHist || {}, paiements: base.paiements || {} };
  }

  function valeurCol(obj, col) {
    var n = parserMontant(obj ? obj[col] : null);
    return n == null ? null : n;
  }

  function beneficeCol(t, col) {
    if (col === "annee") return t[1].benef + t[2].benef + t[3].benef + t[4].benef;
    return t[Number(col.charAt(1))].benef;
  }

  // ===== Historique TVA (bloc année en cours + historique 2024 → 2027) =====

  // Colonnes affichées : l'année choisie + les 3 précédentes (suit le sélecteur d'année)
  function tvaHistAnnees() {
    var a = Number(anneeAffichee());
    return [String(a - 3), String(a - 2), String(a - 1), String(a)];
  }

  var TVA_HIST_CHAMPS = [
    ["collecte", "Collecté"],
    ["decl", "Déclaration N-1"],
    ["rattrapage", "Rattrapage Mai"],
    ["juillet", "Échéance Juillet"],
    ["decembre", "Échéance Décembre"]
  ];
  // Chiffres repris de l'Excel (modifiables directement sur la page)
  var TVA_HIST_DEFAUT = {
    "2024": { collecte: 7955.79, decl: 9032.64, rattrapage: 1032.64, juillet: 4500, decembre: 3500 },
    "2025": { collecte: 7499, decl: 7955.79, rattrapage: -44.21, juillet: 3500, decembre: 4000 },
    "2026": { collecte: 8507.81, decl: 7499, rattrapage: -1, juillet: 4500, decembre: 3800 },
    "2027": { decl: 8507.81 }
  };

  function tvaAnnee(ops) {
    var encaisse = 0;
    ops.forEach(function (op) {
      var c = calculsOp(op);
      // TVA encaissée = OP réellement PAYÉES en 2027 (à la date de paiement) ;
      // une OP simplement datée 2027 mais non payée n'est pas encore encaissée
      if (c && op.paiement && anneeDeSite(op.paiement)) encaisse += c.tva;
    });
    var deductible = achatsTvaTotal();
    return { encaisse: encaisse, deductible: deductible, diff: encaisse - deductible };
  }

  function tvaHistCourants() {
    var d = diversCourants();
    if (!d.tvaHist) d.tvaHist = {};
    return d.tvaHist;
  }

  function majTvaBloc(ops) {
    var corps = document.getElementById("tbody-tva-bloc");
    if (!corps) return;
    var t = tvaAnnee(ops);
    corps.innerHTML =
      '<tr><td>TVA Déductible (achats)</td><td>' + formaterEuro(t.deductible) + '</td></tr>' +
      '<tr><td>TVA Encaissée (OP payées)</td><td>' + formaterEuro(t.encaisse) + '</td></tr>' +
      '<tr class="ligne-auto"><td><strong>Différence (TVA à payer)</strong></td><td><strong data-tva-diff>' + formaterEuro(t.diff) + '</strong></td></tr>';
  }

  function valeurTva(hist, an, champ) {
    if (hist[an] && hist[an][champ] != null) return hist[an][champ];
    var def = TVA_HIST_DEFAUT[an] || {};
    return def[champ] != null ? def[champ] : null;
  }

  // Reste à payer en Décembre = Collecté de l'année − Échéance Juillet (juillet inconnu → null)
  function tvaResteDecembre(hist, diff, an) {
    var juillet = valeurTva(hist, an, "juillet");
    if (juillet == null) return null;
    return diff - juillet;
  }

  // Proposition d'échéance : 60 % (Juillet) et 40 % (Décembre) de la TVA due de
  // l'année précédente (la déclaration N-1, ex. 8 507,81 € pour 2027)
  function tvaPropositionEcheance(hist, an, champ) {
    var base = valeurTva(hist, an, "decl");
    if (base == null) return null;
    return Math.round(base * (champ === "juillet" ? 0.6 : 0.4) * 100) / 100;
  }

  // Rattrapage Mai an = Déclaration N-1 an − Échéance Juillet (an−1) − Échéance Décembre (an−1)
  // (déclaration de l'année encore inconnue → null, affiché « — »)
  function tvaRattrapageAnnee(hist, an) {
    var decl = valeurTva(hist, an, "decl");
    if (decl == null) return null;
    var jPrec = valeurTva(hist, String(Number(an) - 1), "juillet") || 0;
    var dPrec = valeurTva(hist, String(Number(an) - 1), "decembre") || 0;
    return decl - jPrec - dPrec;
  }

  function majTvaHistorique(ops) {
    var corps = document.getElementById("tbody-tva");
    if (!corps) return;
    var hist = tvaHistCourants();
    var diff = tvaAnnee(ops).diff;
    var anCour = String(anneeAffichee());
    var annees = tvaHistAnnees();
    // En-tête : les années suivent le sélecteur (l'HTML statique n'est qu'un repli)
    var tete = document.getElementById("tr-entete-tva");
    if (tete) tete.innerHTML = "<th></th>" + annees.map(function (an) { return "<th>" + an + "</th>"; }).join("");
    corps.innerHTML = TVA_HIST_CHAMPS.map(function (paire) {
      var champ = paire[0], libelle = paire[1];
      var cellules = annees.map(function (an) {
        if (an === anCour && champ === "collecte") {
          // Collecté de l'année en cours = TVA à payer calculée automatiquement
          return '<td class="ligne-auto"><strong data-tva-collecte>' + formaterEuro(diff) + '</strong></td>';
        }
        if (an === anCour && (champ === "juillet" || champ === "decembre")) {
          // Échéances Juillet et Décembre de l'année en cours : deux cases libres.
          // Décembre sans saisie = reste à payer (Collecté − Juillet) ;
          // proposition en filigrane : 60 % (juillet) / 40 % (décembre) de la TVA N−1.
          var manuel = (hist[an] && hist[an][champ] != null) ? hist[an][champ] : null;
          var valeur = manuel;
          if (valeur == null && champ === "decembre") valeur = tvaResteDecembre(hist, diff, an);
          var prop = tvaPropositionEcheance(hist, an, champ);
          var titre = prop == null ? "" : ' title="Proposition : ' + (champ === "juillet" ? "60" : "40") + ' % de la TVA ' + (Number(an) - 1) + '"';
          return '<td><input type="text" class="cellule-edit" data-annee="' + an + '" data-champ="' + champ + '"' +
            ' inputmode="decimal" maxlength="14" value="' + (valeur == null ? "" : valeur) + '"' +
            ' placeholder="' + (prop == null ? "—" : "≈ " + String(prop).replace(".", ",")) + '"' + titre + '></td>';
        }
        if (an === anCour && champ === "rattrapage") {
          var rat = tvaRattrapageAnnee(hist, an);
          return '<td class="ligne-auto"><strong data-tva-rattrapage>' + (rat == null ? "—" : formaterEuro(rat)) + '</strong></td>';
        }
        if (an === anCour && champ === "decl") {
          // Déclaration N-1 de l'année en cours (ex. déclaration 2026 pour 2027) :
          // case libre modifiable, pré-remplie avec la valeur estimî (collecté N-1).
          // Sert au Rattrapage Mai et aux propositions d'échéances Juillet/Décembre.
          var defD = TVA_HIST_DEFAUT[an] || {};
          var defautD = defD.decl != null ? defD.decl : null;
          var manuelD = (hist[an] && hist[an].decl != null) ? hist[an].decl : null;
          var valD = manuelD != null ? manuelD : defautD;
          return '<td><input type="text" class="cellule-edit" data-annee="' + an + '" data-champ="decl"' +
            ' inputmode="decimal" maxlength="14" value="' + (valD == null ? "" : valD) + '"' +
            ' placeholder="' + (defautD == null ? "—" : "≈ " + String(defautD).replace(".", ",")) + '"' +
            (defautD == null ? "" : ' title="Déclaration ' + (Number(an) - 1) + ' — modifiable"') + '></td>';
        }
        var def = TVA_HIST_DEFAUT[an] || {};
        var val = (hist[an] && hist[an][champ] != null) ? hist[an][champ] : (def[champ] != null ? def[champ] : null);
        // Valeurs figées pour les années passées
        return '<td>' + (val == null ? "—" : formaterEuro(val)) + '</td>';
      }).join("");
      return '<tr><td>' + libelle + '</td>' + cellules + '</tr>';
    }).join("");
  }

  function installerTvaHistorique() {
    var corps = document.getElementById("tbody-tva");
    if (!corps) return;
    corps.addEventListener("input", function (e) {
      var inp = e.target.closest ? e.target.closest("input.cellule-edit") : null;
      if (!inp) return;
      var an = inp.getAttribute("data-annee");
      var champ = inp.getAttribute("data-champ");
      if (!an || !champ) return;
      var d = diversCourants();
      d.tvaHist = d.tvaHist || {};
      d.tvaHist[an] = d.tvaHist[an] || {};
      var n = parserMontant(inp.value);
      if (n == null) delete d.tvaHist[an][champ]; else d.tvaHist[an][champ] = n;
      // Juillet saisi → Décembre recalculé : reste à payer = Collecté de l'année − Juillet
      if (champ === "juillet") {
        var reste = tvaResteDecembre(d.tvaHist, tvaAnnee(opsTriees()).diff, an);
        if (reste == null) delete d.tvaHist[an].decembre; else d.tvaHist[an].decembre = reste;
        var inpDec = corps.querySelector('input.cellule-edit[data-annee="' + an + '"][data-champ="decembre"]');
        if (inpDec && inpDec !== inp) inpDec.value = reste == null ? "" : String(reste).replace(".", ",");
      }
      ecrireJson(CLE_DIVERS, d);
      // Recalcul des cellules automatiques de l'année affichée sans re-render (le focus de saisie est conservé)
      var hist2 = tvaHistCourants();
      var diff2 = tvaAnnee(opsTriees()).diff;
      var anCour2 = String(anneeAffichee());
      var celCol = corps.querySelector("[data-tva-collecte]");
      if (celCol) celCol.textContent = formaterEuro(diff2);
      var celRat = corps.querySelector("[data-tva-rattrapage]");
      if (celRat) {
        var rat2 = tvaRattrapageAnnee(hist2, anCour2);
        celRat.textContent = rat2 == null ? "—" : formaterEuro(rat2);
      }
    });
  }

  // ===== Salaire cumulé : 2027 automatique + historiques 2025 / 2026 saisis =====

  var PAIEMENTS_ANNEES = ["2025", "2026"];

  function paiementsHistCourants() {
    var d = diversCourants();
    d.paiements = d.paiements || {};
    PAIEMENTS_ANNEES.forEach(function (an) {
      var arr = d.paiements[an];
      if (!arr || !arr.length) {
        var vide = [];
        for (var i = 0; i < 12; i++) vide.push(null);
        d.paiements[an] = vide;
      } else {
        // complète à 12 mois SANS effacer les valeurs déjà saisies
        while (arr.length < 12) arr.push(null);
      }
    });
    return d.paiements;
  }

  function cumulDepuisMensuel(mois) {
    var out = [], s = 0;
    for (var i = 0; i < 12; i++) { s += parserMontant(mois[i]) || 0; out.push(s); }
    return out;
  }

  // Salaire d'une année donnée, mois par mois :
  // bénéfice des OP payées ce mois-ci (de l'année an) − charges pro du mois de cette année
  function salaireAnnee(ops, an) {
    var benef = [];
    for (var i = 0; i < 12; i++) benef.push(0);
    ops.forEach(function (op) {
      var c = calculsOp(op);
      if (!c) return;
      var m = moisDe(op.paiement);
      if (m && anneeDe(op.paiement) === an) benef[m - 1] += c.benefice;
    });
    var out = [];
    for (var i = 0; i < 12; i++) out.push(benef[i] - chargesDuMois(i + 1, an));
    return out;
  }

  // Compatibilité : salaire de l'année affichée
  function salaire2027(ops) {
    return salaireAnnee(ops, anneeAffichee());
  }

  function courbePaiements(el, series) {
    if (!el) return;
    var maxV = 0, minV = 0;
    series.forEach(function (s) { s.vals.forEach(function (v) {
      if (v == null) return;
      if (v > maxV) maxV = v;
      if (v < minV) minV = v;
    }); });
    if (!maxV && !minV) {
      el.innerHTML = '<p class="aide">Aucun salaire pour l\u2019instant — renseignez les dates de paiement des OP.</p>';
      return;
    }
    maxV = maxV * 1.08;
    if (minV < 0) minV = minV * 1.08;
    var plage = maxV - minV;
    var L = 60, R = 584, T = 16, B = 300; // zone d'étiquettes à gauche (jusqu'à L-8), tracé recentré dans le viewBox 640
    function x(i) { return L + 16 + (R - L - 32) * (i / 11); }
    function y(v) { return B - (B - T) * ((v - minV) / plage); }
    // Échelle « ronde » : gradulations à des valeurs rondes et régulièrement espacées
    function jolieEtape(p) {
      if (p <= 0) return 1000;
      var cible = p / 5;
      var puiss = Math.pow(10, Math.floor(Math.log(cible) / Math.LN10));
      var m = cible / puiss;
      var mult = m >= 5 ? 10 : (m >= 2 ? 5 : 2);
      return mult * puiss;
    }
    var etape = jolieEtape(plage);
    function libelle(v) {
      return etape >= 1000 ? Math.round(v / 1000) + " k€" : (v / 1000).toFixed(1).replace(".", ",") + " k€";
    }
    var grille = "";
    var debut = Math.ceil(minV / etape), fin = Math.floor(maxV / etape);
    for (var g = debut; g <= fin; g++) {
      var vv = g * etape;
      if (vv === 0) continue; // zéro tracé à part
      var yy = y(vv).toFixed(1);
      grille += '<line x1="' + L + '" y1="' + yy + '" x2="' + R + '" y2="' + yy + '" stroke="#e2e8f0"></line>' +
        '<text x="' + (L - 8) + '" y="' + (Number(yy) + 4) + '" text-anchor="end" font-size="12.5" fill="#64748b">' + libelle(vv) + '</text>';
    }
    // Ligne zéro toujours visible avec son étiquette « 0 »
    var yz = y(0);
    grille += '<line x1="' + L + '" y1="' + yz.toFixed(1) + '" x2="' + R + '" y2="' + yz.toFixed(1) + '" stroke="#94a3b8" stroke-width="1.4"></line>' +
      '<text x="' + (L - 8) + '" y="' + (yz + 4).toFixed(1) + '" text-anchor="end" font-size="12.5" font-weight="bold" fill="#334155">0</text>';
    var moisTxt = MOIS_COURTS.map(function (nom, i) {
      return '<text x="' + x(i).toFixed(1) + '" y="' + (B + 20) + '" text-anchor="middle" font-size="11" fill="#64748b">' + nom + '</text>';
    }).join("");
    function moyenneSerie(vals) {
      var sum = 0, cnt = 0;
      vals.forEach(function (v) { if (v != null) { sum += v; cnt++; } });
      return cnt ? sum / cnt : null;
    }
    // Barres des années en comparaison : côte à côte (pas superposées)
    var seriesBarres = series.filter(function (s) { return s.barres; });
    var idxBarres = 0;
    var lignes = series.map(function (s) {
      if (s.barres) {
        // Histogramme : une barre par mois, depuis la ligne zéro ; décalée
        // à gauche/droite quand plusieurs années sont en barres
        var y0 = y(0), bwTotal = (R - L - 32) / 11 * 0.55;
        var bw = seriesBarres.length > 1 ? bwTotal / seriesBarres.length : bwTotal;
        var decal = seriesBarres.length > 1 ? (idxBarres - (seriesBarres.length - 1) / 2) * bw : 0;
        idxBarres++;
        var dessin = s.vals.map(function (v, i) {
          if (v == null) return "";
          var yv = y(v);
          var top = Math.min(y0, yv), h = Math.abs(yv - y0);
          if (h < 1) h = 1;
          return '<rect x="' + (x(i) + decal - bw / 2).toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" fill="' + s.couleur + '" opacity="0.75" rx="2"></rect>';
        }).join("");
        // Ligne pointillée de la moyenne de l'année (sauf si masquée)
        var moy = moyenneSerie(s.vals);
        if (moy != null && !s.sansMoyenne) {
          dessin += '<line x1="' + L + '" y1="' + y(moy).toFixed(1) + '" x2="' + R + '" y2="' + y(moy).toFixed(1) + '" stroke="' + s.couleur + '" stroke-width="2" stroke-dasharray="6 5"></line>';
        }
        return dessin;
      }
      var pts = s.vals.map(function (v, i) { return x(i).toFixed(1) + "," + y(v).toFixed(1); }).join(" ");
      return '<polyline points="' + pts + '" fill="none" stroke="' + s.couleur + '" stroke-width="2.8" stroke-linejoin="round"></polyline>';
    }).join("");
    var legende = '<div class="legende-courbes">' + series.map(function (s) {
      var sup = "";
      if (s.barres && !s.sansMoyenne) {
        var moy = moyenneSerie(s.vals);
        if (moy != null) sup = " (moy. " + formaterEuroEntier(moy) + ")";
      }
      return '<span><span class="trait" style="background:' + s.couleur + '"></span>' + s.nom + sup + '</span>';
    }).join("") + '</div>';
    el.innerHTML = legende + '<svg viewBox="0 0 640 340" role="img">' + grille + moisTxt + lignes + '</svg>';
  }

  function majPaiements(ops) {
    var el = document.getElementById("courbe-paiements");
    if (!el) return;
    var hist = paiementsHistCourants();
    var A = Number(anneeAffichee());
    // Courbe de l'année affichée + 2 années précédentes en barres.
    // Pour une année passée : valeur saisie à la main si elle existe, sinon
    // calcul automatique (paie des OP − charges de cette année) quand connu.
    var series = [{ nom: String(A), couleur: "#15803d", vals: salaireAnnee(ops, A) }];
    var couleursPrec = ["#b45309", "#64748b"];
    [1, 2].forEach(function (i) {
      var cle = String(A - i);
      var manuel = hist[cle] || [];
      var auto = salaireAnnee(ops, A - i);
      var vals = [];
      for (var m = 0; m < 12; m++) vals.push(manuel[m] != null ? manuel[m] : auto[m]);
      var nonVide = vals.some(function (v) { return v != null && v !== 0; });
      if (nonVide) series.unshift({ nom: cle, couleur: couleursPrec[i - 1], vals: vals, barres: true });
    });
    courbePaiements(el, series);
  }

  function installerPaiements() {
    var tetes = document.getElementById("thead-paiements");
    var corps = document.getElementById("tbody-paiements");
    if (!tetes || !corps) return;
    tetes.innerHTML = '<tr><th>Salaire du mois</th>' + MOIS_COURTS.map(function (n) { return '<th>' + n + '</th>'; }).join("") + '<th>Total</th></tr>';
    // 2025 : saisie masquée (les valeurs saisies avant sont conservées pour la courbe)
    var ANNEES_VISIBLES = PAIEMENTS_ANNEES.filter(function (an) { return an !== "2025"; });
    corps.innerHTML = ANNEES_VISIBLES.map(function (an) {
      return '<tr><td><strong>' + an + '</strong></td>' + MOIS_COURTS.map(function (n, i) {
        return '<td><input type="text" class="cellule-edit" inputmode="decimal" data-an="' + an + '" data-mois="' + i + '" placeholder="—"></td>';
      }).join("") + '<td data-total="' + an + '">—</td></tr>';
    }).join("");
    corps.addEventListener("input", function (e) {
      var inp = e.target.closest ? e.target.closest("input.cellule-edit") : null;
      if (!inp) return;
      var an = inp.getAttribute("data-an");
      var idx = parseInt(inp.getAttribute("data-mois"), 10);
      if (!an || isNaN(idx)) return;
      var d = diversCourants();
      d.paiements = d.paiements || {};
      d.paiements[an] = d.paiements[an] || [];
      while (d.paiements[an].length <= idx) d.paiements[an].push(null);
      d.paiements[an][idx] = parserMontant(inp.value);
      ecrireJson(CLE_DIVERS, d);
      // Total de la ligne + courbe à jour (sans re-render des champs, le focus est conservé)
      var somme = 0;
      d.paiements[an].forEach(function (v) { somme += parserMontant(v) || 0; });
      var cel = corps.querySelector('[data-total="' + an + '"]');
      if (cel) cel.textContent = somme ? formaterEuro(somme) : "—";
      majPaiements(opsTriees());
    });
    // Pré-remplissage depuis les données publiées
    var hist = paiementsHistCourants();
    ANNEES_VISIBLES.forEach(function (an) {
      var somme = 0;
      hist[an].forEach(function (v, i) {
        var inp = corps.querySelector('[data-an="' + an + '"][data-mois="' + i + '"]');
        if (inp && v != null) inp.value = String(v).replace(".", ",");
        somme += parserMontant(v) || 0;
      });
      var cel = corps.querySelector('[data-total="' + an + '"]');
      if (cel && somme) cel.textContent = formaterEuro(somme);
    });
  }

  // ===== URSSAF : charges sociales (25,6 %) et TVA (20 %) par trimestre, prévu et payé =====

  // Charges regroupées par trimestre d'ENCAISSEMENT (date de paiement), toutes
  // années confondues : l'URSSAF est payée en décalé, ce qui compte est le
  // trimestre où l'argent est encaissé (T4 2026, T1 2027…). La mécanique est
  // la même chaque année : il suffit de saisir les OP avec leur date de
  // paiement, le trimestre correspondant apparaît automatiquement.
  function chargesParTrimestre(ops, champ) {
    var res = {};
    ops.forEach(function (op) {
      var c = calculsOp(op);
      if (!c) return;
      var p = String(op.paiement || "").split("-");
      var an = parseInt(p[0], 10), mo = parseInt(p[1], 10);
      if (!an || !(mo >= 1 && mo <= 12)) return;
      var cle = "T" + (Math.floor((mo - 1) / 3) + 1) + " " + an;
      if (!res[cle]) res[cle] = { v: 0, base: 0 };
      res[cle].v += c[champ];
      res[cle].base += parserMontant(op.forfait) || 0; // forfaits encaissés = base URSSAF
    });
    function cleTri(k) { var p = k.split(" "); return Number(p[1]) * 10 + Number(p[0].slice(1)); }
    return Object.keys(res).sort(function (a, b) { return cleTri(a) - cleTri(b); })
      .map(function (k) { return { cle: k, v: res[k].v, base: res[k].base }; });
  }

  function majUrssaf(ops) {
    majDonutUrssaf(ops); // le camembert remplace le tableau trimestriel
  }

  // Générateur de camembert à secteurs égaux : valeur + nom dans chaque
  // secteur, petit/grand texte au centre (utilisé pour OP et URSSAF)
  function donutSecteurs(el, secteurs, centre, debut) {
    if (!el) return;
    var n = secteurs.length || 1, arc = 360 / n, ecart = 6, rot = debut || 0;
    function pt(r, a) {
      var rad = (a - 90) * Math.PI / 180;
      return (100 + r * Math.cos(rad)).toFixed(1) + "," + (100 + r * Math.sin(rad)).toFixed(1);
    }
    function anneau(rOut, rIn, a0, a1) {
      var g = a1 - a0 > 180 ? 1 : 0;
      return "M" + pt(rOut, a0) + " A" + rOut + "," + rOut + " 0 " + g + " 1 " + pt(rOut, a1) +
        " L" + pt(rIn, a1) + " A" + rIn + "," + rIn + " 0 " + g + " 0 " + pt(rIn, a0) + " Z";
    }
    var svg = '<svg viewBox="0 0 200 200" role="img" style="width:190px;max-width:100%;display:block;">';
    secteurs.forEach(function (s, i) {
      var a0 = rot + i * arc + ecart / 2, a1 = rot + (i + 1) * arc - ecart / 2;
      svg += '<path d="' + anneau(88, 38, a0, a1) + '" fill="' + s.c + '"></path>';
      var rad = ((a0 + a1) / 2 - 90) * Math.PI / 180;
      var x = 100 + 63 * Math.cos(rad), y = 100 + 63 * Math.sin(rad);
      svg += '<text x="' + x.toFixed(1) + '" y="' + (y - 1).toFixed(1) + '" text-anchor="middle" font-size="' + (s.fs || 20) + '" font-weight="700" fill="#ffffff">' + (s.txt != null ? s.txt : s.v) + '</text>';
      svg += '<text x="' + x.toFixed(1) + '" y="' + (y + 10).toFixed(1) + '" text-anchor="middle" font-size="7.5" letter-spacing=".05em" fill="#ffffff" opacity=".9">' + s.label + '</text>';
    });
    if (centre) {
      svg += '<text x="100" y="97" text-anchor="middle" font-size="8" letter-spacing=".08em" fill="#64748b">' + centre.petit + '</text>';
      svg += '<text x="100" y="113" text-anchor="middle" font-size="' + (centre.fs || 17) + '" font-weight="700" fill="#334155">' + centre.grand + '</text>';
    }
    svg += '</svg>';
    el.innerHTML = svg;
  }

  // Camembert OP : OP prévues / options au planning / OP réalisées (facture
  // envoyée) ; au centre, la somme des trois — année 2027 uniquement
  function majPaveOp(ops) {
    var el = document.getElementById("donut-op");
    if (!el) return;
    var prevues = 0, realisees = 0;
    ops.forEach(function (op) {
      if (!anneeDeSite(op.date)) return;
      prevues++;
      if (op.envoi) realisees++;
    });
    var options = 0;
    evenementsExport().forEach(function (ev) {
      if (ev.categorie === "option" && anneeDeSite(ev.date)) options++;
    });
    var total = prevues + options + realisees;
    donutSecteurs(el, [
      { v: prevues, label: "PRÉVUES", c: "#1d4ed8" },
      { v: options, label: "OPTIONS", c: "#b45309" },
      { v: realisees, label: "RÉALISÉES", c: "#15803d" }
    ], { petit: "TOTAL", grand: total });
  }

  // Camembert URSSAF : charges sociales "À Payer" par trimestre encaissé
  // (toutes années, ex. T4 2026 puis T1 2027…), total au centre
  function majDonutUrssaf(ops) {
    var el = document.getElementById("donut-urssaf");
    if (!el) return;
    var secteurs = chargesParTrimestre(ops, "charges");
    // Suit l'année affichée au sélecteur : on ne montre que les trimestres
    // À DÉCLARER pendant cette année, c'est-à-dire le T4 de l'année
    // précédente (déclaré en janvier–février) puis T1 à T4 de l'année.
    var anUrssaf = anneeAffichee();
    secteurs = secteurs.filter(function (s) {
      var pq = s.cle.split(" ");
      var tq = parseInt(pq[0].slice(1), 10), ta = parseInt(pq[1], 10);
      return ta === anUrssaf || (ta === anUrssaf - 1 && tq === 4);
    });
    var couleurs = ["#1d4ed8", "#0891b2", "#15803d", "#d97706", "#7c3aed", "#be123c"];
    function compact(v) {
      if (v >= 10000) return Math.round(v / 1000) + "k";
      if (v >= 1000) return (v / 1000).toFixed(1).replace(".", ",") + "k";
      return String(Math.round(v));
    }
    if (!secteurs.length) {
      donutSecteurs(el, [{ v: 0, txt: "0", label: "aucun encaissement", c: "#e2e8f0" }],
        { petit: "TOTAL", grand: formaterEuro(0) }, 270);
      majTableUrssaf(secteurs);
      return;
    }
    var total = 0;
    secteurs.forEach(function (s) { total += s.v; });
    majTableUrssaf(secteurs);
    var libTotal = formaterEuro(total);
    // Trimestres dans l'ordre chronologique, T1 d'une année en haut à gauche
    donutSecteurs(el, secteurs.map(function (s, i) {
      return { v: s.v, txt: compact(s.v), label: s.cle, c: couleurs[i % couleurs.length], fs: 15 };
    }), { petit: "TOTAL", grand: libTotal, fs: libTotal.length > 9 ? 10 : 12.5 }, 270);
  }

  // Tableau URSSAF : par trimestre encaissé, la somme à déclarer (forfaits
  // encaissés, base des 25,6 % de charges sociales) et ces charges
  function majTableUrssaf(secteurs) {
    var corps = document.getElementById("tbody-urssaf");
    if (!corps) return;
    var pied = document.getElementById("tfoot-urssaf");
    if (!secteurs.length) {
      corps.innerHTML = '<tr><td colspan="3" style="color:#64748b">Aucun encaissement \u00e0 d\u00e9clarer pour ' + anneeAffichee() + ' \u2014 le trimestre appara\u00eet d\u00e8s la premi\u00e8re OP pay\u00e9e.</td></tr>';
      if (pied) pied.innerHTML = "";
      return;
    }
    var totCa = 0, totCh = 0;
    corps.innerHTML = secteurs.map(function (s) {
      totCa += s.base;
      totCh += s.v;
      return '<tr><td><strong>' + escapeHtml(s.cle) + '</strong></td><td>' + formaterEuro(s.base) + '</td><td>' + formaterEuro(s.v) + '</td></tr>';
    }).join("");
    if (pied) pied.innerHTML = '<tr><td><strong>TOTAL</strong></td><td><strong>' + formaterEuro(totCa) + '</strong></td><td><strong>' + formaterEuro(totCh) + '</strong></td></tr>';
  }

  function afficher() {
    var ops = opsTriees();
    majKpis(ops);
    majUrssaf(ops);
    majPaveOp(ops);
    majDonuts(ops);
    majMensuel(ops);
    majFrais(ops);
    majTvaBloc(ops);
    majTvaHistorique(ops);
    majPaiements(ops);
  }

  // ===== Export + publication (données complètes, rien n'est perdu) =====

  function opsCourantesExport() {
    var loc = lireJson(CLE_OPS, null);
    var base = (loc && loc.length !== undefined) ? loc : ((window.AGENDA && window.AGENDA.ops) || []).slice();
    if (window.filtrerSupprCles) base = window.filtrerSupprCles(base);
    return base.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return (a.id || "") < (b.id || "") ? -1 : 1;
    });
  }

  function clientsCourantsExport() {
    var loc = lireJson(CLE_SOCIETES, null);
    if (loc && loc.length !== undefined) return loc;
    return ((window.AGENDA && (window.AGENDA.clients || window.AGENDA.societes)) || []).slice();
  }

  function evenementsExport() {
    var suppr = (window.idsSupprPublies && window.idsSupprPublies()) || {};
    lireJson(CLE_SUPPR, []).forEach(function (id) { if (id) suppr[id] = true; });
    var resultat = (((window.AGENDA && window.AGENDA.evenements) || [])).filter(function (ev) {
      return ev && ev.id && !suppr[ev.id] && !(ev.id.indexOf("op:") === 0);
    });
    var vus = {};
    resultat = resultat.filter(function (ev) {
      if (vus[ev.id]) return false;
      vus[ev.id] = true;
      return true;
    });
    lireJson(CLE_AJOUTS, []).forEach(function (ev) {
      if (ev && ev.id && !vus[ev.id] && !suppr[ev.id] && !(ev.id.indexOf("op:") === 0)) {
        vus[ev.id] = true;
        resultat.push(ev);
      }
    });
    if (window.dedupliquerOptions) resultat = window.dedupliquerOptions(resultat);
    return resultat.map(function (ev) {
      return {
        id: ev.id, date: ev.date, dateFin: ev.dateFin || "",
        heure: ev.heure || "", titre: ev.titre, lieu: ev.lieu || "",
        categorie: ev.categorie, client: ev.client || "", description: ev.description || ""
      };
    });
  }

  function construireContenuData() {
    var data = window.AGENDA;
    var exportData = {
      titre: data.titre,
      annee: data.annee,
      codeAcces: data.codeAcces || "",
      // Seule l'EMPREINTE du code responsable est publiée, jamais le code
      codeAdminHash: data.codeAdminHash || (data.codeAdmin && window.hacherCode ? window.hacherCode(data.codeAdmin) : ""),
        codeAdminHashFinances: data.codeAdminHashFinances || "",
      loginAdmin: data.loginAdmin || "",
      dateMaj: new Date().toISOString(),
      moisMasques: (data.moisMasques || []).slice().sort(function (a, b) { return a - b; }),
      categories: data.categories,
      visiteurs: (function () {
        var loc = lireJson("agenda-2027-visiteurs", null);
        var liste = (loc && loc.length !== undefined) ? loc : (data.visiteurs || []).slice();
        // Les codes visiteurs sont publiés sous forme d'empreinte (codeHash)
        return liste.map(function (v) {
          var out = {};
          for (var cle in v) {
            if (v.hasOwnProperty(cle) && cle !== "code" && cle !== "codeHash") out[cle] = v[cle];
          }
          out.codeHash = v.codeHash || (window.hacherCode ? window.hacherCode(v.code || "") : "");
          return out;
        });
      })(),
      suivi: diversCourants(),
      ops: opsCourantesExport(),
      prestations: (function () {
        var loc = lireJson("agenda-2027-prestations", null);
        if (loc && loc.length !== undefined) return loc;
        return (((window.AGENDA && window.AGENDA.prestations)) || []).slice();
      })(),
      clients: clientsCourantsExport(),
      achats: (function () {
        var loc = lireJson(CLE_ACHATS, null);
        if (loc && loc.length !== undefined) return loc;
        return ((window.AGENDA && window.AGENDA.achats) || []).slice();
      })(),
      charges: (function () {
        var loc = lireJson(CLE_CHARGES, null);
        if (loc && loc.length !== undefined) return loc;
        return ((window.AGENDA && window.AGENDA.charges) || []).slice();
      })(),
        suppr: (window.listeSupprPubliee ? window.listeSupprPubliee() : []),
      evenements: evenementsExport()
    };
    return "// =====================================================================\n" +
      "// DONNÉES DE L'AGENDA — GÉNÉRÉ DEPUIS LE TABLEAU DE BORD\n" +
      "// =====================================================================\n\n" +
      "window.AGENDA = " + JSON.stringify(exportData, null, 2) + ";\n";
  }

  function obtenirToken(silencieux) {
    var token = "";
    try { token = localStorage.getItem(CLE_TOKEN) || ""; } catch (e) { /* ignore */ }
    if (token) return token;
    if (silencieux) return null;
    var saisie = prompt("Publication directe sur GitHub\n\nCollez votre jeton d'accès personnel (github_pat_...).\nIl sera stocké uniquement sur cet appareil.");
    if (saisie == null) return null;
    token = saisie.trim();
    if (!token) return null;
    try { localStorage.setItem(CLE_TOKEN, token); } catch (e) { /* ignore */ }
    return token;
  }

  function publierDepuisPage(silencieux) {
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
        if (!rep.ok && rep.json.message !== "Not Found") throw new Error(rep.json.message || "Accès refusé (jeton ?)");
        var passe = window.gardeAntiEcrasement ? window.gardeAntiEcrasement(contenu, rep) : Promise.resolve(contenu);
return passe.then(function (contenuFinal) {
  var corps = {
            message: "Mise à jour du tableau de bord depuis la page web",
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
        else alert("Publication impossible : " + err.message + "\n\nLe jeton mémorisé a été effacé : il sera redemandé au prochain essai.");
        if (!(err && err.message && err.message.indexOf("périmée") !== -1)) {
          try { localStorage.removeItem(CLE_TOKEN); } catch (e2) { /* ignore */ }
        }
      })
      .then(function () {
        bouton.disabled = false;
        bouton.textContent = "⬆ Publier sur GitHub";
      });
  }

  window.publierPageSilencieux = function () { publierDepuisPage(true); };
  document.getElementById("btn-export").addEventListener("click", function () { publierDepuisPage(false); });

  function installerVerrouAdmin() {
    var verrou = document.getElementById("verrou");
    var formVerrou = document.getElementById("form-verrou");
    formVerrou.addEventListener("submit", function (e) {
      e.preventDefault();
      var champ = document.getElementById("code-acces");
      var erreur = document.getElementById("verrou-erreur");
      var hashSaisi = window.hacherCode ? window.hacherCode(champ.value) : "";
      var flagAdmin = "";
      try { flagAdmin = localStorage.getItem(CLE_ADMIN) || ""; } catch (err) { /* ignore */ }
      var okAdmin = (codeAdminValeur() && hashSaisi === codeAdminValeur()) ||
        (window.AGENDA && window.AGENDA.codeAdmin && champ.value === window.AGENDA.codeAdmin) ||
        (flagAdmin && hashSaisi && hashSaisi === flagAdmin) ||
        (window.codeAdminCorrespond && !!window.codeAdminCorrespond(champ.value));
      if (okAdmin) {
        var refConnexion = window.codeAdminCorrespond ? window.codeAdminCorrespond(champ.value) : null;
        try { localStorage.setItem(CLE_ADMIN, refConnexion || hashSaisi || champ.value); } catch (err) { /* ignore */ }
        document.body.classList.remove("verrouille");
        verrou.hidden = true;
        afficher();
      } else {
        if (erreur) erreur.textContent = "Code incorrect.";
        champ.value = "";
        champ.focus();
      }
    });
  }

  installerVerrouAdmin();
  installerTvaHistorique();
  installerPaiements();
  // Sélecteur d'année ‹ 2027 › partagé avec les autres pages : tous les
  // indicateurs (CA, TVA, URSSAF, trimestres, report N-1) suivent l'année.
  var enteteDash = document.querySelector("header.site");
  if (enteteDash && window.injecterSelecteurAnnee) window.injecterSelecteurAnnee(enteteDash);
  window.anneeAfficheeChangee = function () { if (adminOk()) afficher(); };
  if (adminOk()) {
    afficher();
  } else {
    document.body.classList.add("verrouille");
    var verrou = document.getElementById("verrou");
    if (verrou) verrou.hidden = false;
    var champ = document.getElementById("code-acces");
    if (champ) champ.focus();
    var barre = document.querySelector(".barre-ajout");
    if (barre) barre.remove();
  }
})();
