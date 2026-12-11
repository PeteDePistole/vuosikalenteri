/* ==========================================================================
   Tavoitteiden tallennus (localStorage) ja etenemisen laskenta.
   Tavoite:
   { id, title, kind: 'maara' | 'kerta' | 'tapa', color, start, end, note, created,
     // määrällinen
     target, unit, log: [{ id, date, amount }],
     // kertaluontoinen
     done: 'YYYY-MM-DD' | null,
     // välietapit (määrällinen: date + amount, kertaluontoinen: title + date + done)
     steps: [{ id, title, date, amount, done }],
     // toistuva tapa: freq kertaa per 'viikko' | 'kuukausi'
     freq, per, checks: ['YYYY-MM-DD'] }
   ========================================================================== */
(function (global) {
  'use strict';

  var KEY = 'vk.goals.v1';
  var DAY = 86400000;
  var dateKey = global.FinnishDays.dateKey;

  function load() {
    try {
      var data = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(data) ? data : [];
    } catch (e) {
      return [];
    }
  }

  // Vanhemmat tallennukset täydennetään nykyiseen muotoon
  var goals = load().map(normalize);

  function persist() { localStorage.setItem(KEY, JSON.stringify(goals)); }

  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function parseKey(key) {
    var p = key.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }

  function addDays(key, n) {
    var d = parseKey(key);
    d.setDate(d.getDate() + n);
    return dateKey(d);
  }

  function byDate(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }

  function normalizeSteps(list, kind) {
    if (!Array.isArray(list) || kind === 'tapa') return [];
    return list.map(function (s) {
      var amount = Number(s.amount);
      return {
        id: s.id || newId(),
        title: kind === 'kerta' ? String(s.title || '').trim() : '',
        date: s.date || '',
        amount: kind === 'maara' && amount > 0 ? amount : null,
        done: kind === 'kerta' ? !!s.done : false
      };
    }).filter(function (s) {
      return kind === 'kerta' ? s.title : s.date && s.amount;
    }).sort(function (a, b) {
      // Määrälliset välietapit aikajärjestykseen; kertaluontoisen välivaiheet annetussa järjestyksessä
      return kind === 'maara' ? byDate(a, b) : 0;
    });
  }

  function normalize(g) {
    var kind = g.kind === 'kerta' || g.kind === 'tapa' ? g.kind : 'maara';
    var start = g.start, end = g.end || g.start;
    if (end < start) { var t = start; start = end; end = t; }
    var target = Number(g.target);
    var freq = Math.round(Number(g.freq));
    var checks = kind === 'tapa' && Array.isArray(g.checks) ? g.checks.slice() : [];
    checks = checks.filter(function (k, i) { return checks.indexOf(k) === i; }).sort();
    return {
      id: g.id || newId(),
      title: String(g.title || '').trim(),
      kind: kind,
      color: g.color || 'salvia',
      target: kind === 'maara' && target > 0 ? target : null,
      unit: kind === 'maara' ? String(g.unit || '').trim() : '',
      start: start,
      end: end,
      note: String(g.note || '').trim(),
      log: kind === 'maara' && Array.isArray(g.log) ? g.log.slice() : [],
      done: kind === 'kerta' ? (g.done || null) : null,
      steps: normalizeSteps(g.steps, kind),
      freq: kind === 'tapa' ? Math.max(1, freq || 1) : null,
      per: kind === 'tapa' ? (g.per === 'kuukausi' ? 'kuukausi' : 'viikko') : null,
      checks: checks,
      created: g.created || Date.now()
    };
  }

  function find(id) {
    for (var i = 0; i < goals.length; i++) if (goals[i].id === id) return i;
    return -1;
  }

  // ---------- Laskenta ----------

  function daysBetween(a, b) { return Math.round((parseKey(b) - parseKey(a)) / DAY); }

  function total(g, untilKey) {
    return g.log.reduce(function (s, l) {
      return untilKey && l.date > untilKey ? s : s + (Number(l.amount) || 0);
    }, 0);
  }

  // Määrällisen tavoitteen välietapit: saavutettu ajallaan / myöhässä / ohi / tulossa
  function milestones(g, todayKey, sum) {
    return (g.steps || []).map(function (s) {
      var byThen = total(g, s.date);
      var state;
      if (byThen >= s.amount) state = 'saavutettu';
      else if (sum >= s.amount) state = 'myohassa';
      else if (s.date < todayKey) state = 'ohi';
      else state = 'tulossa';
      return { step: s, state: state, missing: Math.max(0, s.amount - sum) };
    });
  }

  /*
   * Palauttaa tavoitteen tilan päivänä todayKey:
   *  status: 'tulossa' | 'edella' | 'tahdissa' | 'jaljessa' | 'valmis' | 'paattynyt' | 'avoin' | 'myohassa' | 'tapa'
   */
  function progress(g, todayKey) {
    if (g.kind === 'tapa') return habit(g, todayKey);

    var span = daysBetween(g.start, g.end) + 1;
    var elapsed = Math.min(span, Math.max(0, daysBetween(g.start, todayKey) + 1));
    var timeShare = elapsed / span;
    var daysLeft = Math.max(0, daysBetween(todayKey, g.end) + 1);

    if (g.kind === 'kerta') {
      var status = g.done ? 'valmis' : todayKey > g.end ? 'myohassa' : 'avoin';
      var steps = g.steps || [];
      var stepsDone = steps.filter(function (s) { return s.done; }).length;
      var nextStep = null;
      steps.forEach(function (s) { if (!s.done && !nextStep) nextStep = s; });
      return {
        status: status,
        share: g.done ? 1 : steps.length ? stepsDone / steps.length : 0,
        timeShare: timeShare,
        daysLeft: daysLeft,
        overdue: status === 'myohassa' ? daysBetween(g.end, todayKey) : 0,
        stepsDone: stepsDone,
        stepsTotal: steps.length,
        nextStep: nextStep
      };
    }

    var sum = total(g);
    var target = g.target || 0;
    var expected = target * timeShare;
    var diff = sum - expected;
    var tolerance = Math.max(target * 0.03, 0);
    var st;
    if (target && sum >= target) st = 'valmis';
    else if (todayKey < g.start) st = 'tulossa';
    else if (todayKey > g.end) st = 'paattynyt';
    else if (Math.abs(diff) <= tolerance) st = 'tahdissa';
    else st = diff > 0 ? 'edella' : 'jaljessa';

    var ms = milestones(g, todayKey, sum);
    var next = null;
    ms.forEach(function (m) { if (!next && m.state === 'tulossa') next = m; });

    var weeksLeft = daysLeft / 7;
    return {
      status: st,
      sum: sum,
      share: target ? Math.min(1, sum / target) : 0,
      expected: expected,
      timeShare: timeShare,
      diff: diff,
      daysLeft: daysLeft,
      remaining: Math.max(0, target - sum),
      perWeek: weeksLeft > 0 ? Math.max(0, target - sum) / Math.max(weeksLeft, 1) : 0,
      milestones: ms,
      nextMilestone: next,
      nextDaysLeft: next ? daysBetween(todayKey, next.step.date) : 0
    };
  }

  // ---------- Toistuvat tavat ----------

  function periodStart(key, per) {
    if (per === 'kuukausi') return key.slice(0, 8) + '01';
    var dow = (parseKey(key).getDay() + 6) % 7; // ma = 0
    return addDays(key, -dow);
  }

  function periodEnd(startKey, per) {
    if (per === 'kuukausi') {
      var d = parseKey(startKey);
      return dateKey(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    }
    return addDays(startKey, 6);
  }

  function countIn(g, from, to) {
    var n = 0;
    g.checks.forEach(function (k) {
      if (k >= from && k <= to && k >= g.start && k <= g.end) n++;
    });
    return n;
  }

  /*
   * Jaksot (viikot tai kuukaudet) tavan aikavälillä.
   * Jakso on 'ok', kun kirjauksia on vähintään freq. Vajaat alku- ja loppujaksot
   * (esim. tapa alkaa keskiviikkona) eivät laske onnistumisprosenttiin.
   */
  function habitPeriods(g, todayKey) {
    var list = [];
    var s = periodStart(g.start, g.per);
    while (s <= g.end) {
      var e = periodEnd(s, g.per);
      var count = countIn(g, s, e);
      var partial = s < g.start || e > g.end;
      var state = count >= g.freq ? 'ok'
        : s > todayKey ? 'tuleva'
        : e >= todayKey ? 'kesken'
        : partial ? 'vajaa' : 'ohi';
      list.push({ start: s, end: e, count: count, state: state, partial: partial });
      s = addDays(e, 1);
    }
    return list;
  }

  function habit(g, todayKey) {
    var periods = habitPeriods(g, todayKey);
    var ref = todayKey < g.start ? g.start : todayKey > g.end ? g.end : todayKey;
    var current = null;
    periods.forEach(function (p) { if (p.start <= ref && p.end >= ref) current = p; });

    // Putki: peräkkäiset onnistuneet jaksot taaksepäin; kesken oleva jakso ei katkaise
    var streak = 0;
    for (var i = periods.length - 1; i >= 0; i--) {
      var p = periods[i];
      if (p.state === 'tuleva' || p.state === 'kesken') continue;
      if (p.state === 'ok') streak++;
      else break;
    }

    var judged = periods.filter(function (p) {
      return !p.partial && (p.state === 'ok' || p.state === 'ohi');
    });
    var okCount = judged.filter(function (p) { return p.state === 'ok'; }).length;

    var status = todayKey < g.start ? 'tulossa' : todayKey > g.end ? 'paattynyt' : 'tapa';
    return {
      status: status,
      periods: periods,
      current: current,
      ref: ref,
      streak: streak,
      judged: judged.length,
      okCount: okCount,
      share: current ? Math.min(1, current.count / g.freq) : 0
    };
  }

  function inYear(g, year) {
    return g.start <= year + '-12-31' && g.end >= year + '-01-01';
  }

  function update(id, fn) {
    var i = find(id);
    if (i < 0) return null;
    fn(goals[i]);
    persist();
    return goals[i];
  }

  global.GoalStore = {
    all: function () { return goals.slice(); },
    forYear: function (year) {
      return goals.filter(function (g) { return inYear(g, year); });
    },
    get: function (id) { var i = find(id); return i >= 0 ? goals[i] : null; },
    save: function (goal) {
      var g = normalize(goal);
      var i = find(g.id);
      if (i >= 0) goals[i] = g; else goals.push(g);
      persist();
      return g;
    },
    remove: function (id) {
      goals = goals.filter(function (g) { return g.id !== id; });
      persist();
    },
    addLog: function (id, date, amount) {
      return update(id, function (g) {
        g.log.push({ id: newId(), date: date, amount: amount });
        g.log.sort(byDate);
      });
    },
    setDone: function (id, date) {
      return update(id, function (g) { g.done = date || null; });
    },
    // Kertaluontoisen välivaihe; viimeisen merkitseminen merkitsee koko tavoitteen valmiiksi
    toggleStep: function (id, stepId, todayKey) {
      return update(id, function (g) {
        g.steps.forEach(function (s) { if (s.id === stepId) s.done = !s.done; });
        var all = g.steps.length && g.steps.every(function (s) { return s.done; });
        if (all && !g.done) g.done = todayKey;
        if (!all && g.done) g.done = null;
      });
    },
    toggleCheck: function (id, key) {
      return update(id, function (g) {
        var i = g.checks.indexOf(key);
        if (i >= 0) g.checks.splice(i, 1); else { g.checks.push(key); g.checks.sort(); }
      });
    },
    progress: progress,
    total: total,
    periodStart: periodStart,
    addDays: addDays
  };
})(window);
