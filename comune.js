const C = window.CONFIG, $ = (id) => document.getElementById(id);
const FILE = 'ABCDEFGHIJKLMNOPQ', TOTALE = 234, MAX = 10;
const postiFila = (f) => (f < 'K' ? 15 : 12);
const ordina = (l) => [...l].sort((a, b) => a.charCodeAt(0) - b.charCodeAt(0) || a.slice(1) - b.slice(1));
const crea = (tag, testo, classe) => { const e = document.createElement(tag); if (testo != null) e.textContent = testo; if (classe) e.className = classe; return e; };
// Numero in formato internazionale senza "+": aggiunge 39 ai numeri italiani scritti senza prefisso.
const numero = (t) => {
  const s = String(t || '').trim(), n = s.replace(/\D/g, '');
  if (s.startsWith('+')) return n;
  if (n.startsWith('00')) return n.slice(2);
  return n.length <= 10 ? '39' + n : n;
};
const waLink = (tel, testo) => `https://wa.me/${numero(tel)}?text=${encodeURIComponent(testo)}`;
const quando = (i) => i?.giorno ? new Date(i.giorno + 'T12:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + (i.ora ? ', ore ' + i.ora : '') : '';

let sessione = null;
try { sessione = JSON.parse(sessionStorage.getItem('scaccia-sessione')); } catch {}
const tieni = (s) => { sessione = s; try { s ? sessionStorage.setItem('scaccia-sessione', JSON.stringify(s)) : sessionStorage.removeItem('scaccia-sessione'); } catch {} };
const base = C.supabaseUrl.trim().replace(/\/+$/, '');
const chiama = async (via, corpo, token) => {
  if (!base) throw Error('NON_COLLEGATO');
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
const dati = {
  info: () => chiama('/rest/v1/rpc/teatro_info', {}),
  mappa: () => chiama('/rest/v1/rpc/teatro_mappa', {}),
  prenota: (p_nome, p_telefono, p_posti) => chiama('/rest/v1/rpc/teatro_prenota', { p_nome, p_telefono, p_posti }),
  stato: (p_codice, p_telefono) => chiama('/rest/v1/rpc/teatro_stato', { p_codice, p_telefono }),
  lista: () => riservata('teatro_lista'),
  decidi: (p_id, p_stato) => riservata('teatro_decidi', { p_id, p_stato }),
  salva: (p_dati) => riservata('teatro_salva', { p_dati }),
  svuota: () => riservata('teatro_svuota'),
  entra: (email, password) => accesso('password', { email, password })
};
