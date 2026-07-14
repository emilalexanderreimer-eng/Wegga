/*
 * Wegga Wecker – dynamischer Wecker für die Samsung Galaxy Watch 3 (Tizen).
 *
 * Ablauf:
 *   1. Nutzer stellt ein, wie lange nach dem Einschlafen geweckt werden soll.
 *   2. "Aktivieren" startet den Tizen-Schlafmonitor (SLEEP_MONITOR).
 *   3. Sobald der Sensor "ASLEEP" meldet, wird ein Systemalarm auf
 *      Einschlafzeit + eingestellte Dauer gesetzt (weckt das Gerät zuverlässig,
 *      auch wenn die App zwischenzeitlich beendet wurde).
 *   4. Wacht der Nutzer innerhalb der Karenzzeit wieder auf, wird der Alarm
 *      verworfen und weiter beobachtet (Schutz vor Fehlerkennung).
 *   5. Beim Auslösen startet das System die App mit action=ring neu:
 *      Vibration + Ton, bis "Stopp" gedrückt wird.
 */
(function () {
    'use strict';

    var HEALTH_PRIVILEGE = 'http://tizen.org/privilege/healthinfo';

    var STEP_MIN = 15;          // Schrittweite beim Einstellen (Minuten)
    var MIN_DURATION = 15;      // minimale Weckdauer (Minuten)
    var MAX_DURATION = 12 * 60; // maximale Weckdauer (Minuten)
    var DEFAULT_DURATION = 8 * 60;

    // Karenzzeit: Wacht der Nutzer so kurz nach der Erkennung wieder auf,
    // war es vermutlich noch kein "richtiges" Einschlafen -> Alarm verwerfen.
    var CONFIRM_GRACE_MS = 10 * 60 * 1000;

    // ---------------------------------------------------------------------
    // Zustand (übersteht App-Neustarts via localStorage)
    // ---------------------------------------------------------------------

    var app = {
        state: 'idle',        // idle | monitoring | scheduled | ringing
        durationMin: DEFAULT_DURATION,
        monitoringSince: 0,   // Zeitstempel (ms)
        sleepOnset: 0,        // erkannte Einschlafzeit (ms)
        alarmTime: 0          // geplante Weckzeit (ms)
    };

    var monitorRunning = false;
    var ringTimer = null;
    var audioCtx = null;

    function saveState() {
        try {
            localStorage.setItem('weggaState', JSON.stringify(app));
        } catch (e) { /* Speicher voll o.ä. – App bleibt trotzdem nutzbar */ }
    }

    function loadState() {
        try {
            var raw = localStorage.getItem('weggaState');
            if (!raw) { return; }
            var saved = JSON.parse(raw);
            if (saved && typeof saved === 'object') {
                app.state = saved.state || 'idle';
                app.durationMin = clampDuration(saved.durationMin);
                app.monitoringSince = saved.monitoringSince || 0;
                app.sleepOnset = saved.sleepOnset || 0;
                app.alarmTime = saved.alarmTime || 0;
            }
        } catch (e) { /* defekte Daten ignorieren, mit Defaults starten */ }
    }

    function clampDuration(min) {
        var v = parseInt(min, 10);
        if (isNaN(v)) { return DEFAULT_DURATION; }
        return Math.max(MIN_DURATION, Math.min(MAX_DURATION, v));
    }

    // ---------------------------------------------------------------------
    // Anzeige-Helfer
    // ---------------------------------------------------------------------

    function $(id) { return document.getElementById(id); }

    function formatDuration(min) {
        var h = Math.floor(min / 60);
        var m = min % 60;
        return h + ' Std ' + m + ' Min';
    }

    function formatClock(ts) {
        var d = new Date(ts);
        var h = d.getHours();
        var m = d.getMinutes();
        return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
    }

    function showScreen(name) {
        ['home', 'monitoring', 'scheduled', 'ringing'].forEach(function (s) {
            $('screen-' + s).classList.toggle('hidden', s !== name);
        });
    }

    function render() {
        if (app.state === 'monitoring') {
            $('monitoring-since').textContent =
                'Aktiv seit ' + formatClock(app.monitoringSince) +
                ' · Wecken ' + formatDuration(app.durationMin) + ' danach';
            showScreen('monitoring');
        } else if (app.state === 'scheduled') {
            $('sleep-onset-text').textContent = formatClock(app.sleepOnset);
            $('alarm-time-text').textContent = formatClock(app.alarmTime);
            showScreen('scheduled');
        } else if (app.state === 'ringing') {
            $('ringing-info').textContent = app.sleepOnset
                ? 'Eingeschlafen um ' + formatClock(app.sleepOnset) +
                  ' · ' + formatDuration(app.durationMin) + ' geschlafen'
                : '';
            showScreen('ringing');
        } else {
            $('duration-text').textContent = formatDuration(app.durationMin);
            showScreen('home');
        }
    }

    // ---------------------------------------------------------------------
    // Schlafmonitor
    // ---------------------------------------------------------------------

    function requestHealthPermission(onGranted) {
        // Ab Tizen 4.0 muss der Nutzer der Gesundheitsdaten-Nutzung zustimmen.
        if (typeof tizen === 'undefined' || !tizen.ppm) {
            onGranted();
            return;
        }
        try {
            tizen.ppm.checkPermission(HEALTH_PRIVILEGE) === 'PPM_ALLOW'
                ? onGranted()
                : tizen.ppm.requestPermission(HEALTH_PRIVILEGE, function (result) {
                    if (result === 'PPM_ALLOW_FOREVER' || result === 'PPM_ALLOW_ONCE') {
                        onGranted();
                    } else {
                        alert('Ohne Zugriff auf den Schlafsensor kann die App dein Einschlafen nicht erkennen.');
                    }
                }, function (err) {
                    alert('Berechtigung fehlgeschlagen: ' + err.message);
                });
        } catch (e) {
            // checkPermission kann auf manchen Firmwares werfen -> direkt anfragen
            tizen.ppm.requestPermission(HEALTH_PRIVILEGE, function (result) {
                if (result.indexOf('ALLOW') !== -1) { onGranted(); }
            }, function () {});
        }
    }

    function startSleepMonitor() {
        if (monitorRunning || typeof tizen === 'undefined') { return; }
        try {
            tizen.humanactivitymonitor.start('SLEEP_MONITOR', onSleepData, function (err) {
                alert('Schlafmonitor-Fehler: ' + err.message);
            });
            monitorRunning = true;
        } catch (e) {
            alert('Schlafmonitor konnte nicht gestartet werden: ' + e.message);
        }
    }

    function stopSleepMonitor() {
        if (!monitorRunning) { return; }
        try { tizen.humanactivitymonitor.stop('SLEEP_MONITOR'); } catch (e) { /* egal */ }
        monitorRunning = false;
    }

    function onSleepData(data) {
        var now = Date.now();

        if (app.state === 'monitoring' && data.status === 'ASLEEP') {
            // Einschlafen erkannt -> Alarm sofort planen (Karenz siehe unten)
            app.sleepOnset = now;
            app.alarmTime = now + app.durationMin * 60 * 1000;
            scheduleSystemAlarm(app.alarmTime);
            app.state = 'scheduled';
            saveState();
            render();
            return;
        }

        if (app.state === 'scheduled') {
            if (data.status === 'AWAKE' && (now - app.sleepOnset) < CONFIRM_GRACE_MS) {
                // Zu früh wieder wach -> war wohl noch kein echter Schlaf.
                cancelSystemAlarms();
                app.sleepOnset = 0;
                app.alarmTime = 0;
                app.state = 'monitoring';
                saveState();
                render();
            } else if ((now - app.sleepOnset) >= CONFIRM_GRACE_MS) {
                // Schlaf bestätigt -> Sensor stoppen und Akku sparen.
                stopSleepMonitor();
            }
        }
    }

    // ---------------------------------------------------------------------
    // Systemalarm (weckt das Gerät zuverlässig auf)
    // ---------------------------------------------------------------------

    function scheduleSystemAlarm(atMs) {
        if (typeof tizen === 'undefined') { return; }
        cancelSystemAlarms();
        var delaySec = Math.max(1, Math.round((atMs - Date.now()) / 1000));
        var appId = tizen.application.getCurrentApplication().appInfo.id;
        var control = new tizen.ApplicationControl(
            'http://tizen.org/appcontrol/operation/default',
            null, null, null,
            [new tizen.ApplicationControlData('action', ['ring'])]
        );
        tizen.alarm.add(new tizen.AlarmRelative(delaySec), appId, control);
    }

    function cancelSystemAlarms() {
        if (typeof tizen === 'undefined') { return; }
        try { tizen.alarm.removeAll(); } catch (e) { /* keine Alarme vorhanden */ }
    }

    // ---------------------------------------------------------------------
    // Klingeln: Vibration + Ton + Display an
    // ---------------------------------------------------------------------

    function startRinging() {
        app.state = 'ringing';
        saveState();
        render();

        if (typeof tizen !== 'undefined' && tizen.power) {
            try {
                tizen.power.request('SCREEN', 'SCREEN_NORMAL');
                tizen.power.request('CPU', 'CPU_AWAKE');
            } catch (e) { /* Display-Wachhalten optional */ }
        }

        try {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) { audioCtx = null; }

        var beep = function () {
            if (navigator.vibrate) { navigator.vibrate([600, 200, 600]); }
            if (audioCtx) {
                var osc = audioCtx.createOscillator();
                var gain = audioCtx.createGain();
                osc.type = 'square';
                osc.frequency.value = 880;
                gain.gain.value = 0.4;
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.start();
                osc.stop(audioCtx.currentTime + 0.6);
            }
        };
        beep();
        ringTimer = setInterval(beep, 1600);
    }

    function stopRinging() {
        if (ringTimer) { clearInterval(ringTimer); ringTimer = null; }
        if (navigator.vibrate) { navigator.vibrate(0); }
        if (audioCtx) { try { audioCtx.close(); } catch (e) {} audioCtx = null; }
        if (typeof tizen !== 'undefined' && tizen.power) {
            try {
                tizen.power.release('SCREEN');
                tizen.power.release('CPU');
            } catch (e) { /* egal */ }
        }
    }

    // ---------------------------------------------------------------------
    // Aktionen
    // ---------------------------------------------------------------------

    function arm() {
        requestHealthPermission(function () {
            app.state = 'monitoring';
            app.monitoringSince = Date.now();
            app.sleepOnset = 0;
            app.alarmTime = 0;
            saveState();
            startSleepMonitor();
            render();
        });
    }

    function reset() {
        stopRinging();
        stopSleepMonitor();
        cancelSystemAlarms();
        app.state = 'idle';
        app.monitoringSince = 0;
        app.sleepOnset = 0;
        app.alarmTime = 0;
        saveState();
        render();
    }

    function changeDuration(deltaMin) {
        if (app.state !== 'idle') { return; }
        app.durationMin = clampDuration(app.durationMin + deltaMin);
        saveState();
        render();
    }

    // ---------------------------------------------------------------------
    // Start / Wiederherstellung
    // ---------------------------------------------------------------------

    function launchedForRinging() {
        if (typeof tizen === 'undefined') { return false; }
        try {
            var req = tizen.application.getCurrentApplication().getRequestedAppControl();
            if (req && req.appControl && req.appControl.data) {
                return req.appControl.data.some(function (d) {
                    return d.key === 'action' && d.value.indexOf('ring') !== -1;
                });
            }
        } catch (e) { /* kein AppControl -> normaler Start */ }
        return false;
    }

    function init() {
        loadState();

        if (launchedForRinging() ||
            (app.state === 'scheduled' && app.alarmTime && Date.now() >= app.alarmTime)) {
            stopSleepMonitor();
            startRinging();
        } else if (app.state === 'monitoring') {
            // App wurde neu geöffnet, Beobachtung läuft weiter
            startSleepMonitor();
            render();
        } else if (app.state === 'ringing') {
            // App wurde mitten im Klingeln beendet -> weiterklingeln
            startRinging();
        } else {
            render();
        }

        // Bedienelemente
        $('btn-plus').addEventListener('click', function () { changeDuration(STEP_MIN); });
        $('btn-minus').addEventListener('click', function () { changeDuration(-STEP_MIN); });
        $('btn-arm').addEventListener('click', arm);
        $('btn-cancel-monitoring').addEventListener('click', reset);
        $('btn-cancel-scheduled').addEventListener('click', reset);
        $('btn-stop').addEventListener('click', reset);

        // Drehbare Lünette: Weckdauer einstellen
        document.addEventListener('rotarydetent', function (ev) {
            var dir = ev.detail && ev.detail.direction;
            changeDuration(dir === 'CW' ? STEP_MIN : -STEP_MIN);
        });

        // Hardware-Zurück-Taste: beim Beobachten nur minimieren (Sensor läuft
        // im Hintergrund weiter), sonst App beenden.
        document.addEventListener('tizenhwkey', function (ev) {
            if (ev.keyName !== 'back' || typeof tizen === 'undefined') { return; }
            var cur = tizen.application.getCurrentApplication();
            if (app.state === 'monitoring' || app.state === 'scheduled') {
                try { cur.hide(); } catch (e) { /* hide ab Tizen 2.4 */ }
            } else if (app.state === 'ringing') {
                // Zurück-Taste stoppt den Alarm nicht versehentlich
            } else {
                cur.exit();
            }
        });
    }

    window.addEventListener('load', init);
}());
