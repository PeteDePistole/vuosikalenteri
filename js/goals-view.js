/* ==========================================================================
   Tavoitteet-välilehti: kortit, tahtipalkki, tavoitteen muokkaus ja kirjaus.
   GoalsView.setup(container, context) – context() palauttaa { year, todayKey }
   GoalsView.render()
   ========================================================================== */
(function (global) {
  'use strict';

  var Store = global.GoalStore;
  var Palette = global.Palette;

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
    myohassa:  { label: 'Myöhässä', tone: 'warn' }
  };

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
      '<p class="goals-summary">' + summary(list.length, doneCount, ctx) + '</p></div>' +
      '<button class="pill-btn goals-new" data-new-goal>+ Uusi tavoite</button></div>';

    if (!list.length) {
      html += '<div class="goals-empty"><p class="goals-empty-title">Ei vielä tavoitteita vuodelle ' + ctx.year + '</p>' +
        '<p>Määrällinen tavoite kertyy kirjauksista, esim. <em>Juokse 500 km</em> tai <em>Lue 24 kirjaa</em>. ' +
        'Kertaluontoinen merkitään valmiiksi, esim. <em>Uusi passi</em>.</p>' +
        '<button class="pill-btn" data-new-goal>+ Lisää ensimmäinen tavoite</button></div>';
    } else {
      html += '<div class="goal-grid">' + list.map(function (x) { return card(x.g, x.p); }).join('') + '</div>';
    }
    host.innerHTML = html;
  }

  function summary(count, doneCount, ctx) {
    if (!count) return 'Aseta vuodelle tavoitteita ja seuraa, oletko aikataulussa.';
    var parts = [count === 1 ? '1 tavoite' : count + ' tavoitetta', doneCount + ' saavutettu'];
    var thisYear = ctx.todayKey.slice(0, 4) === String(ctx.year);
    if (thisYear) {
      var start = new Date(ctx.year, 0, 1), end = new Date(ctx.year + 1, 0, 1);
      var share = (parseKey(ctx.todayKey) - start + 86400000) / (end - start);
      parts.push('vuotta kulunut ' + Math.round(share * 100) + ' %');
    }
    return parts.join(' · ');
  }

  function card(g, p) {
    var st = STATUS[p.status];
    var html = '<article class="goal-card tone-' + st.tone + (p.status === 'valmis' ? ' is-done' : '') +
      '" data-goal-id="' + g.id + '" style="' + colors(g) + '">';

    if (g.kind === 'kerta') {
      html += '<button class="goal-check" data-toggle-done aria-pressed="' + !!g.done + '" aria-label="' +
        (g.done ? 'Merkitse keskeneräiseksi' : 'Merkitse valmiiksi') + '"><span></span></button>';
    }

    html += '<button class="goal-open" data-open-goal>' +
      '<div class="goal-top"><span class="goal-kind">' + (g.kind === 'kerta' ? 'Kertaluontoinen' : 'Määrällinen') +
      '</span><span class="goal-status">' + statusText(g, p) + '</span></div>' +
      '<h3 class="goal-title">' + escapeHtml(g.title) + '</h3>';

    if (g.kind === 'kerta') {
      html += '<div class="goal-bar is-time" title="Aikaa kulunut"><span class="goal-fill" style="width:' +
        (g.done ? 100 : Math.round(p.timeShare * 100)) + '%"></span></div>' +
        '<div class="goal-meta">' + kertaMeta(g, p) + '</div>';
    } else {
      var pct = g.target ? Math.round(p.sum / g.target * 100) : 0;
      html += '<div class="goal-figures"><strong>' + num(p.sum) + '</strong> / ' + withUnit(g.target, g) +
        '<span class="goal-pct">' + pct + ' %</span></div>' +
        '<div class="goal-bar"><span class="goal-fill" style="width:' + (p.share * 100).toFixed(1) + '%"></span>' +
        (p.status === 'valmis' || p.status === 'tulossa' ? '' :
          '<span class="goal-pace" style="left:' + (p.timeShare * 100).toFixed(1) + '%"></span>') + '</div>' +
        '<div class="goal-meta">' + maaraMeta(g, p) + '</div>';
    }
    html += '</button>';

    if (g.kind === 'maara' && p.status !== 'valmis') {
      html += '<button class="goal-log-btn" data-log-goal>+ Kirjaa</button>';
    }
    return html + '</article>';
  }

  function statusText(g, p) {
    if (p.status === 'tulossa') return 'Alkaa ' + dm(g.start);
    if (p.status === 'valmis' && g.kind === 'kerta') return 'Valmis ' + dm(g.done);
    if (p.status === 'myohassa') return 'Myöhässä ' + days(p.overdue);
    return STATUS[p.status].label;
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
    lines.push(period(g));
    return lines.map(escapeHtml).join('<br>');
  }

  function kertaMeta(g, p) {
    if (p.status === 'valmis') return 'Määräpäivä oli ' + dm(g.end);
    if (p.status === 'myohassa') return 'Määräpäivä oli ' + dmy(g.end);
    var left = p.daysLeft === 1 ? 'viimeinen päivä' : p.daysLeft + ' pv jäljellä';
    return 'Määräpäivä ' + dm(g.end) + ' · ' + left;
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
          '<div class="segment" role="radiogroup" aria-label="Tavoitteen tyyppi">' +
            '<button type="button" data-kind="maara" role="radio">Määrällinen</button>' +
            '<button type="button" data-kind="kerta" role="radio">Kertaluontoinen</button>' +
          '</div>' +
          '<div class="date-row" data-only="maara">' +
            '<label class="field"><span class="field-label">Tavoite</span>' +
              '<input id="gTarget" inputmode="decimal" placeholder="500"></label>' +
            '<label class="field"><span class="field-label">Yksikkö</span>' +
              '<input id="gUnit" maxlength="16" placeholder="km, kirjaa, kertaa"></label>' +
          '</div>' +
          '<div class="date-row">' +
            '<label class="field" data-only="maara"><span class="field-label">Alkaa</span>' +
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

  var current = null;

  function openEditor(goal) {
    var y = context().year;
    current = {
      id: goal ? goal.id : null,
      kind: goal ? goal.kind : 'maara',
      color: goal ? goal.color : nextColor(),
      log: goal ? goal.log.slice() : [],
      done: goal ? goal.done : null,
      created: goal ? goal.created : null
    };
    $('goalEditorTitle').textContent = goal ? 'Muokkaa tavoitetta' : 'Uusi tavoite';
    gTitle.value = goal ? goal.title : '';
    gTarget.value = goal && goal.target ? num(goal.target).replace(/\s/g, '') : '';
    gUnit.value = goal ? goal.unit : '';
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

  function refreshEditor() {
    form.querySelectorAll('[data-kind]').forEach(function (b) {
      var on = b.dataset.kind === current.kind;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-checked', String(on));
    });
    form.querySelectorAll('[data-only]').forEach(function (el) {
      el.hidden = el.dataset.only !== current.kind;
    });
    gEndLabel.textContent = current.kind === 'kerta' ? 'Määräpäivä' : 'Päättyy';
    gColors.querySelectorAll('.color-option').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.color === current.color);
    });
    renderLogList();
  }

  function renderLogList() {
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
    if (kind) { current.kind = kind.dataset.kind; gError.textContent = ''; refreshEditor(); return; }
    var col = e.target.closest('.color-option');
    if (col) { current.color = col.dataset.color; refreshEditor(); return; }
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
      done: current.done
    };
    if (current.kind === 'maara') {
      var target = parseNum(gTarget.value);
      if (!(target > 0)) { gError.textContent = 'Anna tavoitemäärä, esim. 500'; gTarget.focus(); return; }
      if (!gStart.value || !gEnd.value) { gError.textContent = 'Anna aikaväli'; return; }
      if (gEnd.value < gStart.value) { gError.textContent = 'Päättymispäivä on ennen alkua'; return; }
      goal.target = target;
      goal.unit = gUnit.value;
      goal.start = gStart.value;
      goal.end = gEnd.value;
    } else {
      var end = gEnd.value || y + '-12-31';
      goal.end = end;
      // Kertaluontoinen alkaa määräpäivän vuoden alusta (tai aiemmasta alusta, jos se on jo asetettu)
      var start = gStart.value && gStart.value <= end ? gStart.value : end.slice(0, 4) + '-01-01';
      goal.start = start.slice(0, 4) === end.slice(0, 4) ? start : end.slice(0, 4) + '-01-01';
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
    lAmount.value = num(last).replace(/\s/g, '');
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

  logForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var amount = parseNum(lAmount.value);
    if (!amount) { lInfo.textContent = 'Anna määrä'; lInfo.classList.add('is-error'); lAmount.focus(); return; }
    Store.addLog(logGoal.id, lDate.value || context().todayKey, amount);
    var id = logGoal.id;
    closeLog();
    render();
    var card = host.querySelector('[data-goal-id="' + id + '"]');
    if (card) {
      card.classList.remove('flash-soft');
      void card.offsetWidth;
      card.classList.add('flash-soft');
    }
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
    if (e.target.closest('[data-log-goal]')) { openLog(goal); return; }
    if (e.target.closest('[data-toggle-done]')) {
      Store.setDone(goal.id, goal.done ? null : context().todayKey);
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
