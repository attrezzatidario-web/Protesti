/* ProTesti: incolla un testo o trascina un PDF → presentazione ProPresenter (.probundle) con traduzione. */
(() => {
  'use strict';
  const { $, $$, esc, words } = KIT;
  const LANGS = [['it', 'Italiano'], ['ro', 'Rumeno'], ['en', 'Inglese'], ['es', 'Spagnolo'], ['fr', 'Francese'], ['de', 'Tedesco'], ['uk', 'Ucraino'], ['ru', 'Russo']];
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { KIT.toast('Memoria del browser piena: elimina qualche canto vecchio', true); return false; } };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // ---------- impostazioni fisse: l'app le rispetta sempre ----------
  const KEY_I = 'protesti_impostazioni', DEF = { per: 2, maxChars: 35, capFirst: true, stripEnd: false, chorusAfter: false, autoTr: true, tl: 'it', main: 'tr', join: true, tidy: true };
  const old = load('protesti_v1', {});
  const I = Object.assign({}, DEF, load(KEY_I, null) || { per: old.per || 2, tl: old.tl || 'it' });
  if (!I.v35) { I.maxChars = 35; I.v35 = 1; }   // regola di Dario: massimo 35 caratteri per riga nel testo rumeno
  const saveI = () => store(KEY_I, I);

  // ---------- archivio dei canti (su questo dispositivo) e canto aperto ----------
  const KEY_A = 'protesti_archivio', KEY_C = 'protesti_aperto';
  const A = load(KEY_A, []);
  if (!A.length && old.orig && old.orig.trim()) A.push({ id: uid(), title: old.title || '', orig: old.orig, tr: old.tr || '', t: Date.now() });   // dalla prima versione
  let S = blank();   // all'apertura il campo è sempre vuoto e pronto: i canti fatti restano in «Canti»
  function blank() { return { id: uid(), title: '', orig: '', tr: '', t: Date.now() }; }
  function saveA() { store(KEY_A, A); store(KEY_C, S.id); }
  // salva il canto aperto: entra nell'archivio appena ha del testo, ne esce se lo svuoti
  function save() {
    const i = A.findIndex(x => x.id === S.id), has = S.orig.trim() || S.tr.trim();
    S.t = Date.now();
    if (has && i < 0) A.unshift(S); else if (!has && i >= 0) A.splice(i, 1);
    saveA();
  }
  function open(song) { S = song; store(KEY_C, S.id); fill(); fresh = true; preview(); }

  // ---------- movimento: solo transform e opacità, morbido con «riduci movimento» ----------
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const EZ = { out: 'cubic-bezier(.23, 1, .32, 1)', drawer: 'cubic-bezier(.32, .72, 0, 1)' };
  let fresh = true;                                   // prossima anteprima: entrata in cascata (canto nuovo)
  const anim = (el, k, o) => el && el.animate ? el.animate(RM.matches ? k.map(f => ({ opacity: f.opacity == null ? 1 : f.opacity })) : k, o) : null;
  function flash(el) { if (!el) return; el.classList.remove('pc-flash'); void el.offsetWidth; el.classList.add('pc-flash'); clearTimeout(el._fl); el._fl = setTimeout(() => el.classList.remove('pc-flash'), 900); }
  // pulsante che conferma: freccia che scende, spunta che si disegna, poi torna com'era
  function confirmBtn(b, label) {
    if (!b) return; clearTimeout(b._ok);
    if (!b._html) b._html = b.innerHTML;
    b.classList.remove('done'); void b.offsetWidth;
    b.innerHTML = `<svg class="pc-ck" viewBox="0 0 24 24"><path pathLength="1" d="m5 12.5 4.5 4.5L19 7.5"/></svg><span>${label}</span>`; b.classList.add('done');
    b._ok = setTimeout(() => { b.classList.remove('done'); b.innerHTML = b._html; b._html = null; }, 1700);
  }

  const EXAMPLE = {
    title: 'Doamne vreau să Te slujesc',
    orig: `1. Când nu Te cunoșteam, Tu m-ai chemat,\nCu dragoste M-ai ridicat,\nPrin Jertfa Ta, Isus, am fost sfințit\nȘi haine noi mi-ai dăruit.\n\nRefren:\nDoamne, vreau să Te slujesc cât voi trăi,\nDrumul Tău să îl urmez în fiecare zi,\nPână-n ziua când la cer mă vei chema,\nSunt aici, Isus, la dispoziția Ta.\n\n2. Părinte, mare har mi-ai dăruit,\nCa să-Ți slujesc, Domn infinit,\nEu doar un simplu rob neînsemnat,\nTu - Domn al Vieții, Împărat!\n\nRefren`,
    tr: `1. Quando non Ti conoscevo, Tu mi hai chiamato,\nCon amore mi hai rialzato,\nPer il Tuo sacrificio, Gesù, sono stato santificato\nE mi hai donato vesti nuove.\n\nRitornello:\nSignore, voglio servirTi finché vivrò,\nSeguire la Tua via ogni giorno,\nFino al giorno in cui mi chiamerai in cielo,\nEccomi, Gesù, a Tua disposizione.\n\n2. Padre, mi hai donato una grande grazia,\nDi servire Te, Signore infinito,\nIo, solo un semplice servo insignificante,\nTu, Signore della Vita, Re!\n\nRitornello`,
  };

  const ICON = {
    up: '<svg viewBox="0 0 24 24"><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg>',
    paste: '<svg viewBox="0 0 24 24"><rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    dl: '<svg viewBox="0 0 24 24"><path d="M12 4v12M7 11l5 5 5-5M5 20h14"/></svg>',
    spark: '<svg viewBox="0 0 24 24"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/></svg>',
    tidy: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h10M4 18h13"/><path d="m17 10 3 2-3 2"/></svg>',
    link: '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    left: '<svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg>',
    right: '<svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg>',
    zip: '<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M11 3v2h2v2h-2v2h2v2h-2v2"/><rect x="10" y="14" width="4" height="4" rx="1"/></svg>',
  };
  const kbd = s => `<kbd class="pc-k">${s}</kbd>`;
  const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';

  // ---------- pagine ----------
  const PAGES = {
    conv: () => `
      <section class="phead"><p class="eyebrow">Incolla, trascina, scarica</p><h1>${words('Da testo a ProPresenter')}</h1>
        <p class="psub">Incolla il canto o trascina un PDF: ottieni le diapositive con testo e traduzione, pronte da importare.</p></section>
      <div class="pc-grid">
        <div class="pc-col">
          <div class="card rv pc-ed">
            <div class="card-h"><h3>Testo del canto</h3><span class="pc-h-r"><span class="muted small" id="pc-count"></span><button type="button" class="btn sm" data-act="new" title="Inizia un canto nuovo (quello attuale resta in «Canti»)">${ICON.plus}<span>Nuovo</span></button></span></div>
            <button type="button" class="pc-drop" data-act="open">
              <span class="pc-drop-ic">${ICON.up}</span>
              <span><b>Trascina qui uno o più PDF</b> o file di testo<small>oppure tocca per sceglierli · anche .docx, .pro, .probundle</small></span>
            </button>
            <form class="pc-url" id="pc-urlf"><span class="pc-url-ic">${ICON.link}</span><input type="url" id="pc-url" inputmode="url" autocomplete="off" placeholder="Oppure incolla il link della canzone (es. resursecrestine.ro/…)"><button type="submit" class="btn sm primary">Importa</button></form>
            <label class="fld pc-title"><small>Titolo (diventa il nome in ProPresenter)</small><input id="pc-t" maxlength="120" autocomplete="off" placeholder="Es. Doamne vreau să Te slujesc" value="${esc(S.title)}"></label>
            <div class="pc-ta">
              <div class="pc-ta-h"><b>Testo originale</b><span class="pc-acts">
                <button type="button" class="btn sm" data-act="tidy" title="Etichette, un verso per riga, righe vuote tra le strofe">${ICON.tidy}<span>Riordina</span></button>
                <button type="button" class="btn sm" data-act="paste" title="Incolla dagli appunti">${ICON.paste}<span>Incolla</span></button>
                <button type="button" class="btn sm" data-act="clear" title="Svuota questo canto">${ICON.trash}<span>Svuota</span></button></span></div>
              <textarea id="pc-o" spellcheck="false" placeholder="Strofa 1:&#10;Prima riga&#10;Seconda riga&#10;&#10;Refren:&#10;…">${esc(S.orig)}</textarea>
            </div>
            <div class="pc-ta" id="pc-trbox">
              <div class="pc-ta-h"><b>Traduzione</b><span class="pc-acts">
                <select id="pc-tl" title="Lingua della traduzione">${LANGS.map(([k, n]) => `<option value="${k}" ${k === I.tl ? 'selected' : ''}>${n}</option>`).join('')}</select>
                <button type="button" class="btn sm pc-ai" data-act="translate" title="${MOD} + Invio">${ICON.spark}<span>Traduci in automatico</span></button></span></div>
              <textarea id="pc-r" spellcheck="false" placeholder="Stessa forma del testo originale: una riga tradotta per ogni riga, righe vuote tra le strofe.&#10;Oppure tocca «Traduci in automatico».">${esc(S.tr)}</textarea>
            </div>
            <p class="pc-hint muted small">Una riga vuota separa le strofe. Etichette: <b>Strofa 1</b>, <b>1.</b>, <b>Refren</b>, <b>R:</b>, <b>Ritornello</b>, <b>Bridge</b>, <b>Final</b>… Una riga con solo «Refren» ripete il ritornello. Tocca una diapositiva per vederla grande.</p>
          </div>
          <div class="card rv pc-set">
            <div class="card-h"><h3>Impostazioni in uso</h3><button type="button" class="btn sm" data-p="imp">Modifica</button></div>
            <div class="pc-chips">${setChips()}</div>
          </div>
        </div>
        <div class="pc-col pc-right">
          <div class="card rv pc-pv">
            <div class="card-h"><h3>Anteprima</h3><span class="pc-sum" id="pc-sum"></span></div>
            <div id="pc-warn"></div>
            <div id="pc-slides" class="pc-slides"></div>
            <div class="pc-exp">
              <button type="button" class="btn primary pc-go" data-act="dl" data-tr="1" title="${MOD} + S">${ICON.dl}<span>Scarica con traduzione</span></button>
              <button type="button" class="btn white pc-go2" data-act="dl" data-tr="0" title="${MOD} + Maiusc + S">${ICON.dl}<span>Scarica senza traduzione</span></button>
              <p class="pc-exp-n muted small">File <b>.probundle</b> da importare in ProPresenter · <button type="button" class="pc-lnk" data-act="dlpro" data-tr="1">solo .pro con traduzione</button> · <button type="button" class="pc-lnk" data-act="dlpro" data-tr="0">solo .pro senza</button></p>
            </div>
          </div>
        </div>
      </div>`,
    canti: () => `
      <section class="phead"><p class="eyebrow">Salvati su questo dispositivo</p><h1>${words('I tuoi canti')}</h1><p class="psub">Ogni canto che scrivi o apri resta qui: riaprilo, scaricalo o scaricali tutti insieme.</p></section>
      <div class="card rv pc-arch">
        <div class="pc-arch-bar">
          <label class="pc-find">${ICON.search}<input type="search" id="pc-q" placeholder="Cerca per titolo o parola" autocomplete="off"></label>
          <span class="pc-arch-b">
            <button type="button" class="btn sm" data-act="open" title="Aggiungi uno o più PDF">${ICON.up}<span>Aggiungi file</span></button>
            <button type="button" class="btn sm" data-act="new">${ICON.plus}<span>Nuovo</span></button>
            <button type="button" class="btn primary sm" data-act="zip" id="pc-zip">${ICON.zip}<span>Scarica tutti</span></button>
          </span>
        </div>
        <div id="pc-list" class="rows pc-list2"></div>
      </div>`,
    imp: () => `
      <section class="phead"><p class="eyebrow">Valgono per ogni canto</p><h1>${words('Impostazioni')}</h1><p class="psub">L'app le rispetta sempre. Restano salvate su questo dispositivo.</p></section>
      <div class="grid2 pc-imp">
        <div class="card rv"><div class="card-h"><h3>Diapositive</h3></div><div class="pc-opts">
          <div class="pc-opt"><small>Righe per diapositiva</small><div class="pc-seg">${[1, 2, 3, 4].map(n => `<button type="button" class="chip-f ${I.per === n ? 'on' : ''}" data-set="per" data-v="${n}">${n}</button>`).join('')}</div>
            <p class="muted small">Se una strofa ha righe dispari, l'ultima diapositiva ne ha una sola (come nei tuoi canti).</p></div>
          <div class="pc-opt"><small>Massimo caratteri per riga (testo originale)</small><div class="pc-seg">${[[0, 'Lascia così'], [30, '30'], [35, '35'], [40, '40'], [50, '50']].map(([n, t]) => `<button type="button" class="chip-f ${I.maxChars === n ? 'on' : ''}" data-set="maxChars" data-v="${n}">${t}</button>`).join('')}</div>
            <p class="muted small">Divide in due le righe più lunghe di tanti caratteri, tagliando vicino al centro (meglio dopo una virgola).</p></div>
          ${tg('join', 'Un verso per riga', 'unisce i versi spezzati su due righe e separa quelli scritti di seguito (succede con PDF e siti)')}
          ${tg('capFirst', 'Maiuscola a inizio riga', 'ogni riga inizia con la lettera maiuscola')}
          ${tg('stripEnd', 'Togli la punteggiatura a fine riga', 'virgole e punti finali spariscono dalle diapositive')}
        </div></div>
        <div class="card rv"><div class="card-h"><h3>Testo e traduzione</h3></div><div class="pc-opts">
          ${tg('tidy', 'Metti in ordine il testo da solo', 'quando incolli o apri un file: «Strofa 1:», «Ritornello:», un verso per riga')}
          ${tg('chorusAfter', 'Ritornello dopo ogni strofa', 'lo aggiunge da solo se nel testo è scritto una volta')}
          ${tg('autoTr', 'Traduci da solo', 'quando incolli o apri un PDF e la traduzione è vuota')}
          <div class="pc-opt"><small>Lingua della traduzione</small><select class="pc-sel" data-set="tl">${LANGS.map(([k, n]) => `<option value="${k}" ${k === I.tl ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
          <div class="pc-opt"><small>Il pulsante «Scarica» in alto e ${MOD} + S scaricano</small><div class="pc-seg">${[['tr', 'Con traduzione'], ['no', 'Senza traduzione']].map(([k, t]) => `<button type="button" class="chip-f ${I.main === k ? 'on' : ''}" data-set="main" data-v="${k}">${t}</button>`).join('')}</div></div>
        </div></div>
      </div>
      <div class="pc-imp-f"><button type="button" class="btn white" data-act="reset">Ripristina le impostazioni iniziali</button></div>`,
    guida: () => `
      <section class="phead"><p class="eyebrow">Guida veloce</p><h1>${words('Come si usa')}</h1><p class="psub">Tre passaggi, poi il canto è in ProPresenter.</p></section>
      <div class="grid3 pc-steps">
        <div class="card rv"><span class="pc-n">1</span><h3>Metti il testo</h3><p>Incolla il canto (da un sito, da WhatsApp, da un documento) oppure trascina uno o più <b>PDF</b> nella pagina. Tra una strofa e l'altra serve una <b>riga vuota</b>.</p></div>
        <div class="card rv"><span class="pc-n">2</span><h3>Controlla la traduzione</h3><p>Si traduce da sola (si può spegnere nelle Impostazioni). Puoi anche incollare la tua, con la <b>stessa forma</b>: stesse strofe, una riga per riga.</p></div>
        <div class="card rv"><span class="pc-n">3</span><h3>Scarica e importa</h3><p>Scegli <b>con</b> o <b>senza traduzione</b>. In ProPresenter: <b>File › Importa › File…</b> e scegli il file <b>.probundle</b> (oppure trascinalo nella Libreria).</p></div>
      </div>
      <div class="grid2">
        <div class="card rv"><div class="card-h"><h3>Etichette che capisco</h3></div>
          <table class="tbl"><thead><tr><th class="l">Scrivi</th><th class="l">Diventa in ProPresenter</th></tr></thead><tbody>
            <tr><td class="l"><b>Strofa 1:</b> · <b>1.</b> · <b>Verse 1</b></td><td class="l"><span class="chip blue">Verse 1</span></td></tr>
            <tr><td class="l"><b>Refren:</b> · <b>R:</b> · <b>Ritornello</b> · <b>Chorus</b></td><td class="l"><span class="chip bad">Chorus</span></td></tr>
            <tr><td class="l"><b>Pre-refren</b> · <b>Bridge</b> · <b>Punte</b> · <b>Final</b></td><td class="l"><span class="chip">Pre-Chorus · Bridge · Ending</span></td></tr>
            <tr><td class="l">blocco senza etichetta</td><td class="l">strofa successiva (o ritornello, se è uguale a uno già scritto)</td></tr>
            <tr><td class="l">riga con solo <b>Refren</b></td><td class="l">ripete il ritornello</td></tr>
          </tbody></table></div>
        <div class="card rv"><div class="card-h"><h3>Scorciatoie</h3></div>
          <table class="tbl pc-keys"><tbody>
            <tr><td class="l">${kbd(MOD)} ${kbd('S')}</td><td class="l">scarica (con o senza traduzione, come nelle Impostazioni)</td></tr>
            <tr><td class="l">${kbd(MOD)} ${kbd('Maiusc')} ${kbd('S')}</td><td class="l">scarica senza traduzione</td></tr>
            <tr><td class="l">${kbd(MOD)} ${kbd('Invio')}</td><td class="l">traduci in automatico</td></tr>
            <tr><td class="l">${kbd(MOD)} ${kbd('O')}</td><td class="l">apri PDF o file</td></tr>
            <tr><td class="l">${kbd('←')} ${kbd('→')} ${kbd('Esc')}</td><td class="l">nella diapositiva a tutto schermo</td></tr>
          </tbody></table></div>
      </div>
      <div class="card rv"><div class="card-h"><h3>Buono a sapersi</h3></div>
        <ul class="pc-list">
          <li>Le diapositive hanno <b>la stessa grafica</b> dei tuoi canti: testo in grassetto sopra, traduzione sotto, 1920×1080.</li>
          <li><b>Ordine delle diapositive:</b> un verso per riga, <b>2 versi per diapositiva</b> (si cambia nelle Impostazioni). La traduzione segue gli stessi versi: il verso 1 e 2 tradotti stanno sotto il verso 1 e 2 originali.</li>
          <li>Puoi anche incollare il <b>link</b> della pagina di un canto (per esempio da resursecrestine.ro): l'app prende il testo da sola. Se una pagina non funziona, copia il testo e incollalo.</li>
          <li>Dai PDF i versi spezzati su due righe vengono riuniti, e i versi scritti di seguito vengono separati. Il pulsante <b>Riordina</b> mette il testo in ordine con «Strofa 1:», «Ritornello:» e una riga vuota tra le strofe.</li>
          <li>Tocca una diapositiva per vederla <b>a tutto schermo</b>; da lì «Modifica» ti porta alla riga giusta nel testo.</li>
          <li>Se una strofa tradotta ha un numero di righe diverso dall'originale, il gruppo è segnato in arancione.</li>
          <li>I segni di ripetizione (<b>/: … :/</b>, <b>(x2)</b>, <b>bis</b>) e le righe di <b>accordi</b> vengono tolti. Se la prima riga è da sola, diventa il <b>titolo</b>.</li>
          <li>Prima di ogni scaricamento l'app <b>rilegge il file</b> creato e controlla che ogni diapositiva sia giusta.</li>
          <li>Tutto resta su questo dispositivo, nella pagina <b>Canti</b>. Puoi trascinare anche un <b>.probundle</b> già fatto per modificarlo.</li>
          <li>La traduzione automatica usa Google Traduttore e serve la connessione. Tutto il resto funziona anche senza.</li>
        </ul></div>`,
  };

  // domanda sì/no con la finestra del kit
  const ask = (title, text, yes) => new Promise(res => { let done = false;
    const d = KIT.dialog(`<div class="box"><h3>${esc(title)}</h3><p class="muted">${esc(text)}</p><div class="row-btn"><button type="button" class="btn sm" data-x>Annulla</button><button type="button" class="btn primary" data-yes>${esc(yes)}</button></div></div>`,
      e => { if (e.target.closest('[data-yes]')) { done = true; d.remove(); res(true); } });
    new MutationObserver((m, o) => { if (!d.isConnected) { o.disconnect(); if (!done) res(false); } }).observe(document.body, { childList: true }); });

  const tg = (k, t, sub) => `<label class="pc-tg"><input type="checkbox" data-set="${k}" ${I[k] ? 'checked' : ''}><span></span><b>${t}<small>${sub}</small></b></label>`;
  function setChips() {
    const c = [`${I.per} ${I.per === 1 ? 'riga' : 'righe'} per diapositiva`, I.maxChars ? `massimo ${I.maxChars} caratteri per riga` : '', I.capFirst ? 'maiuscola a inizio riga' : '', I.stripEnd ? 'senza punteggiatura finale' : '',
      I.join ? 'un verso per riga' : '', I.tidy ? 'testo messo in ordine' : '', I.chorusAfter ? 'ritornello dopo ogni strofa' : '', I.autoTr ? 'traduzione automatica in ' + (LANGS.find(l => l[0] === I.tl) || ['', I.tl])[1].toLowerCase() : 'traduzione a mano'];
    return c.filter(Boolean).map((x, i) => `<span class="chip ${i ? '' : 'blue'}">${esc(x)}</span>`).join('');
  }

  // ---------- canto → diapositive ----------
  const opts = noTr => ({ perSlide: I.per, chorusAfterVerse: I.chorusAfter, noTr, maxChars: I.maxChars, capFirst: I.capFirst, stripEnd: I.stripEnd, join: I.join });
  // testo in ordine: etichette, un verso per riga, una riga vuota tra le strofe
  const tidy = t => TESTO.format(t, { join: I.join });
  const songOf = (x, noTr = false) => TESTO.song(x.orig, noTr ? '' : x.tr, opts(noTr));
  const titleOf = (x, s) => (x.title || (s || songOf(x)).title || '').trim();
  const kindClass = k => ({ verse: 'v', chorus: 'c', pre: 'p', bridge: 'b', ending: 'e', intro: 'e', tag: 'e' }[k] || 'v');
  const brs = t => esc(t).replace(/\n/g, '<br>');

  // grandezza del testo calcolata senza toccare la pagina (come «riduci per adattare» di ProPresenter)
  const cx = document.createElement('canvas').getContext('2d'), wcache = new Map();
  const wid = (t, w) => { const k = w + t; let v = wcache.get(k); if (v == null) { cx.font = `${w} 100px "Helvetica Neue", Helvetica, Arial, sans-serif`; v = cx.measureText(t).width; if (wcache.size > 4000) wcache.clear(); wcache.set(k, v); } return v; };
  function scale(text, tr) {
    const o = text ? text.split('\n') : [], t = tr ? tr.split('\n') : [], n = o.length + t.length || 1;
    const maxW = Math.max(1, ...o.map(l => wid(l, 700)), ...t.map(l => wid(l, 300)));
    // in unità della larghezza della diapositiva: carattere 5,2%, fascia di testo 94% × 16%
    return Math.max(.28, Math.min(1, .94 / (.052 * maxW / 100), .156 / (.052 * 1.12 * n))).toFixed(3);
  }

  let cur = 'conv', flat = [];
  // anteprima: aggiorna solo le diapositive cambiate (niente ridisegno completo, niente animazioni ripetute)
  function preview() {
    const box = $('#pc-slides'); if (!box) return;
    const s = songOf(S), n = s.groups.reduce((a, g) => a + g.slides.length, 0);
    flat = []; s.groups.forEach(g => g.slides.forEach(sl => flat.push({ g, sl })));
    const t = $('#pc-t'); if (t) t.placeholder = s.title ? s.title + ' (dal testo)' : 'Es. Doamne vreau să Te slujesc';
    setHTML($('#pc-sum'), n ? `<span class="chip">${s.groups.length} ${s.groups.length === 1 ? 'gruppo' : 'gruppi'}</span><span class="chip blue">${n} ${n === 1 ? 'diapositiva' : 'diapositive'}</span>` : '');
    const lines = S.orig.split('\n').filter(l => l.trim()).length; $('#pc-count').textContent = lines ? lines + (lines === 1 ? ' riga' : ' righe') : '';
    const warn = [];
    if (n) {
      const empty = flat.filter(x => !x.sl.tr.trim()).length, bad = s.groups.filter(g => g.miss);
      if (empty === n) warn.push(['info', 'Manca la traduzione', 'Incollala nel secondo riquadro o tocca «Traduci in automatico». Se non serve, usa «Scarica senza traduzione».']);
      else if (bad.length) warn.push(['warn', `Righe diverse in ${[...new Set(bad.map(g => g.name))].join(', ')}`, 'La traduzione di queste strofe non ha lo stesso numero di righe dell\'originale: le diapositive potrebbero non corrispondere.']);
      else if (empty) warn.push(['warn', `${empty} ${empty === 1 ? 'diapositiva senza' : 'diapositive senza'} traduzione`, 'Controlla che la traduzione abbia le stesse strofe dell\'originale.']);
    }
    setHTML($('#pc-warn'), warn.map(w => `<div class="alert ${w[0]} pc-al"><i></i><span><b>${esc(w[1])}</b><br><small class="muted">${esc(w[2])}</small></span></div>`).join(''));
    $$('[data-act="dl"], [data-act="dlpro"]').forEach(b => b.disabled = !n);
    if (!n) { if (box.dataset.m !== 'e') { box.dataset.m = 'e'; box.innerHTML = `<div class="pc-empty"><div class="pc-empty-sl"><i></i><i></i></div><b>Qui vedrai le diapositive</b><span class="muted small">Incolla un testo o trascina un PDF</span><button type="button" class="btn sm" data-act="example">Prova con un esempio</button></div>`; } return; }
    if (box.dataset.m !== 's' || fresh) { box.dataset.m = 's'; box.textContent = ''; }
    const bulk = !box.children.length; fresh = false;
    let k = 0, arr = 0;
    s.groups.forEach((g, gi) => {
      let sec = box.children[gi];
      if (!sec) { sec = document.createElement('section'); sec.innerHTML = '<h4></h4><div class="pc-gs"></div>'; sec.style.setProperty('--n', bulk ? Math.min(gi, 6) : 0); box.appendChild(sec); }
      const cls = 'pc-g ' + kindClass(g.kind) + (g.miss ? ' miss' : ''); if (sec.className !== cls) sec.className = cls;
      setHTML(sec.firstChild, `<i></i>${esc(g.name)}<small>${g.slides.length}</small>${g.miss ? `<span class="chip warn">traduzione ${g.miss.t} righe su ${g.miss.o}</span>` : ''}`);
      const gs = sec.lastChild;
      g.slides.forEach((sl, si) => {
        let f = gs.children[si];
        if (!f) { f = document.createElement('figure'); f.className = 'pc-sl'; f.tabIndex = 0; f.innerHTML = '<div class="pc-sl-in"><p class="o"></p><p class="t"></p></div><span class="pc-sl-n"></span>'; f.style.setProperty('--n', bulk ? Math.min(gi, 6) * 1.6 + Math.min(si, 4) : 0); gs.appendChild(f); }
        if (f.dataset.i !== String(k)) { f.dataset.i = k; f.lastChild.textContent = k + 1; } k++;
        const key = sl.text + '\u0001' + sl.tr;
        if (f._k !== key) { const had = f._t; f._k = key; f._t = !!sl.tr; const [o, t] = f.firstChild.children;
          if (!bulk && had === false && sl.tr) { const d = Math.min(arr++, 12) * 28; anim(t, [{ opacity: 0, transform: 'translate3d(0, 35%, 0)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: d, easing: EZ.out, fill: 'backwards' }); } o.innerHTML = brs(sl.text); t.innerHTML = sl.tr ? brs(sl.tr) : '<span class="pc-miss">traduzione mancante</span>'; f.style.setProperty('--k', scale(sl.text, sl.tr || 'traduzione mancante')); }
      });
      while (gs.children.length > g.slides.length) gs.lastChild.remove();
    });
    while (box.children.length > s.groups.length) box.lastChild.remove();
    if (lb) lbShow(Math.min(lb.i, flat.length - 1));
  }
  const setHTML = (el, h) => { if (el && el._h !== h) { el._h = h; el.innerHTML = h; } };

  // ---------- diapositiva a tutto schermo ----------
  let lb = null;
  function lbOpen(i) {
    if (!flat.length) return;
    const d = document.createElement('div'); d.className = 'pc-lb';
    d.innerHTML = `<div class="pc-lb-top"><span class="pc-lb-g"></span><span class="pc-lb-n"></span><button type="button" class="pc-lb-b" data-lb="close" title="Chiudi (Esc)">${ICON.close}</button></div>
      <div class="pc-lb-st"><button type="button" class="pc-lb-b pc-lb-p" data-lb="prev" title="Precedente (←)">${ICON.left}</button><figure class="pc-sl pc-lb-sl"><div class="pc-sl-in"><p class="o"></p><p class="t"></p></div></figure><button type="button" class="pc-lb-b pc-lb-x" data-lb="next" title="Successiva (→)">${ICON.right}</button></div>
      <div class="pc-lb-bot"><button type="button" class="btn white" data-lb="edit">${ICON.edit}<span>Modifica nel testo</span></button></div>`;
    document.body.appendChild(d); lb = { d, i: -1 }; lbShow(i, true);
    zoom($('.pc-lb-sl', d), thumb(i), true);
    d.addEventListener('click', e => { const b = e.target.closest('[data-lb]'); if (!b) { if (e.target === d || e.target.classList.contains('pc-lb-st')) lbClose(); return; } const a = b.dataset.lb;
      if (a === 'close') lbClose(); if (a === 'prev') lbShow(lb.i - 1); if (a === 'next') lbShow(lb.i + 1); if (a === 'edit') { const x = flat[lb.i]; lbClose(); toText(x.sl); } });
    let x0 = null; d.addEventListener('pointerdown', e => { x0 = e.clientX; }); d.addEventListener('pointerup', e => { if (x0 != null && Math.abs(e.clientX - x0) > 50 && lb) lbShow(lb.i + (e.clientX < x0 ? 1 : -1)); x0 = null; });
  }
  const thumb = i => { const t = $(`#pc-slides .pc-sl[data-i="${i}"]`); if (!t) return null; const r = t.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width ? r : null; };
  // FLIP: la diapositiva grande parte (o torna) esattamente dove sta la miniatura
  function zoom(f, r, open) {
    if (!f) return null; const R = f.getBoundingClientRect();
    if (!r || RM.matches || !R.width) return open ? null : anim(f, [{ opacity: 1 }, { opacity: 0, transform: 'scale(.96)' }], { duration: 180, easing: 'ease', fill: 'forwards' });
    const tr = `translate(${r.left - R.left}px, ${r.top - R.top}px) scale(${r.width / R.width})`;
    f.style.transformOrigin = '0 0';
    return f.animate(open ? [{ transform: tr, borderRadius: '30px' }, { transform: 'none' }] : [{ transform: 'none' }, { transform: tr }], { duration: open ? 440 : 300, easing: open ? EZ.drawer : EZ.out, fill: open ? 'none' : 'forwards' });
  }
  function lbShow(i, first) {
    if (!lb) return; i = Math.max(0, Math.min(flat.length - 1, i)); const dir = lb.i < 0 ? 0 : Math.sign(i - lb.i); lb.i = i; const x = flat[i]; if (!x) return lbClose();
    const f = $('.pc-lb-sl', lb.d), [o, t] = f.firstChild.children;
    o.innerHTML = brs(x.sl.text); t.innerHTML = x.sl.tr ? brs(x.sl.tr) : '<span class="pc-miss">traduzione mancante</span>'; f.style.setProperty('--k', scale(x.sl.text, x.sl.tr || 'traduzione mancante'));
    f.className = 'pc-sl pc-lb-sl ' + kindClass(x.g.kind);
    if (!first && dir) anim(f.firstChild, [{ opacity: 0, transform: `translate3d(${dir * 6}%, 0, 0)` }, { opacity: 1, transform: 'none' }], { duration: 300, easing: EZ.out });
    $('.pc-lb-g', lb.d).innerHTML = `<i class="${kindClass(x.g.kind)}"></i>${esc(x.g.name)}`; $('.pc-lb-n', lb.d).textContent = `${i + 1} / ${flat.length}`;
    $('.pc-lb-p', lb.d).disabled = i === 0; $('.pc-lb-x', lb.d).disabled = i === flat.length - 1;
  }
  function lbClose() { if (!lb) return; const d = lb.d, i = lb.i; lb = null; d.classList.add('out'); zoom($('.pc-lb-sl', d), thumb(i), false); setTimeout(() => d.remove(), 300); }
  // porta il cursore alle righe della diapositiva nel testo originale
  function toText(sl) {
    if (cur !== 'conv') go('conv');
    const o = $('#pc-o'); if (!o || sl.from == null) return;
    const L = o.value.split('\n'); let a = 0; for (let i = 0; i < sl.from; i++) a += L[i].length + 1;
    let b = a; for (let i = sl.from; i <= sl.to; i++) b += L[i].length + 1;
    o.focus({ preventScroll: true }); o.setSelectionRange(a, b - 1);
    const lh = parseFloat(getComputedStyle(o).lineHeight) || 22; o.scrollTop = Math.max(0, sl.from * lh - o.clientHeight / 3);
    o.closest('.pc-ta').scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  // ---------- file ProPresenter ----------
  const ascii = t => PRO.safeName(t).normalize('NFD').replace(/[\u0300-\u036f\u0326\u0327]/g, '');   // nome del file scaricato senza accenti; dentro resta il titolo vero
  function make(x, noTr, kind) {
    const s = songOf(x, noTr); if (!s.groups.length) throw new Error('il canto è vuoto');
    const title = (titleOf(x, s) || 'Canto') + (noTr && x.tr.trim() ? ' (senza traduzione)' : ''), pro = PRO.build({ title, groups: s.groups });
    // controllo: rileggo il file appena creato e confronto ogni diapositiva
    const back = PRO.read(pro), a = s.groups.flatMap(g => g.slides.map(sl => g.name + '|' + sl.text + '|' + sl.tr)), b = back.flatMap(g => g.slides.map(sl => g.name + '|' + sl.text + '|' + sl.tr));
    if (a.length !== b.length || a.some((v, i) => v !== b[i])) throw new Error('il controllo del file non è andato a buon fine');
    return { name: ascii(title) + (kind === 'pro' ? '.pro' : '.probundle'), data: kind === 'pro' ? pro : PRO.bundle(title, pro), n: a.length };
  }
  function saveFile(name, data) {
    const url = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' })), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  function download(kind, withTr) {
    const noTr = withTr == null ? I.main === 'no' : !withTr;
    if (!S.orig.trim()) return KIT.toast('Prima metti un testo', true);
    if (!noTr && !S.tr.trim()) return KIT.toast('Manca la traduzione: tocca «Traduci in automatico» oppure scarica senza traduzione', true);
    try {
      const f = make(S, noTr, kind); saveFile(f.name, f.data);
      confirmBtn($(noTr ? '.pc-go2' : '.pc-go'), 'Scaricato');
      KIT.toast(`Scaricato «${f.name}» · ${f.n} diapositive controllate`);
    } catch (e) { console.error(e); KIT.toast('Non riesco a creare il file: ' + e.message, true); }
  }
  async function downloadAll(list) {
    if (!list.length) return KIT.toast('Non ci sono canti da scaricare', true);
    const noTr = I.main === 'no', files = [], used = new Set(), skip = [];
    for (const x of list) { try { const f = make(x, noTr || !x.tr.trim(), 'bundle'); let nm = f.name, k = 2; while (used.has(nm)) nm = f.name.replace(/\.probundle$/, ` ${k++}.probundle`); used.add(nm); files.push({ name: nm, data: f.data }); } catch { skip.push(titleOf(x) || 'senza titolo'); } }
    if (!files.length) return KIT.toast('Nessun canto valido da scaricare', true);
    if (files.length === 1) saveFile(files[0].name, files[0].data);
    else saveFile(`Canti ProPresenter (${files.length}).zip`, PRO.zip(files));
    confirmBtn($('#pc-zip'), 'Scaricati');
    KIT.toast(`${files.length} ${files.length === 1 ? 'canto scaricato' : 'canti scaricati'}${skip.length ? ' · saltati: ' + skip.join(', ') : ''}`);
  }

  // ---------- traduzione automatica (Google Traduttore, riserva MyMemory) ----------
  async function google(text, tl) {
    const r = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${tl}&dt=t&q=${encodeURIComponent(text)}`);
    if (!r.ok) throw new Error(r.status === 429 ? 'Google: troppe richieste' : 'Google: errore ' + r.status);
    const j = await r.json(); return { text: (j[0] || []).map(x => x[0]).join(''), lang: j[2] };
  }
  async function mymemory(text, tl, sl) {
    const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 500))}&langpair=${sl}|${tl}`);
    const j = await r.json(); if (!r.ok || j.responseStatus != 200) throw new Error('MyMemory: ' + (j.responseDetails || r.status)); return j.responseData.translatedText;
  }
  let srcLang = 'ro';
  async function gt(text, tl) {
    try { const r = await google(text, tl); if (r.lang) srcLang = r.lang; return r.text; }
    catch (e) {
      console.warn('Google Traduttore non risponde, uso MyMemory', e);
      const sl = srcLang === tl ? (tl === 'ro' ? 'it' : 'ro') : srcLang, out = [];
      for (const l of text.split('\n')) out.push(l.trim() ? await mymemory(l, tl, sl) : '');
      return out.join('\n');
    }
  }
  // traduce riga per riga tenendo etichette e righe vuote al loro posto
  async function translateText(orig) {
    const parts = TESTO.lineParts(orig), todo = parts.map((p, i) => [i, p.txt]).filter(x => x[1]), out = {}, batches = []; let cb = [], len = 0;
    todo.forEach(x => { if (len + x[1].length > 1400 && cb.length) { batches.push(cb); cb = []; len = 0; } cb.push(x); len += x[1].length + 1; }); if (cb.length) batches.push(cb);
    await Promise.all(batches.map(async b => {
      const res = (await gt(b.map(x => x[1]).join('\n'), I.tl)).split('\n');
      if (res.length === b.length) b.forEach((x, k) => out[x[0]] = res[k].trim());
      else for (const x of b) out[x[0]] = (await gt(x[1], I.tl)).trim();   // righe unite dal traduttore: una alla volta
    }));
    return parts.map((p, i) => p.skip ? null : (p.pre + (out[i] || '')).trimEnd()).filter(x => x !== null).join('\n');
  }
  const trErr = e => 'Traduzione non riuscita (' + (/fetch|load failed|network/i.test(e.message) ? 'il traduttore non risponde: controlla la connessione o un blocco pubblicità' : e.message) + ')';
  let trBusy = false;
  async function translate(auto) {
    if (trBusy) return;
    if (!S.orig.trim()) return auto || KIT.toast('Prima metti il testo originale', true);
    if (auto && (S.tr.trim() || !I.autoTr)) return;
    if (S.tr.trim() && !(await ask('Sostituire la traduzione?', 'La traduzione che hai scritto verrà sostituita da quella automatica.', 'Sostituisci'))) return;
    const x = S, btn = $('.pc-ai'), box = $('#pc-trbox'); trBusy = true; btn && btn.classList.add('busy-b'); box && box.classList.add('loading'); const sb = $('#pc-slides'); sb && sb.classList.add('pc-tring');
    try { const t = await translateText(x.orig); x.tr = t; if (x === S) { const r = $('#pc-r'); if (r) r.value = t; preview(); flash(box); } save(); KIT.toast('Traduzione pronta: controllala e correggi dove serve'); }
    catch (e) { console.error(e); KIT.toast(trErr(e), true); }
    finally { trBusy = false; btn && btn.classList.remove('busy-b'); box && box.classList.remove('loading'); const sb = $('#pc-slides'); sb && sb.classList.remove('pc-tring'); }
  }

  // ---------- file aperti o trascinati (anche tanti insieme) ----------
  async function songFromFile(f) {
    const r = await FILE.read(f);
    if (r.groups) { const t = TESTO.fromGroups(r.groups); return { id: uid(), title: r.title || '', orig: t.orig, tr: t.tr.trim() ? t.tr : '', t: Date.now(), pro: true }; }
    if (!r.text.trim()) throw new Error('nel file non c\'è testo (forse è una scansione: serve un PDF con testo selezionabile)');
    if (I.tidy) { const a = tidy(r.text); return { id: uid(), title: r.title || a.title || '', orig: a.text, tr: '', t: Date.now() }; }
    return { id: uid(), title: r.title || '', orig: r.text, tr: '', t: Date.now() };
  }
  async function openFiles(files) {
    files = [...files].filter(Boolean); if (!files.length) return;
    const got = [], bad = [];
    for (let i = 0; i < files.length; i++) {
      KIT.busy(files.length > 1 ? `Leggo ${i + 1} di ${files.length}: «${files[i].name}»…` : `Leggo «${files[i].name}»…`);
      try { got.push(await songFromFile(files[i])); } catch (e) { console.error(e); bad.push(files[i].name + ': ' + e.message); }
    }
    KIT.busy();
    if (!got.length) return KIT.toast('Non riesco a leggere ' + (bad[0] || 'il file'), true);
    got.slice().reverse().forEach(x => { if (!x.title) x.title = TESTO.parse(x.orig).title; A.unshift(x); }); saveA();
    if (got.length === 1) { if (cur !== 'conv') go('conv'); open(got[0]); KIT.toast(got[0].pro ? 'Presentazione aperta: puoi modificarla e riscaricarla' : 'Testo letto: controlla strofe e righe vuote'); if (!got[0].pro) translate(true); }
    else {
      KIT.toast(`${got.length} canti aggiunti${bad.length ? ' · non letti: ' + bad.length : ''}`); go('canti'); S = got[0]; store(KEY_C, S.id);
      if (I.autoTr) for (let i = 0; i < got.length; i++) { const x = got[i]; if (x.tr.trim()) continue; KIT.busy(`Traduco ${i + 1} di ${got.length}: «${titleOf(x) || 'canto'}»…`); try { x.tr = await translateText(x.orig); saveA(); } catch (e) { KIT.busy(); KIT.toast(trErr(e), true); break; } }
      KIT.busy(); if (cur === 'canti') list();
    }
    if (bad.length && got.length) console.warn('File non letti:', bad);
  }
  async function openUrl(u) {
    u = (u || '').trim(); if (!u) return KIT.toast('Incolla prima il link', true);
    if (cur !== 'conv') go('conv');
    KIT.busy('Apro la pagina…');
    try {
      const r = await FILE.fromUrl(u), a = I.tidy ? tidy(r.text) : { text: r.text, title: '' };
      if (S.orig.trim()) save();
      open({ id: uid(), title: r.title || a.title || '', orig: a.text, tr: '', t: Date.now(), src: u }); save();
      const f = $('#pc-url'); if (f) f.value = '';
      KIT.busy(); KIT.toast('Canto importato dal link: controlla che il testo sia completo'); translate(true);
    } catch (e) { console.error(e); KIT.busy(); KIT.toast('Link non importato: ' + e.message, true); }
  }
  function fill() { const o = $('#pc-o'), r = $('#pc-r'), t = $('#pc-t'); if (o) o.value = S.orig; if (r) r.value = S.tr; if (t) t.value = S.title; }

  // ---------- pagina Canti ----------
  const when = t => { const d = new Date(t), now = new Date(), days = Math.floor((now.setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
    return days === 0 ? 'oggi ' + d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : days === 1 ? 'ieri' : d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); };
  function shown() { const q = (($('#pc-q') || {}).value || '').trim().toLowerCase(); return A.filter(x => !q || (x.title + '\n' + x.orig + '\n' + x.tr).toLowerCase().includes(q)); }
  function list() {
    const box = $('#pc-list'); if (!box) return; const L = shown();
    const z = $('#pc-zip'); if (z) { z.disabled = !L.length; z.lastChild.textContent = L.length === A.length ? `Scarica tutti (${L.length})` : `Scarica questi (${L.length})`; }
    box.innerHTML = L.length ? L.map((x, i) => { const s = songOf(x), n = s.groups.reduce((a, g) => a + g.slides.length, 0), first = (x.orig.split('\n').find(l => l.trim() && !TESTO.label(l) && l.trim() !== s.title) || '').trim();
      return `<div class="row pc-song ${x.id === S.id ? 'on' : ''}" style="--n:${Math.min(i, 20)}" data-song="${x.id}">
        <button type="button" class="pc-song-m" data-open="${x.id}"><b>${esc(titleOf(x, s) || 'Senza titolo')}</b><small>${esc(first.slice(0, 70))}</small><small class="pc-song-i">${n} diapositive · ${s.groups.length} gruppi · ${when(x.t)}</small></button>
        <span class="pc-song-a"><span class="chip ${x.tr.trim() ? 'ok' : 'warn'}">${x.tr.trim() ? 'con traduzione' : 'senza traduzione'}</span>
          <button type="button" class="btn sm" data-sdl="${x.id}" title="Scarica">${ICON.dl}</button><button type="button" class="btn sm danger" data-sdel="${x.id}" title="Elimina">${ICON.trash}</button></span></div>`; }).join('')
      : `<div class="pc-empty"><div class="pc-empty-sl"><i></i><i></i></div><b>${A.length ? 'Nessun canto trovato' : 'Ancora nessun canto'}</b><span class="muted small">${A.length ? 'Prova con un\'altra parola' : 'Trascina qui uno o più PDF, oppure scrivine uno nuovo'}</span></div>`;
  }

  // ---------- navigazione ----------
  const order = ['conv', 'canti', 'imp', 'guida'];
  function go(p, back) {
    const main = $('#app'); back = back ?? order.indexOf(p) < order.indexOf(cur); cur = p; lbClose();
    $$('.nav-tab').forEach(t => t.classList.toggle('on', t.dataset.p === p));
    KIT.page(main, p, PAGES[p](), back); KIT.reveal(main);
    if (p === 'conv') preview(); if (p === 'canti') list();
    history.replaceState(null, '', p === 'conv' ? location.pathname : '#' + p);
  }

  // ---------- eventi ----------
  let tmr = 0, raf = 0;
  const later = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; preview(); }); clearTimeout(tmr); tmr = setTimeout(save, 400); };
  document.addEventListener('input', e => {
    const id = e.target.id;
    if (id === 'pc-o') { S.orig = e.target.value; later(); }
    else if (id === 'pc-r') { S.tr = e.target.value; later(); }
    else if (id === 'pc-t') { S.title = e.target.value; clearTimeout(tmr); tmr = setTimeout(save, 400); }
    else if (id === 'pc-q') list();
  });
  document.addEventListener('change', e => {
    const id = e.target.id;
    if (id === 'pc-tl') { I.tl = e.target.value; saveI(); }
    const k = e.target.dataset && e.target.dataset.set;
    if (k) { I[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; saveI(); wcache.clear(); KIT.toast('Impostazione salvata'); }
    if (id === 'pc-file') { openFiles(e.target.files); e.target.value = ''; }
  });
  document.addEventListener('click', async e => {
    if (e.target.closest('.dlg, .pc-lb')) return;
    const p = e.target.closest('[data-p]'); if (p) return go(p.dataset.p);
    const st = e.target.closest('button[data-set]'); if (st) { const k = st.dataset.set, v = st.dataset.v; I[k] = /^\d+$/.test(v) ? +v : v; $$(`button[data-set="${k}"]`).forEach(b => b.classList.toggle('on', b === st)); saveI(); KIT.toast('Impostazione salvata'); return; }
    const sl = e.target.closest('#pc-slides .pc-sl'); if (sl) return lbOpen(+sl.dataset.i);
    const op = e.target.closest('[data-open]'); if (op) { const x = A.find(y => y.id === op.dataset.open); if (x) { S = x; store(KEY_C, S.id); go('conv'); } return; }
    const sd = e.target.closest('[data-sdl]'); if (sd) { const x = A.find(y => y.id === sd.dataset.sdl); if (x) try { const f = make(x, I.main === 'no' || !x.tr.trim(), 'bundle'); saveFile(f.name, f.data); KIT.toast(`Scaricato «${f.name}»`); } catch (er) { KIT.toast('Non riesco a creare il file: ' + er.message, true); } return; }
    const sx = e.target.closest('[data-sdel]'); if (sx) { const i = A.findIndex(y => y.id === sx.dataset.sdel); if (i < 0) return;
      if (!(await ask('Eliminare il canto?', `«${titleOf(A[i]) || 'Senza titolo'}» sparisce da questo dispositivo.`, 'Elimina'))) return;
      const [x] = A.splice(i, 1); if (x.id === S.id) S = A[0] || blank(); saveA();
      const row = sx.closest('.pc-song'), a1 = anim(row, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate3d(24px, 0, 0)' }], { duration: 180, easing: EZ.out, fill: 'forwards' });
      if (a1) { await a1.finished.catch(() => {}); if (!RM.matches) { const h = row.offsetHeight; row.style.overflow = 'hidden'; await row.animate([{ height: h + 'px' }, { height: '0px', paddingTop: 0, paddingBottom: 0, marginTop: 0, marginBottom: 0, borderWidth: 0 }], { duration: 200, easing: EZ.out, fill: 'forwards' }).finished.catch(() => {}); } }
      list(); KIT.toast('Canto eliminato'); return; }
    const a = e.target.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act, wt = a.dataset.tr == null ? null : a.dataset.tr === '1';
    if (act === 'dl') download('bundle', wt);
    if (act === 'dlpro') download('pro', wt);
    if (act === 'zip') downloadAll(shown());
    if (act === 'open') $('#pc-file').click();
    if (act === 'translate') translate(false);
    if (act === 'tidy') { if (!S.orig.trim()) return KIT.toast('Prima metti un testo', true); const a = tidy(S.orig); S.orig = a.text; if (!S.title && a.title) S.title = a.title; if (S.tr.trim()) S.tr = tidy(S.tr).text; fill(); preview(); save(); flash($('#pc-o').closest('.pc-ta')); KIT.toast('Testo messo in ordine: un verso per riga, strofe separate'); }
    if (act === 'new') { save(); if (cur !== 'conv') go('conv'); open(blank()); $('#pc-o').focus(); }
    if (act === 'reset') { if (!(await ask('Ripristinare le impostazioni?', 'Torno a 2 righe per diapositiva e alle altre scelte iniziali.', 'Ripristina'))) return; Object.assign(I, DEF); saveI(); go('imp'); KIT.toast('Impostazioni iniziali ripristinate'); }
    if (act === 'example') { open(Object.assign(blank(), EXAMPLE)); save(); }
    if (act === 'clear') { if ((S.orig || S.tr) && !(await ask('Svuotare questo canto?', 'Cancello testo, traduzione e titolo. Il canto sparisce anche da «Canti».', 'Svuota'))) return; S.orig = S.tr = S.title = ''; save(); fill(); preview(); }
    if (act === 'paste') {
      try { const t = await navigator.clipboard.readText(); if (!t.trim()) return KIT.toast('Gli appunti sono vuoti', true);
        if (S.orig.trim()) { save(); open(blank()); } if (I.tidy) { const a = tidy(t); S.orig = a.text; if (!S.title) S.title = a.title; } else S.orig = t; S.tr = ''; fill(); preview(); save(); translate(true); }
      catch { $('#pc-o').focus(); KIT.toast(`Usa ${MOD}+V (o tieni premuto e scegli Incolla) nel riquadro`); }
    }
  });
  $('#pc-file').addEventListener('click', e => e.stopPropagation());
  // testo incollato «da sito» con troppe righe vuote: lo sistemo; traduzione da sola se il riquadro è vuoto
  document.addEventListener('submit', e => { if (e.target.id === 'pc-urlf') { e.preventDefault(); openUrl($('#pc-url').value); } });
  document.addEventListener('paste', e => {
    if (!e.target.matches || !e.target.matches('#pc-o, #pc-r')) return;
    const t = (e.clipboardData || window.clipboardData).getData('text'); if (!t) return;
    if (e.target.id === 'pc-o' && !S.tr.trim()) setTimeout(() => translate(true), 500);
    if (e.target.id === 'pc-o' && !e.target.value.trim() && /^\s*https?:\/\/\S+\s*$/.test(t)) { e.preventDefault(); openUrl(t); return; }   // un link incollato nel testo: importo la pagina
    if (e.target.id === 'pc-o' && I.tidy && !e.target.value.trim()) { e.preventDefault(); const a = tidy(t); S.orig = a.text; if (!S.title) S.title = a.title; fill(); preview(); save(); return; }
    const c = t.replace(/\r\n?/g, '\n').replace(/[ \t\u00a0]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
    if (c === t) return; e.preventDefault(); document.execCommand('insertText', false, c);
  });
  addEventListener('keydown', e => {
    if (lb) { if (e.key === 'Escape') lbClose(); if (e.key === 'ArrowLeft') lbShow(lb.i - 1); if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); lbShow(lb.i + 1); } return; }
    const m = e.ctrlKey || e.metaKey; if (!m) return; const k = e.key.toLowerCase();
    if (k === 's') { e.preventDefault(); if (cur !== 'conv') go('conv'); download('bundle', e.shiftKey ? false : null); }
    if (k === 'enter') { e.preventDefault(); translate(false); }
    if (k === 'o') { e.preventDefault(); $('#pc-file').click(); }
  });
  addEventListener('beforeunload', () => { clearTimeout(tmr); save(); });

  go(PAGES[location.hash.slice(1)] ? location.hash.slice(1) : 'conv');
  KIT.spotlight(); KIT.dropFiles(openFiles, 'Rilascia qui i PDF o i file di testo'); KIT.noZoom(); KIT.pwa({ name: 'ProTesti' }); KIT.autoUpdate('app.js');
  requestAnimationFrame(() => { KIT.navSync(); const o = $('#pc-o'); if (o && matchMedia('(hover: hover)').matches) o.focus({ preventScroll: true }); });
})();
