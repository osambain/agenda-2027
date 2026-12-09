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
  var COLS_RECAP = ["t1", "t2", "t3", "t4", "annee"];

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

  function codeAdminValeur() { return String((window.AGENDA && window.AGENDA.codeAdmin) || "").trim(); }

  function adminOk() {
    var code = codeAdminValeur();
    if (!code) return false;
    try { return localStorage.getItem(CLE_ADMIN) === code; } catch (e) { return false; }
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

  function formaterDate(d) {
    var p = String(d || "").split("-");
    return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : (d || "");
  }

  function trimestreDeDate(iso) {
    var m = parseInt(String(iso || "").slice(5, 7), 10);
    if (!m || m < 1 || m > 12) return "";
    return "Trimestre " + (Math.floor((m - 1) / 3) + 1);
  }

  // Trimestre « en cours » : celui de la date du jour dans l'année de l'agenda.
  // Avant l'année → T1 ; après l'année → T4.
  function trimestreEnCours() {
    var maintenant = new Date();
    var annee = (window.AGENDA && Number(window.AGENDA.annee)) || 2027;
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

  function majKpis(ops) {
    var tot = { nb: ops.length, nbCalc: 0, ca: 0, frais: 0, tva: 0, charges: 0, benef: 0, facture: 0, paye: 0 };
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
      if (op.paiement) tot.paye += c.montant;
    });
    var items = [
      ["OP enregistrées", String(tot.nb)],
      ["CA (forfaits)", formaterEuro(tot.ca)],
      ["Frais", formaterEuro(tot.frais)],
      // TVA à payer = TVA collectée sur les OP − TVA déductible (achats)
      ["TVA à Payer", formaterEuro(tot.tva - achatsTvaTotal())],
      ["Charges sociales", formaterEuro(tot.charges)],
      ["Bénéfice", formaterEuro(tot.benef)],
      ["Montant facturé", formaterEuro(tot.facture)],
      ["Payé", formaterEuro(tot.paye)],
      ["En attente de paiement", formaterEuro(tot.facture - tot.paye)]
    ];
    // Salaire du trimestre en cours : même formule que le récapitulatif
    // (Bénéfice du trimestre + Rev. exceptionnel − Charge + invest) ÷ 3
    var k = trimestreEnCours();
    var tTrim = sommesParTrimestre(ops);
    var revTrim = valeurCol(diversCourants().rev, "t" + k) || 0;
    var resteTrim = beneficeCol(tTrim, "t" + k) + revTrim - chargeInvestCol("t" + k);
    var salaireTrim = resteTrim / 3;
    // Fond vert dès que le salaire mensuel atteint 2 500 € ; affiché en tête et en grand
    items.unshift(["Salaire Mensuel (T" + k + ")", formaterEuro(salaireTrim), (salaireTrim >= 2500 ? "kpi-vert " : "") + "kpi-salaire"]);
    document.getElementById("kpis").innerHTML = items.map(function (it) {
      return '<div class="kpi' + (it[2] ? " " + it[2] : "") + '"><div class="libelle">' + escapeHtml(it[0]) + '</div><div class="valeur">' + escapeHtml(it[1]) + '</div></div>';
    }).join("");
  }

  function donut(conteneur, groupes, uniteEuro) {
    var el = document.getElementById(conteneur);
    if (!el) return;
    var liste = groupes.filter(function (g) { return g.value > 0; });
    if (!liste.length) {
      el.innerHTML = '<p class="aide">Aucune donnée pour l\u2019instant — renseignez le forfait des OP.</p>';
      return;
    }
    var total = liste.reduce(function (s, g) { return s + g.value; }, 0);
    var rayon = 70, cx = 100, cy = 100, epaisseur = 36;
    var circonference = 2 * Math.PI * rayon;
    var cumul = 0;
    var arcs = liste.map(function (g, i) {
      var part = g.value / total;
      var longueur = part * circonference;
      var arc = '<circle r="' + rayon + '" cx="' + cx + '" cy="' + cy + '" fill="none"' +
        ' stroke="' + COULEURS[i % COULEURS.length] + '" stroke-width="' + epaisseur + '"' +
        ' stroke-dasharray="' + longueur + ' ' + (circonference - longueur) + '"' +
        ' stroke-dashoffset="' + (-cumul) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')"></circle>';
      cumul += longueur;
      return arc;
    }).join("");
    var legende = '<ul class="legende">' + liste.map(function (g, i) {
      var pourcent = Math.round((g.value / total) * 100);
      var valeur = uniteEuro ? formaterEuro(g.value) : String(g.value);
      return '<li><span class="pastille" style="background:' + COULEURS[i % COULEURS.length] + '"></span>' +
        '<span class="nom">' + escapeHtml(g.label) + '</span>' +
        '<span class="val">' + escapeHtml(valeur) + ' · ' + pourcent + ' %</span></li>';
    }).join("") + '</ul>';
    el.innerHTML = '<svg viewBox="0 0 200 200" role="img">' + arcs + '</svg>' + legende;
  }

  function majDonuts(ops) {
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
    donut("donut-clients", Object.keys(parClient).map(function (k) {
      return { label: k, value: parClient[k] };
    }), true);
    donut("donut-regions", Object.keys(parRegion).map(function (k) {
      return { label: k, value: parRegion[k] };
    }), true);
  }

  function majTrimestres(ops) {
    var corps = document.getElementById("tbody-trimestres");
    var pied = document.getElementById("tfoot-trimestres");
    var lignes = {};
    ["Trimestre 1", "Trimestre 2", "Trimestre 3", "Trimestre 4"].forEach(function (t) {
      lignes[t] = { nb: 0, ca: 0, frais: 0, tva: 0, charges: 0, benef: 0 };
    });
    var donnee = false;
    ops.forEach(function (op) {
      var t = trimestreDeDate(op.date);
      var c = calculsOp(op);
      if (!t || !c) return;
      donnee = true;
      var L = lignes[t];
      L.nb++;
      L.ca += parserMontant(op.forfait);
      L.frais += parserMontant(op.frais) || 0;
      L.tva += c.tva;
      L.charges += c.charges;
      L.benef += c.benefice;
    });
    if (!donnee) {
      corps.innerHTML = '<tr><td colspan="7" style="text-align:center;">Aucune OP avec forfait renseigné.</td></tr>';
      pied.innerHTML = "";
      return;
    }
    var totaux = { nb: 0, ca: 0, frais: 0, tva: 0, charges: 0, benef: 0 };
    corps.innerHTML = Object.keys(lignes).map(function (t) {
      var L = lignes[t];
      totaux.nb += L.nb; totaux.ca += L.ca; totaux.frais += L.frais;
      totaux.tva += L.tva; totaux.charges += L.charges; totaux.benef += L.benef;
      if (!L.nb) return "";
      return '<tr><td><strong>' + t + '</strong></td><td>' + L.nb + '</td>' +
        '<td>' + formaterEuro(L.ca) + '</td><td>' + formaterEuro(L.frais) + '</td>' +
        '<td>' + formaterEuro(L.tva) + '</td><td>' + formaterEuro(L.charges) + '</td>' +
        '<td><strong>' + formaterEuro(L.benef) + '</strong></td></tr>';
    }).join("");
    pied.innerHTML = '<tr><td>Total</td><td>' + totaux.nb + '</td>' +
      '<td>' + formaterEuro(totaux.ca) + '</td><td>' + formaterEuro(totaux.frais) + '</td>' +
      '<td>' + formaterEuro(totaux.tva) + '</td><td>' + formaterEuro(totaux.charges) + '</td>' +
      '<td>' + formaterEuro(totaux.benef) + '</td></tr>';
  }

  // ===== Synthèse par trimestre (trimestre de l'OP) + récapitulatif annuel =====

  function sommesParTrimestre(ops) {
    function vide() { return { nb: 0, facture: 0, frais: 0, tva: 0, ca: 0, charges: 0, benef: 0 }; }
    var t = { 1: vide(), 2: vide(), 3: vide(), 4: vide() };
    ops.forEach(function (op) {
      var c = calculsOp(op);
      if (!c) return;
      var m = parseInt(String(op.date || "").slice(5, 7), 10);
      if (!m || m < 1 || m > 12) return;
      var L = t[Math.floor((m - 1) / 3) + 1];
      L.nb++;
      L.ca += parserMontant(op.forfait);
      L.frais += parserMontant(op.frais) || 0;
      L.tva += c.tva;
      L.charges += c.charges;
      L.benef += c.benefice;
      L.facture += c.montant;
    });
    return t;
  }

  // ===== Vue mensuelle (par date de l'OP) =====

  var MOIS_COURTS = ["Janv", "Févr", "Mars", "Avril", "Mai", "Juin", "Juil", "Août", "Sept", "Oct", "Nov", "Déc"];

  function sommesParMois(ops) {
    function vide() { return { nb: 0, facture: 0, paye: 0, ca: 0, frais: 0, tva: 0, charges: 0, benef: 0 }; }
    var t = [];
    for (var i = 1; i <= 12; i++) t[i] = vide();
    ops.forEach(function (op) {
      var c = calculsOp(op);
      if (!c) return;
      var m = parseInt(String(op.date || "").slice(5, 7), 10);
      if (!m || m < 1 || m > 12) return;
      var L = t[m];
      L.nb++;
      L.ca += parserMontant(op.forfait);
      L.frais += parserMontant(op.frais) || 0;
      L.tva += c.tva;
      L.charges += c.charges;
      L.benef += c.benefice;
      L.facture += c.montant;
      if (op.paiement) L.paye += c.montant;
    });
    return t;
  }

  function majMensuel(ops) {
    var corps = document.getElementById("tbody-mensuel");
    var tetes = document.getElementById("thead-mensuel");
    if (!corps || !tetes) return;
    var t = sommesParMois(ops);
    var moisActuel = (window.AGENDA && window.AGENDA.annee) === (new Date()).getFullYear() ? (new Date()).getMonth() + 1 : 0;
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
    corps.innerHTML =
      ligne("Nb OP", "nb") +
      ligne("Montant facturé", "facture") +
      ligne("Encaissé (payé)", "paye") +
      ligne("CA (forfaits)", "ca") +
      ligne("Frais", "frais") +
      ligne("TVA collectée 20 %", "tva") +
      ligne("Charges sociales (25,6 %)", "charges") +
      ligne("Bénéfice", "benef", true);
  }

  function majSynthese(ops) {
    var corps = document.getElementById("tbody-synthese");
    if (!corps) return;
    var t = sommesParTrimestre(ops);
    var donnee = t[1].nb + t[2].nb + t[3].nb + t[4].nb;
    if (!donnee) {
      corps.innerHTML = '<tr><td colspan="6" class="vide">Aucune OP avec forfait renseigné.</td></tr>';
      return;
    }
    function ligne(label, key, forte) {
      var total = 0;
      var cellules = [1, 2, 3, 4].map(function (k) {
        total += t[k][key];
        return '<td>' + formaterEuro(t[k][key]) + '</td>';
      }).join("");
      return '<tr><td>' + (forte ? '<strong>' + label + '</strong>' : label) + '</td>' + cellules +
        '<td><strong>' + formaterEuro(total) + '</strong></td></tr>';
    }
    corps.innerHTML =
      ligne("Facture (montant facturé)", "facture") +
      ligne("Frais", "frais") +
      ligne("TVA collectée 20 %", "tva") +
      ligne("CA (forfaits)", "ca") +
      ligne("Charges variables (25,6 %)", "charges") +
      ligne("Bénéfice", "benef", true);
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
  function achatsTvaTotal() {
    var loc = lireJson(CLE_ACHATS, null);
    var achats = (loc && loc.length !== undefined) ? loc : ((window.AGENDA && window.AGENDA.achats) || []);
    var total = 0;
    achats.forEach(function (a) { total += parserMontant(a.tva) || 0; });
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

  // Cumul : T1 = mensuel ×3, T2 = ×6, T3 = ×9, T4 = ×12, Année = total
  function chargeInvestCol(col) {
    if (col === "annee") return chargesTotalAnnee();
    return chargesParMois() * 3 * Number(col.charAt(1));
  }

  function diversCourants() {
    var loc = lireJson(CLE_DIVERS, null);
    if (loc) return loc;
    var base = (window.AGENDA && window.AGENDA.suivi) || {};
    return { rev: base.rev || {}, inv: base.inv || {}, sal: base.sal || {}, tvaHist: base.tvaHist || {} };
  }

  function valeurCol(obj, col) {
    var n = parserMontant(obj ? obj[col] : null);
    return n == null ? null : n;
  }

  function beneficeCol(t, col) {
    if (col === "annee") return t[1].benef + t[2].benef + t[3].benef + t[4].benef;
    return t[Number(col.charAt(1))].benef;
  }

  function majRecap(ops) {
    var corps = document.getElementById("tbody-recap");
    if (!corps) return;
    var t = sommesParTrimestre(ops);
    var d = diversCourants();
    d.rev = d.rev || {}; d.inv = d.inv || {}; d.sal = d.sal || {};

    function celluleBenefice(col) {
      return '<td><strong>' + formaterEuro(beneficeCol(t, col)) + '</strong></td>';
    }
    function ligneSaisie(label, cle) {
      var cellules = COLS_RECAP.map(function (col) {
        var v = valeurCol(d[cle], col);
        return '<td><input type="text" class="cellule-edit" data-cle="' + cle + '" data-col="' + col + '"' +
          ' inputmode="decimal" maxlength="14" value="' + (v == null ? "" : v) + '" placeholder="—"></td>';
      }).join("");
      return '<tr><td>' + label + '</td>' + cellules + '</tr>';
    }
    function resteCol(col) {
      var r = valeurCol(d.rev, col) || 0;
      return beneficeCol(t, col) + r - chargeInvestCol(col);
    }
    // Salaire = Reste ÷ 3 (T1), ÷ 6 (T2), ÷ 9 (T3), ÷ 12 (T4 et Année)
    function salaireCol(col) {
      var diviseur = col === "annee" ? 12 : 3 * Number(col.charAt(1));
      return resteCol(col) / diviseur;
    }
    corps.innerHTML =
      '<tr><td><strong>Bénéfice</strong></td>' + COLS_RECAP.map(celluleBenefice).join("") + '</tr>' +
      ligneSaisie("Rev. exceptionnel", "rev") +
      '<tr><td>Charge + invest</td>' + COLS_RECAP.map(function (col) {
        return '<td>' + formaterEuro(chargeInvestCol(col)) + '</td>';
      }).join("") + '</tr>' +
      '<tr><td>Reste</td>' + COLS_RECAP.map(function (col) {
        return '<td><strong data-reste="' + col + '">' + formaterEuro(resteCol(col)) + '</strong></td>';
      }).join("") + '</tr>' +
      '<tr><td>Salaire</td>' + COLS_RECAP.map(function (col) {
        return '<td><strong data-salaire="' + col + '">' + formaterEuro(salaireCol(col)) + '</strong></td>';
      }).join("") + '</tr>';
  }

  // ===== Historique TVA (bloc année en cours + historique 2024 → 2027) =====

  var TVA_HIST_ANNEES = ["2024", "2025", "2026", "2027"];
  var TVA_HIST_CHAMPS = [
    ["collecte", "Collecté"],
    ["decl", "Déclaration N-1"],
    ["rattrapage", "Rattrapage Mai"],
    ["juillet", "Échéance Juillet"],
    ["decembre", "Échéance Décembre"]
  ];
  // Chiffres repris de l'Excel (modifiables directement sur la page)
  var TVA_HIST_DEFAUT = {
    "2024": { collecte: 7955.79, decl: 7955.79, rattrapage: null, juillet: 3500, decembre: 4000 },
    "2025": { collecte: 7499, decl: 7499, rattrapage: 44.21, juillet: 3500, decembre: 4000 },
    "2026": { collecte: 8507.81, decl: 8507.81, rattrapage: 1, juillet: 4500, decembre: 3800 },
    "2027": { decl: 8507.81 }
  };

  function tvaAnnee(ops) {
    var encaisse = 0;
    ops.forEach(function (op) {
      var c = calculsOp(op);
      if (c) encaisse += c.tva;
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
      '<tr><td>TVA Encaissée (OP)</td><td>' + formaterEuro(t.encaisse) + '</td></tr>' +
      '<tr class="ligne-auto"><td><strong>Différence (TVA à payer)</strong></td><td><strong data-tva-diff>' + formaterEuro(t.diff) + '</strong></td></tr>';
  }

  function valeurTva(hist, an, champ) {
    if (hist[an] && hist[an][champ] != null) return hist[an][champ];
    var def = TVA_HIST_DEFAUT[an] || {};
    return def[champ] != null ? def[champ] : null;
  }

  // Échéance Décembre 2027 = Collecté 2027 − Échéance Juillet 2027
  function tvaDecembre2027(hist, diff) {
    var juillet = valeurTva(hist, "2027", "juillet") || 0;
    return diff - juillet;
  }

  // Rattrapage Mai 2027 = Déclaration N-1 2027 − Échéance Juillet 2026 − Échéance Décembre 2026
  function tvaRattrapage2027(hist) {
    var decl = valeurTva(hist, "2027", "decl") || 0;
    var j26 = valeurTva(hist, "2026", "juillet") || 0;
    var d26 = valeurTva(hist, "2026", "decembre") || 0;
    return decl - j26 - d26;
  }

  function majTvaHistorique(ops) {
    var corps = document.getElementById("tbody-tva");
    if (!corps) return;
    var hist = tvaHistCourants();
    var diff = tvaAnnee(ops).diff;
    corps.innerHTML = TVA_HIST_CHAMPS.map(function (paire) {
      var champ = paire[0], libelle = paire[1];
      var cellules = TVA_HIST_ANNEES.map(function (an) {
        if (champ === "collecte" && an === "2027") {
          // Collecté de l'année en cours = TVA à payer calculée automatiquement
          return '<td class="ligne-auto"><strong data-tva-collecte>' + formaterEuro(diff) + '</strong></td>';
        }
        if (champ === "decembre" && an === "2027") {
          return '<td class="ligne-auto"><strong data-tva-decembre>' + formaterEuro(tvaDecembre2027(hist, diff)) + '</strong></td>';
        }
        if (champ === "rattrapage" && an === "2027") {
          return '<td class="ligne-auto"><strong data-tva-rattrapage>' + formaterEuro(tvaRattrapage2027(hist)) + '</strong></td>';
        }
        var def = TVA_HIST_DEFAUT[an] || {};
        var val = (hist[an] && hist[an][champ] != null) ? hist[an][champ] : (def[champ] != null ? def[champ] : null);
        // Valeurs figées partout, sauf l'Échéance Juillet 2027 (seule case libre)
        if (!(champ === "juillet" && an === "2027")) {
          return '<td>' + (val == null ? "—" : formaterEuro(val)) + '</td>';
        }
        return '<td><input type="text" class="cellule-edit" data-annee="' + an + '" data-champ="' + champ + '"' +
          ' inputmode="decimal" maxlength="14" value="' + (val == null ? "" : val) + '" placeholder="—"></td>';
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
      ecrireJson(CLE_DIVERS, d);
      // Recalcul des cellules automatiques 2027 sans re-render (le focus de saisie est conservé)
      var hist2 = tvaHistCourants();
      var diff2 = tvaAnnee(opsTriees()).diff;
      var celCol = corps.querySelector("[data-tva-collecte]");
      if (celCol) celCol.textContent = formaterEuro(diff2);
      var celDec = corps.querySelector("[data-tva-decembre]");
      if (celDec) celDec.textContent = formaterEuro(tvaDecembre2027(hist2, diff2));
      var celRat = corps.querySelector("[data-tva-rattrapage]");
      if (celRat) celRat.textContent = formaterEuro(tvaRattrapage2027(hist2));
    });
  }

  function installerRecap() {
    var corps = document.getElementById("tbody-recap");
    if (!corps) return;
    corps.addEventListener("input", function (e) {
      var inp = e.target.closest ? e.target.closest("input.cellule-edit") : null;
      if (!inp) return;
      var cle = inp.getAttribute("data-cle");
      var col = inp.getAttribute("data-col");
      if (!cle || !col) return;
      var d = diversCourants();
      d[cle] = d[cle] || {};
      var n = parserMontant(inp.value);
      if (n == null) delete d[cle][col]; else d[cle][col] = n;
      ecrireJson(CLE_DIVERS, d);
      // mise à jour du reste sans re-render (pour garder le focus de saisie)
      var t = sommesParTrimestre(opsTriees());
      var dd = diversCourants();
      var r = beneficeCol(t, col) + (valeurCol(dd.rev, col) || 0) - chargeInvestCol(col);
      var diviseur = col === "annee" ? 12 : 3 * Number(col.charAt(1));
      var cible = corps.querySelector('[data-reste="' + col + '"]');
      if (cible) cible.textContent = formaterEuro(r);
      var cibleSal = corps.querySelector('[data-salaire="' + col + '"]');
      if (cibleSal) cibleSal.textContent = formaterEuro(r / diviseur);
    });
  }

  function statutOp(op) {
    if (op.paiement) return ["Payé", "statut-paye"];
    if (op.envoi) return ["Facture envoyée", "statut-facture"];
    if (op.facture) return ["Facturée (à envoyer)", "statut-attente"];
    return ["À facturer", "statut-attente"];
  }

  function majSuivi(ops) {
    var corps = document.getElementById("tbody-suivi");
    if (!ops.length) {
      corps.innerHTML = '<tr><td colspan="8" style="text-align:center;">Aucune OP enregistrée.</td></tr>';
      return;
    }
    corps.innerHTML = ops.map(function (op, i) {
      var c = calculsOp(op);
      var st = statutOp(op);
      return '<tr>' +
        '<td><strong>' + (i + 1) + '</strong></td>' +
        '<td>' + escapeHtml(op.client || "—") + '</td>' +
        '<td>' + escapeHtml(regionOp(op)) + '</td>' +
        '<td>' + (c ? escapeHtml(formaterEuro(parserMontant(op.forfait))) : "—") + '</td>' +
        '<td><strong>' + (c ? escapeHtml(formaterEuro(c.benefice)) : "—") + '</strong></td>' +
        '<td>' + escapeHtml(formaterDate(op.envoi) || "—") + '</td>' +
        '<td>' + escapeHtml(formaterDate(op.paiement) || "—") + '</td>' +
        '<td><span class="statut ' + st[1] + '">' + escapeHtml(st[0]) + '</span></td>' +
        '</tr>';
    }).join("");
  }

  function afficher() {
    var ops = opsTriees();
    majKpis(ops);
    majDonuts(ops);
    majTrimestres(ops);
    majSynthese(ops);
    majMensuel(ops);
    majRecap(ops);
    majTvaBloc(ops);
    majTvaHistorique(ops);
    majSuivi(ops);
  }

  // ===== Export + publication (données complètes, rien n'est perdu) =====

  function opsCourantesExport() {
    var loc = lireJson(CLE_OPS, null);
    var base = (loc && loc.length !== undefined) ? loc : ((window.AGENDA && window.AGENDA.ops) || []).slice();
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
    var suppr = {};
    lireJson(CLE_SUPPR, []).forEach(function (id) { suppr[id] = true; });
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
      if (ev && ev.id && !vus[ev.id] && !(ev.id.indexOf("op:") === 0)) {
        vus[ev.id] = true;
        resultat.push(ev);
      }
    });
    return resultat.map(function (ev) {
      return {
        id: ev.id, date: ev.date, dateFin: ev.dateFin || "",
        heure: ev.heure || "", titre: ev.titre, lieu: ev.lieu || "",
        categorie: ev.categorie, description: ev.description || ""
      };
    });
  }

  function construireContenuData() {
    var data = window.AGENDA;
    var exportData = {
      titre: data.titre,
      annee: data.annee,
      codeAcces: data.codeAcces,
      codeAdmin: data.codeAdmin,
      loginAdmin: data.loginAdmin || "",
      dateMaj: new Date().toISOString(),
      moisMasques: (data.moisMasques || []).slice().sort(function (a, b) { return a - b; }),
      categories: data.categories,
      visiteurs: (function () {
        var loc = lireJson(CLE_VISITEURS, null);
        if (loc && loc.length !== undefined) return loc;
        return (data.visiteurs || []).slice();
      })(),
      suivi: diversCourants(),
      ops: opsCourantesExport(),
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
        var corps = {
          message: "Mise à jour du tableau de bord depuis la page web",
          content: btoa(unescape(encodeURIComponent(contenu)))
        };
        if (rep.ok && rep.json.sha) corps.sha = rep.json.sha;
        return fetch(url, { method: "PUT", headers: entetes, body: JSON.stringify(corps) })
          .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, json: j }; }); });
      })
      .then(function (rep) {
        if (!rep.ok) throw new Error(rep.json.message || "Échec de la publication");
        if (silencieux) { if (window.autoPublieTermine) window.autoPublieTermine("ok"); }
        else alert("✅ Publié sur GitHub !\n\nLes visiteurs verront la mise à jour dans environ 1 minute.");
      })
      .catch(function (err) {
        if (silencieux) { if (window.autoPublieTermine) window.autoPublieTermine("erreur", err && err.message); }
        else alert("Publication impossible : " + err.message + "\n\nLe jeton mémorisé a été effacé : il sera redemandé au prochain essai.");
        try { localStorage.removeItem(CLE_TOKEN); } catch (e) { /* ignore */ }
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
      if (champ.value === codeAdminValeur()) {
        try { localStorage.setItem(CLE_ADMIN, champ.value); } catch (err) { /* ignore */ }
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
  installerRecap();
  installerTvaHistorique();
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
