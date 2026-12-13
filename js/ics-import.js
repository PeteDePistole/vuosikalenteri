/* ==========================================================================
   .ics-tuonti: tiedoston valinta Tiedot-ikkunasta, esikatselu ja tuonti.
   Tuodaan yksi vuosi kerrallaan; toistuvat tapahtumat puretaan päiville.
   Jo kalenterissa olevat tapahtumat ohitetaan. Viimeisimmän tuonnin voi kumota.
   ========================================================================== */
(function (global) {
  'use strict';

  var Ics = global.Ics;
  var Store = global.EntryStore;
  var Palette = global.Palette;

  var LAST = 'vk.lastImport';
  var PREVIEW = 5;
  var YEAR_SPAN = 10; // tuotavat vuodet: tämä vuosi ± 10

  var fileInput = document.getElementById('icsFile');
  var dataBackdrop = document.getElementById('dataBackdrop');
  var dataSheet = document.getElementById('dataSheet');
  var undoEl = document.getElementById('icsUndo');
  var menuBtn = document.getElementById('menuBtn');

  var GROUPS = [
    { id: 'paiva', label: 'Koko päivän ja monipäiväiset', on: true },
    { id: 'aika', label: 'Kellonaikaan sidotut', on: true },
    { id: 'toisto', label: 'Viikoittain tai päivittäin toistuvat', on: false }
  ];

  var st = null; // { fileName, events, year, type, groups: {id:bool} }

  /* ---------- Ikkuna ---------- */

  var backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  backdrop.id = 'icsBackdrop';
  backdrop.hidden = true;
  backdrop.innerHTML =
    '<div class="sheet" role="dialog" aria-labelledby="icsTitle">' +
      '<div class="sheet-head">' +
        '<button type="button" class="text-btn" data-action="cancel">Peruuta</button>' +
        '<h2 id="icsTitle">Tuo kalenteri</h2>' +
        '<button type="button" class="text-btn is-strong" data-action="import">Tuo</button>' +
      '</div>' +
      '<div class="sheet-body ics-body">' +
        '<div class="sheet-col">' +
          '<div class="data-status" id="icsFileInfo"></div>' +
          '<label class="field"><span class="field-label">Vuosi</span><select id="icsYear"></select></label>' +
          '<div class="field"><span class="field-label">Mitä tuodaan</span><div class="ics-groups" id="icsGroups"></div></div>' +
          '<div class="duration" id="icsMsg" role="status"></div>' +
        '</div>' +
        '<div class="sheet-col">' +
          '<div class="field"><span class="field-label">Merkintöjen tyyppi</span><div class="type-grid" id="icsTypes"></div></div>' +
          '<div class="field"><span class="field-label">Esikatselu</span><ul class="ics-preview" id="icsPreview"></ul></div>' +
        '</div>' +
      '</div>' +
    '</div>';
  document.body.appendChild(backdrop);

  var sheet = backdrop.firstElementChild;
  var fileInfo = sheet.querySelector('#icsFileInfo');
  var yearSel = sheet.querySelector('#icsYear');
  var groupsEl = sheet.querySelector('#icsGroups');
  var typesEl = sheet.querySelector('#icsTypes');
  var previewEl = sheet.querySelector('#icsPreview');
  var msgEl = sheet.querySelector('#icsMsg');
  var importBtn = sheet.querySelector('[data-action="import"]');

  Palette.TYPES.forEach(function (t) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'type-chip ics-type';
    b.dataset.type = t.id;
    b.innerHTML = '<span class="swatch"></span><span class="type-name">' + t.name + '</span>';
    typesEl.appendChild(b);
  });

  /* ---------- Apufunktiot ---------- */

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function short(k) { var p = k.split('-'); return (+p[2]) + '.' + (+p[1]) + '.'; }

  function range(s, e) { return s === e ? short(s) : short(s) + '–' + short(e); }

  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  function group(ev) {
    if (ev.rrule && (ev.rrule.freq === 'DAILY' || ev.rrule.freq === 'WEEKLY')) return 'toisto';
    return ev.allDay || ev.end > ev.start ? 'paiva' : 'aika';
  }

  function existingKeys() {
    var ics = {}, plain = {};
    Store.all().forEach(function (e) {
      if (e.ics) ics[e.ics] = true;
      plain[e.title + '|' + e.start + '|' + e.end] = true;
    });
    return { ics: ics, plain: plain };
  }

  // Valitun vuoden tuotavat kohteet
  function itemsFor(year) {
    var ex = existingKeys();
    var items = [];
    st.events.forEach(function (ev) {
      var g = group(ev);
      Ics.occurrences(ev, year).forEach(function (o) {
        var title = ev.title.slice(0, 60);
        var k = (ev.uid || ev.title) + '@' + o.start;
        items.push({
          title: title, note: ev.note, start: o.start, end: o.end, group: g, ics: k,
          dup: !!(ex.ics[k] || ex.plain[title + '|' + o.start + '|' + o.end])
        });
      });
    });
    items.sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : 0; });
    return items;
  }

  function candidateYears() {
    var now = new Date().getFullYear();
    var years = {};
    st.events.forEach(function (ev) {
      var y0 = +ev.start.slice(0, 4);
      if (!ev.rrule) {
        for (var y = y0; y <= +ev.end.slice(0, 4); y++) years[y] = true;
        return;
      }
      var until = ev.rrule.until ? +ev.rrule.until.slice(0, 4) : now + 1;
      for (var yy = Math.max(y0, now - YEAR_SPAN); yy <= Math.min(until, now + YEAR_SPAN); yy++) years[yy] = true;
    });
    return Object.keys(years).map(Number)
      .filter(function (y) { return y >= now - YEAR_SPAN && y <= now + YEAR_SPAN; })
      .sort(function (a, b) { return a - b; });
  }

  /* ---------- Piirto ---------- */

  function render() {
    var items = itemsFor(st.year);
    var counts = { paiva: 0, aika: 0, toisto: 0 }, dups = 0;
    items.forEach(function (it) { if (it.dup) dups++; else counts[it.group]++; });
    var chosen = items.filter(function (it) { return !it.dup && st.groups[it.group]; });
    st.chosen = chosen;

    groupsEl.innerHTML = GROUPS.map(function (g) {
      return '<label class="ics-opt' + (counts[g.id] ? '' : ' is-empty') + '">' +
        '<input type="checkbox" data-group="' + g.id + '"' + (st.groups[g.id] ? ' checked' : '') +
        (counts[g.id] ? '' : ' disabled') + '>' +
        '<span>' + g.label + '</span><span class="ics-count">' + counts[g.id] + '</span></label>';
    }).join('');

    typesEl.querySelectorAll('.ics-type').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.type === st.type);
      b.querySelector('.swatch').style.background = Palette.color(b.dataset.type, 'perus');
    });

    var html = chosen.slice(0, PREVIEW).map(function (it) {
      return '<li><span class="ics-date">' + range(it.start, it.end) + '</span><span class="ics-title">' + esc(it.title) + '</span></li>';
    }).join('');
    if (chosen.length > PREVIEW) html += '<li class="ics-more">+ ' + (chosen.length - PREVIEW) + ' muuta</li>';
    if (!chosen.length) html = '<li class="ics-more">Ei tuotavia tapahtumia valinnoilla.</li>';
    previewEl.innerHTML = html;

    msgEl.classList.remove('is-error');
    msgEl.textContent = !dups ? '' : dups === 1 ? '1 tapahtuma on jo kalenterissa, se ohitetaan.' :
      dups + ' tapahtumaa on jo kalenterissa, ne ohitetaan.';
    importBtn.textContent = chosen.length ? 'Tuo ' + chosen.length : 'Tuo';
    importBtn.disabled = !chosen.length;
  }

  function fillYears() {
    var years = candidateYears();
    var viewYear = parseInt(localStorage.getItem('vk.year'), 10) || new Date().getFullYear();
    var opts = years.map(function (y) {
      var all = itemsFor(y);
      var n = all.filter(function (it) { return !it.dup; }).length;
      return { y: y, n: n, all: all.length };
    });
    yearSel.innerHTML = opts.map(function (o) {
      return '<option value="' + o.y + '">' + o.y + ' · ' +
        (o.n || !o.all ? plural(o.n, 'tapahtuma', 'tapahtumaa') : 'kaikki jo kalenterissa') + '</option>';
    }).join('');
    var pick = null;
    opts.forEach(function (o) { if (o.y === viewYear && o.n) pick = o.y; });
    if (pick === null) opts.forEach(function (o) { if (pick === null && o.n && o.y >= viewYear) pick = o.y; });
    if (pick === null) opts.forEach(function (o) { if (o.n) pick = o.y; });
    if (pick === null && opts.length) pick = opts[opts.length - 1].y;
    st.year = pick;
    yearSel.value = String(pick);
    return opts.length > 0;
  }

  /* ---------- Avaus ja tuonti ---------- */

  function open(fileName, events) {
    st = { fileName: fileName, events: events, year: null, type: 'muu', groups: {} };
    GROUPS.forEach(function (g) { st.groups[g.id] = g.on; });
    var recurring = events.filter(function (e) { return e.rrule; }).length;
    fileInfo.innerHTML = '<span>' + esc(fileName) + '</span><span>' + plural(events.length, 'tapahtuma', 'tapahtumaa') +
      (recurring ? ' (' + recurring + ' toistuvaa)' : '') + '</span>';
    if (!fillYears()) {
      yearSel.innerHTML = '';
      previewEl.innerHTML = '<li class="ics-more">Tapahtumat ovat yli ' + YEAR_SPAN + ' vuoden päässä tästä vuodesta.</li>';
      importBtn.disabled = true;
    } else {
      render();
    }
    dataBackdrop.hidden = true;
    backdrop.hidden = false;
  }

  function close() {
    backdrop.hidden = true;
    st = null;
    if (document.activeElement) document.activeElement.blur();
  }

  function doImport() {
    if (!st || !st.chosen || !st.chosen.length) return;
    var list = st.chosen.map(function (it) {
      return { title: it.title, type: st.type, shade: 'perus', start: it.start, end: it.end, note: it.note, ics: it.ics };
    });
    var saved = Store.addMany(list);
    localStorage.setItem(LAST, JSON.stringify({
      at: new Date().toISOString(), file: st.fileName, year: st.year,
      ids: saved.map(function (e) { return e.id; })
    }));
    var year = st.year;
    close();
    global.dispatchEvent(new CustomEvent('vk:data', { detail: { year: year, tab: 'calendar' } }));
  }

  function lastImport() {
    try { return JSON.parse(localStorage.getItem(LAST)); } catch (e) { return null; }
  }

  function refreshUndo() {
    var li = lastImport();
    if (li) {
      var alive = {};
      Store.all().forEach(function (e) { alive[e.id] = true; });
      li.ids = li.ids.filter(function (id) { return alive[id]; });
      if (!li.ids.length) { localStorage.removeItem(LAST); li = null; }
    }
    undoEl.hidden = !li;
    if (li) {
      undoEl.innerHTML = 'Viimeisin tuonti: ' + plural(li.ids.length, 'merkintä', 'merkintää') + ' vuodelle ' + li.year +
        ' (' + esc(li.file) + '). <button type="button" class="text-btn small" data-action="ics-undo">Kumoa tuonti</button>';
    }
  }

  /* ---------- Tapahtumat ---------- */

  dataSheet.addEventListener('click', function (e) {
    var a = e.target.closest('[data-action]');
    if (!a) return;
    if (a.dataset.action === 'ics') { fileInput.value = ''; fileInput.click(); }
    if (a.dataset.action === 'ics-undo') {
      var li = lastImport();
      if (!li) return;
      if (!global.confirm('Poistetaanko viimeksi tuodut ' + plural(li.ids.length, 'merkintä', 'merkintää') + '?')) return;
      Store.removeMany(li.ids);
      localStorage.removeItem(LAST);
      global.dispatchEvent(new CustomEvent('vk:data', { detail: {} }));
      menuBtn.click(); // päivittää Tiedot-ikkunan luvut
      var m = document.getElementById('dataMsg');
      m.classList.remove('is-error');
      m.textContent = 'Tuonti kumottu.';
    }
  });

  menuBtn.addEventListener('click', refreshUndo);

  fileInput.addEventListener('change', function () {
    var file = fileInput.files && fileInput.files[0];
    if (!file) return;
    var m = document.getElementById('dataMsg');
    file.text().then(function (text) {
      var r = Ics.parse(text);
      if (r.error) { m.textContent = r.error; m.classList.add('is-error'); return; }
      open(file.name, r.events);
    }).catch(function () { m.textContent = 'Tiedostoa ei voitu lukea.'; m.classList.add('is-error'); });
  });

  yearSel.addEventListener('change', function () { st.year = +yearSel.value; render(); });

  groupsEl.addEventListener('change', function (e) {
    var g = e.target.dataset.group;
    if (g) { st.groups[g] = e.target.checked; render(); }
  });

  typesEl.addEventListener('click', function (e) {
    var b = e.target.closest('.ics-type');
    if (b) { st.type = b.dataset.type; render(); }
  });

  sheet.addEventListener('click', function (e) {
    var a = e.target.closest('[data-action]');
    if (!a) return;
    if (a.dataset.action === 'cancel') close();
    if (a.dataset.action === 'import') doImport();
  });

  backdrop.addEventListener('pointerdown', function (e) { if (e.target === backdrop) close(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !backdrop.hidden) close();
  });

  global.IcsImport = {
    isOpen: function () { return !backdrop.hidden; },
    open: open
  };
})(window);
