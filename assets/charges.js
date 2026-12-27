(function () {
  "use strict";

  var CLE_ADMIN = "agenda-2027-admin";
  var CLE_TOKEN = "agenda-2027-token";
  var CLE_CHARGES = "agenda-2027-charges";
  var CLE_ACHATS = "agenda-2027-achats";
  var CLE_OPS = "agenda-2027-ops";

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

  function chargesCourantes() {
    var loc = lireJson(CLE_CHARGES, null);
    var liste = (loc && loc.length !== undefined) ? loc : ((window.AGENDA && window.AGENDA.charges) || []).slice();
    return window.filtrerSupprCles ? window.filtrerSupprCles(liste) : liste;
  }

  // Année affichée : celle du sélecteur ‹ 2027 › (partagée entre les pages).
  function anneeAffichee() {
    if (window.anneeAgendaLocale) return window.anneeAgendaLocale();
    return (window.AGENDA && Number(window.AGENDA.annee)) || 2027;
  }
  function anneeDe(iso) { return parseInt(String(iso || "").slice(0, 4), 10) || 0; }

  // Achats HT + frais de déplacement de l'année affichée uniquement
  function achatsHT() {
    var loc = lireJson(CLE_ACHATS, null);
    var achats = (loc && loc.length !== undefined) ? loc : ((window.AGENDA && window.AGENDA.achats) || []);
    var total = 0;
    var an = anneeAffichee();
    achats.forEach(function (a) {
      if (a && a.date && anneeDe(a.date) && anneeDe(a.date) !== an) return; // autre année
      total += parserMontant(a.ht) || 0;
    });
    return total;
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

  function formaterMontantSaisi(v) {
    var n = parserMontant(v);
    return n == null ? "" : n.toFixed(2).replace(".", ",");
  }

  function escapeHtml(t) {
    return String(t == null ? "" : t)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function multiplicateur(rec) {
    return rec === "Mois" ? 12 : 1;
  }

  function totalLigne(c) {
    return (parserMontant(c.prix) || 0) * multiplicateur(c.recurrence);
  }

  var form = document.getElementById("form-charge");
  var tbody = document.getElementById("tbody-charges");
  var tfoot = document.getElementById("tfoot-charges");

  function remplirFournisseurs() {
    var dl = document.getElementById("liste-fournisseurs");
    if (!dl) return;
    var noms = [];
    chargesCourantes().forEach(function (c) {
      var f = (c.fournisseur || "").trim();
      if (f && noms.indexOf(f) < 0) noms.push(f);
    });
    dl.innerHTML = noms.map(function (n) {
      return '<option value="' + escapeHtml(n) + '">';
    }).join("");
  }

  function renderTable() {
    var charges = chargesCourantes();
    var annee = anneeAffichee();
    var anneeEl = document.getElementById("annee-charges");
    if (anneeEl) anneeEl.textContent = annee;

    var totalAuto = achatsHT();
    var totalGeneral = totalAuto;

    tbody.innerHTML = charges.map(function (c) {
      var total = totalLigne(c);
      totalGeneral += total;
      return '<tr>' +
        '<td>' + escapeHtml(c.objet || "—") + '</td>' +
        '<td>' + escapeHtml(c.fournisseur || "—") + '</td>' +
        '<td>' + escapeHtml(c.prix ? formaterEuro(parserMontant(c.prix)) : "—") + '</td>' +
        '<td>' + escapeHtml(c.recurrence || "—") + '</td>' +
        '<td><strong>' + formaterEuro(total) + '</strong></td>' +
        '<td class="actions">' +
          '<button type="button" class="btn-secondaire" data-action="modifier" data-id="' + escapeHtml(c.id) + '">&#9998;&#65039;</button> ' +
          '<button type="button" class="btn-danger" data-action="supprimer" data-id="' + escapeHtml(c.id) + '">&#128465;</button>' +
        '</td>' +
      '</tr>';
    }).join("") +
    '<tr class="ligne-auto">' +
      '<td><strong>Achats HT et frais de déplacement</strong></td>' +
      '<td>—</td><td>—</td><td>Année (auto)</td>' +
      '<td><strong>' + formaterEuro(totalAuto) + '</strong></td>' +
      '<td></td>' +
    '</tr>';

    tfoot.innerHTML = '<tr><td colspan="4"><strong>Total</strong></td>' +
      '<td><strong>' + formaterEuro(totalGeneral) + '</strong></td><td></td></tr>' +
      '<tr><td colspan="4">Par Mois</td>' +
      '<td><strong>' + formaterEuro(totalGeneral / 12) + '</strong></td><td></td></tr>';

    remplirFournisseurs();
  }

  tbody.addEventListener("click", function (e) {
    var bouton = e.target.closest("button[data-action]");
    if (!bouton) return;
    var id = bouton.getAttribute("data-id");
    var charges = chargesCourantes();
    var charge = null;
    for (var i = 0; i < charges.length; i++) { if (charges[i].id === id) { charge = charges[i]; break; } }
    if (!charge) return;

    if (bouton.getAttribute("data-action") === "supprimer") {
      if (!confirm("Supprimer cette charge ?")) return;
      if (window.marquerSupprime) window.marquerSupprime(charge); // pierre tombale : ne pourra plus ressusciter
      ecrireJson(CLE_CHARGES, charges.filter(function (c) { return c.id !== id; }));
      renderTable();
      return;
    }

    document.getElementById("charge-id").value = charge.id;
    document.getElementById("c-objet").value = charge.objet || "";
    document.getElementById("c-fournisseur").value = charge.fournisseur || "";
    document.getElementById("c-prix").value = formaterMontantSaisi(charge.prix);
    document.getElementById("c-recurrence").value = charge.recurrence || "Mois";
    document.getElementById("btn-annuler").hidden = false;
    document.getElementById("titre-formulaire").textContent = "Modifier la charge";
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  function viderFormulaire() {
    form.reset();
    document.getElementById("charge-id").value = "";
    document.getElementById("btn-annuler").hidden = true;
    document.getElementById("titre-formulaire").textContent = "Nouvelle charge";
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var id = document.getElementById("charge-id").value;
    var objet = document.getElementById("c-objet").value.trim();
    var prix = document.getElementById("c-prix").value.trim();
    if (!objet || !prix) return;
    var chargeData = {
      objet: objet,
      fournisseur: document.getElementById("c-fournisseur").value.trim(),
      prix: prix,
      recurrence: document.getElementById("c-recurrence").value
    };
    var charges = chargesCourantes();
    if (id) {
      for (var i = 0; i < charges.length; i++) {
        if (charges[i].id === id) { chargeData.id = id; charges[i] = chargeData; break; }
      }
    } else {
      chargeData.id = "charge-" + Date.now();
      charges.push(chargeData);
    }
    ecrireJson(CLE_CHARGES, charges);
    viderFormulaire();
    renderTable();
  });

  document.getElementById("btn-annuler").addEventListener("click", viderFormulaire);

  // ----- Publication directe sur GitHub -----
  function migrerOp(op) {
    var out = {};
    for (var k in op) out[k] = op[k];
    if (!out.client && out.societe) { out.client = out.societe; out.societe = ""; }
    return out;
  }

  function donneesLocales(cle, cleData) {
    var loc = lireJson(cle, null);
    if (loc && loc.length !== undefined) return loc;
    return ((window.AGENDA && window.AGENDA[cleData]) || []).slice();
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
      moisMasques: data.moisMasques || [],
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
      achats: donneesLocales(CLE_ACHATS, "achats"),
      charges: chargesCourantes(),
      ops: (donneesLocales(CLE_OPS, "ops")).map(migrerOp).sort(function (a, b) {
        if (a.date !== b.date) return a.date < b.date ? -1 : 1;
        return (a.id || "") < (b.id || "") ? -1 : 1;
      }),
      prestations: (function () {
        var loc = lireJson("agenda-2027-prestations", null);
        if (loc && loc.length !== undefined) return loc;
        return (((window.AGENDA && window.AGENDA.prestations)) || []).slice();
      })(),
      clients: (data.clients || data.societes || []),
        suppr: (window.listeSupprPubliee ? window.listeSupprPubliee() : []),
      evenements: (window.filtrerSuppr ? window.filtrerSuppr((data.evenements) || []) : ((data.evenements) || [])).filter(function (ev) {
        return !(ev.id && ev.id.indexOf("op:") === 0);
      }).map(function (ev) {
        return {
          id: ev.id, date: ev.date, dateFin: ev.dateFin || "",
          heure: ev.heure || "", titre: ev.titre, lieu: ev.lieu || "",
          categorie: ev.categorie, description: ev.description || ""
        };
      })
    };
    return "// =====================================================================\n" +
      "// DONNÉES DE L'AGENDA — GÉNÉRÉ DEPUIS LA PAGE CHARGES\n" +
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
            message: "Mise à jour des charges depuis la page web",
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
      } else {
        if (erreur) erreur.textContent = "Code incorrect.";
        champ.value = "";
        champ.focus();
      }
    });
  }

  installerVerrouAdmin();
  if (!adminOk()) {
    document.body.classList.add("verrouille");
    var verrou = document.getElementById("verrou");
    if (verrou) verrou.hidden = false;
    var champ = document.getElementById("code-acces");
    if (champ) champ.focus();
    var barre = document.querySelector(".barre-ajout");
    if (barre) barre.remove();
  }

  renderTable();

  // Sélecteur d'année ‹ 2027 › partagé : la ligne « Achats HT et frais de
  // déplacement (auto) » ne compte que les achats de l'année affichée.
  var enteteCharges = document.querySelector("header.site");
  if (enteteCharges && window.injecterSelecteurAnnee) window.injecterSelecteurAnnee(enteteCharges);
  window.anneeAfficheeChangee = function () { renderTable(); };

})();
