"use strict";

// ---------- Kategorien ----------
const KATEGORIEN = {
    schlagloch: { label: "Schlagloch", farbe: "#d62728" },
    hindernis:  { label: "Hindernis",  farbe: "#ff7f0e" },
    gefahr:     { label: "Gefahrenstelle", farbe: "#9467bd" },
    sonstiges:  { label: "Sonstiges",  farbe: "#7f7f7f" }
};

// ---------- Testdaten (später von der API) ----------
// Achtung GeoJSON: [lng, lat]
let meldungen = {
    type: "FeatureCollection",
    features: [
        {
            type: "Feature",
            properties: { id: 1, kategorie: "schlagloch", beschreibung: "Tiefes Loch am Radstreifen", status: "neu", datum: "2026-11-20" },
            geometry: { type: "Point", coordinates: [8.4037, 49.0069] }
        },
        {
            type: "Feature",
            properties: { id: 2, kategorie: "hindernis", beschreibung: "Baustellenzaun blockiert den Radweg", status: "neu", datum: "2026-11-22" },
            geometry: { type: "Point", coordinates: [8.3890, 49.0150] }
        },
        {
            type: "Feature",
            properties: { id: 3, kategorie: "gefahr", beschreibung: "Unübersichtliche Kreuzung", status: "behoben", datum: "2026-11-10" },
            geometry: { type: "Point", coordinates: [8.4200, 49.0100] }
        }
    ]
};

// ---------- Hilfsfunktion: HTML maskieren (Schutz vor Code in Eingaben) ----------
function esc(text) {
    const d = document.createElement("div");
    d.textContent = text;
    return d.innerHTML;
}

// ---------- Darstellung ----------
let meldungenLayer = null;
let aktuellerFilter = "alle";

function pointToLayer(feature, latlng) {
    const k = KATEGORIEN[feature.properties.kategorie] || KATEGORIEN.sonstiges;
    const behoben = feature.properties.status === "behoben";
    return L.circleMarker(latlng, {
        radius: 9,
        fillColor: k.farbe,
        color: "black",
        weight: 1,
        fillOpacity: behoben ? 0.3 : 0.85
    });
}

function onEachFeature(feature, layer) {
    const p = feature.properties;
    const k = KATEGORIEN[p.kategorie] || KATEGORIEN.sonstiges;
    layer.bindPopup(
        "<b>" + esc(k.label) + "</b><br>" +
        esc(p.beschreibung || "") + "<br>" +
        "Status: " + esc(p.status) + "<br>" +
        "Gemeldet am: " + esc(p.datum)
    );
    layer.bindTooltip(k.label);
}

function zeigeMeldungen() {
    if (meldungenLayer) {
        map.removeLayer(meldungenLayer);
    }
    meldungenLayer = L.geoJSON(meldungen, {
        filter: f => aktuellerFilter === "alle" || f.properties.kategorie === aktuellerFilter,
        pointToLayer: pointToLayer,
        onEachFeature: onEachFeature
    }).addTo(map);
}

// ---------- Filter-Dropdown ----------
const filterSelect = document.getElementById("filterSelect");

function baueFilter() {
    filterSelect.innerHTML = "";
    filterSelect.add(new Option("Alle anzeigen", "alle"));
    for (const key in KATEGORIEN) {
        filterSelect.add(new Option(KATEGORIEN[key].label, key));
    }
}

filterSelect.addEventListener("change", function () {
    aktuellerFilter = filterSelect.value;
    zeigeMeldungen();
});

// ---------- Neue Meldung per Klick ----------
function baueFormular(latlng) {
    const div = document.createElement("div");
    div.className = "meldeform";

    let optionen = "";
    for (const key in KATEGORIEN) {
        optionen += '<option value="' + key + '">' + KATEGORIEN[key].label + "</option>";
    }

    div.innerHTML =
        "<b>Neue Meldung</b>" +
        "<label>Kategorie<select class='kat'>" + optionen + "</select></label>" +
        "<label>Beschreibung<textarea class='text' rows='3'></textarea></label>" +
        "<button type='button' class='senden'>Melden</button>";

    div.querySelector(".senden").addEventListener("click", function () {
        const kategorie = div.querySelector(".kat").value;
        const beschreibung = div.querySelector(".text").value.trim();
        speichereMeldung(latlng, kategorie, beschreibung);
        map.closePopup();
    });
    return div;
}

// Vorerst nur lokal. Später ersetzen wir das durch fetch(POST) an die API.
async function speichereMeldung(latlng, kategorie, beschreibung) {
    try {
        const result = await sendeMeldung(latlng.lat, latlng.lng, kategorie, beschreibung);
        meldungen.features.push(result.meldung);
        zeigeMeldungen();
    } catch (err) {
        console.error(err);
        alert("Meldung konnte nicht gespeichert werden: " + err.message);
    }
}

map.on("click", function (e) {
    L.popup()
        .setLatLng(e.latlng)
        .setContent(baueFormular(e.latlng))
        .openOn(map);
});

// ---------- Start ----------
async function start() {
    baueFilter();
    try {
        meldungen = await ladeMeldungen();
    } catch (err) {
        console.error(err);
        alert("Meldungen konnten nicht geladen werden: " + err.message);
    }
    zeigeMeldungen();
}

start();