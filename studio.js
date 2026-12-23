const statsLabel='Actividad|Activity|Fəaliyyət',queueLabel='Cola de reproducción|Play queue|Oxutma növbəsi',albumLabel='Álbum|Album|Albom',recent='Escuchadas recientemente|Recently played|Son dinlənilənlər',artists='Artistas|Artists|İfaçılar',albums='Álbumes|Albums|Albomlar',topLabel='Más escuchadas|Most played|Ən çox dinlənilənlər',sleepLabel='Temporizador|Sleep timer|Yuxu taymeri',appearance='Apariencia|Appearance|Görünüş',sound='Reproducción|Playback|Oxutma',storageLabel='Almacenamiento|Storage|Yaddaş',customArt='Cambiar portada|Change cover|Üz qabığını dəyiş',reorder='Ordenar|Reorder|Sırala',trLabel='Traducir|Translate|Tərcümə et',autoLabel='Buscar en línea|Look up online|İnternetdə axtar',restoreLabel='Recuperar listas|Restore playlists|Pleylistləri bərpa et',none='Desactivado|Off|Söndürülüb',missing='Sin resultados. Revisa el título, el artista y la conexión.|No match. Check the title, artist and connection.|Nəticə yoxdur. Adı, ifaçını və bağlantını yoxla.'
const opts=JSON.parse(Profiles.memory.sakOptions||'{}'),historyLog=JSON.parse(Profiles.memory.sakPlay||'[]').filter(([id])=>id>3)
let mode=0,group=null,period=7,sleepAt=0,sleepId,logged=false,translation=null,karaoke=false,context,analyser,frame,fade,channel,compressor,backupTimer,orderList,drag,gesture,historyMode=false
const themes=['Lavanda|Lavender|Lavanda','Negro|Black|Qara','Azul|Blue|Mavi','Blanco|White|Ağ'],langs=['Español','English','Azərbaycanca'],codes=['es','en','az'],modes=[songs,artists,albums,recent,topLabel],wide=(key,n,title,selected=false)=>btn(key,n,title,'wide '+(selected?'active':'')),chips=html=>'<div class=chips>'+html+'</div>',tag=(k,title,selected)=>btn(k,'',title,selected?'selected':''),para=label=>'<p>'+t(label)+'</p>',validPhoto=p=>typeof p=='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p)
function remember(){
 try{let raw=JSON.stringify(state);Profiles.memory.music=raw;let {pl,likes,meta}=state;let copy=JSON.stringify({pl,likes,meta});if(copy!==lastSnapshot){lastSnapshot=copy;clearTimeout(backupTimer);backupTimer=setTimeout(()=>snapshot(copy),500)}}catch{toast(t(bad))}
}
let lastSnapshot,snapshots
function snapshot(raw){
 if(Profiles.active)return Profiles.snapshot(raw)
 if(!snapshots)return
 let st=snapshots.transaction('lists','readwrite').objectStore('lists')
 let now=Date.now();st.put(raw,now);let keys=st.getAllKeys();keys.onsuccess=()=>keys.result.slice(0,-8).forEach(k=>st.delete(k))
}
function initialize(){
 if(Profiles.active){if(!Profiles.history.length)snapshot(JSON.stringify(state))}else{
 let req=indexedDB.open('sakina-snapshots',1);req.onupgradeneeded=()=>req.result.createObjectStore('lists')
 req.onsuccess=()=>{snapshots=req.result;let q=snapshots.transaction('lists').objectStore('lists').count();q.onsuccess=()=>{if(!q.result)snapshot(JSON.stringify(state))}}
 }
 applyOpts();media();
 if(!sessionStorage.sakHello){sessionStorage.sakHello=1;document.body.classList.add('welcome');setTimeout(()=>document.body.classList.remove('welcome'),1600)}
 if(navigator.mediaSession)for(let [action,fn] of Object.entries({play:resume,pause:()=>a.pause(),seekto:e=>a.currentTime=e.seekTime,seekforward:e=>a.currentTime+=e.seekOffset||10,seekbackward:e=>a.currentTime-=e.seekOffset||10}))try{navigator.mediaSession.setActionHandler(action,fn)}catch{}
}
function media(){if(!cur){if(navigator.mediaSession)navigator.mediaSession.metadata=null;return}if(navigator.mediaSession&&window.MediaMetadata)navigator.mediaSession.metadata=new MediaMetadata({title:cur.name,artist:cur.artist,album:cur.album||'Sakina Music',artwork:[{src:cur.art}]})}
function applyOpts(){
 Profiles.memory.sakOptions=JSON.stringify(opts);document.body.dataset.theme=opts.theme||0;document.body.classList.toggle('vinyl',!!opts.vinyl)
 document.querySelector('meta[name=theme-color]').content=['#12111b','#050505','#081625','#f7f6fc'][opts.theme||0]
}
function syncRecent(){let zone=$('#historyStrip');if(zone){zone.innerHTML=recentStrip();draw()}}
function logPlay(){if(!cur)return;
 if(logged)return
 logged=true;if(opts.online&&cur.file&&(!cur.lyric||!cur.picture))lookup(cur,false);historyLog.unshift([cur.id,Date.now()]);historyLog.splice(6000);Profiles.memory.sakPlay=JSON.stringify(historyLog)
}
function changed(){energy=0;blockedId=null;logged=false;translation=null;karaoke=false;media();if(channel){channel.trim.gain.cancelScheduledValues(0);channel.trim.gain.value=1;}if(opts.online&&cur.file&&(!cur.lyric||!cur.picture))lookup(cur,false)}
function ranked(days=0,sort=false){
 let counts=new Map();for(let [id,ts] of historyLog)if(track(id)&&(!days||ts>Date.now()-days*864e5))counts.set(id,(counts.get(id)||0)+1)
 return sort?[...counts.keys()].sort((x,y)=>counts.get(y)-counts.get(x)):[...counts.keys()]
}
function featured(){
 const unique=new Set([...ranked(30,true).slice(0,1),...state.likes.slice(-1),...ids()])
 const picks=[];for(let id of unique){const x=track(id);if(x)picks.push(x);if(picks.length===4)break}return picks
}
function featureArt(x){return x.art}
function recentStrip(){let list=ranked().slice(0,6);return list.length?section(recent,btn('history','history',all,'accent'))+'<div class=recents>'+list.map(id=>info(track(id),'song:'+id)).join('')+'</div>':''}
function resetLibrary(){mode=0;group=null}
function groupsMode(){return (mode==1||mode==2)&&group===null}
const groupOf=x=>(mode==1?x.artist:x.album)||(t('Sin álbum|Unknown album|Albomsuz'))
function groups(){return [...new Set(tracks.map(groupOf))]}
function libraryIds(){
 let arr=mode==3?ranked():mode==4?ranked(0,true):group!==null?tracks.filter(x=>groupOf(x)==group).map(x=>x.id):ids()
 if(mode>=3||!opts.order)return arr
 const by=opts.order==='artist'?'artist':'name',collator=new Intl.Collator(lang,{sensitivity:'base',numeric:true})
 return arr.map(track).filter(Boolean).sort((a,b)=>collator.compare(a[by],b[by])||collator.compare(a.name,b.name)).map(x=>x.id)
}
function orderPicker(){
 if(groupsMode()||mode>=3)return ''
 return '<div class="orderPicker"><span>'+count(libraryIds().length)+'</span><select aria-label="'+t('Ordenar por|Sort by|Sırala')+'" id="sortTracks">'+[['', 'Más recientes|Newest first|Ən yenilər'],['name','Título A–Z|Title A–Z|Ad A–Z'],['artist','Artista A–Z|Artist A–Z|İfaçı A–Z']].map(([v,l])=>'<option value="'+v+'" '+(opts.order===v?'selected':'')+'>'+t(l)+'</option>').join('')+'</select></div>'
}
document.addEventListener('change',e=>{if(e.target.id==='sortTracks'){opts.order=e.target.value;applyOpts();render()}})
function tabs(){return chips(modes.map((m,i)=>tag('mode:'+i,m,i==mode)).join(''))+(group!==null?'<div class="row group">'+btn('mode:'+mode,'chevron-left','', 'circle',back)+'<h2 class=cut>'+esc(group)+'</h2></div>':'')+orderPicker()}
function groupsHTML(){return '<div class="grid groupgrid">'+groups().map((g,i)=>{let xs=tracks.filter(x=>groupOf(x)==g);return '<button class=card data-do="group:'+i+'">'+cover(xs[0])+'<b>'+esc(g)+'</b><small>'+count(xs.length)+'</small></button>'}).join('')+'</div>'}
function stats(){
 let plays=historyLog.filter(([id,ts])=>track(id)&&ts>Date.now()-period*864e5),rank=ranked(period,true)
 let bars=Array.from({length:period},(_,j)=>plays.filter(([,ts])=>Math.floor((Date.now()-ts)/864e5)==period-j-1).length),max=Math.max(1,...bars)
 pop(t(statsLabel),chips([7,30].map(n=>tag('period:'+n,n+t(' días| days| gün'),period==n)).join(''))+'<h1>'+plays.length+'</h1>'+para('Reproducciones|Plays|Dinləmələr')+'<div class=chart>'+bars.map(n=>'<i style="height:'+(3+97*n/max)+'%" title="'+n+'"></i>').join('')+'</div>'+section(topLabel)+rank.slice(0,8).map(id=>'<div class="row stat">'+info(track(id),'playStat:'+id)+'<b>× '+plays.filter(x=>x[0]==id).length+'</b></div>').join('')+(!rank.length?para('Escucha una canción para empezar.|Play a song to get started.|Başlamaq üçün mahnı dinlə.'):'')+wide('history','history',recent))
}
function listIntro(p){return '<div class="row listintro">'+cover(p.photo?{art:p.photo}:track(p.ids[0])||{art:'moon.jpg'},true)+btn('photo','image-plus',customArt,'soft')+(p.ids.length>1?btn('order','grip-vertical',reorder,'soft'):'')+'</div>'}
function photo(){
 let input=document.createElement('input'),p=state.pl[index()];input.type='file';input.accept='image/*'
 input.onchange=async()=>{if(!input.files[0])return;let url=URL.createObjectURL(input.files[0]);try{let img=new Image;img.src=url;await img.decode();let c=document.createElement('canvas');c.width=c.height=420;let w=Math.min(img.width,img.height);c.getContext('2d').drawImage(img,(img.width-w)/2,(img.height-w)/2,w,w,0,0,420,420);p.photo=c.toDataURL('image/jpeg',.78);persist();render()}catch{toast(t(bad))}finally{URL.revokeObjectURL(url)}};input.click()
}
function arrange(list){
 orderList=list
 let isQ=list===queue
 pop(t(isQ?queueLabel:reorder),'<div id=arrange>'+list.map((id,j)=>'<div class="row move" data-pos="'+j+'"><span class=handle>'+icon('grip-vertical')+'</span>'+info(track(id),'queued:'+id)+btn('up:'+j,'arrow-up','','','Subir|Move up|Yuxarı')+btn('lower:'+j,'arrow-down','','','Bajar|Move down|Aşağı')+(id==cur.id&&isQ?'':btn('out:'+j,'x','','',del))+'</div>').join('')+'</div>')
}
function moveItem(from,to,remove=false){
 if(to<0||to>=orderList.length)return
 let y=modal.scrollTop;let id=orderList.splice(from,1)[0];if(!remove)orderList.splice(to,0,id)
 if(orderList!==queue)persist();else cancelFade()
 render();arrange(orderList);modal.scrollTop=y
}
modal.addEventListener('pointerdown',e=>{if(!e.target.closest('.handle'))return;let item=e.target.closest('.move');drag={item,y:e.clientY};item.setPointerCapture(e.pointerId);item.classList.add('moving')})
modal.addEventListener('pointermove',e=>{if(drag){drag.item.style.transform='translateY('+(e.clientY-drag.y)+'px)';let box=modal.getBoundingClientRect();if(e.clientY>box.bottom-35)modal.scrollTop+=12;if(e.clientY<box.top+45)modal.scrollTop-=12}})
modal.addEventListener('pointerup',e=>{if(!drag)return;let item=drag.item;item.style.transform='';item.classList.remove('moving');drag=null;let items=[...modal.querySelectorAll('.move')];let dist=b=>Math.abs(b.getBoundingClientRect().top+b.offsetHeight/2-e.clientY);moveItem(+item.dataset.pos,+items.sort((a,b)=>dist(a)-dist(b))[0].dataset.pos)})
modal.onpointercancel=()=>{if(drag){drag.item.style.transform='';drag.item.classList.remove('moving');drag=null}}
function settings(){
 pop(t(config),Profiles.menu()+'<div class=languages>'+chips(langs.map((s,i)=>tag('lang:'+codes[i],s,codes[i]==lang)).join(''))+'</div>'+section(appearance)+'<div class=themes>'+themes.map((s,i)=>'<button class="'+((opts.theme||0)==i?'selected':'')+'" data-do="theme:'+i+'"><span></span>'+t(s)+'</button>').join('')+'</div>'+check('vinyl','disc-3','Vinilo animado|Spinning vinyl|Fırlanan vinil')+wide('sound','audio-lines',sound)+wide('timer','timer',sleepLabel)+wide('storage','hard-drive',storageLabel)+ (cur?wide('network','globe',autoLabel):'')+'<small>Sakina Music · 2.2</small>')
}
const check=(key,n,title)=>'<button class="wide toggle" data-do="flag:'+key+'">'+icon(n)+t(title)+'<span role=switch aria-checked="'+!!opts[key]+'"></span></button>'
function timer(){
 pop(t(sleepLabel),para(sleepAt?new Date(sleepAt).toLocaleTimeString(lang,{hour:'2-digit',minute:'2-digit'}):none)+chips([10,20,30,45,60,90].map(i=>tag('sleep:'+i,i+' min')).join(''))+wide('sleep:0','x',none))
}
function storage(){
 let size=tracks.reduce((s,x)=>s+(x.file?.size||0),0)
 pop(t(storageLabel),'<h1>'+(size/1e6).toFixed(1)+' MB</h1><small>'+count(tracks.filter(x=>x.file).length)+'</small><p id=quota></p>'+wide('import','cloud-upload',imp)+wide('export','download','Exportar ZIP|Export ZIP|ZIP ixrac et')+wide('restore','rotate-ccw',restoreLabel)+para('8 copias locales de listas, letras y favoritos. Para proteger también el audio, exporta un ZIP (hasta 250 MB).|8 local snapshots of playlists, lyrics and favorites. Export a ZIP to back up audio too (up to 250 MB).|Pleylist, sözlər və sevimlilərin 8 yerli nüsxəsi. Audionu saxlamaq üçün ZIP ixrac et (250 MB-a qədər).')+tracks.filter(x=>x.file).sort((a,b)=>b.file.size-a.file.size).map(x=>'<div class="row stat">'+info(x,'options:'+x.id)+'<small>'+(x.file.size/1e6).toFixed(1)+' MB</small></div>').join(''))
 navigator.storage?.estimate?.().then(r=>{if($('#quota')&&r.quota)$('#quota').textContent=t('Espacio disponible|Available storage|Boş yer')+' · '+((r.quota-r.usage)/1e9).toFixed(2)+' GB'}).catch(()=>{})
}
function storeList(){if(Profiles.active)return pop(t(restoreLabel),Profiles.history.slice().reverse().map(x=>wide('confirmRestore:'+x.date,'history',new Date(x.date).toLocaleString(lang))).join(''));if(!snapshots)return pop(t(restoreLabel),para(bad));let q=snapshots.transaction('lists').objectStore('lists').getAllKeys();q.onsuccess=()=>pop(t(restoreLabel),q.result.reverse().map(k=>wide('confirmRestore:'+k,'history',new Date(k).toLocaleString(lang))).join(''))}
function restoreLists(i){if(Profiles.active)return applyRestored(Profiles.history.find(x=>x.date===i)?.raw);let q=snapshots.transaction('lists').objectStore('lists').get(i);q.onsuccess=()=>applyRestored(q.result)}
function applyRestored(raw){if(!raw)return;snapshot(JSON.stringify(state));let st=migrateLibrary(JSON.parse(raw));state.pl=st.pl.map(p=>({...p,ids:p.ids.filter(track)}));state.likes=st.likes.filter(track);for(let x of tracks){let lyric=st.meta[x.id]?.lyric;if(lyric!=null){x.lyric=lyric;state.meta[x.id]={...state.meta[x.id],lyric}}}persist();modal.close();page='lists';render(true)}
function progress(n,total){let bar=$('#progress');if(!bar){bar=document.createElement('div');bar.id='progress';document.body.append(bar)}bar.innerHTML=t('Importando|Importing|İdxal edilir')+' '+(total?n+' / '+total:'…')+'<progress '+(total?'value="'+n+'" max="'+total+'"':'')+'></progress>'}
function soundMenu(){
 pop(t(sound),check('level','audio-lines','Nivelar volumen|Normalize volume|Səs səviyyəsini bərabərləşdir')+check('visual','audio-waveform','Ondas en vivo|Live waveform|Canlı səs dalğaları')+section('Transición|Crossfade|Keçid')+chips([0,2,4,6,8].map(n=>tag('fade:'+n,n?n+' s':none,(opts.fade||0)==n)).join(''))+para('Estas opciones usan audio avanzado. Si el sonido se detiene al bloquear el iPhone, desactívalas y vuelve a abrir la app.|These options use advanced audio. If playback stops when locking the iPhone, turn them off and reopen the app.|Bu seçimlər əlavə audio emalı tələb edir. iPhone kilidləndikdə səs dayanarsa, onları söndür və tətbiqi yenidən aç.')+wide('settings','chevron-left',config))
}
function deck(el){
 let src=context.createMediaElementSource(el),trim=context.createGain(),vol=context.createGain(),meter=context.createAnalyser()
 meter.fftSize=2048;src.connect(meter);meter.connect(trim);trim.connect(vol);vol.connect(compressor)
 return {el,trim,vol,meter,data:new Float32Array(2048)}
}
function unlock(){
 if(!opts.level&&!opts.visual&&!opts.fade&&!context)return
 try{
 if(!context){
 context=new (window.AudioContext||window.webkitAudioContext)();analyser=context.createAnalyser();analyser.fftSize=1024
 compressor=context.createDynamicsCompressor();compressor.threshold.value=-5;compressor.knee.value=4;compressor.ratio.value=16;compressor.attack.value=.003;compressor.release.value=.18
 compressor.connect(analyser);analyser.connect(context.destination);channel=deck(a)
 }
 if(context.state!='running')context.resume().catch(()=>{})
 }catch{opts.visual=opts.level=false;opts.fade=0;applyOpts();toast(t(bad))}
}
let idleDeck,blockedId,energy=0
function cancelFade(){
 if(!fade)return; if(channel===fade.first)return cancelPending()
 let old=fade;fade=null;clearTimeout(old.timer)
 for(let ch of [old.first,old.next]){ch.vol.gain.cancelScheduledValues(0);ch.vol.gain.value=1}
 old.first.el.pause();idleDeck=old.first
}
function blend(id,seconds){
 let next=idleDeck||deck(new Audio());idleDeck=null;let first=channel
 next.el.src=track(id).url;next.el.volume=a.volume;next.vol.gain.value=0;next.trim.gain.value=1
 const lock=fade={next,first}
 next.el.play().then(()=>{
 if(lock!==fade)return
 let d=Math.min(seconds,a.duration-a.currentTime),when=context.currentTime
 if(!(d>.1)){cancelPending();return}
 a.onended=a.onplay=a.onpause=a.ontimeupdate=a.onloadedmetadata=null
 channel=next;a=next.el;wire()
 for(let ch of [first,next]){let g=ch.vol.gain;g.cancelScheduledValues(when);g.setValueAtTime(ch===first?1:0,when);g.linearRampToValueAtTime(ch===first?0:1,when+d)}
 cur=track(id);state.last=id;persist();changed();logPlay();render()
 lock.timer=setTimeout(()=>{if(fade===lock)cancelFade()},d*1000+50)
 }).catch(()=>{if(lock===fade){blockedId=cur.id;cancelPending()}})
}
function cancelPending(){if(fade&&channel===fade.first){let b=fade.next;fade=null;b.el.pause();idleDeck=b}else cancelFade()}
function monitor(){
 if(sleepAt&&Date.now()>=sleepAt){clearTimeout(sleepId);sleepAt=0;a.pause();return}
 if(a.paused||!channel)return
 if(channel.el!==a)return
 if(opts.level){
 channel.meter.getFloatTimeDomainData(channel.data);let sum=0;for(let n of channel.data)sum+=n*n
 let rms=Math.sqrt(sum/channel.data.length)
 if(rms>.008){energy=energy ? .87*energy+.13*rms:rms;let gain=Math.min(2.3,Math.max(.45,.135/energy));channel.trim.gain.setTargetAtTime(gain,context.currentTime,.55)}
 }
 let remaining=a.duration-a.currentTime
 if(opts.fade&&!fade&&remaining<=opts.fade&&remaining>.35&&a.currentTime>opts.fade&&queue.length>1&&repeat!=2&&blockedId!==cur.id){
 let j=queue.indexOf(cur.id)+1
 if(shuffle)j=(j+Math.floor(Math.random()*(queue.length-1)))%queue.length
 if(j<queue.length||repeat)blend(queue[j%queue.length],remaining)
 }
}
function artPlayer(){return '<div class=discwrap>'+cover(cur)+'<span></span></div>'}
function waveform(){return opts.visual&&!showLyrics?'<canvas id=wave width=680 height=60></canvas>':''}
function paint(){
 cancelAnimationFrame(frame);let c=$('#wave');if(!c||full.hidden||!analyser)return
 let data=new Uint8Array(1024),g=c.getContext('2d')
 function loop(){if(full.hidden||!c.isConnected)return;analyser.getByteTimeDomainData(data);g.clearRect(0,0,680,60);g.strokeStyle='#e1d7ff';g.lineWidth=3;g.beginPath();for(let i=0;i<680;i++)g.lineTo(i,30+(data[i]-128)*.6);g.stroke();if(!a.paused)frame=requestAnimationFrame(loop)}
 loop()
}
function playerTools(){return btn('queue','list-music','','',queueLabel)+btn('timer','timer','',sleepAt?'on':'',sleepLabel)+btn('sound','audio-lines','','',sound)+btn('add:'+cur.id,'list-plus','','',plus)}
function trackOptions(i){return btn('nextUp:'+i,'list-start','Reproducir después|Play next|Növbəti oxut','wide')+btn('enqueue:'+i,'list-end','Añadir a la cola|Add to queue|Növbəyə əlavə et','wide')+btn('lookup:'+i,'globe',autoLabel,'wide')}
function extras(){
 let h=$('header h1')
 if(page=='home'&&h){let hr=new Date().getHours();h.textContent=t(hr<6||hr>=19?'Buenas noches, Sakina|Good evening, Sakina|Axşamın xeyir, Sakina':hr<12?'Buenos días, Sakina|Good morning, Sakina|Sabahın xeyir, Sakina':'Buenas tardes, Sakina|Good afternoon, Sakina|Günortan xeyir, Sakina');h.textContent=Profiles.active?h.textContent.replace(/Sakina$/,()=>Profiles.name):h.textContent.replace(/, Sakina$/,'')}
 if(groupsMode()&&page=='lib')$('.listtools')?.remove()
}
function enhance(){
 paint();if(full.hidden)return
 let current=cur;full.classList.toggle('karaoke',showLyrics&&karaoke)
 full.style.setProperty('--tone',['#58446b','#7c4124','#124954','#273873'][cur.id%4])
 if(cur.art.startsWith('blob:')){
 let im=new Image;im.onload=()=>{if(current!==cur)return;let c=document.createElement('canvas');c.width=c.height=1;let g=c.getContext('2d');g.drawImage(im,0,0,1,1);let color=[...g.getImageData(0,0,1,1).data].slice(0,3).map(v=>Math.round(Math.min(140,v*.85)));full.style.setProperty('--tone','rgb('+color.join(',')+')')};im.src=cur.art
 }
 if(showLyrics){
 let l=$('.lines')
 if(translation)l.querySelectorAll('button').forEach((b,j)=>{if(translation[j]){let s=document.createElement('small');s.textContent=translation[j];b.append(s)}})
 l.insertAdjacentHTML('afterend','<div class="row lyrictools">'+btn('editlyrics','pencil',edit)+(!cur.lyric?btn('lookup:'+cur.id,'globe',autoLabel):btn('translate','languages','',translation?'on':'',trLabel)+btn('karaoke','mic','Karaoke',karaoke?'on':''))+'</div>')
 }
}
for(let area of [main,full]){
 area.addEventListener('touchstart',e=>{if(!e.target.closest('.discwrap,.hero'))return;let {clientX:x,clientY:y}=e.touches[0];gesture={x,y,hero:area===main}},{passive:true})
 area.addEventListener('touchend',e=>{if(!gesture)return;let dx=e.changedTouches[0].clientX-gesture.x,dy=e.changedTouches[0].clientY-gesture.y;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.4){let d=dx<0?1:-1;if(gesture.hero){let length=featured().length||1;hero=(hero+d+length)%length;player()}else step(d)}gesture=null},{passive:true})
 area.addEventListener('touchcancel',()=>gesture=null)
}
function network(id){
 pop(t(autoLabel),para('Se envían el título y el artista a LRCLIB para buscar letras y a MusicBrainz para buscar portadas en Cover Art Archive. No se envía el audio.|Title and artist are sent to LRCLIB for lyrics and MusicBrainz for Cover Art Archive images. Audio stays on this device.|Mahnının adı və ifaçı sözlər üçün LRCLIB-ə, üz qabığı üçün MusicBrainz-ə göndərilir. Audio cihazda qalır.')+check('online','globe','Buscar al reproducir|Look up on playback|Oxudarkən axtar')+wide('fetch:'+id,'search','Buscar ahora|Search now|İndi axtar'))
}
const norm=s=>String(s).toLowerCase().trim()
let searching=new Set()
async function lookup(x,manual){
 if(!x||searching.has(x.id)||!manual&&x.id<4)return
 searching.add(x.id);let found=false
 if(manual)toast(t('Buscando…|Searching…|Axtarılır…'))
 let get=async url=>{let r=await fetch(url,{signal:AbortSignal.timeout(11000),referrerPolicy:'no-referrer'});if(!r.ok)throw Error();return r}
 try{
 if(!x.lyric){
 let q=new URLSearchParams({track_name:x.name,artist_name:x.artist})
 let list=await(await get('https://lrclib.net/api/search?'+q)).json()
 let hit=list.find(y=>norm(y.trackName)==norm(x.name)&&norm(y.artistName)==norm(x.artist)&&(!x.duration||Math.abs(y.duration-x.duration)<8))
 let l=hit?.syncedLyrics||hit?.plainLyrics
 if(l&&!x.lyric&&track(x.id)){x.lyric=l;state.meta[x.id]={...state.meta[x.id],lyric:l};persist();found=true;player()}
 }
 }catch{}
 try{
 if(x.file&&!x.picture){
 let query='recording:"'+x.name+'" AND artist:"'+x.artist+'"'
 let r=await(await get('https://musicbrainz.org/ws/2/recording/?'+new URLSearchParams({query,fmt:'json',limit:4}))).json()
 let hit=r.recordings.find(v=>norm(v.title)==norm(x.name)&&v['artist-credit']?.some(w=>norm(w.name)==norm(x.artist)))
 let album=hit?.releases?.find(r=>norm(r.title)==norm(x.album))||hit?.releases?.[0]
 if(album){
 let blob=await(await get('https://coverartarchive.org/release/'+album.id+'/front-250')).blob()
 if(blob.type.startsWith('image/')&&blob.size<3e6&&track(x.id)){x.picture=blob;x.art=URL.createObjectURL(blob);x.album=x.album||album.title;await write({id:x.id,name:x.name,artist:x.artist,album:x.album,picture:blob,file:x.file,lyric:x.lyric});found=true;render()}
 }
 }
 }catch{}
 searching.delete(x.id);if(manual)toast(t(found?'Actualizado|Updated|Yeniləndi':missing))
}
function translationDialog(){
 let opts=(codes2,sel)=>codes2.map(k=>'<option value="'+k+'" '+(k==sel?'selected':'')+'>'+k.toUpperCase()+'</option>').join('')
 pop(t(trLabel),para('MyMemory recibirá el texto de la letra. Solo continúa si tienes permiso para compartirlo.|MyMemory will receive the lyrics. Continue only if you can share them.|Mahnı sözləri MyMemory xidmətinə göndəriləcək. Yalnız paylaşmaq icazən varsa davam et.')+'<div class="row pair"><label>'+t('Original|Original|Orijinal')+'<select id=src>'+opts([...codes,'tr','ru','fr','it','pt','de','ko','ja'],lang=='en'?'es':'en')+'</select></label><label>'+t('Destino|Target|Hədəf')+'<select id=dest>'+opts(codes,lang)+'</select></label></div>'+btn('doTranslate','languages',trLabel,'primary')+'<p id=status></p>')
}
async function translate(){
 let s=$('#src').value,d=$('#dest').value,el=$('#status'),x=cur
 if(s==d){el.textContent=t('Elige idiomas distintos|Choose different languages|Fərqli dillər seç');return}
 let pairs=lines().map(y=>y[1]),unique=[...new Set(pairs.filter(Boolean))],results=new Map()
 modal.querySelector('.primary').disabled=true
 try{
 for(let line of unique){
 if(cur!==x||!modal.open||!el.isConnected)return
 el.textContent=(results.size+1)+' / '+unique.length
 let q=new URLSearchParams({q:line,langpair:s+'|'+d})
 let r=await(await fetch('https://api.mymemory.translated.net/get?'+q,{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)})).json()
 if(+r.responseStatus!==200||!r.responseData?.translatedText)throw Error()
 results.set(line,r.responseData.translatedText)
 }
 if(cur===x&&modal.open&&el.isConnected){translation=pairs.map(y=>results.get(y));modal.close();player()}
 }catch{if(el.isConnected){el.textContent=t('Traducción no disponible. Comprueba el idioma o prueba más tarde.|Translation unavailable. Check the language or try later.|Tərcümə mövcud deyil. Dili yoxla və ya sonra cəhd et.');modal.querySelector('.primary').disabled=false}}
}
function extraAction(k,v,i,p){
 switch(k){
 case 'theme':opts.theme=i;applyOpts();settings();break
 case 'sound':soundMenu();break
 case 'flag':
 opts[v]=!opts[v];applyOpts()
 if(v=='vinyl'){player();settings()}
 else if(v=='online'){network(+modal.querySelector('[data-do^="fetch:"]').dataset.do.split(':')[1])}
 else{if(opts[v])unlock();if(channel&&!opts.level){channel.trim.gain.cancelScheduledValues(0);channel.trim.gain.value=1};player();soundMenu()}break
 case 'fade':opts.fade=i;cancelPending();applyOpts();if(i)unlock();soundMenu();break
 case 'timer':timer();break
 case 'sleep':clearTimeout(sleepId);sleepAt=i?Date.now()+i*60000:0;if(i)sleepId=setTimeout(()=>{a.pause();sleepAt=0;player()},i*60000);modal.close();player();toast(t(sleepLabel)+' · '+(i?i+' min':t(none)));break
 case 'stats':stats();break
 case 'period':period=i;stats();break
 case 'playStat':modal.close();start(i,ranked(period,true));break
 case 'history':modal.close();page='lib';mode=3;group=null;render(true);break
 case 'mode':mode=i;group=null;render();break
 case 'group':group=groups()[i];render();break
 case 'photo':photo();break
 case 'queue':arrange(queue);break
 case 'order':arrange(p.ids);break
 case 'queued':modal.close();start(i,orderList);break
 case 'up':moveItem(i,i-1);break
 case 'lower':moveItem(i,i+1);break
 case 'out':moveItem(i,i,true);break
 case 'nextUp':case 'enqueue':
 cancelPending();if(i!==cur.id){queue=queue.filter(n=>n!==i);if(!queue.includes(cur.id))queue.unshift(cur.id);queue.splice(k=='enqueue'?queue.length:queue.indexOf(cur.id)+1,0,i)}
 arrange(queue);break
 case 'storage':storage();break
 case 'restore':storeList();break
 case 'confirmRestore':pop(t(restoreLabel),para('Se reemplazarán las listas y favoritos actuales.|This replaces your current playlists and favorites.|Hazırkı pleylistlər və sevimlilər əvəz olunacaq.')+btn('recover:'+i,'rotate-ccw',restoreLabel,'primary'));break
 case 'recover':restoreLists(i);break
 case 'network':if(cur)network(cur.id);break
 case 'lookup':network(i);break
 case 'fetch':modal.close();lookup(track(i),true);break
 case 'translate':if(translation){translation=null;player()}else translationDialog();break
 case 'doTranslate':translate();break
 case 'karaoke':karaoke=!karaoke;player();break
 default:return false
 }
 return true
}

