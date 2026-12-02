# RSS Paper per Android

App che mostra la card **RSS Paper** a tutto schermo, con le stesse impostazioni che ha in Home Assistant.

- **Accesso**: al primo avvio inserisci l'indirizzo di Home Assistant (es. `http://192.168.1.10:8123`), l'utente e la password. Restano salvati sul telefono, nella memoria privata dell'app. Funziona anche con la verifica in due passaggi.
- **Stesse impostazioni di Home Assistant**: l'app cerca la card `custom:rss-news-card` nelle plance e usa la sua configurazione. Se la cambi in Home Assistant (dall'ingranaggio, dall'editor della plancia o in YAML), l'app si aggiorna subito, senza ricompilarla. Funziona anche al contrario: se sei amministratore, l'ingranaggio dell'app salva nella plancia.
- **Stesso codice della card**: l'app carica `rss-news-paper.js` da Home Assistant, cioè la versione installata con HACS. Quando aggiorni la card in HACS, l'app usa la nuova versione. Se Home Assistant non la serve, usa la copia contenuta nell'app.
- **Tutto schermo**: niente barre di sistema (si riaprono scorrendo dal bordo). Lo schermo resta acceso, ma si può cambiare dal menu.
- **Menu ⋮** in alto a destra: ricarica, scelta della card se ce n'è più di una, schermo sempre acceso, esci e cambia accesso.
- **Tasto indietro**: chiude riassunto, impostazioni o menu; se non c'è niente aperto, esce.
- Gli articoli e le altre pagine esterne si aprono nel browser del telefono.

Serve Android 7.0 o più recente.

## Installare

1. Scarica `dist/RSSPaper-1.0.0.apk` sul telefono.
2. Aprilo e consenti l'installazione da questa fonte quando Android lo chiede.
3. Apri **RSS Paper** e inserisci indirizzo, utente e password.

Il telefono deve raggiungere Home Assistant e il server news-aggregator, come quando apri la plancia dal browser.

## Come funziona

L'app è un WebView. La pagina che ospita la card (`assets/web/app.html`) viene servita dall'app stessa sotto l'indirizzo di Home Assistant, nel percorso `/<plancia>/__rsspaper/app.html`. Così le chiamate a Home Assistant (accesso, websocket) e al server delle notizie partono dallo stesso indirizzo da cui partono nel frontend di Home Assistant, e funzionano allo stesso modo.

L'accesso segue gli stessi passi della pagina di login di Home Assistant (`/auth/login_flow`, poi `/auth/token`). I token restano nella memoria della pagina; utente e password servono solo per rifare l'accesso quando i token scadono o vengono revocati.

## Compilare

Senza Gradle, con gli strumenti Android dei pacchetti Debian/Ubuntu:

```bash
sudo apt install aapt apksigner zipalign dalvik-exchange openjdk-17-jdk-headless zip curl
./build.sh
```

Il risultato è `build/RSSPaper-<versione>.apk`. Versione e codice si cambiano con `VERSION_NAME=1.0.1 VERSION_CODE=2 ./build.sh`.

Al primo build lo script crea la chiave di firma in `keystore/` (non è nel repository). **Conservala**: un aggiornamento si installa sopra l'app esistente solo se è firmato con la stessa chiave; con una chiave diversa bisogna disinstallare prima.
