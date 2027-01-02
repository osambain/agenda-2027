(function () {
  "use strict";

  var CLE_ADMIN = "agenda-2027-admin";
  var CLE_TOKEN = "agenda-2027-token";
  var CLE_OPS = "agenda-2027-ops";
  var CLE_SOCIETES = "agenda-2027-societes";
  var CLE_SUPPR = "agenda-2027-suppr";
  var CLE_AJOUTS = "agenda-2027-ajouts";
  var CLE_ACHATS = "agenda-2027-achats";
  var CLE_CHARGES = "agenda-2027-charges";
  var CLE_PRESTATIONS = "agenda-2027-prestations";
  var CLE_FILTRE = "agenda-2027-op-filtre";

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
    out.client = out.client || "";
    out.societe = out.societe || "";
    return out;
  }

  function opsCourantes() {
    var loc = lireJson(CLE_OPS, null);
    var base = (loc && loc.length !== undefined) ? loc : ((window.AGENDA && window.AGENDA.ops) || []).slice();
    // les OP supprimées (pierres tombales publiées) ne sont jamais affichées
    if (window.filtrerSupprCles) base = window.filtrerSupprCles(base);
    return base.map(migrerOp);
  }

  function enregistrerOps(liste) { ecrireJson(CLE_OPS, liste); }

  var CHAMPS_CLIENT = ["societe", "ville", "lieu", "region", "forfait", "frais"];
  // Champs mémorisés sur la fiche client : uniquement les infos commerciales.
  // Ville / Lieu / Région sont propres à chaque OP (un client n'est pas lié à une ville précise).
  var CHAMPS_FICHE = ["societe", "forfait", "frais"];
  // Les infos de contact du client (contact, adresse de facturation, mail,
  // téléphone) sont gérées sur la page « Clients et prestations » — pas ici.
  // On les conserve simplement lors de la normalisation pour ne jamais les perdre.
  var CHAMPS_CONTACT = ["contact", "adresseFacturation", "mail", "telephone"];

  function normaliserClient(c) {
    if (typeof c === "string") c = { nom: c };
    var out = { nom: c.nom || "" };
    CHAMPS_CLIENT.forEach(function (cle) { out[cle] = c[cle] || ""; });
    CHAMPS_CONTACT.forEach(function (cle) { out[cle] = c[cle] || ""; });
    return out;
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

  function trouverClient(nom) {
    if (!nom) return null;
    var liste = clientsCourants();
    for (var i = 0; i < liste.length; i++) {
      if (liste[i].nom === nom) return liste[i];
    }
    return null;
  }

  function enregistrerClient(c) {
    var liste = clientsCourants();
    var trouve = false;
    for (var i = 0; i < liste.length; i++) {
      if (liste[i].nom === c.nom) { liste[i] = c; trouve = true; break; }
    }
    if (!trouve) liste.push(c);
    ecrireJson(CLE_SOCIETES, liste);
  }

  // ===== Gel des OP payées =====
  // Une OP payée est une facture archivée : ses données sont copiées dans l'OP
  // elle-même (forfait, frais, lignes de prestations avec leur prix…), donc la
  // suppression d'un client ou d'une prestation du catalogue ne les efface pas.
  // Pour éviter TOUTe fausse manœuvre, le formulaire se gèle à l'ouverture d'une
  // OP payée : rien n'est modifiable ni enregistrable sans déverrouillage explicite.
  var formFige = false;

  function estPayee(op) { return !!(op && op.paiement); }

  function figerFormulaire(fige) {
    formFige = !!fige;
    var bandeau = document.getElementById("op-figee");
    if (bandeau) bandeau.hidden = !formFige;
    var form = document.getElementById("form-op");
    if (!form || !form.querySelectorAll) return;
    var els = form.querySelectorAll("input, select, textarea, button");
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.id === "btn-deverrouiller" || el.id === "btn-annuler" || el.id === "btn-debours") continue;
      if (formFige) { el._figeAvant = el.disabled; el.disabled = true; }
      else { el.disabled = el._figeAvant || false; el._figeAvant = false; }
    }
  }

  function remplirChampsClient(nom) {
    if (formFige) return; // OP payée figée : ne jamais écraser les champs depuis la fiche client
    var c = trouverClient(nom);
    CHAMPS_FICHE.forEach(function (cle) {
      var el = document.getElementById("op-" + cle);
      if (el) el.value = c ? (c[cle] || "") : "";
    });
    remplirPrestations(nom);
    majCalculs();
  }

  // Catalogue des prestations (page Prestations) : remplissage auto du forfait
  function prestationsPour(nom) {
    var loc = lireJson(CLE_PRESTATIONS, null);
    var liste = (loc && loc.length !== undefined) ? loc : ((window.AGENDA && window.AGENDA.prestations) || []);
    return liste.filter(function (p) { return p && p.client === nom; });
  }

  function remplirPrestations(nom) {
    var sel = document.getElementById("op-prestation");
    if (!sel) return;
    var liste = prestationsPour(nom);
    sel.innerHTML = '<option value="">— Ajouter une prestation…</option>' +
      liste.map(function (p) {
        return '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(p.nom || "") + (p.prix ? ' — ' + escapeHtml(p.prix) + ' € HT' : '') + '</option>';
      }).join("");
    sel.value = "";
    sel.disabled = liste.length === 0;
  }

  // ===== Lignes de prestations de l'OP en cours (plusieurs possibles) =====
  // Chaque prestation a un MULTIPLICATEUR (1 par défaut ; 0,5 = moitié,
  // 2 = double…). Le forfait = somme des (prix × multiplicateur) et est
  // recalculé à chaque changement. Le détail est conservé avec l'OP
  // (op.lignes) et affiché dans la dernière colonne du tableau.
  var lignesOpCourantes = [];

  function lignesCoef(l) {
    var c = parseFloat(l.coef);
    if (isNaN(c) || c < 0) c = 1;
    return c;
  }

  function lignesPrixEffectif(l) {
    return Math.round((parserMontant(l.prix) || 0) * lignesCoef(l) * 100) / 100;
  }

  function lignesRecalculerForfait() {
    var total = 0;
    lignesOpCourantes.forEach(function (l) { total += lignesPrixEffectif(l); });
    var f = document.getElementById("op-forfait");
    if (f) f.value = String(Math.round(total * 100) / 100);
  }

  function lignesRender() {
    var cont = document.getElementById("liste-prestations-op");
    if (!cont) return;
    if (!lignesOpCourantes.length) {
      cont.innerHTML = '<span class="aide">Aucune prestation du catalogue ajoutée — le forfait reste libre.</span>';
      return;
    }
    cont.innerHTML = lignesOpCourantes.map(function (l, i) {
      var coefAff = String(lignesCoef(l)).replace(".", ",");
      return '<span style="display:inline-flex;align-items:center;gap:6px;background:#eef2ff;color:#1e3a8a;border-radius:999px;padding:3px 10px;margin:3px 6px 3px 0;font-size:.85rem;">' +
        escapeHtml(l.nom) + ' × ' +
        '<input type="text" inputmode="decimal" data-coef-ligne="' + i + '" value="' + coefAff + '"' + (formFige ? ' disabled' : '') + ' title="Multiplicateur : 0,5 = moitié, 2 = double…" style="width:46px;text-align:center;border:1px solid #c7d2fe;border-radius:8px;padding:1px 2px;font-size:.85rem;color:#1e3a8a;background:#fff;"> ' +
        '<span class="prix-ligne">= ' + escapeHtml(formaterEuro(lignesPrixEffectif(l))) + ' HT</span>' +
        '<button type="button" data-retirer-ligne="' + i + '"' + (formFige ? ' disabled' : '') + ' title="Retirer cette prestation" style="border:none;background:none;cursor:pointer;color:#1e3a8a;font-weight:700;padding:0;">✕</button></span>';
    }).join("");
  }

  function lignesAjouter(p) {
    lignesOpCourantes.push({ nom: p.nom || "", prix: String(p.prix || ""), coef: 1 });
    lignesRecalculerForfait();
    lignesRender();
    majCalculs();
  }

  function lignesRetirer(i) {
    if (!lignesOpCourantes[i]) return;
    lignesOpCourantes.splice(i, 1);
    lignesRecalculerForfait();
    lignesRender();
    majCalculs();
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

  var TAUX_TVA = 0.20;
  var TAUX_CHARGES = 0.256;

  function calculsOp(op) {
    var forfait = parserMontant(op.forfait);
    if (forfait == null) return null;
    var frais = parserMontant(op.frais) || 0;
    var tva = forfait * TAUX_TVA;
    var charges = forfait * TAUX_CHARGES;
    return {
      totalHt: forfait + frais,
      tva: tva,
      montant: forfait + frais + tva,
      charges: charges,
      benefice: forfait - charges
    };
  }

  // Trimestre avec année (ex. « T4 2026 ») : l'URSSAF étant payée en décalé,
  // le trimestre qui compte est celui de l'encaissement (date de paiement).
  function trimestreDeDate(iso) {
    var p = String(iso || "").split("-");
    var m = parseInt(p[1], 10);
    if (!m || m < 1 || m > 12 || !p[0]) return "";
    return "T" + (Math.floor((m - 1) / 3) + 1) + " " + p[0];
  }

  function majTrimestre() {
    document.getElementById("op-trimestre").value = trimestreDeDate(document.getElementById("op-date").value);
  }

  function majUrssaf() {
    document.getElementById("op-urssaf").value = trimestreDeDate(document.getElementById("op-paiement").value);
  }

  function majCalculs() {
    var c = calculsOp({
      forfait: document.getElementById("op-forfait").value,
      frais: document.getElementById("op-frais").value
    });
    ["op-total-ht", "op-tva", "op-montant", "op-charges", "op-benefice"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.value = "";
    });
    if (!c) return;
    document.getElementById("op-total-ht").value = formaterEuro(c.totalHt);
    document.getElementById("op-tva").value = formaterEuro(c.tva);
    document.getElementById("op-montant").value = formaterEuro(c.montant);
    document.getElementById("op-charges").value = formaterEuro(c.charges);
    document.getElementById("op-benefice").value = formaterEuro(c.benefice);
  }

  function collecterChampsClient() {
    var vals = {};
    CHAMPS_CLIENT.forEach(function (cle) {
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

  // Année de travail : celle choisie au sélecteur ‹ 2027 › (partagée entre les
  // pages), à défaut l'année de l'agenda publiée. Les OP des autres années ont
  // un numéro stocké et modifiable, et ne décalent pas la numérotation de
  // l'année affichée.
  function anneeAgenda() {
    if (window.anneeAgendaLocale) return window.anneeAgendaLocale();
    return (window.AGENDA && Number(window.AGENDA.annee)) || 2027;
  }

  function anneeOp(op) {
    return parseInt(String(op.date || "").slice(0, 4), 10) || 0;
  }

  // Renvoie { id -> numéro } : chaque année est numérotée 1..n par date, de
  // façon autonome — le passage à 2028, 2029… renumérote automatiquement la
  // nouvelle année à partir de 1 sans toucher aux numéros des années passées.
  // Un numéro saisi à la main (op.num) est toujours respecté pour les années
  // autres que celle de l'agenda.
  function numerosOps(ops) {
    var res = {}, compteurs = {};
    opsTrieesDepuis(ops).forEach(function (op) {
      var an = anneeOp(op);
      if (an && an !== anneeAgenda() && op.num != null && op.num !== "") {
        res[op.id] = Number(op.num);
      } else {
        compteurs[an] = (compteurs[an] || 0) + 1;
        res[op.id] = compteurs[an];
      }
    });
    return res;
  }

  function opsTrieesDepuis(ops) {
    return (ops || opsCourantes()).slice().sort(function (a, b) {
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

  function remplirClients(selection) {
    var select = document.getElementById("op-client");
    select.innerHTML = '<option value="">— Choisir —</option>' + clientsCourants().map(function (c) {
      return '<option value="' + escapeHtml(c.nom) + '">' + escapeHtml(c.nom) + '</option>';
    }).join("");
    if (selection) select.value = selection;
  }

  function majCommentaireAvecDept(dept) {
    var champCom = document.getElementById("op-commentaire");
    if (!champCom || !dept) return;
    var actuel = champCom.value.trim();
    // Ne remplace que si vide ou déjà un commentaire auto « OP 34 » (le texte personnalisé est conservé)
    if (actuel === "" || /^OP ?[0-9]{1,3}[AB]?$/i.test(actuel)) {
      champCom.value = "OP " + dept;
    }
  }

  function majCommentaireAuto() {
    var champVille = document.getElementById("op-ville");
    if (!champVille) return;
    var dept = window.departementDeVille ? window.departementDeVille(champVille.value) : "";
    majCommentaireAvecDept(dept);
  }

  // Jeton anti-course : seule la dernière saisie de ville déclenche le remplissage.
  var jetonVilleApi = 0;
  // Vrai tant que la région a été remplie automatiquement (une saisie manuelle le passe à false).
  var regionAutomatique = false;

  function completerRegionDepuisVille() {
    var regionEl = document.getElementById("op-region");
    var ville = document.getElementById("op-ville").value.trim();
    var r = window.regionDeVille ? window.regionDeVille(ville) : "";
    if (r) {
      if (!regionEl.value) { regionEl.value = r; regionAutomatique = true; }
      return;
    }
    // Ville inconnue de la liste locale → recherche dans toutes les communes de France (API).
    if (!regionEl.value && ville.length >= 2 && window.communeInfo) {
      var jeton = ++jetonVilleApi;
      window.communeInfo(ville, function (info) {
        if (jeton !== jetonVilleApi) return;
        var champVille = document.getElementById("op-ville");
        if (!champVille || champVille.value.trim() !== ville) return;
        var re = document.getElementById("op-region");
        if (info && info.region && !re.value) { re.value = info.region; regionAutomatique = true; }
        if (info && info.departement) majCommentaireAvecDept(info.departement);
      });
    }
  }

  function viderFormulaire() {
    figerFormulaire(false);
    form.reset();
    document.getElementById("op-id").value = "";
    document.getElementById("btn-annuler").hidden = true;
    var btnDeb = document.getElementById("btn-debours");
    if (btnDeb) btnDeb.hidden = true;
    document.getElementById("titre-formulaire").textContent = "Nouvelle OP";
    lignesOpCourantes = [];
    lignesRender();
    remplirClients("");
    remplirChampsClient("");
  }

  // OP entièrement payée : facture encaissée ET frais de déplacement encaissés
  // (ou pas de frais du tout) : c’est elle que le filtre masque par défaut.
  function opEntierementPayee(op) {
    return !!op.paiement && (!op.frais || !!op.paiementFrais);
  }
  function filtreMode() {
    var sel = document.getElementById("op-filtre");
    var v = sel ? sel.value : "encours";
    if (v !== "toutes" && v !== "payees") v = "encours";
    return v;
  }

  function renderTable() {
    // num\u00e9rotation calcul\u00e9e sur la liste compl\u00e8te : les num\u00e9ros ne bougent pas
    // quand le filtre masque des OP
    var toutes = opsTriees();
    var numeros = numerosOps(toutes);
    var mode = filtreMode();
    var ops = toutes.filter(function (op) {
      if (mode === "payees") return opEntierementPayee(op);
      if (mode === "toutes") return true;
      return !opEntierementPayee(op);
    });
    var nbAgenda = ops.filter(function (op) { return anneeOp(op) === anneeAgenda(); }).length;
    document.getElementById("compteur").textContent = nbAgenda + " OP " + anneeAgenda() + (mode === "toutes" ? "" : " affich\u00e9es");
    tbody.innerHTML = ops.map(function (op) {
      var calc = calculsOp(op);
      var fraisAttente = op.paiement && op.frais && !op.paiementFrais;
      var st = op.paiement ? ["Payée", fraisAttente ? "statut-frais" : "statut-paye"]
        : (op.envoi || op.facture ? ["Facturée", "statut-facture"] : ["En attente", "statut-attente"]);
      var horsAnnee = anneeOp(op) !== anneeAgenda();
      var numCell = horsAnnee
        ? '<input type="text" class="cellule-edit num-libre" inputmode="numeric" data-id="' + escapeHtml(op.id) + '" value="' + escapeHtml(op.num != null && op.num !== "" ? op.num : (numeros[op.id] != null ? numeros[op.id] : "")) + '" placeholder="n°" style="width:52px;text-align:center;">'
        : '<strong>' + (numeros[op.id] || "") + '</strong>';
      // Ligne entièrement cliquable : ouvre la fiche dans le formulaire au-dessus
      return '<tr data-id="' + escapeHtml(op.id) + '" style="cursor:pointer;">' +
        '<td>' + numCell + '</td>' +
        '<td><span class="statut ' + st[1] + '"' + (fraisAttente ? ' title="Facture payée mais frais non encaissés"' : '') + '>' + st[0] + '</span></td>' +
        '<td>' + escapeHtml(formaterDate(op.date)) + '</td>' +
        '<td>' + escapeHtml(op.client || "—") + '</td>' +
        '<td>' + escapeHtml(op.societe || "—") + '</td>' +
        '<td>' + (op.forfait ? escapeHtml(op.forfait) + " €" : "—") + '</td>' +
        '<td' + ((op.paiement && op.frais && !op.paiementFrais) ? ' style="color:#b45309;font-weight:600" title="Facture payée mais frais non encaissés"' : '') + '>' + (op.frais ? escapeHtml(op.frais) + " €" : "—") + '</td>' +
        '<td>' + (calc ? escapeHtml(formaterEuro(calc.montant)) : "—") + '</td>' +
        '<td><strong>' + (calc ? escapeHtml(formaterEuro(calc.benefice)) : "—") + '</strong></td>' +
        '<td>' + escapeHtml(formaterDate(op.paiement) || "—") + '</td>' +
        '<td>' + (op.paiementFrais ? escapeHtml(formaterDate(op.paiementFrais))
          : ((op.paiement && op.frais) ? '<span style="color:#b45309;font-weight:600" title="Facture payée mais frais de déplacement non encaissés">en attente</span>' : "—")) + '</td>' +
        '<td class="actions">' +
          '<button type="button" class="btn-secondaire" data-action="modifier" data-id="' + escapeHtml(op.id) + '">✏️</button> ' +
          '<button type="button" class="btn-danger" data-action="supprimer" data-id="' + escapeHtml(op.id) + '">🗑</button>' +
        '</td>' +
      '</tr>';
    }).join("");
  }

  // Numéro libre des OP hors année de l'agenda (ex. OP 2026 → 50)
  tbody.addEventListener("change", function (e) {
    var inp = e.target.closest ? e.target.closest("input.num-libre") : null;
    if (!inp) return;
    var id = inp.getAttribute("data-id");
    var ops = opsCourantes();
    for (var i = 0; i < ops.length; i++) {
      if (ops[i].id === id) {
        var v = parseInt(inp.value.trim(), 10);
        ops[i].num = isNaN(v) ? "" : v;
        break;
      }
    }
    enregistrerOps(ops);
    renderTable();
  });

  tbody.addEventListener("click", function (e) {
    var bouton = e.target.closest("button[data-action]");
    var id = null;
    if (bouton) {
      id = bouton.getAttribute("data-id");
    } else {
      // Clic n'importe où sur la ligne (sauf champ n° libre) : ouvrir la fiche
      if (e.target.closest && e.target.closest("input.num-libre")) return;
      var tr = e.target.closest ? e.target.closest("tr[data-id]") : null;
      if (!tr) return;
      id = tr.getAttribute("data-id");
    }
    var ops = opsCourantes();
    var op = null;
    for (var i = 0; i < ops.length; i++) { if (ops[i].id === id) { op = ops[i]; break; } }
    if (!op) return;

    if (bouton && bouton.getAttribute("data-action") === "supprimer") {
      var opSup = null;
      for (var s = 0; s < ops.length; s++) { if (ops[s].id === id) { opSup = ops[s]; break; } }
      var msgSup = "Supprimer cette OP ?\n\nLa numérotation des OP suivantes sera recalculée.";
      if (estPayee(opSup)) {
        msgSup = "⚠️ Cette OP est PAYÉE (paiement saisi le " + formatDateFr(opSup.paiement) + ").\n\n" +
          "La supprimer effacera DÉFINITIVEMENT la facture et toutes ses données.\n\nSupprimer quand même ?";
      }
      if (!confirm(msgSup)) return;
      if (window.marquerSupprime) window.marquerSupprime(opSup); // pierre tombale : ne pourra plus ressusciter
      enregistrerOps(ops.filter(function (o) { return o.id !== id; }));
      try {
        var suppr = lireJson(CLE_SUPPR, []);
        suppr.push("op:" + id);
        ecrireJson(CLE_SUPPR, suppr);
      } catch (err) { /* ignore */ }
      renderTable();
      return;
    }

    ouvrirFiche(id);
  });

  // Ouvre une OP dans le formulaire (bouton ✏️ ou arrivée depuis le planning)
  function ouvrirFiche(id) {
    var ops = opsCourantes();
    var op = null;
    for (var i = 0; i < ops.length; i++) { if (ops[i].id === id) { op = ops[i]; break; } }
    if (!op) return false;
    document.getElementById("op-id").value = op.id;
    document.getElementById("op-date").value = op.date || "";
    document.getElementById("op-datefin").value = op.dateFin || "";
    document.getElementById("op-facture").value = op.facture || "";
    document.getElementById("op-commentaire").value = op.commentaire || "";
    remplirClients(op.client || "");
    CHAMPS_CLIENT.forEach(function (cle) {
      var el = document.getElementById("op-" + cle);
      if (el) el.value = op[cle] || "";
    });
    remplirPrestations(op.client || "");
    lignesOpCourantes = (op.lignes || []).slice();
    figerFormulaire(estPayee(op));
    lignesRender();
    completerRegionDepuisVille();
    document.getElementById("op-envoi").value = op.envoi || "";
    document.getElementById("op-paiement").value = op.paiement || "";
    if (document.getElementById("op-paiementfrais")) document.getElementById("op-paiementfrais").value = op.paiementFrais || "";
    majTrimestre();
    majUrssaf();
    majCalculs();
    var btnDebours = document.getElementById("btn-debours");
    if (btnDebours) btnDebours.hidden = !(parserMontant(op.frais) > 0);
    document.getElementById("btn-annuler").hidden = false;
    var numerosTitre = numerosOps();
    document.getElementById("titre-formulaire").textContent = "Modifier l'OP n° " + (numerosTitre[op.id] != null ? numerosTitre[op.id] : "");
    window.scrollTo({ top: 0, behavior: "smooth" });
    return true;
  }

  // ===== Alerte chevauchement OP / Option ou Perso =====

  function formatDateFr(iso) {
    if (!iso) return "";
    var p = iso.split("-");
    return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : iso;
  }

  function evenementsOptionPerso() {
    var suppr = {};
    lireJson(CLE_SUPPR, []).forEach(function (id) { suppr[id] = true; });
    var resultat = (((window.AGENDA && window.AGENDA.evenements) || [])).filter(function (ev) {
      return ev && ev.id && !suppr[ev.id] && ev.categorie !== "op" && !(ev.id.indexOf("op:") === 0);
    });
    lireJson(CLE_AJOUTS, []).forEach(function (ev) {
      if (ev && ev.id && !suppr[ev.id] && ev.categorie !== "op" && !(ev.id.indexOf("op:") === 0)) {
        resultat.push(ev);
      }
    });
    return resultat.map(function (ev) {
      return { id: ev.id, titre: ev.titre || "(sans titre)", categorie: ev.categorie || "", date: ev.date, dateFin: ev.dateFin || ev.date };
    });
  }

  function conflitsAvecOp(dateDebut, dateFin) {
    var finOp = dateFin || dateDebut;
    return evenementsOptionPerso().filter(function (ev) {
      return ev.date <= finOp && dateDebut <= ev.dateFin;
    });
  }

  function supprimerEvenements(conflits) {
    conflits.forEach(function (ev) {
      try { localStorage.setItem(CLE_AJOUTS, JSON.stringify(lireJson(CLE_AJOUTS, []).filter(function (a) { return a.id !== ev.id; }))); } catch (err) { /* ignore */ }
      var suppr = lireJson(CLE_SUPPR, []);
      if (suppr.indexOf(ev.id) < 0) suppr.push(ev.id);
      ecrireJson(CLE_SUPPR, suppr);
    });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (formFige) {
      alert("Cette OP est payée et ses données sont figées par sécurité.\nCliquez sur « 🔓 Déverrouiller » si vous voulez vraiment la modifier.");
      return;
    }
    var id = document.getElementById("op-id").value;
    var date = document.getElementById("op-date").value;
    var dateFin = document.getElementById("op-datefin").value;
    var client = document.getElementById("op-client").value;
    var facture = document.getElementById("op-facture").value.trim();
    majCommentaireAuto();
    var commentaire = document.getElementById("op-commentaire").value.trim();
    var envoi = document.getElementById("op-envoi").value;
    var paiement = document.getElementById("op-paiement").value;
    var paiementFrais = document.getElementById("op-paiementfrais") ? document.getElementById("op-paiementfrais").value : "";
    var urssaf = trimestreDeDate(paiement);
    var extra = collecterChampsClient();
    if (!date) return;
    if (!client || !String(extra.forfait || "").trim() || !String(extra.ville || "").trim()) {
      alert("Merci de renseigner les champs obligatoires : client, forfait et ville.");
      return;
    }
    if (dateFin && dateFin < date) {
      alert("Le dernier jour doit être postérieur ou égal au premier jour.");
      return;
    }
    var periodeOp = "du " + formatDateFr(date) + (dateFin && dateFin !== date ? " au " + formatDateFr(dateFin) : "");
    var conflits = conflitsAvecOp(date, dateFin);
    if (conflits.length) {
      var liste = conflits.map(function (ev) {
        var libelle = (ev.categorie === "perso" ? "Perso" : ev.categorie === "op" ? "OP" : "Option") + " — " + ev.titre;
        return "• " + libelle + ", " + (ev.date === ev.dateFin ? "le " + formatDateFr(ev.date) : "du " + formatDateFr(ev.date) + " au " + formatDateFr(ev.dateFin));
      }).join("\n");
      var choix = confirm("⚠️ Cette OP (" + periodeOp + ") est en même temps que :\n\n" + liste + "\n\n" +
        "OK : supprimer ces événements (Option/Perso) puis enregistrer l'OP\n" +
        "Annuler : enregistrer l'OP en gardant ces événements");
      if (choix) supprimerEvenements(conflits);
    }
    var ops = opsCourantes();
    if (id) {
      for (var i = 0; i < ops.length; i++) {
        if (ops[i].id === id) {
          ops[i].date = date; ops[i].dateFin = dateFin; ops[i].client = client;
          ops[i].facture = facture; ops[i].commentaire = commentaire;
          ops[i].envoi = envoi; ops[i].paiement = paiement; ops[i].paiementFrais = paiementFrais; ops[i].urssaf = urssaf;
          ops[i].lignes = lignesOpCourantes.slice();
          CHAMPS_CLIENT.forEach(function (cle) { ops[i][cle] = extra[cle]; });
          break;
        }
      }
    } else {
      var nouvelle = { id: "op-" + Date.now(), date: date, dateFin: dateFin, facture: facture, client: client, commentaire: commentaire, envoi: envoi, paiement: paiement, paiementFrais: paiementFrais, urssaf: urssaf, lignes: lignesOpCourantes.slice() };
      CHAMPS_CLIENT.forEach(function (cle) { nouvelle[cle] = extra[cle]; });
      ops.push(nouvelle);
    }
    enregistrerOps(ops);
    viderFormulaire();
    renderTable();
  });

  document.getElementById("btn-annuler").addEventListener("click", viderFormulaire);

  // Déverrouillage explicite d'une OP payée (gel des données)
  var btnDeverrouiller = document.getElementById("btn-deverrouiller");
  if (btnDeverrouiller) btnDeverrouiller.addEventListener("click", function () {
    if (!confirm("Déverrouiller cette OP payée pour la modifier ?\n\nSi vous ne changez rien et enregistrez, les données resteront identiques.")) return;
    figerFormulaire(false);
  });

  document.getElementById("op-client").addEventListener("change", function () {
    remplirChampsClient(this.value);
  });

  // Choisir une prestation du catalogue l'AJOUTE au forfait (cumul possible)
  document.getElementById("op-prestation").addEventListener("change", function () {
    var id = this.value;
    if (!id) return;
    var liste = prestationsPour(document.getElementById("op-client").value);
    for (var i = 0; i < liste.length; i++) {
      if (liste[i].id === id) { lignesAjouter(liste[i]); break; }
    }
    this.value = ""; // prêt pour ajouter une autre prestation
  });

  // Retrait d'une ligne (✕ sur l'étiquette)
  var contLignesOp = document.getElementById("liste-prestations-op");
  if (contLignesOp) contLignesOp.addEventListener("click", function (e) {
    var btn = e.target.closest ? e.target.closest("button[data-retirer-ligne]") : null;
    if (btn) lignesRetirer(parseInt(btn.getAttribute("data-retirer-ligne"), 10));
  });
  // Multiplicateur saisi en face d'une prestation : forfait recalculé en direct
  if (contLignesOp) contLignesOp.addEventListener("input", function (e) {
    var inp = e.target.closest ? e.target.closest("input[data-coef-ligne]") : null;
    if (!inp) return;
    var l = lignesOpCourantes[parseInt(inp.getAttribute("data-coef-ligne"), 10)];
    if (!l) return;
    var v = parserMontant(inp.value);
    l.coef = (v == null || v < 0) ? 1 : v;
    lignesRecalculerForfait();
    majCalculs();
  });
  if (contLignesOp) contLignesOp.addEventListener("change", function (e) {
    var inp = e.target.closest ? e.target.closest("input[data-coef-ligne]") : null;
    if (!inp) return;
    lignesRender(); // normalise l'affichage (multiplicateur et prix de la ligne)
  });

  ["op-forfait", "op-frais"].forEach(function (id) {
    document.getElementById(id).addEventListener("input", majCalculs);
  });

  document.getElementById("op-date").addEventListener("change", function () {
    if (this.value) document.getElementById("op-datefin").value = this.value;
    majTrimestre();
  });

  document.getElementById("op-paiement").addEventListener("input", majUrssaf);
  document.getElementById("op-paiement").addEventListener("change", majUrssaf);

  document.getElementById("op-ville").addEventListener("input", function () {
    var valeur = this.value.trim();
    var regionEl = document.getElementById("op-region");
    // Saisie d'un CODE POSTAL (5 chiffres) : recherche de la commune par CP
    // (si une seule commune correspond → ville + région + département remplis).
    if (/^[0-9]{5}$/.test(valeur)) {
      if (regionAutomatique) regionEl.value = "";
      var jetonCp = ++jetonVilleApi;
      if (window.communeInfoParCodePostal) {
        window.communeInfoParCodePostal(valeur, function (info) {
          if (jetonCp !== jetonVilleApi) return;
          var champVille = document.getElementById("op-ville");
          if (!champVille || champVille.value.trim() !== valeur) return;
          if (info && info.nom) {
            champVille.value = info.nom;
            if (info.region) { regionEl.value = info.region; regionAutomatique = true; }
            if (info.departement) majCommentaireAvecDept(info.departement);
          }
        });
      }
      return;
    }
    var r = window.regionDeVille ? window.regionDeVille(valeur) : "";
    var deptLocal = window.departementDeVille ? window.departementDeVille(valeur) : "";
    if (r) {
      regionEl.value = r;
      regionAutomatique = true;
    } else if (regionAutomatique && !deptLocal) {
      regionEl.value = "";
    }
    majCommentaireAuto();
    // Ville inconnue de la liste locale → API officielle (toutes les communes de France).
    if (!deptLocal && valeur.length >= 2 && window.communeInfo) {
      var jeton = ++jetonVilleApi;
      window.communeInfo(valeur, function (info) {
        if (jeton !== jetonVilleApi) return;
        var champVille = document.getElementById("op-ville");
        if (!champVille || champVille.value.trim() !== valeur) return;
        if (info && info.departement) majCommentaireAvecDept(info.departement);
        if (info && info.region && regionAutomatique) {
          regionEl.value = info.region;
          regionAutomatique = true;
        }
      });
    }
  });

  // Une région tapée à la main n'est plus jamais écrasée automatiquement.
  document.getElementById("op-region").addEventListener("input", function () {
    regionAutomatique = false;
  });

  // ----- Publication directe sur GitHub -----
  // (boutons « + Nouveau client » et « 💾 Fiche client » retirés du formulaire :
  //  la gestion des fiches clients se fait dans la page Client)
  function achatsPourExport() {
    var loc = lireJson(CLE_ACHATS, null);
    if (loc && loc.length !== undefined) return loc;
    return ((window.AGENDA && window.AGENDA.achats) || []).slice();
  }

  function chargesPourExport() {
    var loc = lireJson(CLE_CHARGES, null);
    if (loc && loc.length !== undefined) return loc;
    return ((window.AGENDA && window.AGENDA.charges) || []).slice();
  }

  function construireContenuData() {
    var data = window.AGENDA;
    var exportData = {
      achats: achatsPourExport(),
      charges: chargesPourExport(),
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
      ops: opsTriees().map(function (op) {
        var out = { id: op.id, date: op.date, dateFin: op.dateFin || "", facture: op.facture || "", client: op.client || "", commentaire: op.commentaire || "", envoi: op.envoi || "", paiement: op.paiement || "", paiementFrais: op.paiementFrais || "", urssaf: op.urssaf || "" };
        if (op.num != null && op.num !== "") out.num = op.num; // numéro libre des OP hors année de l'agenda
        if (op.lignes && op.lignes.length) out.lignes = op.lignes; // prestations ajoutées au forfait
        if (op.debours) out.debours = op.debours; // note de débours mémorisée
        CHAMPS_CLIENT.forEach(function (cle) { out[cle] = op[cle] || ""; });
        return out;
      }),
      prestations: (function () {
        var loc = lireJson("agenda-2027-prestations", null);
        if (loc && loc.length !== undefined) return loc;
        return (((window.AGENDA && window.AGENDA.prestations)) || []).slice();
      })(),
      clients: clientsCourants(),
        suppr: (window.listeSupprPubliee ? window.listeSupprPubliee() : []),
      evenements: (window.filtrerSuppr ? window.filtrerSuppr((data.evenements) || []) : ((data.evenements) || [])).map(function (ev) {
        return {
          id: ev.id, date: ev.date, dateFin: ev.dateFin || "",
          heure: ev.heure || "", titre: ev.titre, lieu: ev.lieu || "",
          categorie: ev.categorie, client: ev.client || "", description: ev.description || ""
        };
      })
    };
    var suiviLocal = lireJson("agenda-2027-divers", null);
    if (suiviLocal) exportData.suivi = suiviLocal;
    return "// =====================================================================\n" +
      "// DONNÉES DE L'AGENDA — GÉNÉRÉ DEPUIS LES FICHES OP\n" +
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
            message: "Mise à jour des fiches OP depuis la page web",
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
    document.getElementById("op-date").value = dateInitiale;
    document.getElementById("op-datefin").value = dateInitiale;
  }

  remplirClients("");
  majTrimestre();
  majUrssaf();
  majCalculs();

  // Filtre du tableau : par défaut, seules les OP en cours (non entièrement
  // payées) sont affichées ; le choix est mémorisé sur l’appareil.
  var selFiltre = document.getElementById("op-filtre");
  if (selFiltre) {
    try {
      var fSaved = localStorage.getItem(CLE_FILTRE);
      if (fSaved === "toutes" || fSaved === "payees" || fSaved === "encours") selFiltre.value = fSaved;
    } catch (eF) { /* ignore */ }
    selFiltre.addEventListener("change", function () {
      try { localStorage.setItem(CLE_FILTRE, selFiltre.value); } catch (eF2) { /* ignore */ }
      renderTable();
    });
  }

  renderTable();

  // Sélecteur d'année ‹ 2027 › partagé avec les autres pages : la numérotation,
  // le compteur « N OP année » et le marquage hors année suivent l'année choisie.
  var enteteOp = document.querySelector("header.site");
  if (enteteOp && window.injecterSelecteurAnnee) window.injecterSelecteurAnnee(enteteOp);
  window.anneeAfficheeChangee = function () { renderTable(); };

  // Arrivée depuis le planning (clic sur une OP) : ouvrir la fiche demandée
  try {
    var paramsFiche = new URLSearchParams(window.location.search);
    var idFiche = paramsFiche.get("op");
    if (idFiche) ouvrirFiche(idFiche);
  } catch (e) { /* ignore */ }

  // ===== Note de débours (remboursement des frais d'une OP) =====

  var DEBOURS_EMETTEUR = [
    "Olivier Sambain",
    "Impasse Fréderic Mistral",
    "Pérols, 34470",
    "06 60 50 21 51",
    "SIRET : 80845429200018",
    "osambain@gmail.com",
    "N° TVA Intracommunautaire : FR 11808454292"
  ];

  function deboursEuro(n) { return n.toFixed(2).replace(".", ",") + " €"; }

  function ouvrirDebours() {
    var id = document.getElementById("op-id").value;
    if (!id) { alert("Ouvrez d'abord une OP enregistrée (bouton ✏️ du tableau) pour générer sa note de débours."); return; }
    var ops = opsCourantes();
    var op = null;
    for (var i = 0; i < ops.length; i++) { if (ops[i].id === id) { op = ops[i]; break; } }
    if (!op) return;
    if (!(parserMontant(op.frais) > 0)) { alert("Cette OP n'a pas de frais : rien à rembourser, pas de note de débours."); return; }
    var d = op.debours || {};
    document.getElementById("debours-numero").value = d.numero || op.facture || "";
    document.getElementById("debours-date").value = d.date || new Date().toISOString().slice(0, 10);
    document.getElementById("debours-objet").value = d.objet || op.commentaire || "";
    document.getElementById("debours-lieu").value = d.lieu || op.lieu || "";
    document.getElementById("debours-dateprestation").value = d.datePrestation || op.dateFin || op.date || "";
    document.getElementById("debours-tva").value = d.tva || "";
    document.getElementById("lightbox-debours").hidden = false;
  }

  function fermerDebours() {
    document.getElementById("lightbox-debours").hidden = true;
  }

  function genererDebours() {
    var id = document.getElementById("op-id").value;
    var ops = opsCourantes();
    var op = null;
    for (var i = 0; i < ops.length; i++) { if (ops[i].id === id) { op = ops[i]; break; } }
    if (!op) { fermerDebours(); return; }
    var ht = parserMontant(op.frais) || 0;
    if (!(ht > 0)) { alert("Cette OP n'a pas de frais : rien à rembourser, pas de note de débours."); return; }
    // Coordonnées du client (fiche client de l'OP), pour l'en-tête du document
    var fiche = null;
    clientsCourants().forEach(function (c) { if (c.nom === op.client) fiche = c; });
    var lignesClient = [];
    if (fiche) {
      if (fiche.societe) lignesClient.push(fiche.societe);
      if (fiche.nom && fiche.nom !== fiche.societe) lignesClient.push(fiche.nom);
      if (fiche.contact) lignesClient.push(fiche.contact);
      if (fiche.adresseFacturation) {
        // Rue sur une ligne, code postal + ville sur la ligne suivante
        var mAddr = String(fiche.adresseFacturation).match(/^(.*?)[,\s]+(\d{5}\b.*)$/);
        if (mAddr) { lignesClient.push(mAddr[1].trim()); lignesClient.push(mAddr[2].trim()); }
        else lignesClient.push(fiche.adresseFacturation);
      }
      if (fiche.mail) lignesClient.push(fiche.mail);
      if (fiche.telephone) lignesClient.push(fiche.telephone);
    } else if (op.client) {
      lignesClient.push(op.client);
    }
    var tva = parserMontant(document.getElementById("debours-tva").value) || 0;
    var numero = document.getElementById("debours-numero").value.trim();
    var dateNote = document.getElementById("debours-date").value;
    var objet = document.getElementById("debours-objet").value.trim();
    var lieu = document.getElementById("debours-lieu").value.trim();
    var datePrest = document.getElementById("debours-dateprestation").value;
    if (!dateNote) { alert("Indiquez la date de la note."); return; }
    // Mémorisé sur l'OP pour pouvoir régénérer la note à l'identique
    for (var j = 0; j < ops.length; j++) {
      if (ops[j].id === id) {
        ops[j].debours = { numero: numero, date: dateNote, objet: objet, lieu: lieu, datePrestation: datePrest, tva: document.getElementById("debours-tva").value.trim() };
        break;
      }
    }
    enregistrerOps(ops);
    imprimerDebours({ numero: numero, dateNote: dateNote, objet: objet, lieu: lieu, ville: op.ville || "", datePrestation: datePrest, ht: ht, tva: tva, client: lignesClient });
  }

  function imprimerDebours(info) {
    var lignesEmetteur = DEBOURS_EMETTEUR.map(function (l) { return escapeHtml(l); }).join("<br>");
    var ttc = Math.round((info.ht + info.tva) * 100) / 100;
    var html = "<!DOCTYPE html><html lang=\"fr\"><head><meta charset=\"utf-8\"><title>Note de débours " + escapeHtml(info.numero || "") + "</title><style>" +
      "* { box-sizing: border-box; }" +
      "body { font-family: Arial, Helvetica, sans-serif; color: #1e293b; margin: 14mm; font-size: 13.5px; }" +
      ".entete { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }" +
      ".emetteur { line-height: 1.55; }" +
      ".cadre-double { border: 1.5px solid #1e293b; padding: 3px; }" +
      ".cadre-interieur { border: 3px solid #1e293b; padding: 7px 11px; }" +
      ".cadre-label { font-size: 11px; color: #475569; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 4px; }" +
      ".note-numero { font-size: 16px; font-weight: bold; }" +
      ".note-titre { font-size: 17px; font-weight: bold; letter-spacing: 1px; margin-bottom: 6px; }" +
      ".titre-droite { text-align: right; line-height: 1.5; }" +
      ".bloc-objet { margin: 28px 0 20px; line-height: 1.6; }" +
      ".bloc-objet p { margin: 0; }" +
      "table { width: 100%; border-collapse: collapse; margin-top: 8px; }" +
      "th, td { border: 1px solid #94a3b8; padding: 8px 10px; text-align: left; vertical-align: top; }" +
      "th { background: #f1f5f9; font-size: 11px; letter-spacing: .5px; }" +
      "td.montant, th.montant { text-align: right; white-space: nowrap; width: 110px; }" +
      ".bloc-client { margin: 0 0 18px auto; width: 36%; line-height: 1.6; font-size: 14px; }" +
      ".bloc-objet { margin-top: 86px; }" +
      ".bloc-client .client-nom { font-weight: bold; }" +
      ".annexe { color: #64748b; font-style: italic; font-size: 11px; }" +
      ".iban { margin-top: 26px; line-height: 1.6; }" +
      "@media print { @page { size: A4; margin: 0; } body { margin: 14mm; } }" +
      "</style></head><body>" +
      '<div class="entete">' +
      '<div class="cadre-double"><div class="cadre-interieur emetteur">' +
      '<div class="cadre-label">Envoyée par</div>' +
      lignesEmetteur +
      "</div></div>" +
      '<div class="titre-droite"><div class="note-titre">NOTE DE DEBOURS</div>' +
      (info.numero ? '<div class="note-numero">' + escapeHtml(info.numero) + "</div>" : "") +
      "<div>" + escapeHtml(formatDateFr(info.dateNote)) + "</div></div>" +
      "</div>" +
      (info.client && info.client.length
        ? '<div class="bloc-client cadre-double"><div class="cadre-interieur">' +
          '<div class="cadre-label">À destination de</div>' +
          info.client.map(function (l, i) { return (i === 0 ? '<div class="client-nom">' : '<div>') + escapeHtml(l) + "</div>"; }).join("") +
          "</div></div>"
        : "") +
      '<div class="bloc-objet">' +
      (info.objet ? "<p><strong>Objet :</strong> " + escapeHtml(info.objet) + "</p>" : "") +
      (info.lieu ? "<p><strong>Lieu :</strong> " + escapeHtml(info.lieu) + (info.ville ? ", " + escapeHtml(info.ville) : "") + "</p>" : "") +
      (info.datePrestation ? "<p><strong>Date :</strong> " + escapeHtml(formatDateFr(info.datePrestation)) + "</p>" : "") +
      "</div>" +
      "<table><thead><tr><th>DESCRIPTION</th><th class=\"montant\">FRAIS HT</th><th class=\"montant\">TVA</th><th class=\"montant\">FRAIS TTC</th></tr></thead><tbody>" +
      "<tr><td>Frais de déplacement TTC<br><span class=\"annexe\">Détail et justificatifs en annexe</span></td>" +
      "<td class=\"montant\">" + deboursEuro(info.ht) + "</td>" +
      "<td class=\"montant\">" + deboursEuro(info.tva) + "</td>" +
      "<td class=\"montant\">" + deboursEuro(ttc) + "</td></tr></tbody></table>" +
      '<p class="iban">Veuillez établir les virements sur le compte IBAN FR76 4061 8804 8000 0402 1565 833<br>Les règlements doivent être effectués dans les 30 jours.</p>' +
      "</body></html>";
    var iframe = document.createElement("iframe");
    iframe.style.position = "fixed"; iframe.style.right = "0"; iframe.style.bottom = "0";
    iframe.style.width = "0"; iframe.style.height = "0"; iframe.style.border = "0";
    document.body.appendChild(iframe);
    var doc = iframe.contentWindow.document;
    doc.open(); doc.write(html); doc.close();
    var nettoyer = function () { if (iframe.parentNode) iframe.parentNode.removeChild(iframe); };
    if (iframe.contentWindow.addEventListener) iframe.contentWindow.addEventListener("afterprint", nettoyer);
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    setTimeout(nettoyer, 60000); // repli si afterprint ne se déclenche pas
    fermerDebours();
  }

  var btnDebours = document.getElementById("btn-debours");
  if (btnDebours) btnDebours.addEventListener("click", ouvrirDebours);
  var btnDeboursGenerer = document.getElementById("btn-debours-generer");
  if (btnDeboursGenerer) btnDeboursGenerer.addEventListener("click", genererDebours);
  var btnDeboursFermer = document.getElementById("btn-debours-fermer");
  if (btnDeboursFermer) btnDeboursFermer.addEventListener("click", fermerDebours);
  var lightboxDebours = document.getElementById("lightbox-debours");
  if (lightboxDebours) lightboxDebours.addEventListener("click", function (e) { if (e.target === this) fermerDebours(); });
})();
