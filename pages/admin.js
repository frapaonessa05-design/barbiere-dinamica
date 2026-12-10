import { useEffect, useState } from 'react';
import { supabase, TIME_SLOTS, formatPrice, todayLocalStr, addDaysLocalStr, isValidDateStr, normalizePhone, normalizeWhatsApp, isValidPhone } from '../lib/supabase';

const STATUS_LABEL = { pending: 'In attesa', confirmed: 'Confermata', completed: 'Completata', cancelled: 'Annullata' };

export default function Admin() {
  const [authed, setAuthed] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [bookings, setBookings] = useState([]);
  const [services, setServices] = useState([]);
  const [blocked, setBlocked] = useState([]);
  const [settings, setSettings] = useState({});
  const [filterDate, setFilterDate] = useState(todayLocalStr());
  const [newService, setNewService] = useState({ name: '', duration_minutes: 30, price_euro: '15' });
  const [waitlist, setWaitlist] = useState([]);
  const [freedSlots, setFreedSlots] = useState([]);
  const [tomorrowReminders, setTomorrowReminders] = useState([]);
  const [recallClients, setRecallClients] = useState([]);
  const [blockForm, setBlockForm] = useState({ date: '', time: '09:00', reason: '' });
  const [moveForm, setMoveForm] = useState({});
  const [tab, setTab] = useState('agenda');
  const [actionError, setActionError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', duration_minutes: 30, price_euro: '' });

  function reportError(err) {
    if (err) { setActionError(err.message); alert(err.message); return true; }
    return false;
  }

  useEffect(() => { if (typeof window !== 'undefined' && sessionStorage.getItem('barbiere-admin') === '1') setAuthed(true); }, []);
  useEffect(() => { if (authed) loadAll(); }, [authed, filterDate]);

  async function login(e) {
    e.preventDefault(); setError('');
    const res = await fetch('/api/admin-login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin }) });
    const data = await res.json();
    if (data.ok) { sessionStorage.setItem('barbiere-admin', '1'); setAuthed(true); }
    else setError(data.error || 'PIN errato');
  }

  async function loadAll() {
    const { data: b } = await supabase.from('bookings').select('*, services(name)').eq('date', filterDate).order('time');
    setBookings(b || []);
    const { data: s } = await supabase.from('services').select('*').order('price_cents');
    setServices(s || []);
    const { data: bl } = await supabase.from('blocked_slots').select('*').eq('date', filterDate).order('time');
    setBlocked(bl || []);
    const { data: st } = await supabase.from('settings').select('*');
    const map = {}; (st || []).forEach((r) => { map[r.key] = r.value; });
    setSettings(map);
    loadWaitlistAndFreed();
    loadRemindersAndRecall();
  }

  // Lista d'attesa + slot liberati: uno slot in attesa è "liberato" quando
  // in quel giorno/ora non c'è più nessuna prenotazione attiva né un blocco.
  // È un calcolo sullo stato attuale, non un evento: non si inventa nulla.
  async function loadWaitlistAndFreed() {
    try {
      const { data: w } = await supabase.from('waitlist').select('*, services(name)').eq('status', 'waiting').gte('date', todayLocalStr()).order('date').order('time');
      const list = w || [];
      setWaitlist(list);
      const freed = [];
      for (const row of list) {
        const { data: bk } = await supabase.from('bookings').select('id').eq('date', row.date).eq('time', row.time).neq('status', 'cancelled');
        const { data: bl } = await supabase.from('blocked_slots').select('id').eq('date', row.date).eq('time', row.time);
        if ((!bk || bk.length === 0) && (!bl || bl.length === 0)) freed.push(row);
      }
      setFreedSlots(freed);
    } catch { setWaitlist([]); setFreedSlots([]); }
  }

  // Promemoria di domani + clienti da richiamare (solo dati reali di bookings).
  async function loadRemindersAndRecall() {
    try {
      const tomorrow = addDaysLocalStr(todayLocalStr(), 1);
      const { data: tb } = await supabase.from('bookings').select('*, services(name)').eq('date', tomorrow).in('status', ['pending', 'confirmed']).order('time');
      setTomorrowReminders(tb || []);
      const { data: future } = await supabase.from('bookings').select('customer_phone').gte('date', todayStr()).in('status', ['pending', 'confirmed']);
      const futurePhones = new Set((future || []).map((r) => normalizePhone(r.customer_phone)));
      const { data: all } = await supabase.from('bookings').select('customer_name, customer_phone, date, status').lt('date', todayStr()).in('status', ['completed', 'confirmed']).order('date', { ascending: false });
      const byPhone = {};
      (all || []).forEach((r) => {
        if (futurePhones.has(normalizePhone(r.customer_phone))) return; // ha già un appuntamento: non richiamarlo
        if (!byPhone[r.customer_phone]) byPhone[r.customer_phone] = r;
      });
      const today = new Date(todayStr() + 'T12:00:00');
      const rec = Object.values(byPhone).map((r) => {
        const last = new Date(r.date + 'T12:00:00');
        const days = Math.round((today - last) / 86400000);
        return { ...r, days };
      }).filter((r) => r.days >= 21).sort((a, b) => b.days - a.days);
      setRecallClients(rec);
    } catch { setTomorrowReminders([]); setRecallClients([]); }
  }
  function todayStr() { return todayLocalStr(); }

  function waLink(phone, text) {
    return 'https://wa.me/' + normalizeWhatsApp(phone) + '?text=' + encodeURIComponent(text);
  }
  function reminderText(r) {
    return 'Ciao ' + r.customer_name + ', ti ricordo l\u2019appuntamento da Barbiere Mirko: ' + (r.services ? r.services.name : 'taglio') + ' domani ' + r.date + ' alle ' + r.time + ', in Viale Crotone 137 a Catanzaro Lido. Codice prenotazione: ' + r.code + '. Se non puoi venire, avvisaci così liberiamo il posto. A domani!';
  }
  function recallText(r) {
    return 'Ciao ' + r.customer_name + ', sono Mirko del Barbiere Mirko a Catanzaro Lido. Sono passati ' + r.days + ' giorni dall\u2019ultimo taglio: vuoi fissare il prossimo? Prenoti online in un minuto, ti lascio il link quando vuoi. A presto!';
  }
  function freedSlotText(row) {
    return 'Ciao ' + row.customer_name + ', buone notizie: si \u00e8 liberato lo slot che aspettavi da Barbiere Mirko — ' + (row.services ? row.services.name + ' ' : '') + row.date + ' alle ' + row.time + ', Viale Crotone 137 a Catanzaro Lido. Vuoi tenerlo? Rispondi qui e te lo blocco subito.';
  }

  async function setStatus(id, status) {
    setActionError('');
    const { error } = await supabase.from('bookings').update({ status }).eq('id', id);
    if (!reportError(error)) loadAll();
  }
  async function moveBooking(id) {
    setActionError('');
    const f = moveForm[id];
    if (!f || !f.date || !f.time) { alert('Scegli nuova data e orario'); return; }
    // Stessi controlli del modulo prenotazione: data valida e non passata,
    // orario in listino, giorno di chiusura, orario di oggi già passato,
    // slot bloccato, slot già occupato.
    if (!isValidDateStr(f.date)) { alert('La data non è valida'); return; }
    if (f.date < todayLocalStr()) { alert('Quella data è passata'); return; }
    if (!TIME_SLOTS.includes(f.time)) { alert('Orario non valido'); return; }
    const CLOSED = { domenica: 0, lunedi: 1, 'lunedì': 1, martedi: 2, 'martedì': 2, mercoledi: 3, 'mercoledì': 3, giovedi: 4, 'giovedì': 4, venerdi: 5, 'venerdì': 5, sabato: 6 };
    const closedNum = CLOSED[String(settings.closed_day || 'Domenica').trim().toLowerCase()];
    if (closedNum !== undefined && new Date(f.date + 'T12:00:00').getDay() === closedNum) { alert('Il salone è chiuso il ' + (settings.closed_day || 'Domenica')); return; }
    if (f.date === todayLocalStr() && f.time <= new Date().toTimeString().slice(0, 5)) { alert('Quell\u2019orario di oggi è già passato'); return; }
    const { data: bl } = await supabase.from('blocked_slots').select('id').eq('date', f.date).eq('time', f.time);
    if (bl && bl.length > 0) { alert('Quello slot è bloccato'); return; }
    const { data: clash } = await supabase.from('bookings').select('id').eq('date', f.date).eq('time', f.time).neq('status', 'cancelled').neq('id', id);
    if (clash && clash.length > 0) { alert('Quello slot è già occupato'); return; }
    const { error } = await supabase.from('bookings').update({ date: f.date, time: f.time }).eq('id', id);
    if (!reportError(error)) loadAll();
  }
  async function addBlocked(e) {
    e.preventDefault();
    setActionError('');
    const { error } = await supabase.from('blocked_slots').insert({ date: blockForm.date, time: blockForm.time, reason: blockForm.reason || null });
    if (reportError(error)) return;
    loadAll();
  }
  async function removeBlocked(id) {
    setActionError('');
    const { error } = await supabase.from('blocked_slots').delete().eq('id', id);
    if (!reportError(error)) loadAll();
  }
  async function addService(e) {
    e.preventDefault();
    setActionError('');
    if (!newService.name.trim()) { alert('Inserisci il nome del servizio'); return; }
    if (!Number(newService.duration_minutes) || Number(newService.duration_minutes) <= 0) { alert('Inserisci una durata valida in minuti'); return; }
    const priceCents = Math.round(Number(newService.price_euro) * 100);
    if (Number.isNaN(priceCents) || priceCents < 0) { alert('Inserisci un prezzo valido in euro'); return; }
    const { error } = await supabase.from('services').insert({ name: newService.name, duration_minutes: Number(newService.duration_minutes), price_cents: priceCents, active: true });
    if (reportError(error)) return;
    setNewService({ name: '', duration_minutes: 30, price_euro: '15' }); loadAll();
  }
  async function setWaitlistStatus(id, status) {
    setActionError('');
    const { error } = await supabase.from('waitlist').update({ status }).eq('id', id);
    if (!reportError(error)) loadAll();
  }
  async function toggleService(s) {
    setActionError('');
    const { error } = await supabase.from('services').update({ active: !s.active }).eq('id', s.id);
    if (!reportError(error)) loadAll();
  }
  async function deleteService(id) {
    if (confirm('Eliminare questo servizio?')) {
      setActionError('');
      const { error } = await supabase.from('services').delete().eq('id', id);
      if (!reportError(error)) loadAll();
    }
  }
  function startEdit(s) {
    setActionError('');
    setEditingId(s.id);
    setEditForm({ name: s.name, duration_minutes: s.duration_minutes, price_euro: (s.price_cents / 100).toString() });
  }
  function cancelEdit() { setEditingId(null); setEditForm({ name: '', duration_minutes: 30, price_euro: '' }); }
  async function saveEdit(id) {
    setActionError('');
    const name = editForm.name.trim();
    const duration = Number(editForm.duration_minutes);
    const priceCents = Math.round(Number(editForm.price_euro) * 100);
    if (!name) { alert('Inserisci il nome del servizio'); return; }
    if (!duration || duration <= 0) { alert('Inserisci una durata valida in minuti'); return; }
    if (Number.isNaN(priceCents) || priceCents < 0) { alert('Inserisci un prezzo valido in euro'); return; }
    const { error } = await supabase.from('services').update({ name, duration_minutes: duration, price_cents: priceCents }).eq('id', id);
    if (reportError(error)) return;
    setEditingId(null); loadAll();
  }
  async function saveSettings(e) {
    e.preventDefault();
    setActionError('');
    const clean = { ...settings };
    if (clean.whatsapp_number) clean.whatsapp_number = normalizeWhatsApp(clean.whatsapp_number);
    setSettings(clean);
    for (const [key, value] of Object.entries(clean)) {
      const { error } = await supabase.from('settings').upsert({ key, value: value || '' });
      if (reportError(error)) return;
    }
    alert('Impostazioni salvate'); loadAll();
  }

  const todayCount = bookings.filter((b) => b.status !== 'cancelled').length;
  const pendingCount = bookings.filter((b) => b.status === 'pending').length;
  const confirmedCount = bookings.filter((b) => b.status === 'confirmed').length;
  const completedCount = bookings.filter((b) => b.status === 'completed').length;
  const shopName = settings.shop_name || 'Barbiere Mirko';

  if (!authed) {
    return (
      <>
        <header className="site-header">
          <div className="header-inner">
            <a className="brand" href="/">{shopName}<small>Catanzaro Lido &middot; Prenotazioni online</small></a>
            <div className="header-actions">
              <a className="btn btn-ghost" href="/">Torna alla vetrina</a>
            </div>
          </div>
        </header>
        <main className="container login-card">
          <div className="card">
            <h1>Pannello del barbiere</h1>
            <p>Inserisci il PIN per gestire agenda, servizi e impostazioni.</p>
            <form onSubmit={login} className="form-grid">
              <label className="field">PIN <input type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} /></label>
              <button className="btn btn-dark" style={{ width: '100%' }}>Entra</button>
            </form>
            {error && <p className="notice notice-error">{error}</p>}
          </div>
          <p style={{ textAlign: 'center' }}><a href="/">Torna alla vetrina</a></p>
        </main>
      </>
    );
  }

  return (
    <>
      <div className="admin-hero">
        <div className="container-wide">
          <h1>Pannello del barbiere</h1>
          <p>{shopName} &middot; <a href="/">Vetrina cliente</a> &middot; <a href="#" onClick={(e) => { e.preventDefault(); sessionStorage.removeItem('barbiere-admin'); setAuthed(false); }}>Esci</a></p>
        </div>
      </div>

      <main className="container-wide">
        {actionError && <p className="notice notice-error">{actionError}</p>}
        <div className="stats-grid">
          <div className="stat-card"><div className="stat-num">{todayCount}</div><div className="stat-label">Prenotazioni attive il {filterDate}</div></div>
          <div className="stat-card"><div className="stat-num">{pendingCount}</div><div className="stat-label">In attesa</div></div>
          <div className="stat-card"><div className="stat-num">{confirmedCount}</div><div className="stat-label">Confermate</div></div>
          <div className="stat-card"><div className="stat-num">{completedCount}</div><div className="stat-label">Completate</div></div>
        </div>

        <div className="tabs">
          <button className={'tab' + (tab === 'agenda' ? ' active' : '')} onClick={() => setTab('agenda')}>Agenda</button>
          <button className={'tab' + (tab === 'servizi' ? ' active' : '')} onClick={() => setTab('servizi')}>Servizi e prezzi</button>
          <button className={'tab' + (tab === 'blocchi' ? ' active' : '')} onClick={() => setTab('blocchi')}>Blocchi orari</button>
          <button className={'tab' + (tab === 'attesa' ? ' active' : '')} onClick={() => setTab('attesa')}>Lista d&apos;attesa {freedSlots.length > 0 ? '(' + freedSlots.length + ' slot liberi!)' : ''}</button>
          <button className={'tab' + (tab === 'promemoria' ? ' active' : '')} onClick={() => setTab('promemoria')}>Promemoria e richiami</button>
          <button className={'tab' + (tab === 'impostazioni' ? ' active' : '')} onClick={() => setTab('impostazioni')}>Impostazioni</button>
        </div>

        {tab === 'agenda' && (
          <section>
            <label className="field" style={{ maxWidth: 260 }}>Data agenda
              <input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} />
            </label>
            <h2>Agenda</h2>
            {bookings.length === 0 && <p className="notice notice-info">Nessuna prenotazione per questa data.</p>}
            {bookings.map((b) => (
              <div key={b.id} className="booking-card">
                <strong>{b.time}</strong> — {b.services ? b.services.name : 'Servizio'} — {b.customer_name} ({b.customer_phone})<br />
                Codice: {b.code} — Stato: <span className={'badge' + (b.status === 'confirmed' ? ' badge-confirmed' : b.status === 'cancelled' ? ' badge-cancelled' : '')}>{STATUS_LABEL[b.status]}</span> {b.notes ? '— Note: ' + b.notes : ''}
                <div className="form-row" style={{ marginTop: 10 }}>
                  <button className="btn btn-light btn-small" onClick={() => setStatus(b.id, 'confirmed')}>Conferma</button>
                  <button className="btn btn-light btn-small" onClick={() => setStatus(b.id, 'completed')}>Completa</button>
                  <button className="btn btn-light btn-small" onClick={() => setStatus(b.id, 'cancelled')}>Annulla</button>
                </div>
                <div className="form-row" style={{ marginTop: 8 }}>
                  <input type="date" style={{ maxWidth: 170 }} onChange={(e) => setMoveForm({ ...moveForm, [b.id]: { ...moveForm[b.id], date: e.target.value } })} />
                  <select style={{ maxWidth: 130 }} onChange={(e) => setMoveForm({ ...moveForm, [b.id]: { ...moveForm[b.id], time: e.target.value } })} defaultValue="">
                    <option value="">Orario</option>
                    {TIME_SLOTS.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <button className="btn btn-dark btn-small" onClick={() => moveBooking(b.id)}>Sposta</button>
                </div>
              </div>
            ))}
          </section>
        )}

        {tab === 'servizi' && (
          <section>
            <h2>Servizi</h2>
            {services.map((s) => (
              <div key={s.id} className="admin-row">
                {editingId === s.id ? (
                  <>
                    <span className="form-row" style={{ flexWrap: 'wrap' }}>
                      <input placeholder="Nome servizio" required value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} style={{ maxWidth: 220 }} />
                      <input type="number" min="1" placeholder="Minuti" value={editForm.duration_minutes} onChange={(e) => setEditForm({ ...editForm, duration_minutes: e.target.value })} style={{ width: 90 }} />
                      <input type="number" min="0" step="0.01" placeholder="Prezzo in euro" value={editForm.price_euro} onChange={(e) => setEditForm({ ...editForm, price_euro: e.target.value })} style={{ width: 120 }} />
                    </span>
                    <span>
                      <button className="btn btn-dark btn-small" onClick={() => saveEdit(s.id)}>Salva</button>{' '}
                      <button className="btn btn-light btn-small" onClick={cancelEdit}>Annulla</button>
                    </span>
                  </>
                ) : (
                  <>
                    <span><strong>{s.name}</strong> — {formatPrice(s.price_cents)} ({s.duration_minutes} min) — {s.active ? 'Attivo' : 'Nascosto'}</span>
                    <span>
                      <button className="btn btn-light btn-small" onClick={() => startEdit(s)}>Modifica</button>{' '}
                      <button className="btn btn-light btn-small" onClick={() => toggleService(s)}>{s.active ? 'Nascondi' : 'Mostra'}</button>{' '}
                      <button className="btn btn-light btn-small" onClick={() => deleteService(s.id)}>Elimina</button>
                    </span>
                  </>
                )}
              </div>
            ))}
            <form onSubmit={addService} className="form-row" style={{ marginTop: 16 }}>
              <input placeholder="Nome servizio" required value={newService.name} onChange={(e) => setNewService({ ...newService, name: e.target.value })} style={{ maxWidth: 220 }} />
              <input type="number" placeholder="Minuti" value={newService.duration_minutes} onChange={(e) => setNewService({ ...newService, duration_minutes: e.target.value })} style={{ width: 90 }} />
              <input type="number" min="0" step="0.01" placeholder="Prezzo in euro (es. 15)" value={newService.price_euro} onChange={(e) => setNewService({ ...newService, price_euro: e.target.value })} style={{ width: 220 }} />
              <button className="btn btn-dark btn-small">Aggiungi servizio</button>
            </form>
          </section>
        )}

        {tab === 'blocchi' && (
          <section>
            <h2>Blocca un orario</h2>
            <form onSubmit={addBlocked} className="form-row">
              <input type="date" required value={blockForm.date} onChange={(e) => setBlockForm({ ...blockForm, date: e.target.value })} style={{ maxWidth: 180 }} />
              <select value={blockForm.time} onChange={(e) => setBlockForm({ ...blockForm, time: e.target.value })} style={{ maxWidth: 120 }}>{TIME_SLOTS.map((t) => <option key={t}>{t}</option>)}</select>
              <input placeholder="Motivo (facoltativo)" value={blockForm.reason} onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })} style={{ maxWidth: 240 }} />
              <button className="btn btn-dark btn-small">Blocca</button>
            </form>
            {blocked.map((x) => <p key={x.id}>{x.time} — {x.reason || 'Bloccato'} <button className="btn btn-light btn-small" onClick={() => removeBlocked(x.id)}>Sblocca</button></p>)}
          </section>
        )}

        {tab === 'attesa' && (
          <section>
            <h2>Lista d&apos;attesa</h2>
            <p style={{ color: 'var(--muted)' }}>Chi ha chiesto uno slot già occupato. Quando lo slot si libera, lo vedi qui per primo e puoi contattarlo su WhatsApp con il messaggio già pronto. Niente invii automatici: ogni messaggio parte solo con un tuo clic.</p>
            {freedSlots.length > 0 && (
              <div className="notice notice-ok">
                <p style={{ margin: '0 0 8px' }}><strong>Slot liberato!</strong> Questi slot in lista d&apos;attesa sono di nuovo liberi: contatta subito la persona, prima che li prenda qualcun altro.</p>
                {freedSlots.map((row) => (
                  <p key={row.id} style={{ margin: '6px 0' }}>
                    <strong>{row.customer_name}</strong> ({row.customer_phone}) — {row.services ? row.services.name + ' — ' : ''}{row.date} ore {row.time}{' '}
                    <a className="btn btn-dark btn-small" target="_blank" rel="noreferrer" href={waLink(row.customer_phone, freedSlotText(row))}>Scrivi su WhatsApp</a>{' '}
                    <button className="btn btn-light btn-small" onClick={() => setWaitlistStatus(row.id, 'contacted')}>Segna contattato</button>
                  </p>
                ))}
              </div>
            )}
            {waitlist.length === 0 && <p className="notice notice-info">Nessuno in lista d&apos;attesa.</p>}
            {waitlist.map((row) => (
              <div key={row.id} className="admin-row">
                <span><strong>{row.customer_name}</strong> ({row.customer_phone}) — {row.services ? row.services.name + ' — ' : ''}{row.date} ore {row.time} {freedSlots.some((f) => f.id === row.id) ? '— Slot libero ora!' : '— In attesa'}</span>
                <span>
                  <a className="btn btn-light btn-small" target="_blank" rel="noreferrer" href={waLink(row.customer_phone, freedSlotText(row))}>WhatsApp</a>{' '}
                  <button className="btn btn-light btn-small" onClick={() => setWaitlistStatus(row.id, 'booked')}>Prenotato</button>{' '}
                  <button className="btn btn-light btn-small" onClick={() => setWaitlistStatus(row.id, 'removed')}>Rimuovi</button>
                </span>
              </div>
            ))}
          </section>
        )}

        {tab === 'promemoria' && (
          <section>
            <h2>Promemoria da inviare</h2>
            <p style={{ color: 'var(--muted)' }}>Le prenotazioni di domani. Un clic apre WhatsApp con il promemoria già scritto (nome, giorno, ora, servizio, indirizzo, codice). I messaggi non partono da soli: li invii tu, uno per uno.</p>
            {tomorrowReminders.length === 0 && <p className="notice notice-info">Nessuna prenotazione per domani.</p>}
            {tomorrowReminders.map((r) => (
              <div key={r.id} className="admin-row">
                <span><strong>{r.customer_name}</strong> ({r.customer_phone}) — {r.services ? r.services.name + ' — ' : ''}domani ore {r.time} — Codice: {r.code}</span>
                <span><a className="btn btn-dark btn-small" target="_blank" rel="noreferrer" href={waLink(r.customer_phone, reminderText(r))}>Invia promemoria su WhatsApp</a></span>
              </div>
            ))}

            <h2 style={{ marginTop: 28 }}>Richiamare clienti</h2>
            <p style={{ color: 'var(--muted)' }}>Clienti con l&apos;ultima prenotazione passata da almeno 21 giorni (solo dati reali delle prenotazioni). Un messaggio gentile, mai spam: un clic, un cliente alla volta.</p>
            {recallClients.length === 0 && <p className="notice notice-info">Nessun cliente da richiamare al momento.</p>}
            {recallClients.map((r) => (
              <div key={r.customer_phone} className="admin-row">
                <span><strong>{r.customer_name}</strong> ({r.customer_phone}) — ultimo appuntamento {r.date}, {r.days} giorni fa</span>
                <span><a className="btn btn-light btn-small" target="_blank" rel="noreferrer" href={waLink(r.customer_phone, recallText(r))}>Richiamalo su WhatsApp</a></span>
              </div>
            ))}
            <p style={{ color: 'var(--muted)', marginTop: 16 }}>Testo passaparola da girare ai clienti: &ldquo;Se ti trovi bene da Barbiere Mirko, Viale Crotone 137 a Catanzaro Lido, dillo a un amico: si prenota online in un minuto, Instagram @barbiere_mirko.&rdquo;</p>
          </section>
        )}

        {tab === 'impostazioni' && (
          <section>
            <h2>Impostazioni</h2>
            <form onSubmit={saveSettings} className="form-grid" style={{ maxWidth: 480 }}>
              <label className="field">Nome salone <input value={settings.shop_name || ''} onChange={(e) => setSettings({ ...settings, shop_name: e.target.value })} /></label>
              <label className="field">Numero WhatsApp (senza +, es. 393293368161) <input value={settings.whatsapp_number || ''} onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })} /></label>
              <label className="field">Orari <input value={settings.opening_hours || ''} onChange={(e) => setSettings({ ...settings, opening_hours: e.target.value })} /></label>
              <label className="field">Giorno di chiusura <input value={settings.closed_day || ''} onChange={(e) => setSettings({ ...settings, closed_day: e.target.value })} /></label>
              <button className="btn btn-dark">Salva impostazioni</button>
            </form>
          </section>
        )}
      </main>
    </>
  );
}
