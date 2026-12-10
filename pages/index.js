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
  const shopName = settings.shop_name || 'Barber Shop Demo';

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
    <>
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="/">{shopName}<small>Barbiere &middot; Prenotazioni online</small></a>
          <div className="header-actions">
            <a className="btn btn-primary" href="#prenota">Prenota</a>
            <a className="btn btn-ghost" href="/admin">Pannello barbiere</a>
          </div>
        </div>
      </header>

      <section className="hero">
        <div className="container">
          <span className="eyebrow">Prenotazioni online &middot; Posto garantito</span>
          <h1>{shopName}</h1>
          <p className="tagline">Tagli, barba e cura dell&rsquo;uomo, con la prenotazione in un minuto.</p>
          <p className="meta">Orari: {settings.opening_hours || '09:00-13:00, 15:00-19:00'} &mdash; Chiuso: {settings.closed_day || 'Domenica'}</p>
          <div className="hero-cta">
            <a className="btn btn-primary" href="#prenota">Prenota il tuo posto</a>
            <a className="btn btn-ghost" href="#servizi">Vedi i servizi</a>
          </div>
        </div>
      </section>

      <main className="container">
        <section className="section" id="servizi">
          <h2>I servizi</h2>
          <p className="section-sub">Scegli il trattamento, il resto lo fai in due passi.</p>
          {services.length === 0 && (
            <p className="notice notice-info">I servizi si stanno caricando. Se restano vuoti, controlla il collegamento al database.</p>
          )}
          <div className="services-grid">
            {services.map((s) => (
              <button
                key={s.id}
                type="button"
                className={'service-card' + (serviceId === s.id ? ' selected' : '')}
                onClick={() => setServiceId(s.id)}
              >
                <span className="service-icon" aria-hidden="true">&#9996;</span>
                <span className="service-top">
                  <span className="service-name">{s.name}</span>
                  <span className="service-price">{formatPrice(s.price_cents)}</span>
                </span>
                <span className="service-meta">&#128336; {s.duration_minutes} min{serviceId === s.id ? ' &middot; Selezionato' : ''}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="section" id="prenota">
          <h2>Prenota il tuo posto</h2>
          <p className="section-sub">Quattro passi, senza telefonate: servizio, giorno, orario e i tuoi dati.</p>
          <form onSubmit={submit} className="card">
            <div className="step">
              <p className="step-title"><span className="step-num">1</span> Servizio</p>
              <label className="field">Servizio scelto
                <select value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
                  {services.map((s) => <option key={s.id} value={s.id}>{s.name} — {formatPrice(s.price_cents)} ({s.duration_minutes} min)</option>)}
                </select>
              </label>
            </div>

            <div className="step">
              <p className="step-title"><span className="step-num">2</span> Giorno</p>
              <label className="field">Data
                <input type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
              </label>
            </div>

            <div className="step">
              <p className="step-title"><span className="step-num">3</span> Orario</p>
              {!date && <p style={{ color: 'var(--muted)', marginTop: 0 }}>Prima scegli la data: vedrai solo gli orari ancora liberi.</p>}
              {date && (
                <>
                  <div className="time-chips">
                    {freeSlots.map((t) => (
                      <button key={t} type="button" className={'time-chip' + (time === t ? ' selected' : '')} onClick={() => setTime(t)}>{t}</button>
                    ))}
                  </div>
                  <p style={{ color: 'var(--muted)', marginBottom: 0 }}>{freeSlots.length} orari liberi il {date}. Gli orari prenotati o bloccati non compaiono.</p>
                </>
              )}
            </div>

            <div className="step">
              <p className="step-title"><span className="step-num">4</span> I tuoi dati</p>
              <div className="form-grid">
                <label className="field">Nome e cognome <input value={name} onChange={(e) => setName(e.target.value)} /></label>
                <label className="field">Telefono <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="es. 3331234567" /></label>
                <label className="field">Note (facoltativo) <input value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
              </div>
            </div>

            <button className="btn btn-dark" disabled={loading} style={{ width: '100%' }}>
              {loading ? 'Salvataggio\u2026' : 'Conferma prenotazione'}
            </button>
          </form>
          {message && (
            <div className={'notice ' + (bookingCode ? 'notice-ok' : 'notice-error')}>
              <p style={{ margin: 0 }}>{message}</p>
              {bookingCode && <p className="code-big" style={{ margin: '8px 0 0' }}>{bookingCode}</p>}
            </div>
          )}
          {bookingCode && whatsapp && (
            <p><a className="btn btn-primary" target="_blank" rel="noreferrer" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent('Ciao, ho prenotato con codice ' + bookingCode)}`}>Avvisa il barbiere su WhatsApp</a></p>
          )}
        </section>

        <section className="section">
          <h2>Trova o annulla la tua prenotazione</h2>
          <p className="section-sub">Ti basta il codice ricevuto o il numero di telefono.</p>
          <form onSubmit={searchBooking} style={{ display: 'flex', gap: 8 }}>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Codice o telefono" style={{ flex: 1, padding: 8 }} />
            <button className="btn btn-dark">Cerca</button>
          </form>
          {found.map((b) => (
            <div key={b.id} className="booking-card">
              <strong>{b.services ? b.services.name : 'Servizio'}</strong> — {b.date} ore {b.time}{' '}
              <span className={'badge' + (b.status === 'confirmed' ? ' badge-confirmed' : b.status === 'cancelled' ? ' badge-cancelled' : '')}>{STATUS_LABEL[b.status] || b.status}</span><br />
              {b.customer_name} — Codice: {b.code}
              {b.status !== 'cancelled' && b.status !== 'completed' && (
                <div><button className="btn btn-light btn-small" onClick={() => cancelBooking(b.id)} style={{ marginTop: 8 }}>Annulla prenotazione</button></div>
              )}
            </div>
          ))}
        </section>

        <section className="section">
          <h2>Cosa dicono i clienti</h2>
          <p className="section-sub">Le recensioni dei clienti appariranno qui.</p>
          <div className="reviews-grid">
            <div className="review-card">
              <span className="stars" aria-hidden="true">&#9733;&#9733;&#9733;&#9733;&#9733;</span>
              <p>Ancora nessuna recensione pubblicata. Le parole dei clienti del salone saranno aggiunte qui dal barbiere.</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <h3>{shopName}</h3>
              <p>Tagli, barba e cura dell&rsquo;uomo.</p>
              <p>Prenota online in un minuto, senza telefonate.</p>
            </div>
            <div>
              <p><strong>Orari</strong></p>
              <p>{settings.opening_hours || '09:00-13:00, 15:00-19:00'}</p>
              <p>Chiuso: {settings.closed_day || 'Domenica'}</p>
              {whatsapp && <p><a target="_blank" rel="noreferrer" href={`https://wa.me/${whatsapp}`}>Contattaci su WhatsApp</a></p>}
              <p><a href="/admin">Area barbiere</a></p>
            </div>
          </div>
          <div className="footer-bottom">Demo anonima — nessun dato reale. Servizi e orari si modificano dal pannello barbiere.</div>
        </div>
      </footer>
    </>
  );
}
