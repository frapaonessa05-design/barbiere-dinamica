# Checklist prima di andare online

Spunta tutto prima di dare il link al barbiere o ai clienti.

## Database (Supabase)
- [ ] Progetto Supabase creato (regione EU)
- [ ] `supabase/schema.sql` eseguito senza errori
- [ ] Tabelle presenti: `services`, `bookings`, `blocked_slots`, `settings`
- [ ] Servizi di esempio visibili (Taglio, Barba, Taglio + Barba)
- [ ] Chiavi copiate: Project URL, `anon public`, `service_role`

## Codice
- [ ] Codice caricato su GitHub (repository `barbiere-dinamica`)
- [ ] `.env.local` NON caricato su GitHub (controllato da `.gitignore`)
- [ ] Nessun numero WhatsApp, nome o telefono reale nel codice

## Vercel
- [ ] Progetto importato da GitHub, framework Next.js riconosciuto
- [ ] Variabili impostate: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PIN`
- [ ] `ADMIN_PIN` cambiato da `1234` a un PIN personale
- [ ] Deploy riuscito, link `https://...vercel.app` aperto e funzionante

## Prova finale (vedi README passo 4)
- [ ] Prenotazione di prova salvata con codice di 6 caratteri
- [ ] Prenotazione ritrovata con codice e con telefono
- [ ] Stesso slot non più prenotabile dopo la prima prenotazione
- [ ] Login `/admin` con il PIN nuovo, prenotazione visibile in agenda
- [ ] Conferma e spostamento provati dal pannello
- [ ] Blocco orario provato: orario sparito dalla vetrina
- [ ] Prenotazioni di prova annullate, agenda pulita

## Impostazioni
- [ ] Nome salone impostato dal pannello
- [ ] Numero WhatsApp impostato (senza `+`) oppure lasciato vuoto di proposito
- [ ] Servizi, prezzi e orari controllati e corretti
- [ ] Dominio collegato (solo se richiesto) e testato

## Dopo l'online
- [ ] Link inviato al barbiere con PIN e istruzioni brevi
- [ ] Prima prenotazione reale di un cliente verificata in agenda
