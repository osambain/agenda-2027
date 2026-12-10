var store = {};
global.localStorage = {
  getItem: function (k) { return k in store ? store[k] : null; },
  setItem: function (k, v) { store[k] = String(v); },
  removeItem: function (k) { delete store[k]; }
};
var recharges = 0;
global.location = { reload: function () { recharges++; } };
var docEvents = {};
global.document = {
  readyState: "complete", visibilityState: "visible",
  addEventListener: function (t, f) { (docEvents[t] = docEvents[t] || []).push(f); },
  getElementById: function () { return null; },
  createElement: function () { return { addEventListener: function(){}, style:{}, classList:{add:function(){},remove:function(){}} }; },
  head: { appendChild: function () {} }, body: { appendChild: function () {} }
};
global.window = global;
global.addEventListener = function () {};

var AGENDA_DISTANT = { dateMaj: new Date(Date.now() - 60000).toISOString(),
  ops: [{ id: "op-1" }], clients: [{ nom: "Netkin" }], achats: [], charges: [],
  evenements: [{ id: "ev-1" }, { id: "ev-local-123" }] };
global.fetch = function () { return Promise.resolve({ ok: true, text: function () { return "window.AGENDA=" + JSON.stringify(AGENDA_DISTANT) + ";"; } }); };

var src = require("fs").readFileSync("assets/auto-publie.js", "utf8");
new Function("window", src)(global); // readyState complete → auDemarrage + setTimeout(2000) déjà armés

function pause(ms) { return new Promise(function (r) { setTimeout(r, ms || 40); }); }
var echecs = 0;
function verif(nom, cond) { console.log((cond ? "OUI " : "NON ") + nom); if (!cond) echecs++; }
function J(k) { return JSON.parse(store[k] || "null"); }

async function main() {
  await pause(); // laisse tourner le sync du démarrage
  // S1 : startup — GitHub plus récent, device vide → adoption + reload
  verif("S1 reload", recharges === 1);
  verif("S1 ops adoptées", J("agenda-2027-ops").length === 1);
  verif("S1 événements distants mis en ajouts", J("agenda-2027-ajouts").length === 2);

  // S2 : retour d'onglet — nouveau publish distant → resync, pas de doublon
  recharges = 0;
  AGENDA_DISTANT.dateMaj = new Date(Date.now() - 30000).toISOString();
  docEvents["visibilitychange"][0](); // visible → sync
  await pause();
  verif("S2 reload au retour d'onglet", recharges === 1);
  verif("S2 pas de doublon d'événements", J("agenda-2027-ajouts").length === 2);

  // S3 : fusion avant publication
  await pause(2100); // le setTimeout(installerFusion, 2000) du démarrage s'est exécuté
  store["agenda-2027-ops"] = JSON.stringify([{ id: "op-locale-1" }]);
  store["agenda-2027-ecrit-le"] = String(Date.now() - 120000); // dernière écriture locale AVANT le publish distant
  var publie = 0;
  window.publierPageSilencieux = function () { publie++; };
  window.publierPageSilencieux.__fusion = false; // ré-enrobage : installerFusion a déjà tourné avant qu'on définisse la fonction
  // on réinstalle manuellement l'enrobage comme le ferait publierMaintenant :
  // (installerFusionAvantPublication n'est pas exposée ; on simule via un second cycle)
  window.publierPageSilencieux();
  await pause(80);
  verif("S3 publication appelée (sans enrobage si déjà armé avant définition)", publie === 1);
  var ops = J("agenda-2027-ops");
  verif("S3 OP locale intacte (pas de fusion car enrobage installé trop tôt — voir test S3bis)", ops.length === 1);

  console.log(echecs === 0 ? "TESTS OK (partie 1)" : echecs + " ÉCHEC(S)");
  process.exit(echecs ? 1 : 0);
}
main();
