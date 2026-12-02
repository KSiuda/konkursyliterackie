/* Static, privacy-friendly catalogue: no account, tracking or remote API. */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const C = window.OazaCore;
  const controls = {
    search: $('search-input'), genre: $('genre-filter'), type: $('type-filter'),
    prize: $('prize-filter'), date: $('date-filter'), fee: $('fee-filter'),
    lang: $('lang-filter'), sort: $('sort-filter'), status: $('status-filter'),
    favorites: $('only-favorites'), newOnly: $('new-only'), stage: $('stage-filter'), form: $('form-filter'), method: $('method-filter'), ai: $('ai-filter'), debut: $('debut-filter'),
  };
  const state = { category: 'Wszystkie', entries: [], favorites: new Set(), organizer: Object.create(null), view:'list', month:C.today().slice(0,7), day:null };
  const stageNames={plan:'Planuję',writing:'Piszę',sent:'Wysłane',waiting:'Czekam na wynik',done:'Zakończone'};
  const dialog = $('detail-dialog');
  const toast = $('toast');
  let toastTimer;

  const h = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;',
  })[ch]);
  const norm=C.norm, ymdToday=C.today, dateDays=value=>C.days(value,C.today());
  const dateText = (value) => !value ? 'Bez terminu' : new Intl.DateTimeFormat('pl-PL', {day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z'));
  const cashText = (entry) => entry.prize;
  const isExpired=e=>C.status(e,ymdToday())==='closed';
  const isUpcoming=e=>C.status(e,ymdToday())==='upcoming';

  function renderHeroStats() {
    const closed = state.entries.filter(isExpired).length;
    const upcoming = state.entries.filter(isUpcoming).length;
    $('total-hero').textContent = String(state.entries.length);
    $('open-hero').textContent = String(state.entries.length - closed - upcoming);
    $('closed-hero').textContent = String(closed);
    $('upcoming-hero').textContent = String(upcoming);
    for(const b of document.querySelectorAll('[data-status]')) b.setAttribute('aria-pressed',String(b.dataset.status===controls.status.value));
  }

  function announcement(msg) {
    toast.textContent = msg;
    toast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('visible'), 2500);
  }

  async function copyLink(url) {
    try {
      if (!navigator.clipboard || !window.isSecureContext) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(url);
      announcement('Link skopiowany. Możesz go wysłać na Discordzie.');
    } catch {
      const temp = document.createElement('textarea');
      temp.value=url;temp.style.position='fixed';temp.style.opacity='0';
      document.body.appendChild(temp);temp.select();
      const copied=document.execCommand('copy');temp.remove();
      if (copied) announcement('Link skopiowany.');
      else window.prompt('Skopiuj ten link:',url);
    }
  }

  function feeText(e) {
    return e.fee ? `Wpisowe: ${e.fee}` : 'Wpisowe: niepotwierdzone';
  }

  function statusOf(e) {
    if (isUpcoming(e)) return {label:`Nabór od ${dateText(e.startDate)}`,css:'continuous'};
    if (!e.deadline) return {label:'Bez daty końca',css:'continuous'};
    const days=dateDays(e.deadline);
    if(days<0) return {label:'Po terminie',css:'expired'};
    if(days===0) return {label:'Termin dzisiaj',css:'soon'};
    if(days<=7) return {label:`Jeszcze ${days} ${days===1?'dzień':days<5?'dni':'dni'}`,css:'soon'};
    return {label:'Nabór do terminu',css:''};
  }

  function rowMarkup(e) {
    const status=statusOf(e);
    const tags=[...e.categories.map(c=>`<span class="tag">${h(c)}</span>`),
      ...e.genres.slice(0,3).map(g=>`<span class="tag genre">${h(g)}</span>`),
      ...(C.isNew(e,ymdToday()) ? ['<span class="tag new-tag">Nowe</span>'] : []),
      ...(state.organizer[e.id]?.stage ? ['<span class="tag progress-tag">'+h(stageNames[state.organizer[e.id].stage])+'</span>'] : []),
      ...(e.conditional ? ['<span class="tag conditional">Dodatkowy warunek</span>'] : []),
      ...(e.language==='angielski' ? ['<span class="tag english">EN</span>'] : []),
      ...(e.type!=='Konkurs' ? [`<span class="tag type">${h(e.type)}</span>`] : [])].join('');
    return `<article class="entry${isExpired(e)?' is-expired':''}">
      <div class="entry-main">
        <button class="entry-name" data-open="${h(e.id)}">${h(e.title)}</button>
        <p class="entry-summary">${h(e.summary)}</p>
        <div class="badges">${tags}</div>
      </div>
      <div class="entry-date-col"><div class="date-block"><span class="entry-date">${h(dateText(e.deadline))}</span><span class="date-status ${status.css}">${h(status.label)}</span></div></div>
      <div class="entry-prize-col"><div class="prize-text">${h(cashText(e))}</div><div class="entry-fee">${h(feeText(e))}</div></div>
      <div class="entry-actions"><button type="button" class="round-arrow favorite-star" data-favorite="${h(e.id)}" aria-pressed="${state.favorites.has(e.id)}" aria-label="Zapisz lub usuń z zapisanych: ${h(e.title)}">${state.favorites.has(e.id)?'★':'☆'}</button><button class="round-arrow" data-open="${h(e.id)}" aria-label="Zobacz: ${h(e.title)}" title="Zobacz szczegóły">›</button></div>
    </article>`;
  }

  function collectFilters(){
    const f={category:state.category};for(const [k,c] of Object.entries(controls))f[k==='search'?'q':k==='favorites'?'fav':k]=c.type==='checkbox'?c.checked:c.value;
    return f;
  }
  function filtered(){return C.filter(state.entries,collectFilters(),ymdToday(),state);}
  function save(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{announcement('Przeglądarka nie pozwala zapisać danych lokalnie.');return false;}}
  function toggleFavorite(id){if(state.favorites.has(id))state.favorites.delete(id);else state.favorites.add(id);save('oaza-literary-favorites',[...state.favorites]);render();}
  function setStatus(v){controls.status.value=C.statuses.includes(v)?v:'open';render();}
  function downloadIcs(items){const dated=items.filter(e=>C.validDate(e.deadline));if(!dated.length){announcement('Brak terminów do eksportu.');return;}const url=URL.createObjectURL(new Blob([C.ics(dated)],{type:'text/calendar;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='oaza-terminy.ics';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function updateOptions(){
    const candidates=state.entries.filter(e=>controls.status.value==='all'||C.status(e,ymdToday())===controls.status.value);
    const options={genre:[...new Set(candidates.flatMap(e=>e.genres))],form:[...new Set(candidates.flatMap(e=>e.forms||[]))],method:[...new Set(candidates.flatMap(e=>e.submissionMethods||[]))],ai:[...new Set(candidates.map(e=>e.aiPolicy||'Niepotwierdzone'))],debut:[...new Set(candidates.map(e=>e.debutPolicy||'Niepotwierdzone'))]};
    for(const [key,values] of Object.entries(options)){const el=controls[key],value=el.value;const label=el.options[0]?.textContent||'Wszystkie';if(value&&!values.includes(value))values.push(value);el.replaceChildren(new Option(label,''),...values.sort((a,b)=>a.localeCompare(b,'pl')).map(v=>new Option(v,v)));el.value=value;}
  }
  function renderCalendar(items){
    $('calendar-title').textContent=new Intl.DateTimeFormat('pl-PL',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(state.month+'-01T12:00:00Z'));
    const dated=items.filter(e=>e.deadline?.startsWith(state.month));const byDay=new Map();for(const e of dated){if(!byDay.has(e.deadline))byDay.set(e.deadline,[]);byDay.get(e.deadline).push(e);}
    $('calendar-grid').innerHTML=['Pn','Wt','Śr','Cz','Pt','So','Nd'].map(d=>'<span class="weekday">'+d+'</span>').join('')+C.monthDays(state.month).map(day=>day?'<button type="button" data-day="'+day+'" class="calendar-cell '+(byDay.has(day)?'has-events':'')+'" aria-pressed="'+(state.day===day)+'" aria-label="'+h(dateText(day))+', '+(byDay.get(day)?.length||0)+' terminów"><span>'+Number(day.slice(-2))+'</span>'+(byDay.has(day)?'<small>'+byDay.get(day).length+'</small>':'')+'</button>':'<span class="calendar-blank"></span>').join('');
    const selected=state.day&&state.day.startsWith(state.month)?byDay.get(state.day)||[]:dated;
    $('calendar-day').innerHTML='<h4>'+h(state.day?dateText(state.day):'Terminy w tym miesiącu')+'</h4>'+(selected.length?selected.map(e=>'<button type="button" class="calendar-entry" data-open="'+h(e.id)+'">'+h(dateText(e.deadline))+' · '+h(e.title)+'</button>').join(''):'<p>Brak terminów dla tego widoku.</p>');
    $('calendar-undated').textContent='Bez daty końca w aktualnym widoku: '+items.filter(e=>!e.deadline).length+'.';
  }
  function render() {
    updateOptions();
    renderHeroStats();
    const items=filtered();
    $('entries').innerHTML=items.map(rowMarkup).join('');
    $('entries').setAttribute('aria-busy','false');
    $('entries').hidden=state.view!=='list'||!items.length;
    $('list-header').hidden=state.view!=='list'||!items.length;
    $('empty-state').hidden=state.view!=='list'||Boolean(items.length);
    $('calendar-view').hidden=state.view!=='calendar';
    if(state.view==='calendar')renderCalendar(items);
    for(const btn of document.querySelectorAll('[data-view]'))btn.setAttribute('aria-pressed',String(btn.dataset.view===state.view));
    const count=['genre','type','prize','date','fee','lang','form','method','ai','debut'].filter(k=>controls[k].value).length;
    $('filter-count').textContent=count?'('+count+')':'';
    $('count-all').textContent=String(state.entries.filter(e=>controls.status.value==='all'||C.status(e,ymdToday())===controls.status.value).length);
    $('results-count').textContent=String(items.length);
    for(const el of document.querySelectorAll('[data-category]')) {
      const active=el.dataset.category===state.category;
      el.classList.toggle('active',active);
      el.setAttribute('aria-pressed',String(active));
    }
  }

  const queryKeys={q:'q',category:'c',genre:'g',type:'t',prize:'p',date:'d',fee:'f',lang:'l',sort:'s',status:'status',form:'form',method:'method',ai:'ai',debut:'debut',newOnly:'new'};
  function currentURL(extra={}){
    const u=new URL(window.location.href),f=collectFilters();u.search='';u.hash='';
    for(const [k,param] of Object.entries(queryKeys)){const v=f[k];if(v&&v!=='Wszystkie'&&!(k==='sort'&&v==='soon')&&!(k==='status'&&v==='open'))u.searchParams.set(param,v===true?'1':v);}
    if(state.view==='calendar'){u.searchParams.set('view','calendar');u.searchParams.set('month',state.month);if(state.day)u.searchParams.set('day',state.day);}
    for(const [k,v] of Object.entries(extra))if(v)u.searchParams.set(k,v);
    return u;
  }

  function detailHTML(e) {
    const status=statusOf(e);
    const tags=[...e.categories,...e.genres,e.type].map(x=>`<span class="tag">${h(x)}</span>`).join('');
    const block=(title,value)=>`<section class="detail-section"><h3>${h(title)}</h3><p>${h(value||'Nie podano')}</p></section>`;
    const extraLinks=e.otherLinks?.filter(Boolean).map((u,i)=>`<a href="${h(u)}" target="_blank" rel="noopener noreferrer">Dodatkowe źródło ${i+1}</a>`).join(' · ')||'';
    const linkText=e.linkType==='organizator'?'Przejdź do strony organizatora ↗':e.linkType==='materiały redakcji'?'Materiały redakcji ↗':'Przejdź do źródła informacyjnego ↗';
    return `<div class="detail-content">
      <div class="detail-topline">${tags}</div>
      <h2 id="detail-title">${h(e.title)}</h2>
      <p class="detail-subtitle">${h(e.summary)}</p>
      <div class="detail-hero-meta">
        <div class="meta-card"><small>Termin zgłoszeń</small><strong>${h(dateText(e.deadline))} · ${h(status.label)}</strong></div>
        <div class="meta-card"><small>Nagroda</small><strong>${h(e.prize)}</strong></div>
        <div class="meta-card"><small>Wpisowe</small><strong>${h(e.fee||'Niepotwierdzone')}</strong></div>
        <div class="meta-card"><small>Język</small><strong>${h(e.language)}</strong></div>
      </div>
      ${e.conditional?'<p class="link-caveat">Uwaga: konkurs ma dodatkowe warunki osobiste lub zawodowe. Zobacz niżej.</p>':''}
      ${block('Co trzeba przygotować',e.length)}
      ${block('Forma utworu',e.format)}
      ${block('Kto może wziąć udział',e.eligibility)}
      ${block('Najważniejsze zasady',e.rules)}
      ${block('Jak i gdzie zgłosić',e.submission)}
      ${block('Zasady AI',e.aiPolicy||'Niepotwierdzone')}
      ${block('Dostępność dla debiutantów',e.debutPolicy||'Niepotwierdzone')}
      ${block('Stan weryfikacji', (e.verificationStatus||'Niepotwierdzone')+(e.lastVerifiedAt?' · '+dateText(e.lastVerifiedAt):''))}
      <section class="detail-section organizer-panel"><h3>Mój organizer</h3><label>Etap<select id="organizer-stage"><option value="">Bez statusu</option>${Object.entries(stageNames).map(([v,label])=>'<option value="'+v+'" '+(state.organizer[e.id]?.stage===v?'selected':'')+'>'+h(label)+'</option>').join('')}</select></label><label>Notatka (tylko na tym urządzeniu)<textarea id="organizer-note" rows="3" maxlength="2000">${h(state.organizer[e.id]?.note||'')}</textarea></label><button type="button" class="secondary-action" id="save-organizer">Zapisz status i notatkę</button></section>
      <div class="detail-actions">
        ${e.link?`<a href="${h(e.link)}" class="official-link" target="_blank" rel="noopener noreferrer">${linkText}</a>`:''}
        ${e.deadline?'<button type="button" class="secondary-action" id="detail-ics">Dodaj do kalendarza (.ics)</button>':''}
        <button type="button" class="secondary-action" id="copy-detail">Kopiuj link do wpisu</button>
        <button type="button" class="secondary-action" id="favorite-detail">${state.favorites.has(e.id)?'★ Zapisane':'☆ Zapisz na później'}</button>
      </div>
      ${e.linkType==='informacja'?'<p class="link-caveat">Dla tej pozycji nie udało się potwierdzić bezpośredniego odnośnika organizatora. Powyższa strona jest źródłem informacyjnym.</p>':''}
      ${extraLinks?`<div class="detail-other">${extraLinks}</div>`:''}
    </div>`;
  }

  function openDetail(id,{history=true}={}) {
    const e=state.entries.find(x=>x.id===id);
    if(!e) return;
    $('detail-content').innerHTML=detailHTML(e);
    if(!dialog.open) dialog.showModal();
    if(history) window.history.replaceState(null,'',currentURL({id:e.id}));
    $('copy-detail').addEventListener('click',()=>copyLink(new URL('?id='+encodeURIComponent(e.id),window.location.href).toString()));
    $('favorite-detail').addEventListener('click',()=>{
      toggleFavorite(e.id);
      $('favorite-detail').textContent=state.favorites.has(e.id)?'★ Zapisane':'☆ Zapisz na później';
    });
    $('detail-ics')?.addEventListener('click',()=>downloadIcs([e]));
    $('save-organizer').addEventListener('click',()=>{const stage=$('organizer-stage').value,note=$('organizer-note').value.trim();if(stage||note)state.organizer[e.id]={stage:stage||'plan',note};else delete state.organizer[e.id];if(save('oaza-literary-organizer',state.organizer))announcement('Zapisano w organizerze.');render();});
  }

  function clearDetailURL() {
    if(new URL(location.href).searchParams.has('id')) window.history.replaceState(null,'',currentURL());
  }

  function reset(){state.category='Wszystkie';state.day=null;for(const [key,c] of Object.entries(controls)){if(c.type==='checkbox')c.checked=false;else c.value=key==='sort'?'soon':key==='status'?'open':'';}render();window.history.replaceState(null,'',currentURL());}
  function restoreQuery(){
    const p=new URL(location.href).searchParams;
    if(['Proza','Poezja','Inne'].includes(p.get('c')))state.category=p.get('c');
    controls.status.value=C.statuses.includes(p.get('status'))?p.get('status'):p.get('x')==='1'?'all':'open';
    updateOptions();
    for(const [k,param] of Object.entries(queryKeys)){const el=k==='q'?controls.search:controls[k];if(!el||k==='status')continue;const v=p.get(param);if(el.type==='checkbox')el.checked=v==='1';else if(v!==null&&(k==='q'||[...el.options].some(o=>o.value===v)))el.value=v;}
    if(p.get('fav')==='1')controls.favorites.checked=true;
    if(p.get('view')==='calendar'){state.view='calendar';const m=p.get('month');if(m&&C.validDate(m+'-01'))state.month=m;const day=p.get('day');if(C.validDate(day)&&day.startsWith(state.month))state.day=day;}
    return p.get('id');
  }
  function initEvents() {
    for(const btn of document.querySelectorAll('[data-category]')) btn.addEventListener('click',()=>{state.category=btn.dataset.category;render();});
    for(const c of Object.values(controls)) c.addEventListener(c.type==='search'?'input':'change',render);
    $('clear-filters').addEventListener('click',reset);
    $('empty-reset').addEventListener('click',reset);
    $('share-filters').addEventListener('click',()=>copyLink(currentURL().toString()));
    $('entries').addEventListener('click',(evt)=>{const favorite=evt.target.closest('[data-favorite]');if(favorite){toggleFavorite(favorite.dataset.favorite);const button=document.querySelector('[data-favorite="'+favorite.dataset.favorite+'"]');button?.focus();return;}const target=evt.target.closest('[data-open]');if(target)openDetail(target.dataset.open);});
    for(const btn of document.querySelectorAll('[data-status]'))btn.addEventListener('click',()=>{setStatus(btn.dataset.status);$('results').scrollIntoView({block:'start'});});
    for(const btn of document.querySelectorAll('[data-view]'))btn.addEventListener('click',()=>{state.view=btn.dataset.view;render();});
    $('filter-toggle').addEventListener('click',()=>{const expanded=$('filter-toggle').getAttribute('aria-expanded')!=='true';$('filter-toggle').setAttribute('aria-expanded',String(expanded));$('extra-filters').classList.toggle('expanded',expanded);});
    $('export-ics').addEventListener('click',()=>downloadIcs(filtered()));
    for(const [id,step] of [['prev-month',-1],['next-month',1]])$(id).addEventListener('click',()=>{state.month=C.shiftMonth(state.month,step);state.day=null;render();});
    $('calendar-grid').addEventListener('click',evt=>{const btn=evt.target.closest('[data-day]');if(btn){state.day=state.day===btn.dataset.day?null:btn.dataset.day;render();}});
    $('calendar-day').addEventListener('click',evt=>{const btn=evt.target.closest('[data-open]');if(btn)openDetail(btn.dataset.open);});
    $('close-detail').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',(evt)=>{if(evt.target===dialog) dialog.close();});
    dialog.addEventListener('close',clearDetailURL);
    document.addEventListener('keydown',(evt)=>{
      if(evt.key==='/' && !dialog.open && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)) {
        evt.preventDefault();controls.search.focus();
      }
    });
  }

  async function init() {
    try {
      const res=await fetch('./data.json',{cache:'no-cache'});
      if(!res.ok) throw Error(`HTTP ${res.status}`);
      const data=await res.json();
      state.entries=data.entries;
      const updatedLabel = $('data-updated');
      if (updatedLabel) {
        const value = data.updated;
        const date = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value+'T12:00:00Z') : null;
        updatedLabel.textContent = date && Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value
          ? new Intl.DateTimeFormat('pl-PL', {day:'numeric', month:'long', year:'numeric', timeZone:'UTC'}).format(date)
          : 'Nie podano';
      }
      try {const saved=JSON.parse(localStorage.getItem('oaza-literary-favorites')||'[]');state.favorites=new Set(Array.isArray(saved)?saved:[]);}catch{}
      try{const saved=JSON.parse(localStorage.getItem('oaza-literary-organizer')||'{}');if(saved&&typeof saved==='object'&&!Array.isArray(saved))for(const e of state.entries){const v=saved[e.id];if(v&&C.stages.includes(v.stage))state.organizer[e.id]={stage:v.stage,note:typeof v.note==='string'?v.note.slice(0,2000):''};}}catch{}
      $('history-list').innerHTML=(data.history||[]).slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>'<p><strong>'+h(dateText(x.date))+'</strong> · '+h(x.description)+'</p>').join('')||'<p>Brak zapisanej historii.</p>';
      updateOptions();
      renderHeroStats();
      let lastStatsDay = ymdToday();
      const refreshDay = () => {
        if (lastStatsDay !== ymdToday()) {
          lastStatsDay = ymdToday();
          renderHeroStats();
          render();
        }
      };
      window.setInterval(refreshDay, 60000);
      document.addEventListener('visibilitychange', refreshDay);
      $('count-all').textContent=String(state.entries.length);
      initEvents();
      const detailId=restoreQuery();
      render();
      if(detailId) {if(state.entries.some(e=>e.id===detailId))openDetail(detailId,{history:false});else announcement('Nie znaleziono tego ogłoszenia.');}
    } catch(err) {
      $('entries').setAttribute('aria-busy','false');
      $('entries').innerHTML='<div class="empty-state"><h3>Nie udało się załadować listy</h3><p>Odśwież stronę i spróbuj ponownie.</p></div>';
      console.error('Catalogue load failed',err);
    }
  }
  init();
})();
