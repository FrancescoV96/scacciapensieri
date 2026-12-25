{
const C = window.CONFIG, $ = (id) => document.getElementById(id);
const FILE = 'ABCDEFGHIJKLMNOPQ', TOTALE = 234, MAX = 10;
const postiFila = (f) => (f < 'K' ? 15 : 12);
const ordina = (l) => [...l].sort((a, b) => a.charCodeAt(0) - b.charCodeAt(0) || a.slice(1) - b.slice(1));
const DEMO = !(C.supabaseUrl && C.supabaseKey);
const crea = (tag, testo, classe) => { const e = document.createElement(tag); if (testo != null) e.textContent = testo; if (classe) e.className = classe; return e; };

/* ---------- Dati: demo (questo dispositivo) o Supabase ---------- */
let memoria = null;
const esempio = () => [
  { id: '1', codice: 'DEMO01', nome: 'Anna R.', posti: ['D7', 'D8'], stato: 'attesa' },
  { id: '2', codice: 'DEMO02', nome: 'Michele T.', posti: ['H3', 'H4', 'H5'], stato: 'attesa' },
  { id: '3', codice: 'DEMO03', nome: 'Gruppo di esempio', posti: 'A6 A7 A8 A9 B5 B6 B7 B8 B9 B10'.split(' '), stato: 'confermata' },
  { id: '4', codice: 'DEMO04', nome: 'Lucia P.', posti: ['K6', 'K7'], stato: 'confermata' }
];
const leggi = () => {
  if (!memoria) { try { memoria = JSON.parse(localStorage.getItem('scaccia-demo')); } catch {} memoria ||= esempio(); }
  return memoria;
};
const salva = (l) => { memoria = l; try { localStorage.setItem('scaccia-demo', JSON.stringify(l)); } catch {} };

const demo = {
  mappa: async () => leggi().filter((r) => r.stato !== 'rifiutata').flatMap((r) => r.posti.map((posto) => ({ posto, stato: r.stato }))),
  prenota: async (nome, posti) => {
    const presi = new Set((await demo.mappa()).map((p) => p.posto));
    if (posti.some((p) => presi.has(p))) throw Error('POSTI_OCCUPATI');
    const codice = Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, '0');
    salva([{ id: codice, codice, nome, posti, stato: 'attesa' }, ...leggi()]);
    return codice;
  },
  lista: async () => leggi(),
  decidi: async (id, stato) => salva(leggi().map((r) => (r.id === id ? { ...r, stato } : r))),
  svuota: async () => { salva([]); demo.giorno = null; },
  aperte: async () => true, leggiGiorno: async () => demo.giorno, impostaGiorno: async (g) => { demo.giorno = g; }, giorno: null,
  entra: async () => {}, esci: () => {}, dentro: () => demo.ok, ok: false
};

let sessione = null;
try { sessione = JSON.parse(sessionStorage.getItem('scaccia-sessione')); } catch {}
const tieni = (s) => { sessione = s; try { s ? sessionStorage.setItem('scaccia-sessione', JSON.stringify(s)) : sessionStorage.removeItem('scaccia-sessione'); } catch {} };
const base = C.supabaseUrl.trim().replace(/\/+$/, '');
const chiama = async (via, corpo, token) => {
  const r = await fetch(base + via, { method: 'POST', headers: { apikey: C.supabaseKey.trim(), 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(corpo) });
  const t = await r.text(); let d = null; try { d = t ? JSON.parse(t) : null; } catch {}
  if (!r.ok) throw Object.assign(Error(d?.message || d?.msg || d?.error_description || 'ERRORE'), { status: r.status });
  return d;
};
const accesso = async (tipo, corpo) => { const d = await chiama('/auth/v1/token?grant_type=' + tipo, corpo); tieni({ token: d.access_token, rinnovo: d.refresh_token }); };
const riservata = async (nome, corpo = {}) => {
  try { return await chiama('/rest/v1/rpc/' + nome, corpo, sessione?.token); }
  catch (e) {
    if (e.status !== 401 || !sessione?.rinnovo) throw e;
    try { await accesso('refresh_token', { refresh_token: sessione.rinnovo }); } catch (x) { tieni(null); throw Error('SESSIONE_SCADUTA'); }
    return chiama('/rest/v1/rpc/' + nome, corpo, sessione.token);
  }
};
const online = {
  mappa: () => chiama('/rest/v1/rpc/teatro_mappa', {}),
  prenota: (p_nome, p_posti) => chiama('/rest/v1/rpc/teatro_prenota', { p_nome, p_posti }),
  lista: () => riservata('teatro_lista'),
  decidi: (p_id, p_stato) => riservata('teatro_decidi', { p_id, p_stato }),
  svuota: () => riservata('teatro_svuota'),
  aperte: async () => !!(C.titolare && C.emailPrivacy) && chiama('/rest/v1/rpc/teatro_aperte', {}),
  leggiGiorno: () => riservata('teatro_leggi_giorno'),
  impostaGiorno: (p_giorno) => riservata('teatro_imposta_giorno', { p_giorno }),
  entra: (email, password) => accesso('password', { email, password }),
  esci: () => tieni(null), dentro: () => !!sessione
};
const dati = DEMO ? demo : online;

/* ---------- Testi dello spettacolo ---------- */
const titolo = C.spettacolo || 'Titolo da annunciare';
const quando = [C.data || 'Data da definire', C.ora && 'ore ' + C.ora].filter(Boolean).join(', ');
document.querySelectorAll('[data-t]').forEach((e) => {
  e.textContent = { titolo, quando, dove: [quando, C.teatro].filter(Boolean).join(', '), luogo: [C.teatro, C.indirizzo].filter(Boolean).join(', ') }[e.dataset.t];
});
$('demo').hidden = !DEMO;
$('titolare').textContent = C.titolare || '[Nome del responsabile, da completare]';
$('mailPrivacy').textContent = C.emailPrivacy || '[email da completare]';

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

/* ---------- Gestione ---------- */
let richieste = [], filtro = 'attesa';
const avviso = (t) => { $('avviso').textContent = t || ''; $('avviso').hidden = !t; };
const spiega = (e) => ({ NON_AUTORIZZATO: 'Questa email non è abilitata alla gestione. Controlla la tabella teatro_admin.', SESSIONE_SCADUTA: 'Sessione scaduta: entra di nuovo.' }[e.message] || 'Operazione non riuscita: controlla la connessione e riprova.');
const esegui = async (f) => { try { await f(); avviso(''); await carica(); } catch (e) { avviso(spiega(e)); vistaGestione(); } };
const carica = async () => {
  if (!dati.dentro()) return;
  try { let g; [richieste, g] = await Promise.all([dati.lista(), dati.leggiGiorno()]);
    if (document.activeElement !== $('giorno')) $('giorno').value = g || '';
    const fine = g && new Date(g + 'T12:00'); fine && fine.setDate(fine.getDate() + 31);
    $('scadenza').textContent = g ? `Le prenotazioni si chiudono dopo lo spettacolo. Nomi e richieste si cancellano da soli il ${fine.toLocaleDateString('it-IT')}.` : 'Senza data le prenotazioni restano chiuse.';
    if (DEMO) $('scadenza').textContent += ' Nella demo la data è solo una prova.'; } catch (e) { avviso(spiega(e)); if (e.message === 'NON_AUTORIZZATO') dati.esci(); return vistaGestione(); }
  vistaGestione();
};
const vistaGestione = () => {
  const dentro = dati.dentro();
  $('login').hidden = dentro; $('pannello').hidden = !dentro; $('numeri').hidden = !dentro;
  if (!dentro) return;
  const somma = (s) => richieste.filter((r) => r.stato === s).reduce((n, r) => n + r.posti.length, 0);
  $('nAttesa').textContent = somma('attesa'); $('nConf').textContent = somma('confermata'); $('nLiberi').textContent = TOTALE - somma('attesa') - somma('confermata');
  document.querySelectorAll('.stati button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.f === filtro));
  const viste = richieste.filter((r) => r.stato === filtro);
  $('elenco').replaceChildren(...(viste.length ? viste.map(scheda) : [crea('p', 'Nessuna richiesta qui.', 'scheda')]));
};
const scheda = (r) => {
  const s = crea('article', null, 'scheda'), su = crea('div', null, 'su'), azioni = crea('div', null, 'due');
  su.append(crea('h3', r.nome), crea('span', ordina(r.posti).join(', '))); s.append(su, crea('p', 'Codice ' + r.codice, 'nota'));
  const tasto = (t, c, stato) => { const b = crea('button', t, c); b.type = 'button'; b.onclick = () => { b.disabled = true; esegui(() => dati.decidi(r.id, stato)); }; azioni.append(b); };
  if (r.stato === 'attesa') { tasto('Conferma', 'primario', 'confermata'); tasto('Rifiuta', 'secondario', 'rifiutata'); }
  if (r.stato === 'confermata') tasto('Libera i posti', 'secondario', 'rifiutata');
  if (azioni.children.length) s.append(azioni);
  return s;
};
document.querySelectorAll('.stati button').forEach((b) => { b.onclick = () => { filtro = b.dataset.f; vistaGestione(); }; });
$('campi').hidden = DEMO; $('email').required = $('password').required = !DEMO;
$('entra').textContent = DEMO ? 'Entra nella demo' : 'Entra';
$('login').onsubmit = async (e) => {
  e.preventDefault();
  try { await dati.entra($('email').value.trim(), $('password').value); demo.ok = true; $('password').value = ''; avviso(''); await carica(); }
  catch (x) { avviso(x.status === 400 ? 'Email o password non corretti.' : spiega(x)); }
};
$('esci').onclick = () => { demo.ok = false; dati.esci(); richieste = []; vistaGestione(); };
$('datario').onsubmit = (e) => { e.preventDefault(); $('giorno').blur(); const g = $('giorno').value; esegui(() => dati.impostaGiorno(g)); };
$('svuota').onclick = () => { $('conferma').hidden = false; };
$('no').onclick = () => { $('conferma').hidden = true; };
$('si').onclick = () => { $('conferma').hidden = true; esegui(() => dati.svuota()); };

/* ---------- Avvio ---------- */
const naviga = () => {
  const g = location.hash === '#gestione', p = location.hash === '#privacy';
  $('sito').hidden = g || p; $('gestione').hidden = !g; $('privacy').hidden = !p;
  if (p) scrollTo(0, 0);
  else if (g) { scrollTo(0, 0); vistaGestione(); carica(); } else { aggiorna(); if (location.hash === '#posti') $('posti').scrollIntoView(); }
};
addEventListener('hashchange', naviga);
naviga();
const sc = $('scorri'); sc.scrollLeft = (sc.scrollWidth - sc.clientWidth) / 2;
if (!DEMO) setInterval(() => { if (!document.hidden && !invio) $('gestione').hidden ? aggiorna() : $('conferma').hidden && carica(); }, 15000);
}
