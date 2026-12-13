/* ==========================================================================
   .ics-tiedoston (iCalendar) luku.
   Ics.parse(text) → { events: [...], error }
   Tapahtuma: { uid, title, note, allDay, start, end, time, rrule, exdates[], recurrenceId }
   Päivämäärät ovat muotoa 'YYYY-MM-DD'; kellonajat vain muistiinpanoa varten.
   Ics.occurrences(ev, year) → [{ start, end }] valitulle vuodelle (toistot purettuna).
   ========================================================================== */
(function (global) {
  'use strict';

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function key(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function fromKey(k) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(k, n) { var d = fromKey(k); d.setDate(d.getDate() + n); return key(d); }
  function dayDiff(a, b) { return Math.round((fromKey(b) - fromKey(a)) / 86400000); }

  // Rivien yhdistäminen (RFC 5545: jatkorivi alkaa välilyönnillä tai sarkaimella)
  function unfold(text) {
    return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  }

  function unescapeText(v) {
    return v.replace(/\\([\\;,nN])/g, function (m, c) { return c === 'n' || c === 'N' ? '\n' : c; });
  }

  // "DTSTART;TZID=Europe/Helsinki:20270105T090000" → { name, params, value }
  function parseLine(line) {
    var colon = -1, inQuote = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (ch === '"') inQuote = !inQuote;
      else if (ch === ':' && !inQuote) { colon = i; break; }
    }
    if (colon < 0) return null;
    var head = line.slice(0, colon).split(';');
    var params = {};
    head.slice(1).forEach(function (p) {
      var eq = p.indexOf('=');
      if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, '');
    });
    return { name: head[0].toUpperCase(), params: params, value: line.slice(colon + 1) };
  }

  // Aika-arvo → { date: 'YYYY-MM-DD', time: 'HH:MM' | null, midnight }
  function parseDateValue(value, params) {
    var m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(String(value).trim());
    if (!m) return null;
    if (!m[4] || (params && params.VALUE === 'DATE')) {
      return { date: m[1] + '-' + m[2] + '-' + m[3], time: null, midnight: true };
    }
    var y = +m[1], mo = +m[2] - 1, d = +m[3], h = +m[4], mi = +m[5], s = +(m[6] || 0);
    if (m[7]) {
      // UTC → laitteen paikallinen aika
      var local = new Date(Date.UTC(y, mo, d, h, mi, s));
      return { date: key(local), time: pad(local.getHours()) + ':' + pad(local.getMinutes()),
        midnight: local.getHours() === 0 && local.getMinutes() === 0 };
    }
    // TZID tai "kelluva" aika: päivä ja kellonaika sellaisinaan
    return { date: m[1] + '-' + m[2] + '-' + m[3], time: pad(h) + ':' + pad(mi), midnight: h === 0 && mi === 0 };
  }

  // P1D, P2W, PT1H30M → päivien määrä tapahtuman alusta (vain päivätarkkuudella)
  function durationDays(v, allDay, startTime) {
    var m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(String(v).trim());
    if (!m) return 0;
    var days = (+(m[2] || 0)) * 7 + (+(m[3] || 0));
    if (allDay) return Math.max(0, days - 1);
    var mins = (+(m[4] || 0)) * 60 + (+(m[5] || 0));
    var startMin = startTime ? (+startTime.slice(0, 2)) * 60 + (+startTime.slice(3)) : 0;
    var total = startMin + mins;
    var extra = Math.floor(total / 1440);
    if (total > 0 && total % 1440 === 0) extra -= 1; // päättyy keskiyöllä
    return days + Math.max(0, extra);
  }

  function parseRrule(v) {
    var r = {};
    v.split(';').forEach(function (part) {
      var eq = part.indexOf('=');
      if (eq > 0) r[part.slice(0, eq).toUpperCase()] = part.slice(eq + 1);
    });
    if (!r.FREQ) return null;
    var out = {
      freq: r.FREQ.toUpperCase(),
      interval: Math.max(1, parseInt(r.INTERVAL, 10) || 1),
      count: r.COUNT ? parseInt(r.COUNT, 10) : null,
      until: null,
      byDay: r.BYDAY ? r.BYDAY.split(',') : null,
      byMonth: r.BYMONTH ? r.BYMONTH.split(',').map(Number) : null,
      byMonthDay: r.BYMONTHDAY ? r.BYMONTHDAY.split(',').map(Number) : null
    };
    if (r.UNTIL) {
      var u = parseDateValue(r.UNTIL);
      if (u) out.until = u.date;
    }
    return out;
  }

  function parse(text) {
    if (typeof text !== 'string' || text.indexOf('BEGIN:VCALENDAR') < 0) {
      return { events: [], error: 'Tiedosto ei ole kalenteritiedosto (.ics).' };
    }
    var lines = unfold(text);
    var events = [], cur = null, depth = 0;

    lines.forEach(function (raw) {
      var line = raw.trim() ? raw : '';
      if (!line) return;
      var up = line.toUpperCase();
      if (up === 'BEGIN:VEVENT') { cur = { props: {}, exdates: [] }; depth = 0; return; }
      if (!cur) return;
      if (up.indexOf('BEGIN:') === 0) { depth++; return; }       // esim. VALARM
      if (up.indexOf('END:') === 0 && up !== 'END:VEVENT') { depth--; return; }
      if (up === 'END:VEVENT') { events.push(cur); cur = null; return; }
      if (depth > 0) return;
      var p = parseLine(line);
      if (!p) return;
      if (p.name === 'EXDATE') {
        p.value.split(',').forEach(function (v) {
          var d = parseDateValue(v, p.params);
          if (d) cur.exdates.push(d.date);
        });
      } else if (!cur.props[p.name]) {
        cur.props[p.name] = p;
      }
    });

    var out = [];
    events.forEach(function (e) {
      var P = e.props;
      if (!P.DTSTART) return;
      if (P.STATUS && P.STATUS.value.toUpperCase() === 'CANCELLED') return;
      var s = parseDateValue(P.DTSTART.value, P.DTSTART.params);
      if (!s) return;
      var allDay = s.time === null;
      var end = s.date, endTime = null;

      if (P.DTEND) {
        var en = parseDateValue(P.DTEND.value, P.DTEND.params);
        if (en) {
          endTime = en.time;
          // Koko päivän loppupäivä ei kuulu tapahtumaan; samoin keskiyöhön päättyvä
          end = (allDay || (en.midnight && en.date > s.date)) ? addDays(en.date, -1) : en.date;
        }
      } else if (P.DURATION) {
        end = addDays(s.date, durationDays(P.DURATION.value, allDay, s.time));
      }
      if (end < s.date) end = s.date;

      var title = P.SUMMARY ? unescapeText(P.SUMMARY.value).replace(/\s+/g, ' ').trim() : '';
      var note = [];
      if (!allDay && s.time) note.push('klo ' + s.time.replace(':', '.') + (endTime && end === s.date ? '–' + endTime.replace(':', '.') : ''));
      if (P.LOCATION) { var loc = unescapeText(P.LOCATION.value).trim(); if (loc) note.push(loc); }
      if (P.DESCRIPTION) { var desc = unescapeText(P.DESCRIPTION.value).trim(); if (desc) note.push(desc); }

      var rec = P['RECURRENCE-ID'] ? parseDateValue(P['RECURRENCE-ID'].value, P['RECURRENCE-ID'].params) : null;

      out.push({
        uid: P.UID ? P.UID.value.trim() : '',
        title: title || '(nimetön)',
        note: note.join(' · ').replace(/\s*\n\s*/g, ' ').slice(0, 300),
        allDay: allDay,
        start: s.date,
        end: end,
        time: s.time,
        rrule: P.RRULE ? parseRrule(P.RRULE.value) : null,
        exdates: e.exdates,
        recurrenceId: rec ? rec.date : null
      });
    });

    // Muokatut toistokerrat (RECURRENCE-ID) korvaavat alkuperäisen toistokerran
    var byUid = {};
    out.forEach(function (ev) { if (ev.rrule && ev.uid) byUid[ev.uid] = ev; });
    out.forEach(function (ev) {
      if (ev.recurrenceId && byUid[ev.uid]) byUid[ev.uid].exdates.push(ev.recurrenceId);
    });

    if (!out.length) return { events: [], error: 'Tiedostosta ei löytynyt tapahtumia.' };
    return { events: out, error: null };
  }

  /* ---------- Toistojen purku ---------- */

  var DAYS = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };

  // BYDAY-arvo "2MO", "-1FR", "MO" → { n, wd }
  function parseByDay(s) {
    var m = /^([+-]?\d+)?([A-Z]{2})$/.exec(s.trim().toUpperCase());
    if (!m || DAYS[m[2]] === undefined) return null;
    return { n: m[1] ? parseInt(m[1], 10) : 0, wd: DAYS[m[2]] };
  }

  // Kuukauden n:s viikonpäivä (n<0 lopusta); palauttaa päivän numeron tai 0
  function nthWeekday(y, mo, wd, n) {
    var last = new Date(y, mo + 1, 0).getDate();
    var list = [];
    for (var d = 1; d <= last; d++) if (new Date(y, mo, d).getDay() === wd) list.push(d);
    if (n === 0) return list;
    var v = n > 0 ? list[n - 1] : list[list.length + n];
    return v ? [v] : [];
  }

  // Yhden kuukauden toistopäivät säännön mukaan
  function monthDays(r, y, mo, startDate) {
    var last = new Date(y, mo + 1, 0).getDate();
    if (r.byDay) {
      var out = [];
      r.byDay.forEach(function (s) {
        var b = parseByDay(s);
        if (b) out = out.concat(nthWeekday(y, mo, b.wd, b.n));
      });
      return out.sort(function (a, b) { return a - b; });
    }
    var mds = r.byMonthDay || [startDate.getDate()];
    return mds.map(function (d) { return d < 0 ? last + d + 1 : d; })
      .filter(function (d) { return d >= 1 && d <= last; })
      .sort(function (a, b) { return a - b; });
  }

  var MAX_STEPS = 5000;

  // Kaikki alkupäivät järjestyksessä, kunnes ehto täyttyy tai vuosi ylittyy
  function startDates(ev, lastKey) {
    var r = ev.rrule;
    if (!r) return [ev.start];
    var start = fromKey(ev.start);
    var out = [], n = 0, steps = 0;
    function push(k) {
      if (k < ev.start) return true;
      if (r.until && k > r.until) return false;
      if (k > lastKey) return false;
      if (r.count !== null && n >= r.count) return false;
      n++;
      out.push(k);
      return true;
    }

    if (r.freq === 'DAILY') {
      for (var d = new Date(start); steps++ < MAX_STEPS * 4; d.setDate(d.getDate() + r.interval)) {
        if (r.byMonth && r.byMonth.indexOf(d.getMonth() + 1) < 0) continue;
        if (!push(key(d))) break;
      }
    } else if (r.freq === 'WEEKLY') {
      var wds = r.byDay ? r.byDay.map(parseByDay).filter(Boolean).map(function (b) { return b.wd; }) : [start.getDay()];
      wds.sort(function (a, b) { return ((a + 6) % 7) - ((b + 6) % 7); }); // ma–su
      var monday = new Date(start); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
      outer:
      for (var w = new Date(monday); steps++ < MAX_STEPS; w.setDate(w.getDate() + 7 * r.interval)) {
        for (var i = 0; i < wds.length; i++) {
          var day = new Date(w); day.setDate(day.getDate() + ((wds[i] + 6) % 7));
          if (!push(key(day))) break outer;
        }
      }
    } else if (r.freq === 'MONTHLY') {
      outerM:
      for (var mi = 0; steps++ < MAX_STEPS; mi += r.interval) {
        var y = start.getFullYear(), mo = start.getMonth() + mi;
        var first = new Date(y, mo, 1);
        if (r.byMonth && r.byMonth.indexOf(first.getMonth() + 1) < 0) continue;
        var days = monthDays(r, first.getFullYear(), first.getMonth(), start);
        for (var j = 0; j < days.length; j++) {
          if (!push(key(new Date(first.getFullYear(), first.getMonth(), days[j])))) break outerM;
        }
        if (key(first) > lastKey) break;
      }
    } else if (r.freq === 'YEARLY') {
      outerY:
      for (var yi = 0; steps++ < MAX_STEPS; yi += r.interval) {
        var yy = start.getFullYear() + yi;
        if (yy + '-01-01' > lastKey) break;
        var months = r.byMonth ? r.byMonth.map(function (m) { return m - 1; }) : [start.getMonth()];
        months.sort(function (a, b) { return a - b; });
        for (var k = 0; k < months.length; k++) {
          var list;
          if (r.byDay || r.byMonthDay) list = monthDays(r, yy, months[k], start);
          else {
            // Esim. syntymäpäivä 29.2.: vain karkausvuosina
            var dd = new Date(yy, months[k], start.getDate());
            list = dd.getMonth() === months[k] ? [start.getDate()] : [];
          }
          for (var q = 0; q < list.length; q++) {
            if (!push(key(new Date(yy, months[k], list[q])))) break outerY;
          }
        }
      }
    } else {
      return [ev.start];
    }
    return out;
  }

  // Valitulle vuodelle osuvat esiintymät { start, end }
  function occurrences(ev, year) {
    var first = year + '-01-01', last = year + '-12-31';
    var span = dayDiff(ev.start, ev.end);
    var ex = {};
    (ev.exdates || []).forEach(function (d) { ex[d] = true; });
    var out = [];
    startDates(ev, last).forEach(function (s) {
      if (ex[s]) return;
      var e = addDays(s, span);
      if (e < first || s > last) return;
      out.push({ start: s, end: e });
    });
    return out;
  }

  global.Ics = {
    parse: parse,
    occurrences: occurrences
  };
})(window);
