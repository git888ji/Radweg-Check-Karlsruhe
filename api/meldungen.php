<?php
// REST-Endpunkt: GET = alle Meldungen als GeoJSON, POST = neue Meldung anlegen
require is_file(__DIR__.'/config.php') ? __DIR__.'/config.php' : __DIR__.'/config.example.php';

header('Content-Type: application/json; charset=utf-8');

header('Cache-Control: no-store');
const KATEGORIEN = ['schlagloch', 'hindernis', 'gefahr', 'sonstiges'];

// Grenzen wie in karte.js (Karlsruhe und Umgebung)
const LAT_MIN = 48.90; const LAT_MAX = 49.12;
const LNG_MIN = 8.25;  const LNG_MAX = 8.55;

function antwort(int $code, array $daten): void {
    http_response_code($code);
    echo json_encode($daten, JSON_UNESCAPED_UNICODE);
    exit;
}

function fehler(int $code, string $msg): void {
    antwort($code, ['status' => 'ERROR', 'msg' => $msg]);
}

// Datenbankzeile -> GeoJSON-Feature (Achtung: [lng, lat])
function zuFeature(array $row): array {
    return [
        'type' => 'Feature',
        'properties' => [
            'id'           => (int)$row['id'],
            'kategorie'    => $row['kategorie'],
            'beschreibung' => $row['beschreibung'],
            'status'       => $row['status'],
            'datum'        => $row['datum'],
        ],
        'geometry' => [
            'type'        => 'Point',
            'coordinates' => [(float)$row['lng'], (float)$row['lat']],
        ],
    ];
}

const SELECT_SQL = "SELECT id, lat, lng, kategorie, beschreibung, status,
                           DATE(erstellt_am) AS datum
                    FROM meldung";

try {
    $db = verbinde();
    $methode = $_SERVER['REQUEST_METHOD'];

    // ---------- GET: alle Meldungen (optional ?kategorie=...) ----------
    if ($methode === 'GET') {
        $sql = SELECT_SQL;
        $params = [];

        if (isset($_GET['kategorie'])) {
            if (!in_array($_GET['kategorie'], KATEGORIEN, true)) {
                fehler(400, 'Unbekannte Kategorie');
            }
            $sql .= " WHERE kategorie = ?";
            $params[] = $_GET['kategorie'];
        }

        // Kugeldistanz in Metern. Nur offene Meldungen derselben Kategorie vergleichen.
        if (isset($_GET['lat']) || isset($_GET['lng'])) {
            $lat = $_GET['lat'] ?? null;
            $lng = $_GET['lng'] ?? null;
            if (!isset($_GET['kategorie']) || !is_numeric($lat) || !is_numeric($lng)
                || $lat < LAT_MIN || $lat > LAT_MAX || $lng < LNG_MIN || $lng > LNG_MAX) {
                fehler(400, 'Standort oder Kategorie fehlt oder ist ungültig.');
            }
            $sql .= " AND status = 'neu' AND
                2 * 6371000 * ASIN(SQRT(LEAST(1,
                    POW(SIN(RADIANS(lat - ?) / 2), 2)
                    + COS(RADIANS(?)) * COS(RADIANS(lat))
                    * POW(SIN(RADIANS(lng - ?) / 2), 2)
                ))) <= 30";
            array_push($params, $lat, $lat, $lng);
        }
        $stmt = $db->prepare($sql . " ORDER BY id");
        $stmt->execute($params);

        antwort(200, [
            'type'     => 'FeatureCollection',
            'features' => array_map('zuFeature', $stmt->fetchAll()),
        ]);
    }

    // ---------- POST: neue Meldung ----------
    if ($methode === 'POST') {
        $in = json_decode(file_get_contents('php://input'), true);
        if (!is_array($in)) {
            fehler(400, 'Ungültiges JSON');
        }

        $lat = $in['lat'] ?? null;
        $lng = $in['lng'] ?? null;
        $kategorie = $in['kategorie'] ?? '';
        if (!is_string($in['beschreibung'] ?? null) || trim($in['beschreibung']) === '') {
            fehler(400, 'Bitte eine Beschreibung eingeben.');
        }
        $beschreibung = trim((string)($in['beschreibung'] ?? ''));

        if (!is_numeric($lat) || !is_numeric($lng)) {
            fehler(400, 'lat und lng müssen Zahlen sein');
        }
        $lat = (float)$lat;
        $lng = (float)$lng;
        if ($lat < LAT_MIN || $lat > LAT_MAX || $lng < LNG_MIN || $lng > LNG_MAX) {
            fehler(400, 'Standort liegt außerhalb von Karlsruhe');
        }
        if (!in_array($kategorie, KATEGORIEN, true)) {
            fehler(400, 'Unbekannte Kategorie');
        }
        if (mb_strlen($beschreibung) > 500) {
            fehler(400, 'Beschreibung ist zu lang (max. 500 Zeichen)');
        }

        // Prepared Statement: Schutz vor SQL-Injection
        $stmt = $db->prepare(
            "INSERT INTO meldung (lat, lng, kategorie, beschreibung) VALUES (?, ?, ?, ?)"
        );
        $stmt->execute([$lat, $lng, $kategorie, $beschreibung]);
        $id = (int)$db->lastInsertId();

        // gespeicherte Meldung zurücklesen (inkl. Datum und Status)
        $stmt = $db->prepare(SELECT_SQL . " WHERE id = ?");
        $stmt->execute([$id]);

        antwort(201, ['status' => 'OK', 'meldung' => zuFeature($stmt->fetch())]);
    }

    if ($methode === 'PATCH') {
        $in = json_decode(file_get_contents('php://input'), true);
        $id = $in['id'] ?? null;
        $status = $in['status'] ?? null;
        if (!is_int($id) || $id < 1 || !in_array($status, ['neu','behoben'], true)) {
            fehler(400, 'Ungültige ID oder Status.');
        }
        $stmt = $db->prepare('UPDATE meldung SET status = ? WHERE id = ?');
        $stmt->execute([$status, $id]);
        $stmt = $db->prepare(SELECT_SQL . ' WHERE id = ?');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        if (!$row) fehler(404, 'Meldung nicht gefunden.');
        antwort(200, ['status'=>'OK', 'meldung'=>zuFeature($row)]);
    }

    fehler(405, 'Methode nicht erlaubt');

} catch (PDOException $e) {
    error_log($e->getMessage());          // Details nur ins Server-Log
    fehler(500, 'Datenbankfehler');
}
