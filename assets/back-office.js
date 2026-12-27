(function () {
  "use strict";

  var CLE_ADMIN = "agenda-2027-admin";
  var CLE_TOKEN = "agenda-2027-token";
  var CLE_VISITEURS = "agenda-2027-visiteurs";
  var CLE_ADMIN_PENDING = "agenda-2027-code-admin-pending";
  var CLE_LOGIN_PENDING = "agenda-2027-login-admin-pending";
  var CLE_AJOUTS = "agenda-2027-ajouts";
  var CLE_SUPPR = "agenda-2027-suppr";
  var CLE_OPS = "agenda-2027-ops";
  var CLE_SOCIETES = "agenda-2027-societes";
  var CLE_ACHATS = "agenda-2027-achats";
  var CLE_CHARGES = "agenda-2027-charges";
  var ABACUS_BASE = "https://abacus.jasoncameron.dev";
  var ABACUS_NS = "agenda-2027-osambain";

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

  function escapeHtml(texte) {
    return String(texte == null ? "" : texte)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function slugVisiteur(nom) {
    return String(nom || "")
      .toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "visiteur";
  }

  // Un identifiant/code responsable modifiés mais pas encore publiés restent valables sur cet appareil
  function appliquerPending() {
    try {
      var pCode = localStorage.getItem(CLE_ADMIN_PENDING) || "";
      var pLogin = localStorage.getItem(CLE_LOGIN_PENDING) || "";
      if (pCode && window.AGENDA) window.AGENDA.codeAdminHash = window.hacherCode ? window.hacherCode(pCode) : pCode;
      if (pLogin && window.AGENDA) window.AGENDA.loginAdmin = pLogin;
    } catch (e) { /* ignore */ }
  }

  // ===== Visiteurs =====

  function visiteursCourants() {
    var loc = lireJson(CLE_VISITEURS, null);
    var pub = ((window.AGENDA && window.AGENDA.visiteurs) || []);
    var liste = (!loc || loc.length === undefined) ? pub.slice() : (function () {
      // Les visiteurs publiés depuis un autre appareil apparaissent aussi ici,
      // sans écraser les modifications locales en attente de publication.
      var copie = loc.slice();
      var noms = {};
      copie.forEach(function (v) { if (v && v.nom) noms[v.nom] = true; });
      pub.forEach(function (v) { if (v && v.nom && !noms[v.nom]) copie.push(v); });
      return copie;
    })();
    // Un visiteur supprimé (pierre tombale « v: ») n'apparaît plus nulle part
    return (window.filtrerVisiteursSuppr ? window.filtrerVisiteursSuppr(liste) : liste);
  }

  function sauverVisiteurs(liste) {
    liste = liste.filter(function (v) { return v && String(v.nom || "").trim() && String(v.code || "").trim(); });
    ecrireJson(CLE_VISITEURS, liste);
    if (window.AGENDA) window.AGENDA.visiteurs = liste;
    rendreTableVisiteurs();
    rendreConsultations();
  }

  // ===== Lien client <-> compte visiteur =====
  // Le planning n'affiche le nom du client (options et OP) que si le nom du
  // visiteur correspond exactement au nom du client. On aide donc a ne pas
  // faire d'erreur : liste des clients proposée à la saisie, colonne
  // « Lien client » dans le tableau, avertissement à l'enregistrement.
  function clientsConnus() {
    var noms = {};
    (((window.AGENDA && (window.AGENDA.clients || window.AGENDA.societes)) || [])).forEach(function (c) {
      if (c && c.nom) noms[String(c.nom)] = true;
    });
    lireJson("agenda-2027-societes", []).forEach(function (c) {
      if (c && c.nom) noms[String(c.nom)] = true;
    });
    return Object.keys(noms).sort(function (a, b) { return a.localeCompare(b); });
  }

  function estNomClient(nom) {
    var n = String(nom || "").trim().toLowerCase();
    if (!n) return false;
    return clientsConnus().some(function (c) { return c.toLowerCase() === n; });
  }

  function remplirDatalistClients() {
    var dl = document.getElementById("liste-clients");
    if (!dl) return;
    dl.innerHTML = clientsConnus().map(function (nom) {
      return '<option value="' + escapeHtml(nom) + '"></option>';
    }).join("");
  }

  function rendreTableVisiteurs() {
    var tbody = document.getElementById("tbody-visiteurs");
    if (!tbody) return;
    remplirDatalistClients();
    var liste = visiteursCourants();
    if (!liste.length) {
      tbody.innerHTML = '<tr><td colspan="4" class="vide">Aucun visiteur personnalisé pour le moment.</td></tr>';
      return;
    }
    tbody.innerHTML = liste.map(function (v, i) {
      var lien = estNomClient(v.nom)
        ? '<td title="Ce visiteur voit son nom de client sur le planning">✓ client</td>'
        : '<td title="Aucun client ne porte ce nom : ce visiteur ne verra jamais de nom de client sur le planning">—</td>';
      return '<tr>' +
        '<td>' + escapeHtml(v.nom) + '</td>' +
        '<td><code>' + escapeHtml(v.code) + '</code></td>' +
        lien +
        '<td class="ligne-actions">' +
          '<button type="button" class="btn-mini" data-action="modifier" data-index="' + i + '">Modifier</button> ' +
          '<button type="button" class="btn-mini btn-danger" data-action="supprimer" data-index="' + i + '">Supprimer</button>' +
        '</td></tr>';
    }).join("");
  }

  function rendreConsultations() {
    var tbody = document.getElementById("tbody-consultations");
    if (!tbody) return;
    var liste = visiteursCourants();
    if (!liste.length) {
      tbody.innerHTML = '<tr><td colspan="2" class="vide">Aucun visiteur personnalisé pour le moment.</td></tr>';
      return;
    }
    tbody.innerHTML = liste.map(function (v) {
      return '<tr><td>' + escapeHtml(v.nom) + '</td><td data-slug="' + escapeHtml(slugVisiteur(v.nom)) + '">…</td></tr>';
    }).join("");
    Array.prototype.forEach.call(tbody.querySelectorAll("td[data-slug]"), function (cellule) {
      var slug = cellule.getAttribute("data-slug");
      fetch(ABACUS_BASE + "/get/" + ABACUS_NS + "/" + encodeURIComponent(slug), { cache: "no-store" })
        .then(function (r) { if (!r.ok) throw new Error("indisponible"); return r.json(); })
        .then(function (j) {
          if (cellule.getAttribute("data-slug") !== slug) return;
          var n = (j && typeof j.value === "number") ? j.value : null;
          cellule.textContent = n == null ? "—" : n + " ouverture" + (n === 1 ? "" : "s");
        })
        .catch(function () {
          if (cellule.getAttribute("data-slug") !== slug) return;
          cellule.textContent = "—";
        });
    });
  }

  // Code : 8 chiffres suivis de 2 lettres aléatoires (caractères ambigus exclus)
  function genererCode() {
    var chiffres = "";
    for (var i = 0; i < 8; i++) chiffres += Math.floor(Math.random() * 10);
    var lettres = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz";
    var suffixe = "";
    for (var j = 0; j < 2; j++) {
      suffixe += lettres.charAt(Math.floor(Math.random() * lettres.length));
    }
    return chiffres + suffixe;
  }

  function viderFormulaireVisiteur() {
    document.getElementById("visiteur-index").value = "";
    document.getElementById("bo-nom").value = "";
    document.getElementById("bo-code").value = "";
    document.getElementById("btn-visiteur").textContent = "+ Ajouter le visiteur";
    document.getElementById("btn-annuler").hidden = true;
  }

  function installerFormVisiteur() {
    var form = document.getElementById("form-visiteur");
    if (!form) return;

    document.getElementById("btn-generer").addEventListener("click", function () {
      document.getElementById("bo-code").value = genererCode();
    });

    document.getElementById("btn-annuler").addEventListener("click", viderFormulaireVisiteur);

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var nom = document.getElementById("bo-nom").value.trim();
      var code = document.getElementById("bo-code").value.trim();
      if (!nom || !code) return;
      var liste = visiteursCourants();
      var indexTexte = document.getElementById("visiteur-index").value;
      var enModification = indexTexte !== "";
      var index = enModification ? parseInt(indexTexte, 10) : -1;

      // unicité du code
      for (var i = 0; i < liste.length; i++) {
        if (String(liste[i].code).toLowerCase() === code.toLowerCase() && i !== index) {
          alert("Ce code est déjà utilisé par « " + liste[i].nom + " ». Choisissez un autre code.");
          return;
        }
      }

      // Lien client : on prévient si le nom ne correspond à aucun client
      if (!estNomClient(nom) && !confirm(
        "« " + nom + " » ne correspond à aucun client de la page Prestations.\n\n" +
        "Ce visiteur ne verra jamais de nom de client sur le planning (options et OP).\n\n" +
        "OK = créer quand même (par ex. un assistant) · Annuler = corriger le nom")) return;

      if (enModification && liste[index]) {
        liste[index] = { nom: nom, code: code };
      } else {
        liste.push({ nom: nom, code: code });
      }
      sauverVisiteurs(liste);
      // Le nom redevient utilisable si un visiteur du même nom avait été supprimé
      if (window.retirerSupprime) { try { window.retirerSupprime("v:" + nom); } catch (eR) { /* ignore */ } }
      viderFormulaireVisiteur();
      alert(enModification
        ? "Visiteur modifié. Pensez à « Publier sur GitHub » pour l'appliquer aux visiteurs."
        : "Visiteur ajouté. Communiquez-lui son code : « " + code + " ».\n\nPensez à « Publier sur GitHub » pour l'activer.");
    });

    var tbody = document.getElementById("tbody-visiteurs");
    tbody.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-action]");
      if (!btn) return;
      var index = parseInt(btn.getAttribute("data-index"), 10);
      var liste = visiteursCourants();
      var v = liste[index];
      if (!v) return;
      if (btn.getAttribute("data-action") === "supprimer") {
        if (!confirm("Supprimer l'accès de « " + v.nom + " » ?\n\nCe visiteur ne pourra plus ouvrir le planning après publication.")) return;
        liste.splice(index, 1);
        sauverVisiteurs(liste);
        // La suppression est publiée : aucun appareil ne fera revenir ce visiteur
        if (window.marquerSupprime) { try { window.marquerSupprime("v:" + v.nom); } catch (eS) { /* ignore */ } }
      } else {
        document.getElementById("visiteur-index").value = String(index);
        document.getElementById("bo-nom").value = v.nom;
        document.getElementById("bo-code").value = v.code;
        document.getElementById("btn-visiteur").textContent = "Enregistrer les modifications";
        document.getElementById("btn-annuler").hidden = false;
        document.getElementById("bo-nom").focus();
      }
    });
  }

  // ===== Code responsable =====

  function installerFormAdmin() {
    var form = document.getElementById("form-admin");
    if (!form) return;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var c1 = document.getElementById("bo-admin").value;
      var c2 = document.getElementById("bo-admin2").value;
      var msg = document.getElementById("msg-admin");
      var login = document.getElementById("bo-login").value.trim();
      var changementCode = c1 !== "" || c2 !== "";
      if (!changementCode && !login) { alert("Rien à enregistrer : saisissez un nouvel identifiant et/ou un nouveau code."); return; }
      if (changementCode) {
        // Protection : le code ACTUEL est obligatoire pour changer le code
        var ancien = String(document.getElementById("bo-ancien").value || "");
        var hashAncien = window.hacherCode ? window.hacherCode(ancien) : "";
        var flagActuel = "";
        try { flagActuel = localStorage.getItem(CLE_ADMIN) || ""; } catch (err) { /* ignore */ }
        var ancienOk = (codeAdminValeur() && hashAncien === codeAdminValeur()) ||
          (window.AGENDA && window.AGENDA.codeAdmin && ancien === window.AGENDA.codeAdmin) ||
          (flagActuel && hashAncien && hashAncien === flagActuel) ||
          (window.codeAdminCorrespond && !!window.codeAdminCorrespond(ancien));
        if (!ancienOk) { alert("Le code actuel est incorrect — le changement est refusé."); return; }
        if (c1 !== c2) { alert("Les deux codes ne sont pas identiques."); return; }
        if (c1.trim().length < 4) { alert("Le code doit contenir au moins 4 caractères."); return; }
        var nouveauHash = window.hacherCode ? window.hacherCode(c1.trim()) : c1.trim();
        window.AGENDA.codeAdminHash = nouveauHash;
        try {
          localStorage.setItem(CLE_ADMIN_PENDING, c1.trim());
          // L'appareil courant reste responsable avec le nouveau code
          localStorage.setItem(CLE_ADMIN, nouveauHash);
        } catch (err) { /* ignore */ }
      }
      if (login) {
        window.AGENDA.loginAdmin = login;
        try { localStorage.setItem(CLE_LOGIN_PENDING, login); } catch (err) { /* ignore */ }
      }
      if (msg) msg.textContent = changementCode
        ? "Code enregistré sur cet appareil. Publiez pour l'appliquer partout (vous resterez connecté ici, les autres appareils devront se reconnecter avec le nouveau code)."
        : "Identifiant enregistré sur cet appareil. Publiez pour l'appliquer partout.";
      document.getElementById("bo-ancien").value = "";
      document.getElementById("bo-admin").value = "";
      document.getElementById("bo-admin2").value = "";
      if (login) document.getElementById("bo-login").value = "";
    });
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
      // Les codes visiteurs sont publiés sous forme d'empreinte (codeHash)
      visiteurs: visiteursCourants().map(function (v) {
        var out = {};
        for (var cle in v) {
          if (v.hasOwnProperty(cle) && cle !== "code" && cle !== "codeHash") out[cle] = v[cle];
        }
        out.codeHash = v.codeHash || (window.hacherCode ? window.hacherCode(v.code || "") : "");
        return out;
      }),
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
      "// DONNÉES DE L'AGENDA — GÉNÉRÉ DEPUIS LE BACK OFFICE\n" +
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

  function publierSurGitHub(silencieux) {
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
            message: "Mise à jour des mots de passe depuis le back office",
            content: btoa(unescape(encodeURIComponent(contenuFinal)))
          };
          if (rep.ok && rep.json.sha) corps.sha = rep.json.sha;
          return fetch(url, { method: "PUT", headers: entetes, body: JSON.stringify(corps) })
            .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, json: j }; }); });
});
      })
      .then(function (rep) {
        if (!rep.ok) throw new Error(rep.json.message || "Échec de la publication");
        try {
          localStorage.removeItem(CLE_ADMIN_PENDING);
          localStorage.removeItem(CLE_LOGIN_PENDING);
        } catch (e) { /* ignore */ }
        document.getElementById("msg-admin").textContent = "";
        if (silencieux) { if (window.autoPublieTermine) window.autoPublieTermine("ok"); }
        else alert("✅ Publié sur GitHub !\n\nLes nouveaux codes et la date de mise à jour seront actifs dans environ 1 minute.");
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

  window.publierPageSilencieux = function () { publierSurGitHub(true); };

  // ===== Verrou =====

  function chargerDonneesFrais() {
    return fetch("assets/data.js?maj=" + Date.now(), { cache: "no-store" })
      .then(function (r) {
        if (!r.ok) throw new Error("fichier data.js inaccessible");
        return r.text();
      })
      .then(function (code) {
        var contexte = { AGENDA: null };
        new Function("window", code + "\n;return window.AGENDA;")(contexte);
        if (!contexte.AGENDA) throw new Error("format de données inattendu");
        return contexte.AGENDA;
      });
  }

  function installerVerrouAdmin() {
    var verrou = document.getElementById("verrou");
    var formVerrou = document.getElementById("form-verrou");
    if (!verrou || !formVerrou) return;

    function essayerCode(code) {
      var hashSaisi = window.hacherCode ? window.hacherCode(String(code || "")) : "";
      var flagAdmin = "";
      try { flagAdmin = localStorage.getItem(CLE_ADMIN) || ""; } catch (err) { /* ignore */ }
      var ok = (codeAdminValeur() && hashSaisi === codeAdminValeur()) ||
        (window.AGENDA && window.AGENDA.codeAdmin && String(code || "") === window.AGENDA.codeAdmin) ||
        (flagAdmin && hashSaisi && hashSaisi === flagAdmin) ||
        (window.codeAdminCorrespond && !!window.codeAdminCorrespond(code));
      if (!ok) return false;
      var refConnexion = window.codeAdminCorrespond ? window.codeAdminCorrespond(code) : null;
      try { localStorage.setItem(CLE_ADMIN, refConnexion || hashSaisi || code); } catch (err) { /* ignore */ }
      document.body.classList.remove("verrouille");
      verrou.hidden = true;
      demarrer();
      return true;
    }

    // « Mot de passe oublié ? » : pas de réinitialisation par e-mail possible
    // (site statique sans serveur) — la procédure de secours passe par le dépôt GitHub.
    var btnOublie = document.getElementById("btn-mdp-oublie");
    if (btnOublie) btnOublie.addEventListener("click", function () {
      alert("Procédure de secours (mot de passe oublié)\n\n" +
        "Ce site fonctionne sans serveur : aucune réinitialisation par e-mail n'est possible.\n\n" +
        "La procédure de secours passe par le dépôt GitHub (réservé au propriétaire) :\n" +
        "1. Connectez-vous sur github.com avec votre compte.\n" +
        "2. Demandez la réinitialisation : une nouvelle empreinte de code sera écrite dans assets/data.js.\n" +
        "3. Revenez ici et connectez-vous avec le nouveau code.\n\n" +
        "Vos données (OP, prestations, clients, achats, charges) ne sont jamais touchées par cette procédure.");
    });

    formVerrou.addEventListener("submit", function (e) {
      e.preventDefault();
      var champ = document.getElementById("code-acces");
      var erreur = document.getElementById("verrou-erreur");
      if (erreur) erreur.textContent = "";
      if (essayerCode(champ.value)) return;
      // 2e chance : recharger les données publiées à jour (cache navigateur périmé ?)
      chargerDonneesFrais()
        .then(function (frais) {
          window.AGENDA = frais;
          if (essayerCode(champ.value)) return;
          if (erreur) erreur.textContent = "Code incorrect.";
          champ.value = "";
          champ.focus();
        })
        .catch(function () {
          if (erreur) erreur.textContent = "Code incorrect.";
          champ.value = "";
          champ.focus();
        });
    });
  }

  function demarrer() {
    rendreTableVisiteurs();
    rendreConsultations();
    installerFormVisiteur();
    installerFormAdmin();
  }

  document.getElementById("btn-export").addEventListener("click", function () { publierSurGitHub(false); });
  document.getElementById("btn-refresh-consult").addEventListener("click", rendreConsultations);

  // Affichage du jeton GitHub enregistré dans ce navigateur (réservé au responsable)
  var jetonChamp = document.getElementById("bo-jeton");
  var btnAfficher = document.getElementById("btn-afficher-jeton");
  var btnMasquer = document.getElementById("btn-masquer-jeton");
  btnAfficher.addEventListener("click", function () {
    var jeton = "";
    try { jeton = localStorage.getItem("agenda-2027-token") || ""; } catch (e) { jeton = ""; }
    jetonChamp.value = jeton || "(aucun jeton enregistré dans ce navigateur)";
    jetonChamp.hidden = false;
    btnAfficher.hidden = true;
    btnMasquer.hidden = false;
    jetonChamp.focus();
    jetonChamp.select();
  });
  btnMasquer.addEventListener("click", function () {
    jetonChamp.value = "";
    jetonChamp.hidden = true;
    btnAfficher.hidden = false;
    btnMasquer.hidden = true;
  });
  // Remplacement du jeton (après création/regénération sur github.com)
  var btnRemplacer = document.getElementById("btn-remplacer-jeton");
  if (btnRemplacer) btnRemplacer.addEventListener("click", function () {
    if (!confirm("Remplacer le jeton GitHub enregistr\u00e9 sur cet appareil ?\n\n\u00c0 utiliser apr\u00e8s avoir cr\u00e9\u00e9 ou reg\u00e9n\u00e9r\u00e9 votre jeton sur github.com (bouton \u00ab Generate new token \u00bb).")) return;
    try { localStorage.removeItem(CLE_TOKEN); } catch (e) { /* ignore */ }
    var saisie = prompt("Nouveau jeton d'acc\u00e8s personnel GitHub\n\nCollez le nouveau jeton (github_pat_...).\nIl sera stock\u00e9 uniquement sur cet appareil.");
    if (saisie == null) return;
    var token = saisie.trim();
    if (!token) return;
    try { localStorage.setItem(CLE_TOKEN, token); } catch (e) { /* ignore */ }
    jetonChamp.value = "";
    jetonChamp.hidden = true;
    btnAfficher.hidden = false;
    btnMasquer.hidden = true;
    alert("\u2705 Nouveau jeton enregistr\u00e9 sur cet appareil. Les prochaines publications l'utiliseront. Vous pouvez le v\u00e9rifier avec \u00ab Afficher le jeton \u00bb.");
  });

  installerVerrouAdmin();
  appliquerPending();
  if (adminOk()) {
    demarrer();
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
