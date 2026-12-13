# Vuosikalenteri

Visuaalinen vuosikalenteri iPhone Duon 7,6″ sisänäytölle vaakasuuntaan. Toteutettu web-sovelluksena (PWA), jonka voi lisätä iPhonen kotinäytölle ja joka toimii myös ilman verkkoyhteyttä.

## Ominaisuudet

- Koko vuosi yhdellä näytöllä: kuukaudet riveinä, päivät 1–31 sarakkeina
- Tumma teema oletuksena; vaalean teeman voi valita ⋯-valikon asetuksista (valinta säilyy laitteella)
- Murretut pastellisävyt neutraalilla pohjalla (vaaleassa teemassa luonnonvalkoinen)
- Suomalaiset pyhäpäivät (punainen piste, myös juhannus- ja jouluaatto), liputuspäivät ja teemapäivät; liikkuvat juhlat lasketaan automaattisesti
- ISO-viikkonumerot, kuluvan päivän korostus ja vuoden edistyminen
- Päivän tiedot napauttamalla
- Omat merkinnät: vedä sormella päivien yli lisätäksesi jakson, tai napauta päivää ja valitse "Lisää merkintä"
- Merkintätyypit (loma, matka, vanhempainvapaa, treeni, työ, juhla, muu) yhtenäisellä värikartalla ja kolmella sävyllä; tyypin värin voi vaihtaa kymmenestä vaihtoehdosta
- Päällekkäiset merkinnät viistoraitoina, kaikkien nimet näkyvissä
- Kuukausinäkymä: napauta kuukauden nimeä. Viikot riveinä, merkinnät koko nimellä ja sivupaneelissa kuukauden merkinnät ja merkkipäivät. Nuolet vaihtavat kuukautta, "Vuosi" tai Esc palaa vuosinäkymään
- Tavoitteet-välilehti: määrälliset tavoitteet (esim. 500 km) kirjauksineen ja kertaluontoiset tavoitteet määräpäivineen. Etenemispalkin pystyviiva näyttää, missä tahdin mukaan pitäisi olla; kortti kertoo, oletko edellä vai jäljessä ja paljonko viikossa tarvitaan
- Välietapit: määrälliselle tavoitteelle päivämäärä + määrä (näkyvät palkissa pisteinä, "Tasaiset" jakaa tavoitteen neljään osaan), kertaluontoiselle välivaiheet tarkistuslistana kortissa. Kun kaikki välivaiheet on kuitattu, tavoite merkitään valmiiksi
- Toistuvat tavat, esim. sali 3 × viikossa tai soitto 2 × kuukaudessa: kuluvan viikon päivät kuitataan kortin palloista, vuoden jaksot näkyvät nauhana, ja kortti kertoo putken ja onnistuneiden viikkojen osuuden
- Varmuuskopio: yläkulman ⋯-valikosta tiedot tallentuvat tiedostoon (puhelimessa jakovalikon kautta esim. iCloud Driveen) ja palautuvat tiedostosta. Palautuksen voi kumota. Punainen piste muistuttaa, jos varmuuskopiota ei ole tai se on yli 30 päivää vanha
- Kalenterin tuonti (.ics): ⋯-valikon asetuksista "Tuo kalenteri". Valitse vuosi, tuotavat tapahtumat (koko päivän, kellonaikaan sidotut, viikoittain toistuvat) ja merkintöjen tyyppi; esikatselu näyttää, mitä tulee. Toistuvat tapahtumat (esim. syntymäpäivät) puretaan valitulle vuodelle, jo tuodut ohitetaan, ja viimeisimmän tuonnin voi kumota
- Tiedot tallentuvat vain laitteelle

## Kehitysvaiheet

1. Vuosinäkymä ✅
2. Merkinnät (päivät ja jaksot, värit) ✅
3. Kuukauden tarkennus ja vuoden vaihto ✅
4. Tavoitteet: määrälliset ja kertaluontoiset ✅
5. Tavoitteet: välietapit ja toistuvat tavat ✅
6. Varmuuskopiointi ja julkaisu GitHub Pagesiin ✅
7. Kalenterin tuonti (.ics) ✅

## Kehitys paikallisesti

Ei riippuvuuksia eikä käännösvaihetta. Käynnistä kevyt palvelin PowerShellillä:

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1
```

Avaa sitten http://localhost:5173.

## Rakenne

```
index.html            sivun rakenne
css/styles.css        ulkoasu ja värit
js/finnish-days.js    pyhä-, liputus- ja teemapäivät, viikkonumerot
js/palette.js         merkintätyypit ja värikartta
js/theme.js           tumma / vaalea teema
js/calendar.js        vuosinäkymän piirto
js/month.js           kuukausinäkymän piirto
js/store.js           merkintöjen tallennus laitteelle
js/editor.js          merkinnän muokkausikkuna
js/goals.js           tavoitteiden tallennus ja tahdin laskenta
js/goals-view.js      tavoitevälilehti, tavoitteen muokkaus ja kirjaus
js/backup.js          varmuuskopion tallennus ja palautus
js/ics.js             .ics-tiedoston luku ja toistojen purku
js/ics-import.js      kalenterin tuontinäkymä
js/app.js             tila ja tapahtumat
sw.js                 offline-tuki
manifest.webmanifest  kotinäyttöasennus
icons/                sovelluskuvakkeet ja pöllölogo
```

## Julkaisu ja asennus puhelimeen

Sovellus julkaistaan GitHub Pagesissa suoraan `main`-haarasta (Settings → Pages → Deploy from a branch → `main` / `/ (root)`). Osoite on muotoa `https://<käyttäjä>.github.io/vuosikalenteri/`.

iPhonessa: avaa osoite Safarissa → Jaa → Lisää Koti-valikkoon. Sovellus avautuu koko näytölle ja toimii myös ilman verkkoyhteyttä. Muista tallentaa varmuuskopio ⋯-valikosta säännöllisesti.
