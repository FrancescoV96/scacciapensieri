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
