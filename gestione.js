{
let richieste = [], info = {}, filtro = 'attesa', primo = true;
const CAMPI = ['titolo', 'giorno', 'ora', 'teatro', 'indirizzo', 'prezzo', 'whatsapp', 'titolare', 'emailPrivacy'];
const avviso = (t) => { $('avviso').textContent = t || ''; $('avviso').hidden = !t; };
const spiega = (e) => ({ NON_AUTORIZZATO: 'Questa email non può approvare le prenotazioni.', SESSIONE_SCADUTA: 'Accesso scaduto: entra di nuovo.', NON_COLLEGATO: 'Il sito non è ancora collegato al database.', DATI_NON_VALIDI: 'Controlla i dati dello spettacolo.' }[e.message] || 'Operazione non riuscita. Controlla la connessione e riprova.');
const vista = () => {
  $('login').hidden = !!sessione; $('pannello').hidden = $('numeri').hidden = !sessione;
  if (!sessione) return;
  const somma = (s) => richieste.filter((r) => r.stato === s).reduce((n, r) => n + r.posti.length, 0), a = somma('attesa'), c = somma('confermata');
  $('nAttesa').textContent = a; $('nConf').textContent = c; $('nLiberi').textContent = TOTALE - a - c;
  $('sotto').textContent = [info.titolo, quando(info)].filter(Boolean).join(', ');
  document.querySelectorAll('.stati button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.f === filtro));
  const viste = richieste.filter((r) => r.stato === filtro);
  $('elenco').replaceChildren(...(viste.length ? viste.map(scheda) : [crea('p', filtro === 'attesa' ? 'Nessuna richiesta da approvare.' : 'Nessuna richiesta qui.', 'scheda')]));
  $('salva').textContent = info.aperte ? 'Salva le modifiche' : 'Salva e apri le prenotazioni';
  const f = info.giorno && new Date(info.giorno + 'T12:00'); if (f) f.setDate(f.getDate() + 31);
  $('scadenza').textContent = f ? `Le prenotazioni si chiudono dopo lo spettacolo. Nomi e telefoni si cancellano da soli il ${f.toLocaleDateString('it-IT')}.` : '';
};
const carica = async () => {
  if (!sessione) return vista();
  try {
    [richieste, info] = await Promise.all([dati.lista(), dati.info()]);
    if (primo || !$('dettagli').open) { CAMPI.forEach((k) => { $(k).value = k === 'prezzo' && info.prezzo ? Number(info.prezzo).toFixed(2).replace('.', ',') : k === 'whatsapp' && info.whatsapp ? '+' + info.whatsapp : info[k] ?? ''; sbaglio(k); }); if (primo) $('dettagli').open = !info.aperte; primo = false; }
  } catch (e) { avviso(spiega(e)); if (e.message === 'NON_AUTORIZZATO') tieni(null); }
  vista();
};
const esegui = async (f) => { try { await f(); avviso(''); await carica(); return true; } catch (e) { avviso(spiega(e)); scrollTo(0, 0); vista(); } };
const messaggio = (r, s) => {
  const posti = ordina(r.posti).join(', '), per = `"${info.titolo}", ${quando(info)}`;
  return s === 'confermata' ? `Ciao ${r.nome}, la prenotazione per ${per} è confermata.\nPosti: ${posti}\nCodice: ${r.codice}\nA presto!`
    : `Ciao ${r.nome}, purtroppo non possiamo confermare i posti ${posti} per ${per}. Scrivici se vuoi sceglierne altri.`;
};
const scheda = (r) => {
  const s = crea('article', null, 'scheda'), su = crea('div', null, 'su'), az = crea('div', null, 'due');
  su.append(crea('h3', r.nome), crea('span', ordina(r.posti).join(', '))); s.append(su, crea('p', `+${r.telefono}, codice ${r.codice}`, 'nota'), az);
  const tasto = (t, c, stato, avvisa) => { const b = crea('button', t, c); b.type = 'button'; b.onclick = async () => { b.disabled = true; if (await esegui(() => dati.decidi(r.id, stato)) && avvisa) location.href = waLink('+' + r.telefono, messaggio(r, stato)); }; az.append(b); };
  if (r.stato === 'attesa') { tasto('Conferma e avvisa', 'primario', 'confermata', true); tasto('Rifiuta e avvisa', 'secondario', 'rifiutata', true); }
  else { const a = crea('a', 'Scrivi su WhatsApp', 'secondario'); a.href = waLink('+' + r.telefono, messaggio(r, r.stato)); az.append(a); }
  if (r.stato === 'confermata') tasto('Libera i posti', 'secondario', 'rifiutata');
  return s;
};
document.querySelectorAll('.stati button').forEach((b) => { b.onclick = () => { filtro = b.dataset.f; vista(); }; });
$('login').onsubmit = async (e) => {
  e.preventDefault();
  try { await dati.entra($('email').value.trim(), $('password').value); $('password').value = ''; avviso(''); primo = true; await carica(); }
  catch (x) { avviso(x.status === 400 ? 'Email o password non corretti.' : spiega(x)); }
};
const sbaglio = (k, t) => { $('e-' + k).textContent = t || ''; $('e-' + k).hidden = !t; $(k).setAttribute('aria-invalid', !!t); };
const REGOLE = {
  titolo: (v) => !v && 'Scrivi il titolo.',
  giorno: (v) => !v ? 'Scegli la data.' : v < new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' }) && 'La data è già passata.',
  ora: (v) => !v && 'Scegli l\'ora.',
  prezzo: (v) => v && !/^\d{1,4}([.,]\d{1,2})?$/.test(v) && 'Scrivi solo il numero, per esempio 8 oppure 8,50.',
  teatro: (v) => !v && 'Scrivi il nome del teatro.',
  whatsapp: (v) => !/^\d{11,15}$/.test(numero(v)) && 'Il numero non è completo. Esempio: 333 1234567.',
  titolare: (v) => v.length < 3 && 'Scrivi nome e cognome.',
  emailPrivacy: (v) => !/^\S+@\S+\.\S{2,}$/.test(v) && 'L\'email non è completa.'
};
CAMPI.forEach((k) => { $(k).oninput = () => sbaglio(k); });
$('spettacolo').onsubmit = async (e) => {
  e.preventDefault();
  const d = Object.fromEntries(CAMPI.map((k) => [k, $(k).value.trim()]));
  const errati = Object.keys(REGOLE).filter((k) => { const t = REGOLE[k](d[k]); sbaglio(k, t); return t; });
  if (errati.length) { const p = CAMPI.find((k) => errati.includes(k)); $(p).focus(); return; }
  d.whatsapp = numero(d.whatsapp); d.prezzo = d.prezzo.replace(',', '.');
  $('salva').disabled = true;
  if (await esegui(() => dati.salva(d))) {
    $('dettagli').open = false; scrollTo(0, 0);
    $('ok').textContent = 'Dati salvati. Il sito degli utenti è aggiornato.'; $('ok').hidden = false;
    setTimeout(() => { $('ok').hidden = true; }, 6000);
  }
  $('salva').disabled = false;
};
$('esci').onclick = () => { tieni(null); richieste = []; vista(); };
$('svuota').onclick = () => { $('conferma').hidden = false; };
$('no').onclick = () => { $('conferma').hidden = true; };
$('si').onclick = async () => { $('conferma').hidden = true; primo = true; await esegui(() => dati.svuota()); };
vista(); carica();
setInterval(() => { if (!document.hidden && $('conferma').hidden && !$('dettagli').open) carica(); }, 15000);
}
