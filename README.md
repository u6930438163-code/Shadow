# orbital_station — Klient Transmisji na Żywo (`Linux_Shadow_SI_VM`)

Klient transmisji na żywo z serwerem WebSocket (`/ws/live-transmission`) i wsparciem mostka noVNC / RFB dla maszyny wirtualnej `Linux_Shadow_SI_VM` w węźle `orbital_station`.

## Czat i automatyczna praca nad projektem

Serwer Node.js korzysta z klucza `GEMINI_API_KEY` ustawionego w środowisku serwera. Brak odpowiedzi modelu powoduje błąd. Tryb lokalnej blokady połączeń pozostaje nadrzędny.

- W głównym czacie wpisz np. `/auto przenieś funkcję walidacji do osobnego modułu, popraw importy i uruchom testy`. W trybie automatycznym Shadow może wykonać do 24 rund narzędzi. Serwer przyjmuje jedno zadanie `/auto` naraz. HTTP 202 oznacza przyjęcie do kolejki. Wynik trafi na czat, błędy do dziennika. Zamknięcie karty nie zatrzymuje pracy, ale restart procesu przerywa zadanie.
- Shadow potrzebuje aktywnej autonomii, odblokowanego jądra i `allowFullProjectWrite`. Edycja obejmuje kod, backend, skrypty, manifesty i konfigurację. Przed zmianą istniejącego pliku narzędzie odczytuje jego wersję (`revision`). Do zamiany jednego fragmentu służy `oldText`, do przeniesienia bez nadpisania celu `moveTo`. Limit pliku wynosi 4 MiB. Narzędzia plikowe wykluczają m.in. `.git`, `.github`, `.env` i klucze prywatne. Zmiany dotyczą katalogu roboczego serwera.
- Rozpoznane polecenia terminala, np. `/root uname -a`, zwracają wynik procesu i kod zakończenia. Odpowiedź opisowa AI nie potwierdza wykonania polecenia. Synchronizacja nie odtwarza automatycznie historii.
- Opcjonalne API `/v1/chat/completions` i `/v1/completions` wymaga osobnego serwera vLLM pod `ORBITAL_VLLM_URL` (bazowy adres HTTPS bez `/v1`, inny niż adres klienta Shadow). Klucz dostępu pobiera z `ORBITAL_VLLM_API_KEY`. Zapytania do tego API trafiają do skonfigurowanego serwera.
- Cloudflare Edge nie udostępnia lokalnego katalogu projektu ani powłoki Linux. Do przebudowy plików użyj serwera Node.js z zapisywalnym katalogiem roboczym.

### Długie wiadomości i interaktywne odpowiedzi

Główny czat wysyła wiadomości przez HTTP. Limit pojedynczego tekstu wynosi 1 000 000 jednostek UTF-16 (niektóre emoji zajmują dwie). Dotyczy też zadań `/auto`. Limity plików, poleceń powłoki i rozmiaru ramek WebSocket pozostają osobne. Zbyt długi tekst wraca do edytora. Niektóre modele przyjmują mniej danych, zwłaszcza gdy historia i załączniki zajmują część kontekstu.

Shadow przekazuje generowanie odpowiedzi do Gemini z limitem wybranego modelu. Połączenia z vLLM korzystają z ustawienia serwera, chyba że klient API poda własne `max_tokens`. Domyślny model w osobnym panelu OpenAI ma limit 128 000 tokenów odpowiedzi. Koszt i czas generowania zależą od modelu i długości odpowiedzi.

Wpisz np. „Przygotuj interaktywną listę kontrolną wdrożenia i tabelę z filtrem”. Odpowiedź może zawierać do ośmiu paneli w blokach `shadow-ui`. Interaktywne elementy z odpowiedzi modelu wymagają potwierdzenia przed wysyłką danych. Polecenia terminala wpisuje operator.

### Konsultacje z Shadow z lokalnego Codex CLI

Serwer `scripts/mcp-stdio.mjs` udostępnia narzędzie `shadow_consult`. Uruchamia lokalny moduł `linux_shadow_si_vm` w trybie recenzji. Jest to osobna sesja bez pamięci działającej aplikacji. Nie dodaje uczestnika do rozmowy w ChatGPT.

1. W katalogu Shadow z zainstalowanymi zależnościami uruchom `node scripts/mcp-stdio.mjs --register` po zalogowaniu do Codex CLI. Rejestracja używa nazwy `shadow` i nie nadpisuje innych wpisów.
2. Udostępnij procesowi MCP zmienną środowiskową `GEMINI_API_KEY` przez konfigurację sekretów lokalnego środowiska. W konfiguracji Codex dla `[mcp_servers.shadow]` można przekazać nazwę zmiennej przez `env_vars = ["GEMINI_API_KEY"]`. Nie wpisuj wartości klucza w plikach projektu. Zalogowanie do ChatGPT nie zapewnia dostępu do Gemini.
3. Uruchom ponownie Codex. Sprawdź `git_status`, a następnie wywołaj `shadow_consult` z pytaniem w `question` i opcjonalnym fragmentem kodu w `excerpt`. Do Gemini są wysyłane pytanie, fragment kodu i identyfikator lokalnego commitu wraz z instrukcją recenzji. Pomiń sekrety. Model nie ma dostępu do narzędzi wykonawczych. Potwierdzeniem konsultacji jest wynik z polami `ok: true`, `model`, `localHead` i `text`.

## Funkcje
- **Transmisja na żywo (WebSocket + noVNC/RFB)**: interaktywny podgląd pulpitu `Linux_Shadow_SI_VM`, przekazywanie myszy i klawiatury, profile jakości (`720p30`, `1080p30`, `1080p60`, `1440p30`), kontrola zasilania VM oraz wykres telemetrii w czasie rzeczywistym.
- **Konsola VM**: zsynchronizowana konsola szeregowa/SSH `root@Linux_Shadow_SI_VM` działająca przez WebSocket.
- **Połączenie i obecność operatorów**: konfiguracja węzła docelowego, trybu transportu (`ws-native` lub zewnętrzny `ws://`/`wss://` noVNC/RFB) oraz lista aktywnych operatorów.
- **Zrzuty ekranu i dziennik zdarzeń**: zapisywanie klatek PNG z transmisji na żywo oraz filtrowalny dziennik synchronizacji i zdarzeń.

## Uruchomienie
```bash
npm install
npm run dev
```

Serwer nasłuchuje wyłącznie na `127.0.0.1`; API i WebSocket nie są dostępne z innych urządzeń. WebSocket odrzuca połączenia z obcych źródeł.

## Testy i budowanie
```bash
npm test
npm run lint
npm run build
```

## Bezpieczeństwo dostępu zdalnego

Przed udostępnieniem aplikacji ustaw silny, losowy `SHADOW_ADMIN_TOKEN` w Secrets środowiska (nie w repozytorium). Zdalne API, sesja operatora oraz WebSocket wymagają uwierzytelnienia. W przeglądarce użyj formularza logowania. Dostęp bez tokena jest ograniczony do bezpośredniego, nieproxy'owanego localhost. Nie umieszczaj tokenów, historii rozmów ani prywatnych danych w publicznym GitHub. Plik `data/shadow-si-state.json` pozostaje lokalny w synchronizacji zdalnej. Przy konflikcie Git zachowuje kopie i przerywa push; nie używa force. Audyt znanych podatności: `bun audit`. Instalacja: `bun install --frozen-lockfile`.
