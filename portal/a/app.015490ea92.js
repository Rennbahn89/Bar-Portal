"use strict";

/* ============================================================
   Portal Bar Rennbahn — reines JavaScript, kein Framework.

   Aufbau dieses Skripts, von oben nach unten:
     Zugang und Festwerte ...... Supabase-Adresse, Monatsnamen, Zeichen
     Zustand ................... me, people, month, config und ui
     Kleine Helfer ............. Datum, Sortierung, Lohnvorschau
     Datenbank ................. laden, schreiben, Fassungsabgleich
     Ansichten ................. Anmeldung, Mitarbeiter, Büro
     Zeiterfassung ............. Rechenkern, Daten, Editor, Ansichten,
                                 CSV, Schreiben, Klicks
     Anleitung ................. die Seiten hinter dem Fragezeichen
     Dialog und Druck
     Planungslogik ............. einteilen, automatischer Vorschlag
     Klicks .................... handleClick() verteilt auf Bereiche
     Ziehen, Formulare, Zeichnen, Start

   Grundsätze: Jede Ansicht ist eine Funktion, die HTML zurückgibt;
   render() setzt es ein. Jeder Knopf trägt data-act, und genau eine
   Stelle wertet es aus. Was jemand darf, entscheidet die Datenbank
   (Zugriffsregeln und Riegel in schema.sql) — die Oberfläche zeigt
   nur an, was dort ohnehin gilt.
   ============================================================ */

/* ============================================================
   Zugang zum Supabase-Projekt. Der Schlüssel ist öffentlich, das ist so
   vorgesehen: geschützt wird in der Datenbank, nicht in dieser Datei.
   ============================================================ */
const API_URL = "https://ldtudrdedvgroxpinsew.supabase.co";
const API_KEY = "sb_publishable_UM3VJ8ya07n8WMKR5hc76Q_0xbaGla-";

const MONTHS = ["Januar","Februar","März","April","Mai","Juni","Juli","August","September","Oktober","November","Dezember"];
const WD_SHORT = ["So","Mo","Di","Mi","Do","Fr","Sa"];
const WD_LONG  = ["Sonntag","Montag","Dienstag","Mittwoch","Donnerstag","Freitag","Samstag"];
/* Die Zeichen im Kopf. Gezeichnet statt getippt: ein Schriftzeichen wie
   ⟳ fällt je nach Gerät auf eine andere Schrift zurück und ist dann mal
   winzig, mal groß. */
const IC_STRICH = `class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none"
  stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"`;
const IC_HILFE = `<svg ${IC_STRICH}><circle cx="12" cy="12" r="8.8"/>
  <path d="M9.5 9.6a2.6 2.6 0 1 1 3.9 2.2c-.9.5-1.4 1-1.4 2"/><path d="M12 17v.01"/></svg>`;
const IC_NEU = `<svg ${IC_STRICH}>
  <path d="M20.5 12a8.5 8.5 0 1 1-2.5-6"/><path d="M20.5 3.5v5h-5"/></svg>`;
const IC_PFEIL = `<svg ${IC_STRICH}><path d="M6 9.5l6 6 6-6"/></svg>`;
const IC_ZU = `<svg ${IC_STRICH}><path d="M6 6l12 12M18 6L6 18"/></svg>`;
const IC_ZAHNRAD = `<svg ${IC_STRICH} stroke-width="1.9"><path d="M19.11 10.87 L21.56 11.10 L21.56 12.90 L19.11 13.13 L17.82 16.23 L19.40 18.12 L18.12 19.40 L16.23 17.82 L13.13 19.11 L12.90 21.56 L11.10 21.56 L10.87 19.11 L7.77 17.82 L5.88 19.40 L4.60 18.12 L6.18 16.23 L4.89 13.13 L2.44 12.90 L2.44 11.10 L4.89 10.87 L6.18 7.77 L4.60 5.88 L5.88 4.60 L7.77 6.18 L10.87 4.89 L11.10 2.44 L12.90 2.44 L13.13 4.89 L16.23 6.18 L18.12 4.60 L19.40 5.88 L17.82 7.77Z"/><circle cx="12" cy="12" r="3"/></svg>`;
const IC_RAUS = `<svg ${IC_STRICH}><path d="M10 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20H10"/>
  <path d="M14.5 16.5 19 12l-4.5-4.5"/><path d="M19 12H9.5"/></svg>`;
const IC_PERSON = `<svg ${IC_STRICH}><circle cx="12" cy="8.2" r="3.9"/><path d="M4.6 20c.7-4 3.7-6.1 7.4-6.1s6.7 2.1 7.4 6.1"/></svg>`;
const IC_BUERO = `<svg ${IC_STRICH}><path d="M5.5 20.5V5A1.5 1.5 0 0 1 7 3.5h10A1.5 1.5 0 0 1 18.5 5v15.5M3.5 20.5h17"/>
  <path d="M9.4 7.8h.9M13.7 7.8h.9M9.4 11.8h.9M13.7 11.8h.9M10.2 20.5v-4.2h3.6v4.2"/></svg>`;
const IC_FARBE = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">
  <circle cx="12" cy="12" r="8.8" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <path d="M12 3.2a8.8 8.8 0 0 0 0 17.6z" fill="currentColor"/></svg>`;

const THEME_KEY = "rennbahn_theme";

/* Stand dieser Fassung — wird unten auf jeder Ansicht angezeigt */
const PATCH_AM  = document.querySelector('meta[name="fassung"]').content;
const PATCH_VON = "D. Henrich";

/* VB-ANFANG — Nutzungsvereinbarung. Der Text steht genau einmal hier:
   die Zustimmungsseite, die Ansicht unter „Konto“ und das PDF werden
   daraus erzeugt. Ändert sich der Inhalt wesentlich, die Fassung
   hochzählen — dann bittet die App alle erneut um Zustimmung.
   Ein Text in eckigen Klammern [ … ] ist eine Aufzählung. */
const VB = {
  fassung: "1",
  stand: "30. Dezember 2026",
  titel: "Nutzungsvereinbarung und Datenschutzhinweise",
  untertitel: "Dienstplan-App der Bar Rennbahn Schwabing",
  einleitung: [
    "Diese Vereinbarung regelt, wie du die Dienstplan-App nutzt, und erklärt, was dabei mit deinen Daten geschieht. Teil A enthält die Regeln für die Nutzung; ihnen stimmst du zu. Teil B informiert dich über den Datenschutz; diese Hinweise nimmst du zur Kenntnis."
  ],
  teile: [
    {titel: "Teil A · Nutzung der App", abschnitte: [
      {t: "1 · Wer die App betreibt und für wen sie gilt", a: [
        "Die App wird von der Rennbahn Schwabing GmbH, Feilitzschstraße 12, 80802 München, betrieben (im Folgenden: die Bar). Wo von „Büro“ die Rede ist, sind die Personen gemeint, die für die Bar planen und abrechnen.",
        "Die App dient der Dienstplanung und der Erfassung der Arbeitszeiten: Du trägst ein, wann du nicht kannst, siehst den Dienstplan und prüfst deine erfassten Arbeitszeiten.",
        "Die Vereinbarung gilt für alle, die einen Zugang haben. Sie ergänzt deinen Arbeitsvertrag und ersetzt ihn nicht. Wo sich beide widersprechen, gehen der Arbeitsvertrag und das Gesetz vor."
      ]},
      {t: "2 · Dein Zugang", a: [
        "Dein Zugang ist persönlich. Halte dein Passwort geheim und gib es an niemanden weiter, auch nicht an Kolleginnen und Kollegen.",
        "Trag nichts für andere ein und bestätige nichts im Namen anderer.",
        "Melde dich ab, wenn du die App auf einem Gerät nutzt, das nicht dir gehört. Hast du den Verdacht, dass jemand anderes deinen Zugang benutzt, ändere dein Passwort und sag sofort im Büro Bescheid.",
        "Das Büro kann einen Zugang sperren, wenn er missbraucht wird. Mit dem Ende deiner Beschäftigung endet auch dein Zugang."
      ]},
      {t: "3 · Verfügbarkeiten und Dienstplan", a: [
        "Trag deine Verfügbarkeiten vollständig, wahrheitsgemäß und bis zu dem Termin ein, den das Büro nennt. Nach dem Bestätigen kann nur das Büro deine Angaben wieder zum Ändern öffnen.",
        "Der vom Büro freigegebene Dienstplan ist deine verbindliche Einteilung. Ein Plan, der noch nicht freigegeben ist, gilt noch nicht.",
        "Tausch, Absage und Änderungen laufen über das Büro und gelten erst, wenn sie im Dienstplan stehen.",
        "Die App ersetzt keine Krankmeldung: Bist du krank oder fällst du kurzfristig aus, melde dich wie gewohnt direkt beim Büro oder bei der Schichtleitung."
      ]},
      {t: "4 · Zeiterfassung", a: [
        "Das Büro trägt zu jeder Schicht Beginn, Ende und Pause ein. Du prüfst diese Angaben in der App, korrigierst sie, wenn sie nicht stimmen, und trägst eine fehlende Schicht nach. Korrekturen und Nachträge sieht das Büro; es bestätigt sie oder klärt sie mit dir.",
        "Mit dem Bestätigen eines Monats erklärst du, dass die angezeigten Zeiten nach deinem Wissen stimmen. Die bestätigten Zeiten sind Grundlage der Lohnabrechnung.",
        "Mach alle Angaben wahrheitsgemäß. Bewusst falsche Angaben zur Arbeitszeit sind ein schwerer Verstoß gegen den Arbeitsvertrag und können arbeitsrechtliche Folgen haben.",
        "Deine Bestätigung ist kein Verzicht auf Ansprüche. Fällt dir später ein Fehler auf, melde ihn dem Büro; er wird dann berichtigt."
      ]},
      {t: "5 · Vertraulichkeit", a: [
        "In der App siehst du Vornamen, Verfügbarkeiten und Schichten deiner Kolleginnen und Kollegen. Nutze diese Angaben nur für die Arbeit und gib sie nicht an Außenstehende weiter, auch nicht als Bildschirmfoto in sozialen Netzwerken oder öffentlichen Gruppen."
      ]},
      {t: "6 · Technik und Erreichbarkeit", a: [
        "Die App läuft im Browser, eine Installation ist nicht nötig. Du kannst sie auf deinem eigenen Gerät nutzen. Wenn du das nicht möchtest oder nicht kannst, sag im Büro Bescheid; dann finden wir einen anderen Weg.",
        "Die Bar bemüht sich, die App verfügbar zu halten, kann das aber nicht jederzeit zusichern. Ist die App nicht erreichbar, gelten der zuletzt freigegebene Dienstplan und die Absprachen mit dem Büro.",
        "Versuche nicht, Schutzvorkehrungen der App zu umgehen oder auf Daten zuzugreifen, die nicht für dich bestimmt sind."
      ]},
      {t: "7 · Änderungen", a: [
        "Ändert sich diese Vereinbarung wesentlich, zeigt dir die App die neue Fassung und bittet dich erneut um Zustimmung. Die gültige Fassung kannst du jederzeit in der App unter „Konto“ nachlesen.",
        "Sollte eine einzelne Regelung unwirksam sein, bleiben die übrigen bestehen."
      ]}
    ]},
    {titel: "Teil B · Datenschutzhinweise nach Art. 13 DSGVO", abschnitte: [
      {t: "8 · Wer verantwortlich ist", a: [
        "Verantwortlich für die Verarbeitung deiner Daten ist die Rennbahn Schwabing GmbH, Feilitzschstraße 12, 80802 München. Fragen zum Datenschutz richtest du an die Geschäftsführung, am einfachsten über das Büro."
      ]},
      {t: "9 · Welche Daten verarbeitet werden", a: [
        [
          "Zugang: dein Vorname oder Anzeigename, deine E-Mail-Adresse, dein Passwort (nicht im Klartext gespeichert und für niemanden lesbar), deine Rolle (Team oder Büro) und Kennzeichen wie „aktiv“, „wird eingeplant“ oder „Schichtleitung“",
          "Verfügbarkeiten: die Tage, an denen du nicht kannst, und ob du sie bestätigt hast",
          "Dienstplan: deine Schichten mit Datum, Uhrzeit und Bezeichnung",
          "Arbeitszeiten: Datum, Beginn, Ende, Pause und Dauer jeder Schicht, Zeiten als Schichtleitung, deine Korrekturen, Nachträge und Anmerkungen sowie die Bestätigungen von dir und vom Büro, jeweils mit Zeitpunkt",
          "Abrechnung, nur für das Büro sichtbar: ob du im Minijob arbeitest, deine vereinbarten Monatsstunden und eine aus Stunden und Stundenlohn berechnete Lohnvorschau",
          "deine Zustimmung zu dieser Vereinbarung mit Fassung und Zeitpunkt",
          "technische Daten beim Aufruf: IP-Adresse, Zeitpunkt, Browser und Gerät, wie sie bei jedem Abruf einer Internetseite anfallen, sowie der Zeitpunkt deiner letzten Anmeldung"
        ],
        "Auf deinem Gerät speichert die App nur, was sie für den Betrieb braucht: deine Anmeldung, die Wahl zwischen heller und dunkler Darstellung und technische Merker für den Ablauf. Es gibt keine Werbung, keine Auswertung deines Nutzungsverhaltens und keine Cookies zu solchen Zwecken."
      ]},
      {t: "10 · Wozu und auf welcher Rechtsgrundlage", a: [
        [
          "Dienstplanung, Verfügbarkeiten und Verwaltung deines Zugangs: zur Durchführung deines Arbeitsverhältnisses (Art. 6 Abs. 1 Buchst. b DSGVO, ergänzend § 26 BDSG, soweit anwendbar)",
          "Erfassung der Arbeitszeiten: zur Erfüllung gesetzlicher Aufzeichnungspflichten (Art. 6 Abs. 1 Buchst. c DSGVO in Verbindung mit § 17 Mindestlohngesetz und § 16 Abs. 2 Arbeitszeitgesetz) und als Grundlage der Lohnabrechnung (Art. 6 Abs. 1 Buchst. b DSGVO)",
          "technischer Betrieb, Sicherheit und Nachweis deiner Zustimmung: berechtigtes Interesse der Bar an einem sicheren und nachvollziehbaren Betrieb (Art. 6 Abs. 1 Buchst. f DSGVO)"
        ],
        "Die Angaben sind für deine Einplanung und für die gesetzlich vorgeschriebene Zeiterfassung erforderlich. Automatisierte Entscheidungen oder Profiling gibt es nicht: Die App rechnet nur, etwa Stunden und Mindestpausen; entschieden wird von Menschen."
      ]},
      {t: "11 · Wer deine Daten sieht", a: [
        [
          "Kolleginnen und Kollegen mit Zugang sehen deinen Vornamen, die Tage, an denen du dich als nicht verfügbar eingetragen hast, und im freigegebenen Dienstplan deine Schichten.",
          "Deine Arbeitszeiten sehen nur du und das Büro. Angaben zur Abrechnung sieht nur das Büro.",
          "Die für die Lohnabrechnung nötigen Stunden gibt das Büro an die Lohnbuchhaltung oder Steuerberatung der Bar weiter. Behörden erhalten Daten nur, soweit ein Gesetz das verlangt, etwa bei einer Prüfung der Arbeitszeitaufzeichnungen."
        ],
        "Für den Betrieb der App setzt die Bar technische Dienstleister ein:",
        [
          "Supabase: Datenbank, Anmeldung und Versand der Einladungs- und Passwort-Mails. Die Daten der App liegen in einem Rechenzentrum in der Europäischen Union (Irland).",
          "Cloudflare (Cloudflare Germany GmbH, Rosental 7, 80331 München): liefert die App-Seite aus und erfährt dabei deine IP-Adresse, aber keine Inhalte aus der App."
        ],
        "Diese Anbieter oder ihre Unterauftragnehmer sitzen teilweise außerhalb der Europäischen Union, insbesondere in den USA. Für solche Übermittlungen gelten Angemessenheitsbeschlüsse der EU-Kommission oder Standardvertragsklauseln (Art. 45 und 46 DSGVO)."
      ]},
      {t: "12 · Wie lange die Daten gespeichert werden", a: [
        [
          "Arbeitszeitaufzeichnungen: mindestens zwei Jahre, weil das Gesetz es verlangt (§ 17 Mindestlohngesetz, § 16 Abs. 2 Arbeitszeitgesetz). Soweit sie Grundlage der Lohnabrechnung sind, gelten die längeren steuer- und sozialversicherungsrechtlichen Aufbewahrungsfristen für Lohnunterlagen.",
          "Dienstpläne und Verfügbarkeiten: solange sie für die Planung und zum Nachvollziehen der Arbeitszeiten gebraucht werden, längstens so lange wie die zugehörigen Arbeitszeitaufzeichnungen.",
          "Zugang und Zustimmung: bis zum Ende deiner Beschäftigung. Danach wird der Zugang gesperrt und gelöscht, sobald keine Aufbewahrungsfrist mehr entgegensteht.",
          "Technische Protokolle der Dienstleister: nur kurzzeitig, nach deren eigenen Fristen."
        ]
      ]},
      {t: "13 · Deine Rechte", a: [
        "Du hast das Recht auf Auskunft über deine Daten (Art. 15 DSGVO), auf Berichtigung (Art. 16), auf Löschung (Art. 17), auf Einschränkung der Verarbeitung (Art. 18) und auf Datenübertragbarkeit (Art. 20). Einer Verarbeitung, die auf berechtigten Interessen beruht, kannst du aus Gründen widersprechen, die sich aus deiner besonderen Situation ergeben (Art. 21).",
        "Wende dich dafür an das Büro oder die Geschäftsführung. Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren, zum Beispiel beim Bayerischen Landesamt für Datenschutzaufsicht, Promenade 18, 91522 Ansbach."
      ]}
    ]}
  ],
  schluss: [
    "Mit dem Haken und dem Knopf „Zustimmen und weiter“ erklärst du dich mit Teil A einverstanden und bestätigst, Teil B zur Kenntnis genommen zu haben. Die App hält Fassung und Zeitpunkt deiner Zustimmung fest."
  ]
};
/* Das PDF derselben Fassung liegt neben der App */
const VB_PDF = "Nutzungsvereinbarung.pdf";
/* VB-ENDE */

/* Anmeldelink auswerten, bevor irgendetwas die Adresse aufräumt.
   Supabase liefert die Daten je nach Linkart im Anker oder als Parameter. */
const linkHash  = new URLSearchParams(location.hash.replace(/^#/, ""));
const linkQuery = new URLSearchParams(location.search);
const linkType    = linkHash.get("type") || linkQuery.get("type") || "";
const linkAccess  = linkHash.get("access_token");
const linkRefresh = linkHash.get("refresh_token");
const linkCode    = linkQuery.get("code");
const linkError   = linkHash.get("error_description") || linkQuery.get("error_description")
                 || linkHash.get("error") || linkQuery.get("error");
const SETUP_KEY = "rennbahn_setup_offen";
let linkHandled = false;   // der Anhang wird genau einmal ausgewertet

/* detectSessionInUrl bleibt aus: die Auswertung macht consumeLink() selbst,
   sonst rennt der Start gegen eine noch nicht fertige Sitzung. */
const sb = window.supabase.createClient(API_URL, API_KEY, {
  auth: {detectSessionInUrl:false, persistSession:true, autoRefreshToken:true, flowType:"implicit"}
});

/* ============================================================
   Zustand
   ============================================================ */
let me = null;             // {id, name, role, active, schedulable, can_plan, can_time, can_quiz, can_reserve}
/* [{id, name, role, active, schedulable, can_lead, minijob, soll, pos}] —
   minijob, soll und pos sieht nur das Büro; die Liste ist stets sortiert */
let people = [];
let templates = {};        // {wochentag: [{label, start, end}]}
let config = {wage:0, wageSL:0, limit:0, limitOn:true, timeFirstYm:""};
let month = null;          // {ym, exists, published, days:{}, avail:{}}
let pending = null;
let dragData = null;
/* Wer der Nutzungsvereinbarung in der gültigen Fassung zugestimmt hat:
   {user_id: Zeitpunkt}. Der Mitarbeiter bekommt nur die eigene Zeile, das
   Büro alle. null heißt: nicht zu ermitteln — dann wird nichts behauptet. */
let zustimmungen = null;

const ui = {
  screen: "boot",          // boot | auth | onboard | terms | app | error
  bereich: (() => { try{ return localStorage.getItem("rennbahn_bereich") === "verw" ? "verw" : "mein"; }
                    catch(e){ return "mein"; } })(),   // mein | verw — nur für Leute mit beiden Bereichen
  bootMsg: "",
  monthKey: "",
  adminTab: "plan",
  empTab: "avail",
  authMode: "login",       // login | reset
  authError: "", authInfo: "", authDetail: "",
  formError: "", formInfo: "",
  /* Planung */
  planView: "tage",          // tage | monat
  planNurOffen: false,       // Tagesansicht: fertige Tage und Ruhetage ausblenden
  picker: null,              // id der Schicht, deren Auswahlliste offen ist
  editingShift: null,        // id der Schicht, deren Bezeichnung und Zeiten offen sind
  renaming: null,            // Person, deren Name gerade geändert wird
  sheetOpen: false,
  help: null,                // null | "staff" | "admin" — die Anleitung liegt über der App
  helpZurueck: 0,            // Rollstand der App, während die Anleitung offen ist
  planNurMeine: false,       // Mitarbeiter-Dienstplan: nur die eigenen Schichten
  checkOpen: true,
  jumpTo: null,
  sync: "",
  /* Zeiterfassung */
  zeOpen: null,              // id der aufgeklappten Schicht, oder "neu"
  zeForm: null,              // ungespeicherter Stand des offenen Editors
  zaStep: "tage",            // tage | close
  zaDay: null,               // Tag, der in der Tagesansicht des Büros offen ist
  zeFehler: "",              // Meldung in der Einstellung „Zeiterfassung ab Monat“
  /* Nutzungsvereinbarung und Zugänge */
  vbLesen: false,            // die Vereinbarung liegt zum Nachlesen über der App
  startPw: false,            // angemeldet mit einem Startpasswort: erst ein eigenes festlegen
  einl: {offen:false, weg:"mail", name:"", email:"", laeuft:false, fehler:"", ergebnis:null}
};

/* ============================================================
   Kleine Helfer
   ============================================================ */
const esc = s => String(s == null ? "" : s)
  .replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const eur = n => n.toLocaleString("de-DE",{minimumFractionDigits:2, maximumFractionDigits:2}) + " €";
const dec = (n, f) => n.toLocaleString("de-DE",
  {minimumFractionDigits: f === undefined ? 1 : f, maximumFractionDigits: f === undefined ? 1 : f});
const feldWert = (form, name) => {
  const el = form.querySelector('[name="' + name + '"]');
  return el ? el.value : "";
};
const toNum = v => { const x = parseFloat(String(v).replace(/\s/g,"").replace(",",".")); return isNaN(x) ? 0 : x; };
/* Zahl mit passendem Wort: „1 Schicht“, „3 Schichten“ */
const mz = (n, ein, viele) => n + " " + (n === 1 ? ein : viele);
const anzSchichten = n => mz(n, "Schicht", "Schichten");
const anzTage = n => mz(n, "Tag", "Tage");

function monthKey(d){ return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0"); }
function parseKey(k){ const p = k.split("-"); return {y:Number(p[0]), m:Number(p[1])-1}; }
function monthLabel(k){ const p = parseKey(k); return MONTHS[p.m] + " " + p.y; }
function daysInMonth(k){ const p = parseKey(k); return new Date(p.y, p.m+1, 0).getDate(); }
function weekdayOf(k, day){ const p = parseKey(k); return new Date(p.y, p.m, day).getDay(); }
function shiftMonth(k, delta){ const p = parseKey(k); return monthKey(new Date(p.y, p.m+delta, 1)); }
function isToday(k, day){ const t = new Date(); return monthKey(t) === k && t.getDate() === day; }

function hoursOf(sh){
  const a = sh.start.split(":").map(Number);
  const b = sh.end.split(":").map(Number);
  let mins = (b[0]*60 + b[1]) - (a[0]*60 + a[1]);
  if(mins <= 0) mins += 24*60;
  return mins/60;
}
/* Wer darf was. Der Admin ist ein festes Konto. Alle anderen Rollen sind
   einzelne Schalter am Profil und frei kombinierbar:
     schedulable  Mitarbeiter: Verfügbarkeiten, eigener Plan, eigene Zeiten
     can_plan     Dienstplan: Planung und Team
     can_time     Zeiterfassung: Zeiten aller
     can_reserve  Reservierungen, ohne PubQuiz
     can_quiz     PubQuiz: Termine und Teams
   Was davon wirklich geht, entscheidet die Datenbank. */
const isAdmin = () => !!me && me.role === "admin";
const darfPlanen = () => isAdmin() || !!(me && me.active !== false && me.can_plan);
const darfZeiten = () => isAdmin() || !!(me && me.active !== false && me.can_time);
const fuehrt  = () => darfPlanen() || darfZeiten();
const leitet  = () => fuehrt() || darfTische();   // darfTische: reserv.js
/* Die Reiter der Verwaltung, je nach Rolle */
const verwReiter = () => [
  darfPlanen() && {id:"plan", label:"Planung"},
  darfZeiten() && {id:"time", label:"Zeiterfassung"},
  darfReserv() && {id:"reserv", label:rvReiterName("normal")},
  darfQuiz() && {id:"quiz", label:rvReiterName("quiz")},
  darfPlanen() && {id:"team", label:"Team"}
].filter(Boolean);
/* „Mein Bereich“ hat, wer selbst eingeplant wird — und jeder, der sonst
   gar keinen Bereich hätte. */
const hatMein = () => !isAdmin() && (!leitet() || me.schedulable !== false);
/* In welchem Bereich arbeitet die Person gerade? Davon hängt alles ab, was
   früher an „Büro oder Mitarbeiter“ hing: die Ansicht, was geladen wird und
   ob eine Schicht als Büro oder als Mitarbeiter gespeichert wird. */
const imBuero = () => leitet() && (!hatMein() || ui.bereich === "verw");
const BEREICH_KEY = "rennbahn_bereich";
const ROLLEN = [
  {feld:"schedulable", name:"Mitarbeiter"},
  {feld:"can_plan",    name:"Dienstplan"},
  {feld:"can_time",    name:"Zeiterfassung"},
  {feld:"can_quiz",    name:"PubQuiz"},
  {feld:"can_reserve", name:"Reservierungen"}
];
const PROFIL_SPALTEN = "id,name,role,active,schedulable,can_lead,can_plan,can_time,can_quiz,can_reserve,entfernt_am";
const personName = id => { const p = people.find(x => x.id === id); return p ? p.name : "?"; };
const teamList = () => people.filter(p => p.active && p.schedulable);
/* Gelöschte stehen nur noch wegen ihrer alten Dienste und Zeiten in people */
const imTeam = () => people.filter(p => !p.weg);

/* ------------------------------------------------------------
   Reihenfolge der Teamliste

   Vier feste Gruppen, innerhalb einer Gruppe entscheidet die
   selbst gewählte Reihenfolge (sort_pos), und solange dort
   nichts hinterlegt ist, der Name.
   ------------------------------------------------------------ */
const GRUPPEN = ["Admin", "Festangestellt", "Minijob", "Nicht eingeplant"];

function personRank(p){
  if(p.role === "admin") return 0;            // Admin bleibt ganz oben
  if(!p.active || !p.schedulable) return 3;   // nicht eingeplant oder inaktiv ganz unten
  if(!p.minijob) return 1;                    // Festangestellte
  return 2;                                   // Minijob
}

/* 0 heißt „noch nie von Hand einsortiert“. Solche Leute stehen am Ende
   ihrer Gruppe, nach Namen sortiert — ein neues Konto wirft damit keine
   einmal festgelegte Reihenfolge durcheinander. */
const posOf = p => Number(p.pos) > 0 ? Number(p.pos) : Infinity;

function sortPeople(){
  people.sort((a, b) =>
    personRank(a) - personRank(b)
    || posOf(a) - posOf(b)
    || String(a.name).localeCompare(String(b.name), "de"));
}

/* Lückenlos durchnummerieren. Gibt die Personen zurück, deren
   Nummer sich dabei geändert hat — nur die müssen gespeichert
   werden. Beim ersten Verschieben ist das die ganze Liste. */
function renumberPeople(){
  const geaendert = [];
  people.forEach((p, i) => { if(p.pos !== i + 1){ p.pos = i + 1; geaendert.push(p); } });
  return geaendert;
}

async function writePos(liste){
  for(const p of liste) await write(aendere("profiles", {sort_pos:p.pos}).eq("id", p.id));
}

/* Person an die Stelle einer anderen ziehen. Nur innerhalb einer
   Gruppe, damit die Einteilung Admin / Fest / Minijob / außen
   nicht durch Ziehen umgangen wird. */
async function dropPerson(dragId, zielId, danach){
  const p = people.find(x => x.id === dragId);
  const q = people.find(x => x.id === zielId);
  if(!p || !q || p === q || personRank(p) !== personRank(q)) return;
  const dirty = new Set(renumberPeople());
  const liste = people.slice();
  liste.splice(liste.indexOf(p), 1);
  liste.splice(liste.indexOf(q) + (danach ? 1 : 0), 0, p);
  liste.forEach((x, i) => { if(x.pos !== i + 1){ x.pos = i + 1; dirty.add(x); } });
  people = liste;
  sortPeople();
  if(!dirty.size) return;
  render();
  await writePos([...dirty]);
}

/* Ruhetag, solange das Büro den Monat noch nicht angelegt hat */
const closedByTemplate = wd => !(templates[wd] && templates[wd].length);

function availOf(userId){
  if(!month.avail[userId]) month.avail[userId] = {off:[], confirmed:false};
  return month.avail[userId];
}
const isOff = (userId, day) => availOf(userId).off.indexOf(day) >= 0;
const andereWeg = day => teamList().filter(p => p.id !== me.id && isOff(p.id, day));
const hasLead = d => d.shifts.some(s => s.emp && s.sl);
const dayComplete = d => !d.closed && d.shifts.length > 0 && d.shifts.every(s => s.emp) && hasLead(d);
const canLead = id => { const p = people.find(x => x.id === id); return !!p && p.can_lead; };

/* Stunden, Lohn und die Lage zur jeweiligen Grenze einer Person.
   Minijob kennt eine Geldgrenze, Festanstellung ein Stundensoll. */
function payroll(userId){
  let shifts = 0, hNormal = 0, hSL = 0;
  Object.keys(month.days).forEach(key => month.days[key].shifts.forEach(s => {
    if(s.emp !== userId) return;
    shifts++;
    if(s.sl) hSL += hoursOf(s); else hNormal += hoursOf(s);
  }));
  const pay   = hNormal * config.wage + hSL * config.wageSL;
  const hours = hNormal + hSL;
  const p     = people.find(x => x.id === userId);
  const soll  = (p && !p.minijob) ? (Number(p.soll) || 0) : 0;
  return {
    shifts, hSL, hours, pay, soll,
    over:      config.limitOn && !!p && p.minijob && pay > config.limit,
    ueberSoll: soll > 0 && hours > soll + 0.001,
    unterSoll: soll > 0 && hours < soll - 0.001
  };
}

/* Auslastung im Verhältnis zur eigenen Grenze — Minijob am Betrag,
   Festanstellung an den Vertragsstunden. So sind beide Gruppen
   vergleichbar; ohne Grenze zählt ein voller Monat mit 160 Stunden. */
function auslastung(p, pay, hours){
  if(p.minijob) return config.limitOn && config.limit > 0 ? pay / config.limit : hours / 160;
  const soll = Number(p.soll) || 0;
  return soll > 0 ? hours / soll : hours / 160;
}

/* Kalenderwoche nach ISO 8601: die Woche gehört zu dem Jahr, in dem ihr
   Donnerstag liegt. */
function isoWoche(k, day){
  const p = parseKey(k);
  const t = new Date(Date.UTC(p.y, p.m, day));
  t.setUTCDate(t.getUTCDate() + 3 - (t.getUTCDay() + 6) % 7);          // Donnerstag derselben Woche
  const ersterDo = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  ersterDo.setUTCDate(ersterDo.getUTCDate() + 3 - (ersterDo.getUTCDay() + 6) % 7);
  return 1 + Math.round((t - ersterDo) / 604800000);
}

/* Kurzzeichen einer Schicht für die Monatsübersicht:
   Frühschicht F, Spätschicht 2 S2, sonst der Anfangsbuchstabe. */
function schichtKurz(label){
  const l = String(label || "").trim();
  const nr = (l.match(/\d+/) || [""])[0];
  if(/früh/i.test(l)) return "F" + nr;
  if(/spät/i.test(l)) return "S" + nr;
  return (l.charAt(0).toUpperCase() || "●") + nr;
}

/* Zahlen für den Kopf der Planung */
function monthStats(){
  let open = 0, done = 0, slots = 0, filled = 0, conflicts = 0;
  Object.keys(month.days).forEach(key => {
    const d = month.days[key];
    if(d.closed) return;
    open++;
    if(dayComplete(d)) done++;
    d.shifts.forEach(s => {
      slots++;
      if(s.emp){ filled++; if(isOff(s.emp, Number(key))) conflicts++; }
    });
  });
  const team = teamList();
  return {
    open, done, slots, filled, conflicts,
    conf: team.filter(p => availOf(p.id).confirmed).length,
    total: team.length
  };
}

/* ============================================================
   Datenbank
   ============================================================ */
function setSync(kind){
  ui.sync = kind;
  const el = document.querySelector(".sync");
  if(!el) return;
  el.className = "sync " + (kind === "saving" || kind === "load" ? "saving" : kind === "bad" ? "bad" : "");
  el.textContent = kind === "load" ? "Lädt…"
    : kind === "saving" ? "Speichert…"
    : kind === "bad" ? "Nicht gespeichert" : "";
}

/* Meldungen des Servers in Sätze übersetzen, mit denen man etwas anfangen
   kann. Sätze aus den Riegeln der Datenbank (P0001) sind schon welche. */
function fehlerText(e){
  const text = String(e && e.message || e || "unbekannter Fehler");
  if(e && e.name === "AuthRetryableFetchError" || /failed to fetch|load failed|networkerror|network request/i.test(text))
    return "Keine Verbindung zum Server. Prüf dein Internet und versuch es noch einmal.";
  const code = e && e.code;
  if(code === "42501") return "Dafür fehlt dir die passende Rolle.";
  if(code === "23514" || code === "22P02" || code === "22003") return "Ein Wert ist ungültig oder zu lang.";
  if(code === "PGRST301" || code === "PGRST303" || /jwt/i.test(text))
    return "Deine Anmeldung ist abgelaufen. Lade die Seite neu und melde dich wieder an.";
  return text;
}

/* Ändern mit Rückmeldung, wie viele Zeilen es getroffen hat. Eine gesperrte
   Änderung ist für die Datenbank kein Fehler, sie trifft nur nichts. */
const aendere = (tabelle, werte) => sb.from(tabelle).update(werte, {count:"exact"});

/* Jede Schreiboperation läuft hier durch, und zwar der Reihe nach: Bei
   schnellem Tippen könnte sonst der ältere Stand den neueren überholen.
   Schlägt etwas fehl, wird neu geladen — auf dem Bildschirm steht dann,
   was wirklich gespeichert ist. „behalten“ lässt offene Eingaben stehen. */
let kette = Promise.resolve(), schreibt = 0;
function write(builder, behalten){
  schreibt++;
  setSync("saving");
  const lauf = kette.then(async () => {
    let res;
    try{ res = await builder; }catch(e){ res = {error:e}; }
    schreibt--;
    const grund = res && res.error ? fehlerText(res.error)
      : res && res.count === 0 ? "Jemand hat das inzwischen geändert, oder dir fehlt die passende Rolle." : "";
    if(!grund){ if(!schreibt) setSync("ok"); return true; }
    console.error("Nicht gespeichert:", res.error || grund);
    if(!behalten && me) await loadAll(0);
    ui.formError = "Nicht gespeichert: " + grund;
    setSync("bad");
    render();
    return false;
  });
  kette = lauf.catch(() => {});
  return lauf;
}

/* Tippen speichert erst nach einer kurzen Pause. Jedes Feld hat seinen
   eigenen Zähler, sonst verschluckt das nächste Feld das vorige. */
const wartend = new Map();
function spaeter(feld, fn){
  clearTimeout(wartend.has(feld) ? wartend.get(feld).uhr : 0);
  wartend.set(feld, {fn, uhr:setTimeout(() => { wartend.delete(feld); fn(); }, 700)});
}
/* Was noch wartet, jetzt speichern: vor dem Neuladen und beim Verlassen */
function sofortSpeichern(){
  const alle = [...wartend.values()];
  wartend.clear();
  alle.forEach(w => { clearTimeout(w.uhr); w.fn(); });
  return kette;
}

async function loadProfile(){
  const {data: sess, error: ohneNetz} = await sb.auth.getSession();
  if(ohneNetz && ohneNetz.name === "AuthRetryableFetchError"){ ui.bootMsg = fehlerText(ohneNetz); return null; }
  if(!sess || !sess.session) return null;
  const uid = sess.session.user.id;
  const meta = sess.session.user.user_metadata;
  ui.startPw = !!(meta && meta.start_pw === true);
  const {data, error} = await sb.from("profiles").select(PROFIL_SPALTEN).eq("id", uid).maybeSingle();
  if(error){ console.error(error); ui.bootMsg = fehlerText(error); return null; }
  return data;
}

/* Die Zustimmungen zur gültigen Fassung der Nutzungsvereinbarung. Fehlt
   die Tabelle (Nachtrag noch nicht eingespielt) oder ist der Server nicht
   erreichbar, kommt null zurück — dann wird niemand ausgesperrt. */
async function vbLaden(){
  try{
    const {data, error} = await sb.from("terms_acceptances")
      .select("user_id,version,accepted_at").eq("version", VB.fassung);
    if(error){ console.warn("Zustimmungen nicht geladen:", error.message); return null; }
    const o = {};
    (data || []).forEach(z => { o[z.user_id] = z.accepted_at || true; });
    return o;
  }catch(e){ return null; }
}

/* Muss die angemeldete Person der Vereinbarung noch zustimmen? Ein
   deaktivierter Zugang wird nicht gefragt: er kann nichts eintragen. */
async function vbOffen(){
  if(!me || me.active === false) return false;
  const z = await vbLaden();
  if(!z) return false;
  zustimmungen = z;
  return !z[me.id];
}

const VB_ZEIT = new Intl.DateTimeFormat("de-DE", {timeZone:"Europe/Berlin",
  day:"2-digit", month:"2-digit", year:"numeric", hour:"2-digit", minute:"2-digit"});
/* „23.11.2026“ oder, mit Uhrzeit, „23.11.2026 um 19:40 Uhr“ */
function vbWann(wert, mitUhr){
  const d = new Date(wert);
  if(wert === true || isNaN(d)) return "";
  const teile = VB_ZEIT.format(d).split(", ");
  return mitUhr && teile[1] ? teile[0] + " um " + teile[1] + " Uhr" : teile[0];
}

/* Lädt den gewählten Monat. Wer schnell blättert, löst mehrere Ladevorgänge
   aus; nur der letzte zählt. Gibt false zurück, wenn dieser überholt ist. */
let ladeNr = 0;
async function loadAll(depth){
  const nr = ++ladeNr;
  const ym = ui.monthKey;
  const admin = imBuero();
  const plan = admin && darfPlanen();
  const zeit = admin && darfZeiten();
  const bereiche = () => darfReserv() + "|" + darfQuiz(), vorher = bereiche();

  /* Die Zeiterfassung läuft in einem zweiten Bündel, parallel zum ersten:
     so kostet sie keine zusätzliche Wartezeit, und ein Fehler dort (etwa
     weil update-zeiterfassung.sql noch nicht eingespielt ist) hält die
     Planung nicht auf. */
  const [r, rz, vb, res] = await Promise.all([Promise.all([
    sb.from("profiles").select(PROFIL_SPALTEN + ",sort_pos").order("name"),
    sb.from("shift_templates").select("weekday,pos,label,starts,ends").order("weekday").order("pos"),
    sb.from("months").select("ym,published").eq("ym", ym).maybeSingle(),
    sb.from("days").select("ym,day,closed,note").eq("ym", ym),
    sb.from("shifts").select("id,ym,day,pos,label,starts,ends,assignee,is_lead").eq("ym", ym).order("pos"),
    sb.from("availability").select("user_id,off_days,confirmed").eq("ym", ym),
    admin ? sb.from("settings").select("wage,wage_lead,limit_amount,limit_on").eq("id", 1).maybeSingle()
          : Promise.resolve({data:null}),
    admin ? sb.from("payroll_flags").select("user_id,minijob,target_hours") : Promise.resolve({data:[]})
  ]), Promise.all([
    admin && !zeit ? Promise.resolve({data:[]}) : sb.from("time_entries").select(ZE_SPALTEN).eq("ym", ym),
    sb.from("time_months").select("ym,closed,closed_at,closed_by").eq("ym", ym).maybeSingle(),
    sb.rpc("time_tracking_on", {p_ym: ym}),
    zeit ? sb.from("time_month_rates").select("ym,wage,wage_lead,limit_amount").eq("ym", ym).maybeSingle()
          : Promise.resolve({data:null}),
    zeit ? sb.from("settings").select("time_first_ym").eq("id", 1).maybeSingle()
          : Promise.resolve({data:null}),
    zeit ? sb.from("time_skips").select("work_date,user_id").eq("ym", ym)
          : Promise.resolve({data:[]}),
    zeit ? sb.from("time_days").select("work_date,closed,closed_at").eq("ym", ym)
          : Promise.resolve({data:[]})
  ].map(q => Promise.resolve(q).catch(e => ({error:{message:String(e && e.message || e)}})))),
  vbLaden(), rvHolen()]);
  if(nr !== ladeNr || !me) return false;
  zustimmungen = vb;

  /* Lieber den alten Stand behalten als eine halb leere Ansicht zeigen */
  const bad = r.find(x => x && x.error);
  if(bad){
    console.error("Laden:", bad.error);
    const grund = fehlerText(bad.error);
    if(month){ ui.monthKey = month.ym; ui.formError = "Laden fehlgeschlagen: " + grund; }
    else { ui.bootMsg = grund; ui.screen = "error"; }
    return true;
  }

  const flags = {};
  (r[7].data || []).forEach(f => { flags[f.user_id] = f; });
  people = (r[0].data || []).map(p => ({
    id: p.id, name: p.name, role: p.role,
    active: p.active, schedulable: p.schedulable, can_lead: p.can_lead,
    can_plan: !!p.can_plan, can_time: !!p.can_time, can_quiz: !!p.can_quiz, can_reserve: !!p.can_reserve,
    minijob: flags[p.id] ? !!flags[p.id].minijob : true,
    soll:    flags[p.id] ? Number(flags[p.id].target_hours) || 0 : 0,
    pos:     Number(p.sort_pos) || 0,
    weg:     !!p.entfernt_am
  }));
  sortPeople();

  /* Hat der Admin inzwischen eine Rolle umgestellt, gilt sie sofort. Ändert
     sich dadurch der Bereich, wird einmal passend dazu neu geladen. */
  const ich = (r[0].data || []).find(p => p.id === me.id);
  if(!ich || ich.active === false){ me.active = false; zugangAus(); return false; }
  if(ich) ["role","active","schedulable","can_plan","can_time","can_quiz","can_reserve"].forEach(f => { me[f] = ich[f]; });
  if(imBuero() !== admin || (admin && (darfPlanen() !== plan || darfZeiten() !== zeit || bereiche() !== vorher))) return loadAll(depth);

  rvUebernehmen(res);

  templates = {};
  (r[1].data || []).forEach(t => {
    (templates[t.weekday] = templates[t.weekday] || []).push({label:t.label, start:t.starts, end:t.ends});
  });
  for(let wd = 0; wd < 7; wd++) templates[wd] = templates[wd] || [];

  if(r[6].data){
    config = {
      wage: Number(r[6].data.wage),
      wageSL: Number(r[6].data.wage_lead),
      limit: Number(r[6].data.limit_amount),
      limitOn: r[6].data.limit_on,
      timeFirstYm: config.timeFirstYm || ""
    };
  }

  month = {ym, exists: !!r[2].data, published: r[2].data ? r[2].data.published : false, days:{}, avail:{}};
  /* Wer plant oder Zeiten prüft, dürfte auch einen noch nicht freigegebenen Plan
     lesen. In „Mein Bereich“ steht dasselbe wie bei allen anderen. */
  if(!admin && !month.published){ r[3].data = []; r[4].data = []; }
  (r[3].data || []).forEach(d => { month.days[d.day] = {closed:d.closed, comment:d.note, shifts:[]}; });
  (r[4].data || []).forEach(s => {
    const d = month.days[s.day];
    if(d) d.shifts.push({id:s.id, label:s.label, start:s.starts, end:s.ends, emp:s.assignee, sl:!!s.is_lead, pos:s.pos});
  });
  (r[5].data || []).forEach(a => {
    month.avail[a.user_id] = {off:(a.off_days || []).map(Number), confirmed:a.confirmed};
  });

  /* Zeiterfassung. Fehlt die Erweiterung in der Datenbank noch, bleibt der
     Reiter leer statt die Planung mitzureißen.
     entries ist eine flache Liste: das Büro arbeitet auf Tagesbasis, der
     Mitarbeiter auf seiner eigenen — beide Sichten filtern dieselbe Liste. */
  const badZ = rz.find(x => x && x.error);
  if(badZ) console.warn("Zeiterfassung nicht geladen:", badZ.error.message);
  if(rz[4] && rz[4].data) config.timeFirstYm = rz[4].data.time_first_ym || "";
  month.time = {
    on: badZ ? true : rz[2].data !== false,
    closed: !!(rz[1].data && rz[1].data.closed),
    closed_at: rz[1].data ? rz[1].data.closed_at : null,
    closed_by: rz[1].data ? rz[1].data.closed_by : null,
    rates: rz[3] && rz[3].data ? rz[3].data : null,
    rows: (rz[0].data || []).filter(z => admin || (z.user_id === me.id && (z.adm_ok || z.emp_added))),
    /* Verworfene Vorschläge, je Tag die Menge der Personen: „war
       eingeteilt, hat aber nicht gearbeitet". */
    skips: (rz[5] && rz[5].data || []).reduce((o, x) => {
      const d = Number(String(x.work_date).slice(8, 10));
      (o[d] = o[d] || {})[x.user_id] = true;
      return o;
    }, {}),
    /* Abgeschlossene Tage: der Arbeitsstand des Büros. Ein Tag wird
       nicht von selbst grün — das Büro schließt ihn ausdrücklich ab. */
    days: (rz[6] && rz[6].data || []).reduce((o, x) => {
      if(x.closed) o[Number(String(x.work_date).slice(8, 10))] = x.closed_at || true;
      return o;
    }, {})
  };

  /* Wer plant, öffnet einen Monat, den es noch nicht gibt: Die Datenbank legt
     ihn in einem Zug aus den Standardschichten an, auch wenn zwei zugleich kommen. */
  if(plan && !month.exists && !depth){
    const {error} = await sb.rpc("monat_anlegen", {p_ym: ym});
    if(nr !== ladeNr || !me) return false;
    if(error) ui.formError = "Der Monat konnte nicht angelegt werden: " + fehlerText(error);
    else return loadAll(1);
  }
  return true;
}

/* ============================================================
   Steht eine neuere Fassung der App auf dem Server?

   Am Handy hält Safari die Seite hartnäckig im Zwischenspeicher — der
   Knopf „neu laden“ holt sonst nur frische Daten in eine alte
   Oberfläche. Deshalb wird die Datei selbst geholt (ohne
   Zwischenspeicher) und ihr Patch-Stand mit dem der laufenden
   verglichen.
   ============================================================ */
const seiteOhneAnhang = () => location.href.split("#")[0].split("?")[0];

/* Der Patch-Stand der Datei auf dem Server, oder "" wenn er sich nicht
   holen lässt. */
async function fassungAufServer(){
  /* Nur wenn die Seite wirklich von einem Server kommt — als lokale
     Datei geöffnet verbietet der Browser das Nachladen ohnehin. */
  if(location.protocol !== "http:" && location.protocol !== "https:") return "";
  try{
    const r = await fetch(seiteOhneAnhang() + "?stand=" + Date.now(), {cache:"no-store"});
    if(!r.ok) return "";
    const m = (await r.text()).match(/<meta name="fassung" content="([^"]+)"/);
    return m ? m[1] : "";
  }catch(e){ return ""; }
}
async function neueFassungDa(){
  const f = await fassungAufServer();
  return !!f && f !== PATCH_AM;
}

/* Mit Zeitstempel in der Adresse, sonst reicht Safari wieder die alte
   Datei heraus. */
function neuLaden(){ location.replace(seiteOhneAnhang() + "?stand=" + Date.now()); }

/* Von selbst (beim Start und nach einer Pause): liegt eine neuere
   Fassung, kommt sie sofort. Dieselbe Fassung wird je Sitzung nur einmal
   angefordert — kommt sie trotz Neuladen nicht an, dreht sich sonst
   alles im Kreis. */
const FASSUNG_KEY = "rennbahn_fassung";
async function fassungPruefen(){
  const f = await fassungAufServer();
  if(!f || f === PATCH_AM) return false;
  try{
    if(sessionStorage.getItem(FASSUNG_KEY) === f) return false;
    sessionStorage.setItem(FASSUNG_KEY, f);
  }catch(e){}
  neuLaden();
  return true;
}

/* Wann die Daten zuletzt frisch aus der Datenbank kamen */
let zuletztFrisch = Date.now();

async function reload(){
  setSync("load");
  await sofortSpeichern();
  if(!(await loadAll(0))) return;
  zuletztFrisch = Date.now();
  setSync("");
  render();
}

/* Kommt jemand nach einer Pause zur App zurück, sind die Daten alt: im
   Büro wurde inzwischen bestätigt, ein Kollege hat abgesagt. Dann wird
   still neu geladen — aber nur, wenn gerade nichts offen ist, das dabei
   verloren ginge. */
const PAUSE_MS = 5 * 60 * 1000;
function nichtsOffen(){
  if(ui.screen !== "app" || !month || ui.help || ui.vbLesen || pending || ui.sheetOpen || rv.dlg) return false;
  if(ui.einl.laeuft || ui.einl.ergebnis) return false;
  const neu = document.querySelector('[data-form="invite"]');
  if(neu && (feldWert(neu, "name") || feldWert(neu, "email"))) return false;
  if(ui.zeForm || ui.editingShift || ui.picker || ui.renaming || ui.sync === "saving" || ui.sync === "load") return false;
  const reiter = imBuero() ? ui.adminTab : ui.empTab;
  if(reiter === "einst") return false;   // dort stehen ungespeicherte Eingaben
  const feld = document.activeElement;
  return !(feld && /^(INPUT|TEXTAREA|SELECT)$/.test(feld.tagName));
}
async function nachPause(){
  if(document.visibilityState !== "visible" || Date.now() - zuletztFrisch < PAUSE_MS || !nichtsOffen()) return;
  zuletztFrisch = Date.now();
  if(await fassungPruefen()) return;
  await reload();
}

/* ============================================================
   Anmeldung
   ============================================================ */
function viewAuth(){
  const reset = ui.authMode === "reset";
  return `
  <div class="login"><div class="card login-card">
    <div class="mark"><span class="dot"></span>
      <div><h1>Portal</h1><p>Bar Rennbahn Schwabing</p></div>
    </div>
    <form class="stack" data-form="${reset ? "reset" : "login"}">
      <div>
        <label class="lbl" for="f-mail">E-Mail-Adresse</label>
        <input class="field" id="f-mail" name="email" type="email" autocomplete="username" inputmode="email">
      </div>
      ${reset ? "" : `
      <div>
        <label class="lbl" for="f-pw">Passwort</label>
        <input class="field" id="f-pw" name="pw" type="password" autocomplete="current-password">
      </div>`}
      ${ui.authError ? `<p class="err">${esc(ui.authError)}</p>` : ""}
      ${ui.authDetail ? `<p class="tiny muted" style="margin:-8px 0 0">${esc(ui.authDetail)}</p>` : ""}
      ${ui.authInfo ? `<p class="okmsg">${esc(ui.authInfo)}</p>` : ""}
      <button class="btn primary" type="submit">${reset ? "Link anfordern" : "Anmelden"}</button>
    </form>
    <div style="text-align:center; margin-top:6px">
      <button class="switch-link" data-act="authmode">
        ${reset ? "Zurück zur Anmeldung" : "Passwort vergessen"}
      </button>
    </div>
    <p class="tiny muted" style="margin:16px 0 0; text-align:center">
      Noch kein Zugang? Das Büro legt ihn für dich an.
    </p>
  </div>${fussnote()}</div>`;
}

function viewOnboard(){
  return `
  <div class="login"><div class="card login-card">
    <div class="mark"><span class="dot"></span>
      <div><h1>Willkommen</h1><p>Noch zwei Angaben, dann kann es losgehen.</p></div>
    </div>
    <form class="stack" data-form="onboard">
      <div>
        <label class="lbl" for="o-name">Dein Vorname</label>
        <input class="field" id="o-name" name="name" maxlength="40" autocapitalize="words" value="${esc(me && me.name ? me.name : "")}">
      </div>
      <div>
        <label class="lbl" for="o-pw">Passwort festlegen</label>
        <input class="field" id="o-pw" name="pw" type="password" autocomplete="new-password">
      </div>
      <div>
        <label class="lbl" for="o-pw2">Passwort wiederholen</label>
        <input class="field" id="o-pw2" name="pw2" type="password" autocomplete="new-password">
      </div>
      ${ui.formError ? `<p class="err">${esc(ui.formError)}</p>` : ""}
      <button class="btn primary" type="submit">Speichern und starten</button>
    </form>
  </div>${fussnote()}</div>`;
}

/* ============================================================
   Nutzungsvereinbarung
   ============================================================ */
/* Der Text der Vereinbarung als HTML — für die Zustimmungsseite und zum
   Nachlesen dieselbe Fassung. */
function vbHtml(){
  const stueck = x => Array.isArray(x)
    ? `<ul>${x.map(li => `<li>${esc(li)}</li>`).join("")}</ul>`
    : `<p>${esc(x)}</p>`;
  return `<div class="vb">
    <h2 class="vb-titel">${esc(VB.titel)}</h2>
    <p class="vb-stand">${esc(VB.untertitel)} · Fassung ${esc(VB.fassung)} · Stand ${esc(VB.stand)}</p>
    ${VB.einleitung.map(stueck).join("")}
    ${VB.teile.map(teil => `<h3>${esc(teil.titel)}</h3>` + teil.abschnitte.map(a =>
      `<h4>${esc(a.t)}</h4>` + a.a.map(stueck).join("")).join("")).join("")}
    ${VB.schluss.map(stueck).join("")}
  </div>`;
}

/* Vor dem ersten Blick in die App: lesen, Haken setzen, zustimmen. Die
   Meldung unter dem Haken wird direkt gesetzt, nicht neu gezeichnet —
   sonst spränge der Text im Rahmen wieder nach oben. */
function viewTerms(){
  return `
  <div class="login vb-seite"><div class="card login-card vb-karte">
    <div class="mark"><span class="dot"></span>
      <div><h1>Bevor es losgeht</h1><p>Bitte lies die Nutzungsvereinbarung und stimme ihr zu.</p></div>
    </div>
    <div class="vb-rahmen" tabindex="0" role="region" aria-label="Nutzungsvereinbarung">${vbHtml()}</div>
    <form class="stack" data-form="terms">
      <label class="vb-haken"><input type="checkbox" name="ok">
        <span>Ich habe die Nutzungsvereinbarung gelesen und bin mit ihr einverstanden.
          Die Datenschutzhinweise habe ich zur Kenntnis genommen.</span></label>
      <p class="err" hidden></p>
      <button class="btn primary" type="submit">Zustimmen und weiter</button>
    </form>
    <div class="vb-neben">
      <a class="switch-link" href="${VB_PDF}" target="_blank" rel="noopener">Als PDF öffnen</a>
      <button class="switch-link" data-act="logout">Abmelden</button>
    </div>
  </div>${fussnote()}</div>`;
}

/* Die Vereinbarung zum Nachlesen, aus dem Konto heraus geöffnet */
function viewVbLesen(){
  const am = zustimmungen && me ? zustimmungen[me.id] : null;
  return `
  <header class="top"><div class="wrap">
    <div class="top-in">
      <div class="who grow">Nutzungsvereinbarung<span>Fassung ${esc(VB.fassung)} · Stand ${esc(VB.stand)}</span></div>
      <div class="top-ic">${kopfKnopf("theme", "Hell oder dunkel", IC_FARBE)}</div>
      <button class="btn sm" data-act="vbzu">Schließen</button>
    </div>
  </div></header>
  <main><div class="wrap"><article class="vb-lesen">
    ${am ? `<div class="banner ok">Du hast dieser Fassung${vbWann(am, true) ? " am " + esc(vbWann(am, true)) : ""} zugestimmt.</div>` : ""}
    ${vbHtml()}
    <p class="luft vb-akt">
      <button class="btn primary" data-act="vbzu">Zurück zur App</button>
      <a class="btn" href="${VB_PDF}" target="_blank" rel="noopener">Als PDF öffnen</a>
    </p>
  </article>${fussnote()}</div></main>`;
}

/* Karte im Konto: wann zugestimmt, und der Weg zum Text */
function vbKarte(){
  const am = zustimmungen && me ? zustimmungen[me.id] : null;
  const satz = am
    ? `Du hast der Fassung ${esc(VB.fassung)}${vbWann(am, true) ? " am " + esc(vbWann(am, true)) : ""} zugestimmt.`
    : `Gültig ist die Fassung ${esc(VB.fassung)} vom ${esc(VB.stand)}.`;
  return `
  <div class="card panel">
    <h2>Nutzungsvereinbarung</h2>
    <p>${satz}</p>
    <div class="vb-akt">
      <button class="btn" data-act="vblesen">Nachlesen</button>
      <a class="btn" href="${VB_PDF}" target="_blank" rel="noopener">Als PDF öffnen</a>
    </div>
  </div>`;
}

/* ============================================================
   Gemeinsame Teile
   ============================================================ */
const fussnote = () => `<p class="patch">Letzter Patch am ${esc(PATCH_AM)} (durch ${esc(PATCH_VON)})</p>`;

/* Ein Zeichenknopf im Kopf */
const kopfKnopf = (act, titel, zeichen, an) => `<button class="btn ghost ic-btn" data-act="${act}"
  title="${titel}" aria-label="${titel}"${an === undefined ? "" : ` aria-pressed="${!!an}"`}>${zeichen}</button>`;

function headerBar(tabs, activeTab){
  return `
  <header class="top"><div class="wrap">
    <div class="top-in">
      <div class="who marke grow"><b class="who-t">Portal – Bar Rennbahn</b><span>${esc(me.name)}</span></div>
      <span class="sync"></span>
      <div class="top-ic">
        ${kopfKnopf("help", "Anleitung", IC_HILFE)}
        ${kopfKnopf("refresh", "Neu laden", IC_NEU)}
        ${kopfKnopf("theme", "Hell oder dunkel", IC_FARBE)}
        ${kopfKnopf("einst", "Einstellungen und Konto", IC_ZAHNRAD, activeTab === "einst")}
        ${kopfKnopf("logout", "Abmelden", IC_RAUS)}
      </div>
      ${leitet() && hatMein() ? `<div class="bereich" role="group" aria-label="Bereich">
        ${[["mein", "Mein Bereich", IC_PERSON], ["verw", "Verwaltung", IC_BUERO]].map(b =>
          `<button data-act="bereich" data-b="${b[0]}" title="${b[1]}" aria-label="${b[1]}"
            aria-pressed="${(b[0] === "verw") === imBuero()}">${b[2]}</button>`).join("")}
      </div>` : ""}
    </div>
    ${tabs ? `<div class="tabs" role="tablist">${tabs.map(t =>
      `<button class="tab" role="tab" aria-selected="${t.id === activeTab}" data-act="tab" data-tab="${t.id}">${esc(t.label)}</button>`
    ).join("")}</div>` : ""}
  </div></header>`;
}

function monthBar(actions){
  return `
  <div class="monthbar">
    <div class="mnav">
      <button class="btn arrow" data-act="month" data-dir="-1" aria-label="Vorheriger Monat">‹</button>
      <div class="m">${esc(monthLabel(ui.monthKey))}</div>
      <button class="btn arrow" data-act="month" data-dir="1" aria-label="Nächster Monat">›</button>
    </div>
    ${actions ? `<div class="macts">${actions}</div>` : ""}
  </div>`;
}

/* ============================================================
   Mitarbeiteransicht
   ============================================================ */
function viewStaff(){
  const tabs = [{id:"avail", label:"Verfügbarkeit"}];
  if(month.published) tabs.push({id:"plan", label:"Dienstplan"});
  tabs.push({id:"time", label:"Zeiterfassung"}, {id:"reserv", label:"Abendplan"});
  let tab = ui.empTab;
  if(tab === "plan" && !month.published) tab = "avail";
  const body = tab === "plan" ? staffPlan() : tab === "time" ? staffTime()
    : tab === "reserv" ? viewReserv()
    : tab === "einst" ? einstellungen() : staffAvail();
  return headerBar(tabs, tab)
    + `<main><div class="wrap"><div class="spalte">${body}</div>${fussnote()}</div></main>`;
}

function staffAvail(){
  const k = ui.monthKey;
  const a = availOf(me.id);
  const n = daysInMonth(k);
  const locked = month.published;
  const shut = d => month.days[d] ? month.days[d].closed : closedByTemplate(weekdayOf(k, d));

  let zeilen = "";
  for(let d = 1; d <= n; d++){
    const wd = weekdayOf(k, d);
    if(wd === 1 && d > 1) zeilen += `<div class="wsep"></div>`;
    const closed = shut(d);
    const off = a.off.indexOf(d) >= 0;
    const weg = closed ? [] : andereWeg(d);
    const cls = ["drow", closed ? "zu" : "", off ? "off" : "", isToday(k, d) ? "heute" : ""]
      .filter(Boolean).join(" ");
    zeilen += `<button class="${cls}" ${closed || locked ? "disabled" : ""}
        data-act="toggleoff" data-day="${d}">
      <span class="dt">${WD_SHORT[wd]} <em>${d}.</em></span>
      <span class="wer ${weg.length ? "" : "frei"}">${
        closed ? "Ruhetag" : weg.length ? esc(weg.map(p => p.name).join(", ")) : "alle können"}</span>
      ${closed ? "" : `<span class="kreuz">×</span>`}
    </button>`;
  }
  const count = a.off.filter(d => !shut(d)).length;

  return monthBar()
    + (ui.formError ? `<div class="banner bad">${esc(ui.formError)}</div>` : "")
    + (locked ? `<div class="banner info">Der Dienstplan für diesen Monat ist freigegeben. Änderungen laufen jetzt übers Büro.</div>` : "")
    + (a.confirmed && !locked ? `<div class="banner ok">Bestätigt. Bis zur Freigabe kannst du noch etwas ändern.</div>` : "")
    + (locked ? "" : `<p class="hint">Tippe die Tage an, an denen du nicht verfügbar bist. In der Mitte steht, wer schon abgesagt hat.</p>`)
    + `<div class="days">${zeilen}</div>
       <div class="legend">
         <span><i class="lg-no"></i>Ich kann nicht</span>
         <span><i class="lg-zu"></i>Ruhetag</span>
       </div>`
    + (locked ? "" : `
      <div class="sticky-bar"><div class="sticky-in"><div class="spalte">
        <div class="grow small muted">${count === 0
          ? "Du kannst diesen Monat an allen Tagen"
          : anzTage(count) + " markiert"}</div>
        <button class="btn primary" data-act="confirm">${a.confirmed ? "Änderung bestätigen" : "Bestätigen"}</button>
      </div></div></div>`);
}

function staffPlan(){
  const k = ui.monthKey;
  const n = daysInMonth(k);
  const nurMeine = !!ui.planNurMeine;
  let mine = 0, hrs = 0, out = "";
  for(let d = 1; d <= n; d++){
    const day = month.days[d];
    if(!day || day.closed) continue;
    const meine = day.shifts.filter(s => s.emp === me.id);
    meine.forEach(s => { mine++; hrs += hoursOf(s); });
    if(nurMeine && !meine.length) continue;
    out += `<div class="plan-day ${meine.length ? "mine" : ""}">
      <div class="hd">${WD_LONG[weekdayOf(k, d)]}, ${d}. ${MONTHS[parseKey(k).m]}</div>
      ${(nurMeine ? meine : day.shifts).map(s => `<div class="sh ${s.emp === me.id ? "me" : ""}">
        <span class="zt">${esc(s.start)}–${esc(s.end)}</span>
        <span class="lb">${esc(s.label)}</span>
        <span class="wn ${s.emp ? "" : "offen"}">${s.emp ? esc(personName(s.emp)) + (s.sl ? " (SL)" : "") : "offen"}</span>
      </div>`).join("")}
      ${day.comment ? `<div class="cm">${esc(day.comment)}</div>` : ""}
    </div>`;
  }
  const wahl = (an, text) => `<button class="chip ${nurMeine === an ? "sel" : ""}" data-act="planfilter"
    data-nur="${an ? 1 : 0}" aria-pressed="${nurMeine === an}">${text}</button>`;
  return monthBar()
    + `<div class="banner ok">Deine Schichten: <b>${mine}</b> · rund <b>${dec(hrs)}</b> Stunden</div>
       <div class="plan-filter">${wahl(false, "Alle Schichten")}${wahl(true, "Nur meine")}</div>`
    + (out || `<p class="empty-note">${nurMeine ? "Du bist in diesem Monat nicht eingeteilt."
        : "In diesem Monat stehen keine Schichten im Plan."}</p>`);
}

/* Hinter dem Zahnrad: für das Büro die Einstellungen, für alle das Konto */
function einstellungen(){
  return `<h1 class="seite-t">Einstellungen</h1>` + (isAdmin() ? adminSettings() : imBuero() && fuehrt() ? leitungInfo() : "") + accountPanel();
}

function accountPanel(){
  return `
  <div class="card panel">
    <h2>Mein Konto</h2>
    <p>Angemeldet als ${esc(me.name)}${/\.$/.test(me.name) ? "" : "."}</p>
    <form class="stack" data-form="account">
      <div class="two-col">
        <div>
          <label class="lbl" for="a-name">Vorname</label>
          <input class="field" id="a-name" name="name" maxlength="40" value="${esc(me.name)}" autocapitalize="words">
        </div>
        <div>
          <label class="lbl" for="a-pw">Neues Passwort</label>
          <input class="field" id="a-pw" name="pw" type="password" autocomplete="new-password" placeholder="leer lassen, um es zu behalten">
        </div>
      </div>
      ${ui.formError ? `<p class="err">${esc(ui.formError)}</p>` : ""}
      ${ui.formInfo ? `<p class="okmsg">${esc(ui.formInfo)}</p>` : ""}
      <div class="row"><button class="btn primary" type="submit">Speichern</button></div>
    </form>
  </div>` + vbKarte();
}

/* ============================================================
   Adminansicht
   ============================================================ */
function viewAdmin(){
  const tabs = verwReiter();
  if(ui.adminTab !== "einst" && !tabs.some(x => x.id === ui.adminTab)) ui.adminTab = tabs[0].id;
  /* Planung, Reservierungen und Team nutzen die volle Breite, alles andere ist Lesespalte */
  const t = ui.adminTab;
  const body = t === "team" ? adminTeam()
    : t === "time" ? adminTime()
    : t === "reserv" || t === "quiz" ? viewReserv()
    : t === "einst" ? einstellungen()
    : adminPlan();
  const breit = t === "plan" || t === "team" || t === "reserv" || t === "quiz";
  return headerBar(tabs, t)
    + `<main><div class="wrap">${breit ? body : `<div class="spalte">${body}</div>`}${fussnote()}</div></main>`;
}

function adminPlan(){
  const k = ui.monthKey;
  const st = monthStats();

  const actions = `
    <button class="btn" data-act="suggest">Vorschlag</button>
    <button class="btn" data-act="print">Drucken</button>
    <button class="btn ${month.published ? "" : "primary"}" data-act="publish">${month.published ? "Zurücknehmen" : "Freigeben"}</button>`;

  const checklist = `
  <details class="card fold checklist" ${ui.checkOpen ? "open" : ""}>
    <summary>
      <b>Eintragungen</b>
      <span class="muted small">${st.conf} von ${st.total} bestätigt</span>
      ${st.conf === st.total && st.total > 0 ? `<span class="pill done">vollständig</span>` : ""}
      <span class="caret"></span>
    </summary>
    <ul>${teamList().map(p => {
      const a = availOf(p.id);
      const cnt = a.off.filter(d => month.days[d] && !month.days[d].closed).length;
      return `<li class="${a.confirmed ? "yes" : ""}">${a.confirmed ? "✓" : "○"} ${esc(p.name)}${
        a.confirmed ? ` <span class="tiny" style="opacity:.7">${cnt}</span>` : ""}</li>`;
    }).join("") || `<li>Noch niemand im Team</li>`}</ul>
  </details>`;

  return monthBar(actions)
    + (ui.formError ? `<div class="banner bad">${esc(ui.formError)}</div>` : "")
    + (month.published ? `<div class="banner ok">Freigegeben — alle Mitarbeiter sehen den Plan in der App.</div>` : "")
    + (st.total === 0 ? `<div class="banner info">Noch wird niemand eingeplant. Lade unter <b>Team</b> Leute ein
        oder setze dort bei jemandem den Schalter „Mitarbeiter“.</div>` : "")
    + checklist
    /* Nur der Fortschritt und der echte Planungsfehler. Wie die Stunden
       und Löhne stehen, zeigt die Übersicht unten. */
    + `<div class="planhead">
        <span class="pill ${st.done === st.open && st.open > 0 ? "done" : ""}"><b>${st.done}</b> von ${st.open} Tagen fertig</span>
        ${st.conflicts ? `<span class="pill warn"><b>${st.conflicts}</b> trotz Absage eingeteilt</span>` : ""}
       </div>`
    + planSchalter()
    + `<div class="pl-wrap ${ui.planView === "monat" ? "monat" : "tage"}">
        <div class="pl-main">${ui.planView === "monat" ? planMonat() : planTage()}</div>
        ${payPanel()}
       </div>`;
}

/* Umschalter zwischen den beiden Ansichten der Planung */
function planSchalter(){
  const tage = ui.planView !== "monat";
  const knopf = (wert, text, an) =>
    `<button data-act="planview" data-view="${wert}" aria-pressed="${an}">${text}</button>`;
  return `<div class="pl-bar">
    <div class="seg" role="group" aria-label="Ansicht">${knopf("tage", "Tage", tage)}${knopf("monat", "Monat", !tage)}</div>
    ${tage ? `<button class="pl-filter" data-act="planoffen" aria-pressed="${ui.planNurOffen}">${
      ui.planNurOffen ? "✓ " : ""}Nur offene Tage</button>` : ""}
  </div>`;
}

const tagMitAbsage = (day, d) => day.shifts.some(s => s.emp && isOff(s.emp, d));

/* Tagesansicht: alle Tage untereinander, nach Kalenderwochen gegliedert */
function planTage(){
  const k = ui.monthKey, n = daysInMonth(k);
  let out = "", kwZuletzt = null;
  for(let d = 1; d <= n; d++){
    const day = month.days[d];
    if(!day) continue;
    if(ui.planNurOffen && (day.closed || (dayComplete(day) && !tagMitAbsage(day, d)))) continue;
    const kw = isoWoche(k, d);
    if(kw !== kwZuletzt){ out += `<div class="pl-kw">KW ${kw}</div>`; kwZuletzt = kw; }
    out += planTag(d);
  }
  return `<div class="pl-days">${out || `<div class="pl-alle">Alle Tage sind fertig geplant.</div>`}</div>`;
}

/* Ein Tag: links das Datum mit dem Stand, rechts eine Zeile je Schicht */
function planTag(d){
  const day = month.days[d];
  const datum = `<span class="pl-d"><b>${WD_SHORT[weekdayOf(ui.monthKey, d)]}</b> ${d}.</span>`;

  if(day.closed){
    return `<div class="pl-day rest" id="pl-tag-${d}">
      ${datum}<span class="pl-ruhe">Ruhetag</span>
      <button class="pl-add" data-act="openday" data-day="${d}">Tag öffnen</button>
    </div>`;
  }

  const offen = day.shifts.filter(s => !s.emp).length;
  const absage = tagMitAbsage(day, d);
  const fertig = dayComplete(day);
  const stand = absage ? `<span class="pl-st bad">Absage</span>`
    : fertig ? `<span class="pl-st ok">fertig ✓</span>`
    : `<span class="pl-st">${!day.shifts.length ? "keine Schicht" : offen ? offen + " offen" : "SL fehlt"}</span>`;

  return `<div class="pl-day ${absage ? "clash" : fertig ? "full" : ""}" id="pl-tag-${d}">
    <div class="pl-dh">${datum}${stand}</div>
    <div class="pl-db">
      ${day.shifts.map(s => planSchicht(d, day, s)).join("")}
      <div class="pl-fuss">
        <button class="pl-add" data-act="addshift" data-day="${d}">+ Schicht</button>
        <input class="pl-note" data-note="${d}" maxlength="300" value="${esc(day.comment)}" placeholder="Notiz" aria-label="Notiz zum ${d}.">
      </div>
    </div>
  </div>`;
}

/* Eine Schicht: Bezeichnung und Zeit, wer sie übernimmt, Schichtleitung.
   Darunter klappt entweder die Auswahlliste oder der Editor auf. */
function planSchicht(d, day, s){
  const ziel = `data-day="${d}" data-shift="${s.id}"`;
  const absage = !!s.emp && isOff(s.emp, d);
  const kannSL = !!s.emp && canLead(s.emp);
  const zeile = `<div class="pl-sh">
    <button class="pl-lbl" data-act="editshift" ${ziel} title="Bezeichnung und Zeiten ändern">
      <span class="t">${esc(s.label)}</span><span class="n">${esc(s.start)}–${esc(s.end)}</span></button>
    <button class="pl-wer ${s.emp ? "filled" : ""} ${absage ? "clash" : ""}" data-act="plpick" ${ziel}
      aria-expanded="${ui.picker === s.id}" title="${absage ? "Hat für diesen Tag abgesagt" : ""}">
      <span>${s.emp ? esc(personName(s.emp)) : "Person wählen"}</span>${IC_PFEIL}</button>
    <button class="slbtn ${s.sl ? "on" : ""}" data-act="togglesl" ${ziel} ${kannSL ? "" : "disabled"}
      aria-pressed="${!!s.sl}" title="${kannSL || !s.emp ? "Schichtleitung" : "Im Team nicht als Schichtleiter vorgesehen"}">SL</button>
  </div>`;

  if(ui.editingShift === s.id){
    return zeile + `<div class="pl-edit">
      <label>Bezeichnung<input data-edit="label" maxlength="60" value="${esc(s.label)}" placeholder="Bezeichnung"></label>
      <label>Beginn<input data-edit="start" type="time" value="${esc(s.start)}"></label>
      <label>Ende<input data-edit="end" type="time" value="${esc(s.end)}"></label>
      <div class="row">
        <button class="btn sm primary" data-act="saveshift" ${ziel}>Übernehmen</button>
        <button class="btn sm" data-act="planzu">Abbrechen</button>
        <div class="grow"></div>
        <button class="btn sm danger" data-act="delshift" ${ziel}>Löschen</button>
      </div>
    </div>`;
  }
  return zeile + (ui.picker === s.id ? planWahl(d, day, s) : "");
}

/* Die Auswahlliste einer Schicht. Vier Gruppen: wer kann (wer anteilig
   am wenigsten hat, zuerst), wer seine Verfügbarkeit noch nicht bestätigt
   hat, wer abgesagt hat, und wer an dem Tag schon eine Schicht hat. Bei
   jedem Namen steht, wie weit die Person von ihrer Grenze entfernt ist. */
function planWahl(d, day, s){
  const ziel = `data-day="${d}" data-shift="${s.id}"`;
  const dauer = hoursOf(s);
  const woanders = {};
  day.shifts.forEach(x => { if(x.emp && x.id !== s.id) woanders[x.emp] = x.label; });
  const ohneSL = !day.shifts.some(x => x.emp && x.sl && x.id !== s.id);

  const gruppen = {frei:[], offen:[], absage:[], heute:[]};
  teamList().map(p => ({p, r:payroll(p.id)}))
    .sort((a, b) => auslastung(a.p, a.r.pay, a.r.hours) - auslastung(b.p, b.r.pay, b.r.hours))
    .forEach(({p, r}) => {
      const gewaehlt = s.emp === p.id;
      const dazu = gewaehlt ? 0 : dauer;
      /* Wer leiten kann, übernimmt die Leitung, solange der Tag keine hat */
      const lohn = ohneSL && p.can_lead ? config.wageSL : config.wage;
      const ueberGrenze = p.minijob && config.limitOn && r.pay + dazu * lohn > config.limit + 0.001;
      const ueberSoll = r.soll > 0 && r.hours + dazu > r.soll + 0.001;
      const abgesagt = isOff(p.id, d);
      const besetzt = woanders[p.id];

      let info = p.minijob
        ? dec(r.hours) + " Std." + (config.limitOn ? " · noch " + eur(Math.max(0, config.limit - r.pay)) + " bis zur Grenze" : "")
        : r.soll > 0 ? dec(r.hours) + " von " + dec(r.soll) + " Std." : dec(r.hours) + " Std.";
      if(ueberGrenze) info = dec(r.hours) + " Std. · " + (gewaehlt ? "" : "damit ") + "über der Minijob-Grenze";
      if(ueberSoll) info = dec(r.hours) + " von " + dec(r.soll) + " Std. · " + (gewaehlt ? "" : "damit ") + "über Soll";
      if(abgesagt) info = "hat abgesagt · " + info;
      if(gewaehlt) info = "eingeteilt · " + info;
      if(besetzt) info = "schon in: " + besetzt;

      const warn = !besetzt && (ueberGrenze || ueberSoll || abgesagt);
      const knopf = `<button class="pl-p ${gewaehlt ? "sel" : ""} ${warn ? "warn" : ""}" data-act="plnimm" ${ziel}
          data-emp="${p.id}" ${besetzt ? "disabled" : ""}>
        <b>${esc(p.name)}</b>${p.can_lead ? `<span class="pl-slz" title="Kann Schichtleitung">SL</span>` : ""}
        <small>${esc(info)}</small></button>`;
      gruppen[besetzt ? "heute" : abgesagt ? "absage" : availOf(p.id).confirmed ? "frei" : "offen"].push(knopf);
    });

  const teile = [
    ["Verfügbar · wenigste Stunden zuerst", gruppen.frei],
    ["Verfügbarkeit noch nicht bestätigt", gruppen.offen],
    ["Hat für diesen Tag abgesagt", gruppen.absage],
    ["An diesem Tag schon eingeteilt", gruppen.heute]
  ].filter(g => g[1].length);
  if(!teile.length) teile.push(["Noch niemand im Team", []]);

  /* Der Titel der ersten Gruppe teilt sich die Zeile mit „Leeren“ und dem × */
  const kopf = titel => `<div class="pl-pk"><span class="pl-gt">${titel}</span>
      ${s.emp ? `<button class="pl-leer" data-act="clear" ${ziel}>Leeren</button>` : ""}
      <button class="pl-x" data-act="planzu" aria-label="Schließen" title="Schließen">${IC_ZU}</button></div>`;
  return `<div class="pl-pick">${teile.map((g, i) =>
    (i ? `<div class="pl-gt">${g[0]}</div>` : kopf(g[0]))
    + (g[1].length ? `<div class="pl-leute">${g[1].join("")}</div>` : "")).join("")}</div>`;
}

/* Monatsansicht: Personen untereinander, Tage nebeneinander — wer wann
   arbeitet, wer abgesagt hat, und unten, wie viele je Tag eingeteilt sind.
   Ein Tipp auf die Tageszahl springt in der Tagesansicht zu diesem Tag. */
function planMonat(){
  const k = ui.monthKey, n = daysInMonth(k);
  const tage = [];
  for(let d = 1; d <= n; d++) if(month.days[d]) tage.push(d);
  const wt = d => WD_SHORT[weekdayOf(k, d)];

  const kopf = tage.map(d => `<th><button class="tg ${month.days[d].closed ? "zu" : ""}" data-act="goday"
      data-day="${d}" title="${wt(d)} ${d}. bearbeiten"><small>${wt(d).charAt(0)}</small>${d}</button></th>`).join("");

  const zeilen = teamList().map(p => {
    const r = payroll(p.id);
    const zellen = tage.map(d => {
      const day = month.days[d];
      const s = day.shifts.find(x => x.emp === p.id);
      const ab = isOff(p.id, d);
      let cls = day.closed ? "zu" : "", text = "", titel = wt(d) + " " + d + ".";
      if(ab){ cls = "ab"; text = "×"; titel += " · abgesagt"; }
      if(s){
        cls = ab ? "clash" : s.sl ? "sl" : "da";
        text = schichtKurz(s.label);
        titel = wt(d) + " " + d + ". · " + s.label + " " + s.start + "–" + s.end
          + (s.sl ? " · Schichtleitung" : "") + (ab ? " · trotz Absage" : "");
      }
      return `<td class="${cls}" title="${esc(titel)}">${esc(text)}</td>`;
    }).join("");
    return `<tr><th class="nm" scope="row">${esc(p.name)}</th>${zellen}
      <td class="std ${r.over || r.ueberSoll ? "over" : ""}">${dec(r.hours)}</td></tr>`;
  }).join("");

  let besetztSumme = 0, schichtenSumme = 0;
  const summen = tage.map(d => {
    const day = month.days[d];
    if(day.closed) return `<td class="s zu" title="${wt(d)} ${d}. · Ruhetag"></td>`;
    const alle = day.shifts.length, besetzt = day.shifts.filter(s => s.emp).length;
    besetztSumme += besetzt; schichtenSumme += alle;
    return `<td class="s ${alle > 0 && besetzt === alle ? "voll" : ""}"
      title="${wt(d)} ${d}. · ${besetzt} von ${anzSchichten(alle)} besetzt">${besetzt}</td>`;
  }).join("");

  return `<div class="card pl-mx">
    <div class="pl-mxs"><table>
      <thead><tr><th class="nm">Person</th>${kopf}<th class="std">Std.</th></tr></thead>
      <tbody>
        ${zeilen || `<tr><th class="nm" scope="row">Noch niemand im Team</th><td colspan="${tage.length + 1}" class="zu"></td></tr>`}
        <tr class="strich" aria-hidden="true"><td colspan="${tage.length + 2}"><div></div></td></tr>
        <tr class="sum"><th class="nm" scope="row">Eingeteilt</th>${summen}
          <td class="std">${besetztSumme} / ${schichtenSumme}</td></tr>
      </tbody>
    </table></div>
    <p class="pl-leg">F Früh · S Spät · grün = Schichtleitung · × abgesagt · rot = trotz Absage eingeteilt.
      Zeile „Eingeteilt“: grün = alle Schichten des Tages besetzt, sonst fehlt noch jemand.
      Tageszahl antippen, um den Tag zu bearbeiten.</p>
  </div>`;
}

/* Stunden je Person aus dem Plan. Die Leiste zeigt, wie weit jemand von
   der eigenen Grenze entfernt ist: Minijob am Betrag, Festanstellung an
   den Vertragsstunden. */
function payPanel(){
  const zeile = p => {
    const r = payroll(p.id);
    const ueber = r.over || r.ueberSoll;
    const voll = !ueber && r.soll > 0 && !r.unterSoll;
    const hinweis =
        r.over      ? `<span class="pl-flag">über Grenze</span>`
      : r.ueberSoll ? `<span class="pl-flag">über Soll</span>`
      : r.unterSoll ? `<span class="pl-flag lo">fehlen ${dec(r.soll - r.hours)} Std.</span>`
      : "";
    const wert = p.minijob ? eur(r.pay)
      : r.soll > 0 ? dec(r.hours) + " / " + dec(r.soll) + " Std." : dec(r.hours) + " Std.";
    const teile = [p.minijob ? "Minijob" : "Festanstellung", anzSchichten(r.shifts)];
    if(p.minijob) teile.push(dec(r.hours) + " Std.");
    if(r.hSL) teile.push(`<span class="slh" title="davon als Schichtleitung">${dec(r.hSL)} Std. SL</span>`);
    const breite = Math.round(Math.min(1, auslastung(p, r.pay, r.hours)) * 100);
    return `<div class="pl-pr ${ueber ? "over" : voll ? "voll" : ""}">
      <div class="o"><span class="nm">${esc(p.name)}${hinweis}</span><span class="w">${wert}</span></div>
      <div class="pl-bal"><i style="width:${breite}%"></i></div>
      <small>${teile.join(" · ")}</small>
    </div>`;
  };
  return `<aside class="card pl-std">
    <h2>Stunden- und Schichtverteilung</h2>
    <p>Aus dem Plan. Rechnet beim Einteilen mit.</p>
    ${teamList().map(zeile).join("") || `<p class="empty-note">Noch niemand im Team.</p>`}
  </aside>`;
}

/* Ein Schalter in der Personenkarte */
function teamSwitch(label, act, id, an, aus, titel){
  return `
    <label class="sw"${titel ? ` title="${esc(titel)}"` : ""}>
      <span class="sw-t">${esc(label)}</span>
      <input type="checkbox" data-act="${act}" data-emp="${id}" ${an ? "checked" : ""} ${aus ? "disabled" : ""}>
      <span class="sw-b"></span>
    </label>`;
}

/* Kopf eines Blatts: Griff, Name, Gruppe */
function personHeader(p, allein){
  const buero = p.role === "admin";
  const griff = allein ? "" : `<span class="grip" draggable="true" data-drag="person" data-emp="${p.id}"
      title="Ziehen, um die Reihenfolge innerhalb der Gruppe zu ändern">⠿</span>`;
  if(ui.renaming === p.id) return `<div class="ph"><form class="renameform" data-form="rename" data-emp="${p.id}">
      <input name="name" maxlength="40" value="${esc(p.name)}" autocapitalize="words" aria-label="Name">
      <span class="row"><button class="btn sm primary" type="submit">Übernehmen</button>
      <button class="btn sm" type="button" data-act="cancelrename">Abbrechen</button></span>
    </form></div>`;
  const art = [buero ? "Admin" : !p.active ? "Zugang aus" : GRUPPEN[personRank(p)]];
  if(!buero && p.can_lead) art.push("Schichtleiter");
  if(p.id === me.id) art.push("du");
  return `<div class="ph"><div class="grow"><h3>${esc(p.name)}</h3><p>${esc(art.join(", "))}</p></div>
    ${buero ? "" : `<button class="iconbtn" data-act="rename" data-emp="${p.id}"
      aria-label="Namen von ${esc(p.name)} ändern" title="Namen ändern">✎</button>`}${griff}</div>`;
}

/* Hat die Person ihre Verfügbarkeit für den gezeigten Monat bestätigt? */
function personMonat(p){
  if(p.role === "admin") return "";
  const dabei = p.active && p.schedulable, ja = dabei && availOf(p.id).confirmed;
  return `<div class="pc-monat"><span>${esc(monthLabel(ui.monthKey).split(" ")[0])}
      <b class="${ja ? "ja" : ""}">${ja ? "bestätigt" : dabei ? "noch offen" : "nicht eingeplant"}</b></span>
    ${ja ? `<button class="btn sm" data-act="reopen" data-emp="${p.id}">Wieder öffnen</button>` : ""}</div>`;
}

/* Welche Rollen hat jemand? Als Text, für alle, die sie nicht ändern dürfen */
const rollenVon = p => p.role === "admin" ? ["Admin"] : ROLLEN.filter(r => p[r.feld]).map(r => r.name);

/* Schalter einer Personenkarte. Rollen und Angaben zur Person stellt nur
   der Admin um. Wer den Dienstplan macht, sieht sie als Text. */
function personSwitches(p){
  if(p.role === "admin") return `<p class="pr-text">Fester Zugang mit allen Rechten. Er lässt sich nicht vergeben oder entziehen.</p>`;
  if(!isAdmin()){
    const angaben = [p.can_lead ? "Schichtleiter" : "", p.minijob ? "Minijob"
      : p.soll ? dec(p.soll) + " Std. im Monat" : "Festanstellung"].filter(Boolean);
    return `<p class="pr-text"><b>${esc(rollenVon(p).join(", ") || "Keine Rolle")}</b><br>${esc(angaben.join(", "))}</p>`;
  }
  const rollen = [
    teamSwitch("Mitarbeiter", "toggleplan", p.id, p.schedulable, false,
      "Trägt Verfügbarkeiten ein und wird eingeplant"),
    teamSwitch("Dienstplan", "rolleplan", p.id, p.can_plan, false,
      "Schreibt Dienstpläne, gibt sie frei und legt neue Leute an"),
    teamSwitch("Zeiterfassung", "rollezeit", p.id, p.can_time, false,
      "Trägt die Zeiten aller ein und gibt sie frei"),
    teamSwitch("PubQuiz", "rollequiz", p.id, p.can_quiz, false, "Legt die Quiz-Termine fest, sagt Teams zu und verteilt die Tische"),
    teamSwitch("Reservierungen", "rollereserv", p.id, p.can_reserve, false, "Beantwortet Reservierungsanfragen und verteilt die Tische")
  ];
  const rows = [
    teamSwitch("Schichtleiter", "togglelead", p.id, p.can_lead, false,
      "Kommt als Schichtleitung in Frage"),
    teamSwitch("Minijob", "toggleminijob", p.id, p.minijob, !config.limitOn,
      config.limitOn ? "Verdienstgrenze wird für diese Person überwacht"
                     : "Die Grenzüberwachung ist in den Einstellungen abgeschaltet")
  ];
  if(!p.minijob) rows.push(`
      <label class="swnum" title="Stunden, die diese Person im Monat erreichen soll">
        <span class="t">Vertragsstunden</span>
        <input type="text" inputmode="decimal" data-soll="${p.id}"
          value="${p.soll ? dec(p.soll) : ""}" placeholder="0,0" aria-label="Vertragsstunden im Monat">
        <span class="e">Std.</span>
      </label>`);
  const block = (kopf, zeilen) => `<h4>${kopf}</h4>
    <div class="pswitches" role="group" aria-label="${kopf}, ${esc(p.name)}">${zeilen}</div>`;
  return block("Rollen", rollen.join("")) + block("Einsatz", rows.join(""))
    + block("Zugang", teamSwitch("Aktiv", "toggleactive", p.id, p.active, false,
        "Aus: Die Person kann sich nicht mehr anmelden, alles andere bleibt"));
}

/* Löschen: Die Datenbank sagt zuerst, was an der Person hängt. Erst nach
   der Rückfrage wird wirklich gelöscht. */
async function personWeg(id){
  const p = people.find(x => x.id === id);
  if(!p) return;
  const ruf = pruefen => sb.rpc("person_loeschen", {p_id:id, p_nur_pruefen:pruefen});
  const {data:d, error} = await ruf(true);
  if(error || !d){ sag(fehlerText(error) || "Das hat nicht geklappt. Versuch es noch einmal."); return; }
  const anz = (n, eins, viele) => n + " " + (n === 1 ? eins : viele);
  const saetze = [p.name + " endgültig löschen? Das lässt sich nicht rückgängig machen."];
  if(d.ganz) saetze.push("Zugang, Name und Mailadresse werden komplett gelöscht.");
  else{
    const alt = [d.dienste ? anz(d.dienste, "Dienst", "Dienste") : "",
      d.zeiten ? anz(d.zeiten, "erfasste Zeit", "erfasste Zeiten") : ""].filter(Boolean).join(" und ");
    saetze.push("Zugang und Mailadresse werden gelöscht. " + alt + (d.dienste + d.zeiten === 1 ? " bleibt" : " bleiben")
      + " mit dem Namen in den alten Monaten stehen, weil Arbeitszeiten mindestens zwei Jahre aufbewahrt werden müssen.");
  }
  if(d.kommende) saetze.push(d.kommende === 1 ? "Ein kommender Dienst wird wieder frei." : d.kommende + " kommende Dienste werden wieder frei.");
  if(d.offen) saetze.push(d.offen === 1 ? "Achtung: Eine Zeit ist noch nicht freigegeben." : "Achtung: " + d.offen + " Zeiten sind noch nicht freigegeben.");
  ask(saetze.join(" "), "Endgültig löschen", async () => {
    if(await write(ruf(false), true)) await reload();
  }, true);
}

/* Blättern: Das gewählte Blatt ins Bild holen, falls es nicht ganz zu sehen ist */
function teamZeigen(weich){
  const rolle = document.querySelector(".tm-rolle"), blatt = rolle && rolle.querySelector(".pcard.sel");
  if(!blatt) return;
  const b = blatt.getBoundingClientRect(), r = rolle.getBoundingClientRect();
  if(b.left >= r.left - 2 && b.right <= r.right + 2) return;
  rolle.scrollTo({left: rolle.scrollLeft + b.left - r.left - Math.max(0, r.width < 2 * b.width ? (r.width - b.width) / 2 : 0),
    behavior: weich ? "smooth" : "auto"});
}
/* Gewählten Namen und sein Blatt kennzeichnen, ohne neu zu zeichnen */
function teamMarke(){
  document.querySelectorAll(".tm-namen .chip, .tm-rolle .pcard")
    .forEach(el => el.classList.toggle("sel", el.dataset.emp === ui.teamWer));
  const leiste = document.querySelector(".tm-namen"), chip = leiste && leiste.querySelector(".chip.sel");
  if(!chip || leiste.scrollWidth <= leiste.clientWidth) return;
  const c = chip.getBoundingClientRect(), l = leiste.getBoundingClientRect();
  if(c.left < l.left + 12 || c.right > l.right - 12) leiste.scrollLeft += c.left - l.left - (l.width - c.width) / 2;
}
/* Beim Blättern wandert die Markierung mit, sobald das gewählte Blatt aus dem Bild ist */
let teamRuht = 0;
function teamGerollt(){
  const rolle = document.querySelector(".tm-rolle");
  if(!rolle) return;
  document.querySelectorAll(".tm-pf").forEach(k => { k.disabled = k.dataset.dir === "-1" ? rolle.scrollLeft < 4
    : rolle.scrollLeft > rolle.scrollWidth - rolle.clientWidth - 4; });
  clearTimeout(teamRuht);
  teamRuht = setTimeout(() => {
    if(!rolle.isConnected) return;
    const r = rolle.getBoundingClientRect();
    const drin = el => { const b = el.getBoundingClientRect(); return b.left >= r.left - 4 && b.right <= r.right + 4; };
    const alle = [...rolle.querySelectorAll(".pcard")], jetzt = alle.find(el => el.dataset.emp === ui.teamWer);
    if(jetzt && drin(jetzt)) return;
    const neu = alle.find(drin);
    if(neu){ ui.teamWer = neu.dataset.emp; teamMarke(); }
  }, 120);
}

/* Zeile auf der Personenkarte: hat die Person der Vereinbarung zugestimmt? */
function vbZeile(p){
  if(!zustimmungen) return "";
  const am = zustimmungen[p.id];
  return `<p class="pv ${am ? "" : "offen"}">Nutzungsvereinbarung: ${
    am ? "zugestimmt" + (vbWann(am) ? " am " + esc(vbWann(am)) : "") : "noch nicht zugestimmt"}</p>`;
}

/* Neue Person anlegen: per Einladungsmail oder mit Startpasswort. Die
   Arbeit macht die Server-Funktion invite-user bei Supabase; sie prüft
   selbst, dass ein Bürozugang fragt. */
function einladenBlock(){
  const e = ui.einl;
  const erg = e.ergebnis;
  const ergebnis = !erg ? "" : erg.weg === "passwort" ? `
    <div class="einl-erg">
      <p><b>${esc(erg.name)}</b> ${erg.erneut ? "hat ein neues Startpasswort" : "ist angelegt"}.
        Anmelden mit <b>${esc(erg.email)}</b> und diesem Startpasswort:</p>
      <div class="einl-pw"><code id="einl-pw">${esc(erg.passwort)}</code>
        <button class="btn sm" type="button" data-act="einlkopie">Kopieren</button></div>
      <p class="nb">Das Passwort wird nur jetzt angezeigt. Gib es persönlich weiter; bei der ersten Anmeldung
        legt ${esc(erg.name)} ein eigenes fest.</p>
      <button class="btn sm" type="button" data-act="einlzu">Notiert, schließen</button>
    </div>` : `
    <div class="einl-erg">
      <p>Die Einladung an <b>${esc(erg.email)}</b> ist unterwegs. ${esc(erg.name)} steht schon in der Liste;
        über den Link in der Mail legt die Person ihr Passwort fest.</p>
      <button class="btn sm" type="button" data-act="einlzu">Schließen</button>
    </div>`;
  const wahl = (wert, fett, text) => `<label><input type="radio" name="weg" value="${wert}"
      ${e.weg === wert ? "checked" : ""}><span><b>${fett}</b> — ${text}</span></label>`;
  return `
  <details class="einl" ${e.offen || erg || e.fehler || e.laeuft ? "open" : ""}>
    <summary>Neue Person anlegen</summary>
    ${ergebnis}
    <form class="einl-form" data-form="invite" novalidate>
      <div class="einl-felder">
        <div><label class="lbl" for="e-name">Vorname</label>
          <input class="field" id="e-name" name="name" maxlength="40" autocapitalize="words" autocomplete="off"
            value="${esc(e.name)}"></div>
        <div><label class="lbl" for="e-mail">E-Mail-Adresse</label>
          <input class="field" id="e-mail" name="email" type="email" inputmode="email" autocomplete="off"
            autocapitalize="none" value="${esc(e.email)}"></div>
      </div>
      <fieldset class="einl-weg">
        <legend class="lbl">Wie bekommt die Person ihren Zugang?</legend>
        ${wahl("mail", "Einladung per E-Mail", "sie bekommt einen Link und legt ihr Passwort selbst fest.")}
        ${wahl("passwort", "Startpasswort", "ohne Mail: die App zeigt dir ein Passwort, das du persönlich weitergibst.")}
      </fieldset>
      ${e.fehler ? `<p class="err">${esc(e.fehler)}</p>` : ""}
      <button class="btn primary" type="submit" ${e.laeuft ? "disabled" : ""}>${
        e.laeuft ? "Wird angelegt …" : "Zugang anlegen"}</button>
    </form>
  </details>`;
}

/* Ruft die Server-Funktion. Liefert deren Antwort oder {fehler: Satz}. */
async function zugangAnlegen(name, email, weg){
  if(!sb.functions || typeof sb.functions.invoke !== "function")
    return {fehler:"Diese Fassung der App kann keine Zugänge anlegen."};
  let res;
  try{
    res = await sb.functions.invoke("invite-user",
      {body:{name, email, weg, redirectTo: location.origin + location.pathname}});
  }catch(err){
    return {fehler:"Der Server ist nicht erreichbar. Prüf deine Verbindung und versuch es noch einmal."};
  }
  if(res.error){
    /* Lehnt die Funktion ab, steckt ihr Satz in der Antwort hinter dem Fehler */
    let satz = "";
    try{
      const c = res.error.context;
      if(c && typeof c.json === "function"){ const j = await c.json(); satz = j && j.fehler ? String(j.fehler) : ""; }
    }catch(err){}
    return {fehler: satz || "Der Zugang konnte nicht angelegt werden. " + (res.error.message || "")};
  }
  if(!res.data || res.data.ok !== true)
    return {fehler: res.data && res.data.fehler ? String(res.data.fehler) : "Unerwartete Antwort des Servers."};
  return res.data;
}

/* Das Team als Blätter nebeneinander: eins je Person, zum Durchblättern.
   Die Namen darüber springen direkt hin. */
function adminTeam(){
  const liste = imTeam();
  const groesse = {};
  liste.forEach(p => { groesse[personRank(p)] = (groesse[personRank(p)] || 0) + 1; });
  if(!liste.some(p => p.id === ui.teamWer)) ui.teamWer = (liste.find(p => p.role !== "admin") || liste[0] || {}).id;

  const namen = GRUPPEN.map((g, rang) => {
    const wer = liste.filter(p => personRank(p) === rang);
    return !wer.length ? "" : `<div class="tm-grp"><span>${esc(g)}</span>${wer.map(p =>
      `<button class="chip ${p.id === ui.teamWer ? "sel" : ""} ${p.active ? "" : "aus"}" data-act="teamwer"
        data-emp="${p.id}">${esc(p.name)}</button>`).join("")}</div>`;
  }).join("");

  const blaetter = liste.map(p => `
    <article class="pcard ${p.active ? "" : "off"} ${p.id === ui.teamWer ? "sel" : ""}" data-drop="person" data-emp="${p.id}">
      ${personHeader(p, groesse[personRank(p)] < 2)}
      ${personMonat(p)}
      ${personSwitches(p)}
      <div class="pc-fuss">${vbZeile(p)}
        ${isAdmin() && p.role !== "admin"
          ? `<button class="btn sm danger" data-act="personweg" data-emp="${p.id}">Person löschen</button>` : ""}</div>
    </article>`).join("");

  return `
  <div class="card panel">
    <h2>Team</h2>
    <p>${isAdmin() ? "Hier legst du neue Leute an und stellst ein, wer was darf."
      : "Hier legst du neue Leute an. Rollen und Angaben zur Person stellt der Admin ein."}</p>
    ${ui.formError ? `<div class="banner bad">${esc(ui.formError)}</div>` : ""}
    ${einladenBlock()}

    <div class="tm-namen">${namen}</div>
    <div class="tm-blatt">
      <button class="btn tm-pf" data-act="teamblatt" data-dir="-1" aria-label="Zurückblättern">‹</button>
      <div class="tm-rolle" tabindex="0" role="group" aria-label="Personen, seitlich blättern">${blaetter}</div>
      <button class="btn tm-pf" data-act="teamblatt" data-dir="1" aria-label="Weiterblättern">›</button>
    </div>

    <details class="mehr">
      <summary>Was bedeuten die Schalter?</summary>
      <p>Die <b>Rollen</b> lassen sich frei kombinieren. <b>Mitarbeiter</b>: trägt Verfügbarkeiten ein, wird
        eingeplant und sieht die eigenen Zeiten. <b>Dienstplan</b>: schreibt Dienstpläne, gibt
        sie frei und legt neue Leute an. <b>Zeiterfassung</b>: trägt die Zeiten aller ein und gibt sie frei. Beide
        sehen den Stundenlohn, weil sie damit die Minijob-Grenze prüfen. <b>Reservierungen</b>:
        beantwortet Anfragen und verteilt die Tische. <b>PubQuiz</b>: legt die
        Quiz-Termine fest und kümmert sich um die Teams. Wer selbst
        arbeitet und Dienstplan oder Zeiterfassung macht, wechselt oben rechts mit dem Schalter zwischen „Mein Bereich“ (Person) und
        „Verwaltung“ (Gebäude).</p>
      <p><b>Aktiv</b> aus nimmt jemanden vorübergehend heraus: Die Person kann dann nichts mehr sehen, das Konto bleibt aber
        bestehen. <b>Person löschen</b> kann nur der Admin, und es lässt sich nicht rückgängig machen. Zugang und Mailadresse
        sind dann weg; alte Dienste und Zeiten bleiben mit dem Namen stehen. <b>Schichtleiter</b> entscheidet, wer die
        Schichtleitung übernehmen darf — nur diese Leute lassen sich im Plan mit SL kennzeichnen.
        <b>Minijob</b> an heißt, die Verdienstgrenze wird für diese Person überwacht. Ist er aus, trägst du
        stattdessen die <b>Vertragsstunden</b> ein — die Planung sorgt dafür, dass die Person diese Stunden im
        Monat erreicht, und warnt, wenn sie darüber hinausgeht. 0 heißt: kein Soll hinterlegt.</p>
      <p>Tipp oben auf einen Namen oder blättere seitlich durch die Karten. Sortiert sind sie nach Admin,
        Festangestellten, Minijob und allen, die nicht eingeplant werden. Innerhalb einer Gruppe bestimmst du am
        Rechner die Reihenfolge selbst: die Karte am Griff <b>⠿</b> rechts oben an ihren Platz ziehen. So stehen die Leute dann auch in der Planung: in
        der Monatsansicht und in der Stundenverteilung. Über das Stiftsymbol änderst du einen Namen; so steht er später im ausgedruckten Dienstplan.</p>
    </details>
  </div>`;
}

/* Wer plant oder Zeiten prüft, sieht die Werte, mit denen gerechnet wird */
function leitungInfo(){
  const zeile = (was, wert) => `<div class="wertz"><span>${was}</span><b>${wert}</b></div>`;
  return `
  <div class="card panel">
    <h2>Löhne und Grenze</h2>
    <p>Damit rechnen Planung und Zeiterfassung. Ändern kann diese Werte nur der Admin.</p>
    ${zeile("Stundenlohn", eur(config.wage))}
    ${zeile("Stundenlohn Schichtleitung", eur(config.wageSL))}
    ${config.limitOn ? zeile("Minijob-Grenze pro Monat", eur(config.limit)) : ""}
  </div>`;
}

function adminSettings(){
  /* Starttermin der Zeiterfassung: Monat und Jahr zum Auswählen statt
     eines Textfelds, in das man „2026-11“ tippen muss. */
  const jetzt = new Date();
  const tf = /^\d{4}-\d{2}$/.test(config.timeFirstYm || "") ? config.timeFirstYm : monthKey(jetzt);
  const tfJ = Number(tf.slice(0, 4)), tfM = Number(tf.slice(5, 7));
  const jahre = [];
  for(let y = Math.min(tfJ, jetzt.getFullYear() - 1); y <= Math.max(tfJ, jetzt.getFullYear() + 2); y++) jahre.push(y);

  return `
  <div class="card panel">
    <h2>Löhne und Grenze</h2>
    <p>Grundlage für die Lohnvorschau in der Planung. Wer Dienstplan oder Zeiterfassung macht, sieht diese Werte. Ändern kannst sie nur du als Admin.</p>
    <div class="lohn-felder">
      <div><label class="lbl" for="w-n">Stundenlohn</label>
        <input class="field" id="w-n" inputmode="decimal" data-cfg="wage" value="${dec(config.wage,2)}"></div>
      <div><label class="lbl" for="w-s">Stundenlohn Schichtleitung</label>
        <input class="field" id="w-s" inputmode="decimal" data-cfg="wageSL" value="${dec(config.wageSL,2)}"></div>
      ${config.limitOn ? `<div><label class="lbl" for="w-l">Minijob-Grenze pro Monat</label>
        <input class="field" id="w-l" inputmode="decimal" data-cfg="limit" value="${dec(config.limit,2)}"></div>` : ""}
    </div>
    <div class="luft">
      <label class="sw">
        <span class="sw-t">Minijob-Grenze überwachen und beim Überschreiten rot markieren</span>
        <input type="checkbox" data-act="togglelimiton" ${config.limitOn ? "checked" : ""}>
        <span class="sw-b"></span>
      </label>
    </div>
    ${config.limitOn ? `
      <p class="nb">Für wen die Grenze gilt, stellst du unter Team mit dem Schalter „Minijob“ ein.</p>` : ""}
    <div class="row luft">
      <button class="btn primary" data-act="savesettings">Übernehmen</button>
      ${ui.formInfo ? `<span class="okmsg">${esc(ui.formInfo)}</span>` : ""}
    </div>
  </div>

  <div class="card panel">
    <h2>Zeiterfassung</h2>
    <p>Ab welchem Monat die Zeiterfassung verbindlich ist. Für Monate davor fehlt niemand,
       und der Abschluss ist freiwillig — gut für einen Probemonat.</p>
    <div class="ze-two" style="max-width:340px">
      <div><label class="lbl" for="w-tfm">Verbindlich ab</label>
        <select class="field" id="w-tfm" data-cfgym="m">${MONTHS.map((m, i) =>
          `<option value="${zePad(i + 1)}" ${i + 1 === tfM ? "selected" : ""}>${m}</option>`).join("")}</select></div>
      <div><label class="lbl" for="w-tfj">Jahr</label>
        <select class="field" id="w-tfj" data-cfgym="j">${jahre.map(y =>
          `<option value="${y}" ${y === tfJ ? "selected" : ""}>${y}</option>`).join("")}</select></div>
    </div>
    <div class="row luft">
      <button class="btn primary" data-act="zasavefirst">Übernehmen</button>
      ${ui.zeFehler ? `<span class="err">${esc(ui.zeFehler)}</span>`
        : ui.formInfo ? `<span class="okmsg">${esc(ui.formInfo)}</span>` : ""}
    </div>
    <p class="nb">Die Sammelbestätigung der Mitarbeiter und der Abschluss
      gehen immer erst, wenn ein Monat vorbei ist.</p>
  </div>

  <div class="card panel">
    <h2>Standardschichten</h2>
    <p>Gilt für Monate, die noch nicht angelegt wurden. Einzelne Tage änderst du in der Planung.</p>
    ${[1,2,3,4,5,6,0].map(wd => `
      <div class="tpl">
        <div class="hd">${WD_LONG[wd]}</div>
        ${(templates[wd] || []).map((s, i) => `
          <div class="line">
            <input data-tpl="${wd}" data-i="${i}" data-f="label" maxlength="60" value="${esc(s.label)}" aria-label="Bezeichnung">
            <span class="times">
              <input data-tpl="${wd}" data-i="${i}" data-f="start" type="time" value="${esc(s.start)}" aria-label="Beginn">
              <input data-tpl="${wd}" data-i="${i}" data-f="end" type="time" value="${esc(s.end)}" aria-label="Ende">
            </span>
            <button class="rm" data-act="tpldel" data-wd="${wd}" data-i="${i}" aria-label="Schicht entfernen" title="Schicht entfernen">×</button>
          </div>`).join("") || `<div class="empty-note">Ruhetag</div>`}
        <button class="btn sm" data-act="tpladd" data-wd="${wd}">+ Schicht</button>
      </div>`).join("")}
    <button class="btn primary" data-act="savetpl" style="margin-top:6px">Vorlagen speichern</button>
  </div>

  <div class="card panel">
    <h2>${esc(monthLabel(ui.monthKey))}</h2>
    <p>Zuteilungen leeren behält Schichten und Eintragungen. Zurücksetzen baut den Monat neu aus den Vorlagen auf.</p>
    <div class="row" style="flex-wrap:wrap">
      <button class="btn" data-act="clearmonth">Zuteilungen leeren</button>
      <button class="btn danger" data-act="resetmonth">Monat zurücksetzen</button>
    </div>
  </div>

  <div class="card panel">
    <h2>Sicherung</h2>
    <p>Jede Nacht sichert das Portal Team, Dienstpläne und Zeiten von selbst und hebt die Stände 14 Tage auf. Lade dir
      zusätzlich nach jedem Monatsabschluss eine Datei herunter und bewahr sie geschützt auf: Sie enthält alle Zeiten
      und Löhne. Reservierungen sind nicht dabei.</p>
    <button class="btn" data-act="sicherung">Sicherung herunterladen</button>
  </div>`;
}

/* ============================================================
   Zeiterfassung — Rechenkern

   Maßgeblich rechnet die Datenbank. Hier wird nur vorab angezeigt;
   nach jedem Schreiben übernimmt die Karte die zurückgegebenen Werte.
   Gerechnet wird in ganzen Minuten und in Berliner Zeit, nie in der
   Zeit des Geräts: ein Handy in Tokio soll dasselbe anzeigen.
   ============================================================ */
const ZE_FMT = new Intl.DateTimeFormat("en-GB", {timeZone:"Europe/Berlin", hourCycle:"h23",
  year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", second:"2-digit"});

/* Abstand der Berliner Uhr zur Weltzeit in Minuten, zu einem Zeitpunkt */
function berOffsetMin(utcMs){
  const p = {};
  ZE_FMT.formatToParts(new Date(utcMs)).forEach(x => { p[x.type] = x.value; });
  return Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - utcMs) / 60000);
}

/* Berliner Wanduhrzeit -> Weltzeit. Wie Postgres: die doppelte Stunde im
   Herbst gilt als Normalzeit, die ausgefallene im Frühjahr mit dem Versatz
   davor. Date.UTC rollt Monats- und Jahresende selbst weiter. */
function berWallToUtc(y, mo, d, h, mi){
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  const sommer = berOffsetMin(wall - 120 * 60000) === 120;
  const winter = berOffsetMin(wall - 60 * 60000) === 60;
  return wall - (sommer && !winter ? 120 : 60) * 60000;
}

/* Brutto-Minuten einer Schicht. Ende <= Beginn heißt: Ende am Folgetag.
   Die Nacht der Zeitumstellung ist dadurch von selbst länger oder kürzer. */
function zeGross(ymd, starts, ends){
  const y = +ymd.slice(0, 4), mo = +ymd.slice(5, 7), d = +ymd.slice(8, 10);
  const s = zeMin(starts), e = zeMin(ends);
  const folgetag = e <= s;
  const t0 = berWallToUtc(y, mo, d, Math.floor(s / 60), s % 60);
  const t1 = berWallToUtc(y, mo, d + (folgetag ? 1 : 0), Math.floor(e / 60), e % 60);
  return Math.round((t1 - t0) / 60000);
}

/* „Heute“ in Berlin, als 2026-11-22 — nicht nach der Uhr des Geräts */
const berHeute = () => new Intl.DateTimeFormat("en-CA", {timeZone:"Europe/Berlin"}).format(new Date());

const zeMin = hm => { const p = String(hm).split(":"); return (+p[0] || 0) * 60 + (+p[1] || 0); };
const zeHM = m => (m < 0 ? "-" : "") + Math.floor(Math.abs(m) / 60) + ":" + String(Math.abs(m) % 60).padStart(2, "0");
/* Pflichtpause nach Arbeitszeitgesetz, bezogen auf die Brutto-Dauer:
   über 6:00 -> 30, über 9:00 -> 45. 17:00-02:00 sind genau 9:00, also 30. */
const zeReqBreak = g => g > 540 ? 45 : g > 360 ? 30 : 0;
/* Minuten -> Hundertstelstunden, kaufmännisch gerundet, ganzzahlig gerechnet */
const zeCenti = m => Math.floor((10 * m + 3) / 6);
const zeDez = m => dec(zeCenti(m) / 100, 2);

function zeCalc(ymd, starts, ends, brk, lead){
  if(!/^\d\d:\d\d$/.test(String(starts)) || !/^\d\d:\d\d$/.test(String(ends)))
    return {err:"Bitte Beginn und Ende eintragen.", gross:0, pause:0, net:0, sl:0, normal:0, req:0};
  const s = zeMin(starts), e = zeMin(ends);
  if(s === e) return {err:"Beginn und Ende sind gleich.", gross:0, pause:0, net:0, sl:0, normal:0, req:0};
  const gross = zeGross(ymd, starts, ends);
  const req = zeReqBreak(gross);
  const pause = Math.max(Number(brk) || 0, req);
  const net = gross - pause;
  const sl = Math.max(0, Math.min(Number(lead) || 0, Math.max(net, 0)));
  return {
    gross, req, pause, net, sl, normal: net - sl,
    folgetag: e <= s,
    uhr: ((e - s) + 1440) % 1440 || 1440,          // Dauer nach der Uhr, ohne Zeitumstellung
    lang: gross > 600,
    err: gross > 960 ? "Mehr als 16 Stunden — stimmen Beginn und Ende?"
       : net <= 0 ? "Die Pause ist länger als die Schicht." : ""
  };
}

/* „4:00“, „4.00“ oder „240“ -> Minuten */
function zeParseHM(v){
  const s = String(v == null ? "" : v).trim().replace(",", ":").replace(".", ":");
  if(!s) return 0;
  if(s.indexOf(":") < 0) return Math.max(0, Math.round(Number(s) || 0));
  const p = s.split(":");
  return Math.max(0, (Math.abs(Number(p[0])) || 0) * 60 + (Math.abs(Number(p[1])) || 0));
}

/* ============================================================
   Zeiterfassung — Daten aus dem geladenen Monat

   Das Büro trägt alle Schichten ein, Tag für Tag, mit den Zeiten aus
   dem Dienstplan als Vorschlag. Bestätigt wird jede Schicht einzeln
   (adm_ok) — damit ist sie für den Mitarbeiter sichtbar; was nicht
   bestätigt ist, sieht er nicht. Sind alle Schichten eines Tages
   bestätigt, schließt das Büro den Tag ausdrücklich ab (time_days);
   jede spätere Änderung an den Schichten macht ihn wieder auf.
   Der Mitarbeiter kann eine Zeit korrigieren oder eine vergessene
   Schicht nachtragen — beides landet beim Büro als offener, gelb
   markierter Punkt — und bestätigt nach Monatswechsel alle Schichten
   auf einmal. Danach ist die Schicht auch für das Büro zu.
   ============================================================ */
const ZE_SPALTEN = "id,user_id,work_date,ym,starts,ends,break_min,lead_min,gross_min,net_min," +
  "adm_ok,adm_ok_at,emp_ok,emp_ok_at,emp_changed,emp_orig,emp_added,plan_starts,plan_ends,note,admin_note";

const zeiten  = () => (month && month.time) || {on:true, closed:false, rows:[], rates:null};
const zeZu    = () => !!zeiten().closed;
const zeTagNr = ymd => Number(String(ymd).slice(8, 10));
const zePad   = d => String(d).padStart(2, "0");
const zeYmd   = d => ui.monthKey + "-" + zePad(d);

/* Die Tage des gezeigten Monats bis einschließlich heute (Berlin). Was
   noch nicht war, gibt es in der Zeiterfassung nicht. */
function zeTageBisHeute(){
  const n = daysInMonth(ui.monthKey), heute = berHeute(), out = [];
  for(let d = 1; d <= n && zeYmd(d) <= heute; d++) out.push(d);
  return out;
}
/* Den Editor zumachen, ohne zu speichern */
const zeEditorZu = () => { ui.zeOpen = null; ui.zeForm = null; };

const zeAmTag = d => zeiten().rows.filter(r => zeTagNr(r.work_date) === d);
const zeVon   = uid => zeiten().rows.filter(r => r.user_id === uid);
const zeZeile = id => zeiten().rows.find(r => r.id === id);

/* Ist der Monat vorbei? Nach Berliner Datum. Daran hängen die
   Sammelbestätigung des Mitarbeiters und der Monatsabschluss. */
function zeMonatVorbei(k){
  const p = parseKey(k);
  const y = p.m === 11 ? p.y + 1 : p.y;
  const m = p.m === 11 ? 1 : p.m + 2;
  return berHeute() >= y + "-" + zePad(m) + "-01";
}
const zeAbDatum = k => { const p = parseKey(k);
  return "01." + zePad(p.m === 11 ? 1 : p.m + 2) + "." + (p.m === 11 ? p.y + 1 : p.y); };

const zeDatum = iso => {
  const d = String(iso).slice(0, 10).split("-");
  return d.length === 3 ? d[2] + "." + d[1] + "." : String(iso).slice(0, 10);
};

/* Höchstens drei Namen aufzählen; eine Liste mit zehn Namen liest am
   Handy niemand, und sie macht aus einer Zeile einen Absatz. */
function zeWenige(namen){
  if(namen.length <= 3) return namen.join(", ");
  return namen.slice(0, 3).join(", ") + " und " + (namen.length - 3) + " weitere";
}

/* Die Schichten des Dienstplans an einem Tag, mit Person. Sie sind für
   das Büro nur ein Vorschlag: in die Zeiterfassung kommen sie erst,
   wenn es den Tag bestätigt oder die Schicht einzeln übernimmt. */
function zaPlan(d){
  if(!month.published) return [];
  const day = month.days[d];
  if(!day || day.closed) return [];
  return day.shifts.filter(s => s.emp)
    .map(s => ({emp:s.emp, starts:s.start, ends:s.end, lead:!!s.sl, label:s.label}));
}
/* Verworfen = das Büro hat gesagt, diese geplante Schicht hat nicht
   stattgefunden. Sie taucht dann nicht mehr als Vorschlag auf. */
const zeVerworfen = d => (zeiten().skips || {})[d] || {};
/* Hat das Büro diesen Tag abgeschlossen? */
const zeTagZu = d => !!(zeiten().days || {})[d];
const zaOffenePlan = d => {
  const da = zeAmTag(d), weg = zeVerworfen(d);
  return zaPlan(d).filter(p => !weg[p.emp] && !da.some(e => e.user_id === p.emp));
};
const zaVerworfenePlan = d => {
  const weg = zeVerworfen(d);
  return zaPlan(d).filter(p => weg[p.emp]);
};

/* Eine Plan-Schicht als Eintrag. null, wenn die Zeiten unmöglich sind —
   dann hat sich im Dienstplan etwas verstellt und das Büro muss hin. */
function zeAusPlan(d, p){
  const ymd = zeYmd(d);
  const c = zeCalc(ymd, p.starts, p.ends, 0, 0);
  if(c.err) return null;
  const per = people.find(x => x.id === p.emp);
  return {user_id:p.emp, work_date:ymd, starts:p.starts, ends:p.ends, break_min:c.pause,
    lead_min: p.lead && per && per.can_lead ? Math.max(0, c.net) : 0};
}

/* Zustand eines Tages aus Sicht des Büros */
function zaTagStand(d){
  const rows = zeAmTag(d).slice().sort((a, b) =>
    zeMin(a.starts) - zeMin(b.starts) || String(personName(a.user_id)).localeCompare(String(personName(b.user_id)), "de"));
  const plan = zaPlan(d);
  const geaendert = rows.filter(r => r.emp_changed);
  const ohneHaken = rows.filter(r => !r.adm_ok);
  return {
    d, wd: weekdayOf(ui.monthKey, d),
    rows, plan, offen: zaOffenePlan(d), geaendert, ohneHaken,
    noetig: rows.length > 0 || plan.length > 0,
    /* Abgeschlossen ist ein gespeicherter Zustand, kein Rechenergebnis:
       das Büro schließt den Tag ausdrücklich ab. Ein Tag wird nie von
       selbst grün — sonst sähe ein Tag, dessen letzte Schicht
       versehentlich gelöscht wurde, aus wie erledigt. */
    fertig: zeTagZu(d),
    /* Steht dem Abschluss noch etwas im Weg? */
    bereit: !ohneHaken.length && !geaendert.length
  };
}

/* Jeder Kalendertag bis heute braucht seinen Abschluss — auch ein
   Ruhetag. Nur so ist ein Tag ohne Schichten von einem vergessenen
   Tag zu unterscheiden. Für den Alltag gibt es den Sammelknopf. */
const zaOffeneTage = () => zeTageBisHeute().filter(d => !zeTagZu(d)).map(zaTagStand);
/* Vorschläge aus dem Plan, zu denen nichts erfasst ist. Sie halten
   nichts auf, sollen aber sichtbar sein. */
const zaLiegenGeblieben = () => zeTageBisHeute().map(zaTagStand).filter(st => st.offen.length);
/* Bestätigte Schichten, die noch kein Mitarbeiter abgehakt hat. Das
   Büro bestätigt seine eigenen Schichten nicht noch einmal als
   Mitarbeiter — sonst bliebe der dritte Punkt ewig offen. */
function zaOffeneHaken(){
  return zeiten().rows.filter(r => {
    if(r.emp_ok || !r.adm_ok) return false;
    const p = people.find(x => x.id === r.user_id);
    return !p || p.role !== "admin";
  });
}
const zaFreigegeben = () => zeiten().rows.filter(r => r.adm_ok).length;

/* Wer gehört in diesen Monat: wer erfasste Zeiten hat oder im
   freigegebenen Plan eingeteilt ist. Bewusst NICHT teamList(): wer
   mitten im Monat deaktiviert oder zum Admin gemacht wird, hat die
   halbe Monatshälfte gearbeitet und muss weiter auftauchen. */
function zeScope(){
  const ids = {};
  zeiten().rows.forEach(r => { ids[r.user_id] = true; });
  if(month.published) Object.keys(month.days).forEach(key => {
    const day = month.days[key];
    if(day.closed) return;
    day.shifts.forEach(s => { if(s.emp) ids[s.emp] = true; });
  });
  return people.filter(p => ids[p.id]);
}

function zeSumme(uid){
  let normal = 0, sl = 0, tage = 0;
  zeVon(uid).forEach(r => {
    normal += Math.max(0, Number(r.net_min) - Number(r.lead_min));
    sl += Number(r.lead_min);
    tage++;
  });
  return {normal, sl, tage, netto: normal + sl};
}

/* Nachgetragen und noch nicht vom Büro angesehen. */
const zeNachtrag = r => !!r.emp_added && !r.adm_ok;

/* Tage, an denen der Mitarbeiter noch nichts stehen hat — mehr als eine
   Schicht pro Tag und Person lässt die Datenbank nicht zu. */
function zeFreieTage(){
  const belegt = {};
  zeVon(me.id).forEach(r => { belegt[zeTagNr(r.work_date)] = true; });
  return zeTageBisHeute().filter(d => !belegt[d]);
}

/* Was hat der Mitarbeiter geändert? Entschieden wird durch Vergleich
   mit dem festgehaltenen Stand des Büros, nicht am Kennzeichen. */
function zeDiffText(r){
  const o = r.emp_orig;
  if(!o) return "";
  const t = [];
  if((o.starts || "") !== (r.starts || "")) t.push("Beginn <b>" + esc(r.starts || "—") + "</b> statt " + esc(o.starts || "—"));
  if((o.ends || "") !== (r.ends || "")) t.push("Ende <b>" + esc(r.ends || "—") + "</b> statt " + esc(o.ends || "—"));
  if((Number(o.break_min) || 0) !== (Number(r.break_min) || 0))
    t.push("Pause <b>" + zeHM(r.break_min) + "</b> statt " + zeHM(Number(o.break_min) || 0));
  if((Number(o.lead_min) || 0) !== (Number(r.lead_min) || 0))
    t.push("Schichtleitung <b>" + zeHM(r.lead_min) + "</b> statt " + zeHM(Number(o.lead_min) || 0));
  return t.join(" · ");
}


/* ============================================================
   Zeiterfassung — Schreiben

   Die Datenbank rechnet, der Client zeigt an: jeder Schreibvorgang
   hängt .select() an und übernimmt danach die zurückgegebene Zeile.
   Gesperrte Änderungen treffen 0 Zeilen, ohne Fehler — deshalb wird
   ein leeres Ergebnis ausdrücklich als „gesperrt“ gemeldet.
   ============================================================ */
let zeBusy = false;

async function zeRun(builder){
  setSync("saving");
  let res;
  try{ res = await builder; }catch(err){ res = {error:{message:String(err && err.message || err)}}; }
  if(res && res.error){
    console.error(res.error);
    setSync("bad");
    return {ok:false, msg:fehlerText(res.error), data:null};
  }
  const rows = res && res.data ? [].concat(res.data) : null;
  if(rows && rows.length === 0){
    setSync("bad");
    return {ok:false, msg:"gesperrt — tippe oben auf „Neu laden“ und versuch es noch einmal", data:[]};
  }
  setSync("ok");
  return {ok:true, msg:"", data:rows};
}

/* Eine zurückgegebene Zeile in den geladenen Monat einsetzen */
function zeMerke(row){
  if(!row || !row.id) return;
  const t = zeiten();
  const i = t.rows.findIndex(r => r.id === row.id);
  if(i < 0) t.rows.push(row); else t.rows[i] = row;
}
const zeVergiss = id => { const t = zeiten(); t.rows = t.rows.filter(r => r.id !== id); };

/* ============================================================
   Zeiterfassung — der Editor einer Schicht

   Dieselbe Maske für Büro und Mitarbeiter. Das Büro darf zusätzlich
   die Person tauschen und die Schicht löschen; der Mitarbeiter sieht
   nur seine eigenen Zeiten.
   ============================================================ */
function zeFormAuf(id, d, vorschlag){
  const r = id ? zeZeile(id) : null;
  if(id && !r) return;                 // die Zeile ist weg — nichts aufmachen
  if(r){
    ui.zeForm = {id:r.id, d:zeTagNr(r.work_date), uid:r.user_id,
      starts:r.starts || "", ends:r.ends || "",
      brk:Number(r.break_min) || 0, lead:Number(r.lead_min) || 0,
      note:imBuero() ? (r.admin_note || "") : (r.note || "")};
    /* Eine gespeicherte Schicht enthält ihre Pause schon */
    ui.zeForm.autoFuer = zeAutoStand(ui.zeForm);
    ui.zeOpen = r.id;
  } else {
    /* Neue Schicht: aus dem Vorschlag, sonst aus der Standardschicht
       dieses Wochentags, sonst eine runde Abendschicht. */
    const tpl = (templates[weekdayOf(ui.monthKey, d)] || [])[0];
    const von = vorschlag ? vorschlag.starts : tpl ? tpl.start : "17:00";
    const bis = vorschlag ? vorschlag.ends : tpl ? tpl.end : "23:00";
    const c = zeCalc(zeYmd(d), von, bis, 0, 0);
    const wer = vorschlag ? vorschlag.emp : imBuero() ? "" : me.id;
    const per = people.find(x => x.id === wer);
    ui.zeForm = {id:null, d, uid:wer, starts:von, ends:bis, brk:c.pause,
      lead: vorschlag && vorschlag.lead && per && per.can_lead ? Math.max(0, c.net) : 0, note:""};
    ui.zeOpen = "neu";
  }
}

function zeCalcHtml(f){
  const c = zeCalc(zeYmd(f.d), f.starts, f.ends, f.brk, f.lead);
  if(c.err) return `<b>—</b><span class="ze-warn">${esc(c.err)}</span>`;
  const extra = [];
  if(c.gross !== c.uhr) extra.push("Zeitumstellung " + (c.gross > c.uhr ? "+" : "−")
    + zeHM(Math.abs(c.gross - c.uhr)) + " eingerechnet");
  return `<b>${zeHM(c.net)} Std</b> netto`
    + `<i>brutto ${zeHM(c.gross)} · Pause ${zeHM(c.pause)}`
    + (c.sl ? ` · normal ${zeHM(c.normal)} · Schichtleitung ${zeHM(c.sl)}` : "")
    + (extra.length ? " · " + esc(extra.join(" · ")) : "") + `</i>`
    + (c.lang ? `<span class="ze-warn">Über 10 Stunden — stimmt das?</span>` : "");
}

/* „Auto“: Die eingetragenen Zeiten sind reine Arbeitszeit. Die Pause, die
   dazugehört, kommt obendrauf — das Ende rückt um ihre Länge nach hinten.
   Über 6 Stunden Arbeit 30 Minuten, über 9 Stunden 45. Weil die Pflicht an
   der ganzen Spanne hängt (Riegel in der Datenbank), gelten 45 Minuten
   schon, sobald Arbeit plus 30 Minuten über 9 Stunden lägen. */
function zeAutoPause(arbeit){
  return arbeit <= 360 ? 0 : arbeit + 30 <= 540 ? 30 : 45;
}
const zeUhrPlus = (hm, min) => {
  const p = String(hm).split(":").map(Number);
  const t = ((p[0] * 60 + p[1] + min) % 1440 + 1440) % 1440;
  return String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0");
};
/* Für diese Zeiten ist die Pause schon eingerechnet: „Auto“ ruht, bis
   Beginn oder Ende geändert werden. */
const zeAutoStand = f => f.starts + "|" + f.ends;
const zeAutoGeht = (f, c) => !c.err && f.autoFuer !== zeAutoStand(f);

function zeEditHtml(){
  const f = ui.zeForm;
  if(!f) return "";
  const buero = imBuero();
  const r = f.id ? zeZeile(f.id) : null;
  const per = people.find(q => q.id === f.uid) || {};
  const c = zeCalc(zeYmd(f.d), f.starts, f.ends, f.brk, f.lead);
  const netMax = Math.max(0, c.net);
  const zu = r && r.emp_ok;                      // bestätigt: für beide Seiten gesperrt

  const spin = (feld, wert, schritt, min, titel, knopf) => `
    <div class="ze-line">
      <span class="lbl">${titel}</span>
      <div class="ze-spin">
        <button class="ze-spinb" data-act="zespin" data-feld="${feld}" data-d="-${schritt}"
          ${wert <= min ? "disabled" : ""} aria-label="weniger">–</button>
        <input class="ze-spinv" data-ze="${feld}" value="${zeHM(wert)}"
          inputmode="numeric" aria-label="${titel} in Stunden und Minuten">
        <button class="ze-spinb" data-act="zespin" data-feld="${feld}" data-d="${schritt}" aria-label="mehr">+</button>
      </div>
      ${knopf}
    </div>`;

  if(zu) return `<div class="ze-edit">
      <div class="ze-diff">${esc(buero
        ? personName(f.uid) + " hat diese Schicht bestätigt. Zum Ändern nimm die Bestätigung zurück — "
          + personName(f.uid) + " muss danach erneut bestätigen."
        : "Du hast diese Schicht bestätigt. Wenn etwas nicht stimmt, sag es dem Büro.")}</div>
      ${buero ? `<div class="ze-btns">
        <button class="btn" data-act="zezu">Schließen</button>
        <button class="btn primary" data-act="zeback" data-id="${f.id}">Bestätigung zurücknehmen</button>
      </div>` : `<div class="ze-btns"><button class="btn" data-act="zezu">Schließen</button></div>`}
    </div>`;

  /* Der Mitarbeiter trägt nach: er wählt den Tag, nicht die Person. */
  const frei = !buero && !f.id ? zeFreieTage() : [];
  const tagwahl = !buero && !f.id
    ? `<div><label class="lbl" for="ze-d">Welcher Tag</label>
         <select class="field" id="ze-d" data-ze="tag">
           ${frei.map(d => `<option value="${d}" ${d === f.d ? "selected" : ""}>${
             WD_SHORT[weekdayOf(ui.monthKey, d)]} ${d}. ${esc(monthLabel(ui.monthKey).split(" ")[0])}</option>`).join("")}
         </select></div>`
    : "";

  const wahl = buero
    ? `<div><label class="lbl" for="ze-w">Wer</label>
         <select class="field" id="ze-w" data-ze="uid">
           ${f.uid ? "" : `<option value="">— bitte wählen —</option>`}
           ${people.filter(p => p.active || p.id === f.uid).map(p =>
             `<option value="${p.id}" ${p.id === f.uid ? "selected" : ""}>${esc(p.name)}</option>`).join("")}
         </select></div>`
    : "";

  const diff = r && zeNachtrag(r)
    ? `<div class="ze-diff">${buero
        ? esc(personName(f.uid)) + " hat diese Schicht nachgetragen. Mit dem Haken nimmst du sie an."
        : "Nachgetragen. Das Büro sieht sie sich noch an — bis dahin kannst du sie ändern oder wieder wegnehmen."}</div>`
    : r && r.emp_changed && zeDiffText(r)
    ? `<div class="ze-diff">${buero ? esc(personName(f.uid)) + " hat geändert: " : "Von dir geändert: "}${zeDiffText(r)}</div>`
    : "";
  const anote = !buero && r && r.admin_note
    ? `<div class="ze-anote">Büro: ${esc(r.admin_note)}</div>` : "";
  const planzeile = r && r.plan_starts
    ? `<div class="tiny muted">Im Dienstplan: ${esc(r.plan_starts)}–${esc(r.plan_ends)}</div>`
    : r ? `<div class="tiny muted">Kein Dienstplan-Eintrag für diese Schicht.</div>` : "";

  return `<div class="ze-edit">
    ${planzeile}${diff}${anote}${tagwahl}${wahl}
    <div class="ze-two">
      <div><label class="lbl" for="ze-s">Beginn</label>
        <input class="field ze-t" id="ze-s" type="time" data-ze="starts" value="${esc(f.starts)}"></div>
      <div><label class="lbl" for="ze-e">Ende</label>
        <input class="field ze-t" id="ze-e" type="time" data-ze="ends" value="${esc(f.ends)}"></div>
    </div>
    ${spin("brk", f.brk, 5, c.req, "Pause", `<button class="ze-kurz" data-act="zeauto"
      ${zeAutoGeht(f, c) ? "" : "disabled"} title="Pflichtpause eintragen und das Ende um die Pause verlängern">Auto</button>`)}
    ${per.can_lead ? spin("lead", Math.min(f.lead, netMax), 15, 0, "Schichtleitung",
      `<button class="ze-kurz" data-act="zeall" title="Die ganze Arbeitszeit als Schichtleitung">Max</button>`) : ""}
    ${buero ? "" : `<div>
      <label class="lbl" for="ze-n">Anmerkung (freiwillig)</label>
      <input class="field" id="ze-n" data-ze="note" maxlength="300" value="${esc(f.note)}"
        placeholder="zum Beispiel: länger geblieben">
    </div>`}
    <div class="ze-calc">${zeCalcHtml(f)}</div>
    <div class="ze-btns">
      <button class="btn primary" data-act="zesave"
        ${c.err || (buero && !f.uid) || (!buero && !f.id && !frei.length) ? "disabled" : ""}>${
        /* „Bestätigen“ heißt beim Büro: Haken setzen. Der Mitarbeiter
           bestätigt erst am Monatsende — hier speichert er nur. */
        buero ? "✓ Bestätigen" : f.id ? "✓ Änderung speichern" : "✓ Nachtragen"}</button>
      ${f.id && (buero || zeNachtrag(r))
        ? `<button class="btn danger ze-x" data-act="zedel" data-id="${f.id}"
             aria-label="Schicht löschen" title="Schicht löschen">✕</button>`
        : `<button class="btn ze-x" data-act="zezu" aria-label="Abbrechen" title="Abbrechen">✕</button>`}
    </div>
  </div>`;
}

/* Nur den Rechenkasten, die Stepper und den Knopf neu schreiben — nicht
   die ganze Seite, sonst springt die Liste und der Fokus geht verloren. */
function zePatchEdit(){
  const f = ui.zeForm;
  if(!f) return;
  /* Zeiten geändert: die Mindestpause kann gestiegen sein (dann hebt sie
     die Datenbank ohnehin an), und die Schichtleitung muss auf die neue
     Arbeitszeit geklemmt werden — sonst lehnt der Riegel ab. */
  const c0 = zeCalc(zeYmd(f.d), f.starts, f.ends, f.brk, f.lead);
  /* Bei einer neuen Schicht folgt die Pause den Zeiten, solange niemand
     sie von Hand gestellt hat — sonst bliebe eine Pause stehen, die die
     kürzere Schicht gar nicht mehr verlangt. */
  if(!f.id && !f.brkHand) f.brk = c0.req;
  if(f.brk < c0.req) f.brk = c0.req;
  if(f.lead > Math.max(0, c0.net)) f.lead = Math.max(0, c0.net);
  const c = zeCalc(zeYmd(f.d), f.starts, f.ends, f.brk, f.lead);
  const box = document.querySelector(".ze-edit .ze-calc");
  if(box) box.innerHTML = zeCalcHtml(f);
  const auto = document.querySelector('.ze-edit [data-act="zeauto"]');
  if(auto) auto.disabled = !zeAutoGeht(f, c);
  /* „Auto“ hat das Ende verschoben: das Feld zeigt es */
  const ende = document.querySelector('.ze-edit [data-ze="ends"]');
  if(ende && document.activeElement !== ende && ende.value !== f.ends) ende.value = f.ends;
  document.querySelectorAll(".ze-edit .ze-spinv").forEach(inp => {
    const feld = inp.dataset.ze;
    if(document.activeElement === inp) return;              // nicht beim Tippen dazwischenfahren
    inp.value = zeHM(feld === "brk" ? f.brk : Math.min(f.lead, Math.max(0, c.net)));
  });
  document.querySelectorAll(".ze-edit .ze-spinb").forEach(b => {
    const feld = b.dataset.feld, d = Number(b.dataset.d);
    b.disabled = d > 0 ? false : feld === "brk" ? f.brk <= c.req : f.lead <= 0;
  });
  const save = document.querySelector('.ze-edit [data-act="zesave"]');
  if(save) save.disabled = !!c.err || (imBuero() && !f.uid);
}

/* Die zwei Haken nebeneinander, in der Reihenfolge, in der sie gesetzt
   werden: erst das Büro, dann der Mitarbeiter. Beim Büro ist der Haken
   ein Knopf, beim Mitarbeiter nur Anzeige — der bestätigt den Monat als
   Ganzes. */
function zeHaken(r, tippbar){
  const buero = r.adm_ok && !r.emp_changed;
  /* Eine bestätigte Schicht, die der Mitarbeiter abgehakt hat, lässt
     sich nicht einfach wieder aufmachen — dafür muss erst seine
     Bestätigung weg, und das steht im Editor. */
  const fest = buero && r.emp_ok;
  const titel = !r.adm_ok ? "Schicht bestätigen"
    : r.emp_changed ? "Der Mitarbeiter hat geändert — erneut bestätigen"
    : fest ? "Der Mitarbeiter hat abgehakt — zum Aufmachen zuerst seine Bestätigung zurücknehmen"
    : "Bestätigt — tippen macht die Schicht wieder auf";
  return `<span class="ze-ok2">
    ${tippbar
      ? `<button class="ze-h ${buero ? "is-on" : ""} ${r.emp_changed ? "is-chg" : ""}"
           data-act="zaok" data-id="${r.id}" ${fest ? "disabled" : ""}
           aria-label="${esc(titel)}" title="${esc(titel)}">✓</button>`
      : `<span class="ze-h ${buero ? "is-on" : ""}" title="Haken des Büros">✓</span>`}
    <span class="ze-h ${r.emp_ok ? "is-on" : ""}" title="Haken des Mitarbeiters">✓</span>
  </span>`;
}

/* Zweite Zeile einer Schicht: Stunden, Pause, Schichtleitung, Hinweise */
function zeUnten(r){
  const c = zeCalc(String(r.work_date), r.starts, r.ends, r.break_min, r.lead_min);
  const t = [zeHM(r.net_min) + " Std"];
  if(Number(r.break_min)) t.push("Pause " + zeHM(r.break_min));
  if(Number(r.lead_min)) t.push("SL " + zeHM(r.lead_min));
  if(Number(r.gross_min) !== c.uhr) t.push("Zeitumstellung");
  if(r.note) t.push(esc(r.note));
  return t.join(" · ");
}


/* ============================================================
   Mitarbeiter: Reiter Zeiterfassung
   ============================================================ */
function zeTageMitarbeiter(){
  return zeVon(me.id).slice().sort((a, b) => zeTagNr(a.work_date) - zeTagNr(b.work_date));
}

function zeDayHtml(r){
  const d = zeTagNr(r.work_date);
  const auf = ui.zeOpen === r.id;
  const c = zeCalc(String(r.work_date), r.starts, r.ends, r.break_min, r.lead_min);
  const cls = ["ze-day", r.emp_ok ? "is-adm" : "", r.emp_changed ? "is-chg" : "", auf ? "is-open" : ""]
    .filter(Boolean).join(" ");
  const gesperrt = zeZu();
  return `<div class="${cls}" data-id="${r.id}">
    <div class="ze-row">
      <button class="ze-head" data-act="zeday" data-id="${r.id}" ${gesperrt ? "disabled" : ""}>
        <span class="ze-dt">${WD_SHORT[weekdayOf(ui.monthKey, d)]} <em>${d}.</em></span>
        <span class="ze-tx">
          <span class="ze-times">${esc(r.starts)}–${esc(r.ends)}${c.folgetag ? " <small>+1</small>" : ""}</span>
          <span class="ze-sub">${zeUnten(r)}</span></span>
      </button>
      ${zeHaken(r, false)}
    </div>
    ${zeNachtrag(r) && !auf
      ? `<div class="ze-diff">Von dir nachgetragen — das Büro sieht es sich noch an.</div>`
      : r.emp_changed && !auf && zeDiffText(r)
      ? `<div class="ze-diff">Von dir geändert: ${zeDiffText(r)} — das Büro sieht es sich noch an.</div>` : ""}
    ${auf ? zeEditHtml() : ""}
  </div>`;
}

function staffTime(){
  const k = ui.monthKey;
  const rows = zeTageMitarbeiter();
  const s = zeSumme(me.id);
  /* Freigegeben ist, was das Büro bestätigt hat; daneben stehen die
     Schichten, die er selbst nachgetragen hat und die noch warten. */
  const frei = rows.filter(r => r.adm_ok);
  const nach = rows.filter(zeNachtrag);
  const offen = frei.filter(r => !r.emp_ok);
  const vorbei = zeMonatVorbei(k);
  const geaendert = rows.filter(r => r.emp_changed && !zeNachtrag(r));

  let banner = "";
  if(zeZu()) banner = `<div class="banner ok">Der Monat ist abgeschlossen. Hier ist nichts mehr zu tun.</div>`;
  else if(!rows.length)
    banner = `<div class="banner info">Für ${esc(monthLabel(k))} hat das Büro noch keine Schichten freigegeben.
      Sobald es das tut, stehen sie hier — und du prüfst und bestätigst sie.${zeiten().on
        ? " Fehlt eine Schicht, die du gearbeitet hast, kannst du sie unten selbst nachtragen." : ""}</div>`;
  else if(!offen.length && !nach.length)
    banner = `<div class="banner ok">Alles bestätigt. Danke — das Büro hat deine Zeiten.</div>`;
  else if(!vorbei)
    banner = `<div class="banner info">Bestätigen kannst du ab ${esc(zeAbDatum(k))}, wenn der Monat vorbei ist.
      Schau bis dahin ruhig schon mal drüber.</div>`;

  const kopf = `<div class="card panel ze-top">
    <div class="ze-state">${esc(
      zeZu() ? "Abgeschlossen."
      : !rows.length ? "Noch keine freigegebenen Schichten."
      : offen.length ? anzSchichten(offen.length) + " noch zu bestätigen."
      : frei.length ? "Alle " + anzSchichten(frei.length) + " bestätigt."
      : "Noch keine freigegebenen Schichten.")}</div>
    <div class="ze-nums">
      <div class="ze-num"><span class="ze-nv">${zeHM(s.normal)}</span><span class="ze-nl">Normal</span></div>
      <div class="ze-num"><span class="ze-nv">${zeHM(s.sl)}</span><span class="ze-nl">Schichtleitung</span></div>
      <div class="ze-num"><span class="ze-nv">${zeHM(s.netto)}</span><span class="ze-nl">Gesamt</span></div>
    </div>
    <div class="ze-pills">
      <span class="pill ${frei.length && !offen.length ? "done" : ""}"><b>${frei.length - offen.length}</b>
        von ${anzSchichten(frei.length)} bestätigt</span>
      ${nach.length ? `<span class="pill wait">${nach.length}
        ${nach.length === 1 ? "nachgetragene Schicht wartet" : "nachgetragene Schichten warten"}
        auf das Büro</span>` : ""}
    </div>
  </div>`;

  const liste = rows.length
    ? `<div class="ze-days">${rows.map(zeDayHtml).join("")}</div>`
    : "";

  /* Hat das Büro eine Schicht vergessen, trägt er sie selbst nach. Sie
     geht dort als Änderung ein und wartet auf den Haken. */
  const neuAuf = ui.zeOpen === "neu" && ui.zeForm && !ui.zeForm.id;
  const nachtragen = zeZu() || (!zeiten().on && !rows.length) ? ""
    : neuAuf ? `<div class="ze-day is-open">${zeEditHtml()}</div>`
    : `<button class="btn ze-add" data-act="zeneu">+ Fehlende Schicht nachtragen</button>
       <p class="hint">Fehlt hier eine Schicht, die du gearbeitet hast,
         trag sie nach — das Büro bekommt sie als offenen Punkt.</p>`;

  const fuss = !zeZu() && vorbei && offen.length
    ? `<div class="sticky-bar"><div class="sticky-in ze-fuss"><div class="spalte">
         <div class="grow small muted">${zeHM(s.netto)} Std${s.sl ? " · davon SL " + zeHM(s.sl) : ""}</div>
         <button class="btn primary" data-act="zemonat">✓ Monat bestätigen</button>
       </div></div></div>`
    : "";

  return monthBar()
    + (ui.formError ? `<div class="banner bad">${esc(ui.formError)}</div>` : "")
    + banner + kopf
    + (geaendert.length ? `<div class="ze-diff" style="margin-bottom:10px">Du hast
        <b>${anzSchichten(geaendert.length)}</b> geändert (${
          geaendert.map(r => zeTagNr(r.work_date) + ".").join(", ")}). Das Büro sieht sich das an und
        bestätigt erneut.</div>` : "")
    + liste
    + nachtragen
    + (rows.length ? `<p class="hint luft">Der <b>linke</b> Haken ist der des Büros, der
        <b>rechte</b> deiner — stimmt eine Zeit nicht, tippe die Schicht an und ändere sie, bestätigen kannst
        du zum Monatsende alles auf einmal.</p>` : "")
    + fuss;
}


/* ============================================================
   Büro: Reiter Zeiterfassung — Liste der Tage
   ============================================================ */
function zaListeHtml(){
  const k = ui.monthKey;
  const stand = zeTageBisHeute().map(zaTagStand);
  if(!stand.length) return `<p class="empty-note">${esc(monthLabel(k))} hat noch nicht begonnen.</p>`;

  const offen = stand.filter(x => !x.fertig);
  /* Eine einzige fette Zeile: Datum, was geplant war, was erfasst ist.
     Die Zahlen sagen von selbst, wo etwas fehlt. */
  const zahl = n => n ? anzSchichten(n) : "—";
  const zeile = st => {
    const cls = "za-row " + (st.fertig ? "is-adm" : st.geaendert.length ? "is-chg" : st.noetig ? "is-miss" : "is-leer");
    return `<div class="${cls}" data-d="${st.d}">
      <button class="za-rb za-tag" data-act="zaday" data-d="${st.d}">
        <span class="za-rd">${WD_SHORT[st.wd]} ${st.d}.</span>
        <span class="za-rp">Plan: ${zahl(st.plan.length)}</span>
        <span class="za-ri">Ist: ${zahl(st.rows.length)}</span>
      </button>
      <span class="za-mark ${st.fertig ? "is-ok" : ""}" aria-hidden="true">${st.fertig ? "✓" : "○"}</span>
    </div>`;
  };

  /* Der Sammelknopf steht oben: bei 31 Zeilen findet ihn unten niemand. */
  return `${offen.length && !zeZu() ? `<button class="btn ze-add oben primary" data-act="zaalle">${offen.length === 1
      ? "✓ Den offenen Tag" : "✓ Alle " + offen.length + " offenen Tage"
      } übernehmen, bestätigen und abschließen</button>` : ""}
    <div class="za-rows">${stand.map(zeile).join("")}</div>
    <div class="legend">
      <span><i class="lg-ok"></i>abgeschlossen</span>
      <span><i class="lg-chg"></i>Mitarbeiter hat geändert</span>
      <span><i class="lg-offen"></i>noch offen</span>
    </div>
    <p class="hint luft">Tippe einen Tag an, prüfe die Schichten und bestätige sie — dann schließt du den Tag ab.
      Erst damit wird er grün. Wie das im Einzelnen geht, steht in der Anleitung hinter dem Fragezeichen oben.</p>`;
}


/* ============================================================
   Büro: ein Tag
   ============================================================ */
/* Eine erfasste Schicht im Tag: Name, die zwei Haken, und ein Zeichen
   zum Auf- und Zuklappen. Die Zeiten stehen im Editor — in der
   zugeklappten Zeile wären sie nur Beiwerk. */
function zaRowHtml(r){
  const auf = ui.zeOpen === r.id;
  const wer = esc(personName(r.user_id));
  const cls = ["za-row is-schicht", r.emp_changed ? "is-chg" : r.adm_ok ? "is-adm" : "",
    auf ? "is-open" : ""].filter(Boolean).join(" ");
  /* Der Hinweis steht nur an der zugeklappten Zeile — aufgeklappt
     wiederholt ihn der Editor, und zweimal untereinander liest ihn
     niemand lieber. */
  const hinweis = auf ? ""
    : zeNachtrag(r)
      ? `<div class="ze-diff">${wer} hat diese Schicht nachgetragen — sie stand nicht im Dienstplan.
           Mit dem Haken nimmst du sie an.</div>`
    : r.emp_changed && zeDiffText(r)
      ? `<div class="ze-diff">${wer} hat geändert: ${zeDiffText(r)}
           <button class="btn sm" data-act="zetake" data-id="${r.id}">Übernehmen</button></div>`
    : "";
  return `<div class="${cls}" data-id="${r.id}">
      <button class="za-rb" data-act="zarow" data-id="${r.id}" ${zeZu() ? "disabled" : ""}>
        <span class="za-rm">${wer}</span>
        <span class="za-zu" aria-hidden="true">${auf ? "−" : "+"}</span>
      </button>
      ${zeHaken(r, !zeZu())}
    </div>
    ${hinweis}
    ${auf ? `<div class="ze-day is-open">${zeEditHtml()}</div>` : ""}`;
}

/* Was unter einem Tag steht, bevor man ihn abschließt */
function zaTagFuss(st){
  if(st.fertig) return "Dieser Tag ist abgeschlossen. Änderst du etwas an den Schichten, geht er wieder auf.";
  if(!st.bereit){
    const teile = [];
    if(st.ohneHaken.length) teile.push(mz(st.ohneHaken.length, "Schicht ist", "Schichten sind") + " noch nicht bestätigt");
    if(st.geaendert.length) teile.push(mz(st.geaendert.length, "Schicht trägt", "Schichten tragen")
      + " eine Änderung des Mitarbeiters");
    return teile.join(", ") + ".";
  }
  if(!st.rows.length) return "An diesem Tag ist keine Schicht erfasst"
    + (st.offen.length ? " — " + mz(st.offen.length, "Vorschlag aus dem Dienstplan ist",
        "Vorschläge aus dem Dienstplan sind") + " nicht übernommen" : "") + ".";
  return "Alle Schichten bestätigt.";
}

function zaTagHtml(d){
  const st = zaTagStand(d);
  const k = ui.monthKey;
  const neu = ui.zeOpen === "neu" && ui.zeForm && ui.zeForm.d === d;
  const zu = zeZu();

  /* Vorschläge aus dem Plan: noch keine Schicht, nur ein Angebot.
     Tippen klappt den Editor auf, Bestätigen legt sie an. */
  const vor = st.offen.map(p => {
    const auf = neu && ui.zeForm.uid === p.emp;
    return `<div class="za-row is-miss ${auf ? "is-open" : ""}">
      <button class="za-rb" data-act="zafromplan" data-d="${d}" data-emp="${p.emp}" ${zu ? "disabled" : ""}>
        <span class="za-rt"><span class="za-rm">${esc(personName(p.emp))}</span>
          <span class="za-rs">Vorschlag aus dem Plan · ${esc(p.starts)}–${esc(p.ends)}${p.lead ? " · SL" : ""}</span></span>
        <span class="za-zu" aria-hidden="true">${auf ? "−" : "+"}</span>
      </button>
      ${zu ? "" : `<button class="za-weg" data-act="zaskip" data-d="${d}" data-emp="${p.emp}"
        aria-label="Hat nicht stattgefunden" title="Hat nicht stattgefunden — Vorschlag verwerfen">✕</button>`}
    </div>${auf ? `<div class="ze-day is-open">${zeEditHtml()}</div>` : ""}`;
  }).join("");

  /* Verworfene Vorschläge stehen nicht mehr in der Liste, aber sie
     dürfen nicht spurlos sein — sonst wäre ein Fehlgriff nicht mehr
     rückgängig zu machen. */
  const weg = zaVerworfenePlan(d);

  const neuLeer = neu && !st.offen.some(p => p.emp === ui.zeForm.uid);
  const liste = st.rows.map(zaRowHtml).join("") + vor;

  return `<div class="za-phead">
      <button class="btn za-zurueck" data-act="zaback">‹ Alle Tage</button>
      <div class="za-pnav">
        <button class="btn arrow" data-act="zadnav" data-d="${d - 1}" ${d <= 1 ? "disabled" : ""}
          aria-label="Vortag">‹</button>
        <div class="za-pname">${WD_SHORT[st.wd]} ${d}. ${esc(MONTHS[parseKey(k).m])}</div>
        <button class="btn arrow" data-act="zadnav" data-d="${d + 1}"
          ${d >= daysInMonth(k) || zeYmd(d + 1) > berHeute() ? "disabled" : ""} aria-label="Nächster Tag">›</button>
      </div>
    </div>
    <div class="za-rows">${liste
      || `<p class="empty-note">An diesem Tag ist nichts eingetragen${
           weg.length ? " — die geplanten Schichten hast du verworfen" : " und nichts geplant"}.</p>`}</div>
    ${neuLeer ? `<div class="ze-day is-open">${zeEditHtml()}</div>`
      : zu ? "" : `<button class="btn ze-add" data-act="zanew" data-d="${d}">+ Schicht hinzufügen</button>`}
    ${weg.length ? `<p class="hint luft">Verworfen (hat nicht stattgefunden):
      <b>${esc(zeWenige(weg.map(p => personName(p.emp))))}</b>
      ${zu ? "" : `<button class="btn sm" data-act="zaskipback" data-d="${d}"
        style="margin-left:6px">Zurückholen</button>`}</p>` : ""}
    ${zu ? "" : `<div class="za-foot">
      <div class="grow muted">${esc(zaTagFuss(st))}</div>
      ${st.fertig
        ? `<button class="btn ghost danger" data-act="zadayopen" data-d="${d}">Tag wieder öffnen</button>`
        : `<button class="btn primary" data-act="zadayclose" data-d="${d}">✓ Tag abschließen</button>`}
    </div>`}`;
}


/* ============================================================
   Büro: Abschluss, Stunden, CSV
   ============================================================ */
/* Stunden je Mitarbeiter als Tabelle. Hier stehen Stunden, keine
   Beträge: gerechnet wird der Lohn nur, um zu wissen, ob jemand über
   die Minijob-Grenze läuft — die Zahl selbst verlässt diese Funktion
   nicht. */
function zaSumHtml(){
  const leute = zeScope();
  if(!leute.length) return `<p class="empty-note">Niemand in diesem Monat.</p>`;
  const r = zeiten().rates;
  const satz = zeZu() && r ? r : {wage:config.wage, wage_lead:config.wageSL, limit_amount:config.limit};
  let gN = 0, gS = 0;

  const zeilen = leute.map(p => {
    const s = zeSumme(p.id);
    gN += s.normal; gS += s.sl;
    const ueber = config.limitOn && p.minijob && Number(satz.limit_amount) > 0
      && (zeCenti(s.normal) / 100) * Number(satz.wage)
       + (zeCenti(s.sl) / 100) * Number(satz.wage_lead) > Number(satz.limit_amount);
    /* Wer nichts erfasst hat, bekommt Striche statt dreier Nullen. */
    const z = m => s.netto ? zeDez(m) : "—";
    return `<div class="za-tr ${s.netto ? "" : "is-leer"}" role="row">
      <span class="za-tn"><b>${esc(p.name)}</b>
        <small>${s.netto ? anzSchichten(s.tage) : "nichts erfasst"}</small>
        ${ueber ? `<span class="pill warn">über der Minijob-Grenze</span>` : ""}</span>
      <span>${z(s.normal)}</span><span>${z(s.sl)}</span><span class="za-tg">${z(s.netto)}</span>
    </div>`;
  }).join("");

  return `<div class="za-tab" role="table" aria-label="Stunden je Mitarbeiter">
    <div class="za-tr za-th" role="row">
      <span class="za-tn">Name</span><span>Normal</span>
      <span><span class="lang">Schichtleitung</span><span class="kurz">SL</span></span><span>Gesamt</span>
    </div>
    ${zeilen}
    <div class="za-tr za-tsum" role="row">
      <span class="za-tn">Summe</span><span>${zeDez(gN)}</span><span>${zeDez(gS)}</span>
      <span>${dec((zeCenti(gN) + zeCenti(gS)) / 100, 2)}</span>
    </div>
  </div>`;
}

function zaCloseHtml(){
  const k = ui.monthKey;
  const vorbei = zeMonatVorbei(k);
  const offeneT = zaOffeneTage();
  const liegen = zaLiegenGeblieben();
  const offeneHaken = zaOffeneHaken();
  const fehlen = [];
  offeneHaken.forEach(r => { const n = personName(r.user_id); if(fehlen.indexOf(n) < 0) fehlen.push(n); });
  const geschlossen = zeZu();
  /* Dasselbe Tor wie guard_time_month: der Monat ist vorbei und jeder
     Tag ist abgeschlossen. Die Haken der Mitarbeiter halten nicht auf. */
  const bereit = vorbei && !offeneT.length;
  const tageVon = liste => zeWenige(liste.map(x => (x.d || zeTagNr(x.work_date)) + "."));

  const haken = (ok, text, sub) => `<li class="${ok ? "is-done" : ""}"><i>${ok ? "✓" : "○"}</i>
    <span>${esc(text)}${sub ? `<small>${esc(sub)}</small>` : ""}</span></li>`;

  return `<div class="card panel">
      <h2>Abschluss ${esc(monthLabel(k))}</h2>
      <ul class="za-chk">
        ${haken(vorbei, "Der Monat ist vorbei", vorbei ? "" : "geht ab " + zeAbDatum(k))}
        ${haken(!offeneT.length, "Alle Tage vom Büro abgeschlossen",
          offeneT.length ? anzTage(offeneT.length) + " offen: " + tageVon(offeneT) : "")}
        ${haken(!offeneHaken.length, "Alle Schichten von den Mitarbeitern bestätigt",
          offeneHaken.length ? "es fehlen " + offeneHaken.length + " von " + zaFreigegeben()
            + " — " + zeWenige(fehlen) + " (hält den Abschluss nicht auf)" : "")}
      </ul>
      ${liegen.length ? `<p class="tiny muted" style="margin:-6px 0 14px">Dazu stehen
        <b>${liegen.reduce((n, x) => n + x.offen.length, 0)}</b> Schichten im Dienstplan, zu denen nichts
        erfasst ist (${esc(tageVon(liegen))}). Sie zählen nicht mit. Wer nicht gearbeitet hat, wird im Tag
        mit dem roten Kreuz verworfen.</p>` : ""}
      ${geschlossen
        ? `<div class="banner ok">Abgeschlossen${zeiten().closed_at ? " am " + zeDatum(zeiten().closed_at) : ""}.
             Niemand kann die Zeiten mehr ändern.</div>
           ${isAdmin() ? `<button class="btn ghost danger" data-act="zareopen">Monat wieder öffnen</button>` : ""}`
        : !isAdmin() ? `<p class="nb">${bereit ? "Von deiner Seite ist alles erledigt. " : ""}Den Monat schließt der Admin ab.</p>`
        : `<button class="btn primary" data-act="zaclose" ${bereit ? "" : "disabled"}
             style="min-height:46px">Monat abschließen</button>
           ${bereit ? "" : `<p class="nb">${esc(
               !vorbei ? "Abschließen geht ab " + zeAbDatum(k) + "."
               : "Abschließen geht, sobald jeder Tag abgeschlossen ist.")}</p>`}`}
    </div>
    <div class="card panel">
      <h2>Stunden je Mitarbeiter
        ${geschlossen ? "" : `<span class="pill wait" style="margin-left:8px">vorläufig</span>`}</h2>
      <p>Aus den <b>erfassten</b> Zeiten, nicht aus dem Plan, in Dezimalstunden. Eine Schicht zählt zu dem Tag,
         an dem sie beginnt.${geschlossen ? "" : " Solange der Monat offen ist, können sich die Stunden noch ändern."}</p>
      ${zaSumHtml()}
      <div class="za-csv">
        <button class="btn primary" data-act="zacsv" data-wie="summen">Summen (CSV)</button>
        <button class="btn" data-act="zacsv" data-wie="tage">Einzelschichten (CSV)</button>
      </div>
      <p class="nb">Beide Dateien gehen jederzeit — auch wenn noch
        Bestätigungen der Mitarbeiter fehlen. Am iPhone bietet Safari „In Dateien sichern“ an.</p>
    </div>`;
}

function adminTime(){
  const k = ui.monthKey;
  const schritt = ui.zaStep === "close" ? "close" : "tage";
  const offen = zaOffeneTage().length;

  const stufe = (id, titel, zahl, erledigt) => `<button class="za-step ${erledigt ? "is-done" : ""}"
    role="tab" aria-selected="${schritt === id}" data-act="zastep" data-step="${id}">
    <b>${titel}</b>${esc(zahl)}</button>`;

  const kopf = `<div class="za-steps" role="tablist">
    ${stufe("tage", "Tage", offen ? mz(offen, "Tag zu prüfen", "Tage zu prüfen") : "alle abgeschlossen", !offen)}
    ${stufe("close", "Abschluss", zeZu() ? "abgeschlossen" : offen ? anzTage(offen) + " offen" : "bereit", zeZu())}
  </div>`;

  const body = schritt === "close" ? zaCloseHtml()
    : ui.zaDay ? zaTagHtml(ui.zaDay) : zaListeHtml();

  return monthBar()
    + (ui.formError ? `<div class="banner bad">${esc(ui.formError)}</div>` : "")
    + (zeZu() ? `<div class="banner ok">${esc(monthLabel(k))} ist abgeschlossen. ${isAdmin() ? "Zum Ändern musst du den Monat wieder öffnen."
        : "Wieder öffnen kann ihn nur der Admin."}</div>` : "")
    + (!zeiten().on ? `<div class="banner info">Für ${esc(monthLabel(k))} ist die Zeiterfassung noch nicht
        verbindlich${isAdmin() ? " (Einstellungen über das Zahnrad: „Verbindlich ab“)" : ""}. Erfassen und Abschließen gehen trotzdem.</div>` : "")
    + kopf + body;
}


/* ============================================================
   Zeiterfassung — CSV

   Semikolon, CRLF, UTF-8 mit Signatur, Dezimalkomma: so öffnet
   deutsches Excel die Datei ohne Nachfrage. Der Monat steht als zwei
   Zahlenspalten, sonst macht Excel daraus ein Datum.
   ============================================================ */
function csvFeld(v){
  let s = v === null || v === undefined ? "" : String(v);
  if(/^[=+\-@\t\r]/.test(s)) s = "'" + s;          // keine Formel aus einem Namen
  return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
const csvZeile = a => a.map(csvFeld).join(";");

const csvLaden = (name, text) => dateiLaden(name, "﻿" + text, "text/csv;charset=utf-8");
function dateiLaden(name, text, typ){
  const blob = new Blob([text], {type:typ});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function zeCsvSummen(){
  const p = parseKey(ui.monthKey);
  /* Bewusst schmal: Name und die zwei Stundenzahlen. Mehr braucht die
     Lohnabrechnung nicht, und Beträge gehören nicht in diese Datei. */
  const kopf = ["Jahr", "Monat", "Name", "Stunden normal", "Stunden Schichtleitung"];
  const zeilen = zeScope().slice()
    .sort((a, b) => String(a.name).localeCompare(String(b.name), "de"))
    .map(x => {
      const s = zeSumme(x.id);
      return csvZeile([p.y, p.m + 1, x.name, zeDez(s.normal), zeDez(s.sl)]);
    });
  return [csvZeile(kopf)].concat(zeilen).join("\r\n") + "\r\n";
}

function zeCsvTage(){
  const p = parseKey(ui.monthKey);
  const kopf = ["Datum", "Wochentag", "Name", "Beginn", "Ende", "Ende am Folgetag", "Pause (Min)",
    "Netto (Std)", "davon Schichtleitung (Std)", "davon normal (Std)", "Vom Büro bestätigt",
    "Vom Mitarbeiter bestätigt", "Mitarbeiter hat geändert", "Beginn vorher", "Ende vorher",
    "Plan Beginn", "Plan Ende", "Anmerkung"];
  const nach = zeiten().rows.slice().sort((a, b) =>
    String(personName(a.user_id)).localeCompare(String(personName(b.user_id)), "de")
    || zeTagNr(a.work_date) - zeTagNr(b.work_date));
  const zeilen = nach.map(r => {
    const d = zeTagNr(r.work_date);
    const o = r.emp_changed ? r.emp_orig : null;
    const anm = [r.note, r.admin_note].filter(Boolean).join(" | ");
    return csvZeile([
      zePad(d) + "." + zePad(p.m + 1) + "." + p.y,
      WD_SHORT[weekdayOf(ui.monthKey, d)], personName(r.user_id),
      r.starts, r.ends, zeMin(r.ends) <= zeMin(r.starts) ? "ja" : "nein",
      r.break_min, zeDez(r.net_min), zeDez(r.lead_min), zeDez(Math.max(0, r.net_min - r.lead_min)),
      r.adm_ok ? "ja" : "nein", r.emp_ok ? "ja" : "nein", r.emp_changed ? "ja" : "nein",
      o ? (o.starts || "") : "", o ? (o.ends || "") : "",
      r.plan_starts || "", r.plan_ends || "", anm
    ]);
  });
  return [csvZeile(kopf)].concat(zeilen).join("\r\n") + "\r\n";
}


/* ============================================================
   Zeiterfassung — Schreiben, angestoßen durch Tippen
   ============================================================ */
async function zeSpeichern(){
  if(zeBusy || !ui.zeForm) return;
  const f = ui.zeForm;
  const c = zeCalc(zeYmd(f.d), f.starts, f.ends, f.brk, f.lead);
  if(c.err){ ui.formError = c.err; render(); return; }
  const buero = imBuero();
  if(buero && !f.uid){ ui.formError = "Bitte wähle, wer die Schicht gearbeitet hat."; render(); return; }

  const nutz = {starts:f.starts, ends:f.ends, break_min:c.pause, lead_min:c.sl};
  /* Wer die Schicht im Editor bestätigt, bestätigt sie auch als Schicht:
     ein Tipp, nicht zwei. */
  if(buero){ nutz.admin_note = f.note; nutz.adm_ok = true; } else nutz.note = f.note;

  zeBusy = true;
  const res = f.id
    ? await zeRun(sb.from("time_entries")
        .update(buero ? Object.assign({user_id:f.uid}, nutz) : nutz).eq("id", f.id).select(ZE_SPALTEN))
    : await zeRun(sb.from("time_entries")
        .insert(Object.assign({user_id:f.uid, work_date:zeYmd(f.d)}, nutz)).select(ZE_SPALTEN));
  zeBusy = false;
  if(!res.ok){ ui.formError = "Nicht gespeichert: " + res.msg; render(); return; }
  if(res.data && res.data[0]) zeMerke(res.data[0]);
  const t = zeiten();
  if(t.skips[f.d]) delete t.skips[f.d][f.uid];
  zeEditorZu(); ui.formError = "";
  render();
}

/* Den Haken des Büros an einer Schicht umlegen. Nicht bestätigt oder
   vom Mitarbeiter geändert -> bestätigen; bestätigt -> zurücknehmen.
   Zurücknehmen geht nur, solange der Mitarbeiter nicht abgehakt hat —
   die Oberfläche sperrt den Knopf dann, die Datenbank auch. */
async function zaHaken(id){
  if(zeBusy) return;
  const r = zeZeile(id);
  if(!r) return;
  const ziel = !(r.adm_ok && !r.emp_changed);
  zeBusy = true;
  const res = await zeRun(sb.from("time_entries").update({adm_ok:ziel}).eq("id", id).select(ZE_SPALTEN));
  zeBusy = false;
  if(!res.ok){ ui.formError = "Nicht gespeichert: " + res.msg; render(); return; }
  if(res.data && res.data[0]) zeMerke(res.data[0]);
  render();
}

/* Alles auf einmal: die liegen gebliebenen Vorschläge aus dem Plan
   übernehmen und jede offene Schicht bestätigen. Für einen Monat, in
   dem der Plan gestimmt hat, ist das der Normalfall — Schicht für
   Schicht tippen will niemand. */
async function zaAlleSchichten(){
  if(zeBusy) return;
  const k = ui.monthKey, bisHeute = zeTageBisHeute();
  const neu = [], weg = [];
  bisHeute.forEach(d => zaOffenePlan(d).forEach(p => {
    const z = zeAusPlan(d, p);
    if(z) neu.push(Object.assign(z, {adm_ok:true}));
    else weg.push(d + ". " + personName(p.emp));
  }));
  zeBusy = true;
  if(neu.length){
    const res = await zeRun(sb.from("time_entries").insert(neu).select(ZE_SPALTEN));
    if(!res.ok){ zeBusy = false; ui.formError = "Vorschläge nicht übernommen: " + res.msg; render(); return; }
  }
  /* Zwei Durchgänge statt einer Oder-Bedingung: noch nicht bestätigt,
     und erneut zu bestätigen nach einer Änderung des Mitarbeiters. */
  for(const filter of [["adm_ok", false], ["emp_changed", true]]){
    const res = await zeRun(sb.from("time_entries").update({adm_ok:true})
      .eq("ym", k).eq(filter[0], filter[1]).select("id"));
    if(!res.ok && res.data === null){ zeBusy = false; ui.formError = "Nicht bestätigt: " + res.msg; render(); return; }
  }
  /* Erst wenn alle Haken sitzen, lassen sich die Tage abschließen —
     die Datenbank lehnt es sonst ab. */
  const tage = bisHeute.filter(d => !zeTagZu(d)).map(d => ({work_date:zeYmd(d), ym:k, closed:true}));
  if(tage.length){
    const res = await zeRun(sb.from("time_days").upsert(tage, {onConflict:"work_date"})
      .select("work_date,closed"));
    if(!res.ok){ zeBusy = false; ui.formError = "Tage nicht abgeschlossen: " + res.msg; render(); return; }
  }
  zeBusy = false;
  ui.formError = weg.length ? "Nicht übernommen (unmögliche Zeiten im Dienstplan): " + zeWenige(weg) : "";
  await reload();
}


/* Einen Tag abschließen. Der Riegel in der Datenbank prüft noch einmal
   mit, ob wirklich alle Schichten dieses Tages bestätigt sind. */
async function zaSchliesseTag(d){
  if(zeBusy) return;
  zeBusy = true;
  const res = await zeRun(sb.from("time_days")
    .upsert({work_date:zeYmd(d), ym:ui.monthKey, closed:true}, {onConflict:"work_date"})
    .select("work_date,closed,closed_at"));
  zeBusy = false;
  if(!res.ok){ ui.formError = "Tag nicht abgeschlossen: " + res.msg; render(); return; }
  zeiten().days[d] = (res.data && res.data[0] && res.data[0].closed_at) || true;
  zeEditorZu(); ui.formError = "";
  render();
}

/* ============================================================
   Zeiterfassung — Klicks

   Alle Aktionen mit den Präfixen ze… und za…. Einer der Bereiche,
   auf die handleClick() verteilt.
   ============================================================ */
async function zeClick(act, el){
  if(act.slice(0, 2) !== "ze" && act.slice(0, 2) !== "za") return false;
  const k = ui.monthKey;
  const id = el.dataset.id;
  const tagN = Number(el.dataset.d);
  /* Eine Meldung gehört zur letzten Handlung: beim nächsten Tipp ist sie weg */
  ui.formError = ""; ui.zeFehler = "";

  switch(act){

    /* ---- gemeinsamer Editor ---- */
    case "zeday":
    case "zarow": {
      if(ui.zeOpen === id){ zeEditorZu(); }
      else zeFormAuf(id);
      render();
      if(ui.zeOpen){
        const box = document.querySelector(".ze-edit");
        if(box && box.scrollIntoView) box.scrollIntoView({block:"nearest"});
      }
      return true;
    }
    case "zezu": zeEditorZu(); render(); return true;
    case "zanew": zeFormAuf(null, tagN, null); render(); return true;
    /* Mitarbeiter: eine vergessene Schicht nachtragen */
    case "zeneu": {
      if(ui.zeOpen === "neu"){ zeEditorZu(); render(); return true; }
      const frei = zeFreieTage();
      if(!frei.length){
        sag("Für jeden Tag dieses Monats steht schon eine Schicht von dir. Mehr als eine pro Tag "
          + "geht nicht — stimmt eine Zeit nicht, ändere die Schicht direkt.");
        return true;
      }
      zeFormAuf(null, frei[frei.length - 1], null);
      render();
      const box = document.querySelector(".ze-edit");
      if(box && box.scrollIntoView) box.scrollIntoView({block:"nearest"});
      return true;
    }
    case "zafromplan": {
      /* Derselbe Tipp klappt wieder zu — sonst käme man aus dem Editor
         eines Vorschlags nur über einen Umweg heraus. */
      if(ui.zeOpen === "neu" && ui.zeForm && ui.zeForm.d === tagN
         && ui.zeForm.uid === el.dataset.emp && !ui.zeForm.id){
        zeEditorZu(); render(); return true;
      }
      const p = zaPlan(tagN).find(x => x.emp === el.dataset.emp);
      if(p) zeFormAuf(null, tagN, p);
      render();
      return true;
    }

    case "zespin": {
      if(!ui.zeForm) return true;
      const f = el.dataset.feld, dd = Number(el.dataset.d);
      const c = zeCalc(zeYmd(ui.zeForm.d), ui.zeForm.starts, ui.zeForm.ends, ui.zeForm.brk, ui.zeForm.lead);
      if(f === "brk"){
        ui.zeForm.brk = Math.max(c.req, Math.min(600, (Number(ui.zeForm.brk) || 0) + dd));
        ui.zeForm.brkHand = true;                 // von Hand gesetzt: nicht mehr nachführen
      }
      else ui.zeForm.lead = Math.max(0, Math.min(Math.max(0, c.net), (Number(ui.zeForm.lead) || 0) + dd));
      zePatchEdit();
      return true;
    }
    case "zeauto": {
      const f = ui.zeForm;
      if(!f) return true;
      const c = zeCalc(zeYmd(f.d), f.starts, f.ends, 0, 0);
      if(!zeAutoGeht(f, c)) return true;
      const pause = zeAutoPause(c.gross);
      f.brk = pause;
      f.brkHand = true;
      f.ends = zeUhrPlus(f.ends, pause);
      f.autoFuer = zeAutoStand(f);
      zePatchEdit();
      return true;
    }
    case "zeall": {
      if(!ui.zeForm) return true;
      const c = zeCalc(zeYmd(ui.zeForm.d), ui.zeForm.starts, ui.zeForm.ends, ui.zeForm.brk, 0);
      ui.zeForm.lead = Math.max(0, c.net);
      zePatchEdit();
      return true;
    }
    case "zesave": await zeSpeichern(); return true;

    case "zedel": {
      const r = zeZeile(id);
      if(!r) return true;
      ask(imBuero()
        ? "Die Schicht von " + personName(r.user_id) + " am " + zeTagNr(r.work_date)
          + ". wirklich löschen? Steht sie im Dienstplan, schlägt die App sie danach wieder vor."
        : "Deine nachgetragene Schicht am " + zeTagNr(r.work_date)
          + ". wieder wegnehmen? Das Büro sieht sie dann nicht mehr.",
        imBuero() ? "Löschen" : "Wegnehmen", async () => {
          const res = await zeRun(sb.from("time_entries").delete().eq("id", r.id).select("id"));
          if(!res.ok){ ui.formError = "Nicht gelöscht: " + res.msg; render(); return; }
          zeVergiss(r.id);
          zeEditorZu();
          render();
        });
      return true;
    }

    /* ---- Büro: Änderung des Mitarbeiters annehmen, Bestätigung zurücknehmen ---- */
    case "zetake": {
      const res = await zeRun(sb.from("time_entries").update({emp_changed:false})
        .eq("id", id).select(ZE_SPALTEN));
      if(!res.ok){ ui.formError = "Nicht übernommen: " + res.msg; render(); return true; }
      if(res.data && res.data[0]) zeMerke(res.data[0]);
      render();
      return true;
    }
    case "zeback": {
      const r = zeZeile(id);
      if(!r) return true;
      ask("Die Bestätigung von " + personName(r.user_id) + " für den " + zeTagNr(r.work_date)
        + ". zurücknehmen? Du kannst die Zeit danach ändern, " + personName(r.user_id)
        + " muss sie erneut bestätigen.", "Zurücknehmen", async () => {
          const res = await zeRun(sb.from("time_entries").update({emp_ok:false})
            .eq("id", r.id).select(ZE_SPALTEN));
          if(!res.ok){ ui.formError = "Nicht zurückgenommen: " + res.msg; render(); return; }
          if(res.data && res.data[0]) zeMerke(res.data[0]);
          zeFormAuf(r.id);
          render();
        });
      return true;
    }

    /* ---- Büro: Tage ---- */
    case "zastep":
      ui.zaStep = el.dataset.step; ui.zaDay = null;
      zeEditorZu(); render(); return true;
    case "zaday":
      ui.zaDay = tagN; ui.zaStep = "tage";
      zeEditorZu(); render(); window.scrollTo(0, 0); return true;
    case "zaback":
      ui.zaDay = null; zeEditorZu(); render(); return true;
    case "zadnav":
      ui.zaDay = Math.max(1, Math.min(daysInMonth(k), tagN));
      zeEditorZu(); render(); window.scrollTo(0, 0); return true;
    case "zaok": await zaHaken(id); return true;

    /* ---- Vorschlag verwerfen und zurückholen ---- */
    case "zaskip": {
      const wer = el.dataset.emp;
      const res = await zeRun(sb.from("time_skips")
        .upsert({work_date:zeYmd(tagN), ym:k, user_id:wer}, {onConflict:"work_date,user_id"})
        .select("work_date,user_id"));
      if(!res.ok){ ui.formError = "Nicht verworfen: " + res.msg; render(); return true; }
      const t = zeiten();
      (t.skips[tagN] = t.skips[tagN] || {})[wer] = true;
      zeEditorZu();
      render();
      return true;
    }
    /* ---- Tag abschließen und wieder öffnen ---- */
    case "zadayclose": {
      const st = zaTagStand(tagN);
      if(!st.bereit){
        sag("Dieser Tag lässt sich noch nicht abschließen: " + zaTagFuss(st) + " Setz dort erst den Haken.");
        return true;
      }
      if(!st.rows.length){
        ask(zaTagFuss(st) + " Tag ohne Schichten abschließen?", "Abschließen", () => zaSchliesseTag(tagN));
        return true;
      }
      await zaSchliesseTag(tagN);
      return true;
    }
    case "zadayopen": {
      const res = await zeRun(sb.from("time_days")
        .upsert({work_date:zeYmd(tagN), ym:k, closed:false}, {onConflict:"work_date"})
        .select("work_date,closed"));
      if(!res.ok){ ui.formError = "Nicht geöffnet: " + res.msg; render(); return true; }
      delete zeiten().days[tagN];
      render();
      return true;
    }

    case "zaskipback": {
      const res = await zeRun(sb.from("time_skips").delete()
        .eq("work_date", zeYmd(tagN)).select("work_date"));
      if(!res.ok){ ui.formError = "Nicht zurückgeholt: " + res.msg; render(); return true; }
      delete zeiten().skips[tagN];
      render();
      return true;
    }
    case "zaalle": {
      const vor = zeTageBisHeute().reduce((n, d) => n + zaOffenePlan(d).length, 0);
      ask("Das übernimmt " + anzSchichten(vor) + " aus dem Dienstplan, bestätigt "
        + "alle offenen Schichten und schließt " + anzTage(zaOffeneTage().length)
        + " ab — auch die ohne Schichten. Danach sehen die Mitarbeiter ihre Schichten und können sie "
        + "abhaken. Einzelne Tage kannst du jederzeit wieder aufmachen.",
        "Alles abschließen", zaAlleSchichten);
      return true;
    }

    /* ---- Mitarbeiter: Monat bestätigen ---- */
    case "zemonat": {
      const s = zeSumme(me.id);
      const mein = zeVon(me.id);
      const offen = mein.filter(r => r.adm_ok && !r.emp_ok);
      const wartet = mein.filter(zeNachtrag);
      ask("Du bestätigst " + anzSchichten(offen.length)
        + " für " + monthLabel(k) + ": zusammen " + zeHM(s.netto) + " Std, davon " + zeHM(s.sl)
        + " Schichtleitung. Danach kannst du nichts mehr ändern — nur das Büro kann die Bestätigung "
        + "wieder aufheben."
        + (wartet.length ? " " + wartet.length + (wartet.length === 1
            ? " nachgetragene Schicht hat das Büro noch nicht angesehen; sie bleibt offen und du "
              + "bestätigst sie später."
            : " nachgetragene Schichten hat das Büro noch nicht angesehen; sie bleiben offen und du "
              + "bestätigst sie später.") : ""),
        "Monat bestätigen", async () => {
          const res = await zeRun(sb.from("time_entries").update({emp_ok:true})
            .eq("ym", k).eq("user_id", me.id).eq("adm_ok", true).eq("emp_ok", false).select(ZE_SPALTEN));
          if(!res.ok){ ui.formError = "Nicht bestätigt: " + res.msg; render(); return; }
          (res.data || []).forEach(zeMerke);
          zeEditorZu();
          render();
        });
      return true;
    }

    /* ---- Büro: Monat abschließen, wieder öffnen, CSV ---- */
    case "zaclose": {
      const offeneHaken = zaOffeneHaken();
      const liegen = zaLiegenGeblieben().reduce((n, x) => n + x.offen.length, 0);
      ask(monthLabel(k) + " abschließen? Danach kann niemand mehr Zeiten ändern — auch du nicht, bis du "
        + "den Monat wieder öffnest. Die Lohnsätze werden dabei festgeschrieben."
        + (offeneHaken.length ? " Es fehlen noch " + offeneHaken.length + " Bestätigungen von Mitarbeitern; "
            + "die Stunden stehen trotzdem fest und der Punkt bleibt sichtbar offen." : "")
        + (liegen ? " Außerdem sind " + liegen + " geplante Schichten nicht erfasst — die zählen nicht mit." : ""),
        "Abschließen", async () => {
          const res = await zeRun(sb.from("time_months")
            .upsert({ym:k, closed:true}, {onConflict:"ym"}).select("ym,closed"));
          if(!res.ok){ ui.formError = "Nicht abgeschlossen: " + res.msg; render(); return; }
          await reload();
        });
      return true;
    }
    case "zareopen":
      ask(monthLabel(k) + " wieder öffnen? Eine schon an die Steuerberatung gegebene CSV-Datei passt "
        + "danach vielleicht nicht mehr zu den Zeiten.", "Wieder öffnen", async () => {
          const res = await zeRun(sb.from("time_months").update({closed:false}).eq("ym", k).select("ym,closed"));
          if(!res.ok){ ui.formError = "Nicht geöffnet: " + res.msg; render(); return; }
          await reload();
        });
      return true;
    case "zacsv": {
      /* ohne await, sonst zählt der Browser den Download nicht mehr als Benutzeraktion */
      const name = "Rennbahn_Zeiten_" + k + (el.dataset.wie === "tage" ? "_Einzelschichten" : "_Summen") + ".csv";
      csvLaden(name, el.dataset.wie === "tage" ? zeCsvTage() : zeCsvSummen());
      return true;
    }

    /* ---- Sprung aus der Planung in den Abschluss ---- */
    /* ---- Einstellung: ab welchem Monat die Zeiterfassung Pflicht ist ---- */
    case "zasavefirst": {
      /* Wurde nichts angefasst, gilt, was die beiden Auswahlfelder zeigen */
      const m = document.getElementById("w-tfm"), j = document.getElementById("w-tfj");
      const v = m && j ? j.value + "-" + m.value : String(config.timeFirstYm || "");
      ui.formInfo = "";
      if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(v)){
        ui.zeFehler = "Bitte Monat und Jahr wählen.";
        render(); return true;
      }
      config.timeFirstYm = v;
      const okay = await write(aendere("settings", {time_first_ym:v}).eq("id", 1));
      if(okay){ ui.formInfo = "Gespeichert."; await reload(); }
      else render();
      return true;
    }
  }
  return false;
}

/* Zusatz für die Dialoge „Zuteilungen leeren“ und „Monat zurücksetzen“:
   erfasste Zeiten überleben beides (sie hängen nicht am Plan), aber das
   Büro soll es vorher wissen. */
function zeHinweisPlan(){
  const t = zeiten();
  const n = t.rows.length;
  if(!n) return "";
  let s = " Für diesen Monat sind schon " + anzSchichten(n)
    + " in der Zeiterfassung erfasst. Die bleiben erhalten; die Vorschläge aus dem Plan sind danach aber weg.";
  if(t.closed) s += " Der Monat ist in der Zeiterfassung abgeschlossen — eine schon ausgelieferte CSV "
    + "passt danach nicht mehr zum Plan.";
  return s;
}

/* Beim Wechsel von Reiter oder Monat alles Halboffene zumachen */
function zeSchliessen(){
  zeEditorZu(); ui.zaDay = null;
}

/* Eingaben im Editor: Zustand merken und nur den Rechenkasten nachführen */
function zeInput(t){
  const feld = t.dataset.ze;
  if(!ui.zeForm) return true;
  if(feld === "brk" || feld === "lead"){
    ui.zeForm[feld] = zeParseHM(t.value);
    if(feld === "brk") ui.zeForm.brkHand = true;
  }
  else if(feld === "uid"){ ui.zeForm.uid = t.value; render(); return true; }
  else if(feld === "tag"){ ui.zeForm.d = Number(t.value); render(); return true; }
  else ui.zeForm[feld] = t.value;
  zePatchEdit();
  return true;
}
/* ============================================================
   Anleitung

   Hinter dem Fragezeichen im Kopf. Zwei Fassungen: eine für
   Mitarbeiter, eine für das Büro — das Büro kann beide lesen, damit
   es weiß, was die Mitarbeiter sehen.

   Die Abbildungen sind keine Fotos, sondern die echten Bausteine der
   App mit Beispieldaten, stillgelegt (inert). So sehen sie in jedem
   Erscheinungsbild und auf jedem Gerät genau so aus wie die App
   selbst, und sie veralten nicht, wenn sich eine Farbe ändert.
   ============================================================ */
const hNr = n => `<span class="h-nr">${n}</span>`;
/* Eine Abbildung mit Bildunterschrift */
const hFig = (bild, text) => `<figure class="h-fig">
  <div class="h-bild" inert aria-hidden="true">${bild}</div>
  <figcaption>${text}</figcaption></figure>`;
const hTipp = text => `<p class="h-tipp">${text}</p>`;
/* Ein Abschnitt mit Sprungziel */
const hTeil = (id, titel, inhalt) => `<section id="${id}"><h2>${titel}</h2>${inhalt}</section>`;
/* Inhaltsverzeichnis als Reihe von Sprungmarken */
const hInhalt = punkte => `<nav class="h-inhalt" aria-label="Inhalt">${punkte.map(p =>
  `<button class="chip" data-act="helpgo" data-ziel="${p[0]}">${p[1]}</button>`).join("")}</nav>`;

/* ---- Bausteine für die Abbildungen ---- */
const hHaken = (buero, ich, nr) => `<span class="ze-ok2">
  <span class="ze-h ${buero ? "is-on" : ""}">✓</span><span class="ze-h ${ich ? "is-on" : ""}">✓</span></span>${nr || ""}`;
const hSchicht = (tag, zeit, unten, buero, ich, cls, nr) => `<div class="ze-day ${cls || ""}">
  <div class="ze-row"><div class="ze-head">
    <span class="ze-dt">${tag}</span>
    <span class="ze-tx"><span class="ze-times">${zeit}</span><span class="ze-sub">${unten}</span></span>
  </div>${hHaken(buero, ich, nr)}</div></div>`;
const hKopf = (reiter, aktiv) => `<div class="h-kopf">
  <div class="top-in">
    <div class="who grow">Portal – Bar Rennbahn</div>
    <div class="top-ic">
      <span class="btn ghost ic-btn">${IC_HILFE}</span>${hNr(2)}
      <span class="btn ghost ic-btn">${IC_NEU}</span>${hNr(3)}
      <span class="btn ghost ic-btn">${IC_FARBE}</span>${hNr(4)}
      <span class="btn ghost ic-btn">${IC_ZAHNRAD}</span>${hNr(5)}
      <span class="btn ghost ic-btn">${IC_RAUS}</span>${hNr(6)}
    </div>
  </div>
  <div class="tabs passt">${hNr(1)}${reiter.map(t =>
    `<span class="tab" aria-selected="${t === aktiv}">${t}</span>`).join("")}</div>
</div>`;
const hLeiste = (text, knopf) => `<div class="h-leiste">
  <div class="grow small muted">${text}</div><span class="btn primary">${knopf}</span></div>`;

/* ============================================================
   Anleitung für Mitarbeiter
   ============================================================ */
function hilfeMitarbeiter(){
  return `
  <p class="h-vor">Mit dieser App sagst du dem Büro, an welchen Tagen du <b>nicht</b> arbeiten kannst, siehst deinen
    Dienstplan und bestätigst am Monatsende deine Arbeitszeiten. Mehr musst du nicht tun.</p>
  ${hInhalt([["hm-ueber", "Überblick"], ["hm-verf", "Verfügbarkeit"], ["hm-plan", "Dienstplan"],
    ["hm-zeit", "Zeiten bestätigen"], ["hm-res", "Abendplan"], ["hm-konto", "Konto und Handy"], ["hm-fragen", "Häufige Fragen"]])}

  ${hTeil("hm-ueber", "Überblick", `
    ${hFig(hKopf(["Verfügbarkeit", "Dienstplan", "Zeiterfassung", "Abendplan"], "Verfügbarkeit"),
      `${hNr(1)} Die Bereiche der App. ${hNr(2)} Diese Anleitung. ${hNr(3)} Neu laden — holt den
       aktuellen Stand, wenn das Büro gerade etwas geändert hat. ${hNr(4)} Helles oder dunkles Erscheinungsbild.
       ${hNr(5)} Einstellungen: Name, Passwort, Nutzungsvereinbarung. ${hNr(6)} Abmelden.`)}
    <ol>
      <li><b>Verfügbarkeit:</b> Vor jedem Monat trägst du ein, wann du nicht kannst.</li>
      <li><b>Dienstplan:</b> Sobald das Büro den Plan freigibt, siehst du deine Schichten.</li>
      <li><b>Zeiterfassung:</b> Nach deinen Schichten trägt das Büro die Zeiten ein — du prüfst und bestätigst sie.</li>
    </ol>`)}

  ${hTeil("hm-verf", "1 · Verfügbarkeit eintragen", `
    <ol>
      <li>Wähle oben mit den Pfeilen den Monat.</li>
      <li>Tippe jeden Tag an, an dem du <b>nicht</b> arbeiten kannst. Er wird rot. Noch einmal tippen nimmt es zurück.</li>
      <li>Tippe unten auf <b>Bestätigen</b> — auch dann, wenn du an allen Tagen kannst. Erst damit weiß das Büro,
        dass du fertig bist.</li>
    </ol>
    ${hFig(`<div class="days">
        <div class="drow"><span class="dt">Mo <em>2.</em></span><span class="wer frei">alle können</span><span class="kreuz">×</span></div>
        <div class="drow off"><span class="dt">Di <em>3.</em></span><span class="wer">Anna K.</span><span class="kreuz">×</span>${hNr(1)}</div>
        <div class="drow"><span class="dt">Mi <em>4.</em></span><span class="wer">Ben T., Clara W.</span><span class="kreuz">×</span>${hNr(2)}</div>
        <div class="drow zu"><span class="dt">So <em>8.</em></span><span class="wer">Ruhetag</span>${hNr(3)}</div>
      </div>
      ${hLeiste("1 Tag markiert", "Bestätigen")}`,
      `${hNr(1)} Rot: an diesem Tag kannst du nicht. ${hNr(2)} In der Mitte steht, wer schon abgesagt hat — so
       siehst du, wo es eng wird. ${hNr(3)} Ruhetage sind grau, da gibt es nichts einzutragen.`)}
    <p>Solange der Dienstplan nicht freigegeben ist, kannst du deine Angaben jederzeit ändern — danach noch einmal
      auf <b>Änderung bestätigen</b> tippen. Ist der Plan freigegeben, läuft jede Änderung über das Büro.</p>`)}

  ${hTeil("hm-plan", "2 · Dienstplan ansehen", `
    <p>Der Bereich <b>Dienstplan</b> erscheint, sobald das Büro den Monat freigegeben hat. Tage, an denen du
      eingeteilt bist, sind farbig hinterlegt.</p>
    ${hFig(`<div class="banner ok">Deine Schichten: <b>7</b> · rund <b>54,5</b> Stunden</div>
      <div class="plan-filter"><span class="chip sel">Alle Schichten</span><span class="chip">Nur meine</span>${hNr(1)}</div>
      <div class="plan-day mine"><div class="hd">Freitag, 6. November</div>
        <div class="sh me"><span class="zt">16:30–01:00</span><span class="lb">Frühschicht</span><span class="wn">Ole P. (SL)</span></div>
        <div class="sh"><span class="zt">19:00–04:00</span><span class="lb">Spätschicht 1</span><span class="wn">Jan F.</span></div>
      </div>
      <div class="plan-day"><div class="hd">Samstag, 7. November</div>
        <div class="sh"><span class="zt">16:30–01:00</span><span class="lb">Frühschicht</span><span class="wn">Tom E.</span></div>
        <div class="sh"><span class="zt">19:00–04:00</span><span class="lb">Spätschicht 1</span><span class="wn offen">offen</span></div>
      </div>`,
      `${hNr(1)} Mit <b>Nur meine</b> blendest du alles aus, was dich nicht betrifft. <b>(SL)</b> hinter einem
       Namen heißt Schichtleitung.`)}`)}

  ${hTeil("hm-zeit", "3 · Zeiten prüfen und bestätigen", `
    <p>Nach deiner Schicht trägt das Büro ein, wann du gearbeitet hast. Im Bereich <b>Zeiterfassung</b> siehst du
      jede Schicht mit zwei Haken:</p>
    ${hFig(`<div class="ze-days">
        ${hSchicht("Fr <em>6.</em>", "16:30–01:00 <small>+1</small>", "8:00 Std · Pause 0:30 · SL 8:00", true, true, "is-adm", hNr(1))}
        ${hSchicht("Mo <em>9.</em>", "18:00–22:00", "4:00 Std", true, false, "", hNr(2))}
        ${hSchicht("Sa <em>14.</em>", "19:00–04:30 <small>+1</small>", "8:45 Std · Pause 0:45", false, false, "is-chg", hNr(3))}
      </div>`,
      `Der <b>linke</b> Haken ist der des Büros, der <b>rechte</b> deiner. ${hNr(1)} Beide gesetzt: erledigt.
       ${hNr(2)} Das Büro hat bestätigt, dein Haken fehlt noch. ${hNr(3)} Gelb: du hast etwas geändert oder
       nachgetragen, das Büro schaut es sich noch an. <b>+1</b> heißt, die Schicht endet am Folgetag.`)}

    <h3>Eine Zeit stimmt nicht</h3>
    <ol>
      <li>Tippe die Schicht an. Sie klappt auf.</li>
      <li>Stell Beginn, Ende oder Pause richtig und tippe auf <b>✓ Änderung speichern</b>.</li>
      <li>Die Schicht ist jetzt gelb. Das Büro sieht deine Änderung und bestätigt sie.</li>
    </ol>
    ${hFig(`<div class="ze-day is-open"><div class="ze-edit">
        <div class="ze-two">
          <div><span class="lbl">Beginn</span><span class="field ze-t h-feld">19:00</span></div>
          <div><span class="lbl">Ende</span><span class="field ze-t h-feld">04:30</span></div>
        </div>
        <div class="ze-line"><span class="lbl">Pause</span>
          <div class="ze-spin"><span class="ze-spinb h-feld">–</span><span class="ze-spinv h-feld">0:45</span><span class="ze-spinb h-feld">+</span></div>
          <span class="ze-kurz h-feld">Auto</span></div>
        <div class="ze-calc"><b>8:45 Std</b> netto<i>brutto 9:30 · Pause 0:45</i></div>
        <div class="ze-btns"><span class="btn primary">✓ Änderung speichern</span><span class="btn ze-x">✕</span></div>
      </div></div>`,
      `Die Pause rechnet die App nach dem Arbeitszeitgesetz mit: über 6 Stunden mindestens 30 Minuten, über
       9 Stunden mindestens 45. Länger eintragen geht, kürzer nicht. Unten steht sofort, was dabei herauskommt.`)}

    <h3>Eine Schicht fehlt</h3>
    <p>Hast du gearbeitet und die Schicht steht nicht in der Liste? Tippe unter der Liste auf
      <b>+ Fehlende Schicht nachtragen</b>, wähle den Tag, trag Beginn und Ende ein und tippe auf
      <b>✓ Nachtragen</b>. Das Büro bekommt sie als offenen Punkt und bestätigt sie. Bis dahin kannst du sie noch
      ändern oder mit dem roten ✕ wieder wegnehmen.</p>

    <h3>Den Monat bestätigen</h3>
    <p>Ist der Monat vorbei, erscheint unten der Knopf <b>✓ Monat bestätigen</b>. Damit setzt du deinen Haken an
      alle Schichten auf einmal.</p>
    ${hFig(hLeiste("34:30 Std · davon SL 16:00", "✓ Monat bestätigen"),
      `Der Knopf erscheint ab dem 1. des Folgemonats. Die App zeigt dir vorher noch einmal die Summe.`)}
    ${hTipp(`<b>Schau vorher genau hin.</b> Nach dem Bestätigen kannst du nichts mehr ändern. Ist doch etwas falsch,
      sag dem Büro Bescheid — es kann deine Bestätigung wieder aufheben.`)}`)}

  ${hTeil("hm-res", "Abendplan", `
    <p>Hier siehst du für jeden Abend, wer reserviert hat: Name, Uhrzeit, Personenzahl und Tisch, an Quiz-Abenden die
      Teams. Oben wählst du den Abend. Ändern kannst du hier nichts. Sagt dir ein Gast ab oder will jemand
      reservieren, gib es an die Betriebsleitung weiter.</p>`)}

  ${hTeil("hm-konto", "Konto und Handy", `
    <p>Hinter dem <b>Zahnrad</b> oben rechts änderst du deinen Namen und dein Passwort. Hast du das Passwort vergessen, tippe auf der
      Anmeldeseite auf <b>Passwort vergessen</b> — du bekommst einen Link per E-Mail.</p>
    <p>Dort steht auch die <b>Nutzungsvereinbarung</b>, der du beim ersten Öffnen zugestimmt hast — zum Nachlesen
      und als PDF.</p>
    <p><b>Abmelden</b> gilt nur für das Gerät, an dem du gerade bist. Auf deinen anderen Geräten bleibst du
      angemeldet.</p>
    <h3>Die App auf den Startbildschirm legen</h3>
    <ul>
      <li><b>iPhone (Safari):</b> unten auf das Teilen-Symbol, dann <b>Zum Home-Bildschirm</b>.</li>
      <li><b>Android (Chrome):</b> oben rechts auf die drei Punkte, dann <b>Zum Startbildschirm hinzufügen</b>.</li>
    </ul>
    <p>Danach öffnest du das Portal wie jede andere App.</p>`)}

  ${hTeil("hm-fragen", "Häufige Fragen", `
    <h3>Ich sehe keinen Dienstplan.</h3>
    <p>Das Büro hat den Monat noch nicht freigegeben. Der Bereich erscheint von selbst, sobald es so weit ist.</p>
    <h3>Ich kann meine Verfügbarkeit nicht mehr ändern.</h3>
    <p>Der Plan für diesen Monat ist freigegeben. Sag dem Büro Bescheid, wenn sich bei dir etwas geändert hat.</p>
    <h3>In der Zeiterfassung steht nichts, obwohl ich gearbeitet habe.</h3>
    <p>Das Büro hat deine Schichten noch nicht eingetragen oder noch nicht bestätigt. Fehlt eine Schicht auch
      später noch, trag sie selbst nach.</p>
    <h3>Ich habe den Monat bestätigt, aber eine Zeit war falsch.</h3>
    <p>Melde dich beim Büro. Es nimmt deine Bestätigung für diese Schicht zurück, dann kannst du sie korrigieren
      und neu bestätigen.</p>
    <h3>Da steht „Nicht gespeichert“ oder „Keine Verbindung“.</h3>
    <p>Du hast gerade kein Internet, oder es ist zu schwach. Was du zuletzt getippt hast, ist dann nicht
      gespeichert. Sobald du wieder Empfang hast, tippe oben auf das Neu-laden-Symbol und sieh nach, was fehlt.</p>
    <h3>Die App zeigt etwas Altes an.</h3>
    <p>Tippe oben auf das Neu-laden-Symbol. Die App holt dann den aktuellen Stand und, falls es eine neue Fassung
      gibt, auch die.</p>`)}`;
}

/* ============================================================
   Anleitung für das Büro
   ============================================================ */
function hilfeBuero(){
  const zeileTag = (tag, plan, ist, cls, zeichen, nr) => `<div class="za-row ${cls}">
    <div class="za-rb za-tag"><span class="za-rd">${tag}</span><span class="za-rp">Plan: ${plan}</span>
      <span class="za-ri">Ist: ${ist}</span></div>${nr || ""}
    <span class="za-mark ${zeichen === "✓" ? "is-ok" : ""}">${zeichen}</span></div>`;

  /* Jeder sieht nur die Kapitel, die zu seinen Rollen gehören */
  const P = darfPlanen(), Z = darfZeiten(), R = darfReserv(), Q = darfQuiz();
  let nr = 0;

  return `
  ${P || Z ? `<p class="h-vor">Vom leeren Monat bis zur Lohnabrechnung ist der Ablauf jeden Monat derselbe.${P && Z ? "" :
    ` Du machst ${P ? "den Dienstplan" : "die Zeiterfassung"}, deshalb stehen hier nur die Kapitel dazu.`}</p>`
    : `<p class="h-vor">Hier steht, wie du Anfragen beantwortest und die Tische verteilst.</p>`}
  ${hatMein() ? `<p>Du arbeitest auch selbst mit. Mit dem kleinen Schalter oben rechts wechselst du den Bereich:</p>
  <ul class="h-schalter">
    <li>${IC_PERSON}<span><b>Mein Bereich:</b> deine eigenen Verfügbarkeiten, Schichten und Zeiten.</span></li>
    <li>${IC_BUERO}<span><b>Verwaltung:</b> alles, was du für das Team machst.</span></li>
  </ul>` : ""}
  ${!P && !Z ? "" : `<ol class="h-kette">
    <li><b>Verfügbarkeit</b>Die Mitarbeiter tragen ein, wann sie nicht können.</li>
    <li><b>Planen</b>Die Schichten werden verteilt — von Hand oder per Vorschlag.</li>
    <li><b>Freigeben</b>Alle sehen den Plan in der App.</li>
    <li><b>Zeiten erfassen</b>Tag für Tag wird bestätigt, was wirklich gearbeitet wurde.</li>
    <li><b>Abschließen</b>Der Admin schreibt den Monat fest, die CSV geht an die Lohnabrechnung.</li>
  </ol>`}
  ${hInhalt([P && ["hb-plan", "Planung"], Z && ["hb-zeit", "Zeiterfassung"], Z && ["hb-ab", "Abschluss und CSV"],
    R && ["hb-res", "Reservierungen"], Q && ["hb-quiz", "PubQuiz"], P && ["hb-team", "Team"], ["hb-einst", "Einstellungen"], ["hb-fragen", "Häufige Fragen"]].filter(Boolean))}

  ${!P ? "" : hTeil("hb-plan", ++nr + " · Planung", `
    <p>Beim ersten Öffnen eines Monats legt die App ihn aus den <b>Standardschichten</b> an. Oben siehst du, wer
      seine Verfügbarkeit schon bestätigt hat.</p>
    ${hFig(`<div class="monthbar"><div class="mnav"><span class="btn arrow">‹</span><div class="m">Dezember 2026</div><span class="btn arrow">›</span></div>
        <div class="macts"><span class="btn">Vorschlag</span>${hNr(1)}<span class="btn">Drucken</span><span class="btn primary">Freigeben</span>${hNr(2)}</div></div>
      <div class="pl-bar"><div class="seg"><span class="an">Tage</span><span>Monat</span></div>${hNr(3)}
        <span class="pl-filter">Nur offene Tage</span></div>
      <div class="pl-day"><div class="pl-dh"><span class="pl-d"><b>Di</b> 1.</span><span class="pl-st">1 offen</span></div>
        <div class="pl-db">
          <div class="pl-sh"><span class="pl-lbl"><span class="t">Frühschicht</span><span class="n">17:30–02:00</span></span>${hNr(6)}
            <span class="pl-wer filled"><span>David R.</span>${IC_PFEIL}</span><span class="slbtn on">SL</span>${hNr(5)}</div>
          <div class="pl-sh"><span class="pl-lbl"><span class="t">Spätschicht</span><span class="n">20:00–02:00</span></span>
            <span class="pl-wer"><span>Person wählen</span>${IC_PFEIL}</span>${hNr(4)}<span class="slbtn">SL</span></div>
          <div class="pl-pick">
            <div class="pl-pk"><span class="pl-gt">Verfügbar · wenigste Stunden zuerst</span><span class="pl-x">${IC_ZU}</span></div>
            <div class="pl-leute">
              <span class="pl-p"><b>Ole P.</b><small>0,0 Std. · noch 603,00 € bis zur Grenze</small></span>
              <span class="pl-p"><b>Anna K.</b><span class="pl-slz">SL</span><small>38,5 von 120,0 Std.</small></span>
            </div>
            <div class="pl-gt">Hat für diesen Tag abgesagt</div>
            <div class="pl-leute"><span class="pl-p warn"><b>Eva S.</b><small>hat abgesagt · 6,0 Std.</small></span></div>
          </div>
        </div></div>`,
      `${hNr(1)} <b>Vorschlag</b> besetzt alle noch offenen Schichten automatisch. ${hNr(2)} <b>Freigeben</b> macht
       den Plan für alle sichtbar. ${hNr(3)} <b>Tage</b> ist die Ansicht zum Einteilen, <b>Monat</b> die Übersicht
       über alle Personen und Tage. ${hNr(4)} Das Feld antippen und in der Liste die Person wählen.
       ${hNr(5)} <b>SL</b> kennzeichnet die Schichtleitung. ${hNr(6)} Ein Tipp auf die Bezeichnung ändert Name
       und Zeiten der Schicht oder löscht sie.`)}
    <h3>Die Auswahlliste</h3>
    <p>Sie zeigt alle, die eingeplant werden, in vier Gruppen — und bei jedem Namen, wie viele Stunden die Person
      im Monat schon hat und wie weit sie von ihrer Grenze entfernt ist:</p>
    <ul>
      <li><b>Verfügbar:</b> wer kann. Oben steht, wer bisher anteilig am wenigsten hat.</li>
      <li><b>Verfügbarkeit noch nicht bestätigt:</b> die Angabe kann sich noch ändern.</li>
      <li><b>Hat für diesen Tag abgesagt:</b> rot, aber trotzdem wählbar. Im Plan bleibt die Schicht dann rot,
        der Tag trägt den Hinweis „Absage“.</li>
      <li><b>An diesem Tag schon eingeteilt:</b> gesperrt — je Tag eine Schicht pro Person.</li>
    </ul>
    <p>Rot ist auch, wen die Schicht über die Minijob-Grenze oder über die Vertragsstunden brächte. <b>Leeren</b>
      macht eine besetzte Schicht wieder frei, das <b>×</b> schließt die Liste. Wer leiten kann, wird automatisch
      Schichtleitung, solange der Tag noch keine hat — mit <b>SL</b> änderst du das.</p>
    <p>Ein Tag gilt als fertig, wenn jede Schicht besetzt ist und eine Schichtleitung feststeht; er wird dann
      grün. <b>Nur offene Tage</b> blendet fertige Tage und Ruhetage aus. Mit <b>+ Schicht</b> kommt eine
      Zusatzschicht dazu, <b>Tag öffnen</b> macht aus einem Ruhetag einen Arbeitstag. In das Feld <b>Notiz</b>
      schreibst du Besonderheiten des Tages; sie stehen später im Dienstplan der Mitarbeiter.</p>
    <h3>Die Monatsansicht</h3>
    <p>Alle Personen untereinander, alle Tage nebeneinander: <b>F</b> und <b>S</b> stehen für Früh- und
      Spätschicht, grün ist die Schichtleitung, <b>×</b> heißt abgesagt, rot heißt trotz Absage eingeteilt. Die
      Zeile <b>Eingeteilt</b> zählt je Tag die besetzten Schichten — grün, wenn alle besetzt sind. Ein Tipp auf
      eine Tageszahl springt in der Tagesansicht zu diesem Tag.</p>
    <h3>Der Vorschlag</h3>
    <p>Er rührt nichts an, was schon verteilt ist, und schiebt niemanden über seine Grenze: Minijobber bleiben
      unter der Verdienstgrenze, Festangestellte unter ihren Vertragsstunden. Festangestellte werden zuerst
      eingeteilt, bis ihr Soll steht; der Rest wird gleichmäßig verteilt. Was sich nicht besetzen lässt, bleibt offen.</p>
    <h3>Stunden- und Schichtverteilung</h3>
    <p>Neben den Tagen (am Handy darunter) steht für jede Person, wie viele Stunden und welcher Lohn sich
      <b>aus dem Plan</b> ergeben. Die Leiste füllt sich mit jeder Schicht: bei Minijob bis zur Verdienstgrenze,
      bei Festanstellung bis zu den Vertragsstunden. Rot heißt darüber. Das ist eine Planungshilfe; für die
      Abrechnung zählen die erfassten Zeiten.</p>
    ${hTipp(`<b>Freigabe zurücknehmen</b> geht jederzeit über denselben Knopf. Die Mitarbeiter sehen den Plan dann
      nicht mehr und können ihre Verfügbarkeit wieder ändern.`)}`)}

  ${!Z ? "" : hTeil("hb-zeit", ++nr + " · Zeiterfassung", `
    <p>Hier hältst du fest, was tatsächlich gearbeitet wurde. Die Schichten aus dem freigegebenen Plan stehen als
      Vorschlag bereit — du musst nur bestätigen, was stimmt, und ändern, was abweicht.</p>
    <h3>Die Übersicht der Tage</h3>
    ${hFig(`<div class="za-rows">
        ${zeileTag("Di 1.", "2 Schichten", "2 Schichten", "is-adm", "✓", hNr(1))}
        ${zeileTag("Mi 2.", "2 Schichten", "2 Schichten", "is-chg", "○", hNr(2))}
        ${zeileTag("Do 3.", "2 Schichten", "—", "is-miss", "○", hNr(3))}
        ${zeileTag("So 6.", "—", "—", "is-leer", "○", hNr(4))}
      </div>`,
      `Jede Zeile zeigt, was geplant war und was erfasst ist. ${hNr(1)} Grün mit Haken: abgeschlossen.
       ${hNr(2)} Gelb: ein Mitarbeiter hat eine Zeit geändert oder eine Schicht nachgetragen. ${hNr(3)} Plan und
       Ist gehen auseinander — hier ist noch nichts erfasst. ${hNr(4)} Auch ein Ruhetag wird abgeschlossen.`)}
    <h3>Einen Tag bearbeiten</h3>
    <ol>
      <li>Tippe den Tag an.</li>
      <li><b>Vorschlag stimmt:</b> mit <b>+</b> aufklappen, kurz prüfen, <b>✓ Bestätigen</b>.</li>
      <li><b>Zeiten weichen ab:</b> aufklappen, Beginn, Ende, Pause oder Schichtleitung anpassen, dann bestätigen.
        Über „Wer“ tauschst du die Person — das ändert nur die Zeiterfassung, nicht den Dienstplan.</li>
      <li><b>Hat nicht stattgefunden:</b> das rote <b>✕</b> am Vorschlag verwirft ihn.</li>
      <li><b>Schicht ohne Plan:</b> <b>+ Schicht hinzufügen</b>.</li>
      <li>Zum Schluss <b>✓ Tag abschließen</b>.</li>
    </ol>
    ${hFig(`<div class="za-rows">
        <div class="za-row is-schicht is-adm"><div class="za-rb"><span class="za-rm">David R.</span><span class="za-zu">+</span></div>${hHaken(true, false, hNr(1))}</div>
        <div class="za-row is-miss"><div class="za-rb"><span class="za-rt"><span class="za-rm">Eva S.</span>
          <span class="za-rs">Vorschlag aus dem Plan · 20:00–02:00</span></span><span class="za-zu">+</span></div>${hNr(2)}
          <span class="za-weg">✕</span>${hNr(3)}</div>
      </div>
      <div class="za-foot"><div class="grow muted">Alle Schichten bestätigt.</div><span class="btn primary">✓ Tag abschließen</span>${hNr(4)}</div>`,
      `${hNr(1)} Der <b>linke</b> Haken ist deiner: antippen bestätigt die Schicht, noch einmal nimmt es zurück. Der
       <b>rechte</b> gehört dem Mitarbeiter. ${hNr(2)} Ein Vorschlag aus dem Plan — noch keine erfasste Schicht.
       ${hNr(3)} Verwerfen: hat nicht stattgefunden. ${hNr(4)} Erst der Abschluss macht den Tag grün.`)}
    <p><b>Ein Tag wird nie von selbst grün.</b> Sind noch Schichten offen, lehnt die App den Abschluss ab. Ist gar
      keine Schicht erfasst, fragt sie nach — so fällt ein versehentlich leerer Tag auf. Änderst du später etwas
      an den Schichten, geht der Tag wieder auf.</p>
    ${isAdmin() ? "" : `<p>Deine eigenen Schichten gibst du genauso frei wie die der anderen. Am Monatsende bestätigst du sie
      zusätzlich unter <b>Mein Bereich</b>, so wie jeder Mitarbeiter.</p>`}
    ${hTipp(`<b>Wenn der Plan gestimmt hat:</b> Der Knopf <b>✓ Alle offenen Tage übernehmen, bestätigen und
      abschließen</b> über der Liste erledigt den ganzen Monat in einem Schritt.`)}
    <h3>Was der Mitarbeiter sieht und tun kann</h3>
    <ul>
      <li>Er sieht eine Schicht erst, wenn du sie bestätigt hast.</li>
      <li>Ändert er eine Zeit, wird die Schicht <b>gelb</b> und der Tag geht wieder auf. Du siehst vorher und
        nachher; mit <b>Übernehmen</b> oder deinem Haken nimmst du die Änderung an.</li>
      <li>Trägt er eine fehlende Schicht nach, kommt sie genauso gelb bei dir an.</li>
      <li>Nach Monatsende bestätigt er alle Schichten auf einmal. Danach kannst auch du die Zeit nicht mehr
        ändern — erst über <b>Bestätigung zurücknehmen</b> im Editor der Schicht.</li>
    </ul>
    <h3>Pause, Schichtleitung, Zeitumstellung</h3>
    <p>Trag Beginn und Ende der reinen Arbeit ein und tippe bei der Pause auf <b>Auto</b>: Die App trägt die
      Pflichtpause ein (über 6 Stunden 30 Minuten, über 9 Stunden 45) und verlängert das Ende um genau diese
      Pause. Aus 19:00–02:00 wird so 19:00–02:30 mit 0:30 Pause, die Arbeitszeit bleibt 7 Stunden. Mit – und +
      stellst du die Pause von Hand; kürzer als die Pflichtpause geht nicht. Bei Leuten, die Schichtleitung
      machen dürfen, trägst du ein, wie viel der Arbeitszeit Schichtleitung war — <b>Max</b> setzt die ganze
      Schicht. Die Nacht der Zeitumstellung rechnet die App richtig.</p>`)}

  ${!Z ? "" : hTeil("hb-ab", ++nr + " · Abschluss und CSV", `
    ${hFig(`<ul class="za-chk">
        <li class="is-done"><i>✓</i><span>Der Monat ist vorbei</span></li>
        <li class="is-done"><i>✓</i><span>Alle Tage vom Büro abgeschlossen</span></li>
        <li><i>○</i><span>Alle Schichten von den Mitarbeitern bestätigt<small>es fehlen 3 von 41 — hält den Abschluss nicht auf</small></span></li>
      </ul>
      <div class="za-tab">
        <div class="za-tr za-th"><span class="za-tn">Name</span><span>Normal</span><span>SL</span><span>Gesamt</span></div>
        <div class="za-tr"><span class="za-tn"><b>David R.</b><small>14 Schichten</small></span><span>62,50</span><span>48,00</span><span class="za-tg">110,50</span></div>
        <div class="za-tr"><span class="za-tn"><b>Eva S.</b><small>6 Schichten</small></span><span>41,25</span><span>0,00</span><span class="za-tg">41,25</span></div>
      </div>
      <div class="za-csv"><span class="btn primary">Summen (CSV)</span><span class="btn">Einzelschichten (CSV)</span></div>`,
      `Abschließen verlangt die ersten beiden Punkte. Der dritte bleibt sichtbar offen, hält aber nichts auf.`)}
    <ul>
      <li><b>Monat abschließen</b> kann nur der Admin. Es schreibt die Zeiten fest: danach kann niemand mehr etwas ändern, bis der
        Admin den Monat wieder öffnet.</li>
      <li><b>Summen (CSV)</b> enthält je Person die Stunden normal und die Stunden Schichtleitung — das, was die
        Lohnabrechnung braucht. <b>Einzelschichten (CSV)</b> listet jede Schicht mit allen Einzelheiten.</li>
      <li>Beide Dateien gehen jederzeit, auch vor dem Abschluss. Sie öffnen sich in Excel ohne Nachfrage.</li>
      <li>Die Stunden stehen als Dezimalzahlen da: 7:30 Stunden sind 7,50.</li>
    </ul>`)}

  ${R ? hilfeReserv(++nr, false) : ""}
  ${Q ? hilfeReserv(++nr, true) : ""}

  ${!P ? "" : hTeil("hb-team", ++nr + " · Team", `
    <p>Neue Leute legst du direkt hier an: <b>Neue Person anlegen</b> aufklappen, Vorname und E-Mail-Adresse
      eintragen und einen von zwei Wegen wählen.</p>
    <ul>
      <li><b>Einladung per E-Mail:</b> die Person bekommt einen Link und legt ihr Passwort selbst fest.</li>
      <li><b>Startpasswort:</b> ohne Mail. Die App zeigt dir einmalig ein Passwort, das du persönlich weitergibst;
        bei der ersten Anmeldung legt die Person ein eigenes fest. Ist das Startpasswort verloren gegangen, bevor
        sich die Person angemeldet hat, legst du sie einfach noch einmal an und bekommst ein neues. Hat die Person
        schon eine Leitungsrolle oder ist ihr Zugang gesperrt, geht das nur als Admin.</li>
    </ul>
    <p>In beiden Fällen steht die Person sofort in der Liste. Beim ersten Öffnen stimmt jede Person der
      <b>Nutzungsvereinbarung</b> zu; unten auf jeder Karte siehst du, ob und wann das geschehen ist.</p>
    ${hFig(`<div class="pcard sel"><div class="ph"><div class="grow"><h3>David R.</h3><p>Festangestellt, Schichtleiter</p></div><span class="iconbtn">✎</span></div>
        <div class="pc-monat"><span>Januar <b class="ja">bestätigt</b></span><span class="btn sm">Wieder öffnen</span></div>
        <h4>Rollen</h4><div class="pswitches">
          <span class="sw"><span class="sw-t">Mitarbeiter</span><span class="sw-b h-an"></span></span>
          <span class="sw"><span class="sw-t">Dienstplan</span><span class="sw-b"></span></span>
          <span class="sw"><span class="sw-t">Zeiterfassung</span><span class="sw-b"></span></span>
          <span class="sw"><span class="sw-t">PubQuiz</span><span class="sw-b h-an"></span></span>
          <span class="sw"><span class="sw-t">Reservierungen</span><span class="sw-b"></span></span>
        </div></div>`,
      `Eine Karte je Person. Blättere seitlich durch oder tipp oben auf einen Namen. Unter dem Namen steht, ob die Verfügbarkeit für den gezeigten Monat bestätigt ist.`)}
    <p>Die Schalter stellt nur der Admin um. Die ersten fünf sind <b>Rollen</b> und lassen sich frei kombinieren:</p>
    <ul>
      <li><b>Mitarbeiter:</b> trägt Verfügbarkeiten ein, wird eingeplant und sieht die eigenen Zeiten.</li>
      <li><b>Dienstplan:</b> schreibt Dienstpläne, gibt sie frei und legt neue Leute an.</li>
      <li><b>Zeiterfassung:</b> trägt die Zeiten aller ein und gibt sie frei.</li>
      <li><b>Reservierungen:</b> beantwortet Anfragen und verteilt die Tische. <b>PubQuiz:</b> legt die Quiz-Termine fest und kümmert sich um die Teams.</li>
    </ul>
    <p>Den Stundenlohn sehen beide Leitungsrollen, weil sie damit die Minijob-Grenze prüfen. Wer selbst arbeitet und
      Dienstplan oder Zeiterfassung macht, wechselt oben rechts mit dem Schalter zwischen <b>Mein Bereich</b> (Person) und
      <b>Verwaltung</b> (Gebäude).</p>
    <ul>
      <li><b>Aktiv:</b> aus nimmt jemanden ganz heraus. Die Person sieht dann nichts mehr vom Team und vom Plan; ihr Konto
        und ihre erfassten Zeiten bleiben erhalten. Wieder an, und alles ist wie vorher.</li>
      <li><b>Person löschen:</b> nur für den Admin und endgültig. Zugang und Mailadresse sind dann weg, kommende Dienste
        werden frei. Alte Dienste und Zeiten bleiben mit dem Namen stehen, weil Arbeitszeiten aufbewahrt werden müssen.</li>
      <li><b>Schichtleiter:</b> nur diese Leute lassen sich mit SL kennzeichnen.</li>
      <li><b>Minijob:</b> an = die Verdienstgrenze wird überwacht. Aus = du trägst die <b>Vertragsstunden</b> ein;
        die Planung achtet dann auf dieses Soll.</li>
    </ul>
    <p>Mit dem Stift änderst du einen Namen (den des Admin-Zugangs ändert nur der Admin selbst in den Einstellungen), mit <b>Wieder öffnen</b> gibst du jemandem die schon bestätigte
      Verfügbarkeit zum Ändern zurück. Am Rechner ziehst du die Karten am Griff rechts oben in die gewünschte Reihenfolge.</p>`)}

  ${hTeil("hb-einst", ++nr + " · Einstellungen", `
    <p>Das <b>Zahnrad</b> oben rechts öffnet die Einstellungen. ${isAdmin() ? "Unten" : P || Z ? "Oben siehst du die Löhne und die Minijob-Grenze, unten" : "Dort"}
      steht dein Konto: Name, Passwort und die Nutzungsvereinbarung. Das Zeichen neben dem Zahnrad meldet dich ab, und
      zwar nur auf diesem Gerät.</p>
    ${!P && !Z ? "" : `<p>${isAdmin() ? "Diese Werte änderst nur du als Admin:" : "Ändern kann diese Werte nur der Admin:"}</p>
    <ul>
      <li><b>Löhne und Grenze:</b> Stundenlohn, Lohn für Schichtleitung und die Minijob-Grenze. Sie sind die
        Grundlage der Lohnvorschau in der Planung und der Warnung in der Zeiterfassung.</li>
      <li><b>Zeiterfassung, verbindlich ab:</b> der erste Monat, in dem die Zeiterfassung gilt. Davor kannst du
        zur Probe erfassen, ohne dass etwas fehlt.</li>
      <li><b>Standardschichten:</b> welche Schichten ein neuer Monat je Wochentag bekommt. Ein Wochentag ohne
        Schicht ist Ruhetag. Änderungen gelten für Monate, die noch nicht angelegt sind.</li>
      <li><b>Zuteilungen leeren</b> nimmt alle Personen aus dem Plan des gezeigten Monats,
        <b>Monat zurücksetzen</b> baut ihn neu aus den Standardschichten auf. Erfasste Zeiten bleiben in beiden
        Fällen erhalten.</li>
      ${isAdmin() ? `<li><b>Sicherung:</b> läuft jede Nacht von selbst, aufgehoben werden 14 Tage. Zusätzlich kannst du
        den Stand von jetzt als Datei herunterladen, am besten nach jedem Monatsabschluss.</li>` : ""}
    </ul>`}`)}

  ${hTeil("hb-fragen", "Häufige Fragen", `
    ${!Z ? "" : `<h3>Ich habe eine Schicht versehentlich gelöscht.</h3>
    <p>Stand sie im Dienstplan, schlägt die App sie im Tag sofort wieder vor. Der Tag ist durch das Löschen wieder
      offen — du siehst also, dass dort etwas zu tun ist.</p>
    <h3>Ein Mitarbeiter hat bestätigt, die Zeit ist aber falsch.</h3>
    <p>Öffne die Schicht im Tag und tippe auf <b>Bestätigung zurücknehmen</b>. Danach lässt sich die Zeit ändern,
      und der Mitarbeiter bestätigt erneut.</p>
    <h3>Der Monat lässt sich nicht abschließen.</h3>
    <p>Im Schritt <b>Abschluss</b> steht, was fehlt: Entweder läuft der Monat noch, oder es sind nicht alle Tage
      abgeschlossen. Die offenen Tage sind dort aufgezählt.</p>
    <h3>Nach dem Abschluss ist noch ein Fehler aufgefallen.</h3>
    <p>${isAdmin() ? "" : "Sag dem Admin Bescheid, nur er kann das: "}<b>Monat wieder öffnen</b>, korrigieren, erneut abschließen. Eine schon verschickte CSV passt danach nicht
      mehr — schick sie neu.</p>
`}
    ${!P ? "" : `<h3>Die Einladungsmail kommt nicht an.</h3>
    <p>Ohne eigenen Mailversand verschickt Supabase nur wenige Mails pro Stunde, und nur an Adressen aus dem
      eigenen Supabase-Team. Leg die Person in dem Fall mit <b>Startpasswort</b> an.</p>`}
    <h3>Zwei von uns arbeiten gleichzeitig in der App.</h3>
    <p>Das geht. Tippe ab und zu auf das Neu-laden-Symbol; nach einer längeren Pause lädt die App von selbst neu.
      Ändert ihr beide dieselbe Schicht, gilt, was zuletzt gespeichert wurde.</p>
    <h3>Da steht „Nicht gespeichert“ oder „Keine Verbindung“.</h3>
    <p>Meistens fehlt gerade das Internet. Die App zeigt dann wieder, was wirklich gespeichert ist. Tippe oben auf das
      Neu-laden-Symbol und mach die letzte Änderung noch einmal.</p>`)}`;
}

function viewHelp(){
  const buero = ui.help === "admin";
  return `
  <header class="top"><div class="wrap">
    <div class="top-in">
      <div class="who grow">Anleitung<span>${buero ? "Für das Büro" : "Für Mitarbeiter"}</span></div>
      <div class="top-ic">${kopfKnopf("theme", "Hell oder dunkel", IC_FARBE)}</div>
      <button class="btn sm" data-act="helpclose">Schließen</button>
    </div>
    ${leitet() ? `<div class="tabs passt" role="tablist">
      <button class="tab" role="tab" aria-selected="${buero}" data-act="helprole" data-rolle="admin">Für das Büro</button>
      <button class="tab" role="tab" aria-selected="${!buero}" data-act="helprole" data-rolle="staff">Für Mitarbeiter</button>
    </div>` : ""}
  </div></header>
  <main><div class="wrap"><article class="hilfe">
    ${buero ? hilfeBuero() : hilfeMitarbeiter()}
    <p class="luft"><button class="btn primary" data-act="helpclose">Zurück zur App</button></p>
  </article>${fussnote()}</div></main>`;
}

/* ============================================================
   Dialog und Druckvorschau
   ============================================================ */
function ask(text, okLabel, cb, rot){ pending = {text, okLabel, cb, rot}; render(); }
/* Reine Meldung: ein Knopf, nichts zu entscheiden. */
function sag(text){ pending = {text, okLabel:"Verstanden", cb:null, nurOk:true}; render(); }

function viewDialog(){
  if(!pending) return "";
  return `<div class="overlay"><div class="card dialog">
    <p>${esc(pending.text)}</p>
    <div class="row">
      ${pending.nurOk ? "" : `<button class="btn ${pending.rot ? "zuerst" : ""}" data-act="dlg-no">Abbrechen</button>`}
      <button class="btn ${pending.rot ? "rot" : "primary"}" data-act="dlg-yes">${esc(pending.okLabel)}</button>
    </div>
  </div></div>`;
}

function viewSheet(){
  if(!ui.sheetOpen) return "";
  return `<div class="overlay"><div class="sheetwrap">
    <div class="sheetbar">
      <span class="t">Druckvorschau</span>
      <button class="btn" data-act="sheet-print">Drucken</button>
      <button class="btn" data-act="sheet-close">Schließen</button>
    </div>
    <div class="sheet">${buildPrint()}</div>
  </div></div>`;
}

function buildPrint(){
  const k = ui.monthKey;
  const n = daysInMonth(k);
  let rows = "", first = true;

  for(let d = 1; d <= n; d++){
    const day = month.days[d];
    if(!day) continue;
    const wd = weekdayOf(k, d);
    const we = (wd === 5 || wd === 6) ? " pd-we" : "";
    const tag = WD_SHORT[wd] + " " + d + ".";
    const head = "pd-start" + (first ? " pd-first" : "") + we;
    first = false;

    if(day.closed || !day.shifts.length){
      rows += `<tr class="${head}"><td class="pd-day">${tag}</td>`
        + `<td class="pd-rest" colspan="2">${day.closed ? "Ruhetag" : "keine Schichten"}</td></tr>`;
      continue;
    }

    const span = day.shifts.length + (day.comment ? 1 : 0);
    day.shifts.forEach((sh, i) => {
      rows += `<tr class="${i === 0 ? head : we.trim()}">`
        + (i === 0 ? `<td class="pd-day" rowspan="${span}">${tag}</td>` : "")
        + `<td class="pd-time">${esc(sh.start)}–${esc(sh.end)}</td>`
        + `<td class="pd-who">${sh.emp
            ? esc(personName(sh.emp)) + (sh.sl ? `<span class="pd-sl">SL</span>` : "")
            : `<span class="pd-open">offen</span>`}</td></tr>`;
    });
    if(day.comment) rows += `<tr class="${we.trim()}"><td class="pd-note" colspan="2">${esc(day.comment)}</td></tr>`;
  }

  const sum = teamList().map(p => {
    const c = payroll(p.id).shifts;
    return c ? `<span>${esc(p.name)}: ${c}</span>` : "";
  }).join("");

  const html = `
    <h1>Dienstplan ${esc(monthLabel(k))}</h1>
    <p class="pd-sub">Bar Rennbahn Schwabing · Stand ${new Date().toLocaleDateString("de-DE")}</p>
    <table>
      <colgroup><col style="width:64px"><col style="width:106px"><col></colgroup>
      <thead><tr><th>Tag</th><th>Zeit</th><th>Wer</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="pd-sum"><b>Schichten je Person:</b> ${sum || "noch nichts verteilt"}
      <br>SL = Schichtleitung</div>`;

  document.getElementById("printRoot").innerHTML = `<div class="sheet">${html}</div>`;
  return html;
}

/* ============================================================
   Planungslogik
   ============================================================ */
async function assign(day, shiftId, userId){
  const d = month.days[day];
  if(!d) return;
  const sh = d.shifts.find(s => s.id === shiftId);
  if(!sh) return;

  /* Vertragsstunden: warnen, bevor jemand darüber hinaus eingeteilt wird */
  const p = people.find(x => x.id === userId);
  const pr = payroll(userId);
  if(p && !p.minijob && pr.soll > 0){
    const neuStd = pr.hours + (sh.emp === userId ? 0 : hoursOf(sh));
    if(neuStd > pr.soll + 0.001 && pr.hours <= pr.soll + 0.001){
      ask(p.name + " kommt damit auf " + dec(neuStd) + " von " + dec(pr.soll)
        + " Vertragsstunden. Trotzdem einteilen?", "Einteilen",
        () => setzeEin(day, shiftId, userId));
      return;
    }
  }
  await setzeEin(day, shiftId, userId);
}

async function setzeEin(day, shiftId, userId){
  const d = month.days[day];
  if(!d) return;
  const sh = d.shifts.find(s => s.id === shiftId);
  if(!sh) return;
  /* Je Tag höchstens eine Schicht pro Person. Die Auswahlliste sperrt
     das schon; hier noch einmal, falls der Stand inzwischen ein anderer ist. */
  if(d.shifts.some(s => s.emp === userId && s.id !== shiftId)){ ui.picker = null; render(); return; }

  /* Wechselt die Person, geht die Leitung nicht stillschweigend mit.
     Wer leiten kann, übernimmt sie, solange der Tag noch keine hat. */
  if(sh.emp !== userId) sh.sl = false;
  sh.emp = userId;
  const schonGeleitet = d.shifts.some(s => s.sl && s.emp && s.id !== sh.id);
  if(canLead(userId) && !schonGeleitet) sh.sl = true;
  if(!canLead(userId)) sh.sl = false;

  ui.picker = null;
  render();
  await write(aendere("shifts", {assignee:userId, is_lead:sh.sl}).eq("id", shiftId));
}

/* Vorschlag in vier Durchgängen:
   1. Festangestellte führen die Schichten, bis ihre Vertragsstunden stehen
   2. Festangestellte füllen die Abendschichten, bis das Soll erreicht ist
   3. offene Schichtleitungen gehen an die übrigen geeigneten Leute
   4. der Rest wird gleichmäßig verteilt
   Niemand wird dabei über seine Grenze geschoben: Minijob über den Betrag,
   Festanstellung über die Vertragsstunden. */
async function suggestFill(){
  const team = teamList();
  const stand = {};
  team.forEach(p => { const pr = payroll(p.id); stand[p.id] = {pay:pr.pay, hours:pr.hours}; });
  const changes = [];

  const soll = p => (!p.minijob && Number(p.soll) > 0) ? Number(p.soll) : 0;
  const fest = team.filter(p => soll(p) > 0);
  const kosten = (sh, sl) => hoursOf(sh) * (sl ? config.wageSL : config.wage);
  const rueckstand = p => soll(p) - stand[p.id].hours;

  const frei = (p, tag) => !isOff(p.id, tag) && !month.days[tag].shifts.some(s => s.emp === p.id);
  const erlaubt = (p, sh, sl) => {
    if(p.minijob) return !(config.limitOn && stand[p.id].pay + kosten(sh, sl) > config.limit);
    return soll(p) === 0 || stand[p.id].hours + hoursOf(sh) <= soll(p) + 0.001;
  };
  const last = p => auslastung(p, stand[p.id].pay, stand[p.id].hours);

  const setzen = (sh, p, sl) => {
    sh.emp = p.id;
    sh.sl = !!sl;
    stand[p.id].pay += kosten(sh, sl);
    stand[p.id].hours += hoursOf(sh);
    changes.push({id:sh.id, assignee:p.id, is_lead:sh.sl});
  };

  const tage = Object.keys(month.days).map(Number).sort((a, b) => a - b)
    .filter(t => !month.days[t].closed && month.days[t].shifts.length);

  /* 1 — Festangestellte als Schichtleitung, der größte Rückstand zuerst */
  tage.forEach(t => {
    const day = month.days[t];
    if(hasLead(day)) return;
    const sh = day.shifts.find(x => !x.emp);
    if(!sh) return;
    const pool = fest.filter(p => p.can_lead && rueckstand(p) > 0 && frei(p, t) && erlaubt(p, sh, true));
    if(!pool.length) return;
    pool.sort((a, b) => rueckstand(b) - rueckstand(a));
    setzen(sh, pool[0], true);
  });

  /* 2 — Festangestellte an den Abenden, danach notfalls auch früh */
  const fuellen = nurAbend => tage.forEach(t => {
    const day = month.days[t];
    day.shifts.forEach((sh, i) => {
      if(sh.emp) return;
      if(nurAbend && i === 0) return;
      const pool = fest.filter(p => rueckstand(p) > 0 && frei(p, t) && erlaubt(p, sh, false));
      if(!pool.length) return;
      pool.sort((a, b) => rueckstand(b) - rueckstand(a));
      const p = pool[0];
      setzen(sh, p, i === 0 && !hasLead(day) && p.can_lead);
    });
  });
  fuellen(true);
  fuellen(false);

  /* 3 — noch offene Schichtleitungen mit allen übrigen Geeigneten */
  tage.forEach(t => {
    const day = month.days[t];
    if(hasLead(day)) return;
    for(const sh of day.shifts){
      if(sh.emp) continue;
      const pool = team.filter(p => p.can_lead && frei(p, t) && erlaubt(p, sh, true));
      if(!pool.length) continue;
      pool.sort((a, b) => last(a) - last(b));
      setzen(sh, pool[0], true);
      break;
    }
  });

  /* 4 — restliche Schichten gleichmäßig */
  tage.forEach(t => {
    const day = month.days[t];
    day.shifts.forEach(sh => {
      if(sh.emp) return;
      const pool = team.filter(p => frei(p, t) && erlaubt(p, sh, false));
      if(!pool.length) return;                       // lieber offen lassen als eine Grenze reißen
      pool.sort((a, b) => last(a) - last(b));
      setzen(sh, pool[0], false);
    });
  });

  render();
  /* Je Person und Rolle ein Schreibvorgang statt einer je Schicht */
  const gruppen = {};
  changes.forEach(c => {
    const g = gruppen[c.assignee + c.is_lead] = gruppen[c.assignee + c.is_lead] || Object.assign({ids:[]}, c);
    g.ids.push(c.id);
  });
  for(const g of Object.values(gruppen))
    if(!(await write(aendere("shifts", {assignee:g.assignee, is_lead:g.is_lead}).in("id", g.ids)))) return;
}

/* ============================================================
   Klicks
   ============================================================ */
/* Jeder Tipp auf etwas mit data-act landet hier. Die Aktionen sind nach
   Bereich auf fünf Funktionen verteilt; jede gibt true zurück, wenn sie
   zuständig war. So bleibt jede Liste überschaubar, und ein neuer
   Bereich ist eine neue Funktion statt hundert Zeilen mehr im selben
   switch. */
const KLICK_BEREICHE = [rvClick, zeClick, rahmenClick, mitarbeiterClick, planClick, teamClick, einstellClick];

/* Solange der gewählte Monat noch lädt, steht der alte auf dem Bildschirm.
   Dann geht nur, was nichts in den Monat schreibt. */
const IMMER = new Set(["month", "refresh", "bereich", "theme", "logout", "neustart", "dlg-no", "dlg-yes"]);
/* Hier legt ein Doppeltipp sonst doppelt an */
const EINMAL = new Set(["addshift", "openday", "publish", "savetpl", "savesettings"]);
const laeuft = new Set();

/* Steht gerade ein anderer Monat auf dem Bildschirm als der gewählte? */
const monatLaedt = () => !month || month.ym !== ui.monthKey;

async function handleClick(e){
  const el = e.target.closest("[data-act]");
  if(!el) return;
  const act = el.dataset.act;
  if(month && monatLaedt() && !IMMER.has(act)) return;
  if(laeuft.has(act)) return;
  if(EINMAL.has(act)) laeuft.add(act);
  try{ for(const bereich of KLICK_BEREICHE) if(await bereich(act, el)) return; }
  catch(err){ panne(err); }
  finally{ laeuft.delete(act); }
}
/* Etwas Unerwartetes: nicht stumm stehen bleiben */
function panne(err){
  console.error(err);
  ui.formError = "Da ist etwas schiefgegangen. Tippe oben auf „Neu laden“ und versuch es noch einmal.";
  setSync("bad");
  render();
}

/* Dialoge, Kopfzeile, Anleitung, Reiter und Monatswechsel */
async function rahmenClick(act, el){
  const k = ui.monthKey;
  switch(act){
    case "dlg-no": pending = null; render(); return true;
    /* Reine Meldungen (sag) haben nichts zu tun — nur zumachen. */
    case "dlg-yes": { const p = pending; pending = null; render(); if(p && p.cb) await p.cb(); return true; }
    case "sheet-close": ui.sheetOpen = false; render(); return true;
    case "sheet-print": buildPrint(); try{ window.print(); }catch(err){} return true;

    case "authmode":
      ui.authMode = ui.authMode === "reset" ? "login" : "reset";
      ui.authError = ""; ui.authInfo = ""; ui.authDetail = ""; render(); return true;
    /* Das Zeichen sitzt neben den anderen — ein Fehltipp soll nicht abmelden */
    case "neustart": await boot(); return true;
    case "logout": ask("Wirklich abmelden?", "Abmelden", abmelden); return true;
    case "einst":
      if(imBuero()) ui.adminTab = "einst"; else ui.empTab = "einst";
      ui.picker = null; ui.editingShift = null; ui.formError = ""; ui.formInfo = "";
      zeSchliessen();
      render(); window.scrollTo(0, 0); return true;
    case "theme": toggleTheme(); return true;

    /* Anleitung: auf, zu, zwischen den beiden Fassungen wechseln, springen */
    case "help":
      ui.help = imBuero() ? "admin" : "staff";
      ui.helpZurueck = window.scrollY;
      zeEditorZu();
      render(); window.scrollTo(0, 0); return true;
    case "helpclose": hilfeZu(); return true;
    /* Nutzungsvereinbarung nachlesen: auf und zu wie die Anleitung */
    case "vblesen":
      ui.vbLesen = true;
      ui.helpZurueck = window.scrollY;
      render(); window.scrollTo(0, 0); return true;
    case "vbzu": vbZu(); return true;
    case "helprole": ui.help = el.dataset.rolle === "admin" && leitet() ? "admin" : "staff";
      render(); window.scrollTo(0, 0); return true;
    case "helpgo": {
      const ziel = document.getElementById(el.dataset.ziel);
      if(ziel) ziel.scrollIntoView({block:"start"});
      return true;
    }
    /* Neu laden, ohne die Seite neu aufzubauen: die Ansicht bleibt, wo
       sie ist, nur die Daten kommen frisch aus der Datenbank. */
    case "refresh": {
      if(ui.sync === "load") return true;
      el.classList.add("is-busy");
      ui.formError = ""; ui.formInfo = "";
      zeSchliessen();
      /* Erst die App, dann die Daten: eine neue Fassung macht das
         Nachladen der Daten ohnehin überflüssig. */
      if(await neueFassungDa()){ neuLaden(); return true; }
      await reload();
      return true;
    }
    case "tab":
      if(imBuero()) ui.adminTab = el.dataset.tab; else ui.empTab = el.dataset.tab;
      ui.picker = null; ui.editingShift = null; ui.formError = ""; ui.formInfo = "";
      zeSchliessen();
      /* Die Zeiterfassung ist der einzige Reiter, in dem zwei Leute gleichzeitig
         schreiben. Beim Betreten deshalb frisch laden, sonst prüft das Büro
         veraltete Stände. */
      rv.sel = null; rv.info = "";
      if(el.dataset.tab === "reserv" || el.dataset.tab === "quiz"){ rv.tag = ""; rvTagPruefen(); }
      if(el.dataset.tab === "time" || el.dataset.tab === "reserv" || el.dataset.tab === "quiz"){ await reload(); return true; }
      render(); return true;
    /* Anderer Bereich, andere Daten: erst leeren, dann neu laden. So kann
       niemand auf eine Ansicht tippen, die zum alten Bereich gehört. */
    case "bereich":
      if((el.dataset.b === "verw") === imBuero()) return true;
      ui.bereich = el.dataset.b === "verw" ? "verw" : "mein";
      try{ localStorage.setItem(BEREICH_KEY, ui.bereich); }catch(e){}
      ui.picker = null; ui.editingShift = null; ui.renaming = null; ui.formError = ""; ui.formInfo = "";
      if(ui.adminTab === "einst") ui.adminTab = "plan";
      if(ui.empTab === "einst") ui.empTab = "avail";
      zeSchliessen(); rvLeeren();
      month = null; render(); window.scrollTo(0, 0);
      await reload(); return true;
    case "month":
      sofortSpeichern();
      ui.monthKey = shiftMonth(k, Number(el.dataset.dir));
      ui.picker = null; ui.editingShift = null; ui.formError = "";
      zeSchliessen();
      await reload(); return true;
  }
  return false;
}

/* Mitarbeiter: Verfügbarkeit und Dienstplan */
async function mitarbeiterClick(act, el){
  const day = Number(el.dataset.day), k = ui.monthKey;
  switch(act){
    case "planfilter": ui.planNurMeine = el.dataset.nur === "1"; render(); return true;
    case "toggleoff": {
      const a = availOf(me.id);
      const i = a.off.indexOf(day);
      if(i >= 0) a.off.splice(i, 1); else a.off.push(day);
      a.off.sort((x, y) => x - y);
      a.confirmed = false;
      render();
      await write(sb.from("availability").upsert(
        {ym:k, user_id:me.id, off_days:a.off, confirmed:false}, {onConflict:"ym,user_id"}));
      return true;
    }
    case "confirm": {
      const a = availOf(me.id);
      a.confirmed = true;
      render();
      await write(sb.from("availability").upsert(
        {ym:k, user_id:me.id, off_days:a.off, confirmed:true, confirmed_at:new Date().toISOString()},
        {onConflict:"ym,user_id"}));
      return true;
    }
  }
  return false;
}

/* Büro: Planung */
async function planClick(act, el){
  const day = Number(el.dataset.day), k = ui.monthKey;
  switch(act){
    case "planview":
      ui.planView = el.dataset.view === "monat" ? "monat" : "tage";
      ui.picker = null; ui.editingShift = null;
      render(); return true;
    case "planoffen":
      ui.planNurOffen = !ui.planNurOffen;
      ui.picker = null; ui.editingShift = null;
      render(); return true;
    case "plpick":
      ui.picker = ui.picker === el.dataset.shift ? null : el.dataset.shift;
      ui.editingShift = null;
      render(); return true;
    case "planzu": ui.picker = null; ui.editingShift = null; render(); return true;
    case "plnimm": {
      const sh = month.days[day].shifts.find(s => s.id === el.dataset.shift);
      /* Die schon eingeteilte Person noch einmal: nur schließen */
      if(sh && sh.emp === el.dataset.emp){ ui.picker = null; render(); return true; }
      await assign(day, el.dataset.shift, el.dataset.emp);
      return true;
    }
    case "clear": {
      const sh = month.days[day].shifts.find(s => s.id === el.dataset.shift);
      if(sh){ sh.emp = null; sh.sl = false; }
      ui.picker = null;
      render();
      await write(aendere("shifts", {assignee:null, is_lead:false}).eq("id", el.dataset.shift));
      return true;
    }
    case "togglesl": {
      const sh = month.days[day].shifts.find(s => s.id === el.dataset.shift);
      if(!sh || !sh.emp || !canLead(sh.emp)) return true;
      sh.sl = !sh.sl;
      render();
      await write(aendere("shifts", {is_lead:sh.sl}).eq("id", sh.id));
      return true;
    }
    case "editshift":
      ui.editingShift = ui.editingShift === el.dataset.shift ? null : el.dataset.shift;
      ui.picker = null;
      render(); return true;
    case "saveshift": {
      const box = el.closest(".pl-edit");
      const sh = month.days[day].shifts.find(s => s.id === el.dataset.shift);
      if(sh && box){
        const von = box.querySelector('[data-edit="start"]').value || sh.start;
        const bis = box.querySelector('[data-edit="end"]').value || sh.end;
        if(von === bis){ sag("Beginn und Ende sind gleich. Bitte prüf die Zeiten der Schicht."); return true; }
        sh.label = box.querySelector('[data-edit="label"]').value.trim() || "Schicht";
        sh.start = von;
        sh.end   = bis;
        ui.editingShift = null;
        render();
        await write(aendere("shifts", {label:sh.label, starts:sh.start, ends:sh.end}).eq("id", sh.id));
      } else { ui.editingShift = null; render(); }
      return true;
    }
    case "delshift": {
      const d = month.days[day];
      const sh = d.shifts.find(s => s.id === el.dataset.shift);
      if(!sh) return true;
      const id = sh.id;
      let txt = "Die Schicht " + sh.label + " am " + day + ". wirklich löschen?";
      if(sh.emp) txt += " " + personName(sh.emp) + " ist dafür eingeteilt.";
      if(d.shifts.length === 1) txt += " Der Tag wird damit zum Ruhetag.";
      ask(txt, "Löschen", async () => {
        d.shifts = d.shifts.filter(s => s.id !== id);
        ui.editingShift = null;
        const nowClosed = d.shifts.length === 0;
        if(nowClosed) d.closed = true;
        render();
        await write(sb.from("shifts").delete().eq("id", id));
        if(nowClosed) await write(aendere("days", {closed:true}).eq("ym", k).eq("day", day));
      });
      return true;
    }
    case "addshift": {
      const d = month.days[day];
      const last = d.shifts[d.shifts.length - 1];
      setSync("saving");
      const {data, error} = await sb.from("shifts").insert({
        ym:k, day, pos:d.shifts.reduce((m, s) => Math.max(m, s.pos + 1), 0), label:"Zusatzschicht",
        starts:last ? last.start : "18:00", ends:last ? last.end : "02:00"
      }).select().single();
      if(error){ setSync("bad"); ui.formError = "Nicht gespeichert: " + fehlerText(error); render(); return true; }
      setSync("ok");
      d.shifts.push({id:data.id, label:data.label, start:data.starts, end:data.ends, emp:null, sl:false, pos:data.pos});
      ui.editingShift = data.id;
      render(); return true;
    }
    case "openday": {
      const d = month.days[day];
      d.closed = false;
      render();
      await write(aendere("days", {closed:false}).eq("ym", k).eq("day", day));
      if(!d.shifts.length){
        const {data, error} = await sb.from("shifts")
          .insert({ym:k, day, pos:0, label:"Schicht", starts:"18:00", ends:"02:00"}).select().single();
        if(error){ ui.formError = "Nicht gespeichert: " + fehlerText(error); setSync("bad"); }
        else d.shifts.push({id:data.id, label:data.label, start:data.starts, end:data.ends, emp:null, sl:false, pos:0});
      }
      render(); return true;
    }
    /* Aus der Monatsansicht zu einem Tag in der Tagesansicht */
    case "goday":
      ui.planView = "tage"; ui.planNurOffen = false;
      ui.picker = null; ui.editingShift = null;
      ui.jumpTo = day;
      render(); return true;

    case "suggest":
      ask("Offene Schichten automatisch besetzen? Bereits verteilte Schichten bleiben unverändert.",
        "Vorschlag erstellen", suggestFill);
      return true;
    case "print": ui.sheetOpen = true; render(); return true;
    case "publish": {
      if(month.published){
        /* Zurücknehmen ist kein Versehen wert: die Mitarbeiter verlieren
           den Plan, und die Zeiterfassung ihre Vorschläge. */
        ask("Die Freigabe für " + monthLabel(k) + " zurücknehmen? Die Mitarbeiter sehen den Dienstplan "
          + "dann nicht mehr und können ihre Verfügbarkeit wieder ändern. In der Zeiterfassung fallen die "
          + "Vorschläge aus dem Plan weg, bis du wieder freigibst — schon erfasste Zeiten bleiben.",
          "Zurücknehmen", async () => {
            month.published = false; render();
            await write(aendere("months", {published:false}).eq("ym", k));
          });
        return true;
      }
      const st = monthStats();
      const go = async () => {
        month.published = true; render();
        await write(aendere("months", {published:true}).eq("ym", k));
      };
      if(st.filled < st.slots){
        ask("Es sind noch " + (st.slots - st.filled) + " Schichten offen. Trotzdem freigeben?", "Freigeben", go);
        return true;
      }
      await go(); return true;
    }
  }
  return false;
}

/* Büro: Team */
async function teamClick(act, el){
  const k = ui.monthKey;
  switch(act){
    case "einlzu": ui.einl.ergebnis = null; render(); return true;
    case "einlkopie": {
      const pw = ui.einl.ergebnis && ui.einl.ergebnis.passwort;
      if(!pw) return true;
      try{ await navigator.clipboard.writeText(pw); el.textContent = "Kopiert"; }
      catch(err){
        /* Ohne Zugriff auf die Zwischenablage: das Passwort markieren */
        const feld = document.getElementById("einl-pw");
        if(feld){
          const bereich = document.createRange(); bereich.selectNodeContents(feld);
          const auswahl = window.getSelection(); auswahl.removeAllRanges(); auswahl.addRange(bereich);
        }
      }
      return true;
    }
    case "rolleplan":
    case "rollezeit": {
      const p = people.find(x => x.id === el.dataset.emp);
      if(!p) return true;
      const feld = act === "rolleplan" ? "can_plan" : "can_time";
      const an = !p[feld];
      const setze = async () => {
        p[feld] = an; render();
        await write(aendere("profiles", {[feld]:an}).eq("id", p.id));
      };
      /* ask() maskiert selbst — der Name geht hier unverändert hinein */
      if(an) ask(act === "rolleplan"
        ? p.name + " die Rolle Dienstplan geben? Die Person schreibt dann Dienstpläne, gibt sie frei, legt neue "
          + "Leute an und sieht den Stundenlohn."
        : p.name + " die Rolle Zeiterfassung geben? Die Person trägt dann die Zeiten aller ein, gibt sie frei "
          + "und sieht den Stundenlohn.", "Rolle geben", setze);
      else await setze();
      return true;
    }
    case "rollequiz":
    case "rollereserv": {
      const p = people.find(x => x.id === el.dataset.emp);
      if(!p) return true;
      const feld = act === "rollequiz" ? "can_quiz" : "can_reserve";
      p[feld] = !p[feld];
      render();
      await write(aendere("profiles", {[feld]:p[feld]}).eq("id", p.id));
      return true;
    }
    case "teamwer": ui.teamWer = el.dataset.emp; teamMarke(); teamZeigen(true); return true;
    case "teamblatt": {
      const rolle = document.querySelector(".tm-rolle"), blatt = rolle && rolle.querySelector(".pcard");
      if(!blatt) return true;
      const breit = blatt.offsetWidth + 12;
      rolle.scrollBy({left: Number(el.dataset.dir) * breit * Math.max(1, Math.floor((rolle.clientWidth + 12) / breit)), behavior:"smooth"});
      return true;
    }
    case "personweg": await personWeg(el.dataset.emp); return true;
    case "toggleactive": {
      const p = people.find(x => x.id === el.dataset.emp);
      if(!p) return true;
      p.active = !p.active;
      sortPeople();
      render();
      await write(aendere("profiles", {active:p.active}).eq("id", p.id));
      return true;
    }
    case "toggleplan": {
      const p = people.find(x => x.id === el.dataset.emp);
      if(!p) return true;
      p.schedulable = !p.schedulable;
      sortPeople();
      render();
      await write(aendere("profiles", {schedulable:p.schedulable}).eq("id", p.id));
      return true;
    }
    case "toggleminijob": {
      const p = people.find(x => x.id === el.dataset.emp);
      if(!p) return true;
      p.minijob = !p.minijob;
      sortPeople();
      render();
      await write(sb.from("payroll_flags").upsert(
        {user_id:p.id, minijob:p.minijob, target_hours:p.soll || 0}, {onConflict:"user_id"}));
      return true;
    }
    case "togglelead": {
      const p = people.find(x => x.id === el.dataset.emp);
      if(!p) return true;
      p.can_lead = !p.can_lead;
      const weg = [];
      if(!p.can_lead){                       // Eignung weg, also auch bestehende Kennzeichnungen weg
        Object.values(month.days).forEach(d => d.shifts.forEach(sh => {
          if(sh.emp === p.id && sh.sl){ sh.sl = false; weg.push(sh.id); }
        }));
      }
      render();
      await write(aendere("profiles", {can_lead:p.can_lead}).eq("id", p.id));
      for(const id of weg) await write(aendere("shifts", {is_lead:false}).eq("id", id));
      return true;
    }
    /* Den Admin-Zugang benennt nur er selbst um, unter „Mein Konto“ */
    case "rename": ui.renaming = el.dataset.emp; ui.formError = ""; render(); return true;
    case "cancelrename": ui.renaming = null; render(); return true;
    case "reopen": {
      const id = el.dataset.emp;
      availOf(id).confirmed = false;
      render();
      await write(aendere("availability", {confirmed:false}).eq("ym", k).eq("user_id", id));
      return true;
    }
  }
  return false;
}

/* Büro: Einstellungen */
async function einstellClick(act, el){
  const k = ui.monthKey;
  switch(act){
    case "togglelimiton":
      config.limitOn = !config.limitOn; render();
      await write(aendere("settings", {limit_on:config.limitOn}).eq("id", 1));
      return true;
    case "savesettings": {
      ui.formInfo = "";
      const ok = await write(aendere("settings", {
        wage:config.wage, wage_lead:config.wageSL, limit_amount:config.limit, limit_on:config.limitOn
      }).eq("id", 1), true);
      if(ok) ui.formInfo = "Gespeichert.";
      render(); return true;
    }
    case "tpladd":
      (templates[Number(el.dataset.wd)] = templates[Number(el.dataset.wd)] || [])
        .push({label:"Schicht", start:"18:00", end:"02:00"});
      render(); return true;
    case "tpldel": {
      const wd = Number(el.dataset.wd), i = Number(el.dataset.i);
      const row = (templates[wd] || [])[i];
      if(!row) return true;
      ask("Die Schicht " + row.label + " am " + WD_LONG[wd] + " aus der Vorlage entfernen? "
        + "Wirksam wird das erst mit \u201eVorlagen speichern\u201c, bereits angelegte Monate bleiben unberührt.",
        "Entfernen", () => { templates[wd].splice(i, 1); render(); });
      return true;
    }
    case "savetpl": {
      const rows = [];
      for(let wd = 0; wd < 7; wd++){
        (templates[wd] || []).forEach((s, i) =>
          rows.push({weekday:wd, pos:i, label:s.label, starts:s.start, ends:s.end}));
      }
      const falsch = rows.find(z => !z.starts || !z.ends || z.starts === z.ends);
      if(falsch){ sag("Am " + WD_LONG[falsch.weekday] + " fehlt eine Zeit, oder Beginn und Ende sind gleich."); return true; }
      ui.formInfo = "";
      if(await write(sb.rpc("vorlagen_speichern", {p_vorlagen: rows}), true)) ui.formInfo = "Vorlagen gespeichert.";
      render(); return true;
    }
    case "sicherung": {
      setSync("load");
      const {data, error} = await sb.rpc("sicherung_holen");
      setSync("");
      if(error || !data){ sag("Die Sicherung konnte nicht geladen werden. " + (error ? fehlerText(error) : "")); return true; }
      dateiLaden("Rennbahn_Sicherung_" + berHeute() + ".json", JSON.stringify(data), "application/json");
      return true;
    }
    case "clearmonth":
      ask("Alle Zuteilungen in " + monthLabel(k) + " leeren? Schichten und Eintragungen bleiben."
        + zeHinweisPlan(), "Leeren", async () => {
        await write(sb.from("shifts").update({assignee:null, is_lead:false}).eq("ym", k));
        await reload();
      });
      return true;
    case "resetmonth":
      ask(monthLabel(k) + " zurücksetzen? Schichten und Zuteilungen werden neu aus den Vorlagen aufgebaut."
        + zeHinweisPlan(), "Zurücksetzen", async () => {
        if(await write(sb.rpc("monat_zuruecksetzen", {p_ym: k}))) await reload();
      });
      return true;
  }
  return false;
}

/* ============================================================
   Ziehen und Ablegen — die Reihenfolge der Personen im Team
   ============================================================ */
function onDragStart(e){
  if(rvZiehStart(e)) return;
  const griff = e.target.closest("[draggable='true'][data-drag='person']");
  if(!griff) return;
  dragData = {empId: griff.dataset.emp};
  const karte = griff.closest(".pcard");
  if(karte){
    /* Die ganze Karte als Schattenbild, nicht nur der kleine Griff */
    try{ e.dataTransfer.setDragImage(karte, 24, 18); }catch(err){}
    karte.classList.add("dragging");
  }
  try{
    e.dataTransfer.setData("text/plain", griff.dataset.emp);
    e.dataTransfer.effectAllowed = "move";
  }catch(err){}
}
function onDragEnd(){
  dragData = null;
  spurenWeg();
}

/* Nur die Ablegelinie, die beim Überfahren mitwandert */
function markenWeg(){
  document.querySelectorAll(".pcard.dropbefore, .pcard.dropafter")
    .forEach(el => el.classList.remove("dropbefore", "dropafter"));
}
/* Alles, was ein Zug am Bildschirm hinterlässt */
function spurenWeg(){
  markenWeg();
  document.querySelectorAll(".pcard.dragging").forEach(el => el.classList.remove("dragging"));
}
const rechteHaelfte = (el, x) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && x > r.left + r.width / 2;
};
/* Nur innerhalb derselben Gruppe darf abgelegt werden */
function zielKarte(e){
  if(!dragData) return null;
  const karte = e.target.closest(".pcard[data-drop='person']");
  if(!karte || karte.dataset.emp === dragData.empId) return null;
  const p = people.find(x => x.id === dragData.empId);
  const q = people.find(x => x.id === karte.dataset.emp);
  if(!p || !q || personRank(p) !== personRank(q)) return null;
  return karte;
}

function onDragOver(e){
  if(rvZiehUeber(e)) return;
  const karte = zielKarte(e);
  if(!karte) return;
  e.preventDefault();
  markenWeg();
  karte.classList.add(rechteHaelfte(karte, e.clientX) ? "dropafter" : "dropbefore");
}
async function onDrop(e){
  if(await rvAblegen(e)) return;
  const karte = zielKarte(e);
  spurenWeg();
  if(!karte) return;
  e.preventDefault();
  const von = dragData.empId;
  dragData = null;
  await dropPerson(von, karte.dataset.emp, rechteHaelfte(karte, e.clientX));
}

/* ============================================================
   Formulare
   ============================================================ */
/* Supabase lehnt ein Passwort ab: der Grund in einem deutschen Satz */
function pwFehler(error){
  const code = error && error.code, text = error && error.message || "";
  if(code === "same_password" || /different from the old/i.test(text))
    return "Das neue Passwort muss sich vom bisherigen unterscheiden.";
  if(code === "weak_password" || /weak|pwned|easy to guess/i.test(text))
    return "Dieses Passwort ist zu unsicher oder aus einem Datenleck bekannt. Bitte wähle ein anderes.";
  return text || "Das Passwort konnte nicht gespeichert werden.";
}

async function onSubmit(e){
  const form = e.target.closest("form");
  if(!form) return;
  e.preventDefault();
  const kind = "form-" + form.dataset.form;
  if(laeuft.has(kind)) return;
  laeuft.add(kind);
  try{ await formular(form, form.dataset.form); }
  catch(err){ panne(err); }
  finally{ laeuft.delete(kind); }
}

async function formular(form, kind){
  if(kind.startsWith("rv-")){ await rvFormular(form, kind); return; }
  if(kind === "login"){
    ui.authError = ""; ui.authInfo = ""; ui.authDetail = "";
    const {error} = await sb.auth.signInWithPassword({
      email: feldWert(form, "email").trim(), password: feldWert(form, "pw")
    });
    if(error){
      ui.authError = error.status === 429 ? "Zu viele Versuche. Warte ein paar Minuten und versuch es dann noch einmal."
        : error.name === "AuthRetryableFetchError" ? fehlerText(error)
        : "Anmeldung fehlgeschlagen. Prüfe E-Mail-Adresse und Passwort.";
      render(); return;
    }
    await boot();
    return;
  }

  if(kind === "reset"){
    ui.authError = ""; ui.authInfo = ""; ui.authDetail = "";
    const {error} = await sb.auth.resetPasswordForEmail(feldWert(form, "email").trim(),
      {redirectTo: location.origin + location.pathname});
    if(error) ui.authError = error.status === 429
      ? "Im Moment lassen sich keine weiteren Mails verschicken. Versuch es in einer Stunde noch einmal." : fehlerText(error);
    else ui.authInfo = "Wenn es zu dieser Adresse ein Konto gibt, ist die Mail unterwegs.";
    render(); return;
  }

  if(kind === "onboard"){
    ui.formError = "";
    const name = feldWert(form, "name").trim();
    const pw = feldWert(form, "pw"), pw2 = feldWert(form, "pw2");
    if(!name){ ui.formError = "Bitte trag deinen Vornamen ein."; render(); return; }
    if(pw.length < 8){ ui.formError = "Das Passwort braucht mindestens acht Zeichen."; render(); return; }
    if(pw !== pw2){ ui.formError = "Die beiden Passwörter stimmen nicht überein."; render(); return; }
    /* Kam die Person mit einem Startpasswort, ist das hiermit erledigt */
    const up = await sb.auth.updateUser(ui.startPw ? {password: pw, data:{start_pw:false}} : {password: pw});
    if(up.error){ ui.formError = pwFehler(up.error); render(); return; }
    const pr = await sb.from("profiles").update({name}).eq("id", me.id);
    if(pr.error){ ui.formError = fehlerText(pr.error); render(); return; }
    me.name = name;
    setupDone();
    ui.startPw = false;
    await einsteigen();
    return;
  }

  if(kind === "terms"){
    const meldung = form.querySelector(".err");
    const melde = text => { if(meldung){ meldung.textContent = text; meldung.hidden = !text; } };
    const haken = form.querySelector('[name="ok"]');
    if(!haken || !haken.checked){ melde("Bitte setz zuerst den Haken."); return; }
    const knopf = form.querySelector('button[type="submit"]');
    if(knopf) knopf.disabled = true;
    melde("");
    const r = await sb.from("terms_acceptances").insert({user_id: me.id, version: VB.fassung});
    /* 23505: schon zugestimmt, etwa in einem zweiten Fenster — auch gut */
    if(r.error && r.error.code !== "23505"){
      if(knopf) knopf.disabled = false;
      melde("Die Zustimmung konnte nicht gespeichert werden: " + fehlerText(r.error));
      return;
    }
    await einsteigen();
    return;
  }

  if(kind === "invite"){
    const e = ui.einl;
    if(e.laeuft) return;
    const gewaehlt = form.querySelector('[name="weg"]:checked');
    e.name  = feldWert(form, "name").trim().replace(/\s+/g, " ");
    e.email = feldWert(form, "email").trim();
    e.weg   = gewaehlt && gewaehlt.value === "passwort" ? "passwort" : "mail";
    e.offen = true;
    e.fehler = "";
    if(!e.name){ e.fehler = "Bitte trag einen Vornamen ein."; render(); return; }
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.email)){
      e.fehler = "Bitte trag eine gültige E-Mail-Adresse ein."; render(); return;
    }
    e.laeuft = true; e.ergebnis = null;
    render();
    const r = await zugangAnlegen(e.name, e.email, e.weg);
    e.laeuft = false;
    if(r.fehler){ e.fehler = r.fehler; render(); return; }
    e.ergebnis = {weg: r.weg === "passwort" ? "passwort" : "mail", name: r.name || e.name,
      email: r.email || e.email, passwort: r.passwort || "", erneut: !!r.erneut};
    e.name = ""; e.email = "";
    await reload();          // die neue Person steht jetzt in der Liste
    return;
  }

  if(kind === "rename"){
    const p = people.find(x => x.id === form.dataset.emp);
    if(!p || p.role === "admin") return;
    const name = feldWert(form, "name").trim();
    if(!name){ ui.formError = "Der Name darf nicht leer sein."; render(); return; }
    p.name = name;
    if(p.id === me.id) me.name = name;
    sortPeople();
    ui.renaming = null;
    ui.formError = "";
    render();
    await write(aendere("profiles", {name}).eq("id", p.id));
    return;
  }

  if(kind === "account"){
    ui.formError = ""; ui.formInfo = "";
    const name = feldWert(form, "name").trim();
    const pw = feldWert(form, "pw");
    if(!name){ ui.formError = "Der Vorname darf nicht leer sein."; render(); return; }
    if(pw && pw.length < 8){ ui.formError = "Das Passwort braucht mindestens acht Zeichen."; render(); return; }
    if(pw){
      const up = await sb.auth.updateUser({password: pw});
      if(up.error){ ui.formError = pwFehler(up.error); render(); return; }
    }
    const pr = await sb.from("profiles").update({name}).eq("id", me.id);
    if(pr.error){ ui.formError = fehlerText(pr.error); render(); return; }
    me.name = name;
    const p = people.find(x => x.id === me.id);
    if(p) p.name = name;
    ui.formInfo = pw ? "Name und Passwort gespeichert." : "Name gespeichert.";
    render(); return;
  }
}

/* Eingaben ohne Neuzeichnen übernehmen, sonst springt der Cursor */
function onInput(e){
  const t = e.target;

  if(t.dataset.ze !== undefined){ zeInput(t); return; }
  if(t.dataset.note !== undefined){
    const day = Number(t.dataset.note);
    if(monatLaedt() || !month.days[day]) return;
    const ym = month.ym, note = t.value;
    month.days[day].comment = note;
    spaeter("notiz " + ym + " " + day, () => write(aendere("days", {note}).eq("ym", ym).eq("day", day)));
    return;
  }
  if(t.dataset.soll !== undefined){
    const p = people.find(x => x.id === t.dataset.soll);
    if(!p) return;
    p.soll = Math.min(400, Math.max(0, toNum(t.value)));
    spaeter("soll " + p.id, () => write(sb.from("payroll_flags").upsert(
      {user_id:p.id, minijob:p.minijob, target_hours:p.soll}, {onConflict:"user_id"})));
    return;
  }
  if(t.dataset.cfg){ config[t.dataset.cfg] = toNum(t.value); return; }
  if(t.dataset.cfgym){
    const m = document.getElementById("w-tfm"), j = document.getElementById("w-tfj");
    if(m && j) config.timeFirstYm = j.value + "-" + m.value;
    return;
  }
  if(t.dataset.tpl !== undefined && t.dataset.f){
    const arr = templates[Number(t.dataset.tpl)];
    const row = arr && arr[Number(t.dataset.i)];
    if(row) row[t.dataset.f] = t.value;
  }
}

/* ============================================================
   Zeichnen
   ============================================================ */
function toggleTheme(){
  const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  try{ localStorage.setItem(THEME_KEY, next); }catch(e){}
}

/* Die Nutzungsvereinbarung schließen und zurück an dieselbe Stelle */
function vbZu(){
  const y = ui.helpZurueck || 0;
  ui.vbLesen = false;
  render();
  window.scrollTo(0, y);
}

/* Die Anleitung schließen und dorthin zurück, wo man vorher stand */
function hilfeZu(){
  const y = ui.helpZurueck || 0;
  ui.help = null;
  render();
  window.scrollTo(0, y);
}

function render(){
  const app = document.getElementById("app");
  const monatAlt = app.querySelector(".pl-mxs");
  const monatRoll = monatAlt ? monatAlt.scrollLeft : 0;
  const teamAlt = app.querySelector(".tm-rolle"), teamRoll = teamAlt ? teamAlt.scrollLeft : 0;
  const namenAlt = app.querySelector(".tm-namen"), namenRoll = namenAlt ? namenAlt.scrollLeft : 0;
  rvVorher();

  if(ui.screen === "error"){
    app.innerHTML = `<div class="boot"><div><p>${esc(ui.bootMsg)}</p>
      <button class="btn" data-act="neustart">Erneut versuchen</button></div></div>`;
    return;
  }
  if(ui.screen === "inaktiv"){
    app.innerHTML = `<div class="boot"><div><p>${esc(ui.bootMsg)}</p>
      <button class="btn" data-act="logout">Abmelden</button></div></div>` + viewDialog();
    return;
  }
  if(ui.screen === "boot"){ app.innerHTML = `<div class="boot">Wird geladen…</div>`; return; }
  if(ui.screen === "auth"){ app.innerHTML = viewAuth(); return; }
  if(ui.screen === "onboard"){ app.innerHTML = viewOnboard(); return; }
  if(ui.screen === "terms"){ app.innerHTML = viewTerms(); return; }
  if(!month){ app.innerHTML = `<div class="boot">Wird geladen…</div>`; return; }
  if(ui.help){ app.innerHTML = viewHelp(); return; }
  if(ui.vbLesen){ app.innerHTML = viewVbLesen(); return; }

  app.innerHTML = imBuero()
    ? viewAdmin() + viewSheet() + rvDialog() + viewDialog()
    : viewStaff() + viewDialog();

  setSync(ui.sync);
  rvNachher();

  /* Der weiche Rand an der Reiterleiste gehört nur dorthin, wo wirklich
     noch etwas kommt — sonst verblasst grundlos der letzte Reiter. */
  const reiter = app.querySelector(".tabs");
  if(reiter){
    reiter.classList.toggle("passt", reiter.scrollWidth <= reiter.clientWidth + 1);
    /* Beim Büro passen fünf Reiter nicht auf ein Handy. Nach dem Umschalten
       muss der aktive trotzdem im Bild stehen — sonst sieht man nicht, wo
       man ist. Hart gesetzt, nicht weich gescrollt: weiches Scrollen hat in
       dieser App schon einmal die Ansicht wandern lassen. */
    const aktiv = reiter.querySelector('[aria-selected="true"]');
    if(aktiv){
      /* Gemessen wird am Bildschirm, nicht über offsetLeft: das zählt ab
         dem Kopf und läge um dessen Rand daneben. Rechts bleibt so viel
         Luft, dass der Reiter nicht im weichen Rand verschwindet. */
      const a = aktiv.getBoundingClientRect(), l = reiter.getBoundingClientRect();
      if(a.right > l.right - 24) reiter.scrollLeft += a.right - l.right + 24;
      else if(a.left < l.left) reiter.scrollLeft += a.left - l.left - 12;
    }
  }

  /* Die Höhe des Kopfs als Maß: daran richten sich die mitlaufende
     Stundenübersicht und der Sprung zu einem Tag aus. */
  const kopf = app.querySelector("header.top");
  if(kopf) document.documentElement.style.setProperty("--kopf", kopf.offsetHeight + "px");

  /* Planung: die Monatsübersicht behält ihren Rollstand; nach einem
     Tipp auf eine Tageszahl steht dieser Tag oben. Hart gesetzt, nicht
     weich gescrollt, sonst wandert die Ansicht sichtbar. */
  const monatNeu = app.querySelector(".pl-mxs");
  if(monatNeu && monatRoll) monatNeu.scrollLeft = monatRoll;
  /* Team: dasselbe Blatt bleibt im Bild, auch wenn es die Gruppe wechselt */
  const teamNeu = app.querySelector(".tm-rolle");
  if(teamNeu){
    teamNeu.scrollLeft = teamRoll;
    app.querySelector(".tm-namen").scrollLeft = namenRoll;
    teamZeigen(false); teamMarke(); teamGerollt();
    teamNeu.addEventListener("scroll", teamGerollt, {passive:true});
  }
  if(ui.jumpTo){
    const tag = document.getElementById("pl-tag-" + ui.jumpTo);
    ui.jumpTo = null;
    if(tag && tag.scrollIntoView) tag.scrollIntoView({block:"start"});
  }
  const leiste = app.querySelector(".sticky-bar");
  const inhalt = app.querySelector("main");
  if(leiste && inhalt) inhalt.style.paddingBottom = (leiste.offsetHeight + 26) + "px";

  const details = app.querySelector(".checklist");
  if(details) details.addEventListener("toggle", () => { ui.checkOpen = details.open; });
  const neuePerson = app.querySelector("details.einl");
  if(neuePerson) neuePerson.addEventListener("toggle", () => { ui.einl.offen = neuePerson.open; });

  const namensfeld = app.querySelector(".renameform input");
  if(namensfeld){ namensfeld.focus(); namensfeld.select(); }

  /* Ein Dialog bekommt den Fokus auf seinen Hauptknopf: am Rechner
     bestätigt dann die Eingabetaste, und Escape bricht ab. */
  const dialogKnopf = app.querySelector(".dialog .btn.primary, .dialog .btn.zuerst");
  if(dialogKnopf) dialogKnopf.focus({preventScroll:true});
}

/* ============================================================
   Start
   ============================================================ */
function cleanUrl(){
  try{ history.replaceState({}, document.title, location.pathname); }catch(e){}
}

/* Einladungs- oder Wiederherstellungslink in eine Sitzung verwandeln.
   Jeder Fehlweg endet mit einer Meldung, die sagt, was zu tun ist. */
async function consumeLink(){
  if(linkHandled) return;   // sonst wird ein alter Anhang nach jeder Anmeldung erneut geprüft
  linkHandled = true;

  const scheitern = (text, detail) => {
    ui.authError = text;
    ui.authDetail = detail || "";
    setupDone();
    cleanUrl();
  };

  if(linkError){
    scheitern("Dieser Link ist nicht mehr gültig. Einladungs- und Passwortlinks lassen sich nur einmal öffnen. "
      + "Melde dich unten mit E-Mail und Passwort an oder fordere über \u201ePasswort vergessen\u201c einen neuen Link an.",
      "Rückmeldung des Servers: " + linkError);
    return;
  }

  if(linkType === "invite" || linkType === "recovery"){
    try{ localStorage.setItem(SETUP_KEY, "1"); }catch(e){}
  }

  if(linkAccess && linkRefresh){
    const {error} = await sb.auth.setSession({access_token:linkAccess, refresh_token:linkRefresh});
    if(error) scheitern("Der Link konnte nicht eingelöst werden. Melde dich unten mit E-Mail und Passwort an "
      + "oder fordere einen neuen Link an.", error.message);
    else cleanUrl();
    return;
  }

  if(linkCode){
    const {error} = await sb.auth.exchangeCodeForSession(linkCode);
    if(error) scheitern("Dieser Link lässt sich nur in dem Browser öffnen, in dem er angefordert wurde. "
      + "Melde dich unten mit E-Mail und Passwort an oder fordere hier einen neuen Link an.", error.message);
    else cleanUrl();
    return;
  }

  /* Bruchstück eines Links: etwas war dabei, aber nicht genug */
  if(linkType || linkAccess || linkRefresh){
    scheitern("Der Link war unvollständig — das passiert, wenn eine Mail-App ihn kürzt oder vorab öffnet. "
      + "Melde dich unten mit E-Mail und Passwort an oder fordere einen neuen Link an.",
      "im Link enthalten: " + [linkType && "type", linkAccess && "access_token", linkRefresh && "refresh_token"]
        .filter(Boolean).join(", "));
  }
}

function setupOpen(){
  try{ return localStorage.getItem(SETUP_KEY) === "1"; }catch(e){ return false; }
}
function setupDone(){
  try{ localStorage.removeItem(SETUP_KEY); }catch(e){}
}

async function boot(){
  ui.screen = "boot"; ui.bootMsg = ""; render();
  await consumeLink();

  const profile = await loadProfile();
  if(!profile){
    ui.screen = ui.bootMsg ? "error" : "auth";
    render(); return;
  }
  me = profile;

  /* Nach Einladung, Zurücksetzen oder mit einem Startpasswort zuerst
     Vorname und eigenes Passwort festlegen */
  if(setupOpen() || !me.name || ui.startPw){
    ui.screen = "onboard"; render(); return;
  }

  await einsteigen();
}

function zugangAus(){
  ui.bootMsg = "Dein Zugang ist deaktiviert. Wenn das ein Versehen ist, melde dich bei der Betriebsleitung.";
  ui.screen = "inaktiv"; render();
}

/* Der Weg in die App, sobald feststeht, wer angemeldet ist: erst die
   Nutzungsvereinbarung, falls sie noch offen ist, dann die Daten. */
async function einsteigen(){
  if(me.active === false){ zugangAus(); return; }
  if(await vbOffen()){
    ui.formError = "";
    ui.screen = "terms"; render(); return;
  }
  ui.screen = "app";
  ui.monthKey = monthKey(new Date());   // beim Öffnen immer der laufende Monat
  await reload();
  fassungPruefen();                     // im Hintergrund, hält nichts auf
}

/* Solange niemand selbst gewählt hat, folgt die App dem Gerät — auch
   wenn es abends von hell auf dunkel umschaltet. */
try{
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", e => {
    let eigene = null;
    try{ eigene = localStorage.getItem(THEME_KEY); }catch(err){}
    if(eigene !== "dark" && eigene !== "light")
      document.documentElement.setAttribute("data-theme", e.matches ? "dark" : "light");
  });
}catch(e){}

ui.monthKey = monthKey(new Date());
ui.checkOpen = window.innerWidth > 760;

document.addEventListener("click", handleClick);
document.addEventListener("submit", onSubmit);
document.addEventListener("input", onInput);
document.addEventListener("dragstart", onDragStart);
document.addEventListener("dragend", onDragEnd);
document.addEventListener("dragover", onDragOver);
document.addEventListener("drop", onDrop);
document.addEventListener("visibilitychange", () => {
  if(document.visibilityState === "hidden") sofortSpeichern();
  else nachPause();
});
window.addEventListener("pagehide", sofortSpeichern);
/* Escape schließt, was gerade über der Seite liegt — von oben nach unten */
document.addEventListener("keydown", e => {
  if(e.key !== "Escape") return;
  if(pending){ pending = null; render(); }
  else if(rv.dlg) rvZu();
  else if(ui.sheetOpen){ ui.sheetOpen = false; render(); }
  else if(ui.help) hilfeZu();
  else if(ui.vbLesen) vbZu();
  else if(ui.zeForm){ zeEditorZu(); render(); }
  else if(ui.picker || ui.editingShift){ ui.picker = null; ui.editingShift = null; render(); }
  else if(rv.sel){ rv.sel = null; render(); }
});

/* Alles vergessen und zurück zur Anmeldeseite */
function abgemeldet(){
  wartend.forEach(w => clearTimeout(w.uhr)); wartend.clear();
  pending = null;
  me = null; month = null; people = [];
  zustimmungen = null;
  rvLeeren();
  ui.help = null; ui.vbLesen = false; ui.startPw = false;
  ui.einl = {offen:false, weg:"mail", name:"", email:"", laeuft:false, fehler:"", ergebnis:null};
  setupDone();
  ui.screen = "auth"; ui.authError = ""; ui.authInfo = ""; ui.authDetail = "";
  render();
}
/* Abmelden gilt nur für dieses Gerät. Ohne "local" beendet Supabase die
   Anmeldung überall, und auf den anderen Geräten ging der Knopf danach ins
   Leere: Der Server kennt die Anmeldung nicht mehr, und die Bibliothek
   behält sie dann trotzdem. Deshalb wird sie im Fehlerfall, auch ohne
   Netz, hier von Hand entfernt. */
async function abmelden(){
  let ok = false;
  try{ ok = !(await sb.auth.signOut({scope:"local"})).error; }
  catch(e){ console.warn("Abmelden:", e); }
  if(ok) return;
  try{ localStorage.removeItem(sb.auth.storageKey); }catch(e){}
  abgemeldet();
}
sb.auth.onAuthStateChange(event => { if(event === "SIGNED_OUT") abgemeldet(); });

boot();
