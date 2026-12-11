/* ==========================================================================
   Sovelluksen tila ja tapahtumat.
   ========================================================================== */
(function () {
  'use strict';

  var FD = window.FinnishDays;
  var Cal = window.YearCalendar;

  var TYPE_LABELS = {
    holiday: 'Pyhäpäivä',
    eve: 'Aatto, yleensä vapaapäivä',
    flag: 'Liputuspäivä',
    theme: 'Teemapäivä'
  };

  var grid = document.getElementById('yearGrid');
  var yearTitle = document.getElementById('yearTitle');
  var popover = document.getElementById('dayPopover');
  var progress = document.getElementById('yearProgress');

  var today = startOfDay(new Date());
  var savedYear = parseInt(localStorage.getItem('vk.year'), 10);
  var state = {
    year: savedYear >= 1900 && savedYear <= 2200 ? savedYear : today.getFullYear(),
    special: {},
    selected: null
  };

  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }

  function parseKey(key) {
    var p = key.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }

  // ---------- Piirto ----------

  function render() {
    closePopover();
    yearTitle.textContent = state.year;
    state.special = Cal.render(grid, state.year, today);
    localStorage.setItem('vk.year', String(state.year));
    updateProgress();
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

    var html = '<h2>' + Cal.describeDate(date) + '</h2>' +
      '<div class="meta">Viikko ' + FD.isoWeek(date) + daysFromToday(date) + '</div>';

    if (items.length) {
      html += '<ul>' + items.map(function (it) {
        return '<li><span class="mark mark-' + it.type + '"></span><div>' + escapeHtml(it.name) +
          '<small>' + escapeHtml(it.note || TYPE_LABELS[it.type]) + '</small></div></li>';
      }).join('') + '</ul>';
    } else {
      html += '<div class="empty-note">Ei merkintöjä</div>';
    }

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

  document.getElementById('prevYear').addEventListener('click', function () { setYear(state.year - 1); });
  document.getElementById('nextYear').addEventListener('click', function () { setYear(state.year + 1); });

  document.getElementById('todayBtn').addEventListener('click', function () {
    if (state.year !== today.getFullYear()) setYear(today.getFullYear());
    var cell = grid.querySelector('.day.today');
    if (cell) {
      cell.classList.remove('flash');
      void cell.offsetWidth; // käynnistää animaation uudelleen
      cell.classList.add('flash');
    }
  });

  grid.addEventListener('click', function (e) {
    var cell = e.target.closest('.day');
    if (!cell || cell.classList.contains('empty')) return;
    if (state.selected === cell) closePopover();
    else openPopover(cell);
  });

  document.addEventListener('pointerdown', function (e) {
    if (popover.hidden) return;
    if (popover.contains(e.target) || e.target.closest('.day')) return;
    closePopover();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closePopover();
    if (e.target.closest && e.target.closest('input, textarea')) return;
    if (e.key === 'ArrowLeft' && e.altKey) setYear(state.year - 1);
    if (e.key === 'ArrowRight' && e.altKey) setYear(state.year + 1);
  });

  window.addEventListener('resize', function () {
    if (state.selected) positionPopover(state.selected);
  });

  // Välilehdet
  document.querySelectorAll('.tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      var view = tab.dataset.view;
      document.querySelectorAll('.tab').forEach(function (t) {
        var active = t === tab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', String(active));
      });
      document.getElementById('calendarView').hidden = view !== 'calendar';
      document.getElementById('goalsView').hidden = view !== 'goals';
      closePopover();
    });
  });

  // Päivä vaihtuu, kun sovellus on auki keskiyön yli tai palaa taustalta
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    var now = startOfDay(new Date());
    if (now.getTime() !== today.getTime()) { today = now; render(); }
  });

  render();

  // Offline-tuki
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(function () { /* ei kriittinen */ });
  }
})();
