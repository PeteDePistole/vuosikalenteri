/* ==========================================================================
   Sovelluksen tila ja tapahtumat.
   ========================================================================== */
(function () {
  'use strict';

  var FD = window.FinnishDays;
  var Cal = window.YearCalendar;
  var Palette = window.Palette;
  var Store = window.EntryStore;
  var Editor = window.Editor;

  var TYPE_LABELS = {
    holiday: 'Pyhäpäivä',
    flag: 'Liputuspäivä',
    theme: 'Teemapäivä'
  };

  var Month = window.MonthCalendar;
  var Goals = window.GoalsView;

  var view = document.getElementById('calendarView');
  var grid = document.getElementById('yearGrid');
  var monthHost = document.getElementById('monthView');
  var backBtn = document.getElementById('backToYear');
  var yearTitle = document.getElementById('yearTitle');
  var popover = document.getElementById('dayPopover');
  var progress = document.getElementById('yearProgress');
  var goalsHost = document.getElementById('goalsView');
  var legend = document.querySelector('.legend');

  var today = startOfDay(new Date());
  var savedYear = parseInt(localStorage.getItem('vk.year'), 10);
  var state = {
    year: savedYear >= 1900 && savedYear <= 2200 ? savedYear : today.getFullYear(),
    month: null, // null = vuosinäkymä, 0–11 = kuukausinäkymä
    tab: localStorage.getItem('vk.tab') === 'goals' ? 'goals' : 'calendar',
    special: {},
    byDay: {},
    selected: null
  };

  // Esikatselu: ?demo näyttää esimerkkimerkinnät värien arviointia varten
  var DEMO = new URLSearchParams(location.search).has('demo');

  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }

  function parseKey(key) {
    var p = key.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }

  function demoEntries(y) {
    function k(m, d) { return FD.dateKey(new Date(y, m - 1, d)); }
    var list = [
      { title: 'Hiihtoloma', type: 'loma', shade: 'perus', start: k(2, 22), end: k(2, 28) },
      { title: 'Lissabon', type: 'matka', shade: 'perus', start: k(4, 14), end: k(4, 18) },
      { title: 'Vanhempainvapaa', type: 'vanhempainvapaa', shade: 'vaalea', start: k(5, 3), end: k(6, 11) },
      { title: 'Kesäloma', type: 'loma', shade: 'perus', start: k(7, 5), end: k(7, 30) },
      { title: 'Häät', type: 'juhla', shade: 'perus', start: k(8, 15), end: k(8, 15) },
      { title: 'Tukholma', type: 'tyo', shade: 'perus', start: k(10, 6), end: k(10, 8) },
      { title: 'Syyslomamatka', type: 'matka', shade: 'syva', start: k(10, 19), end: k(10, 23) },
      { title: 'Remontti', type: 'muu', shade: 'perus', start: k(11, 2), end: k(11, 13) },
      { title: 'Joululoma', type: 'loma', shade: 'vaalea', start: k(12, 21), end: k(12, 31) },
      { title: 'Treeni', type: 'treeni', shade: 'perus', start: k(7, 14), end: k(7, 14) }
    ];
    // Treenit tiistaisin ja torstaisin maalis- ja syyskuussa
    [2, 8].forEach(function (m) {
      for (var d = 1; d <= 31; d++) {
        var date = new Date(y, m, d);
        if (date.getMonth() !== m) break;
        if (date.getDay() === 2 || date.getDay() === 4) {
          list.push({ title: 'Treeni', type: 'treeni', shade: 'perus', start: FD.dateKey(date), end: FD.dateKey(date) });
        }
      }
    });
    return list;
  }

  // ---------- Piirto ----------

  function render() {
    closePopover();
    var entries = Store.all();
    if (DEMO) entries = entries.concat(demoEntries(state.year));
    var inMonth = state.month !== null;
    var inGoals = state.tab === 'goals';

    if (inMonth) {
      state.special = FD.getSpecialDays(state.year);
      state.byDay = Cal.indexEntries(entries, state.year);
      Month.render(monthHost, state.year, state.month, today, state.special, state.byDay);
      yearTitle.textContent = inGoals ? state.year : Month.monthName(state.month) + ' ' + state.year;
    } else {
      var result = Cal.render(grid, state.year, today, entries);
      state.special = result.special;
      state.byDay = result.byDay;
      yearTitle.textContent = state.year;
    }
    grid.hidden = inMonth;
    monthHost.hidden = !inMonth;
    backBtn.hidden = !inMonth || inGoals;
    yearTitle.classList.toggle('is-month', inMonth && !inGoals);
    view.hidden = inGoals;
    goalsHost.hidden = !inGoals;
    legend.style.visibility = inGoals ? 'hidden' : '';
    document.querySelectorAll('.tab').forEach(function (t) {
      var active = t.dataset.view === state.tab;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
    Goals.render();
    document.getElementById('prevYear').setAttribute('aria-label', inMonth && !inGoals ? 'Edellinen kuukausi' : 'Edellinen vuosi');
    document.getElementById('nextYear').setAttribute('aria-label', inMonth && !inGoals ? 'Seuraava kuukausi' : 'Seuraava vuosi');
    localStorage.setItem('vk.year', String(state.year));
    updateProgress();
  }

  function openMonth(m) {
    state.month = m;
    render();
  }

  function closeMonth() {
    state.month = null;
    render();
  }

  // Edellinen/seuraava: vuosinäkymässä vuosi, kuukausinäkymässä kuukausi
  function step(dir) {
    if (state.month === null || state.tab === 'goals') { setYear(state.year + dir); return; }
    var m = state.month + dir;
    state.year += Math.floor(m / 12);
    state.month = ((m % 12) + 12) % 12;
    render();
  }

  function updateProgress() {
    var bar = progress.firstElementChild;
    if (state.year !== today.getFullYear()) {
      progress.classList.add('is-hidden');
      return;
    }
    var start = new Date(state.year, 0, 1);
    var end = new Date(state.year + 1, 0, 1);
    var share = (today - start) / (end - start);
    progress.classList.remove('is-hidden');
    requestAnimationFrame(function () { bar.style.width = (share * 100).toFixed(1) + '%'; });
  }

  function setYear(y) {
    state.year = y;
    render();
  }

  // ---------- Päivän tiedot ----------

  function openPopover(cell) {
    closePopover();
    var date = parseKey(cell.dataset.date);
    var items = state.special[cell.dataset.date] || [];
    var entries = state.byDay[cell.dataset.date] || [];

    var html = '<h2>' + Cal.describeDate(date) + '</h2>' +
      '<div class="meta">Viikko ' + FD.isoWeek(date) + daysFromToday(date) + '</div>';

    if (items.length || entries.length) {
      html += '<ul>' + entries.map(function (e) {
        var inner = '<span class="mark" style="background:' + Cal.entryColor(e) + '"></span><div>' +
          escapeHtml(e.title) + '<small>' + escapeHtml(Palette.getType(e.type).name) + ' · ' +
          Cal.describeRange(e) + (e.note ? ' · ' + escapeHtml(e.note) : '') + '</small></div>';
        // Esimerkkimerkinnöillä ei ole tunnistetta, joten niitä ei voi muokata
        return e.id
          ? '<li><button class="entry-item" data-entry-id="' + e.id + '">' + inner +
            '<span class="chev">&#8250;</span></button></li>'
          : '<li>' + inner + '</li>';
      }).join('') + items.map(function (it) {
        return '<li><span class="mark mark-' + it.type + '"></span><div>' + escapeHtml(it.name) +
          '<small>' + escapeHtml(it.note || TYPE_LABELS[it.type]) + '</small></div></li>';
      }).join('') + '</ul>';
    } else {
      html += '<div class="empty-note">Ei merkintöjä</div>';
    }

    html += '<div class="popover-actions"><button class="add-btn" data-add="' + cell.dataset.date +
      '">+ Lisää merkintä</button>';
    if (!Store.all().length) html += '<div class="hint">Vinkki: vedä sormella päivien yli lisätäksesi jakson</div>';
    html += '</div>';

    popover.innerHTML = html;
    popover.hidden = false;
    cell.classList.add('is-selected');
    state.selected = cell;
    positionPopover(cell);
  }

  function daysFromToday(date) {
    var diff = Math.round((date - today) / 86400000);
    if (diff === 0) return ' · tänään';
    if (diff === 1) return ' · huomenna';
    if (diff === -1) return ' · eilen';
    return diff > 0 ? ' · ' + diff + ' päivän päästä' : ' · ' + (-diff) + ' päivää sitten';
  }

  function positionPopover(cell) {
    var r = cell.getBoundingClientRect();
    var p = popover.getBoundingClientRect();
    var vw = window.innerWidth, vh = window.innerHeight, margin = 10;

    var left = r.left + r.width / 2 - p.width / 2;
    left = Math.max(margin, Math.min(left, vw - p.width - margin));

    var top = r.bottom + 8;
    if (top + p.height > vh - margin) top = r.top - p.height - 8;
    top = Math.max(margin, top);

    popover.style.left = left + 'px';
    popover.style.top = top + 'px';
  }

  function closePopover() {
    popover.hidden = true;
    if (state.selected) state.selected.classList.remove('is-selected');
    state.selected = null;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // ---------- Tapahtumat ----------

  document.getElementById('prevYear').addEventListener('click', function () { step(-1); });
  document.getElementById('nextYear').addEventListener('click', function () { step(1); });
  backBtn.addEventListener('click', closeMonth);

  document.getElementById('todayBtn').addEventListener('click', function () {
    var needsMonth = state.tab === 'calendar' && state.month !== null && state.month !== today.getMonth();
    if (state.year !== today.getFullYear() || needsMonth) {
      state.year = today.getFullYear();
      if (state.month !== null && state.tab === 'calendar') state.month = today.getMonth();
      render();
    }
    var cell = view.querySelector('.today[data-date]');
    if (cell) {
      cell.classList.remove('flash');
      void cell.offsetWidth; // käynnistää animaation uudelleen
      cell.classList.add('flash');
    }
  });

  view.addEventListener('click', function (e) {
    if (drag.suppressClick) { drag.suppressClick = false; return; }
    var label = e.target.closest('.month-label');
    if (label) { openMonth(+label.dataset.month); return; }
    var item = e.target.closest('[data-entry-id]');
    if (item) {
      var entry = Store.get(item.dataset.entryId);
      if (entry) openEditor(entry);
      return;
    }
    var cell = e.target.closest('[data-date]');
    if (!cell) return;
    if (state.selected === cell) closePopover();
    else openPopover(cell);
  });

  // ---------- Merkintöjen lisäys ja muokkaus ----------

  function openEditor(entry) {
    closePopover();
    Editor.open(entry, {
      onSave: function (e) {
        var saved = Store.save(e);
        var s = parseKey(saved.start);
        if (s.getFullYear() !== state.year && parseKey(saved.end).getFullYear() !== state.year) {
          state.year = s.getFullYear();
          if (state.month !== null) state.month = s.getMonth();
        }
        render();
      },
      onDelete: function (id) {
        Store.remove(id);
        render();
      }
    });
  }

  popover.addEventListener('click', function (e) {
    var add = e.target.closest('[data-add]');
    if (add) { openEditor({ start: add.dataset.add, end: add.dataset.add }); return; }
    var item = e.target.closest('[data-entry-id]');
    if (item) {
      var entry = Store.get(item.dataset.entryId);
      if (entry) openEditor(entry);
    }
  });

  // ---------- Jakson valinta vetämällä ----------

  var drag = { startKey: null, endKey: null, active: false, pointerId: null, suppressClick: false };

  function cellAt(x, y) {
    var node = document.elementFromPoint(x, y);
    var cell = node && node.closest ? node.closest('[data-date]') : null;
    return cell && view.contains(cell) ? cell : null;
  }

  function paintRange() {
    var a = drag.startKey, b = drag.endKey;
    if (a > b) { var t = a; a = b; b = t; }
    view.querySelectorAll('[data-date]').forEach(function (c) {
      var k = c.dataset.date;
      c.classList.toggle('in-range', drag.active && k >= a && k <= b);
    });
  }

  function clearRange() {
    view.querySelectorAll('.in-range').forEach(function (c) { c.classList.remove('in-range'); });
  }

  view.addEventListener('pointerdown', function (e) {
    var cell = e.target.closest('[data-date]');
    if (!cell || e.button > 0) return;
    drag.startKey = drag.endKey = cell.dataset.date;
    drag.active = false;
    drag.pointerId = e.pointerId;
  });

  view.addEventListener('pointermove', function (e) {
    if (drag.pointerId !== e.pointerId || !drag.startKey) return;
    var cell = cellAt(e.clientX, e.clientY);
    if (!cell) return;
    var key = cell.dataset.date;
    if (!drag.active && key === drag.startKey) return;
    if (!drag.active) {
      drag.active = true;
      closePopover();
      try { view.setPointerCapture(e.pointerId); } catch (err) { /* ei tuettu */ }
    }
    if (key !== drag.endKey || !view.querySelector('.in-range')) {
      drag.endKey = key;
      paintRange();
    }
  });

  function endDrag(e) {
    if (drag.pointerId !== e.pointerId) return;
    var wasActive = drag.active;
    var a = drag.startKey, b = drag.endKey;
    drag.startKey = null;
    drag.active = false;
    drag.pointerId = null;
    if (!wasActive) return;
    drag.suppressClick = true;
    setTimeout(function () { drag.suppressClick = false; }, 400);
    if (e.type === 'pointercancel') { clearRange(); return; }
    if (a > b) { var t = a; a = b; b = t; }
    openEditor({ start: a, end: b });
    clearRange();
  }

  view.addEventListener('pointerup', endDrag);
  view.addEventListener('pointercancel', endDrag);

  document.addEventListener('pointerdown', function (e) {
    if (popover.hidden) return;
    if (popover.contains(e.target) || e.target.closest('[data-date]')) return;
    closePopover();
  });

  document.addEventListener('keydown', function (e) {
    if (Editor.isOpen() || Goals.isOpen() || window.Backup.isOpen() || window.IcsImport.isOpen()) return;
    if (e.key === 'Escape') {
      if (!popover.hidden) closePopover();
      else if (state.month !== null && state.tab === 'calendar') closeMonth();
    }
    if (e.target.closest && e.target.closest('input, textarea')) return;
    if (e.key === 'ArrowLeft' && e.altKey) step(-1);
    if (e.key === 'ArrowRight' && e.altKey) step(1);
  });

  window.addEventListener('resize', function () {
    if (state.selected) positionPopover(state.selected);
  });

  // Välilehdet
  document.querySelectorAll('.tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      if (state.tab === tab.dataset.view) return;
      state.tab = tab.dataset.view;
      localStorage.setItem('vk.tab', state.tab);
      render();
    });
  });

  // Päivä vaihtuu, kun sovellus on auki keskiyön yli tai palaa taustalta
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    var now = startOfDay(new Date());
    if (now.getTime() !== today.getTime()) { today = now; render(); }
  });

  // Tyypin värin vaihto päivittää kalenterin heti taustalla
  Palette.onChange(function () { render(); });

  // Tiedot muuttuivat muualla (esim. .ics-tuonti): näytä haluttu vuosi kalenterissa
  window.addEventListener('vk:data', function (e) {
    var d = e.detail || {};
    if (d.year) { state.year = d.year; state.month = null; }
    if (d.tab) { state.tab = d.tab; localStorage.setItem('vk.tab', d.tab); }
    render();
  });

  Goals.setup(goalsHost, function () {
    return { year: state.year, todayKey: FD.dateKey(today) };
  });

  render();

  // Offline-tuki
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(function () { /* ei kriittinen */ });
  }
})();
