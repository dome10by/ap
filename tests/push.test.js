// Push.gs: Verschlüsselung gegen Nodes eigene Krypto und den Prüfvektor aus RFC 8291, dazu Takt und Schnittstelle
const assert=require('assert'), crypto=require('crypto'), neu=require('./gs-umgebung');
const b64=b=>Buffer.from(b).toString('base64url'), aus=s=>Array.from(Buffer.from(s,'base64url'));
const sig=b=>Array.from(b,x=>x>127?x-256:x), buf=a=>Buffer.from(Array.from(a,x=>x&255));
function umgebung(opts){
  const u=neu(opts), c=u.ctx, t=u.trigger=[]; u.gesendet=[]; u.antwort=201;
  Object.assign(c.Utilities,{DigestAlgorithm:{SHA_256:1},
    newBlob:s=>({getBytes:()=>sig(Buffer.from(s,'utf8'))}), getUuid:()=>crypto.randomUUID(),
    computeDigest:(a,b)=>{assert(b.every(x=>x>=-128&&x<=127)); return sig(crypto.createHash('sha256').update(buf(b)).digest());},
    computeHmacSha256Signature:(v,k)=>sig(crypto.createHmac('sha256',buf(k)).update(buf(v)).digest()),
    base64EncodeWebSafe:b=>buf(b).toString('base64').replace(/\+/g,'-').replace(/\//g,'_'),
    base64DecodeWebSafe:s=>sig(Buffer.from(s,'base64url'))});
  c.LockService={getScriptLock:()=>({waitLock(){},tryLock:()=>true,releaseLock(){}})};
  c.PropertiesService.getScriptProperties=(f=>()=>Object.assign(f(),{setProperties:o=>Object.assign(u.props,o)}))(c.PropertiesService.getScriptProperties);
  c.apLinks_=()=>({}); c.apLinksMail_=()=>{};
  Object.assign(c.ScriptApp,{getProjectTriggers:()=>t.slice(),deleteTrigger:x=>t.splice(t.indexOf(x),1),
    newTrigger:f=>({timeBased(){return this;},everyMinutes(m){this.m=m;return this;},create(){t.push({getHandlerFunction:()=>f,m:this.m});}})});
  c.UrlFetchApp={fetch:(url,o)=>{u.gesendet.push({url,o}); return {getResponseCode:()=>typeof u.antwort==='function'?u.antwort(url):u.antwort};}};
  return u;
}
function geraet(adresse){ const e=crypto.createECDH('prime256v1'); e.generateKeys(); const auth=crypto.randomBytes(16);
  return {e,auth,abo:{endpoint:adresse||'https://web.push.apple.com/abc',keys:{p256dh:b64(e.getPublicKey()),auth:b64(auth)}}}; }
function lesen(g,bytes){   // entschlüsseln wie der Browser, komplett mit Nodes Krypto
  const b=buf(bytes), salt=b.subarray(0,16), pub=b.subarray(21,86), ct=b.subarray(86);
  assert.strictEqual(b.readUInt32BE(16),4096); assert.strictEqual(b[20],65);
  const h=(s,i,info,n)=>Buffer.from(crypto.hkdfSync('sha256',i,s,info,n));
  const ikm=h(g.auth,g.e.computeSecret(pub),Buffer.concat([Buffer.from('WebPush: info\0'),g.e.getPublicKey(),pub]),32);
  const d=crypto.createDecipheriv('aes-128-gcm',h(salt,ikm,'Content-Encoding: aes128gcm\0',16),h(salt,ikm,'Content-Encoding: nonce\0',12));
  d.setAuthTag(ct.subarray(-16)); const p=Buffer.concat([d.update(ct.subarray(0,-16)),d.final()]);
  assert.strictEqual(p[p.length-1],2); return p.subarray(0,-1).toString('utf8');
}
const MIN=60000, termin=(titel,start,min,id)=>({iCalUID:(id||titel)+'@x',summary:titel,start:{dateTime:new Date(start).toISOString()},end:{dateTime:new Date(start+30*MIN).toISOString()},reminders:{useDefault:false,overrides:min.map(m=>({method:'popup',minutes:m}))}});
const takt=(u,n)=>{u.ctx.AP_TUER=true; try{return u.ctx.apPushTaktSenden_(new Date(n));}finally{u.ctx.AP_TUER=false;}};
const tests={
  'RFC 8291, Anhang A'(){
    const c=umgebung().ctx, r=c.apPushVerschluesseln_(Array.from(Buffer.from('When I grow up, I want to be a watermelon')),
      aus('BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4'),aus('BTBZMqHH6r4Tts7J_aSIgg'),
      aus('DGv6ra1nlYgDCS1FRnbzlw'),BigInt('0x'+Buffer.from('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw','base64url').toString('hex')));
    assert.strictEqual(b64(r),'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
  },
  'Beliebige Längen lassen sich entschlüsseln'(){
    const c=umgebung().ctx;
    for(let n=0;n<40;n++){ const g=geraet(), t='äx🔔'.repeat(n); assert.strictEqual(lesen(g,c.apPushVerschluesseln_(c.apUtf8_(t),aus(g.abo.keys.p256dh),aus(g.abo.keys.auth))),t); }
  },
  'VAPID-Unterschrift gilt'(){
    for(let i=0;i<15;i++){ const u=umgebung(), s=u.ctx.apPushSchluessel_(), [a,b,x]=u.ctx.apVapidToken_('https://web.push.apple.com',s).split('.');
      const q=Buffer.from(s.oeffentlich,'base64url'), key=crypto.createPublicKey({format:'jwk',key:{kty:'EC',crv:'P-256',x:b64(q.subarray(1,33)),y:b64(q.subarray(33))}});
      assert(crypto.verify('sha256',Buffer.from(a+'.'+b),{key,dsaEncoding:'ieee-p1363'},Buffer.from(x,'base64url')));
      const d=JSON.parse(Buffer.from(b,'base64url')); assert.strictEqual(d.aud,'https://web.push.apple.com'); assert(d.exp-Date.now()/1000<=86400); }
  },
  'Anmelden, testen, abmelden'(){
    const u=umgebung(), g=geraet();
    assert.strictEqual(u.post({aktion:'push_schluessel',k:'falsch'}).typ,'text');
    const s=u.post({aktion:'push_schluessel'}); assert.strictEqual(aus(s.schluessel).length,65); assert.strictEqual(u.post({aktion:'push_schluessel'}).schluessel,s.schluessel);
    assert(u.post({aktion:'push_an',abo:g.abo}).ok); assert(u.post({aktion:'push_an',abo:g.abo}).ok);
    assert.strictEqual(JSON.parse(u.props.AP_PUSH_ABOS).length,1); assert.strictEqual(u.trigger.length,1); assert.strictEqual(u.trigger[0].m,1);
    assert(u.post({aktion:'push_test',endpoint:g.abo.endpoint}).ok);
    assert(JSON.parse(lesen(g,u.gesendet[0].o.payload)).titel); assert(u.gesendet[0].o.headers.Authorization.endsWith('k='+s.schluessel));
    assert(u.gesendet[0].o.payload.every(x=>x>=-128&&x<=127));
    u.post({aktion:'push_aus',endpoint:g.abo.endpoint}); assert(!u.props.AP_PUSH_ABOS); assert.strictEqual(u.trigger.length,0);
  },
  'Fremde Adressen und kaputte Schlüssel werden abgelehnt'(){
    const u=umgebung(), g=geraet();
    for(const e of ['https://boese.de/x','http://web.push.apple.com/x','https://web.push.apple.com.boese.de/x','https://boese.de/fcm.googleapis.com/x','https://a@boese.de/.push.apple.com/']) assert.strictEqual(u.post({aktion:'push_an',abo:{...g.abo,endpoint:e}}).ok,false,e);
    const p=aus(g.abo.keys.p256dh); p[64]^=1;
    assert.strictEqual(u.post({aktion:'push_an',abo:{endpoint:g.abo.endpoint,keys:{p256dh:b64(p),auth:g.abo.keys.auth}}}).ok,false);
    assert.strictEqual(u.post({aktion:'push_an'}).ok,false); assert(!u.props.AP_PUSH_ABOS);
  },
  'Jede Erinnerung kommt genau einmal und nie zu spät'(){
    const n=Date.now(), s=n+62*MIN, u=umgebung({items:[termin('Zahnarzt',s,[30,0])]}), g=geraet(); u.post({aktion:'push_an',abo:g.abo});
    const wann=[]; for(let i=0;i<=80;i++){ const v=u.gesendet.length; takt(u,n+i*MIN); for(const x of u.gesendet.slice(v)) wann.push([i,JSON.parse(lesen(g,x.o.payload))]); }
    assert.deepStrictEqual(wann.map(x=>x[0]),[31,61]);   // höchstens eine Minute früher assert.strictEqual(wann[0][1].titel,'Zahnarzt'); assert(/\d\d:\d\d Uhr/.test(wann[0][1].text));
  },
  'Ein alter 5-Minuten-Auslöser wird auf 1 Minute umgestellt'(){
    const u=umgebung({items:[]}), g=geraet(); u.post({aktion:'push_an',abo:g.abo});
    u.trigger[0].m=5; delete u.props.AP_PUSH_TAKT; takt(u,Date.now());
    assert.strictEqual(u.trigger.length,1); assert.strictEqual(u.trigger[0].m,1);
  },
  'Ausgefallener Takt und Aussetzer werden nachgeholt, Altes nicht'(){
    const n=Date.now(), u=umgebung({items:[termin('A',n+40*MIN,[30]),termin('B',n+300*MIN,[0])]}), g=geraet(); u.post({aktion:'push_an',abo:g.abo});
    takt(u,n); assert.strictEqual(takt(u,n+20*MIN),1);            // Takt von Minute 1 bis 19 fiel aus
    u.antwort=500; assert.strictEqual(takt(u,n+299*MIN),0); u.antwort=201; assert.strictEqual(takt(u,n+301*MIN),1); assert.strictEqual(takt(u,n+306*MIN),0);
  },
  'Verschobener Termin erinnert neu'(){
    const n=Date.now(), x=termin('A',n+MIN,[0]), u=umgebung({items:[x]}), g=geraet(); u.post({aktion:'push_an',abo:g.abo});
    assert.strictEqual(takt(u,n),1); x.start.dateTime=new Date(n+8*MIN).toISOString(); assert.strictEqual(takt(u,n+7*MIN),1);
  },
  'Abgemeldete Geräte fliegen raus, die anderen bekommen es trotzdem'(){
    const n=Date.now(), u=umgebung({items:[termin('A',n+MIN,[0])]}), a=geraet('https://web.push.apple.com/alt'), b=geraet('https://fcm.googleapis.com/fcm/send/neu');
    u.post({aktion:'push_an',abo:a.abo}); u.post({aktion:'push_an',abo:b.abo}); u.antwort=url=>/alt/.test(url)?410:201;
    assert.strictEqual(takt(u,n),1); assert.deepStrictEqual(JSON.parse(u.props.AP_PUSH_ABOS).map(x=>x.e),[b.abo.endpoint]);
  },
  'Viele Geräte passen in den Speicher'(){
    const u=umgebung(); for(let i=0;i<12;i++) assert(u.post({aktion:'push_an',abo:geraet('https://db5.notify.windows.com/'+i+'x'.repeat(1100)).abo}).ok);
    const l=JSON.parse(u.props.AP_PUSH_ABOS); assert(l.length>=6&&l.length<=8); assert(l[l.length-1].e.includes('/11x'));
  },
  'Googles Editor kann Push.gs speichern, Selbstprüfung läuft'(){
    const q=require('fs').readFileSync(require('path').join(__dirname,'../google/Push.gs'),'utf8');
    assert(!/\b(0x[0-9a-f]+|\d+)n\b/i.test(q),'BigInt mit n am Ende: Apps Script meldet beim Speichern einen Syntaxfehler');
    const u=umgebung(); assert.strictEqual(u.ctx.pushPruefen(),true); assert.strictEqual(u.gesendet.length,0);
  },
  'Codewechsel meldet alle Geräte ab'(){
    const u=umgebung(), g=geraet(); u.post({aktion:'push_an',abo:g.abo}); u.ctx.apLinks_=()=>({}); u.ctx.apLinksMail_=()=>{};
    assert(u.post({aktion:'code_neu'}).ok); assert(!u.props.AP_PUSH_ABOS); takt(u,Date.now()); assert.strictEqual(u.gesendet.length,0); assert.strictEqual(u.trigger.length,0);
  }
};
let f=0; for(const [n,t] of Object.entries(tests)) try{const a=Date.now(); t(); console.log('ok  '+n+' ('+(Date.now()-a)+' ms)');}catch(e){f++;console.log('FEHLER '+n+'\n'+String(e.stack).slice(0,900));} process.exitCode=f?1:0;
