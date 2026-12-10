/**
 * RSS News Card for Home Assistant
 * v1.6.0 - HACS-compatible, auto language detection, visual editor,
 *           configurable colors/fonts, visited article tracking, topic labels
 */

// Bump this on every change you send me / every time you copy a new file to
// the server. Shown at the top of the card so you can verify at a glance
// which build is actually loaded, without opening dev tools.
const CARD_VERSION = 'v1.35.0 · build 2026-12-10-01';

// ─── Defaults per il tuo setup (RSS server) ────────────────────────────────
// Se l'utente non imposta questi valori nella card, vengono usati questi.
const DEFAULT_ENTITY = 'sensor.news_aggregator';
const DEFAULT_FEED_ADMIN_BASE_URL = 'http://192.168.1.249/news-aggregator/';
// Ogni quanto la card ricontrolla i colori delle fonti sul server admin.
// Basso abbastanza da riflettere in fretta una modifica fatta nell'editor,
// alto abbastanza da non intasare il server a ogni aggiornamento sensore.
const SOURCE_COLORS_REFRESH_MS = 60 * 1000;
// Nome del file PHP di amministrazione fonti: resta interno al JS,
// l'utente inserisce solo il percorso/cartella del server, non il file.
const FEED_ADMIN_FILENAME = 'sources_admin.php';
// Endpoint dedicato ai pattern bloccati (long-press su una notizia -> popup
// "Blocca le notizie da questo percorso"). Sta nella stessa cartella
// dell'endpoint fonti, quindi riusa lo stesso feed_admin_url/token della card.
const BLOCK_PATHS_FILENAME = 'block_paths.php';
// Endpoint del popup "riassunto" (click su una notizia): scarica l'articolo
// lato server, ne estrae le frasi principali e le traduce se serve.
const SUMMARIZE_FILENAME = 'summarize.php';
// Pagina di scelta per importare fonti da un file OPML (sta accanto a
// sources_admin.php): l'editor la apre passando token e indirizzo OPML.
const OPML_IMPORT_PAGE = 'opml_import.html';
// Impostazioni di "dove tradurre" (stessa cartella di sources_admin.php).
const TRANSLATE_ADMIN_FILENAME = 'translate_admin.php';
// Oltre questo tempo dall'ultima volta che si è scrollato, la posizione
// salvata non viene più ripristinata e la lista riparte dall'inizio: le
// notizie sono molte e dopo qualche ora non ha senso tornare dove si era.
// Vale solo per lo scroll: fonte e argomento scelti restano ricordati.
const SCROLL_MEMORY_MAX_AGE_MS = 2 * 60 * 60 * 1000;
// Quanto tenere premuto prima che scatti il long-press (ms). Sotto questa
// soglia il gesto viene trattato come un normale tap/click che apre l'articolo.
const LONG_PRESS_MS = 550;
// Se il dito/puntatore si sposta più di questi px durante la pressione, è
// uno scroll e non un long-press: annulliamo il timer.
const LONG_PRESS_MOVE_TOLERANCE = 10;

// ─── Modalità "oldpaper" (vecchio giornale) ──────────────────────────────────
// Caratteri da Google Fonts: caricati nel documento solo se una card usa la
// modalità oldpaper. Senza rete restano i serif di sistema (fallback nei font).
const OLDPAPER_FONTS_URL = 'https://fonts.googleapis.com/css2?family=UnifrakturMaguntia&family=Abril+Fatface&family=Playfair+Display+SC:wght@700;900&family=Old+Standard+TT:ital,wght@0,400;0,700;1,400&family=IM+Fell+English:ital@0;1&family=IM+Fell+English+SC&family=Special+Elite&display=swap';
const OLDPAPER_FONTS = ['classico', 'fell', 'macchina'];
const OLDPAPER_TONES = ['seppia', 'bn'];
const OLDPAPER_PHOTOS = ['seppia', 'bn', 'no'];
// Colori e caratteri della carta: valgono sia nella card sia nel popup del
// riassunto (che sta fuori dalla card, in document.body).
const OLDPAPER_VARS_CSS = `
  .rss-op{--op-paper:#e6d8b8;--op-edge:#bf9f68;--op-ink:#24190d;--op-ink2:#43311d;--op-mute:#745c3c;
    --op-mast:"UnifrakturMaguntia","Old English Text MT",Georgia,serif;
    --op-head:"Playfair Display SC","Bodoni 72",Didot,Georgia,serif;
    --op-fat:"Abril Fatface","Bodoni 72",Didot,Georgia,serif;
    --op-body:"Old Standard TT","Times New Roman",Georgia,serif;
    --op-noise:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .09 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");}
  .rss-op[data-op-tone="bn"]{--op-paper:#ecebe6;--op-edge:#cfcdc4;--op-ink:#141414;--op-ink2:#3b3b3b;--op-mute:#6a6a66;}
  .rss-op[data-op-font="fell"]{--op-head:"IM Fell English SC",Georgia,serif;--op-fat:"IM Fell English",Georgia,serif;--op-body:"IM Fell English",Georgia,serif;}
  .rss-op[data-op-font="macchina"]{--op-mast:"Special Elite","Courier New",monospace;--op-head:"Special Elite","Courier New",monospace;--op-fat:"Special Elite","Courier New",monospace;--op-body:"Special Elite","Courier New",monospace;}
  .rss-op-photo{position:relative;border:1px solid var(--op-ink);overflow:hidden;line-height:0;}
  .rss-op-photo img{width:100%;height:auto;display:block;}
  .rss-op[data-op-photos="seppia"] .rss-op-photo img{filter:grayscale(1) sepia(.9) saturate(1.15) contrast(1.25) brightness(.97);}
  .rss-op[data-op-photos="bn"] .rss-op-photo img{filter:grayscale(1) contrast(1.35) brightness(1.03);}
  .rss-op-photo::after{content:"";position:absolute;inset:0;background-image:radial-gradient(circle,rgba(0,0,0,.55) 30%,transparent 32%);background-size:3.2px 3.2px;mix-blend-mode:multiply;opacity:.55;pointer-events:none;}
  .rss-op[data-op-photos="seppia"] .rss-op-photo::after{background-image:radial-gradient(circle,rgba(60,35,10,.6) 30%,transparent 32%);}
`;

// ─── Localizations ────────────────────────────────────────────────────────────
const RSS_LOCALES = {
  en: {
    no_articles: 'No articles to display.',
    filter_all: 'All sources',
    filter_all_topics: 'All topics',
    op: { masthead: 'The Gazette', edition: 'RSS Paper edition', news: 'news', read: 'Read', summary: 'The summary' },
    settings: {
      open: 'Settings', title: 'Card settings', save: 'Save', cancel: 'Cancel', saving: 'Saving…',
      err_load: 'Could not read the dashboard', err_save: 'Could not save the dashboard',
      err_notfound: 'This card was not found in the dashboard (dashboard in YAML mode or automatic?). Use the dashboard editor.',
    },
    summary: {
      loading: 'Reading the article…', open: 'Open article', close: 'Close',
      from_feed: "Text taken from the site's feed: the page itself could not be downloaded ({reason}).", full_unavailable: 'Full article not available', full_open: 'Full article', full_back: 'Summary', open_original: 'Open original article', full_loading: 'Preparing the full article…', full_orig_btn: 'Original text', full_tr_btn: 'Translated text', full_untranslated: '{n} paragraphs were not translated in time: open the article again to finish.', full_hint: 'Tap the summary to read the full article.', full_retry: 'Try again', full_edition: 'Full article',
      stats: 'Statistics', st_fetch: 'Downloading the page', st_extract: 'Extracting the text', st_summarize: 'Building the summary', st_place: 'Finding the place', st_translate: 'Translating',
      with_ollama: 'with Ollama', with_google: 'with Google', then_google: 'then Google', then_ollama: 'then Ollama',
      with_libre: 'with the local translator', then_libre: 'then the translator',
      sentences_of: '{done}/{total} sentences', n_chars: '{n} characters', n_sentences: '{n} sentences', per_sentence: '{s} s per sentence', remaining: 'about {s} s left', limit: 'limit {s} s',
      read_write: 'reading {r} s · writing {w} s', tokens_s: '{n} tokens/s', load_model: 'model loading {s} s',
      from_cache: '{n} from cache', already_it: '{n} already Italian', failed: '{n} failed', timed_out: '{n} untranslated (time limit)',
      will_exceed: 'At this speed it will not finish in time: some sentences will stay in the original language.', already_italian: 'already in Italian', total: 'Total', from_cache_run: 'from cache', last_phase: 'It stopped at: {stage}.', avg_prefix: 'average',
      auto_note: 'Automatic summary: the key sentences of the article.',
      partial_note: 'Only the description declared by the site was available.',
      translated: 'Translated automatically', not_translated: 'Original text (translation unavailable)',
      unavailable: 'Summary not available', fallback_note: 'Showing the feed description instead.', reason: 'Reason', original: 'Original', retry_translation: 'Retry translation', err_interrupted: 'The server answers, but the request for this article was interrupted (timeout or server error)', err_unreachable: 'Server not reachable from this app (network, CORS or missing file)', err_mixed: 'Home Assistant is opened over HTTPS but the news server is HTTP: the browser blocks the request (mixed content)',
    },
    diag_title: '⚠️ Sensor diagnostics',
    diag_footer: 'Missing sensors must be created as <code>command_line</code> sensors in <b>configuration.yaml</b>.',
    problems: {
      missing_entity:        { icon: '⚠️', text: 'Missing entity ID in configuration.' },
      not_found:             { icon: '❌', text: 'Entity does not exist in Home Assistant.' },
      unavailable:           { icon: '🔌', text: 'Entity is unavailable or in unknown state.' },
      no_articles_attribute: { icon: '🗂️', text: 'Entity has no "articles" attribute.' },
      empty:                 { icon: '📭', text: 'Entity is reachable but contains no articles yet.' },
    },
    cmd_hint: 'A command_line sensor is required:<br><b>entity_id:</b> {entity}<br><b>json_attributes:</b> articles',
    ed: {
      card_title:        'Card title',
      card_title_color:  'Card title color',
      article_title_color: 'Article title color',
      desc_color:        'Description color',
      entity:            'Sensor entity',
      max_articles:      'Max articles',
      card_height:       'Card height (px)',
      auto_height:       'Auto height (fill screen down to bottom)',
      show_source:       'Show category',
      show_date:         'Show date',
      show_desc:         'Show description',
      show_original:     'Show original text',
      summary_popup:     'Summary popup on click',
      summary_location:  'Show the place in the summary title',
      summary_stats:     'Loading statistics in the summary',
      full_width:        'Use all the available width (when this is the only card on the page)',
      max_width:         'Maximum card width in px (0 = no limit)',
      col_min_width:     'Minimum width of a news column in px (more space = more columns)',
      layout_debug:      'Show layout diagnostics (what the card detected about its width)',
      layout_hint:       'In Home Assistant\'s Masonry view a card sits in a 500 px column: if it is the only card on the page it comes out of the column and uses the space. In Panel or Sections views it already uses the whole width.',
      op_style:            'Look',
      op_modern:           'Modern',
      op_oldpaper:         'Old newspaper (oldpaper)',
      op_masthead:         'Newspaper name (empty = card title)',
      op_font:             'Typefaces',
      op_font_classico:    'Classic',
      op_font_fell:        'Old print',
      op_font_macchina:    'Typewriter',
      op_tone:             'Paper',
      op_tone_seppia:      'Yellowed (sepia)',
      op_tone_bn:          'White (black and white)',
      op_photos:           'Photos',
      op_photos_seppia:    'Sepia',
      op_photos_bn:        'Black and white',
      op_photos_no:        'Hidden',
      title_size:        'Article title font size (px)',
      desc_size:         'Description font size (px)',
      color_hint:        'Leave empty for theme default',
      feed_admin_url:    'RSS server path (folder only, no filename)',
      feed_admin_token:  'Feed admin token',
      feed_sources:      'RSS feed sources (server)',
      feed_add:          '+ Add feed',
      feed_color:        'Source color (used for the category badge)',
      opml_url:          'Import sources from an OPML file or a web page (address)',
      opml_open:         'Open selection page',
      opml_hint:         'Opens a page where you choose which feeds to add, with a preview of their articles.',
      opml_need_token:   'Enter the feed admin token first.',
      tr_provider:       'Where to translate the news',
      tr_google:         'Google Translate (online, with limits)',
      tr_ollama:         'Ollama (local AI, no limits)',
      tr_host:           'Ollama server IP or name',
      tr_port:           'Port',
      tr_model:          'Model',
      tr_check:          'Check and load models',
      tr_test:           'Try a translation',
      tr_save:           'Save on the server',
      tr_hint:           'The news server does the translating, not the phone: this address must be reachable from it (same network) and Ollama must listen on all interfaces (OLLAMA_HOST=0.0.0.0).',
      tr_need_token:     'Enter the feed admin token first.',
      tr_loading:        'Reading the settings…',
      tr_checking:       'Checking Ollama…',
      tr_models_ok:      '{n} models found · Ollama {v}',
      tr_models_none:    'Ollama answers but has no models: install one, e.g. "ollama pull gemma3:4b".',
      tr_testing:        'Translating…',
      tr_test_ok:        'Translated in {s} s: {text}',
      tr_saved:          'Saved on the server.',
      tr_err:            'Error: {msg}',
      tr_pick_model:     'Pick a model first.',
      tr_g_pause:        'Google paused until {time} (last error {code}).',
      tr_g_ok:           'Google: no pause ({n}/{max} requests this hour).',
      tr_o_last:         'Ollama: last translation {time} ({s} s, {model}).',
      tr_o_err:          'Ollama: last error at {time}: {msg}',
      tr_cache:          '{n} translations remembered.',
      tr_net:            'No answer from {file}: usually the file is not on the server yet (copy it next to sources_admin.php), or PHP hit an error. Try opening this address in the browser: {url}',
      tr_net_mixed:      'Home Assistant is open over HTTPS but the news server is HTTP: the browser blocks the request (mixed content).',
      tr_testing_s:      'Translating… {s} s',
      tr_stats:          ' (model loading {load} s, {tps} tokens/s)',
      tr_libre:          'Local translator (POST /translate, e.g. LibreTranslate)',
      tr_lhost:          'Translator server IP or name',
      tr_lpath:          'Path of the translation endpoint',
      tr_lsource:        'Source language (auto = the service detects it; or a code like "en")',
      tr_lcheck:         'Check connection',
      tr_order_hint:     'Pick the order: the first service is tried first; if it does not answer (or is exhausted) the next one takes over.',
      tr_first:          'First choice',
      tr_second:         'If it does not answer, then',
      tr_third:          'Then, if needed',
      tr_none:           '— nothing —',
      tr_checking_l:     'Checking the translator…',
      tr_lhint:          'The service must answer POST to this path with {"q": text, "source": "en", "target": "it"} and return {"translatedText": …}. No API key: the settings are saved in a folder that may be visible from the web.',
      tr_l_ok:           'Connected: {n} languages; to Italian from: {from}.',
      tr_l_noit:         'Connected, but the service does not offer Italian.',
      tr_l_nolist:       'The service has no language list (that can be normal): try a translation.',
      tr_l_test_ok:      'Translated in {s} s: {text}',
      tr_l_detected:     ' (detected language: {lang})',
      tr_l_last:         'Translator: last translation {time} ({s} s).',
      tr_l_err:          'Translator: last error at {time}: {msg}',
      tr_l_need_host:    'Enter the translator server IP first.',
      tr_threads:        'CPU threads (0 = automatic)',
      tr_threads_hint:   'If another add-on (e.g. Frigate) uses the CPU, try fewer threads than the free cores (2, 3…) and press "Try a translation": compare the tokens/s.',
      tr_stats2:         ' (model loading {load} s, reading the text {prompt} s, writing {tps} tokens/s)',
      tr_loaded_yes:     'The model is in memory but generates too slowly for this computer: try a smaller one (e.g. qwen2.5:1.5b).',
      tr_loaded_no:      'The model is not in memory yet: it is still loading (slow disk or too little RAM?). Try again in a minute.',
      tr_testing_hint:   'The first time the model has to load into memory: it can take more than a minute, then translations are much faster.',
      tr_timeout:        'No answer within {s} s: the model is too slow for this computer. Try a smaller model (e.g. qwen2.5:1.5b), or try again: it may already be in memory now.',
      feed_loading:      'Loading feeds…',
      feed_load_error:   'Could not load feeds',
      feed_set_url_first:'Set the admin endpoint URL to manage feeds.',
      feed_verify:         'Verify this feed URL',
      feed_verify_no_url:  'Enter a feed URL first.',
      feed_verify_ok:      'Found {n} items ({format} feed).',
      feed_verify_error:   'Verification failed',
    },
  },
  hu: {
    no_articles: 'Nincs megjeleníthető cikk.',
    filter_all: 'Összes forrás',
    filter_all_topics: 'Összes téma',
    op: { masthead: 'A Hírlap', edition: 'RSS Paper kiadás', news: 'hír', read: 'Olvasás', summary: 'Az összefoglaló' },
    summary: {
      loading: 'A cikk beolvasása…', open: 'Cikk megnyitása', close: 'Bezárás',
      from_feed: 'A szöveg az oldal hírcsatornájából származik: magát az oldalt nem lehetett letölteni ({reason}).', full_unavailable: 'A teljes cikk nem érhető el', full_open: 'Teljes cikk', full_back: 'Összefoglaló', open_original: 'Eredeti cikk megnyitása', full_loading: 'A teljes cikk előkészítése…', full_orig_btn: 'Eredeti szöveg', full_tr_btn: 'Fordított szöveg', full_untranslated: '{n} bekezdés fordítása nem készült el időben: nyisd meg újra a cikket a befejezéshez.', full_hint: 'Koppints az összefoglalóra a teljes cikkhez.', full_retry: 'Újra', full_edition: 'Teljes cikk',
      stats: 'Statisztika', st_fetch: 'Az oldal letöltése', st_extract: 'A szöveg kinyerése', st_summarize: 'Az összefoglaló készítése', st_place: 'A hely keresése', st_translate: 'Fordítás olaszra',
      with_ollama: 'Ollamával', with_google: 'Google-lel', then_google: 'majd Google', then_ollama: 'majd Ollama',
      with_libre: 'a helyi fordítóval', then_libre: 'majd a fordító',
      sentences_of: '{done}/{total} mondat', n_chars: '{n} karakter', n_sentences: '{n} mondat', per_sentence: '{s} mp / mondat', remaining: 'még kb. {s} mp', limit: 'határ: {s} mp',
      read_write: 'olvasás {r} mp · írás {w} mp', tokens_s: '{n} token/mp', load_model: 'modell betöltése {s} mp',
      from_cache: '{n} gyorsítótárból', already_it: '{n} már olasz', failed: '{n} sikertelen', timed_out: '{n} fordítatlan (időkorlát)',
      will_exceed: 'Ilyen sebességgel nem készül el időben: néhány mondat eredeti nyelven marad.', already_italian: 'már olasz', total: 'Összesen', from_cache_run: 'gyorsítótárból', last_phase: 'Itt állt meg: {stage}.', avg_prefix: 'átlag',
      auto_note: 'Automatikus összefoglaló: a cikk fő mondatai.',
      partial_note: 'Csak az oldal által megadott leírás volt elérhető.',
      translated: 'Automatikusan lefordítva', not_translated: 'Eredeti szöveg (a fordítás nem érhető el)',
      unavailable: 'Az összefoglaló nem érhető el', fallback_note: 'A hírcsatorna leírását mutatom.', reason: 'Ok', original: 'Eredeti', retry_translation: 'Fordítás újrapróbálása', err_interrupted: 'A szerver válaszol, de a cikkre vonatkozó kérés megszakadt (időtúllépés vagy szerverhiba)', err_unreachable: 'A szerver nem érhető el ebből az alkalmazásból (hálózat, CORS vagy hiányzó fájl)', err_mixed: 'A Home Assistant HTTPS-en van megnyitva, a hírszerver viszont HTTP: a böngésző blokkolja a kérést (vegyes tartalom)',
    },
    diag_title: '⚠️ Szenzor diagnosztika',
    diag_footer: 'A hibás szenzorokat <code>command_line</code> szenzorokként kell létrehozni a <b>configuration.yaml</b>-ban.',
    problems: {
      missing_entity:        { icon: '⚠️', text: 'Hiányzó entitás azonosító a konfigurációban.' },
      not_found:             { icon: '❌', text: 'Az entitás nem létezik a Home Assistantban.' },
      unavailable:           { icon: '🔌', text: 'Az entitás elérhetetlen vagy ismeretlen állapotban van.' },
      no_articles_attribute: { icon: '🗂️', text: 'Az entitásnak nincs "articles" attribútuma.' },
      empty:                 { icon: '📭', text: 'Az entitás elérhető, de még nincs benne cikk.' },
    },
    cmd_hint: 'command_line szenzor szükséges:<br><b>entity_id:</b> {entity}<br><b>json_attributes:</b> articles',
    ed: {
      card_title:          'Kártya címe',
      card_title_color:    'Kártya cím színe',
      article_title_color: 'Cikkek cím színe',
      desc_color:          'Leírás színe',
      entity:              'Szenzor entitás',
      max_articles:        'Max cikkek száma',
      card_height:         'Kártya magassága (px)',
      auto_height:         'Automatikus magasság (kitölti a képernyőt)',
      show_source:         'Kategória látható',
      show_date:           'Dátum látható',
      show_desc:           'Leírás látható',
      show_original:       'Eredeti szöveg megjelenítése',
      summary_popup:       'Összefoglaló ablak kattintáskor',
      summary_location:    'Hely megjelenítése az összefoglaló címében',
      summary_stats:       'Betöltési statisztika az összefoglalóban',
      full_width:          'A teljes elérhető szélesség használata (ha ez az egyetlen kártya az oldalon)',
      max_width:           'A kártya legnagyobb szélessége px-ben (0 = nincs korlát)',
      col_min_width:       'Egy hírek oszlop minimális szélessége px-ben (több hely = több oszlop)',
      layout_debug:        'Elrendezési diagnosztika megjelenítése (mit észlelt a kártya a szélességéről)',
      layout_hint:         'A Home Assistant Masonry nézetében a kártya egy 500 px-es oszlopban áll: ha az oldal egyetlen kártyája, kilép az oszlopból és kihasználja a helyet. Panel vagy Szekciók nézetben már a teljes szélességet használja.',
      op_style:            'Megjelenés',
      op_modern:           'Modern',
      op_oldpaper:         'Régi újság (oldpaper)',
      op_masthead:         'Az újság neve (üres = a kártya címe)',
      op_font:             'Betűtípusok',
      op_font_classico:    'Klasszikus',
      op_font_fell:        'Régi nyomat',
      op_font_macchina:    'Írógép',
      op_tone:             'Papír',
      op_tone_seppia:      'Megsárgult (szépia)',
      op_tone_bn:          'Fehér (fekete-fehér)',
      op_photos:           'Fotók',
      op_photos_seppia:    'Szépia',
      op_photos_bn:        'Fekete-fehér',
      op_photos_no:        'Rejtve',
      title_size:          'Cím betűmérete (px)',
      desc_size:           'Leírás betűmérete (px)',
      color_hint:          'Üresen hagyva a téma alapszínét használja',
      feed_admin_url:      'RSS szerver útvonal (csak mappa, fájlnév nélkül)',
      feed_admin_token:    'Feed admin token',
      feed_sources:        'RSS források (szerver)',
      feed_add:            '+ Forrás hozzáadása',
      feed_color:          'Forrás színe (a kategória jelöléséhez)',
      opml_url:            'Források importálása OPML fájlból vagy weboldalról (cím)',
      opml_open:           'Kiválasztó oldal megnyitása',
      opml_hint:           'Megnyit egy oldalt, ahol kiválaszthatod a hozzáadandó csatornákat, cikkelőnézettel.',
      opml_need_token:     'Először add meg a források adminisztrációs tokenjét.',
      tr_provider:         'Hol fordítsa a híreket',
      tr_google:           'Google Fordító (online, korlátokkal)',
      tr_ollama:           'Ollama (helyi MI, korlátok nélkül)',
      tr_host:             'Az Ollama szerver IP-címe vagy neve',
      tr_port:             'Port',
      tr_model:            'Modell',
      tr_check:            'Ellenőrzés és modellek betöltése',
      tr_test:             'Fordítás kipróbálása',
      tr_save:             'Mentés a szerveren',
      tr_hint:             'A fordítást a hírszerver végzi, nem a telefon: a címnek onnan elérhetőnek kell lennie (azonos hálózat), és az Ollamának minden interfészen figyelnie kell (OLLAMA_HOST=0.0.0.0).',
      tr_need_token:       'Először add meg a források adminisztrációs tokenjét.',
      tr_loading:          'Beállítások olvasása…',
      tr_checking:         'Az Ollama ellenőrzése…',
      tr_models_ok:        '{n} modell található · Ollama {v}',
      tr_models_none:      'Az Ollama válaszol, de nincs modellje: telepíts egyet, pl. "ollama pull gemma3:4b".',
      tr_testing:          'Fordítás…',
      tr_test_ok:          'Lefordítva {s} mp alatt: {text}',
      tr_saved:            'Elmentve a szerveren.',
      tr_err:              'Hiba: {msg}',
      tr_pick_model:       'Előbb válassz modellt.',
      tr_g_pause:          'A Google szünetel eddig: {time} (utolsó hiba: {code}).',
      tr_g_ok:             'Google: nincs szünet ({n}/{max} kérés ebben az órában).',
      tr_o_last:           'Ollama: utolsó fordítás {time} ({s} mp, {model}).',
      tr_o_err:            'Ollama: utolsó hiba {time}: {msg}',
      tr_cache:            '{n} fordítás megjegyezve.',
      tr_net:              'Nincs válasz innen: {file}: általában a fájl még nincs a szerveren (másold a sources_admin.php mellé), vagy a PHP hibát jelzett. Próbáld megnyitni a böngészőben ezt a címet: {url}',
      tr_net_mixed:        'A Home Assistant HTTPS-en van megnyitva, a hírszerver viszont HTTP: a böngésző blokkolja a kérést (vegyes tartalom).',
      tr_testing_s:        'Fordítás… {s} mp',
      tr_stats:            ' (modell betöltése {load} mp, {tps} token/mp)',
      tr_libre:            'Helyi fordító (POST /translate, pl. LibreTranslate)',
      tr_lhost:            'A fordítószerver IP-címe vagy neve',
      tr_lpath:            'A fordítási végpont útvonala',
      tr_lsource:          'Forrásnyelv (auto = a szolgáltatás felismeri; vagy kód, pl. "en")',
      tr_lcheck:           'Kapcsolat ellenőrzése',
      tr_order_hint:       'Válaszd ki a sorrendet: az első szolgáltatást próbálja először; ha nem válaszol (vagy kimerült), a következő veszi át.',
      tr_first:            'Első választás',
      tr_second:           'Ha nem válaszol, akkor',
      tr_third:            'Utána, ha kell',
      tr_none:             '— semmi —',
      tr_checking_l:       'A fordító ellenőrzése…',
      tr_lhint:            'A szolgáltatásnak a POST kérésre {"q": szöveg, "source": "en", "target": "it"} formában kell válaszolnia, és {"translatedText": …} választ adnia. API-kulcs nincs: a beállítások a weben látható mappában tárolódnak.',
      tr_l_ok:             'Kapcsolódva: {n} nyelv; olaszra ezekből: {from}.',
      tr_l_noit:           'Kapcsolódva, de a szolgáltatás nem kínál olaszt.',
      tr_l_nolist:         'A szolgáltatásnak nincs nyelvlistája (ez normális lehet): próbálj ki egy fordítást.',
      tr_l_test_ok:        'Lefordítva {s} mp alatt: {text}',
      tr_l_detected:       ' (felismert nyelv: {lang})',
      tr_l_last:           'Fordító: utolsó fordítás {time} ({s} mp).',
      tr_l_err:            'Fordító: utolsó hiba {time}: {msg}',
      tr_l_need_host:      'Előbb add meg a fordítószerver IP-címét.',
      tr_threads:          'CPU-szálak (0 = automatikus)',
      tr_threads_hint:     'Ha másik kiegészítő (pl. Frigate) is használja a CPU-t, próbálj a szabad magoknál kevesebb szálat (2, 3…), majd nyomd meg a „Fordítás kipróbálása” gombot: hasonlítsd össze a token/mp értéket.',
      tr_stats2:           ' (modell betöltése {load} mp, szöveg beolvasása {prompt} mp, írás {tps} token/mp)',
      tr_loaded_yes:       'A modell a memóriában van, de túl lassan generál ehhez a géphez: próbálj kisebbet (pl. qwen2.5:1.5b).',
      tr_loaded_no:        'A modell még nincs a memóriában: még töltődik (lassú lemez vagy kevés RAM?). Próbáld újra egy perc múlva.',
      tr_testing_hint:     'Első használatkor a modellnek be kell töltődnie a memóriába: ez egy percnél is tovább tarthat, utána a fordítás sokkal gyorsabb.',
      tr_timeout:          'Nincs válasz {s} mp alatt: a modell túl lassú ehhez a géphez. Próbálj kisebb modellt (pl. qwen2.5:1.5b), vagy próbáld újra: lehet, hogy már a memóriában van.',
      feed_loading:        'Források betöltése…',
      feed_load_error:     'Nem sikerült betölteni a forrásokat',
      feed_set_url_first:  'Add meg a végpont URL-jét a források kezeléséhez.',
      feed_verify:         'Feed URL ellenőrzése',
      feed_verify_no_url:  'Először add meg a feed URL-jét.',
      feed_verify_ok:      '{n} elem található ({format} feed).',
      feed_verify_error:   'Az ellenőrzés sikertelen',
    },
  },
  de: {
    no_articles: 'Keine Artikel zum Anzeigen.',
    filter_all: 'Alle Quellen',
    filter_all_topics: 'Alle Themen',
    op: { masthead: 'Die Zeitung', edition: 'RSS-Paper-Ausgabe', news: 'Meldungen', read: 'Lesen', summary: 'Die Zusammenfassung' },
    summary: {
      loading: 'Artikel wird gelesen…', open: 'Artikel öffnen', close: 'Schließen',
      from_feed: 'Text aus dem Feed der Seite: die Seite selbst ließ sich nicht laden ({reason}).', full_unavailable: 'Ganzer Artikel nicht verfügbar', full_open: 'Ganzer Artikel', full_back: 'Zusammenfassung', open_original: 'Originalartikel öffnen', full_loading: 'Der ganze Artikel wird vorbereitet…', full_orig_btn: 'Originaltext', full_tr_btn: 'Übersetzung', full_untranslated: '{n} Absätze wurden nicht rechtzeitig übersetzt: Artikel erneut öffnen, um fortzufahren.', full_hint: 'Tippe auf die Zusammenfassung, um den ganzen Artikel zu lesen.', full_retry: 'Erneut versuchen', full_edition: 'Ganzer Artikel',
      stats: 'Statistik', st_fetch: 'Seite wird geladen', st_extract: 'Text wird extrahiert', st_summarize: 'Zusammenfassung wird erstellt', st_place: 'Ort wird gesucht', st_translate: 'Übersetzung ins Italienische',
      with_ollama: 'mit Ollama', with_google: 'mit Google', then_google: 'dann Google', then_ollama: 'dann Ollama',
      with_libre: 'mit dem lokalen Übersetzer', then_libre: 'dann der Übersetzer',
      sentences_of: '{done}/{total} Sätze', n_chars: '{n} Zeichen', n_sentences: '{n} Sätze', per_sentence: '{s} s pro Satz', remaining: 'noch ca. {s} s', limit: 'Limit {s} s',
      read_write: 'Lesen {r} s · Schreiben {w} s', tokens_s: '{n} Token/s', load_model: 'Modell laden {s} s',
      from_cache: '{n} aus dem Cache', already_it: '{n} bereits Italienisch', failed: '{n} fehlgeschlagen', timed_out: '{n} unübersetzt (Zeitlimit)',
      will_exceed: 'Bei dieser Geschwindigkeit wird es nicht rechtzeitig fertig: einige Sätze bleiben im Original.', already_italian: 'bereits Italienisch', total: 'Gesamt', from_cache_run: 'aus dem Cache', last_phase: 'Gestoppt bei: {stage}.', avg_prefix: 'Durchschnitt',
      auto_note: 'Automatische Zusammenfassung: die wichtigsten Sätze des Artikels.',
      partial_note: 'Nur die von der Seite angegebene Beschreibung war verfügbar.',
      translated: 'Automatisch übersetzt', not_translated: 'Originaltext (Übersetzung nicht verfügbar)',
      unavailable: 'Zusammenfassung nicht verfügbar', fallback_note: 'Stattdessen wird die Feed-Beschreibung angezeigt.', reason: 'Grund', original: 'Original', retry_translation: 'Übersetzung erneut versuchen', err_interrupted: 'Der Server antwortet, aber die Anfrage für diesen Artikel wurde unterbrochen (Timeout oder Serverfehler)', err_unreachable: 'Server von dieser App aus nicht erreichbar (Netzwerk, CORS oder fehlende Datei)', err_mixed: 'Home Assistant ist über HTTPS geöffnet, der News-Server aber nur über HTTP: der Browser blockiert die Anfrage (Mixed Content)',
    },
    diag_title: '⚠️ Sensor-Diagnose',
    diag_footer: 'Fehlende Sensoren müssen als <code>command_line</code>-Sensoren in <b>configuration.yaml</b> erstellt werden.',
    problems: {
      missing_entity:        { icon: '⚠️', text: 'Fehlende Entitäts-ID in der Konfiguration.' },
      not_found:             { icon: '❌', text: 'Entität existiert nicht in Home Assistant.' },
      unavailable:           { icon: '🔌', text: 'Entität ist nicht verfügbar oder in unbekanntem Zustand.' },
      no_articles_attribute: { icon: '🗂️', text: 'Entität hat kein "articles"-Attribut.' },
      empty:                 { icon: '📭', text: 'Entität ist erreichbar, enthält aber noch keine Artikel.' },
    },
    cmd_hint: 'Ein command_line-Sensor ist erforderlich:<br><b>entity_id:</b> {entity}<br><b>json_attributes:</b> articles',
    ed: {
      card_title:          'Kartentitel',
      card_title_color:    'Farbe Kartentitel',
      article_title_color: 'Farbe Artikeltitel',
      desc_color:          'Farbe Beschreibung',
      entity:              'Sensor-Entität',
      max_articles:        'Max. Artikel',
      card_height:         'Kartenhöhe (px)',
      auto_height:         'Automatische Höhe (füllt den Bildschirm bis unten)',
      show_source:         'Kategorie anzeigen',
      show_date:           'Datum anzeigen',
      show_desc:           'Beschreibung anzeigen',
      show_original:       'Originaltext anzeigen',
      summary_popup:       'Zusammenfassung beim Klick',
      summary_location:    'Ort im Titel der Zusammenfassung anzeigen',
      summary_stats:       'Ladestatistik in der Zusammenfassung',
      full_width:          'Gesamte verfügbare Breite nutzen (wenn dies die einzige Karte auf der Seite ist)',
      max_width:           'Maximale Kartenbreite in px (0 = keine Begrenzung)',
      col_min_width:       'Mindestbreite einer Nachrichtenspalte in px (mehr Platz = mehr Spalten)',
      layout_debug:        'Layout-Diagnose anzeigen (was die Karte über ihre Breite erkannt hat)',
      layout_hint:         'In der Masonry-Ansicht von Home Assistant steht eine Karte in einer 500-px-Spalte: Ist sie die einzige Karte der Seite, verlässt sie die Spalte und nutzt den Platz. In der Panel- oder Bereichsansicht nutzt sie schon die ganze Breite.',
      op_style:            'Aussehen',
      op_modern:           'Modern',
      op_oldpaper:         'Alte Zeitung (oldpaper)',
      op_masthead:         'Name der Zeitung (leer = Kartentitel)',
      op_font:             'Schriften',
      op_font_classico:    'Klassisch',
      op_font_fell:        'Alter Druck',
      op_font_macchina:    'Schreibmaschine',
      op_tone:             'Papier',
      op_tone_seppia:      'Vergilbt (Sepia)',
      op_tone_bn:          'Weiß (schwarz-weiß)',
      op_photos:           'Fotos',
      op_photos_seppia:    'Sepia',
      op_photos_bn:        'Schwarz-weiß',
      op_photos_no:        'Ausgeblendet',
      title_size:          'Schriftgröße Artikeltitel (px)',
      desc_size:           'Schriftgröße Beschreibung (px)',
      color_hint:          'Leer lassen für Themenstandardfarbe',
      feed_admin_url:      'RSS-Server-Pfad (nur Ordner, ohne Dateiname)',
      feed_admin_token:    'Feed-Admin-Token',
      feed_sources:        'RSS-Quellen (Server)',
      feed_add:            '+ Quelle hinzufügen',
      feed_color:          'Quellfarbe (für das Kategorie-Label)',
      opml_url:            'Quellen aus einer OPML-Datei oder Webseite importieren (Adresse)',
      opml_open:           'Auswahlseite öffnen',
      opml_hint:           'Öffnet eine Seite, auf der du die hinzuzufügenden Feeds auswählst, mit Vorschau der Artikel.',
      opml_need_token:     'Gib zuerst das Feed-Admin-Token ein.',
      tr_provider:         'Wo die Nachrichten übersetzt werden',
      tr_google:           'Google Übersetzer (online, mit Limits)',
      tr_ollama:           'Ollama (lokale KI, ohne Limits)',
      tr_host:             'IP oder Name des Ollama-Servers',
      tr_port:             'Port',
      tr_model:            'Modell',
      tr_check:            'Prüfen und Modelle laden',
      tr_test:             'Übersetzung testen',
      tr_save:             'Auf dem Server speichern',
      tr_hint:             'Den Nachrichtenserver übersetzt, nicht das Handy: Die Adresse muss von dort erreichbar sein (gleiches Netz) und Ollama muss auf allen Schnittstellen lauschen (OLLAMA_HOST=0.0.0.0).',
      tr_need_token:       'Gib zuerst das Feed-Admin-Token ein.',
      tr_loading:          'Einstellungen werden gelesen…',
      tr_checking:         'Ollama wird geprüft…',
      tr_models_ok:        '{n} Modelle gefunden · Ollama {v}',
      tr_models_none:      'Ollama antwortet, hat aber keine Modelle: installiere eines, z. B. "ollama pull gemma3:4b".',
      tr_testing:          'Übersetze…',
      tr_test_ok:          'In {s} s übersetzt: {text}',
      tr_saved:            'Auf dem Server gespeichert.',
      tr_err:              'Fehler: {msg}',
      tr_pick_model:       'Wähle zuerst ein Modell.',
      tr_g_pause:          'Google pausiert bis {time} (letzter Fehler {code}).',
      tr_g_ok:             'Google: keine Pause ({n}/{max} Anfragen in dieser Stunde).',
      tr_o_last:           'Ollama: letzte Übersetzung {time} ({s} s, {model}).',
      tr_o_err:            'Ollama: letzter Fehler um {time}: {msg}',
      tr_cache:            '{n} Übersetzungen gespeichert.',
      tr_net:              'Keine Antwort von {file}: meist liegt die Datei noch nicht auf dem Server (neben sources_admin.php kopieren) oder PHP hatte einen Fehler. Öffne diese Adresse im Browser: {url}',
      tr_net_mixed:        'Home Assistant ist über HTTPS geöffnet, der News-Server aber nur über HTTP: Der Browser blockiert die Anfrage (Mixed Content).',
      tr_testing_s:        'Übersetze… {s} s',
      tr_stats:            ' (Modell laden {load} s, {tps} Token/s)',
      tr_libre:            'Lokaler Übersetzer (POST /translate, z. B. LibreTranslate)',
      tr_lhost:            'IP oder Name des Übersetzer-Servers',
      tr_lpath:            'Pfad des Übersetzungs-Endpunkts',
      tr_lsource:          'Ausgangssprache (auto = der Dienst erkennt sie; oder ein Code wie "en")',
      tr_lcheck:           'Verbindung prüfen',
      tr_order_hint:       'Reihenfolge wählen: Der erste Dienst wird zuerst versucht; antwortet er nicht (oder ist erschöpft), übernimmt der nächste.',
      tr_first:            'Erste Wahl',
      tr_second:           'Wenn er nicht antwortet, dann',
      tr_third:            'Danach, falls nötig',
      tr_none:             '— nichts —',
      tr_checking_l:       'Übersetzer wird geprüft…',
      tr_lhint:            'Der Dienst muss auf POST an diesen Pfad mit {"q": Text, "source": "en", "target": "it"} antworten und {"translatedText": …} liefern. Kein API-Schlüssel: Die Einstellungen liegen in einem Ordner, der im Web sichtbar sein kann.',
      tr_l_ok:             'Verbunden: {n} Sprachen; ins Italienische aus: {from}.',
      tr_l_noit:           'Verbunden, aber der Dienst bietet kein Italienisch.',
      tr_l_nolist:         'Der Dienst hat keine Sprachliste (kann normal sein): Übersetzung testen.',
      tr_l_test_ok:        'In {s} s übersetzt: {text}',
      tr_l_detected:       ' (erkannte Sprache: {lang})',
      tr_l_last:           'Übersetzer: letzte Übersetzung {time} ({s} s).',
      tr_l_err:            'Übersetzer: letzter Fehler um {time}: {msg}',
      tr_l_need_host:      'Zuerst die IP des Übersetzer-Servers eingeben.',
      tr_threads:          'CPU-Threads (0 = automatisch)',
      tr_threads_hint:     'Wenn ein anderes Add-on (z. B. Frigate) die CPU nutzt, probiere weniger Threads als freie Kerne (2, 3 …) und drücke „Übersetzung testen“: Vergleiche die Token/s.',
      tr_stats2:           ' (Modell laden {load} s, Text lesen {prompt} s, Schreiben {tps} Token/s)',
      tr_loaded_yes:       'Das Modell ist im Speicher, erzeugt aber zu langsam für diesen Rechner: Versuche ein kleineres (z. B. qwen2.5:1.5b).',
      tr_loaded_no:        'Das Modell ist noch nicht im Speicher: Es lädt noch (langsame Platte oder zu wenig RAM?). Versuche es in einer Minute erneut.',
      tr_testing_hint:     'Beim ersten Mal muss das Modell in den Speicher geladen werden: das kann über eine Minute dauern, danach geht es deutlich schneller.',
      tr_timeout:          'Keine Antwort innerhalb von {s} s: Das Modell ist für diesen Rechner zu langsam. Versuche ein kleineres Modell (z. B. qwen2.5:1.5b) oder probiere es erneut: Es könnte jetzt schon im Speicher sein.',
      feed_loading:        'Quellen werden geladen…',
      feed_load_error:     'Quellen konnten nicht geladen werden',
      feed_set_url_first:  'Admin-Endpunkt-URL festlegen, um Quellen zu verwalten.',
      feed_verify:         'Feed-URL prüfen',
      feed_verify_no_url:  'Bitte zuerst eine Feed-URL eingeben.',
      feed_verify_ok:      '{n} Einträge gefunden ({format}-Feed).',
      feed_verify_error:   'Prüfung fehlgeschlagen',
    },
  },
  it: {
    no_articles: 'Nessun articolo da mostrare.',
    filter_all: 'Tutte le fonti',
    filter_all_topics: 'Tutti gli argomenti',
    op: { masthead: 'La Gazzetta', edition: 'Edizione RSS Paper', news: 'notizie', read: 'Leggi', summary: 'Il riassunto' },
    settings: {
      open: 'Impostazioni', title: 'Impostazioni della card', save: 'Salva', cancel: 'Annulla', saving: 'Salvataggio…',
      err_load: 'Non riesco a leggere la plancia', err_save: 'Non riesco a salvare la plancia',
      err_notfound: 'Non trovo questa card nella plancia (plancia in modalità YAML o automatica?). Usa la modifica della plancia.',
    },
    summary: {
      loading: "Sto leggendo l'articolo…", open: 'Apri articolo', close: 'Chiudi',
      from_feed: 'Testo preso dal feed del sito: la pagina non si poteva scaricare ({reason}).', full_unavailable: 'Articolo intero non disponibile', full_open: 'Articolo intero', full_back: 'Riassunto', open_original: 'Apri articolo originale', full_loading: "Preparo l'articolo intero…", full_orig_btn: 'Testo originale', full_tr_btn: 'Testo tradotto', full_untranslated: "{n} paragrafi non sono stati tradotti in tempo: riapri l'articolo per completare.", full_hint: "Tocca il riassunto per leggere l'articolo intero.", full_retry: 'Riprova', full_edition: 'Articolo intero',
      stats: 'Statistiche', st_fetch: 'Scarico la pagina', st_extract: 'Estraggo il testo', st_summarize: 'Creo il riassunto', st_place: 'Cerco il luogo', st_translate: 'Traduco in italiano',
      with_ollama: 'con Ollama', with_google: 'con Google', then_google: 'poi Google', then_ollama: 'poi Ollama',
      with_libre: 'con il traduttore locale', then_libre: 'poi il traduttore',
      sentences_of: '{done}/{total} frasi', n_chars: '{n} caratteri', n_sentences: '{n} frasi', per_sentence: '{s} s a frase', remaining: 'ancora circa {s} s', limit: 'limite {s} s',
      read_write: 'lettura {r} s · scrittura {w} s', tokens_s: '{n} token/s', load_model: 'caricamento modello {s} s',
      from_cache: '{n} dalla cache', already_it: '{n} già in italiano', failed: '{n} non riuscite', timed_out: '{n} non tradotte (tempo massimo)',
      will_exceed: 'A questa velocità non si arriva in tempo: alcune frasi resteranno in lingua originale.', already_italian: 'già in italiano', total: 'Totale', from_cache_run: 'dalla cache', last_phase: 'Si è fermato a: {stage}.', avg_prefix: 'media',
      auto_note: "Riassunto automatico: le frasi principali dell'articolo.",
      partial_note: 'Disponibile solo la descrizione dichiarata dal sito.',
      translated: 'Tradotto automaticamente', not_translated: 'Testo originale (traduzione non disponibile)',
      unavailable: 'Riassunto non disponibile', fallback_note: 'Mostro la descrizione del feed.', reason: 'Motivo', original: 'Originale', retry_translation: 'Riprova la traduzione', err_interrupted: "Il server risponde, ma la richiesta per questo articolo è stata interrotta (timeout o errore sul server)", err_unreachable: 'Server non raggiungibile da questa app (rete, CORS o file mancante)', err_mixed: 'Home Assistant è aperto in HTTPS ma il server notizie è in HTTP: il browser blocca la richiesta (contenuto misto)',
    },
    diag_title: '⚠️ Diagnostica sensori',
    diag_footer: 'I sensori mancanti devono essere creati come sensori <code>command_line</code> in <b>configuration.yaml</b>.',
    problems: {
      missing_entity:        { icon: '⚠️', text: 'ID entità mancante nella configurazione.' },
      not_found:              { icon: '❌', text: 'L\'entità non esiste in Home Assistant.' },
      unavailable:            { icon: '🔌', text: 'Entità non disponibile o in stato sconosciuto.' },
      no_articles_attribute:  { icon: '🗂️', text: 'L\'entità non ha un attributo "articles".' },
      empty:                  { icon: '📭', text: 'L\'entità è raggiungibile ma non contiene ancora articoli.' },
    },
    cmd_hint: 'È necessario un sensore command_line:<br><b>entity_id:</b> {entity}<br><b>json_attributes:</b> articles',
    ed: {
      card_title:          'Titolo della card',
      card_title_color:    'Colore titolo card',
      article_title_color: 'Colore titolo articoli',
      desc_color:          'Colore descrizione',
      entity:               'Entità sensore',
      max_articles:         'Numero massimo di articoli',
      card_height:          'Altezza card (px)',
      auto_height:          'Altezza automatica (fino al fondo pagina)',
      show_source:          'Mostra categoria',
      show_date:            'Mostra data',
      show_desc:            'Mostra descrizione',
      show_original:        'Mostra testo originale',
      summary_popup:        'Popup riassunto al click',
      summary_location:     'Mostra il luogo nel titolo del riassunto',
      summary_stats:        'Statistiche del caricamento nel riassunto',
      full_width:           'Usa tutta la larghezza disponibile (se è l\'unica card della pagina)',
      max_width:            'Larghezza massima della card in px (0 = nessun limite)',
      col_min_width:        'Larghezza minima di una colonna di notizie in px (più spazio = più colonne)',
      layout_debug:         'Mostra la diagnostica del layout (cosa ha rilevato la card sulla sua larghezza)',
      layout_hint:          'Nella vista Masonry di Home Assistant la card sta in una colonna di 500 px: se è l\'unica della pagina esce dalla colonna e usa lo spazio. Nelle viste Pannello o Sezioni usa già tutta la larghezza.',
      op_style:            'Aspetto',
      op_modern:           'Moderno',
      op_oldpaper:         'Vecchio giornale (oldpaper)',
      op_masthead:         'Nome del giornale (vuoto = titolo della card)',
      op_font:             'Caratteri',
      op_font_classico:    'Classico',
      op_font_fell:        'Stampa antica',
      op_font_macchina:    'Macchina da scrivere',
      op_tone:             'Carta',
      op_tone_seppia:      'Ingiallita (seppia)',
      op_tone_bn:          'Bianca (bianco e nero)',
      op_photos:           'Foto',
      op_photos_seppia:    'Seppia',
      op_photos_bn:        'Bianco e nero',
      op_photos_no:        'Nascoste',
      title_size:           'Dimensione carattere titolo (px)',
      desc_size:            'Dimensione carattere descrizione (px)',
      color_hint:           'Lascia vuoto per il colore predefinito del tema',
      feed_admin_url:       'Percorso server fonti RSS (cartella, senza nome file)',
      feed_admin_token:     'Token amministrazione fonti',
      feed_sources:         'Fonti RSS (server)',
      feed_add:             '+ Aggiungi fonte RSS',
      feed_color:           "Colore della fonte (usato per l'etichetta categoria)",
      opml_url:             'Importa fonti da un file OPML o da una pagina web (indirizzo)',
      opml_open:            'Apri pagina di selezione',
      opml_hint:            'Si apre una pagina dove scegli quali feed aggiungere, con anteprima degli articoli.',
      opml_need_token:      'Inserisci prima il token amministrazione fonti.',
      tr_provider:          'Dove tradurre le notizie',
      tr_google:            'Google Traduttore (online, con limiti)',
      tr_ollama:            'Ollama (AI locale, senza limiti)',
      tr_host:              'IP o nome del server Ollama',
      tr_port:              'Porta',
      tr_model:             'Modello',
      tr_check:             'Verifica e carica modelli',
      tr_test:              'Prova una traduzione',
      tr_save:              'Salva sul server',
      tr_hint:              "La traduzione la fa il server delle notizie, non il telefono: l'indirizzo deve essere raggiungibile da lì (stessa rete) e Ollama deve ascoltare su tutte le interfacce (OLLAMA_HOST=0.0.0.0).",
      tr_need_token:        'Inserisci prima il token amministrazione fonti.',
      tr_loading:           'Leggo le impostazioni…',
      tr_checking:          'Controllo Ollama…',
      tr_models_ok:         '{n} modelli trovati · Ollama {v}',
      tr_models_none:       'Ollama risponde ma non ha modelli: installane uno, ad esempio con "ollama pull gemma3:4b".',
      tr_testing:           'Traduco…',
      tr_test_ok:           'Tradotto in {s} s: {text}',
      tr_saved:             'Salvato sul server.',
      tr_err:               'Errore: {msg}',
      tr_pick_model:        'Scegli prima un modello.',
      tr_g_pause:           'Google in pausa fino alle {time} (ultimo errore {code}).',
      tr_g_ok:              "Google: nessuna pausa ({n}/{max} richieste in quest'ora).",
      tr_o_last:            'Ollama: ultima traduzione {time} ({s} s, {model}).',
      tr_o_err:             'Ollama: ultimo errore alle {time}: {msg}',
      tr_cache:             '{n} traduzioni in memoria.',
      tr_net:               "Nessuna risposta da {file}: di solito il file non è ancora sul server (va copiato accanto a sources_admin.php) oppure PHP ha avuto un errore. Prova ad aprire questo indirizzo nel browser: {url}",
      tr_net_mixed:         'Home Assistant è aperto in HTTPS ma il server delle notizie è in HTTP: il browser blocca la richiesta (contenuto misto).',
      tr_testing_s:         'Traduco… {s} s',
      tr_stats:             ' (caricamento del modello {load} s, {tps} token/s)',
      tr_libre:             'Traduttore locale (POST /translate, es. LibreTranslate)',
      tr_lhost:             'IP o nome del server del traduttore',
      tr_lpath:             'Percorso dell\'indirizzo di traduzione',
      tr_lsource:           'Lingua di partenza (auto = la riconosce il servizio; oppure un codice come "en")',
      tr_lcheck:            'Verifica collegamento',
      tr_order_hint:        'Scegli l\'ordine: il primo servizio si prova per primo; se non risponde (o è esaurito) subentra il successivo.',
      tr_first:             'Prima scelta',
      tr_second:            'Se non risponde, poi',
      tr_third:             'Poi ancora, se serve',
      tr_none:              '— niente —',
      tr_checking_l:        'Controllo il traduttore…',
      tr_lhint:             'Il servizio deve rispondere a POST su questo percorso con {"q": testo, "source": "en", "target": "it"} e restituire {"translatedText": …}. Nessuna chiave API: le impostazioni stanno in una cartella che può essere visibile dal web.',
      tr_l_ok:              'Collegato: {n} lingue; verso l\'italiano da: {from}.',
      tr_l_noit:            'Collegato, ma il servizio non offre l\'italiano.',
      tr_l_nolist:          'Il servizio non ha l\'elenco delle lingue (può essere normale): prova una traduzione.',
      tr_l_test_ok:         'Tradotto in {s} s: {text}',
      tr_l_detected:        ' (lingua rilevata: {lang})',
      tr_l_last:            'Traduttore: ultima traduzione {time} ({s} s).',
      tr_l_err:             'Traduttore: ultimo errore alle {time}: {msg}',
      tr_l_need_host:       'Scrivi prima l\'IP del server del traduttore.',
      tr_threads:           'Thread CPU (0 = automatico)',
      tr_threads_hint:      'Se un altro add-on (ad esempio Frigate) usa la CPU, prova meno thread dei core liberi (2, 3…) e premi "Prova una traduzione": confronta i token/s.',
      tr_stats2:            ' (caricamento del modello {load} s, lettura del testo {prompt} s, scrittura {tps} token/s)',
      tr_loaded_yes:        'Il modello è in memoria ma genera troppo lentamente per questo computer: prova uno più piccolo (ad esempio qwen2.5:1.5b).',
      tr_loaded_no:         'Il modello non è ancora in memoria: sta ancora caricando (disco lento o poca RAM?). Riprova tra un minuto.',
      tr_testing_hint:      'La prima volta il modello deve caricarsi in memoria: può servire più di un minuto, poi le traduzioni sono molto più veloci.',
      tr_timeout:           'Nessuna risposta entro {s} s: il modello è troppo lento per questo computer. Prova un modello più piccolo (ad esempio qwen2.5:1.5b) oppure riprova: ora potrebbe essere già in memoria.',
      feed_loading:         'Caricamento fonti…',
      feed_load_error:      'Impossibile caricare le fonti',
      feed_set_url_first:   'Imposta l\'URL dell\'endpoint per gestire le fonti.',
      feed_verify:          'Verifica questo indirizzo RSS',
      feed_verify_no_url:   'Scrivi prima un indirizzo del feed.',
      feed_verify_ok:       'Trovate {n} notizie (feed {format}).',
      feed_verify_error:    'Verifica fallita',
    },
  },
};

// HA language code → locale string mapping
const HA_LANG_TO_DATE_LOCALE = {
  hu: 'hu-HU', en: 'en-US', de: 'de-DE', fr: 'fr-FR',
  es: 'es-ES', it: 'it-IT', pl: 'pl-PL', nl: 'nl-NL',
  pt: 'pt-PT', ru: 'ru-RU', cs: 'cs-CZ', sk: 'sk-SK',
  ro: 'ro-RO', sv: 'sv-SE', nb: 'nb-NO', da: 'da-DK',
  fi: 'fi-FI', tr: 'tr-TR', zh: 'zh-CN', ja: 'ja-JP',
  ko: 'ko-KR',
};

// JSON con le chiavi in ordine: serve a riconoscere la config di questa card
// dentro la config della plancia anche se le chiavi sono in ordine diverso.
function stableStringify(v) {
  if (Array.isArray(v)) return '[' + v.map(stableStringify).join(',') + ']';
  if (v && typeof v === 'object') {
    return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort()
      .map(k => JSON.stringify(k) + ':' + stableStringify(v[k])).join(',') + '}';
  }
  return JSON.stringify(v);
}

function getLocale(lang) {
  return RSS_LOCALES[lang] || RSS_LOCALES['en'];
}

function detectHaLanguage(hass) {
  try {
    return hass?.locale?.language || hass?.language || 'en';
  } catch { return 'en'; }
}

// ─── Card ─────────────────────────────────────────────────────────────────────
class RssNewsCard extends HTMLElement {
  constructor() {
    super();
    this._config = {};
    this._hass = null;
    this._articles = [];
    this._lastStateKey = '';
    this._initialized = false;
    this._selectedSource = 'all';
    this._selectedTopic = 'all';
    // Filtri e posizione di scroll sopravvivono a un ricaricamento completo
    // della pagina (es. Android che scarica l'app dalla memoria mentre è in
    // background e la ricarica al ritorno): vengono salvati in localStorage
    // e riletti una sola volta all'avvio di QUESTA istanza della card, per
    // non sovrascrivere in loop una scelta che l'utente sta facendo ora.
    this._filtersRestored = false;
    this._scrollRestored = false;
    this._scrollSaveTimer = null;
    // Popup riassunto: cache in memoria (url -> risposta) per non richiedere
    // due volte lo stesso articolo nella stessa sessione, richiesta in corso
    // (per poterla annullare alla chiusura) e popup aperto.
    this._summaryCache = new Map();
    this._summaryAbort = null;
    this._summaryOverlay = null;
    this._summaryKeyHandler = null;
    this._sourceColors = {};
    this._sourceColorsFetchedAt = 0;
    // Pattern bloccati (long-press -> "Blocca"): caricati dal server e
    // tenuti in memoria qui, così ogni volta che si ricostruisce la lista
    // (cambio fonte nel filtro, refresh periodico, ecc.) gli articoli
    // bloccati restano fuori invece di ricomparire dal dato grezzo del
    // sensore, che il server aggiorna solo al prossimo giro di
    // rebuild_cache.php.
    this._blockedPatterns = [];
    this._blockedPatternsFetchedAt = 0;
    // Statistiche per fonte (last_checked, items_found, items_downloaded)
    // lette da cache/source_stats.json — aggiornate con lo stesso throttle
    // dei colori fonte (SOURCE_COLORS_REFRESH_MS).
    this._sourceStats = {};
    this._sourceStatsFetchedAt = 0;
  }

  static getConfigElement() {
    return document.createElement('rss-news-card-editor');
  }

  static getStubConfig() {
    return {
      title: 'News',
      entity: DEFAULT_ENTITY,
      card_height: 400,
      auto_height: false,
      show_description: true,
      show_source: true,
      show_date: true,
      show_original: true,
      summary_popup: true,
      summary_location: true,
      summary_stats: true,
      full_width: true,
      max_width: 0,
      column_min_width: 380,
      layout_debug: false,
      style: 'modern',
      title_font_size: 15,
      desc_font_size: 14,
      card_title_color: '',
      article_title_color: '',
      desc_color: '',
    };
  }

  setConfig(config) {
    // Config così come sta nella plancia: serve all'ingranaggio per ritrovare
    // questa card nella config della plancia e salvarci sopra le modifiche.
    this._rawConfig = config;
    this._config = {
      title:            config.title || '',
      entity:           (config.entity && typeof config.entity === 'string') ? config.entity : DEFAULT_ENTITY,
      card_height:      config.card_height || 400,
      // Se true, ignora card_height e riempie automaticamente lo spazio
      // verticale disponibile fino al fondo pagina (leggermente meno, vedi
      // _applyAutoHeight). Default false per non cambiare il comportamento
      // di chi ha già configurato la card con un'altezza fissa.
      auto_height:      config.auto_height === true,
      show_description: config.show_description !== false,
      show_source:      config.show_source !== false,
      show_date:        config.show_date !== false,
      show_original:    config.show_original !== false,
      // Al click su una notizia apre un popup col riassunto (default) invece
      // di aprire subito la pagina. false = comportamento precedente.
      summary_popup:    config.summary_popup !== false,
      // Nel popup, dopo il titolo: il luogo di cui parla l'articolo, tra parentesi (es. "(Longarone, BL)"),
      // ricavato dal server (summarize.php) dal testo originale. false = non mostrarlo.
      summary_location: config.summary_location !== false,
      // Nel popup: mentre il riassunto si prepara, le fasi con i tempi (pagina, testo, traduzione con quante frasi sono fatte e a che
      // velocità) e, a fine lavoro, "Statistiche". false = solo il cerchio che gira, come prima.
      summary_stats:    config.summary_stats !== false,
      // Ogni quanti ms chiedere l'avanzamento (solo per prove; normalmente 600)
      summary_poll_ms:  Number(config.summary_poll_ms) > 0 ? Number(config.summary_poll_ms) : 600,
      // Larghezza. La vista "masonry" di Home Assistant mette ogni card in una colonna larga al massimo 500 px: con full_width
      // (default) una card che è l'unica della pagina esce dalla colonna e usa tutto lo spazio. max_width = tetto in px (0 = nessuno).
      // column_min_width = larghezza minima di una colonna di notizie: con più spazio le notizie si dispongono su più colonne.
      full_width:       config.full_width !== false,
      max_width:        Math.min(4000, Math.max(0, Number(config.max_width) || 0)),
      column_min_width: Math.min(900, Math.max(240, Number(config.column_min_width) || 380)),
      // Scrive nella card cosa ha rilevato sulla larghezza (vista, spazio, quante card): serve a capire perché non si allarga.
      layout_debug:     config.layout_debug === true,
      // Aspetto: 'modern' (la lista di sempre) o 'oldpaper' (pagina di vecchio giornale, con riassunto nello stesso stile).
      style:            config.style === 'oldpaper' ? 'oldpaper' : 'modern',
      oldpaper_masthead: typeof config.oldpaper_masthead === 'string' ? config.oldpaper_masthead : '',
      oldpaper_font:    OLDPAPER_FONTS.includes(config.oldpaper_font) ? config.oldpaper_font : 'classico',
      oldpaper_tone:    OLDPAPER_TONES.includes(config.oldpaper_tone) ? config.oldpaper_tone : 'seppia',
      oldpaper_photos:  OLDPAPER_PHOTOS.includes(config.oldpaper_photos) ? config.oldpaper_photos : 'seppia',
      title_font_size:  config.title_font_size || 15,
      desc_font_size:   config.desc_font_size || 14,
      card_title_color: config.card_title_color || '',
      article_title_color: config.article_title_color || '',
      desc_color:       config.desc_color || '',
      feed_admin_url:   config.feed_admin_url || DEFAULT_FEED_ADMIN_BASE_URL,
      feed_admin_token: config.feed_admin_token || '',
    };
    this._restoreFiltersOnce();
    this._initialized = false;
    this._render();
    // Apply dynamic properties immediately after render
    if (this._hass) {
      this._updateContent(this._articles || [], JSON.parse(this._lastIssuesJson || '[]'));
    }
    // Colore per-fonte (badge categoria): caricato dal server admin fonti.
    // _loadSourceColors() è auto-limitato nel tempo (vedi SOURCE_COLORS_REFRESH_MS).
    this._loadSourceColors();
    this._loadBlockedPatterns();
    this._loadSourceStats();
  }

  set hass(hass) {
    this._hass = hass;
    this._syncSettingsBtn();
    if (this._settingsEditor) this._settingsEditor.hass = hass;
    // Aggiornamento colori fonte: chiamata leggera e auto-limitata nel
    // tempo, va fatta a ogni "tick" di hass (non solo quando cambia il
    // sensore) altrimenti se il sensore aggiorna raramente il colore
    // impostato lato server resterebbe non visto per molto più a lungo.
    this._loadSourceColors();
    this._loadBlockedPatterns();
    this._loadSourceStats();
    const st = hass.states[this._config.entity];
    const stateKey = st ? (this._config.entity + ':' + st.state + ':' + st.last_updated) : this._config.entity;
    if (stateKey === this._lastStateKey && this._initialized) return;
    this._lastStateKey = stateKey;
    const newArticles = this._getArticles();
    const newIssues = this._validateSources();
    this._articles = newArticles;
    this._lastIssuesJson = JSON.stringify(newIssues);
    this._updateContent(newArticles, newIssues);
  }

  _getLang() {
    const haLang = detectHaLanguage(this._hass);
    // Use first part of language code (e.g. 'en' from 'en-US')
    return haLang.split('-')[0].toLowerCase();
  }

  _getDateLocale() {
    const haLang = detectHaLanguage(this._hass);
    const shortLang = haLang.split('-')[0].toLowerCase();
    return HA_LANG_TO_DATE_LOCALE[shortLang] || haLang || 'en-US';
  }

  _t() { return getLocale(this._getLang()); }

  _validateSources() {
    if (!this._hass) return [];
    const entity = this._config.entity;
    if (!entity) return [{ entity: '(empty)', name: '?', problem: 'missing_entity' }];
    const state = this._hass.states[entity];
    if (!state) return [{ entity, name: entity, problem: 'not_found' }];
    if (state.state === 'unavailable' || state.state === 'unknown') return [{ entity, name: entity, problem: 'unavailable' }];
    const articles = state.attributes.articles;
    if (!Array.isArray(articles)) return [{ entity, name: entity, problem: 'no_articles_attribute' }];
    if (articles.length === 0) return [{ entity, name: entity, problem: 'empty' }];
    return [];
  }

  _renderDiagnostics(issues) {
    const t = this._t();
    const rows = issues.map(issue => {
      const label = t.problems[issue.problem] || { icon: '❓', text: issue.problem };
      const cmd = ['not_found','missing_entity','no_articles_attribute'].includes(issue.problem)
        ? `<div style="margin-top:6px;padding:6px 8px;background:var(--secondary-background-color);border-radius:4px;font-family:monospace;font-size:11px;word-break:break-all;">${t.cmd_hint.replace('{entity}', issue.entity)}</div>` : '';
      return `<div style="padding:10px 12px;margin-bottom:8px;border-radius:6px;border-left:3px solid var(--warning-color,#ff9800);background:var(--secondary-background-color);">
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:3px;">
          <span>${label.icon}</span>
          <span style="font-weight:600;font-size:13px;color:var(--primary-text-color);">${issue.name}</span>
          <code style="font-size:11px;color:var(--secondary-text-color);">${issue.entity}</code>
        </div>
        <div style="font-size:12px;color:var(--secondary-text-color);">${label.text}</div>${cmd}
      </div>`;
    }).join('');
    return `<div style="padding:0 0 12px 0;">
      <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:var(--warning-color,#ff9800);margin-bottom:10px;">${t.diag_title}</div>
      ${rows}
      <div style="font-size:11px;color:var(--secondary-text-color);">${t.diag_footer}</div>
    </div>`;
  }

  _getArticles() {
    // Lista COMPLETA (non troncata) ordinata per data, di tutte le fonti.
    // Il limite "Numero massimo di articoli" viene applicato più avanti, in
    // _updateContent(), DOPO aver eventualmente filtrato per fonte — non qui.
    // Applicarlo qui (su tutte le fonti insieme, prima del filtro) tagliava
    // fuori dal pool intere fonti con articoli mediamente più "vecchi" delle
    // altre: sparivano sia dalla lista sia dal menu a tendina, pur essendo
    // presenti nel sensore (il dato grezzo di Home Assistant non è mai
    // troncato — solo quello che la card ne faceva lo era).
    if (!this._hass) return [];
    const state = this._hass.states[this._config.entity];
    if (!state) return [];
    const articles = state.attributes.articles;
    if (!Array.isArray(articles)) return [];
    return [...articles].sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));
  }

  _feedAdminFullUrl() {
    let base = (this._config.feed_admin_url || DEFAULT_FEED_ADMIN_BASE_URL || '').trim();
    if (!base) return '';
    base = base.replace(/sources_admin\.php.*$/i, '');
    if (!base.endsWith('/')) base += '/';
    return base + 'sources_admin.php';
  }

  async _loadSourceColors(force = false) {
    const url = this._feedAdminFullUrl();
    const token = (this._config.feed_admin_token || '').trim();
    if (!url) return;
    // Refresh automatico "a tempo" in background (throttle) + refresh forzato
    // immediato quando l'utente interagisce col combobox fonte (force=true):
    // così vede subito il colore aggiornato invece di aspettare il timer.
    const now = Date.now();
    if (!force && this._sourceColorsFetchedAt && (now - this._sourceColorsFetchedAt) < SOURCE_COLORS_REFRESH_MS) return;
    this._sourceColorsFetchedAt = now; // segna il tentativo subito, evita richieste in parallelo
    try {
      const res = await fetch(url + (url.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(token), {
        method: 'GET',
        headers: { 'X-API-Token': token },
      });
      const data = await res.json();
      if (!res.ok || !data.ok) return; // silenzioso: la card mostra comunque il colore di default
      const map = {};
      for (const s of (data.sources || [])) {
        if (s && s.name && s.color) map[String(s.name).trim().toLowerCase()] = s.color;
      }
      this._sourceColors = map;
      // Ricolora eventuali articoli già renderizzati
      if (this._hass) this._updateContent(this._articles || [], JSON.parse(this._lastIssuesJson || '[]'));
    } catch {
      // Nessuna connessione al server admin fonti: la card resta comunque
      // funzionante, semplicemente senza colori personalizzati per fonte.
      // Il prossimo tentativo scatterà comunque dopo SOURCE_COLORS_REFRESH_MS.
    }
  }

  async _loadBlockedPatterns(force = false) {
    const url = this._blockPathsAdminFullUrl();
    const token = (this._config.feed_admin_token || '').trim();
    if (!url) return;
    const now = Date.now();
    if (!force && this._blockedPatternsFetchedAt && (now - this._blockedPatternsFetchedAt) < SOURCE_COLORS_REFRESH_MS) return;
    this._blockedPatternsFetchedAt = now;
    try {
      const res = await fetch(url + (url.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(token), {
        method: 'GET',
        headers: { 'X-API-Token': token },
      });
      const data = await res.json();
      if (!res.ok || !data.ok) return; // silenzioso: la card resta comunque funzionante senza filtro
      this._blockedPatterns = (data.blocked || []).map(b => b.pattern).filter(Boolean);
      // Riapplica subito il filtro agli articoli già renderizzati (es. dopo
      // un reload della pagina, prima che l'utente tocchi qualunque cosa).
      if (this._hass) this._updateContent(this._articles || [], JSON.parse(this._lastIssuesJson || '[]'));
    } catch {
      // Nessuna connessione al server: la card resta comunque funzionante,
      // semplicemente senza il filtro dei percorsi bloccati finché non
      // torna raggiungibile (prossimo tentativo dopo SOURCE_COLORS_REFRESH_MS,
      // o subito se l'utente blocca un nuovo percorso nel frattempo).
    }
  }

  // URL del file source_stats.json: stessa cartella base del server admin fonti.
  _sourceStatsUrl() {
    let base = (this._config.feed_admin_url || DEFAULT_FEED_ADMIN_BASE_URL || '').trim();
    if (!base) return '';
    // Rimuove eventuali nomi di file PHP residui, garantisce lo slash finale.
    base = base.replace(/[a-z_]+\.php.*$/i, '');
    if (!base.endsWith('/')) base += '/';
    return base + 'cache/source_stats.json';
  }

  async _loadSourceStats(force = false) {
    const now = Date.now();
    if (!force && this._sourceStatsFetchedAt && (now - this._sourceStatsFetchedAt) < SOURCE_COLORS_REFRESH_MS) return;
    this._sourceStatsFetchedAt = now;
    // NB: _feedApi() esiste solo nella classe RssNewsCardEditor, non qui in
    // RssNewsCard: niente shortcut, rifacciamo il fetch GET a mano con lo
    // stesso pattern usato da _loadSourceColors()/_loadBlockedPatterns().
    // La risposta include anche "stats": { nomeFonte: {last_checked,...} }.
    const url = this._feedAdminFullUrl();
    const token = (this._config.feed_admin_token || '').trim();
    if (!url) { this._sourceStatsDebug = 'feed_admin_url non configurato'; return; }
    try {
      const res = await fetch(url + (url.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(token), {
        method: 'GET',
        headers: { 'X-API-Token': token },
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        this._sourceStatsDebug = 'Errore: ' + (data && data.error ? data.error : ('HTTP ' + res.status));
        return;
      }
      if (data && data.stats && typeof data.stats === 'object') {
        this._sourceStats = data.stats;
        this._sourceStatsDebug = 'OK · ' + Object.keys(data.stats).length + ' fonti';
      } else {
        this._sourceStatsDebug = 'stats assente nella risposta';
      }
    } catch(e) {
      this._sourceStatsDebug = 'Errore: ' + String(e);
    }
  }

  _categoryColor(article) {
    const provider = String(this._providerLabel(article) || '').trim().toLowerCase();
    return (provider && this._sourceColors[provider]) || 'var(--primary-color)';
  }

  _topicLabel(article) {
    // L'articolo (prodotto da rebuild_cache.php) ha un array "topics"
    // (categorie <category> del feed RSS + classificazione per parole
    // chiave, es. ['tecnologia']). Mostriamo la prima come categoria.
    const topics = Array.isArray(article.topics) ? article.topics.filter(t => t && String(t).trim() !== '') : [];
    if (topics.length > 0) {
      const label = String(topics[0]).trim();
      return label.charAt(0).toUpperCase() + label.slice(1);
    }
    // Fallback: nome della fonte originale del feed (es. "bbc", "ansa")
    return article.source || '';
  }

  _resolveArticleImage(article) {
    // Se l'articolo scelto come "principale" per un cluster di notizie non
    // ha immagine (capita ad es. con Google News quando la fonte primaria
    // cambia da un aggiornamento all'altro), cerchiamo la prima immagine
    // valida tra le fonti correlate ("related") della stessa notizia.
    if (article.image && String(article.image).trim() !== '') return String(article.image).trim();
    if (Array.isArray(article.related)) {
      for (const rel of article.related) {
        if (rel && rel.image && String(rel.image).trim() !== '') return String(rel.image).trim();
      }
    }
    return '';
  }

  _providerLabel(article) {
    // Nome del provider RSS originale (es. "BBC News", "Google News", "ANSA"),
    // preso dal tag <source> del feed.
    return article.source && String(article.source).trim() !== '' ? String(article.source).trim() : '';
  }

  _splitAggregatorTitle(article) {
    // Aggregatori come Google News mettono il nome della testata originale
    // in coda al titolo (es. "Titolo articolo - Corriere della Sera").
    // Qui separiamo la testata per poterla mostrare con uno stile diverso
    // invece che come parte del titolo.
    const title = String(article.title || '');
    const idx = title.lastIndexOf(' - ');
    if (idx === -1) return { main: title, publication: null };
    const main = title.slice(0, idx).trim();
    const publication = title.slice(idx + 3).trim();
    if (!main || !publication) return { main: title, publication: null };
    return { main, publication };
  }

  _cleanDescription(html) {
    // Alcuni feed (es. Google News) inseriscono già tag HTML nella
    // descrizione (link <a>, <font color="...">, ecc.). Se li lasciamo,
    // quello stile "vince" sul colore impostato dalla card, ed è per questo
    // che a volte la descrizione appare con un colore diverso dal solito.
    // Qui rimuoviamo tutti i tag e teniamo solo il testo, così il colore
    // configurato viene sempre applicato in modo coerente.
    if (!html) return '';
    return String(html)
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  _formatDate(pubDate) {
    try {
      const d = new Date(pubDate);
      if (isNaN(d.getTime())) return pubDate;
      return d.toLocaleString(this._getDateLocale(), {
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit'
      });
    } catch { return pubDate; }
  }

  _getVisited() {
    // Use a module-level Set shared across all card instances on the page
    if (!window._rssNewsCardVisited) window._rssNewsCardVisited = new Set();
    return window._rssNewsCardVisited;
  }

  _markVisited(url) {
    this._getVisited().add(url);
  }

  _isVisited(url) {
    return this._getVisited().has(url);
  }

  _isOldPaper() { return this._config && this._config.style === 'oldpaper'; }

  // Carica una sola volta, nel documento, i caratteri della modalità oldpaper.
  // Le @font-face del documento valgono anche dentro le shadow root della plancia.
  _ensureOldPaperFonts() {
    if (document.getElementById('rss-oldpaper-fonts')) return;
    const link = document.createElement('link');
    link.id = 'rss-oldpaper-fonts';
    link.rel = 'stylesheet';
    link.href = OLDPAPER_FONTS_URL;
    document.head.appendChild(link);
  }

  _oldPaperMasthead() {
    const name = String(this._config.oldpaper_masthead || '').trim() || String(this._config.title || '').trim();
    return name || this._t().op.masthead;
  }

  // Applica (o toglie) la modalità oldpaper all'elemento: classe e attributi letti dal CSS.
  _applyOldPaperAttrs(el, on) {
    if (!el) return;
    el.classList.toggle('rss-op', on);
    if (on) {
      el.dataset.opTone = this._config.oldpaper_tone;
      el.dataset.opFont = this._config.oldpaper_font;
      el.dataset.opPhotos = this._config.oldpaper_photos;
    } else {
      delete el.dataset.opTone; delete el.dataset.opFont; delete el.dataset.opPhotos;
    }
  }

  // Pagina di vecchio giornale: testata, poi le notizie in colonne come riquadri.
  // Ogni riquadro resta un .rss-article-row con data-rss-url, così tocco, pressione
  // lunga (blocca percorso), riassunto e memoria dello scroll funzionano come sempre.
  _buildOldPaperHtml(articles) {
    const { show_source, show_date, show_description, show_original, oldpaper_photos } = this._config;
    const t = this._t();
    const date = new Date().toLocaleDateString(this._getDateLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const mast = `
      <div class="rss-op-mast">
        <div class="rss-op-name">${this._escHtml(this._oldPaperMasthead())}</div>
        <div class="rss-op-sub"><span>${this._escHtml(date.charAt(0).toUpperCase() + date.slice(1))}</span><span>${this._escHtml(t.op.edition)}</span><span>${articles.length} ${this._escHtml(t.op.news)}</span></div>
      </div>`;
    if (articles.length === 0) return mast + `<div class="rss-op-empty">${t.no_articles}</div>`;
    return mast + articles.map((a, i) => {
      const topic = this._topicLabel(a);
      const provider = this._providerLabel(a);
      const isAggregator = /google/i.test(String(provider || ''));
      const { main: titleMain, publication } = isAggregator ? this._splitAggregatorTitle(a) : { main: a.title, publication: null };
      const imgSrc = oldpaper_photos !== 'no' ? this._resolveArticleImage(a) : '';
      const variant = i === 0 ? 'rss-op-lead' : 'rss-op-v' + ((i % 6) + 1);
      const visited = this._isVisited(a.link) ? ' rss-op-visited' : '';
      const desc = show_description && a.description ? this._cleanDescription(a.description) : '';
      const srcLeft = [show_source && provider ? provider : '', show_date ? this._formatDate(a.pubDate) : ''].filter(Boolean).join(' · ');
      const srcRight = show_source && topic && String(topic).toLowerCase() !== String(provider).toLowerCase() ? topic : '';
      return `
      <div class="rss-article-row rss-op-item ${variant}${visited}" data-rss-url="${a.link}">
        ${(srcLeft || srcRight) ? `<div class="rss-op-src"><span>${srcLeft}</span><span>${srcRight}</span></div>` : ''}
        <div class="rss-op-h">${titleMain}${publication ? ` <span class="rss-op-pub">– ${publication}</span>` : ''}</div>
        ${show_original && a.title_original ? `<div class="rss-op-orig">${a.title_original}</div>` : ''}
        ${imgSrc ? `<div class="rss-op-photo"><img src="${imgSrc}" draggable="false" alt="" onerror="this.parentNode.style.display='none'"/></div>` : ''}
        ${desc ? `<div class="rss-op-d">${desc}</div>` : ''}
        ${desc && show_original && a.description_original ? `<div class="rss-op-orig">${this._cleanDescription(a.description_original)}</div>` : ''}
        <div class="rss-op-more">${this._escHtml(t.op.read)} ☞</div>
      </div>`;
    }).join('');
  }

  _buildArticlesHtml(articles) {
    const { show_source, show_date, show_description, show_original, title_font_size, desc_font_size, article_title_color, desc_color } = this._config;
    const t = this._t();
    if (articles.length === 0) return `<div style="grid-column:1/-1;padding:20px;color:var(--secondary-text-color);text-align:center;">${t.no_articles}</div>`;
    return articles.map(a => {
      const topic = this._topicLabel(a);
      const provider = this._providerLabel(a);
      // Evita di ripetere due volte la stessa etichetta se non c'è una vera
      // categoria/topic e il fallback di _topicLabel coincide col provider.
      const showBothLabels = topic && provider && topic.toLowerCase() !== String(provider).toLowerCase();
      // Google News aggiunge " - Testata" in coda al titolo: lo separiamo
      // per mostrarlo in corsivo con un colore diverso dal resto del titolo.
      const isAggregator = /google/i.test(String(provider || ''));
      const { main: titleMain, publication } = isAggregator ? this._splitAggregatorTitle(a) : { main: a.title, publication: null };
      const mainTitleColor = this._isVisited(a.link) ? 'var(--disabled-text-color)' : (article_title_color || 'var(--primary-text-color)');
      const publicationColor = desc_color || 'var(--secondary-text-color)';
      const imgSrc = this._resolveArticleImage(a);
      return `
      <div class="rss-article-row" data-rss-url="${a.link}"
        style="display:flex;flex-direction:column;gap:8px;padding:12px 0;border-bottom:1px solid var(--divider-color);cursor:pointer;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;-moz-user-select:none;user-select:none;-webkit-touch-callout:none;">
        <div style="flex:1;min-width:0;text-align:left;">
          <div class="rss-atitle" style="font-size:${title_font_size}px;font-weight:600;line-height:1.4;color:${mainTitleColor};white-space:normal;word-break:break-word;margin-bottom:4px;">${titleMain}${publication ? ` <span style="font-style:italic;font-weight:400;opacity:0.75;color:${publicationColor};">– ${publication}</span>` : ''}</div>
          ${show_original && a.title_original ? `<div style="font-size:${Math.max(10, title_font_size - 2)}px;font-style:italic;opacity:0.65;color:${desc_color || 'var(--secondary-text-color)'};line-height:1.3;white-space:normal;word-break:break-word;margin-bottom:4px;">${a.title_original}</div>` : ''}
        </div>
        ${imgSrc ? `<img src="${imgSrc}" draggable="false" style="width:100%;height:auto;display:block;border-radius:8px;" onerror="this.style.display='none'"/>` : ''}
        <div style="flex:1;min-width:0;text-align:left;">
          ${(show_source || show_date) ? `
            <div style="font-size:11px;color:var(--secondary-text-color);margin-bottom:4px;display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
              ${show_source ? `<span style="font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:${this._categoryColor(a)};">${topic}</span>` : ''}
              ${show_source && showBothLabels ? `<span style="opacity:0.4;">·</span><span style="font-weight:600;">${provider}</span>` : ''}
              ${(show_source && show_date) ? `<span style="opacity:0.4;">·</span>` : ''}
              ${show_date ? `<span>${this._formatDate(a.pubDate)}</span>` : ''}
            </div>` : ''}
          ${show_description && a.description ? `<div style="font-size:${desc_font_size}px;color:${desc_color || 'var(--secondary-text-color)'};line-height:1.4;white-space:normal;word-break:break-word;">${this._cleanDescription(a.description)}</div>` : ''}
          ${show_description && show_original && a.description_original ? `<div style="font-size:${Math.max(10, desc_font_size - 1)}px;font-style:italic;opacity:0.65;color:${desc_color || 'var(--secondary-text-color)'};line-height:1.4;white-space:normal;word-break:break-word;margin-top:2px;">${this._cleanDescription(a.description_original)}</div>` : ''}
        </div>
      </div>`;
    }).join('');
  }

  // Ricava dal link dell'articolo un "pattern" ragionevole da proporre per
  // il blocco: il primo segmento di percorso dopo il dominio (es.
  // "https://www.spaziogames.it/articoli/xyz" -> "/articoli/"). È lo stesso
  // tipo di sottostringa che rebuild_cache.php confronta con stripos(), non
  // serve altro. Se l'URL non ha un path riconoscibile, ricade sull'intero
  // pathname.
  _extractBlockPattern(url) {
    try {
      const u = new URL(url);
      const m = u.pathname.match(/^\/[^\/]+\//);
      const pattern = m ? m[0] : (u.pathname || '/');
      return { pattern, display: u.hostname + pattern };
    } catch {
      return { pattern: url, display: url };
    }
  }

  _blockPathsAdminFullUrl() {
    let base = (this._config.feed_admin_url || '').trim();
    if (!base) return '';
    base = base
      .replace(new RegExp(FEED_ADMIN_FILENAME.replace('.', '\\.') + '/?$'), '')
      .replace(new RegExp(BLOCK_PATHS_FILENAME.replace('.', '\\.') + '/?$'), '');
    if (!/\/$/.test(base)) base += '/';
    return base + BLOCK_PATHS_FILENAME;
  }

  async _blockPath(pattern) {
    const baseUrl = this._blockPathsAdminFullUrl();
    const token = (this._config.feed_admin_token || '').trim();
    if (!baseUrl) throw new Error(this._t().ed.feed_set_url_first);
    const url = baseUrl + (baseUrl.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(token);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Token': token },
      body: JSON.stringify({ action: 'add', pattern, note: 'Bloccato con long-press dalla card' }),
    });
    let data;
    try { data = await res.json(); } catch { throw new Error('Risposta non JSON dal server (' + res.status + ')'); }
    if (!res.ok || !data.ok) throw new Error(data.error || ('HTTP ' + res.status));
    return data;
  }

  _ensureBlockModalStyles() {
    if (document.getElementById('rss-block-modal-style')) return;
    const style = document.createElement('style');
    style.id = 'rss-block-modal-style';
    style.textContent = `
      .rss-block-overlay{position:fixed;inset:0;background:rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;z-index:9999;padding:20px;}
      .rss-block-box{background:var(--card-background-color,#1c1c1c);color:var(--primary-text-color,#fff);border-radius:12px;padding:20px;max-width:340px;width:100%;box-shadow:0 8px 30px rgba(0,0,0,0.4);}
      .rss-block-path{font-family:monospace;font-size:13px;background:var(--secondary-background-color,rgba(255,255,255,0.08));border-radius:6px;padding:8px 10px;margin-bottom:12px;word-break:break-all;}
      .rss-block-msg{font-size:14px;line-height:1.4;margin-bottom:18px;}
      .rss-block-actions{display:flex;gap:10px;justify-content:flex-end;}
      .rss-block-actions button{border:none;border-radius:8px;padding:9px 16px;font-size:14px;font-weight:600;cursor:pointer;-webkit-tap-highlight-color:transparent;}
      .rss-block-cancel{background:transparent;color:var(--secondary-text-color,#aaa);}
      .rss-block-cancel:hover{background:var(--secondary-background-color,rgba(255,255,255,0.08));}
      .rss-block-confirm{background:var(--error-color,#db4437);color:#fff;}
      .rss-block-confirm:disabled{opacity:0.6;cursor:default;}
    `;
    document.head.appendChild(style);
  }

  _showBlockPathModal(url) {
    this._ensureBlockModalStyles();
    const { pattern, display } = this._extractBlockPattern(url);

    const overlay = document.createElement('div');
    overlay.className = 'rss-block-overlay';
    overlay.innerHTML = `
      <div class="rss-block-box">
        <div class="rss-block-path">${display}</div>
        <div class="rss-block-msg">Blocca le notizie da questo percorso? Non verranno più incluse nei prossimi aggiornamenti del feed.</div>
        <div class="rss-block-actions">
          <button type="button" class="rss-block-cancel">Annulla</button>
          <button type="button" class="rss-block-confirm">Blocca</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);

    const close = () => overlay.remove();
    overlay.addEventListener('click', (ev) => { if (ev.target === overlay) close(); });
    overlay.querySelector('.rss-block-cancel').addEventListener('click', close);
    overlay.querySelector('.rss-block-confirm').addEventListener('click', async () => {
      const btn = overlay.querySelector('.rss-block-confirm');
      btn.disabled = true;
      btn.textContent = '…';
      try {
        await this._blockPath(pattern);
        if (!this._blockedPatterns.includes(pattern)) {
          this._blockedPatterns.push(pattern);
        }
        this._updateContent(this._articles || [], JSON.parse(this._lastIssuesJson || '[]'));
        close();
      } catch (e) {
        alert(e.message);
        btn.disabled = false;
        btn.textContent = 'Blocca';
      }
    });
  }

  // ─── Popup "riassunto" al click su una notizia ──────────────────────────────
  // Il testo arriva da summarize.php (lato server: la card non può scaricare
  // da sola la pagina di un altro sito per via del CORS del browser).

  _escHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  _summarizeFullUrl() {
    let base = (this._config.feed_admin_url || DEFAULT_FEED_ADMIN_BASE_URL || '').trim();
    if (!base) return '';
    base = base
      .replace(new RegExp(FEED_ADMIN_FILENAME.replace('.', '\\.') + '/?$'), '')
      .replace(new RegExp(BLOCK_PATHS_FILENAME.replace('.', '\\.') + '/?$'), '')
      .replace(new RegExp(SUMMARIZE_FILENAME.replace('.', '\\.') + '/?$'), '');
    if (!/\/$/.test(base)) base += '/';
    return base + SUMMARIZE_FILENAME;
  }

  // true se summarize.php risponde a una richiesta senza articolo (è leggera e
  // restituisce un errore JSON con gli header CORS): qualsiasi risposta
  // leggibile significa "server raggiungibile e CORS ok".
  _originOf(url) {
    try { return new URL(url).origin; } catch { return String(url); }
  }

  async _pingSummarize(base, token) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    try {
      await fetch(base + (base.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(token), { signal: ctrl.signal });
      return true;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  // retry = true quando l'utente tocca "Riprova la traduzione": salta la copia in
  // memoria e dice al server di fare un tentativo anche se il servizio di
  // traduzione è in pausa (il server ne concede UNO solo).
  async _fetchSummary(articleUrl, signal, retry = false, rid = '', fullArticle = false) {
    const cacheKey = (fullArticle ? 'full|' : '') + articleUrl;
    const cached = retry ? null : this._summaryCache.get(cacheKey);
    // Copia in memoria valida solo 5 minuti: il server ha già la sua cache su
    // disco (risponde in un attimo), e così dopo un aggiornamento del server
    // non si resta a lungo a vedere un testo vecchio finché non si ricarica la pagina.
    if (cached && (Date.now() - cached.at) < 5 * 60 * 1000) return cached.data;
    const base = this._summarizeFullUrl();
    const token = (this._config.feed_admin_token || '').trim();
    const full = base + (base.includes('?') ? '&' : '?')
      + 'token=' + encodeURIComponent(token)
      + '&url=' + encodeURIComponent(articleUrl)
      + (retry ? '&retry=1' : '')
      + (fullArticle ? '&full=1' : '')
      + (rid ? '&rid=' + rid : '');
    const t0 = this._t().summary;
    const route = `[${(typeof location !== 'undefined' && location.origin) || '?'} → ${this._originOf(base)}]`;
    // Pagina in HTTPS che chiama un server in HTTP: il browser blocca la
    // richiesta ("contenuto misto") e l'unico messaggio che dà è "Failed to
    // fetch". Qui lo si riconosce prima ancora di provare.
    if (typeof location !== 'undefined' && location.protocol === 'https:' && /^http:\/\//i.test(base)) {
      throw new Error(`${t0.err_mixed} ${route}`);
    }
    let res;
    try {
      res = await fetch(full, { signal });
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      // Il browser dice solo "Failed to fetch" sia se il server non si vede
      // (rete, CORS, file mancante) sia se la richiesta parte ma la
      // connessione cade a metà (timeout, errore sul server). Le due cause
      // si distinguono con una richiesta leggera allo stesso endpoint: se
      // risponde, il server c'è e il problema è la richiesta vera.
      const t = this._t().summary;
      const reachable = await this._pingSummarize(base, token);
      // Con l'indirizzo della pagina e quello del server si vede subito se
      // l'app sta usando un indirizzo diverso da quello che ci si aspetta.
      throw new Error(reachable ? t.err_interrupted : `${t.err_unreachable} ${route}`);
    }
    let data;
    try { data = await res.json(); } catch { throw new Error('Risposta non JSON dal server (' + res.status + ')'); }
    if (!res.ok || !data.ok) throw new Error(data.error || ('HTTP ' + res.status));
    // In memoria si tengono solo i risultati completi, come fa il server con la
    // sua cache su disco: un errore passeggero della traduzione (o il ripiego
    // sulla sola descrizione del sito) non deve restare "congelato" per 5 minuti.
    if (!data.translation_warning && !data.partial && data.source !== 'meta') {
      this._summaryCache.set(cacheKey, { data, at: Date.now() });
    }
    return data;
  }

  _ensureSummaryStyles() {
    if (document.getElementById('rss-summary-modal-style')) return;
    const style = document.createElement('style');
    style.id = 'rss-summary-modal-style';
    style.textContent = `
      .rss-sum-overlay{position:fixed;inset:0;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;z-index:9999;padding:16px;}
      .rss-sum-box{background:var(--card-background-color,#1c1c1c);color:var(--primary-text-color,#fff);border-radius:14px;max-width:520px;width:100%;max-height:86vh;display:flex;flex-direction:column;box-shadow:0 10px 40px rgba(0,0,0,0.5);overflow-x:hidden;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;}
      .rss-sum-head{padding:16px 18px 6px;flex-shrink:0;}
      /* Scorre tutto il popup (titolo, foto e testo), non solo il testo: i bottoni restano fermi in fondo. */
      .rss-sum-meta{font-size:11px;color:var(--secondary-text-color,#aaa);display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:6px;}
      .rss-sum-title{font-size:17px;font-weight:700;line-height:1.35;word-break:break-word;}
      .rss-sum-place{font-weight:600;opacity:0.75;white-space:nowrap;}
      .rss-sum-pub{font-style:italic;font-weight:400;opacity:0.75;}
      .rss-sum-body{padding:8px 18px 14px;font-size:14px;line-height:1.5;flex:1 0 auto;min-height:60px;}
      .rss-sum-list{margin:6px 0 0;padding-left:18px;}
      .rss-sum-list li{margin-bottom:9px;}
      .rss-sum-box:has(.rss-sum-sec){max-width:680px;}
      .rss-sum-parked{display:none!important;}
      .rss-sum-clickable{cursor:pointer;}
      .rss-sum-full-hint{font-style:italic;}
      .rss-sum-actions{flex-wrap:wrap;}
      .rss-full-overlay{padding:0;}
      .rss-full-page{position:relative;width:min(1100px,100%);height:100%;display:flex;flex-direction:column;background:var(--card-background-color,#1c1c1c);color:var(--primary-text-color,#fff);box-shadow:0 10px 40px rgba(0,0,0,0.5);}
      @media (min-width:900px){.rss-full-overlay{padding:16px;}.rss-full-page{border-radius:14px;overflow:hidden;}}
      .rss-full-scroll{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:18px clamp(16px,4vw,48px) 28px;}
      .rss-full-head,.rss-full-text,.rss-full-sec-title,.rss-full-foot{max-width:720px;margin-left:auto;margin-right:auto;}
      .rss-full-title{font-size:clamp(22px,3.4vw,32px);line-height:1.2;font-weight:700;margin:6px 0 14px;word-break:break-word;}
      .rss-full-lead .rss-sum-fig img{max-height:52vh;object-fit:cover;}
      .rss-full-sec-title{font-size:19px;line-height:1.3;margin-top:24px;margin-bottom:8px;}
      .rss-full-text p{margin:0 0 12px;font-size:16px;line-height:1.6;}
      .rss-full-foot{margin-top:18px;}
      .rss-full-actions{justify-content:space-between;}
      .rss-sum-sec{margin:0 0 6px;}
      .rss-sum-sec-title{font-size:15px;font-weight:700;line-height:1.3;margin:14px 0 6px;}
      .rss-sum-sec:first-child .rss-sum-sec-title{margin-top:4px;}
      .rss-sum-p{margin:0 0 9px;}
      .rss-sum-fig{margin:6px 0 12px;}
      .rss-sum-fig img{display:block;width:100%;height:auto;max-height:46vh;object-fit:contain;border-radius:8px;background:var(--secondary-background-color,rgba(127,127,127,0.12));}
      .rss-sum-fig figcaption{font-size:11px;line-height:1.35;color:var(--secondary-text-color,#aaa);margin-top:4px;}
      .rss-sum-orig-title{margin-top:14px;padding-top:10px;border-top:1px dashed var(--divider-color,rgba(255,255,255,0.15));font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:var(--secondary-text-color,#aaa);}
      .rss-sum-list-orig{font-style:italic;font-size:13px;color:var(--secondary-text-color,#aaa);}
      .rss-sum-note{font-size:11px;color:var(--secondary-text-color,#aaa);opacity:0.85;margin-top:10px;}
      .rss-sum-loading{color:var(--secondary-text-color,#aaa);padding:8px 0;}
      .rss-sum-elapsed{margin-left:4px;font-variant-numeric:tabular-nums;opacity:0.75;font-size:12px;}
      .rss-sum-prog{font-size:12px;color:var(--secondary-text-color,#aaa);margin-top:2px;}
      .rss-sum-prow{display:flex;gap:8px;align-items:baseline;padding:2px 0;}
      .rss-sum-pico{width:14px;text-align:center;flex-shrink:0;}
      .rss-sum-ok{color:var(--success-color,#4caf50);} .rss-sum-bad{color:var(--error-color,#f44336);}
      .rss-sum-plabel{font-weight:600;color:var(--primary-text-color,inherit);white-space:nowrap;}
      .rss-sum-pdet{flex:1;min-width:0;opacity:0.85;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
      .rss-sum-pms{font-variant-numeric:tabular-nums;white-space:nowrap;}
      .rss-sum-mini{display:inline-block;width:9px;height:9px;border:2px solid var(--divider-color,#555);border-top-color:var(--primary-color,#03a9f4);border-radius:50%;animation:rss-sum-spin .8s linear infinite;vertical-align:-1px;}
      .rss-sum-bar{height:4px;border-radius:2px;background:var(--divider-color,rgba(255,255,255,0.15));margin:3px 0 3px 22px;overflow:hidden;}
      .rss-sum-bar>div{height:100%;background:var(--primary-color,#03a9f4);transition:width .3s ease;}
      .rss-sum-pnote{margin:1px 0 0 22px;opacity:0.85;font-size:11px;}
      .rss-sum-pwarn{color:var(--warning-color,#ffa600);opacity:1;}
      .rss-sum-total .rss-sum-plabel,.rss-sum-total .rss-sum-pms{font-weight:700;}
      details.rss-sum-stats{margin-top:12px;font-size:12px;color:var(--secondary-text-color,#aaa);}
      details.rss-sum-stats>summary{cursor:pointer;opacity:0.85;}
      .rss-sum-unavail{font-weight:600;margin-bottom:8px;}
      .rss-sum-fallback-desc{color:var(--secondary-text-color,#aaa);}
      .rss-sum-spinner{display:inline-block;width:14px;height:14px;border:2px solid var(--divider-color,#555);border-top-color:var(--primary-color,#03a9f4);border-radius:50%;animation:rss-sum-spin .8s linear infinite;vertical-align:-2px;margin-right:8px;}
      @keyframes rss-sum-spin{to{transform:rotate(360deg);}}
      .rss-sum-actions{display:flex;gap:10px;justify-content:flex-end;padding:12px 18px 16px;border-top:1px solid var(--divider-color,rgba(255,255,255,0.12));flex-shrink:0;position:sticky;bottom:0;z-index:2;margin-top:auto;background:var(--card-background-color,#1c1c1c);}
      .rss-sum-btn{border:none;border-radius:8px;padding:10px 16px;font-size:14px;font-weight:600;cursor:pointer;-webkit-tap-highlight-color:transparent;}
      .rss-sum-btn-secondary{background:transparent;color:var(--secondary-text-color,#aaa);}
      .rss-sum-btn-secondary:hover{background:var(--secondary-background-color,rgba(255,255,255,0.08));}
      .rss-sum-btn-primary{background:var(--primary-color,#03a9f4);color:var(--text-primary-color,#fff);}
      ${OLDPAPER_VARS_CSS}
      .rss-sum-overlay.rss-op{background:rgba(20,14,6,0.62);}
      .rss-op .rss-sum-box,.rss-op .rss-full-page{--card-background-color:var(--op-paper);--primary-text-color:var(--op-ink);--secondary-text-color:var(--op-mute);--divider-color:var(--op-edge);--primary-color:var(--op-ink);--text-primary-color:var(--op-paper);
        background-color:var(--op-paper);background-image:radial-gradient(ellipse at center,transparent 50%,color-mix(in srgb,var(--op-edge) 75%,transparent) 100%),var(--op-noise);
        color:var(--op-ink);border-radius:0;border:1px solid var(--op-ink);max-width:760px;font-family:var(--op-body);}
      .rss-op-sum-top{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap;font-size:11px;text-transform:uppercase;letter-spacing:.16em;border-bottom:4px double var(--op-ink);padding-bottom:5px;margin-bottom:8px;}
      .rss-op-sum-mast{font-family:var(--op-mast);font-size:20px;letter-spacing:0;text-transform:none;line-height:1;}
      .rss-op .rss-sum-meta{text-transform:uppercase;letter-spacing:.14em;}
      .rss-op .rss-sum-meta span{color:var(--op-mute)!important;}
      .rss-op .rss-sum-title{font-family:var(--op-fat);font-weight:400;font-size:clamp(24px,5vw,38px);line-height:1.04;text-align:center;}
      .rss-op[data-op-font="macchina"] .rss-sum-title{font-size:clamp(20px,4vw,30px);}
      .rss-op .rss-sum-place{font-family:var(--op-body);font-style:italic;font-weight:400;font-size:.5em;}
      .rss-op .rss-sum-head{border-bottom:3px double var(--op-ink);padding-bottom:8px;}
      .rss-op-sum-photo{margin-top:10px;}
      .rss-op-sum-photo img{max-height:28vh;object-fit:cover;}
      .rss-op .rss-sum-body{font-size:16px;line-height:1.45;}
      .rss-op .rss-sum-list{list-style:none;padding:0;columns:2 15em;column-gap:20px;column-rule:1px solid var(--op-ink);text-align:justify;hyphens:auto;}
      .rss-op .rss-sum-list li{margin-bottom:.55em;break-inside:avoid-column;}
      .rss-op .rss-sum-list:not(.rss-sum-list-orig) li:first-child::first-letter{font-family:var(--op-fat);font-size:3em;float:left;line-height:.8;padding:5px 6px 0 0;}
      .rss-op .rss-sum-orig-title{border-top:1px solid var(--op-ink);}
      .rss-op .rss-sum-box:has(.rss-sum-sec){max-width:820px;}
      .rss-op .rss-sum-sec-title{font-family:var(--op-fat);font-weight:400;font-size:clamp(18px,3.4vw,24px);line-height:1.1;text-align:center;border-top:1px solid var(--op-ink);border-bottom:1px solid var(--op-ink);padding:5px 0;margin:16px 0 10px;}
      .rss-op .rss-sum-sec:first-child .rss-sum-sec-title{margin-top:4px;}
      .rss-op .rss-sum-sec-body{columns:2 15em;column-gap:20px;column-rule:1px solid var(--op-ink);text-align:justify;hyphens:auto;}
      .rss-op .rss-sum-p{margin:0 0 .55em;}
      .rss-op .rss-sum-sec:first-child .rss-sum-p:first-of-type::first-letter{font-family:var(--op-fat);font-size:3em;float:left;line-height:.8;padding:5px 6px 0 0;}
      .rss-op .rss-sum-fig{break-inside:avoid;margin:2px 0 10px;}
      .rss-op .rss-sum-fig-wide{column-span:all;}
      .rss-op.rss-full-overlay .rss-full-page{max-width:none;width:min(1180px,100%);}
      .rss-full-mast{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;border-bottom:4px double var(--op-ink);padding-bottom:6px;margin-bottom:10px;font-size:11px;text-transform:uppercase;letter-spacing:.16em;color:var(--op-mute);}
      .rss-full-mast-name{font-family:var(--op-mast);font-size:clamp(30px,6vw,60px);letter-spacing:0;text-transform:none;line-height:1.05;color:var(--op-ink);flex:1;text-align:center;}
      .rss-op .rss-full-head,.rss-op .rss-full-text,.rss-op .rss-full-sec-title,.rss-op .rss-full-foot{max-width:none;}
      .rss-op .rss-full-head .rss-sum-meta{justify-content:center;}
      .rss-op .rss-full-title{font-family:var(--op-fat);font-weight:400;text-align:center;font-size:clamp(28px,5vw,56px);line-height:1.04;border-bottom:3px double var(--op-ink);padding-bottom:12px;}
      .rss-op[data-op-font="macchina"] .rss-full-title{font-size:clamp(22px,4vw,42px);}
      .rss-op .rss-full-lead .rss-sum-fig img{max-height:48vh;}
      .rss-op .rss-full-text{columns:3 16em;column-gap:24px;column-rule:1px solid var(--op-ink);text-align:justify;hyphens:auto;}
      .rss-op .rss-full-text p{font-size:16px;line-height:1.5;margin:0 0 .5em;text-indent:1.3em;}
      .rss-op .rss-full-text p:first-of-type{text-indent:0;}
      .rss-op .rss-full-sec:first-of-type .rss-full-text p:first-of-type::first-letter{font-family:var(--op-fat);font-size:3.4em;float:left;line-height:.8;padding:5px 7px 0 0;}
      .rss-op .rss-full-sec-title{font-family:var(--op-fat);font-weight:400;text-align:center;font-size:clamp(20px,3vw,30px);line-height:1.1;border-top:1px solid var(--op-ink);border-bottom:1px solid var(--op-ink);padding:6px 0;margin:20px 0 12px;}
      .rss-op .rss-full-foot{border-top:1px solid var(--op-ink);padding-top:6px;}
      @media (max-width:600px){.rss-full-mast>span:not(.rss-full-mast-name){display:none;}}
      .rss-op .rss-sum-fig img{border-radius:0;max-height:40vh;object-fit:cover;background:none;}
      .rss-op .rss-sum-fig figcaption{font-style:italic;text-align:center;color:var(--op-mute);font-size:12px;}
      .rss-op .rss-sum-actions{border-top:4px double var(--op-ink);justify-content:space-between;}
      .rss-op .rss-sum-btn{border-radius:0;border:1.5px solid var(--op-ink);font-family:var(--op-body);font-weight:400;text-transform:uppercase;letter-spacing:.12em;}
      .rss-op .rss-sum-btn-secondary{color:var(--op-ink);}
    `;
    document.head.appendChild(style);
  }

  _closeSummaryPopup() {
    this._closeFullArticle();
    this._stopSummaryProgress();
    if (this._summaryAbort) { try { this._summaryAbort.abort(); } catch {} this._summaryAbort = null; }
    if (this._summaryKeyHandler) {
      document.removeEventListener('keydown', this._summaryKeyHandler);
      this._summaryKeyHandler = null;
    }
    if (this._summaryOverlay) { this._summaryOverlay.remove(); this._summaryOverlay = null; }
  }

  // Nome della lingua nella lingua dell'interfaccia (es. "en" -> "inglese").
  // Intl.DisplayNames c'è in tutti i browser recenti; se manca o non conosce
  // il codice, si mostra il codice stesso in maiuscolo.
  _langName(code) {
    const c = String(code || '').trim();
    if (!c || c === 'und' || c === 'other') return '';   // lingua non determinata: l'intestazione dice solo "Originale"
    try {
      const n = new Intl.DisplayNames([this._getLang()], { type: 'language' }).of(c);
      if (n && n !== c) return n;
    } catch { /* ripiega sul codice */ }
    return c.toUpperCase();
  }

  _summaryBodyHtml(data, t) {
    const list = (arr, cls) => `<ul class="rss-sum-list${cls ? ' ' + cls : ''}">`
      + (arr || []).map(s => `<li>${this._escHtml(s)}</li>`).join('') + '</ul>';
    // Prima il riassunto (tradotto, se l'articolo non era in italiano): a sezioni e con le
    // immagini se il server le manda (summarize.php 1.12+), altrimenti come elenco di frasi...
    const secs = this._summarySections(data);
    let html = secs ? this._summarySectionsHtml(secs) : list(data.sentences);
    // ...poi, se c'è stata una traduzione, le stesse frasi nella lingua
    // originale. Con un server più vecchio che non le invia, la sezione
    // semplicemente non compare.
    const orig = Array.isArray(data.sentences_original) ? data.sentences_original : [];
    if (data.translated && orig.length) {
      const name = this._langName(data.lang);
      html += `<div class="rss-sum-orig-title">${this._escHtml(t.original)}${name ? ` (${this._escHtml(name)})` : ''}</div>`
        + list(orig, 'rss-sum-list-orig');
    }
    const notes = [];
    notes.push(data.partial || data.source === 'meta' ? t.partial_note : t.auto_note);
    const translationFailed = !data.translated && data.lang && data.lang !== 'it' && !!data.translation_warning;
    if (data.translated) notes.push(t.translated);
    else if (translationFailed) notes.push(t.not_translated);
    if (data.from_feed) notes.push(String(t.from_feed).replace('{reason}', data.from_feed));
    // Quale server ha risposto: versione (se il server la dichiara) e build.
    // Serve a verificare a colpo d'occhio che sul server giri il file aggiornato.
    const srv = [data.version ? 'v' + data.version : null, data.build].filter(Boolean).join(' · ');
    // Se la traduzione non è riuscita si mostra il motivo (così si può capire
    // cosa non va) e un bottone per riprovare senza chiudere il popup.
    const failBox = translationFailed
      ? `<div class="rss-sum-note">${this._escHtml(t.reason)}: ${this._escHtml(data.translation_warning)} `
        + `<button type="button" class="rss-sum-retry" style="border:1px solid var(--divider-color,#555);background:transparent;color:var(--primary-color,#03a9f4);border-radius:6px;padding:2px 8px;font-size:11px;cursor:pointer;">${this._escHtml(t.retry_translation)}</button></div>`
      : '';
    return html + `<div class="rss-sum-note">${notes.map(n => this._escHtml(n)).join(' · ')}</div>`
      + failBox
      + (srv ? `<div class="rss-sum-note" style="opacity:0.55;">summarize.php ${this._escHtml(srv)}</div>` : '')
      + this._summaryStatsHtml(data, t);
  }

  // Le sezioni del riassunto, se valgono la pena: più di una, oppure con titoletto o immagini.
  _summarySections(data) {
    const secs = Array.isArray(data && data.sections) ? data.sections.filter(s => s && typeof s === 'object') : [];
    if (!secs.length) return null;
    const rich = secs.length > 1 || secs.some(s => s.title || (Array.isArray(s.images) && s.images.length));
    return rich ? secs : null;
  }

  // Stessa immagine in formati diversi (?w=800, -300x200.jpg): serve a non ripetere la foto già in testa al popup.
  _imgKey(u) {
    return String(u || '').toLowerCase().replace(/[?#].*$/, '').replace(/^https?:\/\//, '').replace(/-\d{2,4}x\d{2,4}(?=\.\w{3,4}$)/, '');
  }

  // Un'immagine del riassunto o dell'articolo intero, con la didascalia. Le strisce molto larghe
  // (fumetti) nel vecchio giornale occupano tutte le colonne.
  _sumFigHtml(im, oldPaper, caption = im.caption) {
    const esc = (x) => this._escHtml(x);
    const img = `<img src="${esc(im.src)}" alt="${esc(caption || '')}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onload="if(this.naturalWidth>2*this.naturalHeight)this.closest('figure').classList.add('rss-sum-fig-wide')" onerror="this.closest('figure').style.display='none'"/>`;
    return `<figure class="rss-sum-fig">${oldPaper ? `<div class="rss-op-photo">${img}</div>` : img}`
      + `${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`;
  }

  // ── Articolo intero ──────────────────────────────────────────────────────
  // Tutto il testo dell'articolo (summarize.php?full=1, server 1.13+) in una pagina a tutto
  // schermo: nel vecchio giornale con testata, titolone, colonne e foto in seppia. Si apre dal
  // riassunto (tocco sul testo o bottone "Articolo intero"); "Riassunto" torna indietro.
  _openFullArticle(article, ctx) {
    this._closeFullArticle();
    const t = this._t().summary;
    const esc = (x) => this._escHtml(x);
    const oldPaper = this._isOldPaper();
    const headImg = this._config.oldpaper_photos === 'no' && oldPaper ? '' : this._resolveArticleImage(article);
    const ov = document.createElement('div');
    ov.className = 'rss-sum-overlay rss-full-overlay';
    this._applyOldPaperAttrs(ov, oldPaper);
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    const mast = oldPaper
      ? `<div class="rss-full-mast"><span>${esc(new Date().toLocaleDateString(this._getDateLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</span><span class="rss-full-mast-name">${esc(this._oldPaperMasthead())}</span><span>${esc(t.full_edition)}</span></div>`
      : '';
    ov.innerHTML = `
      <div class="rss-full-page">
        <div class="rss-full-scroll">
          ${mast}
          <div class="rss-full-head">
            <div class="rss-sum-meta">${ctx.meta}</div>
            <h1 class="rss-full-title">${ctx.titleHtml}</h1>
            ${headImg ? `<div class="rss-full-lead">${this._sumFigHtml({ src: headImg }, oldPaper, '')}</div>` : ''}
          </div>
          <div class="rss-full-body"></div>
        </div>
        <div class="rss-sum-actions rss-full-actions">
          <button type="button" class="rss-sum-btn rss-sum-btn-secondary rss-sum-close">← ${esc(t.full_back)}</button>
          <button type="button" class="rss-sum-btn rss-sum-btn-secondary rss-full-lang" hidden></button>
          <button type="button" class="rss-sum-btn rss-sum-btn-primary rss-sum-open">${esc(t.open_original)} ↗</button>
        </div>
      </div>`;
    // Il riassunto resta aperto sotto ma "parcheggiato": il tasto Indietro dell'app chiude solo questa pagina.
    if (this._summaryOverlay) this._summaryOverlay.classList.replace('rss-sum-overlay', 'rss-sum-parked');
    document.body.appendChild(ov);
    this._fullOverlay = ov;
    this._fullHeadImg = headImg || '';
    ov.querySelector('.rss-sum-close').addEventListener('click', () => this._closeFullArticle());
    ov.querySelector('.rss-sum-open').addEventListener('click', () => {
      this._handleLinkClick(article.link);
      this._closeSummaryPopup();
    });
    this._loadFullArticle(article, ov, false);
  }

  _loadFullArticle(article, ov, retry) {
    const t = this._t().summary;
    const body = ov.querySelector('.rss-full-body');
    this._stopFullProgress();
    const withStats = this._config.summary_stats !== false;
    const rid = withStats ? this._newRid() : '';
    const startedAt = Date.now();
    body.innerHTML = this._summaryLoadingHtml({ ...t, loading: t.full_loading }, 0, withStats);
    if (withStats) {
      this._fullProgress = this._startSummaryProgress(rid, (d) => {
        const box = body.querySelector('.rss-sum-prog');
        if (box && this._fullOverlay === ov) box.innerHTML = this._summaryProgressHtml(d, t, { live: true });
      });
      this._fullTicker = setInterval(() => {
        const el = body.querySelector('.rss-sum-elapsed');
        if (el) el.textContent = this._fmtSec(Date.now() - startedAt) + ' s';
      }, 250);
    }
    const ctrl = new AbortController();
    this._fullAbort = ctrl;
    const timer = setTimeout(() => ctrl.abort(), 130000);
    this._fetchSummary(article.link, ctrl.signal, retry, rid, true)
      .then((data) => {
        this._stopFullProgress();
        if (this._fullOverlay !== ov) return;
        if (!data.full || !Array.isArray(data.sections)) {
          // Server più vecchio: ignora full=1 e manda il riassunto. Si dice quale versione ha risposto.
          const v = [data.version ? 'v' + data.version : '', data.build || ''].filter(Boolean).join(' · ');
          throw new Error(`serve summarize.php 1.13.0 o più recente sul server${v ? ` (ora risponde summarize.php ${v})` : ''}`);
        }
        let showOrig = false;
        const langBtn = ov.querySelector('.rss-full-lang');
        const paint = () => {
          body.innerHTML = this._fullArticleHtml(data, showOrig, t);
          const rb = body.querySelector('.rss-full-retry');
          if (rb) rb.addEventListener('click', () => this._loadFullArticle(article, ov, true));
          langBtn.textContent = showOrig ? t.full_tr_btn : t.full_orig_btn;
        };
        langBtn.hidden = !(data.translated && data.sections.some(s => Array.isArray(s.paras_original)));
        langBtn.onclick = () => { showOrig = !showOrig; paint(); ov.querySelector('.rss-full-scroll').scrollTop = 0; };
        paint();
      })
      .catch((err) => {
        const lastProg = this._fullProgress ? this._fullProgress.last() : null;
        this._stopFullProgress();
        if (this._fullOverlay !== ov || (err && err.name === 'AbortError' && !ov.isConnected)) return;
        body.innerHTML = this._summaryFallbackHtml(article, err, { ...t, unavailable: t.full_unavailable || t.unavailable }, lastProg)
          + `<div class="rss-sum-note"><button type="button" class="rss-sum-btn rss-sum-btn-secondary rss-full-retry">${this._escHtml(t.full_retry)}</button></div>`;
        const rb = body.querySelector('.rss-full-retry');
        if (rb) rb.addEventListener('click', () => this._loadFullArticle(article, ov, true));
      })
      .finally(() => clearTimeout(timer));
  }

  _fullArticleHtml(data, showOrig, t) {
    const esc = (x) => this._escHtml(x);
    const oldPaper = this._isOldPaper();
    const showImgs = !(oldPaper && this._config.oldpaper_photos === 'no');
    const skip = this._fullHeadImg ? this._imgKey(this._fullHeadImg) : '';
    let html = data.sections.map((s) => {
      if (!s || typeof s !== 'object') return '';
      const paras = (showOrig && Array.isArray(s.paras_original) ? s.paras_original : (Array.isArray(s.paras) ? s.paras : []))
        .filter(x => typeof x === 'string' && x);
      const title = showOrig && s.title_original ? s.title_original : s.title;
      const imgs = showImgs && Array.isArray(s.images)
        ? s.images.filter(im => im && /^https?:\/\//i.test(String(im.src || '')) && this._imgKey(im.src) !== skip)
        : [];
      let inner = '';
      for (let i = 0; i <= paras.length; i++) {
        for (const im of imgs) {
          if (Math.min(Math.max(0, Number(im.after) || 0), paras.length) !== i) continue;
          inner += this._sumFigHtml(im, oldPaper, showOrig && im.caption_original ? im.caption_original : im.caption);
        }
        if (i < paras.length) inner += `<p>${esc(paras[i])}</p>`;
      }
      if (!inner) return '';
      return `<section class="rss-full-sec">${title ? `<h2 class="rss-full-sec-title">${esc(title)}</h2>` : ''}<div class="rss-full-text">${inner}</div></section>`;
    }).join('');
    const notes = [];
    if (data.from_feed) notes.push(esc(String(t.from_feed).replace('{reason}', data.from_feed)));
    if (data.partial) notes.push(esc(t.partial_note));
    if (data.translated) notes.push(esc(t.translated));
    if (data.untranslated) {
      notes.push(esc(String(t.full_untranslated).replace('{n}', data.untranslated))
        + ` <button type="button" class="rss-sum-retry rss-full-retry" style="border:1px solid var(--divider-color,#555);background:transparent;color:var(--primary-color,#03a9f4);border-radius:6px;padding:2px 8px;font-size:11px;cursor:pointer;">${esc(t.full_retry)}</button>`);
    } else if (data.translation_warning && !data.translated && data.lang && data.lang !== 'it') {
      notes.push(`${esc(t.reason)}: ${esc(data.translation_warning)} <button type="button" class="rss-sum-retry rss-full-retry" style="border:1px solid var(--divider-color,#555);background:transparent;color:var(--primary-color,#03a9f4);border-radius:6px;padding:2px 8px;font-size:11px;cursor:pointer;">${esc(t.full_retry)}</button>`);
    }
    const srv = [data.version ? 'v' + data.version : null, data.build].filter(Boolean).join(' · ');
    html += `<div class="rss-full-foot">${notes.map(n => `<div class="rss-sum-note">${n}</div>`).join('')}`
      + (srv ? `<div class="rss-sum-note" style="opacity:0.55;">summarize.php ${esc(srv)}</div>` : '')
      + this._summaryStatsHtml(data, t) + '</div>';
    return html;
  }

  _stopFullProgress() {
    if (this._fullProgress) { this._fullProgress.stop(); this._fullProgress = null; }
    if (this._fullTicker) { clearInterval(this._fullTicker); this._fullTicker = null; }
  }

  _closeFullArticle() {
    this._stopFullProgress();
    if (this._fullAbort) { try { this._fullAbort.abort(); } catch {} this._fullAbort = null; }
    if (this._fullOverlay) { this._fullOverlay.remove(); this._fullOverlay = null; }
    if (this._summaryOverlay) this._summaryOverlay.classList.replace('rss-sum-parked', 'rss-sum-overlay');
  }

  // Sezioni: titoletto, poi frasi e immagini nell'ordine dell'articolo ("after" = frasi che precedono l'immagine).
  _summarySectionsHtml(secs) {
    const esc = (x) => this._escHtml(x);
    const oldPaper = this._isOldPaper();
    const showImgs = !(oldPaper && this._config.oldpaper_photos === 'no');
    const skip = this._summaryHeadImg ? this._imgKey(this._summaryHeadImg) : '';
    const fig = (im) => this._sumFigHtml(im, oldPaper);
    return secs.map((s) => {
      const sents = Array.isArray(s.sentences) ? s.sentences.filter(x => typeof x === 'string' && x) : [];
      const imgs = showImgs && Array.isArray(s.images)
        ? s.images.filter(im => im && /^https?:\/\//i.test(String(im.src || '')) && this._imgKey(im.src) !== skip)
        : [];
      let inner = '';
      for (let i = 0; i <= sents.length; i++) {
        for (const im of imgs) if (Math.min(Math.max(0, Number(im.after) || 0), sents.length) === i) inner += fig(im);
        if (i < sents.length) inner += `<p class="rss-sum-p">${esc(sents[i])}</p>`;
      }
      if (!inner) return '';
      return `<section class="rss-sum-sec">${s.title ? `<h3 class="rss-sum-sec-title">${esc(s.title)}</h3>` : ''}<div class="rss-sum-sec-body">${inner}</div></section>`;
    }).join('');
  }

  // Se il riassunto non si può ottenere (sito che blocca, paywall, server non
  // raggiungibile...) il popup non resta vuoto: mostra la descrizione che la
  // card aveva già, il motivo del problema, e il bottone per aprire l'articolo.
  _summaryFallbackHtml(article, err, t, prog = null) {
    const desc = this._cleanDescription(article.description);
    const reason = err && err.name === 'AbortError' ? 'timeout' : ((err && err.message) || '');
    return `<div class="rss-sum-unavail">${this._escHtml(t.unavailable)}</div>`
      + (desc ? `<div class="rss-sum-fallback-desc">${this._escHtml(desc)}</div>`
              + `<div class="rss-sum-note">${this._escHtml(t.fallback_note)}</div>` : '')
      + (reason ? `<div class="rss-sum-note">${this._escHtml(t.reason)}: ${this._escHtml(reason)}</div>` : '')
      + this._summaryStuckHtml(prog, t);
  }

  // Se la richiesta si è bloccata o è fallita: fin dove era arrivata (utile per capire cosa è lento).
  _summaryStuckHtml(prog, t) {
    if (this._config.summary_stats === false || !prog || !prog.stages) return '';
    const inner = this._summaryProgressHtml(Object.assign({}, prog, { state: 'error' }), t, { live: true });
    if (!inner) return '';
    const names = { fetch: t.st_fetch, extract: t.st_extract, summarize: t.st_summarize, place: t.st_place, translate: t.st_translate };
    const where = prog.stage && names[prog.stage] ? ' · ' + String(t.last_phase).replace('{stage}', names[prog.stage]) : '';
    return `<details class="rss-sum-stats" open><summary>${this._escHtml(t.stats + where)}</summary><div class="rss-sum-prog">${inner}</div></details>`;
  }

  // ── Statistiche del caricamento ──────────────────────────────────────────────
  // Mentre il server prepara il riassunto, la card gli chiede ogni ~0,6 s a che punto è (?progress=<codice>) e mostra le fasi
  // con i tempi: pagina, testo, riassunto, luogo e traduzione (frasi fatte, secondi a frase, token al secondo di Ollama).
  _newRid() {
    try { const a = new Uint8Array(8); crypto.getRandomValues(a); return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join(''); } catch {}
    let r = ''; for (let i = 0; i < 16; i++) r += Math.floor(Math.random() * 16).toString(16);
    return r;
  }

  _fmtSec(ms) {
    const v = Math.max(0, Number(ms) || 0) / 1000;
    const txt = v < 10 ? v.toFixed(1) : String(Math.round(v));
    return ['it', 'de', 'hu'].includes(this._getLang()) ? txt.replace('.', ',') : txt;
  }

  _fmtNum(n) {
    const txt = Number(n).toFixed(1);
    return ['it', 'de', 'hu'].includes(this._getLang()) ? txt.replace('.', ',') : txt;
  }

  _summaryLoadingHtml(t, elapsedMs, withStats) {
    return `<div class="rss-sum-loading"><span class="rss-sum-spinner"></span>${this._escHtml(t.loading)}`
      + (withStats ? ` <span class="rss-sum-elapsed">${this._fmtSec(elapsedMs)} s</span>` : '') + '</div>'
      + (withStats ? '<div class="rss-sum-prog"></div>' : '');
  }

  _startSummaryProgress(rid, onUpdate) {
    const base = this._summarizeFullUrl();
    const token = (this._config.feed_admin_token || '').trim();
    const url = base + (base.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(token) + '&progress=' + rid;
    const every = Math.max(30, Number(this._config.summary_poll_ms) || 600);
    let stopped = false, timer = null, ctrl = null, bad = 0, last = null;
    const tick = async () => {
      if (stopped) return;
      try {
        ctrl = new AbortController();
        const res = await fetch(url, { cache: 'no-store', signal: ctrl.signal });
        const d = await res.json();
        if (stopped) return;
        if (d && d.ok && d.state) { bad = 0; if (d.state !== 'waiting') { last = d; onUpdate(d); } }
        else if (++bad >= 2) { stopped = true; return; }     // server più vecchio, senza avanzamento: smette di chiedere
      } catch { if (stopped || ++bad >= 4) { stopped = true; return; } }
      if (!stopped) timer = setTimeout(tick, every);
    };
    timer = setTimeout(tick, Math.min(350, every));
    return { stop() { stopped = true; clearTimeout(timer); try { if (ctrl) ctrl.abort(); } catch {} }, last: () => last };
  }

  _stopSummaryProgress() {
    if (this._summaryProgress) { this._summaryProgress.stop(); this._summaryProgress = null; }
    if (this._summaryTicker) { clearInterval(this._summaryTicker); this._summaryTicker = null; }
  }

  // Le righe delle fasi. state = quanto ha scritto il server (in diretta) o le statistiche finali.
  _summaryProgressHtml(state, t, opts = {}) {
    const live = !!opts.live;
    const st = (state && state.stages) || {};
    const esc = (x) => this._escHtml(x);
    const fill = (tpl, o) => String(tpl).replace(/\{(\w+)\}/g, (m, k) => (o[k] !== undefined ? o[k] : m));
    const nowS = state && typeof state.now === 'number' ? state.now : null;
    const failed = !!state && state.state === 'error';
    const clock = nowS || (state && state.updated) || null;
    const names = { fetch: t.st_fetch, extract: t.st_extract, summarize: t.st_summarize, place: t.st_place, translate: t.st_translate };
    const rows = [];
    for (const id of ['fetch', 'extract', 'summarize', 'place', 'translate']) {
      const s = st[id];
      if (!s) continue;
      if (id === 'place' && !s.label) continue;                  // nessun luogo trovato: la riga non dice nulla
      let ico, ms = '';
      if (s.state === 'done') { ico = '<span class="rss-sum-ok">✓</span>'; ms = this._fmtSec(s.ms) + ' s'; }
      else if (s.state === 'skipped') { ico = '–'; }
      else if (failed) { ico = '<span class="rss-sum-bad">✕</span>'; if (clock && s.started) ms = this._fmtSec((clock - s.started) * 1000) + ' s'; }
      else { ico = '<span class="rss-sum-mini"></span>'; if (nowS && s.started) ms = this._fmtSec((nowS - s.started) * 1000) + ' s'; }
      let det = '';
      if (id === 'fetch') det = [s.bytes ? `${Math.max(1, Math.round(s.bytes / 1024))} KB` : '', s.host || ''].filter(Boolean).join(' · ');
      else if (id === 'extract') det = s.chars != null ? fill(t.n_chars, { n: Number(s.chars).toLocaleString(this._getLang()) }) : '';
      else if (id === 'summarize') det = s.sentences != null ? fill(t.n_sentences, { n: s.sentences }) : '';
      else if (id === 'place') det = s.label || '';
      else if (id === 'translate') {
        if (s.state === 'skipped') det = t.already_italian;
        else {
          // I servizi nell'ordine in cui si provano: "con il traduttore (ip:porta), poi Ollama (modello), poi Google"
          const chain = Array.isArray(s.chain) && s.chain.length ? s.chain : [s.provider, s.fallback].filter(Boolean);
          const lab = (e, first) => (e === 'ollama' ? (first ? t.with_ollama : t.then_ollama) + (s.model ? ` (${s.model})` : '')
            : (e === 'libre' ? (first ? t.with_libre : t.then_libre) + (s.endpoint ? ` (${s.endpoint})` : '')
              : (first ? t.with_google : t.then_google)));
          const prov = chain.map((e, i) => lab(e, i === 0)).join(', ');
          const fb = '';
          det = prov + fb + (s.total ? ` · ${fill(t.sentences_of, { done: s.done || 0, total: s.total })}` : '');
        }
      }
      rows.push(`<div class="rss-sum-prow ${esc(s.state)}"><span class="rss-sum-pico">${ico}</span><span class="rss-sum-plabel">${esc(names[id])}</span>`
        + `<span class="rss-sum-pdet">${esc(det)}</span><span class="rss-sum-pms">${esc(ms)}</span></div>`);
      if (id === 'translate' && s.state !== 'skipped') rows.push(this._summaryTranslateNotes(s, state, t, live, fill));
    }
    if (!live && state && state.total_ms) {
      rows.push(`<div class="rss-sum-prow rss-sum-total"><span class="rss-sum-pico"></span><span class="rss-sum-plabel">${esc(t.total)}</span><span class="rss-sum-pdet"></span><span class="rss-sum-pms">${esc(this._fmtSec(state.total_ms))} s</span></div>`);
    }
    return rows.join('');
  }

  // Sotto la riga della traduzione: barra, secondi a frase, tempo che manca, e dove va il tempo con Ollama.
  _summaryTranslateNotes(s, state, t, live, fill) {
    const esc = (x) => this._escHtml(x);
    const calls = s.calls || 0;
    const avg = calls ? (s.ms_sum || 0) / calls : 0;
    const running = s.state === 'running' && !(state && state.state === 'error');
    const left = Math.max(0, (s.total || 0) - (s.done || 0));
    const out = [];
    if (running && s.total) out.push(`<div class="rss-sum-bar"><div style="width:${Math.min(100, Math.round(((s.done || 0) / s.total) * 100))}%"></div></div>`);
    const parts = [];
    if (avg) {
      parts.push(fill(t.per_sentence, { s: this._fmtSec(avg) }));
      if (running) {
        parts.push(fill(t.remaining, { s: Math.round((left * avg) / 1000) }));
        if (s.limit_s) parts.push(fill(t.limit, { s: s.limit_s }));
      }
    }
    if (parts.length) out.push(`<div class="rss-sum-pnote">${esc(parts.join(' · '))}</div>`);
    // A questa velocità si arriva in tempo? Il server smette di tradurre oltre il tempo massimo: le frasi che mancano restano in originale.
    if (running && avg && s.limit_s && state && typeof state.now === 'number' && s.started) {
      if ((state.now - s.started) * 1000 + left * avg > s.limit_s * 1000) out.push(`<div class="rss-sum-pnote rss-sum-pwarn">${esc(t.will_exceed)}</div>`);
    }
    // Ollama: dove se ne va il tempo (lettura del testo, scrittura, token al secondo, caricamento del modello)
    const hasOllama = s.prompt_ms != null || s.gen_ms != null;
    const ref = live ? s.last : (calls && hasOllama ? { prompt_ms: (s.prompt_ms || 0) / calls, gen_ms: (s.gen_ms || 0) / calls } : null);
    if (ref && ref.prompt_ms != null && ref.gen_ms != null) {
      // In diretta si parla dell'ultima frase (token al secondo di quella chiamata); a fine lavoro, di medie su tutte.
      const tps = live ? (s.last && s.last.tokens_per_s) : (s.gen_ms ? (s.out_tokens || 0) / (s.gen_ms / 1000) : null);
      const bits = [fill(t.read_write, { r: this._fmtSec(ref.prompt_ms), w: this._fmtSec(ref.gen_ms) })];
      if (tps) bits.push(fill(t.tokens_s, { n: this._fmtNum(tps) }));
      if ((s.load_ms || 0) >= 500) bits.push(fill(t.load_model, { s: this._fmtSec(s.load_ms) }));
      out.push(`<div class="rss-sum-pnote">${esc((live ? '' : t.avg_prefix + ': ') + bits.join(' · '))}</div>`);
    }
    const cnt = [];
    if (s.cache) cnt.push(fill(t.from_cache, { n: s.cache }));
    if (s.local_it) cnt.push(fill(t.already_it, { n: s.local_it }));
    if (s.errors) cnt.push(fill(t.failed, { n: s.errors }));
    if (s.timeout) cnt.push(fill(t.timed_out, { n: s.timeout }));
    if (cnt.length) out.push(`<div class="rss-sum-pnote${(s.errors || s.timeout) ? ' rss-sum-pwarn' : ''}">${esc(cnt.join(' · '))}</div>`);
    return out.join('');
  }

  // A fine lavoro: "Statistiche · 41 s", chiuso; si apre con un tocco.
  _summaryStatsHtml(data, t) {
    if (this._config.summary_stats === false || !data || !data.stats || !data.stats.stages) return '';
    const inner = this._summaryProgressHtml({ stages: data.stats.stages, total_ms: data.stats.total_ms }, t, { live: false });
    if (!inner) return '';
    const head = `${t.stats} · ${this._fmtSec(data.stats.total_ms)} s${data.cached ? ` (${t.from_cache_run})` : ''}`;
    return `<details class="rss-sum-stats"><summary>${this._escHtml(head)}</summary><div class="rss-sum-prog">${inner}</div></details>`;
  }

  // Titolo del popup: titolo, luogo tra parentesi (se il server lo ha trovato) e testata.
  // Il luogo non si aggiunge se il titolo lo contiene già per intero ("Frana a Longarone, BL").
  _summaryTitleHtml(titleMain, publication, location) {
    const label = location && typeof location.label === 'string' ? location.label.trim() : '';
    const show = label && this._config.summary_location !== false && !String(titleMain).toLowerCase().includes(label.toLowerCase());
    return `${this._escHtml(titleMain)}${show ? ` <span class="rss-sum-place">(${this._escHtml(label)})</span>` : ''}`
      + `${publication ? ` <span class="rss-sum-pub">– ${this._escHtml(publication)}</span>` : ''}`;
  }

  _openSummaryPopup(article) {
    this._closeSummaryPopup();
    this._ensureSummaryStyles();
    const t = this._t().summary;

    const provider = this._providerLabel(article);
    const isAggregator = /google/i.test(String(provider || ''));
    const { main: titleMain, publication } = isAggregator
      ? this._splitAggregatorTitle(article)
      : { main: article.title, publication: null };
    const topic = this._topicLabel(article);
    const meta = [
      `<span style="font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:${this._escHtml(this._categoryColor(article))};">${this._escHtml(topic)}</span>`,
    ];
    if (provider && String(provider).toLowerCase() !== String(topic).toLowerCase()) {
      meta.push(`<span style="font-weight:600;">${this._escHtml(provider)}</span>`);
    }
    meta.push(`<span>${this._escHtml(this._formatDate(article.pubDate))}</span>`);
    // Modalità oldpaper: testata piccola in cima e foto dell'articolo sotto il titolo.
    const oldPaper = this._isOldPaper();
    const opImg = oldPaper && this._config.oldpaper_photos !== 'no' ? this._resolveArticleImage(article) : '';
    const opTop = oldPaper
      ? `<div class="rss-op-sum-top"><span class="rss-op-sum-mast">${this._escHtml(this._oldPaperMasthead())}</span><span>${this._escHtml(this._t().op.summary)}</span></div>`
      : '';
    this._summaryHeadImg = opImg || '';
    const opPhoto = opImg
      ? `<div class="rss-op-photo rss-op-sum-photo"><img src="${this._escHtml(opImg)}" alt="" onerror="this.parentNode.style.display='none'"/></div>`
      : '';
    const overlay = document.createElement('div');
    overlay.className = 'rss-sum-overlay';
    this._applyOldPaperAttrs(overlay, oldPaper);
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `
      <div class="rss-sum-box">
        <div class="rss-sum-head">
          ${opTop}
          <div class="rss-sum-meta">${meta.join('<span style="opacity:0.4;">·</span>')}</div>
          <div class="rss-sum-title">${this._summaryTitleHtml(titleMain, publication, null)}</div>
          ${opPhoto}
        </div>
        <div class="rss-sum-body"><div class="rss-sum-loading"><span class="rss-sum-spinner"></span>${this._escHtml(t.loading)}</div></div>
        <div class="rss-sum-actions">
          <button type="button" class="rss-sum-btn rss-sum-btn-secondary rss-sum-close">${this._escHtml(t.close)}</button>
          <button type="button" class="rss-sum-btn rss-sum-btn-secondary rss-sum-full">${this._escHtml(t.full_open)}</button>
          <button type="button" class="rss-sum-btn rss-sum-btn-primary rss-sum-open">${this._escHtml(t.open)} ↗</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    this._summaryOverlay = overlay;

    overlay.addEventListener('click', (ev) => { if (ev.target === overlay) this._closeSummaryPopup(); });
    overlay.querySelector('.rss-sum-close').addEventListener('click', () => this._closeSummaryPopup());
    // Il bottone chiama _handleLinkClick direttamente dentro il click (senza
    // await in mezzo): serve perché i browser lasciano aprire una finestra
    // solo in risposta diretta a un gesto dell'utente.
    overlay.querySelector('.rss-sum-open').addEventListener('click', () => {
      this._handleLinkClick(article.link);
      this._closeSummaryPopup();
    });
    // Esc (e il tasto Indietro dell'app) chiude prima l'articolo intero, poi il riassunto. La chiusura
    // dell'articolo intero è rimandata di un attimo: l'app, subito dopo l'Esc, tocca da sola il bottone
    // di chiusura della pagina in primo piano, e così non chiude anche il riassunto sotto.
    this._summaryKeyHandler = (ev) => {
      if (ev.key !== 'Escape') return;
      if (this._fullOverlay) { const fo = this._fullOverlay; setTimeout(() => { if (this._fullOverlay === fo) this._closeFullArticle(); }, 0); return; }
      this._closeSummaryPopup();
    };
    const fullCtx = {
      meta: meta.join('<span style="opacity:0.4;">·</span>'),
      titleHtml: this._summaryTitleHtml(titleMain, publication, null),
    };
    const openFull = () => this._openFullArticle(article, fullCtx);
    overlay.querySelector('.rss-sum-full').addEventListener('click', openFull);
    document.addEventListener('keydown', this._summaryKeyHandler);

    const body = overlay.querySelector('.rss-sum-body');
    // Un tocco sul testo del riassunto (non su bottoni, link o statistiche) apre l'articolo intero.
    body.addEventListener('click', (ev) => {
      if (!body.classList.contains('rss-sum-clickable')) return;
      if (ev.target.closest('button, a, details, summary, input, select')) return;
      openFull();
    });
    // Il caricamento è una funzione perché il bottone "Riprova la traduzione"
    // deve poterlo rifare senza chiudere e riaprire il popup.
    const load = (retry = false) => {
      this._stopSummaryProgress();
      const withStats = this._config.summary_stats !== false;
      const rid = withStats ? this._newRid() : '';
      const startedAt = Date.now();
      body.innerHTML = this._summaryLoadingHtml(t, 0, withStats);
      if (withStats) {
        // Le fasi arrivano dal server mentre lavora; il contatore dei secondi corre da solo, sempre.
        const paint = (d) => {
          const box = body.querySelector('.rss-sum-prog');
          if (box && this._summaryOverlay === overlay) box.innerHTML = this._summaryProgressHtml(d, t, { live: true });
        };
        this._summaryProgress = this._startSummaryProgress(rid, paint);
        this._summaryTicker = setInterval(() => {
          const el = body.querySelector('.rss-sum-elapsed');
          if (el) el.textContent = this._fmtSec(Date.now() - startedAt) + ' s';
        }, 250);
      }
      const ctrl = new AbortController();
      this._summaryAbort = ctrl;
      const timer = setTimeout(() => ctrl.abort(), 50000);
      this._fetchSummary(article.link, ctrl.signal, retry, rid)
        .then((data) => {
          this._stopSummaryProgress();
          if (this._summaryOverlay !== overlay) return;
          body.innerHTML = this._summaryBodyHtml(data, t) + `<div class="rss-sum-note rss-sum-full-hint">${this._escHtml(t.full_hint)}</div>`;
          body.classList.add('rss-sum-clickable');
          // Il luogo di cui parla l'articolo, dopo il titolo (il server lo ricava dal testo originale)
          const titleEl = overlay.querySelector('.rss-sum-title');
          if (titleEl) titleEl.innerHTML = this._summaryTitleHtml(titleMain, publication, data.location);
          const retryBtn = body.querySelector('.rss-sum-retry');
          if (retryBtn) retryBtn.addEventListener('click', () => load(true));
        })
        .catch((err) => {
          const lastProg = this._summaryProgress ? this._summaryProgress.last() : null;
          this._stopSummaryProgress();
          if (this._summaryOverlay === overlay) body.innerHTML = this._summaryFallbackHtml(article, err, t, lastProg);
        })
        .finally(() => clearTimeout(timer));
    };
    load();
  }

  _handleLinkClick(url) {
    // Android Companion App – native in-app browser
    if (window.externalApp?.openExternalUrl) {
      window.externalApp.openExternalUrl(url);
      return;
    }
    // Desktop: centered popup window; mobile browsers/iOS: new tab (platform limitation)
    const w = Math.min(window.screen.width, 520);
    const h = Math.min(window.screen.height, 900);
    const left = Math.round((window.screen.width - w) / 2);
    const top  = Math.round((window.screen.height - h) / 2);
    window.open(
      url, 'rss_article',
      `width=${w},height=${h},left=${left},top=${top},` +
      'toolbar=no,menubar=no,scrollbars=yes,resizable=yes'
    );
  }

  _render() {
    const { title, card_height } = this._config;
    this.innerHTML = `
      <ha-card>
        <style>
          .rss-inner{padding:12px 16px;}
          .rss-header{display:flex;flex-direction:column;gap:6px;margin-bottom:8px;}
          .rss-header-top{display:flex;align-items:center;justify-content:space-between;gap:8px;}
          .rss-title{font-size:24px;font-weight:400;margin-bottom:0;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
          .rss-settings-btn{flex-shrink:0;display:flex;align-items:center;justify-content:center;width:32px;height:32px;padding:0;border:none;border-radius:50%;background:transparent;color:var(--secondary-text-color);cursor:pointer;-webkit-tap-highlight-color:transparent;}
          .rss-settings-btn:hover{background:var(--secondary-background-color);color:var(--primary-text-color);}
          .rss-settings-btn[hidden]{display:none;}
          .rss-settings-btn svg{width:20px;height:20px;fill:currentColor;}
          .rss-version{font-size:10px;color:var(--secondary-text-color);opacity:0.55;white-space:nowrap;align-self:flex-end;}
          .rss-source-filter-wrap,.rss-topic-filter-wrap{position:relative;flex:1;min-width:0;}
          .rss-source-filter-btn,.rss-topic-filter-btn{display:flex;align-items:center;gap:6px;width:100%;max-width:100%;padding:4px 8px;font-size:12px;border-radius:6px;border:1px solid var(--divider-color);background:var(--card-background-color);color:var(--primary-text-color);cursor:pointer;-webkit-tap-highlight-color:transparent;}
          .rss-source-filter-btn-dot,.rss-topic-filter-btn-dot{width:9px;height:9px;border-radius:50%;flex-shrink:0;background:var(--secondary-text-color);}
          .rss-source-filter-btn-label,.rss-topic-filter-btn-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0;text-align:left;}
          .rss-source-filter-btn-caret,.rss-topic-filter-btn-caret{flex-shrink:0;opacity:0.6;font-size:9px;}
          .rss-source-filter-menu,.rss-topic-filter-menu{position:absolute;top:calc(100% + 4px);min-width:150px;max-width:min(240px,80vw);max-height:280px;overflow-y:auto;background:var(--card-background-color);border:1px solid var(--divider-color);border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,0.35);z-index:20;padding:4px 0;}
          .rss-source-filter-menu{left:0;}
          .rss-topic-filter-menu{right:0;}
          .rss-source-filter-menu[hidden],.rss-topic-filter-menu[hidden]{display:none;}
          .rss-source-filter-scroll-hint,.rss-topic-filter-scroll-hint{position:sticky;bottom:4px;display:block;width:100%;box-sizing:border-box;padding-right:10px;text-align:right;pointer-events:none;opacity:0;transition:opacity .15s ease;}
          .rss-source-filter-scroll-hint::after,.rss-topic-filter-scroll-hint::after{content:'▾';display:inline-flex;align-items:center;justify-content:center;width:32px;height:20px;border-radius:5px;background:rgba(255,255,255,0.55);color:#000;font-size:19px;font-weight:700;line-height:1;}
          .rss-source-filter-scroll-hint.visible,.rss-topic-filter-scroll-hint.visible{opacity:1;}
          .rss-source-filter-option,.rss-topic-filter-option{display:flex;align-items:center;gap:8px;padding:9px 12px;font-size:13px;color:var(--primary-text-color);cursor:pointer;-webkit-tap-highlight-color:transparent;}
          .rss-source-filter-option:hover,.rss-source-filter-option:active,.rss-topic-filter-option:hover,.rss-topic-filter-option:active{background:var(--secondary-background-color);}
          .rss-source-filter-option.selected,.rss-topic-filter-option.selected{font-weight:700;}
          .rss-source-filter-dot,.rss-topic-filter-dot{width:10px;height:10px;border-radius:50%;flex-shrink:0;background:var(--secondary-text-color);}
          .rss-source-stat-badge{margin-left:auto;font-size:10px;font-family:monospace;opacity:0.65;white-space:nowrap;padding-left:4px;}
          .rss-source-stat-badge--warn{color:var(--error-color,#f44336);opacity:0.9;font-weight:700;}
          .rss-source-ghost{border-top:1px solid var(--divider-color);}
          .rss-filters-row{display:flex;align-items:center;gap:6px;width:100%;}
          .rss-articles{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,var(--rss-col-min,380px)),1fr));column-gap:24px;}
          /* Nelle file della griglia le notizie si allungano alla più alta: lo spazio in più va in fondo, non in mezzo alla notizia */
          .rss-articles .rss-article-row>div{flex:0 0 auto!important;}
          /* Con più colonne le immagini sono tutte 16:9 (ritagliate): le file restano in ordine anche con immagini di forme diverse */
          .rss-articles.rss-multicol .rss-article-row img{aspect-ratio:16/9;object-fit:cover;}
          .rss-scroll{overflow-y:scroll;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:var(--divider-color) transparent;}
          .rss-article-row,.rss-article-row *{-webkit-user-select:none!important;-moz-user-select:none!important;user-select:none!important;-webkit-touch-callout:none!important;}
          ${OLDPAPER_VARS_CSS}
          ha-card.rss-op{display:block;background-color:var(--op-paper);background-image:radial-gradient(ellipse at center,transparent 55%,color-mix(in srgb,var(--op-edge) 70%,transparent) 100%),var(--op-noise);color:var(--op-ink);border-radius:2px;}
          .rss-op .rss-title-el{display:none;}
          .rss-op .rss-version,.rss-op .rss-settings-btn{color:var(--op-mute);}
          .rss-op .rss-settings-btn:hover{background:transparent;color:var(--op-ink);}
          .rss-op .rss-source-filter-btn,.rss-op .rss-topic-filter-btn{background:transparent;border:1px solid var(--op-ink);border-radius:0;color:var(--op-ink);font-family:var(--op-body);text-transform:uppercase;letter-spacing:.08em;}
          .rss-op .rss-scroll{scrollbar-color:var(--op-edge) transparent;}
          .rss-articles.rss-op-articles{display:block;columns:var(--rss-op-col,230px);column-gap:12px;}
          .rss-op-mast{column-span:all;text-align:center;border-bottom:4px double var(--op-ink);padding-bottom:6px;margin-bottom:10px;color:var(--op-ink);}
          .rss-op-name{font-family:var(--op-mast);font-size:clamp(34px,7vw,80px);line-height:1;}
          .rss-op[data-op-font="macchina"] .rss-op-name{text-transform:uppercase;letter-spacing:.04em;font-size:clamp(26px,5vw,56px);}
          .rss-op-sub{display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px 14px;border-top:1px solid var(--op-ink);margin-top:6px;padding-top:4px;font-family:var(--op-body);font-size:12px;text-transform:uppercase;letter-spacing:.12em;}
          .rss-op-empty{column-span:all;padding:20px;text-align:center;font-family:var(--op-body);font-style:italic;color:var(--op-mute);}
          .rss-op-item{break-inside:avoid;-webkit-column-break-inside:avoid;display:flex;flex-direction:column;gap:5px;margin:0 0 12px;padding:8px 9px 9px;border:1.5px solid var(--op-ink);color:var(--op-ink);font-family:var(--op-body);cursor:pointer;-webkit-tap-highlight-color:transparent;box-sizing:border-box;}
          .rss-op-item:hover{background-color:color-mix(in srgb,var(--op-ink) 6%,transparent);}
          .rss-op-src{display:flex;justify-content:space-between;gap:8px;font-size:10.5px;text-transform:uppercase;letter-spacing:.14em;color:var(--op-mute);border-bottom:1px solid var(--op-ink);padding-bottom:3px;}
          .rss-op-h{font-family:var(--op-head);font-weight:900;line-height:1.04;color:var(--op-ink);font-size:calc(var(--rss-op-title,15px) * 1.3);word-break:break-word;}
          .rss-op[data-op-font="macchina"] .rss-op-h{font-weight:400;}
          .rss-op-pub{font-family:var(--op-body);font-style:italic;font-weight:400;font-size:.75em;color:var(--op-mute);}
          .rss-op-orig{font-style:italic;font-size:12px;color:var(--op-mute);}
          .rss-op-d{font-size:var(--rss-op-desc,13.5px);line-height:1.32;text-align:justify;hyphens:auto;color:var(--op-ink2);}
          .rss-op-d::first-letter{font-family:var(--op-fat);font-size:1.9em;float:left;line-height:.85;padding:3px 4px 0 0;color:var(--op-ink);}
          .rss-op-more{font-size:11px;text-transform:uppercase;letter-spacing:.14em;text-align:right;margin-top:auto;}
          .rss-op-visited .rss-op-h{opacity:.55;}
          .rss-op-v1 .rss-op-h{text-align:center;text-transform:uppercase;font-size:calc(var(--rss-op-title,15px) * 1.4);}
          .rss-op-v2 .rss-op-h{font-family:var(--op-fat);font-weight:400;font-size:calc(var(--rss-op-title,15px) * 1.6);}
          .rss-op-v3{border-width:4px;border-style:double;}
          .rss-op-v3 .rss-op-h{text-align:center;}
          .rss-op-v4 .rss-op-h{background:var(--op-ink);color:var(--op-paper);padding:5px 6px 6px;text-align:center;text-transform:uppercase;letter-spacing:.03em;font-size:calc(var(--rss-op-title,15px) * 1.15);}
          .rss-op-v4 .rss-op-pub{color:var(--op-paper);}
          .rss-op-v5 .rss-op-h{font-family:var(--op-body);font-style:italic;font-weight:700;font-size:calc(var(--rss-op-title,15px) * 1.35);}
          .rss-op-v6{border-style:dashed;}
          .rss-op-v6 .rss-op-h{text-align:center;text-transform:uppercase;letter-spacing:.06em;font-size:calc(var(--rss-op-title,15px) * 1.1);border-top:2px solid var(--op-ink);border-bottom:2px solid var(--op-ink);padding:3px 0;}
          .rss-op-lead{column-span:all;border-width:3px;display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);grid-template-areas:"src src" "h h" "orig orig" "photo d" "photo origd" "photo more";gap:6px 16px;margin-bottom:14px;}
          .rss-op-lead .rss-op-photo img{max-height:340px;object-fit:cover;}
          .rss-op-lead>.rss-op-src{grid-area:src;} .rss-op-lead>.rss-op-h{grid-area:h;} .rss-op-lead>.rss-op-photo{grid-area:photo;align-self:start;}
          .rss-op-lead>.rss-op-d{grid-area:d;font-size:calc(var(--rss-op-desc,13.5px) * 1.15);} .rss-op-lead>.rss-op-more{grid-area:more;align-self:end;}
          .rss-op-lead>.rss-op-orig:not(:has(~ .rss-op-photo)){grid-area:orig;} .rss-op-lead>.rss-op-photo~.rss-op-orig{grid-area:origd;}
          .rss-op-lead .rss-op-h{font-family:var(--op-fat);font-weight:400;font-size:calc(var(--rss-op-title,15px) * 2.6);text-align:center;line-height:1;}
          .rss-op-lead:not(:has(.rss-op-photo)){grid-template-columns:minmax(0,1fr);grid-template-areas:"src" "h" "orig" "d" "origd" "more";}
          @media (max-width:640px){.rss-op-lead{grid-template-columns:minmax(0,1fr);grid-template-areas:"src" "h" "orig" "photo" "d" "origd" "more";}.rss-op-lead .rss-op-h{font-size:calc(var(--rss-op-title,15px) * 1.9);}}
        </style>
        <div class="rss-inner">
          <div class="rss-header">
            <div class="rss-header-top">
              <div class="rss-title-el"></div>
              <div class="rss-version">${CARD_VERSION}</div>
              <button type="button" class="rss-settings-btn" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12,15.5A3.5,3.5 0 0,1 8.5,12A3.5,3.5 0 0,1 12,8.5A3.5,3.5 0 0,1 15.5,12A3.5,3.5 0 0,1 12,15.5M19.43,12.97C19.47,12.65 19.5,12.33 19.5,12C19.5,11.67 19.47,11.34 19.43,11L21.54,9.37C21.73,9.22 21.78,8.95 21.66,8.73L19.66,5.27C19.54,5.05 19.27,4.96 19.05,5.05L16.56,6.05C16.04,5.66 15.5,5.32 14.87,5.07L14.5,2.42C14.46,2.18 14.25,2 14,2H10C9.75,2 9.54,2.18 9.5,2.42L9.13,5.07C8.5,5.32 7.96,5.66 7.44,6.05L4.95,5.05C4.73,4.96 4.46,5.05 4.34,5.27L2.34,8.73C2.21,8.95 2.27,9.22 2.46,9.37L4.57,11C4.53,11.34 4.5,11.67 4.5,12C4.5,12.33 4.53,12.65 4.57,12.97L2.46,14.63C2.27,14.78 2.21,15.05 2.34,15.27L4.34,18.73C4.46,18.95 4.73,19.03 4.95,18.95L7.44,17.94C7.96,18.34 8.5,18.68 9.13,18.93L9.5,21.58C9.54,21.82 9.75,22 10,22H14C14.25,22 14.46,21.82 14.5,21.58L14.87,18.93C15.5,18.67 16.04,18.34 16.56,17.94L19.05,18.95C19.27,19.03 19.54,18.95 19.66,18.73L21.66,15.27C21.78,15.05 21.73,14.78 21.54,14.63L19.43,12.97Z"/></svg></button>
            </div>
            <div class="rss-filters-row">
              <div class="rss-source-filter-wrap">
                <button type="button" class="rss-source-filter-btn">
                  <span class="rss-source-filter-btn-dot"></span>
                  <span class="rss-source-filter-btn-label"></span>
                  <span class="rss-source-filter-btn-caret">▾</span>
                </button>
                <div class="rss-source-filter-menu" hidden></div>
              </div>
              <div class="rss-topic-filter-wrap">
                <button type="button" class="rss-topic-filter-btn">
                  <span class="rss-topic-filter-btn-dot"></span>
                  <span class="rss-topic-filter-btn-label"></span>
                  <span class="rss-topic-filter-btn-caret">▾</span>
                </button>
                <div class="rss-topic-filter-menu" hidden></div>
              </div>
            </div>
          </div>
          <div class="rss-diag"></div>
          <div class="rss-scroll"><div class="rss-articles"></div></div>
        </div>

      </ha-card>`;
    this._initialized = true;

    const settingsBtn = this.querySelector('.rss-settings-btn');
    if (settingsBtn) {
      settingsBtn.title = this._st().open;
      settingsBtn.setAttribute('aria-label', this._st().open);
      settingsBtn.addEventListener('click', (ev) => { ev.stopPropagation(); this._openSettings(); });
    }
    this._syncSettingsBtn();

    // Salva la posizione di scroll mentre l'utente scorre (con un piccolo
    // debounce: non ha senso scrivere su localStorage ad ogni pixel). Il
    // listener va riattaccato qui perché _render() sostituisce tutto
    // l'innerHTML della card, quindi anche il nodo .rss-scroll è nuovo.
    const scrollElForSave = this.querySelector('.rss-scroll');
    if (scrollElForSave) {
      scrollElForSave.addEventListener('scroll', () => {
        clearTimeout(this._scrollSaveTimer);
        this._scrollSaveTimer = setTimeout(() => {
          const anchor = this._findScrollAnchor(scrollElForSave);
          // scrollTop resta salvato come ripiego, per quando la notizia
          // "ancora" non si trova più (bloccata nel frattempo, o cache del
          // server aggiornata prima che la card si riaprisse).
          this._savePersistedState({
            scrollTop: scrollElForSave.scrollTop,
            anchorLink: anchor ? anchor.link : null,
            anchorOffset: anchor ? anchor.offset : 0,
            scrollSavedAt: Date.now(),
          });
        }, 400);
      }, { passive: true });
    }

    const filterBtn = this.querySelector('.rss-source-filter-btn');
    const filterMenu = this.querySelector('.rss-source-filter-menu');
    if (filterBtn && filterMenu) {
      filterBtn.addEventListener('click', async (ev) => {
        ev.stopPropagation();
        if (filterMenu.hidden) {
          // Aspetta stats fresche prima di aprire: i badge sono già pronti
          // alla prima apertura, senza lampeggio di aggiornamento successivo.
          await this._loadSourceStats(true);
          this._populateSourceFilter();
          filterMenu.hidden = false;
          this._updateFilterScrollHint();
        } else {
          filterMenu.hidden = true;
        }
      });
    }
    // Indicatore "ci sono altre fonti sotto": un solo listener di scroll sul
    // menu per istanza (stesso motivo del listener di chiusura sotto).
    if (!this._boundFilterMenuScroll) {
      this._boundFilterMenuScroll = () => this._updateFilterScrollHint();
    }
    if (filterMenu) {
      filterMenu.removeEventListener('scroll', this._boundFilterMenuScroll);
      filterMenu.addEventListener('scroll', this._boundFilterMenuScroll);
    }

    // Filtro argomenti: stessa logica del filtro fonti, ma senza bisogno di
    // ricaricare statistiche dal server (i topic vengono già dagli articoli
    // che la card ha già in memoria).
    const topicBtn = this.querySelector('.rss-topic-filter-btn');
    const topicMenu = this.querySelector('.rss-topic-filter-menu');
    if (topicBtn && topicMenu) {
      topicBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (topicMenu.hidden) {
          this._populateTopicFilter();
          topicMenu.hidden = false;
          this._updateTopicFilterScrollHint();
        } else {
          topicMenu.hidden = true;
        }
      });
    }
    if (!this._boundTopicFilterMenuScroll) {
      this._boundTopicFilterMenuScroll = () => this._updateTopicFilterScrollHint();
    }
    if (topicMenu) {
      topicMenu.removeEventListener('scroll', this._boundTopicFilterMenuScroll);
      topicMenu.addEventListener('scroll', this._boundTopicFilterMenuScroll);
    }

    // Click fuori dal menu -> chiudi. Un solo listener sul document per
    // istanza (rimosso e riaggiunto a ogni _render per evitare che si
    // accumulino più listener quando la card viene ri-renderizzata).
    if (!this._boundCloseFilterMenu) {
      this._boundCloseFilterMenu = (ev) => {
        const wrap = this.querySelector('.rss-source-filter-wrap');
        const menu = this.querySelector('.rss-source-filter-menu');
        if (wrap && menu && !menu.hidden && !wrap.contains(ev.target)) menu.hidden = true;
        const tWrap = this.querySelector('.rss-topic-filter-wrap');
        const tMenu = this.querySelector('.rss-topic-filter-menu');
        if (tWrap && tMenu && !tMenu.hidden && !tWrap.contains(ev.target)) tMenu.hidden = true;
      };
    }
    document.removeEventListener('click', this._boundCloseFilterMenu);
    document.addEventListener('click', this._boundCloseFilterMenu);

    // Ricalcola l'altezza automatica quando cambia lo spazio disponibile:
    // rotazione schermo, ridimensionamento finestra su PC, apertura/
    // chiusura della sidebar di Home Assistant (che in genere scatena
    // comunque un resize della finestra). Stesso pattern bind-once di
    // sopra: un solo listener per istanza, tolto e rimesso a ogni render.
    if (!this._boundAutoHeight) {
      this._boundAutoHeight = () => {
        if (this._config.auto_height) this._applyAutoHeight();
      };
    }
    window.removeEventListener('resize', this._boundAutoHeight);
    window.addEventListener('resize', this._boundAutoHeight);
    // Al primo render la posizione della card sulla pagina può non essere
    // ancora definitiva (altre card/immagini sopra ancora in caricamento):
    // un ricalcolo singolo poco dopo copre questo caso senza dover legare
    // altri listener permanenti.
    if (this._config.auto_height) {
      setTimeout(() => this._applyAutoHeight(), 300);
    }
    this._watchLayout();
  }

  // ── Impostazioni dall'ingranaggio ───────────────────────────────────────────
  // L'ingranaggio apre lo stesso editor della modifica plancia in un popup. "Salva"
  // legge la config della plancia, ritrova questa card e la sostituisce, poi salva
  // la plancia: niente modalità modifica. Salvare una plancia richiede un admin,
  // quindi agli altri utenti l'ingranaggio non viene mostrato.
  _st() {
    return { ...RSS_LOCALES.en.settings, ...(getLocale(this._getLang()).settings || {}) };
  }

  _canEditSettings() {
    return !!(this._hass && this._hass.user && this._hass.user.is_admin && this._rawConfig);
  }

  _syncSettingsBtn() {
    const b = this.querySelector('.rss-settings-btn');
    if (b) b.hidden = !this._canEditSettings();
  }

  // Plancia corrente dall'indirizzo: /dashboard-news/0 -> "dashboard-news";
  // la plancia predefinita (/lovelace/...) si chiede senza url_path.
  _dashboardUrlPath() {
    const seg = (window.location.pathname || '').split('/').filter(Boolean)[0] || '';
    return (!seg || seg === 'lovelace') ? null : decodeURIComponent(seg);
  }

  // Cerca la card dentro la config della plancia (viste, sezioni, stack, ...).
  // Ritorna { parent, key } della card uguale alla config attuale; se non c'è
  // una uguale ma nella plancia c'è una sola rss-news-card, ritorna quella.
  _findCardInDashboard(lov) {
    const type = this._rawConfig.type;
    const target = stableStringify(this._rawConfig);
    const exact = [], all = [];
    const walk = (node) => {
      if (!node || typeof node !== 'object') return;
      for (const key of Object.keys(node)) {
        const v = node[key];
        if (v && typeof v === 'object') {
          if (!Array.isArray(v) && v.type === type) {
            all.push({ parent: node, key });
            if (stableStringify(v) === target) exact.push({ parent: node, key });
          }
          walk(v);
        }
      }
    };
    walk(lov);
    if (exact.length) return exact[0];
    if (all.length === 1) return all[0];
    return null;
  }

  _ensureSettingsStyles() {
    this._ensureSummaryStyles();
    if (document.getElementById('rss-settings-modal-style')) return;
    const style = document.createElement('style');
    style.id = 'rss-settings-modal-style';
    style.textContent = `
      .rss-set-box{max-width:640px;max-height:92vh;}
      .rss-set-head{display:flex;align-items:center;gap:8px;padding:14px 12px 10px 18px;border-bottom:1px solid var(--divider-color,rgba(255,255,255,0.12));flex-shrink:0;}
      .rss-set-head .rss-sum-title{flex:1;}
      .rss-set-x{width:36px;height:36px;border:none;border-radius:50%;background:transparent;color:var(--secondary-text-color,#aaa);font-size:22px;line-height:1;cursor:pointer;}
      .rss-set-x:hover{background:var(--secondary-background-color,rgba(255,255,255,0.08));}
      .rss-set-body{overflow-y:auto;-webkit-overflow-scrolling:touch;flex:1;min-height:60px;}
      .rss-set-actions{align-items:center;}
      .rss-set-msg{flex:1;font-size:12px;color:var(--error-color,#f44336);}
      .rss-sum-btn:disabled{opacity:0.6;cursor:default;}
    `;
    document.head.appendChild(style);
  }

  _openSettings() {
    if (this._settingsOverlay || !this._canEditSettings()) return;
    this._ensureSettingsStyles();
    const t = this._st();
    let draft = { ...this._rawConfig };

    const overlay = document.createElement('div');
    overlay.className = 'rss-sum-overlay';
    overlay.innerHTML = `
      <div class="rss-sum-box rss-set-box" role="dialog" aria-modal="true">
        <div class="rss-set-head">
          <div class="rss-sum-title"></div>
          <button type="button" class="rss-set-x">×</button>
        </div>
        <div class="rss-set-body"></div>
        <div class="rss-sum-actions rss-set-actions">
          <div class="rss-set-msg"></div>
          <button type="button" class="rss-sum-btn rss-sum-btn-secondary rss-set-cancel"></button>
          <button type="button" class="rss-sum-btn rss-sum-btn-primary rss-set-save"></button>
        </div>
      </div>`;
    overlay.querySelector('.rss-sum-title').textContent = t.title;
    overlay.querySelector('.rss-set-x').setAttribute('aria-label', t.cancel);
    const cancelBtn = overlay.querySelector('.rss-set-cancel');
    const saveBtn = overlay.querySelector('.rss-set-save');
    const msg = overlay.querySelector('.rss-set-msg');
    cancelBtn.textContent = t.cancel;
    saveBtn.textContent = t.save;

    const editor = document.createElement('rss-news-card-editor');
    // Prima hass (l'editor sceglie la lingua quando si disegna), poi la config.
    editor.hass = this._hass;
    editor.setConfig(draft);
    editor.addEventListener('config-changed', (ev) => {
      ev.stopPropagation();
      if (ev.detail && ev.detail.config) draft = { ...ev.detail.config };
    });
    overlay.querySelector('.rss-set-body').appendChild(editor);

    const close = () => this._closeSettings();
    overlay.querySelector('.rss-set-x').addEventListener('click', close);
    cancelBtn.addEventListener('click', close);
    saveBtn.addEventListener('click', async () => {
      saveBtn.disabled = true; cancelBtn.disabled = true;
      saveBtn.textContent = t.saving;
      msg.textContent = '';
      try {
        const newCfg = { ...draft, type: this._rawConfig.type };
        await this._saveConfigToDashboard(newCfg);
        close();
        this.setConfig(newCfg);
      } catch (e) {
        msg.textContent = (e && e.message) ? e.message : String(e);
        saveBtn.disabled = false; cancelBtn.disabled = false;
        saveBtn.textContent = t.save;
      }
    });
    this._settingsKeyHandler = (ev) => { if (ev.key === 'Escape') close(); };
    document.addEventListener('keydown', this._settingsKeyHandler);

    document.body.appendChild(overlay);
    this._settingsOverlay = overlay;
    this._settingsEditor = editor;
  }

  _closeSettings() {
    if (this._settingsKeyHandler) {
      document.removeEventListener('keydown', this._settingsKeyHandler);
      this._settingsKeyHandler = null;
    }
    if (this._settingsOverlay) { this._settingsOverlay.remove(); this._settingsOverlay = null; }
    this._settingsEditor = null;
  }

  async _saveConfigToDashboard(newCfg) {
    const t = this._st();
    const urlPath = this._dashboardUrlPath();
    const base = urlPath ? { url_path: urlPath } : {};
    const errText = (e) => (e && e.message) ? e.message : (e && e.code) ? e.code : String(e);
    let lov;
    try {
      lov = await this._hass.callWS({ type: 'lovelace/config', ...base });
    } catch (e) {
      throw new Error(t.err_load + ': ' + errText(e));
    }
    const hit = (lov && !lov.strategy) ? this._findCardInDashboard(lov) : null;
    if (!hit) throw new Error(t.err_notfound);
    hit.parent[hit.key] = newCfg;
    try {
      await this._hass.callWS({ type: 'lovelace/config/save', config: lov, ...base });
    } catch (e) {
      throw new Error(t.err_save + ': ' + errText(e));
    }
  }

  // ── Larghezza della card ─────────────────────────────────────────────────────
  // La vista di Home Assistant che contiene la card: masonry, sezioni, pannello... Si risale l'albero attraversando gli
  // shadow DOM. Se i nomi delle viste non sono quelli noti (Home Assistant può cambiarli), si prende il primo antenato
  // molto più largo della card ("auto"). Ritorna { el, kind } oppure null (card fuori da una vista, es. in un'anteprima).
  _findView(natural) {
    const kinds = { 'hui-masonry-view': 'masonry', 'hui-sections-view': 'sezioni', 'hui-panel-view': 'pannello', 'hui-sidebar-view': 'sidebar' };
    const up = (n) => { const p = n.parentNode; return (p && p.nodeType === 11 && p.host) ? p.host : p; };
    let n = this;
    for (let i = 0; n && i < 80; i++) {
      const tag = (n.tagName || '').toLowerCase();
      if (kinds[tag]) return { el: n, kind: kinds[tag] };
      n = up(n);
    }
    if (natural > 0) {
      n = up(this);
      for (let i = 0; n && i < 80; i++) {
        const tag = (n.tagName || '').toLowerCase();
        if (n.nodeType === 1 && tag !== 'body' && tag !== 'html' && n.getBoundingClientRect().width >= natural + 200) return { el: n, kind: 'auto' };
        n = up(n);
      }
    }
    return null;
  }

  // Quante card visibili ci sono nella vista? (le sezioni hanno shadow DOM annidati: si scende in tutti) Ritorna anche gli
  // shadow root visitati, per osservarli. Non si scende dentro una card (le card dentro uno stack non contano a parte).
  _scanView(viewEl) {
    const roots = []; const cards = []; let count = 0;
    const walk = (node) => {
      if (node.nodeType === 1 && node.tagName === 'HUI-CARD') {
        if (node.getClientRects().length > 0) { count++; cards.push(node); }        // una card nascosta (condizionale) non ha riquadro
        return;
      }
      if (node.shadowRoot) { roots.push(node.shadowRoot); walk(node.shadowRoot); }
      Array.from(node.children || []).forEach(walk);
    };
    walk(viewEl);
    return { count, roots, cards };
  }

  // La prima "hui-card" sopra questa card (quella che la avvolge nella vista).
  _cardWrapper() {
    let n = this;
    for (let i = 0; n && i < 80; i++) {
      if ((n.tagName || '') === 'HUI-CARD') return n;
      const p = n.parentNode;
      n = (p && p.nodeType === 11 && p.host) ? p.host : p;
    }
    return null;
  }

  // Quante card ("hui-card") ci sono tra questa card e la vista? Una sola = sta direttamente nella vista; di più = è dentro uno stack.
  _cardAncestors(viewEl) {
    let n = this, c = 0;
    for (let i = 0; n && n !== viewEl && i < 80; i++) {
      if ((n.tagName || '') === 'HUI-CARD') c++;
      const p = n.parentNode;
      n = (p && p.nodeType === 11 && p.host) ? p.host : p;
    }
    return c;
  }

  // Dimensiona la card. Misura la larghezza che Home Assistant le dà (togliendo prima i ritocchi fatti qui), poi:
  //  - card da sola nella vista (masonry o sezioni): esce dalla sua colonna e si centra nella vista, fino a tutto lo spazio (o max_width);
  //  - altrove (pannello, card insieme ad altre, dentro uno stack): se c'è max_width, lo rispetta e si centra.
  _applyLayout() {
    if (!this.isConnected) return;
    this._layoutCalls = (this._layoutCalls || 0) + 1;
    try { this._applyLayoutInner(); }
    catch (e) { this._layoutInfo = { error: String(e && e.message || e) }; this._showLayoutInfo(); }
  }

  _applyLayoutInner() {
    const cfg = this._config;
    const st = this.style;
    st.setProperty('--rss-col-min', cfg.column_min_width + 'px');
    ['width', 'max-width', 'margin-left', 'margin-right'].forEach((pr) => st.removeProperty(pr));
    const r0 = this.getBoundingClientRect();
    const natural = r0.width;
    const info = { view: '-', viewW: 0, natural: Math.round(natural), target: Math.round(natural), cards: null, depth: null, alone: false };
    this._layoutInfo = info;
    const maxW = cfg.max_width;
    const view = cfg.full_width ? this._findView(natural) : null;
    this._ensureObservers(view);              // anche se la card non ha ancora larghezza: la vista, quando si dispone, riavvia il calcolo
    if (!(natural > 0)) { this._syncColumns(); this._showLayoutInfo(); return; }     // non ancora disposta: osservatori e nuovi tentativi la riprendono
    if (view) {
      const vr = view.el.getBoundingClientRect();
      info.view = view.kind; info.viewW = Math.round(vr.width);
      const scan = this._scanView(view.el);
      this._observeRoots(scan.roots);
      info.cards = scan.count; info.depth = this._cardAncestors(view.el);
      // Ci si allarga solo se lo spazio che si occuperebbe è libero: le card impilate SOTTO o SOPRA (nella stessa colonna o sezione)
      // non vengono coperte; quelle ACCANTO (altre colonne o sezioni alla stessa altezza) sì, e allora ci si ferma.
      const target = Math.min(vr.width - 32, maxW > 0 ? maxW : Infinity);        // un po' di margine ai lati
      const tl = vr.left + (vr.width - target) / 2, tr = tl + target;
      const mine = this._cardWrapper();
      const blockers = scan.cards.filter((c) => {
        if (c === mine || c.contains(this) || (mine && mine.contains(c))) return false;
        const b = c.getBoundingClientRect();
        return b.width > 0 && b.height > 0 && b.left < tr && b.right > tl && b.top < r0.bottom && b.bottom > r0.top;
      });
      info.blockers = blockers.length;
      info.alone = info.depth === 1 && blockers.length === 0;        // "alone" = spazio libero
      if (info.alone) {
        if (target > natural + 4) {
          st.display = 'block'; st.width = target + 'px'; st.maxWidth = 'none';
          st.marginLeft = (tl - r0.left) + 'px';                                  // centrata nella vista
          info.target = Math.round(target);
          this._syncColumns(); this._showLayoutInfo();
          return;
        }
      }
    }
    if (maxW > 0 && natural > maxW) {
      st.display = 'block'; st.maxWidth = maxW + 'px'; st.marginLeft = 'auto'; st.marginRight = 'auto';
      info.target = maxW;
    }
    this._syncColumns(); this._showLayoutInfo();
  }

  // Osservatori sulla vista trovata (cambia lo spazio, card aggiunte/tolte/nascoste). Si rifanno se la vista trovata cambia.
  _ensureObservers(view) {
    const el = view ? view.el : null;
    if (el === this._obsEl) return;
    if (this._layoutRO) { this._layoutRO.disconnect(); this._layoutRO = null; }
    if (this._layoutMO) { this._layoutMO.disconnect(); this._layoutMO = null; }
    this._obsEl = el;
    if (!el) return;
    if (typeof ResizeObserver === 'function') {
      this._lastColsW = -1;
      this._layoutRO = new ResizeObserver(() => {
        const w = Math.round(el.getBoundingClientRect().width);
        if (w !== this._lastColsW) { this._lastColsW = w; this._boundLayout(); }     // solo se cambia la larghezza (l'altezza la cambiamo noi)
      });
      this._layoutRO.observe(el);
    }
    if (typeof MutationObserver === 'function') {
      // Le modifiche dentro la card stessa (notizie che si aggiornano, menu che si aprono) non contano: si ignorano.
      this._layoutMO = new MutationObserver((recs) => { if (recs.some((r) => !this.contains(r.target))) this._boundLayout(); });
      this._moOpts = { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] };
      this._moRoots = new WeakSet();
      this._observeRoots(this._scanView(el).roots);
    }
  }

  // Gli shadow DOM delle sezioni nascono dopo la vista: ogni volta che se ne trovano di nuovi si comincia a osservarli.
  _observeRoots(roots) {
    if (!this._layoutMO || !this._moRoots) return;
    roots.forEach((r) => { if (!this._moRoots.has(r)) { this._moRoots.add(r); this._layoutMO.observe(r, this._moOpts); } });
  }

  // Cosa ha rilevato: lo si legge passando il mouse sul numero di versione, o sempre in chiaro con "layout_debug".
  _showLayoutInfo() {
    const i = this._layoutInfo;
    if (!i) return;
    const txt = i.error ? `layout: ERRORE ${i.error}`
      : `layout: vista=${i.view} · spazio=${i.viewW}px · card ${i.natural}px→${i.target}px · card nella vista=${i.cards === null ? '?' : i.cards} · accanto=${i.blockers === undefined ? '?' : i.blockers} · livelli=${i.depth === null ? '?' : i.depth} · ${i.alone ? 'spazio libero' : 'spazio occupato'} · calcoli=${this._layoutCalls || 0}`;
    const v = this.querySelector('.rss-version');
    if (v) v.title = txt;
    let d = this.querySelector('.rss-layout-debug');
    if (this._config.layout_debug) {
      if (!d) {
        d = document.createElement('div'); d.className = 'rss-layout-debug';
        d.style.cssText = 'font:11px monospace;opacity:0.8;padding:2px 0 6px;word-break:break-all;color:var(--secondary-text-color);';
        const hdr = this.querySelector('.rss-header');
        if (hdr && hdr.parentNode) hdr.parentNode.insertBefore(d, hdr.nextSibling);
      }
      if (d) d.textContent = txt;
    } else if (d) d.remove();
  }

  // Più colonne di notizie? Lo si legge da ciò che il browser ha davvero calcolato (dipende dalla larghezza e da column_min_width).
  _syncColumns() {
    const g = this.querySelector('.rss-articles');
    if (!g) return;
    const n = (getComputedStyle(g).gridTemplateColumns || '').split(' ').filter(Boolean).length;
    g.classList.toggle('rss-multicol', n > 1);
  }

  // Rifà il calcolo quando cambia lo spazio: finestra, barra laterale, altre card aggiunte o tolte. Più tentativi ravvicinati:
  // mentre Home Assistant monta la vista la larghezza definitiva può arrivare dopo il primo disegno.
  _watchLayout() {
    if (!this._boundLayout) {
      this._boundLayout = () => {
        if (this._layoutRaf) cancelAnimationFrame(this._layoutRaf);
        this._layoutRaf = requestAnimationFrame(() => { this._layoutRaf = 0; this._applyLayout(); });
      };
    }
    window.removeEventListener('resize', this._boundLayout);
    window.addEventListener('resize', this._boundLayout);
    if (this._listRO) { this._listRO.disconnect(); this._listRO = null; }
    if (this._hostRO) { this._hostRO.disconnect(); this._hostRO = null; }
    // La lista: la sua larghezza cambia anche fuori dalla vista masonry (pannello, sezioni, rotazione dello schermo)
    const list = this.querySelector('.rss-articles');
    if (list && typeof ResizeObserver === 'function') {
      this._lastListW = -1;
      this._listRO = new ResizeObserver(() => {
        const w = Math.round(list.getBoundingClientRect().width);
        if (w !== this._lastListW) { this._lastListW = w; this._syncColumns(); }
      });
      this._listRO.observe(list);
    }
    // La card stessa: se non aveva ancora una larghezza (vista non ancora disposta) il calcolo riparte appena la ottiene.
    // Si osserva il contenitore interno (un blocco): i browser non segnalano le dimensioni di un elemento "in linea" come la card.
    const inner = this.querySelector('.rss-inner');
    if (inner && typeof ResizeObserver === 'function') {
      this._lastHostW = -1;
      this._hostRO = new ResizeObserver(() => {
        const w = Math.round(inner.getBoundingClientRect().width);
        if (w !== this._lastHostW) { this._lastHostW = w; this._boundLayout(); }
      });
      this._hostRO.observe(inner);
    }
    (this._layoutTimers || []).forEach((t) => clearTimeout(t));
    this._layoutTimers = [250, 1000, 3000].map((ms) => setTimeout(() => this._boundLayout(), ms));
    this._boundLayout();
  }

  connectedCallback() {
    if (this._initialized) this._watchLayout();      // HA può staccare e riattaccare la card: si riparte
  }

  disconnectedCallback() {
    this._closeSettings();
    this._closeSummaryPopup();
    if (this._boundLayout) window.removeEventListener('resize', this._boundLayout);
    if (this._layoutRO) { this._layoutRO.disconnect(); this._layoutRO = null; }
    if (this._layoutMO) { this._layoutMO.disconnect(); this._layoutMO = null; }
    if (this._listRO) { this._listRO.disconnect(); this._listRO = null; }
    if (this._hostRO) { this._hostRO.disconnect(); this._hostRO = null; }
    (this._layoutTimers || []).forEach((t) => clearTimeout(t)); this._layoutTimers = [];
    this._obsEl = null;
    if (this._layoutRaf) { cancelAnimationFrame(this._layoutRaf); this._layoutRaf = 0; }
    if (this._boundCloseFilterMenu) document.removeEventListener('click', this._boundCloseFilterMenu);
    if (this._boundAutoHeight) window.removeEventListener('resize', this._boundAutoHeight);
  }

  // Selezione di una fonte dal menu a tendina personalizzato: aggiorna lo
  // stato, ricostruisce la lista articoli, riporta lo scroll in cima e
  // forza un refresh immediato dei colori fonte.
  // Chiave di storage univoca per QUESTA card: incorpora l'entità e il
  // titolo, così più card RSS nella stessa dashboard (fonti diverse) non si
  // pestano i piedi a vicenda salvando sotto la stessa chiave.
  // Trova la notizia "in cima" alla zona visibile del contenitore
  // scrollabile in questo momento, e quanto siamo scesi oltre il suo inizio
  // (in pixel): è quello che permette, al ripristino, di rimettere lo
  // scroll ESATTAMENTE come prima, non solo "vicino".
  _findScrollAnchor(scrollEl) {
    const rows = Array.from(scrollEl.querySelectorAll('.rss-article-row'));
    if (!rows.length) return null;
    const containerTop = scrollEl.getBoundingClientRect().top;
    const scrollTop = scrollEl.scrollTop;
    let best = null;
    for (const row of rows) {
      // Posizione della riga dentro il contenuto scrollabile, indipendente
      // da eventuali contenitori intermedi non scrollabili tra .rss-scroll
      // e la riga stessa.
      const relTop = row.getBoundingClientRect().top - containerTop + scrollTop;
      if (relTop <= scrollTop + 1) {
        best = { link: row.dataset.rssUrl, offset: scrollTop - relTop };
      } else {
        break; // le righe sono in ordine: la prima oltre lo scrollTop chiude la ricerca
      }
    }
    return best;
  }

  // Ricalcola la stessa posizione dopo che gli articoli sono stati
  // ridisegnati: cerca la riga con lo stesso link e riporta lo scroll a
  // quell'altezza meno lo scostamento salvato.
  _scrollToAnchor(scrollEl, anchorLink, anchorOffset) {
    if (!anchorLink) return false;
    const rows = Array.from(scrollEl.querySelectorAll('.rss-article-row'));
    const row = rows.find(r => r.dataset.rssUrl === anchorLink);
    if (!row) return false;
    const containerTop = scrollEl.getBoundingClientRect().top;
    const relTop = row.getBoundingClientRect().top - containerTop + scrollEl.scrollTop;
    // anchorOffset è "quanto eravamo scesi OLTRE l'inizio della riga"
    // (scrollTop_salvato - relTop_salvato): per tornare alla stessa
    // posizione relativa si somma, non si sottrae.
    scrollEl.scrollTop = Math.max(0, relTop + (anchorOffset || 0));
    return true;
  }

  _storageKey() {
    const id = (this._config.entity || '') + '|' + (this._config.title || '');
    return 'rss-news-card:' + id;
  }

  // localStorage può non essere disponibile (navigazione privata, quota
  // esaurita, policy del browser): ogni accesso è avvolto in try/catch e un
  // fallimento qui non deve MAI impedire alla card di funzionare, solo far
  // sì che filtri e scroll non vengano ricordati.
  _loadPersistedState() {
    try {
      const raw = window.localStorage.getItem(this._storageKey());
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  _savePersistedState(patch) {
    try {
      const current = this._loadPersistedState() || {};
      window.localStorage.setItem(this._storageKey(), JSON.stringify(Object.assign(current, patch)));
    } catch { /* niente di grave: si ripristina solo il default */ }
  }

  // Chiamato una sola volta, da setConfig(), PRIMA del primo render: così la
  // prima cosa che si vede è già filtrata come l'utente l'aveva lasciata,
  // senza un lampo iniziale con "Tutte le fonti" seguito dal filtro giusto.
  _restoreFiltersOnce() {
    if (this._filtersRestored) return;
    this._filtersRestored = true;
    const saved = this._loadPersistedState();
    if (saved && typeof saved.selectedSource === 'string') this._selectedSource = saved.selectedSource;
    if (saved && typeof saved.selectedTopic === 'string') this._selectedTopic = saved.selectedTopic;
  }

  _selectSource(value) {
    this._selectedSource = value;
    const menu = this.querySelector('.rss-source-filter-menu');
    if (menu) menu.hidden = true;
    this._updateContent(this._articles || [], JSON.parse(this._lastIssuesJson || '[]'));
    // Il cambio fonte ricostruisce la lista articoli, ma il contenitore
    // scrollabile mantiene la vecchia posizione: se prima eravamo in
    // fondo, con la nuova lista (più corta) restiamo "appesi" in fondo.
    // Riportiamo sempre lo scroll in cima alla prima notizia.
    const scrollEl = this.querySelector('.rss-scroll');
    if (scrollEl) scrollEl.scrollTop = 0;
    // Refresh immediato dei colori fonte (bypassa il throttle a tempo):
    // così un cambio colore appena salvato nell'editor si vede subito
    // interagendo col menu, senza aspettare il timer in background.
    this._loadSourceColors(true);
    this._savePersistedState({ selectedSource: value });
  }

  _populateSourceFilter() {
    const wrap = this.querySelector('.rss-source-filter-wrap');
    if (!wrap) return;
    const t = this._t();
    // Build the option list from the *actual* RSS provider of each article
    // (e.g. "bbc", "ansa"), not from the HA sensor/source names configured
    // in the card – a single sensor can aggregate many different feeds.
    const names = [];
    for (const a of (this._articles || [])) {
      const name = this._providerLabel(a);
      if (name && !names.includes(name)) names.push(name);
    }
    names.sort((a, b) => a.localeCompare(b));
    // If the previously selected source no longer exists, fall back to "all"
    if (this._selectedSource !== 'all' && !names.includes(this._selectedSource)) {
      this._selectedSource = 'all';
    }
    const colorFor = (name) => this._sourceColors[String(name).trim().toLowerCase()] || null;

    // Fonti presenti negli articoli correnti (quelle "vive").
    const namesSet = new Set(names);

    // Fonti note dal server (source_stats.json) ma assenti dagli articoli:
    // le mostriamo ugualmente così l'utente capisce subito se qualcosa non ha scaricato.
    const ghostNames = Object.keys(this._sourceStats).filter(n => !namesSet.has(n));
    ghostNames.sort((a, b) => a.localeCompare(b));

    // Formatta il badge "[scaricati/trovati]" e il tooltip con l'ora.
    // Lookup case-insensitive: "Birdmen" nel JSON trova "birdmen" negli articoli.
    const statsBadge = (name) => {
      const nameLow = String(name).toLowerCase();
      const s = this._sourceStats[name]
             || this._sourceStats[Object.keys(this._sourceStats).find(k => k.toLowerCase() === nameLow) || ''];
      if (!s) return { badge: '', title: '' };
      const dl   = s.items_downloaded ?? 0;
      const tot  = s.items_found      ?? 0;
      const badge = `[${dl}/${tot}]`;
      let timeStr = '';
      if (s.last_checked) {
        try {
          timeStr = new Date(s.last_checked * 1000).toLocaleTimeString(
            this._getDateLocale(), { hour: '2-digit', minute: '2-digit' }
          );
        } catch { timeStr = ''; }
      }
      const resultStr = s.result && s.result !== 'ok' ? ` · ${s.result}` : '';
      const title = timeStr ? `Ultimo controllo: ${timeStr}${resultStr}` : resultStr;
      return { badge, title };
    };

    // Costruisce una voce del menu.
    const makeOption = (value, label, color, isGhost) => {
      const { badge, title } = statsBadge(label);
      return { value, label, color, badge, title, isGhost };
    };

    const options = [
      { value: 'all', label: t.filter_all, color: null, badge: '', title: '', isGhost: false },
      ...names.map(n => makeOption(n, n, colorFor(n), false)),
      ...ghostNames.map(n => makeOption(n, n, colorFor(n), true)),
    ];

    // Bottone: mostra il pallino/etichetta della fonte attualmente selezionata
    const selected = options.find(o => o.value === this._selectedSource) || options[0];
    const btnDot = wrap.querySelector('.rss-source-filter-btn-dot');
    const btnLabel = wrap.querySelector('.rss-source-filter-btn-label');
    if (btnDot) btnDot.style.background = selected.color || 'var(--secondary-text-color)';
    if (btnLabel) btnLabel.textContent = selected.label + (selected.badge ? ' ' + selected.badge : '');

    // Menu: ricostruito a ogni refresh dati, ma l'attributo "hidden" del
    // contenitore non viene toccato, quindi se l'utente lo ha aperto resta
    // aperto anche durante un aggiornamento periodico del sensore.
    const menu = wrap.querySelector('.rss-source-filter-menu');
    if (menu) {
      menu.innerHTML = options.map(o => `
        <div class="rss-source-filter-option${o.value === this._selectedSource ? ' selected' : ''}${o.isGhost ? ' rss-source-ghost' : ''}"
             data-value="${String(o.value).replace(/"/g, '&quot;')}"
             ${o.title ? `title="${o.title.replace(/"/g, '&quot;')}"` : ''}>
          <span class="rss-source-filter-dot" style="background:${o.isGhost ? 'var(--error-color,#f44336)' : (o.color || 'var(--secondary-text-color)')};${o.isGhost ? 'opacity:0.6;' : ''}"></span>
          <span style="${o.isGhost ? 'opacity:0.6;' : ''}">${o.label}</span>
          ${o.badge ? `<span class="rss-source-stat-badge${o.isGhost ? ' rss-source-stat-badge--warn' : ''}">${o.badge}</span>` : ''}
        </div>`).join('') + '<div class="rss-source-filter-scroll-hint"></div>';
      menu.querySelectorAll('.rss-source-filter-option').forEach(opt => {
        opt.addEventListener('click', (ev) => {
          ev.stopPropagation();
          this._selectSource(opt.dataset.value);
        });
      });
      // Se il menu è già aperto quando lo ripopoliamo (es. refresh periodico
      // dei colori mentre l'utente ha il menu sotto gli occhi), ricalcoliamo
      // subito l'indicatore invece di aspettare il prossimo scroll/apertura.
      if (!menu.hidden) this._updateFilterScrollHint();
    }
  }

  // Mostra/nasconde la sfumatura + freccina in fondo al menu fonti: visibile
  // solo quando c'è altro contenuto sotto da scorrere, sparisce quando si è
  // arrivati in fondo alla lista (o se la lista è già interamente visibile
  // senza bisogno di scroll).
  _updateFilterScrollHint() {
    const menu = this.querySelector('.rss-source-filter-menu');
    const hint = this.querySelector('.rss-source-filter-scroll-hint');
    if (!menu || !hint) return;
    const hasMoreBelow = (menu.scrollHeight - menu.scrollTop - menu.clientHeight) > 4;
    hint.classList.toggle('visible', hasMoreBelow);
  }

  // Selezione di un argomento dal menu a tendina: stessa logica di
  // _selectSource, ma sul filtro topic invece che fonte.
  _selectTopic(value) {
    this._selectedTopic = value;
    const menu = this.querySelector('.rss-topic-filter-menu');
    if (menu) menu.hidden = true;
    this._updateContent(this._articles || [], JSON.parse(this._lastIssuesJson || '[]'));
    const scrollEl = this.querySelector('.rss-scroll');
    if (scrollEl) scrollEl.scrollTop = 0;
    this._savePersistedState({ selectedTopic: value });
  }

  // Costruisce l'elenco argomenti a partire da TUTTI gli articoli correnti
  // (indipendentemente dalla fonte selezionata nell'altro filtro: i due
  // filtri sono indipendenti e si combinano, come richiesto), usando la
  // stessa etichetta mostrata sul badge di ogni notizia (_topicLabel), così
  // "Tecnologia", "Altro", ecc. compaiono esattamente una volta ciascuno
  // anche se provengono da fonti diverse.
  _populateTopicFilter() {
    const wrap = this.querySelector('.rss-topic-filter-wrap');
    if (!wrap) return;
    const t = this._t();

    const seen = new Map(); // chiave lowercase -> etichetta mostrata (prima occorrenza)
    for (const a of (this._articles || [])) {
      const label = this._topicLabel(a);
      if (!label) continue;
      const key = label.toLowerCase();
      if (!seen.has(key)) seen.set(key, label);
    }
    const topics = Array.from(seen.values()).sort((a, b) => a.localeCompare(b));

    if (this._selectedTopic !== 'all' && !topics.some(tp => tp.toLowerCase() === this._selectedTopic.toLowerCase())) {
      this._selectedTopic = 'all';
    }

    const options = [
      { value: 'all', label: t.filter_all_topics },
      ...topics.map(tp => ({ value: tp, label: tp })),
    ];

    const selected = options.find(o => o.value.toLowerCase() === this._selectedTopic.toLowerCase()) || options[0];
    const btnLabel = wrap.querySelector('.rss-topic-filter-btn-label');
    if (btnLabel) btnLabel.textContent = selected.label;

    const menu = wrap.querySelector('.rss-topic-filter-menu');
    if (menu) {
      menu.innerHTML = options.map(o => `
        <div class="rss-topic-filter-option${o.value.toLowerCase() === this._selectedTopic.toLowerCase() ? ' selected' : ''}"
             data-value="${String(o.value).replace(/"/g, '&quot;')}">
          <span>${o.label}</span>
        </div>`).join('') + '<div class="rss-topic-filter-scroll-hint"></div>';
      menu.querySelectorAll('.rss-topic-filter-option').forEach(opt => {
        opt.addEventListener('click', (ev) => {
          ev.stopPropagation();
          this._selectTopic(opt.dataset.value);
        });
      });
      if (!menu.hidden) this._updateTopicFilterScrollHint();
    }
  }

  // Analogo di _updateFilterScrollHint ma per il menu argomenti.
  _updateTopicFilterScrollHint() {
    const menu = this.querySelector('.rss-topic-filter-menu');
    const hint = this.querySelector('.rss-topic-filter-scroll-hint');
    if (!menu || !hint) return;
    const hasMoreBelow = (menu.scrollHeight - menu.scrollTop - menu.clientHeight) > 4;
    hint.classList.toggle('visible', hasMoreBelow);
  }

  // Calcola quanto spazio verticale resta tra la card e il fondo della
  // finestra e lo usa come altezza dello scroll interno, invece di un
  // valore fisso in px. Serve perché lo spazio disponibile cambia da
  // dispositivo a dispositivo (PC vs cellulare, con/senza sidebar, con/senza
  // altre card sopra) e un unico numero in px non va bene ovunque.
  _applyAutoHeight() {
    const scrollEl = this.querySelector('.rss-scroll');
    if (!scrollEl) return;
    const rect = scrollEl.getBoundingClientRect();
    // Margine sotto per non incollare il bordo della card esattamente al
    // fondo della finestra ("leggermente meno" richiesto): abbastanza per
    // respirare su schermi piccoli, trascurabile su schermi grandi.
    const bottomMargin = 16;
    const available = window.innerHeight - rect.top - bottomMargin;
    // Soglia minima: sotto questa la card diventerebbe inutilizzabile (es.
    // se il layout non è ancora stabile al primo render e rect.top è 0).
    const minHeight = 150;
    scrollEl.style.height = Math.max(available, minHeight) + 'px';
  }

  _updateContent(articles, issues) {
    if (!this._initialized) this._render();
    const { title, card_height, card_title_color } = this._config;

    // Filtra via gli articoli il cui link corrisponde a un percorso
    // bloccato (long-press -> "Blocca"). Va fatto QUI, in cima, prima di
    // qualunque altro uso di "articles": il dato grezzo del sensore Home
    // Assistant continua a contenerli finché il prossimo rebuild_cache.php
    // non li esclude lato server, quindi senza questo filtro locale
    // ricomparirebbero ogni volta che la card si ridisegna da _articles
    // (cambio fonte nel filtro, refresh del colore, ecc.), non solo alla
    // primissima rimozione ottimistica dopo il blocco.
    if (this._blockedPatterns.length > 0) {
      articles = articles.filter(a => !this._blockedPatterns.some(p => (a.link || '').includes(p)));
    }
    this._articles = articles; // _populateSourceFilter() legge da qui

    // Update title
    const titleEl = this.querySelector('.rss-title-el');
    if (titleEl) {
      titleEl.className = title ? 'rss-title-el rss-title' : 'rss-title-el';
      titleEl.style.color = card_title_color || 'var(--primary-text-color)';
      titleEl.textContent = title || '';
    }

    // Update scroll height dynamically
    const scrollEl = this.querySelector('.rss-scroll');
    if (scrollEl) {
      if (this._config.auto_height) {
        this._applyAutoHeight();
      } else {
        scrollEl.style.height = (card_height || 400) + 'px';
      }
    }

    this._populateSourceFilter();
    this._populateTopicFilter();
    // Nessun limite: la card mostra tutti gli articoli disponibili (già
    // filtrati per fonte/argomento, se selezionati). Il taglio "Numero
    // massimo di articoli" è stato rimosso su richiesta: niente più cap
    // artificiale. I due filtri sono indipendenti e si combinano (AND).
    const filteredArticles = articles
      .filter(a => this._selectedSource === 'all' || this._providerLabel(a) === this._selectedSource)
      .filter(a => this._selectedTopic === 'all' || this._topicLabel(a).toLowerCase() === this._selectedTopic.toLowerCase());

    const diagEl = this.querySelector('.rss-diag');
    const artEl = this.querySelector('.rss-articles');
    if (diagEl) diagEl.innerHTML = issues.length > 0 ? this._renderDiagnostics(issues) : '';
    const oldPaper = this._isOldPaper();
    if (oldPaper) this._ensureOldPaperFonts();
    this._applyOldPaperAttrs(this.querySelector('ha-card'), oldPaper);
    if (artEl) {
      artEl.classList.toggle('rss-op-articles', oldPaper);
      artEl.style.setProperty('--rss-op-title', (Number(this._config.title_font_size) || 15) + 'px');
      artEl.style.setProperty('--rss-op-desc', Math.max(11, (Number(this._config.desc_font_size) || 14) - 0.5) + 'px');
      artEl.innerHTML = oldPaper ? this._buildOldPaperHtml(filteredArticles) : this._buildArticlesHtml(filteredArticles);
      // Attach click listeners – popup on desktop, in-app modal on mobile/companion app
      artEl.querySelectorAll('.rss-article-row').forEach(row => {
        let lpTimer = null;
        let longPressFired = false;
        let startX = 0, startY = 0;

        const clearLpTimer = () => {
          if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; }
        };

        row.addEventListener('pointerdown', (ev) => {
          longPressFired = false;
          startX = ev.clientX; startY = ev.clientY;
          clearLpTimer();
          lpTimer = setTimeout(() => {
            longPressFired = true;
            lpTimer = null;
            if (navigator.vibrate) navigator.vibrate(15);
            const url = row.dataset.rssUrl;
            if (url) this._showBlockPathModal(url);
          }, LONG_PRESS_MS);
        });
        // Su Android/touch, tenere premuto fa scattare anche il menu nativo
        // "seleziona testo / copia" del browser (l'evento contextmenu):
        // senza bloccarlo, il nostro popup appare CON quella selezione
        // ancora attiva sotto. Il CSS user-select:none sulla riga aiuta,
        // ma è questo preventDefault a impedire davvero il menu nativo.
        row.addEventListener('contextmenu', (ev) => ev.preventDefault());
        // Su alcune WebView Android (es. l'app companion di Home Assistant)
        // il solo contextmenu non basta: la selezione può partire prima che
        // quell'evento scatti. selectstart è il momento esatto in cui il
        // browser sta per avviare una selezione: bloccarlo qui è più
        // affidabile del CSS user-select da solo su questi WebView.
        row.addEventListener('selectstart', (ev) => ev.preventDefault());
        row.addEventListener('pointermove', (ev) => {
          if (!lpTimer) return;
          if (Math.abs(ev.clientX - startX) > LONG_PRESS_MOVE_TOLERANCE ||
              Math.abs(ev.clientY - startY) > LONG_PRESS_MOVE_TOLERANCE) {
            clearLpTimer();
          }
        });
        row.addEventListener('pointerup', clearLpTimer);
        row.addEventListener('pointercancel', clearLpTimer);
        row.addEventListener('pointerleave', clearLpTimer);

        row.addEventListener('click', (ev) => {
          // Il long-press ha già aperto il popup di blocco: il click che
          // segue al rilascio del dito va ignorato, altrimenti si aprirebbe
          // anche l'articolo dietro al popup.
          if (longPressFired) {
            ev.preventDefault();
            ev.stopPropagation();
            longPressFired = false;
            return;
          }
          const url = row.dataset.rssUrl;
          if (!url) return;
          this._markVisited(url);
          const titleEl = row.querySelector('.rss-atitle');
          if (titleEl) titleEl.style.color = 'var(--disabled-text-color)';
          row.classList.add('rss-op-visited');
          // Popup col riassunto invece dell'apertura immediata (disattivabile
          // con summary_popup: false). Il bottone "Apri articolo" del popup
          // porta poi alla pagina vera.
          if (this._config.summary_popup !== false) {
            const article = (this._articles || []).find(a => a.link === url);
            if (article) { this._openSummaryPopup(article); return; }
          }
          this._handleLinkClick(url);
        });
      });

    }

    // Ripristina lo scroll salvato SOLO alla primissima volta che arrivano
    // articoli veri in questa istanza: dopo un ricaricamento completo della
    // pagina la card riparte da zero (this._scrollRestored è di nuovo
    // false), ma se è solo un aggiornamento periodico dei dati non si vuole
    // riportare indietro lo scroll mentre l'utente sta leggendo altro più in
    // basso. requestAnimationFrame aspetta che il browser abbia calcolato
    // l'altezza reale della nuova lista prima di impostare scrollTop.
    if (!this._scrollRestored && filteredArticles.length > 0) {
      this._scrollRestored = true;
      const saved = this._loadPersistedState();
      // Posizione troppo vecchia (o senza data, come nelle versioni
      // precedenti): si ignora e si parte dall'inizio.
      const age = saved && typeof saved.scrollSavedAt === 'number' ? Date.now() - saved.scrollSavedAt : Infinity;
      const fresh = age >= 0 && age <= SCROLL_MEMORY_MAX_AGE_MS;
      const savedTop = fresh && typeof saved.scrollTop === 'number' ? saved.scrollTop : 0;
      const anchorLink = fresh ? saved.anchorLink : null;
      if (anchorLink || savedTop > 0) {
        requestAnimationFrame(() => {
          const el = this.querySelector('.rss-scroll');
          if (!el) return;
          // Prova prima a ritrovare la STESSA notizia (precisa anche se nel
          // frattempo ne sono arrivate di nuove più in alto); se non la trova
          // più (bloccata, o non ancora nella cache riletta), usa il pixel
          // salvato come ripiego, così non si perde comunque la posizione.
          if (!this._scrollToAnchor(el, anchorLink, saved.anchorOffset)) {
            el.scrollTop = savedTop;
          }
        });
      }
    }
  }

  getCardSize() { return 5; }

  // Vista "sezioni" di Home Assistant: la card occupa tutta la larghezza della sezione.
  getGridOptions() { return { columns: 'full', min_columns: 6 }; }
  getLayoutOptions() { return { grid_columns: 'full', grid_min_columns: 6 }; }
}

// ─── Editor ───────────────────────────────────────────────────────────────────
class RssNewsCardEditor extends HTMLElement {
  constructor() {
    super();
    this._config = {};
    this._rendered = false;
  }

  setConfig(config) {
    const prevUrl = this._config?.feed_admin_url;
    const prevToken = this._config?.feed_admin_token;
    this._config = { ...config };
    if (!this._rendered) {
      this._renderShell();
    } else {
      this._syncFields();
      // Se l'ordine hass/setConfig di HA ha fatto partire il primo
      // _loadFeedSources() con config ancora vuota (token mancante),
      // qui arriva la config "vera": se url/token sono cambiati
      // rispetto a quella (eventualmente vuota) di prima, ricarichiamo.
      if (config.feed_admin_url !== prevUrl || config.feed_admin_token !== prevToken) {
        this._loadFeedSources();
        this._trLoad();
      }
    }
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._rendered) this._renderShell();
  }

  _getLang() {
    try {
      const haLang = this._hass?.locale?.language || this._hass?.language || 'en';
      return haLang.split('-')[0].toLowerCase();
    } catch { return 'en'; }
  }

  _t() { return getLocale(this._getLang()); }

  _renderShell() {
    this._rendered = true;
    const c = this._config || {};
    const t = this._t();

    this.innerHTML = `
      <style>
        .rss-ed{padding:12px;}
        .rss-ed label{display:block;font-size:12px;color:var(--secondary-text-color);margin:10px 0 4px;}
        .rss-ed input[type=text],.rss-ed input[type=number]{width:100%;padding:4px 8px;box-sizing:border-box;border:1px solid var(--divider-color);border-radius:4px;background:var(--card-background-color);color:var(--primary-text-color);}
        .rss-src-row{display:flex;gap:8px;align-items:center;margin-bottom:6px;}
        .rss-src-row input{width:auto!important;}
        .rss-src-row input[type="color"]{width:36px!important;height:32px!important;padding:2px!important;flex-shrink:0!important;box-sizing:border-box;}
        .rss-add{margin-top:6px;padding:4px 12px;cursor:pointer;background:var(--primary-color);color:white;border:none;border-radius:4px;}
        .rss-del{padding:2px 8px;cursor:pointer;border:1px solid var(--divider-color);border-radius:4px;background:transparent;color:var(--primary-text-color);}
        .rss-save{padding:2px 8px;cursor:pointer;border:1px solid var(--primary-color);border-radius:4px;background:transparent;color:var(--primary-color);flex-shrink:0;}
        .rss-verify{padding:2px 8px;cursor:pointer;border:1px solid var(--divider-color);border-radius:4px;background:transparent;color:var(--primary-text-color);flex-shrink:0;}
        .rss-verify:disabled{opacity:0.5;cursor:default;}
        .rss-feed-msg{font-size:12px;opacity:0.7;padding:4px 0;}
        .rss-feed-msg.error{color:var(--error-color,#f44336);opacity:1;}
        .rss-toggle-row{display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid var(--divider-color);}
        .rss-toggle-row label{margin:0;font-size:13px;color:var(--primary-text-color);}
        .rss-toggle{position:relative;width:36px;height:20px;flex-shrink:0;}
        .rss-toggle input{opacity:0;width:0;height:0;}
        .rss-slider{position:absolute;cursor:pointer;inset:0;background:var(--disabled-color,#ccc);border-radius:20px;transition:.2s;}
        .rss-slider:before{content:'';position:absolute;height:14px;width:14px;left:3px;bottom:3px;background:white;border-radius:50%;transition:.2s;}
        input:checked + .rss-slider{background:var(--primary-color);}
        input:checked + .rss-slider:before{transform:translateX(16px);}
        .rss-ed-version{font-size:11px;opacity:0.55;text-align:right;margin-bottom:8px;font-family:monospace;}
      </style>
      <div class="rss-ed">
        <div class="rss-ed-version">JS: ${CARD_VERSION}</div>
        <label>${t.ed.card_title}</label>
        <input type="text" id="ed-title" value="${c.title || ''}"/>

        <label>${t.ed.entity}</label>
        <input type="text" id="ed-entity" placeholder="${DEFAULT_ENTITY}" value="${c.entity || ''}"/>

        <div style="margin-top:18px;padding-top:12px;border-top:1px solid var(--divider-color);">
          <label for="ed-style">${t.ed.op_style}</label>
          <select id="ed-style" style="width:100%;">
            <option value="modern" ${c.style !== 'oldpaper' ? 'selected' : ''}>${t.ed.op_modern}</option>
            <option value="oldpaper" ${c.style === 'oldpaper' ? 'selected' : ''}>${t.ed.op_oldpaper}</option>
          </select>
          <div id="ed-op-opts" ${c.style === 'oldpaper' ? '' : 'hidden'}>
            <label for="ed-op-masthead">${t.ed.op_masthead}</label>
            <input type="text" id="ed-op-masthead" placeholder="${t.op.masthead}" value="${String(c.oldpaper_masthead || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')}"/>
            <label for="ed-op-font">${t.ed.op_font}</label>
            <select id="ed-op-font" style="width:100%;">
              ${OLDPAPER_FONTS.map(v => `<option value="${v}" ${(c.oldpaper_font || 'classico') === v ? 'selected' : ''}>${t.ed['op_font_' + v]}</option>`).join('')}
            </select>
            <label for="ed-op-tone">${t.ed.op_tone}</label>
            <select id="ed-op-tone" style="width:100%;">
              ${OLDPAPER_TONES.map(v => `<option value="${v}" ${(c.oldpaper_tone || 'seppia') === v ? 'selected' : ''}>${t.ed['op_tone_' + v]}</option>`).join('')}
            </select>
            <label for="ed-op-photos">${t.ed.op_photos}</label>
            <select id="ed-op-photos" style="width:100%;">
              ${OLDPAPER_PHOTOS.map(v => `<option value="${v}" ${(c.oldpaper_photos || 'seppia') === v ? 'selected' : ''}>${t.ed['op_photos_' + v]}</option>`).join('')}
            </select>
          </div>
        </div>

        <div style="margin-top:18px;padding-top:12px;border-top:1px solid var(--divider-color);">
          <label>${t.ed.feed_admin_url}</label>
          <input type="text" id="ed-feed-admin-url" placeholder="${DEFAULT_FEED_ADMIN_BASE_URL}" value="${c.feed_admin_url || ''}"/>

          <label>${t.ed.feed_admin_token}</label>
          <input type="text" id="ed-feed-admin-token" placeholder="token" value="${c.feed_admin_token || ''}"/>

          <label style="margin-top:10px;">${t.ed.feed_sources}</label>
          <div id="ed-feed-sources"></div>
          <div class="rss-src-row" style="margin-top:8px;flex-wrap:wrap;">
            <input type="text" id="feed-new-name" placeholder="nome" style="flex:1 1 90px;min-width:0;"/>
            <input type="text" id="feed-new-url" placeholder="https://…/feed" style="flex:2 1 140px;min-width:0;"/>
            <select id="feed-new-type" style="flex-shrink:0;">
              <option value="standard">standard</option>
              <option value="google_news">google_news</option>
            </select>
            <input type="color" id="feed-new-color" value="#1a73e8" title="${t.ed.feed_color}" style="width:36px;height:32px;padding:2px;flex-shrink:0;"/>
            <button class="rss-verify" id="feed-new-verify" title="${t.ed.feed_verify}">🔍</button>
            <button class="rss-add" id="feed-new-add">${t.ed.feed_add}</button>
          </div>

          <label style="margin-top:14px;">${t.ed.opml_url}</label>
          <div class="rss-src-row" style="flex-wrap:wrap;">
            <input type="text" id="ed-opml-url" placeholder="https://github.com/…/feeds.opml · https://rssly.io/feeds" value="${(c.opml_url || '').replace(/"/g, '&quot;')}" style="flex:1 1 180px;min-width:0;"/>
            <button class="rss-add" id="ed-opml-open">${t.ed.opml_open}</button>
          </div>
          <div id="ed-opml-status" style="font-size:11px;opacity:0.7;margin-top:4px;">${t.ed.opml_hint}</div>

          <label style="margin-top:14px;">${t.ed.tr_provider}</label>
          <div style="font-size:11px;opacity:0.7;margin:2px 0 6px;">${t.ed.tr_order_hint}</div>
          <label>${t.ed.tr_first}</label>
          <select id="ed-tr-provider" style="width:100%;">
            <option value="google">${t.ed.tr_google}</option>
            <option value="ollama">${t.ed.tr_ollama}</option>
            <option value="libre">${t.ed.tr_libre}</option>
          </select>
          <label style="margin-top:8px;">${t.ed.tr_second}</label>
          <select id="ed-tr-second" style="width:100%;"></select>
          <label style="margin-top:8px;">${t.ed.tr_third}</label>
          <select id="ed-tr-third" style="width:100%;"></select>
          <div id="ed-tr-ollama" hidden style="margin-top:10px;">
            <label>${t.ed.tr_host}</label>
            <div class="rss-src-row" style="flex-wrap:wrap;">
              <input type="text" id="ed-tr-host" placeholder="192.168.1.6" autocomplete="off" style="flex:1 1 150px;min-width:0;"/>
              <label style="flex:0 0 auto;margin:0;align-self:center;">${t.ed.tr_port}</label>
              <input type="number" id="ed-tr-port" value="11434" min="1" max="65535" style="flex:0 0 90px;min-width:0;"/>
            </div>
            <label style="margin-top:8px;">${t.ed.tr_model}</label>
            <div class="rss-src-row" style="flex-wrap:wrap;">
              <select id="ed-tr-model" style="flex:1 1 150px;min-width:0;"><option value=""></option></select>
              <button class="rss-add" id="ed-tr-check">${t.ed.tr_check}</button>
            </div>
            <label style="margin-top:8px;">${t.ed.tr_threads}</label>
            <div class="rss-src-row"><input type="number" id="ed-tr-threads" value="0" min="0" max="64" style="flex:0 0 90px;min-width:0;"/></div>
            <div style="font-size:11px;opacity:0.7;margin-top:4px;">${t.ed.tr_threads_hint}</div>
            <div class="rss-src-row" style="margin-top:8px;"><button class="rss-add" id="ed-tr-test">${t.ed.tr_test}</button></div>
            <div style="font-size:11px;opacity:0.7;margin-top:6px;">${t.ed.tr_hint}</div>
          </div>
          <div id="ed-tr-libre" hidden style="margin-top:10px;">
            <label>${t.ed.tr_lhost}</label>
            <div class="rss-src-row" style="flex-wrap:wrap;">
              <input type="text" id="ed-tr-lhost" placeholder="192.168.1.6" autocomplete="off" style="flex:1 1 150px;min-width:0;"/>
              <label style="flex:0 0 auto;margin:0;align-self:center;">${t.ed.tr_port}</label>
              <input type="number" id="ed-tr-lport" value="11434" min="1" max="65535" style="flex:0 0 90px;min-width:0;"/>
            </div>
            <label style="margin-top:8px;">${t.ed.tr_lpath}</label>
            <div class="rss-src-row"><input type="text" id="ed-tr-lpath" value="/translate" autocomplete="off" style="flex:1 1 150px;min-width:0;"/></div>
            <label style="margin-top:8px;">${t.ed.tr_lsource}</label>
            <div class="rss-src-row"><input type="text" id="ed-tr-lsource" value="auto" autocomplete="off" style="flex:0 0 110px;min-width:0;"/></div>
            <div class="rss-src-row" style="margin-top:8px;"><button class="rss-add" id="ed-tr-lcheck">${t.ed.tr_lcheck}</button><button class="rss-add" id="ed-tr-ltest">${t.ed.tr_test}</button></div>
            <div style="font-size:11px;opacity:0.7;margin-top:6px;">${t.ed.tr_lhint}</div>
          </div>
          <div class="rss-src-row" style="margin-top:10px;"><button class="rss-add" id="ed-tr-save">${t.ed.tr_save}</button></div>
          <div id="ed-tr-status" style="font-size:11px;opacity:0.8;margin-top:6px;white-space:pre-wrap;"></div>
        </div>

        <label>${t.ed.card_height}</label>
        <input type="number" id="ed-height" min="100" max="2000" value="${c.card_height || 400}" ${c.auto_height ? 'disabled' : ''}/>

        <div class="rss-toggle-row">
          <label for="tog-full-width">${t.ed.full_width}</label>
          <label class="rss-toggle">
            <input type="checkbox" id="tog-full-width" ${c.full_width !== false ? 'checked' : ''}/>
            <span class="rss-slider"></span>
          </label>
        </div>
        <label>${t.ed.max_width}</label>
        <input type="number" id="ed-max-width" min="0" max="4000" step="50" value="${c.max_width || 0}"/>
        <label>${t.ed.col_min_width}</label>
        <input type="number" id="ed-col-min" min="240" max="900" step="10" value="${c.column_min_width || 380}"/>
        <div style="font-size:11px;opacity:0.7;margin:4px 0 8px;">${t.ed.layout_hint}</div>
        <div class="rss-toggle-row">
          <label for="tog-layout-debug">${t.ed.layout_debug}</label>
          <label class="rss-toggle">
            <input type="checkbox" id="tog-layout-debug" ${c.layout_debug === true ? 'checked' : ''}/>
            <span class="rss-slider"></span>
          </label>
        </div>

        <div class="rss-toggle-row">
          <label for="tog-auto-height">${t.ed.auto_height}</label>
          <label class="rss-toggle">
            <input type="checkbox" id="tog-auto-height" ${c.auto_height ? 'checked' : ''}/>
            <span class="rss-slider"></span>
          </label>
        </div>

        <label>${t.ed.title_size}</label>
        <input type="number" id="ed-titlesize" min="10" max="30" value="${c.title_font_size || 15}"/>

        <label>${t.ed.desc_size}</label>
        <input type="number" id="ed-descsize" min="10" max="24" value="${c.desc_font_size || 14}"/>

        <label>${t.ed.card_title_color} <small style="opacity:0.6;">(${t.ed.color_hint})</small></label>
        <div style="display:flex;gap:8px;align-items:center;">
          <label style="position:relative;width:32px;height:28px;flex-shrink:0;cursor:pointer;border-radius:4px;overflow:hidden;border:1px solid var(--divider-color);">
            <div id="prev-card-title-color" style="position:absolute;inset:0;background:${c.card_title_color || 'transparent'};pointer-events:none;${!c.card_title_color ? 'background-image:repeating-linear-gradient(45deg,#ccc 0,#ccc 2px,transparent 0,transparent 50%);background-size:6px 6px;' : ''}"></div>
            <input type="color" id="ed-card-title-color" value="${c.card_title_color || '#ffffff'}" style="position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer;"/>
          </label>
          <input type="text" id="ed-card-title-color-text" placeholder="e.g. #ff0000 or empty" value="${c.card_title_color || ''}"/>
        </div>

        <label>${t.ed.article_title_color} <small style="opacity:0.6;">(${t.ed.color_hint})</small></label>
        <div style="display:flex;gap:8px;align-items:center;">
          <label style="position:relative;width:32px;height:28px;flex-shrink:0;cursor:pointer;border-radius:4px;overflow:hidden;border:1px solid var(--divider-color);">
            <div id="prev-article-title-color" style="position:absolute;inset:0;background:${c.article_title_color || 'transparent'};pointer-events:none;${!c.article_title_color ? 'background-image:repeating-linear-gradient(45deg,#ccc 0,#ccc 2px,transparent 0,transparent 50%);background-size:6px 6px;' : ''}"></div>
            <input type="color" id="ed-article-title-color" value="${c.article_title_color || '#ffffff'}" style="position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer;"/>
          </label>
          <input type="text" id="ed-article-title-color-text" placeholder="e.g. #ff0000 or empty" value="${c.article_title_color || ''}"/>
        </div>

        <label>${t.ed.desc_color} <small style="opacity:0.6;">(${t.ed.color_hint})</small></label>
        <div style="display:flex;gap:8px;align-items:center;">
          <label style="position:relative;width:32px;height:28px;flex-shrink:0;cursor:pointer;border-radius:4px;overflow:hidden;border:1px solid var(--divider-color);">
            <div id="prev-desc-color" style="position:absolute;inset:0;background:${c.desc_color || 'transparent'};pointer-events:none;${!c.desc_color ? 'background-image:repeating-linear-gradient(45deg,#ccc 0,#ccc 2px,transparent 0,transparent 50%);background-size:6px 6px;' : ''}"></div>
            <input type="color" id="ed-desc-color" value="${c.desc_color || '#ffffff'}" style="position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer;"/>
          </label>
          <input type="text" id="ed-desc-color-text" placeholder="e.g. #ff0000 or empty" value="${c.desc_color || ''}"/>
        </div>

        <div style="margin-top:12px;">
          <div class="rss-toggle-row">
            <label for="tog-source">${t.ed.show_source}</label>
            <label class="rss-toggle">
              <input type="checkbox" id="tog-source" ${c.show_source !== false ? 'checked' : ''}/>
              <span class="rss-slider"></span>
            </label>
          </div>
          <div class="rss-toggle-row">
            <label for="tog-date">${t.ed.show_date}</label>
            <label class="rss-toggle">
              <input type="checkbox" id="tog-date" ${c.show_date !== false ? 'checked' : ''}/>
              <span class="rss-slider"></span>
            </label>
          </div>
          <div class="rss-toggle-row">
            <label for="tog-desc">${t.ed.show_desc}</label>
            <label class="rss-toggle">
              <input type="checkbox" id="tog-desc" ${c.show_description !== false ? 'checked' : ''}/>
              <span class="rss-slider"></span>
            </label>
          </div>
          <div class="rss-toggle-row">
            <label for="tog-original">${t.ed.show_original}</label>
            <label class="rss-toggle">
              <input type="checkbox" id="tog-original" ${c.show_original !== false ? 'checked' : ''}/>
              <span class="rss-slider"></span>
            </label>
          </div>
          <div class="rss-toggle-row">
            <label for="tog-summary">${t.ed.summary_popup}</label>
            <label class="rss-toggle">
              <input type="checkbox" id="tog-summary" ${c.summary_popup !== false ? 'checked' : ''}/>
              <span class="rss-slider"></span>
            </label>
          </div>
          <div class="rss-toggle-row">
            <label for="tog-summary-loc">${t.ed.summary_location}</label>
            <label class="rss-toggle">
              <input type="checkbox" id="tog-summary-loc" ${c.summary_location !== false ? 'checked' : ''}/>
              <span class="rss-slider"></span>
            </label>
          </div>
          <div class="rss-toggle-row">
            <label for="tog-summary-stats">${t.ed.summary_stats}</label>
            <label class="rss-toggle">
              <input type="checkbox" id="tog-summary-stats" ${c.summary_stats !== false ? 'checked' : ''}/>
              <span class="rss-slider"></span>
            </label>
          </div>
        </div>
      </div>`;

    this._attachListeners();
    // Sync color previews after DOM is ready
    requestAnimationFrame(() => this._syncColorPreviews());
    this._loadFeedSources();
    this._trLoad();
  }

  _syncColorPreviews() {
    // Find the card element via DOM traversal from the editor
    const card = this.closest('ha-card') || document.querySelector('rss-news-card');
    const syncPreview = (previewId, configVal, cssVar) => {
      const preview = this.querySelector(previewId);
      if (!preview) return;
      if (configVal) {
        // Config has a value – use it directly
        preview.style.backgroundImage = 'none';
        preview.style.background = configVal;
      } else {
        // No config value – read computed color from the card element
        if (card) {
          const computed = getComputedStyle(card).getPropertyValue(cssVar).trim();
          if (computed) {
            preview.style.backgroundImage = 'none';
            preview.style.background = computed;
            return;
          }
        }
        // Fallback: show transparent pattern
        preview.style.background = 'transparent';
        preview.style.backgroundImage = 'repeating-linear-gradient(45deg,#ccc 0,#ccc 2px,transparent 0,transparent 50%)';
        preview.style.backgroundSize = '6px 6px';
      }
    };
    const c = this._config || {};
    syncPreview('#prev-card-title-color',    c.card_title_color,    '--primary-text-color');
    syncPreview('#prev-article-title-color', c.article_title_color, '--primary-text-color');
    syncPreview('#prev-desc-color',          c.desc_color,          '--secondary-text-color');
  }

  _attachListeners() {
    const bind = (id, key, transform) => {
      const el = this.querySelector(id);
      if (!el) return;
      el.addEventListener('input', e => this._upd(key, transform ? transform(e.target.value) : e.target.value));
    };
    const bindChk = (id, key) => {
      const el = this.querySelector(id);
      if (!el) return;
      el.addEventListener('change', e => this._upd(key, e.target.checked));
    };

    bind('#ed-title',    'title');
    bind('#ed-height',   'card_height',     v => parseInt(v) || 400);
    bind('#ed-max-width', 'max_width',       v => Math.max(0, parseInt(v) || 0));
    bind('#ed-col-min',   'column_min_width', v => Math.min(900, Math.max(240, parseInt(v) || 380)));
    const autoHeightChk = this.querySelector('#tog-auto-height');
    const heightInput = this.querySelector('#ed-height');
    if (autoHeightChk) {
      autoHeightChk.addEventListener('change', e => {
        this._upd('auto_height', e.target.checked);
        if (heightInput) heightInput.disabled = e.target.checked;
      });
    }
    bind('#ed-titlesize','title_font_size', v => parseInt(v) || 15);
    bind('#ed-descsize', 'desc_font_size',  v => parseInt(v) || 14);
    bind('#ed-card-title-color-text',    'card_title_color');
    bind('#ed-article-title-color-text', 'article_title_color');
    bind('#ed-desc-color-text',          'desc_color');

    // Color picker → text field + preview sync
    const bindColorPicker = (pickerId, textId, previewId, key) => {
      const picker = this.querySelector(pickerId);
      const text   = this.querySelector(textId);
      const preview = this.querySelector(previewId);
      if (!picker) return;
      picker.addEventListener('input', e => {
        const val = e.target.value;
        if (text) text.value = val;
        if (preview) preview.style.background = val;
        this._upd(key, val);
      });
      // Text field → preview sync
      if (text) {
        text.addEventListener('input', e => {
          const val = e.target.value;
          if (preview && (val === '' || /^#[0-9a-fA-F]{3,6}$/.test(val))) {
            preview.style.background = val || '#ffffff';
            if (picker) picker.value = val || '#ffffff';
          }
        });
      }
    };
    bindColorPicker('#ed-card-title-color',    '#ed-card-title-color-text',    '#prev-card-title-color',    'card_title_color');
    bindColorPicker('#ed-article-title-color', '#ed-article-title-color-text', '#prev-article-title-color', 'article_title_color');
    bindColorPicker('#ed-desc-color',          '#ed-desc-color-text',          '#prev-desc-color',          'desc_color');

    bindChk('#tog-source', 'show_source');
    bindChk('#tog-date',   'show_date');
    bindChk('#tog-desc',   'show_description');
    bindChk('#tog-original', 'show_original');
    bindChk('#tog-summary', 'summary_popup');
    bindChk('#tog-summary-loc', 'summary_location');
    bindChk('#tog-summary-stats', 'summary_stats');
    bindChk('#tog-full-width', 'full_width');
    bindChk('#tog-layout-debug', 'layout_debug');

    bind('#ed-entity', 'entity');

    // ─ Aspetto: moderno / oldpaper ─
    const styleSel = this.querySelector('#ed-style');
    if (styleSel) {
      styleSel.addEventListener('change', e => {
        this._upd('style', e.target.value);
        const opts = this.querySelector('#ed-op-opts');
        if (opts) opts.hidden = e.target.value !== 'oldpaper';
      });
    }
    bind('#ed-op-masthead', 'oldpaper_masthead');
    [['#ed-op-font', 'oldpaper_font'], ['#ed-op-tone', 'oldpaper_tone'], ['#ed-op-photos', 'oldpaper_photos']].forEach(([id, key]) => {
      const el = this.querySelector(id);
      if (el) el.addEventListener('change', e => this._upd(key, e.target.value));
    });

    // ─ Fonti RSS lato server (config.php via sources_admin.php) ─
    const feedUrlEl = this.querySelector('#ed-feed-admin-url');
    const feedTokenEl = this.querySelector('#ed-feed-admin-token');
    if (feedUrlEl) {
      feedUrlEl.addEventListener('change', () => {
        this._upd('feed_admin_url', feedUrlEl.value.trim());
        this._loadFeedSources();
        this._trLoad();
      });
    }
    if (feedTokenEl) {
      feedTokenEl.addEventListener('change', () => {
        this._upd('feed_admin_token', feedTokenEl.value.trim());
        this._loadFeedSources();
        this._trLoad();
      });
    }

    const feedAddBtn = this.querySelector('#feed-new-add');
    if (feedAddBtn) {
      feedAddBtn.addEventListener('click', () => this._addFeedSource());
    }

    // Importazione da OPML: l'indirizzo si salva nella configurazione della
    // card; il bottone apre la pagina di scelta (opml_import.html).
    const opmlUrlEl = this.querySelector('#ed-opml-url');
    if (opmlUrlEl) {
      opmlUrlEl.addEventListener('change', () => this._upd('opml_url', opmlUrlEl.value.trim()));
    }
    // Dove tradurre: le impostazioni stanno sul server (translate_admin.php), perché a
    // tradurre sono gli script PHP; l'editor le legge e le salva da lì.
    // Ordine dei servizi: cambiando una scelta si aggiornano le altre (un servizio non può comparire due volte)
    ['#ed-tr-provider', '#ed-tr-second', '#ed-tr-third'].forEach((id) => {
      const el = this.querySelector(id);
      if (!el) return;
      el.addEventListener('change', () => {
        // Se la nuova prima scelta era già la seconda (o la terza), le due si scambiano: non si perde nessun servizio.
        let forced;
        if (id === '#ed-tr-provider' && this._trPrevFirst) {
          const sec = this.querySelector('#ed-tr-second'), thr = this.querySelector('#ed-tr-third');
          if (sec && el.value === sec.value) forced = { second: this._trPrevFirst, third: thr ? thr.value : '' };
          else if (thr && el.value === thr.value) forced = { second: sec ? sec.value : '', third: this._trPrevFirst };
        }
        this._trSyncOrder(forced);
        this._trToggle();
      });
    });
    this._trSyncOrder();
    const trBind = (id, fn) => { const el = this.querySelector(id); if (el) el.addEventListener('click', fn); };
    trBind('#ed-tr-check', () => this._trCheck());
    trBind('#ed-tr-test', () => this._trTest());
    trBind('#ed-tr-lcheck', () => this._trLibreCheck());
    trBind('#ed-tr-ltest', () => this._trLibreTest());
    trBind('#ed-tr-save', () => this._trSave());
    const opmlOpenBtn = this.querySelector('#ed-opml-open');
    if (opmlOpenBtn) {
      opmlOpenBtn.addEventListener('click', () => {
        // Vale anche se il campo "change" non è ancora scattato (clic subito dopo aver incollato).
        if (opmlUrlEl && opmlUrlEl.value.trim() !== (this._config.opml_url || '')) this._upd('opml_url', opmlUrlEl.value.trim());
        this._openOpmlImport();
      });
    }

    const feedNewVerifyBtn = this.querySelector('#feed-new-verify');
    if (feedNewVerifyBtn) {
      feedNewVerifyBtn.addEventListener('click', () => {
        const urlEl = this.querySelector('#feed-new-url');
        const nameEl = this.querySelector('#feed-new-name');
        this._verifyFeedUrl(feedNewVerifyBtn, urlEl ? urlEl.value.trim() : '', nameEl ? nameEl.value.trim() : '');
      });
    }
  }

  // ─── Fonti RSS lato server: fetch helper ─────────────────────────────────
  _feedAdminFullUrl() {
    let base = (this._config.feed_admin_url || DEFAULT_FEED_ADMIN_BASE_URL || '').trim();
    if (!base) return '';
    // Se nel campo è rimasto salvato un URL "vecchio" che includeva già il
    // nome del file (da configurazioni precedenti), lo togliamo per evitare
    // di aggiungerlo due volte.
    base = base.replace(new RegExp(FEED_ADMIN_FILENAME.replace('.', '\\.') + '/?$'), '');
    if (!/\/$/.test(base)) base += '/'; // assicura lo slash finale prima del nome file
    return base + FEED_ADMIN_FILENAME;
  }

  // ───────── Dove tradurre (Google / Ollama) ─────────
  _trUrl() {
    const full = this._feedAdminFullUrl();
    return full ? full.replace(new RegExp(FEED_ADMIN_FILENAME.replace('.', '\\.') + '$'), TRANSLATE_ADMIN_FILENAME) : '';
  }

  // Stesso schema di _feedApi: token sia nell'intestazione sia nell'indirizzo (alcuni proxy
  // non inoltrano le intestazioni personalizzate). Ritorna sempre il JSON, anche con ok:false.
  async _trApi(body, timeoutMs = 30000) {
    const base = this._trUrl();
    const token = (this._config.feed_admin_token || '').trim();
    if (!base || !token) throw new Error(this._t().ed.tr_need_token);
    const url = base + (base.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(token);
    const opts = body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-API-Token': token }, body: JSON.stringify(body) }
      : { method: 'GET', headers: { 'X-API-Token': token } };
    let res;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    if (ctrl) opts.signal = ctrl.signal;
    try {
      res = await fetch(url, opts);
    } catch (e) {
      if (timer) clearTimeout(timer);
      if (e && e.name === 'AbortError') throw new Error(this._trFmt(this._t().ed.tr_timeout, { s: Math.round(timeoutMs / 1000) }));
      // "Failed to fetch" non dice nulla. Se il file manca, Apache risponde 404 senza le
      // intestazioni CORS e il browser lo nasconde proprio così: lo si spiega.
      const t = this._t().ed;
      if (typeof location !== 'undefined' && location.protocol === 'https:' && /^http:\/\//i.test(base)) throw new Error(t.tr_net_mixed);
      throw new Error(this._trFmt(t.tr_net, { file: TRANSLATE_ADMIN_FILENAME, url: base }));
    }
    if (timer) clearTimeout(timer);
    let data;
    try { data = await res.json(); } catch { throw new Error('HTTP ' + res.status + ' (' + TRANSLATE_ADMIN_FILENAME + '?)'); }
    if (res.status === 404) throw new Error(TRANSLATE_ADMIN_FILENAME + ': 404');
    if (res.status === 401) throw new Error('token');
    if (!data.ok && !data.error) throw new Error('HTTP ' + res.status);
    return data;
  }

  _trSay(text, isError = false) {
    const el = this.querySelector('#ed-tr-status');
    if (!el) return;
    el.textContent = text || '';
    el.style.color = isError ? 'var(--error-color,#f44336)' : '';
  }

  _trFmt(tpl, vars) { return String(tpl).replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m)); }
  _trTime(ts) { return new Date(ts * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }

  // I servizi scelti, nell'ordine: ["libre", "ollama", "google"]. Vuoti e ripetizioni non contano.
  _trOrder() {
    const val = (id) => { const el = this.querySelector(id); return el ? el.value : ''; };
    const out = [];
    [val('#ed-tr-provider') || 'google', val('#ed-tr-second'), val('#ed-tr-third')].forEach((e) => { if (e && !out.includes(e)) out.push(e); });
    return out;
  }

  // Riempie i menu "poi": ognuno offre solo i servizi non ancora scelti; la terza scelta c'è solo se c'è la seconda.
  _trSyncOrder(forced) {
    const t = this._t().ed;
    const first = this.querySelector('#ed-tr-provider'), second = this.querySelector('#ed-tr-second'), third = this.querySelector('#ed-tr-third');
    if (!first || !second || !third) return;
    const names = { google: t.tr_google, ollama: t.tr_ollama, libre: t.tr_libre };
    const fill = (sel, taken, want) => {
      sel.innerHTML = '';
      sel.appendChild(new Option(t.tr_none, ''));
      ['google', 'ollama', 'libre'].filter((e) => !taken.includes(e)).forEach((e) => sel.appendChild(new Option(names[e], e)));
      sel.value = want && !taken.includes(want) ? want : '';
    };
    const f = forced || {};
    if (f.first) first.value = f.first;
    fill(second, [first.value], f.second !== undefined ? f.second : second.value);
    third.disabled = !second.value;
    fill(third, [first.value, second.value], second.value ? (f.third !== undefined ? f.third : third.value) : '');
    third.disabled = !second.value;
    this._trPrevFirst = first.value;          // serve a scambiare le scelte se la nuova prima era già seconda o terza
  }

  // Compaiono i campi dei servizi scelti: Ollama (indirizzo, modello…) e/o il traduttore (indirizzo, percorso…).
  _trToggle() {
    const box = this.querySelector('#ed-tr-ollama');
    const lbox = this.querySelector('#ed-tr-libre');
    if (!box) return;
    const order = this._trOrder();
    box.hidden = !order.includes('ollama');
    if (lbox) lbox.hidden = !order.includes('libre');
  }

  // Riempie il menu dei modelli. Se il modello salvato non è nell'elenco lo si tiene comunque
  // (altrimenti un controllo a server spento lo cancellerebbe dalla scelta).
  _trFillModels(models, current) {
    const sel = this.querySelector('#ed-tr-model');
    if (!sel) return;
    const names = (models || []).map(m => m.name);
    if (current && !names.includes(current)) names.unshift(current);
    sel.innerHTML = '';
    if (!names.length) { sel.appendChild(new Option('', '')); return; }
    (models || []).forEach(m => {
      const extra = [m.params, m.size_mb ? Math.round(m.size_mb / 100) / 10 + ' GB' : ''].filter(Boolean).join(', ');
      sel.appendChild(new Option(m.name + (extra ? ' (' + extra + ')' : ''), m.name));
    });
    if (current && !(models || []).some(m => m.name === current)) sel.insertBefore(new Option(current, current), sel.firstChild);
    sel.value = current && names.includes(current) ? current : names[0];
  }

  async _trLoad() {
    const t = this._t().ed;
    if (!this.querySelector('#ed-tr-provider')) return;
    if (!(this._config.feed_admin_token || '').trim() || !this._trUrl()) { this._trSay(t.tr_need_token); return; }
    this._trSay(t.tr_loading);
    try {
      const d = await this._trApi();
      // Una risposta "ok:false" (es. manca lib/translate_cache.php) non deve azzerare i campi.
      if (!d.ok) { this._trSay(this._trFmt(t.tr_err, { msg: d.error }), true); return; }
      const st = d.settings || {};
      const o = st.ollama || {};
      const set = (id, v) => { const el = this.querySelector(id); if (el) el.value = v; };
      set('#ed-tr-provider', st.provider || 'google');
      set('#ed-tr-host', o.host || '');
      set('#ed-tr-port', o.port || 11434);
      set('#ed-tr-threads', o.threads || 0);
      const l = st.libre || {};
      set('#ed-tr-lhost', l.host || '');
      set('#ed-tr-lport', l.port || 11434);
      set('#ed-tr-lpath', l.path || '/translate');
      set('#ed-tr-lsource', l.source || 'auto');
      // L'ordine arriva dal server; se è un server meno recente lo si ricava da servizio + interruttori di ripiego.
      let order = Array.isArray(st.order) && st.order.length ? st.order.slice(0, 3) : null;
      if (!order) {
        const p = st.provider || 'google';
        order = p === 'ollama' ? ['ollama'].concat(o.fallback_google ? ['google'] : [])
          : (p === 'libre' ? ['libre'].concat(l.fallback_google ? ['google'] : [])
            : ['google'].concat(o.fallback_ollama ? ['ollama'] : [], l.fallback_libre ? ['libre'] : []));
      }
      this._trSyncOrder({ first: order[0], second: order[1] || '', third: order[2] || '' });
      this._trFillModels([], o.model || '');
      this._trToggle();
      const s = d.status || {};
      const lines = [];
      if (s.google) {
        lines.push(s.google.cooldown_until
          ? this._trFmt(t.tr_g_pause, { time: this._trTime(s.google.cooldown_until), code: s.google.last_code || 429 })
          : this._trFmt(t.tr_g_ok, { n: s.google.hour_calls, max: s.google.hourly_budget }));
      }
      if (s.ollama && s.ollama.last_ok) lines.push(this._trFmt(t.tr_o_last, { time: this._trTime(s.ollama.last_ok), s: Math.round(s.ollama.last_ms / 100) / 10, model: s.ollama.last_model }));
      if (s.ollama && s.ollama.last_error && s.ollama.last_error_at) lines.push(this._trFmt(t.tr_o_err, { time: this._trTime(s.ollama.last_error_at), msg: s.ollama.last_error }));
      if (s.libre && s.libre.last_ok) lines.push(this._trFmt(t.tr_l_last, { time: this._trTime(s.libre.last_ok), s: Math.round(s.libre.last_ms / 100) / 10 }));
      if (s.libre && s.libre.last_error && s.libre.last_error_at) lines.push(this._trFmt(t.tr_l_err, { time: this._trTime(s.libre.last_error_at), msg: s.libre.last_error }));
      if (s.cache_entries) lines.push(this._trFmt(t.tr_cache, { n: s.cache_entries }));
      this._trSay(lines.join('\n'));
    } catch (e) {
      this._trSay(this._trFmt(t.tr_err, { msg: e.message }), true);
    }
  }

  _trForm() {
    const v = (id) => { const el = this.querySelector(id); return el ? el.value.trim() : ''; };
    const order = this._trOrder();
    return {
      order, provider: order[0] || 'google',
      host: v('#ed-tr-host'), port: v('#ed-tr-port'), model: v('#ed-tr-model'), threads: v('#ed-tr-threads') || '0',
      // traduttore locale
      lhost: v('#ed-tr-lhost'), lport: v('#ed-tr-lport'), lpath: v('#ed-tr-lpath') || '/translate', lsource: v('#ed-tr-lsource') || 'auto',
    };
  }

  async _trCheck() {
    const t = this._t().ed; const f = this._trForm();
    this._trSay(t.tr_checking);
    try {
      const d = await this._trApi({ action: 'models', host: f.host, port: f.port });
      if (!d.ok) { this._trSay(this._trFmt(t.tr_err, { msg: d.error }), true); return; }
      this._trFillModels(d.models, f.model);
      this._trSay(d.models.length ? this._trFmt(t.tr_models_ok, { n: d.models.length, v: d.ollama_version || '?' }) : t.tr_models_none, !d.models.length);
    } catch (e) { this._trSay(this._trFmt(t.tr_err, { msg: e.message }), true); }
  }

  async _trTest() {
    const t = this._t().ed; const f = this._trForm();
    if (!f.model) { this._trSay(t.tr_pick_model, true); return; }
    // Un modello locale può metterci a lungo (soprattutto la prima volta, quando si carica in
    // memoria): si mostra il tempo che passa, così si capisce che sta lavorando.
    const t0 = Date.now();
    const tick = () => {
      const sec = Math.round((Date.now() - t0) / 1000);
      this._trSay(this._trFmt(t.tr_testing_s, { s: sec }) + (sec >= 5 ? '\n' + t.tr_testing_hint : ''));
    };
    tick();
    const timer = setInterval(tick, 1000);
    try {
      const d = await this._trApi({ action: 'test', host: f.host, port: f.port, model: f.model, threads: f.threads }, this._trTestTimeoutMs || 120000);
      clearInterval(timer);
      if (!d.ok) {
        // Se Ollama non ha risposto in tempo il server dice se il modello è in memoria o no.
        const hint = d.loaded === true ? '\n' + t.tr_loaded_yes : (d.loaded === false ? '\n' + t.tr_loaded_no : '');
        this._trSay(this._trFmt(t.tr_err, { msg: d.error }) + hint, true);
        return;
      }
      // Quanto è andato a caricare il modello e a che velocità genera: serve a scegliere il modello.
      const r1 = (ms) => Math.round(ms / 100) / 10;
      const stats = (d.load_ms != null && d.tokens_per_s != null)
        ? (d.prompt_ms != null
          ? this._trFmt(t.tr_stats2, { load: r1(d.load_ms), prompt: r1(d.prompt_ms), tps: d.tokens_per_s })
          : this._trFmt(t.tr_stats, { load: r1(d.load_ms), tps: d.tokens_per_s })) : '';
      this._trSay(this._trFmt(t.tr_test_ok, { s: Math.round(d.ms / 100) / 10, text: d.translation }) + stats);
    } catch (e) { clearInterval(timer); this._trSay(this._trFmt(t.tr_err, { msg: e.message }), true); }
  }

  // Traduttore locale: verifica del collegamento (elenco delle lingue)
  async _trLibreCheck() {
    const t = this._t().ed; const f = this._trForm();
    if (!f.lhost) { this._trSay(t.tr_l_need_host, true); return; }
    this._trSay(t.tr_checking_l);
    try {
      const d = await this._trApi({ action: 'libre_check', host: f.lhost, port: f.lport, path: f.lpath });
      if (!d.ok) {
        // Senza elenco delle lingue il servizio può funzionare lo stesso: non è un errore, si prova una traduzione.
        if (d.kind === 'format') this._trSay(t.tr_l_nolist); else this._trSay(this._trFmt(t.tr_err, { msg: d.error }), true);
        return;
      }
      if (!d.has_italian) { this._trSay(t.tr_l_noit, true); return; }
      this._trSay(this._trFmt(t.tr_l_ok, { n: (d.languages || []).length, from: (d.to_italian || []).join(', ') || '–' }));
    } catch (e) { this._trSay(this._trFmt(t.tr_err, { msg: e.message }), true); }
  }

  // Traduttore locale: prova di una traduzione, con i secondi che passano
  async _trLibreTest() {
    const t = this._t().ed; const f = this._trForm();
    if (!f.lhost) { this._trSay(t.tr_l_need_host, true); return; }
    const t0 = Date.now();
    const tick = () => this._trSay(this._trFmt(t.tr_testing_s, { s: Math.round((Date.now() - t0) / 1000) }));
    tick();
    const timer = setInterval(tick, 1000);
    try {
      const d = await this._trApi({ action: 'libre_test', host: f.lhost, port: f.lport, path: f.lpath, source: f.lsource }, 40000);
      clearInterval(timer);
      if (!d.ok) { this._trSay(this._trFmt(t.tr_err, { msg: d.error }), true); return; }
      this._trSay(this._trFmt(t.tr_l_test_ok, { s: Math.round(d.ms / 100) / 10, text: d.translation }) + (d.detected ? this._trFmt(t.tr_l_detected, { lang: d.detected }) : ''));
    } catch (e) { clearInterval(timer); this._trSay(this._trFmt(t.tr_err, { msg: e.message }), true); }
  }

  async _trSave() {
    const t = this._t().ed; const f = this._trForm();
    try {
      const d = await this._trApi({ action: 'save', order: f.order, provider: f.provider,
        ollama: { host: f.host, port: f.port, model: f.model, threads: f.threads },
        libre: { host: f.lhost, port: f.lport, path: f.lpath, source: f.lsource } });
      if (!d.ok) { this._trSay(this._trFmt(t.tr_err, { msg: d.error }), true); return; }
      this._trSay(t.tr_saved);
    } catch (e) { this._trSay(this._trFmt(t.tr_err, { msg: e.message }), true); }
  }

  // Indirizzo della pagina di scelta: stessa cartella di sources_admin.php.
  // Token e indirizzo OPML viaggiano nella parte dopo "#": il browser non la
  // invia mai al server, quindi non finisce nei log di Apache né in nessun
  // "Referer". La pagina poi la toglie dall'indirizzo visibile.
  _opmlImportPageUrl() {
    const full = this._feedAdminFullUrl();
    if (!full) return '';
    const page = full.replace(new RegExp(FEED_ADMIN_FILENAME.replace('.', '\\.') + '$'), OPML_IMPORT_PAGE);
    const params = new URLSearchParams();
    const token = (this._config.feed_admin_token || '').trim();
    const opml = (this._config.opml_url || '').trim();
    if (token) params.set('token', token);
    if (opml) params.set('opml', opml);
    params.set('lang', this._getLang());
    return page + '#' + params.toString();
  }

  _openOpmlImport() {
    const status = this.querySelector('#ed-opml-status');
    const t = this._t();
    const token = (this._config.feed_admin_token || '').trim();
    if (!token) {
      if (status) { status.textContent = t.ed.opml_need_token; status.style.color = 'var(--error-color,#f44336)'; status.style.opacity = '1'; }
      return false;
    }
    if (status) { status.textContent = t.ed.opml_hint; status.style.color = ''; status.style.opacity = '0.7'; }
    const url = this._opmlImportPageUrl();
    if (!url) return false;
    // Nell'app Android si usa il browser dell'app, come per gli articoli.
    if (window.externalApp?.openExternalUrl) { window.externalApp.openExternalUrl(url); return true; }
    window.open(url, '_blank', 'noopener');
    return true;
  }

  async _feedApi(body) {
    const baseUrl = this._feedAdminFullUrl();
    const token = (this._config.feed_admin_token || '').trim();
    if (!baseUrl) throw new Error(this._t().ed.feed_set_url_first);
    // Il token viene inviato sia come header che come query string: alcuni
    // server (proxy/Apache con certe config) non inoltrano header HTTP
    // personalizzati al PHP, quindi la query string è il fallback affidabile.
    const url = baseUrl + (baseUrl.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(token);
    const opts = body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-API-Token': token }, body: JSON.stringify(body) }
      : { method: 'GET', headers: { 'X-API-Token': token } };
    const res = await fetch(url, opts);
    let data;
    try { data = await res.json(); } catch { throw new Error('Risposta non JSON dal server (' + res.status + ')'); }
    if (!res.ok || !data.ok) throw new Error(data.error || ('HTTP ' + res.status));
    return data;
  }

  async _loadFeedSources() {
    const container = this.querySelector('#ed-feed-sources');
    if (!container) return;
    const t = this._t();
    if (!this._feedAdminFullUrl()) {
      container.innerHTML = `<div class="rss-feed-msg">${t.ed.feed_set_url_first}</div>`;
      return;
    }
    container.innerHTML = `<div class="rss-feed-msg">${t.ed.feed_loading}</div>`;
    try {
      const data = await this._feedApi(null);
      this._renderFeedSourcesList(data.sources || []);
    } catch (e) {
      container.innerHTML = `<div class="rss-feed-msg error">${t.ed.feed_load_error}: ${e.message}</div>`;
    }
  }

  _renderFeedSourcesList(list) {
    const container = this.querySelector('#ed-feed-sources');
    if (!container) return;
    const t = this._t();
    if (list.length === 0) {
      container.innerHTML = `<div class="rss-feed-msg">—</div>`;
      return;
    }
    container.innerHTML = list.map(f => `
      <div class="rss-src-row" data-feed-id="${f.id}" style="flex-wrap:wrap;">
        <input type="text" data-field="name" value="${(f.name || '').replace(/"/g, '&quot;')}" style="flex:1 1 90px;min-width:0;"/>
        <input type="text" data-field="url" value="${(f.url || '').replace(/"/g, '&quot;')}" style="flex:2 1 140px;min-width:0;"/>
        <select data-field="type" style="flex-shrink:0;">
          <option value="standard" ${f.type === 'standard' ? 'selected' : ''}>standard</option>
          <option value="google_news" ${f.type === 'google_news' ? 'selected' : ''}>google_news</option>
        </select>
        <input type="color" data-field="color" value="${(f.color && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(f.color)) ? f.color : '#1a73e8'}" title="${t.ed.feed_color}" style="width:36px;height:32px;padding:2px;flex-shrink:0;"/>
        <button class="rss-verify" data-feed-id="${f.id}" title="${t.ed.feed_verify}">🔍</button>
        <button class="rss-save" data-feed-id="${f.id}">💾</button>
        <button class="rss-del" data-feed-id="${f.id}">✕</button>
      </div>`).join('');

    container.querySelectorAll('.rss-verify').forEach(btn => {
      btn.addEventListener('click', () => this._verifyFeedRow(btn, btn.closest('.rss-src-row')));
    });
    container.querySelectorAll('.rss-save').forEach(btn => {
      btn.addEventListener('click', () => this._saveFeedSource(btn.dataset.feedId, btn.closest('.rss-src-row')));
    });
    container.querySelectorAll('.rss-del').forEach(btn => {
      btn.addEventListener('click', () => this._deleteFeedSource(btn.dataset.feedId));
    });
  }

  _readFeedRow(row) {
    return {
      name: row.querySelector('[data-field="name"]').value.trim(),
      url: row.querySelector('[data-field="url"]').value.trim(),
      type: row.querySelector('[data-field="type"]').value,
      color: row.querySelector('[data-field="color"]').value.trim(),
    };
  }

  // Legge l'URL (e il nome, per il titolo del popup) DIRETTAMENTE dai campi
  // della riga (non dal server): così "Verifica" testa quello che l'utente
  // ha scritto in QUESTO momento, anche se non ha ancora premuto 💾 salva.
  _verifyFeedRow(btn, row) {
    const urlEl = row ? row.querySelector('[data-field="url"]') : null;
    const nameEl = row ? row.querySelector('[data-field="name"]') : null;
    this._verifyFeedUrl(btn, urlEl ? urlEl.value.trim() : '', nameEl ? nameEl.value.trim() : '');
  }

  async _verifyFeedUrl(btn, url, name) {
    const t = this._t();
    if (!url) {
      this._showVerifyPopup(name, `<div class="rss-verify-error">${t.ed.feed_verify_no_url}</div>`);
      return;
    }
    const base = this._feedAdminFullUrl();
    if (!base) {
      this._showVerifyPopup(name, `<div class="rss-verify-error">${t.ed.feed_set_url_first}</div>`);
      return;
    }
    // test_feed.php sta sempre accanto a sources_admin.php sullo stesso
    // server: riusiamo la stessa base URL, sostituendo solo il nome file.
    const testUrl = base.replace(new RegExp(FEED_ADMIN_FILENAME.replace('.', '\\.') + '$'), 'test_feed.php');
    const token = (this._config.feed_admin_token || '').trim();

    const origLabel = btn.textContent;
    btn.disabled = true;
    btn.textContent = '…';
    try {
      const res = await fetch(
        testUrl + (testUrl.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(token) + '&url=' + encodeURIComponent(url),
        { headers: { 'X-API-Token': token } }
      );
      let data;
      try { data = await res.json(); } catch { throw new Error('Risposta non JSON dal server (' + res.status + ')'); }
      if (!res.ok || !data.ok) throw new Error(data.error || ('HTTP ' + res.status));

      const itemsHtml = (data.sample_items || []).map(it => `
        <div class="rss-verify-item">
          <div class="rss-verify-item-title">${(it.title || '').replace(/</g, '&lt;')}</div>
          ${it.pubDate ? `<div class="rss-verify-item-date">${this._formatVerifyDate(it.pubDate)}</div>` : ''}
        </div>`).join('');

      const summary = t.ed.feed_verify_ok
        .replace('{n}', data.items_found)
        .replace('{format}', data.format);

      this._showVerifyPopup(name, `
        <div class="rss-verify-summary">${summary}</div>
        ${itemsHtml}
      `);
    } catch (e) {
      this._showVerifyPopup(name, `<div class="rss-verify-error">${t.ed.feed_verify_error}: ${e.message}</div>`);
    } finally {
      btn.disabled = false;
      btn.textContent = origLabel;
    }
  }

  // Formattazione data leggera, indipendente da RssNewsCard (l'editor gira
  // in una classe separata e non ha accesso a _formatDate/_getDateLocale).
  _formatVerifyDate(pubDate) {
    try {
      const d = new Date(pubDate);
      if (isNaN(d.getTime())) return pubDate;
      return d.toLocaleString(undefined, {
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit'
      });
    } catch { return pubDate; }
  }

  // Popup personalizzato al posto di alert(): il titolo è il NOME della
  // fonte (non l'indirizzo/host della pagina, che è quello che il dialogo
  // nativo del browser mostrerebbe automaticamente).
  //
  // Usiamo un <dialog> nativo con showModal() invece di un semplice div con
  // z-index alto: il dialog di modifica di Home Assistant è anch'esso un
  // <dialog> nativo (o equivalente), che vive nel "top layer" del browser —
  // uno strato SOPRA qualunque z-index, per quanto alto. Un div normale,
  // per quanto z-index:2147483647, non può mai comparire sopra un elemento
  // nel top layer. Un <dialog> aperto con showModal() invece entra anche
  // lui nel top layer, e l'ultimo aperto vince (appare sopra i precedenti),
  // quindi il nostro popup risulterà sempre sopra quello di HA.
  _showVerifyPopup(name, bodyHtml) {
    const existing = document.querySelector('.rss-verify-popup-dialog');
    if (existing) existing.remove();

    const t = this._t();
    const dialog = document.createElement('dialog');
    dialog.className = 'rss-verify-popup-dialog';
    dialog.innerHTML = `
      <style>
        .rss-verify-popup-dialog{border:none;border-radius:8px;padding:0;max-width:420px;width:calc(100vw - 32px);max-height:80vh;background:var(--card-background-color,#1c1c1c);color:var(--primary-text-color,#fff);box-shadow:0 4px 24px rgba(0,0,0,0.4);}
        .rss-verify-popup-dialog::backdrop{background:rgba(0,0,0,0.5);}
        .rss-verify-popup-header{display:flex;justify-content:space-between;align-items:center;padding:14px 16px;border-bottom:1px solid var(--divider-color,#333);}
        .rss-verify-popup-header h3{margin:0;font-size:16px;font-weight:600;}
        .rss-verify-popup-close{background:none;border:none;color:inherit;font-size:20px;cursor:pointer;line-height:1;opacity:0.7;padding:0 4px;}
        .rss-verify-popup-close:hover{opacity:1;}
        .rss-verify-popup-body{padding:14px 16px;overflow-y:auto;max-height:calc(80vh - 50px);}
        .rss-verify-summary{font-size:14px;font-weight:600;margin-bottom:10px;}
        .rss-verify-item{padding:8px 0;border-top:1px solid var(--divider-color,#333);}
        .rss-verify-item:first-of-type{border-top:none;}
        .rss-verify-item-title{font-size:13px;line-height:1.4;}
        .rss-verify-item-date{font-size:11px;opacity:0.65;margin-top:2px;}
        .rss-verify-error{font-size:14px;color:var(--error-color,#f44336);}
      </style>
      <div class="rss-verify-popup-header">
        <h3>${(name && name.trim()) ? name.trim().replace(/</g, '&lt;') : t.ed.feed_verify}</h3>
        <button class="rss-verify-popup-close">✕</button>
      </div>
      <div class="rss-verify-popup-body">${bodyHtml}</div>
    `;
    // Click sul backdrop (fuori dal riquadro, ma dentro il <dialog>) -> chiudi.
    dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
    dialog.querySelector('.rss-verify-popup-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => dialog.remove());

    document.body.appendChild(dialog);
    dialog.showModal();
  }

  async _addFeedSource() {
    const name = this.querySelector('#feed-new-name');
    const url = this.querySelector('#feed-new-url');
    const type = this.querySelector('#feed-new-type');
    const color = this.querySelector('#feed-new-color');
    const source = {
      name: name.value.trim(),
      url: url.value.trim(),
      type: type.value,
      color: color.value.trim(),
    };
    try {
      await this._feedApi({ action: 'add', source });
      name.value = ''; url.value = ''; type.value = 'standard'; color.value = '#1a73e8';
      this._loadFeedSources();
    } catch (e) {
      alert(e.message);
    }
  }

  async _saveFeedSource(id, row) {
    try {
      const source = this._readFeedRow(row);
      await this._feedApi({ action: 'edit', id: parseInt(id, 10), source });
      this._loadFeedSources();
    } catch (e) {
      alert(e.message);
    }
  }

  async _deleteFeedSource(id) {
    if (!confirm('Eliminare questa fonte RSS dal server?')) return;
    try {
      await this._feedApi({ action: 'delete', id: parseInt(id, 10) });
      this._loadFeedSources();
    } catch (e) {
      alert(e.message);
    }
  }

  _syncFields() {
    const c = this._config;
    const set = (id, val) => { const el = this.querySelector(id); if (el && document.activeElement !== el) el.value = val ?? ''; };
    const setChk = (id, val) => { const el = this.querySelector(id); if (el) el.checked = !!val; };
    set('#ed-title',     c.title);
    set('#ed-entity',    c.entity);
    set('#ed-height',    c.card_height);
    set('#ed-max-width', c.max_width || 0);
    set('#ed-col-min',   c.column_min_width || 380);
    set('#ed-titlesize', c.title_font_size);
    set('#ed-descsize',  c.desc_font_size);
    set('#ed-card-title-color-text',    c.card_title_color);
    set('#ed-article-title-color-text', c.article_title_color);
    set('#ed-desc-color-text',          c.desc_color);
    set('#ed-feed-admin-url',           c.feed_admin_url);
    set('#ed-feed-admin-token',         c.feed_admin_token);
    set('#ed-opml-url',                 c.opml_url);
    set('#ed-style',                    c.style === 'oldpaper' ? 'oldpaper' : 'modern');
    set('#ed-op-masthead',              c.oldpaper_masthead);
    set('#ed-op-font',                  c.oldpaper_font || 'classico');
    set('#ed-op-tone',                  c.oldpaper_tone || 'seppia');
    set('#ed-op-photos',                c.oldpaper_photos || 'seppia');
    const opOpts = this.querySelector('#ed-op-opts');
    if (opOpts) opOpts.hidden = c.style !== 'oldpaper';
    setChk('#tog-source', c.show_source !== false);
    setChk('#tog-date',   c.show_date !== false);
    setChk('#tog-desc',   c.show_description !== false);
    setChk('#tog-original', c.show_original !== false);
    setChk('#tog-summary', c.summary_popup !== false);
    setChk('#tog-summary-loc', c.summary_location !== false);
    setChk('#tog-summary-stats', c.summary_stats !== false);
    setChk('#tog-full-width', c.full_width !== false);
    setChk('#tog-layout-debug', c.layout_debug === true);
    setChk('#tog-auto-height', c.auto_height === true);
    const heightInput = this.querySelector('#ed-height');
    if (heightInput) heightInput.disabled = c.auto_height === true;
  }

  _upd(key, value) {
    this._config = { ...this._config, [key]: value };
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: this._config } }));
  }
}

customElements.define('rss-news-card', RssNewsCard);
customElements.define('rss-news-card-editor', RssNewsCardEditor);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'rss-news-card',
  name: 'RSS News Card',
  description: 'Scrollable RSS news card with multi-source support.',
  preview: true,
});
