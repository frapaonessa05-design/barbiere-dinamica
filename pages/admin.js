import { useEffect, useState } from 'react';
import { supabase, TIME_SLOTS, formatPrice } from '../lib/supabase';

const STATUS_LABEL = { pending: 'In attesa', confirmed: 'Confermata', completed: 'Completata', cancelled: 'Annullata' };

export default function Admin() {
  const [authed, setAuthed] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [bookings, setBookings] = useState([]);
  const [services, setServices] = useState([]);
  const [blocked, setBlocked] = useState([]);
  const [settings, setSettings] = useState({});
  const [filterDate, setFilterDate] = useState(new Date().toISOString().slice(0, 10));
  const [newService, setNewService] = useState({ name: '', duration_minutes: 30, price_cents: 1500 });
  const [blockForm, setBlockForm] = useState({ date: '', time: '09:00', reason: '' });
  const [moveForm, setMoveForm] = useState({});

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
  }

  async function setStatus(id, status) {
    await supabase.from('bookings').update({ status }).eq('id', id); loadAll();
  }
  async function moveBooking(id) {
    const f = moveForm[id];
    if (!f || !f.date || !f.time) { alert('Scegli nuova data e orario'); return; }
    const { data: clash } = await supabase.from('bookings').select('id').eq('date', f.date).eq('time', f.time).neq('status', 'cancelled').neq('id', id);
    if (clash && clash.length > 0) { alert('Quello slot è già occupato'); return; }
    await supabase.from('bookings').update({ date: f.date, time: f.time }).eq('id', id); loadAll();
  }
  async function addBlocked(e) {
    e.preventDefault();
    const { error } = await supabase.from('blocked_slots').insert({ date: blockForm.date, time: blockForm.time, reason: blockForm.reason || null });
    if (error) alert(error.message); else loadAll();
  }
  async function removeBlocked(id) { await supabase.from('blocked_slots').delete().eq('id', id); loadAll(); }
  async function addService(e) {
    e.preventDefault();
    await supabase.from('services').insert({ name: newService.name, duration_minutes: Number(newService.duration_minutes), price_cents: Number(newService.price_cents), active: true });
    setNewService({ name: '', duration_minutes: 30, price_cents: 1500 }); loadAll();
  }
  async function toggleService(s) { await supabase.from('services').update({ active: !s.active }).eq('id', s.id); loadAll(); }
  async function deleteService(id) { if (confirm('Eliminare questo servizio?')) { await supabase.from('services').delete().eq('id', id); loadAll(); } }
  async function saveSettings(e) {
    e.preventDefault();
    for (const [key, value] of Object.entries(settings)) {
      await supabase.from('settings').upsert({ key, value: value || '' });
    }
    alert('Impostazioni salvate'); loadAll();
  }

  const todayCount = bookings.filter((b) => b.status !== 'cancelled').length;

  if (!authed) {
    return (
      <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 420, margin: '60px auto', padding: 20 }}>
        <h1>Pannello barbiere</h1>
        <form onSubmit={login} style={{ display: 'grid', gap: 10 }}>
          <label>PIN <input type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} style={{ display: 'block', width: '100%', padding: 10 }} /></label>
          <button style={{ padding: 12, background: '#1a1a1a', color: '#fff', border: 0, borderRadius: 8 }}>Entra</button>
        </form>
        {error && <p style={{ color: 'red' }}>{error}</p>}
        <p><a href="/">Torna alla vetrina</a></p>
      </main>
    );
  }

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 860, margin: '0 auto', padding: 20 }}>
      <h1>Pannello barbiere</h1>
      <p><a href="/">Vetrina cliente</a> · <button onClick={() => { sessionStorage.removeItem('barbiere-admin'); setAuthed(false); }}>Esci</button></p>
      <label>Data agenda <input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} /></label>
      <p>{todayCount} prenotazioni attive il {filterDate}</p>

      <h2>Agenda</h2>
      {bookings.length === 0 && <p>Nessuna prenotazione per questa data.</p>}
      {bookings.map((b) => (
        <div key={b.id} style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12, marginBottom: 10 }}>
          <strong>{b.time}</strong> — {b.services ? b.services.name : 'Servizio'} — {b.customer_name} ({b.customer_phone})<br />
          Codice: {b.code} — Stato: {STATUS_LABEL[b.status]} {b.notes ? '— Note: ' + b.notes : ''}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            <button onClick={() => setStatus(b.id, 'confirmed')}>Conferma</button>
            <button onClick={() => setStatus(b.id, 'completed')}>Completa</button>
            <button onClick={() => setStatus(b.id, 'cancelled')}>Annulla</button>
          </div>
          <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
            <input type="date" onChange={(e) => setMoveForm({ ...moveForm, [b.id]: { ...moveForm[b.id], date: e.target.value } })} />
            <select onChange={(e) => setMoveForm({ ...moveForm, [b.id]: { ...moveForm[b.id], time: e.target.value } })} defaultValue="">
              <option value="">Orario</option>
              {TIME_SLOTS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <button onClick={() => moveBooking(b.id)}>Sposta</button>
          </div>
        </div>
      ))}

      <h2>Blocca un orario</h2>
      <form onSubmit={addBlocked} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <input type="date" required value={blockForm.date} onChange={(e) => setBlockForm({ ...blockForm, date: e.target.value })} />
        <select value={blockForm.time} onChange={(e) => setBlockForm({ ...blockForm, time: e.target.value })}>{TIME_SLOTS.map((t) => <option key={t}>{t}</option>)}</select>
        <input placeholder="Motivo (facoltativo)" value={blockForm.reason} onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })} />
        <button>Blocca</button>
      </form>
      {blocked.map((x) => <p key={x.id}>{x.time} — {x.reason || 'Bloccato'} <button onClick={() => removeBlocked(x.id)}>Sblocca</button></p>)}

      <h2>Servizi</h2>
      {services.map((s) => (
        <p key={s.id}>{s.name} — {formatPrice(s.price_cents)} ({s.duration_minutes} min) — {s.active ? 'Attivo' : 'Nascosto'}
          <button onClick={() => toggleService(s)} style={{ marginLeft: 8 }}>{s.active ? 'Nascondi' : 'Mostra'}</button>
          <button onClick={() => deleteService(s.id)} style={{ marginLeft: 6 }}>Elimina</button>
        </p>
      ))}
      <form onSubmit={addService} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <input placeholder="Nome servizio" required value={newService.name} onChange={(e) => setNewService({ ...newService, name: e.target.value })} />
        <input type="number" placeholder="Minuti" value={newService.duration_minutes} onChange={(e) => setNewService({ ...newService, duration_minutes: e.target.value })} style={{ width: 90 }} />
        <input type="number" placeholder="Prezzo in centesimi (1500 = €15)" value={newService.price_cents} onChange={(e) => setNewService({ ...newService, price_cents: e.target.value })} style={{ width: 200 }} />
        <button>Aggiungi servizio</button>
      </form>

      <h2>Impostazioni</h2>
      <form onSubmit={saveSettings} style={{ display: 'grid', gap: 8, maxWidth: 480 }}>
        <label>Nome salone <input value={settings.shop_name || ''} onChange={(e) => setSettings({ ...settings, shop_name: e.target.value })} /></label>
        <label>Numero WhatsApp (senza +, es. 393331234567; vuoto = pulsante disattivato) <input value={settings.whatsapp_number || ''} onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })} /></label>
        <label>Orari <input value={settings.opening_hours || ''} onChange={(e) => setSettings({ ...settings, opening_hours: e.target.value })} /></label>
        <label>Giorno di chiusura <input value={settings.closed_day || ''} onChange={(e) => setSettings({ ...settings, closed_day: e.target.value })} /></label>
        <button>Salva impostazioni</button>
      </form>
    </main>
  );
}
