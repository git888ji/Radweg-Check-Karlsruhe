"use strict";

// Alle Zugriffe auf das Backend stehen hier.
// Relativer Pfad: funktioniert, wenn die Seite über XAMPP geladen wird
// (http://localhost/radweg-check/), also gleiche Herkunft wie die API.
const API_URL = "api/meldungen.php";
const RADNETZ_URL = "https://mobil.trk.de/geoserver/TBA/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=TBA%3Aradrouten&outputFormat=application%2Fjson&srsName=EPSG:4326";

// Alle Meldungen holen. Erwartet eine GeoJSON-FeatureCollection.
async function ladeMeldungen() {
    const response = await fetch(API_URL);
    if (!response.ok) {
        throw new Error("Server antwortete mit Status " + response.status);
    }
    return await response.json();
}

// Neue Meldung speichern. Erwartet { status: "OK", meldung: <GeoJSON-Feature> }.
async function sendeMeldung(lat, lng, kategorie, beschreibung) {
    const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            lat: lat,
            lng: lng,
            kategorie: kategorie,
            beschreibung: beschreibung
        })
    });

    const result = await response.json();
    if (!response.ok || result.status !== "OK") {
        throw new Error(result.msg || "Fehler beim Speichern (Status " + response.status + ")");
    }
    return result;
}

// Radnetz der Stadt Karlsruhe holen (GeoJSON-FeatureCollection).
async function ladeRadnetz() {
    const response = await fetch(RADNETZ_URL);
    if (!response.ok) {
        throw new Error("Radnetz: Server antwortete mit Status " + response.status);
    }
    return await response.json();
}
