(function () {
  "use strict";

  var CLE_ADMIN = "agenda-2027-admin";
  var CLE_OPS = "agenda-2027-ops";
  var CLE_SOCIETES = "agenda-2027-societes";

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
      ["TVA collectée 20 %", formaterEuro(tot.tva)],
      ["Charges sociales", formaterEuro(tot.charges)],
      ["Bénéfice", formaterEuro(tot.benef)],
      ["Montant facturé", formaterEuro(tot.facture)],
      ["Payé", formaterEuro(tot.paye)],
      ["En attente de paiement", formaterEuro(tot.facture - tot.paye)]
    ];
    document.getElementById("kpis").innerHTML = items.map(function (it) {
      return '<div class="kpi"><div class="libelle">' + escapeHtml(it[0]) + '</div><div class="valeur">' + escapeHtml(it[1]) + '</div></div>';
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
      parClient[client] = (parClient[client] || 0) + parserMontant(op.forfait);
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
    majSuivi(ops);
  }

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
