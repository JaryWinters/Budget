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

Alles — transacties, categorieën, budgetten, spaarpotjes — wordt lokaal opgeslagen in
de browser die je gebruikt, op het toestel dat je gebruikt. Er is bewust geen server
en geen login, dus:

- Je gegevens verlaten je apparaat nooit vanzelf.
- Wissel je van browser, toestel, of wis je je browsergegevens, dan ben je alles kwijt
  **tenzij** je eerst een back-up maakt.
- Ga daarom naar **Gegevens** in de app en klik regelmatig op **"Exporteer back-up"**.
  Dat bestand (`.json`) kan je bij **"Back-up terugzetten"** weer inladen, ook op een
  ander toestel.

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
- Geen automatische sync tussen apparaten (zie back-up hierboven).
- CSV-herkenning is heuristisch; voor ongewone exportformaten kan de eerste koppeling
  handmatig bijgesteld moeten worden (eenmalig).

Laat gerust weten wat je nog wil aanpassen of welke bugs je tegenkomt.
