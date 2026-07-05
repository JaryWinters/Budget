# Grootboek koppelen aan je eigen Google Sheet

Dit is een eenmalige installatie (~5 minuten). Alles blijft binnen jouw eigen
Google-account — geen Google Cloud-project, geen betaalde diensten, geen
OAuth-inlogscherm om in te stellen.

## 1. Maak de Google Sheet

1. Ga naar [sheets.google.com](https://sheets.google.com) en maak een nieuwe, lege spreadsheet.
2. Geef hem een naam, bv. **"Grootboek — data"**.
3. Je hoeft zelf geen tabbladen of kolommen aan te maken — dat doet het script
   hieronder automatisch bij de eerste synchronisatie.

## 2. Voeg het script toe

1. Ga in die Sheet naar **Extensies → Apps Script**. Er opent een nieuw tabblad
   met een lege `Code.gs`.
2. Verwijder de voorbeeldcode die er al in staat (de `function myFunction() {}`).
3. Open het bestand **`Code.gs`** uit deze map (naast dit bestand) en plak de
   volledige inhoud in het Apps Script-editorvenster.
4. Zoek bovenaan de regel:
   ```js
   var SHARED_SECRET = "VERVANG-DIT-DOOR-EEN-EIGEN-GEHEIME-CODE";
   ```
   en vervang de tekst tussen de aanhalingstekens door je eigen lange,
   willekeurige code — bijvoorbeeld iets van
   [uuidgenerator.net](https://www.uuidgenerator.net/). Behandel deze code als
   een wachtwoord: wie hem kent, kan jouw Sheet lezen en overschrijven.
5. Klik op het schijfje-icoon (of Ctrl/Cmd+S) om op te slaan. Geef het project
   een naam, bv. "Grootboek sync".

## 3. Publiceer het als "web app"

1. Klik rechtsboven op **Implementeren → Nieuwe implementatie**.
2. Klik op het tandwiel naast "Type selecteren" en kies **Web-app**.
3. Vul in:
   - **Uitvoeren als:** Ik (jouw eigen account)
   - **Toegang:** Iedereen
   
   ("Iedereen" klinkt breder dan het is: zonder de juiste geheime code uit
   stap 2 krijgt niemand iets te zien — zie `checkAuth_` in het script.)
4. Klik op **Implementeren**. Google vraagt de eerste keer om het script
   toestemming te geven om je eigen Sheet te lezen/schrijven — dat is
   normaal, het is jouw eigen script dat aan jouw eigen Sheet werkt. Klik door
   bij "Google heeft deze app niet geverifieerd" (dat gebeurt bij elk
   persoonlijk script dat je zelf schrijft) → **Geavanceerd** →
   **Ga naar Grootboek sync (onveilig)** → **Toestaan**.
5. Kopieer de **web-app-URL** die je nu te zien krijgt
   (`https://script.google.com/macros/s/.../exec`).

## 4. Koppel Grootboek

1. Open Grootboek → **Gegevens** → sectie **Cloudsynchronisatie (Google Sheets)**.
2. Plak de web-app-URL uit stap 3.5, en de geheime code uit stap 2.4.
3. Klik eerst op **Verbinding testen** om te controleren of alles klopt.
4. Klik daarna op **Sync inschakelen**. Je bestaande lokale gegevens worden nu
   naar de Sheet geschreven; op elk ander toestel waar je dezelfde URL + code
   invult, komen diezelfde gegevens automatisch binnen.

## Als je later iets aan het script wijzigt

Elke keer dat je `Code.gs` in Apps Script aanpast, moet je opnieuw
**Implementeren → Nieuwe implementatie** doen (of, als je liever dezelfde URL
behoudt: **Implementeren → Implementaties beheren → potlood-icoon →
Nieuwe versie**) — anders draait de live web-app nog op de oude code.

## Wat je erna in de Sheet ziet

Na de eerste synchronisatie verschijnen automatisch deze tabbladen:

| Tabblad | Inhoud |
|---|---|
| `Bank` | Al je banktransacties |
| `Maaltijdcheques` | Al je maaltijdchequetransacties |
| `Categorieën` | Je categorieën + trefwoorden |
| `CategorieRegels` | Automatisch geleerde tegenpartij → categorie-koppelingen |
| `Maandbudgetten` | Budget per maand |
| `Spaarpotjes` | Je spaarpotjes |
| `SpaarSaldo` | Geschiedenis van je spaarsaldo |
| `Instellingen` | Thema-instelling e.d. |
| `CsvProfielen` | Onthouden CSV-importprofielen (technisch, niet bedoeld om met de hand te bewerken) |

Je kan deze tabbladen gewoon bekijken, sorteren en filteren in Sheets. **Zelf
rijen toevoegen/wijzigen in de Sheet wordt bij de volgende synchronisatie
vanuit de app overschreven** — Grootboek stuurt bij elke wijziging de
volledige, actuele stand van de app naar de Sheet toe (geen samenvoeging van
gelijktijdige wijzigingen). Wil je iets aanpassen: doe dat in de app zelf.

## Beperkingen om bij stil te staan

- **"Laatste wijziging wint."** Bewerk je Grootboek tegelijk open op twee
  toestellen zonder tussentijds te synchroniseren, dan wint bij de volgende
  sync gewoon de versie die het laatst wegschreef — er is geen samenvoeging
  van beide wijzigingen.
- **Vereist internet.** Zonder verbinding werkt Grootboek gewoon verder met de
  lokale kopie in je browser; zodra je weer online bent en de app opnieuw
  laadt, wordt er gesynchroniseerd.
- **Je geheime code staat in de URL-parameter.** Dat is de eenvoudigste manier
  om een Apps Script web-app te beveiligen zonder een volwaardige
  OAuth-opzet. Deel de web-app-URL + code dus niet rond, en gebruik een lange,
  willekeurige code.
