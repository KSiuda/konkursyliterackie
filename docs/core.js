/* Pure catalogue logic, shared by the browser and Node regression tests. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.OazaCore=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pl').replace(/ł/g,'l');
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
const days=(v,t)=>!v?Infinity:Math.round((Date.parse(v+'T00:00:00Z')-Date.parse(t+'T00:00:00Z'))/86400000);
const status=(e,t)=>e.deadline&&e.deadline<t?'closed':e.startDate&&e.startDate>t?'upcoming':'open';
const counts=(entries,t)=>entries.reduce((a,e)=>(a.total++,a[status(e,t)]++,a),{total:0,open:0,closed:0,upcoming:0});
const isNew=(e,t)=>validDate(e.addedAt)&&days(t,e.addedAt)>=0&&days(t,e.addedAt)<7;
const fantasy=['Fantasy','SF','Horror','Weird','Fantastyka','Dark fantasy','Science fantasy','Realizm magiczny'];
const genreMatch=(e,g)=>!g||g==='Fantastyka'&&e.genres.some(x=>fantasy.includes(x))||e.genres.includes(g);
const typeMatch=(e,t)=>!t||e.type===t||t==='Scenariusze'&&(e.forms||[]).includes('Scenariusz / dramat');
const includes=(a,v)=>!v||(a||[]).includes(v);
const statuses=['open','closed','upcoming','all'];
const stages=['plan','writing','sent','waiting','done'];
function filter(entries,f,t,personal={}){
 const q=norm(f.q).trim().split(/\s+/).filter(Boolean);
 const result=entries.filter(e=>{
  const st=status(e,t);
  if(f.status&&f.status!=='all'&&f.status!==st)return false;
  if(f.fav&&!personal.favorites?.has(e.id))return false;
  if(f.stage&&(!personal.organizer?.[e.id]||f.stage!=='any'&&personal.organizer[e.id].stage!==f.stage))return false;
  if(f.category&&f.category!=='Wszystkie'&&!e.categories.includes(f.category))return false;
  if(!genreMatch(e,f.genre)||!typeMatch(e,f.type)||!includes(e.forms,f.form)||!includes(e.submissionMethods,f.method))return false;
  if(f.ai&&e.aiPolicy!==f.ai||f.debut&&e.debutPolicy!==f.debut||f.fee&&e.feeClass!==f.fee||f.lang&&!e.language.includes(f.lang))return false;
  if(f.newOnly&&!isNew(e,t))return false;
  if(f.prize){if(f.prize.startsWith('pln')){if(!Number.isFinite(e.topCashPln)||e.topCashPln<Number(f.prize.slice(3)))return false;}else if(!e.prizeTypes.includes(f.prize))return false;}
  const d=days(e.deadline,t);if(f.date==='none'&&e.deadline||f.date==='week'&&!(d>=0&&d<=7)||f.date==='month'&&!(d>=0&&d<=30))return false;
  const hay=norm([e.title,e.summary,e.length,e.format,e.rules,e.eligibility,e.submission,e.prize,e.fee,e.type,e.language,...e.categories,...e.genres,...(e.forms||[]),...(e.submissionMethods||[])].join(' '));
  return q.every(word=>hay.includes(word));
 });
 const byDate=(a,b)=>(a.deadline||'9999-12-31').localeCompare(b.deadline||'9999-12-31');
 const alpha=(a,b)=>a.title.localeCompare(b.title,'pl');
 return result.sort((a,b)=>{if(f.sort==='alpha')return alpha(a,b);if(f.sort==='new')return (b.addedAt||'').localeCompare(a.addedAt||'')||byDate(a,b)||alpha(a,b);if(f.sort==='prize')return (b.topCashPln??-1)-(a.topCashPln??-1)||byDate(a,b)||alpha(a,b);if(f.sort==='later')return a.deadline&&b.deadline?-byDate(a,b)||alpha(a,b):a.deadline?-1:b.deadline?1:alpha(a,b);return byDate(a,b)||alpha(a,b);});
}
function monthDays(month){const [y,m]=month.split('-').map(Number);const first=new Date(Date.UTC(y,m-1,1));const offset=(first.getUTCDay()+6)%7;const count=new Date(Date.UTC(y,m,0)).getUTCDate();return [...Array(offset).fill(null),...Array.from({length:count},(_,i)=>month+'-'+String(i+1).padStart(2,'0'))];}
function shiftMonth(month,step){const [y,m]=month.split('-').map(Number);return new Date(Date.UTC(y,m-1+step,1)).toISOString().slice(0,7);}
const escIcs=v=>String(v??'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
function foldLine(line){let result='',chunk='',size=0;for(const c of line){const n=c.codePointAt(0)<=0x7f?1:c.codePointAt(0)<=0x7ff?2:c.codePointAt(0)<=0xffff?3:4;if(size+n>75){result+=chunk+'\r\n';chunk=' ';size=1;}chunk+=c;size+=n;}return result+chunk;}
function ics(entries,stamp=new Date()){const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Oaza//Konkursy literackie//PL','CALSCALE:GREGORIAN'];for(const e of entries){if(!validDate(e.deadline))continue;const end=new Date(Date.parse(e.deadline+'T00:00:00Z')+86400000).toISOString().slice(0,10);lines.push('BEGIN:VEVENT','UID:'+escIcs(e.id)+'@ksiuda.github.io','DTSTAMP:'+stamp.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z'),'DTSTART;VALUE=DATE:'+e.deadline.replace(/-/g,''),'DTEND;VALUE=DATE:'+end.replace(/-/g,''),'SUMMARY:'+escIcs('Termin: '+e.title),'DESCRIPTION:'+escIcs('Termin dzienny; sprawdź godzinę i strefę czasową w regulaminie.\n'+e.submission+'\n'+e.link),'END:VEVENT');}lines.push('END:VCALENDAR');return lines.map(foldLine).join('\r\n')+'\r\n';}
return {norm,today,validDate,days,status,counts,isNew,genreMatch,typeMatch,filter,monthDays,shiftMonth,ics,statuses,stages};
});