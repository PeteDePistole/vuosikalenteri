/* ==========================================================================
   Vuosinäkymän piirto: 12 kuukautta riveinä, päivät 1–31 sarakkeina.
   Omat merkinnät piirretään väripalkkeina; peräkkäiset päivät yhdistyvät.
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
  var DOT_TYPES = { flag: true, theme: true };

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
    row.appendChild(el('div', 'month-label', MONTHS[m]));

    var dim = daysInMonth(year, m);
    var cells = [];
    var primary = [];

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
        var seen = {};
        items.forEach(function (it) {
          cell.classList.add(it.type);
          if (DOT_TYPES[it.type] && !seen[it.type]) {
            seen[it.type] = true;
            dots.appendChild(el('span', 'dot ' + it.type));
          }
        });
        if (dots.childNodes.length) cell.appendChild(dots);
      }

      // Omat merkinnät
      var dayEntries = byDay[key] || [];
      if (dayEntries.length) {
        cell.classList.add('has-entry');
        cell.style.setProperty('--c1', entryColor(dayEntries[0]));
        if (dayEntries.length > 1) {
          cell.classList.add('split');
          cell.style.setProperty('--c2', entryColor(dayEntries[1]));
        }
      }

      var labels = [];
      if (items) labels = labels.concat(items.map(function (i) { return i.name; }));
      labels = labels.concat(dayEntries.map(function (e) { return e.title; }));
      if (labels.length) cell.setAttribute('aria-label', labels.join(', '));

      cells[day] = cell;
      primary[day] = dayEntries[0] || null;
      row.appendChild(cell);
    }

    // Yhdistä peräkkäiset päivät ja kirjoita pitkien jaksojen nimet
    var labelled = {};
    for (var dd = 1; dd <= dim; dd++) {
      var e = primary[dd];
      if (!e) continue;
      if (dd < dim && primary[dd + 1] === e) cells[dd].classList.add('join-right');
      if (dd > 1 && primary[dd - 1] === e) cells[dd].classList.add('join-left');

      if (primary[dd - 1] !== e) {
        var endDay = dd;
        while (endDay < dim && primary[endDay + 1] === e) endDay++;
        var len = endDay - dd + 1;
        if (len >= LABEL_MIN_DAYS && !labelled[dd]) {
          var label = el('div', 'entry-label', e.title);
          label.style.gridColumn = (dd + 1) + ' / ' + (endDay + 2);
          if (new Date(year, m, endDay) < today) label.classList.add('is-past');
          row.appendChild(label);
          for (var x = dd; x <= endDay; x++) {
            labelled[x] = true;
            cells[x].classList.add('under-label');
          }
        }
      }
    }

    return row;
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
    entryColor: entryColor
  };
})(window);
