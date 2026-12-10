// Assistente prenotazioni in chat — dentro il sito pubblico.
// Parla con il cliente, guida la prenotazione, risponde su orari, prezzi,
// indirizzo e Instagram con i dati reali del salone, cerca/annulla
// prenotazioni e gestisce la lista d'attesa quando uno slot è occupato.
//
// Onestà: legge solo gli slot liberi da Supabase (prenotazioni non annullate
// + slot bloccati). Se uno slot è occupato non lo inventa libero: propone gli
// altri liberi o la lista d'attesa. NON invia WhatsApp/SMS da solo: prepara
// solo testi e link, l'invio resta un clic del cliente o del barbiere.
import { useEffect, useRef, useState } from 'react';
import { supabase, TIME_SLOTS, formatPrice, makeBookingCode, todayLocalStr, formatDateIT, isValidDateStr, normalizePhone, normalizeWhatsApp, isValidPhone, isYes, isNo } from '../lib/supabase';

const SHOP_ADDRESS = 'Viale Crotone 137, Catanzaro Lido';
const MAPS_URL = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(SHOP_ADDRESS);
const INSTAGRAM_URL = 'https://www.instagram.com/barbiere_mirko';
const WHATSAPP_DEFAULT = '393293368161';
const CLOSED_DAY_NUM = { domenica: 0, lunedi: 1, 'lunedì': 1, martedi: 2, 'martedì': 2, mercoledi: 3, 'mercoledì': 3, giovedi: 4, 'giovedì': 4, venerdi: 5, 'venerdì': 5, sabato: 6 };

function todayStr() { return todayLocalStr(); }
function fmtDate(d) { return formatDateIT(d); }

export default function BookingAssistant({ services, settings }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState([
    { from: 'bot', text: 'Ciao, sono l\u2019assistente di Barbiere Mirko. Posso prenotarti un posto, dirti orari e prezzi, o ritrovare una prenotazione. Da dove partiamo?' },
  ]);
  const [input, setInput] = useState('');
  const [step, setStep] = useState('menu'); // menu | service | date | time | name | phone | confirm | waitTime | waitName | waitPhone | search | cancelConfirm
  const [draft, setDraft] = useState({});
  const [free, setFree] = useState([]);
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState([]);
  const [waitFor, setWaitFor] = useState(null); // {serviceId, date, time}
  const boxRef = useRef(null);

  const whatsapp = normalizeWhatsApp((settings && settings.whatsapp_number) || WHATSAPP_DEFAULT);
  const hours = (settings && settings.opening_hours) || '09:00-13:00, 15:00-19:00';
  const closedDay = (settings && settings.closed_day) || 'Domenica';
  const closedNum = CLOSED_DAY_NUM[String(closedDay).trim().toLowerCase()];

  useEffect(() => {
    if (boxRef.current) boxRef.current.scrollTop = boxRef.current.scrollHeight;
  }, [msgs, open]);

  function say(text, from = 'bot') {
    setMsgs((m) => [...m, { from, text }]);
  }
  function chips(list) {
    // list: [{label, onClick}] oppure [{label, value}]
    setMsgs((m) => [...m, { from: 'chips', items: list }]);
  }

  function showMenu() {
    setStep('menu');
    say('Dimmi pure:');
    chips([
      { label: 'Prenota un posto', value: '__book' },
      { label: 'Orari e prezzi', value: '__info' },
      { label: 'Dove siete?', value: '__where' },
      { label: 'Trova / annulla prenotazione', value: '__search' },
      { label: 'Lista d\u2019attesa', value: '__wait' },
    ]);
  }

  async function loadFree(date) {
    const { data: b } = await supabase.from('bookings').select('time').eq('date', date).neq('status', 'cancelled');
    const { data: bl } = await supabase.from('blocked_slots').select('time').eq('date', date);
    const taken = [...(b || []).map((x) => x.time), ...(bl || []).map((x) => x.time)];
    const nowHHMM = new Date().toTimeString().slice(0, 5);
    const isClosed = closedNum !== undefined && new Date(date + 'T12:00:00').getDay() === closedNum;
    const list = TIME_SLOTS.filter((t) => !taken.includes(t) && !isClosed && !(date === todayStr() && t <= nowHHMM));
    setFree(list);
    return { list, taken, isClosed };
  }

  function isSlotFree(date, time) {
    return loadFree(date).then(({ list }) => list.includes(time));
  }

  // Se il telefono ha una richiesta in lista d'attesa il cui slot si è liberato,
  // lo proponiamo subito per primo.
  async function checkFreedSlot(phone) {
    try {
      const { data: w } = await supabase.from('waitlist').select('*, services(name)').eq('customer_phone', phone).eq('status', 'waiting').order('created_at');
      if (!w || w.length === 0) return false;
      for (const row of w) {
        const { list } = await loadFree(row.date);
        if (list.includes(row.time)) {
          say('Buona notizia: lo slot che aspettavi si \u00e8 liberato! ' + (row.services ? row.services.name + ' — ' : '') + fmtDate(row.date) + ' alle ' + row.time + '. Vuoi prenotarlo ora?');
          setWaitFor({ id: row.id, serviceId: row.service_id, date: row.date, time: row.time });
          chips([
            { label: 'S\u00ec, prenotalo', value: '__takeFreed' },
            { label: 'No, resta in attesa', value: '__menu' },
          ]);
          setStep('freedOffer');
          return true;
        }
      }
    } catch { /* tabella non ancora creata: la lista d'attesa non è attiva */ }
    return false;
  }

  function startBooking() {
    if (!services || services.length === 0) { say('I servizi si stanno ancora caricando: riprova tra un attimo.'); return; }
    setDraft({});
    setStep('service');
    say('Volentieri. Quale servizio vuoi prenotare?');
    chips(services.map((s) => ({ label: s.name + ' — ' + formatPrice(s.price_cents) + ' (' + s.duration_minutes + ' min)', value: '__svc:' + s.id })));
  }

  async function pickService(id) {
    const s = services.find((x) => x.id === id);
    if (!s) return;
    setDraft((d) => ({ ...d, serviceId: id }));
    say('Perfetto: ' + s.name + ', ' + formatPrice(s.price_cents) + '. Per quale giorno? Scrivi la data (es. 12/12/2026) o usa il calendario qui sotto.');
    setStep('date');
  }

  function parseDate(text) {
    const m = text.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
    if (m) {
      const iso = m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
      return isValidDateStr(iso) ? iso : null;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(text.trim())) return isValidDateStr(text.trim()) ? text.trim() : null;
    return null;
  }

  // Parla l'orario digitato in testo libero, es. "10:00" o "alle 10".
  function parseTime(text) {
    const m = String(text || '').match(/(\d{1,2})[:.](\d{2})/);
    if (!m) return null;
    const t = m[1].padStart(2, '0') + ':' + m[2];
    return TIME_SLOTS.includes(t) ? t : null;
  }

  async function pickDate(raw) {
    const d = parseDate(raw);
    if (!d) { say('Non ho capito la data o non esiste (es. 31 febbraio). Scrivila così: giorno/mese/anno, es. 12/12/2026.'); return; }
    if (d < todayStr()) { say('Quella data è passata. Scegli un giorno da oggi in poi.'); return; }
    const { list, isClosed } = await loadFree(d);
    if (isClosed) { say('Il salone è chiuso il ' + closedDay + '. Scegli un altro giorno.'); return; }
    setDraft((dr) => ({ ...dr, date: d }));
    if (list.length === 0) {
      say('Il ' + fmtDate(d) + ' non ho orari liberi. Ti metto in lista d\u2019attesa per quel giorno? Dimmi per quale orario (es. 10:00).');
      setStep('waitTime');
      return;
    }
    say('Il ' + fmtDate(d) + ' ho questi orari liberi:');
    chips(list.map((t) => ({ label: t, value: '__time:' + t })));
    setStep('time');
  }

  async function pickTime(t) {
    const d = { ...draft, time: t };
    setDraft(d);
    // Ricontrollo onesto prima di andare avanti: lo slot potrebbe essersi riempito.
    const freeNow = await isSlotFree(d.date, t);
    if (!freeNow) {
      say('Quell\u2019orario è stato appena prenotato da qualcun altro. Gli orari liberi ora sono:');
      const { list } = await loadFree(d.date);
      if (list.length === 0) {
        say('Purtroppo per quel giorno non è rimasto nulla. Vuoi metterti in lista d\u2019attesa per le ' + t + '?');
        setWaitFor({ serviceId: d.serviceId, date: d.date, time: t });
        chips([{ label: 'S\u00ec, mettimi in lista d\u2019attesa', value: '__waitYes' }, { label: 'No, grazie', value: '__menu' }]);
        setStep('waitOffer');
        return;
      }
      chips(list.map((x) => ({ label: x, value: '__time:' + x })));
      return;
    }
    say('Orario ' + t + ' confermato come libero. Come ti chiami? (nome e cognome)');
    setStep('name');
  }

  function askPhone() {
    say('Grazie. Ora il numero di telefono, così il barbiere ti ritrova in agenda.');
    setStep('phone');
  }

  async function confirmDraft(override) {
    const d = override || draft;
    const s = services.find((x) => x.id === d.serviceId);
    say('Riepilogo: ' + (s ? s.name + ' — ' + formatPrice(s.price_cents) : '') + ', ' + fmtDate(d.date) + ' alle ' + d.time + ', ' + d.name + ' (' + d.phone + '). Va bene così?');
    chips([{ label: 'S\u00ec, conferma', value: '__confirmYes' }, { label: 'No, ricomincia', value: '__book' }]);
    setStep('confirm');
  }

  async function createBooking() {
    setBusy(true);
    const { data: existing } = await supabase.from('bookings').select('id').eq('date', draft.date).eq('time', draft.time).neq('status', 'cancelled');
    if (existing && existing.length > 0) {
      setBusy(false);
      say('Quell\u2019orario è stato appena preso. Ti propongo gli altri liberi di quel giorno, oppure la lista d\u2019attesa.');
      const { list } = await loadFree(draft.date);
      if (list.length > 0) { chips(list.map((t) => ({ label: t, value: '__time:' + t }))); setStep('time'); }
      else {
        setWaitFor({ serviceId: draft.serviceId, date: draft.date, time: draft.time });
        chips([{ label: 'Mettimi in lista d\u2019attesa', value: '__waitYes' }, { label: 'No, grazie', value: '__menu' }]);
        setStep('waitOffer');
      }
      return;
    }
    const code = makeBookingCode();
    const { error } = await supabase.from('bookings').insert({
      code, customer_name: draft.name.trim(), customer_phone: normalizePhone(draft.phone),
      service_id: draft.serviceId, date: draft.date, time: draft.time, status: 'pending', notes: null,
    });
    setBusy(false);
    if (error) { say('Non sono riuscito a salvare la prenotazione: ' + error.message + '. Riprova o chiama il salone.'); setStep('menu'); return; }
    const s = services.find((x) => x.id === draft.serviceId);
    say('Fatto! Prenotazione confermata: ' + (s ? s.name + ', ' : '') + fmtDate(draft.date) + ' alle ' + draft.time + '. Il tuo codice è ' + code + ' — mostralo in salone. Conserva il codice: basta quello, non serve altro.');
    chips([
      { label: 'Avvisa il barbiere su WhatsApp', value: '__wa:' + code },
      { label: 'Consiglia il salone a un amico', value: '__refer' },
      { label: 'Torna al menu', value: '__menu' },
    ]);
    setStep('done');
  }

  async function addToWaitlist(override) {
    if (!waitFor) return;
    const d = override || draft;
    const phone = normalizePhone(d.phone || '');
    if (!d.name || !isValidPhone(phone)) { say('Mi servono nome e un telefono valido (9-10 cifre) per la lista d\u2019attesa.'); return; }
    setBusy(true);
    // Niente duplicati: stessa persona, stesso slot, già in attesa.
    const { data: dup } = await supabase.from('waitlist').select('id').eq('customer_phone', phone).eq('date', waitFor.date).eq('time', waitFor.time).eq('status', 'waiting');
    if (dup && dup.length > 0) {
      setBusy(false);
      say('Sei già in lista d\u2019attesa per ' + fmtDate(waitFor.date) + ' alle ' + waitFor.time + '. Appena si libera, il barbiere ti contatta.');
      setStep('menu'); showMenu(); return;
    }
    const { error } = await supabase.from('waitlist').insert({
      customer_name: d.name.trim(), customer_phone: phone,
      service_id: waitFor.serviceId || null, date: waitFor.date, time: waitFor.time, status: 'waiting',
    });
    setBusy(false);
    if (error) { say('Non sono riuscito a metterti in lista d\u2019attesa: ' + error.message + '. Riprova più tardi.'); setStep('menu'); return; }
    say('Sei in lista d\u2019attesa per ' + fmtDate(waitFor.date) + ' alle ' + waitFor.time + '. Appena lo slot si libera, il barbiere ti contatta su WhatsApp. Se sei qui in chat quando si libera, te lo propongo subito io.');
    setStep('menu');
    showMenu();
  }

  async function searchBookings(q) {
    const query = q.trim();
    if (!query) return;
    const byCode = await supabase.from('bookings').select('*, services(name)').eq('code', query.toUpperCase()).order('date', { ascending: false });
    let rows = byCode.data || [];
    if (rows.length === 0) {
      const { data } = await supabase.from('bookings').select('*, services(name)').eq('customer_phone', normalizePhone(query)).order('date', { ascending: false });
      rows = data || [];
    }
    setFound(rows);
    if (rows.length === 0) { say('Non trovo prenotazioni con quel codice o telefono. Controlla il codice (6 lettere) o scrivi al salone su WhatsApp.'); setStep('menu'); return; }
    const lines = rows.map((b) => (b.services ? b.services.name : 'Servizio') + ' — ' + fmtDate(b.date) + ' ore ' + b.time + ' — ' + b.code + ' — ' + ({ pending: 'in attesa', confirmed: 'confermata', completed: 'completata', cancelled: 'annullata' }[b.status] || b.status)).join('\n');
    say('Ecco cosa trovo:\n' + lines);
    const active = rows.find((b) => b.status !== 'cancelled' && b.status !== 'completed');
    if (active) {
      chips([{ label: 'Annulla questa prenotazione', value: '__cancel:' + active.id }, { label: 'Torna al menu', value: '__menu' }]);
      setStep('cancelConfirm');
    } else { setStep('menu'); showMenu(); }
  }

  async function cancelBooking(id) {
    const { error } = await supabase.from('bookings').update({ status: 'cancelled' }).eq('id', id);
    if (error) { say('Non sono riuscito ad annullare: ' + error.message + ' Riprova tra un attimo.'); return; }
    // Lo slot liberato è ora prenotabile da chiunque, anche in lista d'attesa.
    const freed = found.find((b) => b.id === id);
    say('Prenotazione annullata. L\u2019orario è tornato libero per gli altri clienti. Se vuoi, prenotane un altro.');
    if (freed) setFound((rows) => rows.map((b) => (b.id === id ? { ...b, status: 'cancelled' } : b)));
    setStep('menu');
    showMenu();
  }

  function answerInfo() {
    const list = (services || []).map((s) => s.name + ' — ' + formatPrice(s.price_cents) + ' (' + s.duration_minutes + ' min)').join('\n');
    say('Orari: ' + hours + ' — chiuso il ' + closedDay + '.\nPrezzi:\n' + list + '\nSiamo in ' + SHOP_ADDRESS + '.');
    showMenu();
  }

  function answerWhere() {
    say('Siamo in ' + SHOP_ADDRESS + ', a Catanzaro Lido. Instagram: @barbiere_mirko. WhatsApp: 329 336 8161.');
    chips([{ label: 'Apri la mappa', value: '__maps' }, { label: 'Apri Instagram', value: '__ig' }, { label: 'Torna al menu', value: '__menu' }]);
    setStep('menu');
  }

  async function handleChip(value) {
    if (value === '__book') { startBooking(); return; }
    if (value === '__info') { answerInfo(); return; }
    if (value === '__where') { answerWhere(); return; }
    if (value === '__search') { say('Scrivi il codice della prenotazione (6 lettere) o il numero di telefono.'); setStep('search'); return; }
    if (value === '__wait') { say('La lista d\u2019attesa serve quando il giorno o l\u2019orario che vuoi è già occupato: ti segno nome, telefono, servizio, data e ora, e appena si libera il barbiere ti contatta su WhatsApp. Vuoi prenotare? Partiamo da lì.'); startBooking(); return; }
    if (value === '__menu') { showMenu(); return; }
    if (value === '__maps') { window.open(MAPS_URL, '_blank'); return; }
    if (value === '__ig') { window.open(INSTAGRAM_URL, '_blank'); return; }
    if (value === '__refer') { say('Grazie! Puoi girare questo messaggio: "Prova Barbiere Mirko a Catanzaro Lido, Viale Crotone 137 — si prenota online e si vede il codice. Instagram @barbiere_mirko."'); showMenu(); return; }
    if (value.startsWith('__wa:')) {
      const code = value.slice(5);
      const s = services.find((x) => x.id === draft.serviceId);
      const text = 'Ciao Barbiere Mirko, ho prenotato ' + (s ? s.name + ' ' : '') + 'il ' + fmtDate(draft.date) + ' alle ' + draft.time + '. Codice: ' + code + ' — ' + (draft.name || '');
      window.open('https://wa.me/' + whatsapp + '?text=' + encodeURIComponent(text), '_blank');
      return;
    }
    if (value.startsWith('__svc:')) { pickService(value.slice(6)); return; }
    if (value.startsWith('__time:')) { pickTime(value.slice(7)); return; }
    if (value === '__confirmYes') { createBooking(); return; }
    if (value === '__waitYes') {
      if (!draft.name) { say('Per la lista d\u2019attesa mi servono nome e telefono. Come ti chiami?'); setStep('waitName'); return; }
      if (!draft.phone) { say('Ora il telefono, così il barbiere ti contatta appena si libera lo slot.'); setStep('waitPhone'); return; }
      addToWaitlist(); return;
    }
    if (value === '__takeFreed' && waitFor) {
      const nd = { serviceId: waitFor.serviceId, date: waitFor.date, time: waitFor.time, name: draft.name || '', phone: draft.phone || '' };
      setDraft(nd);
      if (!nd.name) { say('Perfetto, lo slot è tuo per ora. Come ti chiami?'); setStep('name'); return; }
      if (!nd.phone) { askPhone(); return; }
      confirmDraft(nd); return;
    }
    if (value.startsWith('__cancel:')) { cancelBooking(value.slice(9)); return; }
  }

  async function handleSend(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    say(text, 'user');
    const low = text.toLowerCase();

    if (step === 'date') { pickDate(text); return; }
    if (step === 'name' || step === 'waitName') {
      const nd = { ...draft, name: text };
      setDraft(nd);
      if (step === 'waitName') {
        if (draft.phone) { addToWaitlist(nd); return; }
        say('Ora il telefono, così il barbiere ti contatta appena si libera lo slot.');
        setStep('waitPhone'); return;
      }
      askPhone(); return;
    }
    if (step === 'phone' || step === 'waitPhone') {
      const phone = normalizePhone(text);
      if (!isValidPhone(phone)) { say('Il numero non sembra valido: scrivi un telefono di 9-10 cifre, es. 3293368161.'); return; }
      const nd = { ...draft, phone };
      setDraft(nd);
      if (step === 'waitPhone') { addToWaitlist(nd); return; }
      // Prima di confermare: lo slot atteso si è liberato nel frattempo?
      // Il draft NON viene buttato: se l'utente rifiuta lo slot liberato,
      // la prenotazione in corso resta intatta.
      const freed = await checkFreedSlot(phone);
      if (freed) return;
      confirmDraft(nd); return;
    }
    if (step === 'search') { searchBookings(text); return; }

    // --- B1: testo libero negli step che prima accettavano solo i chip ---
    if (step === 'waitTime') {
      const t = parseTime(text);
      if (!t) { say('Dimmi un orario tra quelli del salone, es. 10:00 (orari: ' + TIME_SLOTS.join(', ') + ').'); return; }
      const wf = { serviceId: draft.serviceId, date: draft.date, time: t };
      setWaitFor(wf);
      if (!draft.name) { say('Per la lista d\u2019attesa per ' + fmtDate(draft.date) + ' alle ' + t + ' mi serve il nome. Come ti chiami?'); setStep('waitName'); return; }
      if (!draft.phone) { say('Ora il telefono, così il barbiere ti contatta appena si libera lo slot.'); setStep('waitPhone'); return; }
      addToWaitlist(); return;
    }
    if (step === 'time') {
      const t = parseTime(text);
      if (!t) { say('Dimmi un orario tra quelli liberi, es. 10:00.'); return; }
      if (!free.includes(t)) { say('Le ' + t + ' non sono libere. Gli orari liberi sono: ' + (free.join(', ') || 'nessuno per quel giorno') + '.'); return; }
      pickTime(t); return;
    }
    if (step === 'confirm') {
      if (isYes(low)) { createBooking(); return; }
      if (isNo(low)) { say('Va bene, ricominciamo da capo.'); startBooking(); return; }
      say('Dimmi pure "s\u00ec" per confermare o "no" per ricominciare.'); return;
    }
    if (step === 'waitOffer') {
      if (isYes(low)) {
        if (!draft.name) { say('Per la lista d\u2019attesa mi servono nome e telefono. Come ti chiami?'); setStep('waitName'); return; }
        if (!draft.phone) { say('Ora il telefono, così il barbiere ti contatta appena si libera lo slot.'); setStep('waitPhone'); return; }
        addToWaitlist(); return;
      }
      if (isNo(low)) { showMenu(); return; }
      say('Vuoi metterti in lista d\u2019attesa? Rispondi "s\u00ec" o "no".'); return;
    }
    if (step === 'freedOffer') {
      if (isYes(low)) { handleChip('__takeFreed'); return; }
      if (isNo(low)) { say('Va bene, resti in lista d\u2019attesa. Se cambia idea, sono qui.'); showMenu(); return; }
      say('Vuoi prenotare lo slot liberato? Rispondi "s\u00ec" o "no".'); return;
    }
    if (step === 'cancelConfirm') {
      const active = found.find((b) => b.status !== 'cancelled' && b.status !== 'completed');
      if (isYes(low) && active) { cancelBooking(active.id); return; }
      if (isNo(low)) { showMenu(); return; }
      say('Vuoi annullare la prenotazione trovata? Rispondi "s\u00ec" o "no".'); return;
    }

    // Testo libero nel menu: risposte su orari, prezzi, indirizzo, Instagram, annullo.
    if (/orari|aperto|chiuso|quando apr|quando chiud/.test(low)) { answerInfo(); return; }
    if (/prezzo|prezzi|costa|quanto|listino/.test(low)) { answerInfo(); return; }
    if (/dove|indirizzo|mappa|arrivare|dovete|posizione/.test(low)) { answerWhere(); return; }
    if (/instagram|foto|lavori|reel/.test(low)) { say('I lavori sono sul profilo Instagram @barbiere_mirko: fade, ricci e barba curata.'); chips([{ label: 'Apri Instagram', value: '__ig' }, { label: 'Prenota un posto', value: '__book' }]); return; }
    if (/annulla|cancella|disdici/.test(low)) { say('Scrivi il codice della prenotazione (6 lettere) o il numero di telefono e l\u2019annullo io.'); setStep('search'); return; }
    if (/prenota|appuntamento|taglio|barba|posto/.test(low)) { startBooking(); return; }
    if (/lista d.?attesa|attesa/.test(low)) { say('La lista d\u2019attesa serve quando lo slot che vuoi è occupato. Dimmi pure giorno e orario che cercavi e ti segno.'); startBooking(); return; }
    if (/ciao|buongiorno|salve/.test(low)) { showMenu(); return; }
    say('Posso aiutarti a prenotare, dirti orari e prezzi, dirti dove siamo, o ritrovare/annullare una prenotazione. Scegli pure:');
    showMenu();
  }

  return (
    <>
      <button
        type="button"
        className="chat-fab"
        aria-expanded={open}
        aria-label={open ? 'Chiudi assistente prenotazioni' : 'Apri assistente prenotazioni'}
        onClick={() => setOpen((o) => !o)}
      >
        <span aria-hidden="true">💈</span>
        <span>{open ? 'Chiudi' : 'Prenota in chat'}</span>
      </button>
      {open && (
        <div className="chat-panel" role="dialog" aria-label="Assistente prenotazioni">
          <div className="chat-head">
            <span className="chat-pole" aria-hidden="true" />
            <div>
              <strong>Assistente prenotazioni</strong>
              <small>Barbiere Mirko &middot; risponde subito</small>
            </div>
            <button type="button" className="chat-close" aria-label="Chiudi chat" onClick={() => setOpen(false)}>✕</button>
          </div>
          <div className="chat-body" ref={boxRef}>
            {msgs.map((m, i) => {
              if (m.from === 'chips') {
                return (
                  <div key={i} className="chat-chips">
                    {m.items.map((c, j) => (
                      <button key={j} type="button" className="chat-chip" onClick={() => handleChip(c.value)}>{c.label}</button>
                    ))}
                  </div>
                );
              }
              return <div key={i} className={'chat-msg ' + (m.from === 'user' ? 'chat-user' : 'chat-bot')}>{m.text}</div>;
            })}
            {step === 'date' && (
              <form className="chat-date" onSubmit={(e) => { e.preventDefault(); const v = e.target.elements.d.value; if (v) { say(v, 'user'); pickDate(v); } }}>
                <input type="date" name="d" min={todayStr()} aria-label="Scegli la data" />
                <button type="submit" className="btn btn-dark btn-small">Vai</button>
              </form>
            )}
            {busy && <div className="chat-msg chat-bot">Sto controllando…</div>}
          </div>
          <form className="chat-input-row" onSubmit={handleSend}>
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Scrivi qui…" aria-label="Scrivi all'assistente" />
            <button type="submit" className="btn btn-dark btn-small">Invia</button>
          </form>
          <p className="chat-foot">Gli orari mostrati sono quelli davvero liberi. Se uno slot è occupato, ti propongo gli altri o la lista d&apos;attesa.</p>
        </div>
      )}
    </>
  );
}
