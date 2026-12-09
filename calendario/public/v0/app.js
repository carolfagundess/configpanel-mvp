// Front do calendário. Caminhos relativos ("api/...") para funcionar em /calendario/.
const $ = id => document.getElementById(id);
let cur = new Date(); cur.setDate(1);
let events = [], editing = null;
const token = () => sessionStorage.getItem('jwt');
const authed = () => { const t = token(); if (!t) return false; try { return JSON.parse(atob(t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).exp > Date.now()/1000; } catch { return false; } };
const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

async function api(method, url, data) {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json', ...(token() ? { Authorization: 'Bearer ' + token() } : {}) }, body: data ? JSON.stringify(data) : undefined });
  if (r.status === 401 && url !== 'api/login') { sessionStorage.removeItem('jwt'); ui(); }
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'erro ' + r.status);
  return r.status === 204 ? null : r.json();
}

function ui() {
  const a = authed();
  $('btnLogin').hidden = a; $('btnLogout').hidden = !a; $('btnNovo').hidden = !a; $('hint').hidden = a;
  $('who').textContent = a ? 'logada como ' + JSON.parse(atob(token().split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).sub : '';
  document.body.classList.toggle('auth', a); render();
}

function render() {
  $('mes').textContent = cur.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const start = new Date(cur); start.setDate(1 - cur.getDay());
  const g = $('grid'); g.innerHTML = ''; const today = iso(new Date());
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i); const k = iso(d);
    const c = document.createElement('div');
    c.className = 'day' + (d.getMonth() !== cur.getMonth() ? ' out' : '') + (k === today ? ' today' : '');
    c.innerHTML = `<div class="n">${d.getDate()}</div>`;
    events.filter(e => e.date === k).sort((a,b) => (a.time||'').localeCompare(b.time||'')).forEach(e => {
      const el = document.createElement('div'); el.className = 'ev';
      el.textContent = (e.time ? e.time + ' ' : '') + e.title; el.title = el.textContent;
      el.onclick = () => authed() && openEv(e); c.appendChild(el);
    });
    g.appendChild(c);
  }
}

function openEv(e) {
  editing = e; const f = $('fEv'); $('eEv').textContent = '';
  $('tEv').textContent = e ? 'Editar evento' : 'Novo evento'; $('delEv').hidden = !e;
  f.title.value = e?.title || ''; f.date.value = e?.date || iso(new Date()); f.time.value = e?.time || '';
  $('dlgEv').showModal();
}

async function load() { events = await api('GET', 'api/events'); render(); }

$('dow').innerHTML = ['dom','seg','ter','qua','qui','sex','sáb'].map(d => `<div>${d}</div>`).join('');
$('prev').onclick = () => { cur.setMonth(cur.getMonth() - 1); render(); };
$('next').onclick = () => { cur.setMonth(cur.getMonth() + 1); render(); };
$('btnLogin').onclick = () => { $('eLogin').textContent = ''; $('dlgLogin').showModal(); };
$('btnLogout').onclick = () => { sessionStorage.removeItem('jwt'); ui(); };
$('btnNovo').onclick = () => openEv(null);
$('okLogin').onclick = async ev => {
  ev.preventDefault(); const f = $('fLogin');
  try { const r = await api('POST', 'api/login', { user: f.user.value, pass: f.pass.value }); sessionStorage.setItem('jwt', r.token); f.reset(); $('dlgLogin').close(); ui(); }
  catch (e) { $('eLogin').textContent = e.message; }
};
$('okEv').onclick = async ev => {
  ev.preventDefault(); const f = $('fEv'); if (!f.reportValidity()) return;
  const data = { title: f.title.value, date: f.date.value, time: f.time.value };
  try { editing ? await api('PUT', 'api/events/' + editing.id, data) : await api('POST', 'api/events', data); $('dlgEv').close(); load(); }
  catch (e) { $('eEv').textContent = e.message; }
};
$('delEv').onclick = async () => { if (!editing) return; try { await api('DELETE', 'api/events/' + editing.id); $('dlgEv').close(); load(); } catch (e) { $('eEv').textContent = e.message; } };
ui(); load();
