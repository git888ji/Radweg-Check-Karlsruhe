const beispiele = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: {
        id: 1,
        kategorie: "schlagloch",
        beschreibung: "Tiefes Loch am Radstreifen",
        status: "neu",
        datum: "2026-11-20",
      },
      geometry: { type: "Point", coordinates: [8.4037, 49.0069] },
    },
    {
      type: "Feature",
      properties: {
        id: 2,
        kategorie: "hindernis",
        beschreibung: "Baustellenzaun blockiert den Radweg",
        status: "neu",
        datum: "2026-11-22",
      },
      geometry: { type: "Point", coordinates: [8.389, 49.015] },
    },
    {
      type: "Feature",
      properties: {
        id: 3,
        kategorie: "gefahr",
        beschreibung: "Unübersichtliche Kreuzung",
        status: "behoben",
        datum: "2026-11-10",
      },
      geometry: { type: "Point", coordinates: [8.42, 49.01] },
    },
  ],
};
