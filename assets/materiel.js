(function () {
  "use strict";

  var CLE_ADMIN = "agenda-2027-admin";
  var CLE_TOKEN = "agenda-2027-token";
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
    return !!flag;
  }

  function materielCourant() {
    var loc = lireJson(CLE_MATERIEL, null);
    var liste = (loc && loc.length !== undefined) ? loc : ((window.AGENDA && window.AGENDA.materiel) || []).slice();
    return window.filtrerSupprCles ? window.filtrerSupprCles(liste) : liste;
  }

  function materielTrie() {
    // Du plus récent au plus ancien (date d'achat), puis par libellé.
    return materielCourant().slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date > b.date ? -1 : 1;
      var la = (a.materiel || "").toLowerCase(), lb = (b.materiel || "").toLowerCase();
      return la < lb ? -1 : (la > lb ? 1 : 0);
    });
  }

  function parserMontant(v) {
    if (v == null) return null;
    var s = String(v).replace(/[\s\u20ac]/g, "").replace(",", ".");
    if (!s) return null;
    var n = parseFloat(s);
    return isNaN(n) ? null : n;
  }

  function formaterEuro(n) {
    return n.toFixed(2).replace(".", ",") + " \u20ac";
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

  function classeEtat(etat) {
    if (etat === "En service") return "etat-service";
    if (etat === "Backup") return "etat-backup";
    if (etat === "Sortie") return "etat-sortie";
    return "";
  }

  var form = document.getElementById("form-materiel");
  var tbody = document.getElementById("tbody-materiel");
  var tfoot = document.getElementById("tfoot-materiel");
  var filtreTexte = document.getElementById("filtre-texte");
  var filtreEtat = document.getElementById("filtre-etat");

  function filtresActifs() {
    var t = (filtreTexte.value || "").trim().toLowerCase();
    var e = filtreEtat.value || "";
    return function (m) {
      if (e && (m.etat || "") !== e) return false;
      if (t) {
        var bloc = [(m.materiel || ""), (m.marque || ""), (m.ref || ""), (m.caracteristiques || "")].join(" ").toLowerCase();
        if (bloc.indexOf(t) < 0) return false;
      }
      return true;
    };
  }

  function majTotaux(liste) {
    var ht = 0, tva = 0, ttc = 0;
    liste.forEach(function (m) {
      ht += parserMontant(m.ht) || 0;
      tva += parserMontant(m.tva) || 0;
      ttc += parserMontant(m.ttc) || 0;
    });
    tfoot.innerHTML = '<tr><td colspan="6"><strong>Total affiché</strong></td>' +
      '<td><strong>' + formaterEuro(ttc) + '</strong></td>' +
      '<td><strong>' + formaterEuro(ht) + '</strong></td>' +
      '<td><strong>' + formaterEuro(tva) + '</strong></td><td></td><td></td></tr>';
    document.getElementById("total-ttc").textContent = formaterEuro(ttc);
    document.getElementById("total-tva").textContent = formaterEuro(tva);
  }

  function renderTable() {
    var liste = materielTrie().filter(filtresActifs());
    document.getElementById("compteur").textContent = liste.length;
    tbody.innerHTML = liste.map(function (m, i) {
      var etat = m.etat || "\u2014";
      return '<tr>' +
        '<td><strong>' + (i + 1) + '</strong></td>' +
        '<td><strong>' + escapeHtml(m.materiel || "\u2014") + '</strong></td>' +
        '<td>' + escapeHtml(m.marque || "\u2014") + '</td>' +
        '<td>' + escapeHtml(m.ref || "\u2014") + '</td>' +
        '<td>' + escapeHtml(formaterDate(m.date)) + '</td>' +
        '<td style="max-width:280px;">' + escapeHtml(m.caracteristiques || "\u2014") + '</td>' +
        '<td><strong>' + escapeHtml(m.ttc ? formaterEuro(parserMontant(m.ttc)) : "\u2014") + '</strong></td>' +
        '<td>' + escapeHtml(m.ht ? formaterEuro(parserMontant(m.ht)) : "\u2014") + '</td>' +
        '<td>' + escapeHtml(m.tva ? formaterEuro(parserMontant(m.tva)) : "\u2014") + '</td>' +
        '<td><span class="etat ' + classeEtat(m.etat) + '">' + escapeHtml(etat) + '</span></td>' +
        '<td class="actions">' +
          '<button type="button" class="btn-secondaire" data-action="modifier" data-id="' + escapeHtml(m.id) + '">&#9998;&#65039;</button> ' +
          '<button type="button" class="btn-danger" data-action="supprimer" data-id="' + escapeHtml(m.id) + '">&#128465;</button>' +
        '</td>' +
      '</tr>';
    }).join("");
    majTotaux(liste);
  }

  tbody.addEventListener("click", function (e) {
    var bouton = e.target.closest("button[data-action]");
    if (!bouton) return;
    var id = bouton.getAttribute("data-id");
    var liste = materielCourant();
    var mat = null;
    for (var i = 0; i < liste.length; i++) { if (liste[i].id === id) { mat = liste[i]; break; } }
    if (!mat) return;

    if (bouton.getAttribute("data-action") === "supprimer") {
      if (!confirm("Supprimer « " + (mat.materiel || "cet élément") + " » de la liste ?")) return;
      if (window.marquerSupprime) window.marquerSupprime(mat); // pierre tombale : ne pourra plus ressusciter
      ecrireJson(CLE_MATERIEL, liste.filter(function (m) { return m.id !== id; }));
      renderTable();
      return;
    }

    document.getElementById("mat-id").value = mat.id;
    document.getElementById("m-materiel").value = mat.materiel || "";
    document.getElementById("m-marque").value = mat.marque || "";
    document.getElementById("m-ref").value = mat.ref || "";
    document.getElementById("m-date").value = mat.date || "";
    document.getElementById("m-caracs").value = mat.caracteristiques || "";
    document.getElementById("m-ht").value = mat.ht || "";
    document.getElementById("m-tva").value = mat.tva || "";
    document.getElementById("m-ttc").value = mat.ttc || "";
    document.getElementById("m-etat").value = mat.etat || "En service";
    document.getElementById("btn-annuler").hidden = false;
    document.getElementById("titre-formulaire").textContent = "Modifier le matériel";
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  function viderFormulaire() {
    form.reset();
    document.getElementById("mat-id").value = "";
    document.getElementById("btn-annuler").hidden = true;
    document.getElementById("titre-formulaire").textContent = "Nouveau matériel";
  }

  function majMontants(source) {
    var ht = document.getElementById("m-ht").value;
    var tva = document.getElementById("m-tva").value;
    var ttc = document.getElementById("m-ttc").value;
    if (source === "ht") {
      if (tva) document.getElementById("m-ttc").value = (parserMontant(ht) + parserMontant(tva)).toFixed(2).replace(".", ",");
      else if (ttc) document.getElementById("m-tva").value = (parserMontant(ttc) - parserMontant(ht)).toFixed(2).replace(".", ",");
    } else if (source === "tva") {
      if (ht) document.getElementById("m-ttc").value = (parserMontant(ht) + parserMontant(tva)).toFixed(2).replace(".", ",");
      else if (ttc) document.getElementById("m-ht").value = (parserMontant(ttc) - parserMontant(tva)).toFixed(2).replace(".", ",");
    } else if (source === "ttc") {
      if (ht) document.getElementById("m-tva").value = (parserMontant(ttc) - parserMontant(ht)).toFixed(2).replace(".", ",");
      else if (tva) document.getElementById("m-ht").value = (parserMontant(ttc) - parserMontant(tva)).toFixed(2).replace(".", ",");
    }
  }

  ["m-ht", "m-tva", "m-ttc"].forEach(function (id) {
    document.getElementById(id).addEventListener("input", function () {
      majMontants(id.replace("m-", ""));
    });
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var id = document.getElementById("mat-id").value;
    var nom = document.getElementById("m-materiel").value.trim();
    if (!nom) return;
    var mat = {
      materiel: nom,
      marque: document.getElementById("m-marque").value.trim(),
      ref: document.getElementById("m-ref").value.trim(),
      date: document.getElementById("m-date").value,
      caracteristiques: document.getElementById("m-caracs").value.trim(),
      ht: document.getElementById("m-ht").value.trim(),
      tva: document.getElementById("m-tva").value.trim(),
      ttc: document.getElementById("m-ttc").value.trim(),
      etat: document.getElementById("m-etat").value || "En service"
    };
    var liste = materielCourant();
    if (id) {
      mat.id = id;
      for (var i = 0; i < liste.length; i++) {
        if (liste[i].id === id) { liste[i] = mat; break; }
      }
    } else {
      mat.id = "mat-" + Date.now();
      liste.push(mat);
    }
    ecrireJson(CLE_MATERIEL, liste);
    viderFormulaire();
    renderTable();
  });

  document.getElementById("btn-annuler").addEventListener("click", viderFormulaire);
  filtreTexte.addEventListener("input", renderTable);
  filtreEtat.addEventListener("change", renderTable);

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
      achats: (function () {
        var loc = lireJson("agenda-2027-achats", null);
        var liste = (loc && loc.length !== undefined) ? loc : ((data && data.achats) || []).slice();
        return (window.filtrerSupprCles ? window.filtrerSupprCles(liste) : liste).slice().sort(function (a, b) {
          if (a.date !== b.date) return a.date < b.date ? -1 : 1;
          return (a.id || "") < (b.id || "") ? -1 : 1;
        });
      })(),
      charges: (function () {
        var loc = lireJson("agenda-2027-charges", null);
        if (loc && loc.length !== undefined) return loc;
        return ((window.AGENDA && window.AGENDA.charges) || []).slice();
      })(),
      materiel: materielTrie(),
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
      "// DONNÉES DE L'AGENDA — GÉNÉRÉ DEPUIS LA PAGE MATERIEL\n" +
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
            message: "Mise à jour du matériel depuis la page web",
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
        else alert("\u2705 Publié sur GitHub !\n\nLes visiteurs verront la mise à jour dans environ 1 minute.");
      })
      .catch(function (err) {
        if (silencieux) { if (window.autoPublieTermine) window.autoPublieTermine("erreur", err && err.message); }
        else alert("Publication impossible : " + err.message + "\n\nLe jeton mémorisé a été effacé : il sera redemandé au prochain essai.");
        if (!(err && err.message && err.message.indexOf("p\u00e9rim\u00e9e") !== -1)) {
          try { localStorage.removeItem(CLE_TOKEN); } catch (e2) { /* ignore */ }
        }
      })
      .then(function () {
        bouton.disabled = false;
        bouton.textContent = "\u2b06 Publier sur GitHub";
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

})();
