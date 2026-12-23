let a=document.querySelector('audio');const $=q=>document.querySelector(q),modal=$('dialog'),full=$('article'),main=$('main'),esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
let lang=Profiles.memory.lang||({'es':'es','en':'en','az':'az'}[navigator.language.slice(0,2)]||'en')
const t=s=>s.split('|')[{es:0,en:1,az:2}[lang]]||s.split('|')[0]
const home='Inicio|Home|Ana səhifə',search='Buscar|Search|Axtarış',lib='Biblioteca|Library|Kitabxana',lists='Mis playlists|My playlists|Pleylistlərim',fav='Favoritos|Favorites|Sevimlilər',add='Nueva playlist|New playlist|Yeni pleylist',imp='Importar música|Import music|Musiqi idxal et',config='Ajustes|Settings|Parametrlər',songs='Canciones|Songs|Mahnılar',play='Reproducir|Play|Oxut',pause='Pausar|Pause|Fasilə',lyrics='Letra|Lyrics|Mahnı sözləri',save='Guardar|Save|Yadda saxla',edit='Editar|Edit|Düzəliş et',del='Eliminar|Delete|Sil',close='Cerrar|Close|Bağla',more='Más|More|Daha çox',plus='Añadir a playlist|Add to playlist|Pleylistə əlavə et',now='Reproduciendo|Now playing|İndi səslənir',all='Ver todo|See all|Hamısı',empty='Aún no hay canciones|No songs yet|Hələ mahnı yoxdur',back='Volver|Back|Geri',bad='No se pudo leer o guardar el archivo.|Could not read or save the file.|Faylı oxumaq və ya saxlamaq mümkün olmadı.'
const icon=n=>'<i data-lucide="'+n+'"></i>',btn=(action,n='',label='',cls='',alt='')=>'<button class="'+cls+'" data-do="'+action+'" aria-label="'+esc(t(alt||label||action))+'" title="'+esc(t(alt||label||action))+'">'+(n?icon(n):'')+esc(t(label))+'</button>'
const logo='<div class="logo row"><span class="mark"><i></i><i></i><i></i><i></i><i></i></span>Sakina Music</div>'
let tracks=[]
const defaults={'Golden Hour':'1,2','Slow Mornings':'2,0,1','Night Drive':'3,0'}
const isDemoList=p=>!p.photo&&defaults[p.name]===p.ids.join(',')
function migrateLibrary(st){
 st.pl=st.pl.filter(p=>!isDemoList(p)).map(p=>({...p,ids:p.ids.filter(id=>id>3)}))
 st.likes=st.likes.filter(id=>id>3)
 for(let id=0;id<4;id++)delete st.meta[id]
 if(st.last<4)st.last=null
 return st
}
let state=migrateLibrary(JSON.parse(Profiles.memory.music||'null')||{likes:[],pl:[],meta:{},last:null})
const persist=()=>remember(),track=id=>tracks.find(x=>x.id==id),ids=()=>tracks.map(x=>x.id)
let cur=tracks[0],queue=ids(),page='home',hero=0,shuffle=false,repeat=0,showLyrics=false,db,toastTimer,query='',target,activeLine=-2
function toast(msg){let o=$('output');o.textContent=msg;o.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>o.hidden=true,4000)}
function pop(title,body){modal.innerHTML='<div class="between"><h2>'+esc(title)+'</h2>'+btn('close','x','','',close)+'</div>'+body;modal.showModal();draw()}
function cover(x,sm=false){let c='cover '+(sm?'thumb':'');return x?'<img alt="" class="'+c+'" src="'+x.art+'">':'<div class="fav '+c+'">'+icon('heart')+'</div>'}
const count=n=>n+' '+t(n===1?'canción|song|mahnı':'canciones|songs|mahnı'),time=n=>Math.floor((n||0)/60)+':'+String(Math.floor(n||0)%60).padStart(2,'0')
function card(i,small=false){let p=i<0?{name:t(fav),ids:state.likes}:state.pl[i];return '<button data-do="list:'+i+'" class="'+(small?'pl':'card')+'">'+cover(i<0?null:(p.photo?{art:p.photo}:null)||track(p.ids[0])||{art:'moon.jpg'},small)+(small?'<span class="cut">'+esc(p.name)+'</span>':'<b>'+esc(p.name)+'</b><small>'+count(p.ids.length)+'</small>')+'</button>'}
function liked(id){return btn('like:'+id,'heart','','heart '+(state.likes.includes(id)?'on':''),fav)}
function info(x,action){return '<button data-do="'+action+'" class="row grow">'+cover(x,true)+'<span class="grow"><b class="'+(x===cur&&action!='open'?'accent':'')+'">'+esc(x.name)+'</b><small>'+esc(x.artist)+'</small></span></button>'}
function rows(arr){return arr.map(track).filter(Boolean).map(x=>'<div class="track">'+info(x,'song:'+x.id)+liked(x.id)+'<time>'+(x.duration?time(x.duration):'')+'</time>'+btn('options:'+x.id,'ellipsis','','',more)+'</div>').join('')||'<p class=empty>'+t(empty)+'</p>'}
function section(title,action=''){return '<div class="section between"><h2>'+t(title)+'</h2>'+action+'</div>'}
const isPlaylist=()=>/^list:(?:-1|[0-9]+)$/.test(page)
function collection(){if(page=='lib')return libraryIds();return isPlaylist()?(index()<0?state.likes:state.pl[index()].ids):page=='search'?catalog.results():ids()}
const index=()=>+page.split(':')[1]
function accountButton(){
 let label=Profiles.active?t('Mi perfil|My profile|Profilim'):t('Crear cuenta o iniciar sesión|Create account or sign in|Hesab yarat və ya daxil ol')
 return '<button class="accountOpen" aria-label="'+label+'" data-do="profileMenu">'+(Profiles.active?'<span class="monogram">'+Profiles.initials()+'</span>':icon('users-round'))+'<span class="cut">'+label+'</span>'+icon('chevron-right')+'</button>'
}
function quickShelf(){
 let items=[['list:-1','heart',fav,state.likes.length],['jumpMode:1','users-round',artists,new Set(tracks.map(x=>x.artist)).size],['jumpMode:4','chart-no-axes-column',topLabel,ranked().length]]
 return '<div class="quickShelf">'+items.map(([cmd,symbol,title,n])=>'<button data-do="'+cmd+'">'+icon(symbol)+'<span class="grow"><b>'+t(title)+'</b><small>'+n+'</small></span></button>').join('')+'</div>'
}
function welcomePanel(){
 const title='Tu música, a tu ritmo|Your music, your way|Öz musiqin, öz ritmin'
 const intro='Elige canciones de tu dispositivo y escúchalas sin conexión.|Choose songs from your device and listen offline.|Cihazından mahnılar seç və internet olmadan dinlə.'
 return '<section class="first"><div class="label row">'+icon('headphones')+t(lib)+'</div><h2>'+t(title)+'</h2><p>'+t(intro)+'</p>'+btn('import','folder-open',imp,'primary')+'</section>'+
 '<div class="firstTools">'+btn('helpImport','cloud-upload','Cómo importar|How to import|Necə idxal etməli')+btn('new','list-plus',add)+'</div>'
}
function banner(){let picks=featured();if(!picks.length)return welcomePanel()
 if(hero>=picks.length)hero=0
 let x=picks[hero]||picks[0],playing=x===cur&&!a.paused;return '<div class="hero" style="--art:url('+featureArt(x)+')"><div class="label row">'+icon('sparkles')+t('Para ti|Made for you|Sənin üçün')+'</div><h3>'+esc(x.name)+'</h3><p>'+esc(x.artist)+' · '+(x.duration?time(x.duration):t(songs))+'</p><div class=row>'+btn('hero',playing?'pause':'play',playing?pause:play,'primary fill')+liked(x.id).replace('heart ','circle heart ')+'</div><div class=dots>'+(picks.length>1?picks:[]).map((_,i)=>'<button data-do="slide:'+i+'" aria-label="'+esc(picks[i].name)+'" class="'+(hero===i?'on':'')+'"><i></i></button>').join('')+'</div></div>'}
function render(anim=false){
 if(page!=='search'&&$('#onlineSearch'))catalog.leave()
 if(isPlaylist()&&index()>=0&&!state.pl[index()])page='lists'
 document.documentElement.lang=lang
 let nav=[['home','house',home],['search','search',search],['lib','library',lib],['lists','list-music',lists]]
 let menu=nav.map(([k,n,l])=>btn(k,n,l,(page==k||k=='lists'&&isPlaylist())?'on':'')).join('')
 $('nav').innerHTML=menu
 $('aside').innerHTML=logo+menu+btn('stats','chart-no-axes-column',statsLabel)+btn('list:-1','heart',fav,page=='list:-1'?'on':'')+'<div class="between label">'+t(lists)+btn('new','plus','','',add)+'</div>'+state.pl.map((_,i)=>card(i,true)).join('')+'<div class=spacer></div>'+btn('settings','settings',config)
 let list=isPlaylist(),arr=collection(),title=list?(index()<0?t(fav):state.pl[index()].name):page=='home'?t('Hola, Sakina|Hello, Sakina|Salam, Sakina'):t(nav.find(v=>v[0]==page)[2])
 let html='<div class="phone between">'+logo+(Profiles.active?accountButton():'')+btn('settings','settings','','circle',config)+'</div><header>'+(list?btn('lists','chevron-left','','',back):'')+'<h1 class="grow cut">'+esc(title)+'</h1>'+(Profiles.active?accountButton():'')+btn('stats','chart-no-axes-column','','circle phone',statsLabel)+btn('import','cloud-upload',imp,'soft desk')+btn('import','cloud-upload','','soft phone',imp)+'</header>'
 const populated=tracks.length>0
 document.body.classList.toggle('noMusic',!populated)
 if(page=='home')html+=(Profiles.active?'':accountButton())+banner()+(populated?quickShelf()+'<div id="historyStrip">'+recentStrip()+'</div>':'')
 if(page=='lib')html+=populated?tabs():welcomePanel()
 if(list&&index()>=0)html+=listIntro(state.pl[index()])+(!populated?'<div class=listtools>'+btn('rename','pencil',edit,'soft')+btn('delete','trash-2',del,'soft')+'</div>':'')
 if((page=='home'&&state.pl.length)||page=='lists')html+=section(page=='home'?lists:'',btn('new','plus',add,'accent'))+'<div class="grid '+(page=='home'?'scroll':'')+'">'+card(-1)+state.pl.map((_,i)=>card(i)).join('')+'</div>'
 if(page=='search')html+=catalog.box()
 if(page=='home'&&populated)html+=section('Últimas importaciones|Recently added|Son əlavə edilənlər',btn('lib','',all,'accent'))
 if((list||page=='lib')&&populated)html+='<div class="row listtools">'+(arr.length?btn('all','play',play,'primary fill')+(arr.length>1?btn('mix','shuffle','Aleatorio|Shuffle|Qarışıq','soft'):''):'')+(list&&index()>=0?btn('pick','plus','','circle',songs)+btn('rename','pencil','','circle',edit)+btn('delete','trash-2','','circle',del):'')+'</div>'
 if(page=='search')html+='<div id=results>'+catalog.html()+'</div>';else if(list&&!populated)html+=welcomePanel();else if(populated&&page=='lib'&&groupsMode())html+=groupsHTML();else if(populated&&page!='lists')html+='<div id=results>'+rows(page=='home'?arr.slice(0,5):arr)+'</div>'
 main.innerHTML=html;if(anim){main.classList.remove('enter');void main.offsetWidth;main.classList.add('enter');scrollTo(0,0)}
 player();extras()
}
function controls(big){return '<div class=ctrl>'+btn('shuffle','shuffle','',(big?'':'desk ')+(shuffle?'on':''),'Aleatorio|Shuffle|Qarışıq')+btn('prev','skip-back','','fill '+(big?'':'desk'),back)+btn('toggle',a.paused?'play':'pause','','fill primary',a.paused?play:pause)+btn('next','skip-forward','','fill','Siguiente|Next|Növbəti')+btn('repeat',repeat==2?'repeat-1':'repeat','',(big?'':'desk ')+(repeat?'on':''),'Repetir|Repeat|Təkrar')+'</div>'}
const timeline=()=>'<div class=timeline><time></time><input aria-label="'+t('Posición|Position|Mövqe')+'" type=range class=seek min=0 max=1000 value=0><time>'+time(a.duration||cur.duration)+'</time></div>'
function lines(){return (cur.lyric||'').split('\n').filter(l=>l.trim()&&!/^\[[a-z]+:/i.test(l)).flatMap(l=>{let matches=[...l.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];return matches.length?matches.map(m=>[60*m[1]+Number(m[2]),l.replace(/\[[\d:.]+\]/g,'')]):[null,l]}).sort((x,y)=>x[0]-y[0])}
function player(){
 $('footer').hidden=!cur
 if(!cur){
  $('footer').innerHTML='';full.hidden=true;full.innerHTML='';document.body.style.overflow=''
  document.body.classList.remove('playing');draw();return
 }
 document.body.classList.toggle('playing',!a.paused)
 $('footer').innerHTML='<div>'+info(cur,'open')+liked(cur.id)+'</div><div class=mid>'+controls(false)+timeline()+'</div><div>'+btn('queue','list-music','','',queueLabel)+btn('lyrics','mic-2','','',lyrics)+'<span class=vol>'+icon('volume-2')+'</span><input type=range aria-label="'+t('Volumen|Volume|Səs')+'" id=vol min=0 max=1 step=.01 value="'+a.volume+'" style="width:90px">'+btn('open','chevron-up','','',now)+'</div>'
 if($('.hero'))$('.hero').outerHTML=banner()
 if(!full.hidden){
 full.style.setProperty('--art','url('+cur.art+')');activeLine=-2
 full.innerHTML='<div class=full><div class=between>'+btn('down','chevron-down','','',close)+'<span class=label>'+t(now)+'</span>'+btn('options:'+cur.id,'ellipsis','','',more)+'</div>'+(showLyrics?'<div class=lines>'+(lines().map(([sec,l])=>'<button data-do="jump:'+sec+'">'+esc(l)+'</button>').join('')||'<p>'+t('Pega la letra o importa un archivo LRC con el mismo nombre que el audio.|Paste lyrics or import an LRC file with the same name as the audio.|Sözləri daxil et və ya audio ilə eyni adlı LRC faylını idxal et.')+'</p>')+'</div>':artPlayer())+'<div class=between><div class=grow><h2 class=cut>'+esc(cur.name)+'</h2><p class=cut>'+esc(cur.artist)+'</p></div>'+liked(cur.id)+'</div>'+waveform()+timeline()+controls(true)+'<div class=between>'+btn('lyrics','mic-2',lyrics,showLyrics?'on soft':'soft')+playerTools()+'</div></div>'
 }
 enhance();draw();tick()
}
function tick(){if(!cur)return;monitor();let f=a.currentTime/(a.duration||cur.duration||1);$('footer').style.setProperty('--progress',100*f+'%');document.querySelectorAll('.seek').forEach(e=>{e.value=f*1000;e.previousSibling.textContent=time(a.currentTime);e.nextSibling.textContent=time(a.duration||cur.duration)})
 if(!full.hidden&&showLyrics){let idx=lines().findLastIndex(([sec])=>sec!==null&&sec<=a.currentTime);if(idx!==activeLine){activeLine=idx;document.querySelectorAll('.lines button').forEach((e,i)=>{e.classList.toggle('on',i==idx);if(i==idx)$('.lines').scrollTo({top:e.offsetTop-$('.lines').offsetTop-$('.lines').clientHeight*.36,behavior:'smooth'})})}}}
function start(id,arr){if(!track(id))return;cancelFade();if(arr)queue=[...arr];cur=track(id);state.last=id;persist();a.src=cur.url;changed();resume();render();}
function resume(){if(!cur)return;unlock();a.play().catch(e=>{if(e.name!='AbortError')toast(t(bad))})}
function step(d,end=false){if(!cur||!queue.length)return;let i=queue.indexOf(cur.id)+d;if(end&&repeat==2)i--;else if(shuffle&&queue.length>1)i=(queue.indexOf(cur.id)+1+Math.floor(Math.random()*(queue.length-1)))%queue.length;else if(end&&i>=queue.length&&!repeat)return player();start(queue[(i+queue.length)%queue.length])}
function wire(){a.onended=()=>step(1,true);a.ontimeupdate=tick;a.onloadedmetadata=()=>{if(!cur)return;cur.duration=a.duration;tick()};a.onplay=()=>{logPlay();player();syncRecent()};a.onpause=()=>{cancelFade();player()}}wire()
if(navigator.mediaSession)for(let [k,d] of [['nexttrack',1],['previoustrack',-1]])try{navigator.mediaSession.setActionHandler(k,()=>step(d))}catch{}
function toggle(arr,id){let i=arr.indexOf(id);if(i<0)arr.push(id);else arr.splice(i,1);persist()}
function pick(){if(!tracks.length)return;pop(t(songs),tracks.map(x=>'<div class=track>'+info(x,'pickSong:'+x.id)+btn('pickSong:'+x.id,collection().includes(x.id)?'check':'plus','','',edit)+'</div>').join(''))}
function choose(){pop(t(plus),btn('newAdd','plus',add,'wide accent')+state.pl.map((p,i)=>'<button class=wide data-do="put:'+i+'">'+icon(p.ids.includes(target.id)?'check':'plus')+'<span class=cut>'+esc(p.name)+'</span></button>').join(''))}
document.oninput=e=>{let el=e.target;if(el.id=='q'){query=el.value;catalog.changedQuery()}if(el.id=='vol')a.volume=+el.value;if(el.matches('.seek')&&a.duration){cancelPending();a.currentTime=el.value*a.duration/1000}}
document.onclick=e=>{
 let action=e.target.closest('[data-do]')?.dataset.do;if(!action)return
 let [k,v]=action.split(':'),i=+v,p=state.pl[index()]
 if(['list','lib','home','search','lists'].includes(k)){if(page=='search')catalog.leave();if(k=='lib')resetLibrary();page=action;query='';render(true);$('#q')?.focus();return}
 if(catalog.action(k,i)||extraAction(k,v,i,p))return;switch(k){
 case 'close':modal.close();return
 case 'editProfile':return Profiles.editProfile()
 case 'jumpMode':mode=i;group=null;page='lib';query='';render(true);return
 case 'profileMenu':return Profiles.detail()
 case 'changeProfile':return Profiles.lock()
 case 'forceLock':return Profiles.exit()
 case 'settings':return settings()
 case 'lang':Profiles.memory.lang=lang=v;modal.close();break
 case 'import':modal.close();$('#files').click();return
 case 'export':if(Profiles.active)return pop(t('Exportar ZIP|Export ZIP|ZIP ixrac et'),para('La copia incluirá tus canciones y listas sin contraseña. Guárdala en una ubicación privada.|Your songs and playlists will be exported without password protection. Keep the ZIP private.|Mahnılar və pleylistlər şifrəsiz ixrac ediləcək. ZIP faylını məxfi saxla.')+btn('exportClear','download','Exportar|Export|İxrac et','primary'))
 case 'exportClear':modal.close();return backup()
 case 'slide':hero=i;return player()
 case 'hero':if(cur!==featured()[hero])return start(featured()[hero].id,ids());case 'toggle':return a.paused?resume():a.pause()
 case 'song':return start(i,page=='lib'&&groupsMode()?ids():collection())
 case 'helpImport':return pop(t(imp),para('Selecciona uno o varios archivos en tu dispositivo. En iPhone, guárdalos primero en Archivos. También puedes restaurar un ZIP de Sakina Music.|Select one or more files on your device. On iPhone, save them to Files first. You can also restore a Sakina Music ZIP.|Cihazından bir və ya bir neçə fayl seç. iPhone-da əvvəlcə Fayllar tətbiqində saxla. Sakina Music ZIP arxivini də bərpa edə bilərsən.')+para('MP3 · M4A · WAV · AAC · FLAC · OGG · ZIP')+btn('import','folder-open',imp,'primary'))
 case 'mix':{let pool=collection();shuffle=true;return start(pool[Math.floor(Math.random()*pool.length)],pool)}
 case 'all':shuffle=false;return start(collection()[0],collection())
 case 'prev':if(a.currentTime>4){a.currentTime=0;return}return step(-1)
 case 'next':return step(1)
 case 'repeat':repeat=(repeat+1)%3;return player()
 case 'shuffle':shuffle=!shuffle;return player()
 case 'like':toggle(state.likes,i);break
 case 'open':case 'lyrics':showLyrics=k=='lyrics'&&(full.hidden||!showLyrics);full.hidden=false;full.scrollTop=0;document.body.style.overflow='hidden';return player()
 case 'down':full.hidden=true;document.body.style.overflow='';return
 case 'jump':if(v!='null'){cancelPending();a.currentTime=i};return
 case 'options':target=track(i);return pop(target.name,catalog.credit(target.credit)+trackOptions(i)+btn('add:'+i,'list-plus',plus,'wide')+btn('edit:'+i,'pencil',edit,'wide')+btn('words:'+i,'mic-2',lyrics,'wide')+(isPlaylist()&&collection().includes(i)?btn('remove','x','Quitar de la lista|Remove from playlist|Pleylistdən çıxar','wide'):'')+(i>3?btn('erase','trash-2',del,'wide'):''))
 case 'remove':toggle(collection(),target.id);modal.close();break
 case 'erase':return pop(t(del)+'?', '<p>'+esc(target.name)+'</p>'+btn('eraseYes','trash-2',del,'primary'))
 case 'eraseYes':{let id=target.id;cancelPending();if(Profiles.active)Profiles.remove(id).catch(()=>toast(t(bad)));else db.transaction('files','readwrite').objectStore('files').delete(id);tracks=tracks.filter(x=>x!==target);for(let arr of [state.likes,queue,...state.pl.map(p=>p.ids)])if(arr.includes(id))arr.splice(arr.indexOf(id),1);if(cur===target){a.pause();cur=tracks[0];queue=ids();state.last=cur?.id??null;hero=0
 if(cur){a.src=cur.url;changed()}else{a.removeAttribute('src');a.load();media();showLyrics=false;logged=false}}URL.revokeObjectURL(target.url);delete state.meta[id];modal.close();break}
 case 'add':target=track(i);return choose()
 case 'put':toggle(state.pl[i].ids,target.id);render();return choose()
 case 'editlyrics':target=cur;case 'words':if(k=='words')target=track(i);return pop(t(lyrics),'<textarea id=words placeholder="LRC / TXT">'+esc(target.lyric)+'</textarea>'+btn('saveWords','check',save,'primary'))
 case 'saveWords':translation=null;target.lyric=$('#words').value;state.meta[target.id]={...state.meta[target.id],lyric:target.lyric};modal.close();break
 case 'edit':target=track(i);return pop(t(edit),'<input id=name value="'+esc(target.name)+'"><input id=artist value="'+esc(target.artist)+'">'+'<input id=album placeholder="'+t(albumLabel)+'" value="'+esc(target.album)+'">'+btn('saveTrack','check',save,'primary'))
 case 'saveTrack':target.name=$('#name').value.trim()||target.name;target.album=$('#album').value.trim();target.artist=$('#artist').value.trim();state.meta[target.id]={...state.meta[target.id],name:target.name,artist:target.artist,album:target.album};modal.close();break
 case 'new':case 'newAdd':case 'rename':pop(t(k=='rename'?edit:add),'<input maxlength=70 id=name placeholder="'+t('Nombre|Name|Ad')+'" value="'+(k=='rename'?esc(p.name):'')+'">'+btn('create:'+k,'check',save,'primary'));$('#name').focus();return
 case 'create':{let name=$('#name').value.trim();if(!name)return;modal.close();if(v=='rename')p.name=name;else{state.pl.unshift({name,ids:v=='newAdd'?[target.id]:[]});if(v=='new'){page='list:0';persist();render(true);return pick()}if(isPlaylist()&&index()>=0)page='list:'+(index()+1)}break}
 case 'pick':return pick()
 case 'pickSong':toggle(collection(),i);render();return pick()
 case 'delete':return pop(t(del)+'?','<p>'+esc(p.name)+'</p>'+btn('yes','trash-2',del,'primary'))
 case 'yes':state.pl.splice(index(),1);page='lists';modal.close();break
 }
 persist();render()
}
const stem=f=>f.split('/').pop().replace(/\.[^.]+$/,'').toLowerCase()
document.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();document.body.classList.add('dropping')}})
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('dropping')})
document.addEventListener('drop',e=>{
 document.body.classList.remove('dropping')
 if(!e.dataTransfer.files.length)return
 e.preventDefault()
 if($('#progress')||modal.open||!full.hidden||$('#gate'))return
 $('#files').onchange({target:{files:e.dataTransfer.files}})
})
function load(x){let art=x.picture?URL.createObjectURL(x.picture):x.id%4+'.jpg';tracks.unshift({...x,...state.meta[x.id],art,url:URL.createObjectURL(x.file)})}
function write(x){if(Profiles.active)return Profiles.write(x);return new Promise((resolve,reject)=>{let tx=db.transaction('files','readwrite');tx.objectStore('files').put(x);tx.oncomplete=resolve;tx.onabort=reject})}
async function addFile(file,id,signal){
 let tags=await new Promise(res=>{let timer=setTimeout(()=>res({}),3500);jsmediatags.read(file,{onSuccess:r=>{clearTimeout(timer);res(r.tags)},onError:()=>res({})})})
 let parts=file.name.replace(/\.[^.]+$/,'').split(' - '),picture=tags.picture
 let x={id,file,album:tags.album||'',name:tags.title||parts.pop(),artist:tags.artist||parts.join(' - ')||t(lib),picture:picture&&/^image\/(jpeg|jpg|png|webp)$/i.test(picture.format)?new Blob([new Uint8Array(picture.data)],{type:picture.format}):null,lyric:tags.lyrics?.lyrics||''}
 if(signal?.aborted)throw Error("abort");await write(x);load(x)
}
const audioExt=/\.(mp3|m4a|aac|wav|ogg|flac)$/i
$('#files').onchange=async e=>{
 let list=[...e.target.files],n=0,dups=0,failed=0,l=0,restore
 e.target.value='';if(!list.length)return;progress(0,0)
 try{
 for(let file of list.slice())if(/\.zip$/i.test(file.name)){
 let total=0;if(file.size>260e6)throw Error()
 let items=fflate.unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:x=>{if(x.name.includes('__MACOSX')||!(/\.(lrc|txt)$/i.test(x.name)||audioExt.test(x.name)||x.name=='sakina.json'))return false;total+=x.originalSize;if(total>300e6)throw Error();return true}})
 for(let [path,data] of Object.entries(items)){if(path=='sakina.json'){restore=JSON.parse(fflate.strFromU8(data));continue}let name=path.split('/').pop();list.push(new File([data],name,{type:'audio/'+({mp3:'mpeg',m4a:'mp4'}[name.split('.').pop().toLowerCase()]||name.split('.').pop())}))}
 }
 let pending=list.filter(x=>audioExt.test(x.name)),j=0;for(let f of pending){progress(++j,pending.length);await new Promise(r=>setTimeout(r,12));
 if(tracks.some(x=>x.file?.name===f.name&&x.file.size===f.size)){dups++;continue}
 try{await addFile(f,Date.now()+n);n++}catch{failed++}
 }
 for(let f of list.filter(x=>/\.(txt|lrc)$/i.test(x.name))){let x=tracks.find(x=>stem(x.file?.name||x.name)==stem(f.name));if(x&&f.size<200000){x.lyric=await f.text();state.meta[x.id]={...state.meta[x.id],lyric:x.lyric};l++}else failed++}
 if(restore?.version===1){
 let map=id=>id<4?undefined:tracks.find(x=>x.file?.name===restore.files[id])?.id
 for(let [id,m] of Object.entries(restore.meta)){let x=track(map(+id));if(!x)continue;let safe={};for(let k of ['name','artist','lyric','album'])if(typeof m[k]=='string')safe[k]=m[k];if(typeof m.credit?.license=='string'&&catalog.credit(m.credit))safe.credit=m.credit;Object.assign(x,safe);state.meta[x.id]=safe}
 state.likes=[...new Set([...state.likes,...restore.likes.map(map).filter(Number.isFinite)])]
 for(let p of restore.pl)if(typeof p.name=='string'&&!isDemoList(p)){let ids=p.ids.map(map).filter(Number.isFinite);if(!state.pl.some(q=>q.name==p.name&&String(q.ids)==String(ids)))state.pl.push({name:p.name,ids,photo:validPhoto(p.photo)?p.photo:null})}
 }
 resetLibrary();queue=ids();if(!cur&&tracks.length){cur=tracks[0];a.src=cur.url;state.last=cur.id;media()}persist();page='lib';render(true);navigator.storage?.persist?.().catch(()=>{})
 toast(count(n)+(l?' · '+t(lyrics)+' '+l:'')+(dups?' · '+t('Duplicados|Duplicates|Təkrarlar')+' '+dups:'')+(failed?' · '+t('Omitidos|Skipped|Buraxılıb')+' '+failed:''))
 }catch{render();toast(t(bad)+' ZIP ≤ 260 MB')}finally{$('#progress')?.remove()}
}
async function backup(){
 try{let files={},out={},size=0;for(let x of tracks.filter(x=>x.file)){size+=x.file.size;if(size>250e6)throw Error();files[x.id]=x.file.name;out[x.id+'/'+x.file.name]=new Uint8Array(await x.file.arrayBuffer())}
 out['sakina.json']=fflate.strToU8(JSON.stringify({...state,files,version:1}))
 let link=document.createElement('a');link.href=URL.createObjectURL(new Blob([fflate.zipSync(out,{level:0})],{type:'application/zip'}));link.download='Sakina.zip';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000)
 }catch{toast(t(bad)+' ≤ 250 MB')}
}
function boot(){tracks.sort((a,b)=>b.id-a.id);tracks.forEach(x=>Object.assign(x,state.meta[x.id]));cur=track(state.last)||tracks[0];queue=ids();if(cur)a.src=cur.url;initialize();render()}
function openLibrary(){
let req=indexedDB.open('sakina',1);req.onupgradeneeded=()=>req.result.createObjectStore('files',{keyPath:'id'});req.onsuccess=()=>{db=req.result;let r=db.transaction('files').objectStore('files').getAll();r.onsuccess=()=>{r.result.forEach(load);boot()};r.onerror=boot};req.onerror=()=>{boot();toast(t(bad))}

}
