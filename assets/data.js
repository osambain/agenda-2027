// =====================================================================
// DONNÉES DE L'AGENDA — ANNÉE 2027
// Pour mettre l'agenda à jour : ouvrez admin.html, modifiez les
// événements, cliquez sur « Télécharger data.js » puis remplacez ce
// fichier par le nouveau avant de republier le site.
// =====================================================================

window.AGENDA = {
  titre: "Agenda annuel 2027",
  annee: 2027,
  categories: {
    reunion:   { label: "Réunion",   couleur: "#2563eb" },
    evenement: { label: "Événement", couleur: "#7c3aed" },
    deadline:  { label: "Échéance",  couleur: "#dc2626" },
    formation: { label: "Formation", couleur: "#059669" },
    vacances:  { label: "Vacances",  couleur: "#d97706" },
    autre:     { label: "Autre",     couleur: "#64748b" }
  },
  evenements: [
    {
      id: "exemple-1",
      date: "2027-01-12",
      heure: "18:30",
      titre: "Réunion de rentrée",
      lieu: "Salle polyvalente",
      categorie: "reunion",
      description: "Réunion d'information pour présenter le programme de l'année et répondre aux questions."
    },
    {
      id: "exemple-2",
      date: "2027-02-07",
      heure: "10:00",
      titre: "Forum des associations",
      lieu: "Maison des associations",
      categorie: "evenement",
      description: "Stand d'information et démonstrations ouvertes à tous."
    },
    {
      id: "exemple-3",
      date: "2027-03-15",
      heure: "",
      titre: "Date limite d'inscription",
      lieu: "",
      categorie: "deadline",
      description: "Inscriptions à renvoyer avant cette date."
    }
  ]
};
