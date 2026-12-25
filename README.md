# Scacciapensieri: prenotazione posti

- `index.html`: sito degli utenti
- `gestione.html`: pagina di chi approva, con i dati dello spettacolo
- `config.js`: collegamento a Supabase (solo chiave pubblica)
- `database.sql`: da eseguire una volta in Supabase, con l'email di chi approva al posto dell'esempio. Non caricare qui l'email reale

Ogni notte il database elimina nomi e telefoni se sono passati piu di 30 giorni dallo spettacolo. Le chat WhatsApp vanno cancellate a mano.
