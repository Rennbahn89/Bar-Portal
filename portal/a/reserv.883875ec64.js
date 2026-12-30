"use strict";

/* ============================================================
   Reservierungen und PubQuiz

   Eine Tabelle, ein Tischplan. Montag ist PubQuiz, sonntags ist zu.
   Wer „Reservierungen“ hat, arbeitet mit allen Abenden, wer nur „PubQuiz“
   hat, mit den Montagen — das entscheidet die Datenbank. Alle anderen
   sehen in „Mein Bereich“ den Abendplan ohne Kontaktdaten.

   Diese Datei wird vor app.js geladen und enthält nur Funktionen und
   ihren eigenen Zustand. Gestartet wird alles in app.js.
   ============================================================ */

/* Tische: Nummer, Form (l lang, o rund), dann x, y, Breite, Höhe — erst im
   breiten Plan (1500 × 1010), dann im schmalen fürs Handy (360 × 316).
   Neue Nummern müssen auch in der Datenbank erlaubt werden. */
const RV_TISCHE = [
  ["43",    "l", [30, 30, 125, 310],   [8, 8, 42, 122]],
  ["42",    "l", [175, 30, 125, 310],  [55, 8, 42, 122]],
  ["41",    "l", [320, 30, 125, 310],  [102, 8, 42, 122]],
  ["11/12", "",  [770, 30, 310, 185],  [184, 8, 82, 58]],
  ["13/14", "",  [770, 240, 310, 185], [184, 72, 82, 58]],
  ["17/18", "",  [330, 480, 310, 185], [78, 148, 80, 60]],
  ["15/16", "",  [665, 480, 330, 185], [164, 148, 86, 60]],
  ["21",    "",  [1185, 30, 285, 170], [282, 8, 70, 54]],
  ["22",    "o", [1200, 225, 210, 210], [274, 69, 66, 66]],
  ["23",    "o", [1260, 455, 210, 210], [286, 142, 66, 66]],
  ["34",    "o", [30, 740, 240, 240],   [8, 230, 78, 78]],
  ["33",    "o", [430, 740, 240, 240],  [97, 230, 78, 78]],
  ["32",    "o", [830, 740, 240, 240],  [186, 230, 78, 78]],
  ["31",    "o", [1230, 740, 240, 240], [274, 230, 78, 78]]
];
const RV_SPALTEN = "id,tag,zeit,art,name,personen,status,tische,email,telefon,nachricht,notiz,quelle,abgesagt_von,post";
const RV_POSTFACH = "reservierungen.rennbahn@googlemail.com";

const rv = {
  liste: [],        // Reservierungen, wenn man sie bearbeiten darf
  plan: [],         // sonst: was die Datenbank allen im Team zeigt
  sperren: {},      // {tag: grund}
  fehler: "",
  tag: "",          // gewählter Abend
  sel: null,        // ausgewählte Reservierung
  dlg: null,        // offener Dialog {art, …}
  info: ""          // Rückmeldung nach einer Aktion
};
function rvLeeren(){ rv.liste = []; rv.plan = []; rv.sperren = {}; rv.fehler = ""; rv.tag = ""; rv.sel = null; rv.dlg = null; rv.info = ""; }

const darfReserv = () => isAdmin() || !!(me && me.active !== false && me.can_reserve);
const darfTische = () => darfReserv() || !!(me && me.active !== false && me.can_quiz);
const rvBearbeitet = () => imBuero() && darfTische();

/* ------------------------------------------------------------
   Tage
   ------------------------------------------------------------ */
const rvYmd = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const rvDat = t => new Date(t + "T12:00");
/* Bis 5 Uhr früh gehört die Nacht noch zum Vorabend */
const rvHeute = () => new Intl.DateTimeFormat("en-CA", {timeZone:"Europe/Berlin"}).format(new Date(Date.now() - 5 * 36e5));
const rvQuiz = t => rvDat(t).getDay() === 1;
const rvLang = t => { const d = rvDat(t); return WD_LONG[d.getDay()] + ", " + d.getDate() + ". " + MONTHS[d.getMonth()]; };
const rvKurz = t => { const d = rvDat(t); return WD_SHORT[d.getDay()] + " " + d.getDate() + "." + (d.getMonth() + 1) + "."; };
const rvPers = n => mz(n, "Person", "Personen");

/* Die Abende der Leiste: die nächsten zwei Wochen, für den Quizmaster die
   nächsten acht Montage. Weiter entfernte kommen dazu, wenn es dort etwas gibt. */
function rvTage(){
  const nurQuiz = rvBearbeitet() && !darfReserv();
  const tage = new Set(), d = rvDat(rvHeute());
  while(tage.size < (nurQuiz ? 8 : 14)){
    if(nurQuiz ? d.getDay() === 1 : d.getDay() !== 0) tage.add(rvYmd(d));
    d.setDate(d.getDate() + 1);
  }
  rvAlle().forEach(r => { if(r.tag >= rvHeute()) tage.add(r.tag); });
  if(rv.tag) tage.add(rv.tag);
  return [...tage].sort();
}

/* ------------------------------------------------------------
   Daten
   ------------------------------------------------------------ */
/* Läuft neben dem übrigen Laden her. Geht hier etwas schief, bleibt nur
   dieser Bereich leer, Dienstplan und Zeiten sind nicht betroffen. */
async function rvHolen(){
  try{
    if(!rvBearbeitet()){
      const r = await sb.rpc("abendplan");
      if(r.error) throw r.error;
      return {plan: r.data || []};
    }
    const ab = rvDat(rvHeute()); ab.setDate(ab.getDate() - 1);
    const [a, s] = await Promise.all([
      sb.from("reservierungen").select(RV_SPALTEN).gte("tag", rvYmd(ab)).order("tag").order("zeit").limit(1000),
      sb.from("reservierung_sperren").select("tag,grund").gte("tag", rvYmd(ab))
    ]);
    if(a.error || s.error) throw a.error || s.error;
    return {liste: a.data || [], sperren: s.data || []};
  }catch(e){ console.warn("Reservierungen:", e); return {fehler: fehlerText(e)}; }
}
function rvUebernehmen(x){
  rv.fehler = x.fehler || "";
  if(x.fehler) return;
  rv.liste = x.liste || [];
  rv.plan = (x.plan || []).map((r, i) => Object.assign({id:"p" + i, status:"ok", art: rvQuiz(r.tag) ? "quiz" : "normal"}, r));
  rv.sperren = {};
  (x.sperren || []).forEach(s => { rv.sperren[s.tag] = s.grund || ""; });
  if(!rv.tag || rv.tag < rvHeute()) rv.tag = rvTage()[0];
  if(rv.sel && !rvGet(rv.sel)) rv.sel = null;
}
const rvAlle  = () => rvBearbeitet() ? rv.liste.filter(r => r.status !== "ab") : rv.plan;
const rvGet   = id => rvAlle().find(r => r.id === id);
const rvNeue  = () => rvBearbeitet() ? rv.liste.filter(r => r.status === "neu" && r.tag >= rvHeute()) : [];
const rvAbend = () => rvAlle().filter(r => r.tag === rv.tag).sort((a, b) => (a.zeit + a.name).localeCompare(b.zeit + b.name));
const rvAm    = nr => rvAbend().filter(r => r.tische.includes(nr));
const rvTischText = r => !r.tische.length ? ""
  : (r.tische.length > 1 ? "Tische " : "Tisch ") + r.tische.slice().sort((a, b) => parseInt(a) - parseInt(b)).join(", ");
/* Auf dem Tisch steht der Nachname, beim Quiz der Teamname */
const rvTischName = r => r.art === "quiz" ? r.name : r.name.split(" ").pop();

/* ------------------------------------------------------------
   Ansicht
   ------------------------------------------------------------ */
function rvReiterName(){
  const n = rvNeue().length;
  return (darfReserv() ? "Reservierungen" : "PubQuiz") + (n ? " (" + n + ")" : "");
}

function rvTischplan(){
  const tippbar = rvBearbeitet();
  return `<div class="rv-plan" role="group" aria-label="Tischplan">${RV_TISCHE.map(([nr, form, breit, schmal]) => {
    const g = rvAm(nr);
    const farbe = g.some(r => r.id === rv.sel) ? "rv-sel" : g.some(r => r.status === "neu") ? "rv-offen" : g.length ? "rv-zu" : "";
    const lage = breit.map((v, i) => `--${"xywh"[i]}:${(v / (i % 2 ? 10.1 : 15)).toFixed(2)}%`)
      .concat(schmal.map((v, i) => `--k${"xywh"[i]}:${(v / (i % 2 ? 3.16 : 3.6)).toFixed(2)}%`)).join(";");
    const innen = g.length > 1
      ? g.slice(0, 2).map(r => `<span class="rv-zwei"><b>${esc(rvTischName(r))}</b>${r.personen}</span>`).join("")
        + (g.length > 2 ? `<small>+${g.length - 2}</small>` : "")
      : g.length ? `<b>${esc(rvTischName(g[0]))}</b><span>${g[0].personen} P.</span><small><i>Tisch </i>${nr}</small>` : nr;
    const vor = "Tisch " + nr + (g.length ? ": " + g.map(r => r.name + ", " + rvPers(r.personen)).join(" und ") : ", frei");
    const art = `class="rv-t ${form ? "rv-" + form : ""} ${farbe}" style="${lage}"`;
    return tippbar ? `<button ${art} data-act="rv-tisch" data-t="${nr}" aria-label="${esc(vor)}">${innen}</button>`
      : `<div ${art} role="img" aria-label="${esc(vor)}">${innen}</div>`;
  }).join("")}</div>`;
}

function rvTagleiste(){
  const neu = rvNeue();
  return `<div class="rv-tage" role="group" aria-label="Abend wählen">${rvTage().map(t => {
    const d = rvDat(t), n = neu.filter(r => r.tag === t).length, zu = t in rv.sperren;
    return `<button data-act="rv-tag" data-tag="${t}" aria-pressed="${t === rv.tag}"${zu ? ` class="rv-tzu"` : ""}>${
      WD_SHORT[d.getDay()]} ${d.getDate()}.<span>${zu ? "gesperrt" : d.getDay() === 1 ? "PubQuiz" : MONTHS[d.getMonth()].slice(0, 3)}</span>${
      n ? `<em title="${mz(n, "neue Anfrage", "neue Anfragen")}">${n}</em>` : ""}</button>`;
  }).join("")}</div>`;
}

function rvListe(){
  const alle = rvAbend(), bearb = rvBearbeitet();
  if(!alle.length) return `<p class="rv-leer">Für diesen Abend ist noch nichts reserviert.</p>`;
  return `<div class="card rv-liste">${alle.map(r => {
    const innen = `<b>${esc(r.zeit)}</b><span><b>${esc(r.name)}</b><small>${rvPers(r.personen)}${
      r.status === "neu" ? ", noch nicht beantwortet" : ""}</small>${r.notiz ? `<small class="rv-notiz">${esc(r.notiz)}</small>` : ""}</span>
      <span class="${r.tische.length ? "" : "rv-ohne"}">${rvTischText(r) || "ohne Tisch"}</span>`;
    return bearb ? `<button data-act="rv-wahl" data-id="${r.id}">${innen}</button>` : `<div>${innen}</div>`;
  }).join("")}</div>`;
}

function rvAuswahl(){
  const r = rv.sel && rvGet(rv.sel);
  if(!r) return "";
  const neu = r.status === "neu";
  const tel = r.telefon ? `<a href="tel:${esc(r.telefon.replace(/[^\d+]/g, ""))}">${esc(r.telefon)}</a>` : "";
  const mail = r.email ? `<a href="mailto:${esc(r.email)}">${esc(r.email)}</a>` : "";
  return `<div class="card rv-dock">
    <div class="rv-kopf"><div class="grow"><h2>${esc(r.name)}</h2>
      <p class="muted small">${rvPers(r.personen)}, ${rvKurz(r.tag)} um ${esc(r.zeit)} Uhr</p></div>
      <button class="iconbtn" data-act="rv-zu" aria-label="Auswahl schließen">${IC_ZU}</button></div>
    ${tel || mail ? `<p class="small rv-kontakt">${[tel, mail].filter(Boolean).join("<br>")}</p>` : ""}
    ${r.nachricht ? `<p class="rv-nachricht">${esc(r.nachricht)}</p>` : ""}
    ${r.notiz ? `<p class="small rv-notiz">Notiz: ${esc(r.notiz)}</p>` : ""}
    <p class="rv-stand">${rvTischText(r) || "Tippe im Plan auf einen oder mehrere Tische."}</p>
    <div class="rv-knoepfe">${neu
      ? `<button class="btn primary" data-act="rv-ja">Zusagen</button><button class="btn danger" data-act="rv-nein">Absagen</button>`
      : `<button class="btn primary" data-act="rv-zu">Fertig</button><button class="btn danger" data-act="rv-raus">Austragen</button>`}
      <button class="btn" data-act="rv-edit">Bearbeiten</button>
      ${!neu && (r.post === "aus" || r.post === "fehler") ? `<button class="btn" data-act="rv-post">Zusage noch einmal öffnen</button>` : ""}</div>
  </div>`;
}

/* Kopf des gewählten Abends mit Plan und Liste: gleich für alle */
function rvAbendHtml(){
  const alle = rvAbend(), bearb = rvBearbeitet(), zu = rv.tag in rv.sperren;
  const ja = alle.filter(r => r.status === "ok"), frei = RV_TISCHE.filter(t => !rvAm(t[0]).length).length;
  const weg = bearb ? rv.liste.filter(r => r.tag === rv.tag && r.status === "ab" && r.abgesagt_von === "gast") : [];
  return `${rvTagleiste()}
    <div class="rv-abend"><h2>${rvLang(rv.tag)}</h2>
      <p class="muted small">${rvPers(ja.reduce((s, r) => s + r.personen, 0))}${bearb ? " zugesagt" : ""}, ${frei} von ${RV_TISCHE.length} Tischen frei</p></div>
    ${zu ? `<div class="banner info rv-gesperrt"><span>Gesperrt${rv.sperren[rv.tag] ? ": " + esc(rv.sperren[rv.tag]) : ""}. Auf der Website kann niemand mehr für diesen Abend anfragen.</span>
      <button class="btn sm" data-act="rv-oeffnen">Wieder öffnen</button></div>` : ""}
    ${rvTischplan()}
    <p class="legend rv-leg"><span><i></i>Frei</span>${bearb ? `<span><i class="lg-chg"></i>Noch nicht beantwortet</span>` : ""}<span><i class="lg-ok"></i>${bearb ? "Zugesagt" : "Reserviert"}</span></p>
    <div class="rv-ueber"><h2>Wer kommt an diesem Abend?</h2>${bearb ? `<span class="grow"></span>
      ${zu ? "" : `<button class="btn sm" data-act="rv-sperren">Abend sperren</button>`}
      <button class="btn sm" data-act="rv-druck">Drucken</button>` : ""}</div>
    ${rvListe()}
    ${weg.length ? `<p class="nb">Vom Gast abgesagt: ${weg.map(r => esc(r.name) + " (" + rvPers(r.personen) + ")").join(", ")}</p>` : ""}`;
}

function viewReserv(){
  if(rv.fehler) return `<h1 class="seite-t">Reservierungen</h1><div class="banner bad">Die Reservierungen konnten nicht geladen werden. ${esc(rv.fehler)}</div>`;
  if(!rvBearbeitet()) return `<div class="rv-rechts">${rvAbendHtml()}</div>`;
  const neu = rvNeue();
  return `
  <div class="rv-top"><h1 class="seite-t">${darfReserv() ? "Reservierungen" : "PubQuiz"}</h1><span class="grow"></span>
    <button class="btn" data-act="rv-neu">Selbst eintragen</button></div>
  ${rv.info ? `<div class="banner ok" role="status">${esc(rv.info)}</div>` : ""}
  ${ui.formError ? `<div class="banner bad" role="alert">${esc(ui.formError)}</div>` : ""}
  <div class="rv-raster">
    <section class="rv-links" aria-label="Neue Anfragen">
      <h2>Neue Anfragen${neu.length ? " (" + neu.length + ")" : ""}</h2>
      ${neu.length ? neu.map(r => `<button class="card rv-anfrage" draggable="true" data-drag="reserv" data-act="rv-wahl" data-id="${r.id}" aria-pressed="${r.id === rv.sel}">
        <span class="rv-z"><b>${esc(r.name)}</b><b>${r.personen} P.</b></span>
        <span class="muted small">${rvKurz(r.tag)} um ${esc(r.zeit)} Uhr${r.art === "quiz" ? ", PubQuiz" : ""}${r.tische.length ? ", " + rvTischText(r) : ""}</span>
        ${r.nachricht ? `<span class="rv-text">${esc(r.nachricht)}</span>` : ""}</button>`).join("")
        : `<p class="rv-leer">Alles beantwortet. Neue Anfragen von der Website erscheinen hier.</p>`}
    </section>
    <section class="rv-rechts" aria-label="Abend">${rvAbendHtml()}</section>
  </div>`;
}

/* Am Rechner steht die Auswahl links über den Anfragen, am Handy unter dem
   Plan am unteren Rand. Die Leiste der Tage behält ihren Rollstand. */
const rvBreit = window.matchMedia("(min-width:960px)");
let rvRoll = 0;
function rvVorher(){ const l = document.querySelector(".rv-tage"); if(l) rvRoll = l.scrollLeft; }
function rvNachher(){
  const leiste = document.querySelector(".rv-tage");
  if(!leiste) return;
  leiste.scrollLeft = rvRoll;
  const an = leiste.querySelector('[aria-pressed="true"]');
  if(an){
    const a = an.getBoundingClientRect(), l = leiste.getBoundingClientRect();
    if(a.right > l.right || a.left < l.left) leiste.scrollLeft += a.left - l.left - 12;
  }
  const html = rvBearbeitet() ? rvAuswahl() : "";
  if(!html) return;
  if(rvBreit.matches) document.querySelector(".rv-links").insertAdjacentHTML("afterbegin", html);
  else document.querySelector(".rv-leg").insertAdjacentHTML("afterend", html);
}
rvBreit.addEventListener("change", () => { if(document.querySelector(".rv-tage") && !rv.dlg) render(); });

/* ------------------------------------------------------------
   Dialoge
   ------------------------------------------------------------ */
function rvMailText(r, ja){
  const v = r.art === "quiz" ? "„" + r.name + "“" : r.name.split(" ")[0], wann = rvLang(r.tag) + " um " + r.zeit + " Uhr";
  return ja
    ? `Hallo ${v},\n\neure Reservierung steht: ${wann}, ${rvPers(r.personen)}.\n\nFalls sich etwas ändert, gebt uns bitte kurz Bescheid.\n\nBis bald in der Bar Rennbahn!`
    : r.status === "ok"
    ? `Hallo ${v},\n\nleider müssen wir eure Reservierung für ${wann} absagen.\n\nDas tut uns sehr leid. Vielleicht klappt es an einem anderen Abend, wir würden uns freuen.\n\nEure Bar Rennbahn`
    : `Hallo ${v},\n\ndanke für eure Anfrage. Leider sind wir am ${wann} schon voll und können euch keinen Tisch zusagen.\n\nVielleicht klappt es an einem anderen Abend, wir würden uns freuen.\n\nEure Bar Rennbahn`;
}
const rvMailto = d => "mailto:" + encodeURIComponent(d.an) + "?subject=" + encodeURIComponent(d.betreff)
  + "&body=" + encodeURIComponent(d.text.replace(/\n/g, "\r\n"));

function rvDialog(){
  const d = rv.dlg;
  if(!d) return "";
  const huelle = (titel, innen) => `<div class="overlay"><div class="card dialog rv-dlg" role="dialog" aria-modal="true" aria-label="${esc(titel)}">
    <h2>${esc(titel)}</h2>${innen}</div></div>`;
  const abbrechen = `<button class="btn" type="button" data-act="rv-dlg-zu">Abbrechen</button>`;
  const fehler = d.fehler ? `<p class="err" role="alert">${esc(d.fehler)}</p>` : "";
  const r = d.id && rvGet(d.id);

  if(d.art === "form"){
    const w = d.werte, quiz = w.tag && rvQuiz(w.tag);
    return huelle(d.id ? "Reservierung bearbeiten" : "Reservierung eintragen", `
      ${d.tisch ? `<p class="muted">Tisch ${esc(d.tisch)} wird gleich zugewiesen.</p>` : ""}
      <form class="stack" data-form="rv-form">
        <div><label class="lbl" for="rv-n">${quiz ? "Teamname" : "Name"}</label>
          <input class="field" id="rv-n" name="name" maxlength="60" value="${esc(w.name)}" autocomplete="off"></div>
        <div class="two-col">
          <div><label class="lbl" for="rv-p">Personen</label>
            <input class="field" id="rv-p" name="personen" type="number" inputmode="numeric" min="1" max="300" value="${esc(w.personen)}"></div>
          <div><label class="lbl" for="rv-z">Uhrzeit</label>
            <input class="field" id="rv-z" name="zeit" type="time" value="${esc(w.zeit)}"></div>
        </div>
        <div><label class="lbl" for="rv-d">Datum</label>
          <input class="field" id="rv-d" name="tag" type="date" min="${rvHeute()}" value="${esc(w.tag)}"></div>
        <div><label class="lbl" for="rv-f">Telefon (freiwillig)</label>
          <input class="field" id="rv-f" name="telefon" type="tel" maxlength="40" value="${esc(w.telefon)}" autocomplete="off"></div>
        <div><label class="lbl" for="rv-o">Notiz für das Team (freiwillig)</label>
          <input class="field" id="rv-o" name="notiz" maxlength="300" value="${esc(w.notiz)}" autocomplete="off">
          <p class="nb">Die Notiz sehen alle im Team.</p></div>
        ${fehler}
        <div class="row">${abbrechen}<button class="btn primary" type="submit">Speichern</button></div>
      </form>`);
  }
  if(d.art === "mail" && r) return huelle((d.ja ? "Zusage an " : "Absage an ") + r.name, `
      <form class="stack" data-form="rv-mail">
        ${d.ja && !r.tische.length ? `<p class="muted">Es ist noch kein Tisch zugewiesen. Das geht auch später.</p>` : ""}
        ${d.ja && r.personen >= 15 ? `<p class="muted">Ab 15 Personen bittet ihr um 10 € Anzahlung pro Person, hier ${r.personen * 10} €. Schreib am besten dazu, wohin sie gehen soll.</p>` : ""}
        <div><label class="lbl" for="rv-m">Mail an ${esc(r.email)}</label>
          <textarea class="field" id="rv-m" name="text" rows="11" maxlength="3000">${esc(d.text)}</textarea>
          ${d.ja ? `<p class="nb">Der Link, mit dem Gäste selbst absagen können, kommt automatisch darunter.</p>` : ""}</div>
        ${fehler}
        <div class="row">${abbrechen}<button class="btn primary" type="submit">${d.ja ? "Zusagen" : "Absagen"}</button></div>
      </form>`);
  if(d.art === "selbst") return huelle("Mail bitte selbst schicken", `
      <p>${d.grund === "fehler" ? "Gespeichert, aber die Mail ging nicht raus." : "Gespeichert. Der automatische Mailversand ist noch nicht eingerichtet."}
        Schick sie bitte selbst an <b>${esc(d.an)}</b>, am besten aus dem Reservierungspostfach.</p>
      <textarea class="field" id="rv-kopie" rows="9" readonly aria-label="Text der Mail">${esc(d.text)}</textarea>
      <div class="row"><button class="btn" data-act="rv-kopieren">Text kopieren</button>
        <a class="btn" href="${esc(rvMailto(d))}">Mail öffnen</a><button class="btn primary" data-act="rv-dlg-zu">Fertig</button></div>`);
  if(d.art === "belegt" && r){
    const da = rvAm(d.tisch).filter(x => x.id !== r.id);
    return huelle("Tisch " + d.tisch + " ist schon vergeben", `
      <p>Dort ${da.length > 1 ? "sitzen" : "sitzt"} ${esc(da.map(x => x.name).join(" und "))} mit ${rvPers(da.reduce((s, x) => s + x.personen, 0))}.</p>
      <div class="rv-stapel"><button class="btn primary" data-act="rv-teilen">Beide an diesen Tisch</button>
        <button class="btn" data-act="rv-nehmen">Tisch an ${esc(rvTischName(r))} geben</button>
        ${da[0] ? `<button class="btn" data-act="rv-wahl" data-id="${da[0].id}">${esc(rvTischName(da[0]))} öffnen</button>` : ""}${abbrechen}</div>`);
  }
  if(d.art === "raus" && r) return huelle(r.name + " austragen", `
      <p>Die Tische werden wieder frei.</p>
      <div class="rv-stapel"><button class="btn primary" data-act="rv-raus-gast">Der Gast hat abgesagt</button>
        ${r.email ? `<button class="btn" data-act="rv-raus-wir">Wir müssen absagen (mit Mail)</button>` : ""}${abbrechen}</div>`);
  if(d.art === "sperren") return huelle(rvLang(rv.tag) + " sperren", `
      <form class="stack" data-form="rv-sperren">
        <p class="muted">Auf der Website kann dann niemand mehr für diesen Abend anfragen. Bestehende Reservierungen bleiben, und ihr könnt weiter selbst eintragen.</p>
        <div><label class="lbl" for="rv-g">Grund (freiwillig, nur intern)</label>
          <input class="field" id="rv-g" name="grund" maxlength="100" placeholder="zum Beispiel geschlossene Gesellschaft" autocomplete="off"></div>
        ${fehler}
        <div class="row">${abbrechen}<button class="btn primary" type="submit">Sperren</button></div>
      </form>`);
  return "";
}

/* ------------------------------------------------------------
   Aktionen
   ------------------------------------------------------------ */
const rvZu = () => { rv.dlg = null; render(); };
function rvWaehlen(id, hin){
  const r = rvGet(id);
  if(!r) return;
  rv.sel = id; rv.tag = r.tag; rv.dlg = null; rv.info = "";
  render();
  if(hin && !rvBreit.matches){
    const ziel = document.querySelector(".rv-rechts");
    if(ziel) ziel.scrollIntoView({block:"start"});
  }
}
const rvTischeSpeichern = r => write(aendere("reservierungen", {tische:r.tische}).eq("id", r.id));

async function rvTisch(nr, r){
  if(r.tische.includes(nr)) r.tische = r.tische.filter(x => x !== nr);
  else if(rvAm(nr).some(x => x.id !== r.id)){ rv.dlg = {art:"belegt", id:r.id, tisch:nr}; render(); return; }
  else r.tische = r.tische.concat(nr);
  render();
  await rvTischeSpeichern(r);
}

async function rvClick(act, el){
  if(act.slice(0, 3) !== "rv-") return false;
  const r = rv.sel && rvGet(rv.sel);
  switch(act){
    case "rv-tag": rv.tag = el.dataset.tag; rv.info = ""; if(r && r.tag !== rv.tag) rv.sel = null; render(); return true;
    case "rv-dlg-zu": rvZu(); return true;
  }
  if(!rvBearbeitet()) return true;
  switch(act){
    case "rv-wahl": rvWaehlen(el.dataset.id, el.classList.contains("rv-anfrage")); return true;
    case "rv-zu": rv.sel = null; render(); return true;
    case "rv-neu": rvFormAuf(null, null); return true;
    case "rv-edit": if(r) rvFormAuf(r, null); return true;
    case "rv-tisch": {
      const nr = el.dataset.t;
      rv.info = "";
      if(r && r.tag === rv.tag) await rvTisch(nr, r);
      else if(rvAm(nr).length) rvWaehlen(rvAm(nr)[0].id);
      else rvFormAuf(null, nr);
      return true;
    }
    case "rv-teilen": case "rv-nehmen": {
      const d = rv.dlg; rv.dlg = null;
      if(!d || !r || !d.tisch){ render(); return true; }
      const andere = act === "rv-nehmen" ? rvAm(d.tisch).filter(x => x.id !== r.id) : [];
      andere.forEach(x => { x.tische = x.tische.filter(t => t !== d.tisch); });
      if(!r.tische.includes(d.tisch)) r.tische = r.tische.concat(d.tisch);
      const ohne = andere.filter(x => !x.tische.length).map(x => x.name);
      if(ohne.length) rv.info = ohne.join(" und ") + (ohne.length > 1 ? " haben" : " hat") + " jetzt keinen Tisch mehr.";
      render();
      for(const x of andere) await rvTischeSpeichern(x);
      await rvTischeSpeichern(r);
      return true;
    }
    case "rv-ja": case "rv-nein": case "rv-raus-wir":
      if(!r) return true;
      if(!r.email){ await rvOhneMail(r, act === "rv-ja" ? "ok" : "ab"); return true; }
      rv.dlg = {art:"mail", id:r.id, ja: act === "rv-ja", text: rvMailText(r, act === "rv-ja")};
      render(); return true;
    case "rv-raus": if(r){ rv.dlg = {art:"raus", id:r.id}; render(); } return true;
    case "rv-raus-gast": if(r) await rvOhneMail(r, "ab"); return true;
    case "rv-post": {
      if(!r) return true;
      const {data, error} = await sb.from("reservierungen").select("schluessel").eq("id", r.id).single();
      if(error){ ui.formError = fehlerText(error); render(); return true; }
      rv.dlg = {art:"selbst", grund:r.post, an:r.email, betreff:"Eure Reservierung für " + rvLang(r.tag) + " in der Bar Rennbahn",
        text: rvMailText(r, true) + "\n\nIhr könnt doch nicht kommen? Hier könnt ihr absagen:\nhttps://bar-rennbahn.de/#absagen-" + data.schluessel};
      render(); return true;
    }
    case "rv-kopieren": {
      const feld = document.getElementById("rv-kopie");
      try{ await navigator.clipboard.writeText(rv.dlg.text); el.textContent = "Kopiert"; }
      catch(e){ if(feld){ feld.focus(); feld.select(); } }
      return true;
    }
    case "rv-sperren": rv.dlg = {art:"sperren"}; render(); return true;
    case "rv-oeffnen": {
      const tag = rv.tag;
      delete rv.sperren[tag]; render();
      await write(sb.from("reservierung_sperren").delete({count:"exact"}).eq("tag", tag));
      return true;
    }
    case "rv-druck": rvDrucken(); return true;
  }
  return true;
}

/* Zu- oder Absage bei Einträgen ohne Mailadresse, oder wenn der Gast selbst abgesagt hat */
async function rvOhneMail(r, status){
  rv.dlg = null; rv.sel = null;
  r.status = status;
  if(status === "ab"){ r.tische = []; r.abgesagt_von = "team"; }
  rv.info = r.name + (status === "ok" ? " ist zugesagt." : " ist ausgetragen.");
  render();
  await write(aendere("reservierungen", {status}).eq("id", r.id));
}

function rvFormAuf(r, tisch){
  const montag = !darfReserv();   // der Quizmaster trägt nur Montage ein
  const tag = r ? r.tag : montag && !rvQuiz(rv.tag) ? rvTage()[0] : rv.tag;
  rv.info = "";
  rv.dlg = {art:"form", id: r ? r.id : null, tisch, fehler:"",
    werte: r ? {name:r.name, personen:r.personen, zeit:r.zeit, tag, telefon:r.telefon || "", notiz:r.notiz}
             : {name:"", personen:"", zeit:"19:00", tag, telefon:"", notiz:""}};
  render();
  const feld = document.getElementById("rv-n");
  if(feld) feld.focus();
}

/* Nur die Felder der Formulare; app.js reicht alles weiter, was mit rv- beginnt */
async function rvFormular(form, kind){
  const d = rv.dlg;
  if(!d) return;
  const knopf = form.querySelector('[type="submit"]');
  const nein = text => { d.fehler = text; render(); };

  if(kind === "rv-form"){
    const w = d.werte = {name: feldWert(form, "name").trim().replace(/\s+/g, " "), personen: feldWert(form, "personen"),
      zeit: feldWert(form, "zeit").slice(0, 5), tag: feldWert(form, "tag"), telefon: feldWert(form, "telefon").trim(), notiz: feldWert(form, "notiz").trim()};
    const personen = Math.floor(Number(w.personen));
    if(!w.name || !(personen > 0) || !w.zeit || !/^\d{4}-\d\d-\d\d$/.test(w.tag)) return nein("Bitte Name, Personen, Uhrzeit und Datum ausfüllen.");
    if(personen > 300) return nein("Bitte prüf die Personenzahl.");
    if(rvDat(w.tag).getDay() === 0) return nein("Sonntags ist geschlossen. Bitte wähl einen anderen Tag.");
    if(!darfReserv() && !rvQuiz(w.tag)) return nein("Mit der Rolle PubQuiz kannst du nur Montage eintragen.");
    const satz = {name:w.name, personen, zeit:w.zeit, tag:w.tag, telefon:w.telefon || null, notiz:w.notiz};
    if(knopf) knopf.disabled = true;
    if(!d.id && d.tisch && w.tag === rv.tag) satz.tische = [d.tisch];
    const {data, error} = d.id
      ? await sb.from("reservierungen").update(satz).eq("id", d.id).select(RV_SPALTEN).maybeSingle()
      : await sb.from("reservierungen").insert(satz).select(RV_SPALTEN).single();
    if(error || !data) return nein(error ? fehlerText(error) : "Jemand hat das inzwischen geändert. Lade bitte neu.");
    const alt = rv.liste.find(x => x.id === data.id), umgezogen = alt && alt.tag !== data.tag && alt.tische.length;
    rv.liste = rv.liste.filter(x => x.id !== data.id).concat(data);
    rvWaehlen(data.id);
    rv.info = umgezogen ? "Neuer Abend gespeichert. Bitte weise die Tische neu zu." : d.id ? "Gespeichert." : data.name + " ist eingetragen.";
    render(); return;
  }

  if(kind === "rv-mail"){
    const r = rvGet(d.id), text = feldWert(form, "text").trim();
    d.text = text;
    if(!r) return rvZu();
    if(!text) return nein("Der Text ist leer.");
    if(knopf){ knopf.disabled = true; knopf.textContent = "Wird gesendet…"; }
    let res;
    try{ res = await sb.functions.invoke("reservierung-mail", {body:{id:r.id, zusage:d.ja, text}}); }
    catch(e){ return nein("Der Server ist nicht erreichbar. Prüf deine Verbindung und versuch es noch einmal."); }
    let antwort = res.data;
    if(res.error){
      try{ antwort = await res.error.context.json(); }catch(e){ antwort = null; }
      return nein(antwort && antwort.fehler ? String(antwort.fehler) : "Das hat nicht geklappt. Versuch es noch einmal.");
    }
    if(!antwort || antwort.ok !== true) return nein("Unerwartete Antwort des Servers.");
    const x = rv.liste.find(y => y.id === r.id);
    if(x){ x.status = d.ja ? "ok" : "ab"; x.post = antwort.mail; if(!d.ja){ x.tische = []; x.abgesagt_von = "team"; } }
    rv.sel = null; rv.dlg = null;
    if(antwort.mail === "aus" || antwort.mail === "fehler")
      rv.dlg = {art:"selbst", grund:antwort.mail, an:antwort.an, betreff:antwort.betreff, text:antwort.text};
    rv.info = r.name + (d.ja ? " ist zugesagt." : " ist abgesagt.") + (antwort.mail === "raus" ? " Die Mail ist unterwegs." : "");
    render(); return;
  }

  if(kind === "rv-sperren"){
    const tag = rv.tag, grund = feldWert(form, "grund").trim();
    rv.sperren[tag] = grund; rv.dlg = null; render();
    await write(sb.from("reservierung_sperren").insert({tag, grund}));
  }
}

/* Ziehen am Rechner: eine Anfrage auf einen Tisch legen */
function rvZiehStart(e){
  const karte = e.target.closest && e.target.closest("[data-drag='reserv']");
  if(!karte) return false;
  dragData = {res: karte.dataset.id};
  try{ e.dataTransfer.setData("text/plain", karte.dataset.id); e.dataTransfer.effectAllowed = "move"; }catch(err){}
  const r = rvGet(karte.dataset.id);
  if(r && r.tag !== rv.tag) setTimeout(() => { rv.tag = r.tag; rv.sel = null; render(); }, 0);
  return true;
}
function rvZiehUeber(e){
  if(!dragData || !dragData.res) return false;
  const t = e.target.closest(".rv-t");
  document.querySelectorAll(".rv-t.rv-hier").forEach(x => { if(x !== t) x.classList.remove("rv-hier"); });
  if(t){ e.preventDefault(); t.classList.add("rv-hier"); }
  return true;
}
async function rvAblegen(e){
  if(!dragData || !dragData.res) return false;
  const r = rvGet(dragData.res), t = e.target.closest(".rv-t");
  dragData = null;
  if(!t || !r) return true;
  e.preventDefault();
  rv.sel = r.id; rv.tag = r.tag; rv.info = "";
  if(r.tische.includes(t.dataset.t)) render(); else await rvTisch(t.dataset.t, r);
  return true;
}

function rvDrucken(){
  const alle = rvAbend().filter(r => r.status === "ok");
  document.getElementById("printRoot").innerHTML = `<div class="sheet">
    <h1>${rvQuiz(rv.tag) ? "PubQuiz" : "Reservierungen"} am ${esc(rvLang(rv.tag))}</h1>
    <p class="pd-sub">Bar Rennbahn Schwabing · Stand ${new Date().toLocaleString("de-DE", {dateStyle:"short", timeStyle:"short"})}</p>
    <table><thead><tr><th style="width:52px">Zeit</th><th>Name</th><th style="width:64px">Personen</th><th style="width:120px">Tisch</th></tr></thead>
    <tbody>${alle.map(r => `<tr class="pd-start"><td class="pd-time">${esc(r.zeit)}</td><td class="pd-who">${esc(r.name)}${
      r.notiz ? `<br><small>${esc(r.notiz)}</small>` : ""}</td><td>${r.personen}</td><td>${esc(r.tische.join(", ") || "offen")}</td></tr>`).join("")
      || `<tr><td colspan="4">Noch keine zugesagten Reservierungen.</td></tr>`}</tbody></table>
    <div class="pd-sum"><b>Zusammen:</b> ${rvPers(alle.reduce((s, r) => s + r.personen, 0))}</div></div>`;
  try{ window.print(); }catch(e){}
}

/* ------------------------------------------------------------
   Anleitung
   ------------------------------------------------------------ */
const hilfeReserv = nr => hTeil("hb-res", nr + " · " + (darfReserv() ? "Reservierungen" : "PubQuiz"), `
    <p>${darfReserv() ? "Anfragen von bar-rennbahn.de landen hier, montags sind es die Teams fürs PubQuiz." : "Die Anmeldungen der Teams von bar-rennbahn.de landen hier."}
      Einmal am Tag um 15 Uhr kommt eine Mail ins Reservierungspostfach, wenn Anfragen offen sind oder jemand abgesagt hat.</p>
    <ol>
      <li><b>Anfrage antippen.</b> Der Plan springt auf den richtigen Abend.</li>
      <li><b>Tische antippen.</b> Einer oder mehrere, noch einmal tippen nimmt sie zurück. Am Rechner kannst du die Anfrage auch auf einen Tisch ziehen.</li>
      <li><b>Zusagen oder Absagen.</b> Du siehst den Text der Mail und kannst ihn ändern, bevor er rausgeht.</li>
    </ol>
    <ul>
      <li><b>Selbst eintragen:</b> für Anrufe und Gäste an der Bar. Oder tippe direkt auf einen freien Tisch.</li>
      <li><b>Tisch schon vergeben:</b> Du entscheidest, ob sich beide den Tisch teilen oder ob er an die neue Gruppe geht.</li>
      <li><b>Austragen:</b> wenn ein Gast absagt oder ihr absagen müsst. Gäste können über den Link in der Zusage auch selbst absagen, der Tisch wird dann sofort frei.</li>
      <li><b>Abend sperren:</b> Die Website nimmt für diesen Abend nichts mehr an.</li>
      <li><b>Notiz:</b> sehen alle im Team, zusammen mit Namen, Personenzahl und Tisch. Telefon und Mail sehen nur die, die hier arbeiten.</li>
    </ul>
    <p>Anfragen über die alte Website kommen weiter nur per Mail. Trag sie bitte selbst ein. 30 Tage nach dem Abend werden alle Daten gelöscht.</p>`);
