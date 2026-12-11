/* ==========================================================================
   Merkinnän luonti- ja muokkausikkuna.
   Editor.open(entry, { onSave(entry), onDelete(id) })
   ========================================================================== */
(function (global) {
  'use strict';

  var Palette = global.Palette;

  var backdrop = document.getElementById('editorBackdrop');
  var form = document.getElementById('editor');
  var heading = document.getElementById('editorTitle');
  var fTitle = document.getElementById('fTitle');
  var fStart = document.getElementById('fStart');
  var fEnd = document.getElementById('fEnd');
  var fNote = document.getElementById('fNote');
  var fDuration = document.getElementById('fDuration');
  var typeGrid = document.getElementById('fTypes');
  var shadeRow = document.getElementById('fShades');
  var deleteBtn = form.querySelector('[data-action="delete"]');

  var current = null;
  var handlers = {};

  // Tyyppipainikkeet
  Palette.TYPES.forEach(function (t) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'type-chip';
    b.dataset.type = t.id;
    b.innerHTML = '<span class="swatch"></span><span>' + t.name + '</span>';
    b.querySelector('.swatch').style.background = Palette.color(t.id, 'perus');
    typeGrid.appendChild(b);
  });

  // Sävypainikkeet
  Palette.SHADES.forEach(function (s) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'shade-chip';
    b.dataset.shade = s.id;
    b.setAttribute('aria-label', s.name);
    b.innerHTML = '<span class="swatch"></span><span>' + s.name + '</span>';
    shadeRow.appendChild(b);
  });

  function refreshChips() {
    typeGrid.querySelectorAll('.type-chip').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.type === current.type);
    });
    shadeRow.querySelectorAll('.shade-chip').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.shade === current.shade);
      b.querySelector('.swatch').style.background = Palette.color(current.type, b.dataset.shade);
    });
    fTitle.placeholder = Palette.getType(current.type).name;
  }

  function refreshDuration() {
    var s = fStart.value, e = fEnd.value;
    if (!s || !e) { fDuration.textContent = ''; return; }
    var a = new Date(s), b = new Date(e);
    var days = Math.round((b - a) / 86400000) + 1;
    if (days < 1) { fDuration.textContent = 'Päättymispäivä on ennen alkua'; fDuration.classList.add('is-error'); return; }
    fDuration.classList.remove('is-error');
    fDuration.textContent = days === 1 ? '1 päivä' : days + ' päivää';
  }

  typeGrid.addEventListener('click', function (e) {
    var b = e.target.closest('.type-chip');
    if (!b) return;
    current.type = b.dataset.type;
    refreshChips();
  });

  shadeRow.addEventListener('click', function (e) {
    var b = e.target.closest('.shade-chip');
    if (!b) return;
    current.shade = b.dataset.shade;
    refreshChips();
  });

  fStart.addEventListener('change', function () {
    if (fEnd.value && fEnd.value < fStart.value) fEnd.value = fStart.value;
    refreshDuration();
  });
  fEnd.addEventListener('change', refreshDuration);

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!fStart.value) return;
    var end = fEnd.value || fStart.value;
    if (end < fStart.value) { refreshDuration(); return; }
    var entry = {
      id: current.id,
      title: fTitle.value.trim() || Palette.getType(current.type).name,
      type: current.type,
      shade: current.shade,
      start: fStart.value,
      end: end,
      note: fNote.value
    };
    close();
    if (handlers.onSave) handlers.onSave(entry);
  });

  form.addEventListener('click', function (e) {
    var action = e.target.closest('[data-action]');
    if (!action) return;
    if (action.dataset.action === 'cancel') close();
    if (action.dataset.action === 'delete' && current.id) {
      var name = fTitle.value.trim() || Palette.getType(current.type).name;
      if (!global.confirm('Poistetaanko merkintä "' + name + '"?')) return;
      var id = current.id;
      close();
      if (handlers.onDelete) handlers.onDelete(id);
    }
  });

  backdrop.addEventListener('pointerdown', function (e) {
    if (e.target === backdrop) close();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !backdrop.hidden) close();
  });

  function open(entry, h) {
    handlers = h || {};
    current = {
      id: entry.id || null,
      type: entry.type || 'loma',
      shade: entry.shade || 'perus'
    };
    heading.textContent = entry.id ? 'Muokkaa merkintää' : 'Uusi merkintä';
    fTitle.value = entry.id ? (entry.title || '') : '';
    fStart.value = entry.start;
    fEnd.value = entry.end || entry.start;
    fNote.value = entry.note || '';
    deleteBtn.hidden = !entry.id;
    refreshChips();
    refreshDuration();
    backdrop.hidden = false;
  }

  function close() {
    backdrop.hidden = true;
    current = null;
    if (document.activeElement) document.activeElement.blur();
  }

  global.Editor = {
    open: open,
    close: close,
    isOpen: function () { return !backdrop.hidden; }
  };
})(window);
