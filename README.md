# Barbiere Mirko — App dinamica pronta da mettere online

App completa del salone Barbiere Mirko (Catanzaro Lido, Viale Crotone 137):
vetrina con i servizi, prenotazioni online salvate davvero in un database,
assistente prenotazioni in chat, lista d'attesa che riempie i buchi,
promemoria WhatsApp da inviare con un clic e pannello del barbiere con PIN.

**Cosa c'è in questa cartella**
- `supabase/schema.sql` — tabelle e dati del salone (5 tabelle)
- `pages/index.js` — vetrina + prenotazione cliente
- `components/BookingAssistant.js` — assistente prenotazioni in chat
- `pages/admin.js` — pannello barbiere (login con PIN): agenda, servizi,
  blocchi orari, lista d'attesa e slot liberati, promemoria e richiami
- `pages/api/admin-login.js` — controllo PIN lato server
- Promemoria e richiami: si calcolano nel pannello admin, senza endpoint pubblico (niente nomi e telefoni esposti a chiunque).
- `lib/supabase.js` — collegamento a Supabase e orari prenotabili
- `package.json`, `next.config.js`, `vercel.json`, `.env.example`, `.gitignore`
- `DEPLOY-CHECKLIST.md` — controlli prima di andare online
- `VENDITA.md` — cosa è incluso nel prezzo, cosa no, e consegna al cliente

**Dati del salone già impostati:** Barbiere Mirko, Viale Crotone 137
Catanzaro Lido, WhatsApp 329 336 8161, Instagram @barbiere_mirko, servizi
Taglio €15, Barba €10, Taglio + Barba €22, orari 09:00-13:00 e 15:00-19:00,
chiuso domenica. Nome, WhatsApp, orari e servizi si cambiano dal pannello
`/admin`, senza toccare il codice. Per un altro salone, cambia gli stessi
dati dal pannello (o nel file `supabase/schema.sql` prima del primo deploy).

---

## Costi

Piano gratuito sufficiente per un piccolo barbiere.

| Servizio | Costo | Note |
|---|---|---|
| Supabase (database) | 0 € | Piano Free: 500 MB database, abbastanza per migliaia di prenotazioni |
| Vercel (sito online) | 0 € | Piano Hobby, link `https://tuo-sito.vercel.app` incluso |
| GitHub | 0 € | Serve solo per caricare il codice |
| Dominio (facoltativo) | circa 10–15 €/anno | Es. `nomebarbiere.it`, solo se lo vuoi |

Non serve carta di credito per i piani gratuiti. Se il salone cresce molto
(molte prenotazioni al giorno per mesi), Supabase e Vercel possono chiedere
un piano a pagamento: si valuta dopo, non ora.

Tempo stimato: 30–60 minuti la prima volta, seguendo i passi sotto.

---

## Passo 1 — Crea il database su Supabase (gratis)

1. Vai su https://supabase.com e clicca **Start your project**.
2. Crea un account con Google o con email e password.
3. Clicca **New project**, scegli un nome (es. `barbiere-demo`), una password
   per il database (salvala da qualche parte, ti serve solo qui) e la regione
   **West EU (Ireland)** o **Central EU (Frankfurt)**.
4. Aspetta 1–2 minuti che il progetto sia pronto.
5. Nel menu a sinistra clicca **SQL Editor**, poi **New query**.
6. Apri il file `supabase/schema.sql` di questo pacchetto, copia tutto il
   testo, incollalo nella query e clicca **Run**.
   Se va tutto bene crea 5 tabelle: `services`, `bookings`, `blocked_slots`,
   `settings`, `waitlist`, con i servizi e le impostazioni del salone già inseriti.
7. Per prendere le chiavi: menu **Project Settings** (icona ingranaggio) →
   **API**. Copia e tieni da parte:
   - **Project URL** → è `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public** → è `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role** → è `SUPABASE_SERVICE_ROLE_KEY`
     (segreta: non metterla mai nel codice, solo in Vercel, passo 3)

> Sicurezza: lo schema lascia le tabelle accessibili per far funzionare
> subito l'app. Prima di usarlo per clienti veri, attiva Row Level
> Security in Supabase con policy dedicate (vedi nota in fondo a
> `schema.sql`). Per la prima pubblicazione di prova va bene così.
> Per un nuovo salone, esegui lo schema e poi cambia nome, WhatsApp,
> servizi e orari dal pannello `/admin`.

---

## Passo 2 — Crea gli account GitHub e Vercel (gratis)

1. **GitHub:** vai su https://github.com, crea un account gratuito.
   Clicca **New repository**, chiamalo `barbiere-dinamica`, lascialo
   **Public** o **Private** (va bene entrambi), **senza** README iniziale.
2. **Vercel:** vai su https://vercel.com, clicca **Sign Up** e scegli
   **Continue with GitHub**. Autorizza Vercel ad accedere a GitHub.
3. Carica il codice in GitHub. Dal computer, nella cartella di questo
   pacchetto, esegui in un terminale (oppure usa GitHub Desktop):
   ```bash
   git init
   git add .
   git commit -m "App barbiere dinamica"
   git branch -M main
   git remote add origin https://github.com/TUO-NOME/barbiere-dinamica.git
   git push -u origin main
   ```
   Sostituisci `TUO-NOME` con il tuo nome utente GitHub.
   Il file `.gitignore` esclude già `.env.local`, quindi nessuna chiave
   finisce su GitHub. Non caricare mai `.env.local` a mano.

---

## Passo 3 — Pubblica su Vercel e imposta le variabili

1. In Vercel clicca **Add New → Project**, scegli il repository
   `barbiere-dinamica` e clicca **Import**.
2. Vercel riconosce Next.js da solo: lascia le impostazioni così come sono.
3. **Prima di cliccare Deploy**, apri **Environment Variables** e aggiungi
   queste 4, una alla volta (incolla i valori copiati al passo 1):
   - `NEXT_PUBLIC_SUPABASE_URL` = Project URL di Supabase
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = chiave `anon public`
   - `SUPABASE_SERVICE_ROLE_KEY` = chiave `service_role` (segreta)
   - `ADMIN_PIN` = un PIN a tua scelta, es. `4821` (non usare `1234`)
4. Clicca **Deploy** e aspetta 1–2 minuti.
5. Alla fine Vercel ti dà il link, tipo
   `https://barbiere-dinamica.vercel.app`. Aprilo: è il sito pubblico.

> Se il deploy fallisce, il motivo più comune è una variabile scritta male
> (spazi o caratteri mancanti). Controlla le 4 variabili in
> Vercel → Project → Settings → Environment Variables, correggi e fai
> **Deployments → Redeploy**.

---

## Passo 4 — Prova finale (da fare prima di darlo al barbiere)

1. Apri il link Vercel da telefono e da computer.
2. Prenota un servizio per domani: compila nome, telefono, data e orario.
   Alla fine devi vedere **“Prenotazione salvata!”** con un codice di 6 lettere.
3. Torna alla pagina e cerca la prenotazione con quel codice (o con il
   telefono): devi ritrovarla.
4. Prenota di nuovo lo **stesso giorno e stesso orario**: quell'orario non
   deve più comparire tra quelli liberi.
5. Vai su `https://tuo-sito.vercel.app/admin`, entra con il PIN che hai
   impostato in `ADMIN_PIN`, e verifica che la prenotazione sia in agenda.
   Prova **Conferma**, poi prova a **spostarla** a un altro orario.
6. Prova **Blocca un orario** dal pannello: quell'orario deve sparire dalla
   vetrina cliente.
7. Annulla le prenotazioni di prova dal pannello (stato **Annulla**), così
   l'agenda parte pulita.

Se tutti i 7 punti passano, il sito è pronto.

---

## Passo 5 — Cambio PIN e impostazione WhatsApp

- **PIN:** non si cambia dal pannello. Vai in Vercel → Project →
  Settings → Environment Variables, modifica `ADMIN_PIN`, poi
  Deployments → Redeploy. Il vecchio PIN smette di funzionare.
- **WhatsApp:** entra nel pannello `/admin` → **Impostazioni** →
  numero WhatsApp, scrivilo senza `+`, es. `393331234567`, e salva.
  Finché è vuoto, il pulsante “Avvisa il barbiere su WhatsApp” resta nascosto.
- **Nome salone, servizi, prezzi, orari:** si cambiano tutti dal pannello
  `/admin` (Servizi e Impostazioni), senza toccare il codice.

---

## Passo 6 — Dominio facoltativo

Se vuoi un indirizzo tuo invece di `...vercel.app`:

1. Compra il dominio (es. su Register.it, Aruba o Namecheap).
2. In Vercel → Project → Settings → Domains → aggiungi il dominio.
3. Segui le istruzioni di Vercel per i DNS (di solito 2 record da copiare
   nel pannello del dominio). Attendi fino a qualche ora per la propagazione.

---

## Come funziona (in breve)

- **Cliente** (`/`): sceglie servizio, data e orario. L'app legge da Supabase
  le prenotazioni non annullate e gli slot bloccati di quel giorno e mostra
  solo gli orari liberi (`lib/supabase.js`, `TIME_SLOTS`:
  09:00, 10:00, 11:00, 12:00, 15:00, 16:00, 17:00, 18:00). Prima di salvare
  ricontrolla che lo slot sia ancora libero. Riceve un codice univoco
  (`bookings.code`) e può ritrovare o annullare la prenotazione.
- **Barbiere** (`/admin`): entra con il PIN (controllato lato server in
  `pages/api/admin-login.js` con `ADMIN_PIN`). Vede l'agenda per data,
  conferma / completa / annulla / sposta le prenotazioni, blocca orari,
  gestisce servizi e impostazioni. Nella tab **Lista d'attesa** vede chi
  aspetta uno slot occupato e, quando lo slot si libera, il pulsante per
  contattarlo su WhatsApp con il messaggio già pronto. Nella tab
  **Promemoria e richiami** trova le prenotazioni di domani da ricordare
  su WhatsApp e i clienti da richiamare (ultima prenotazione da almeno
  21 giorni). Niente invii automatici: ogni messaggio parte con un clic.
- **Database:** 5 tabelle in `supabase/schema.sql`. I prezzi sono in
  centesimi (`price_cents`: 1500 = € 15,00). Gli stati prenotazione sono
  `pending`, `confirmed`, `completed`, `cancelled`; gli stati della lista
  d'attesa sono `waiting`, `contacted`, `booked`, `removed`.

## Test in locale (facoltativo)

Se vuoi provarlo sul computer prima di pubblicarlo:

```bash
cp .env.example .env.local
# compila .env.local con i valori veri
npm install
npm run dev
# apri http://localhost:3000
```

Non committare mai `.env.local`.

---

## Se qualcosa non funziona

- **“Manca NEXT_PUBLIC_SUPABASE_URL”** o pagina vuota: variabili non
  impostate o con spazi. Ricontrolla il passo 3.
- **Prenotazione non si salva:** lo schema SQL non è stato eseguito
  (passo 1, punto 6) o la tabella `bookings` ha un altro nome.
- **PIN errato:** `ADMIN_PIN` in Vercel è diverso da quello che digiti,
  oppure non hai fatto Redeploy dopo averlo cambiato.
- **Orari sbagliati:** cambiali in `lib/supabase.js` (`TIME_SLOTS`) e in
  `settings.opening_hours` dal pannello, poi fai un nuovo deploy.
