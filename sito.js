{
let info = null;
let occupati = {}, scelti = [], invio = false, pronta = false;
const bottoni = {};
for (const f of FILE) {
  const riga = crea('div', null, 'fila' + (f === 'K' ? ' stacco' : '')), box = crea('div'), n = postiFila(f);
  for (let i = 1; i <= n; i++) {
    const b = crea('button', i), d = i - 1 - (n - 1) / 2, id = f + i;
    b.type = 'button'; b.style.transform = `translateY(${Math.round((49 - d * d) * 0.3)}px)`;
    b.onclick = () => tocca(id);
    bottoni[id] = b; box.append(b);
  }
  const fine = crea('b', f); fine.setAttribute('aria-hidden', 'true');
  riga.append(crea('b', f), box, fine); $('platea').append(riga);
}

const PAROLE = { libero: 'libero', scelto: 'scelto', attesa: 'in attesa', confermata: 'occupato' };
const errore = (t) => { $('errore').textContent = t || ''; $('errore').hidden = !t; };
const stato = (t) => { $('stato').textContent = t || ''; $('stato').hidden = !t; };
const euro = (n) => n.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' });
const disegna = () => {
  for (const id in bottoni) {
    const s = occupati[id] || (scelti.includes(id) ? 'scelto' : 'libero'), b = bottoni[id];
    b.className = 'posto ' + s; b.disabled = !pronta || !!occupati[id];
    b.setAttribute('aria-pressed', s === 'scelto'); b.setAttribute('aria-label', `Fila ${id[0]}, posto ${id.slice(1)}, ${PAROLE[s]}`);
  }
  const n = scelti.length, tot = info?.prezzo ? euro(n * info.prezzo) : '';
  $('barra').hidden = !n;
  $('conta').textContent = (n === 1 ? '1 posto' : n + ' posti') + (tot ? ', ' + tot : '');
  $('elencoPosti').textContent = $('riepilogo').textContent = scelti.join(', ');
  $('totale').textContent = tot && 'Totale ' + tot; $('totale').hidden = !tot;
};
const tocca = (id) => {
  if (scelti.includes(id)) scelti = scelti.filter((x) => x !== id);
  else if (scelti.length >= MAX) return stato(`Puoi scegliere al massimo ${MAX} posti.`);
  else scelti = ordina([...scelti, id]);
  stato(''); disegna();
};
const aggiorna = async () => {
  try {
    const [i, m] = await Promise.all([dati.info(), dati.mappa()]);
    info = i; pronta = i.aperte; occupati = Object.fromEntries(m.map((p) => [p.posto, p.stato]));
    $('titolo').textContent = i.titolo || ''; $('dove').textContent = [quando(i), i.teatro, i.indirizzo].filter(Boolean).join(', ');
    $('titolare').textContent = i.titolare || 'La compagnia'; $('mailPrivacy').textContent = i.emailPrivacy || '';
    const persi = invio ? [] : scelti.filter((id) => occupati[id]);
    scelti = pronta ? scelti.filter((id) => invio || !occupati[id]) : [];
    if (!pronta) stato('Le prenotazioni non sono ancora aperte.');
    else if (persi.length) { const t = `Appena presi da altri: ${persi.join(', ')}. Scegline altri.`; stato(t); if (!scelti.length) $('finestra').close(); }
    else if (/^(Carico|Le pren|Non riesco)/.test($('stato').textContent)) stato('');
  } catch (e) { pronta = false; stato(e.message === 'NON_COLLEGATO' ? 'Le prenotazioni non sono ancora aperte.' : 'Non riesco a caricare i posti. Riprovo tra poco.'); }
  disegna();
};
const modulo = (si) => { $('modulo').hidden = !si; $('fatto').hidden = si; };
$('continua').onclick = () => { modulo(true); errore(''); $('finestra').showModal(); };
$('indietro').onclick = $('chiudi').onclick = () => $('finestra').close();
$('linkPrivacy').onclick = () => $('finestra').close();
$('modulo').onsubmit = async (e) => {
  e.preventDefault();
  if (invio) return;
  const nome = $('nome').value.trim(), tel = numero($('telefono').value), posti = [...scelti];
  if (nome.length < 2) return errore('Scrivi nome e cognome.');
  if (tel.length < 10 || tel.length > 15) return errore('Controlla il numero di telefono.');
  invio = true; errore(''); $('invia').disabled = true; $('invia').textContent = 'Blocco i posti...';
  try {
    const codice = await dati.prenota(nome, tel, posti);
    const link = waLink(info.whatsapp, `Ciao Scacciapensieri! Vorrei prenotare per "${info.titolo}", ${quando(info)}.\nPosti: ${posti.join(', ')}\nNome: ${nome}\nCodice: ${codice}`);
    $('presi').textContent = posti.join(', '); $('wa').href = link; scelti = [];
    modulo(false); location.href = link;
  } catch (x) {
    errore({ POSTI_OCCUPATI: 'Uno di questi posti è stato appena preso. Premi "Cambia posti" e scegline un altro.', NON_APERTE: 'Le prenotazioni sono chiuse.', TELEFONO_NON_VALIDO: 'Controlla il numero di telefono.' }[x.message] || 'Richiesta non inviata. Controlla la connessione e riprova.');
    if (x.message === 'POSTI_OCCUPATI') { try { occupati = Object.fromEntries((await dati.mappa()).map((p) => [p.posto, p.stato])); } catch {} scelti = scelti.filter((id) => !occupati[id]); disegna(); $('riepilogo').textContent = posti.join(', '); }
  }
  invio = false; $('invia').disabled = false; $('invia').textContent = 'Prenota e invia su WhatsApp';
  if (!$('fatto').hidden) aggiorna();
};
const naviga = () => {
  const p = location.hash === '#privacy';
  $('sito').hidden = p; $('privacy').hidden = !p; scrollTo(0, 0);
};
addEventListener('hashchange', naviga);
naviga(); disegna(); aggiorna();
setInterval(() => { if (!document.hidden && !invio && !$('finestra').open) aggiorna(); }, 15000);
}
