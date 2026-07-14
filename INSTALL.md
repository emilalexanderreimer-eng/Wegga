# Installation auf der Galaxy Watch 3 – Schritt für Schritt

Diese Anleitung führt dich vom leeren PC bis zur laufenden App auf der Uhr.
Dauer beim ersten Mal: ca. 45–60 Minuten (das meiste ist einmalige Einrichtung).

## Was du brauchst

- Einen PC (Windows, macOS oder Ubuntu) mit ca. 6 GB freiem Speicherplatz
- Deine Galaxy Watch 3, möglichst voll geladen
- Ein WLAN, in dem **PC und Uhr gleichzeitig** sind (wichtig: dasselbe Netz!)
- Ein **Samsung-Konto** (das gleiche wie auf der Uhr reicht)

---

## Teil 1: Tizen Studio auf dem PC installieren

1. Lade das **Tizen Studio mit IDE** herunter:
   <https://developer.tizen.org/development/tizen-studio/download>
   (Installer für dein Betriebssystem wählen, Java ist bereits enthalten.)
2. Installer ausführen, Standardpfade übernehmen. Am Ende startet automatisch
   der **Package Manager**.
3. Im Package Manager installieren:
   - Reiter **Main SDK**: unter *5.5 Wearable* den Punkt
     **„5.5 Wearable" → Web app development** (Haken setzen → Install)
   - Reiter **Extension SDK**: **„Samsung Certificate Extension"**
     (zwingend nötig, um Apps für Samsung-Uhren zu signieren!)
4. Warten, bis alles installiert ist, dann **Tizen Studio** starten.

---

## Teil 2: Die Uhr in den Entwicklermodus versetzen

1. Auf der Uhr: **Einstellungen → Info zur Uhr → Software**
2. Dort den Schalter **„Debuggen"** aktivieren.
3. Zurück zu **Einstellungen → Verbindungen → WLAN**:
   - WLAN auf **„Immer an"** stellen (sonst schaltet die Uhr das WLAN ab,
     sobald sie mit dem Handy per Bluetooth verbunden ist).
   - Mit deinem Heim-WLAN verbinden (dasselbe wie der PC!).
4. Tippe auf das verbundene WLAN-Netzwerk und notiere dir die
   **IP-Adresse** der Uhr (z. B. `192.168.178.42`).

> **Tipp:** Wenn die Verbindung später nicht klappt, trenne testweise die
> Bluetooth-Verbindung zum Handy (oder lege das Handy außer Reichweite) –
> die Uhr nutzt das WLAN dann zuverlässiger.

---

## Teil 3: PC mit der Uhr verbinden

1. In Tizen Studio: **Tools → Device Manager** öffnen.
2. Oben rechts auf das kleine Symbol **Remote Device Manager** klicken
   (Bildschirm mit WLAN-Wellen).
3. Auf **„+" / Scan** klicken oder manuell hinzufügen:
   - **IP:** die notierte Adresse der Uhr
   - **Port:** `26101`
4. Den Schalter bei deiner Uhr auf **ON** stellen.
5. **Auf der Uhr erscheint eine Abfrage** („Debugging zulassen?" /
   RSA-Schlüssel) → mit **OK** bestätigen.
6. Im Device Manager sollte die Uhr jetzt als verbundenes Gerät auftauchen.

**Verbindung klappt nicht?**
- PC und Uhr wirklich im selben WLAN? (Gäste-WLANs blockieren oft
  Geräte-zu-Geräte-Verbindungen!)
- Debugging auf der Uhr aus- und wieder einschalten, Uhr neu starten.
- Firewall des PCs testweise deaktivieren.
- Nach jedem Neustart der Uhr muss die Verbindung neu aufgebaut werden.

---

## Teil 4: Samsung-Zertifikat erstellen (einmalig)

Ohne Zertifikat verweigert die Uhr jede Installation. Die Uhr muss dabei
**verbunden bleiben** (Teil 3), damit ihre Geräte-ID (DUID) automatisch
eingetragen wird.

1. In Tizen Studio: **Tools → Certificate Manager**.
2. Auf **„+"** klicken → **„Samsung"** wählen (nicht „Tizen"!).
3. Gerätetyp: **„Mobile/Wearable"**.
4. **Author-Zertifikat** erstellen:
   - Neues Zertifikat, beliebiger Name + Passwort (Passwort merken!)
   - Mit deinem **Samsung-Konto** anmelden, wenn der Browser aufgeht.
5. **Distributor-Zertifikat** erstellen:
   - „Privilege: Public" reicht für diese App.
   - Die **DUID deiner verbundenen Uhr** erscheint automatisch in der Liste
     → übernehmen.
6. Fertigstellen. Das neue Zertifikatsprofil wird automatisch als aktiv
   gesetzt (erkennbar am Häkchen im Certificate Manager).

---

## Teil 5: Projekt holen und importieren

1. Projekt vom GitHub-Branch holen – entweder per Git:

   ```bash
   git clone https://github.com/emilalexanderreimer-eng/Wegga.git
   cd Wegga
   git checkout claude/samsung-galaxy-watch-app-8y803h
   ```

   … oder auf GitHub oben links den Branch
   `claude/samsung-galaxy-watch-app-8y803h` auswählen →
   **Code → Download ZIP** → entpacken.

2. In Tizen Studio: **File → Import… → Tizen → Tizen Project** → **Next**.
3. Als Root-Verzeichnis den **Wegga-Ordner** auswählen (der mit der
   `config.xml` darin), Profil *wearable*, Version *5.5* → **Finish**.
4. Das Projekt „WeggaWecker" erscheint links im Project Explorer.

---

## Teil 6: App auf die Uhr installieren

1. Im Device Manager prüfen, dass die Uhr noch verbunden ist.
2. Rechtsklick auf das Projekt → **Run As → 1 Tizen Web Application**.
3. Tizen Studio baut die App, signiert sie mit deinem Zertifikat und
   installiert sie – nach ein paar Sekunden **startet die App auf der Uhr**. 🎉
4. Die App findest du ab jetzt in der App-Liste der Uhr als **„Wegga Wecker"**.

---

## Teil 7: Erster Start & Test

1. App öffnen, Weckdauer einstellen (Lünette drehen oder +/−).
2. **Aktivieren** drücken → die Uhr fragt nach der Berechtigung für
   **Gesundheitsdaten/Sensoren** → **Zulassen**.
3. Zum Testen: Weckdauer auf 15 Min stellen, Uhr anziehen, still halten –
   die Schlaferkennung braucht typischerweise 15–30 Minuten Ruhe, ehe sie
   „eingeschlafen" meldet. (Der echte Test ist also die erste Nacht. 😉)
4. In der Nacht: App aktivieren, mit der **Zurück-Taste minimieren**
   (nicht wegwischen!), Uhr anlassen.

---

## Häufige Probleme

| Problem | Lösung |
|---|---|
| „Certificate error" / Installation verweigert | Zertifikat neu erstellen, **während die Uhr verbunden ist** (DUID fehlt sonst im Distributor-Zertifikat) |
| Uhr taucht im Remote Device Manager nicht auf | Gleiches WLAN? Debugging an? Uhr neu starten, IP neu prüfen (kann sich ändern!) |
| Verbindung bricht ständig ab | WLAN auf „Immer an", Bluetooth zum Handy testweise trennen, Uhr auf das Ladepad legen |
| App verschwindet nachts / weckt nicht | App nicht aus der App-Übersicht wegwischen; der Systemalarm klingelt trotzdem, aber die Schlaferkennung endet dann |
| „Permission denied" beim Aktivieren | Einstellungen → Apps → Wegga Wecker → Berechtigungen → Sensoren zulassen |

## Alternative: Installation per Kommandozeile

Wenn du lieber das Terminal nutzt (Tizen-CLI liegt in
`tizen-studio/tools/ide/bin`):

```bash
tizen build-web -- .
tizen package -t wgt -s <NameDeinesZertifikatprofils> -- .buildResult
tizen install -n .buildResult/WeggaWecker.wgt -t <Gerätename-aus-sdb-devices>
```

Den Gerätenamen zeigt `sdb devices` an (sdb liegt in
`tizen-studio/tools`), verbinden geht mit `sdb connect <IP>:26101`.
