// Tests für den Google-Teil: TZ=Europe/Berlin node tests/google.test.js
const neu=require('./gs-umgebung'); const assert=require('assert');
const h=new Date(); h.setHours(0,0,0,0); const iso=(d,hh)=>new Date(d.getFullYear(),d.getMonth(),d.getDate(),hh).toISOString();
const morgen=new Date(+h+86400000); const ds=d=>d.toISOString().slice(0,10).length&&`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const items=[
 {iCalUID:'a@google.com',summary:'Zahnarzt',description:'Von AP eingetragen: "x"',start:{dateTime:iso(h,9)},end:{dateTime:iso(h,10)},reminders:{useDefault:false,overrides:[{method:'popup',minutes:0},{method:'popup',minutes:30}]}},
 {iCalUID:'b@google.com',summary:'Urlaub',start:{date:ds(h)},end:{date:ds(morgen)},reminders:{useDefault:true}},
 {iCalUID:'c@google.com',id:'c_123',recurringEventId:'c',summary:'Müll',description:'Von AP eingetragen',start:{dateTime:iso(morgen,19)},end:{dateTime:iso(morgen,19)},reminders:{useDefault:false}},
];
let ok=0; const t=(n,f)=>{f(); ok++; console.log('✓',n);};
const bereich={aktion:'termine',von:h.toISOString(),bis:new Date(+h+2*86400000).toISOString()};
const S=neu({items}), A=neu({items,ohneCalendar:true});
const rs=S.post(bereich), ra=A.post(bereich);
t('schneller Weg nutzt 1 Anfrage, kein CalendarApp', ()=>{assert.equal(S.calls.list,1); assert.equal(S.calls.getEvents,0); assert.equal(rs.termine.length,3);});
t('gleiches Ergebnis wie alter Weg (außer Standard-Erinnerungen)', ()=>{
  const ohne=x=>x.termine.map(e=>Object.assign({},e,{vorher:null})); assert.deepStrictEqual(ohne(rs),ohne(ra));
  assert.deepStrictEqual(rs.termine[0].vorher,[0,30]); assert.deepStrictEqual(rs.termine[1].vorher,[10]); });
t('ganztägig + Serie + vonAP richtig', ()=>{ const u=rs.termine.find(e=>e.titel==='Urlaub'); assert(u.ganz); assert.equal(new Date(u.start).getTime(),h.getTime());
  const m=rs.termine.find(e=>e.titel==='Müll'); assert(m.serie&&m.vonAP); assert.equal(m.id,'c@google.com'); assert(!u.vonAP); });
t('Zwischenspeicher: zweiter Abruf ohne Kalender-Anfrage', ()=>{ S.post(bereich); assert.equal(S.calls.list,1); });
t('Änderung macht Zwischenspeicher ungültig', ()=>{ S.post({aktion:'liste_neu',name:'einkauf',text:'Milch'}); S.post(bereich); assert.equal(S.calls.list,2); });
t('start: Termine + Listen + Name in einer Antwort', ()=>{ const r=S.post(Object.assign({},bereich,{aktion:'start'})); assert.equal(r.typ,'start'); assert.equal(r.name,'Lisa');
  assert.equal(r.listen.einkauf[0].text,'Milch'); assert.deepStrictEqual(r.listen.todo,[]); assert.equal(r.termine.length,3); });
t('start mit ungültigem Zeitraum liefert trotzdem Listen', ()=>{ const r=S.post({aktion:'start',von:'x',bis:'y'}); assert.equal(r.typ,'start'); assert(!r.termine); });
t('Fallback bei Fehler im Kalender-Dienst', ()=>{ const F=neu({items,calendarFehler:true}); const r=F.post(bereich); assert.equal(r.termine.length,3); assert(F.calls.getEvents>0); });
t('Suche über schnellen Weg', ()=>{ const r=S.post({aktion:'suche',q:'zahn'}); assert.equal(r.typ,'liste'); assert.equal(r.eintraege[0].titel,'Zahnarzt'); });
t('Suche alter Weg', ()=>{ const r=A.post({aktion:'suche',q:'zahn'}); assert.equal(r.eintraege[0].titel,'Zahnarzt'); });
t('Chat "was steht an" schneller Weg', ()=>{ const r=S.post({aktion:'nachricht',text:'was steht an'}); assert.equal(r.typ,'liste'); });
t('ohne Code kein Zugriff auf start', ()=>{ const r=JSON.parse(S.ctx.doPost({postData:{contents:JSON.stringify({aktion:'start',k:'falsch'})}}).s); assert.equal(r.text,'Kein Zugriff.'); });
t('Eintragen: eine Anfrage inkl. Erinnerungen', ()=>{ const N=neu({items}); const r=N.post({aktion:'nachricht',text:'übermorgen 9 Uhr Friseur'});
  assert.equal(r.typ,'eingetragen'); assert.equal(r.id,'neu1@google.com'); assert.equal(N.post({aktion:'termine',von:new Date(Date.now()-864e5).toISOString(),bis:new Date(Date.now()+30*864e5).toISOString()}).termine.filter(e=>e.titel==='Friseur').length,1); assert.equal(N.calls.insert,1); assert.equal(N.calls.createEvent,0);
  const res=N.calls.inserted[0]; assert(res.description.startsWith('Von AP eingetragen')); assert.equal(JSON.stringify(res.reminders.overrides.map(o=>o.minutes)),"[0,30]"); });
t('Eintragen: Rückfall auf CalendarApp', ()=>{ const N=neu({items,insertFehler:true}); const r=N.post({aktion:'nachricht',text:'übermorgen 9 Uhr Friseur'});
  assert.equal(r.typ,'eingetragen'); assert.equal(r.id,'neu@google.com'); assert.equal(N.calls.createEvent,1); });
t('Eintragen ohne Kalender-Dienst', ()=>{ const N=neu({items,ohneCalendar:true}); const r=N.post({aktion:'nachricht',text:'übermorgen 9 Uhr Friseur'}); assert.equal(r.typ,'eingetragen'); assert.equal(N.calls.createEvent,1); });
t('Erinnerungen aus der App ohne Doppelte', ()=>{ const N=neu({items}); N.post({aktion:'nachricht',text:'übermorgen 9 Uhr Friseur',vorher:[10,10,0]});
  assert.equal(JSON.stringify(N.calls.inserted[0].reminders.overrides.map(o=>o.minutes)),"[10,0]"); });
t('Doch nicht nach Verschieben trifft den verschobenen Termin', ()=>{ const N=neu({items:[]}); const r=N.post({aktion:'nachricht',text:'übermorgen 9 Uhr Friseur'});
  const neuStart=new Date(new Date(r.start).getTime()+3600e3).toISOString();
  assert.equal(N.post({aktion:'aendern',id:r.id,start:r.start,neuStart}).typ,'geaendert');
  assert.equal(N.post({aktion:'loeschen',id:r.id,start:neuStart}).text.indexOf('ist wieder raus')>0,true); });
t('Liste: doppelt gesendeter Eintrag landet nur einmal', ()=>{ const N=neu({items:[]}); N.post({aktion:'liste_neu',name:'todo',text:'Putzen',cid:'neu-1'}); const r=N.post({aktion:'liste_neu',name:'todo',text:'Putzen',cid:'neu-1'}); assert.equal(r.eintraege.length,1); });
t('Liste: abhaken mit Wunsch-Zustand ist wiederholbar', ()=>{ const N=neu({items:[]}); const id=N.post({aktion:'liste_neu',name:'todo',text:'A'}).eintraege[0].id;
  N.post({aktion:'liste_ab',name:'todo',id,erledigt:true}); const r=N.post({aktion:'liste_ab',name:'todo',id,erledigt:true}); assert.equal(r.eintraege[0].erledigt,true);
  assert.equal(N.post({aktion:'liste_ab',name:'todo',id}).eintraege[0].erledigt,false); });
t('Version in start und pruefen', ()=>{ const N=neu({items:[]}); assert.equal(N.post({aktion:'start'}).v,5); assert.equal(N.post({aktion:'pruefen'}).v,5); });
t('Aussetzer bei Google wird wiederholt', ()=>{ const N=neu({items,aussetzer:2}); const r=N.post(bereich); assert.equal(r.termine.length,3); assert.equal(N.calls.list,3); });
t('Dauerhaftes Limit: klare Meldung statt Absturz', ()=>{ const N=neu({items,aussetzer:99,aussetzerText:'Service invoked too many times for one day: calendar.'});
  N.ctx.CalendarApp.getDefaultCalendar=()=>{throw new Error('Service invoked too many times for one day: calendar.');};
  const r=N.post(bereich); assert(r.fehler); assert(/bremst/.test(r.text)); assert(!/[\u{1F000}-\u{1FFFF}]/u.test(r.sprich)); });
t('Eintragen wird bei Zeitüberschreitung nicht wiederholt (kein Doppel)', ()=>{ const N=neu({items:[]}); let n=0; N.ctx.Calendar.Events.insert=()=>{n++; throw new Error('timed out');};
  const r=N.post({aktion:'nachricht',text:'übermorgen 9 Uhr Friseur'}); assert.equal(n,1); assert(r.fehler); assert.equal(N.calls.createEvent,0); assert(/antwortet gerade nicht/.test(r.text)); });
t('Liste: wird nie größer als 9 KB, erledigte fliegen zuerst raus', ()=>{ const N=neu({items:[]});
  const offen={id:'o',text:'Wichtig',erledigt:false,zeit:1}; const alt=[offen].concat(Array.from({length:149},(_,i)=>({id:'e'+i,text:'Erledigt '+'ü'.repeat(60)+i,erledigt:true,zeit:i})));
  N.props.AP_LISTE_einkauf=JSON.stringify(alt.slice(0,1)); N.ctx.apMitTuer_(()=>N.ctx.apListeSchreiben('einkauf',alt));   // direkt aufgerufen: Tür wie in doPost öffnen
  const r=N.post({aktion:'liste_neu',name:'einkauf',text:'Brot'}); assert(!r.fehler, r.text);
  assert(Buffer.byteLength(N.props.AP_LISTE_einkauf)<=9216); assert(r.eintraege.some(x=>x.text==='Wichtig')); assert(r.eintraege.some(x=>x.text==='Brot')); });
// ── Chat schlauer: Zeiträume, ganztägig, Annahmen, Vorschläge, Überschneidungen ──
t('Zeitraum wird als Ende übernommen', ()=>{ const N=neu({items:[]}); const r=N.post({aktion:'nachricht',text:'übermorgen von 14 bis 16 Uhr Training'});
  assert.equal(r.typ,'eingetragen'); const x=N.calls.inserted[0]; assert.equal((new Date(x.end.dateTime)-new Date(x.start.dateTime))/60000,120);
  assert(/14:00–16:00 Uhr/.test(r.wann), r.wann); });
t('Ganztägig mit date statt dateTime', ()=>{ const N=neu({items:[]}); const r=N.post({aktion:'nachricht',text:'übermorgen ganztägig Ausflug'});
  const x=N.calls.inserted[0]; assert(x.start.date&&x.end.date&&!x.start.dateTime); assert(r.ganz); assert(/ganztägig/.test(r.wann));
  assert.equal(JSON.stringify(x.reminders.overrides.map(o=>o.minutes)),"[900]"); });
t('Ganztägig ohne Kalender-Dienst', ()=>{ const N=neu({items:[],ohneCalendar:true}); const r=N.post({aktion:'nachricht',text:'übermorgen ganztägig Ausflug'});
  assert.equal(r.typ,'eingetragen'); assert.equal(N.calls.ganztags.length,1); });
t('Annahme wird mitgeschickt', ()=>{ const N=neu({items:[]}); const r=N.post({aktion:'nachricht',text:'übermorgen Steuer'}); assert(/9:00/.test(r.annahme), r.annahme); });
t('Rückfrage mit Vorschlägen', ()=>{ const N=neu({items:[]}); const r=N.post({aktion:'nachricht',text:'Zahnarzt'});
  assert.equal(r.typ,'text'); assert(/wann/i.test(r.text)); assert.equal(r.vorschlaege.length,3); assert(r.vorschlaege.every(v=>/Zahnarzt$/.test(v))); });
t('Ohne Titel: Zeit zum Ergänzen', ()=>{ const N=neu({items:[]}); const r=N.post({aktion:'nachricht',text:'übermorgen 9 Uhr'}); assert(/09:00 $/.test(r.ergaenzen)); });
t('Überschneidung wird gemeldet', ()=>{ const u=new Date(+h+2*86400000); const it=[{iCalUID:'k@google.com',summary:'Training',start:{dateTime:iso(u,18)},end:{dateTime:iso(u,20)},reminders:{useDefault:true}}];
  const N=neu({items:it}); const r=N.post({aktion:'nachricht',text:'übermorgen 19 Uhr Kino'}); assert(/Training/.test(r.warnung), r.warnung);
  const r2=N.post({aktion:'nachricht',text:'übermorgen 21 Uhr Bar'}); assert(!r2.warnung); });

t('Erinnerung aus dem Satz', ()=>{ const N=neu({items:[]}); const r=N.post({aktion:'nachricht',text:'übermorgen 10 Uhr Zahnarzt 1 Stunde vorher erinnern',vorher:[10]});
  assert.equal(JSON.stringify(N.calls.inserted[0].reminders.overrides.map(o=>o.minutes)),'[60]'); assert(/1 Stunde/.test(r.hinweis)); assert.equal(r.titel,'Zahnarzt'); });
t('Ohne Erinnerung', ()=>{ const N=neu({items:[]}); const r=N.post({aktion:'nachricht',text:'übermorgen 10 Uhr Kaffee ohne Erinnerung'});
  assert.equal(N.calls.inserted[0].reminders.overrides.length,0); assert(/Ohne Erinnerung/.test(r.hinweis)); });
t('Ohne Erinnerung auch ohne Kalender-Dienst', ()=>{ const N=neu({items:[],ohneCalendar:true}); const r=N.post({aktion:'nachricht',text:'übermorgen 10 Uhr Kaffee ohne Erinnerung'}); assert(/Ohne Erinnerung/.test(r.hinweis)); });

// ── Wiederholungen ──
const serie=(text)=>{ const N=neu({items:[]}); const r=N.post({aktion:'nachricht',text}); assert.equal(r.typ,'eingetragen', r.text); assert(r.serie); return {r, s:N.calls.serien[0]}; };
const regelTeil=(s,n)=>{const x=s.regel.find(x=>x[0]===n); return x&&JSON.parse(JSON.stringify(x[0]==='until'?[x[0],0]:x)).map((v,i)=>x[0]==='until'&&i===1?x[1]:v);};
t('jeden Montag', ()=>{ const {r,s}=serie('jeden Montag 19 Uhr Müll'); assert.deepStrictEqual(regelTeil(s,'onlyOnWeekdays')[1],['MO']);
  assert.equal(new Date(s.start).getDay(),1); assert.equal(new Date(s.start).getHours(),19); assert.equal(s.titel,'Müll'); assert(/jeden Montag/.test(r.wann)); });
t('werktags', ()=>{ const {s}=serie('werktags 7 Uhr Bus'); assert.deepStrictEqual(regelTeil(s,'onlyOnWeekdays')[1],['MO','DI','MI','DO','FR']); assert.equal(s.titel,'Bus');
  assert([1,2,3,4,5].includes(new Date(s.start).getDay())); });
t('mehrere Wochentage mit Zeitraum', ()=>{ const {r,s}=serie('montags und donnerstags 18-20 Uhr Training'); assert.deepStrictEqual(regelTeil(s,'onlyOnWeekdays')[1],['MO','DO']);
  assert.equal((s.ende-s.start)/60000,120); assert(/jeden Montag und Donnerstag/.test(r.wann), r.wann); assert.equal(s.titel,'Training'); });
t('alle 2 Wochen', ()=>{ const {r,s}=serie('alle 2 Wochen freitags 10 Uhr Putzen'); assert.deepStrictEqual(regelTeil(s,'interval'),['interval',2]); assert.equal(new Date(s.start).getDay(),5); assert(/alle 2 Wochen/.test(r.wann)); });
t('jeden zweiten Tag', ()=>{ const {s}=serie('jeden zweiten Tag 20 Uhr Pflanzen gießen'); assert(regelTeil(s,'addDailyRule')); assert.deepStrictEqual(regelTeil(s,'interval'),['interval',2]); assert.equal(s.titel,'Pflanzen gießen'); });
t('täglich bis Datum', ()=>{ const {r,s}=serie('täglich 8 Uhr Tabletten bis 31.1.'); const u=regelTeil(s,'until')[1]; assert.equal(u.getDate(),31); assert.equal(u.getMonth(),0);
  assert(/bis 31\.1\./.test(r.wann)); assert.equal(s.titel,'Tabletten'); });
t('jeden 1. im Monat', ()=>{ const {s}=serie('jeden 1. Miete überweisen'); assert.deepStrictEqual(regelTeil(s,'onlyOnMonthDay'),['onlyOnMonthDay',1]); assert.equal(new Date(s.start).getDate(),1); assert.equal(s.titel,'Miete überweisen'); });
t('ohne Uhrzeit 9:00', ()=>{ const {s}=serie('jeden Sonntag Oma anrufen'); assert.equal(new Date(s.start).getHours(),9); assert.equal(s.titel,'Oma anrufen'); });
t('Tippfehler in Wiederholung', ()=>{ const {s}=serie('jeden Mitwoch 18 Uhr Chor'); assert.deepStrictEqual(regelTeil(s,'onlyOnWeekdays')[1],['MI']); });
t('alle 2 Wochen ohne Platzhalter im Titel', ()=>{ const {s}=serie('alle 3 Wochen montags und mittwochs 18 Uhr Chor'); assert.equal(s.titel,'Chor'); });
t('täglich ab morgen', ()=>{ const {s}=serie('täglich ab morgen 8 Uhr Tabletten'); assert.equal(s.titel,'Tabletten'); const m=new Date(+h+86400000); assert.equal(new Date(s.start).getDate(), m.getDate()); });
t('werktags ab Datum', ()=>{ const d=new Date(+h+20*86400000); const {s}=serie('werktags ab '+d.getDate()+'.'+(d.getMonth()+1)+'. 7 Uhr Bus'); assert.equal(s.titel,'Bus'); assert(new Date(s.start)>=d); });
t('Ganztägig mit Tagen vorher', ()=>{ const N=neu({items:[]}); const r=N.post({aktion:'nachricht',text:'übermorgen ganztägig Ausflug 2 Tage vorher erinnern'});
  assert.equal(JSON.stringify(N.calls.inserted[0].reminders.overrides.map(o=>o.minutes)),'[2340]'); assert(/2 Tage vorher um 9:00/.test(r.hinweis)); });
t('Monatlich: heutiger Tag schon vorbei, Uhrzeit bleibt', ()=>{ const {s}=serie('jeden '+h.getDate()+'. 00:05 Miete überweisen'); assert.equal(s.titel,'Miete überweisen'); assert.equal(new Date(s.start).getHours(),0); assert.equal(new Date(s.start).getMinutes(),5); });
console.log(ok,'Tests ok');
