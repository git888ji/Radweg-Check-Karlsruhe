-- Radweg-Check Karlsruhe: Datenbank und Tabelle (MariaDB/MySQL aus XAMPP)
CREATE DATABASE IF NOT EXISTS radweg_check
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE radweg_check;

CREATE TABLE IF NOT EXISTS meldung (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    lat           DOUBLE      NOT NULL,
    lng           DOUBLE      NOT NULL,
    kategorie     VARCHAR(30) NOT NULL,                 -- schlagloch, hindernis, gefahr, sonstiges
    beschreibung  TEXT,
    status        VARCHAR(10) NOT NULL DEFAULT 'neu',   -- neu, behoben
    erstellt_am   DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Testdaten
INSERT INTO meldung (lat, lng, kategorie, beschreibung, status) VALUES
    (49.0069, 8.4037, 'schlagloch', 'Tiefes Loch am Radstreifen', 'neu'),
    (49.0150, 8.3890, 'hindernis',  'Baustellenzaun blockiert den Radweg', 'neu'),
    (49.0100, 8.4200, 'gefahr',     'Unübersichtliche Kreuzung', 'behoben');
