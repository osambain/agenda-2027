(function () {
  "use strict";

  var CLE_ADMIN = "agenda-2027-admin";
  var CLE_TOKEN = "agenda-2027-token";
  var CLE_PRESTATIONS = "agenda-2027-prestations";
  var CLE_SOCIETES = "agenda-2027-societes";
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

  // ===== Données =====

  function prestationsCourantes() {
    var loc = lireJson(CLE_PRESTATIONS, null);
    var liste = (loc && loc.length !== undefined) ? loc : ((window.AGENDA && window.AGENDA.prestations) || []).slice();
    return window.filtrerSupprCles ? window.filtrerSupprCles(liste) : liste;
  }

  function clientsFiches() {
    var base = ((window.AGENDA && (window.AGENDA.clients || window.AGENDA.societes)) || []).map(function (c) {
      return typeof c === "string" ? { nom: c } : c;
    }).filter(function (c) { return c && c.nom; });
    var loc = lireJson(CLE_SOCIETES, null);
    if (loc) {
      loc.forEach(function (c) {
        if (!c || !c.nom) return;
        // La fiche LOCALE (avec contact, adresse…) REMPLACE la version publiée :
        // sinon une fiche modifiée resterait invisible dans le tableau.
        var remplace = false;
        for (var i = 0; i < base.length; i++) {
          if (base[i].nom === c.nom) { base[i] = c; remplace = true; break; }
        }
        if (!remplace) base.push(c);
      });
    }
    return window.filtrerSupprCles ? window.filtrerSupprCles(base) : base;
  }

  // Liste des clients pour le sélecteur : fiches clients + noms déjà utilisés
  // dans le catalogue (pour ne jamais perdre une prestation de la vue).
  function clientsPourSelect() {
    var noms = [];
    function ajouter(nom) {
      if (!nom) return;
      for (var i = 0; i < noms.length; i++) { if (noms[i] === nom) return; }
      noms.push(nom);
    }
    clientsFiches().forEach(function (c) { ajouter(c.nom); });
    prestationsCourantes().forEach(function (p) { ajouter(p.client); });
    return noms.sort(function (a, b) { return a.localeCompare(b); });
  }

  // ===== Fiches clients (contact, facturation) =====

  // Champs de contact propres au client (jamais recopiés sur les OP).
  var CHAMPS_CONTACT = ["contact", "adresseFacturation", "mail", "telephone"];

  function trouverFicheClient(nom) {
    if (!nom) return null;
    var liste = clientsFiches();
    for (var i = 0; i < liste.length; i++) { if (liste[i].nom === nom) return liste[i]; }
    return null;
  }

  function remplirSelectFicheClient(selection) {
    var sel = document.getElementById("c-client");
    if (!sel) return;
    var courant = selection != null ? selection : sel.value;
    sel.innerHTML = '<option value="">— Choisir un client —</option>' +
      clientsPourSelect().map(function (nom) {
        return '<option value="' + escapeHtml(nom) + '">' + escapeHtml(nom) + '</option>';
      }).join("");
    sel.value = courant || "";
  }

  function remplirChampsFicheClient(nom) {
    var c = trouverFicheClient(nom);
    CHAMPS_CONTACT.forEach(function (cle) {
      var el = document.getElementById("c-" + cle);
      if (el) el.value = c ? (c[cle] || "") : "";
    });
  }

  function renderTableClients() {
    var tbody = document.getElementById("tbody-clients");
    if (!tbody) return;
    var liste = clientsFiches().slice().sort(function (a, b) {
      return (a.nom || "").localeCompare(b.nom || "");
    });
    if (!liste.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="vide">Aucune fiche client. Créez un client ci-dessus.</td></tr>';
      return;
    }
    tbody.innerHTML = liste.map(function (c) {
      return '<tr>' +
        '<td><strong>' + escapeHtml(c.nom || "—") + '</strong></td>' +
        '<td>' + escapeHtml(c.contact || "—") + '</td>' +
        '<td>' + escapeHtml(c.adresseFacturation || "—") + '</td>' +
        '<td>' + escapeHtml(c.mail || "—") + '</td>' +
        '<td>' + escapeHtml(c.telephone || "—") + '</td>' +
        '<td class="actions">' +
          '<button type="button" class="btn-secondaire" data-action="modifier-client" data-nom="' + escapeHtml(c.nom || "") + '">✏️</button> ' +
          '<button type="button" class="btn-danger" data-action="supprimer-client" data-nom="' + escapeHtml(c.nom || "") + '" title="Supprimer cette fiche client">🗑</button>' +
        '</td>' +
      '</tr>';
    }).join("");
  }

  function viderFicheClient() {
    remplirSelectFicheClient("");
    remplirChampsFicheClient("");
  }

  var formClient = document.getElementById("form-client");
  if (formClient) formClient.addEventListener("submit", function (e) {
    e.preventDefault();
    var nom = document.getElementById("c-client").value.trim();
    if (!nom) { alert("Choisissez un client (ou créez-en un avec « + Nouveau client »)."); return; }
    // On PART de la fiche existante (société, forfait, frais…) pour ne rien écraser,
    // puis on met à jour uniquement les champs de contact.
    var c = {};
    var existante = trouverFicheClient(nom);
    if (existante) { for (var k in existante) { if (existante.hasOwnProperty(k)) c[k] = existante[k]; } }
    c.nom = nom;
    // Nouvelle fiche : un identifiant unique, pour que sa suppression future
    // ne soit jamais confondue avec celle d'un ancien client du même nom.
    if (!existante && !c.id) { c.id = "cli-" + Date.now(); }
    // si ce client avait été supprimé puis recréé, on lève sa pierre tombale
    if (window.retirerSupprime) { try { window.retirerSupprime({ nom: nom }); } catch (eR) { /* ignore */ } }
    CHAMPS_CONTACT.forEach(function (cle) {
      var el = document.getElementById("c-" + cle);
      c[cle] = el ? el.value.trim() : "";
    });
    var liste = clientsFiches();
    var trouve = false;
    for (var i = 0; i < liste.length; i++) {
      if (liste[i].nom === nom) { liste[i] = c; trouve = true; break; }
    }
    if (!trouve) liste.push(c);
    ecrireJson(CLE_SOCIETES, liste);
    alert("Fiche client « " + nom + " » enregistrée.\n\nPubliez pour que les infos soient visibles dans l'export Excel sur tous vos appareils.");
    renderTableClients();
    remplirSelectFicheClient(nom);
    remplirClients(); // le sélecteur du catalogue reste à jour
  });

  var btnNouveauClient = document.getElementById("btn-nouveau-client");
  if (btnNouveauClient) btnNouveauClient.addEventListener("click", function () {
    var nom = prompt("Nom du nouveau client :", "");
    if (!nom) return;
    nom = nom.trim();
    if (!nom) return;
    remplirSelectFicheClient(nom);
    remplirChampsFicheClient("");
    document.getElementById("c-client").value = nom;
    document.getElementById("c-contact").focus();
  });

  document.getElementById("c-client").addEventListener("change", function () {
    remplirChampsFicheClient(this.value);
  });

  document.getElementById("tbody-clients").addEventListener("click", function (e) {
    var btnMod = e.target.closest ? e.target.closest("button[data-action='modifier-client']") : null;
    if (btnMod) {
      var nomMod = btnMod.getAttribute("data-nom");
      remplirSelectFicheClient(nomMod);
      remplirChampsFicheClient(nomMod);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    var btnSup = e.target.closest ? e.target.closest("button[data-action='supprimer-client']") : null;
    if (btnSup) supprimerClient(btnSup.getAttribute("data-nom"));
  });

  // Suppression d'une fiche client (🗑). Les prestations et OP existantes ne
  // sont PAS supprimées : on prévient simplement si le client est utilisé.
  function supprimerClient(nom) {
    if (!nom) return;
    var nbPrestations = prestationsCourantes().filter(function (p) { return p.client === nom; }).length;
    var nbOps = (function () {
      var loc = lireJson(CLE_OPS, null);
      var ops = (loc && loc.length !== undefined) ? loc : ((window.AGENDA && window.AGENDA.ops) || []);
      return ops.filter(function (o) { return o.client === nom; }).length;
    })();
    var message = "Supprimer la fiche client « " + nom + " » ?";
    if (nbPrestations || nbOps) {
      message += "\n\n⚠️ Ce client est utilisé par " + nbPrestations + " prestation(s) et " + nbOps + " OP(s).\n" +
        "Sa fiche sera supprimée, mais les prestations et les OP ne seront pas touchées.";
    }
    if (!confirm(message)) return;
    if (window.marquerSupprime) window.marquerSupprime({ nom: nom }); // pierre tombale : ne pourra plus ressusciter
    // On part de la liste fusionnée (locale + publiée) pour que la suppression
    // vaille aussi pour un client qui n'existait que dans les données publiées.
    var liste = clientsFiches();
    var nouvelle = [];
    for (var i = 0; i < liste.length; i++) { if (liste[i].nom !== nom) nouvelle.push(liste[i]); }
    ecrireJson(CLE_SOCIETES, nouvelle);
    renderTableClients();
    remplirSelectFicheClient("");
    remplirClients();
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

  function escapeHtml(t) {
    return String(t == null ? "" : t)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  // ===== Rendu =====

  function remplirClients(selection) {
    var sel = document.getElementById("p-client");
    if (!sel) return;
    var courant = selection != null ? selection : sel.value;
    sel.innerHTML = '<option value="">— Choisir un client —</option>' +
      clientsPourSelect().map(function (nom) {
        return '<option value="' + escapeHtml(nom) + '">' + escapeHtml(nom) + '</option>';
      }).join("");
    sel.value = courant || "";
  }

  function prestationsTriees() {
    return prestationsCourantes().slice().sort(function (a, b) {
      var ca = (a.client || "").localeCompare(b.client || "");
      if (ca !== 0) return ca;
      return (a.nom || "").localeCompare(b.nom || "");
    });
  }

  function renderTable() {
    var tbody = document.getElementById("tbody-prestations");
    var compteur = document.getElementById("compteur");
    var liste = prestationsTriees();
    if (compteur) compteur.textContent = String(liste.length);
    if (!liste.length) {
      tbody.innerHTML = '<tr><td colspan="4" class="vide">Aucune prestation enregistrée. Utilisez le formulaire ci-dessus.</td></tr>';
      return;
    }
    tbody.innerHTML = liste.map(function (p) {
      var prix = parserMontant(p.prix);
      return '<tr>' +
        '<td>' + escapeHtml(p.client || "—") + '</td>' +
        '<td>' + escapeHtml(p.nom || "—") + '</td>' +
        '<td>' + (prix != null ? '<strong>' + escapeHtml(formaterEuro(prix)) + '</strong>' : "—") + '</td>' +
        '<td class="actions">' +
          '<button type="button" class="btn-secondaire" data-action="modifier" data-id="' + escapeHtml(p.id) + '">✏️</button> ' +
          '<button type="button" class="btn-danger" data-action="supprimer" data-id="' + escapeHtml(p.id) + '">🗑</button>' +
        '</td>' +
      '</tr>';
    }).join("");
  }

  // ===== Formulaire =====

  function viderFormulaire() {
    document.getElementById("form-prestation").reset();
    document.getElementById("p-id").value = "";
    document.getElementById("btn-annuler").hidden = true;
    document.getElementById("titre-formulaire").textContent = "Nouvelle prestation";
    remplirClients("");
    renderTable();
  }

  var form = document.getElementById("form-prestation");
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var id = document.getElementById("p-id").value;
    var client = document.getElementById("p-client").value.trim();
    var nom = document.getElementById("p-nom").value.trim();
    var prix = document.getElementById("p-prix").value.trim();
    if (!client) { alert("Choisissez un client."); return; }
    if (!nom) { alert("Indiquez le type de prestation (la référence)."); return; }
    var liste = prestationsCourantes();
    if (id) {
      for (var i = 0; i < liste.length; i++) {
        if (liste[i].id === id) {
          liste[i].client = client; liste[i].nom = nom; liste[i].prix = prix;
          break;
        }
      }
    } else {
      liste.push({ id: "pr-" + Date.now(), client: client, nom: nom, prix: prix });
    }
    ecrireJson(CLE_PRESTATIONS, liste);
    viderFormulaire();
  });

  document.getElementById("btn-annuler").addEventListener("click", viderFormulaire);

  document.getElementById("tbody-prestations").addEventListener("click", function (e) {
    var btn = e.target.closest ? e.target.closest("button[data-action]") : null;
    if (!btn) return;
    var id = btn.getAttribute("data-id");
    var action = btn.getAttribute("data-action");
    var liste = prestationsCourantes();
    if (action === "supprimer") {
      var p = null;
      for (var i = 0; i < liste.length; i++) { if (liste[i].id === id) { p = liste[i]; break; } }
      if (!p) return;
      if (!confirm("Supprimer la prestation « " + (p.nom || "") + " » de " + (p.client || "") + " ?")) return;
      if (window.marquerSupprime) window.marquerSupprime(p); // pierre tombale : ne pourra plus ressusciter
      liste.splice(i, 1);
      ecrireJson(CLE_PRESTATIONS, liste);
      renderTable();
      remplirClients();
      return;
    }
    if (action === "modifier") {
      var pm = null;
      for (var j = 0; j < liste.length; j++) { if (liste[j].id === id) { pm = liste[j]; break; } }
      if (!pm) return;
      remplirClients(pm.client);
      document.getElementById("p-id").value = pm.id;
      document.getElementById("p-client").value = pm.client || "";
      document.getElementById("p-nom").value = pm.nom || "";
      document.getElementById("p-prix").value = pm.prix || "";
      document.getElementById("titre-formulaire").textContent = "Modifier la prestation";
      document.getElementById("btn-annuler").hidden = false;
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });

  // ===== Publication (même mécanique que les autres pages) =====

  function migrerOp(op) {
    var out = {};
    for (var k in op) out[k] = op[k];
    return out;
  }

  function construireContenuData() {
    var data = window.AGENDA;
    var opsLoc = lireJson(CLE_OPS, null);
    var opsBase = (opsLoc && opsLoc.length !== undefined) ? opsLoc : ((data.ops) || []);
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
      ops: opsBase.map(migrerOp).sort(function (a, b) {
        if (a.date !== b.date) return a.date < b.date ? -1 : 1;
        return (a.id || "") < (b.id || "") ? -1 : 1;
      }),
      clients: (function () {
        var loc = lireJson(CLE_SOCIETES, null);
        if (loc && loc.length !== undefined) return loc;
        return (data.clients || data.societes || []).slice();
      })(),
      prestations: prestationsCourantes(),
      achats: (function () {
        var loc = lireJson("agenda-2027-achats", null);
        if (loc && loc.length !== undefined) return loc;
        return ((window.AGENDA && window.AGENDA.achats) || []).slice();
      })(),
      charges: (function () {
        var loc = lireJson("agenda-2027-charges", null);
        if (loc && loc.length !== undefined) return loc;
        return ((window.AGENDA && window.AGENDA.charges) || []).slice();
      })(),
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
    var suiviLocal = lireJson("agenda-2027-divers", null);
    if (suiviLocal) exportData.suivi = suiviLocal;
    return "// =====================================================================\n" +
      "// DONNÉES DE L'AGENDA — GÉNÉRÉ DEPUIS LA PAGE PRESTATIONS\n" +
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
            message: "Mise à jour du catalogue des prestations depuis la page web",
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

  // ===== Verrou responsable =====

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

  remplirSelectFicheClient("");
  renderTableClients();
  remplirClients("");
  renderTable();
})();
