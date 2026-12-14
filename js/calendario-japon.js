'use strict';
const $=id=>document.getElementById(id);
let catalog=null,section='lanzamientos',period='day',page=1,anchorDate=null,followToday=true;
const pageSize=20;
const publicCatalogBase='https://mardant-calendario-japon.pages.dev/';
const todayPeru=(now=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
const isoDay=date=>date.toISOString().slice(0,10);

const calendarSections=['lanzamientos','preventas','gashapones','pokemon'];
const urlPeriods={day:'dia',week:'semana',month:'mes'};
function validCalendarDate(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return false;
  const date=new Date(value+'T00:00:00Z');
  return Number.isFinite(date.getTime())&&isoDay(date)===value;
}
function calendarStateFromSearch(search,today=todayPeru()){
  const params=new URLSearchParams(search);
  const selectedSection=params.get('categoria')||params.get('section');
  const selectedPeriod=params.get('periodo')||params.get('period');
  const rawPage=params.get('pagina')||params.get('page')||'1';
  const selectedDate=params.get('fecha')||params.get('date');
  const requestedPage=Number(rawPage);
  return {
    section:calendarSections.includes(selectedSection)?selectedSection:'lanzamientos',
    period:Object.keys(urlPeriods).find(value=>value===selectedPeriod||urlPeriods[value]===selectedPeriod)||'day',
    page:/^[1-9]\d*$/.test(rawPage)&&Number.isSafeInteger(requestedPage)?requestedPage:1,
    anchorDate:validCalendarDate(selectedDate)?selectedDate:today,
    followToday:!validCalendarDate(selectedDate)
  };
}
function restoreCalendarState(){
  const state=calendarStateFromSearch(window.location.search);
  ({section,period,page,anchorDate,followToday}=state);
}
function syncCalendarUrl(mode='replace'){
  const url=new URL(window.location.href);
  for(const alias of ['section','period','page','date'])url.searchParams.delete(alias);
  url.searchParams.set('categoria',section);
  url.searchParams.set('periodo',urlPeriods[period]);
  url.searchParams.set('fecha',anchorDate);
  url.searchParams.set('pagina',String(page));
  if(url.href!==window.location.href){
    window.history[mode==='push'?'pushState':'replaceState'](null,'',url.pathname+url.search+url.hash);
  }
}

function currentRange(mode,anchor=todayPeru()){
  if(mode==='day')return[anchor,anchor];
  const date=new Date(anchor+'T00:00:00Z');
  if(mode==='week'){
    const monday=new Date(date);monday.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
    const sunday=new Date(monday);sunday.setUTCDate(monday.getUTCDate()+6);
    return[isoDay(monday),isoDay(sunday)];
  }
  return[anchor.slice(0,7)+'-01',isoDay(new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)))];
}
function matchesPeriod(product,range,mode){
  if(!product.start_date||!product.end_date)return false;
  if(mode==='day'&&!['exact_date','shipping_date'].includes(product.date_type))return false;
  if(mode==='week'&&!['exact_date','shipping_date','week'].includes(product.date_type))return false;
  return product.start_date<=range[1]&&product.end_date>=range[0];
}
function stale(product){return !product.checked_at||Date.now()-Date.parse(product.checked_at)>36*3600*1000;}
function messageFor(product){const prefix='Hola, Mardant. Quiero consultar por el lote '+product.code;if(product.section==='pokemon')return prefix+' de Pokémon.';if(product.section==='preventas')return prefix+' en preventa.';if(product.label.toLowerCase().startsWith('semana'))return prefix+', anunciado para la '+product.label.toLowerCase()+'.';if(!product.start_date)return prefix+', con fecha de lanzamiento por confirmar.';return prefix+', anunciado para '+(['exact_date','shipping_date'].includes(product.date_type)?'el ':'')+product.label+'.';}
function rangeLabel(range,mode=period){
  const day=value=>new Intl.DateTimeFormat('es-PE',{day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(value+'T00:00:00Z'));
  if(mode==='day')return(range[0]===todayPeru()?'Hoy ':'')+day(range[0]);
  if(mode==='week')return'Del '+day(range[0])+' al '+day(range[1]);
  return new Intl.DateTimeFormat('es-PE',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(range[0]+'T00:00:00Z'));
}
function render(historyMode='replace'){
  const dated=section==='lanzamientos'||section==='gashapones',range=currentRange(period,anchorDate);
  $('period-controls').hidden=!dated;
  document.querySelectorAll('[data-section]').forEach(button=>{const active=button.dataset.section===section;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
  document.querySelectorAll('[data-period]').forEach(button=>{const active=button.dataset.period===period;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
  if(!catalog){syncCalendarUrl(historyMode);return;}
  const rows=catalog.products.filter(p=>p.section===section&&(!dated||matchesPeriod(p,range,period)));
  const pages=Math.max(1,Math.ceil(rows.length/pageSize));page=Math.max(1,Math.min(page,pages));
  syncCalendarUrl(historyMode);
  $('count').textContent=rows.length+(rows.length===1?' producto':' productos');
  $('context').textContent=section==='pokemon'?'Disponibilidad sujeta a confirmación':section==='preventas'?'Preventas sujetas a confirmación':rangeLabel(range);
  $('page').textContent='Página '+page+' de '+pages;$('prev').disabled=page===1;$('next').disabled=page===pages;
  const grid=$('grid');grid.replaceChildren();
  for(const p of rows.slice((page-1)*pageSize,page*pageSize)){
    const card=document.createElement('article');card.className='card';
    const wrap=document.createElement('div');wrap.className='photo-wrap';
    const img=document.createElement('img');img.className='photo';img.src=p.image;img.alt='Producto '+p.code+' · Mardant';img.loading='lazy';img.draggable=false;wrap.append(img);
    const info=document.createElement('div');info.className='info';
    const timing=document.createElement('div');timing.className='date';
    const label=document.createElement('span');label.className='date-label';label.textContent=section==='pokemon'?'Disponibilidad':section==='preventas'?'Preventa':p.date_type.startsWith('shipping')?'Envío':'Lanzamiento';
    const value=document.createElement('span');value.className='date-value';value.textContent=section==='pokemon'?(stale(p)?'Por confirmar':'Disponible'):p.label;timing.append(label,value);
    const code=document.createElement('div');code.className='code';const strong=document.createElement('strong');strong.textContent=p.code;code.append(document.createTextNode('Código: '),strong);
    const consult=document.createElement('a');consult.className='consult';consult.textContent='Consultar por WhatsApp';consult.href='https://wa.me/51985135331?text='+encodeURIComponent(messageFor(p));consult.target='_blank';consult.rel='noopener noreferrer';
    info.append(timing,code,consult);card.append(wrap,info);grid.append(card);
  }
  if(!rows.length){const empty=document.createElement('div');empty.className='empty';empty.textContent=dated&&anchorDate!==todayPeru()?'No hay lanzamientos confirmados para este periodo.':dated?'No hay lanzamientos confirmados para '+(period==='day'?'hoy. Revisa también Semana o Mes.':period==='week'?'esta semana. Revisa también Mes.':'este mes.'):'No hay productos disponibles en esta categoría.';grid.append(empty);}
}
let fetching=false,lastFetchAt=0;
async function loadCatalog(){
  if(fetching)return;fetching=true;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);
  try{
    const response=await fetch(publicCatalogBase+'catalog.json',{cache:'no-cache',credentials:'omit',signal:controller.signal});
    if(!response.ok)throw Error('load');
    const data=await response.json();
    if(data.schema!==1||!Array.isArray(data.products))throw Error('schema');
    const products=data.products.map(product=>{if(!/^images\/MD-[A-Z2-9]{5}-[a-f0-9]{16}\.webp$/.test(product.image))throw Error('image');return {...product,image:publicCatalogBase+product.image};});
    if(!catalog||catalog.generated_at!==data.generated_at){catalog={...data,products};render();}
  }catch{
    if(!catalog){const error=document.createElement('div');error.className='empty';error.textContent='No pudimos cargar el catálogo. Volveremos a intentarlo automáticamente.';$('grid').replaceChildren(error);}
  }finally{clearTimeout(timeout);fetching=false;lastFetchAt=Date.now();}
}
function setup(){
  restoreCalendarState();
  render();
  document.querySelectorAll('[data-section]').forEach(button=>button.addEventListener('click',()=>{section=button.dataset.section;page=1;render('push');}));
  document.querySelectorAll('[data-period]').forEach(button=>button.addEventListener('click',()=>{period=button.dataset.period;page=1;render('push');}));
  for(const[id,delta]of[['prev',-1],['next',1]])$(id).addEventListener('click',()=>{if(!catalog||$(id).disabled)return;page+=delta;render('push');$('grid').scrollIntoView({behavior:'smooth',block:'start'});});
  window.addEventListener('popstate',()=>{restoreCalendarState();render();});
  void loadCatalog();
  let previousDay=todayPeru();
  function refresh(){
    const nextDay=todayPeru();if(nextDay!==previousDay){previousDay=nextDay;if(followToday){anchorDate=nextDay;page=1;render();}}
    if(!document.hidden&&Date.now()-lastFetchAt>=5*60000)void loadCatalog();
  }
  setInterval(refresh,60000);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pageshow',refresh);
}
if(typeof document!=='undefined')setup();

