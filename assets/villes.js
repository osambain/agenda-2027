// Correspondance ville → région administrative française.
// "Online" est traité à part : région = "Online".
window.VILLES_REGIONS = {
  // Île-de-France
  "paris": "Île-de-France", "versailles": "Île-de-France", "boulogne-billancourt": "Île-de-France",
  "saint-denis": "Île-de-France", "argenteuil": "Île-de-France", "nanterre": "Île-de-France",
  "creteil": "Île-de-France", "evry": "Île-de-France", "evry-courcouronnes": "Île-de-France",
  "vitry-sur-seine": "Île-de-France", "colombes": "Île-de-France", "asnieres-sur-seine": "Île-de-France",
  "courbevoie": "Île-de-France", "rueil-malmaison": "Île-de-France", "levallois-perret": "Île-de-France",
  "issy-les-moulineaux": "Île-de-France", "montreuil": "Île-de-France", "aubervilliers": "Île-de-France",
  "drancy": "Île-de-France", "noisy-le-grand": "Île-de-France", "pantin": "Île-de-France",
  "sarcelles": "Île-de-France", "cergy": "Île-de-France", "pontoise": "Île-de-France",
  "meaux": "Île-de-France", "melun": "Île-de-France", "saint-maur-des-fosses": "Île-de-France",
  "gennevilliers": "Île-de-France", "palaiseau": "Île-de-France", "massy": "Île-de-France",
  "saint-germain-en-laye": "Île-de-France", "poissy": "Île-de-France", "marne-la-vallee": "Île-de-France",

  // Provence-Alpes-Côte d'Azur
  "marseille": "PACA", "nice": "PACA", "toulon": "PACA", "aix-en-provence": "PACA",
  "avignon": "PACA", "cannes": "PACA", "antibes": "PACA", "draguignan": "PACA",
  "grasse": "PACA", "hyeres": "PACA", "la seyne-sur-mer": "PACA", "martigues": "PACA",
  "arles": "PACA", "salon-de-provence": "PACA", "istres": "PACA", "gap": "PACA",
  "manosque": "PACA", "digne-les-bains": "PACA", "vence": "PACA", "menton": "PACA",

  // Auvergne-Rhône-Alpes
  "lyon": "Auvergne-Rhône-Alpes", "villeurbanne": "Auvergne-Rhône-Alpes", "grenoble": "Auvergne-Rhône-Alpes",
  "saint-etienne": "Auvergne-Rhône-Alpes", "clermont-ferrand": "Auvergne-Rhône-Alpes",
  "annecy": "Auvergne-Rhône-Alpes", "chambery": "Auvergne-Rhône-Alpes", "valence": "Auvergne-Rhône-Alpes",
  "vienne": "Auvergne-Rhône-Alpes", "bourg-en-bresse": "Auvergne-Rhône-Alpes",
  "aix-les-bains": "Auvergne-Rhône-Alpes", "annemasse": "Auvergne-Rhône-Alpes",
  "thonon-les-bains": "Auvergne-Rhône-Alpes", "roanne": "Auvergne-Rhône-Alpes",

  // Occitanie
  "toulouse": "Occitanie", "montpellier": "Occitanie", "nimes": "Occitanie", "perpignan": "Occitanie",
  "beziers": "Occitanie", "sete": "Occitanie", "narbonne": "Occitanie", "albi": "Occitanie",
  "tarbes": "Occitanie", "castres": "Occitanie", "rodez": "Occitanie", "cahors": "Occitanie",
  "mende": "Occitanie", "auch": "Occitanie", "foix": "Occitanie", "agde": "Occitanie",
  "frontignan": "Occitanie", "lunel": "Occitanie", "castries": "Occitanie",
  "la grande-motte": "Occitanie", "palavas-les-flots": "Occitanie", "saint-gilles": "Occitanie",
  "lattes": "Occitanie", "perols": "Occitanie", "jacou": "Occitanie", "clapiers": "Occitanie",

  // Nouvelle-Aquitaine
  "bordeaux": "Nouvelle-Aquitaine", "limoges": "Nouvelle-Aquitaine", "poitiers": "Nouvelle-Aquitaine",
  "pau": "Nouvelle-Aquitaine", "la rochelle": "Nouvelle-Aquitaine", "niort": "Nouvelle-Aquitaine",
  "angouleme": "Nouvelle-Aquitaine", "agen": "Nouvelle-Aquitaine", "perigueux": "Nouvelle-Aquitaine",
  "bayonne": "Nouvelle-Aquitaine", "biarritz": "Nouvelle-Aquitaine", "arcachon": "Nouvelle-Aquitaine",
  "merignac": "Nouvelle-Aquitaine", "talon": "Nouvelle-Aquitaine", "brive-la-gaillarde": "Nouvelle-Aquitaine",
  "mont-de-marsan": "Nouvelle-Aquitaine", "dax": "Nouvelle-Aquitaine", "saintes": "Nouvelle-Aquitaine",
  "rochefort": "Nouvelle-Aquitaine", "cognac": "Nouvelle-Aquitaine", "bergerac": "Nouvelle-Aquitaine",

  // Hauts-de-France
  "lille": "Hauts-de-France", "amiens": "Hauts-de-France", "roubaix": "Hauts-de-France",
  "tourcoing": "Hauts-de-France", "dunkerque": "Hauts-de-France", "calais": "Hauts-de-France",
  "arras": "Hauts-de-France", "beauvais": "Hauts-de-France", "valenciennes": "Hauts-de-France",
  "douai": "Hauts-de-France", "cambrai": "Hauts-de-France", "maubeuge": "Hauts-de-France",
  "boulogne-sur-mer": "Hauts-de-France", "saint-omer": "Hauts-de-France", "creil": "Hauts-de-France",
  "compiegne": "Hauts-de-France", "villeneuve-d-ascq": "Hauts-de-France", "lens": "Hauts-de-France",

  // Grand Est
  "strasbourg": "Grand Est", "reims": "Grand Est", "metz": "Grand Est", "nancy": "Grand Est",
  "mulhouse": "Grand Est", "colmar": "Grand Est", "troyes": "Grand Est",
  "charleville-mezieres": "Grand Est", "chalons-en-champagne": "Grand Est", "epinal": "Grand Est",
  "bar-le-duc": "Grand Est", "verdun": "Grand Est", "thionville": "Grand Est",
  "haguenau": "Grand Est", "saint-die": "Grand Est", "forbach": "Grand Est",

  // Pays de la Loire
  "nantes": "Pays de la Loire", "angers": "Pays de la Loire", "le mans": "Pays de la Loire",
  "saint-nazaire": "Pays de la Loire", "cholet": "Pays de la Loire", "la roche-sur-yon": "Pays de la Loire",
  "laval": "Pays de la Loire", "saumur": "Pays de la Loire", "sable-sur-sarthe": "Pays de la Loire",
  "saint-herblain": "Pays de la Loire", "rezé": "Pays de la Loire", "vertou": "Pays de la Loire",

  // Bretagne
  "rennes": "Bretagne", "brest": "Bretagne", "quimper": "Bretagne", "lorient": "Bretagne",
  "vannes": "Bretagne", "saint-brieuc": "Bretagne", "saint-malo": "Bretagne", "lannion": "Bretagne",
  "concarneau": "Bretagne", "fouesnant": "Bretagne", "lanester": "Bretagne", "quimperle": "Bretagne",

  // Normandie
  "rouen": "Normandie", "le havre": "Normandie", "caen": "Normandie",
  "cherbourg-en-cotentin": "Normandie", "evreux": "Normandie", "dieppe": "Normandie",
  "alencon": "Normandie", "saint-lo": "Normandie", "lisieux": "Normandie",
  "elbeuf": "Normandie", "sotteville-les-rouen": "Normandie", "herouville-saint-clair": "Normandie",

  // Centre-Val de Loire
  "tours": "Centre-Val de Loire", "orleans": "Centre-Val de Loire", "bourges": "Centre-Val de Loire",
  "blois": "Centre-Val de Loire", "chartres": "Centre-Val de Loire", "chateauroux": "Centre-Val de Loire",
  "vendome": "Centre-Val de Loire", "dreux": "Centre-Val de Loire", "joue-les-tours": "Centre-Val de Loire",
  "olivet": "Centre-Val de Loire", "fleury-les-aubrais": "Centre-Val de Loire",

  // Bourgogne-Franche-Comté
  "dijon": "Bourgogne-Franche-Comté", "besancon": "Bourgogne-Franche-Comté", "belfort": "Bourgogne-Franche-Comté",
  "chalon-sur-saone": "Bourgogne-Franche-Comté", "nevers": "Bourgogne-Franche-Comté",
  "auxerre": "Bourgogne-Franche-Comté", "macon": "Bourgogne-Franche-Comté",
  "montbeliard": "Bourgogne-Franche-Comté", "dole": "Bourgogne-Franche-Comté",
  "lons-le-saunier": "Bourgogne-Franche-Comté", "sens": "Bourgogne-Franche-Comté",

  // Corse
  "ajaccio": "Corse", "bastia": "Corse", "corte": "Corse", "porto-vecchio": "Corse", "calvi": "Corse"
};

window.regionDeVille = function (ville) {
  var v = String(ville == null ? "" : ville).trim().toLowerCase();
  try {
    v = v.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  } catch (e) { /* navigateur ancien */ }
  if (!v) return "";
  if (v === "online") return "Online";
  return window.VILLES_REGIONS[v] || "";
};

// Correspondance ville -> numéro de département (pour le commentaire auto « OP 34 »…).
window.VILLES_DEPARTEMENTS = {
  // Île-de-France
  "paris": "75", "versailles": "78", "boulogne-billancourt": "92", "saint-denis": "93",
  "argenteuil": "95", "nanterre": "92", "creteil": "94", "evry": "91", "evry-courcouronnes": "91",
  "vitry-sur-seine": "94", "colombes": "92", "asnieres-sur-seine": "92", "courbevoie": "92",
  "rueil-malmaison": "92", "levallois-perret": "92", "issy-les-moulineaux": "92", "montreuil": "93",
  "aubervilliers": "93", "drancy": "93", "noisy-le-grand": "93", "pantin": "93", "sarcelles": "95",
  "cergy": "95", "pontoise": "95", "meaux": "77", "melun": "77", "saint-maur-des-fosses": "94",
  "gennevilliers": "92", "palaiseau": "91", "massy": "91", "saint-germain-en-laye": "78",
  "poissy": "78", "marne-la-vallee": "77",

  // Provence-Alpes-Côte d'Azur
  "marseille": "13", "nice": "06", "toulon": "83", "aix-en-provence": "13", "avignon": "84",
  "cannes": "06", "antibes": "06", "draguignan": "83", "grasse": "06", "hyeres": "83",
  "la seyne-sur-mer": "83", "martigues": "13", "arles": "13", "salon-de-provence": "13",
  "istres": "13", "gap": "05", "manosque": "04", "digne-les-bains": "04", "vence": "06", "menton": "06",

  // Auvergne-Rhône-Alpes
  "lyon": "69", "villeurbanne": "69", "grenoble": "38", "saint-etienne": "42",
  "clermont-ferrand": "63", "annecy": "74", "chambery": "73", "valence": "26", "vienne": "38",
  "bourg-en-bresse": "01", "aix-les-bains": "73", "annemasse": "74", "thonon-les-bains": "74", "roanne": "42",

  // Occitanie
  "toulouse": "31", "montpellier": "34", "nimes": "30", "perpignan": "66", "beziers": "34",
  "sete": "34", "narbonne": "11", "albi": "81", "tarbes": "65", "castres": "81", "rodez": "12",
  "cahors": "46", "mende": "48", "auch": "32", "foix": "09", "agde": "34", "frontignan": "34",
  "lunel": "34", "castries": "34", "la grande-motte": "34", "palavas-les-flots": "34",
  "saint-gilles": "30", "lattes": "34", "perols": "34", "jacou": "34", "clapiers": "34",

  // Nouvelle-Aquitaine
  "bordeaux": "33", "limoges": "87", "poitiers": "86", "pau": "64", "la rochelle": "17",
  "niort": "79", "angouleme": "16", "agen": "47", "perigueux": "24", "bayonne": "64",
  "biarritz": "64", "arcachon": "33", "merignac": "33", "brive-la-gaillarde": "19",
  "mont-de-marsan": "40", "dax": "40", "saintes": "17", "rochefort": "17", "cognac": "16", "bergerac": "24",

  // Hauts-de-France
  "lille": "59", "amiens": "80", "roubaix": "59", "tourcoing": "59", "dunkerque": "59",
  "calais": "62", "arras": "62", "beauvais": "60", "valenciennes": "59", "douai": "59",
  "cambrai": "59", "maubeuge": "59", "boulogne-sur-mer": "62", "saint-omer": "62",
  "creil": "60", "compiegne": "60", "villeneuve-d-ascq": "59", "lens": "62",

  // Grand Est
  "strasbourg": "67", "reims": "51", "metz": "57", "nancy": "54", "mulhouse": "68", "colmar": "68",
  "troyes": "10", "charleville-mezieres": "08", "chalons-en-champagne": "51", "epinal": "88",
  "bar-le-duc": "55", "verdun": "55", "thionville": "57", "haguenau": "67", "saint-die": "88", "forbach": "57",

  // Pays de la Loire
  "nantes": "44", "angers": "49", "le mans": "72", "saint-nazaire": "44", "cholet": "49",
  "la roche-sur-yon": "85", "laval": "53", "saumur": "49", "sable-sur-sarthe": "72",
  "saint-herblain": "44", "reze": "44", "vertou": "44",

  // Bretagne
  "rennes": "35", "brest": "29", "quimper": "29", "lorient": "56", "vannes": "56",
  "saint-brieuc": "22", "saint-malo": "35", "lannion": "22", "concarneau": "29",
  "fouesnant": "29", "lanester": "56", "quimperle": "29",

  // Normandie
  "rouen": "76", "le havre": "76", "caen": "14", "cherbourg-en-cotentin": "50", "evreux": "27",
  "dieppe": "76", "alencon": "61", "saint-lo": "50", "lisieux": "14", "elbeuf": "76",
  "sotteville-les-rouen": "76", "herouville-saint-clair": "14",

  // Centre-Val de Loire
  "tours": "37", "orleans": "45", "bourges": "18", "blois": "41", "chartres": "28",
  "chateauroux": "36", "vendome": "41", "dreux": "28", "joue-les-tours": "37", "olivet": "45",
  "fleury-les-aubrais": "45",

  // Bourgogne-Franche-Comté
  "dijon": "21", "besancon": "25", "belfort": "90", "chalon-sur-saone": "71", "nevers": "58",
  "auxerre": "89", "macon": "71", "montbeliard": "25", "dole": "39", "lons-le-saunier": "39", "sens": "89",

  // Corse
  "ajaccio": "2A", "bastia": "2B", "corte": "2B", "porto-vecchio": "2A", "calvi": "2B"
};

window.departementDeVille = function (ville) {
  var v = String(ville == null ? "" : ville).trim().toLowerCase();
  try {
    v = v.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  } catch (e) { /* navigateur ancien */ }
  if (!v || v === "online") return "";
  return window.VILLES_DEPARTEMENTS[v] || "";
};

// ----- Recherche d'une commune via l'API officielle geo.api.gouv.fr -----
// Complète la liste locale : toutes les communes de France (~35 000).
// communeInfo(ville, callback) → callback({ nom, departement, region }) ou callback(null).
// Si plusieurs communes portent exactement le même nom, on ne devine pas (callback(null)).
window.communeInfo = function (ville, callback) {
  callback = callback || function () {};
  var saisie = String(ville == null ? "" : ville).trim();
  var n = window.normaliserNomVille(saisie);
  if (!n || n === "online" || typeof window.fetch !== "function") { callback(null); return; }
  var url = "https://geo.api.gouv.fr/communes?nom=" + encodeURIComponent(saisie) +
    "&fields=nom,departement,region&format=json";
  window.fetch(url)
    .then(function (rep) { return rep.json(); })
    .then(function (liste) {
      if (!liste || !liste.length) { callback(null); return; }
      var exactes = [];
      for (var i = 0; i < liste.length; i++) {
        if (window.normaliserNomVille(liste[i].nom) === n) exactes.push(liste[i]);
      }
      if (exactes.length !== 1) { callback(null); return; }
      var c = exactes[0];
      callback({
        nom: c.nom || "",
        departement: c.departement ? (c.departement.code || "") : "",
        region: c.region ? (c.region.nom || "") : ""
      });
    })
    .catch(function () { callback(null); });
};

// communeInfoParCodePostal(cp, callback) → callback({ nom, departement, region }) ou callback(null).
// Recherche d'une commune par CODE POSTAL (5 chiffres) via l'API officielle.
// Si plusieurs communes partagent ce code postal, on ne devine pas (callback(null)).
window.communeInfoParCodePostal = function (cp, callback) {
  callback = callback || function () {};
  var code = String(cp == null ? "" : cp).trim();
  if (!/^[0-9]{5}$/.test(code) || typeof window.fetch !== "function") { callback(null); return; }
  var url = "https://geo.api.gouv.fr/communes?codePostal=" + code +
    "&fields=nom,departement,region&format=json";
  window.fetch(url)
    .then(function (rep) { return rep.json(); })
    .then(function (liste) {
      if (!liste || liste.length !== 1) { callback(null); return; }
      var c = liste[0];
      callback({
        nom: c.nom || "",
        departement: c.departement ? (c.departement.code || "") : "",
        region: c.region ? (c.region.nom || "") : ""
      });
    })
    .catch(function () { callback(null); });
};

// Normalisation partagée : minuscules, sans accents, non-alphanumérique → "-"
window.normaliserNomVille = function (v) {
  var s = String(v == null ? "" : v).trim().toLowerCase();
  try {
    s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  } catch (e) { /* navigateur ancien */ }
  return s;
};
