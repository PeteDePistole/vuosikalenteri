/* ==========================================================================
   Tavoitteiden tallennus (localStorage) ja etenemisen laskenta.
   Tavoite:
   { id, title, kind: 'maara' | 'kerta', color, target, unit,
     start: 'YYYY-MM-DD', end: 'YYYY-MM-DD', note,
     log: [{ id, date, amount }],   // määrälliset
     done: 'YYYY-MM-DD' | null }    // kertaluontoiset
   ========================================================================== */
(function (global) {
  'use strict';

  var KEY = 'vk.goals.v1';
  var DAY = 86400000;

  function load() {
    try {
      var data = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(data) ? data : [];
    } catch (e) {
      return [];
    }
  }

  var goals = load();

  function persist() { localStorage.setItem(KEY, JSON.stringify(goals)); }

  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function parseKey(key) {
    var p = key.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }

  function normalize(g) {
    var kind = g.kind === 'kerta' ? 'kerta' : 'maara';
    var start = g.start, end = g.end || g.start;
    if (end < start) { var t = start; start = end; end = t; }
    var target = Number(g.target);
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
      created: g.created || Date.now()
    };
  }

  function find(id) {
    for (var i = 0; i < goals.length; i++) if (goals[i].id === id) return i;
    return -1;
  }

  // ---------- Laskenta ----------

  function daysBetween(a, b) { return Math.round((parseKey(b) - parseKey(a)) / DAY); }

  function total(g) {
    return g.log.reduce(function (s, l) { return s + (Number(l.amount) || 0); }, 0);
  }

  /*
   * Palauttaa tavoitteen tilan päivänä todayKey:
   *  status: 'tulossa' | 'edella' | 'tahdissa' | 'jaljessa' | 'valmis' | 'paattynyt' | 'avoin' | 'myohassa'
   */
  function progress(g, todayKey) {
    var span = daysBetween(g.start, g.end) + 1;
    var elapsed = Math.min(span, Math.max(0, daysBetween(g.start, todayKey) + 1));
    var timeShare = elapsed / span;
    var daysLeft = Math.max(0, daysBetween(todayKey, g.end) + 1);

    if (g.kind === 'kerta') {
      var status = g.done ? 'valmis' : todayKey > g.end ? 'myohassa' : 'avoin';
      return {
        status: status,
        share: g.done ? 1 : 0,
        timeShare: timeShare,
        daysLeft: daysLeft,
        overdue: status === 'myohassa' ? daysBetween(g.end, todayKey) : 0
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
      perWeek: weeksLeft > 0 ? Math.max(0, target - sum) / Math.max(weeksLeft, 1) : 0
    };
  }

  function inYear(g, year) {
    return g.start <= year + '-12-31' && g.end >= year + '-01-01';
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
      var i = find(id);
      if (i < 0) return null;
      goals[i].log.push({ id: newId(), date: date, amount: amount });
      goals[i].log.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
      persist();
      return goals[i];
    },
    removeLog: function (id, logId) {
      var i = find(id);
      if (i < 0) return null;
      goals[i].log = goals[i].log.filter(function (l) { return l.id !== logId; });
      persist();
      return goals[i];
    },
    setDone: function (id, date) {
      var i = find(id);
      if (i < 0) return null;
      goals[i].done = date || null;
      persist();
      return goals[i];
    },
    progress: progress,
    total: total
  };
})(window);
