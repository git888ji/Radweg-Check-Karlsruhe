"use strict";

// ---------- Kategorien ----------
const KATEGORIEN = {
  schlagloch: { label: "Schlagloch", farbe: "#d62728" },
  hindernis: { label: "Hindernis", farbe: "#ff7f0e" },
  gefahr: { label: "Gefahrenstelle", farbe: "#9467bd" },
  sonstiges: { label: "Sonstiges", farbe: "#7f7f7f" },
};

// ---------- Hilfsfunktion: HTML maskieren (Schutz vor Code in Eingaben) ----------
function esc(text) {
  const d = document.createElement("div");
  d.textContent = text;
  return d.innerHTML;
}

const el = (id) => document.getElementById(id);
const layer = L.layerGroup().addTo(map);
const hervorhebung = L.layerGroup().addTo(map);
let naechsterAbschnitt;
let netzStatus = "Radnetz wird geladen …";

function zuordnen(pos, feld) {
  hervorhebung.clearLayers();
  if (!naechsterAbschnitt) {
    feld.textContent = netzStatus;
    return;
  }
  const treffer = naechsterAbschnitt(pos);
  if (!treffer) {
    feld.textContent =
      "Kein Radnetzabschnitt im Umkreis von " + RadnetzSuche.radius + " m.";
    return;
  }
  const { strasse, abschnitt_name, wegart } = treffer.properties;
  const name = strasse || abschnitt_name || "Abschnitt ohne Namen";
  feld.textContent =
    "Nächster Abschnitt im Radnetz · " +
    name +
    (wegart ? " · " + wegart : "") +
    " · " +
    Math.round(treffer.meter) +
    " m entfernt";
  if (!map.hasLayer(radnetzLayer)) return;
  const stil = { color: "#103934", interactive: false };
  L.polyline(treffer.linie, { ...stil, weight: 7 }).addTo(hervorhebung);
  L.polyline([pos, treffer.lot], { ...stil, dashArray: "3 5" }).addTo(
    hervorhebung,
  );
  L.circleMarker(treffer.lot, {
    ...stil,
    radius: 5,
    fillColor: "white",
    fillOpacity: 1,
  }).addTo(hervorhebung);
  hervorhebung.eachLayer((l) => l.bringToBack());
}

function aktualisiereZuordnung() {
  if (punkt) zuordnen(punkt, el("abschnitt"));
  else if (aktivesPopup) zuordnen(aktivesPopup.pos, aktivesPopup.feld);
}
let aktivesPopup = null;
const auswahl = L.layerGroup().addTo(map);
let daten = [],
  punkt = null,
  suche = 0,
  ladung = 0;
el("mode").textContent = demo
  ? "Lokale Demo · Beispieldaten"
  : "Projektbetrieb";
for (const [id, k] of Object.entries(KATEGORIEN)) {
  for (const feld of ["kind", "cat"]) el(feld).add(new Option(k.label, id));
}
function karteEintrag(f) {
  const p = f.properties;
  const k = KATEGORIEN[p.kategorie] || KATEGORIEN.sonstiges;
  return (
    '<i style="background:' +
    k.farbe +
    '"></i>' +
    esc(k.label) +
    "<span>" +
    esc(p.beschreibung) +
    "</span><em>" +
    (p.status === "neu" ? "Offen" : "Behoben") +
    " · " +
    esc(p.datum) +
    "</em>"
  );
}
function anzeigen() {
  layer.clearLayers();
  el("list").replaceChildren();
  const sichtbar = daten.filter(
    ({ properties: p }) =>
      (!el("cat").value || p.kategorie === el("cat").value) &&
      (!el("status").value || p.status === el("status").value),
  );
  const offen = daten.filter((f) => f.properties.status === "neu").length;
  el("stats").textContent =
    "Gesamtbestand · " +
    offen +
    " offen · " +
    (daten.length - offen) +
    " behoben";
  el("count").textContent =
    sichtbar.length + " von " + daten.length + " Meldungen";
  for (const f of sichtbar) {
    const p = f.properties;
    const pos = L.GeoJSON.coordsToLatLng(f.geometry.coordinates);
    const marker = L.circleMarker(pos, {
      radius: 9,
      color: "white",
      weight: 2,
      fillColor: KATEGORIEN[p.kategorie]?.farbe || "#777",
      fillOpacity: p.status === "neu" ? 1 : 0.4,
    }).addTo(layer);
    const row = document.createElement("button");
    row.className = "item";
    row.innerHTML = karteEintrag(f);
    const popup = document.createElement("div");
    popup.className = "item";
    popup.innerHTML = row.innerHTML;
    const toggle = document.createElement("button");
    toggle.textContent =
      p.status === "neu" ? "Als behoben markieren" : "Wieder öffnen";
    toggle.onclick = async () => {
      toggle.disabled = true;
      try {
        await schreiben("PATCH", {
          id: p.id,
          status: p.status === "neu" ? "behoben" : "neu",
        });
        map.closePopup();
        await laden();
      } catch (e) {
        el("notice").textContent = e.message;
      } finally {
        toggle.disabled = false;
      }
    };
    const feld = document.createElement("div");
    feld.className = "abschnitt";
    popup.append(feld, toggle);
    marker.on("popupopen", () => {
      aktivesPopup = { pos, feld };
      zuordnen(pos, feld);
      marker.getPopup().update();
    });
    marker.on("popupclose", () => {
      if (aktivesPopup?.feld !== feld) return;
      aktivesPopup = null;
      hervorhebung.clearLayers();
    });
    marker.meldungId = p.id;
    marker.bindPopup(popup);
    row.onclick = () => {
      map.setView(pos, 17);
      marker.openPopup();
    };
    el("list").append(row);
  }
}
async function laden() {
  const id = ++ladung;
  try {
    const result = await abfragen();
    if (id !== ladung) return;
    daten = result;
    map.fire("meldungenbereit");
    anzeigen();
    el("notice").textContent = "";
  } catch (e) {
    if (id === ladung)
      el("notice").textContent =
        "Aktualisierung fehlgeschlagen. Datenbank und API prüfen, dann Seite neu laden.";
  }
}
function formular(aktiv) {
  suche++;
  punkt = null;
  hervorhebung.clearLayers();
  el("abschnitt").textContent = "";
  auswahl.clearLayers();
  map.closePopup();
  el("ansichten").hidden = aktiv;
  el("overview").hidden = aktiv;
  el("form").hidden = !aktiv;
  el("form").reset();
  el("near").replaceChildren();
  el("where").textContent = "Wähle die Stelle auf der Karte aus.";
  el("save").disabled = true;
  el("notice").textContent = "";
  document.querySelector("aside").scrollTop = 0;
  if (aktiv) layer.remove();
  else layer.addTo(map);
  map.getPane("radnetzPane").style.pointerEvents = aktiv ? "none" : "";
}
async function pruefen() {
  if (!punkt) return;
  const id = ++suche;
  el("save").disabled = true;
  el("near").textContent = "Prüfe Meldungen im Umkreis …";
  auswahl.clearLayers();
  L.circle(punkt, { radius: 30, color: "#126753", weight: 2 }).addTo(auswahl);
  L.circleMarker(punkt, { radius: 5, color: "#103934", fillOpacity: 1 }).addTo(
    auswahl,
  );
  try {
    const treffer = await abfragen(punkt, el("kind").value);
    if (id !== suche) return;
    el("near").textContent = treffer.length
      ? "Schon gemeldet? Gleiche Kategorie im Umkreis von 30 m:"
      : "Keine offene Meldung dieser Kategorie im Umkreis von 30 m.";
    for (const f of treffer) {
      const pos = L.GeoJSON.coordsToLatLng(f.geometry.coordinates);
      L.circleMarker(pos, { radius: 7, color: "#c34c18" }).addTo(auswahl);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent =
        f.properties.beschreibung +
        " · " +
        Math.round(map.distance(punkt, pos)) +
        " m · Vorhandene Meldung ansehen";
      btn.onclick = () => {
        formular(false);
        el("cat").value = el("status").value = "";
        anzeigen();
        map.setView(pos, 18);
        const marker = layer
          .getLayers()
          .find((m) => m.meldungId === f.properties.id);
        marker?.openPopup();
      };
      el("near").append(btn);
    }
    el("save").textContent = treffer.length
      ? "Anderes Problem separat melden"
      : "Meldung speichern";
    el("save").disabled = false;
  } catch (e) {
    if (id === suche)
      el("near").textContent =
        "Umkreissuche fehlgeschlagen. Bitte die Stelle erneut auswählen.";
  }
}
el("new").onclick = () => formular(true);
el("cancel").onclick = () => formular(false);
el("kind").onchange = pruefen;
el("cat").onchange = el("status").onchange = anzeigen;
map.on("click", (e) => {
  if (el("form").hidden || el("cancel").disabled) return;
  punkt = { lat: e.latlng.lat, lng: e.latlng.lng };
  map.setView(punkt, Math.max(map.getZoom(), 17));
  el("where").textContent =
    "Standort gewählt. Zum Verschieben erneut auf die Karte klicken.";
  zuordnen(punkt, el("abschnitt"));
  pruefen();
});
el("form").onsubmit = async (e) => {
  e.preventDefault();
  const beschreibung = el("description").value.trim();
  if (!beschreibung) {
    el("notice").textContent = "Bitte beschreibe das Problem.";
    return;
  }
  if (!punkt || el("save").disabled) return;
  const ziel = punkt;
  const controls = Array.from(e.target.elements);
  controls.forEach((c) => (c.disabled = true));
  try {
    await schreiben("POST", {
      ...ziel,
      kategorie: el("kind").value,
      beschreibung,
    });
    formular(false);
    el("cat").value = el("status").value = "";
    map.setView(ziel, 17);
    await laden();
  } catch (err) {
    el("notice").textContent = err.message;
  } finally {
    controls.forEach((c) => (c.disabled = false));
  }
};

map.createPane("radnetzPane");
// ---------- Radnetz ----------
let radnetzLayer = null;

// Farben nach Wegart. Die Schlüssel müssen exakt den Werten aus den Daten entsprechen.
const WEGART_FARBEN = {
  // Eigene Radinfrastruktur (dunkelgrün)
  Fahrradstraße: "#1a9850",
  Radweg: "#1a9850",
  "Fuß- und Radweg getrennt": "#1a9850",

  // Markierte Streifen auf der Fahrbahn (hellgrün)
  Radfahrstreifen: "#66bd63",
  Schutzstreifen: "#66bd63",

  // Gemeinsam mit Fußgängern (blau)
  "Fuß- und Radweg gemeinsam": "#1f77b4",
  "Fuß- und Radweg ohne Pflicht": "#1f77b4",
  "Gehweg: Radfahrer frei": "#1f77b4",
  "Fußgängerzone: Radfahrer frei": "#1f77b4",

  // Ruhiger Mischverkehr (türkis)
  "30er-Zone": "#17becf",
  "Verkehrsberuhigter Breich": "#17becf", // Tippfehler steht so in den Daten
  "Auf der Fahrbahn": "#17becf",

  // Wege abseits der Straße (braun)
  Wirtschaftsweg: "#8c564b",
  Verbindungsweg: "#8c564b",
  "Sonstiger Weg": "#8c564b",

  // Schneller Autoverkehr (pink bis dunkelmagenta)
  "Bis zu 50km/h erlaubt": "#e377c2",
  "Zwischen 50 und 70 km/h erlaubt": "#c2185b",
  "Mehr 70 km/h erlaubt": "#8e0b4e",

  // Schieben / Treppen (hellgrau, gestrichelt, siehe unten)
  "Fußweg (Schiebeweg)": "#aaaaaa",
  Treppe: "#aaaaaa",
  "Treppe mit Schiebevorrichtung": "#aaaaaa",

  // "unbekannt" und null bekommen die Standardfarbe aus dem style-Block
};

const SCHIEBEN = [
  "Fußweg (Schiebeweg)",
  "Treppe",
  "Treppe mit Schiebevorrichtung",
];

const UNBEKANNT = "#bbbbbb";

// Je eine Wegart pro Linienfarbe. Die Karte und die Legende teilen sich den Stil.
const WEGE_LEGENDE = [
  ["Radweg", "Radweg oder Fahrradstraße"],
  ["Schutzstreifen", "Radfahr- oder Schutzstreifen"],
  ["Fuß- und Radweg gemeinsam", "Gemeinsamer Weg oder Radverkehr freigegeben"],
  ["Auf der Fahrbahn", "Fahrbahn oder verkehrsberuhigter Bereich"],
  ["Wirtschaftsweg", "Wirtschafts-, Verbindungs- oder sonstiger Weg"],
  ["Bis zu 50km/h erlaubt", "Bis 50 km/h"],
  ["Zwischen 50 und 70 km/h erlaubt", "50 bis 70 km/h"],
  ["Mehr 70 km/h erlaubt", "Über 70 km/h"],
  ["Treppe", "Schiebeweg oder Treppe"],
  [null, "Wegart unbekannt"],
];

function legendeErstellen() {
  const box = L.DomUtil.create("details", "legende");
  const kopf = L.DomUtil.create("summary", "", box);
  kopf.textContent = "Legende";
  const inhalt = L.DomUtil.create("div", "legende-inhalt", box);
  inhalt.tabIndex = 0;
  L.DomEvent.disableClickPropagation(box);
  L.DomEvent.disableScrollPropagation(box);
  box.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Escape") {
      box.open = false;
      kopf.focus();
    }
  });

  const wahl = L.DomUtil.create("div", "legende-wahl", inhalt);
  const meldungen = L.DomUtil.create("section", "", inhalt);
  const netz = L.DomUtil.create("section", "", inhalt);
  function schalter(text, teil) {
    const taste = L.DomUtil.create("button", "", wahl);
    taste.type = "button";
    taste.textContent = text;
    taste.onclick = () => anzeigen(teil);
    return taste;
  }
  const punkteTaste = schalter("Meldungen", meldungen);
  const netzTaste = schalter("Radnetz", netz);
  function anzeigen(teil) {
    meldungen.hidden = teil !== meldungen;
    netz.hidden = teil !== netz;
    punkteTaste.setAttribute("aria-pressed", String(!meldungen.hidden));
    netzTaste.setAttribute("aria-pressed", String(!netz.hidden));
    inhalt.scrollTop = 0;
  }
  wahl.hidden = true;
  anzeigen(meldungen);

  function eintrag(teil, text, farbe, klasse = "") {
    const zeile = L.DomUtil.create("div", "zeichen", teil);
    const symbol = L.DomUtil.create("i", klasse, zeile);
    symbol.style.color = farbe;
    symbol.setAttribute("aria-hidden", "true");
    zeile.append(text);
  }

  L.DomUtil.create("h2", "", meldungen).textContent = "Problemkategorien";
  for (const k of Object.values(KATEGORIEN))
    eintrag(meldungen, k.label, k.farbe);
  L.DomUtil.create("h2", "", meldungen).textContent = "Status auf der Karte";
  eintrag(meldungen, "Offen", "#173733");
  eintrag(meldungen, "Behoben", "#173733", "blass");
  L.DomUtil.create("h2", "", meldungen).textContent = "Standortauswahl";
  eintrag(meldungen, "Suchradius · 30 m", "#126753", "radius");
  eintrag(meldungen, "Mögliches Duplikat", "#c34c18", "ring");

  L.DomUtil.create("h2", "", netz).textContent = "Wegarten und Markierung";
  eintrag(netz, "Nächster Abschnitt", "#103934", "linie dick");
  for (const [wegart, text] of WEGE_LEGENDE) {
    const art = SCHIEBEN.includes(wegart) ? "linie gestrichelt" : "linie";
    eintrag(netz, text, WEGART_FARBEN[wegart] || UNBEKANNT, art);
  }
  map.on("layeradd layerremove", (event) => {
    if (event.layer !== radnetzLayer) return;
    wahl.hidden = !map.hasLayer(radnetzLayer);
    if (wahl.hidden) anzeigen(meldungen);
  });
  return box;
}

const legende = L.control({ position: "bottomright" });
legende.onAdd = legendeErstellen;
legende.addTo(map);

function ladeRadnetzLayer(daten) {
  map.getPane("radnetzPane").style.zIndex = 380;

  radnetzLayer = L.geoJSON(daten, {
    pane: "radnetzPane",
    style: function (feature) {
      const wegart = feature.properties.wegart;
      return {
        color: WEGART_FARBEN[wegart] || UNBEKANNT, // unbekannt / null
        weight: 3,
        opacity: 0.8,
        dashArray: SCHIEBEN.includes(wegart) ? "4 6" : null,
      };
    },

    onEachFeature: function (feature, layer) {
      const p = feature.properties;
      layer.bindPopup(
        "<b>" +
          esc(p.strasse || "Unbekannt") +
          "</b><br>" +
          esc(p.abschnitt_name || "") +
          "<br>" +
          "Wegart: " +
          esc(p.wegart || "unbekannt") +
          "<br>" +
          "Belag: " +
          esc(p.belag || "unbekannt"),
      );
    },
  });
  radnetzLayer.addTo(map);

  naechsterAbschnitt = RadnetzSuche.vorbereiten(daten.features);
  map.fire("netzbereit");
  map.on("overlayadd overlayremove", aktualisiereZuordnung);
  aktualisiereZuordnung();

  // Ein- und ausschaltbar
  L.control
    .layers(null, { Radnetz: radnetzLayer }, { collapsed: false })
    .addTo(map);

  // Pflicht wegen CC BY 4.0
  map.attributionControl.addAttribution("Radnetz: Stadt Karlsruhe, CC BY 4.0");
}

function ladeNetzdaten() {
  return ladeRadnetz()
  .then(ladeRadnetzLayer)
  .catch(() => {
    map.fire("netzfehler");
    netzStatus =
      "Keine Zuordnung möglich. Der gewählte Standort bleibt erhalten.";
    aktualisiereZuordnung();
    el("netz").textContent =
      "Das städtische Radnetz ist gerade nicht verfügbar.";
  });
}

document.addEventListener("DOMContentLoaded", () => {
  laden();
  ladeNetzdaten();
});
