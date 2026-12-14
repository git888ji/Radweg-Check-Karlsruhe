const assert = require("node:assert/strict");
const { vorbereiten } = require("../js/radnetz.js");
const p = { lat: 49, lng: 8.4 };
const linie = [
  [8.39, 49.0001],
  [8.41, 49.0001],
];
const feature = (coordinates, type = "LineString") => ({
  geometry: { type, coordinates },
});
const fern = [
  [8.39, 49.001],
  [8.41, 49.001],
];
const test = vorbereiten([feature([fern, linie], "MultiLineString")])(p);
assert.ok(Math.abs(test.meter - 11.12) < 0.02);
assert.deepEqual(test.lot, [49.0001, 8.4]);
assert.equal(vorbereiten([feature(fern)])(p), null);
assert.equal(
  vorbereiten([
    feature([
      [8.4, 49],
      [8.4, 49],
    ]),
  ])(p).meter,
  0,
);
assert.deepEqual(
  vorbereiten([
    feature([
      [8.4001, 49],
      [8.401, 49],
    ]),
  ])(p).lot,
  [49, 8.4001],
);
assert.equal(
  vorbereiten([
    feature(linie),
    feature([
      [8.4, 48.9],
      [8.4, 49.1],
    ]),
  ])(p).meter,
  0,
);
assert.equal(vorbereiten([{ geometry: null }])(p), null);
assert.equal(
  vorbereiten([
    feature([
      [8.39, 49.00025],
      [8.41, 49.00025],
    ]),
  ])(p).meter.toFixed(1),
  "27.8",
);
assert.equal(
  vorbereiten([
    feature([
      [8.39, 49.00028],
      [8.41, 49.00028],
    ]),
  ])(p),
  null,
);
