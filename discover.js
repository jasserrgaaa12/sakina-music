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
 try{saved=JSON.parse(localStorage.sakVideos||'[]').filter(x=>valid(x?.id)&&typeof x.name==='string')}catch{}
 function parse(value){
  try{
   let raw=value.trim(),u=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw)
   if(u.username||u.password||u.port)return ''
   let host=u.hostname.toLowerCase().replace(/^www\./,''),parts=u.pathname.split('/')
   let id=host==='youtu.be'?parts[1]:['youtube.com','music.youtube.com','m.youtube.com','youtube-nocookie.com'].includes(host)?(parts[1]==='watch'?u.searchParams.get('v'):['shorts','live','embed'].includes(parts[1])?parts[2]:''):''
   return valid(id)?id:''
  }catch{return ''}
 }
 function box(){
  return '<form id="onlineSearch"><input type="search" id="q" maxlength="500" enterkeyhint="search" autocomplete="off" placeholder="'+t('Canción, artista o enlace de YouTube|Song, artist or YouTube link|Mahnı, ifaçı və ya YouTube keçidi')+'" value="'+esc(query)+'"><div id="ytChoice">'+choice()+'</div></form><div id="ytScreen"></div><div id="ytSaved">'+links()+'</div>'
 }
 function choice(){
  let q=query.trim(),id=parse(q)
  if(id)return btn('ytShow','play',playHere,'primary fill')
  if(/^https?:\/\//i.test(q))return '<p>'+t('Pega el enlace de un video de YouTube.|Paste a YouTube video link.|YouTube videosunun keçidini daxil et.')+'</p>'
  let href=q?'https://www.youtube.com/results?search_query='+encodeURIComponent(q):'https://www.youtube.com/'
  return '<a id="ytOpen" target="_blank" rel="noopener noreferrer" href="'+href+'">'+icon('search')+t(q?searchYT:outside)+'</a><small>'+t('Para verlo aquí, copia el enlace del video en YouTube y pégalo arriba. Necesitas internet.|To watch here, copy the video link from YouTube and paste it above. Internet required.|Burada izləmək üçün YouTube video keçidini kopyalayıb yuxarıya yapışdır. İnternet lazımdır.')+'</small>'
 }
 function links(){
  return saved.length?section(label)+saved.map((x,i)=>'<div class="row vidrow"><button class="row grow" data-do="ytPick:'+i+'">'+icon('play')+'<span class="cut">'+esc(x.name)+'</span></button>'+btn('ytRemove:'+i,'x','','',removeLink)+'</div>').join(''):''
 }
 function html(){
  if(parse(query))return ''
  let found=collection()
  return section(t('Mi música|My music|Musiqim'))+(found.length?rows(found):'<p>'+t('Sin coincidencias en tu biblioteca.|No matches in your library.|Kitabxanada nəticə yoxdur.')+'</p>')
 }
 function changedQuery(){
  leave();$('#ytChoice').innerHTML=choice();$('#results').innerHTML=html();draw()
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
 function storeLinks(list){try{localStorage.sakVideos=JSON.stringify(list);saved=list;refresh()}catch{toast(t(bad))}}
 function resumeLocal(){if(current){leave();if($('#ytChoice')){$('#ytChoice').innerHTML=choice();draw()}}}
 function action(k,i){
  switch(k){
   case 'ytShow':playVideo(parse(query));break
   case 'ytPick':playVideo(saved[i]?.id);break
   case 'ytClose':query='';$('#q').value='';changedQuery();break
   case 'ytSave':pop(t(addLink),'<input id="ytName" maxlength="100" placeholder="'+t('Nombre de la canción|Song name|Mahnının adı')+'">'+btn('ytConfirm','check',save,'primary'));$('#ytName').focus();break
   case 'ytConfirm':{let name=$('#ytName').value.trim();modal.close();if(valid(current))storeLinks([{id:current,name:name||'YouTube · '+current},...saved.filter(x=>x.id!==current)]);break}
   case 'ytRemove':storeLinks(saved.filter((x,j)=>j!==i));break
   default:return false
  }return true
 }
 document.addEventListener('submit',e=>{if(e.target.id==='onlineSearch'){e.preventDefault();if(parse(query))playVideo(parse(query));else if(query.trim())$('#ytOpen')?.click()}})
 return {box,html,action,changedQuery,leave,resumeLocal,credit}
})()
