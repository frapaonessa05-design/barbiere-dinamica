# Barbiere Mirko — Documento di vendita

App di prenotazioni online per il salone Barbiere Mirko (Catanzaro Lido,
Viale Crotone 137). Prezzo di vendita: **500 euro, una tantum**.

Questo documento dice cosa compra il cliente, cosa non compra, e come
avviene la consegna. Nel sito non è scritto il prezzo di vendita e non
ci sono promesse di incassi, garanzie di nuovi clienti o recensioni.

---

## Cosa è incluso nei 500 euro

**Sito pubblico (vetrina + prenotazioni)**
- Pagina del salone con nome, indirizzo, orari, contatti, link Instagram
  e WhatsApp, pulsante per aprire la mappa con le indicazioni.
- Sezione "Il salone" e sezione "Come funziona" (prenoti, ricevi il codice,
  mostri il codice in salone).
- Servizi con prezzi e durate: Taglio €15 (30 min), Barba €10 (20 min),
  Taglio + Barba €22 (50 min). Si cambiano dal pannello, senza codice.
- Prenotazione online in 4 passi (servizio, giorno, orario, dati):
  solo gli orari davvero liberi, controllo anti-doppia prenotazione,
  codice univoco di 6 lettere, ricerca e annullo con codice o telefono.
  La domenica (giorno di chiusura) non è prenotabile e gli orari già
  passati di oggi non compaiono.
- Galleria "I nostri lavori" con i 7 lavori migliori dal profilo
  Instagram @barbiere_mirko, ognuno con il link preciso al suo reel/post.
  Sezione video con link ai reel del salone.

**Assistente prenotazioni in chat (nel sito, in basso a destra)**
- Guida il cliente in conversazione: chiede servizio, data, ora, nome
  e telefono, controlla gli slot liberi e crea la prenotazione con codice.
- Risponde a domande su orari, prezzi, indirizzo, Instagram e lavori.
- Trova o annulla una prenotazione con codice o telefono.
- Se uno slot è occupato, non lo inventa libero: propone gli altri orari
  liberi o la lista d'attesa.

**Lista d'attesa e riempimento buchi**
- Quando un giorno/ora è occupato, il cliente può mettersi in lista
  d'attesa (nome, telefono, servizio, data, ora) — tabella `waitlist`.
- Quando una prenotazione viene annullata (dal cliente o dal pannello),
  lo slot torna libero da solo nel modulo e nella chat.
- Nel pannello, tab "Lista d'attesa": lo slot liberato è segnalato con
  "Slot liberato" e con il pulsante per preparare il messaggio WhatsApp
  alla persona in attesa. Se la persona è in chat in quel momento,
  l'assistente le propone subito lo slot liberato.
- L'assistente NON invia WhatsApp o SMS da solo in automatico: prepara
  il messaggio e il link, l'invio resta un clic del barbiere.

**Promemoria e richiami (WhatsApp, con un clic)**
- Pannello, tab "Promemoria e richiami": elenco delle prenotazioni di
  domani, ognuna con il pulsante che apre WhatsApp con il promemoria
  già scritto (nome, giorno, ora, servizio, indirizzo, codice).
- Elenco dei clienti da richiamare: solo clienti reali con prenotazioni
  passate (ultimo appuntamento da almeno 21 giorni), con messaggio
  pronto da inviare con un clic. Testo passaparola pronto da girare.
- Niente invii automatici di massa e niente spam: ogni messaggio parte
  solo con un clic del barbiere. I promemoria si calcolano nel pannello
  stesso: non c'è un endpoint pubblico che li elenchi, per non esporre
  nomi e telefoni dei clienti a chiunque.

**Pannello del barbiere (`/admin`, login con PIN)**
- Agenda per data, conferma / completa / annulla / sposta prenotazioni.
- Gestione servizi e prezzi (prezzo in euro, come la modifica),
  blocchi di giorni/orari, impostazioni (nome salone, WhatsApp, orari,
  giorno di chiusura), statistiche del giorno.
- PIN scelto dal cliente e impostato come `ADMIN_PIN` su Vercel.

**Tecnologia e consegna**
- Codice Next.js + database Supabase + hosting Vercel, piani gratuiti
  sufficienti per un piccolo salone (vedi README, sezione Costi).
- Guida passo passo (README) e checklist pre-pubblicazione.
- Sito già online e verificato su `barbiere-dinamica.vercel.app`.

---

## Cosa NON è incluso nei 500 euro

- **Dominio personalizzato** (es. `barbieremirko.it`): circa 10–15 euro
  all'anno, da comprare e pagare a parte. L'app funziona anche senza,
  sull'indirizzo `...vercel.app`.
- **Foto e video originali dentro l'app**: la galleria oggi è descrittiva
  con link ai reel, perché i singoli post Instagram non danno URL stabili
  di foto da incorporare. Le foto vere vanno fornite dal salone come file
  originali (o aggiunte con la manutenzione mensile, vedi sotto).
- **Invio WhatsApp automatico e programmato da solo**: richiede WhatsApp
  Business API o un servizio a pagamento (es. Twilio/Meta), con consenso
  dei clienti, costi extra e configurazione. Non è incluso: incluso è il
  sistema che prepara ed elenca i messaggi con un clic, come sopra.
- **Account Supabase, GitHub e Vercel del cliente**: restano suoi (o
  vengono trasferiti, vedi consegna). I costi oltre i piani gratuiti,
  se il salone crescesse molto, sono a carico del cliente.
- **Assistenza oltre la consegna**: dopo la consegna, l'assistenza è la
  manutenzione mensile opzionale qui sotto, non è inclusa nei 500 euro.
- **Recensioni**: non ne inventiamo. La sezione "Parola ai clienti"
  rimanda a Instagram e WhatsApp finché il salone non fornisce
  recensioni reali da pubblicare.

---

## Passi di consegna / trasferimento al cliente

1. **Dati da chiedere al cliente prima della consegna:**
   - Nome salone, indirizzo, telefono/WhatsApp, Instagram (se cambiano).
   - Servizi, prezzi, durate, orari, giorno di chiusura (se cambiano).
   - Un PIN a sua scelta per il pannello (non va scritto in chat in chiaro
     oltre lo stretto necessario: va impostato direttamente in Vercel).
   - Se ha già account Supabase, GitHub, Vercel (email usate) o se vanno
     creati da lui.
2. **Trasferimento:** due strade, a scelta del cliente.
   - **A — Il cliente prende tutto:** gli si trasferiscono progetto
     Supabase, repository GitHub e progetto Vercel (o lo si aiuta a
     ricrearli con la guida README, passi 1–3). Da quel momento il
     cliente è titolare di dati, codice e hosting.
   - **B — Resta tutto sugli account attuali:** il cliente usa il sito
     così com'è, con PIN e accesso al pannello; il trasferimento di
     proprietà resta da concordare per iscritto prima del pagamento.
3. **Verifica finale insieme al cliente:** prenotazione di prova,
   ricerca con codice, annullo, login nel pannello con il suo PIN,
   modifica di un servizio, blocco di un orario, prova della lista
   d'attesa e di un promemoria WhatsApp. Poi si annullano le prove e
   l'agenda parte pulita.
4. **Pagamento:** 500 euro una tantum, da concordare (bonifico o altro
   metodo concordato). La manutenzione mensile è separata, vedi sotto.

---

## Manutenzione mensile (opzionale, dopo l'acquisto)

**Prezzo: 29 euro al mese.** Non è inclusa nei 500 euro iniziali.
Si attiva solo se il cliente la accetta, dopo la consegna.

**Include:**
- Aggiornamenti e correzioni (bug, piccoli aggiustamenti grafici e di testi).
- Controllo periodico di prenotazioni e funzionamento (sito online,
  database, pannello).
- Aggiunta di nuove foto/reel in galleria (con i file forniti dal salone).
- Piccole modifiche a servizi, prezzi, orari e testi.
- Supporto via WhatsApp per dubbi e piccole richieste.

**Non include:**
- Nuove funzioni grandi (es. pagamenti online, nuovi moduli, app mobile).
- Invio WhatsApp automatico a pagamento (vedi sopra: richiede WhatsApp
  Business API o servizio a pagamento, con costi extra).
- Dominio (acquisto e rinnovo a parte).
- Assistenza 24/7: il supporto è via WhatsApp in orari lavorativi,
  con risposta in giornata lavorativa.

Disdetta: il cliente può interrompere la manutenzione quando vuole,
con preavviso di fine mese; il sito e i dati restano suoi.

---

## Limiti onesti da dire al cliente

- Le prenotazioni dipendono da Supabase e Vercel (piani gratuiti):
  se quei servizi sono giù, il sito non prenota. È raro, ma va detto.
- La galleria non contiene le foto originali: servono i file del salone.
- I messaggi WhatsApp non partono da soli: servono un clic e un
  telefono con WhatsApp. L'automatico vero costa extra (vedi sopra).
- I dati dei clienti (nome, telefono) sono nel database del salone:
  vanno trattati con cura e non condivisi; il consenso per i promemoria
  va raccolto dal salone.
- Nessuna promessa di nuovi clienti o di incassi: l'app toglie lavoro
  di telefono e riempie i buchi, non fa pubblicità da sola.

## Sicurezza — da dire al cliente, onestamente

- Il PIN del pannello è un **cancello di interfaccia**: l'accesso al
  pannello richiede il PIN (verificato lato server), ma il database
  Supabase ha la **Row Level Security disattivata** e la chiave anon
  può leggere e scrivere le tabelle. Chiunque abbia quella chiave può
  leggere prenotazioni, nomi e telefoni. L'app **non va venduta come
  "sicura"** finché è così.
- Prima di un uso su larga scala va attivata RLS con policy dedicate
  (lettura pubblica dei soli servizi, scrittura di prenotazioni e lista
  d'attesa limitata, scrittura admin solo con service role). È un lavoro
  da fare con la manutenzione o a parte, non è incluso nei 500 euro.
- Per un piccolo salone con pochi clienti al giorno il rischio è
  contenuto, ma va dichiarato: i dati dei clienti vanno trattati con
  cura e il consenso per i promemoria va raccolto dal salone.
