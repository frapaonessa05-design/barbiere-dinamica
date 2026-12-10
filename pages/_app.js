import Head from 'next/head';
import '../styles/globals.css';

export default function App({ Component, pageProps }) {
  return (
    <>
      <Head>
        <title>Barbiere Mirko — Catanzaro Lido | Prenotazioni online</title>
        <meta name="description" content="Barbiere Mirko a Catanzaro Lido, Viale Crotone 137. Taglio, barba e sfumature: prenota online in un minuto, senza telefonate. Orari 09:00-13:00, 15:00-19:00, chiuso domenica." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#000000" />
        <meta property="og:title" content="Barbiere Mirko — Catanzaro Lido" />
        <meta property="og:description" content="Taglio, barba e sfumature. Prenota online in un minuto." />
        <meta property="og:type" content="website" />
        <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E%F0%9F%92%88%3C/text%3E%3C/svg%3E" />
      </Head>
      <Component {...pageProps} />
    </>
  );
}
