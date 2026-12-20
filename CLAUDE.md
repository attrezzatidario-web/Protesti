# ProTesti — note per Claude

App web (solo HTML/JS, gira su GitHub Pages) che trasforma un testo incollato, un PDF, un .txt o un .docx
in una presentazione **ProPresenter** (`.probundle` o `.pro`) con **testo originale + traduzione** su ogni diapositiva,
con la stessa grafica dei canti già fatti (Helvetica Neue grassetto sopra, light sotto, 1920×1080).

## Come funziona
- `testo.js` — riconosce strofe e ritornelli (Strofa 1 / 1. / Refren / R: / Ritornello / Bridge / Final…), toglie accordi e segni di ripetizione, divide in diapositive (2 righe di default).
- `pro.js` — scrive il file `.pro` (protobuf) partendo dalla diapositiva modello in `modello.js`: cambia solo testi RTF e identificativi. Crea anche il `.probundle` (zip + manifesto con impronta BLAKE3).
- `file.js` — importa da link (lettore r.jina.ai, riserve allorigins e codetabs; sceglie il blocco più lungo di righe da canto) e legge PDF (pdf.js, caricato solo quando serve), .docx, .txt, .pro e .probundle (per riaprirli e modificarli).
- `app.js` — pagine (Converti, Canti = archivio in localStorage `protesti_archivio`, Impostazioni, Guida); anteprima aggiornata solo dove cambia (misura del testo con canvas, niente ridisegno completo); diapositiva a tutto schermo; controllo del file con `PRO.read` prima di scaricare, anteprima, traduzione automatica (Google Traduttore, riserva MyMemory). Le impostazioni fisse sono in localStorage `protesti_impostazioni` (oggetto `I`, valori iniziali `DEF`): ogni nuova regola da rispettare sempre va lì.
- Grafica: `kit.css` + `kit.js` del kit grafico; stile proprio in `style.css` (prefisso `pc-`).

## Cambiare la grafica delle diapositive
Esporta da ProPresenter un canto con la grafica voluta (due caselle: «Text» e «Traduzione»), poi:
`python3 strumenti/modello.py "Canto.pro" modello.js` e aumenta `?v=` in `index.html`.

## Prove
`python3 -m http.server 8765` e `node strumenti/prova.js` → «Tutto a posto su tutti gli schermi».

## Regole
- Rispondere in italiano, frasi brevi. Grafica dal kit (solo transform/opacity nelle animazioni, niente backdrop-filter).
- Il file .pro generato dal modello è identico byte per byte agli originali di ProPresenter (a parte gli UUID): non cambiare `pro.js` senza rifare la prova di ricostruzione (leggi un .pro con `PRO.read`, ricostruiscilo con `PRO.build` e confronta).
- A ogni modifica aumenta `?v=` dei file in `index.html` (l'app si aggiorna da sola) e `CACHE` in `sw.js`.
