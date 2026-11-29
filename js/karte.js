"use strict";

// Nur der Aufbau der Karte. Keine Fachlogik hier.
const Karlsruhe = [49.014, 8.404];

const map = L.map('map', {
    center: Karlsruhe,
    zoom: 13,
    minZoom: 11,
    maxBounds: [[48.90, 8.25], [49.12, 8.55]],   // [Südwest], [Nordost]
    maxBoundsViscosity: 1.0
});

L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende'
}).addTo(map);