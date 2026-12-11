/* ==========================================================================
   Varmuuskopio: kaikki tiedot yhteen JSON-tiedostoon ja takaisin.
   Tiedosto: { app: 'vuosikalenteri', version: 1, exported, data: { entries, goals, typeColors } }
   Ennen palautusta nykyiset tiedot talletetaan, jotta palautuksen voi kumota.
   ========================================================================== */
(function (global) {
  'use strict';

  var KEYS = { entries: 'vk.entries.v1', goals: 'vk.goals.v1', typeColors: 'vk.typeColors.v1' };
  var LAST = 'vk.lastBackup';
  var UNDO = 'vk.beforeRestore';
  var REMIND_DAYS = 30;

  function read(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key));
      return v === null || v === undefined ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }

  function snapshot() {
    return {
      entries: read(KEYS.entries, []),
      goals: read(KEYS.goals, []),
      typeColors: read(KEYS.typeColors, {})
    };
  }

  function apply(data) {
    localStorage.setItem(KEYS.entries, JSON.stringify(data.entries || []));
    localStorage.setItem(KEYS.goals, JSON.stringify(data.goals || []));
    localStorage.setItem(KEYS.typeColors, JSON.stringify(data.typeColors || {}));
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function fmtDate(iso) {
    var d = new Date(iso);
    return d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear();
  }

  function counts(data) {
    var e = (data.entries || []).length, g = (data.goals || []).length;
    return (e === 1 ? '1 merkintä' : e + ' merkintää') + ' · ' + (g === 1 ? '1 tavoite' : g + ' tavoitetta');
  }

  function hasData() {
    var s = snapshot();
    return s.entries.length > 0 || s.goals.length > 0;
  }

  // Muistutus: tietoja on, mutta varmuuskopiota ei ole tai se on yli 30 päivää vanha
  function needsBackup() {
    if (!hasData()) return false;
    var last = localStorage.getItem(LAST);
    if (!last) return true;
    return (Date.now() - new Date(last).getTime()) / 86400000 > REMIND_DAYS;
  }

  function build() {
    return {
      app: 'vuosikalenteri',
      version: 1,
      exported: new Date().toISOString(),
      data: snapshot()
    };
  }

  // Puhelimessa jakovalikko (Tallenna tiedostoihin / iCloud Drive), muualla tavallinen lataus
  function exportFile() {
    var payload = build();
    var name = 'vuosikalenteri-' + todayKey() + '.json';
    var json = JSON.stringify(payload, null, 1);
    var coarse = global.matchMedia && global.matchMedia('(pointer: coarse)').matches;

    if (coarse && global.File && navigator.canShare) {
      var file = new File([json], name, { type: 'application/json' });
      if (navigator.canShare({ files: [file] })) {
        return navigator.share({ files: [file], title: 'Vuosikalenterin varmuuskopio' })
          .then(function () { markDone(payload.exported); return true; })
          .catch(function (err) {
            if (err && err.name === 'AbortError') return false;
            download(json, name);
            markDone(payload.exported);
            return true;
          });
      }
    }
    download(json, name);
    markDone(payload.exported);
    return Promise.resolve(true);
  }

  function download(json, name) {
    var url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  function markDone(iso) { localStorage.setItem(LAST, iso); }

  // Lukee ja tarkistaa tiedoston; palauttaa { payload } tai { error }
  function parseFile(file) {
    return file.text().then(function (text) {
      var p;
      try { p = JSON.parse(text); } catch (e) { return { error: 'Tiedosto ei ole kelvollinen varmuuskopio.' }; }
      if (!p || p.app !== 'vuosikalenteri' || !p.data) {
        return { error: 'Tiedosto ei ole Vuosikalenterin varmuuskopio.' };
      }
      if (p.version > 1) return { error: 'Varmuuskopio on uudemmasta sovellusversiosta. Päivitä sovellus ensin.' };
      var d = p.data;
      if (!Array.isArray(d.entries || []) || !Array.isArray(d.goals || []) ||
          typeof (d.typeColors || {}) !== 'object') {
        return { error: 'Varmuuskopion sisältö on viallinen.' };
      }
      return { payload: p };
    });
  }

  function restore(payload) {
    localStorage.setItem(UNDO, JSON.stringify({ saved: new Date().toISOString(), data: snapshot() }));
    apply(payload.data);
  }

  function undoInfo() { return read(UNDO, null); }

  function undo() {
    var u = undoInfo();
    if (!u) return false;
    apply(u.data);
    localStorage.removeItem(UNDO);
    return true;
  }

  global.Backup = {
    snapshot: snapshot,
    counts: counts,
    fmtDate: fmtDate,
    lastBackup: function () { return localStorage.getItem(LAST); },
    needsBackup: needsBackup,
    exportFile: exportFile,
    parseFile: parseFile,
    restore: restore,
    undoInfo: undoInfo,
    undo: undo
  };
})(window);

/* ---------- Tiedot-ikkuna ---------- */
(function (global) {
  'use strict';

  var Backup = global.Backup;
  var backdrop = document.getElementById('dataBackdrop');
  var sheet = document.getElementById('dataSheet');
  var statusEl = document.getElementById('dataStatus');
  var undoEl = document.getElementById('dataUndo');
  var msg = document.getElementById('dataMsg');
  var fileInput = document.getElementById('importFile');
  var menuBtn = document.getElementById('menuBtn');
  var dot = menuBtn.querySelector('.menu-dot');

  function refreshDot() { dot.hidden = !Backup.needsBackup(); }

  function refresh() {
    var last = Backup.lastBackup();
    statusEl.innerHTML = '<span>' + Backup.counts(Backup.snapshot()) + '</span><span class="' +
      (Backup.needsBackup() ? 'is-warn' : '') + '">' +
      (last ? 'Viimeisin varmuuskopio ' + Backup.fmtDate(last) : 'Ei vielä varmuuskopiota') + '</span>';
    var u = Backup.undoInfo();
    undoEl.hidden = !u;
    if (u) {
      undoEl.innerHTML = 'Tiedot palautettiin varmuuskopiosta. Aiemmat tiedot (' + Backup.counts(u.data) +
        ') on tallessa. <button type="button" class="text-btn small" data-action="undo">Kumoa palautus</button>';
    }
    refreshDot();
  }

  function setMsg(text, isError) {
    msg.textContent = text || '';
    msg.classList.toggle('is-error', !!isError);
  }

  function open() {
    setMsg('');
    refresh();
    backdrop.hidden = false;
  }

  function close() {
    backdrop.hidden = true;
    if (document.activeElement) document.activeElement.blur();
  }

  menuBtn.addEventListener('click', open);

  sheet.addEventListener('click', function (e) {
    var a = e.target.closest('[data-action]');
    if (!a) return;
    var action = a.dataset.action;
    if (action === 'close') close();
    if (action === 'export') {
      Backup.exportFile().then(function (ok) {
        if (ok) { setMsg('Varmuuskopio tallennettu.'); refresh(); }
      });
    }
    if (action === 'import') { fileInput.value = ''; fileInput.click(); }
    if (action === 'undo') {
      if (!global.confirm('Kumotaanko palautus? Varmuuskopiosta palautetut tiedot korvataan aiemmilla.')) return;
      Backup.undo();
      location.reload();
    }
  });

  fileInput.addEventListener('change', function () {
    var file = fileInput.files && fileInput.files[0];
    if (!file) return;
    Backup.parseFile(file).then(function (r) {
      if (r.error) { setMsg(r.error, true); return; }
      var p = r.payload;
      var text = 'Palautetaanko varmuuskopio ' + Backup.fmtDate(p.exported) + ' (' + Backup.counts(p.data) + ')?\n\n' +
        'Nykyiset tiedot (' + Backup.counts(Backup.snapshot()) + ') korvataan. Palautuksen voi kumota tästä ikkunasta.';
      if (!global.confirm(text)) return;
      Backup.restore(p);
      location.reload();
    }).catch(function () { setMsg('Tiedostoa ei voitu lukea.', true); });
  });

  backdrop.addEventListener('pointerdown', function (e) { if (e.target === backdrop) close(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !backdrop.hidden) close();
  });

  // Muistutuspiste päivittyy, kun tiedot muuttuvat (tallennus tapahtuu localStorageen)
  document.addEventListener('click', function () { setTimeout(refreshDot, 0); }, true);
  refreshDot();

  Backup.isOpen = function () { return !backdrop.hidden; };
})(window);
