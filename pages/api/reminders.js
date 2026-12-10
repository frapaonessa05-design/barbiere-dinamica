// GET /api/reminders — elenca i promemoria dovuti (prenotazioni di domani),
// senza inviare nulla. L'invio resta un clic del barbiere nel pannello
// (tab "Promemoria e richiami"): l'invio automatico e programmato da solo
// richiede WhatsApp Business API o un servizio a pagamento, con consenso
// dei clienti, e NON è incluso in questo pacchetto.
import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'Metodo non consentito' });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return res.status(500).json({ ok: false, error: 'Supabase non configurato' });
  const supabase = createClient(url, key);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from('bookings')
    .select('*, services(name)')
    .eq('date', tomorrow)
    .in('status', ['pending', 'confirmed'])
    .order('time');
  if (error) return res.status(500).json({ ok: false, error: error.message });
  const reminders = (data || []).map((b) => ({
    customer_name: b.customer_name,
    customer_phone: b.customer_phone,
    service: b.services ? b.services.name : 'Servizio',
    date: b.date,
    time: b.time,
    code: b.code,
    // Testo pronto, da inviare con un clic da WhatsApp (pannello admin).
    message:
      'Ciao ' + b.customer_name + ', ti ricordo l\u2019appuntamento da Barbiere Mirko: ' +
      (b.services ? b.services.name : 'taglio') + ' domani ' + b.date + ' alle ' + b.time +
      ', in Viale Crotone 137 a Catanzaro Lido. Codice prenotazione: ' + b.code +
      '. Se non puoi venire, avvisaci così liberiamo il posto. A domani!',
  }));
  return res.status(200).json({ ok: true, date: tomorrow, count: reminders.length, reminders, sent: false });
}
