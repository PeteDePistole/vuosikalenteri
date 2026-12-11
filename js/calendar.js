/* ==========================================================================
   Vuosinäkymän piirto: 12 kuukautta riveinä, päivät 1–31 sarakkeina.
   ========================================================================== */
(function (global) {
  'use strict';

  var FD = global.FinnishDays;

  var MONTHS = ['Tammi', 'Helmi', 'Maalis', 'Huhti', 'Touko', 'Kesä',
                'Heinä', 'Elo', 'Syys', 'Loka', 'Marras', 'Joulu'];
  var MONTHS_PARTITIVE = ['tammikuuta', 'helmikuuta', 'maaliskuuta', 'huhtikuuta',
                          'toukokuuta', 'kesäkuuta', 'heinäkuuta', 'elokuuta',
                          'syyskuuta', 'lokakuuta', 'marraskuuta', 'joulukuuta'];
  var WEEKDAYS_SHORT = ['su', 'ma', 'ti', 'ke', 'to', 'pe', 'la'];
  var WEEKDAYS_LONG = ['Sunnuntai', 'Maanantai', 'Tiistai', 'Keskiviikko',
                       'Torstai', 'Perjantai', 'Lauantai'];
  var SEASONS = ['Talvi', 'Talvi', 'Kevät', 'Kevät', 'Kevät', 'Kesä',
                 'Kesä', 'Kesä', 'Syksy', 'Syksy', 'Syksy', 'Talvi'];

  // Kuukausien sävyt: vuodenajat vaihtuvat liukuen kuukaudesta toiseen.
  var MONTH_TINTS = [
    '#C9D6E3', // tammi  – huurre
    '#CDDAE4', // helmi
    '#D3DFD6', // maalis – talvesta kevääseen
    '#D4E2C4', // huhti  – silmu
    '#D6E3BC', // touko
    '#EDE0B4', // kesä
    '#F2DDB0', // heinä  – hiekka
    '#EFD2A8', // elo
    '#E8C6A8', // syys
    '#E0B9A0', // loka   – terrakotta
    '#D6C2B6', // marras
    '#CBD3DE'  // joulu
  ];

  function daysInMonth(y, m) { return new Date(y, m + 1, 0).getDate(); }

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

  function render(container, year, today) {
    var special = FD.getSpecialDays(year);
    var frag = document.createDocumentFragment();

    // Otsikkorivi: päivänumerot 1–31
    var head = el('div', 'row-head');
    head.appendChild(el('div'));
    for (var d = 1; d <= 31; d++) head.appendChild(el('div', null, String(d)));
    frag.appendChild(head);

    for (var m = 0; m < 12; m++) {
      var row = el('div', 'month-row');
      row.style.setProperty('--tint-a', MONTH_TINTS[m]);
      row.style.setProperty('--tint-b', MONTH_TINTS[(m + 1) % 12]);
      if (today.getFullYear() === year && today.getMonth() === m) row.classList.add('is-current');

      var label = el('div', 'month-label', MONTHS[m]);
      label.appendChild(el('small', null, SEASONS[m].toLowerCase()));
      row.appendChild(label);

      var dim = daysInMonth(year, m);
      for (var day = 1; day <= 31; day++) {
        if (day > dim) { row.appendChild(el('div', 'day empty')); continue; }

        var date = new Date(year, m, day);
        var wd = date.getDay();
        var key = FD.dateKey(date);
        var cell = el('button', 'day', WEEKDAYS_SHORT[wd]);
        cell.dataset.date = key;

        if (wd === 0 || wd === 6) cell.classList.add('weekend');
        if (wd === 1) {
          cell.classList.add('monday');
          cell.dataset.week = String(FD.isoWeek(date));
        }
        if (isSameDay(date, today)) cell.classList.add('today');
        else if (date < today) cell.classList.add('is-past');

        var items = special[key];
        if (items) {
          var dots = el('span', 'dots');
          var seen = {};
          items.forEach(function (it) {
            cell.classList.add(it.type);
            if (!seen[it.type]) {
              seen[it.type] = true;
              dots.appendChild(el('span', 'dot ' + it.type));
            }
          });
          cell.appendChild(dots);
          cell.setAttribute('aria-label', items.map(function (i) { return i.name; }).join(', '));
        }
        row.appendChild(cell);
      }
      frag.appendChild(row);
    }

    container.replaceChildren(frag);
    return special;
  }

  function describeDate(date) {
    return WEEKDAYS_LONG[date.getDay()] + ' ' + date.getDate() + '. ' +
      MONTHS_PARTITIVE[date.getMonth()] + ' ' + date.getFullYear();
  }

  global.YearCalendar = {
    render: render,
    describeDate: describeDate
  };
})(window);
