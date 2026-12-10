// Login admin: il PIN viene controllato solo lato server.
// ADMIN_PIN è in .env.local / variabili Vercel, NON nel browser.
export default function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Metodo non consentito' });
  const pin = req.body && req.body.pin ? String(req.body.pin) : '';
  const expected = process.env.ADMIN_PIN || '';
  if (!expected) return res.status(500).json({ ok: false, error: 'ADMIN_PIN non impostato sul server' });
  if (pin === expected) return res.status(200).json({ ok: true });
  return res.status(401).json({ ok: false, error: 'PIN errato' });
}
