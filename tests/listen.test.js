// Tests für eigene Listen + wiederkehrende Einträge: TZ=Europe/Berlin node tests/listen.test.js
const neu=require('./gs-umgebung'); const assert=require('assert');
let ok=0; const t=(n,f)=>{f(); ok++; console.log('✓',n);};
const A=neu({items:[]});
let baum;
t('Liste anlegen (Aktion)', ()=>{ const r=A.post({aktion:'liste_anlegen',titel:'baumarkt'}); assert.equal(r.typ,'listen'); baum=r.neu; assert(/^l_/.test(baum));
  assert.deepStrictEqual(r.listen.map(x=>x.titel),['Einkauf','To-dos','Baumarkt']); });
t('doppelter Name wird abgelehnt', ()=>{ const r=A.post({aktion:'liste_anlegen',titel:'Baumarkt-Liste'}); assert(/gibt es schon/.test(r.text)); assert.equal(r.listen.length,3); });
t('Chat: auf die Baumarkt-Liste', ()=>{ const r=A.post({aktion:'nachricht',text:'Bohrer und Dübel auf die Baumarkt-Liste'}); assert.equal(r.typ,'liste2'); assert.equal(r.name,baum);
  assert.deepStrictEqual(r.eintraege.map(x=>x.text),['Bohrer','Dübel']); });
t('Chat: auf die Liste Baumarkt', ()=>{ const r=A.post({aktion:'nachricht',text:'Farbe auf die Liste Baumarkt'}); assert.equal(r.eintraege.length,3); });
t('Chat: Baumarktliste zeigen', ()=>{ const r=A.post({aktion:'nachricht',text:'Baumarktliste'}); assert.equal(r.typ,'liste2'); assert.equal(r.name,baum); });
t('Chat: Einkaufsliste bleibt Einkaufsliste', ()=>{ const r=A.post({aktion:'nachricht',text:'Milch auf die Liste'}); assert.equal(r.name,'einkauf'); });
t('Chat: „… einkaufen“ ohne Zeit geht auf die Einkaufsliste, mit Zeit bleibt es ein Termin', ()=>{
  const K=neu({items:[]}), s=x=>K.post({aktion:'nachricht',text:x}), liste=()=>K.post({aktion:'liste',name:'einkauf'}).eintraege.map(x=>x.text);
  s('Milch und Nudeln einkaufen.'); assert.deepStrictEqual(liste(),['Milch','Nudeln']);
  s('Ich muss noch Brot, Eier kaufen'); s('Geschenk für Mama besorgen'); assert.deepStrictEqual(liste().slice(2),['Brot','Eier','Geschenk für Mama']);
  ['Einkaufen gehen','Mit Lisa einkaufen','Einkaufen','Auto verkaufen','Nicht Milch kaufen'].forEach(x=>assert.notEqual(s(x).typ,'liste2',x));
  ['Morgen 9 Uhr Milch einkaufen','Morgen Milch kaufen'].forEach(x=>assert.equal(s(x).typ,'eingetragen',x));
  assert.equal(liste().length,5); });
t('Chat: neue Liste', ()=>{ const r=A.post({aktion:'nachricht',text:'Neue Liste Urlaub packen'}); assert.equal(r.typ,'listen'); assert.equal(r.listen[3].titel,'Urlaub packen'); });
t('Text ändern', ()=>{ const id=A.post({aktion:'liste',name:baum}).eintraege[0].id; const r=A.post({aktion:'liste_text',name:baum,id,text:'Bohrer 8 mm'}); assert.equal(r.eintraege[0].text,'Bohrer 8 mm'); });
t('Wiederholen: abhaken → erledigtAm + wiederAb, Aufräumen lässt ihn stehen', ()=>{
  const id=A.post({aktion:'liste',name:baum}).eintraege[0].id;
  A.post({aktion:'liste_wieder',name:baum,id,wieder:'woche'});
  const r=A.post({aktion:'liste_ab',name:baum,id}); const x=r.eintraege[0];
  assert(x.erledigt && x.erledigtAm && x.wiederAb > Date.now() + 6*864e5);
  assert.equal(A.post({aktion:'liste_aufraeumen',name:baum}).eintraege.length,3); });
t('Wiederholen: fällig → wieder offen (auch im Start-Abruf)', ()=>{
  const key='AP_LISTE_todo'; A.props[key]=JSON.stringify([{id:'w',text:'Pflanzen gießen',erledigt:true,wieder:'tag',wiederAb:Date.now()-1}]);
  const r=A.post({aktion:'start',von:'x',bis:'y'}); assert.equal(r.listen.todo[0].erledigt,false); assert(!r.listen.todo[0].wiederAb); });
t('listen zählt offene', ()=>{ const r=A.post({aktion:'listen'}); assert.equal(r.listen.find(x=>x.name===baum).offen,2); assert.equal(r.listen.find(x=>x.name==='todo').offen,1); });
t('umbenennen + löschen', ()=>{ assert(/Werkstatt/.test(A.post({aktion:'liste_umbenennen',name:baum,titel:'Werkstatt'}).text));
  const r=A.post({aktion:'liste_loeschen',name:baum}); assert(!r.listen.some(x=>x.name===baum)); assert(!A.props['AP_LISTE_'+baum]);
  assert.equal(A.post({aktion:'liste_neu',name:baum,text:'x'}).typ,'text'); });
t('Einkauf/To-dos lassen sich nicht löschen', ()=>{ A.post({aktion:'liste_loeschen',name:'einkauf'}); assert(A.post({aktion:'listen'}).listen.some(x=>x.name==='einkauf')); });
t('reservierte Namen: Einkaufsliste/Aufgaben gehen nicht, Einkauf landet richtig', ()=>{ const N=neu({items:[]});
  ['Einkaufsliste','Aufgaben','to-do-liste','Einkaufszettel'].forEach(n=>assert(/gibt es schon/.test(N.post({aktion:'liste_anlegen',titel:n}).text)));
  assert.equal(N.post({aktion:'listen'}).listen.length,2);
  assert.equal(N.post({aktion:'nachricht',text:'Milch auf die Einkaufsliste'}).name,'einkauf'); });
t('„Leg eine neue Liste an“ fragt nach dem Namen', ()=>{ const N=neu({items:[]}); const r=N.post({aktion:'nachricht',text:'Leg eine neue Liste an'});
  assert(/Wie soll die Liste heißen/.test(r.text)); assert.equal(r.listen.length,2); });
t('Umbenennen prüft doppelt/reserviert/unbekannt', ()=>{ const N=neu({items:[]});
  const a=N.post({aktion:'liste_anlegen',titel:'Baumarkt'}).neu, b=N.post({aktion:'liste_anlegen',titel:'Urlaub'}).neu;
  assert(/gibt es schon/.test(N.post({aktion:'liste_umbenennen',name:b,titel:'baumarkt'}).text));
  assert(/gibt es schon/.test(N.post({aktion:'liste_umbenennen',name:b,titel:'Einkaufsliste'}).text));
  assert(/nicht \(mehr\)/.test(N.post({aktion:'liste_umbenennen',name:'l_xyz',titel:'Neu'}).text));
  assert(/Umbenannt in „Werkzeug“/.test(N.post({aktion:'liste_umbenennen',name:a,titel:'„Werkzeug-Liste“'}).text));
  assert(/Umbenannt in „Baumarkt“/.test(N.post({aktion:'liste_umbenennen',name:b,titel:'Baumarkt'}).text)); });
t('Wiederholen auf schon abgehaktem Eintrag kommt trotzdem wieder', ()=>{ const N=neu({items:[]});
  const id=N.post({aktion:'liste_neu',name:'todo',text:'Gießen'}).eintraege[0].id; N.post({aktion:'liste_ab',name:'todo',id});
  const x=N.post({aktion:'liste_wieder',name:'todo',id,wieder:'tag'}).eintraege[0]; assert(x.erledigt && x.wiederAb > Date.now()); });
t('Liste wird nie zu groß für die Skripteigenschaft', ()=>{ const N=neu({items:[]});
  for (let i=0;i<140;i++) N.post({aktion:'liste_neu',name:'einkauf',text:'Sehr langer Einkauf mit Ümläuten Nummer '+i});
  let l=N.post({aktion:'liste',name:'einkauf'}).eintraege; l.slice(0,60).forEach(x=>N.post({aktion:'liste_ab',name:'einkauf',id:x.id}));
  const roh=N.props.AP_LISTE_einkauf; assert(Buffer.byteLength(roh)<=8000, Buffer.byteLength(roh));
  l=JSON.parse(roh); assert(l.some(x=>!x.erledigt)); assert.equal(l[l.length-1].text,'Sehr langer Einkauf mit Ümläuten Nummer 139'); });
// Schnell (Version 3): mehrere Listen-Änderungen in einer Anfrage
t('Stapel: hinzufügen + abhaken in einer Anfrage, Fremdes wird abgelehnt', ()=>{ const S=neu({items:[]});
  const r=S.post({aktion:'stapel',auftraege:[{aktion:'liste_neu',name:'todo',text:'Eins',auftrag:'st000001'},{aktion:'liste_neu',name:'todo',text:'Zwei',auftrag:'st000002'},{aktion:'nachricht',text:'Morgen 9 Uhr X'},{aktion:'stapel'}]});
  assert.equal(r.typ,'stapel'); assert.equal(r.antworten.length,4);
  assert.deepStrictEqual(r.antworten[1].eintraege.map(x=>x.text),['Eins','Zwei']);
  assert(r.antworten[2].fehler && r.antworten[3].fehler);
  const id=r.antworten[1].eintraege[0].id;
  const r2=S.post({aktion:'stapel',auftraege:[{aktion:'liste_ab',name:'todo',id,erledigt:true,auftrag:'st000003'},{aktion:'liste_neu',name:'todo',text:'Eins',auftrag:'st000001'}]});
  assert(r2.antworten[0].eintraege.find(x=>x.id===id).erledigt); assert.equal(S.post({aktion:'liste',name:'todo'}).eintraege.filter(x=>x.text==='Eins').length,1);   // gleiche Auftragsnummer: nicht doppelt
  assert.equal(S.post({aktion:'stapel',auftraege:'x'}).antworten.length,0);
  assert.equal(S.post({aktion:'stapel',k:'falsch',auftraege:[]}).text,'Kein Zugriff.'); });
console.log(ok+' Tests ok');
