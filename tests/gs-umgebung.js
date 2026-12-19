// Minimaler Nachbau der Apps-Script-Umgebung, um die .gs-Dateien in Node zu testen
const vm=require('vm'), fs=require('fs'), path=require('path');
function neu(opts={}){
  const calls={list:0, getEvents:0, insert:0, createEvent:0, inserted:[]};
  const cache={}; const props={AP_SCHLUESSEL:'x'.repeat(24), AP_NAME:'Lisa'};
  const items=opts.items||[];
  function ev(it){ // CalendarApp-Event aus Item
    const ganz=!!it.start.date;
    const s=()=>ganz?new Date(it.start.date+'T00:00:00'):new Date(it.start.dateTime), e=()=>ganz?new Date(it.end.date+'T00:00:00'):new Date(it.end.dateTime);
    return {getId:()=>it.iCalUID,getTitle:()=>it.summary||'',getStartTime:s,getEndTime:e,isAllDayEvent:()=>ganz,
      isRecurringEvent:()=>!!it.recurringEventId,getDescription:()=>it.description||'',
      getPopupReminders:()=>it.reminders.useDefault?[]:(it.reminders.overrides||[]).map(r=>r.minutes),
      setTitle:t=>{it.summary=t;}, setTime:(a,b)=>{it.start={dateTime:a.toISOString()};it.end={dateTime:b.toISOString()};},
      deleteEvent:()=>{items.splice(items.indexOf(it),1);}, setAllDayDates:(a,b)=>{const f=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; it.start={date:f(a)}; it.end={date:f(b)};}, removeAllReminders:()=>{it.reminders={useDefault:false,overrides:[]};},
      addPopupReminder:m=>{it.reminders.overrides.push({method:'popup',minutes:m});}};
  }
  calls.serien=[]; calls.ganztags=[];
  const regel=()=>{const r={teile:[]}; const f=n=>(...a)=>{r.teile.push([n,...a]); return r;};
    ['addWeeklyRule','addDailyRule','addMonthlyRule','addYearlyRule','onlyOnWeekday','onlyOnWeekdays','onlyOnMonthDay','interval','until'].forEach(n=>r[n]=f(n)); return r;};
  const kal={createEvent:(t,s,e,o)=>{calls.createEvent++; const r=[]; return {getId:()=>'neu@google.com',removeAllReminders(){},addPopupReminder:m=>r.push(m)};},
    createAllDayEvent:(t,s,e,o)=>{calls.ganztags.push({t,s,e,o}); return {getId:()=>'ganz@google.com',removeAllReminders(){},addPopupReminder(){}};},
    createEventSeries:(t,s,e,r,o)=>{const x={titel:t,start:s,ende:e,regel:r.teile,o,erinn:[]}; calls.serien.push(x); return {getId:()=>'serie@google.com',removeAllReminders(){},addPopupReminder:m=>x.erinn.push(m)};},getEvents:(v,b,o)=>{calls.getEvents++; return items.filter(it=>{const x=ev(it);return x.getEndTime()>v&&x.getStartTime()<b&&(!o||x.getTitle().toLowerCase().includes(o.search.toLowerCase()));}).map(ev);}};
  const ctx={console:{warn:()=>{},error:()=>{},log:console.log},
    CalendarApp:{getDefaultCalendar:()=>kal,getEventById:id=>{const it=items.find(x=>x.iCalUID===id); return it?ev(it):null;},newRecurrence:regel,Weekday:{SUNDAY:'SO',MONDAY:'MO',TUESDAY:'DI',WEDNESDAY:'MI',THURSDAY:'DO',FRIDAY:'FR',SATURDAY:'SA'}},
    CacheService:{getScriptCache:()=>({get:k=>cache[k]||null,put:(k,v)=>{cache[k]=v;}})},
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>{if(Buffer.byteLength(v)>9216) throw new Error('Argument too large: value'); props[k]=v;}})},
    LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
    Utilities:{newBlob:s=>({getBytes:()=>Buffer.from(s,'utf8')}),sleep:()=>{},getUuid:()=>Math.random().toString(16).slice(2)+'abcdef01',parseDate:(s)=>new Date(s+'T00:00:00'),formatDate:(d,tz,f)=>{const z=n=>String(n).padStart(2,'0');return f.replace('dd',z(d.getDate())).replace('MM',z(d.getMonth()+1)).replace('yyyy',d.getFullYear()).replace('HH',z(d.getHours())).replace('mm',z(d.getMinutes()));}},
    Session:{getScriptTimeZone:()=>'Europe/Berlin'},
    ContentService:{createTextOutput:s=>({s,setMimeType(){return this;}}),MimeType:{JSON:1}},
    ScriptApp:{getService:()=>({getUrl:()=>'x'})},
  };
  if(!opts.ohneCalendar) ctx.Calendar={Events:{insert:(res,id,o)=>{calls.insert++; if(opts.insertFehler) throw new Error('x'); calls.inserted.push(res); const uid='neu'+calls.insert+'@google.com'; items.push(Object.assign({iCalUID:uid},res)); return {id:'neu'+calls.insert,iCalUID:uid};},list:(id,o)=>{calls.list++; if(opts.calendarFehler) throw new Error('nicht aktiviert'); if(opts.aussetzer&&calls.list<=opts.aussetzer) throw new Error(opts.aussetzerText||'Backend Error');
      const v=new Date(o.timeMin),b=new Date(o.timeMax);
      return {items:items.filter(it=>{const x=ev(it);return x.getEndTime()>v&&x.getStartTime()<b&&(!o.q||x.getTitle().toLowerCase().includes(o.q.toLowerCase()));})};}},
    CalendarList:{get:()=>({defaultReminders:[{method:'popup',minutes:10},{method:'email',minutes:60}]})}};
  vm.createContext(ctx);
  const dir=path.join(__dirname,'..','google');
  for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.gs'))) vm.runInContext(fs.readFileSync(path.join(dir,f),'utf8'),ctx,{filename:f});
  const post=d=>JSON.parse(ctx.doPost({postData:{contents:JSON.stringify(Object.assign({k:'x'.repeat(24)},d))}}).s);
  return {ctx,post,calls,props};
}
module.exports=neu;
