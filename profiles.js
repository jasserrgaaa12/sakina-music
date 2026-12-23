'use strict';
const Profiles=(()=>{
 const enc=new TextEncoder(),dec=new TextDecoder(),random=n=>crypto.getRandomValues(new Uint8Array(n))
 const languages=['es','en','az']
 let locale=localStorage.lang||navigator.language.slice(0,2)
 if(!languages.includes(locale))locale='en'
 const tr=s=>s.split('|')[languages.indexOf(locale)]||s.split('|')[0]
 const el=id=>document.getElementById(id)
 const panel=el('gate'),clean=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
 const createText='Crear cuenta local|Create local account|Yerli hesab yarat',enterText='Iniciar sesión|Sign in|Daxil ol',guestText='Continuar como invitado|Continue as guest|Qonaq kimi davam et',passText='Contraseña|Password|Şifrə',accountText='Cuenta y privacidad|Account & privacy|Hesab və məxfilik',lockText='Bloquear cuenta|Lock account|Hesabı kilidlə',guestName='Invitado|Guest|Qonaq'
 const warning='Solo en este dispositivo. Sin recuperación de contraseña. Borrar los datos de la app elimina la cuenta y su música.|Only on this device. There is no password recovery. Clearing app data deletes this account and its music.|Yalnız bu cihazda saxlanılır. Şifrə bərpa edilmir. Tətbiq məlumatlarını silsən, hesab və musiqi də silinəcək.'
 const failed='No se pudieron guardar los datos. Revisa el espacio disponible.|Could not save. Check available storage.|Saxlamaq mümkün olmadı. Boş yeri yoxla.'
 const invalid='Contraseña incorrecta o datos dañados.|Incorrect password or damaged data.|Şifrə səhvdir və ya məlumat zədələnib.'
 const snapshotsKey='snapshots'
 let database,profile=null,key=null,values={},busy=false,pending=Promise.resolve(),fault=false,started=false,writing=new Set()
 function connect(){
  return new Promise((resolve,reject)=>{
   const r=indexedDB.open('sakina-private-v1',1)
   r.onupgradeneeded=()=>{
    r.result.createObjectStore('accounts',{keyPath:'id'}).createIndex('name','handle',{unique:true})
    r.result.createObjectStore('state')
    r.result.createObjectStore('audio')
   }
   r.onerror=()=>reject(r.error);r.onsuccess=()=>resolve(r.result)
  })
 }
 function use(table,mode,operation){
  return new Promise((resolve,reject)=>{
   const tx=database.transaction(table,mode),request=operation(tx.objectStore(table))
   tx.oncomplete=()=>resolve(request.result);tx.onabort=()=>reject(tx.error)
  })
 }
 const get=(table,id)=>use(table,'readonly',s=>s.get(id))
 const put=(table,id,data)=>use(table,'readwrite',s=>s.put(data,id))
 async function derive(password,salt){
  const material=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey'])
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 }
 async function seal(k,context,bytes){
  const iv=random(12)
  return {iv,data:await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(context)},k,bytes)}
 }
 async function open(k,context,box){
  return crypto.subtle.decrypt({name:'AES-GCM',iv:box.iv,additionalData:enc.encode(context)},k,box.data)
 }
 const encode=o=>enc.encode(JSON.stringify(o)),decode=b=>JSON.parse(dec.decode(b))
 // Keep one non-extractable CryptoKey in IndexedDB, separate from the encrypted library.
 const sessionId='active-session'
 const forget=()=>use('state','readwrite',s=>s.delete(sessionId))
 async function resume(accounts){
  const saved=await get('state',sessionId)
  if(!saved)return null
  const account=accounts.find(a=>a.id===saved.id)
  if(!account||saved.k?.extractable!==false)return null
  const initial=decode(await open(saved.k,account.id,await get('state',account.id)))
  return {account,k:saved.k,initial}
 }
 async function create(name,password){
  const id=crypto.randomUUID(),salt=random(16),k=await derive(password,salt)
  const account={name,id,salt,handle:name.normalize('NFKC').toLowerCase()}
  const initial={lang:locale},box=await seal(k,id,encode(initial))
  await new Promise((resolve,reject)=>{
   const tx=database.transaction(['accounts','state'],'readwrite')
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error)
   tx.objectStore('accounts').add(account);tx.objectStore('state').add(box,id)
  })
  return {account,k,initial}
 }
 async function unlock(id,password){
  const account=await get('accounts',id),k=await derive(password,account.salt)
  const initial=decode(await open(k,id,await get('state',id)))
  return {account,k,initial}
 }
 function save(){
  if(!profile)return
  pending=pending.then(async()=>{
   const box=await seal(key,profile.id,encode(values))
   await put('state',profile.id,box);fault=false
  }).catch(()=>{fault=true;toast(t(failed))})
 }
 const memory=new Proxy({},{
  get(_,prop){return profile?values[prop]:localStorage[prop]},
  set(_,prop,value){
   if(!profile)localStorage[prop]=value
   else if(values[prop]!==value){values[prop]=value;save()}
   return true
  }
 })
 function trackTask(task){writing.add(task);task.then(()=>writing.delete(task),()=>writing.delete(task));return task}
 async function storeAudio(item){
  const {file,picture,...rest}=item
  const metadata={...rest,filename:file.name,type:file.type,modified:file.lastModified,art:picture?.type||''}
  const id=profile.id+'/'+item.id
  const info=await seal(key,id+'/info',encode(metadata))
  const art=picture?await seal(key,id+'/photo',await picture.arrayBuffer()):null
  const parts=[]
  for(let offset=0;offset<file.size;offset+=4*1024*1024){
   const bytes=await file.slice(offset,offset+4*1024*1024).arrayBuffer()
   parts.push(await seal(key,id+'/'+parts.length,bytes))
  }
  await put('audio',id,{info,art,parts})
 }
 async function loadAudio(){
  const prefix=profile.id+'/'
  const ids=await use('audio','readonly',s=>s.getAllKeys(IDBKeyRange.bound(prefix,prefix+'\uffff')))
  for(let j=0;j<ids.length;j++){
   const id=ids[j],box=await get('audio',id)
   if(!box)continue
   if(el('gateStatus'))el('gateStatus').textContent=(j+1)+' / '+ids.length
   const {filename,type,modified,art,...data}=decode(await open(key,id+'/info',box.info))
   const bytes=[]
   for(let n=0;n<box.parts.length;n++)bytes.push(await open(key,id+'/'+n,box.parts[n]))
   const file=new File(bytes,filename,{type,lastModified:modified})
   const picture=box.art?new Blob([await open(key,id+'/photo',box.art)],{type:art}):null
   load({...data,file,picture})
  }
 }
 function snapshot(raw){
  const items=values[snapshotsKey]||[]
  if(items.at(-1)?.raw===raw)return
  values[snapshotsKey]=[...items,{date:Date.now(),raw}].slice(-8);save()
 }
 async function launch(session){
  if(started)return
  started=true
  if(session){profile=session.account;key=session.k;values=session.initial}
  sessionStorage.removeItem('sakChoose')
  if(el('gateForm'))el('gateForm').reset()
  try{
   for(let src of ['app.js','discover.js','studio.js']){
    await new Promise((resolve,reject)=>{
     const script=document.createElement('script');script.src=src;script.onload=resolve;script.onerror=reject;document.body.append(script)
    })
   }
   if(profile){await loadAudio();boot()}else openLibrary()
   panel.remove()
  }catch{
   panel.hidden=false
   panel.innerHTML='<div class="accountPanel"><h2>Sakina Music</h2><p>'+tr('No se pudo abrir la biblioteca. Vuelve a cargar sin borrar los datos.|Could not open the library. Reload without clearing data.|Kitabxana açılmadı. Məlumatları silmədən yenilə.')+'</p><button class="primary">'+tr('Recargar|Reload|Yenilə')+'</button></div>'
   panel.querySelector('button').onclick=()=>location.reload()
  }
 }
 const emailLabel='Correo electrónico|Email address|E-poçt ünvanı'
 const localNote='El correo sirve para entrar en este dispositivo con tu contraseña. No se verifica ni permite recuperar la cuenta.|Use your email and password on this device. Email is not verified and cannot reset your password.|Bu cihazda e-poçt və şifrə ilə daxil ol. E-poçt təsdiqlənmir və şifrəni bərpa etmir.'
 const emailMode='Entrar con correo|Sign in with email|E-poçtla daxil ol'
 const byName='Entrar con perfil|Use profile name|Profil adı ilə daxil ol'
 const identity='Editar perfil y correo|Edit profile and email|Profili və e-poçtu dəyiş'
 const shownName=()=>values.nickname||profile?.name||''
 const initials=()=>clean(shownName().split(/\s+/).slice(0,2).map(n=>Array.from(n)[0]).join('').toUpperCase())
 async function unlockEmail(accounts,email,password){
  let match
  for(const acc of accounts){
   let candidate
   try{candidate=await unlock(acc.id,password)}catch{continue}
   if(candidate.initial.email===email.trim().toLowerCase()){
    if(match)throw Error('ambiguous')
    match=candidate
   }
  }
  if(!match)throw Error('invalid')
  return match
 }
 function gate(accounts,createMode,byEmail=false){
  panel.hidden=false
  const options=accounts.map(x=>'<option value="'+clean(x.id)+'">'+clean(x.name)+'</option>').join('')
  const user='Nombre de perfil|Profile name|Profil adı',repeat='Repite la contraseña|Confirm password|Şifrəni təkrarla'
  const field=(id,label,kind,attrs)=>'<label>'+tr(label)+'<input id="'+id+'" type="'+kind+'" required '+attrs+'></label>'
  panel.innerHTML='<div class="accountPanel"><div class="between"><div class="row logo"><span class=mark><i></i><i></i><i></i><i></i><i></i></span>Sakina Music</div><select id="gateLang" aria-label="Idioma / Language / Dil">'+languages.map(c=>'<option '+(locale===c?'selected':'')+' value="'+c+'">'+c.toUpperCase()+'</option>').join('')+'</select></div>'+
   '<h1>'+tr(createMode?createText:byEmail?emailMode:enterText)+'</h1><p>'+tr(createMode?'Tu música, tus listas y tu historial se cifran aquí. El nombre del perfil será visible en este dispositivo.|Music, playlists and history are encrypted here. Your profile name is visible on this device.|Musiqi, pleylistlər və tarixçə burada şifrələnir. Profil adı bu cihazda görünəcək.':'Abre tu biblioteca privada en este dispositivo.|Open your private library on this device.|Bu cihazda şəxsi kitabxananı aç.')+'</p>'+
   '<form id="gateForm">'+(createMode?field('gateName',user,'text','maxlength="32" autocomplete="username"'):byEmail?field('gateName',emailLabel,'email','maxlength=254 autocomplete=username autocapitalize=none spellcheck=false'):('<label>'+tr(user)+'<select id="gateName">'+options+'</select></label>'))+
   '<div class=passWrap>'+field('gatePass',passText,'password','maxlength="256" autocomplete="'+(createMode?'new-password':'current-password')+'"')+'<button id="reveal" type="button">'+tr('Mostrar|Show|Göstər')+'</button></div>'+
   (createMode?'<small>'+tr('Usa al menos 10 caracteres y una contraseña exclusiva para esta app.|Use at least 10 characters and a password unique to this app.|Ən azı 10 simvoldan ibarət, yalnız bu tətbiq üçün şifrə seç.')+'</small>'+field('gateRepeat',repeat,'password','maxlength="256" autocomplete="new-password"'):'')+
   '<label style="display:flex;align-items:center;gap:10px"><input type="checkbox" id="remember" checked style="width:20px;height:20px;margin:0;accent-color:#ab8aff">'+tr('Mantener sesión iniciada|Stay signed in|Hesab açıq qalsın')+'</label><small>'+tr('Quien use este dispositivo podrá abrir tu música hasta que bloquees la cuenta.|Anyone using this device can open your music until you lock the account.|Hesabı kilidləyənədək bu cihazdan istifadə edən hər kəs musiqini aça biləcək.')+'</small>'+
   '<div id="gateStatus" role="status"></div><button class="primary" type="submit">'+tr(createMode?createText:enterText)+'</button></form>'+
   (accounts.length?'<button class="accent" id="gateMode">'+tr(createMode?enterText:createText)+'</button>':'')+
   (!createMode?'<button id="emailMode" class="soft">'+tr(byEmail?byName:emailMode)+'</button>':'')+
   '<button id="guest" class="soft">'+tr(guestText)+'</button><p class="fine">'+tr(createMode?warning:'La biblioteca anterior sigue en Invitado, sin contraseña.|The previous library is still accessible in Guest without a password.|Əvvəlki kitabxana Qonaq rejimində şifrəsiz açılır.')+'</p></div>'
  el('reveal').onclick=()=>{
   const show=el('gatePass').type==='password'
   for(const id of ['gatePass','gateRepeat'])if(el(id))el(id).type=show?'text':'password'
   el('reveal').textContent=tr(show?'Ocultar|Hide|Gizlət':'Mostrar|Show|Göstər')
  }
  el('gateLang').onchange=e=>{locale=e.target.value;gate(accounts,createMode,byEmail)}
  if(el('emailMode'))el('emailMode').onclick=()=>gate(accounts,false,!byEmail)
  if(el('gateMode'))el('gateMode').onclick=()=>gate(accounts,!createMode)
  el('guest').onclick=()=>{if(!busy){localStorage.lang=locale;launch(null)}}
  el('gateForm').onsubmit=async e=>{
   e.preventDefault();if(busy)return
   const name=el('gateName').value.trim(),password=el('gatePass').value
   const error=msg=>el('gateStatus').textContent=tr(msg)
   if(!name)return error(user)
   if(createMode&&password.length<10)return error('Usa al menos 10 caracteres.|Use at least 10 characters.|Ən azı 10 simvol daxil et.')
   if(createMode&&password!==el('gateRepeat').value)return error('Las contraseñas no coinciden.|Passwords do not match.|Şifrələr uyğun deyil.')
   busy=true;error('Abriendo…|Opening…|Açılır…')
   const disable=b=>panel.querySelectorAll('button,input,select').forEach(x=>x.disabled=b)
   disable(true)
   try{
    const session=createMode?await create(name,password):byEmail?await unlockEmail(accounts,name,password):await unlock(name,password)
    await forget()
    let remembered=true
    if(el('remember').checked){
     try{await put('state',sessionId,{id:session.account.id,k:session.k})}
     catch{remembered=false}
    }
    await launch(session)
    if(!remembered&&typeof toast==='function')toast(tr('No se pudo recordar la sesión en este dispositivo.|Could not remember this session on this device.|Bu cihazda sessiya saxlanılmadı.'))
   }
   catch(e){error(e.name==='ConstraintError'?'Ese perfil ya existe.|That name is in use.|Bu profil artıq mövcuddur.':createMode?failed:byEmail?'Revisa el correo y la contraseña o entra con tu perfil.|Check your email and password or use your profile name.|E-poçtu və şifrəni yoxla və ya profil adı ilə daxil ol.':invalid);el('gatePass').value='';if(el('gateRepeat'))el('gateRepeat').value='';disable(false)}
   finally{busy=false}
  }
 }
 async function entry(){
  if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{})
  try{
   database=await connect()
   const accounts=await use('accounts','readonly',s=>s.getAll())
   if(accounts.length&&!sessionStorage.sakChoose){
    const session=await resume(accounts).catch(()=>null)
    if(session)return launch(session)
   }
   if(accounts.length||sessionStorage.sakChoose||!localStorage.music&&!localStorage.sakOptions)gate(accounts,!accounts.length)
   else launch(null)
  }catch{
   panel.hidden=false
   panel.innerHTML='<div class="accountPanel"><h2>Sakina Music</h2><p>'+tr(failed)+'</p><button class=soft>'+tr(guestText)+'</button></div>'
   panel.querySelector('button').onclick=()=>launch(null)
  }
 }
 function menu(){
  return '<div class="profileLine">'+icon(profile?'shield-check':'users-round')+'<span class=grow><b>'+clean(profile?shownName():t(guestName))+'</b><small>'+t(profile?'Biblioteca privada local|Local private library|Yerli şəxsi kitabxana':'Biblioteca sin contraseña|Library without password|Şifrəsiz kitabxana')+'</small></span>'+btn('profileMenu','chevron-right','','circle',accountText)+'</div>'
 }
 function editProfile(){
  if(!profile)return
  pop(t(identity),'<form id="identityForm"><label>'+t('Nombre visible|Display name|Görünən ad')+'<input id="nickname" maxlength="32" required autocomplete="nickname" value="'+clean(shownName())+'"></label><label>'+t(emailLabel)+'<input type="email" id="localEmail" maxlength="254" autocomplete="email" autocapitalize="none" spellcheck="false" placeholder="nombre@ejemplo.com" value="'+clean(values.email||'')+'"></label><small>'+t(localNote)+'</small><p>'+t('Tu perfil de acceso sigue siendo|Your sign-in profile remains|Giriş profilin')+' <strong>'+clean(profile.name)+'</strong></p><div id="identityError" role="status"></div><button type="submit" class="primary">'+t('Guardar cambios|Save changes|Yadda saxla')+'</button></form>')
  const form=el('identityForm')
  form.onsubmit=async e=>{
   e.preventDefault()
   const nick=el('nickname').value.trim(),email=el('localEmail').value.trim().toLowerCase()
   if(!nick){el('nickname').value='';el('nickname').reportValidity();return}
   const submit=form.querySelector('button'),error=el('identityError')
   if(submit.disabled)return
   submit.disabled=true
   const before=[values.nickname,values.email]
   values.nickname=nick;values.email=email;save();await pending
   if(fault){[values.nickname,values.email]=before;submit.disabled=false;error.textContent=t(failed);return}
   if(form.isConnected&&modal.open){render();detail();toast(t('Perfil actualizado|Profile updated|Profil yeniləndi'))}
  }
 }
 function detail(){
  pop(t(accountText),(profile?'<div class="identity"><span class="monogram">'+initials()+'</span><div class="grow"><b class="cut">'+clean(shownName())+'</b><small class="cut">'+clean(values.email||t('Perfil local|Local profile|Yerli profil'))+'</small></div></div>'+wide('editProfile','pencil',identity):'<h3>'+t(guestName)+'</h3>')+para(profile?warning:'La biblioteca de invitado sigue accesible sin contraseña. Las cuentas privadas empiezan con una biblioteca separada. Puedes importar un ZIP en la cuenta nueva.|Guest music remains accessible without a password. Private accounts start with a separate library. You can import a ZIP in your new account.|Qonaq kitabxanası şifrəsiz açılır. Şəxsi hesabların ayrıca kitabxanası var. Yeni hesaba ZIP idxal edə bilərsən.')+btn('changeProfile','shield-check',profile?lockText:'Crear cuenta o iniciar sesión|Create account or sign in|Hesab yarat və ya daxil ol','primary')+para('Los ZIP exportados no se cifran. Guárdalos en un lugar privado.|Exported ZIP files are unencrypted. Keep them private.|İxrac edilən ZIP faylları şifrələnmir. Onları məxfi saxla.')+wide('storage','hard-drive',storageLabel))
 }
 async function lock(){
  if(busy||started===false)return
  busy=true
  a.pause();cancelPending();catalog.leave();clearTimeout(backupTimer)
  if(profile){
   if(lastSnapshot)snapshot(lastSnapshot)
   await Promise.allSettled([...writing]);await pending
   if(fault){busy=false;pop(t(accountText),para(failed)+wide('storage','hard-drive',storageLabel)+wide('forceLock','shield-check',lockText));return}
  }
  exit()
 }
 async function exit(){
  if(profile){
   try{await forget()}catch{busy=false;toast(t('No se pudo bloquear la cuenta. Vuelve a intentarlo.|Unable to lock account. Try again.|Hesabı kilidləmək alınmadı. Yenidən cəhd et.'));return}
  }
  sessionStorage.sakChoose='1';if(navigator.mediaSession)navigator.mediaSession.metadata=null;document.body.style.visibility='hidden';location.reload()}
 window.addEventListener('pageshow',e=>{if(profile&&e.persisted)location.reload()})
 entry()
 return {memory,menu,detail,editProfile,initials,lock,exit,snapshot,get history(){return values[snapshotsKey]||[]},get active(){return !!profile},get name(){return shownName()},write:item=>trackTask(storeAudio(item)),remove:id=>trackTask(use('audio','readwrite',s=>s.delete(profile.id+'/'+id)))}
})()
