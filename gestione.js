{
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
vistaGestione(); carica();
if (!DEMO) setInterval(() => { if (!document.hidden && $('conferma').hidden) carica(); }, 15000);
}
