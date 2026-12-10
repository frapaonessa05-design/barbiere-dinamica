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
