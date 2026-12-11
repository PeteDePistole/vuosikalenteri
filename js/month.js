/* ==========================================================================
   Kuukausinäkymä: viikot riveinä (ma–su), merkinnät omina palkkeinaan
   koko nimellä, sivupaneelissa kuukauden merkinnät ja merkkipäivät.
   ========================================================================== */
(function (global) {
  'use strict';

  var FD = global.FinnishDays;
  var Palette = global.Palette;

  var MONTHS = ['Tammikuu', 'Helmikuu', 'Maaliskuu', 'Huhtikuu', 'Toukokuu', 'Kesäkuu',
                'Heinäkuu', 'Elokuu', 'Syyskuu', 'Lokakuu', 'Marraskuu', 'Joulukuu'];
  var WEEKDAYS = ['ma', 'ti', 'ke', 'to', 'pe', 'la', 'su'];
  var TYPE_LABELS = { holiday: 'Pyhäpäivä', flag: 'Liputuspäivä', theme: 'Teemapäivä' };

  // Montako merkintäriviä viikkoon mahtuu; loput näytetään "+N"-merkkinä
  var MAX_LANES = 4;

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function parseKey(key) {
    var p = key.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }

  function isSameDay(a, b) {
    return a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  function entryColor(e) { return Palette.color(e.type, e.shade); }

  function shortDate(key) {
    var d = parseKey(key);
    return d.getDate() + '.' + (d.getMonth() + 1) + '.';
  }

  function render(container, year, month, today, special, byDay) {
    var view = el('div', 'month-view');
    view.appendChild(renderGrid(year, month, today, special, byDay));
    view.appendChild(renderSide(year, month, special, byDay));
    container.replaceChildren(view);
  }

  // ---------- Kalenteriruudukko ----------

  function renderGrid(year, month, today, special, byDay) {
    var main = el('div', 'mv-main');

    var head = el('div', 'mv-head');
    head.appendChild(el('div', 'mv-wk-head', 'vk'));
    WEEKDAYS.forEach(function (w, i) {
      head.appendChild(el('div', i >= 5 ? 'is-weekend' : null, w));
    });
    main.appendChild(head);

    var weeks = el('div', 'mv-weeks');
    var first = new Date(year, month, 1);
    var offset = (first.getDay() + 6) % 7; // maanantai = 0
    var start = new Date(year, month, 1 - offset);

    var count = Math.ceil((offset + new Date(year, month + 1, 0).getDate()) / 7);
    // Kuuden viikon kuukaudessa rivit ovat matalampia: yksi merkintärivi vähemmän
    var maxLanes = count >= 6 ? MAX_LANES - 1 : MAX_LANES;
    for (var w = 0; w < count; w++) {
      var weekStart = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7);
      weeks.appendChild(renderWeek(weekStart, month, today, special, byDay, maxLanes));
    }
    weeks.style.setProperty('--weeks', count);
    weeks.style.setProperty('--lanes', maxLanes);
    main.appendChild(weeks);
    return main;
  }

  function renderWeek(weekStart, month, today, special, byDay, maxLanes) {
    var row = el('div', 'mv-week');
    row.appendChild(el('div', 'mv-wk', String(FD.isoWeek(weekStart))));

    var days = el('div', 'mv-days');
    var lists = [];
    var keys = [];

    for (var i = 0; i < 7; i++) {
      var date = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i);
      var key = FD.dateKey(date);
      var inMonth = date.getMonth() === month;
      keys[i] = key;
      lists[i] = inMonth ? (byDay[key] || []) : [];

      var cell = el(inMonth ? 'button' : 'div', 'mday');
      cell.style.gridColumn = String(i + 1);
      if (i >= 5) cell.classList.add('weekend');
      if (!inMonth) {
        cell.classList.add('outside');
        cell.appendChild(el('span', 'mday-num', String(date.getDate())));
        days.appendChild(cell);
        continue;
      }

      cell.dataset.date = key;
      if (isSameDay(date, today)) cell.classList.add('today');
      else if (date < today) cell.classList.add('is-past');

      var top = el('div', 'mday-top');
      top.appendChild(el('span', 'mday-num', String(date.getDate())));
      var items = special[key] || [];
      if (items.length) {
        items.forEach(function (it) { cell.classList.add(it.type); });
        var main = items.filter(function (it) { return it.type === 'holiday'; })[0] || items[0];
        var name = el('span', 'mday-special ' + main.type, main.name);
        top.appendChild(name);
      }
      cell.appendChild(top);

      var labels = items.map(function (it) { return it.name; })
        .concat(lists[i].map(function (e) { return e.title; }));
      if (labels.length) cell.setAttribute('aria-label', date.getDate() + '. ' + labels.join(', '));

      days.appendChild(cell);
    }

    renderBars(days, lists, keys, FD.dateKey(today), maxLanes);
    row.appendChild(days);
    return row;
  }

  // Jokainen merkintä omalle rivilleen; sama merkintä pysyy samalla rivillä koko viikon
  function renderBars(days, lists, keys, todayKey, maxLanes) {
    var order = [];
    lists.forEach(function (list) {
      list.forEach(function (e) { if (order.indexOf(e) === -1) order.push(e); });
    });

    var lanes = [];
    var hidden = [0, 0, 0, 0, 0, 0, 0];

    order.forEach(function (e) {
      var from = -1, to = -1;
      for (var i = 0; i < 7; i++) {
        if (lists[i].indexOf(e) !== -1) { if (from < 0) from = i; to = i; }
      }
      var lane = 0;
      while (lane < lanes.length && occupied(lanes[lane], from, to)) lane++;
      if (lane >= maxLanes) {
        for (var h = from; h <= to; h++) hidden[h]++;
        return;
      }
      lanes[lane] = lanes[lane] || [];
      for (var x = from; x <= to; x++) lanes[lane][x] = true;

      var bar = el('div', 'mbar', e.title);
      bar.style.gridColumn = (from + 1) + ' / ' + (to + 2);
      bar.style.gridRow = String(lane + 2);
      bar.style.background = entryColor(e);
      if (e.start < keys[from]) bar.classList.add('cont-left');
      if (e.end > keys[to]) bar.classList.add('cont-right');
      if (e.end < todayKey) bar.classList.add('is-past');
      days.appendChild(bar);
    });

    hidden.forEach(function (n, i) {
      if (!n) return;
      var more = el('div', 'mmore', '+' + n);
      more.style.gridColumn = String(i + 1);
      days.appendChild(more);
    });
  }

  function occupied(lane, from, to) {
    if (!lane) return false;
    for (var x = from; x <= to; x++) if (lane[x]) return true;
    return false;
  }

  // ---------- Sivupaneeli ----------

  function renderSide(year, month, special, byDay) {
    var side = el('aside', 'mv-side');
    var dim = new Date(year, month + 1, 0).getDate();
    var entries = [];
    var specials = [];

    for (var d = 1; d <= dim; d++) {
      var key = FD.dateKey(new Date(year, month, d));
      (byDay[key] || []).forEach(function (e) { if (entries.indexOf(e) === -1) entries.push(e); });
      (special[key] || []).forEach(function (it) { specials.push({ key: key, item: it }); });
    }
    entries.sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : 0; });

    side.appendChild(el('h3', 'mv-side-title', 'Merkinnät'));
    if (entries.length) {
      var list = el('ul', 'mv-list');
      entries.forEach(function (e) {
        var li = el('li');
        var row = el(e.id ? 'button' : 'div', 'mv-item');
        if (e.id) row.dataset.entryId = e.id;
        var mark = el('span', 'mark');
        mark.style.background = entryColor(e);
        row.appendChild(mark);
        var text = el('div', 'mv-item-text');
        text.appendChild(el('span', 'mv-item-name', e.title));
        var when = e.start === e.end ? shortDate(e.start) : shortDate(e.start) + '–' + shortDate(e.end);
        text.appendChild(el('small', null, Palette.getType(e.type).name + ' · ' + when));
        row.appendChild(text);
        li.appendChild(row);
        list.appendChild(li);
      });
      side.appendChild(list);
    } else {
      side.appendChild(el('p', 'mv-empty', 'Ei merkintöjä. Vedä sormella päivien yli lisätäksesi jakson.'));
    }

    if (specials.length) {
      side.appendChild(el('h3', 'mv-side-title', 'Merkkipäivät'));
      var sl = el('ul', 'mv-list mv-special-list');
      specials.forEach(function (s) {
        var li = el('li', 'mv-item');
        li.appendChild(el('span', 'mark mark-' + s.item.type));
        var text = el('div', 'mv-item-text');
        text.appendChild(el('span', 'mv-item-name', s.item.name));
        text.appendChild(el('small', null, shortDate(s.key) + ' · ' + (s.item.note || TYPE_LABELS[s.item.type])));
        li.appendChild(text);
        sl.appendChild(li);
      });
      side.appendChild(sl);
    }
    return side;
  }

  global.MonthCalendar = {
    render: render,
    monthName: function (m) { return MONTHS[m]; }
  };
})(window);
