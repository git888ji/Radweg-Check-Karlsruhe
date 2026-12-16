# Radweg-Check Karlsruhe

Auf der Leaflet-Karte lassen sich Probleme melden, filtern, als behoben markieren und wieder öffnen. Die Liste zeigt dieselben Meldungen wie die Karte. Der Gesamtzähler bezieht sich auf alle gespeicherten Meldungen.

## Auf dem Mac ausprobieren

Entpacke das ZIP und öffne index.html im Browser. Die lokale Demo startet mit drei erfundenen Meldungen. Änderungen speichert der Browser lokal. Die Hintergrundkarte und das Karlsruher Radnetz benötigen Internet. Falls der Browser den Dateispeicher blockiert, starte die Seite mit VS Code Live Server und ergänze in der Adresse hinter index.html ein ?demo.

## Mit der Datenbank arbeiten

1. Installiere XAMPP für macOS von https://www.apachefriends.org/ und starte Apache und MySQL im XAMPP Manager.
2. Kopiere den Projektordner als radweg-check in das htdocs-Verzeichnis deiner Installation. Bei der nativen Installation ist das üblicherweise /Applications/XAMPP/xamppfiles/htdocs/. Die index.html liegt direkt in radweg-check.
3. Öffne http://localhost/phpmyadmin/ und importiere spl/schema.sql über „Importieren“. Das Skript erstellt radweg_check und die Tabelle meldung. Bestehende Meldungen bleiben erhalten.
4. Die lokale Beispielkonfiguration nutzt 127.0.0.1 und den XAMPP-Standardzugang. Bei abweichenden Einstellungen kopiere api/config.example.php nach api/config.php und passe die Kopie an. Diese Datei bleibt lokal. PHP benötigt pdo_mysql und mbstring.
5. Öffne http://localhost/radweg-check/api/meldungen.php. Bei einer frischen Datenbank sollte eine FeatureCollection mit leerer Liste erscheinen. Öffne dann http://localhost/radweg-check/ und prüfe, dass oben „Projektbetrieb“ steht. Eine neue Meldung sollte nach dem Neuladen auch in phpMyAdmin sichtbar sein.

GitHub synchronisiert den Code. Jeder lokale Datenbankserver hat eigene Daten. Der Prototyp ist für die lokale Vorführung gedacht. Wer Zugriff auf die API hat, kann den Status ändern.

## Demo und Technik

Melde ein Schlagloch. Öffne den Eintrag über die Liste und wähle anschließend „Problem melden“. Klicke wenige Meter neben die alte Position. Offene Meldungen gleicher Kategorie in bis zu 30 Metern Entfernung erscheinen als Vorschläge. Bei zwei verschiedenen Schäden darf man separat speichern. Wechsle die Kategorie oder markiere den ersten Schaden als behoben und wiederhole die Suche.

- js/karte.js initialisiert Leaflet mit OpenStreetMap. Das optionale Radnetz der Stadt Karlsruhe (CC BY 4.0) kommt per WFS über die URL in js/api.js.
- js/funktion.js verbindet Karte, Formular und Liste. js/api.js trennt die Browserdemo von der PHP-API.
- GET api/meldungen.php liefert GeoJSON in der Reihenfolge Länge, Breite. Mit kategorie, lat und lng berechnet MariaDB die Luftlinie per Haversine-Formel. Der Radius ist ein Hinweis auf mögliche Duplikate. Parallele Radwege können innerhalb desselben Kreises liegen.
- POST nimmt lat, lng, kategorie und beschreibung entgegen. PATCH setzt für eine id den status auf neu oder behoben. Beide liefern das gespeicherte Feature.
- Die Koordinatenprüfung nutzt den Kartenausschnitt, keine exakte Stadtgrenze. Das Radnetz ist eine zuschaltbare Anzeige.

## Zuordnung zum Radnetz

Beim Setzen eines Meldepunkts und beim Öffnen einer Meldung sucht die Karte im geladenen Karlsruher Radnetz den nächsten Linienabschnitt bis 30 m. Sie zeigt den Abstand, den Namen und die Wegart, soweit diese vorliegen. Bei eingeblendetem Netz markiert sie das Segment und den nächstgelegenen Punkt. An Kreuzungen und parallelen Wegen ist die Zuordnung eine Näherung. Das Radnetz enthält auch Straßen im Mischverkehr.

Die Funktion in `js/radnetz.js` zerlegt LineString und MultiLineString in Segmente. Sie filtert räumlich vor, rechnet lokal in Meter um und bestimmt für jedes Kandidatensegment den kürzesten Abstand zum Klick. Gespeichert wird der ursprüngliche Standort. Die Zuordnung wird beim Öffnen neu berechnet und kann sich mit den städtischen Daten ändern. Bei einem Ausfall des Netzdienstes bleibt das Melden möglich. Die separate Umkreissuche prüft weiterhin die ursprüngliche Position.

Geometrietests mit Node.js aus dem Projektordner ausführen: `node --test tests/radnetz.test.cjs`.

## Analyse und Vorführung

Unter „Analyse“ zählt die Karte alle offenen Meldungen unabhängig von den Listenfiltern. Der Prozentwert „Behoben“ bezieht sich auf alle gespeicherten Meldungen. Bei jeder eigenen Änderung lädt die Anwendung den Bestand erneut. Änderungen anderer Geräte werden nach einem Neuladen sichtbar.

Die Analyse nutzt die gemeldeten Punkte. Für jede offene Meldung zählt sie die offenen Punkte im Umkreis von 100 m einschließlich des Mittelpunkts mit Leaflets Luftlinienentfernung. Der größte Treffer wird zuerst gewählt, bei Gleichstand die kleinste ID. Seine Punkte werden aus allen weiteren Gruppen entfernt. Das Verfahren endet, sobald weniger als drei Treffer pro Kreis bleiben. Das verhindert Doppelzählungen, kann aber die Aufteilung überlappender Gruppen beeinflussen. Zwei Mitglieder eines Kreises können bis zu 200 m auseinanderliegen. Gelb bedeutet 3–4, Orange 5–7 und Rot mindestens 8 offene Meldungen. Das sind selbst gewählte Schwellen für die Vorführung. Weder Verkehrsaufkommen noch Unfallzahlen werden berücksichtigt.

Die Straßenrangliste zählt auch einzelne offene Meldungen. Sie nutzt den Namen des nächsten Radnetzsegments bis 30 m. Straßenlänge und Nutzung werden nicht gewichtet. Die fünf häufigsten Straßennamen und die Hotspots lassen sich anklicken. Ohne Netzdienst funktionieren Punkte, Gruppierung und Statistik weiterhin.

„Beispieldaten anzeigen“ ersetzt nur die Analyseansicht vorübergehend durch 23 fiktive Einträge. 18 sind offen, fünf behoben. Die Gruppen enthalten 8, 5 und 3 Meldungen. Zwei Punkte bleiben einzeln. Namen sind erfunden. Beim Wechsel zu „Meldungen“ endet die Simulation. Die Datenbank und die lokale Demo bleiben unverändert.

Tests im Projektordner mit `node --test tests/*.cjs` ausführen.
