const assert = require("node:assert/strict");
const { auswerten } = require("../js/hotspots.js");
function punkt(x,id,status="neu") {
  return {properties:{id,status,kategorie:"schlagloch"},geometry:{coordinates:[x,0]}};
}
const analyse = daten => auswerten(daten, (p,q)=>Math.abs(p.lng-q.lng), p=>p.lng<10?"Hauptstraße":null);
for (const [zahl,stufe] of [[0,0],[1,0],[2,0],[3,3],[4,3],[5,5],[7,5],[8,8],[12,8]]) {
  const a=analyse(Array.from({length:zahl},(_,i)=>punkt(i,i)));
  assert.equal(a.gruppen[0]?.stufe.ab || 0, stufe);
  assert.equal(a.einzeln.length,stufe ? 0 : zahl);
}
const rand = analyse([punkt(-100,1),punkt(0,2),punkt(100,3),punkt(0,4,"behoben")]);
assert.equal(rand.gruppen[0].mitte.f.properties.id,2);
assert.equal(rand.rang[0][1].length,2);
assert.equal(rand.kategorien.get("schlagloch"),3);
assert.equal(rand.behoben,1);
assert.equal(analyse([punkt(-100,1),punkt(0,2),punkt(100.01,3)]).gruppen.length,0);
const kette = Array.from({length:7},(_,i)=>punkt(90*i,i));
const a = analyse(kette);
assert.deepEqual(a.gruppen.map(g=>g.mitte.f.properties.id),[1,4]);
assert.deepEqual(analyse(kette.reverse()).gruppen,a.gruppen);
assert.equal(new Set([...a.gruppen.flatMap(g=>g.mitglieder),...a.einzeln]).size,7);
assert.equal(a.einzeln.length,1);
