"use strict";

// Disjunkte Gruppen mit einer Meldung als Mittelpunkt. Keine Verkettung
// benachbarter Kreise und keine doppelte Zählung in Überlappungsbereichen.
const Hotspots = (() => {
  const radius = 100;
  const stufen = [
    { ab: 8, label: "Sehr hoch", bereich: "8+", farbe: "#be263b", text: "#fff" },
    { ab: 5, label: "Hoch", bereich: "5–7", farbe: "#ff913b", text: "#402100" },
    { ab: 3, label: "Mittel", bereich: "3–4", farbe: "#f7d350", text: "#392e00" },
  ];
  function auswerten(daten, distanz, strasse) {
    const offen = daten.filter(f => f.properties.status === "neu")
      .sort((a, b) => a.properties.id - b.properties.id);
    const kategorien = new Map(), strassen = new Map();
    const punkte = offen.map(f => {
      const [lng, lat] = f.geometry.coordinates;
      const pos = { lat, lng };
      const name = strasse?.(pos, f)?.trim();
      const art = f.properties.kategorie;
      kategorien.set(art, (kategorien.get(art) || 0) + 1);
      const punkt = { pos, name, f, nachbarn: new Set() };
      punkt.nachbarn.add(punkt);
      if (name) {
        if (!strassen.has(name)) strassen.set(name, []);
        strassen.get(name).push(punkt);
      }
      return punkt;
    });
    // Breitengrad vorsortieren, dann nur im 100-m-Band die Luftlinie prüfen.
    const sortiert = [...punkte].sort((a,b) => a.pos.lat - b.pos.lat);
    for (let i = 0; i < sortiert.length; i++) {
      const a = sortiert[i];
      for (let j = i + 1; j < sortiert.length; j++) {
        const b = sortiert[j];
        if ((b.pos.lat - a.pos.lat) * 110000 > radius) break;
        if (distanz(a.pos, b.pos) <= radius) {
          a.nachbarn.add(b);
          b.nachbarn.add(a);
        }
      }
    }
    const rest = new Set(punkte), gruppen = [];
    while (rest.size >= 3) {
      let mitte;
      for (const p of rest) {
        if (!mitte || p.nachbarn.size > mitte.nachbarn.size) mitte = p;
      }
      const stufe = stufen.find(s => mitte.nachbarn.size >= s.ab);
      if (!stufe) break;
      const mitglieder = [...mitte.nachbarn];
      gruppen.push({ mitte, mitglieder, stufe });
      for (const p of mitglieder) {
        rest.delete(p);
        for (const q of p.nachbarn) q.nachbarn.delete(p);
      }
    }
    for (const p of punkte) delete p.nachbarn;
    return {
      offen: offen.length, behoben: daten.length - offen.length,
      kategorien, gruppen, einzeln: [...rest],
      rang: [...strassen].sort(([a,x],[b,y]) => y.length - x.length || a.localeCompare(b,"de")),
    };
  }
  return { radius, stufen, auswerten };
})();
if (typeof module !== "undefined") module.exports = Hotspots;
