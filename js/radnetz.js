"use strict";

// GeoJSON nutzt [Länge, Breite]. Die Eingabe von Leaflet hat lat und lng.
// Lokale Projektion in Meter für kurze Abstände im Stadtgebiet Karlsruhe.
const RadnetzSuche = (() => {
  const meterProGrad = (6371000 * Math.PI) / 180;
  const radius = 30;

  function vorbereiten(features) {
    const segmente = [];
    for (const { geometry, properties } of features) {
      const linien =
        geometry?.type === "MultiLineString"
          ? geometry.coordinates
          : geometry?.type === "LineString"
            ? [geometry.coordinates]
            : [];
      for (const linie of linien) {
        for (let i = 1; i < linie.length; i++) {
          const [x, y] = linie[i - 1];
          const [u, v] = linie[i];
          if (![x, y, u, v].every(Number.isFinite)) continue;
          segmente.push({ x, y, u, v, properties: properties || {} });
        }
      }
    }
    return ({ lat, lng }) => {
      const mx = meterProGrad * Math.cos((lat * Math.PI) / 180);
      const dx = radius / mx;
      const dy = radius / meterProGrad;
      let treffer = null;
      for (const { x, y, u, v, properties } of segmente) {
        // Segmente außerhalb des Suchquadrats überspringen.
        if (
          Math.min(x, u) > lng + dx ||
          Math.max(x, u) < lng - dx ||
          Math.min(y, v) > lat + dy ||
          Math.max(y, v) < lat - dy
        )
          continue;

        // Lot auf die Linie fällen und auf die beiden Endpunkte begrenzen.
        const ax = (x - lng) * mx,
          ay = (y - lat) * meterProGrad;
        const vx = (u - x) * mx,
          vy = (v - y) * meterProGrad;
        const laenge2 = vx * vx + vy * vy;
        const t = laenge2
          ? Math.max(0, Math.min(1, -(ax * vx + ay * vy) / laenge2))
          : 0;
        const meter = Math.hypot(ax + t * vx, ay + t * vy);
        if (meter <= radius && (!treffer || meter < treffer.meter)) {
          treffer = {
            meter,
            properties,
            linie: [
              [y, x],
              [v, u],
            ],
            lot: [y + t * (v - y), x + t * (u - x)],
          };
        }
      }
      return treffer;
    };
  }
  return { vorbereiten, radius };
})();
if (typeof module !== "undefined") module.exports = RadnetzSuche;
