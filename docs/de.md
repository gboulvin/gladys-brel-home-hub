# Brel Home Hub

Steuern Sie Ihre motorisierten Brel-Rollläden aus Gladys über den **Brel Home Hub** in Ihrem Heimnetzwerk. Alles bleibt lokal: nichts läuft über die Cloud.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Brel Home Hub** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Tab **Konfiguration** und tragen Sie ein:

- **IP-Adresse des Hubs**: die lokale Adresse Ihres Brel Home Hub (vergeben Sie ihm im Router eine feste Adresse).
- **Hub-Schlüssel**: der 16-stellige Schlüssel aus der Brel Home App (Einstellungen, Info).
- **Aktualisierungsintervall**: wie oft die Rollläden gelesen werden (mindestens eine Minute). Bewegungen per Fernbedienung oder App werden auch live gemeldet.
- **Schwelle für schwache Batterie**: Stand, ab dem der Auslöser _Batterie schwach_ ausgelöst wird.

Speichern Sie und nutzen Sie dann **Hub-Verbindung testen**: Es zeigt, wie viele Rollläden der Hub gefunden hat. Gladys und der Hub müssen im selben Netzwerk sein, und der Hub muss per UDP erreichbar sein (Ports 32100 und 32101).

## Verwendung

Öffnen Sie den Tab **Entdeckung** und fügen Sie die Rollläden hinzu. Jeder bietet:

- einen **Zustand** (öffnen, schließen, stoppen) und eine **Position** in Prozent, 100 ist ganz offen;
- eine **Signalqualität** und bei batteriebetriebenen Motoren einen **Batteriestand** (eine aus der Spannung berechnete Schätzung).

## Szenen und Dashboards

- Auslöser: **Rollladen bewegt** (Variablen `position` und `state`) und **Batterie schwach** (Variable `battery`), jeweils nach Rollladen filterbar.
- Aktionen: **Position eines Rollladens einstellen** und **Alle Rollläden steuern** (öffnen, schließen, stoppen). Ihre Ergebnisse stehen den nächsten Aktionen zur Verfügung.
- Widget **Rollläden**: die Position jedes Rollladens mit den Tasten _Alle öffnen_, _Alle schließen_ und _Alle stoppen_.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder öffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-brel-home-hub/issues).
