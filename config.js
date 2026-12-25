// Le uniche righe da modificare. Lascia vuoto "" ciò che non hai ancora.
window.CONFIG = {
  whatsapp: "",        // numero della compagnia con prefisso, solo cifre: "39333..."
  spettacolo: "",      // titolo
  data: "",            // es. "Sabato 20 febbraio 2027"
  ora: "",             // es. "20:30"
  teatro: "",          // nome del teatro
  indirizzo: "",
  prezzo: 0,           // euro a posto; 0 = il prezzo non compare

  // Compaiono nell'informativa privacy. Senza questi due dati le prenotazioni vere restano chiuse.
  titolare: "",        // nome e cognome di chi è responsabile dei dati nel gruppo
  emailPrivacy: "",    // email per le richieste sui dati

  // Supabase. Finché sono vuoti il sito funziona in versione demo.
  supabaseUrl: "",     // es. "https://abcd.supabase.co"
  supabaseKey: ""      // SOLO chiave "publishable" (o "anon"), MAI "secret" o "service_role"
};
