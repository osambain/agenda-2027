(function () {
  "use strict";

  var CLE_ADMIN = "agenda-2027-admin";
  var CLE_TOKEN = "agenda-2027-token";
  var CLE_OPS = "agenda-2027-ops";
  var CLE_SOCIETES = "agenda-2027-societes";
  var CLE_SUPPR = "agenda-2027-suppr";

  function lireJson(cle, defaut) {
    try {
      var v = JSON.parse(localStorage.getItem(cle));
      return v == null ? defaut : v;
    } catch (e) { return defaut; }
  }

  function ecrireJson(cle, valeur) {
    try { localStorage.setItem(cle, JSON.stringify(valeur)); } catch (e) { /* ignore */ }
  }

  function codeAdminValeur() { return String((window.AGENDA && window.AGENDA.codeAdmin) || "").trim(); }

  function adminOk() {
    var code = codeAdminValeur();
    if (!code) return false;
    try { return localStorage.getItem(CLE_ADMIN) === code; } catch (e) { return false; }
  }

  function opsCourantes() {
    var loc = lireJson(CLE_OPS, null);
    if (loc && loc.length !== undefined) return loc;
    return ((window.AGENDA && window.AGENDA.ops) || []).slice();
  }

  function enregistrerOps(liste) { ecrireJson(CLE_OPS, liste); }

  var CHAMPS_SOCIETE = ["contact", "ville", "lieu", "region", "forfait", "frais"];

  function normaliserSociete(s) {
    if (typeof s === "string") s = { nom: s };
    var out = { nom: s.nom || "" };
    CHAMPS_SOCIETE.forEach(function (cle) { out[cle] = s[cle] || ""; });
    return out;
  }

  function societesCourantes() {
    var base = ((window.AGENDA && window.AGENDA.societes) || []).map(normaliserSociete);
    var loc = lireJson(CLE_SOCIETES, null);
    if (loc) {
      loc.map(normaliserSociete).forEach(function (s) {
        for (var i = 0; i < base.length; i++) {
          if (base[i].nom === s.nom) { base[i] = s; return; }
        }
        base.push(s);
      });
    }
    return base;
  }

  function trouverSociete(nom) {
    if (!nom) return null;
    var liste = societesCourantes();
    for (var i = 0; i < liste.length; i++) {
      if (liste[i].nom === nom) return liste[i];
    }
    return null;
  }

  function enregistrerSociete(s) {
    var liste = societesCourantes();
    var trouve = false;
    for (var i = 0; i < liste.length; i++) {
      if (liste[i].nom === s.nom) { liste[i] = s; trouve = true; break; }
    }
    if (!trouve) liste.push(s);
    ecrireJson(CLE_SOCIETES, liste);
  }

  function remplirChampsSociete(nom) {
    var s = trouverSociete(nom);
    CHAMPS_SOCIETE.forEach(function (cle) {
      var el = document.getElementById("op-" + cle);
      if (el) el.value = s ? (s[cle] || "") : "";
    });
  }

  function collecterChampsSociete() {
    var vals = {};
    CHAMPS_SOCIETE.forEach(function (cle) {
      var el = document.getElementById("op-" + cle);
      vals[cle] = el ? el.value.trim() : "";
    });
    return vals;
  }

  function opsTriees() {
    return opsCourantes().slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return (a.dateFin || "") < (b.dateFin || "") ? -1 : 1;
    });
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

  var form = document.getElementById("form-op");
  var tbody = document.getElementById("tbody-ops");

  function remplirSocietes(selection) {
    var select = document.getElementById("op-societe");
    select.innerHTML = '<option value="">— Choisir —</option>' + societesCourantes().map(function (s) {
      return '<option value="' + escapeHtml(s.nom) + '">' + escapeHtml(s.nom) + '</option>';
    }).join("");
    if (selection) select.value = selection;
  }

  function viderFormulaire() {
    form.reset();
    document.getElementById("op-id").value = "";
    document.getElementById("btn-annuler").hidden = true;
    document.getElementById("titre-formulaire").textContent = "Nouvelle OP";
    remplirSocietes("");
    remplirChampsSociete("");
  }

  function renderTable() {
    var ops = opsTriees();
    document.getElementById("compteur").textContent = ops.length;
    tbody.innerHTML = ops.map(function (op, i) {
      return '<tr>' +
        '<td><strong>' + (i + 1) + '</strong></td>' +
        '<td>' + escapeHtml(formaterDate(op.date)) + '</td>' +
        '<td>' + escapeHtml(formaterDate(op.dateFin) || "—") + '</td>' +
        '<td>' + escapeHtml(op.societe || "—") + '</td>' +
        '<td>' + escapeHtml(op.contact || "—") + '</td>' +
        '<td>' + escapeHtml(op.ville || "—") + '</td>' +
        '<td>' + escapeHtml(op.forfait || "—") + '</td>' +
        '<td>' + escapeHtml(op.frais || "—") + '</td>' +
        '<td>' + escapeHtml(op.facture || "à venir") + '</td>' +
        '<td class="actions">' +
          '<button type="button" class="btn-secondaire" data-action="modifier" data-id="' + escapeHtml(op.id) + '">✏️</button> ' +
          '<button type="button" class="btn-danger" data-action="supprimer" data-id="' + escapeHtml(op.id) + '">🗑</button>' +
        '</td>' +
      '</tr>';
    }).join("");
  }

  tbody.addEventListener("click", function (e) {
    var bouton = e.target.closest("button[data-action]");
    if (!bouton) return;
    var id = bouton.getAttribute("data-id");
    var ops = opsCourantes();
    var op = null;
    for (var i = 0; i < ops.length; i++) { if (ops[i].id === id) { op = ops[i]; break; } }
    if (!op) return;

    if (bouton.getAttribute("data-action") === "supprimer") {
      if (!confirm("Supprimer cette OP ?\n\nLa numérotation des OP suivantes sera recalculée.")) return;
      enregistrerOps(ops.filter(function (o) { return o.id !== id; }));
      try {
        var suppr = lireJson(CLE_SUPPR, []);
        suppr.push("op:" + id);
        ecrireJson(CLE_SUPPR, suppr);
      } catch (err) { /* ignore */ }
      renderTable();
      return;
    }

    document.getElementById("op-id").value = op.id;
    document.getElementById("op-date").value = op.date || "";
    document.getElementById("op-datefin").value = op.dateFin || "";
    document.getElementById("op-facture").value = op.facture || "";
    document.getElementById("op-commentaire").value = op.commentaire || "";
    remplirSocietes(op.societe || "");
    CHAMPS_SOCIETE.forEach(function (cle) {
      var el = document.getElementById("op-" + cle);
      if (el) el.value = op[cle] || "";
    });
    document.getElementById("btn-annuler").hidden = false;
    document.getElementById("titre-formulaire").textContent = "Modifier l'OP n° " + (opsTriees().indexOf(op) + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var id = document.getElementById("op-id").value;
    var date = document.getElementById("op-date").value;
    var dateFin = document.getElementById("op-datefin").value;
    var societe = document.getElementById("op-societe").value;
    var facture = document.getElementById("op-facture").value.trim();
    var commentaire = document.getElementById("op-commentaire").value.trim();
    var extra = collecterChampsSociete();
    if (!date) return;
    if (dateFin && dateFin < date) {
      alert("Le dernier jour doit être postérieur ou égal au premier jour.");
      return;
    }
    var ops = opsCourantes();
    if (id) {
      for (var i = 0; i < ops.length; i++) {
        if (ops[i].id === id) {
          ops[i].date = date; ops[i].dateFin = dateFin; ops[i].societe = societe;
          ops[i].facture = facture; ops[i].commentaire = commentaire;
          CHAMPS_SOCIETE.forEach(function (cle) { ops[i][cle] = extra[cle]; });
          break;
        }
      }
    } else {
      var nouvelle = { id: "op-" + Date.now(), date: date, dateFin: dateFin, facture: facture, societe: societe, commentaire: commentaire };
      CHAMPS_SOCIETE.forEach(function (cle) { nouvelle[cle] = extra[cle]; });
      ops.push(nouvelle);
    }
    enregistrerOps(ops);
    viderFormulaire();
    renderTable();
  });

  document.getElementById("btn-annuler").addEventListener("click", viderFormulaire);

  document.getElementById("op-societe").addEventListener("change", function () {
    remplirChampsSociete(this.value);
  });

  document.getElementById("btn-nouvelle-societe").addEventListener("click", function () {
    var nom = prompt("Nouvelle société cliente :");
    if (nom == null) return;
    nom = nom.trim();
    if (!nom) return;
    if (trouverSociete(nom)) {
      alert("Cette société existe déjà dans la liste.");
      remplirSocietes(nom);
      remplirChampsSociete(nom);
      return;
    }
    var loc = lireJson(CLE_SOCIETES, []);
    loc.push(normaliserSociete({ nom: nom }));
    ecrireJson(CLE_SOCIETES, loc);
    remplirSocietes(nom);
    remplirChampsSociete(nom);
  });

  document.getElementById("btn-memoriser-societe").addEventListener("click", function () {
    var nom = document.getElementById("op-societe").value;
    if (!nom) {
      alert("Choisissez d'abord une société dans la liste.");
      return;
    }
    var s = trouverSociete(nom) || { nom: nom };
    var extra = collecterChampsSociete();
    CHAMPS_SOCIETE.forEach(function (cle) { s[cle] = extra[cle]; });
    enregistrerSociete(s);
    alert("Fiche société « " + nom + " » enregistrée.\n\nCes informations rempliront automatiquement les prochaines OP de cette société.");
  });

  // ----- Publication directe sur GitHub -----
  function construireContenuData() {
    var data = window.AGENDA;
    var exportData = {
      titre: data.titre,
      annee: data.annee,
      codeAcces: data.codeAcces,
      codeAdmin: data.codeAdmin,
      moisMasques: data.moisMasques || [],
      categories: data.categories,
      ops: opsTriees().map(function (op) {
        var out = { id: op.id, date: op.date, dateFin: op.dateFin || "", facture: op.facture || "", societe: op.societe || "", commentaire: op.commentaire || "" };
        CHAMPS_SOCIETE.forEach(function (cle) { out[cle] = op[cle] || ""; });
        return out;
      }),
      societes: societesCourantes(),
      evenements: ((data.evenements) || []).map(function (ev) {
        return {
          id: ev.id, date: ev.date, dateFin: ev.dateFin || "",
          heure: ev.heure || "", titre: ev.titre, lieu: ev.lieu || "",
          categorie: ev.categorie, description: ev.description || ""
        };
      })
    };
    return "// =====================================================================\n" +
      "// DONNÉES DE L'AGENDA — GÉNÉRÉ DEPUIS LES FICHES OP\n" +
      "// =====================================================================\n\n" +
      "window.AGENDA = " + JSON.stringify(exportData, null, 2) + ";\n";
  }

  function obtenirToken() {
    var token = "";
    try { token = localStorage.getItem(CLE_TOKEN) || ""; } catch (e) { /* ignore */ }
    if (token) return token;
    var saisie = prompt("Publication directe sur GitHub\n\nCollez votre jeton d'accès personnel (github_pat_...).\nIl sera stocké uniquement sur cet appareil.");
    if (saisie == null) return null;
    token = saisie.trim();
    if (!token) return null;
    try { localStorage.setItem(CLE_TOKEN, token); } catch (e) { /* ignore */ }
    return token;
  }

  document.getElementById("btn-export").addEventListener("click", function () {
    var token = obtenirToken();
    if (!token) return;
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
          message: "Mise à jour des fiches OP depuis la page web",
          content: btoa(unescape(encodeURIComponent(contenu)))
        };
        if (rep.ok && rep.json.sha) corps.sha = rep.json.sha;
        return fetch(url, { method: "PUT", headers: entetes, body: JSON.stringify(corps) })
          .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, json: j }; }); });
      })
      .then(function (rep) {
        if (!rep.ok) throw new Error(rep.json.message || "Échec de la publication");
        alert("✅ Publié sur GitHub !\n\nLes visiteurs verront la mise à jour dans environ 1 minute.");
      })
      .catch(function (err) {
        alert("Publication impossible : " + err.message + "\n\nLe jeton mémorisé a été effacé : il sera redemandé au prochain essai.");
        try { localStorage.removeItem(CLE_TOKEN); } catch (e) { /* ignore */ }
      })
      .then(function () {
        bouton.disabled = false;
        bouton.textContent = "⬆ Publier sur GitHub";
      });
  });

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
    document.getElementById("op-date").value = dateInitiale;
    document.getElementById("op-datefin").value = dateInitiale;
  }

  remplirSocietes("");
  renderTable();
})();
