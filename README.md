# Vuosikalenteri

Visuaalinen vuosikalenteri iPhone Duon 7,6″ sisänäytölle vaakasuuntaan. Toteutettu web-sovelluksena (PWA), jonka voi lisätä iPhonen kotinäytölle ja joka toimii myös ilman verkkoyhteyttä.

## Ominaisuudet

- Koko vuosi yhdellä näytöllä: kuukaudet riveinä, päivät 1–31 sarakkeina
- Vuodenaikojen mukaan liukuvat murretut pastellisävyt
- Suomalaiset pyhäpäivät, liputuspäivät ja teemapäivät (liikkuvat juhlat lasketaan automaattisesti)
- ISO-viikkonumerot, kuluvan päivän korostus ja vuoden edistyminen
- Päivän tiedot napauttamalla

## Kehitysvaiheet

1. Vuosinäkymä ✅
2. Merkinnät (päivät ja jaksot, värit)
3. Kuukauden tarkennus ja vuoden vaihto
4. Tavoitteet: määrälliset ja kertaluontoiset
5. Tavoitteet: välietapit ja toistuvat tavat
6. Varmuuskopiointi ja julkaisu GitHub Pagesiin
7. Kalenterin tuonti (.ics)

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
js/calendar.js        vuosinäkymän piirto
js/app.js             tila ja tapahtumat
sw.js                 offline-tuki
manifest.webmanifest  kotinäyttöasennus
```
