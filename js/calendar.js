/* ==========================================================================
   Vuosinäkymän piirto: 12 kuukautta riveinä, päivät 1–31 sarakkeina.
   Omat merkinnät piirretään väripalkkeina; päällekkäiset viistoraidoin.
   ========================================================================== */
(function (global) {
  'use strict';

  var FD = global.FinnishDays;
  var Palette = global.Palette;

  var MONTHS = ['Tammi', 'Helmi', 'Maalis', 'Huhti', 'Touko', 'Kesä',
                'Heinä', 'Elo', 'Syys', 'Loka', 'Marras', 'Joulu'];
  var MONTHS_PARTITIVE = ['tammikuuta', 'helmikuuta', 'maaliskuuta', 'huhtikuuta',
                          'toukokuuta', 'kesäkuuta', 'heinäkuuta', 'elokuuta',
                          'syyskuuta', 'lokakuuta', 'marraskuuta', 'joulukuuta'];
  var WEEKDAYS_SHORT = ['su', 'ma', 'ti', 'ke', 'to', 'pe', 'la'];
  var WEEKDAYS_LONG = ['Sunnuntai', 'Maanantai', 'Tiistai', 'Keskiviikko',
                       'Torstai', 'Perjantai', 'Lauantai'];

  // Pituus, josta alkaen jakson nimi kirjoitetaan palkkiin
  var LABEL_MIN_DAYS = 3;
  // Arvio, montako nimen merkkiä mahtuu yhden päivän levyiseen tilaan
  var CHARS_PER_DAY = 4;
  var DOT_TYPES = ['holiday', 'flag', 'theme'];

  function daysInMonth(y, m) { return new Date(y, m + 1, 0).getDate(); }

  function parseKey(key) {
    var p = key.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }

  function isSameDay(a, b) {
    return a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function entryLength(e) {
    return Math.round((parseKey(e.end) - parseKey(e.start)) / 86400000) + 1;
  }

  // Päiväkohtainen hakemisto: dateKey -> merkinnät (pisin ensin)
  function indexEntries(entries, year) {
    var byDay = {};
    var sorted = entries.slice().sort(function (a, b) { return entryLength(b) - entryLength(a); });
    sorted.forEach(function (e) {
      var d = parseKey(e.start), end = parseKey(e.end);
      while (d <= end) {
        if (d.getFullYear() === year) {
          var k = FD.dateKey(d);
          (byDay[k] = byDay[k] || []).push(e);
        }
        d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
      }
    });
    return byDay;
  }

  function entryColor(e) { return Palette.color(e.type, e.shade); }

  function render(container, year, today, entries) {
    var special = FD.getSpecialDays(year);
    var byDay = indexEntries(entries || [], year);
    var frag = document.createDocumentFragment();

    // Otsikkorivi: päivänumerot 1–31
    var head = el('div', 'row-head');
    head.appendChild(el('div'));
    for (var d = 1; d <= 31; d++) head.appendChild(el('div', null, String(d)));
    frag.appendChild(head);

    for (var m = 0; m < 12; m++) {
      frag.appendChild(renderMonth(year, m, today, special, byDay));
    }

    container.replaceChildren(frag);
    return { special: special, byDay: byDay };
  }

  function renderMonth(year, m, today, special, byDay) {
    var row = el('div', 'month-row');
    if (today.getFullYear() === year && today.getMonth() === m) row.classList.add('is-current');
    var label = el('button', 'month-label', MONTHS[m]);
    label.dataset.month = String(m);
    label.setAttribute('aria-label', 'Avaa kuukausi ' + MONTHS[m]);
    row.appendChild(label);

    var dim = daysInMonth(year, m);
    var cells = [];
    var dayList = [];

    for (var day = 1; day <= 31; day++) {
      if (day > dim) {
        var empty = el('div', 'day empty');
        empty.style.gridColumn = String(day + 1);
        row.appendChild(empty);
        continue;
      }

      var date = new Date(year, m, day);
      var wd = date.getDay();
      var key = FD.dateKey(date);
      var cell = el('button', 'day', WEEKDAYS_SHORT[wd]);
      cell.style.gridColumn = String(day + 1);
      cell.dataset.date = key;

      if (wd === 0 || wd === 6) cell.classList.add('weekend');
      if (wd === 1) {
        cell.classList.add('monday');
        cell.dataset.week = String(FD.isoWeek(date));
      }
      if (isSameDay(date, today)) cell.classList.add('today');
      else if (date < today) cell.classList.add('is-past');

      // Pyhä-, liputus- ja teemapäivät
      var items = special[key];
      if (items) {
        var dots = el('span', 'dots');
        var types = items.map(function (it) { return it.type; });
        types.forEach(function (t) { cell.classList.add(t); });
        // Pisteet aina samassa järjestyksessä: pyhäpäivä, liputus, teema
        DOT_TYPES.forEach(function (t) {
          if (types.indexOf(t) !== -1) dots.appendChild(el('span', 'dot ' + t));
        });
        if (dots.childNodes.length) cell.appendChild(dots);
      }

      // Omat merkinnät
      var dayEntries = byDay[key] || [];
      if (dayEntries.length) cell.classList.add('has-entry');

      var labels = [];
      if (items) labels = labels.concat(items.map(function (i) { return i.name; }));
      labels = labels.concat(dayEntries.map(function (e) { return e.title; }));
      if (labels.length) cell.setAttribute('aria-label', labels.join(', '));

      cells[day] = cell;
      dayList[day] = dayEntries;
      row.appendChild(cell);
    }

    renderBars(row, dim, cells, dayList);
    renderLabels(row, dim, cells, dayList);
    return row;
  }

  function sameList(a, b) {
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  function shareAny(a, b) {
    for (var i = 0; i < a.length; i++) if (b.indexOf(a[i]) !== -1) return true;
    return false;
  }

  // Yksi väri: tasainen. Useampi: viistoraidat kaikista päivän merkinnöistä.
  function barBackground(list) {
    if (list.length === 1) return entryColor(list[0]);
    var stops = list.map(function (e, i) {
      return entryColor(e) + ' calc(' + i + ' * var(--stripe)) calc(' + (i + 1) + ' * var(--stripe))';
    });
    return 'repeating-linear-gradient(135deg, ' + stops.join(', ') + ')';
  }

  // Palkit piirretään jaksoina, joissa merkintöjen joukko pysyy samana,
  // jotta raidat jatkuvat katkeamatta solusta toiseen.
  function renderBars(row, dim, cells, dayList) {
    var d = 1;
    while (d <= dim) {
      var list = dayList[d];
      if (!list.length) { d++; continue; }
      var past = cells[d].classList.contains('is-past');
      var end = d;
      while (end < dim && sameList(dayList[end + 1], list) &&
             cells[end + 1].classList.contains('is-past') === past) end++;

      var bar = el('div', 'entry-bar');
      bar.style.gridColumn = (d + 1) + ' / ' + (end + 2);
      bar.style.background = barBackground(list);
      if (past) bar.classList.add('is-past');
      if (d > 1 && shareAny(dayList[d - 1], list)) bar.classList.add('join-left');
      if (end < dim && shareAny(dayList[end + 1], list)) bar.classList.add('join-right');
      row.appendChild(bar);
      d = end + 1;
    }
  }

  // Jokaisen merkinnän nimi omalle rivilleen (kaista), jos päivät ovat yhteisiä
  // muiden kanssa tai jakso on tarpeeksi pitkä.
  function renderLabels(row, dim, cells, dayList) {
    var order = [];
    for (var d = 1; d <= dim; d++) {
      dayList[d].forEach(function (e) { if (order.indexOf(e) === -1) order.push(e); });
    }
    var runs = [];
    order.forEach(function (e) {
      var start = 0;
      for (var day = 1; day <= dim + 1; day++) {
        var has = day <= dim && dayList[day].indexOf(e) !== -1;
        if (has && !start) start = day;
        if (!has && start) {
          var shared = false;
          for (var x = start; x < day; x++) if (dayList[x].length > 1) shared = true;
          if (shared || day - start >= LABEL_MIN_DAYS) runs.push({ e: e, start: start, end: day - 1, shared: shared });
          start = 0;
        }
      }
    });

    // Lyhyen jakson nimi saa jatkua viereisten päivien päälle, jotta se mahtuu
    var lanes = [];
    runs.forEach(function (r) {
      var to = r.end;
      if (r.shared) {
        var need = Math.ceil((r.e.title.length + 3) / CHARS_PER_DAY);
        to = Math.min(dim, Math.max(r.end, r.start + need - 1));
      }
      var lane = 0;
      while (occupied(lanes[lane], r.start, to)) lane++;
      lanes[lane] = lanes[lane] || [];
      for (var x = r.start; x <= to; x++) lanes[lane][x] = true;

      var label = el('div', 'entry-label', r.e.title);
      label.style.gridColumn = (r.start + 1) + ' / ' + (to + 2);
      label.style.setProperty('--lane', lane);
      if (r.shared) {
        label.classList.add('with-key');
        label.style.setProperty('--key', Palette.color(r.e.type, 'syva'));
      }
      if (cells[r.end].classList.contains('is-past')) label.classList.add('is-past');
      row.appendChild(label);
      for (x = r.start; x <= to; x++) {
        cells[x].classList.add('under-label');
      }
    });
    if (lanes.length >= 3) row.classList.add('many-lanes');
  }

  function occupied(lane, from, to) {
    if (!lane) return false;
    for (var x = from; x <= to; x++) if (lane[x]) return true;
    return false;
  }

  function describeDate(date) {
    return WEEKDAYS_LONG[date.getDay()] + ' ' + date.getDate() + '. ' +
      MONTHS_PARTITIVE[date.getMonth()] + ' ' + date.getFullYear();
  }

  function describeRange(e) {
    var s = parseKey(e.start), en = parseKey(e.end);
    if (e.start === e.end) return s.getDate() + '.' + (s.getMonth() + 1) + '.';
    return s.getDate() + '.' + (s.getMonth() + 1) + '.–' + en.getDate() + '.' + (en.getMonth() + 1) + '.' +
      ' (' + entryLength(e) + ' pv)';
  }

  global.YearCalendar = {
    render: render,
    describeDate: describeDate,
    describeRange: describeRange,
    entryColor: entryColor,
    indexEntries: indexEntries
  };
})(window);
