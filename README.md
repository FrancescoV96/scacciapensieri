# Scacciapensieri: prenotazione posti

Sito statico per GitHub Pages, con database Supabase.

| File | A cosa serve |
|---|---|
| `config.js` | Numero WhatsApp, spettacolo, chiavi. È il solo file da modificare |
| `index.html`, `sito.js` | Sito del pubblico |
| `gestione.html`, `gestione.js` | Pagina di chi approva |
| `comune.js`, `style.css` | Parti condivise |
| `*.woff2`, `LICENZA-FONT.txt` | Caratteri ospitati sul sito, senza chiamate a Google |
| `database.sql` | Da eseguire una volta in Supabase. Non caricarlo con la tua email reale |

## Pubblicare
1. Crea un repository **pubblico** e carica i file nella cartella principale.
2. Settings > Pages > Deploy from a branch > `main` e `/(root)` > Save.

Con le chiavi vuote il sito gira in versione demo: ogni dispositivo vede solo le proprie prenotazioni.

## Prenotazioni condivise
1. Crea un progetto su Supabase nella regione **Frankfurt (eu-central-1)**: non si cambia dopo.
2. Authentication > Users > Add user: email e password per l'area compagnia.
3. In `database.sql` metti la stessa email, poi incolla tutto in SQL Editor > Run.
4. Copia URL del progetto e chiave **publishable** in `config.js`. Mai la chiave `secret` o `service_role`.
5. In `config.js` compila anche `titolare` ed `emailPrivacy`: senza, le prenotazioni restano chiuse.
6. Entra in Area compagnia e salva la data dello spettacolo: apre le prenotazioni.

## Privacy
Ogni notte il database elimina nomi e richieste se sono passati più di 30 giorni dallo spettacolo. Con il progetto in pausa la pulizia non parte: usa "Nuovo spettacolo" per cancellare subito. Le chat WhatsApp vanno cancellate a mano.

La pagina di chi approva è `gestione.html`.

## Nuovo spettacolo
In gestione premi "Nuovo spettacolo", aggiorna `config.js`, poi salva la nuova data in gestione.
