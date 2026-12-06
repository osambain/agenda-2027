// =====================================================================
// DONNÉES DE L'AGENDA — ANNÉE 2027
// Planning repris du tableur Google Sheets (capture du 04/12).
// Chaque événement a une date (date) et, pour les blocs de plusieurs
// jours, une date de fin optionnelle (dateFin).
// Pour mettre l'agenda à jour : ouvrez admin.html ou utilisez la barre
// d'ajout de la page, puis publiez le nouveau data.js.
// =====================================================================

window.AGENDA = {
  titre: "Agenda annuel 2027",
  annee: 2027,
  // Codes d'accès : modifiez-les ici puis republiez.
  // codeAcces  : demandé aux visiteurs pour consulter la page.
  // codeAdmin  : demandé pour afficher la barre d'ajout / l'éditeur.
  codeAcces: "agenda2027",
  codeAdmin: "admin2027",
  // Mois masqués pour tous (géré par le responsable, publié avec data.js)
  moisMasques: [],
  categories: {
    option:    { label: "Option", couleur: "#e07a3f" },
    op:        { label: "OP",      couleur: "#2e7d32" },
    perso:     { label: "Perso",   couleur: "#2563eb" }
  },
  evenements: [
    { id: "p-20270116",  date: "2027-01-16", dateFin: "", titre: "Perso",     lieu: "", categorie: "perso",  description: "" },
    { id: "p-20270130",  date: "2027-01-30", dateFin: "", titre: "Perso",     lieu: "", categorie: "perso",  description: "" },
    { id: "o59-20270315", date: "2027-03-15", dateFin: "2027-03-17", titre: "Option 59", lieu: "", categorie: "option", description: "3 journées" },
    { id: "o59-20270607", date: "2027-06-07", dateFin: "2027-06-10", titre: "Option 59", lieu: "", categorie: "option", description: "4 journées" },
    { id: "o59-20271115", date: "2027-11-15", dateFin: "2027-11-18", titre: "Option 59", lieu: "", categorie: "option", description: "4 journées" },
    { id: "o38-20271120", date: "2027-11-20", dateFin: "2027-11-21", titre: "Option 38", lieu: "", categorie: "option", description: "2 journées" }
  ],
  // Fiches OP : numérotées automatiquement par ordre de date (la plus
  // proche du 01/01 = n° 1). Seul le commentaire apparaît sur le planning.
  ops: [
    { id: "op-1796401093241", date: "2027-01-06", dateFin: "2027-01-06", facture: "", client: "Netkin", societe: "", commentaire: "OP TEST 2", ville: "", lieu: "", region: "", forfait: "", frais: "" },
    { id: "op-2027-01", date: "2027-01-18", dateFin: "2027-01-22", facture: "", client: "", societe: "", commentaire: "OP 06", ville: "", lieu: "", region: "", forfait: "", frais: "" }
  ],
  // Achats professionnels : HT, TVA et TTC. La somme des TVA est la
  // TVA déductible à reporter sur une future déclaration.
  achats: [],
  // Charges professionnelles : récurrence « Mois » = ×12 par an,
  // « Année » ou un mois précis = ×1. La ligne Achats est automatique.
  charges: [
    { id: "charge-1", objet: "Assurance perte salaire", fournisseur: "Swisslife", prix: "85,24", recurrence: "Mois" },
    { id: "charge-2", objet: "Responsabilité Civile", fournisseur: "Hiscox", prix: "41,00", recurrence: "Mois" },
    { id: "charge-3", objet: "Abonnement SNCF", fournisseur: "SNCF", prix: "299,00", recurrence: "Septembre" },
    { id: "charge-4", objet: "CFE", fournisseur: "Impot", prix: "510,00", recurrence: "Décembre" }
  ],
  // Fiche de chaque client : ces informations (société, ville, lieu,
  // région, forfait, frais) remplissent automatiquement le formulaire
  // OP quand le client est choisi.
  clients: [
    { nom: "Netkin",    societe: "", ville: "", lieu: "", region: "", forfait: "", frais: "" },
    { nom: "Quizzbox",  societe: "", ville: "", lieu: "", region: "", forfait: "", frais: "" },
    { nom: "Apprcraft", societe: "", ville: "", lieu: "", region: "", forfait: "", frais: "" },
    { nom: "Bewi",      societe: "", ville: "", lieu: "", region: "", forfait: "", frais: "" }
  ]
};
