{
/* ---------- Mappa ---------- */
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
const errore = (t) => { $('errore').textContent = t || ''; $('errore').hidden = !t; };
const tocca = (id) => {
  if (invio) return;
  if (scelti.includes(id)) scelti = scelti.filter((x) => x !== id);
  else if (scelti.length >= MAX) return errore(`Puoi scegliere al massimo ${MAX} posti per richiesta.`);
  else scelti = ordina([...scelti, id]);
  errore(''); mostraModulo(true); disegna();
};
const PAROLE = { libero: 'libero', scelto: 'scelto', attesa: 'in attesa', confermata: 'occupato' };
const disegna = () => {
  for (const id in bottoni) {
    const s = occupati[id] || (scelti.includes(id) ? 'scelto' : 'libero'), b = bottoni[id];
    b.className = 'posto ' + s; b.disabled = !pronta || !!occupati[id];
    b.setAttribute('aria-pressed', s === 'scelto'); b.setAttribute('aria-label', `Fila ${id[0]}, posto ${id.slice(1)}, ${PAROLE[s]}`);
  }
  const n = scelti.length;
  $('conta').textContent = n ? (n === 1 ? '1 posto scelto' : `${n} posti scelti`) + (C.prezzo ? `, totale ${(n * C.prezzo).toLocaleString('it-IT', { style: 'currency', currency: 'EUR' })}` : '') : 'Tocca una poltrona libera sulla mappa.';
  $('chips').replaceChildren(...scelti.map((id) => { const b = crea('button', id + ' ×'); b.type = 'button'; b.setAttribute('aria-label', 'Togli il posto ' + id); b.onclick = () => tocca(id); return b; }));
  const nome = $('nome').value.trim().length > 1;
  $('invia').disabled = invio || !pronta || !n || !nome;
  $('invia').textContent = invio ? 'Blocco i posti...' : !pronta ? 'Prenotazioni chiuse' : !n ? 'Scegli un posto' : !nome ? 'Scrivi il tuo nome' : 'Prenota e invia su WhatsApp';
};
const aggiorna = async () => {
  try {
    const [m, aperte] = await Promise.all([dati.mappa(), dati.aperte()]);
    occupati = Object.fromEntries(m.map((p) => [p.posto, p.stato]));
    pronta = aperte; $('chiuse').hidden = aperte; $('stato').hidden = true;
    const persi = invio ? [] : scelti.filter((id) => occupati[id]);
    if (persi.length) { scelti = scelti.filter((id) => !occupati[id]); errore(`Appena presi da altri: ${persi.join(', ')}. Scegline altri.`); }
  } catch { $('stato').hidden = false; }
  disegna();
};
const mostraModulo = (si) => { $('modulo').hidden = !si; $('fatto').hidden = si; };

$('nome').oninput = disegna;
$('modulo').onsubmit = async (e) => {
  e.preventDefault();
  if (invio || $('invia').disabled) return;
  const nome = $('nome').value.trim(), posti = [...scelti];
  invio = true; errore(''); disegna();
  try {
    const codice = await dati.prenota(nome, posti);
    const testo = `Ciao Scacciapensieri! Vorrei prenotare per "${titolo}", ${quando}.\nPosti: ${posti.join(', ')}\nNome: ${nome}\nCodice richiesta: ${codice}`;
    const link = `https://wa.me/${String(C.whatsapp).replace(/\D/g, '')}?text=${encodeURIComponent(testo)}`;
    scelti = []; $('presi').textContent = posti.join(', '); $('codice').textContent = codice; $('wa').href = link;
    mostraModulo(false); $('fatto').focus();
    if (!DEMO) location.href = link;
  } catch (x) {
    errore({ POSTI_OCCUPATI: 'Qualcuno ha appena preso uno di questi posti. Controlla la mappa e riprova.', NON_APERTE: 'Le prenotazioni non sono aperte in questo momento.' }[x.message] || 'Richiesta non inviata: controlla la connessione e riprova.');
  }
  invio = false; await aggiorna();
};
$('altra').onclick = () => { mostraModulo(true); disegna(); };

/* ---------- Avvio ---------- */
$('titolare').textContent = C.titolare || '[Nome del responsabile, da completare]';
$('mailPrivacy').textContent = C.emailPrivacy || '[email da completare]';
const naviga = () => {
  if (location.hash === '#gestione') return location.replace('gestione.html');
  const p = location.hash === '#privacy';
  $('sito').hidden = p; $('privacy').hidden = !p;
  if (p) return scrollTo(0, 0);
  aggiorna();
  if (location.hash === '#posti') $('posti').scrollIntoView();
};
addEventListener('hashchange', naviga);
naviga();
const sc = $('scorri'); sc.scrollLeft = (sc.scrollWidth - sc.clientWidth) / 2;
if (!DEMO) setInterval(() => { if (!document.hidden && !invio) aggiorna(); }, 15000);
}
