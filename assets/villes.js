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
