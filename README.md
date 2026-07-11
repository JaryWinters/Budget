# Grootboek — persoonlijk budget

Een lichte webapp om je uitgaven, maaltijdcheques, maandbudget en spaarpotjes bij te
houden. Alles voer je zelf handmatig in; je kan optioneel koppelen met een Google
Sheet zodat je dezelfde gegevens op meerdere toestellen (ook je GSM) ziet.

## In één zin per functie

1. **Bankrekening** — voeg transacties handmatig toe met een duidelijk type:
   Uitgave, Inkomen, of Terugbetaling (telt niet als inkomen, maar verlaagt de
   uitgaven van die categorie). Alles is nadien nog aan te passen of te verwijderen.
2. **Maaltijdcheques** — exact dezelfde werking, als aparte, losse boekhouding.
3. **Budget** — geef per maand je verwachte inkomen en maaltijdchequebedrag op; de app
   koppelt dat automatisch aan de uitgaven van diezelfde maand en toont wat je overhoudt.
4. **Sparen** — houd het totale saldo van je spaarrekening bij en verdeel het zelf in
   potjes (noodbudget, huwelijk, renovaties, ...) die niet moeten optellen tot het totaal.
5. **Google Sheets** (optioneel) — koppel een Google Sheet zodat je gegevens
   automatisch meesynchroniseren tussen je computer en je GSM, zonder telkens een
   JSON-bestand te moeten exporteren/importeren.

## Live zetten op GitHub Pages

1. Maak een nieuwe GitHub-repository aan.
2. Upload de inhoud van deze map (`index.html`, `css/`, `js/`, `assets/`) naar de
   root van die repository.
3. Ga naar **Settings → Pages**, kies branch `main` en map `/ (root)`, klik **Save**.
4. Na ongeveer een minuut is de app live op
   `https://<gebruikersnaam>.github.io/<repo-naam>/`.

Er is geen build-stap nodig — het zijn platte HTML/CSS/JS-bestanden. (De map
`google-sheets/` hoeft niet mee naar GitHub Pages — die code draait apart in Google
Apps Script, zie verderop.)

## Lokaal uitproberen

Dubbelklikken op `index.html` werkt niet volledig (browsers blokkeren sommige lokale
bestandstoegang). Start in plaats daarvan een simpel lokaal servertje vanuit deze map:

```bash
python3 -m http.server 8000
```

en open dan `http://localhost:8000`.

## Alles handmatig, met opzet

Er is geen CSV-import meer: je voert transacties zelf in via het "+ Toevoegen"-knopje,
met een duidelijke keuze tussen **Uitgave**, **Inkomen** en **Terugbetaling**. Dat laatste
is voor geld dat terugkomt (bv. een winkel die iets terugbetaalt) zonder dat het als
echt inkomen moet meetellen — het verlaagt gewoon de uitgaven van die categorie.

Terwijl je een omschrijving typt, stelt de app automatisch een categorie voor op basis
van trefwoorden (bv. "Colruyt" → Boodschappen). Pas je die aan, dan onthoudt de app dat
voor de volgende keer.

## Google Sheets koppelen

Grootboek is een statische site zonder eigen server, dus voor synchronisatie tussen
toestellen gebruikt het een klein Google Apps Script "Web App" als tussenstation, met
een Google Sheet als opslag. Dat wil zeggen: je eigen Google-account, je eigen Sheet,
niets van Anthropic of een derde partij.

**Eenmalige installatie (~5 minuten):**

1. Maak een nieuw, leeg Google Sheet-bestand aan (bv. "Grootboek data").
2. Ga naar **Extensies → Apps Script**.
3. Verwijder de voorbeeldcode en plak de volledige inhoud van
   [`google-sheets/Code.gs`](google-sheets/Code.gs) (bijgeleverd bij deze app).
4. Verander bovenaan het script de waarde van `SYNC_TOKEN` in je eigen geheime code
   (een willekeurige reeks tekens — werkt als een wachtwoord voor je data).
5. **Implementeren → Nieuwe implementatie**:
   - Type: **Webtoepassing**
   - Uitvoeren als: **Ik**
   - Toegang: **Iedereen**

   Klik op Implementeren en geef toestemming wanneer Google erom vraagt.
6. Kopieer de **Webtoepassing-URL** (eindigt op `/exec`).
7. Ga in Grootboek naar **Gegevens**, plak de URL en je token bij "Google Sheets
   koppelen", en klik op **Verbinding testen** en dan **Opslaan**.

Vanaf dan synchroniseert Grootboek automatisch na elke wijziging (met een korte
vertraging), en kan je bij "Gegevens" ook altijd manueel **Nu opslaan naar Sheets** of
**Nu ophalen van Sheets** klikken. Open je de app op een nieuw toestel (bv. je GSM) met
dezelfde URL/token ingesteld en geen lokale gegevens, dan haalt de app automatisch de
laatste versie van Sheets op.

Je Sheet krijgt tabbladen als "Bank", "Maaltijdcheques", "Categorieën", "Budget",
"Sparen_Saldo" en "Sparen_Potjes" — leesbaar en desnoods handmatig na te kijken,
al blijft de app zelf de eenvoudigste manier om iets aan te passen.

**Wijzig je het script later?** Dan moet je opnieuw implementeren via
**Implementeren → Implementaties beheren → potlood-icoon → Nieuwe versie → Implementeren**,
anders blijft de oude code actief op je URL.

### Waarom geen directe Google-login?

Een "echte" Google-aanmelding (OAuth) vereist een goedgekeurd Google Cloud-project en
werkt op mobiel minder betrouwbaar door pop-upblokkers. Deze Apps Script-aanpak is
eenvoudiger, werkt overal even goed (ook op je GSM) en blijft volledig in jouw eigen
Google-account.

## Handmatige back-up (.json)

Naast Google Sheets blijft er ook een JSON-export/import beschikbaar bij **Gegevens**,
als extra vangnet — handig vlak voordat je iets groots verandert, of als je Sheets
(nog) niet wil koppelen.

## Bekende beperkingen

- Alles gaat uit van euro's, geen wisselkoersen.
- Automatisch synchroniseren gebeurt na elke wijziging met een korte vertraging
  (geen live/realtime samenwerking tussen meerdere geopende toestellen tegelijk).
- Bij het ophalen van Google Sheets wordt je lokale data op dat toestel volledig
  vervangen door wat in de Sheet staat — maak bij twijfel eerst een JSON-back-up.

Laat gerust weten wat je nog wil aanpassen of welke bugs je tegenkomt.
