# Wegga Wecker ⏰💤

Ein **dynamischer Wecker** für die **Samsung Galaxy Watch 3** (Tizen):
Die App erkennt über den Schlafsensor der Uhr, **wann du einschläfst**, und
weckt dich **genau eine einstellbare Zeit danach** – z. B. exakt 8 Stunden
nach dem Einschlafen statt zu einer festen Uhrzeit.

## So funktioniert's

1. **Weckdauer einstellen** – über die +/−-Tasten oder die drehbare Lünette
   (15-Minuten-Schritte, 15 Min bis 12 Std).
2. **Aktivieren** drücken, Uhr anlassen und schlafen gehen. Die App nutzt den
   Tizen-Schlafmonitor (`SLEEP_MONITOR`) und läuft im Hintergrund weiter –
   du kannst sie mit der Zurück-Taste minimieren.
3. Sobald die Uhr **Einschlafen erkennt**, wird ein Systemalarm auf
   *Einschlafzeit + Weckdauer* gesetzt. Die Einschlaf- und Weckzeit werden
   angezeigt.
4. **Fehlerkennungs-Schutz:** Wirst du innerhalb von 10 Minuten nach der
   Erkennung wieder wach, wird der Alarm verworfen und weiter beobachtet.
5. Zur Weckzeit **vibriert und klingelt** die Uhr, bis du **Stopp** drückst.
   Der Systemalarm weckt die App auch dann, wenn Tizen sie zwischenzeitlich
   beendet hat.

## Wichtige Hinweise (bitte lesen!)

- **Eigene Schlaferkennung:** Die App kann nicht auf die Schlafdaten von
  Samsung Health zugreifen (dafür gibt es auf Tizen keine öffentliche
  Schnittstelle). Sie nutzt stattdessen den systemeigenen Schlafsensor der
  Uhr – derselbe Sensortyp, auf dem auch die Samsung-Erkennung basiert.
  Die Erkennung des Einschlafens hat naturgemäß einige Minuten Verzögerung.
- **Kein Galaxy Store mehr:** Samsung hat die Einreichung neuer Tizen-Watch-
  Apps eingestellt. Die App muss daher per **Sideload über Tizen Studio**
  installiert werden (Anleitung unten).
- **Akku:** Der Schlafmonitor ist stromsparend; sobald der Schlaf bestätigt
  ist, wird der Sensor abgeschaltet. Die Uhr sollte trotzdem mit gut
  geladenem Akku ins Bett.
- **Kein Medizinprodukt** – und für wichtige Termine lieber zusätzlich einen
  klassischen Wecker stellen: Wird kein Einschlafen erkannt (z. B. Uhr zu
  locker am Handgelenk), klingelt nichts.

## Installation (Sideload auf die Watch 3)

### Voraussetzungen

- [Tizen Studio](https://developer.tizen.org/development/tizen-studio/download)
  (mit Wearable-5.5-SDK über den Package Manager)
- Ein Samsung-Konto (für das Entwickler-Zertifikat)
- Watch und PC im **selben WLAN**

### Schritte

1. **Debugging auf der Uhr aktivieren:**
   `Einstellungen → Info zur Uhr → Software` → dort **Debuggen** einschalten.
   Danach in den WLAN-Einstellungen der Uhr die **IP-Adresse** nachsehen.
2. **Verbinden:** Im Tizen Studio den *Device Manager* öffnen →
   *Remote Device Manager* → Uhr per IP verbinden (Port 26101).
   Auf der Uhr die Verbindungsanfrage bestätigen.
3. **Zertifikat erstellen:** *Tools → Certificate Manager* → neues
   **Samsung-Zertifikat** (Typ *Mobile/Wearable*) mit Samsung-Konto anlegen.
   Die verbundene Uhr wird dabei automatisch als Gerät (DUID) eingetragen.
4. **Projekt importieren:** *File → Import → Tizen Project* → diesen Ordner
   auswählen.
5. **Installieren:** Rechtsklick auf das Projekt → *Run As → Tizen Web
   Application*. Die App wird gebaut, signiert und auf der Uhr gestartet.

Alternativ per CLI:

```bash
tizen build-web -- .
tizen package -t wgt -s <zertifikatsprofil> -- .buildResult
tizen install -n .buildResult/WeggaWecker.wgt -t <gerätename>
```

## Projektstruktur

```
config.xml      – Tizen-App-Manifest (Privilegien, Hintergrund-Sensor)
index.html      – die vier Bildschirme der App
css/style.css   – Stil für das runde 360×360-Display
js/app.js       – Zustandslogik, Schlafmonitor, Alarm, Klingeln
icon.png        – App-Icon
```

## Benötigte Berechtigungen

| Privileg | Zweck |
|---|---|
| `healthinfo` | Schlafmonitor-Sensor auslesen |
| `alarm` | Systemalarm zum Wecken setzen |
| `power` | Display/CPU beim Klingeln wachhalten |
| `application.launch` | App durch den Alarm neu starten |
