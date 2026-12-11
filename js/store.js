/* ==========================================================================
   Merkintöjen tallennus laitteelle (localStorage).
   Merkintä: { id, title, type, shade, start: 'YYYY-MM-DD', end: 'YYYY-MM-DD', note }
   ========================================================================== */
(function (global) {
  'use strict';

  var KEY = 'vk.entries.v1';

  function load() {
    try {
      var data = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(data) ? data : [];
    } catch (e) {
      return [];
    }
  }

  var entries = load();

  function persist() {
    localStorage.setItem(KEY, JSON.stringify(entries));
  }

  function newId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function normalize(e) {
    var start = e.start, end = e.end || e.start;
    if (end < start) { var t = start; start = end; end = t; }
    return {
      id: e.id || newId(),
      title: String(e.title || '').trim(),
      type: e.type || 'muu',
      shade: e.shade || 'perus',
      start: start,
      end: end,
      note: String(e.note || '').trim()
    };
  }

  global.EntryStore = {
    all: function () { return entries.slice(); },
    get: function (id) {
      for (var i = 0; i < entries.length; i++) if (entries[i].id === id) return entries[i];
      return null;
    },
    save: function (entry) {
      var e = normalize(entry);
      var idx = entries.findIndex(function (x) { return x.id === e.id; });
      if (idx >= 0) entries[idx] = e; else entries.push(e);
      persist();
      return e;
    },
    remove: function (id) {
      entries = entries.filter(function (x) { return x.id !== id; });
      persist();
    }
  };
})(window);
