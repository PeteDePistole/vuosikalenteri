/* ==========================================================================
   Merkintöjen värit – yksi yhtenäinen värikartta.
   Kaikki sävyt jakavat saman vaaleuden (L) ja hillityn kylläisyyden (C);
   tyypit eroavat vain sävykulmaltaan (H). Näin värit pysyvät samaa perhettä.
   Sävyt (vaalea / perus / syvä) muuttavat vain vaaleutta.
   Lopulliset värit määritetään myöhemmin: muuta vain alla olevia arvoja.
   ========================================================================== */
(function (global) {
  'use strict';

  // Värikartan yhteiset arvot
  var MAP = {
    chroma: 0.045,
    shades: {
      vaalea: { l: 0.91, c: 0.75 },  // c = kerroin perus-kylläisyyteen
      perus:  { l: 0.85, c: 1 },
      syva:   { l: 0.78, c: 1.15 }
    }
  };

  var TYPES = [
    { id: 'loma',            name: 'Loma',            hue: 55 },
    { id: 'juhla',           name: 'Juhla',           hue: 15 },
    { id: 'tyo',             name: 'Työ',             hue: 90 },
    { id: 'treeni',          name: 'Treeni',          hue: 150 },
    { id: 'matka',           name: 'Matka',           hue: 230 },
    { id: 'vanhempainvapaa', name: 'Vanhempainvapaa', hue: 305 },
    { id: 'muu',             name: 'Muu',             hue: 70, neutral: true }
  ];

  var SHADES = [
    { id: 'vaalea', name: 'Vaalea' },
    { id: 'perus',  name: 'Perus' },
    { id: 'syva',   name: 'Syvä' }
  ];

  function getType(id) {
    for (var i = 0; i < TYPES.length; i++) if (TYPES[i].id === id) return TYPES[i];
    return TYPES[TYPES.length - 1];
  }

  function color(typeId, shadeId) {
    var t = getType(typeId);
    var s = MAP.shades[shadeId] || MAP.shades.perus;
    var c = (t.neutral ? MAP.chroma * 0.3 : MAP.chroma) * s.c;
    return 'oklch(' + s.l + ' ' + c.toFixed(3) + ' ' + t.hue + ')';
  }

  global.Palette = {
    TYPES: TYPES,
    SHADES: SHADES,
    getType: getType,
    color: color
  };
})(window);
