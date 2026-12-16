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
console.log(ok+' Tests ok');
