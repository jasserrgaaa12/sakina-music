const catalog=(()=>{
 const saved='Guardada|Saved|Yadda saxlanıldı', saveTrack='Descargar|Download|Endir', preview='Escuchar|Listen|Dinlə', online='Buscar en línea|Search online|Onlayn axtar', local='Mi biblioteca|My library|Kitabxanam', moreTracks='Más canciones|More songs|Daha çox mahnı'
 const genres=['Lo-fi','Pop','Piano','Chill','Rock','Jazz','Dance']
 const sample=new Audio(), jobs=new Map(), cache=new Map()
 let active=null, results=[],term='',busy=false,problem='',next=1,controller=null
 const title=x=>x.title||'–',key=x=>'ov-'+x.id, stored=x=>tracks.find(y=>y.credit?.id===x.id||y.file?.name===key(x)+'.mp3')
 function credit(x){
  if(!x||typeof x.license!=="string"||!/^([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/i.test(x.id))return ''
  let cc=/^https:\/\/creativecommons\.org\/(?:licenses|publicdomain)\/[a-z-]+\/\d\.\d\/?$/i.test(x.license_url||'')
  if(!cc)return ''
  return '<span class="attribution"><a href="https://openverse.org/audio/'+x.id+'/" target="_blank" rel="noreferrer">Openverse</a> · <a target="_blank" rel="noreferrer" href="'+esc(x.license_url)+'">CC '+esc(x.license.toUpperCase())+'</a></span>'
 }
 function valid(x){
  if(!x||typeof x.license!=='string'||!credit(x)||x.mature||typeof x.title!=='string'||typeof x.creator!=='string')return false
  try{let u=new URL(x.url);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&((/^prod-\d+\.storage\.jamendo\.com$/.test(u.hostname)&&/^mp3/.test(u.searchParams.get('format')))||(['upload.wikimedia.org','cdn.freesound.org','files.freemusicarchive.org','freemusicarchive.org'].includes(u.hostname)&&/\.mp3$/i.test(u.pathname)))}catch{return false}
 }
 function box(){
  return '<form id="onlineSearch"><input id="q" maxlength="140" type="search" enterkeyhint="search" placeholder="'+t('Canción, artista o género|Song, artist or genre|Mahnı, ifaçı və ya janr')+'" value="'+esc(query)+'"><button class="primary" type="submit" aria-label="'+t(online)+'">'+icon('search')+'<span>'+t(online)+'</span></button></form><div class="chips genres">'+genres.map((s,i)=>btn('genre:'+i,'',s)).join('')+'</div><small class="provider">'+t('Openverse · Música con licencia abierta. Solo se envía tu búsqueda al pulsar Buscar o elegir un género.|Openverse · Openly licensed music. Only your search term is shared when you search online or choose a genre.|Openverse · Açıq lisenziyalı musiqi. Yalnız onlayn axtarışda və ya janr seçdikdə sorğun göndərilir.')+'</small>'
 }
 function resultHTML(x,i){
  const has=stored(x),job=jobs.get(x.id),playing=active===x
  let thumb='<img alt="" class="cover thumb" loading="lazy" referrerpolicy="no-referrer" src="https://api.openverse.org/v1/audio/'+x.id+'/thumb/">'
  return '<div class="track found" data-result="'+x.id+'"><button class="artbutton" aria-label="'+t(playing?pause:preview)+' · '+esc(title(x))+'" data-do="listen:'+i+'">'+thumb+icon(playing?'pause':'play')+'</button><div class="grow"><b>'+esc(title(x))+'</b><small>'+esc(x.creator)+(x.duration?' · '+time(x.duration/1000):'')+'</small>'+credit(x)+'</div>'+(has?btn('stored:'+i,'check',saved,'saved'):job?btn('cancelSave:'+i,'x',job.label,'soft',t('Cancelar|Cancel|Ləğv et')):btn('saveOnline:'+i,'download',saveTrack,'soft getSong'))+'</div>'
 }
 function html(){
  let arr=collection(),show=term&&term===query.trim(),localHits=arr.length&&query.trim()?section(local)+rows(arr):''
  if(!show)return localHits+(query.trim()?'':section('Descubre música|Discover music|Musiqi kəşf et')+'<div class="genregrid">'+[0,1,3,2].map((v,i)=>'<button data-do="genre:'+v+'" style="background-image:linear-gradient(0deg,#090718cc,transparent),url('+i+'.jpg)">'+genres[v]+'</button>').join('')+'</div>')
  return section('En línea|Online|Onlayn')+results.map(resultHTML).join('')+'<div class="netstatus" role="status">'+(busy?'<p>'+t('Buscando…|Searching…|Axtarılır…')+'</p>':problem?'<p>'+t(problem)+'</p>'+btn('again','refresh-cw','Reintentar|Retry|Yenidən cəhd et','soft'):(!results.length?'<p>'+t('No encontré MP3 con licencia abierta. Prueba otro artista o género.|No openly licensed MP3s found. Try another artist or genre.|Açıq lisenziyalı MP3 tapılmadı. Başqa ifaçı və ya janr seç.')+'</p>':'')+(next?btn('moreOnline','plus',moreTracks,'soft'):''))+'</div>'+localHits
 }
 async function coverArt(id){
  try{
   let r=await fetch('https://api.openverse.org/v1/audio/'+id+'/thumb/',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6000)})
   if(!r.ok||!/^image\/(jpeg|png|webp)/i.test(r.headers.get('content-type')))return null
   let picture=await r.blob()
   return picture.size<2000000?picture:null
  }catch{return null}
 }
 function refresh(){
  if(page!=='search'||!$('#results'))return
  $('#results').innerHTML=html();draw()
 }
 function stop(){active=null;sample.pause();sample.removeAttribute('src');sample.load()}
 function changedQuery(){stop();controller?.abort();controller=null;if(query.trim()!==term){term='';results=[]}busy=false;refresh()}
 async function find(n=1){
  let q=query.trim()
  if(!q){$('#q')?.focus();return}
  $('#q')?.blur();controller?.abort();stop()
  if(n==1||term!==q){results=[];term=q;next=1}
  let id=q+'::'+n,ctl=controller=new AbortController()
  busy=true;problem='';refresh()
  const timer=setTimeout(()=>ctl.abort('timeout'),18000)
  try{
   if(!cache.has(id)){
    const params=new URLSearchParams({q:q==='Lo-fi'?'lofi':q,category:'music'})
    if(n>1)params.set('page',n)
    let r=await fetch('https://api.openverse.org/v1/audio/?'+params,{signal:ctl.signal,credentials:'omit',referrerPolicy:'no-referrer'})
    if(!r.ok)throw Error(String(r.status))
    let data=await r.json()
    if(!Array.isArray(data.results))throw Error()
    if(cache.size>=18)cache.delete(cache.keys().next().value)
    cache.set(id,{items:data.results.filter(valid),next:data.page_count>n?n+1:0})
   }
   if(ctl!==controller||ctl.signal.aborted)return
   let batch=cache.get(id)
   for(let x of batch.items)if(!results.some(v=>v.id===x.id||v.url===x.url))results.push(x)
   next=batch.next
  }catch(e){
   if(ctl!==controller||ctl.signal.aborted&&ctl.signal.reason!=='timeout')return
   problem=e.message==='429'?'Openverse alcanzó su límite. Intenta más tarde.|Openverse rate limit reached. Try again later.|Openverse limiti doldu. Sonra yenidən cəhd et.':'No se pudo consultar Openverse. Revisa tu conexión o inténtalo más tarde.|Openverse unavailable. Check your connection or try later.|Openverse əlçatan deyil. Bağlantını yoxla və ya sonra yenidən cəhd et.'
  }finally{clearTimeout(timer);if(ctl===controller){busy=false;refresh()}}
 }
 function listen(x){
  if(active===x){stop();refresh();return}
  let y=stored(x)
  if(y){stop();start(y.id,ids());return}
  stop();a.pause();active=x;sample.src=x.url;sample.volume=a.volume;refresh()
  sample.play().catch(()=>{if(active===x){stop();refresh();toast(t('No se pudo reproducir esta pista.|Unable to play this track.|Mahnını oxutmaq mümkün olmadı.'))}})
 }
 sample.onended=()=>{stop();refresh()}
 function playable(file){
  return new Promise((resolve,reject)=>{
   let el=new Audio(),url=URL.createObjectURL(file),timer=setTimeout(()=>done(false),12000)
   function done(ok){clearTimeout(timer);el.onloadedmetadata=el.onerror=null;URL.revokeObjectURL(url);ok?resolve(el.duration):reject(Error())}
   el.onloadedmetadata=()=>done(isFinite(el.duration)&&el.duration>0);el.onerror=()=>done(false);el.preload='metadata';el.src=url;el.load()
  })
 }
 async function download(x){
  if(!x||jobs.has(x.id)||stored(x)||!valid(x))return
  if(jobs.size>=3)return toast(t('Espera a que termine una descarga.|Wait for a download to finish.|Endirmənin bitməsini gözlə.'))
  let job={ctl:new AbortController(),label:'…'},signal=job.ctl.signal
  jobs.set(x.id,job);refresh()
  let timeout=setTimeout(()=>job.ctl.abort('timeout'),90000)
  try{
   let picture=coverArt(x.id);let url=new URL(x.url)
   if(url.hostname.endsWith('.jamendo.com'))url.searchParams.set('download','1')
   let response
   for(let src of new Set([url.href,x.url])){
    try{response=await fetch(src,{signal,credentials:'omit',referrerPolicy:'no-referrer'});if(response.ok)break}catch(e){if(signal.aborted)throw e}
   }
   if(!response?.ok)throw Error()
   let total=Number(response.headers.get('content-length')),limit=50e6
   if(total>limit)throw Error('large')
   let parts=[],bytes=0,reader=response.body.getReader(),last=0
   while(true){
    const {done,value}=await reader.read();if(done)break
    bytes+=value.byteLength;if(bytes>limit){reader.cancel();throw Error('large')}
    parts.push(value)
    if(Date.now()-last>380){last=Date.now();job.label=total?Math.min(99,Math.floor(bytes/total*100))+'%':(bytes/1e6).toFixed(1)+' MB';const badge=$('[data-result="'+x.id+'"] button[data-do^="cancelSave:"]');if(badge&&badge.lastChild?.nodeType===3)badge.lastChild.textContent=job.label}
   }
   const file=new File(parts,[key(x),'.mp3'].join(''),{type:'audio/mpeg'})
   const duration=await playable(file);const artwork=await picture
   if(x.duration&&duration<x.duration/1000*.88)throw Error()
   if(signal.aborted)throw Error();if(stored(x))return
   let id=Date.now();while(track(id))id++
   let item={id,file,picture:artwork,name:title(x),artist:x.creator,album:'Openverse',duration,credit:{id:x.id,license:x.license,license_url:x.license_url}}
   await write(item);load(item)
   state.meta[id]={name:item.name,artist:item.artist,album:item.album,credit:item.credit}
   persist();navigator.storage?.persist?.().catch(()=>{})
   if(page!=='search'&&!modal.open)render()
   toast(t('Guardada en Biblioteca|Saved to Library|Kitabxanada saxlanıldı')+' · '+item.name)
  }catch(e){
   if(!signal.aborted||signal.reason==='timeout')toast(t(e.message==='large'?'Máximo 50 MB por pista.|Maximum 50 MB per track.|Hər mahnı üçün maksimum 50 MB.':e.name==='QuotaExceededError'?'No hay espacio disponible.|Storage full.|Yaddaş doludur.':'No se pudo guardar. Prueba otra canción o revisa tu conexión.|Could not save. Try another track or check your connection.|Saxlamaq mümkün olmadı. Başqa mahnı seç və ya bağlantını yoxla.'))
  }finally{clearTimeout(timeout);jobs.delete(x.id);refresh()}
 }
 function action(k,i){
  switch(k){
   case 'genre':query=genres[i];$('#q').value=query;find();break
   case 'moreOnline':case 'again':find(next||1);break
   case 'listen':listen(results[i]);break
   case 'saveOnline':download(results[i]);break
   case 'cancelSave':jobs.get(results[i].id)?.ctl.abort();break
   case 'stored':target=stored(results[i]);if(target)choose();break
   default:return false
  }return true
 }
 document.addEventListener('submit',e=>{if(e.target.id==='onlineSearch'){e.preventDefault();find()}})
 function leave(){stop();controller?.abort();controller=null;busy=false;term='';results=[]}
 function resumeLocal(){if(active){stop();refresh()}}
 return {box,html,action,changedQuery,leave,resumeLocal,credit,refresh}
})()
