import { createContext, useContext } from "react";

export type Lang = "en" | "it";

const en = {
  board: "Board", orders: "Orders", tablet: "Tablet", settings: "Settings", app_name: "Work orders",
  todo: "To do", in_progress: "In progress", done: "Done", done_today: "Done today",
  new_order: "New order", add_order: "Add to board", cancel: "Cancel", save: "Save", saving: "Saving", close: "Close", remove: "Remove", delete: "Delete", retry: "Try again", back: "Back",
  customer: "Customer", job: "Job", our_number: "Our number", customer_number: "Customer's order no.", due: "Due", notes: "Notes for the floor", status: "Status",
  items: "Items", code: "Code", description: "Description", quantity: "Quantity", unit: "Unit", made: "Made", add_item: "Add item", remove_item: "Remove item",
  sheet: "Order sheet", attach_sheet: "Attach the sheet", replace_sheet: "Replace the sheet", remove_sheet: "Remove the sheet", no_sheet: "No sheet attached",
  history: "History", closing_note: "Note from the floor",
  late_count: "{n} late", more: "+{n} more", one_more: "+1 more", showing: "Showing {n} of {total}", no_date: "No date", today: "Today", tomorrow: "Tomorrow", days_late: "{n} days late", day_late: "1 day late",
  clear_date: "No date", previous_month: "Previous month", next_month: "Next month",
  empty_board: "Nothing to make yet", empty_board_text: "Add an order from its PDF or a photo, and it shows here and on the tablets.",
  empty_todo: "Nothing waiting", empty_in_progress: "Nothing started", empty_done: "Nothing finished today",
  search_orders: "Search customer, number or code", all: "All", late: "Late", no_match: "No order matches", clear_filters: "Clear filters", next: "Next", page_of: "Page {page} of {pages}",
  drop_title: "Drop an order sheet here", drop_title_touch: "Add an order sheet", drop_text: "A PDF or a photo: the customer's order, or the confirmation your own software printed.", choose_file: "Choose a file", type_in: "Type it in instead", take_photo: "Take a photo",
  reading: "Reading the sheet", reading_text: "This usually takes less than 15 seconds.",
  check: "Check these against the sheet", read_ok: "Read from the sheet. Check it before you add it.", already: "This order is already on the board.", open_it: "Open it",
  need_customer: "Add the customer.", need_items: "Every item needs a code and a quantity.", need_item: "Add at least one item.", not_added: "{name}: the order was not added. {why}", bad_quantity: "Write the quantity as a number, like 1200 or 12.5.", sheet_failed: "{name}: the order is on the board, but its sheet was not saved. Attach it from the order.",
  bad_file: "Use a PDF or a picture (JPEG, PNG or WebP).", no_connection: "No connection. Try again.", went_wrong: "Something went wrong. Try again.", reconnecting: "No connection. Trying again.", order_offline: "No connection. The order opens here as soon as it is back.",
  err_no_key: "Sheets cannot be read yet: this workspace has no OpenRouter key. An admin can add one under API Keys in its settings. Until then, type the order in.",
  err_refused: "The AI account refused the request: its key or its credit needs attention. You can type the order in.", err_slow: "Reading the sheet took too long. Try again, or type the order in.",
  err_unreachable: "The AI service could not be reached. Try again, or type the order in.", err_failed: "The sheet could not be read right now. Try again, or type the order in.",
  err_unclear: "The sheet could not be read. Try a clearer copy, or type the order in.", err_not_order: "This does not look like an order: it lists nothing to make.",
  err_bad_file: "Use a PDF or a picture (JPEG, PNG or WebP).", err_too_big: "The file is too large. Use one under 20 MB.", err_duplicate: "Another order already has this number.",
  delete_order: "Delete the order for {name}?", delete_order_text: "Its items, sheet and history go with it. This cannot be undone.",
  done_q: "Mark the order done?", done_q_text: "Items still open are counted as fully made.", mark_all_done: "Mark done",
  delete_item: "Remove {name} from this order?", delete_item_text: "What was counted on it goes too.",
  not_found: "This order is no longer here", not_found_text: "It may have been deleted.",
  ev_created: "added the order", ev_status: "moved it to {to}", ev_item: "{code}: {done} of {quantity} {unit}", ev_sheet: "attached the sheet", ev_note: "wrote: {text}", floor: "Tablet", agent: "Agent", office: "Office",
  tablet_title: "Put the board on a tablet", tablet_text: "Open this link on each tablet on the shop floor. It needs no account. It shows your orders, their sheets and what is made, so a price printed on a sheet shows there too.",
  make_link: "Make the link", copy_link: "Copy link", copied: "Copied", open_board: "Open it here", new_link: "Make a new link", switch_off: "Switch off", scan: "Point the tablet's camera at this code",
  link_since: "Working since {date}", link_keep: "Anyone with this link can see your orders and their sheets, and mark orders done. If a tablet is lost, make a new link.",
  tip_home: "Add it to the tablet's home screen from the browser menu, so it opens like an app.", tip_awake: "Set the tablet's screen to stay on while it charges.",
  new_link_q: "Make a new tablet link?", new_link_text: "Every tablet on the current link stops working until you open the new one on it.",
  off_q: "Switch the tablet link off?", off_text: "Every tablet stops showing the board.",
  company: "Your company name", company_hint: "So the reader can tell you from your customers.", language: "Language", language_hint: "For this app and the tablets.",
  timezone: "Time zone", timezone_hint: "Sets when a new day starts.", device_zone: "Same as each device", search_zone: "Search a capital or region", no_zone: "Nothing found. Try the capital city, in English.",
  reading_notes: "About your order sheets", reading_notes_hint: "Tell the reader what is particular about them.", reading_notes_placeholder: "e.g. Our own number is handwritten in the top right corner. Codes that start with 00 are the customer's.",
  saved: "Saved",
  link_dead: "This link no longer works", link_dead_text: "Ask the office for the new one.", offline: "No connection. Showing the board as of {time}.", not_saved: "No connection. Check it, then tap again.", maybe_not_saved: "{name}: the last change may not be saved. Open it and check.",
  pieces_made: "How many are made?", all_made: "All {n}", order_done: "Order finished", finish_q: "Finish this order?", finish_open: "Items still open are counted as fully made.", keep_open: "Not yet", no_note: "Without note", order_done_text: "Anything the office should know?", note_placeholder: "e.g. 2 pieces short, remade tomorrow", finish: "Finish", mark_done: "Mark done", mark_open: "Mark not done", no_items: "No items listed. Follow the sheet.",
  zoom_in: "Zoom in", zoom_out: "Zoom out", fit: "Fit the width", loading_sheet: "Opening the sheet", sheet_error: "The sheet could not be opened.", erase: "Erase",
};
export type Key = keyof typeof en;

const it: Record<Key, string> = {
  board: "Tabellone", orders: "Ordini", tablet: "Tablet", settings: "Impostazioni", app_name: "Ordini di lavoro",
  todo: "Da fare", in_progress: "In lavorazione", done: "Finito", done_today: "Finiti oggi",
  new_order: "Nuovo ordine", add_order: "Metti sul tabellone", cancel: "Annulla", save: "Salva", saving: "Sto salvando", close: "Chiudi", remove: "Togli", delete: "Elimina", retry: "Riprova", back: "Indietro",
  customer: "Cliente", job: "Commessa", our_number: "Nostro numero", customer_number: "N. ordine cliente", due: "Consegna", notes: "Note per il reparto", status: "Stato",
  items: "Articoli", code: "Codice", description: "Descrizione", quantity: "Quantità", unit: "U.M.", made: "Fatti", add_item: "Aggiungi articolo", remove_item: "Togli articolo",
  sheet: "Foglio d'ordine", attach_sheet: "Allega il foglio", replace_sheet: "Sostituisci il foglio", remove_sheet: "Togli il foglio", no_sheet: "Nessun foglio allegato",
  history: "Storico", closing_note: "Nota dal reparto",
  late_count: "{n} in ritardo", more: "+{n} altri", one_more: "+1 altro", showing: "{n} di {total}", no_date: "Senza data", today: "Oggi", tomorrow: "Domani", days_late: "{n} giorni di ritardo", day_late: "1 giorno di ritardo",
  clear_date: "Senza data", previous_month: "Mese precedente", next_month: "Mese successivo",
  empty_board: "Ancora niente da produrre", empty_board_text: "Aggiungi un ordine dal suo PDF o da una foto: compare qui e sui tablet.",
  empty_todo: "Niente in attesa", empty_in_progress: "Niente in lavorazione", empty_done: "Nessun ordine finito oggi",
  search_orders: "Cerca cliente, numero o codice", all: "Tutti", late: "In ritardo", no_match: "Nessun ordine corrisponde", clear_filters: "Togli i filtri", next: "Avanti", page_of: "Pagina {page} di {pages}",
  drop_title: "Trascina qui il foglio d'ordine", drop_title_touch: "Aggiungi il foglio d'ordine", drop_text: "Un PDF o una foto: l'ordine del cliente, o la conferma stampata dal tuo gestionale.", choose_file: "Scegli un file", type_in: "Inseriscilo a mano", take_photo: "Scatta una foto",
  reading: "Sto leggendo il foglio", reading_text: "Di solito bastano meno di 15 secondi.",
  check: "Controlla questi punti sul foglio", read_ok: "Letto dal foglio. Controlla prima di aggiungerlo.", already: "Questo ordine è già sul tabellone.", open_it: "Aprilo",
  need_customer: "Aggiungi il cliente.", need_items: "Ogni articolo ha bisogno di codice e quantità.", need_item: "Aggiungi almeno un articolo.", not_added: "{name}: l'ordine non è stato aggiunto. {why}", bad_quantity: "Scrivi la quantità come numero, per esempio 1200 o 12,5.", sheet_failed: "{name}: l'ordine è sul tabellone, ma il foglio non è stato salvato. Allegalo dall'ordine.",
  bad_file: "Usa un PDF o un'immagine (JPEG, PNG o WebP).", no_connection: "Nessuna connessione. Riprova.", went_wrong: "Qualcosa è andato storto. Riprova.", reconnecting: "Nessuna connessione. Riprovo.", order_offline: "Nessuna connessione. L'ordine si apre qui appena torna la connessione.",
  err_no_key: "I fogli non si possono ancora leggere: manca una chiave OpenRouter. Un amministratore può aggiungerla nelle impostazioni dello spazio di lavoro, alla voce API Keys. Intanto inserisci l'ordine a mano.",
  err_refused: "L'account AI ha rifiutato la richiesta: controlla la chiave o il credito. Puoi inserire l'ordine a mano.", err_slow: "La lettura del foglio ha richiesto troppo tempo. Riprova, o inserisci l'ordine a mano.",
  err_unreachable: "Il servizio AI non risponde. Riprova, o inserisci l'ordine a mano.", err_failed: "Ora non riesco a leggere il foglio. Riprova, o inserisci l'ordine a mano.",
  err_unclear: "Non riesco a leggere il foglio. Prova con una copia più chiara, o inserisci l'ordine a mano.", err_not_order: "Non sembra un ordine: non elenca niente da produrre.",
  err_bad_file: "Usa un PDF o un'immagine (JPEG, PNG o WebP).", err_too_big: "Il file è troppo grande. Usane uno sotto i 20 MB.", err_duplicate: "Un altro ordine ha già questo numero.",
  delete_order: "Eliminare l'ordine di {name}?", delete_order_text: "Si eliminano anche articoli, foglio e storico. Non si può annullare.",
  done_q: "Segnare l'ordine come finito?", done_q_text: "Gli articoli ancora aperti contano come fatti per intero.", mark_all_done: "Segna finito",
  delete_item: "Togliere {name} dall'ordine?", delete_item_text: "Si perde anche la quantità già contata.",
  not_found: "Questo ordine non c'è più", not_found_text: "Forse è stato eliminato.",
  ev_created: "ha aggiunto l'ordine", ev_status: "ha segnato: {to}", ev_item: "{code}: {done} di {quantity} {unit}", ev_sheet: "ha allegato il foglio", ev_note: "ha scritto: {text}", floor: "Tablet", agent: "Agente", office: "Ufficio",
  tablet_title: "Metti il tabellone su un tablet", tablet_text: "Apri questo link su ogni tablet in reparto. Non serve un account. Mostra gli ordini, i loro fogli e che cosa è fatto: se un foglio riporta i prezzi, si vedono anche lì.",
  make_link: "Crea il link", copy_link: "Copia il link", copied: "Copiato", open_board: "Aprilo qui", new_link: "Crea un nuovo link", switch_off: "Disattiva", scan: "Inquadra questo codice con il tablet",
  link_since: "Attivo dal {date}", link_keep: "Chi ha questo link vede gli ordini e i loro fogli, e può segnare gli ordini finiti. Se perdi un tablet, crea un nuovo link.",
  tip_home: "Aggiungilo alla schermata Home dal menu del browser, così si apre come un'app.", tip_awake: "Imposta lo schermo del tablet sempre acceso durante la ricarica.",
  new_link_q: "Creare un nuovo link per i tablet?", new_link_text: "I tablet con il link attuale smettono di funzionare finché non apri quello nuovo.",
  off_q: "Disattivare il link dei tablet?", off_text: "Nessun tablet mostrerà più il tabellone.",
  company: "Nome della tua azienda", company_hint: "Serve a distinguere la tua azienda dai tuoi clienti.", language: "Lingua", language_hint: "Per questa app e per i tablet.",
  timezone: "Fuso orario", timezone_hint: "Stabilisce quando inizia la giornata.", device_zone: "Come ogni dispositivo", search_zone: "Cerca una capitale o un'area", no_zone: "Nessun risultato. Prova con la capitale, in inglese (Rome).",
  reading_notes: "I tuoi fogli d'ordine", reading_notes_hint: "Spiega che cosa hanno di particolare.", reading_notes_placeholder: "es. Il nostro numero è scritto a mano in alto a destra. I codici che iniziano con 00 sono del cliente.",
  saved: "Salvato",
  link_dead: "Questo link non funziona più", link_dead_text: "Chiedi all'ufficio quello nuovo.", offline: "Nessuna connessione. Tabellone delle {time}.", not_saved: "Nessuna connessione. Controllala e tocca di nuovo.", maybe_not_saved: "{name}: l'ultima modifica potrebbe non essere salvata. Apri e controlla.",
  pieces_made: "Quanti ne hai fatti?", all_made: "Tutti ({n})", order_done: "Ordine finito", finish_q: "Segnare l'ordine come finito?", finish_open: "Gli articoli ancora aperti contano come fatti per intero.", keep_open: "Non ancora", no_note: "Senza nota", order_done_text: "Qualcosa da dire all'ufficio?", note_placeholder: "es. mancano 2 pezzi, li rifacciamo domani", finish: "Conferma", mark_done: "Segna finito", mark_open: "Segna non finito", no_items: "Nessun articolo in elenco. Segui il foglio.",
  zoom_in: "Ingrandisci", zoom_out: "Riduci", fit: "Adatta alla larghezza", loading_sheet: "Apro il foglio", sheet_error: "Non riesco ad aprire il foglio.", erase: "Cancella",
};

const TEXT = { en, it };
export const hasText = (key: string) => key in en;
/** The unit an item gets when nobody gave one. */
export const PIECES: Record<Lang, string> = { en: "pcs", it: "pz" };
export type T = (key: Key, values?: Record<string, string | number>) => string;

export const translate = (lang: Lang): T => (key, values) =>
  TEXT[lang][key].replace(/\{(\w+)\}/g, (_, name) => String(values?.[name] ?? ""));

export const LangContext = createContext<Lang>("en");
export function useLang() {
  const lang = useContext(LangContext);
  return { lang, t: translate(lang) };
}
