# Konkursy Literackie — katalog dla Oazy Czytelników

Nieoficjalny, publiczny katalog konkursów literackich, naborów wydawniczych i wydarzeń scenicznych. Interfejs jest przystosowany do telefonów i pozwala wyszukiwać ogłoszenia według gatunku, terminu, nagrody, języka oraz wpisowego.

## Adres i publikowanie

Strona jest publikowana z katalogu `docs/` przez GitHub Pages. Po włączeniu **Settings → Pages → Build and deployment → GitHub Actions** każde zatwierdzenie zmiany w `docs/` na gałęzi `main` uruchamia workflow `.github/workflows/pages.yml` i aktualizuje stronę. Workflow można także uruchomić ręcznie.

## Aktualizacja konkursów

Jedynym źródłem danych katalogu jest `docs/data.json`:

- `entries` to tablica konkursów i naborów; każdy wpis musi mieć unikalny `id`.
- `deadline` to data `YYYY-MM-DD` lub `null` dla ogłoszenia bez ustalonego terminu.
- `categories` zawiera jedną lub więcej kategorii `Proza`, `Poezja`, `Inne`.
- `genres`, `type`, `language`, `feeClass` i `prizeTypes` obsługują filtry.
- `topCashPln` to najwyższa jednoznacznie określona *pojedyncza nagroda pieniężna w PLN*; `null`, gdy nie da się jej wiarygodnie ustalić. Nie wpisuj tu łącznej puli ani wartości nagród rzeczowych.
- `link` prowadzi do organizatora, regulaminu albo (gdy brak źródła pierwotnego) do serwisu informacyjnego; `linkType` opisuje typ źródła.
- `updated` to data ostatniej **merytorycznej aktualizacji zestawienia**, nie data automatycznego wdrożenia.

Aktualizacja `docs/data.json` automatycznie trafia na stronę. Terminy minione są oznaczane i ukrywane na podstawie daty w strefie Europe/Warsaw.

**Ważne:** GitHub Pages nie znajduje nowych konkursów samodzielnie. Automatyzacja wyszukiwania źródeł wymaga dodatkowego procesu (np. GitHub Actions), najlepiej przygotowującego propozycje zmian do zatwierdzenia. Zawsze sprawdzaj oficjalne regulaminy.

## Struktura

```text
docs/
  index.html        # strona
  styles.css        # wygląd
  app.js            # wyszukiwarka i filtry
  data.json         # lista konkursów
.github/workflows/
  pages.yml         # walidacja i publikowanie
```

Nie jest wymagany serwer, baza danych, JavaScript framework ani dodatkowa usługa hostingowa. Ulubione zapisywane są lokalnie w przeglądarce odwiedzającego.

Zestawienie ma charakter informacyjny i nie jest oficjalnym serwisem Oazy Czytelników ani organizatorów konkursów.

## Dodatkowe pola i testy

- `startDate`, `addedAt`, `lastVerifiedAt`: daty ISO lub null. Nie wpisuj daty weryfikacji bez sprawdzenia źródła.
- `forms`, `submissionMethods`: tablice etykiet; pusta tablica oznacza brak ustalenia. `aiPolicy`, `debutPolicy`, `verificationStatus`: jawne informacje lub niepotwierdzone. `deadlineType`, `maxCharacters`: null, jeśli nieustalone.
- `history`: lista aktualizacji (date, description, added). Przy dodawaniu rekordów zachowaj dotychczasowe identyfikatory.
- Uruchom `node tests/catalogue.test.cjs` i `node --check docs/app.js` przed publikacją. Kontrola linków (`python3 tests/check_links.py`) uruchamia się także w GitHub Actions co poniedziałek i po zmianie bazy; wyniki są raportem, a blokady botów nie oznaczają automatycznie martwych linków.
- Ulubione i organizer są lokalne; nie są przekazywane w udostępnianych linkach. Eksport ICS zawiera całodniowe terminy z uwagą o sprawdzeniu godziny w regulaminie.
