/* ==========================================================================
   Suomalaiset pyhäpäivät, liputuspäivät ja teemapäivät sekä ISO-viikot.
   Tyypit:
     holiday – virallinen pyhäpäivä
     eve     – aatto, joka on käytännössä vapaapäivä (juhannus-, jouluaatto)
     flag    – virallinen tai vakiintunut liputuspäivä
     theme   – muu merkkipäivä (esim. ystävänpäivä, kellojen siirto)
   ========================================================================== */
(function (global) {
  'use strict';

  function easterSunday(y) {
    // Gregoriaaninen laskentatapa (Meeus/Jones/Butcher)
    var a = y % 19, b = Math.floor(y / 100), c = y % 100;
    var d = Math.floor(b / 4), e = b % 4;
    var f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    var h = (19 * a + b - d - g + 15) % 30;
    var i = Math.floor(c / 4), k = c % 4;
    var l = (32 + 2 * e + 2 * i - h - k) % 7;
    var m = Math.floor((a + 11 * h + 22 * l) / 451);
    var month = Math.floor((h + l - 7 * m + 114) / 31);
    var day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, month - 1, day);
  }

  function addDays(date, n) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
  }

  // Ensimmäinen viikonpäivä wd (0 = su ... 6 = la) annetusta päivästä alkaen
  function weekdayOnOrAfter(y, m, day, wd) {
    var start = new Date(y, m, day);
    return addDays(start, (wd - start.getDay() + 7) % 7);
  }

  // Kuukauden n:s viikonpäivä wd
  function nthWeekday(y, m, wd, n) {
    return addDays(weekdayOnOrAfter(y, m, 1, wd), (n - 1) * 7);
  }

  // Kuukauden viimeinen viikonpäivä wd
  function lastWeekday(y, m, wd) {
    var last = new Date(y, m + 1, 0);
    return addDays(last, -((last.getDay() - wd + 7) % 7));
  }

  function dateKey(d) {
    return d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  }

  // ISO 8601 -viikkonumero (Suomessa käytössä)
  function isoWeek(date) {
    var d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    var dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    var yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  }

  function getSpecialDays(y) {
    var map = {};
    function add(date, name, type, note) {
      var k = dateKey(date);
      (map[k] = map[k] || []).push({ name: name, type: type, note: note || '' });
    }
    function fixed(m, d, name, type, note) { add(new Date(y, m - 1, d), name, type, note); }

    var easter = easterSunday(y);

    // --- Pyhäpäivät ja aatot ---
    fixed(1, 1, 'Uudenvuodenpäivä', 'holiday');
    fixed(1, 6, 'Loppiainen', 'holiday');
    add(addDays(easter, -2), 'Pitkäperjantai', 'holiday');
    add(easter, 'Pääsiäispäivä', 'holiday');
    add(addDays(easter, 1), '2. pääsiäispäivä', 'holiday');
    fixed(5, 1, 'Vappu', 'holiday');
    add(addDays(easter, 39), 'Helatorstai', 'holiday');
    add(addDays(easter, 49), 'Helluntaipäivä', 'holiday');
    add(weekdayOnOrAfter(y, 5, 19, 5), 'Juhannusaatto', 'eve');
    add(weekdayOnOrAfter(y, 5, 20, 6), 'Juhannuspäivä', 'holiday');
    add(weekdayOnOrAfter(y, 9, 31, 6), 'Pyhäinpäivä', 'holiday');
    fixed(12, 6, 'Itsenäisyyspäivä', 'holiday');
    fixed(12, 24, 'Jouluaatto', 'eve');
    fixed(12, 25, 'Joulupäivä', 'holiday');
    fixed(12, 26, 'Tapaninpäivä', 'holiday');

    // --- Liputuspäivät ---
    fixed(2, 5, 'J. L. Runebergin päivä', 'flag');
    fixed(2, 6, 'Saamelaisten kansallispäivä', 'flag');
    fixed(2, 28, 'Kalevalan päivä', 'flag', 'Suomalaisen kulttuurin päivä');
    fixed(3, 19, 'Minna Canthin päivä', 'flag', 'Tasa-arvon päivä');
    fixed(4, 9, 'Mikael Agricolan päivä', 'flag', 'Suomen kielen päivä');
    fixed(4, 27, 'Kansallinen veteraanipäivä', 'flag');
    fixed(5, 1, 'Suomalaisen työn päivä', 'flag');
    fixed(5, 9, 'Eurooppa-päivä', 'flag');
    fixed(5, 12, 'J. V. Snellmanin päivä', 'flag', 'Suomalaisuuden päivä');
    add(nthWeekday(y, 4, 0, 2), 'Äitienpäivä', 'flag');
    add(nthWeekday(y, 4, 0, 3), 'Kaatuneitten muistopäivä', 'flag');
    fixed(6, 4, 'Puolustusvoimain lippujuhla', 'flag');
    add(weekdayOnOrAfter(y, 5, 20, 6), 'Suomen lipun päivä', 'flag');
    fixed(7, 6, 'Eino Leinon päivä', 'flag', 'Runon ja suven päivä');
    add(lastWeekday(y, 7, 6), 'Suomen luonnon päivä', 'flag');
    fixed(10, 1, 'Miina Sillanpään päivä', 'flag', 'Kansalaisvaikuttamisen päivä');
    fixed(10, 10, 'Aleksis Kiven päivä', 'flag', 'Suomalaisen kirjallisuuden päivä');
    fixed(10, 24, 'YK:n päivä', 'flag');
    fixed(11, 6, 'Svenska dagen', 'flag', 'Ruotsalaisuuden päivä');
    add(nthWeekday(y, 10, 0, 2), 'Isänpäivä', 'flag');
    fixed(11, 20, 'Lapsen oikeuksien päivä', 'flag');
    fixed(12, 6, 'Itsenäisyyspäivä', 'flag');
    fixed(12, 8, 'Jean Sibeliuksen päivä', 'flag', 'Suomalaisen musiikin päivä');

    // --- Teemapäivät ---
    fixed(2, 14, 'Ystävänpäivä', 'theme');
    add(addDays(easter, -49), 'Laskiaissunnuntai', 'theme');
    add(addDays(easter, -7), 'Palmusunnuntai', 'theme');
    add(lastWeekday(y, 2, 0), 'Kesäaika alkaa', 'theme', 'Kellot siirretään tunnilla eteenpäin');
    fixed(4, 30, 'Vappuaatto', 'theme');
    add(lastWeekday(y, 9, 0), 'Talviaika alkaa', 'theme', 'Kellot siirretään tunnilla taaksepäin');
    fixed(12, 31, 'Uudenvuodenaatto', 'theme');

    return map;
  }

  global.FinnishDays = {
    getSpecialDays: getSpecialDays,
    isoWeek: isoWeek,
    dateKey: dateKey,
    easterSunday: easterSunday
  };
})(window);
