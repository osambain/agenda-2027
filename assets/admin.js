(function () {
  "use strict";

  var CLE_ADMIN = "agenda-2027-admin";

  function codeAdminValeur() { return String((window.AGENDA && window.AGENDA.codeAdmin) || "").trim(); }

  function adminOk() {
    var code = codeAdminValeur();
    if (!code) return false;
    try { return localStorage.getItem(CLE_ADMIN) === code; } catch (e) { return false; }
  }

  function installerVerrouAdmin() {
    var verrou = document.getElementById("verrou");
    var form = document.getElementById("form-verrou");
    if (!verrou || !form) return false;
    form.addEventListener("submit", function (e) {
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
    return true;
  }

  var form = document.getElementById("form-evenement");
  var tbody = document.querySelector("#table-evenements tbody");
  var message = document.getElementById("message");
  var selectCategorie = document.getElementById("ev-categorie");
  var btnAnnuler = document.getElementById("btn-annuler");
  var titreFormulaire = document.getElementById("titre-formulaire");

  function afficherMessage(texte, type) {
    message.textContent = texte;
    message.className = "message " + (type || "ok");
    setTimeout(function () { message.className = "message"; }, 5000);
  }

  function remplirCategories() {
    var cats = window.AGENDA.categories || {};
    var cleDefaut = Object.keys(cats)[0] || "autre";
    selectCategorie.innerHTML = Object.keys(cats).map(function (cle) {
      return '<option value="' + cle + '">' + AgendaUI.escapeHtml(cats[cle].label) + '</option>';
    }).join("");
    selectCategorie.value = cleDefaut;
  }

  function formaterDate(dateStr) {
    var p = String(dateStr || "").split("-");
    if (p.length !== 3) return dateStr || "";
    return p[2] + "/" + p[1] + "/" + p[0];
  }

  function formaterPeriode(ev) {
    var texte = formaterDate(ev.date);
    if (ev.dateFin && ev.dateFin !== ev.date) {
      texte += " → " + formaterDate(ev.dateFin);
    }
    return texte;
  }

  function genererId() {
    return "ev-" + Date.now() + "-" + Math.floor(Math.random() * 10000);
  }

  function viderFormulaire() {
    form.reset();
    document.getElementById("ev-id").value = "";
    btnAnnuler.hidden = true;
    titreFormulaire.textContent = "Ajouter un événement";
    remplirCategories();
  }

  function renderTable() {
    var evs = AgendaUI.trierEvenements(window.AGENDA.evenements || []);
    document.getElementById("compteur").textContent = evs.length;
    tbody.innerHTML = evs.map(function (ev) {
      var couleur = AgendaUI.couleurCategorie(ev.categorie);
      return '<tr>' +
        '<td>' + AgendaUI.escapeHtml(formaterPeriode(ev)) + (ev.heure ? ' ' + AgendaUI.escapeHtml(ev.heure) : '') + '</td>' +
        '<td>' + AgendaUI.escapeHtml(ev.titre) + (ev.lieu ? '<br><small style="color:#64748b;">📍 ' + AgendaUI.escapeHtml(ev.lieu) + '</small>' : '') + '</td>' +
        '<td><span class="badge" style="--couleur-categorie:' + couleur + ';">' + AgendaUI.escapeHtml(AgendaUI.labelCategorie(ev.categorie)) + '</span></td>' +
        '<td class="actions">' +
          '<button type="button" class="btn-secondaire" data-action="modifier" data-id="' + ev.id + '">✏️ Modifier</button> ' +
          '<button type="button" class="btn-danger" data-action="supprimer" data-id="' + ev.id + '">🗑 Supprimer</button>' +
        '</td>' +
      '</tr>';
    }).join("");
  }

  tbody.addEventListener("click", function (e) {
    var bouton = e.target.closest("button[data-action]");
    if (!bouton) return;
    var id = bouton.getAttribute("data-id");
    var evs = window.AGENDA.evenements || [];

    if (bouton.getAttribute("data-action") === "supprimer") {
      if (!confirm("Supprimer cet événement ?")) return;
      window.AGENDA.evenements = evs.filter(function (ev) { return ev.id !== id; });
      renderTable();
      afficherMessage("Événement supprimé. N'oubliez pas de télécharger data.js.", "ok");
      return;
    }

    var ev = evs.find(function (item) { return item.id === id; });
    if (!ev) return;
    document.getElementById("ev-id").value = ev.id;
    document.getElementById("ev-date").value = ev.date || "";
    document.getElementById("ev-datefin").value = ev.dateFin || "";
    document.getElementById("ev-heure").value = ev.heure || "";
    document.getElementById("ev-titre").value = ev.titre || "";
    document.getElementById("ev-lieu").value = ev.lieu || "";
    document.getElementById("ev-description").value = ev.description || "";
    remplirCategories();
    selectCategorie.value = ev.categorie || "autre";
    btnAnnuler.hidden = false;
    titreFormulaire.textContent = "Modifier l'événement";
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var id = document.getElementById("ev-id").value;
    var donnees = {
      id: id || genererId(),
      date: document.getElementById("ev-date").value,
      dateFin: document.getElementById("ev-datefin").value || "",
      heure: document.getElementById("ev-heure").value,
      titre: document.getElementById("ev-titre").value.trim(),
      lieu: document.getElementById("ev-lieu").value.trim(),
      categorie: selectCategorie.value,
      description: document.getElementById("ev-description").value.trim()
    };
    if (!donnees.date || !donnees.titre) {
      afficherMessage("La date de début et le titre sont obligatoires.", "erreur");
      return;
    }
    if (donnees.dateFin && donnees.dateFin < donnees.date) {
      afficherMessage("La date de fin doit être postérieure ou égale à la date de début.", "erreur");
      return;
    }
    if (id) {
      var index = window.AGENDA.evenements.findIndex(function (ev) { return ev.id === id; });
      if (index >= 0) window.AGENDA.evenements[index] = donnees;
      afficherMessage("Événement modifié. Téléchargez data.js pour l'appliquer au site.", "ok");
    } else {
      window.AGENDA.evenements.push(donnees);
      afficherMessage("Événement ajouté. Téléchargez data.js pour l'appliquer au site.", "ok");
    }
    renderTable();
    viderFormulaire();
  });

  btnAnnuler.addEventListener("click", viderFormulaire);

  document.getElementById("btn-export").addEventListener("click", function () {
    var contenu = "// =====================================================================\n" +
      "// DONNÉES DE L'AGENDA — GÉNÉRÉ DEPUIS ADMIN.HTML\n" +
      "// Remplacer assets/data.js du site par ce fichier, puis republier.\n" +
      "// =====================================================================\n\n" +
      "window.AGENDA = " + JSON.stringify(window.AGENDA, null, 2) + ";\n";
    var blob = new Blob([contenu], { type: "text/javascript;charset=utf-8" });
    var lien = document.createElement("a");
    lien.href = URL.createObjectURL(blob);
    lien.download = "data.js";
    document.body.appendChild(lien);
    lien.click();
    document.body.removeChild(lien);
    URL.revokeObjectURL(lien.href);
    afficherMessage("Fichier data.js téléchargé : remplacez assets/data.js du site puis republiez.", "ok");
  });

  document.getElementById("btn-import").addEventListener("change", function (e) {
    var fichier = e.target.files[0];
    if (!fichier) return;
    var lecteur = new FileReader();
    lecteur.onload = function () {
      try {
        var texte = String(lecteur.result);
        var debut = texte.indexOf("{");
        var fin = texte.lastIndexOf("}");
        if (debut < 0 || fin < 0) throw new Error("Structure inattendue");
        var donnees = JSON.parse(texte.slice(debut, fin + 1));
        if (!Array.isArray(donnees.evenements)) throw new Error("Aucune liste d'événements");
        window.AGENDA = donnees;
        remplirCategories();
        renderTable();
        afficherMessage("Fichier importé : " + donnees.evenements.length + " événement(s). Téléchargez data.js pour confirmer.", "ok");
      } catch (err) {
        afficherMessage("Import impossible : " + err.message, "erreur");
      }
    };
    lecteur.readAsText(fichier);
    e.target.value = "";
  });

  installerVerrouAdmin();
  if (!adminOk()) {
    document.body.classList.add("verrouille");
    var verrou = document.getElementById("verrou");
    if (verrou) verrou.hidden = false;
    var champ = document.getElementById("code-acces");
    if (champ) champ.focus();
  }

  remplirCategories();
  renderTable();
})();
