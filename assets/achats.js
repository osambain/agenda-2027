(function () {
  "use strict";

  var CLE_ADMIN = "agenda-2027-admin";
  var CLE_TOKEN = "agenda-2027-token";
  var CLE_ACHATS = "agenda-2027-achats";
  var CLE_CHARGES = "agenda-2027-charges";
  var CLE_MATERIEL = "agenda-2027-materiel";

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

  function achatsCourants() {
    var loc = lireJson(CLE_ACHATS, null);
    var liste = (loc && loc.length !== undefined) ? loc : ((window.AGENDA && window.AGENDA.achats) || []).slice();
    return window.filtrerSupprCles ? window.filtrerSupprCles(liste) : liste;
  }

  function materielCourant() {
    var loc = lireJson(CLE_MATERIEL, null);
    var liste = (loc && loc.length !== undefined) ? loc : ((window.AGENDA && window.AGENDA.materiel) || []).slice();
    return window.filtrerSupprCles ? window.filtrerSupprCles(liste) : liste;
  }

  function achatsTriees() {
    return achatsCourants().slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return (a.id || "") < (b.id || "") ? -1 : 1;
    });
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

  function escapeHtml(t) {
    return String(t == null ? "" : t)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  var form = document.getElementById("form-achat");
  var tbody = document.getElementById("tbody-achats");
  var tfoot = document.getElementById("tfoot-achats");

  function majTotaux(achats) {
    var ht = 0, tva = 0, ttc = 0;
    achats.forEach(function (a) {
      ht += parserMontant(a.ht) || 0;
      tva += parserMontant(a.tva) || 0;
      ttc += parserMontant(a.ttc) || 0;
    });
    tfoot.innerHTML = '<tr><td colspan="4"><strong>Total</strong></td>' +
      '<td><strong>' + formaterEuro(ht) + '</strong></td>' +
      '<td><strong>' + formaterEuro(tva) + '</strong></td>' +
      '<td><strong>' + formaterEuro(ttc) + '</strong></td><td></td></tr>';
    document.getElementById("total-tva").textContent = formaterEuro(tva);
  }

  function remplirFournisseurs() {
    var dl = document.getElementById("liste-fournisseurs");
    if (!dl) return;
    var noms = [];
    achatsCourants().forEach(function (a) {
      var f = (a.fournisseur || "").trim();
      if (f && noms.indexOf(f) < 0) noms.push(f);
    });
    dl.innerHTML = noms.map(function (n) {
      return '<option value="' + escapeHtml(n) + '">';
    }).join("");
  }

  // Année affichée : celle du sélecteur ‹ 2027 › (partagée entre les pages).
  function anneeAffichee() {
    if (window.anneeAgendaLocale) return window.anneeAgendaLocale();
    return (window.AGENDA && Number(window.AGENDA.annee)) || 2027;
  }
  function anneeDe(iso) { return parseInt(String(iso || "").slice(0, 4), 10) || 0; }
  // La table ne montre que les achats de l'année affichée (les achats sans
  // date restent visibles, ils ne sont pas rattachables à une année).
  function achatsDeLAnnee(liste) {
    var an = anneeAffichee();
    return (liste || []).filter(function (a) {
      return !a || !a.date || !anneeDe(a.date) || anneeDe(a.date) === an;
    });
  }

  function renderTable() {
    var achats = achatsDeLAnnee(achatsTriees());
    document.getElementById("compteur").textContent = achats.length;
    tbody.innerHTML = achats.map(function (a, i) {
      return '<tr>' +
        '<td><strong>' + (i + 1) + '</strong></td>' +
        '<td>' + escapeHtml(formaterDate(a.date)) + '</td>' +
        '<td>' + escapeHtml(a.objet || "—") + '</td>' +
        '<td>' + escapeHtml(a.fournisseur || "—") + '</td>' +
        '<td>' + escapeHtml(a.ht ? formaterEuro(parserMontant(a.ht)) : "—") + '</td>' +
        '<td>' + escapeHtml(a.tva ? formaterEuro(parserMontant(a.tva)) : "—") + '</td>' +
        '<td><strong>' + escapeHtml(a.ttc ? formaterEuro(parserMontant(a.ttc)) : "—") + '</strong></td>' +
        '<td class="actions">' +
          '<button type="button" class="btn-secondaire" data-action="modifier" data-id="' + escapeHtml(a.id) + '">&#9998;&#65039;</button> ' +
          '<button type="button" class="btn-danger" data-action="supprimer" data-id="' + escapeHtml(a.id) + '">&#128465;</button>' +
        '</td>' +
      '</tr>';
    }).join("");
    majTotaux(achats);
    remplirFournisseurs();
  }

  tbody.addEventListener("click", function (e) {
    var bouton = e.target.closest("button[data-action]");
    if (!bouton) return;
    var id = bouton.getAttribute("data-id");
    var achats = achatsCourants();
    var achat = null;
    for (var i = 0; i < achats.length; i++) { if (achats[i].id === id) { achat = achats[i]; break; } }
    if (!achat) return;

    if (bouton.getAttribute("data-action") === "supprimer") {
      if (!confirm("Supprimer cet achat ?")) return;
      if (window.marquerSupprime) window.marquerSupprime(achat); // pierre tombale : ne pourra plus ressusciter
      ecrireJson(CLE_ACHATS, achats.filter(function (a) { return a.id !== id; }));
      renderTable();
      return;
    }

    document.getElementById("achat-id").value = achat.id;
    document.getElementById("a-date").value = achat.date || "";
    document.getElementById("a-objet").value = achat.objet || "";
    document.getElementById("a-fournisseur").value = achat.fournisseur || "";
    document.getElementById("a-ht").value = achat.ht || "";
    document.getElementById("a-tva").value = achat.tva || "";
    document.getElementById("a-ttc").value = achat.ttc || "";
    var ligneMat = document.getElementById("ligne-materiel");
    if (ligneMat) ligneMat.hidden = true; // la case ne sert qu'à la création
    document.getElementById("btn-annuler").hidden = false;
    document.getElementById("titre-formulaire").textContent = "Modifier l'achat";
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  function viderFormulaire() {
    form.reset();
    document.getElementById("achat-id").value = "";
    document.getElementById("btn-annuler").hidden = true;
    var ligneMat = document.getElementById("ligne-materiel");
    if (ligneMat) { ligneMat.hidden = false; document.getElementById("a-materiel").checked = false; }
    document.getElementById("titre-formulaire").textContent = "Nouvel achat";
  }

  function majMontants(source) {
    var ht = document.getElementById("a-ht").value;
    var tva = document.getElementById("a-tva").value;
    var ttc = document.getElementById("a-ttc").value;
    if (source === "ht") {
      if (tva) document.getElementById("a-ttc").value = (parserMontant(ht) + parserMontant(tva)).toFixed(2).replace(".", ",");
      else if (ttc) document.getElementById("a-tva").value = (parserMontant(ttc) - parserMontant(ht)).toFixed(2).replace(".", ",");
    } else if (source === "tva") {
      if (ht) document.getElementById("a-ttc").value = (parserMontant(ht) + parserMontant(tva)).toFixed(2).replace(".", ",");
      else if (ttc) document.getElementById("a-ht").value = (parserMontant(ttc) - parserMontant(tva)).toFixed(2).replace(".", ",");
    } else if (source === "ttc") {
      if (ht) document.getElementById("a-tva").value = (parserMontant(ttc) - parserMontant(ht)).toFixed(2).replace(".", ",");
      else if (tva) document.getElementById("a-ht").value = (parserMontant(ttc) - parserMontant(tva)).toFixed(2).replace(".", ",");
    }
  }

  ["a-ht", "a-tva", "a-ttc"].forEach(function (id) {
    document.getElementById(id).addEventListener("input", function () {
      majMontants(id.replace("a-", ""));
    });
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var id = document.getElementById("achat-id").value;
    var date = document.getElementById("a-date").value;
    if (!date) return;
    var achatData = {
      date: date,
      objet: document.getElementById("a-objet").value.trim(),
      fournisseur: document.getElementById("a-fournisseur").value.trim(),
      ht: document.getElementById("a-ht").value.trim(),
      tva: document.getElementById("a-tva").value.trim(),
      ttc: document.getElementById("a-ttc").value.trim()
    };
    var achats = achatsCourants();
    if (id) {
      for (var i = 0; i < achats.length; i++) {
        if (achats[i].id === id) { achatData.id = id; achats[i] = achatData; break; }
      }
    } else {
      achatData.id = "achat-" + Date.now();
      achats.push(achatData);
      // Matériel pro : si la case est cochée, l'achat rejoint aussi la page Matériel.
      var caseMat = document.getElementById("a-materiel");
      if (caseMat && caseMat.checked) {
        var matListe = materielCourant();
        matListe.push({
          id: "mat-" + Date.now(),
          materiel: achatData.objet || "Matériel",
          marque: achatData.fournisseur || "",
          ref: "",
          date: achatData.date,
          caracteristiques: "",
          ht: achatData.ht || "",
          tva: achatData.tva || "",
          ttc: achatData.ttc || "",
          etat: "En service"
        });
        ecrireJson(CLE_MATERIEL, matListe);
      }
    }
    ecrireJson(CLE_ACHATS, achats);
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
      achats: achatsTriees(),
      materiel: (function () {
        var loc = lireJson(CLE_MATERIEL, null);
        var liste = (loc && loc.length !== undefined) ? loc : ((window.AGENDA && window.AGENDA.materiel) || []).slice();
        liste = window.filtrerSupprCles ? window.filtrerSupprCles(liste) : liste;
        return liste.slice().sort(function (a, b) {
          if (a.date !== b.date) return a.date > b.date ? -1 : 1;
          var la = (a.materiel || "").toLowerCase(), lb = (b.materiel || "").toLowerCase();
          return la < lb ? -1 : (la > lb ? 1 : 0);
        });
      })(),
      charges: (function () {
        var loc = lireJson(CLE_CHARGES, null);
        if (loc && loc.length !== undefined) return loc;
        return ((window.AGENDA && window.AGENDA.charges) || []).slice();
      })(),
      ops: (((data.ops) || []).map(migrerOp)).sort(function (a, b) {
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
      "// DONNÉES DE L'AGENDA — GÉNÉRÉ DEPUIS LA PAGE ACHATS\n" +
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
            message: "Mise à jour des achats depuis la page web",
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

  var params = new URLSearchParams(window.location.search);
  var dateInitiale = params.get("date");
  if (dateInitiale) {
    document.getElementById("a-date").value = dateInitiale;
  }

  renderTable();

  // Sélecteur d'année ‹ 2027 › partagé : la table et les totaux ne montrent
  // que les achats de l'année affichée.
  var enteteAchats = document.querySelector("header.site");
  if (enteteAchats && window.injecterSelecteurAnnee) window.injecterSelecteurAnnee(enteteAchats);
  window.anneeAfficheeChangee = function () { renderTable(); };

})();
