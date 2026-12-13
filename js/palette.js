/* ==========================================================================
   Merkintöjen värit – yksi yhtenäinen värikartta.
   Kaikki värit jakavat saman vaaleuden (L) ja hillityn kylläisyyden (C);
   ne eroavat vain sävykulmaltaan (H). Näin värit pysyvät samaa perhettä.
   Sävyt (vaalea / perus / syvä) muuttavat vain vaaleutta.
   Jokaiselle tyypille voi valita oman värin kymmenestä vaihtoehdosta.
   ========================================================================== */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'vk.typeColors.v1';

  // Värikartan yhteiset arvot
  var MAP = {
    chroma: 0.045,
    shades: {
      vaalea: { l: 0.91, c: 0.75 },  // c = kerroin perus-kylläisyyteen
      perus:  { l: 0.85, c: 1 },
      syva:   { l: 0.78, c: 1.15 }
    }
  };

  // Tumma teema: sama kartta tummempana, jotta vaalea teksti erottuu
  var MAP_DARK = {
    chroma: 0.055,
    shades: {
      vaalea: { l: 0.35, c: 0.8 },
      perus:  { l: 0.42, c: 1 },
      syva:   { l: 0.50, c: 1.15 }
    }
  };

  function currentMap() {
    return document.documentElement.dataset.theme === 'dark' ? MAP_DARK : MAP;
  }

  // Kymmenen värivaihtoehtoa samasta kartasta
  var COLORS = [
    { id: 'ruusu',     name: 'Ruusu',     hue: 10 },
    { id: 'persikka',  name: 'Persikka',  hue: 45 },
    { id: 'hiekka',    name: 'Hiekka',    hue: 80 },
    { id: 'oliivi',    name: 'Oliivi',    hue: 115 },
    { id: 'salvia',    name: 'Salvia',    hue: 150 },
    { id: 'minttu',    name: 'Minttu',    hue: 185 },
    { id: 'usva',      name: 'Usva',      hue: 220 },
    { id: 'sini',      name: 'Sini',      hue: 255 },
    { id: 'laventeli', name: 'Laventeli', hue: 295 },
    { id: 'kivi',      name: 'Kivi',      hue: 70, neutral: true }
  ];

  var TYPES = [
    { id: 'loma',            name: 'Loma',            color: 'persikka' },
    { id: 'juhla',           name: 'Juhla',           color: 'ruusu' },
    { id: 'tyo',             name: 'Työ',             color: 'hiekka' },
    { id: 'treeni',          name: 'Treeni',          color: 'salvia' },
    { id: 'matka',           name: 'Matka',           color: 'usva' },
    { id: 'vanhempainvapaa', name: 'Vanhempainvapaa', color: 'laventeli' },
    { id: 'muu',             name: 'Muu',             color: 'kivi' }
  ];

  var SHADES = [
    { id: 'vaalea', name: 'Vaalea' },
    { id: 'perus',  name: 'Perus' },
    { id: 'syva',   name: 'Syvä' }
  ];

  var overrides = {};
  try { overrides = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch (e) { overrides = {}; }

  var listeners = [];

  function find(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function getType(id) { return find(TYPES, id) || TYPES[TYPES.length - 1]; }

  function getColor(id) { return find(COLORS, id) || COLORS[COLORS.length - 1]; }

  function typeColorId(typeId) {
    var o = overrides[typeId];
    return o && find(COLORS, o) ? o : getType(typeId).color;
  }

  function colorValue(colorId, shadeId) {
    var col = getColor(colorId);
    var map = currentMap();
    var s = map.shades[shadeId] || map.shades.perus;
    var c = (col.neutral ? map.chroma * 0.3 : map.chroma) * s.c;
    return 'oklch(' + s.l + ' ' + c.toFixed(3) + ' ' + col.hue + ')';
  }

  function color(typeId, shadeId) {
    return colorValue(typeColorId(typeId), shadeId);
  }

  function setTypeColor(typeId, colorId) {
    if (getType(typeId).color === colorId) delete overrides[typeId];
    else overrides[typeId] = colorId;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
    listeners.forEach(function (fn) { fn(typeId, colorId); });
  }

  global.Palette = {
    TYPES: TYPES,
    SHADES: SHADES,
    COLORS: COLORS,
    getType: getType,
    getColor: getColor,
    typeColorId: typeColorId,
    colorValue: colorValue,
    color: color,
    setTypeColor: setTypeColor,
    onChange: function (fn) { listeners.push(fn); },
    // Teeman vaihtuessa kaikki värit piirretään uudelleen
    refresh: function () { listeners.forEach(function (fn) { fn(); }); }
  };
})(window);
