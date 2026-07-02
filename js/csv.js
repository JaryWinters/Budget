/* Grootboek — csv.js
   Bank/maaltijdcheque exports differ per instelling, so instead of hard-coding one
   format, we parse generically and let the user map columns once per source —
   the mapping is then saved as a profile and auto-suggested on the next import. */
(function () {
  "use strict";

  var DATE_HEADER_HINTS = ["datum", "date", "boekdatum", "boekingsdatum", "valutadatum", "transactiedatum", "verrichtingsdatum"];
  var DESC_HEADER_HINTS = ["omschrijving", "beschrijving", "mededeling", "vrije mededeling", "description", "details", "transactie", "merchant", "winkel", "handelaar"];
  var COUNTERPARTY_HEADER_HINTS = ["naam tegenpartij", "tegenpartij", "begunstigde", "naam", "counterparty", "merchant", "winkel"];
  var AMOUNT_HEADER_HINTS = ["bedrag", "amount", "bedrag eur", "waarde"];
  var DEBIT_HEADER_HINTS = ["debet", "debit", "af", "uitgave", "uitgaven"];
  var CREDIT_HEADER_HINTS = ["credit", "bij", "inkomst", "inkomsten"];

  // ---- Bekende, ingebouwde standaardformaten ----
  // Voor exports die we exact herkennen aan hun kolomkoppen vullen we de mapping
  // automatisch en correct in (geen giswerk via de generieke heuristiek), en waar
  // nodig passen we de ruwe rijen eerst aan (bv. teken van het bedrag afleiden,
  // een leesbare tegenpartij uit een vrije-tekstomschrijving halen). Dit staat los
  // van de door de gebruiker opgeslagen profielen: het is een vaste, herkenbare
  // fallback die altijd opnieuw wordt toegepast zolang de kolomkoppen exact matchen.

  // ING België (en gelijkaardige) rekeninguittreksel-export: probeer een leesbare
  // tegenpartijnaam te halen uit de vrije-tekstomschrijving, in plaats van de
  // "Naam van de rekening"-kolom te gebruiken — dat is namelijk altijd de naam van
  // de rekeninghouder zelf, dus die zou elke transactie dezelfde "tegenpartij"
  // geven en daarmee categorie-regels van één transactie op alle andere plakken.
  function extractIngMerchant(description, fallbackIban) {
    var s = (description || "").trim();
    var m;
    m = s.match(/^(?:Betaling|Terugbetaling) (?:Debit Mastercard|Credit Mastercard|Bancontact) \d{2}\/\d{2}\/\d{2} - [\d.,]+ uur - (.+?) \S+ - .+? - [A-Z]{2,3}(?:\s|$)/);
    if (m) return m[1].trim();
    m = s.match(/^Domiciliëring in euro \(SEPA\) (.+?) Bericht als bijlage$/);
    if (m) return m[1].trim();
    m = s.match(/Naar: (.+?) - [A-Z]{2}\d/);
    if (m) return m[1].trim();
    m = s.match(/Van: (.+?) - [A-Z]{2}\d/);
    if (m) return m[1].trim();
    return fallbackIban || "";
  }

  // Pluxee België (maaltijdcheques) export: het bedrag staat altijd als een
  // positief getal ("+ 23.8 €"), ongeacht of het een uitgave of een storting is.
  // Of het om een uitgave of een storting gaat, staat enkel in de omschrijving
  // ("Uitgave ..." / "Storting ..."). Zonder deze afleiding zou elke transactie
  // als inkomst binnenkomen.
  function derivePluxeeSignedAmount(description, bedragRaw) {
    var magnitude = Math.abs(Util.parseAmount(bedragRaw));
    if (isNaN(magnitude)) return NaN;
    var d = (description || "").trim();
    if (/^uitgave/i.test(d)) return -magnitude;
    if (/^storting/i.test(d)) return magnitude;
    // Onbekend patroon: laat het teken zoals het in het bestand staat, in plaats
    // van te gokken.
    return Util.parseAmount(bedragRaw);
  }

  var KNOWN_FORMATS = [
    {
      id: "ing-be-bank",
      appliesTo: "bank",
      label: "ING België — rekeninguittreksel",
      headers: ["Rekeningnummer", "Naam van de rekening", "Rekening tegenpartij", "Omzetnummer", "Boekingsdatum", "Valutadatum", "Bedrag", "Munteenheid", "Omschrijving", "Detail van de omzet", "Bericht"],
      extraHeaders: ["Tegenpartij (herkend)"],
      transformRow: function (row) {
        var out = Object.assign({}, row);
        out["Tegenpartij (herkend)"] = extractIngMerchant(row["Omschrijving"], row["Rekening tegenpartij"]);
        return out;
      },
      mapping: {
        dateColumn: "Boekingsdatum",
        dateFormat: "DMY",
        descColumn: "Omschrijving",
        counterpartyColumn: "Tegenpartij (herkend)",
        amountMode: "single",
        amountColumn: "Bedrag",
        flipSign: false,
        debitColumn: null,
        creditColumn: null
      }
    },
    {
      id: "pluxee-be",
      appliesTo: "mealvoucher",
      label: "Pluxee België — kaartoverzicht",
      headers: ["Datum", "Beschrijving", "Bedrag"],
      extraHeaders: ["Bedrag (herkend)"],
      transformRow: function (row) {
        var out = Object.assign({}, row);
        out["Bedrag (herkend)"] = derivePluxeeSignedAmount(row["Beschrijving"], row["Bedrag"]);
        return out;
      },
      mapping: {
        dateColumn: "Datum",
        dateFormat: "DMY",
        descColumn: "Beschrijving",
        counterpartyColumn: null,
        amountMode: "single",
        amountColumn: "Bedrag (herkend)",
        flipSign: false,
        debitColumn: null,
        creditColumn: null
      }
    }
  ];

  function normalizedHeaderSet(headers) {
    return headers.map(function (h) { return Util.normalizeText(h); }).sort();
  }

  // Match op een exacte set kolomkoppen (ongevoelig voor volgorde, hoofdletters en
  // accenten) — bewust strikt, zodat we nooit per ongeluk een ánder exportformaat
  // als "bekend" behandelen en er de verkeerde regels op loslaten.
  function detectKnownFormat(account, headers) {
    var norm = normalizedHeaderSet(headers);
    var candidates = KNOWN_FORMATS.filter(function (f) { return f.appliesTo === account; });
    for (var i = 0; i < candidates.length; i++) {
      var fNorm = normalizedHeaderSet(candidates[i].headers);
      if (fNorm.length === norm.length && fNorm.every(function (h, idx) { return h === norm[idx]; })) {
        return candidates[i];
      }
    }
    return null;
  }

  // Past een herkend standaardformaat toe: voegt de afgeleide kolom(men) toe aan
  // elke rij en aan de kolomkoppenlijst, zodat de rest van de wizard (voorbeeld,
  // kolom-dropdowns, mapping) er transparant mee kan werken alsof het gewone,
  // aanwezige kolommen zijn.
  function applyKnownFormat(format, parsed) {
    var rows = parsed.rows.map(format.transformRow);
    var headers = parsed.headers.concat(format.extraHeaders || []);
    return { headers: headers, rows: rows, delimiter: parsed.delimiter, errors: parsed.errors };
  }

  function readFileAsBuffer(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(reader.error); };
      reader.readAsArrayBuffer(file);
    });
  }

  // Sommige exports (o.a. sommige Pluxee-exports) combineren een UTF-8 BOM met
  // hier en daar een verdwaald Windows-1252-teken verderop in het bestand. Als we
  // dan op basis van "veel foute tekens" naar windows-1252 overschakelen, wordt de
  // BOM zelf niet meer als \uFEFF herkend maar als drie zichtbare rommeltekens
  // vóór de eerste kolomkop — wat de standaardformaat-herkenning zou breken. Een
  // UTF-8 BOM (EF BB BF) is een ondubbelzinnig signaal en bevat geen data, dus die
  // knippen we altijd op byte-niveau weg, ongeacht welke codering we nadien kiezen.
  function stripUtf8Bom(buffer) {
    var bytes = new Uint8Array(buffer);
    if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
      return buffer.slice(3);
    }
    return buffer;
  }

  function decode(buffer, encoding) {
    try {
      var decoder = new TextDecoder(encoding);
      return decoder.decode(buffer);
    } catch (e) {
      var decoder2 = new TextDecoder("utf-8");
      return decoder2.decode(buffer);
    }
  }

  // Heuristic: if the utf-8 decode contains the replacement character often,
  // windows-1252 (very common in older Belgian bank exports) is likely a better fit.
  // We kijken naar de verhouding foute tekens t.o.v. de totale tekstlengte, niet
  // naar een vast aantal: sommige exports zijn voor het overgrote deel prima
  // UTF-8 maar bevatten hier en daar één kapotte byte-reeks (bv. telkens dezelfde
  // handelaarsnaam met een accent die fout gecodeerd werd door het bronsysteem).
  // Het hele bestand dan als windows-1252 lezen zou net alle wél correcte
  // UTF-8-tekens (zoals €) verbreken, voor iets dat toch niet perfect wordt.
  function bestEncodingGuess(buffer) {
    var utf8 = decode(buffer, "utf-8");
    var badCount = (utf8.match(/\uFFFD/g) || []).length;
    if (badCount === 0) return "utf-8";
    var ratio = badCount / Math.max(utf8.length, 1);
    if (ratio > 0.01) return "windows-1252";
    return "utf-8";
  }

  function parseText(text) {
    var result = Papa.parse(text.trim(), {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: false,
      transformHeader: function (h) { return h.trim(); }
    });
    var headers = result.meta.fields || [];
    var delimiter = result.meta.delimiter;
    var rows = result.data;
    return { headers: headers, rows: rows, delimiter: delimiter, errors: result.errors };
  }

  function scoreHeader(header, hints) {
    var norm = Util.normalizeText(header);
    var best = 0;
    hints.forEach(function (h) {
      if (norm === h) best = Math.max(best, 3);
      else if (norm.indexOf(h) !== -1) best = Math.max(best, 2);
    });
    return best;
  }

  function pickBestHeader(headers, hints, exclude) {
    var best = null, bestScore = 0;
    headers.forEach(function (h) {
      if (exclude && exclude.indexOf(h) !== -1) return;
      var s = scoreHeader(h, hints);
      if (s > bestScore) { bestScore = s; best = h; }
    });
    return bestScore > 0 ? best : null;
  }

  function headerSignature(headers) {
    return headers.slice().sort().join("|").toLowerCase();
  }

  // Try to auto-suggest a full column mapping from header names alone.
  function suggestMapping(headers) {
    var dateCol = pickBestHeader(headers, DATE_HEADER_HINTS);
    var descCol = pickBestHeader(headers, DESC_HEADER_HINTS);
    var cpCol = pickBestHeader(headers, COUNTERPARTY_HEADER_HINTS, descCol ? [descCol] : []);
    var debitCol = pickBestHeader(headers, DEBIT_HEADER_HINTS);
    var creditCol = pickBestHeader(headers, CREDIT_HEADER_HINTS);
    var amountCol = pickBestHeader(headers, AMOUNT_HEADER_HINTS);

    var mapping = {
      dateColumn: dateCol,
      dateFormat: "auto",
      descColumn: descCol || cpCol,
      counterpartyColumn: cpCol || descCol,
      amountMode: "single",
      amountColumn: amountCol,
      debitColumn: null,
      creditColumn: null
    };
    if (!amountCol && debitCol && creditCol) {
      mapping.amountMode = "debitcredit";
      mapping.debitColumn = debitCol;
      mapping.creditColumn = creditCol;
    }
    return mapping;
  }

  function findMatchingProfile(account, headers) {
    var sig = headerSignature(headers);
    var profiles = Store.get().csvProfiles.filter(function (p) { return p.appliesTo === account; });
    return profiles.find(function (p) { return p.headerSignature === sig; }) || null;
  }

  function saveProfile(account, name, headers, mapping) {
    var d = Store.get();
    var sig = headerSignature(headers);
    var existing = d.csvProfiles.find(function (p) { return p.appliesTo === account && p.headerSignature === sig; });
    var profile = existing || { id: Util.uuid(), appliesTo: account, headerSignature: sig };
    profile.name = name;
    profile.mapping = mapping;
    if (!existing) d.csvProfiles.push(profile);
    Store.save();
    return profile;
  }

  function listProfiles(account) {
    return Store.get().csvProfiles.filter(function (p) { return p.appliesTo === account; });
  }

  function deleteProfile(id) {
    var d = Store.get();
    d.csvProfiles = d.csvProfiles.filter(function (p) { return p.id !== id; });
    Store.save();
  }

  // Apply a mapping to raw parsed rows -> normalized rows for Transactions.importRows
  function applyMapping(rows, mapping) {
    return rows.map(function (row) {
      var dateRaw = mapping.dateColumn ? row[mapping.dateColumn] : null;
      var date = Util.parseDateToISO(dateRaw, mapping.dateFormat === "auto" ? null : mapping.dateFormat);
      var description = mapping.descColumn ? (row[mapping.descColumn] || "") : "";
      var counterparty = mapping.counterpartyColumn ? (row[mapping.counterpartyColumn] || "") : "";
      var amount;
      if (mapping.amountMode === "debitcredit") {
        var debit = Util.parseAmount(row[mapping.debitColumn]);
        var credit = Util.parseAmount(row[mapping.creditColumn]);
        if (!isNaN(credit) && credit !== 0) amount = Math.abs(credit);
        else if (!isNaN(debit) && debit !== 0) amount = -Math.abs(debit);
        else amount = 0;
      } else {
        amount = Util.parseAmount(row[mapping.amountColumn]);
        if (mapping.flipSign) amount = -amount;
      }
      return { date: date, description: description, counterparty: counterparty || description, amount: amount };
    }).filter(function (r) { return r.date && !isNaN(r.amount) && r.amount !== 0; });
  }

  window.CSVImport = {
    readFileAsBuffer: readFileAsBuffer,
    stripUtf8Bom: stripUtf8Bom,
    decode: decode,
    bestEncodingGuess: bestEncodingGuess,
    parseText: parseText,
    suggestMapping: suggestMapping,
    findMatchingProfile: findMatchingProfile,
    saveProfile: saveProfile,
    listProfiles: listProfiles,
    deleteProfile: deleteProfile,
    applyMapping: applyMapping,
    headerSignature: headerSignature,
    detectKnownFormat: detectKnownFormat,
    applyKnownFormat: applyKnownFormat
  };
})();
