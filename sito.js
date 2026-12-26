{
let info = null, occupati = {}, scelti = [], quanti = 2, passo = 'avviso', invio = false, caricato = false, mia = null;
const PASSI = ['quanti', 'posti', 'dati', 'invio'], MEMORIA = 'scaccia-richiesta';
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

const PAROLE = { libero: 'libero', scelto: 'scelto da te', attesa: 'in attesa di conferma', confermata: 'occupato' };
const posti = (n) => n === 1 ? '1 posto' : n + ' posti';
const euro = (n) => n.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' });
const liberi = () => TOTALE - Object.keys(occupati).length;
const massimo = () => Math.min(MAX, liberi());
const mostra = (id, t) => { $(id).textContent = t || ''; $(id).hidden = !t; };
// "Fila F: 7, 8"
const esteso = (l) => {
  const f = {}; ordina(l).forEach((id) => (f[id[0]] ||= []).push(id.slice(1)));
  return Object.entries(f).map(([k, v]) => `Fila ${k}, ${v.length > 1 ? 'posti' : 'posto'} ${v.join(', ')}`).join('; ');
};
const righe = (el, voci) => el.replaceChildren(...voci.filter(([, v]) => v).flatMap(([k, v]) => [crea('dt', k), crea('dd', v)]));
const ricorda = (r) => { mia = r; try { r ? localStorage.setItem(MEMORIA, JSON.stringify(r)) : localStorage.removeItem(MEMORIA); } catch {} };
try { mia = JSON.parse(localStorage.getItem(MEMORIA)); } catch {}

/* ---------- Disegno ---------- */
let guidaExtra = '';
const disegna = () => {
  for (const id in bottoni) {
    const s = occupati[id] || (scelti.includes(id) ? 'scelto' : 'libero'), b = bottoni[id];
    b.className = 'posto ' + s; b.disabled = !!occupati[id];
    b.setAttribute('aria-pressed', s === 'scelto'); b.setAttribute('aria-label', `Fila ${id[0]}, posto ${id.slice(1)}, ${PAROLE[s]}`);
  }
  $('quanti').textContent = quanti; $('meno').disabled = quanti <= 1; $('piu').disabled = quanti >= massimo();
  $('liberi').textContent = quanti >= MAX ? `Massimo ${MAX} posti per prenotazione.` : `${posti(liberi())} ${liberi() === 1 ? 'libero' : 'liberi'} in platea.`;
  const mancano = quanti - scelti.length;
  $('tPosti').textContent = quanti === 1 ? 'Tocca il posto che vuoi' : `Tocca ${quanti} posti`;
  $('guida').textContent = guidaExtra || (mancano === 0 ? `${esteso(scelti)}. Ora premi Avanti.` : scelti.length ? `${esteso(scelti)}. ${mancano === 1 ? 'Ne manca 1.' : `Ne mancano ${mancano}.`}` : 'I posti rossi sono liberi.');
  const i = PASSI.indexOf(passo);
  $('tappe').hidden = $('barra').hidden = i < 0;
  [...$('tappe').children].forEach((li, n) => { li.className = n < i ? 'fatta' : n === i ? 'ora' : ''; n === i ? li.setAttribute('aria-current', 'step') : li.removeAttribute('aria-current'); });
  $('indietro').hidden = i === 0;
  $('avanti').disabled = invio || (passo === 'posti' && mancano > 0);
  $('avanti').textContent = passo === 'quanti' ? 'Scegli i posti' : passo === 'invio' ? (invio ? 'Blocco i posti...' : 'Prenota e apri WhatsApp') : passo === 'posti' && mancano > 0 ? (mancano === 1 ? 'Manca 1 posto' : `Mancano ${mancano} posti`) : 'Avanti';
  if (passo === 'invio') righe($('riepilogo'), [['Spettacolo', info.titolo], ['Quando', quando(info)], ['Dove', [info.teatro, info.indirizzo].filter(Boolean).join(', ')], ['Posti', esteso(scelti)], ['Totale', info.prezzo ? euro(quanti * info.prezzo) : ''], ['Nome', $('nome').value.trim()], ['WhatsApp', '+' + numero($('telefono').value)]]);
};
const vai = (p, storia = true) => {
  passo = p; guidaExtra = '';
  ['avviso', 'fatto', ...PASSI].forEach((x) => { $('s-' + x).hidden = x !== p; });
  document.body.classList.toggle('compatto', PASSI.indexOf(p) > 0 || p === 'fatto');
  if (storia && PASSI.includes(p)) history.pushState({ p }, '', '#' + p);
  disegna(); scrollTo(0, 0);
  if (caricato) $('s-' + p).querySelector('h2').focus({ preventScroll: true });
};
const avviso = (t, p, riprova) => { $('tAvviso').textContent = t; $('pAvviso').textContent = p; $('riprova').hidden = !riprova; if (passo !== 'avviso') vai('avviso', false); else disegna(); };

/* ---------- La prenotazione gia inviata ---------- */
const FATTO = {
  attesa: ['Manca solo la conferma', 'I posti sono bloccati per te. Se non hai ancora premuto invio su WhatsApp, fallo ora: la compagnia ti risponde lì.', 'Apri WhatsApp e invia'],
  confermata: ['Prenotazione confermata', 'I posti sono tuoi. All\'ingresso mostra questo codice.', 'Scrivi alla compagnia'],
  rifiutata: ['Posti non confermati', 'La compagnia non ha confermato questi posti, che sono tornati liberi. Puoi sceglierne altri.', 'Scrivi alla compagnia']
};
const mostraMia = async () => {
  const s = await dati.stato(mia.codice, mia.tel);
  if (!FATTO[s]) { ricorda(null); return false; }
  const [t, p, b] = FATTO[s];
  $('tFatto').textContent = t; $('pFatto').textContent = p; $('wa').textContent = b; $('wa').href = s === 'attesa' ? mia.link : waLink('+' + info.whatsapp, `Ciao Scacciapensieri! Ti scrivo per la prenotazione ${mia.codice}.`);
  $('altra').hidden = !info.aperte || !liberi();
  righe($('ricevuta'), [['Codice', mia.codice], ['Spettacolo', info.titolo], ['Quando', quando(info)], ['Dove', [info.teatro, info.indirizzo].filter(Boolean).join(', ')], ['Posti', esteso(mia.posti)], ['Nome', mia.nome]]);
  if (passo !== 'fatto') { history.replaceState(null, '', location.pathname); vai('fatto', false); }
  return true;
};

/* ---------- Dati dal database ---------- */
const aggiorna = async () => {
  if (invio) return;
  try {
    const [i, m] = await Promise.all([dati.info(), dati.mappa()]);
    if (invio) return;
    info = i; occupati = Object.fromEntries(m.map((p) => [p.posto, p.stato]));
    $('titolo').textContent = i.titolo || ''; $('dove').textContent = [quando(i), i.teatro, i.indirizzo].filter(Boolean).join(', ');
    $('titolare').textContent = i.titolare || 'chi gestisce la compagnia'; $('mailPrivacy').textContent = i.emailPrivacy || '';
    if (mia && (passo === 'fatto' || passo === 'avviso') && await mostraMia()) { caricato = true; return; }
    if (!i.aperte) avviso('Prenotazioni chiuse', i.giorno ? 'Lo spettacolo è già andato in scena. Torna a trovarci per il prossimo.' : 'Il prossimo spettacolo non è ancora in vendita. Torna a trovarci presto.');
    else if (!liberi()) avviso('Tutto esaurito', 'Non ci sono più posti liberi per questo spettacolo.');
    else {
      quanti = Math.min(quanti, massimo());
      const persi = scelti.filter((id) => occupati[id]);
      scelti = scelti.filter((id) => !occupati[id]);
      if (passo === 'avviso' || passo === 'fatto') { history.replaceState({ p: 'quanti' }, '', '#quanti'); vai('quanti', false); }
      else if (persi.length && passo !== 'quanti') { if (passo !== 'posti') vai('posti'); guidaExtra = `Qualcuno ha appena preso: ${esteso(persi)}. Scegline ${persi.length === 1 ? 'un altro' : 'altri'}.`; }
    }
    disegna();
  } catch { if (passo === 'avviso') avviso('Non riesco a caricare i posti', 'Controlla la connessione e premi Riprova.', true); }
  caricato = true;
};

/* ---------- Azioni ---------- */
const tocca = (id) => {
  guidaExtra = '';
  if (scelti.includes(id)) scelti = scelti.filter((x) => x !== id);
  else if (quanti === 1) scelti = [id];
  else if (scelti.length >= quanti) guidaExtra = `Hai già scelto ${posti(quanti)}. Per cambiare, tocca prima un posto giallo per toglierlo.`;
  else scelti = ordina([...scelti, id]);
  disegna();
};
$('auto').onclick = () => {
  let migliore = null;
  [...FILE].forEach((f, r) => {
    const n = postiFila(f);
    for (let i = 1; i + quanti - 1 <= n; i++) {
      const g = Array.from({ length: quanti }, (_, k) => f + (i + k));
      if (g.some((id) => occupati[id])) continue;
      const voto = Math.abs(r - 4) + Math.abs(i + (quanti - 1) / 2 - (n + 1) / 2);
      if (!migliore || voto < migliore.voto) migliore = { voto, g };
    }
  });
  if (migliore) { scelti = migliore.g; guidaExtra = ''; } else guidaExtra = `Non ci sono ${quanti} posti vicini. Toccali tu sulla mappa.`;
  disegna();
};
$('zoom').onclick = () => {
  const g = $('platea').classList.toggle('grande'), s = $('scorri');
  $('zoom').setAttribute('aria-pressed', g); $('zoom').textContent = g ? 'Vedi tutta la mappa' : 'Ingrandisci la mappa';
  s.scrollLeft = (s.scrollWidth - s.clientWidth) / 2;
};
$('meno').onclick = () => { quanti--; scelti = scelti.slice(0, quanti); disegna(); };
$('piu').onclick = () => { quanti++; disegna(); };
const controllaDati = () => {
  const tel = numero($('telefono').value), nome = $('nome').value.trim();
  mostra('eNome', nome.length < 3 || !nome.includes(' ') ? 'Scrivi nome e cognome.' : '');
  mostra('eTel', tel.length < 11 || tel.length > 15 ? 'Il numero non è completo. Esempio: 333 1234567.' : '');
  const primo = !$('eNome').hidden ? 'nome' : !$('eTel').hidden ? 'telefono' : '';
  if (primo) $(primo).focus();
  return !primo;
};
$('nome').oninput = () => mostra('eNome'); $('telefono').oninput = () => mostra('eTel');
$('modulo').onsubmit = (e) => { e.preventDefault(); $('avanti').click(); };
$('indietro').onclick = () => { if (!invio) history.back(); };
$('avanti').onclick = async () => {
  if (passo === 'quanti') return vai('posti');
  if (passo === 'posti') return vai('dati');
  if (passo === 'dati') { if (controllaDati()) { mostra('errore'); vai('invio'); } return; }
  if (invio) return;
  invio = true; mostra('errore'); disegna();
  const nome = $('nome').value.trim(), tel = numero($('telefono').value), scelta = [...scelti];
  try {
    const codice = await dati.prenota(nome, tel, scelta);
    const link = waLink('+' + info.whatsapp, `Ciao Scacciapensieri! Vorrei prenotare per "${info.titolo}", ${quando(info)}.\n${esteso(scelta)}\nNome: ${nome}\nCodice: ${codice}`);
    ricorda({ codice, tel, nome, posti: scelta, link }); scelti = []; invio = false;
    scelta.forEach((id) => { occupati[id] = 'attesa'; });
    try { await mostraMia(); } catch {}
    location.href = link;
  } catch (x) {
    invio = false;
    if (x.message === 'POSTI_OCCUPATI') return aggiorna();
    mostra('errore', x.message === 'NON_APERTE' ? 'Le prenotazioni sono state chiuse.' : 'Richiesta non inviata: i posti non sono stati bloccati. Controlla la connessione e premi di nuovo il tasto.');
    disegna();
  }
};
$('altra').onclick = () => { ricorda(null); scelti = []; quanti = Math.min(2, massimo()); vai('quanti'); };
$('riprova').onclick = () => { avviso('Un momento...', 'Sto caricando i posti.'); aggiorna(); };

/* ---------- Navigazione: funziona anche il tasto indietro del telefono ---------- */
const naviga = () => {
  const priv = location.hash === '#privacy';
  $('sito').hidden = priv; $('privacy').hidden = !priv;
  if (priv) return scrollTo(0, 0);
  const p = location.hash.slice(1);
  if (passo === 'fatto' || passo === 'avviso' || invio) return;
  if (PASSI.includes(p) && p !== passo && PASSI.indexOf(p) <= PASSI.indexOf(passo) + (p === 'posti' || scelti.length === quanti ? 1 : 0)) vai(p, false);
};
addEventListener('popstate', naviga);
$('tornaPrivacy').onclick = (e) => { e.preventDefault(); if (caricato && history.length > 1) history.back(); else { location.hash = ''; } };
naviga(); disegna(); aggiorna();
addEventListener('visibilitychange', () => { if (!document.hidden) aggiorna(); });
addEventListener('pageshow', (e) => { if (e.persisted) aggiorna(); });
setInterval(() => { if (!document.hidden) aggiorna(); }, 15000);
}
