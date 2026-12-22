const catalog=(()=>{
 function credit(x){
  if(!x||typeof x.license!=="string"||!/^([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/i.test(x.id))return ''
  let cc=/^https:\/\/creativecommons\.org\/(?:licenses|publicdomain)\/[a-z-]+\/\d\.\d\/?$/i.test(x.license_url||'')
  if(!cc)return ''
  return '<span class="attribution"><a href="https://openverse.org/audio/'+x.id+'/" target="_blank" rel="noreferrer">Openverse</a> · <a target="_blank" rel="noreferrer" href="'+esc(x.license_url)+'">CC '+esc(x.license.toUpperCase())+'</a></span>'
 }
 const label='Enlaces guardados|Saved links|Yadda saxlanılan keçidlər', searchYT='Buscar en YouTube|Search YouTube|YouTube-da axtar', playHere='Ver aquí|Watch here|Burada izlə',addLink='Guardar enlace|Save link|Keçidi saxla',removeLink='Quitar enlace|Remove link|Keçidi sil',outside='Abrir en YouTube|Open in YouTube|YouTube-da aç'
 const valid=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{11}$/.test(id)
 const watch=id=>'https://www.youtube.com/watch?v='+id
 let current='',saved=[]
 try{saved=JSON.parse(Profiles.memory.sakVideos||'[]').filter(x=>valid(x?.id)&&typeof x.name==='string')}catch{}
 function parse(value){
  try{
   let raw=value.trim(),u=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw)
   if(u.username||u.password||u.port)return ''
   let host=u.hostname.toLowerCase().replace(/^www\./,''),parts=u.pathname.split('/')
   let id=host==='youtu.be'?parts[1]:['youtube.com','music.youtube.com','m.youtube.com','youtube-nocookie.com'].includes(host)?(parts[1]==='watch'?u.searchParams.get('v'):['shorts','live','embed'].includes(parts[1])?parts[2]:''):''
   return valid(id)?id:''
  }catch{return ''}
 }
 const getAudio='Descargar audio|Download audio|Audionu endir',paste='Pegar enlace|Paste link|Keçidi yapışdır',stopGet='Cancelar|Cancel|Ləğv et'
 const guide='Pega un enlace directo HTTPS a un audio que puedas descargar. Los enlaces de YouTube se reproducen en línea.|Paste a direct HTTPS link to audio you can download. YouTube links play online.|Endirməyə icazə verilən audio faylının birbaşa HTTPS keçidini daxil et. YouTube videoları onlayn açılır.'
 const unsuitable='Este enlace no entrega un archivo de audio compatible. Usa el enlace directo de descarga, no la página de la canción.|This link does not return a supported audio file. Use the direct download link instead of a song page.|Bu keçid uyğun audio faylı açmır. Mahnının səhifəsi əvəzinə birbaşa endirmə keçidindən istifadə et.'
 const failed='No se pudo descargar. Revisa tu conexión. Si el sitio bloquea la descarga, guarda el audio autorizado en Archivos y usa Importar música.|Download failed. Check your connection. If the site blocks downloads, save permitted audio in Files and use Import music.|Endirmə alınmadı. İnterneti yoxla. Sayt endirməni bloklayırsa, icazəli audionu Fayllarda saxla və Musiqi idxal et düyməsinə toxun.'
 const big='El archivo supera los 80 MB.|The file exceeds 80 MB.|Fayl 80 MB-dan böyükdür.'
 let job=null,message='',lastId=null
 const isURL=q=>/^[a-z][a-z0-9+.-]*:\/\//i.test(q.trim())
 function direct(q){
  try{
   let u=new URL(q.trim())
   if(u.protocol!=='https:'||u.username||u.password||u.port||!u.hostname.includes('.')||/^(?:\d+\.){3}\d+$/.test(u.hostname)||/(^|\.)(localhost|local|internal|youtube\.com|youtube-nocookie\.com|youtu\.be|googlevideo\.com|spotify\.com|music\.apple\.com)\.?$/i.test(u.hostname))return null
   return u
  }catch{return null}
 }
 function status(){
  let el=$('#audioStatus');if(!el)return
  el.innerHTML=job?'<div class="row"><progress class="grow" '+(job.total?'max="'+job.total+'" value="'+job.size+'"':'')+'></progress><span>'+job.progress+'</span>'+btn('cancelGet','x','','',stopGet)+'</div>':message?'<p>'+esc(message)+'</p>'+(lastId&&track(lastId)?'<div class="row">'+btn('songFromURL','play',play,'primary fill')+btn('lib','library',lib,'soft')+'</div>':''):''
  draw()
 }
 async function pasteLink(){
  try{
   let val=(await navigator.clipboard.readText()).trim()
   if(!$('#q'))return
   if(!isURL(val)&&!parse(val))throw Error()
   $('#q').value=query=val;changedQuery();$('#q').blur()
  }catch{$('#q')?.focus();toast(t('Mantén pulsado el campo y toca Pegar.|Touch and hold the field and tap Paste.|Sahəni basıb saxla və Yapışdır seç.'))}
 }
 function checkAudio(file){
  return new Promise((resolve,reject)=>{
   const el=document.createElement('audio'),url=URL.createObjectURL(file),timer=setTimeout(()=>finish(false),16000)
   function finish(ok){clearTimeout(timer);el.onloadedmetadata=el.onerror=null;URL.revokeObjectURL(url);ok?resolve(el.duration):reject(Error('invalid'))}
   el.onloadedmetadata=()=>finish(Number.isFinite(el.duration)&&el.duration>0)
   el.onerror=()=>finish(false);el.preload='metadata';el.src=url;el.load()
  })
 }
 async function download(){
  const url=direct(query)
  if(job||!url)return
  $('#q')?.blur()
  const ctl=new AbortController(),signal=ctl.signal
  job={ctl,progress:'…',size:0,total:0};message='';lastId=null;status()
  const timeout=setTimeout(()=>ctl.abort('timeout'),120000)
  try{
   let response=await fetch(url.href,{signal,credentials:'omit',referrerPolicy:'no-referrer'})
   if(!response.ok||!response.body)throw Error('network')
   const mime=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()
   const types={'audio/mpeg':'mp3','audio/mp3':'mp3','audio/mp4':'m4a','audio/x-m4a':'m4a','audio/aac':'aac','audio/x-aac':'aac','audio/wav':'wav','audio/wave':'wav','audio/x-wav':'wav','audio/flac':'flac','audio/x-flac':'flac','audio/ogg':'ogg'}
   let ext=types[mime],name=new URL(response.url).pathname.split('/').pop()
   try{name=decodeURIComponent(name)}catch{}
   if(!ext&&['application/octet-stream','application/ogg','binary/octet-stream',''].includes(mime)&&audioExt.test(name))ext=name.split('.').pop().toLowerCase()
   if(!ext){await response.body.cancel();throw Error('invalid')}
   let limit=80e6;job.total=Number(response.headers.get('content-length'))||0
   if(job.total>limit){await response.body.cancel();throw Error('large')}
   let reader=response.body.getReader(),parts=[],stamp=0
   while(true){
    const {done,value}=await reader.read()
    if(done)break
    job.size+=value.length
    if(job.size>limit){await reader.cancel();throw Error('large')}
    parts.push(value)
    if(Date.now()-stamp>300){stamp=Date.now();job.progress=job.total?Math.min(99,Math.floor(100*job.size/job.total))+'%':(job.size/1e6).toFixed(1)+' MB';status()}
   }
   if(!job.size)throw Error('invalid')
   let filename=(name.replace(/\.[^.]+$/,'').replace(/[\x00-\x1f/\\:*?"<>|]/g,'_').slice(0,155)||'Audio')+'.'+ext
   const file=new File(parts,filename,{type:Object.keys(types).find(x=>types[x]===ext)})
   let duration=await checkAudio(file)
   if(signal.aborted)throw Error('abort')
   const existing=tracks.find(x=>x.file?.name===filename&&x.file.size===file.size)
   if(existing){lastId=existing.id;message=t('Ya está en tu biblioteca|Already in your library|Artıq kitabxanandadır')+' · '+existing.name}
   else{
    let id=Date.now();while(track(id))id++
    job.progress=t('Guardando|Saving|Saxlanılır');status()
    await addFile(file,id,signal)
    let x=track(id);x.duration=duration;lastId=id
    message=t('Guardada en tu biblioteca|Saved to your library|Kitabxananda saxlanıldı')+' · '+x.name
    navigator.storage?.persist?.().catch(()=>{})
   }
  }catch(e){
   message=signal.aborted&&signal.reason!=='timeout'?t('Descarga cancelada|Download cancelled|Endirmə ləğv edildi'):t(e.message==='large'?big:e.message==='invalid'?unsuitable:e.name==='QuotaExceededError'?'No hay espacio disponible.|Storage full.|Yaddaş doludur.':failed)
  }finally{
   clearTimeout(timeout);job=null
   if(page==='search')status()
   else{if(!modal.open)render();toast(message)}
  }
 }
 function box(){
  return '<form id="onlineSearch"><input type="search" id="q" maxlength="4096" enterkeyhint="search" autocomplete="off" placeholder="'+t('Canción, artista o enlace|Song, artist or link|Mahnı, ifaçı və ya keçid')+'" value="'+esc(query)+'"><div id="ytChoice">'+choice()+'</div></form><div id="audioStatus" role="status"></div><div id="ytScreen"></div><div id="ytSaved">'+links()+'</div>'
 }
 function choice(){
  let q=query.trim(),id=parse(q)
  if(id)return btn('ytShow','play',playHere,'primary fill')+'<small>'+t('YouTube · Solo en línea. Puedes guardar el enlace.|YouTube · Online only. You can save the link.|YouTube · Yalnız onlayn. Keçidi saxlaya bilərsən.')+'</small>'
  if(direct(q))return btn('audioGet','download',getAudio,'primary')+'<small>MP3 · M4A · AAC · WAV · FLAC · OGG · 80 MB</small>'
  if(isURL(q))return '<p>'+t(guide)+'</p>'
  let href=q?'https://www.youtube.com/results?search_query='+encodeURIComponent(q):'https://www.youtube.com/'
  return '<div class="row linktools">'+(!q?btn('pasteURL','download',paste,'soft').replace('<button ','<button type="button" '):'')+'<a id="ytOpen" target="_blank" rel="noopener noreferrer" href="'+href+'">'+icon('search')+t(q?searchYT:outside)+'</a></div><small>'+t(guide)+'</small>'
 }
 function links(){
  return saved.length?section(label)+saved.map((x,i)=>'<div class="row vidrow"><button class="row grow" data-do="ytPick:'+i+'">'+icon('play')+'<span class="cut">'+esc(x.name)+'</span></button>'+btn('ytRemove:'+i,'x','','',removeLink)+'</div>').join(''):''
 }
 function html(){
  if(isURL(query)||parse(query))return ''
  let found=collection()
  return section(t('Mi música|My music|Musiqim'))+(found.length?rows(found):'<p>'+t('Sin coincidencias en tu biblioteca.|No matches in your library.|Kitabxanada nəticə yoxdur.')+'</p>')
 }
 function changedQuery(){
  leave();if(!job){message='';lastId=null;status()}$('#ytChoice').innerHTML=choice();$('#results').innerHTML=html();draw()
 }
 function leave(){current='';if($('#ytScreen'))$('#ytScreen').replaceChildren()}
 function playVideo(id){
  if(!valid(id))return
  a.pause();cancelPending();query=watch(id);$('#q').value=query;$('#q').blur();changedQuery();current=id
  $('#ytScreen').innerHTML='<iframe title="YouTube" src="https://www.youtube-nocookie.com/embed/'+id+'?playsinline=1" referrerpolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe><div class="between"><a target="_blank" rel="noopener noreferrer" href="'+watch(id)+'">'+t(outside)+'</a><span id="saveControl"></span>'+btn('ytClose','x','','',close)+'</div>'
  $('#ytChoice').innerHTML='';refresh();$('#ytScreen').scrollIntoView({block:'nearest'})
 }
 function refresh(){
  if($('#ytSaved'))$('#ytSaved').innerHTML=links()
  if($('#saveControl'))$('#saveControl').innerHTML=saved.some(x=>x.id===current)?icon('check'):btn('ytSave','plus',addLink,'soft')
  draw()
 }
 function storeLinks(list){try{Profiles.memory.sakVideos=JSON.stringify(list);saved=list;refresh()}catch{toast(t(bad))}}
 function resumeLocal(){if(current){leave();if($('#ytChoice')){$('#ytChoice').innerHTML=choice();draw()}}}
 function action(k,i){
  switch(k){
   case 'pasteURL':pasteLink();break
   case 'cancelGet':job?.ctl.abort();break
   case 'songFromURL':if(track(lastId)){start(lastId,ids());page='lib';resetLibrary();render(true)}break
   case 'audioGet':download();break
   case 'ytShow':playVideo(parse(query));break
   case 'ytPick':playVideo(saved[i]?.id);break
   case 'ytClose':query='';$('#q').value='';changedQuery();break
   case 'ytSave':pop(t(addLink),'<input id="ytName" maxlength="100" placeholder="'+t('Nombre de la canción|Song name|Mahnının adı')+'">'+btn('ytConfirm','check',save,'primary'));$('#ytName').focus();break
   case 'ytConfirm':{let name=$('#ytName').value.trim();modal.close();if(valid(current))storeLinks([{id:current,name:name||'YouTube · '+current},...saved.filter(x=>x.id!==current)]);break}
   case 'ytRemove':storeLinks(saved.filter((x,j)=>j!==i));break
   default:return false
  }return true
 }
 document.addEventListener('submit',e=>{if(e.target.id==='onlineSearch'){e.preventDefault();if(parse(query))playVideo(parse(query));else if(direct(query))download();else if(query.trim())$('#ytOpen')?.click()}})
 return {box,html,status,action,changedQuery,leave,resumeLocal,credit}
})()
