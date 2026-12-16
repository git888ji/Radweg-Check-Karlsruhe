<?php
// Lokale XAMPP-Voreinstellungen. Eigene Zugangsdaten nur in config.php eintragen.
function verbinde(): PDO {
    return new PDO('mysql:host=127.0.0.1;dbname=radweg_check;charset=utf8mb4',
        getenv('RADWEG_USER') ?: 'root', getenv('RADWEG_PASSWORD') ?: '', [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false
        ]);
}
