# RSS Paper — card notizie per Home Assistant

Card per le plance di Home Assistant che mostra le notizie di più feed RSS come un giornale: immagini, fonte, argomento, data e descrizione, su più colonne quando c'è spazio.

Ha due aspetti: **moderno**, la lista di sempre, e **vecchio giornale**, una pagina di giornale d'epoca con foto in seppia. C'è anche un'**app Android** per aprire le notizie direttamente, a tutto schermo, senza passare dalla plancia.

![La card in una plancia](assets/screenshot-giornali.jpg)

## Novità: modalità vecchio giornale

Con `style: oldpaper` le notizie diventano una pagina di giornale d'epoca: testata in caratteri gotici, notizia di apertura, riquadri in colonne con titoli in stili diversi e foto in seppia o in bianco e nero, con la retinatura della stampa. Toccando una notizia, il riassunto si apre come una pagina interna dello stesso giornale, con la foto, il testo su due colonne e, per le notizie tradotte, l'originale sotto.

![La modalità vecchio giornale con il riassunto di una notizia aperto](assets/screenshot-oldpaper-riassunto.jpg)

Si attiva dall'ingranaggio della card, alla voce **Aspetto**. Tutte le opzioni sono in [Vecchio giornale](#vecchio-giornale).

## Cosa fa

- **Più fonti in una card**: le notizie di tutti i feed in un'unica lista, con un colore per fonte.
- **Filtri** per fonte e per argomento, ricordati anche quando chiudi e riapri l'app.
- **Riassunto automatico**: tocchi una notizia e si apre un popup con le frasi principali dell'articolo, il luogo di cui parla e, se vuoi, i tempi di ogni fase. Gli articoli divisi in sezioni (classifiche, guide, "i 5 migliori...") si riassumono sezione per sezione, con il loro titoletto, e tutte le immagini dell'articolo compaiono al loro posto con la didascalia. Toccando il riassunto (o il bottone **Articolo intero**) si apre l'articolo completo, già pulito e tradotto, in una pagina a tutto schermo: nel vecchio giornale con testata, titolone, testo su colonne e foto in seppia. Da lì *Apri articolo originale* porta al sito. Serve `summarize.php` 1.13.0 o più recente sul server.
- **Traduttore**: le notizie in lingua straniera arrivano tradotte in italiano (titolo e descrizione, con il testo originale sotto in corsivo), e lo stesso vale per i riassunti. Scegli tu l'ordine dei servizi: Google Traduttore, Ollama (sul tuo server) o un traduttore locale tipo LibreTranslate. Se il primo non risponde, si passa al successivo.
- **Impostazioni dall'ingranaggio** ⚙️: si aprono direttamente dalla card, senza mettere la plancia in modifica (vedi sotto).
- **Gestione fonti** dalla card: aggiungi, modifica, verifica o elimina i feed, oppure importali da un file OPML o da una **pagina web**. Basta l'indirizzo di un elenco come `https://rssly.io/feeds` o del sito di un giornale: il server trova i feed, anche nelle sottopagine, e ti fa scegliere quali aggiungere.
- **Blocca notizie**: tieni premuta una notizia per nascondere tutte quelle che vengono dallo stesso percorso del sito.
- **Larghezza e altezza automatiche**: la card può occupare tutta la pagina e riempire lo spazio in verticale.
- **App Android** per aprire le notizie direttamente, a tutto schermo. Vedi [App Android](#app-android-accesso-diretto-alle-notizie).
- **Modalità vecchio giornale** (`style: oldpaper`): le notizie impaginate come una pagina di giornale d'epoca, con testata in caratteri gotici, riquadri e foto in seppia o in bianco e nero. Anche il riassunto si apre nello stesso stile. Vedi [Vecchio giornale](#vecchio-giornale).

## App Android: accesso diretto alle notizie

**RSS Paper** per Android apre le notizie direttamente, a tutto schermo, senza passare dalla plancia di Home Assistant. È comoda anche su un tablet lasciato acceso come giornale da tavolo.

- **Accesso una volta sola**: indirizzo, utente e password di Home Assistant restano salvati sul telefono.
- **Stesse impostazioni della card**: l'app usa la card della plancia, con la sua configurazione. Se la cambi in Home Assistant, l'app si aggiorna da sola, senza reinstallarla. Gli utenti che non sono amministratori possono scegliere lo stile (moderno o vecchio giornale) solo sul proprio telefono.
- **Stesso aspetto e stesse funzioni**: vecchio giornale, riassunti, traduzioni e filtri, come nella plancia.

**Scarica l'APK:** [`android/dist/RSSPaper.apk`](https://raw.githubusercontent.com/LabirintoDigitale/RSS-homepaper/main/android/dist/RSSPaper.apk) (Android 7.0 o più recente). Istruzioni, menu e compilazione in [android/README.md](android/README.md).

## Cosa serve

La card mostra le notizie, ma a raccoglierle è un **server web con PHP** (il "news-aggregator"). Il server legge i feed, prepara i riassunti e le traduzioni e gestisce l'elenco delle fonti. Il codice è nella cartella [`server/`](server/).

Il server può stare:

- **su un'altra macchina** (Raspberry, NAS, PC, container con Apache o nginx);
- **dentro Home Assistant**, con un add-on che fa da server web con PHP (per esempio *Apache2*). Così non serve un'altra macchina, e l'aggiornamento delle notizie lo fa un'automazione invece di cron.

Le istruzioni passo per passo per tutti e due i casi sono in **[server/README.md](server/README.md)**.

In Home Assistant serve un sensore `command_line` che legge le notizie dal server. Le notizie stanno nell'attributo `articles` e il nome predefinito del sensore è `sensor.news_aggregator`. L'esempio è in [server/README.md](server/README.md#sensore-in-home-assistant). Se il sensore manca o è vuoto, la card mostra un riquadro che spiega cosa non va.

## Installazione con HACS

1. In Home Assistant apri **HACS** → ⋮ in alto a destra → **Repository personalizzati**.
2. Incolla `https://github.com/LabirintoDigitale/RSS-homepaper`, scegli il tipo **Dashboard** (o **Plancia**) e premi **Aggiungi**.
3. Cerca **RSS Paper** in HACS, aprila e premi **Scarica**.
4. Ricarica la pagina con **Ctrl+F5**. Sull'app del telefono, svuota la cache dalle impostazioni dell'app.

HACS registra da solo la risorsa `/hacsfiles/RSS-homepaper/rss-news-paper.js`. Se la card dice "Custom element doesn't exist", controlla in **Impostazioni → Plance → ⋮ → Risorse** che ci sia, come **Modulo JavaScript**.

### Aggiornare

In HACS apri **RSS Paper** → **Aggiorna** (o ⋮ → **Aggiorna informazioni** se l'aggiornamento non compare ancora), poi **Ctrl+F5**. La versione caricata è scritta in piccolo in alto a destra nella card.

### Installazione manuale

Copia `rss-news-paper.js` in `config/www/` e aggiungi la risorsa `/local/rss-news-paper.js` come **Modulo JavaScript** in **Impostazioni → Plance → ⋮ → Risorse**.

## Il token (obbligatorio)

Il server e Home Assistant si riconoscono con un **token**, cioè una password condivisa. Lo crei tu una volta e poi lo scrivi, **identico**, in tre posti:

1. **Sul server PHP**, in `news-aggregator/settings.php`, al posto di `CAMBIA_QUESTO_TOKEN`:
   ```php
   'api_token'    => 'il-tuo-token',
   ```
2. **Nel sensore di Home Assistant**, in `configuration.yaml`, dentro l'indirizzo di `feed.php` (`...feed.php?token=il-tuo-token`). Vedi [server/README.md](server/README.md#sensore-in-home-assistant).
3. **Nella card**, nel campo **Token amministrazione fonti** delle impostazioni (ingranaggio ⚙️), cioè l'opzione `feed_admin_token`.

Per creare un token usa una stringa lunga e casuale, non una data o un numero corto. Per esempio, sul server:

```bash
openssl rand -hex 24
```

Se i tre token non coincidono, il sensore non riceve notizie (il server risponde `forbidden`) e la card non riesce a caricare fonti, traduttore e riassunti (`unauthorized`). Se cambi il token, aggiornalo in tutti e tre i posti.

## Aggiungere la card

In una plancia: **Modifica** → **Aggiungi scheda** → cerca **RSS News Card**. Oppure in YAML:

```yaml
type: custom:rss-news-card
title: Giornali
entity: sensor.news_aggregator
feed_admin_url: http://192.168.1.249/news-aggregator/
feed_admin_token: il-tuo-token
```

## Impostazioni

Gli amministratori vedono un **ingranaggio ⚙️** in alto a destra nella card. Lo premi e si apre lo stesso editor della modifica plancia: cambi quello che ti serve e premi **Salva**. La plancia viene salvata e la card si aggiorna subito, senza entrare in modalità modifica.

![Le impostazioni aperte dall'ingranaggio](assets/screenshot-impostazioni.png)

Dall'editor puoi anche gestire le fonti RSS sul server, importare fonti da un file OPML o da una pagina web, e scegliere l'ordine dei traduttori.

L'ingranaggio funziona con le plance modificabili dall'interfaccia. Con una plancia in YAML le modifiche vanno fatte nel file della plancia.

### Opzioni

| Opzione | Predefinito | Cosa fa |
|---|---|---|
| `title` | — | Titolo in alto nella card |
| `entity` | `sensor.news_aggregator` | Sensore con l'attributo `articles` |
| `card_height` | `400` | Altezza della lista in px |
| `auto_height` | `false` | Riempie lo spazio fino al fondo della pagina (ignora `card_height`) |
| `full_width` | `true` | La card usa tutta la larghezza della pagina |
| `max_width` | `0` | Larghezza massima in px (`0` = nessun limite) |
| `column_min_width` | `380` | Larghezza minima di una colonna di notizie in px |
| `show_description` | `true` | Mostra la descrizione |
| `show_source` | `true` | Mostra la fonte |
| `show_date` | `true` | Mostra la data |
| `show_original` | `true` | Sotto titolo e descrizione tradotti mostra il testo originale |
| `summary_popup` | `true` | Al tocco apre il riassunto invece dell'articolo |
| `summary_location` | `true` | Nel riassunto mostra il luogo di cui parla la notizia |
| `summary_stats` | `true` | Nel riassunto mostra le fasi e i tempi |
| `title_font_size` | `15` | Dimensione titolo notizia (px) |
| `desc_font_size` | `14` | Dimensione descrizione (px) |
| `card_title_color` | — | Colore del titolo della card |
| `article_title_color` | — | Colore dei titoli delle notizie |
| `desc_color` | — | Colore delle descrizioni |
| `feed_admin_url` | `http://192.168.1.249/news-aggregator/` | Cartella del server news-aggregator (senza nome file) |
| `feed_admin_token` | — | Token per gestire fonti e traduzione sul server |
| `layout_debug` | `false` | Scrive nella card i dati sulla larghezza, per capire problemi di layout |
| `style` | `modern` | Aspetto: `modern` (la lista di sempre) o `oldpaper` (vecchio giornale) |
| `oldpaper_masthead` | — | Nome del giornale in testata. Vuoto = titolo della card |
| `oldpaper_font` | `classico` | Caratteri: `classico`, `fell` (stampa antica) o `macchina` (macchina da scrivere) |
| `oldpaper_tone` | `seppia` | Carta: `seppia` (ingiallita) o `bn` (bianca) |
| `oldpaper_photos` | `seppia` | Foto: `seppia`, `bn` (bianco e nero) o `no` (nascoste) |

### Vecchio giornale

![La card in modalità vecchio giornale](assets/screenshot-oldpaper.jpg)

Con `style: oldpaper` la card diventa una pagina di giornale d'epoca: testata con data e numero di notizie, la prima notizia in apertura e le altre in colonne, ognuna nel suo riquadro con un titolo in stile diverso. Le foto passano in seppia o in bianco e nero, con la retinatura a puntini della stampa. Toccando una notizia il riassunto si apre come una pagina interna dello stesso giornale. Filtri, pressione lunga per bloccare un sito e traduzioni funzionano come sempre.

Si imposta anche dall'ingranaggio, alla voce **Aspetto**:

```yaml
type: custom:rss-news-card
style: oldpaper
oldpaper_masthead: La Gazzetta di Casa
oldpaper_font: classico
oldpaper_tone: seppia
oldpaper_photos: seppia
```

I caratteri arrivano da Google Fonts. Se il dispositivo non è collegato a internet, la card usa i caratteri serif del sistema.
