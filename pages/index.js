import { useEffect, useState } from 'react';
import { supabase, TIME_SLOTS, formatPrice, makeBookingCode, todayLocalStr, formatDateIT, isValidDateStr, normalizePhone, normalizeWhatsApp, isValidPhone } from '../lib/supabase';
import BookingAssistant from '../components/BookingAssistant';

const SHOP_ADDRESS = 'Viale Crotone 137, Catanzaro Lido';
const MAPS_URL = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(SHOP_ADDRESS);
const SHOP_PHONE_DISPLAY = '329 336 8161';
const SHOP_PHONE_TEL = 'tel:+393293368161';
const INSTAGRAM_URL = 'https://www.instagram.com/barbiere_mirko';
const INSTAGRAM_HANDLE = '@barbiere_mirko';
const INSTAGRAM_REELS_URL = 'https://www.instagram.com/barbiere_mirko/reels/';
const WHATSAPP_DEFAULT = '393293368161';
// Lavori migliori dal profilo Instagram @barbiere_mirko, verificati il 10/12/2026.
// Descrizioni fedeli a quanto visibile in griglia; nessuna didascalia inventata.
// I singoli post chiedono l'accesso, quindi niente URL CDN Instagram con token:
// ogni card rimanda al reel/post preciso verificato, non al profilo generico.
const GALLERY = [
  { kind: 'Video', date: '16/01/2025', title: 'Ricci e fade allo specchio', desc: 'Il barbiere allo specchio con ring light mentre sistema i ricci di un cliente con fade laterale.', tone: 'g1', url: 'https://www.instagram.com/reel/DE47E1MIikR/' },
  { kind: 'Video', date: '09/01/2025', title: 'Fade sfumato, ciuffo corto', desc: 'Primo piano laterale di fade sfumato con ciuffo corto.', tone: 'g2', url: 'https://www.instagram.com/reel/DEnAWyZoTrv/' },
  { kind: 'Foto', date: '09/01/2025', title: 'Al lavatesta', desc: 'Retro testa, capelli raccolti con pinze, mantellina bianca con forbici e baffi, vicino al lavatesta.', tone: 'g3', url: 'https://www.instagram.com/p/DEmzoC2owho/' },
  { kind: 'Video', date: '27/08/2024', title: 'Ciuffo riccio schiarito', desc: 'Profilo cliente con ciuffo riccio schiarito, fade e barba.', tone: 'g4', url: 'https://www.instagram.com/reel/C_LUA6jo4HS/' },
  { kind: 'Video', date: '26/07/2024', title: 'Rifinitura con forbici', desc: 'Il barbiere rifinisce con forbici e pettine l\u2019attaccatura, in poltrona rossa.', tone: 'g1', url: 'https://www.instagram.com/reel/C94f57Nolm2/' },
  { kind: 'Video', date: '22/06/2024', title: 'Riga netta e fade', desc: 'Capelli lisci pettinati all\u2019indietro con riga netta e fade.', tone: 'g2', url: 'https://www.instagram.com/reel/C8hfwoooHqi/' },
  { kind: 'Video', date: '23/05/2024', title: 'Barba curata in poltrona', desc: 'Cliente in poltrona con barba curata, barbiere con forbici.', tone: 'g3', url: 'https://www.instagram.com/reel/C7UoBtIokmA/' },
];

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
  const [searched, setSearched] = useState(false);
  // Calendario mensile: mese mostrato e slot occupati per giorno (dati reali).
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const [monthTaken, setMonthTaken] = useState({});

  useEffect(() => { loadAll(); }, []);
  useEffect(() => { if (date) loadTaken(date); }, [date]);
  useEffect(() => { loadMonth(calMonth.y, calMonth.m); }, [calMonth]);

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

  // Quanti slot sono già occupati per ogni giorno del mese mostrato
  // (prenotazioni attive + slot bloccati): è la fonte dei colori del calendario.
  async function loadMonth(y, m) {
    const first = y + '-' + String(m + 1).padStart(2, '0') + '-01';
    const lastDay = new Date(y, m + 1, 0).getDate();
    const last = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(lastDay).padStart(2, '0');
    const { data: b } = await supabase.from('bookings').select('date').gte('date', first).lte('date', last).neq('status', 'cancelled');
    const { data: bl } = await supabase.from('blocked_slots').select('date').gte('date', first).lte('date', last);
    const counts = {};
    (b || []).forEach((x) => { counts[x.date] = (counts[x.date] || 0) + 1; });
    (bl || []).forEach((x) => { counts[x.date] = (counts[x.date] || 0) + 1; });
    setMonthTaken(counts);
  }

  const today = todayLocalStr();
  const CLOSED_DAY_NUM = { domenica: 0, lunedi: 1, 'lunedì': 1, martedi: 2, 'martedì': 2, mercoledi: 3, 'mercoledì': 3, giovedi: 4, 'giovedì': 4, venerdi: 5, 'venerdì': 5, sabato: 6 };
  const closedDayName = (settings.closed_day || 'Domenica').trim().toLowerCase();
  const closedDayNum = CLOSED_DAY_NUM[closedDayName];
  const selectedDayNum = date ? new Date(date + 'T12:00:00').getDay() : null;
  const isClosedDay = selectedDayNum !== null && closedDayNum !== undefined && selectedDayNum === closedDayNum;
  const nowHHMM = new Date().toTimeString().slice(0, 5);
  const freeSlots = TIME_SLOTS.filter((t) => !taken.includes(t) && !(isClosedDay) && !(date === today && t <= nowHHMM));
  const whatsapp = normalizeWhatsApp(settings.whatsapp_number || WHATSAPP_DEFAULT);
  const shopName = settings.shop_name || 'Barbiere Mirko';
  const selectedService = services.find((s) => s.id === serviceId);

  // --- Calendario mensile con disponibilità reali ---
  const MONTH_NAMES = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
  const calYear = calMonth.y;
  const calMon = calMonth.m;
  const calDays = new Date(calYear, calMon + 1, 0).getDate();
  const calOffset = (new Date(calYear, calMon, 1).getDay() + 6) % 7;
  const calCells = [];
  for (let i = 0; i < calOffset; i++) calCells.push(null);
  for (let d = 1; d <= calDays; d++) calCells.push(d);
  while (calCells.length % 7 !== 0) calCells.push(null);
  const isCurrentMonth = calYear === new Date().getFullYear() && calMon === new Date().getMonth();
  function shiftMonth(delta) {
    setCalMonth((prev) => {
      const d = new Date(prev.y, prev.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  }
  function dayStatus(ds) {
    if (ds < today) return 'past';
    const d = new Date(ds + 'T12:00:00');
    if (closedDayNum !== undefined && d.getDay() === closedDayNum) return 'closed';
    const takenCount = monthTaken[ds] || 0;
    if (takenCount >= TIME_SLOTS.length) return 'full';
    if (takenCount > 0) return 'partial';
    return 'free';
  }

  async function submit(e) {
    e.preventDefault();
    setMessage(''); setBookingCode('');
    if (!serviceId || !date || !time || !name.trim() || !phone.trim()) {
      setMessage('Compila nome, telefono, servizio, data e orario.'); return;
    }
    if (!isValidDateStr(date)) {
      setMessage('La data non è valida (es. 31 febbraio non esiste). Scegli un giorno dal calendario.'); return;
    }
    if (date < today) {
      setMessage('Quella data è passata. Scegli un giorno da oggi in poi.'); return;
    }
    if (!TIME_SLOTS.includes(time)) {
      setMessage('Orario non valido. Scegli uno degli orari liberi.'); return;
    }
    if (date === today && time <= nowHHMM) {
      setMessage('Quell\u2019orario di oggi è già passato. Scegli un orario più tardi o un altro giorno.'); return;
    }
    if (!isValidPhone(phone)) {
      setMessage('Il telefono non sembra valido: servono 9-10 cifre, es. 3293368161.'); return;
    }
    if (isClosedDay) {
      setMessage('Il salone è chiuso il ' + (settings.closed_day || 'Domenica') + '. Scegli un altro giorno.'); return;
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
    const cleanPhone = normalizePhone(phone);
    const { error } = await supabase.from('bookings').insert({
      code, customer_name: name.trim(), customer_phone: cleanPhone,
      service_id: serviceId, date, time, status: 'pending', notes: notes.trim() || null,
    });
    setLoading(false);
    if (error) { setMessage('Errore: ' + error.message); return; }
    setBookingCode(code);
    const svc = services.find((s) => s.id === serviceId);
    setMessage('Prenotazione salvata! ' + (svc ? svc.name + ' — ' : '') + formatDateIT(date) + ' ore ' + time + '. Mostra questo codice in salone: ' + code);
    // Modulo azzerato dopo il successo: niente doppie prenotazioni per sbaglio.
    setDate(''); setTime(''); setName(''); setPhone(''); setNotes(''); setTaken([]);
    loadTaken(date);
    loadMonth(calMonth.y, calMonth.m);
  }

  async function searchBooking(e) {
    e.preventDefault();
    const q = search.trim();
    if (!q) return;
    setSearched(true);
    const byCode = await supabase.from('bookings').select('*, services(name)').eq('code', q.toUpperCase()).order('date', { ascending: false });
    if (byCode.data && byCode.data.length > 0) { setFound(byCode.data); return; }
    const { data } = await supabase.from('bookings').select('*, services(name)').eq('customer_phone', normalizePhone(q)).order('date', { ascending: false });
    setFound(data || []);
  }

  async function cancelBooking(id) {
    if (!confirm('Vuoi annullare questa prenotazione?')) return;
    const { error } = await supabase.from('bookings').update({ status: 'cancelled' }).eq('id', id);
    if (error) { setMessage('Non sono riuscito ad annullare: ' + error.message + ' Riprova tra un attimo.'); return; }
    setFound(found.map((b) => (b.id === id ? { ...b, status: 'cancelled' } : b)));
    if (date) loadTaken(date);
    loadMonth(calMonth.y, calMonth.m);
    setMessage('Prenotazione annullata. L\u2019orario è tornato libero per gli altri clienti.');
  }

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="/"><span className="brand-mark" aria-hidden="true" /><span>{shopName}</span></a>
          <div className="header-actions">
            <a className="btn btn-primary" href="#prenota">Prenota</a>
          </div>
        </div>
      </header>

      <section className="hero">
        <div className="container">
          <span className="eyebrow">Barbiere &middot; Catanzaro Lido</span>
          <h1>{shopName}</h1>
          <p className="tagline">Tagli, barba e cura dell&rsquo;uomo, con la prenotazione in un minuto.</p>
          <p className="meta">&#128205; {SHOP_ADDRESS} &middot; <a href={MAPS_URL} target="_blank" rel="noreferrer" style={{ color: '#e8c98a' }}>Apri la mappa &rarr;</a></p>
          <p className="meta">Orari: {settings.opening_hours || '09:00-13:00, 15:00-19:00'} &mdash; Chiuso: {settings.closed_day || 'Domenica'} &middot; Tel. <a href={SHOP_PHONE_TEL} style={{ color: '#e8c98a' }}>{SHOP_PHONE_DISPLAY}</a></p>
          <div className="hero-cta">
            <a className="btn btn-primary" href="#prenota">Prenota il tuo posto</a>
            <a className="btn btn-ghost" href="#servizi">Vedi i servizi</a>
            <a className="btn btn-ghost" href={INSTAGRAM_URL} target="_blank" rel="noreferrer">Instagram {INSTAGRAM_HANDLE}</a>
            <a className="btn btn-ghost" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">WhatsApp 329 336 8161</a>
          </div>
        </div>
      </section>

      <main className="container">
        <section className="section" id="salone">
          <h2>Il salone</h2>
          <p className="section-sub">Barbiere Mirko, a Catanzaro Lido.</p>
          <div className="salon-grid">
            <div className="card salon-card">
              <p><strong>Barbiere Mirko</strong> è il barbiere di Catanzaro Lido, in{' '}{SHOP_ADDRESS}. Nel salone si curano taglio, sfumature e barba, con attenzione ai dettagli: fade, ricci e ciuffi texturizzati, barba curata.</p>
              <p>Un barbershop moderno e artigianale, con specchi, poltrone rosse e il palo da barbiere. Prenoti online in un minuto e il posto è garantito.</p>
            </div>
            <div className="card salon-facts">
              <p><strong>Dove</strong><br />{SHOP_ADDRESS}<br /><a href={MAPS_URL} target="_blank" rel="noreferrer">Apri la mappa e le indicazioni &rarr;</a></p>
              <p><strong>Orari</strong><br />{settings.opening_hours || '09:00-13:00, 15:00-19:00'}<br />Chiuso: {settings.closed_day || 'Domenica'}</p>
              <p><strong>Contatti</strong><br /><a href={INSTAGRAM_URL} target="_blank" rel="noreferrer">Instagram {INSTAGRAM_HANDLE}</a><br /><a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">WhatsApp {SHOP_PHONE_DISPLAY}</a><br /><a href={SHOP_PHONE_TEL}>Chiama {SHOP_PHONE_DISPLAY}</a></p>
            </div>
          </div>
        </section>

        <section className="section" id="come-funziona">
          <h2>Come funziona</h2>
          <p className="section-sub">Tre passi e il posto è tuo.</p>
          <div className="how-grid">
            <div className="card how-card"><span className="step-num">1</span><strong>Prenoti online</strong><p>Scegli servizio, giorno e orario libero. Nessuna telefonata, nessun account.</p></div>
            <div className="card how-card"><span className="step-num">2</span><strong>Ricevi il codice</strong><p>Alla conferma ti appare un codice di 6 lettere: è la tua prenotazione. Con codice o telefono puoi ritrovarla o annullarla quando vuoi.</p></div>
            <div className="card how-card"><span className="step-num">3</span><strong>Vieni in salone</strong><p>Mostra il codice in salone all&apos;orario scelto. Se cambi idea, annulla online e l&apos;orario torna libero per gli altri.</p></div>
          </div>
        </section>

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
                aria-pressed={serviceId === s.id}
                className={'service-card' + (serviceId === s.id ? ' selected' : '')}
                onClick={() => setServiceId(s.id)}
              >
                <span className="service-icon" aria-hidden="true">&#9996;</span>
                <span className="service-top">
                  <span className="service-name">{s.name}</span>
                  <span className="service-price">{formatPrice(s.price_cents)}</span>
                </span>
                <span className="service-meta">&#128336; {s.duration_minutes} min{serviceId === s.id ? ' · Selezionato' : ''}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="section" id="lavori">
          <h2>I nostri lavori</h2>
          <p className="section-sub">Una selezione dal profilo Instagram {INSTAGRAM_HANDLE}: fade, ricci e barba curata. Le foto e i video originali sono su Instagram.</p>
          <div className="gallery-grid">
            {GALLERY.map((g) => (
              <a key={g.title + g.date} className="gallery-card" href={g.url} target="_blank" rel="noreferrer">
                <span className={'gallery-visual ' + g.tone}>
                  <span className="gallery-type">{g.kind === 'Video' ? '\u25B6 Video' : '\u2318 Foto'}</span>
                  <span className="gallery-title">{g.title}</span>
                </span>
                <span className="gallery-body">
                  <span className="gallery-date">{g.date}</span>
                  <span>{g.desc}</span>
                  <span className="gallery-link">Vedi su Instagram &rarr;</span>
                </span>
              </a>
            ))}
          </div>
        </section>

        <section className="section" id="video">
          <h2>Video dal salone</h2>
          <p className="section-sub">I lavori in video, dal profilo Instagram del salone.</p>
          <a className="video-card" href={INSTAGRAM_REELS_URL} target="_blank" rel="noreferrer">
            <span className="video-play" aria-hidden="true">&#9654;</span>
            <span>
              <strong>Guarda i reel di {INSTAGRAM_HANDLE}</strong>
              <span className="video-sub">Fade, ricci e barba curata in video, direttamente su Instagram.</span>
            </span>
            <span className="btn btn-primary">Apri i reel &rarr;</span>
          </a>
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
              <div className="calendar">
                <div className="cal-head">
                  <button type="button" className="cal-nav" onClick={() => shiftMonth(-1)} disabled={isCurrentMonth} aria-label="Mese precedente">&larr;</button>
                  <span className="cal-title">{MONTH_NAMES[calMon]} {calYear}</span>
                  <button type="button" className="cal-nav" onClick={() => shiftMonth(1)} aria-label="Mese successivo">&rarr;</button>
                </div>
                <div className="cal-grid" role="grid" aria-label="Calendario disponibilità">
                  {['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'].map((d) => <span key={d} className="cal-dow">{d}</span>)}
                  {calCells.map((d, i) => {
                    if (!d) return <span key={'e' + i} className="cal-empty" aria-hidden="true" />;
                    const ds = calYear + '-' + String(calMon + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
                    const st = dayStatus(ds);
                    const freeCount = TIME_SLOTS.length - (monthTaken[ds] || 0);
                    const label = st === 'free' ? 'Libero' : st === 'partial' ? freeCount + (freeCount === 1 ? ' libero' : ' liberi') : st === 'full' ? 'Esaurito' : st === 'closed' ? 'Chiuso' : 'Passato';
                    const disabled = st === 'past' || st === 'closed' || st === 'full';
                    return (
                      <button key={ds} type="button" disabled={disabled} aria-pressed={date === ds} aria-label={d + ' ' + MONTH_NAMES[calMon] + ' ' + calYear + ': ' + label} className={'cal-day ' + st + (ds === today ? ' today' : '') + (date === ds ? ' selected' : '')} onClick={() => setDate(ds)}>
                        <span>{d}</span>
                        <small>{label}</small>
                      </button>
                    );
                  })}
                </div>
                <div className="cal-legend">
                  <span><i style={{ background: '#4ade80' }} />Libero</span>
                  <span><i style={{ background: '#f59e0b' }} />Alcuni liberi</span>
                  <span><i style={{ background: '#f87171' }} />Esaurito</span>
                  <span><i style={{ background: '#6b7280' }} />Chiuso</span>
                  <span><i style={{ background: '#e8c98a' }} />Oggi</span>
                </div>
              </div>
              <details className="cal-fallback">
                <summary>Preferisci scegliere la data dal calendario classico?</summary>
                <label className="field">Data
                  <input type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
                </label>
              </details>
            </div>

            <div className="step">
              <p className="step-title"><span className="step-num">3</span> Orario</p>
              {!date && <p style={{ color: 'var(--muted)', marginTop: 0 }}>Prima scegli la data: vedrai solo gli orari ancora liberi.</p>}
              {date && isClosedDay && (
                <p className="notice notice-error" style={{ marginTop: 0 }}>Il salone è chiuso il {settings.closed_day || 'Domenica'}. Scegli un altro giorno.</p>
              )}
              {date && !isClosedDay && (
                <>
                  <div className="time-chips">
                    {freeSlots.map((t) => (
                      <button key={t} type="button" aria-pressed={time === t} className={'time-chip' + (time === t ? ' selected' : '')} onClick={() => setTime(t)}>{t}</button>
                    ))}
                  </div>
                  <p style={{ color: 'var(--muted)', marginBottom: 0 }}>{freeSlots.length === 0 ? 'Nessun orario libero in questa data: prova un altro giorno.' : freeSlots.length + ' orari liberi il ' + formatDateIT(date) + '. Gli orari prenotati o bloccati non compaiono.'}</p>
                </>
              )}
            </div>

            <div className="step">
              <p className="step-title"><span className="step-num">4</span> I tuoi dati</p>
              <div className="form-grid">
                <label className="field">Nome e cognome <input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></label>
                <label className="field">Telefono <input type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="es. 3331234567" /></label>
                <label className="field">Note (facoltativo) <input value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
              </div>
            </div>

            <button className="btn btn-dark" disabled={loading} style={{ width: '100%' }}>
              {loading ? 'Salvataggio\u2026' : 'Conferma prenotazione'}
            </button>
            <p className="privacy-note">Nome e telefono servono solo per questa prenotazione e per ritrovarti in agenda. Nessun account, nessuna newsletter.</p>
          </form>
          {message && (
            <div className={'notice ' + (bookingCode ? 'notice-ok' : 'notice-error')}>
              <p style={{ margin: 0 }}>{message}</p>
              {bookingCode && <p className="code-big" style={{ margin: '8px 0 0' }}>{bookingCode}</p>}
            </div>
          )}
          {bookingCode && whatsapp && (
            <p><a className="btn btn-primary" target="_blank" rel="noreferrer" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent('Ciao Barbiere Mirko, ho prenotato ' + (selectedService ? selectedService.name + ' ' : '') + 'il ' + date + ' alle ' + time + '. Codice: ' + bookingCode + ' — ' + name)}`}>Avvisa il barbiere su WhatsApp</a></p>
          )}
        </section>

        <section className="section">
          <h2>Trova o annulla la tua prenotazione</h2>
          <p className="section-sub">Ti basta il codice ricevuto o il numero di telefono.</p>
          <form onSubmit={searchBooking} style={{ display: 'flex', gap: 8 }}>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Codice o telefono" aria-label="Codice o telefono" style={{ flex: 1, padding: 8 }} />
            <button className="btn btn-dark">Cerca</button>
          </form>
          {searched && found.length === 0 && (
            <p className="notice notice-info">Nessuna prenotazione trovata con quel codice o telefono. Controlla il codice (6 lettere) o scrivi al salone su WhatsApp.</p>
          )}
          {found.map((b) => (
            <div key={b.id} className="booking-card">
              <strong>{b.services ? b.services.name : 'Servizio'}</strong> — {formatDateIT(b.date)} ore {b.time}{' '}
              <span className={'badge' + (b.status === 'confirmed' ? ' badge-confirmed' : b.status === 'cancelled' ? ' badge-cancelled' : '')}>{STATUS_LABEL[b.status] || b.status}</span><br />
              {b.customer_name} — Codice: {b.code}
              {b.status !== 'cancelled' && b.status !== 'completed' && (
                <div><button className="btn btn-light btn-small" onClick={() => cancelBooking(b.id)} style={{ marginTop: 8 }}>Annulla prenotazione</button></div>
              )}
            </div>
          ))}
        </section>

        <section className="section">
          <h2>Parola ai clienti</h2>
          <p className="section-sub">I lavori parlano da soli: guardali su Instagram, poi vieni a provarli.</p>
          <div className="reviews-grid">
            <div className="review-card">
              <p>Sei già stato in salone? Raccontalo al barbiere in salone o su WhatsApp: le recensioni dei clienti vengono pubblicate qui dal salone.</p>
              <p><a className="btn btn-light btn-small" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">Scrivi su WhatsApp &rarr;</a></p>
            </div>
            <div className="review-card">
              <p>Vuoi vedere com&apos;è lavorare qui? I reel con fade, ricci e barba curata sono sul profilo Instagram del salone.</p>
              <p><a className="btn btn-light btn-small" href={INSTAGRAM_URL} target="_blank" rel="noreferrer">Vedi i lavori su Instagram &rarr;</a></p>
            </div>
          </div>
        </section>
      </main>

      <BookingAssistant services={services} settings={settings} />

      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <h3>{shopName}</h3>
              <p>Tagli, barba e cura dell&rsquo;uomo.</p>
              <p>{SHOP_ADDRESS}</p>
              <p><a href={INSTAGRAM_URL} target="_blank" rel="noreferrer">Instagram {INSTAGRAM_HANDLE}</a></p>
              <p><a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">WhatsApp 329 336 8161</a></p>
              <p>Prenota online in un minuto, senza telefonate.</p>
            </div>
            <div>
              <p><strong>Orari</strong></p>
              <p>{settings.opening_hours || '09:00-13:00, 15:00-19:00'}</p>
              <p>Chiuso: {settings.closed_day || 'Domenica'}</p>
              {whatsapp && <p><a target="_blank" rel="noreferrer" href={`https://wa.me/${whatsapp}`}>Contattaci su WhatsApp</a></p>}
            </div>
          </div>
          <div className="footer-bottom">Barbiere Mirko &mdash; {SHOP_ADDRESS} &middot; Instagram {INSTAGRAM_HANDLE} &middot; Prenota online in un minuto. <a className="admin-link" href="/admin">Area barbiere</a></div>
        </div>
      </footer>
    </>
  );
}
