// =====================================================================
// EXPORT EXCEL — génère un vrai classeur .xlsx (ZIP + XML) sans dépendance
// Feuilles : OP, Prestations, Achats, Charges, Clients, Evenements
// Le fichier est construit localement dans le navigateur (aucun envoi).
// =====================================================================
(function () {
  "use strict";

  var CLE_OPS = "agenda-2027-ops";
  var CLE_SOCIETES = "agenda-2027-societes";
  var CLE_ACHATS = "agenda-2027-achats";
  var CLE_CHARGES = "agenda-2027-charges";
  var CLE_PRESTATIONS = "agenda-2027-prestations";

  function lireJson(cle) {
    try {
      var brut = localStorage.getItem(cle);
      if (!brut) return null;
      var v = JSON.parse(brut);
      return Array.isArray(v) ? v : null;
    } catch (e) { return null; }
  }

  function liste(cle, base) {
    var l = lireJson(cle);
    if (l && l.length) return l;
    if (window.AGENDA && Array.isArray(window.AGENDA[base])) return window.AGENDA[base];
    return [];
  }

  function parserMontant(v) {
    if (v == null) return null;
    var s = String(v).replace(/[\s\u00a0\u20ac]/g, "").replace(",", ".");
    if (!s) return null;
    var n = parseFloat(s);
    return isNaN(n) ? null : n;
  }

  function escapeXml(s) {
    if (s == null) s = "";
    s = String(s)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
    return s;
  }

  // ------------------------------------------------------------------
  // CRC32 (pour les entrées ZIP)
  // ------------------------------------------------------------------
  var TABLE_CRC = (function () {
    var t = [], c, n, k;
    for (n = 0; n < 256; n++) {
      c = n;
      for (k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(octets) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < octets.length; i++) c = TABLE_CRC[(c ^ octets[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function utf8(s) {
    var chaine = unescape(encodeURIComponent(s));
    var out = [];
    for (var i = 0; i < chaine.length; i++) out.push(chaine.charCodeAt(i) & 0xFF);
    return out;
  }

  function u16c(arr, v) { arr.push(v & 0xFF, (v >>> 8) & 0xFF); }
  function u32c(arr, v) { arr.push(v & 0xFF, (v >>> 8) & 0xFF, (v >>> 16) & 0xFF, (v >>> 24) & 0xFF); }

  // ZIP en mode "store" (pas de compression) — suffit pour un xlsx valide
  function zip(fichiers) {
    // fichiers = [{nom, octets}]
    var local = [], central = [], offset = 0;
    var maintenant = new Date();
    var dosTemps = ((maintenant.getHours() & 0x1F) << 11) | ((maintenant.getMinutes() & 0x3F) << 5) | ((Math.floor(maintenant.getSeconds() / 2)) & 0x1F);
    var dosDate = (((maintenant.getFullYear() - 1980) & 0x7F) << 9) | (((maintenant.getMonth() + 1) & 0x0F) << 5) | (maintenant.getDate() & 0x1F);

    fichiers.forEach(function (f) {
      var nom = utf8(f.nom);
      var crc = crc32(f.octets);
      // entree locale
      u32c(local, 0x04034b50);
      u16c(local, 20);            // version
      u16c(local, 0x0800);        // drapeau UTF-8
      u16c(local, 0);             // methode store
      u16c(local, dosTemps);
      u16c(local, dosDate);
      u32c(local, crc);
      u32c(local, f.octets.length);   // taille compresse
      u32c(local, f.octets.length);   // taille originale
      u16c(local, nom.length);
      u16c(local, 0);             // extra length
      nom.forEach(function (b) { local.push(b); });
      f.octets.forEach(function (b) { local.push(b); });

      // entree centrale
      u32c(central, 0x02014b50);
      u16c(central, 20);          // version faite par
      u16c(central, 20);          // version necessaire
      u16c(central, 0x0800);
      u16c(central, 0);
      u16c(central, dosTemps);
      u16c(central, dosDate);
      u32c(central, crc);
      u32c(central, f.octets.length);
      u32c(central, f.octets.length);
      u16c(central, nom.length);
      u16c(central, 0);           // extra
      u16c(central, 0);           // commentaire
      u16c(central, 0);           // disque
      u16c(central, 0);           // attributs internes
      u32c(central, 0);           // attributs externes
      u32c(central, offset);
      nom.forEach(function (b) { central.push(b); });

      offset += 30 + nom.length + f.octets.length;
    });

    var out = local.concat(central);
    u32c(out, 0x06054b50);
    u16c(out, 0);               // disque
    u16c(out, 0);               // disque central
    u16c(out, fichiers.length);
    u16c(out, fichiers.length);
    u32c(out, central.length);
    u32c(out, offset);
    u16c(out, 0);               // longueur commentaire
    return out;
  }

  // ------------------------------------------------------------------
  // Feuilles XML
  // ------------------------------------------------------------------
  function colRef(i) {
    var s = "";
    i++;
    while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
    return s;
  }

  function feuilleXml(lignes) {
    var xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    xml += '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>';
    lignes.forEach(function (ligne, r) {
      xml += '<row r="' + (r + 1) + '">';
      ligne.forEach(function (cell, c) {
        if (cell == null || cell === "") return;
        var ref = colRef(c) + (r + 1);
        if (typeof cell === "number" && isFinite(cell)) {
          xml += '<c r="' + ref + '"><v>' + cell + '</v></c>';
        } else {
          xml += '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + escapeXml(cell) + '</t></is></c>';
        }
      });
      xml += '</row>';
    });
    xml += '</sheetData></worksheet>';
    return xml;
  }

  // ------------------------------------------------------------------
  // Donnees
  // ------------------------------------------------------------------
  function opsTriees() {
    var ops = liste(CLE_OPS, "ops").slice();
    ops.sort(function (a, b) {
      var da = String(a.date || ""), db = String(b.date || "");
      if (da !== db) return da < db ? -1 : 1;
      return String(a.id) < String(b.id) ? -1 : 1;
    });
    return ops;
  }

  function lignesEnTexte(op) {
    if (!op.lignes || !op.lignes.length) return "";
    return op.lignes.map(function (l) {
      var coef = parseFloat(l.coef);
      if (isNaN(coef) || coef < 0 || coef === 1) coef = null;
      return l.nom + (coef ? " × " + String(coef).replace(".", ",") : "");
    }).join(" ; ");
  }

  function calculsOp(op) {
    var forfait = parserMontant(op.forfait);
    if (forfait == null) return null;
    var frais = parserMontant(op.frais) || 0;
    return {
      totalHt: forfait + frais,
      tva: forfait * 0.20,
      montant: forfait + frais + forfait * 0.20,
      charges: forfait * 0.256,
      benefice: forfait - forfait * 0.256
    };
  }

  function arrondi(n) { return Math.round(n * 100) / 100; }

  function construireFeuilles() {
    var feuilles = [];

    // --- OP ---
    var teteOp = ["N°", "N° interne", "Date début", "Date fin", "Client", "Commentaire", "Société", "Ville", "Lieu", "Région",
      "Forfait HT (€)", "Frais (€)", "Total HT (€)", "TVA 20 % (€)", "Montant facturé TTC (€)", "Charges sociales (€)", "Bénéfice (€)",
      "Prestations", "N° facture", "Envoi facture", "Paiement", "Paiement des frais", "Trimestre URSSAF"];
    var lignesOp = [teteOp];
    opsTriees().forEach(function (op) {
      var c = calculsOp(op);
      lignesOp.push([
        op.num != null && op.num !== "" ? Number(op.num) : null,
        op.id,
        op.date || "",
        op.dateFin || "",
        op.client || "",
        op.commentaire || "",
        op.societe || "",
        op.ville || "",
        op.lieu || "",
        op.region || "",
        parserMontant(op.forfait) != null ? arrondi(parserMontant(op.forfait)) : null,
        parserMontant(op.frais) != null ? arrondi(parserMontant(op.frais)) : null,
        c ? arrondi(c.totalHt) : null,
        c ? arrondi(c.tva) : null,
        c ? arrondi(c.montant) : null,
        c ? arrondi(c.charges) : null,
        c ? arrondi(c.benefice) : null,
        lignesEnTexte(op),
        op.facture || "",
        op.envoi || "",
        op.paiement || "",
        op.paiementFrais || "",
        trimestreDeDate(op.paiement) || trimestreDeDate(op.date) || ""
      ]);
    });
    feuilles.push({ nom: "OP", lignes: lignesOp });

    // --- Prestations ---
    var lignesPr = [["Client", "Type de prestation", "Prix HT (€)"]];
    liste(CLE_PRESTATIONS, "prestations").forEach(function (p) {
      lignesPr.push([p.client || "", p.nom || "", parserMontant(p.prix) != null ? arrondi(parserMontant(p.prix)) : (p.prix || "")]);
    });
    feuilles.push({ nom: "Prestations", lignes: lignesPr });

    // --- Achats ---
    var lignesAc = [["Date", "Objet", "Fournisseur", "Prix HT (€)", "TVA (€)", "Prix TTC (€)"]];
    liste(CLE_ACHATS, "achats").forEach(function (a) {
      var ht = parserMontant(a.prix);
      lignesAc.push([
        a.date || "",
        a.objet || "",
        a.fournisseur || "",
        ht != null ? arrondi(ht) : (a.prix || ""),
        ht != null ? arrondi(ht * 0.20) : null,
        ht != null ? arrondi(ht * 1.20) : null
      ]);
    });
    feuilles.push({ nom: "Achats", lignes: lignesAc });

    // --- Charges ---
    var lignesCh = [["Objet", "Fournisseur", "Prix (€)", "Récurrence"]];
    liste(CLE_CHARGES, "charges").forEach(function (ch) {
      lignesCh.push([ch.objet || "", ch.fournisseur || "", parserMontant(ch.prix) != null ? arrondi(parserMontant(ch.prix)) : (ch.prix || ""), ch.recurrence || ""]);
    });
    feuilles.push({ nom: "Charges", lignes: lignesCh });

    // --- Clients ---
    // Un client (société donneuse d'ordre) n'a pas de lieu propre : les
    // villes/lieux/régions d'intervention sont portées par chaque OP.
    // En revanche, les infos de contact sont bien propres au client.
    var lignesCl = [["Nom", "Contact", "Adresse de facturation", "Mail", "Téléphone", "Forfait (€)", "Frais (€)"]];
    liste(CLE_SOCIETES, "clients").forEach(function (cl) {
      lignesCl.push([cl.nom || "", cl.contact || "", cl.adresseFacturation || "", cl.mail || "", cl.telephone || "",
        parserMontant(cl.forfait) != null ? arrondi(parserMontant(cl.forfait)) : (cl.forfait || ""),
        parserMontant(cl.frais) != null ? arrondi(parserMontant(cl.frais)) : (cl.frais || "")]);
    });
    feuilles.push({ nom: "Clients", lignes: lignesCl });

    // --- Evenements (hors OP du planning) ---
    var lignesEv = [["Date", "Date fin", "Heure", "Titre", "Lieu", "Catégorie", "Description"]];
    liste("agenda-2027-ajouts", "evenements").forEach(function (ev) {
      if (String(ev.id || "").indexOf("op:") === 0) return;
      lignesEv.push([ev.date || "", ev.dateFin || "", ev.heure || "", ev.titre || "", ev.lieu || "", ev.categorie || "", ev.description || ""]);
    });
    feuilles.push({ nom: "Evenements", lignes: lignesEv });

    return feuilles;
  }

  // Trimestre avec année (ex. « T4 2026 »), calculé de préférence depuis la
  // date de paiement (encaissement) — même mécanique que les fiches OP.
  function trimestreDeDate(d) {
    if (!d) return "";
    var m = String(d).match(/^(\d{4})-(\d{2})/);
    if (!m) return "";
    var mois = parseInt(m[2], 10);
    if (!(mois >= 1 && mois <= 12)) return "";
    return "T" + (Math.floor((mois - 1) / 3) + 1) + " " + m[1];
  }

  // ------------------------------------------------------------------
  // Construction du classeur
  // ------------------------------------------------------------------
  function construireXlsx() {
    var feuilles = construireFeuilles();

    var contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>';
    feuilles.forEach(function (f, i) {
      contentTypes += '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
    });
    contentTypes += '</Types>';

    var relsRacine = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      '</Relationships>';

    var workbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>';
    feuilles.forEach(function (f, i) {
      workbook += '<sheet name="' + escapeXml(f.nom) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>';
    });
    workbook += '</sheets></workbook>';

    var relsWorkbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
    feuilles.forEach(function (f, i) {
      relsWorkbook += '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>';
    });
    relsWorkbook += '<Relationship Id="rId' + (feuilles.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>';
    relsWorkbook += '</Relationships>';

    var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>' +
      '<fills count="1"><fill><patternFill patternType="none"/></fill></fills>' +
      '<borders count="1"><border/></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs>' +
      '</styleSheet>';

    var fichiers = [
      { nom: "[Content_Types].xml", octets: utf8(contentTypes) },
      { nom: "_rels/.rels", octets: utf8(relsRacine) },
      { nom: "xl/workbook.xml", octets: utf8(workbook) },
      { nom: "xl/_rels/workbook.xml.rels", octets: utf8(relsWorkbook) },
      { nom: "xl/styles.xml", octets: utf8(styles) }
    ];
    feuilles.forEach(function (f, i) {
      fichiers.push({ nom: "xl/worksheets/sheet" + (i + 1) + ".xml", octets: utf8(feuilleXml(f.lignes)) });
    });

    return zip(fichiers);
  }

  function telecharger(octets, nom) {
    var blob = new Blob([new Uint8Array(octets)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = nom;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function exporter() {
    var d = new Date();
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    var nom = "agenda-donnees-" + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + ".xlsx";
    try {
      telecharger(construireXlsx(), nom);
    } catch (e) {
      alert("Impossible de générer le fichier Excel : " + e.message);
    }
  }

  var btn = document.getElementById("btn-excel");
  if (btn) btn.addEventListener("click", exporter);

  // hook de test
  window.exportExcelConstruire = construireXlsx;
})();
