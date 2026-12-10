import { createClient } from '@supabase/supabase-js';

// Client pubblico (anon key): usato dal browser per servizi, prenotazioni e slot.
// Le variabili NEXT_PUBLIC_* sono le uniche visibili nel browser.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  // Messaggio chiaro in locale se manca .env.local; in produzione
  // controlla le Environment Variables su Vercel.
  console.warn('Manca NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Orari prenotabili. Coerenti con settings.opening_hours di esempio
// ("09:00-13:00, 15:00-19:00") e con lo schema SQL.
export const TIME_SLOTS = ['09:00', '10:00', '11:00', '12:00', '15:00', '16:00', '17:00', '18:00'];

export function formatPrice(priceCents) {
  return '€ ' + (priceCents / 100).toFixed(2).replace('.', ',');
}

export function makeBookingCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

// --- Date locali (ora di Roma, non UTC) ---
// toISOString() è in UTC: dopo mezzanotte a Roma (UTC+1/+2) dava il giorno
// prima. Questi helper usano getFullYear/getMonth/getDate locali.
export function todayLocalStr() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const g = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + m + '-' + g;
}

export function addDaysLocalStr(dateStr, days) {
  const [y, m, g] = dateStr.split('-').map(Number);
  const d = new Date(y, m - 1, g + days);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const gg = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + mm + '-' + gg;
}

export function formatDateIT(dateStr) {
  try {
    const [y, m, g] = dateStr.split('-');
    return g + '/' + m + '/' + y;
  } catch { return dateStr; }
}

// Controlla che una data ISO esista davvero (es. 31/02/2026 non esiste).
export function isValidDateStr(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || '')) return false;
  const [y, m, g] = dateStr.split('-').map(Number);
  const d = new Date(y, m - 1, g);
  return d.getFullYear() === y && d.getMonth() === m - 1 && d.getDate() === g;
}

// --- Telefoni ---
// Normalizza in formato italiano senza prefisso: solo cifre, toglie "+",
// spazi e il prefisso 39 se presente (393293368161 -> 3293368161).
export function normalizePhone(raw) {
  let digits = String(raw || '').replace(/[^0-9]/g, '');
  if (digits.length > 10 && digits.startsWith('39')) digits = digits.slice(2);
  if (digits.startsWith('0039')) digits = digits.slice(4);
  return digits;
}

// Numero WhatsApp internazionale per wa.me: 10 cifre -> aggiunge 39.
export function normalizeWhatsApp(raw) {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  if (digits.length === 10) return '39' + digits;
  if (digits.startsWith('0039')) return digits.slice(2);
  return digits;
}

// Telefono valido: 9-10 cifre dopo la normalizzazione.
export function isValidPhone(raw) {
  const d = normalizePhone(raw);
  return d.length >= 9 && d.length <= 10;
}

export function isYes(text) {
  return /^(s[iì]|si|ok|va bene|certo|conferm[oa]|d.?accordo)\b/.test(String(text || '').trim().toLowerCase());
}

export function isNo(text) {
  return /^(no|non|annulla|lascia|no grazie)\b/.test(String(text || '').trim().toLowerCase());
}
