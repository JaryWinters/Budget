# Grootboek — persoonlijk budget

Een lichte, volledig lokale webapp om je uitgaven, maaltijdcheques, maandbudget en
spaarpotjes bij te houden. Geen server, geen account, geen tracking: alles staat in
de `localStorage` van je eigen browser.

## In één zin per functie

1. **Bankrekening** — importeer een CSV-export van je bank, transacties worden automatisch
   gecategoriseerd, inkomsten (positieve bedragen) worden apart gemarkeerd zodat jij
   bevestigt of het echt inkomen is. Alles blijft ook handmatig aanpasbaar.
2. **Maaltijdcheques** — exact dezelfde werking als de bankrekening, maar als aparte,
   losse boekhouding.
3. **Budget** — geef per maand je verwachte inkomen en maaltijdchequebedrag op; de app
   koppelt dat automatisch aan de uitgaven van diezelfde maand en toont wat je overhoudt.
4. **Sparen** — houd het totale saldo van je spaarrekening bij en verdeel het zelf in
   potjes (noodbudget, huwelijk, renovaties, ...) die niet noodzakelijk optellen tot het totaal.

## Live zetten op GitHub Pages

1. Maak een nieuwe (publieke of private met Pages-toegang) GitHub-repository aan.
2. Upload de inhoud van deze map (`index.html`, `css/`, `js/`, `assets/`) naar de
   root van die repository — bv. via de GitHub-website ("Add file" → "Upload files")
   of via git:
   ```bash
   git init
   git add .
   git commit -m "Grootboek"
   git branch -M main
   git remote add origin https://github.com/<gebruikersnaam>/<repo-naam>.git
   git push -u origin main
   ```
3. Ga in de repository naar **Settings → Pages**, kies bij "Source" de branch `main`
   en map `/ (root)`, en klik op **Save**.
4. Na ongeveer een minuut is de app live op
   `https://<gebruikersnaam>.github.io/<repo-naam>/`.

Er is geen build-stap nodig — het zijn platte HTML/CSS/JS-bestanden.

## Lokaal uitproberen

Dubbelklikken op `index.html` werkt niet helemaal (browsers blokkeren sommige
lokale bestandstoegang). Start in plaats daarvan een simpel lokaal servertje vanuit
deze map:

```bash
python3 -m http.server 8000
```

en open dan `http://localhost:8000` in je browser.

## Belangrijk: waar staan je gegevens?

Standaard wordt alles — transacties, categorieën, budgetten, spaarpotjes — lokaal
opgeslagen in de browser die je gebruikt, op het toestel dat je gebruikt. Er is
bewust geen verplichte server en geen login, dus:

- Je gegevens verlaten je apparaat niet vanzelf.
- Wissel je van browser, toestel, of wis je je browsergegevens, dan ben je alles kwijt
  **tenzij** je eerst een back-up maakt, of hieronder cloudsync inschakelt.
- Ga daarom naar **Gegevens** in de app en klik regelmatig op **"Exporteer back-up"**.
  Dat bestand (`.json`) kan je bij **"Back-up terugzetten"** weer inladen, ook op een
  ander toestel.

### Optioneel: synchroniseren tussen toestellen via Google Sheets

Wil je Grootboek op meerdere toestellen (ook je telefoon) gebruiken met
automatisch bijgewerkte gegevens, dan kan je cloudsync inschakelen. Je
gegevens komen dan in een Google Sheet **die van jou blijft** — geen
Anthropic-, Grootboek- of andere externe server, gewoon jouw eigen Google-
account. Dat is een bewuste architecturale keuze: geen zware Google
Cloud/OAuth-opzet, wel een echte breuk met "mijn gegevens verlaten dit
apparaat nooit" zodra je het inschakelt.

Zie **[`google-sheets-sync/INSTALLATIE.md`](google-sheets-sync/INSTALLATIE.md)**
voor de stap-voor-stap-opzet (~5 minuten, eenmalig). Kort samengevat:

1. Maak een lege Google Sheet.
2. Plak `google-sheets-sync/Code.gs` in **Extensies → Apps Script** van die Sheet.
3. Verzin een eigen geheime code en vul die in het script in.
4. Publiceer als "web-app" en kopieer de URL.
5. Vul die URL + je geheime code in bij **Gegevens → Cloudsynchronisatie** in Grootboek.

Elk tabblad in de Sheet komt overeen met een onderdeel van de app (transacties,
categorieën, budgetten, spaarpotjes, ...) — je kan je gegevens dus ook gewoon
in Sheets bekijken. Het is wel "laatste wijziging wint": er is geen
samenvoeging van gelijktijdige wijzigingen op twee toestellen, en handmatige
bewerkingen in de Sheet zelf worden bij de volgende sync vanuit de app
overschreven.

## Over het CSV-importeren

Er was bij de opdracht geen voorbeeldbestand van je bank of maaltijdchequekaart
meegegeven, en elke Belgische bank (en elke maaltijdchequeuitgever: Edenred, Monizze,
Sodexo/Pluxee...) gebruikt een net iets ander exportformaat. In plaats van te gokken
welk formaat jij hebt, werkt de import daarom met een korte koppel-stap:

1. Je kiest je CSV-bestand.
2. De app toont een voorbeeld van de kolommen en probeert zelf te raden welke kolom
   de datum, de omschrijving en het bedrag bevat.
3. Jij bevestigt (of corrigeert) die koppeling één keer.
4. De app onthoudt die koppeling voor volgende imports van hetzelfde bestandstype,
   zodat je dit normaal maar één keer per bank/kaart hoeft te doen.

De app ondersteunt zowel één bedragkolom (positief = inkomsten, negatief = uitgaven)
als aparte debet-/creditkolommen, en zowel Europese (DD/MM/JJJJ) als Amerikaanse
(MM/DD/JJJJ) datumnotatie. Als tekst er "vreemd" uitziet in de voorbeeldtabel (rare
tekens i.p.v. accenten), staat er een knop om de tekstcodering te wisselen — sommige
oudere bankexports gebruiken Windows-1252 in plaats van UTF-8.

Werkt de automatische herkenning niet goed voor jouw exportbestand? Stuur gerust een
(desnoods aangepast/geanonimiseerd) voorbeeld door, dan verfijn ik de herkenning.

## Categorieën

Er staat een startset Belgische categorieën klaar (Boodschappen, Huur & Hypotheek,
Nutsvoorzieningen, Transport, ...) met trefwoorden voor bekende winkels/leveranciers.
Herken je een transactie niet goed, pas de categorie gewoon aan — de app onthoudt dat
voor die tegenpartij, zodat toekomstige imports automatisch goed staan. Categorieën
zelf beheer je via **Categorieën** in de zijbalk.

## Bekende beperkingen (eerste versie)

- Geen automatische wisselkoers-ondersteuning — alles gaat uit van euro's.
- Automatische sync tussen apparaten kan optioneel via Google Sheets (zie hierboven),
  maar is "laatste wijziging wint" — geen samenvoeging van gelijktijdige bewerkingen.
- CSV-herkenning is heuristisch; voor ongewone exportformaten kan de eerste koppeling
  handmatig bijgesteld moeten worden (eenmalig).

Laat gerust weten wat je nog wil aanpassen of welke bugs je tegenkomt.
