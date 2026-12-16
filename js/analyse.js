"use strict";

(() => {
  const panel = el("analyse"), ausgabe = el("ergebnis");
  const muster = el("muster"), ebene = L.layerGroup();
  const modus = el("mode").textContent;
  let vorher, bereit = false, netzfehler = false;
  const namen = new WeakMap();

  // Nur im Arbeitsspeicher. Keine API-Aufrufe oder Änderungen an der lokalen Demo.
  const test = [];
  for (const [lat, lng, name, anzahl] of [
    [49.0115, 8.4036, "Musterstraße", 8],
    [49.008, 8.384, "Beispielweg", 5],
    [49.018, 8.424, "Testallee", 3],
    [49.002, 8.414, "Musterstraße", 1],
    [49.021, 8.395, "Beispielweg", 1],
  ]) {
    for (let i = 0; i < anzahl + 1; i++) {
      const id = test.length + 1, winkel = i * 2 * Math.PI / anzahl;
      const r = i ? 0.00059 : 0;
      test.push({
        properties: { id, name, status: i === anzahl ? "behoben" : "neu",
          kategorie: ["schlagloch","hindernis","gefahr","schlagloch","sonstiges"][id % 5] },
        geometry: { type: "Point", coordinates:
          [lng + r * Math.cos(winkel) / 0.656, lat + r * Math.sin(winkel)] },
      });
    }
  }

  function strasse(pos, f) {
    if (muster.checked) return f.properties.name;
    if (!naechsterAbschnitt) return;
    if (!namen.has(f)) namen.set(f, naechsterAbschnitt(pos)?.properties.strasse);
    return namen.get(f);
  }

  function element(ziel, tag, text, klasse) {
    const e = document.createElement(tag);
    if (klasse) e.className = klasse;
    if (text !== undefined) e.textContent = text;
    ziel.append(e);
    return e;
  }
  function zeile(ziel, titel, wert, aktion) {
    const e = element(ziel, aktion ? "button" : "div", undefined, "a-zeile");
    element(e, "span", titel);
    element(e, "b", wert);
    if (aktion) {
      e.onclick = aktion;
      e.title = "Auf der Karte anzeigen";
      element(e, "span", "↗︎").setAttribute("aria-hidden", "true");
    }
    return e;
  }
  function zeichne(zentrieren = false) {
    if (panel.hidden) return;
    ebene.clearLayers();
    ausgabe.replaceChildren();
    if (!bereit && !muster.checked) {
      element(ausgabe, "p", "Es liegen noch keine Daten zur Auswertung vor.");
      return;
    }
    const quelle = muster.checked ? test : daten;
    const a = Hotspots.auswerten(quelle, (p,q) => map.distance(p,q), strasse);
    element(ausgabe, "p", muster.checked
      ? "Fiktive Meldungen und Straßennamen. Eure Daten bleiben unverändert."
      : "Gesamter Bestand · unabhängig von Listenfiltern und Kartenausschnitt",
      muster.checked ? "a-demo" : "a-info");
    const zahlen = element(ausgabe, "div", undefined, "a-zahlen");
    const anteil = quelle.length ? Math.round(100 * a.behoben / quelle.length) + " %" : "–";
    for (const [titel, wert] of [["Offen", a.offen], ["Behoben", anteil], ["Hotspots", a.gruppen.length]]) {
      const feld = element(zahlen, "div");
      element(feld, "b", wert);
      element(feld, "span", titel);
    }
    element(ausgabe, "h2", "Offene Meldungen im 100-m-Radius");
    const skala = element(ausgabe, "div", undefined, "a-skala");
    for (const s of [...Hotspots.stufen].reverse()) {
      const e = element(skala, "span", s.bereich + " · " + s.label);
      e.style.setProperty("--stufe", s.farbe);
    }
    if (!a.gruppen.length)
      element(ausgabe, "p", "Kein Hotspot. Dafür braucht es mindestens drei offene Meldungen in einem 100-m-Kreis um eine Meldung.", "a-info");

    const punkte = [...a.einzeln];
    for (const [i, g] of a.gruppen.entries()) {
      punkte.push(...g.mitglieder);
      const n = g.mitglieder.length, farbe = g.stufe.farbe;
      const titel = g.mitte.name || "Hotspot " + (i + 1);
      const kreis = L.circle(g.mitte.pos, { radius: Hotspots.radius, color: farbe,
        fillOpacity: 0.19, weight: 3, interactive: false }).addTo(ebene);
      const fokus = () => {
        map.fitBounds(kreis.getBounds(), { padding: [24,24], maxZoom: 18, animate: false });
        ausgabe.querySelectorAll(".a-aktiv").forEach(e => e.classList.remove("a-aktiv"));
        row.classList.add("a-aktiv");
      };
      const row = zeile(ausgabe, titel, n + " offen", fokus);
      row.style.borderLeft = "5px solid " + farbe;
      const badge = element(document.createDocumentFragment(), "span", n);
      badge.style.background = farbe;
      badge.style.color = g.stufe.text;
      const marker = L.marker(g.mitte.pos, {
        icon: L.divIcon({ className: "hotspot", html: badge, iconSize: [36,36] }),
        title: titel + " · " + n + " offene Meldungen", riseOnHover: true,
      }).addTo(ebene);
      marker.on("click", fokus);
      marker.getElement().setAttribute("aria-label", marker.options.title);
    }
    for (const p of punkte) {
      const k = KATEGORIEN[p.f.properties.kategorie] || KATEGORIEN.sonstiges;
      const tooltip = document.createElement("span");
      tooltip.textContent = k.label + (p.name ? " · " + p.name : "");
      L.circleMarker(p.pos, { radius: 6, color: "white", weight: 2,
        fillOpacity: 1, fillColor: k.farbe }).bindTooltip(tooltip).addTo(ebene);
    }
    if (punkte.length && zentrieren)
      map.fitBounds(punkte.map(p => p.pos), { padding: [42,42], maxZoom: 16, animate: false });
    if (a.gruppen.length) {
      const rest = a.einzeln.length === 1
        ? "Eine offene Meldung liegt außerhalb der Gruppen."
        : a.einzeln.length + " offene Meldungen liegen außerhalb der Gruppen.";
      element(ausgabe, "p", (a.einzeln.length ? rest + " " : "") +
        "Die Farben zeigen die Meldehäufigkeit, kein Unfallrisiko.", "a-info");
    }

    element(ausgabe, "h2", "Offene Meldungen nach Kategorie");
    const arten = Object.entries(KATEGORIEN).map(([id,k]) => [k,a.kategorien.get(id) || 0])
      .sort((a,b) => b[1] - a[1]);
    for (const [k,n] of arten) {
      const row = zeile(ausgabe, k.label, n);
      const balken = element(row, "div", undefined, "a-balken");
      balken.style.background = k.farbe;
      balken.style.width = 100 * n / (arten[0][1] || 1) + "%";
    }
    element(ausgabe, "h2", "Straßen mit den meisten offenen Meldungen");
    if (!a.offen) {
      element(ausgabe, "p", "Es gibt keine offenen Meldungen.", "a-info");
    } else if (muster.checked || naechsterAbschnitt) {
      for (const [name, gruppe] of a.rang.slice(0,5)) {
        zeile(ausgabe, name, gruppe.length, () => {
          map.fitBounds(gruppe.map(p => p.pos), { padding: [36,36], maxZoom: 17 });
        });
      }
      const mitName = a.rang.reduce((summe, [,punkte]) => summe + punkte.length, 0);
      element(ausgabe, "p", muster.checked ? "Die Straßennamen sind frei erfunden." :
        mitName === 0
          ? "Keine Straßenzuordnung möglich. Der nächste Radnetzabschnitt ist mehr als 30 m entfernt oder hat keinen Straßennamen."
          : mitName + " von " + a.offen + " zugeordnet. Es zählt der nächste Radnetzabschnitt bis 30 m, sofern er einen Straßennamen hat.", "a-info");
    } else element(ausgabe, "p", netzfehler ? "Straßenrangliste ohne Radnetzdaten nicht verfügbar." : "Radnetz wird geladen …", "a-info");
  }

  function ansicht(aktiv) {
    if (aktiv === !panel.hidden) return;
    map.closePopup();
    legende.getContainer().open = false;
    el("overview").hidden = aktiv;
    panel.hidden = !aktiv;
    el("analyseTab").setAttribute("aria-pressed", String(aktiv));
    el("meldungenTab").setAttribute("aria-pressed", String(!aktiv));
    document.querySelector("aside").scrollTop = 0;
    map.getContainer().classList.toggle("analyse-aktiv", aktiv);
    if (aktiv) {
      vorher = [map.getCenter(), map.getZoom()];
      layer.remove();
      ebene.addTo(map);
      zeichne(true);
    } else {
      ebene.clearLayers().remove();
      layer.addTo(map);
      muster.checked = false;
      el("mode").textContent = modus;
      map.setView(...vorher, { animate: false });
    }
  }
  el("analyseTab").onclick = () => ansicht(true);
  el("meldungenTab").onclick = () => ansicht(false);
  muster.onchange = () => {
    el("mode").textContent = muster.checked ? "Fiktive Beispieldaten" : modus;
    if (!muster.checked) map.setView(...vorher, { animate: false });
    zeichne(true);
  };
  map.on("meldungenbereit", () => { bereit = true; zeichne(!muster.checked); });
  map.on("netzbereit", () => zeichne());
  map.on("netzfehler", () => { netzfehler = true; zeichne(); });
})();
