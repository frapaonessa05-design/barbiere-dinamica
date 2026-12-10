import { useEffect, useState } from 'react';
import { supabase, TIME_SLOTS, formatPrice, makeBookingCode } from '../lib/supabase';

const STATUS_LABEL = { pending: 'In attesa', confirmed: 'Confermata', completed: 'Completata', cancelled: 'Annullata' };

export default function Home() {
  const [services, setServices] = useState([]);
  const [settings, setSettings] = useState({});
  const [serviceId, setServiceId] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [taken, setTaken] = useState([]);
  const [message, setMessage] = useState('');
  const [bookingCode, setBookingCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [found, setFound] = useState([]);

  useEffect(() => { loadAll(); }, []);
  useEffect(() => { if (date) loadTaken(date); }, [date]);

  async function loadAll() {
    const { data: s } = await supabase.from('services').select('*').eq('active', true).order('price_cents');
    setServices(s || []);
    if (s && s[0]) setServiceId(s[0].id);
    const { data: st } = await supabase.from('settings').select('*');
    const map = {};
    (st || []).forEach((r) => { map[r.key] = r.value; });
    setSettings(map);
  }

  async function loadTaken(d) {
    const { data: b } = await supabase.from('bookings').select('time').eq('date', d).neq('status', 'cancelled');
    const { data: bl } = await supabase.from('blocked_slots').select('time').eq('date', d);
    setTaken([...(b || []).map((x) => x.time), ...(bl || []).map((x) => x.time)]);
    setTime('');
  }

  const freeSlots = TIME_SLOTS.filter((t) => !taken.includes(t));
  const today = new Date().toISOString().slice(0, 10);
  const whatsapp = settings.whatsapp_number || '';

  async function submit(e) {
    e.preventDefault();
    setMessage(''); setBookingCode('');
    if (!serviceId || !date || !time || !name.trim() || !phone.trim()) {
      setMessage('Compila nome, telefono, servizio, data e orario.'); return;
    }
    setLoading(true);
    // Ricontrollo anti-doppia prenotazione prima di inserire
    const { data: existing } = await supabase.from('bookings').select('id')
      .eq('date', date).eq('time', time).neq('status', 'cancelled');
    if (existing && existing.length > 0) {
      setMessage('Quell\u2019orario \u00e8 appena stato prenotato. Scegline un altro.');
      setLoading(false); loadTaken(date); return;
    }
    const code = makeBookingCode();
    const { error } = await supabase.from('bookings').insert({
      code, customer_name: name.trim(), customer_phone: phone.trim(),
      service_id: serviceId, date, time, status: 'pending', notes: notes.trim() || null,
    });
    setLoading(false);
    if (error) { setMessage('Errore: ' + error.message); return; }
    setBookingCode(code);
    setMessage('Prenotazione salvata! Mostra questo codice in salone: ' + code);
    loadTaken(date);
  }

  async function searchBooking(e) {
    e.preventDefault();
    const q = search.trim();
    if (!q) return;
    let query = supabase.from('bookings').select('*, services(name)').order('date', { ascending: false });
    // Cerca per codice (esatto) oppure per telefono
    const byCode = await supabase.from('bookings').select('*, services(name)').eq('code', q.toUpperCase()).order('date', { ascending: false });
    if (byCode.data && byCode.data.length > 0) { setFound(byCode.data); return; }
    const { data } = await query.eq('customer_phone', q);
    setFound(data || []);
  }

  async function cancelBooking(id) {
    if (!confirm('Vuoi annullare questa prenotazione?')) return;
    await supabase.from('bookings').update({ status: 'cancelled' }).eq('id', id);
    setFound(found.map((b) => (b.id === id ? { ...b, status: 'cancelled' } : b)));
  }

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 720, margin: '0 auto', padding: 20, color: '#1a1a1a' }}>
      <h1 style={{ fontSize: 32, marginBottom: 4 }}>{settings.shop_name || 'Barber Shop Demo'}</h1>
      <p style={{ color: '#555' }}>Orari: {settings.opening_hours || '09:00-13:00, 15:00-19:00'} — Chiuso: {settings.closed_day || 'Domenica'}</p>
      <p><a href="/admin">Area barbiere</a></p>

      <h2>Prenota</h2>
      <form onSubmit={submit} style={{ display: 'grid', gap: 10, border: '1px solid #ddd', borderRadius: 12, padding: 16 }}>
        <label>Servizio
          <select value={serviceId} onChange={(e) => setServiceId(e.target.value)} style={{ display: 'block', width: '100%', padding: 8 }}>
            {services.map((s) => <option key={s.id} value={s.id}>{s.name} — {formatPrice(s.price_cents)} ({s.duration_minutes} min)</option>)}
          </select>
        </label>
        <label>Nome e cognome <input value={name} onChange={(e) => setName(e.target.value)} style={{ display: 'block', width: '100%', padding: 8 }} /></label>
        <label>Telefono <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="es. 3331234567" style={{ display: 'block', width: '100%', padding: 8 }} /></label>
        <label>Data <input type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} style={{ display: 'block', width: '100%', padding: 8 }} /></label>
        <label>Orario
          <select value={time} onChange={(e) => setTime(e.target.value)} disabled={!date} style={{ display: 'block', width: '100%', padding: 8 }}>
            <option value="">{date ? 'Scegli un orario libero' : 'Prima scegli la data'}</option>
            {freeSlots.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        {date && <p style={{ margin: 0, color: '#555' }}>{freeSlots.length} orari liberi il {date}. Gli orari prenotati o bloccati non compaiono.</p>}
        <label>Note (facoltativo) <input value={notes} onChange={(e) => setNotes(e.target.value)} style={{ display: 'block', width: '100%', padding: 8 }} /></label>
        <button disabled={loading} style={{ padding: 12, background: '#1a1a1a', color: '#fff', border: 0, borderRadius: 8, cursor: 'pointer' }}>
          {loading ? 'Salvataggio…' : 'Conferma prenotazione'}
        </button>
      </form>
      {message && <p style={{ background: '#eef7ee', padding: 12, borderRadius: 8 }}>{message}</p>}
      {bookingCode && whatsapp && (
        <p><a target="_blank" rel="noreferrer" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent('Ciao, ho prenotato con codice ' + bookingCode)}`}>Avvisa il barbiere su WhatsApp</a></p>
      )}

      <h2 style={{ marginTop: 32 }}>Trova o annulla la tua prenotazione</h2>
      <form onSubmit={searchBooking} style={{ display: 'flex', gap: 8 }}>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Codice o telefono" style={{ flex: 1, padding: 8 }} />
        <button style={{ padding: '8px 14px' }}>Cerca</button>
      </form>
      {found.map((b) => (
        <div key={b.id} style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12, marginTop: 10 }}>
          <strong>{b.services ? b.services.name : 'Servizio'}</strong> — {b.date} ore {b.time} — {STATUS_LABEL[b.status] || b.status}<br />
          {b.customer_name} — Codice: {b.code}
          {b.status !== 'cancelled' && b.status !== 'completed' && (
            <div><button onClick={() => cancelBooking(b.id)} style={{ marginTop: 8 }}>Annulla prenotazione</button></div>
          )}
        </div>
      ))}
      <p style={{ color: '#888', fontSize: 13, marginTop: 32 }}>Demo anonima — nessun dato reale. Servizi e orari si modificano dal pannello barbiere.</p>
    </main>
  );
}
