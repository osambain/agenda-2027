// =====================================================================
// DONNÉES DE L'AGENDA — ANNÉE 2027
// Planning repris du tableur Google Sheets (capture du 04/12).
// Pour mettre l'agenda à jour : ouvrez admin.html, modifiez les
// événements, cliquez sur « Télécharger data.js » puis remplacez ce
// fichier avant de republier le site.
// =====================================================================

window.AGENDA = {
  titre: "Agenda annuel 2027",
  annee: 2027,
  categories: {
    option:    { label: "Option",    couleur: "#e07a3f" },
    op:        { label: "OP",        couleur: "#2e7d32" },
    perso:     { label: "Perso",     couleur: "#2563eb" },
    reunion:   { label: "Réunion",   couleur: "#2563eb" },
    evenement: { label: "Événement", couleur: "#7c3aed" },
    deadline:  { label: "Échéance",  couleur: "#dc2626" },
    formation: { label: "Formation", couleur: "#059669" },
    vacances:  { label: "Vacances",  couleur: "#d97706" },
    autre:     { label: "Autre",     couleur: "#64748b" }
  },
  evenements: [
    { id: "p-20270116", date: "2027-01-16", heure: "", titre: "Perso",     lieu: "", categorie: "perso",  description: "" },
    { id: "o6-20270118", date: "2027-01-18", heure: "", titre: "Op 06",   lieu: "", categorie: "op", description: "Journée 1 sur 5" },
    { id: "o6-20270119", date: "2027-01-19", heure: "", titre: "Op 06",   lieu: "", categorie: "op", description: "Journée 2 sur 5" },
    { id: "o6-20270120", date: "2027-01-20", heure: "", titre: "Op 06",   lieu: "", categorie: "op", description: "Journée 3 sur 5" },
    { id: "o6-20270121", date: "2027-01-21", heure: "", titre: "Op 06",   lieu: "", categorie: "op", description: "Journée 4 sur 5" },
    { id: "o6-20270122", date: "2027-01-22", heure: "", titre: "Op 06",   lieu: "", categorie: "op", description: "Journée 5 sur 5" },
    { id: "p-20270130", date: "2027-01-30", heure: "", titre: "Perso",    lieu: "", categorie: "perso",  description: "" },
    { id: "o59-20270315", date: "2027-03-15", heure: "", titre: "Option 59", lieu: "", categorie: "option", description: "Journée 1 sur 3" },
    { id: "o59-20270316", date: "2027-03-16", heure: "", titre: "Option 59", lieu: "", categorie: "option", description: "Journée 2 sur 3" },
    { id: "o59-20270317", date: "2027-03-17", heure: "", titre: "Option 59", lieu: "", categorie: "option", description: "Journée 3 sur 3" },
    { id: "o59-20270607", date: "2027-06-07", heure: "", titre: "Option 59", lieu: "", categorie: "option", description: "Journée 1 sur 4" },
    { id: "o59-20270608", date: "2027-06-08", heure: "", titre: "Option 59", lieu: "", categorie: "option", description: "Journée 2 sur 4" },
    { id: "o59-20270609", date: "2027-06-09", heure: "", titre: "Option 59", lieu: "", categorie: "option", description: "Journée 3 sur 4" },
    { id: "o59-20270610", date: "2027-06-10", heure: "", titre: "Option 59", lieu: "", categorie: "option", description: "Journée 4 sur 4" },
    { id: "o59-20271115", date: "2027-11-15", heure: "", titre: "Option 59", lieu: "", categorie: "option", description: "Journée 1 sur 4" },
    { id: "o59-20271116", date: "2027-11-16", heure: "", titre: "Option 59", lieu: "", categorie: "option", description: "Journée 2 sur 4" },
    { id: "o59-20271117", date: "2027-11-17", heure: "", titre: "Option 59", lieu: "", categorie: "option", description: "Journée 3 sur 4" },
    { id: "o59-20271118", date: "2027-11-18", heure: "", titre: "Option 59", lieu: "", categorie: "option", description: "Journée 4 sur 4" },
    { id: "o38-20271120", date: "2027-11-20", heure: "", titre: "Option 38", lieu: "", categorie: "option", description: "Journée 1 sur 2" },
    { id: "o38-20271121", date: "2027-11-21", heure: "", titre: "Option 38", lieu: "", categorie: "option", description: "Journée 2 sur 2" }
  ]
};
