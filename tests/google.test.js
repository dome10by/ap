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
t('Version in start und pruefen', ()=>{ const N=neu({items:[]}); assert.equal(N.post({aktion:'start'}).v,2); assert.equal(N.post({aktion:'pruefen'}).v,2); });
t('Aussetzer bei Google wird wiederholt', ()=>{ const N=neu({items,aussetzer:2}); const r=N.post(bereich); assert.equal(r.termine.length,3); assert.equal(N.calls.list,3); });
t('Dauerhaftes Limit: klare Meldung statt Absturz', ()=>{ const N=neu({items,aussetzer:99,aussetzerText:'Service invoked too many times for one day: calendar.'});
  N.ctx.CalendarApp.getDefaultCalendar=()=>{throw new Error('Service invoked too many times for one day: calendar.');};
  const r=N.post(bereich); assert(r.fehler); assert(/bremst/.test(r.text)); assert(!/[\u{1F000}-\u{1FFFF}]/u.test(r.sprich)); });
t('Eintragen wird bei Zeitüberschreitung nicht wiederholt (kein Doppel)', ()=>{ const N=neu({items:[]}); let n=0; N.ctx.Calendar.Events.insert=()=>{n++; throw new Error('timed out');};
  const r=N.post({aktion:'nachricht',text:'übermorgen 9 Uhr Friseur'}); assert.equal(n,1); assert(r.fehler); assert.equal(N.calls.createEvent,0); assert(/antwortet gerade nicht/.test(r.text)); });
t('Liste: wird nie größer als 9 KB, erledigte fliegen zuerst raus', ()=>{ const N=neu({items:[]});
  const offen={id:'o',text:'Wichtig',erledigt:false,zeit:1}; const alt=[offen].concat(Array.from({length:149},(_,i)=>({id:'e'+i,text:'Erledigt '+'ü'.repeat(60)+i,erledigt:true,zeit:i})));
  N.props.AP_LISTE_einkauf=JSON.stringify(alt.slice(0,1)); N.ctx.apListeSchreiben('einkauf',alt);
  const r=N.post({aktion:'liste_neu',name:'einkauf',text:'Brot'}); assert(!r.fehler, r.text);
  assert(Buffer.byteLength(N.props.AP_LISTE_einkauf)<=9216); assert(r.eintraege.some(x=>x.text==='Wichtig')); assert(r.eintraege.some(x=>x.text==='Brot')); });
console.log(ok,'Tests ok');
