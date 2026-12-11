/* ==========================================================================
   Tavoitteet-välilehti: kortit, tahtipalkki, välietapit, tavat,
   tavoitteen muokkaus ja kirjaus.
   GoalsView.setup(container, context) – context() palauttaa { year, todayKey }
   GoalsView.render()
   ========================================================================== */
(function (global) {
  'use strict';

  var Store = global.GoalStore;
  var Palette = global.Palette;
  var FD = global.FinnishDays;

  var host = null;
  var context = null;

  var STATUS = {
    tulossa:   { label: 'Ei alkanut', tone: 'neutral' },
    edella:    { label: 'Edellä tahdista', tone: 'good' },
    tahdissa:  { label: 'Tahdissa', tone: 'good' },
    jaljessa:  { label: 'Jäljessä tahdista', tone: 'warn' },
    valmis:    { label: 'Saavutettu', tone: 'done' },
    paattynyt: { label: 'Päättyi', tone: 'neutral' },
    avoin:     { label: 'Kesken', tone: 'neutral' },
    myohassa:  { label: 'Myöhässä', tone: 'warn' },
    tapa:      { label: '', tone: 'neutral' }
  };

  var KIND_NAMES = { maara: 'Määrällinen', kerta: 'Kertaluontoinen', tapa: 'Toistuva tapa' };
  var WEEKDAYS = ['ma', 'ti', 'ke', 'to', 'pe', 'la', 'su'];
  var MONTHS_SHORT = ['tammi', 'helmi', 'maalis', 'huhti', 'touko', 'kesä', 'heinä', 'elo', 'syys', 'loka', 'marras', 'joulu'];

  // ---------- Apurit ----------

  function parseKey(key) {
    var p = key.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }

  function dm(key) {
    var d = parseKey(key);
    return d.getDate() + '.' + (d.getMonth() + 1) + '.';
  }

  function dmy(key) { return dm(key) + parseKey(key).getFullYear(); }

  function period(g) {
    var y = context().year;
    var fullYear = g.start === y + '-01-01' && g.end === y + '-12-31';
    if (fullYear) return 'koko vuosi';
    var sameYear = g.start.slice(0, 4) === g.end.slice(0, 4);
    return sameYear ? dm(g.start) + '–' + dm(g.end) : dmy(g.start) + '–' + dmy(g.end);
  }

  function num(n) {
    return Number(n).toLocaleString('fi-FI', { maximumFractionDigits: 1 });
  }

  function plainNum(n) { return num(n).replace(/\s/g, ''); }

  function parseNum(s) {
    var v = parseFloat(String(s).replace(/\s/g, '').replace(',', '.'));
    return isFinite(v) ? v : NaN;
  }

  function withUnit(n, g) { return num(n) + (g.unit ? ' ' + g.unit : ''); }

  function days(n) { return n === 1 ? '1 päivä' : n + ' päivää'; }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function colors(g) {
    return '--gc:' + Palette.colorValue(g.color, 'syva') + ';--gc-soft:' + Palette.colorValue(g.color, 'vaalea');
  }

  function perWord(g) { return g.per === 'kuukausi' ? 'kuukaudessa' : 'viikossa'; }
  function perThis(g) { return g.per === 'kuukausi' ? 'tässä kuussa' : 'tällä viikolla'; }

  // ---------- Näkymä ----------

  function render() {
    if (!host) return;
    var ctx = context();
    var list = Store.forYear(ctx.year).map(function (g) {
      return { g: g, p: Store.progress(g, ctx.todayKey) };
    });
    // Keskeneräiset ensin, saavutetut loppuun; muuten luontijärjestys
    list.sort(function (a, b) {
      var da = a.p.status === 'valmis' ? 1 : 0, db = b.p.status === 'valmis' ? 1 : 0;
      return da - db || a.g.created - b.g.created;
    });

    var doneCount = list.filter(function (x) { return x.p.status === 'valmis'; }).length;
    var html = '<div class="goals-head"><div><h2 class="goals-title">Tavoitteet ' + ctx.year + '</h2>' +
      '<p class="goals-summary">' + summary(list, doneCount, ctx) + '</p></div>' +
      '<button class="pill-btn goals-new" data-new-goal>+ Uusi tavoite</button></div>';

    if (!list.length) {
      html += '<div class="goals-empty"><p class="goals-empty-title">Ei vielä tavoitteita vuodelle ' + ctx.year + '</p>' +
        '<p>Määrällinen tavoite kertyy kirjauksista, esim. <em>Juokse 500 km</em>. ' +
        'Kertaluontoinen merkitään valmiiksi, esim. <em>Uusi passi</em>. ' +
        'Toistuva tapa kuitataan päivittäin, esim. <em>Sali 3 × viikossa</em>.</p>' +
        '<button class="pill-btn" data-new-goal>+ Lisää ensimmäinen tavoite</button></div>';
    } else {
      html += '<div class="goal-grid">' + list.map(function (x) { return card(x.g, x.p); }).join('') + '</div>';
    }
    host.innerHTML = html;
  }

  function summary(list, doneCount, ctx) {
    if (!list.length) return 'Aseta vuodelle tavoitteita ja seuraa, oletko aikataulussa.';
    var habits = list.filter(function (x) { return x.g.kind === 'tapa'; }).length;
    var goalsN = list.length - habits;
    var parts = [];
    if (goalsN) parts.push((goalsN === 1 ? '1 tavoite' : goalsN + ' tavoitetta') + ', ' + doneCount + ' saavutettu');
    if (habits) parts.push(habits === 1 ? '1 tapa' : habits + ' tapaa');
    var thisYear = ctx.todayKey.slice(0, 4) === String(ctx.year);
    if (thisYear) {
      var start = new Date(ctx.year, 0, 1), end = new Date(ctx.year + 1, 0, 1);
      var share = (parseKey(ctx.todayKey) - start + 86400000) / (end - start);
      parts.push('vuotta kulunut ' + Math.round(share * 100) + ' %');
    }
    return parts.join(' · ');
  }

  function card(g, p) {
    var tone = g.kind === 'tapa'
      ? (p.current && p.current.count >= g.freq && p.status === 'tapa' ? 'good' : 'neutral')
      : STATUS[p.status].tone;
    var html = '<article class="goal-card kind-' + g.kind + ' tone-' + tone + (p.status === 'valmis' ? ' is-done' : '') +
      '" data-goal-id="' + g.id + '" style="' + colors(g) + '">';

    if (g.kind === 'kerta') {
      html += '<button class="goal-check" data-toggle-done aria-pressed="' + !!g.done + '" aria-label="' +
        (g.done ? 'Merkitse keskeneräiseksi' : 'Merkitse valmiiksi') + '"><span></span></button>';
    }

    html += '<button class="goal-open" data-open-goal>' +
      '<div class="goal-top"><span class="goal-kind">' + KIND_NAMES[g.kind] +
      '</span><span class="goal-status">' + statusText(g, p) + '</span></div>' +
      '<h3 class="goal-title">' + escapeHtml(g.title) + '</h3>';

    if (g.kind === 'kerta') html += kertaBody(g, p);
    else if (g.kind === 'tapa') html += tapaHead(g, p);
    else html += maaraBody(g, p);
    html += '</button>';

    // Painikkeet, jotka eivät avaa muokkausta, ovat kortin avausalueen ulkopuolella
    if (g.kind === 'kerta' && g.steps.length) html += stepList(g);
    if (g.kind === 'tapa') html += tapaBody(g, p);
    if (g.kind === 'maara' && p.status !== 'valmis') {
      html += '<button class="goal-log-btn" data-log-goal>+ Kirjaa</button>';
    }
    return html + '</article>';
  }

  function statusText(g, p) {
    if (g.kind === 'tapa') {
      if (p.status === 'tulossa') return 'Alkaa ' + dm(g.start);
      if (p.status === 'paattynyt') return 'Päättyi';
      return p.current && p.current.count >= g.freq ? 'Tavoite täynnä' : perThis(g).charAt(0).toUpperCase() + perThis(g).slice(1);
    }
    if (p.status === 'tulossa') return 'Alkaa ' + dm(g.start);
    if (p.status === 'valmis' && g.kind === 'kerta') return 'Valmis ' + dm(g.done);
    if (p.status === 'myohassa') return 'Myöhässä ' + days(p.overdue);
    return STATUS[p.status].label;
  }

  // ----- Määrällinen -----

  function maaraBody(g, p) {
    var pct = g.target ? Math.round(p.sum / g.target * 100) : 0;
    var ticks = p.milestones.map(function (m) {
      var left = Math.min(100, m.step.amount / g.target * 100).toFixed(1);
      return '<span class="goal-tick is-' + m.state + '" style="left:' + left + '%" title="' +
        dm(m.step.date) + ': ' + withUnit(m.step.amount, g) + '"></span>';
    }).join('');
    return '<div class="goal-figures"><strong>' + num(p.sum) + '</strong> / ' + withUnit(g.target, g) +
      '<span class="goal-pct">' + pct + ' %</span></div>' +
      '<div class="goal-bar"><span class="goal-fill" style="width:' + (p.share * 100).toFixed(1) + '%"></span>' + ticks +
      (p.status === 'valmis' || p.status === 'tulossa' ? '' :
        '<span class="goal-pace" style="left:' + (p.timeShare * 100).toFixed(1) + '%"></span>') + '</div>' +
      '<div class="goal-meta">' + maaraMeta(g, p) + '</div>';
  }

  function maaraMeta(g, p) {
    var lines = [];
    if (p.status === 'edella' || p.status === 'jaljessa' || p.status === 'tahdissa') {
      lines.push(p.status === 'tahdissa'
        ? 'Tahdin mukaan nyt ' + withUnit(p.expected, g)
        : withUnit(Math.abs(p.diff), g) + (p.diff > 0 ? ' edellä' : ' jäljessä') + ' tahdista');
      if (p.remaining > 0) {
        lines.push(p.daysLeft > 7
          ? 'Jatkossa ' + withUnit(p.perWeek, g) + ' / viikko'
          : withUnit(p.remaining, g) + ' jäljellä, ' + days(p.daysLeft));
      }
    } else if (p.status === 'paattynyt') {
      lines.push('Toteutui ' + Math.round(p.sum / g.target * 100) + ' %');
    } else if (p.status === 'valmis') {
      var last = g.log.length ? g.log[g.log.length - 1].date : null;
      if (last) lines.push('Saavutettu ' + dm(last));
    }
    var html = lines.map(escapeHtml).join('<br>');
    if (p.milestones.length) html += (html ? '<br>' : '') + milestoneLine(g, p);
    return html + '<br>' + escapeHtml(period(g));
  }

  function milestoneLine(g, p) {
    var reached = p.milestones.filter(function (m) { return m.state === 'saavutettu' || m.state === 'myohassa'; }).length;
    var missed = p.milestones.filter(function (m) { return m.state === 'ohi'; }).length;
    var late = p.milestones.filter(function (m) { return m.state === 'myohassa'; }).length;
    var text = 'Välietapit ' + reached + '/' + p.milestones.length + (late ? ' (' + late + ' myöhässä)' : '');
    if (p.nextMilestone) {
      var n = p.nextMilestone;
      text += ' · seuraava ' + dm(n.step.date) + ' ' + withUnit(n.step.amount, g) +
        ' (puuttuu ' + withUnit(n.missing, g) + ')';
    }
    var html = escapeHtml(text);
    if (missed) html += ' · <span class="is-warn">' + missed + ' jäi saavuttamatta</span>';
    return html;
  }

  // ----- Kertaluontoinen -----

  function kertaBody(g, p) {
    var html = '<div class="goal-bar is-time" title="Aikaa kulunut"><span class="goal-fill" style="width:' +
      (g.done ? 100 : Math.round(p.timeShare * 100)) + '%"></span></div>' +
      '<div class="goal-meta">' + kertaMeta(g, p);
    if (p.stepsTotal) html += '<br>Välivaiheet ' + p.stepsDone + '/' + p.stepsTotal;
    return html + '</div>';
  }

  function kertaMeta(g, p) {
    if (p.status === 'valmis') return 'Määräpäivä oli ' + dm(g.end);
    if (p.status === 'myohassa') return 'Määräpäivä oli ' + dmy(g.end);
    var left = p.daysLeft === 1 ? 'viimeinen päivä' : p.daysLeft + ' pv jäljellä';
    return 'Määräpäivä ' + dm(g.end) + ' · ' + left;
  }

  function stepList(g) {
    var todayKey = context().todayKey;
    return '<ul class="step-list">' + g.steps.map(function (s) {
      var late = !s.done && s.date && s.date < todayKey;
      return '<li><button class="step-item' + (s.done ? ' is-done' : '') + '" data-step-id="' + s.id +
        '" aria-pressed="' + s.done + '"><span class="step-box"></span><span class="step-name">' +
        escapeHtml(s.title) + '</span>' +
        (s.date ? '<span class="step-date' + (late ? ' is-warn' : '') + '">' + dm(s.date) + '</span>' : '') +
        '</button></li>';
    }).join('') + '</ul>';
  }

  // ----- Toistuva tapa -----

  function tapaHead(g, p) {
    var count = p.current ? p.current.count : 0;
    var streakUnit = g.per === 'kuukausi' ? 'kk' : 'vk';
    return '<div class="goal-figures"><strong>' + count + '</strong> / ' + g.freq + ' ' + perThis(g) +
      (p.streak ? '<span class="goal-pct">Putki ' + p.streak + ' ' + streakUnit + '</span>' : '') + '</div>';
  }

  function tapaBody(g, p) {
    var ctx = context();
    // Viikon kuittauspallot: viikko, jolla tämä päivä on (rajattuna tavan aikaväliin)
    var monday = Store.periodStart(p.ref, 'viikko');
    var dots = '';
    for (var i = 0; i < 7; i++) {
      var key = Store.addDays(monday, i);
      var on = g.checks.indexOf(key) >= 0;
      var disabled = key > ctx.todayKey || key < g.start || key > g.end;
      dots += '<button class="habit-day' + (on ? ' is-on' : '') + (key === ctx.todayKey ? ' is-today' : '') +
        '" data-check="' + key + '"' + (disabled ? ' disabled' : '') + ' aria-pressed="' + on +
        '" aria-label="' + WEEKDAYS[i] + ' ' + dm(key) + '">' + WEEKDAYS[i] + '</button>';
    }

    // Vuoden jaksot nauhana
    var y = String(ctx.year);
    var cells = p.periods.filter(function (q) {
      return q.end.slice(0, 4) >= y && q.start.slice(0, 4) <= y;
    }).map(function (q) {
      var share = Math.min(1, q.count / g.freq);
      var label = (g.per === 'kuukausi' ? MONTHS_SHORT[parseKey(q.start).getMonth()] : 'vk ' + FD.isoWeek(parseKey(q.start))) +
        ': ' + q.count + '/' + g.freq;
      var style = q.state === 'ok' ? '' : ' style="--fill:' + Math.round(share * 100) + '%"';
      return '<span class="habit-cell is-' + q.state + '"' + style + ' title="' + label + '"></span>';
    }).join('');

    var meta = g.freq + ' × ' + perWord(g) + ' · ' + period(g);
    if (p.judged) {
      meta = 'Onnistuneet ' + (g.per === 'kuukausi' ? 'kuukaudet' : 'viikot') + ' ' + p.okCount + '/' + p.judged +
        ' (' + Math.round(p.okCount / p.judged * 100) + ' %)<br>' + meta;
    }

    return '<div class="habit-week">' + dots + '</div>' +
      '<div class="habit-strip' + (g.per === 'kuukausi' ? ' is-months' : '') + '">' + cells + '</div>' +
      '<div class="goal-meta habit-meta">' + meta + '</div>';
  }

  // ---------- Tavoitteen muokkaus ----------

  var sheetHtml =
    '<form class="sheet" id="goalEditor" autocomplete="off" role="dialog" aria-labelledby="goalEditorTitle">' +
      '<div class="sheet-head">' +
        '<button type="button" class="text-btn" data-action="cancel">Peruuta</button>' +
        '<h2 id="goalEditorTitle">Uusi tavoite</h2>' +
        '<button type="submit" class="text-btn is-strong">Tallenna</button>' +
      '</div>' +
      '<div class="sheet-body">' +
        '<div class="sheet-col">' +
          '<input id="gTitle" class="title-input" maxlength="60" placeholder="Esim. Juokse 500 km" enterkeyhint="done">' +
          '<div class="segment segment-3" role="radiogroup" aria-label="Tavoitteen tyyppi">' +
            '<button type="button" data-kind="maara" role="radio">Määrällinen</button>' +
            '<button type="button" data-kind="kerta" role="radio">Kertaluontoinen</button>' +
            '<button type="button" data-kind="tapa" role="radio">Toistuva tapa</button>' +
          '</div>' +
          '<div class="date-row" data-only="maara">' +
            '<label class="field"><span class="field-label">Tavoite</span>' +
              '<input id="gTarget" inputmode="decimal" placeholder="500"></label>' +
            '<label class="field"><span class="field-label">Yksikkö</span>' +
              '<input id="gUnit" maxlength="16" placeholder="km, kirjaa, kertaa"></label>' +
          '</div>' +
          '<div class="date-row" data-only="tapa">' +
            '<label class="field"><span class="field-label">Kertaa</span>' +
              '<input id="gFreq" inputmode="numeric" placeholder="3"></label>' +
            '<label class="field"><span class="field-label">Jaksossa</span>' +
              '<select id="gPer"><option value="viikko">viikossa</option><option value="kuukausi">kuukaudessa</option></select></label>' +
          '</div>' +
          '<div class="date-row">' +
            '<label class="field" data-only="maara tapa"><span class="field-label">Alkaa</span>' +
              '<input type="date" id="gStart"></label>' +
            '<label class="field"><span class="field-label" id="gEndLabel">Päättyy</span>' +
              '<input type="date" id="gEnd"></label>' +
          '</div>' +
          '<div class="duration" id="gError"></div>' +
          '<textarea id="gNote" rows="2" maxlength="300" placeholder="Muistiinpano (valinnainen)"></textarea>' +
        '</div>' +
        '<div class="sheet-col">' +
          '<span class="field-label">Väri</span>' +
          '<div class="color-grid" id="gColors"></div>' +
          '<div class="log-block" data-only="maara kerta">' +
            '<div class="block-head"><span class="field-label" id="gStepsLabel">Välietapit</span>' +
              '<span class="block-actions">' +
                '<button type="button" class="text-btn small" data-only="maara" data-steps-even>Tasaiset</button>' +
                '<button type="button" class="text-btn small" data-add-step>+ Lisää</button>' +
              '</span></div>' +
            '<ul class="log-list step-edit" id="gSteps"></ul>' +
          '</div>' +
          '<div class="log-block" data-only="maara">' +
            '<span class="field-label">Kirjaukset</span>' +
            '<ul class="log-list" id="gLog"></ul>' +
          '</div>' +
          '<button type="button" class="delete-btn" data-action="delete">Poista tavoite</button>' +
        '</div>' +
      '</div>' +
    '</form>';

  var logHtml =
    '<form class="sheet sheet-small" id="goalLog" autocomplete="off" role="dialog" aria-labelledby="goalLogTitle">' +
      '<div class="sheet-head">' +
        '<button type="button" class="text-btn" data-action="cancel">Peruuta</button>' +
        '<h2 id="goalLogTitle">Kirjaa</h2>' +
        '<button type="submit" class="text-btn is-strong">Lisää</button>' +
      '</div>' +
      '<div class="sheet-body single">' +
        '<div class="date-row">' +
          '<label class="field"><span class="field-label" id="lAmountLabel">Määrä</span>' +
            '<input id="lAmount" inputmode="decimal" enterkeyhint="done"></label>' +
          '<label class="field"><span class="field-label">Päivä</span>' +
            '<input type="date" id="lDate"></label>' +
        '</div>' +
        '<div class="duration" id="lInfo"></div>' +
      '</div>' +
    '</form>';

  var editorBackdrop = document.createElement('div');
  editorBackdrop.className = 'sheet-backdrop';
  editorBackdrop.hidden = true;
  editorBackdrop.innerHTML = sheetHtml;
  var logBackdrop = document.createElement('div');
  logBackdrop.className = 'sheet-backdrop';
  logBackdrop.hidden = true;
  logBackdrop.innerHTML = logHtml;
  document.body.appendChild(editorBackdrop);
  document.body.appendChild(logBackdrop);

  var form = editorBackdrop.querySelector('form');
  var $ = function (id) { return document.getElementById(id); };
  var gTitle = $('gTitle'), gTarget = $('gTarget'), gUnit = $('gUnit'), gStart = $('gStart'), gEnd = $('gEnd');
  var gFreq = $('gFreq'), gPer = $('gPer'), gSteps = $('gSteps');
  var gNote = $('gNote'), gError = $('gError'), gColors = $('gColors'), gLog = $('gLog'), gEndLabel = $('gEndLabel');
  var deleteBtn = form.querySelector('[data-action="delete"]');

  Palette.COLORS.forEach(function (c) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'color-option';
    b.dataset.color = c.id;
    b.innerHTML = '<span class="swatch"></span><span class="color-name">' + c.name + '</span>';
    b.querySelector('.swatch').style.background = Palette.colorValue(c.id, 'perus');
    gColors.appendChild(b);
  });

  var PLACEHOLDERS = { maara: 'Esim. Juokse 500 km', kerta: 'Esim. Uusi passi', tapa: 'Esim. Kuntosali' };

  var current = null;

  function openEditor(goal) {
    var ctx = context();
    var y = ctx.year;
    current = {
      id: goal ? goal.id : null,
      kind: goal ? goal.kind : 'maara',
      color: goal ? goal.color : nextColor(),
      log: goal ? (goal.log || []).slice() : [],
      steps: goal ? (goal.steps || []).map(function (s) { return Object.assign({}, s); }) : [],
      checks: goal ? (goal.checks || []).slice() : [],
      done: goal ? goal.done : null,
      created: goal ? goal.created : null
    };
    $('goalEditorTitle').textContent = goal ? 'Muokkaa tavoitetta' : 'Uusi tavoite';
    gTitle.value = goal ? goal.title : '';
    gTarget.value = goal && goal.target ? plainNum(goal.target) : '';
    gUnit.value = goal ? goal.unit : '';
    gFreq.value = goal && goal.freq ? goal.freq : '';
    gPer.value = goal && goal.per ? goal.per : 'viikko';
    gStart.value = goal ? goal.start : y + '-01-01';
    gEnd.value = goal ? goal.end : y + '-12-31';
    gNote.value = goal ? goal.note : '';
    gError.textContent = '';
    deleteBtn.hidden = !goal;
    refreshEditor();
    editorBackdrop.hidden = false;
  }

  // Uudelle tavoitteelle väri, jota vuoden tavoitteissa on käytetty vähiten
  function nextColor() {
    var used = {};
    Store.forYear(context().year).forEach(function (g) { used[g.color] = (used[g.color] || 0) + 1; });
    var order = ['salvia', 'usva', 'persikka', 'laventeli', 'ruusu', 'minttu', 'hiekka', 'sini', 'oliivi', 'kivi'];
    var best = order[0];
    order.forEach(function (c) { if ((used[c] || 0) < (used[best] || 0)) best = c; });
    return best;
  }

  function setKind(kind) {
    var ctx = context();
    // Uusi tapa alkaa oletuksena tältä viikolta, jotta menneet viikot eivät näy epäonnistuneina
    if (!current.id && kind === 'tapa' && current.kind !== 'tapa' &&
        gStart.value === ctx.year + '-01-01' && ctx.todayKey.slice(0, 4) === String(ctx.year)) {
      gStart.value = Store.periodStart(ctx.todayKey, 'viikko');
    } else if (!current.id && current.kind === 'tapa' && kind !== 'tapa') {
      gStart.value = ctx.year + '-01-01';
    }
    if (current.kind !== kind) current.steps = [];
    current.kind = kind;
    gError.textContent = '';
    refreshEditor();
  }

  function refreshEditor() {
    form.querySelectorAll('[data-kind]').forEach(function (b) {
      var on = b.dataset.kind === current.kind;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-checked', String(on));
    });
    form.querySelectorAll('[data-only]').forEach(function (el) {
      el.hidden = el.dataset.only.split(' ').indexOf(current.kind) < 0;
    });
    gEndLabel.textContent = current.kind === 'kerta' ? 'Määräpäivä' : 'Päättyy';
    gTitle.placeholder = PLACEHOLDERS[current.kind];
    $('gStepsLabel').textContent = current.kind === 'kerta' ? 'Välivaiheet' : 'Välietapit';
    gColors.querySelectorAll('.color-option').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.color === current.color);
    });
    renderSteps();
    renderLogList();
  }

  // ----- Välietapit muokkaimessa -----

  function renderSteps() {
    if (current.kind === 'tapa') { gSteps.innerHTML = ''; return; }
    if (!current.steps.length) {
      gSteps.innerHTML = '<li class="log-empty">' + (current.kind === 'kerta'
        ? 'Pilko tavoite vaiheisiin, esim. Valokuva, Ajanvaraus, Nouto.'
        : 'Esim. 250 km 30.6. mennessä. "Tasaiset" jakaa tavoitteen neljään osaan.') + '</li>';
      return;
    }
    gSteps.innerHTML = current.steps.map(function (s) {
      var main = current.kind === 'kerta'
        ? '<input class="step-input" data-field="title" maxlength="40" placeholder="Vaihe" value="' + escapeHtml(s.title) + '">'
        : '<input class="step-input step-amount" data-field="amount" inputmode="decimal" placeholder="Määrä" value="' +
          (s.amount ? plainNum(s.amount) : '') + '">';
      return '<li data-step="' + s.id + '">' + main +
        '<input type="date" class="step-input step-date" data-field="date" value="' + (s.date || '') + '">' +
        '<button type="button" class="log-del" data-del-step aria-label="Poista">&times;</button></li>';
    }).join('');
  }

  function stepId() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  // Määrä, joka tasaisella tahdilla on kertynyt päivään key mennessä
  function linearAmount(key) {
    var target = parseNum(gTarget.value);
    if (!(target > 0) || !gStart.value || !gEnd.value) return null;
    var span = (parseKey(gEnd.value) - parseKey(gStart.value)) / 86400000 + 1;
    var el = (parseKey(key) - parseKey(gStart.value)) / 86400000 + 1;
    var v = target * Math.min(1, Math.max(0, el / span));
    return v >= 10 ? Math.round(v) : Math.round(v * 10) / 10;
  }

  function evenSteps() {
    if (!gStart.value || !gEnd.value || gEnd.value <= gStart.value) return;
    if (!(parseNum(gTarget.value) > 0)) { gError.textContent = 'Anna ensin tavoitemäärä'; gTarget.focus(); return; }
    var s = parseKey(gStart.value), e = parseKey(gEnd.value);
    var list = [];
    for (var i = 1; i <= 3; i++) {
      var d = new Date(s.getTime() + (e - s) * i / 4);
      // Pyöristä lähimpään kuun loppuun, jos se on lähellä (esim. 31.3., 30.6., 30.9.)
      var monthEnd = new Date(d.getFullYear(), d.getMonth() + 1, 0);
      var prevEnd = new Date(d.getFullYear(), d.getMonth(), 0);
      if ((monthEnd - d) / 86400000 <= 3) d = monthEnd;
      else if ((d - prevEnd) / 86400000 <= 3 && prevEnd >= s) d = prevEnd;
      var key = FD.dateKey(d);
      list.push({ id: stepId(), title: '', date: key, amount: linearAmount(key), done: false });
    }
    current.steps = list;
    gError.textContent = '';
    renderSteps();
  }

  function addStep() {
    if (current.kind === 'kerta') {
      current.steps.push({ id: stepId(), title: '', date: '', amount: null, done: false });
      renderSteps();
      var inputs = gSteps.querySelectorAll('[data-field="title"]');
      if (inputs.length) inputs[inputs.length - 1].focus();
      return;
    }
    // Määrällinen: seuraava kuukauden loppu viimeisen välietapin jälkeen
    var last = current.steps.length ? current.steps[current.steps.length - 1].date : null;
    var base = last ? parseKey(last) : parseKey(gStart.value || context().todayKey);
    var d = new Date(base.getFullYear(), base.getMonth() + (last ? 2 : 3), 0);
    var key = FD.dateKey(d);
    if (gEnd.value && key > gEnd.value) key = gEnd.value;
    current.steps.push({ id: stepId(), title: '', date: key, amount: linearAmount(key), done: false });
    renderSteps();
  }

  gSteps.addEventListener('input', function (e) {
    var input = e.target.closest('[data-field]');
    if (!input) return;
    var id = input.closest('[data-step]').dataset.step;
    current.steps.forEach(function (s) {
      if (s.id !== id) return;
      if (input.dataset.field === 'amount') s.amount = parseNum(input.value) || null;
      else s[input.dataset.field] = input.value;
    });
  });

  function renderLogList() {
    if (current.kind !== 'maara') { gLog.innerHTML = ''; return; }
    if (!current.log.length) {
      gLog.innerHTML = '<li class="log-empty">Ei kirjauksia. Lisää niitä kortin Kirjaa-painikkeella.</li>';
      return;
    }
    var unit = gUnit.value.trim();
    gLog.innerHTML = current.log.slice().reverse().map(function (l) {
      return '<li><span>' + dmy(l.date) + '</span><span class="log-amount">' + num(l.amount) +
        (unit ? ' ' + escapeHtml(unit) : '') + '</span>' +
        '<button type="button" class="log-del" data-log-id="' + l.id + '" aria-label="Poista kirjaus">&times;</button></li>';
    }).join('');
  }

  form.addEventListener('click', function (e) {
    var kind = e.target.closest('[data-kind]');
    if (kind) { setKind(kind.dataset.kind); return; }
    var col = e.target.closest('.color-option');
    if (col) { current.color = col.dataset.color; refreshEditor(); return; }
    if (e.target.closest('[data-add-step]')) { addStep(); return; }
    if (e.target.closest('[data-steps-even]')) { evenSteps(); return; }
    var delStep = e.target.closest('[data-del-step]');
    if (delStep) {
      var sid = delStep.closest('[data-step]').dataset.step;
      current.steps = current.steps.filter(function (s) { return s.id !== sid; });
      renderSteps();
      return;
    }
    var del = e.target.closest('[data-log-id]');
    if (del) {
      current.log = current.log.filter(function (l) { return l.id !== del.dataset.logId; });
      renderLogList();
      return;
    }
    var action = e.target.closest('[data-action]');
    if (!action) return;
    if (action.dataset.action === 'cancel') closeEditor();
    if (action.dataset.action === 'delete' && current.id) {
      if (!global.confirm('Poistetaanko tavoite "' + (gTitle.value.trim() || 'Nimetön') + '"?')) return;
      Store.remove(current.id);
      closeEditor();
      render();
    }
  });

  gUnit.addEventListener('input', renderLogList);

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var title = gTitle.value.trim();
    if (!title) { gError.textContent = 'Anna tavoitteelle nimi'; gTitle.focus(); return; }
    var y = context().year;
    var goal = {
      id: current.id,
      created: current.created,
      title: title,
      kind: current.kind,
      color: current.color,
      note: gNote.value,
      log: current.log,
      steps: current.steps,
      checks: current.checks,
      done: current.done
    };
    if (current.kind === 'maara' || current.kind === 'tapa') {
      if (current.kind === 'maara') {
        var target = parseNum(gTarget.value);
        if (!(target > 0)) { gError.textContent = 'Anna tavoitemäärä, esim. 500'; gTarget.focus(); return; }
        goal.target = target;
        goal.unit = gUnit.value;
      } else {
        var freq = Math.round(parseNum(gFreq.value));
        var max = gPer.value === 'kuukausi' ? 31 : 7;
        if (!(freq >= 1 && freq <= max)) {
          gError.textContent = 'Anna kertojen määrä väliltä 1–' + max; gFreq.focus(); return;
        }
        goal.freq = freq;
        goal.per = gPer.value;
      }
      if (!gStart.value || !gEnd.value) { gError.textContent = 'Anna aikaväli'; return; }
      if (gEnd.value < gStart.value) { gError.textContent = 'Päättymispäivä on ennen alkua'; return; }
      goal.start = gStart.value;
      goal.end = gEnd.value;
    } else {
      var end = gEnd.value || y + '-12-31';
      goal.end = end;
      // Kertaluontoinen alkaa määräpäivän vuoden alusta (tai aiemmin asetetusta alusta samana vuonna)
      var start = gStart.value && gStart.value <= end ? gStart.value : end.slice(0, 4) + '-01-01';
      goal.start = start.slice(0, 4) === end.slice(0, 4) ? start : end.slice(0, 4) + '-01-01';
      // Kaikki välivaiheet valmiina = tavoite valmis
      var steps = current.steps.filter(function (s) { return s.title.trim(); });
      if (steps.length && steps.every(function (s) { return s.done; }) && !goal.done) goal.done = context().todayKey;
    }
    Store.save(goal);
    closeEditor();
    render();
  });

  function closeEditor() {
    editorBackdrop.hidden = true;
    current = null;
    if (document.activeElement) document.activeElement.blur();
  }

  // ---------- Kirjaus ----------

  var logForm = logBackdrop.querySelector('form');
  var lAmount = $('lAmount'), lDate = $('lDate'), lInfo = $('lInfo');
  var logGoal = null;

  function openLog(goal) {
    logGoal = goal;
    var ctx = context();
    $('goalLogTitle').textContent = goal.title;
    $('lAmountLabel').textContent = goal.unit ? 'Määrä (' + goal.unit + ')' : 'Määrä';
    var last = goal.log.length ? goal.log[goal.log.length - 1].amount : 1;
    lAmount.value = plainNum(last);
    // Päivä: tänään, jos se osuu tavoitteen aikavälille; muuten lähin reuna
    var d = ctx.todayKey;
    if (d < goal.start) d = goal.start;
    if (d > goal.end) d = goal.end;
    lDate.value = d;
    lInfo.classList.remove('is-error');
    lInfo.textContent = 'Nyt ' + num(Store.total(goal)) + ' / ' + withUnit(goal.target, goal);
    logBackdrop.hidden = false;
    lAmount.focus();
    lAmount.select();
  }

  function closeLog() {
    logBackdrop.hidden = true;
    logGoal = null;
    if (document.activeElement) document.activeElement.blur();
  }

  function flash(id) {
    var card = host.querySelector('[data-goal-id="' + id + '"]');
    if (!card) return;
    card.classList.remove('flash-soft');
    void card.offsetWidth;
    card.classList.add('flash-soft');
  }

  logForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var amount = parseNum(lAmount.value);
    if (!amount) { lInfo.textContent = 'Anna määrä'; lInfo.classList.add('is-error'); lAmount.focus(); return; }
    Store.addLog(logGoal.id, lDate.value || context().todayKey, amount);
    var id = logGoal.id;
    closeLog();
    render();
    flash(id);
  });

  logForm.addEventListener('click', function (e) {
    if (e.target.closest('[data-action="cancel"]')) closeLog();
  });

  [editorBackdrop, logBackdrop].forEach(function (b) {
    b.addEventListener('pointerdown', function (e) {
      if (e.target !== b) return;
      if (b === logBackdrop) closeLog(); else closeEditor();
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!logBackdrop.hidden) closeLog();
    else if (!editorBackdrop.hidden) closeEditor();
  });

  // ---------- Korttien painikkeet ----------

  function onHostClick(e) {
    if (e.target.closest('[data-new-goal]')) { openEditor(null); return; }
    var cardEl = e.target.closest('[data-goal-id]');
    if (!cardEl) return;
    var goal = Store.get(cardEl.dataset.goalId);
    if (!goal) return;
    var todayKey = context().todayKey;
    if (e.target.closest('[data-log-goal]')) { openLog(goal); return; }
    if (e.target.closest('[data-toggle-done]')) {
      Store.setDone(goal.id, goal.done ? null : todayKey);
      render();
      return;
    }
    var step = e.target.closest('[data-step-id]');
    if (step) {
      Store.toggleStep(goal.id, step.dataset.stepId, todayKey);
      render();
      return;
    }
    var check = e.target.closest('[data-check]');
    if (check) {
      if (check.disabled) return;
      Store.toggleCheck(goal.id, check.dataset.check);
      render();
      return;
    }
    if (e.target.closest('[data-open-goal]')) openEditor(goal);
  }

  global.GoalsView = {
    setup: function (container, ctx) {
      host = container;
      context = ctx;
      host.addEventListener('click', onHostClick);
    },
    render: render,
    isOpen: function () { return !editorBackdrop.hidden || !logBackdrop.hidden; }
  };
})(window);
