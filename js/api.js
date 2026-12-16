"use strict";

// Alle Zugriffe auf das Backend stehen hier.
// Relativer Pfad: funktioniert, wenn die Seite über XAMPP geladen wird
// (http://localhost/radweg-check/), also gleiche Herkunft wie die API.
const RADNETZ_URL =
  "https://mobil.trk.de/geoserver/TBA/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=TBA%3Aradrouten&outputFormat=application%2Fjson&srsName=EPSG:4326";
const API_URL = "api/meldungen.php";

// Alle Meldungen holen. Erwartet eine GeoJSON-FeatureCollection.
async function ladeMeldungen(query = "") {
  const response = await fetch(API_URL + query);
  if (!response.ok) {
    throw new Error("Server antwortete mit Status " + response.status);
  }
  return await response.json();
}

const demo = location.protocol === "file:" || location.search === "?demo";
const key = "radweg-check-kevin-1";
function demoDaten() {
  return JSON.parse(localStorage.getItem(key) || JSON.stringify(beispiele));
}
async function abfragen(punkt, kategorie) {
  if (!demo) {
    const query = punkt
      ? "?" + new URLSearchParams({ ...punkt, kategorie })
      : "";
    return (await ladeMeldungen(query)).features;
  }
  const daten = demoDaten().features;
  if (!punkt) return daten;
  return daten.filter(
    (f) =>
      f.properties.status === "neu" &&
      f.properties.kategorie === kategorie &&
      map.distance(punkt, L.GeoJSON.coordsToLatLng(f.geometry.coordinates)) <=
        30,
  );
}
async function schreiben(method, data) {
  if (demo) {
    const db = demoDaten();
    if (method === "POST") {
      db.features.unshift({
        type: "Feature",
        geometry: { type: "Point", coordinates: [data.lng, data.lat] },
        properties: {
          id: Date.now(),
          kategorie: data.kategorie,
          beschreibung: data.beschreibung,
          status: "neu",
          datum: new Date().toISOString().slice(0, 10),
        },
      });
    } else {
      db.features.find((f) => f.properties.id === data.id).properties.status =
        data.status;
    }
    localStorage.setItem(key, JSON.stringify(db));
    return;
  }
  const response = await fetch(API_URL, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok || result.status !== "OK")
    throw Error(result.msg || "Speichern fehlgeschlagen.");
}

// Radnetz der Stadt Karlsruhe holen (GeoJSON-FeatureCollection).
async function ladeRadnetz() {
  const response = await fetch(RADNETZ_URL);
  if (!response.ok) {
    throw new Error("Radnetz: Server antwortete mit Status " + response.status);
  }
  return await response.json();
}
