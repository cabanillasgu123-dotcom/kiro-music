(function(){
  var a=new Audio(), tracks=[], i=-1, shuffle=false, repeat=false, db=null;
  var NATIVE=!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
  if(NATIVE)document.documentElement.classList.add('native');
  var $=function(id){return document.getElementById(id)};
  var PLAY='<path d="M8 5v14l11-7z"/>', PAUSE='<path d="M6 5h4v14H6zm8 0h4v14h-4z"/>';
  var EMPTY_HOME='<li class="row empty" style="display:block">Aún no hay canciones. Toca "Agregar canciones" para elegir archivos de audio.</li>';
  var EMPTY_FAV='<li class="row empty" style="display:block">Aquí van las canciones que guardes con el corazón ♥ del reproductor.</li>';
  function fmt(s){if(!isFinite(s)||!s)return'0:00';var m=Math.floor(s/60),x=Math.floor(s%60);return m+':'+(x<10?'0':'')+x}
  function clean(n){return n.replace(/\.[^.]+$/,'').replace(/[_]/g,' ')}
  function grad(n){var h=0;for(var k=0;k<n.length;k++)h=(h*31+n.charCodeAt(k))%360;return'linear-gradient(135deg,hsl('+h+' 75% 55%),hsl('+((h+50)%360)+' 70% 35%))'}
  function fill(el){el.style.setProperty('--p',(el.max?el.value/el.max*100:0)+'%')}
  function cover(el,x){var t=typeof x==='string'?{name:x}:x;if(t.coverUrl){el.style.background='#000 url("'+t.coverUrl+'") center/cover';el.textContent=''}else{el.style.background='#000 url("logo.png") center/cover';el.textContent=''}}

  /* ---- Guardado en el navegador (IndexedDB) ---- */
  function openDB(cb){
    if(NATIVE){cb();return}
    try{
      var r=indexedDB.open('kiro-music',1);
      r.onupgradeneeded=function(){r.result.createObjectStore('tracks',{keyPath:'id',autoIncrement:true})};
      r.onsuccess=function(){db=r.result;cb()};
      r.onerror=function(){cb()};
    }catch(e){cb()}
  }
  function dbAll(cb){
    if(NATIVE||!db)return cb([]);
    try{var q=db.transaction('tracks').objectStore('tracks').getAll();q.onsuccess=function(){cb(q.result)};q.onerror=function(){cb([])}}catch(e){cb([])}
  }
  function persist(t){
    if(NATIVE){metaSave(t);return}
    if(!db||!t.blob)return;
    if(t.busy){t.again=true;return}
    t.busy=true;
    var rec={name:t.name,file:t.file,blob:t.blob,fav:t.fav,dur:t.dur,lyrics:t.lyrics||'',artist:t.artist||'',cover:t.cover||null,meta:!!t.meta};
    if(t.id!==undefined)rec.id=t.id;
    try{
      var q=db.transaction('tracks','readwrite').objectStore('tracks').put(rec);
      q.onsuccess=function(){t.id=q.result;t.busy=false;if(t.again){t.again=false;persist(t)}};
      q.onerror=function(){t.busy=false};
    }catch(e){t.busy=false}
  }
  try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}

  /* ---- Pantallas ---- */
  function render(){
    var ul=$('list');
    if(!tracks.length){ul.innerHTML=NATIVE?EMPTY_NATIVE:EMPTY_HOME;return}
    ul.innerHTML='';
    tracks.forEach(function(t,k){
      var li=document.createElement('li');li.tabIndex=0;if(t.mid)li.dataset.mid=t.mid;li.className='row'+(k===i?' cur'+(a.paused?' paused':''):'');
      li.innerHTML='<span class="n"></span><div class="t"><div class="cov"></div><div><b></b><small>Kiro Music</small></div></div><span class="d"></span><button class="hr" type="button" aria-label="Favorito"></button><button class="rm" type="button" aria-label="Quitar canción" title="Quitar">✕</button>';
      li.querySelector('.n').innerHTML=(k===i)?'<span class="eq"><i></i><i></i><i></i></span>':(k+1);
      li.querySelector('b').textContent=t.name;li.querySelector('small').textContent=t.artist||'Kiro Music';
      cover(li.querySelector('.cov'),t);
      li.querySelector('.d').textContent=t.dur?fmt(t.dur):'';
      li.onclick=function(){load(k,true)};
      li.onkeydown=function(e){if(e.target===li&&(e.key==='Enter'||e.key===' ')){e.preventDefault();load(k,true)}};
      var hr=li.querySelector('.hr');hr.textContent=t.fav?'♥':'♡';hr.onclick=function(e){e.stopPropagation();t.fav=!t.fav;persist(t);updateAll()};
      li.querySelector('.rm').onclick=function(e){e.stopPropagation();removeTrack(k)};
      ul.appendChild(li);
    });
  }
  function renderFav(){
    var ul=$('catalog'),any=false;ul.innerHTML='';
    tracks.forEach(function(t,k){
      if(!t.fav)return;any=true;
      var li=document.createElement('li');li.className='row';
      li.innerHTML='<div class="t" style="cursor:pointer"><div class="cov"></div><b></b></div><a class="pill">Descargar</a><button class="pill" type="button">Quitar ♥</button>';
      cover(li.querySelector('.cov'),t);
      li.querySelector('b').textContent=t.name;
      li.querySelector('.t').onclick=function(){load(k,true)};
      var dl=li.querySelector('a');dl.href=t.url;dl.download=t.file||(t.name+'.mp3');
      li.querySelector('button').onclick=function(){t.fav=false;persist(t);updateAll()};
      ul.appendChild(li);
    });
    if(!any)ul.innerHTML=EMPTY_FAV;
  }
  function updateLike(){
    var b=$('like'),t=tracks[i];
    b.disabled=!t;b.setAttribute('aria-pressed',!!(t&&t.fav));
    b.setAttribute('aria-label',t&&t.fav?'Quitar de Tus gustos musicales':'Guardar en Tus gustos musicales');
  }
  function recGet(){try{return JSON.parse(localStorage.getItem('kiro-rec')||'[]')}catch(e){return []}}
  function renderRec(){
    var box=$('rec');box.innerHTML='';
    recGet().forEach(function(id){
      var k=tracks.findIndex(function(t){return t.mid===id});if(k<0)return;
      var b=document.createElement('button');b.type='button';b.innerHTML='<div class="cov"></div><small><span></span></small>';
      cover(b.firstChild,tracks[k]);b.lastChild.firstChild.textContent=tracks[k].name;b.onclick=function(){load(k,true)};box.appendChild(b);
    });
    $('recbox').hidden=!box.children.length;
    Array.prototype.forEach.call(box.querySelectorAll('small span'),function(s){
      var extra=s.offsetWidth-s.parentNode.clientWidth;
      if(extra>0){s.style.setProperty('--d',-extra+'px');s.style.animationDuration=(3+extra/25)+'s';s.className='mv'}
    });
  }
  function updateAll(){renderRec();render();renderFav();updateLike();updatePanel();updHid()}

  /* ---- Reproducción ---- */
  function load(k,go){
    i=k;a.src=tracks[k].url;$('title').textContent=tracks[k].name;cover($('cov'),tracks[k]);
    updateAll();if(go)a.play().catch(function(){});
  }
  function step(d){
    if(!tracks.length)return;
    var n=(i+d+tracks.length)%tracks.length;
    if(shuffle&&tracks.length>1){do{n=Math.floor(Math.random()*tracks.length)}while(n===i)}
    load(n,true);
  }
  /* ---- Etiquetas del mp3 (artista, título, portada) ---- */
  function dec(u8,s,e,enc){
    var b=u8.subarray(s,e),lab='iso-8859-1';
    if(enc===1)lab=(b[0]===0xFE&&b[1]===0xFF)?'utf-16be':'utf-16le';else if(enc===2)lab='utf-16be';else if(enc===3)lab='utf-8';
    var x='';try{x=new TextDecoder(lab).decode(b)}catch(e2){}
    return x.split('\0')[0].replace(/\uFEFF/g,'').trim();
  }
  function parseID3(u8){
    if(u8.length<10||u8[0]!==73||u8[1]!==68||u8[2]!==51)return {};
    var ver=u8[3],flags=u8[5],size=(u8[6]<<21)|(u8[7]<<14)|(u8[8]<<7)|u8[9];
    var pos=10,end=Math.min(u8.length,10+size),out={};
    if(flags&0x40){pos+=(ver===4)?((u8[pos]<<21)|(u8[pos+1]<<14)|(u8[pos+2]<<7)|u8[pos+3]):(u8[pos]*16777216+(u8[pos+1]<<16)+(u8[pos+2]<<8)+u8[pos+3]+4)}
    while(pos+10<=end){
      var id=String.fromCharCode(u8[pos],u8[pos+1],u8[pos+2],u8[pos+3]);
      if(!/^[A-Z0-9]{4}$/.test(id))break;
      var fs=(ver===4)?((u8[pos+4]<<21)|(u8[pos+5]<<14)|(u8[pos+6]<<7)|u8[pos+7]):(u8[pos+4]*16777216+(u8[pos+5]<<16)+(u8[pos+6]<<8)+u8[pos+7]);
      var d=pos+10,e=d+fs;if(fs<=0||e>end)break;
      if(id==='TIT2')out.title=dec(u8,d+1,e,u8[d]);
      else if(id==='TPE1')out.artist=dec(u8,d+1,e,u8[d]);
      else if(id==='APIC'&&!out.cover){
        var enc=u8[d],q=d+1,ms=q;while(q<e&&u8[q]!==0)q++;
        var mime=dec(u8,ms,q,0);q+=2;
        if(enc===1||enc===2){while(q+1<e&&!(u8[q]===0&&u8[q+1]===0))q+=2;q+=2}else{while(q<e&&u8[q]!==0)q++;q+=1}
        if(q<e)out.cover={mime:/^image\/(png|gif|webp)$/.test(mime)?mime:'image/jpeg',data:u8.subarray(q,e)};
      }
      pos=e;
    }
    return out;
  }
  function readTags(blob){
    return blob.slice(0,10).arrayBuffer().then(function(b){
      var u=new Uint8Array(b);
      if(u[0]!==73||u[1]!==68||u[2]!==51)return {};
      var size=(u[6]<<21)|(u[7]<<14)|(u[8]<<7)|u[9];
      if(size>12000000)size=12000000;
      return blob.slice(0,10+size).arrayBuffer().then(function(bb){return parseID3(new Uint8Array(bb))});
    }).catch(function(){return {}});
  }
  function applyTags(t,m){
    m=m||{};
    if(m.title)t.name=m.title;
    t.artist=m.artist||'';
    if(m.cover){try{t.cover=new Blob([m.cover.data],{type:m.cover.mime});t.coverUrl=URL.createObjectURL(t.cover)}catch(e){}}
  }
  function readyT(t){
    t.ready=true;t.meta=true;persist(t);updateAll();
    if(tracks[i]===t){var c=$('cov');cover(c,t);if(!t.lyrics&&!t.lyTried)fetchLyrics(t);$('title').textContent=t.name}
  }
  function add(f){
    var t={name:clean(f.name),file:f.name,blob:f,url:URL.createObjectURL(f),dur:0,fav:false,lyrics:'',ready:false};
    tracks.push(t);
    var p=new Audio(),n=2;p.preload='metadata';
    function one(){if(--n===0)readyT(t)}
    p.onloadedmetadata=function(){t.dur=p.duration;one()};p.onerror=one;p.src=t.url;
    readTags(f).then(function(m){applyTags(t,m)}).catch(function(){}).then(one);
    return tracks.length-1;
  }
  function removeTrack(k){
    var t=tracks[k];
    if(NATIVE){hideNative(t);if(t.mid)showUndo(t.mid)}
    if(db&&t.id!==undefined){try{db.transaction('tracks','readwrite').objectStore('tracks').delete(t.id)}catch(e){}}
    URL.revokeObjectURL(t.url);tracks.splice(k,1);
    if(k===i){
      a.pause();a.removeAttribute('src');a.load();i=-1;
      $('title').textContent='Nada sonando';$('state').textContent='Kiro Music';
      var c=$('cov');c.style.background='';c.textContent='K';
      $('cur').textContent='0:00';$('dur').textContent='0:00';seek.value=0;fill(seek);
    }else if(k<i){i--}
    updateAll();
  }
  $('files').onchange=function(e){
    var first=-1;
    Array.prototype.forEach.call(e.target.files,function(f){var k=add(f);if(first<0)first=k});
    if(first>=0){if(i<0)load(first,false);else updateAll()}
    e.target.value='';
  };
  Array.prototype.forEach.call(document.querySelectorAll('.nav'),function(b){
    b.onclick=function(){
      Array.prototype.forEach.call(document.querySelectorAll('.nav'),function(x){x.classList.toggle('on',x===b)});
      Array.prototype.forEach.call(document.querySelectorAll('.view'),function(v){v.hidden=v.id!==b.dataset.v});
    };
  });
  a.addEventListener('play',function(){
    var t=tracks[i];if(!t||!t.mid)return;
    var r=recGet().filter(function(x){return x!==t.mid});r.unshift(t.mid);
    try{localStorage.setItem('kiro-rec',JSON.stringify(r.slice(0,8)))}catch(e){}
    renderRec();
  });
  var hr=new Date().getHours();$('hi').textContent=hr>=5&&hr<12?'Buenos días':hr>=12&&hr<19?'Buenas tardes':'Buenas noches';
  $('all').onclick=function(){if(!tracks.length)return;shuffle=true;$('shuf').setAttribute('aria-pressed',true);load(Math.floor(Math.random()*tracks.length),true)};
  $('tclose').onclick=function(){$('trash').hidden=true};
  var library=[];
  function removed(){var h=metaGet().hid||{};return library.filter(function(s){return h[s.id]})}
  function renderTrash(){
    var ul=$('tlist'),l=removed();ul.innerHTML=l.length?'':'<li>No hay canciones quitadas.</li>';
    l.forEach(function(s){
      var li=document.createElement('li');li.innerHTML='<span></span><button class="pill" type="button">Devolver</button>';
      li.firstChild.textContent=s.title||clean(s.displayName||'Canción');
      li.lastChild.onclick=function(){var m=metaGet();delete m.hid[s.id];metaPut(m);startNative();renderTrash()};
      ul.appendChild(li);
    });
  }
  $('play').onclick=function(){if(i<0)return;if(a.paused)a.play().catch(function(){});else a.pause()};
  $('prev').onclick=function(){if(a.currentTime>3)a.currentTime=0;else step(-1)};
  $('next').onclick=function(){step(1)};
  $('like').onclick=function(){var t=tracks[i];if(!t)return;t.fav=!t.fav;persist(t);updateAll()};
  $('shuf').onclick=function(){shuffle=!shuffle;this.setAttribute('aria-pressed',shuffle)};
  $('rep').onclick=function(){repeat=!repeat;this.setAttribute('aria-pressed',repeat)};
  var vol=$('vol');vol.oninput=function(){a.volume=this.value;fill(this)};a.volume=.8;fill(vol);
  var seek=$('seek');seek.oninput=function(){if(a.duration)a.currentTime=a.duration*seek.value/100;fill(seek)};
  a.onplay=function(){$('pi').innerHTML=PAUSE;$('play').setAttribute('aria-label','Pausar');$('state').textContent='Sonando';render()};
  a.onpause=function(){$('pi').innerHTML=PLAY;$('play').setAttribute('aria-label','Reproducir');if(i>=0)$('state').textContent='En pausa';render()};
  a.ontimeupdate=function(){$('cur').textContent=fmt(a.currentTime);syncLyrics();if(a.duration){seek.value=a.currentTime/a.duration*100;fill(seek)}};
  a.onloadedmetadata=function(){$('dur').textContent=fmt(a.duration);var t=tracks[i];if(t&&!t.dur&&isFinite(a.duration)){t.dur=a.duration;render()}};
  function finish(){if(repeat)load(i,true);else if(i<tracks.length-1||shuffle)step(1);else a.pause()}
  a.onended=finish;
  var errN=0,lastT=-1,still=0;
  a.onplaying=function(){errN=0};
  a.onerror=function(){
    if(i<0||!a.getAttribute('src'))return;
    $('state').textContent='No se pudo reproducir (código '+(a.error?a.error.code:0)+')';
    if(++errN<tracks.length&&tracks.length>1)setTimeout(function(){step(1)},1500);
  };
  /* Vigilante: si la canción se queda pegada en los últimos segundos, pasa a la siguiente */
  setInterval(function(){
    if(i<0||a.paused||!a.duration){still=0;return}
    if(a.currentTime===lastT){still++}else{still=0;lastT=a.currentTime}
    if(still>=3&&a.duration-a.currentTime<6){still=0;finish()}
  },1000);

  /* ---- Panel derecho y letras ---- */
  var lyLines=[],lyTimed=false,lyActive=-1,lyFor='init';
  var appEl=document.querySelector('.app');
  function parseLy(txt){
    var out=[],timed=false;
    (txt||'').split(/\r?\n/).forEach(function(l){
      var re=/\[(\d+):(\d+(?:\.\d+)?)\]/g,m,ts=[],last=0;
      while((m=re.exec(l))){ts.push(parseInt(m[1],10)*60+parseFloat(m[2]));last=re.lastIndex}
      if(ts.length){timed=true;var tx=l.slice(last).trim();ts.forEach(function(t){out.push({t:t,x:tx})})}
      else out.push({t:null,x:l.trim()});
    });
    if(timed)out=out.filter(function(o){return o.t!==null}).sort(function(x,y){return x.t-y.t});
    return {lines:out,timed:timed};
  }
  function closeEdit(){$('lyedbox').hidden=true;$('lyrics').hidden=false}
  function renderLyrics(){
    var box=$('lyrics'),t=tracks[i];box.innerHTML='';lyActive=-1;lyLines=[];lyTimed=false;
    $('lyedit').disabled=!t;$('lysearch').disabled=!t||!!t.lyBusy;
    if(!t){box.innerHTML='<p class="lymsg">Reproduce una canción para ver su letra aquí.</p>';return}
    if(!t.lyrics){
      var msg=t.lyBusy?'Buscando la letra…':t.lyMsg==='nada'?'No encontré la letra de esta canción. Prueba renombrando el archivo como "Artista - Canción" y toca Buscar, o pégala con Editar.':t.lyMsg==='error'?'No pude conectar con el servicio de letras. Revisa tu internet y toca Buscar.':'Esta canción todavía no tiene letra. Toca Buscar o pégala con Editar.';
      box.innerHTML='<p class="lymsg"></p>';box.firstChild.textContent=msg;return}
    var r=parseLy(t.lyrics);if(r.timed){while(r.lines.length&&!r.lines[r.lines.length-1].x)r.lines.pop()}lyLines=r.lines;lyTimed=r.timed;
    r.lines.forEach(function(o){var d=document.createElement('div');d.className='ln'+(r.timed?'':' plain');d.textContent=o.x||(r.timed?'♪':'\u00a0');box.appendChild(d)});
  }
  function syncLyrics(){
    if(!lyTimed||!lyLines.length)return;
    var c=a.currentTime+0.2,k=-1;
    for(var n=0;n<lyLines.length;n++){if(lyLines[n].t<=c)k=n;else break}
    if(k===lyActive)return;
    var box=$('lyrics'),kids=box.children;
    if(lyActive>=0&&kids[lyActive])kids[lyActive].classList.remove('on');
    lyActive=k;
    if(k>=0&&kids[k]){kids[k].classList.add('on');box.scrollTo({top:kids[k].offsetTop-box.clientHeight/2+kids[k].offsetHeight/2,behavior:'smooth'})}
  }
  function updatePanel(){
    var t=tracks[i]||null,pc=$('pcov');
    if(t){pc.className='pc';cover(pc,t);$('ptitle').textContent=t.name}
    else{pc.className='pc empty';pc.style.background='';pc.textContent='';$('ptitle').textContent='Nada sonando'}
    $('psub').textContent=t&&t.artist?t.artist:'Kiro Music';
    if(lyFor!==t){lyFor=t;closeEdit();renderLyrics();if(t&&t.ready&&!t.lyrics&&!t.lyTried)fetchLyrics(t)}
  }
  function norm(s){return (s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()}
  function pickLy(arr,t){
    var qt=norm(t.name),qa=norm(t.artist),best=null,bs=-1e9;
    (arr||[]).forEach(function(r){
      if(r.instrumental||!(r.syncedLyrics||r.plainLyrics))return;
      var nm=norm(r.trackName),ar=norm(r.artistName),dd=t.dur?Math.abs((r.duration||0)-t.dur):null;
      var titleOk=nm.length>1&&(nm===qt||(nm.length>3&&qt.indexOf(nm)>=0)||(qt.length>3&&nm.indexOf(qt)>=0));
      var ok;
      if(qa){var artistOk=ar.length>1&&(ar.indexOf(qa)>=0||qa.indexOf(ar)>=0);ok=titleOk&&artistOk&&(dd===null||dd<=6)}
      else ok=titleOk&&(dd===null||dd<=3);
      if(!ok)return;
      var sc=(r.syncedLyrics?2:0)-(dd||0)*0.05;
      if(sc>bs){bs=sc;best=r}
    });
    return best;
  }
  function lrcGet(url,ctl){return fetch(url,ctl?{signal:ctl.signal}:{}).then(function(r){if(!r.ok)throw new Error('http');return r.json()})}
  function fetchLyrics(t){
    if(t.lyBusy)return;
    t.lyBusy=true;t.lyMsg='';if(tracks[i]===t)renderLyrics();
    var ctl=window.AbortController?new AbortController():null,timer=setTimeout(function(){if(ctl)ctl.abort()},9000);
    var base='https://lrclib.net/api/search?',enc=encodeURIComponent;
    var first=t.artist?base+'track_name='+enc(t.name)+'&artist_name='+enc(t.artist):base+'q='+enc(t.name);
    lrcGet(first,ctl)
      .then(function(arr){
        var b=pickLy(arr,t);
        if(b||!t.artist)return b;
        return lrcGet(base+'q='+enc(t.artist+' '+t.name),ctl).then(function(a2){return pickLy(a2,t)});
      })
      .then(function(b){
        if(b){t.lyrics=b.syncedLyrics||b.plainLyrics;t.lyMsg='';persist(t)}else t.lyMsg='nada';
      })
      .catch(function(){t.lyMsg='error'})
      .then(function(){
        clearTimeout(timer);t.lyBusy=false;t.lyTried=true;
        if(tracks[i]===t){renderLyrics();syncLyrics()}
      });
  }
  $('lysearch').onclick=function(){var t=tracks[i];if(t)fetchLyrics(t)};
  $('lyedit').onclick=function(){var t=tracks[i];if(!t)return;$('lytext').value=t.lyrics||'';$('lyrics').hidden=true;$('lyedbox').hidden=false;$('lytext').focus()};
  $('lycancel').onclick=closeEdit;
  $('lysave').onclick=function(){var t=tracks[i];if(!t)return;t.lyrics=$('lytext').value;persist(t);closeEdit();renderLyrics();syncLyrics()};
  function setPanel(show){
    appEl.classList.toggle('nopanel',!show);
    Array.prototype.forEach.call(document.querySelectorAll('.tgl'),function(b){b.setAttribute('aria-pressed',show)});
  }
  Array.prototype.forEach.call(document.querySelectorAll('.tgl'),function(b){b.onclick=function(){setPanel(appEl.classList.contains('nopanel'))}});
  setPanel(window.innerWidth>=1100);

  /* ---- Modo app de Android (Capacitor) ---- */
  var KL=null,MS=null;
  var EMPTY_NATIVE='<li class="row empty" style="display:block">No encontré canciones en tu celular. Cuando agregues música nueva, toca "Actualizar música".</li>';
  function metaGet(){try{return JSON.parse(localStorage.getItem('kiro-native')||'{}')}catch(e){return {}}}
  function metaPut(m){try{localStorage.setItem('kiro-native',JSON.stringify(m))}catch(e){}}
  function metaSave(t){
    if(!t.mid)return;
    var m=metaGet();m.fav=m.fav||{};m.lyr=m.lyr||{};
    if(t.fav)m.fav[t.mid]=1;else delete m.fav[t.mid];
    if(t.lyrics)m.lyr[t.mid]=t.lyrics;else delete m.lyr[t.mid];
    metaPut(m);
  }
  function hideNative(t){if(!t.mid)return;var m=metaGet();m.hid=m.hid||{};m.hid[t.mid]=1;metaPut(m)}
  function paintArt(t){
    var el=document.querySelector('li[data-mid="'+t.mid+'"] .cov');if(el)cover(el,t);
    renderRec();
    if(tracks[i]===t){cover($('cov'),t);cover($('pcov'),t);msMeta()}
  }
  function loadArt(){
    var q=tracks.filter(function(t){return t.native&&!t.coverUrl&&!t.artTried});
    (function next(){
      var t=q.shift();if(!t)return;t.artTried=true;
      KL.getArt({id:t.mid}).then(function(r){
        if(r&&r.data){t.coverUrl='data:image/jpeg;base64,'+r.data;paintArt(t)}
      }).catch(function(){}).then(function(){setTimeout(next,15)});
    })();
  }
  var listening=false,toastT=null;
  function hidCount(){return removed().length}
  function updHid(){
    if(!NATIVE)return;
    var b=$('unhide');
    if(!b){
      var h=document.querySelector('#home .hero');if(!h)return;
      b=document.createElement('button');b.id='unhide';b.type='button';b.className='pill';
      b.onclick=function(){renderTrash();$('trash').hidden=false};
      h.appendChild(b);
    }
    var n=hidCount();b.style.display=n?'inline-block':'none';
    b.textContent='Mostrar '+n+(n===1?' canción quitada':' canciones quitadas');
  }
  function showUndo(mid){
    var el=$('toast');
    if(!el){el=document.createElement('div');el.id='toast';el.className='toast';document.body.appendChild(el)}
    el.innerHTML='<span>Canción quitada</span><button type="button">Deshacer</button>';
    el.style.display='flex';
    el.querySelector('button').onclick=function(){
      var m=metaGet();if(m.hid)delete m.hid[mid];metaPut(m);el.style.display='none';startNative();
    };
    clearTimeout(toastT);toastT=setTimeout(function(){el.style.display='none'},7000);
  }
  function openExternal(u){
    if(!u)return;
    var seg=u;try{seg=decodeURIComponent(u.split('?')[0])}catch(e){}
    seg=seg.split('/').pop();
    if(u.indexOf('content://media/')===0){
      for(var k=0;k<tracks.length;k++){if(tracks[k].mid&&tracks[k].mid===seg){load(k,true);return}}
    }
    var t={name:clean(seg||'Audio'),file:seg,url:Capacitor.convertFileSrc(u),dur:0,fav:false,lyrics:'',artist:'',ready:true,meta:true,native:true,artTried:true};
    tracks.push(t);load(tracks.length-1,true);
  }
  function checkOpened(){
    try{KL.getOpenedUri().then(function(r){if(r&&r.uri)openExternal(r.uri)}).catch(function(){})}catch(e){}
  }
  function startNative(){
    KL=KL||Capacitor.Plugins.KiroLibrary;
    if(!listening){listening=true;try{KL.addListener('widget',function(d){if(d.action==='play'){$('play').click()}else{$(d.action).click()}});KL.addListener('openAudio',function(d){if(d&&d.uri)openExternal(d.uri)})}catch(e){}}
    $('state').textContent='Leyendo tu música…';
    KL.getSongs().then(function(r){
      var m=metaGet(),have={};library=r.songs||[];
      tracks.forEach(function(t){have[t.mid]=1});
      (r.songs||[]).forEach(function(s){
        if(have[s.id]||(m.hid&&m.hid[s.id]))return;
        tracks.push({mid:s.id,name:s.title||clean(s.displayName||'Canción'),
          artist:(s.artist&&s.artist!=='<unknown>')?s.artist:'',file:s.displayName,
          url:Capacitor.convertFileSrc(s.uri),dur:(s.duration||0)/1000,
          fav:!!(m.fav&&m.fav[s.id]),lyrics:(m.lyr&&m.lyr[s.id])||'',ready:true,meta:true,native:true});
      });
      var cur=tracks[i]||null;
      tracks.sort(function(x,y){return x.name.localeCompare(y.name,'es',{sensitivity:'base'})});
      i=cur?tracks.indexOf(cur):-1;
      if(i<0&&tracks.length)load(0,false);else updateAll();
      if(a.paused)$('state').textContent='Kiro Music';
      loadArt();checkOpened();
      try{KL.askNotifications().catch(function(){})}catch(e){}
    }).catch(function(e){
      var ul=$('list'),msg=String((e&&e.message)||e||'');checkOpened();
      if(tracks.length)return;
      if(msg.indexOf('permiso')>=0){
        ul.innerHTML='<li class="row empty" style="display:block">Necesito permiso para leer tu música. <button class="pill" id="askperm" type="button">Dar permiso</button></li>';
        $('askperm').onclick=startNative;
      }else{
        ul.innerHTML='<li class="row empty" style="display:block"></li>';ul.firstChild.textContent='No pude leer tu música: '+msg;
      }
      $('state').textContent='Kiro Music';
    });
  }
  function wid(){
    var t=tracks[i];if(!NATIVE||!KL||!t)return;
    var c=t.coverUrl&&t.coverUrl.indexOf('data:')===0?t.coverUrl.split(',')[1]:'';
    try{KL.setWidget({title:t.name,artist:t.artist||'Kiro Music',playing:!a.paused,art:c}).catch(function(){})}catch(e){}
  }
  ['play','pause','loadedmetadata'].forEach(function(n){a.addEventListener(n,wid)});
  function msMeta(){wid();
    if(!MS)return;var t=tracks[i];if(!t)return;
    MS.setMetadata({title:t.name,artist:t.artist||'Kiro Music',album:'Kiro Music',
      artwork:t.coverUrl?[{src:t.coverUrl,sizes:'256x256',type:'image/jpeg'}]:[]}).catch(function(){});
  }
  function msState(s){if(MS)MS.setPlaybackState({playbackState:s}).catch(function(){})}
  function msPos(){
    if(MS&&a.duration&&isFinite(a.duration))
      MS.setPositionState({duration:a.duration,position:a.currentTime,playbackRate:1}).catch(function(){});
  }
  if(NATIVE){
    var lb=document.querySelector('.addbtn');
    lb.innerHTML='<svg class="ics" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/></svg>Actualizar música';
    lb.setAttribute('role','button');lb.tabIndex=0;
    lb.onclick=function(e){e.preventDefault();startNative()};
    lb.onkeydown=function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();startNative()}};
    MS=Capacitor.Plugins.MediaSession||null;
    a.addEventListener('loadedmetadata',function(){msMeta();msPos()});
    a.addEventListener('play',function(){msState('playing');msPos();setTimeout(msHandlers,500)});
    a.addEventListener('pause',function(){msState('paused');msPos()});
    a.addEventListener('seeked',msPos);
    function msHandlers(){[['play',function(){var p=a.play();if(p&&p.catch)p.catch(function(){var t=a.currentTime;a.load();a.currentTime=t;a.play().catch(function(){})})}],['pause',function(){a.pause()}],
     ['previoustrack',function(){$('prev').click()}],['nexttrack',function(){$('next').click()}],
     ['seekto',function(d){if(d&&d.seekTime!=null)a.currentTime=d.seekTime}]
    ].forEach(function(p){if(MS)try{MS.setActionHandler({action:p[0]},p[1])}catch(e){}});}
    msHandlers();
  }

  /* ---- Al abrir: recuperar lo guardado ---- */
  updateAll();
  if(NATIVE)startNative();
  openDB(function(){
    dbAll(function(rs){
      rs.sort(function(x,y){return x.id-y.id});
      rs.forEach(function(r){
        var t={id:r.id,name:r.name,file:r.file,blob:r.blob,url:URL.createObjectURL(r.blob),dur:r.dur||0,fav:!!r.fav,lyrics:r.lyrics||'',artist:r.artist||'',cover:r.cover||null,meta:!!r.meta,ready:!!r.meta};
        if(t.cover)t.coverUrl=URL.createObjectURL(t.cover);
        tracks.push(t);
        if(!t.meta){t.name=clean(t.file||t.name);t.lyrics='';readTags(t.blob).then(function(m){applyTags(t,m)}).catch(function(){}).then(function(){readyT(t)})}
      });
      if(tracks.length&&i<0)load(0,false);else updateAll();
    });
  });
})();

/* Reproductor grande y colores */
(function(){
  var $=function(id){return document.getElementById(id)},root=document.documentElement,bar=document.querySelector('.bar');
    $('down').onclick=function(){bar.classList.remove('full')};
  Array.prototype.forEach.call(bar.querySelectorAll('.tgl'),function(b){b.addEventListener('click',function(){bar.classList.remove('full')})});
  function rgb(h){return [1,3,5].map(function(n){return parseInt(h.substr(n,2),16)})}
  function light(h){var c=rgb(h);return c[0]*.299+c[1]*.587+c[2]*.114>140}
  function apply(bg,ac){
    var l=light(bg),ink=l?'#111111':'#ffffff';
    function mix(p){return 'color-mix(in srgb,'+bg+','+ink+' '+p+'%)'}
    var v={'--bg':bg,'--panel':bg,'--side':mix(5),'--hover':mix(12),'--track':mix(25),'--ink':ink,'--muted':mix(65),'--accent':ac,'--accent2':ac,'--onac':light(ac)?'#000000':'#ffffff'};
    for(var k in v)root.style.setProperty(k,v[k]);
    $('cbg').value=bg;$('cac').value=ac;
    try{localStorage.setItem('kiro-color',JSON.stringify([bg,ac]))}catch(e){}
  }
  var s=['#000000','#19c3ff'];try{s=JSON.parse(localStorage.getItem('kiro-color'))||s}catch(e){}
  apply(s[0],s[1]);
  $('reset').onclick=function(){apply('#000000','#19c3ff');$('colors').hidden=true};
  $('palette').onclick=function(){$('colors').hidden=!$('colors').hidden};
  $('cbg').oninput=function(){apply(this.value,$('cac').value)};
  $('cac').oninput=function(){apply($('cbg').value,this.value)};
  ['#000000','#ffffff','#ffd60a','#c1121f','#0a1f5c','#1b7f3b','#6a1b9a','#ff5fa2'].forEach(function(c){
    var b=document.createElement('button');b.type='button';b.style.background=c;b.setAttribute('aria-label','Fondo '+c);
    b.onclick=function(){var a=$('cac').value;if(c==='#ffffff'||c==='#ffd60a')a='#111111';else if(a==='#111111')a='#ffffff';apply(c,a)};
    $('sw').appendChild(b);
  });
})();
