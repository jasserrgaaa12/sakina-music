const catalog=(()=>{
 function credit(x){
  if(!x||typeof x.license!=="string"||!/^([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/i.test(x.id))return ''
  let cc=/^https:\/\/creativecommons\.org\/(?:licenses|publicdomain)\/[a-z-]+\/\d\.\d\/?$/i.test(x.license_url||'')
  if(!cc)return ''
  return '<span class="attribution"><a href="https://openverse.org/audio/'+x.id+'/" target="_blank" rel="noreferrer">Openverse</a> · <a target="_blank" rel="noreferrer" href="'+esc(x.license_url)+'">CC '+esc(x.license.toUpperCase())+'</a></span>'
 }
 const promptText='Canción, artista, álbum o playlist|Song, artist, album or playlist|Mahnı, ifaçı, albom və ya pleylist'
 const clearText='Limpiar búsqueda|Clear search|Axtarışı təmizlə'
 const filters=['Todo|All|Hamısı',fav,'Con álbum|With album|Albomlu', 'Recientes|Recent|Son dinlənilənlər']
 let filter=0
 const fold=v=>String(v||'').toLocaleLowerCase(lang).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()
 function matches(value){const hay=fold(value);return fold(query).split(/\s+/).every(token=>hay.includes(token))}
 function results(){
  let base=filter===1?state.likes:filter===2?tracks.filter(x=>x.album).map(x=>x.id):filter===3?ranked():ids()
  return base.filter(id=>{const x=track(id);return x&&matches([x.name,x.artist,x.album||''].join(' '))})
 }
 function box(){
  return '<form id="onlineSearch" role="search"><div class="searchBar">'+icon('search')+'<input type="search" id="q" maxlength="120" enterkeyhint="search" autocomplete="off" placeholder="'+t(promptText)+'" aria-label="'+t(promptText)+'" value="'+esc(query)+'"><button id="clearQuery" type="button" data-do="clearQuery" aria-label="'+t(clearText)+'" '+(query?'':'hidden')+'>'+icon('x')+'</button></div><div id="filters">'+pills()+'</div></form>'
 }
 function pills(){return chips(filters.map((v,i)=>tag('filter:'+i,v,i===filter).replace('<button ','<button type="button" ')).join(''))}
 function html(){
  const found=results()
  const playlists=filter===0&&query.trim()?state.pl.map((p,i)=>matches(p.name)?card(i):'').join(''):''
  const countText='<span class="total">'+found.length+'</span>'
  const emptyText=query.trim()?'Sin resultados. Prueba con otro nombre.|No matches. Try another name.|Nəticə yoxdur. Başqa ad yoxla.':filter===1?'Toca el corazón de una canción para guardarla aquí.|Tap a heart to save a song here.|Mahnını saxlamaq üçün ürəyə toxun.':filter===2?'Edita una canción para añadir su álbum.|Edit a song to add its album.|Albom əlavə etmək üçün mahnını redaktə et.':filter===3?'Aquí verás lo último que escuchaste.|Your recent plays will appear here.|Son dinlədiklərin burada görünəcək.':'Importa música desde tu dispositivo.|Import music from your device.|Cihazından musiqi idxal et.'
  return (playlists?section(lists)+'<div class="grid scroll">'+playlists+'</div>':'')+
    (found.length?section(songs,countText)+rows(found):playlists?'':'<div class="zero">'+icon('search')+para(emptyText)+btn('import','cloud-upload',imp,'soft')+'</div>')
 }
 function changedQuery(){
  $('#clearQuery').hidden=!query
  $('#results').innerHTML=html();draw()
 }
 function action(k,i){
  if(k==='filter'){filter=i;$('#filters').innerHTML=pills();changedQuery();return true}
  if(k==='clearQuery'){query=$('#q').value='';changedQuery();$('#q').focus();return true}
  return false
 }
 document.addEventListener('submit',e=>{if(e.target.id==='onlineSearch'){e.preventDefault();$('#q').blur()}})
 return {box,html,action,changedQuery,results,credit,leave(){filter=0}}
})()
