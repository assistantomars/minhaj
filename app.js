(function(){
'use strict';
var cache={}, view=document.getElementById('view'), hdrTitle=document.getElementById('hdr-title');
var stack=[], curTab='quran';
var QFS = parseInt(localStorage.getItem('qfs')||'24',10);

var pending={};
function get(p){
  if(cache[p]) return Promise.resolve(cache[p]);
  if(pending[p]) return pending[p];
  var pr=new Promise(function(res,rej){
    var x=new XMLHttpRequest();
    x.open('GET',p,true);
    x.onload=function(){
      if(x.status===200||x.status===0){
        try{ var j=JSON.parse(x.responseText); cache[p]=j; res(j); }catch(e){ rej(e); }
      } else rej(new Error('HTTP '+x.status));
    };
    x.onerror=function(){ rej(new Error('load failed')); };
    x.send();
  });
  pending[p]=pr;
  pr.then(function(){ delete pending[p]; }, function(){ delete pending[p]; });
  return pr;
}
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
function hdr(t){ hdrTitle.textContent=t; applyTheme(t); }
/* ---------- hash history: the browser back button steps inside the app ---------- */
var vstack=[], histReady=false, restoring=false, inShow=false, pendingHash=null;
function setActiveTab(t){ Array.prototype.forEach.call(tabs,function(b){ b.classList.toggle('active', b.getAttribute('data-tab')===t); }); }
function histRecord(fn, hash){
  if(!histReady||restoring) return;
  var h=hash||pendingHash||('#/'+curTab+'/'+vstack.length); pendingHash=null;
  vstack.push({tab:curTab, fn:fn, hash:h});
  try{ history.pushState({i:vstack.length-1}, '', h); }catch(e){}
}
function applyEntry(e){
  restoring=true; curTab=e.tab; setActiveTab(e.tab); stack=[e.fn];
  try{ e.fn(); }catch(err){}
  window.scrollTo(0,0); restoring=false;
}
function routeHash(h){
  try{
    if(!h||h==='#'||h==='#/'){ setTab('quran'); return true; }
    if(h.indexOf('#/')===0){
      var hp=h.slice(2).split('/');
      if(hp[0]==='surah'&&hp[1]){ surahView(parseInt(hp[1],10),parseInt(hp[2],10)||null); return true; }
      if(hp[0]==='book'&&hp[1]){ bookView(hp[1]); return true; }
      if(hp[0]==='adhkar'&&hp[1]){ adhkarCat(parseInt(hp[1],10)); return true; }
      if(hp[0]==='mem'&&hp[1]){ memView(parseInt(hp[1],10)); return true; }
      if(['quran','adhkar','hadith','more'].indexOf(hp[0])>=0){ setTab(hp[0]); return true; }
    }
  }catch(e){}
  return false;
}
window.addEventListener('popstate', function(ev){
  var i=(ev.state&&typeof ev.state.i==='number')?ev.state.i:null;
  if(i!==null&&vstack[i]){ vstack.length=i+1; applyEntry(vstack[i]); return; }
  var h=location.hash||'';
  for(var k=vstack.length-1;k>=0;k--){ if(vstack[k].hash===h){ vstack.length=k+1; applyEntry(vstack[k]); return; } }
  if(routeHash(h)) return;
  if(vstack.length>1){ vstack.pop(); applyEntry(vstack[vstack.length-1]); }
});
function show(fn){
  stack.push(fn);
  inShow=true;
  try{ fn(); }catch(err){ inShow=false; throw err; }
  inShow=false;
  window.scrollTo(0,0);
  histRecord(fn);
}
function backView(){
  if(vstack.length>1){ history.back(); return true; }
  if(stack.length>1){ stack.pop(); stack[stack.length-1](); window.scrollTo(0,0); return true; }
  return false;
}
window.appBack=backView;
function backBtn(label){
  return '<button class="back" onclick="appBack()">‹ '+(label||'رجوع')+'</button>';
}
function norm(s){
  return String(s||'').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g,'')
    .replace(/[\u0622\u0623\u0625\u0671]/g,'\u0627').replace(/\u0649/g,'\u064A').replace(/\u0629/g,'\u0647')
    .toLowerCase();
}
function copyText(t){
  try{
    if(window.AndroidBridge && window.AndroidBridge.copy){ window.AndroidBridge.copy(t); toast('تم النسخ'); return; }
  }catch(e){}
  var ta=document.createElement('textarea'); ta.value=t; ta.style.position='fixed'; ta.style.opacity='0';
  document.body.appendChild(ta); ta.select();
  try{ document.execCommand('copy'); toast('تم النسخ'); }catch(e){}
  document.body.removeChild(ta);
}
function toast(msg){
  var d=document.createElement('div');
  d.textContent=msg;
  d.style.cssText='position:fixed;bottom:78px;left:50%;transform:translateX(-50%);background:#1a5546;color:#f3ede1;padding:9px 16px;border-radius:20px;font-size:13px;z-index:99;border:1px solid #2c6b4a';
  document.body.appendChild(d);
  setTimeout(function(){ d.style.transition='opacity .4s'; d.style.opacity='0'; setTimeout(function(){d.remove();},450); },1100);
}
function applyFont(){ document.documentElement.style.setProperty('--qfs', QFS+'px'); }

/* ---------- TAFSIR SHEET ---------- */
function openSheet(title, body, raw, extra){
  var s=document.getElementById('sheet');
  document.getElementById('sheet-body').innerHTML='<h3>'+esc(title)+'</h3><p>'+esc(body)+'</p>'+
    (raw?'<div class="src">'+esc(raw)+'</div>':'')+
    '<div class="acts"><button class="btn" id="cp">نسخ</button>'+(extra||[]).map(function(e,i){ return ' <button class="btn" id="ex'+i+'">'+e.label+'</button>'; }).join('')+'</div>';
  (extra||[]).forEach(function(e,i){ document.getElementById('ex'+i).onclick=e.fn; });
  s.classList.remove('hidden');
  document.getElementById('cp').onclick=function(){ copyText(body); };
}
document.getElementById('sheet-close').onclick=function(){ document.getElementById('sheet').classList.add('hidden'); };
document.getElementById('sheet').onclick=function(e){ if(e.target.id==='sheet') this.classList.add('hidden'); };

/* ---------- QURAN ---------- */
function quranHome(){
  hdr('القرآن الكريم');
  var last=null;
  try{ last=JSON.parse(localStorage.getItem('lastread')||'null'); }catch(e){}
  view.innerHTML = '<div id="home-grid" class="home-shortcuts"></div><div class="search"><input id="q" placeholder="ابحث باسم السورة أو رقمها"></div>'+
    (last?'<div class="card row" id="cont"><div class="num">'+last.n+'</div><div class="t"><b>متابعة القراءة</b><small>'+esc(last.name)+' — الآية '+last.a+'</small></div><span class="chev">‹</span></div>':'')+
    ((window.__openGap||0)>86400000?'<div class="card" id="back24"><b>القرآن صاحب لا يملّ منك.. ارجع إليه</b><div class="src">مرّ أكثر من يوم من غير ما تفتح التطبيق. ابدأ بآية واحدة النهاردة.</div><div class="acts"><button class="btn" id="backgo">افتح رحلة الحفظ</button></div></div>':'')+
    '<div id="list" class="loading">جارٍ التحميل…</div>';
  setTimeout(paintHomeIcons,0);
  if(document.getElementById('backgo')) document.getElementById('backgo').onclick=function(){ show(journeyView); };
  if(last){ document.getElementById('cont').onclick=function(){ surahView(last.n, last.a); }; }
  get('data/quran-index.json').then(function(d){
    var list=document.getElementById('list');
    if(!list) return;
    function paint(filter){
      var f=norm(filter), out='';
      d.surahs.forEach(function(s){
        if(f && norm(s.name).indexOf(f)<0 && String(s.n)!==f) return;
        out+='<div class="card row" data-n="'+s.n+'"><div class="num">'+s.n+'</div>'+
          '<div class="t"><b>سورة '+esc(s.name)+'</b><small>'+s.type+' • '+(s.count||s.ayahs.length)+' آية</small></div><span class="chev">‹</span></div>';
      });
      list.className='';
      list.innerHTML = out || '<div class="empty">لا توجد سورة بهذا الاسم</div>';
      Array.prototype.forEach.call(list.querySelectorAll('[data-n]'),function(el){
        el.onclick=function(){ surahView(parseInt(el.getAttribute('data-n'),10)); };
      });
    }
    paint('');
    document.getElementById('q').oninput=function(){ paint(this.value); };
  }).catch(function(){ var el=document.getElementById('list'); if(el) el.textContent='تعذر تحميل البيانات'; });
}


function paintHomeIcons(){
 var grid=document.getElementById('home-grid');if(!grid)return;
 var base=[['القرآن',function(){document.getElementById('q').focus();document.getElementById('q').scrollIntoView();}],['الأذكار',function(){setTab('adhkar');}],['كتب الحديث',function(){setTab('hadith');}],null];
 /* null في base و splice تحت بيحفظوا مكان عنصرين اتشالوا (السيرة، المكتبة) عشان ترتيب الأيقونات والاقسام يفضل زي الأصل */
 var tl=TOOLS.map(function(x){return [x[0],x[2]];});tl.splice(18,0,null);
 var list=base.concat(tl);
 var paths=['M8 10h14v28H8z M26 10h14v28H26z','M24 7v34 M10 24h28 M14 14l20 20 M14 34l20-20','M9 8h30v32H9z M15 16h18 M15 24h18 M15 32h12','M8 40V18l16-12 16 12v22z M19 40V25h10v15','M24 7l5 11 12 2-9 9 2 12-10-6-10 6 2-12-9-9 12-2z','M24 6a18 18 0 1 0 0 36a18 18 0 1 0 0-36 M24 13v12l8 5','M24 5l12 32-12-7-12 7z','M24 8a16 16 0 1 0 0 32a16 16 0 1 0 0-32 M17 20h14 M17 28h14','M10 8h28v32L24 31 10 40z','M9 11h30v29H9z M9 19h30 M17 7v8 M31 7v8','M8 10h32v28H8z M14 17h20 M14 24h20 M14 31h12','M20 8a12 12 0 1 0 0 24a12 12 0 1 0 0-24 M29 29l12 12','M9 8h30v32H9z M9 18h30 M19 18v22 M29 18v22','M18 17a7 7 0 1 1 12 4l-6 5v4 M24 36v2','M9 8h30v32H9z M16 15h16 M16 25h3 M28 25h3 M16 33h3 M28 33h3','M24 6v8 M24 34v8 M6 24h8 M34 24h8 M11 11l6 6 M31 31l6 6 M11 37l6-6 M31 17l6-6 M24 16a8 8 0 1 0 0 16a8 8 0 1 0 0-16','M8 12q8-6 16 0q8-6 16 0v26q-8-6-16 0q-8-6-16 0z M24 12v26','M8 10h32v29H8z M15 18h18 M15 25h18','M24 5l4 12 13 1-10 8 3 13-10-7-10 7 3-13-10-8 13-1z','M14 35h20l-3-6V18a7 7 0 0 0-14 0v11z M20 39h8','M8 9h28v31H8z M13 15h18 M13 23h18 M13 31h12 M40 15v25','M10 16h28v24H10z M18 10h12 M24 5v10 M18 25h12','M24 41V20 M24 30Q7 31 8 13Q25 13 24 30 M24 24Q24 7 41 8Q41 25 24 24'];
 paths=paths.concat(['M8 38h32 M12 38V18h24v20 M18 18V9h12v9','M12 10h24v30H12z M18 18h12 M18 25h12 M18 32h6','M6 25l10 10 26-25']);
 paths[23]='M8 12q8-6 16 0q8-6 16 0v26q-8-6-16 0q-8-6-16 0z M24 12v26'; paths[24]='M10 16h28v24H10z M18 10h12 M24 5v10 M18 25h12'; paths[25]='M24 41V20 M24 30Q7 31 8 13Q25 13 24 30 M24 24Q24 7 41 8Q41 25 24 24';
 paths[1]='M24 8a3 3 0 1 0 .01 0 M15 15a3 3 0 1 0 .01 0 M10 25a3 3 0 1 0 .01 0 M16 35a3 3 0 1 0 .01 0 M28 38a3 3 0 1 0 .01 0 M38 29a3 3 0 1 0 .01 0 M35 17a3 3 0 1 0 .01 0';
 paths[7]='M24 6a18 18 0 1 0 .01 0 M15 20h18 M15 28h18 M24 13v22';
 paths[13]='M17 18a7 7 0 1 1 12 4l-5 4v3 M24 35v2';
 paths[14]='M10 7h28v34H10z M15 12h18v7H15z M16 25h3 M29 25h3 M16 33h3 M29 33h3';
 paths[21]='M10 28q7-8 14 0q7-8 14 0 M9 34q8 7 15 7q7 0 15-7 M24 27V10 M18 16l6-6 6 6';
 paths[22]='M8 39V10h8v29z M20 39V7h8v32z M32 39V13h8v26z';
 paths[26]='M24 5l4 12 13 1-10 8 3 13-10-7-10 7 3-13-10-8 13-1z';
 paths[8]='M8 10h32v28H8z M14 17h20 M14 24h20 M14 31h12'; paths[9]='M10 8h28v32L24 31 10 40z'; paths[10]='M20 8a12 12 0 1 0 .01 0 M29 29l12 12'; paths[11]='M9 11h30v29H9z M9 19h30 M17 7v8 M31 7v8'; paths[12]='M17 18a7 7 0 1 1 12 4l-5 4v3 M24 35v2'; paths[13]=paths[14]; paths[14]=paths[15]; paths[15]='M8 12q8-6 16 0q8-6 16 0v26q-8-6-16 0q-8-6-16 0z M24 12v26'; var sections=[['القرآن والحديث',[0,26,2,20,8,9,11]],['صلاتك ويومك',[5,6,19,12,13,14]],['الذكر والعمل الصالح',[24,25,23,1,4,7,16,17,18,21]],['تعلّم واقرأ',[3,22,10,15]]];
 var out='<div class="home-welcome"><span>منهاج النبوة</span><h1>خيرٌ يرافق يومك</h1><p>اقرأ، وتعلّم، واذكر الله</p><div class="welcome-ornament" aria-hidden="true">✦</div></div>';
 sections.forEach(function(g){out+='<section class="home-group"><h2>'+g[0]+'</h2><div class="feature-grid">';g[1].forEach(function(i){var x=list[i];if(!x)return;out+='<button class="home-shortcut '+['bank-icon','etiquette-icon','birr-icon'][i%3]+'" data-home="'+i+'"><span class="icon-well"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="'+paths[i]+'"/></svg></span><b>'+esc(x[0])+'</b></button>';});out+='</div></section>';});grid.innerHTML=out;
 Array.prototype.forEach.call(grid.querySelectorAll('[data-home]'),function(b){b.onclick=function(){var f=list[parseInt(b.getAttribute('data-home'),10)][1]; if(f===list[0][1]){ f(); } else { show(f); } };});
}

function surahData(n){
  var one=get('data/surahs/'+n+'.json').catch(function(){ return get('data/quran.json').then(function(d){ return d.surahs[n-1]; }); });
  var two=get('data/tafsir/'+n+'.json').catch(function(){ return get('data/tafsir.json').then(function(d){ return d[String(n)]||[]; }); });
  return Promise.all([one,two]);
}
function surahView(n, jumpAyah){
  if(!inShow) histRecord(function(){ surahView(n,jumpAyah); }, '#/surah/'+n+(jumpAyah?'/'+jumpAyah:''));
  var S=null, T=null;
  hdr('سورة');
  view.innerHTML='<div class="loading">جارٍ التحميل…</div>';
  surahData(n).then(function(r){
    S=r[0]; T=r[1]||[];
    hdr('سورة '+S.name);
    var html=backBtn('القرآن')+'<div class="surah-head"><b>سورة '+esc(S.name)+'</b><small>'+S.type+' • '+S.ayahs.length+' آية • ترتيبها '+S.n+'</small></div>';
    if(S.bism) html+='<div class="bism">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>';
    html+='<div id="ayat">';
    S.ayahs.forEach(function(t,i){
      html+='<div class="ayah" data-a="'+(i+1)+'"><span class="txt">'+esc(t)+'</span> <span class="n">'+(i+1)+'</span></div>';
    });
    html+='</div>';
    html=html.replace('<div id="ayat">','<div id="audpanel"></div><div id="shpanel"></div><div class="acts" style="margin:6px 0"><button class="btn" id="memgo">وضع الحفظ والتسميع</button></div><div id="ayat">');
    view.innerHTML=html;
    applyFont();
    audioPanel(S.n, document.getElementById('audpanel'));
    sharawiPanel(S.n, document.getElementById('shpanel'));
    document.getElementById('memgo').onclick=function(){ show(function(){ memView(S.n); }); };
    Array.prototype.forEach.call(view.querySelectorAll('.ayah'),function(el){
      el.onclick=function(){
        var a=parseInt(el.getAttribute('data-a'),10);
        localStorage.setItem('lastread',JSON.stringify({n:S.n,name:S.name,a:a}));
        var body=T[a-1]||'لا يوجد تفسير متاح لهذه الآية.';
        openSheet('التفسير الميسر — '+S.name+' : '+a, body, 'المصدر: التفسير الميسر (مجمع الملك فهد)',[
          {label:'إشارة مرجعية',fn:function(){ addBookmark(S.n,S.name,a); }},
          {label:'مشاركة كصورة',fn:function(){ shareImage(S.ayahs[a-1],'سورة '+S.name+' — الآية '+ar(a)); }}
        ]);
      };
    });
    if(jumpAyah){
      var t=view.querySelector('[data-a="'+jumpAyah+'"]');
      if(t) setTimeout(function(){ t.scrollIntoView({block:'center'}); },80);
    }
  }).catch(function(){ view.innerHTML='<div class="empty">تعذر تحميل السورة</div>'; });
}

/* ---------- ADHKAR ---------- */
function adhkarHome(){
  hdr('الأذكار');
  view.innerHTML='<div class="loading">جارٍ التحميل…</div>';
  get('data/adhkar.json').then(function(d){
    var out='<div class="tiny" style="margin:0 4px 10px">حصن المسلم — '+d.cats.length+' باباً</div>';
    d.cats.forEach(function(c,i){
      out+='<div class="card row" data-i="'+i+'"><div class="num">'+(i+1)+'</div><div class="t"><b>'+esc(c.title)+'</b>'+
        '<small>'+c.items.length+' ذكر</small></div><span class="chev">‹</span></div>';
    });
    view.innerHTML=out;
    Array.prototype.forEach.call(view.querySelectorAll('[data-i]'),function(el){
      el.onclick=function(){ adhkarCat(parseInt(el.getAttribute('data-i'),10)); };
    });
  }).catch(function(){ view.innerHTML='<div class="empty">تعذر تحميل الأذكار</div>'; });
}
function adhkarCat(i){
  if(!inShow) histRecord(function(){ adhkarCat(i); }, '#/adhkar/'+i);
  hdr('الأذكار');
  get('data/adhkar.json').then(function(d){
    var c=d.cats[i];
    hdr(c.title);
    var out=backBtn('الأذكار')+'<h2 class="sec">'+esc(c.title)+'</h2>';
    c.items.forEach(function(t,k){
      out+='<div class="card"><div class="hadith"><div class="txt">'+esc(t)+'</div></div>'+
        (c.src&&c.src.length===c.items.length&&c.src[k]?'<div class="src">'+esc(c.src[k])+'</div>':'')+
        '<div class="acts"><button class="btn" data-copy="'+k+'">نسخ</button></div></div>';
    });
    if(c.src&&c.src.length!==c.items.length){
      out+='<div class="card"><b>مصادر الباب وتعليقاته</b><div class="src">المصدر يجمع المراجع والتعليقات في قائمة واحدة؛ لا تُنسب حسب ترتيبها إلى كل ذكر.</div>';
      c.src.forEach(function(s){ out+='<div class="src">'+esc(s)+'</div>'; });
      out+='</div>';
    }
    view.innerHTML=out;
    Array.prototype.forEach.call(view.querySelectorAll('[data-copy]'),function(b){
      b.onclick=function(){ copyText(c.items[parseInt(b.getAttribute('data-copy'),10)]); };
    });
  });
}

/* ---------- HADITH ---------- */
function hadithHome(){
  hdr('الحديث النبوي');
  view.innerHTML='<div class="search"><input id="gq" placeholder="ابحث في كل الكتب..."></div>'+
    '<div id="gout"></div><div id="books" class="loading">جارٍ التحميل…</div>';
  get('data/hadith/index.json').then(function(d){
    var out='';
    d.books.forEach(function(b){
      out+='<div class="card row" data-k="'+b.key+'"><div class="num">۞</div><div class="t"><b>'+esc(b.name)+'</b>'+
        '<small>'+b.count.toLocaleString('ar-EG')+' حديث</small></div><span class="chev">‹</span></div>';
    });
    var el=document.getElementById('books'); el.className=''; el.innerHTML=out;
    Array.prototype.forEach.call(el.querySelectorAll('[data-k]'),function(x){
      x.onclick=function(){ bookView(x.getAttribute('data-k')); };
    });
  });
  document.getElementById('gq').addEventListener('keydown',function(e){
    if(e.key==='Enter'){ var q=this.value.trim(); if(q.length>2) globalSearch(q); }
  });
}

function bookView(key){
  if(!inShow) histRecord(function(){ bookView(key); }, '#/book/'+key);
  hdr('الحديث');
  view.innerHTML='<div class="loading">جارٍ التحميل…</div>';
  get('data/hadith/'+key+'.json').then(function(b){
    hdr(b.name);
    var shown=40, filter='', q='';
    var secs=Object.keys(b.sections||{}).map(function(k){ return {k:k,name:b.sections[k]}; })
      .sort(function(x,y){ return parseInt(x.k,10)-parseInt(y.k,10); });
    var opts='<option value="">كل الأبواب ('+secs.length+')</option>';
    secs.forEach(function(s){ opts+='<option value="'+esc(s.k)+'">'+esc(s.name)+'</option>'; });
    view.innerHTML=backBtn('الكتب')+'<h2 class="sec">'+esc(b.name)+'</h2>'+
      '<div class="search"><input id="bq" placeholder="ابحث في '+esc(b.name)+'"></div>'+
      '<select id="secsel" class="sel">'+opts+'</select><div id="hlist"></div>';
    function card(x){
      var g=(x.g||[]), gs='';
      if(!g.length){
        if(key==='bukhari') gs='<span class="chip ok">صحيح — البخاري</span>';
        else if(key==='muslim') gs='<span class="chip ok">صحيح — مسلم</span>';
        else gs='<span class="chip">الدرجة غير متوفرة في مصدر البيانات</span>';
      }
      else g.forEach(function(pair){
        var cls='warn', v=(pair[1]||'');
        if(/sahih|صحيح/i.test(v)) cls='ok';
        if(/da.?if|ضعيف|munkar|منكر|fabricat|موضوع/i.test(v)) cls='bad';
        gs+='<span class="chip '+cls+'">'+esc(pair[0])+': '+esc(v)+'</span>';
      });
      var sec=b.sections[String(x.b)]||'';
      return '<div class="card hadith"><div class="meta"><span>#'+esc(x.n)+'</span>'+(sec?'<span>'+esc(sec)+'</span>':'')+'</div>'+
        '<div class="txt">'+esc(x.t)+'</div><div>'+gs+'</div>'+
        '<div class="acts"><button class="btn" data-num="'+esc(x.n)+'">نسخ</button> <button class="btn" data-img="'+esc(x.n)+'">مشاركة كصورة</button></div></div>';
    }
    function paint(){
      var list=document.getElementById('hlist');
      var f=filter, nq=norm(q), out='', total=0;
      for(var i=0;i<b.hadiths.length;i++){
        var x=b.hadiths[i];
        if(f && String(x.b)!==String(f)) continue;
        if(nq && norm(x.t).indexOf(nq)<0) continue;
        total++;
        if(total<=shown) out+=card(x);
      }
      list.innerHTML = total===0 ? '<div class="empty">لا نتائج</div>' : out+
        (total>shown?'<div class="acts"><button class="btn" id="more">عرض المزيد ('+(total-shown)+')</button></div>':'<div class="empty">'+total+' حديث</div>');
      var m=document.getElementById('more');
      if(m) m.onclick=function(){ shown+=60; paint(); };
      Array.prototype.forEach.call(list.querySelectorAll('[data-img]'),function(bt){
        bt.onclick=function(){
          var num=bt.getAttribute('data-img');
          for(var i=0;i<b.hadiths.length;i++){ if(String(b.hadiths[i].n)===num){ var tx=b.hadiths[i].t.replace(/[\u200f\u200e]/g,''); shareImage(tx,b.name+' — حديث '+ar(num)); return; } }
        };
      });
      Array.prototype.forEach.call(list.querySelectorAll('[data-num]'),function(bt){
        bt.onclick=function(){
          var num=bt.getAttribute('data-num');
          for(var i=0;i<b.hadiths.length;i++){ if(String(b.hadiths[i].n)===num){ copyText(b.hadiths[i].t); return; } }
        };
      });
    }
    paint();
    document.getElementById('secsel').onchange=function(){ filter=this.value; shown=40; paint(); window.scrollTo(0,0); };
    document.getElementById('bq').oninput=function(){ q=this.value; shown=40; paint(); };
  }).catch(function(){ view.innerHTML='<div class="empty">تعذر تحميل الكتاب</div>'; });
}

function globalSearch(q){
  hdr('بحث في الحديث');
  var out=document.getElementById('gout');
  out.innerHTML='<div class="loading">جارٍ البحث في كل الكتب…</div>';
  get('data/hadith/index.json').then(function(d){
    return Promise.all(d.books.map(function(b){ return get('data/hadith/'+b.key+'.json').then(function(x){ x._name=b.name; return x; }); }));
  }).then(function(books){
    var nq=norm(q), hits=[];
    books.forEach(function(b){
      for(var i=0;i<b.hadiths.length && hits.length<300;i++){
        var x=b.hadiths[i];
        if(norm(x.t).indexOf(nq)>=0) hits.push({b:b.name,x:x});
      }
    });
    if(!hits.length){ out.innerHTML='<div class="empty">لا نتائج</div>'; return; }
    var html='<div class="tiny" style="margin:0 4px 8px">'+hits.length+(hits.length>=300?'+':'')+' نتيجة</div>';
    hits.forEach(function(hh){
      var x=hh.x, gs='';
      (x.g||[]).forEach(function(p){ gs+='<span class="chip">'+esc(p[0])+': '+esc(p[1])+'</span>'; });
      html+='<div class="card hadith"><div class="meta"><span>'+esc(hh.b)+'</span><span>#'+esc(x.n)+'</span></div>'+
        '<div class="txt">'+esc(x.t)+'</div><div>'+gs+'</div></div>';
    });
    out.innerHTML=html;
  }).catch(function(){ out.innerHTML='<div class="empty">تعذر البحث</div>'; });
}



/* ---------- AUDIO (reciters, direct streaming) ---------- */
function pad3(n){ return ('00'+n).slice(-3); }
var RECITERS=[
 {k:'lu',n:'محمد اللحيدان (مرتل، حفص)',b:'https://cdn.mp3quran.net/audio/muhammad-luhaidan/r1/'},
 {k:'yd',n:'ياسر الدوسري (مرتل، حفص)',b:'https://cdn.mp3quran.net/audio/yasser-dosari/r1/'}
];
function curReciter(){ var k=localStorage.getItem('reciter')||'lu'; for(var i=0;i<RECITERS.length;i++) if(RECITERS[i].k===k) return RECITERS[i]; return RECITERS[0]; }
function audioPanel(n, box){
  if(!box) return;
  var R=curReciter(), url=R.b+pad3(n)+'.mp3';
  var ropts=''; RECITERS.forEach(function(r){ ropts+='<option value="'+r.k+'"'+(r.k===R.k?' selected':'')+'>'+esc(r.n)+'</option>'; });
  box.innerHTML='<div class="aud"><b>التلاوة</b><select id="rsel" class="sel" style="margin:8px 0 0">'+ropts+'</select>'+
    '<audio controls preload="none" src="'+url+'"></audio>'+
    '<div class="tiny">البث المباشر يحتاج إنترنت. التسجيلات من mp3quran.net</div></div>';
  var s=box.querySelector('#rsel');
  if(s) s.onchange=function(){ localStorage.setItem('reciter',s.value); audioPanel(n,box); };
}

/* ---------- SHA'RAWI AUDIO TAFSIR ---------- */
var SHA_ARCH='https://archive.org/download/Khwater.El-Sharawy.Fi.Tafsir.EL-Quran-Karim-Up-By-mUSLEm/';
var SHA_ARCH_FILES={1:'001_Al-Fatihah.mp3',2:'002_Al-Baqarah.mp3',3:'003_Al-Imran.mp3',4:'004_An-Nisa.mp3',5:'005_Al-Maidah.mp3',6:'006_Al-Anam.mp3',7:'007_Al-Araf.mp3',8:'008_Al-Anfal.mp3',9:'009_At-Taubah.mp3',10:'010_Yunus.mp3',11:'011_Hud.mp3',12:'012_Yusuf.mp3',13:'013_Ar-Rad.mp3',14:'014_Ibrahim.mp3',15:'015_Al-Hijr.mp3',16:'016_An-Nahl.mp3',17:'017_Al-Isra.mp3',18:'018_Al-Kahf.mp3',19:'019_Maryam.mp3',20:'020_Ta-Ha.mp3',21:'021_Al-Anbiya.mp3',22:'022_Al-Haj.mp3',23:'023_Al-Muminen.mp3',24:'024_An-Nur.mp3',25:'025_Al-Furqan.mp3',26:'026_Ash-Shuara.mp3',27:'027_An-Naml.mp3',28:'028_Al-Qasas.mp3',29:'029_Al-Ankabot.mp3',30:'030_Ar-Rum.mp3',31:'031_Luqman.mp3',32:'032_As-Sajdah.mp3',33:'033_Al-Ahzab.mp3',34:'034_Saba.mp3',35:'035_Fatir.mp3',36:'036_Ya-Sen.mp3',37:'037_As-Saffat.mp3',38:'038_Sad.mp3',39:'039_Az-Zumar.mp3',40:'040_Ghafir.mp3',41:'041_Fussilat.mp3',42:'042_Ash-Shura.mp3',43:'043_Az-Zukhruf.mp3',44:'044_Ad-Dukhan.mp3',45:'045_Al-Jathiya.mp3',46:'046_Al-Ahqaf.mp3',47:'047_Muhammad.mp3',48:'048_Al-Fath.mp3',49:'049_Al-Hujurat.mp3',50:'050_Qaf.mp3',51:'051_a_060.mp3'};
var APK_URL='https://drive.usercontent.google.com/download?id=1qZTFXJw4Tgls1C1Dg2KkY_1qLdxKJG7Y&export=download&confirm=t';
var BUILD_TAG=(function(){var s=document.getElementsByTagName('script');for(var i=0;i<s.length;i++){var m=(s[i].src||'').match(/app\.js\?v=([^&]+)/);if(m)return m[1];}return '';})();
function withBuild(u){ if(!BUILD_TAG) return u; return u+(u.indexOf('?')<0?'?':'&')+'v='+BUILD_TAG; }
var shaData=null, shaReq=null;
function shaLoad(){
  if(shaData) return Promise.resolve(shaData);
  if(shaReq) return shaReq;
  shaReq=Promise.all([get(withBuild('data/sharawi.json')),get(withBuild('sharawi-additions.json'))]).then(function(ds){var d=ds[0];Object.keys(ds[1]).forEach(function(k){d[k]=ds[1][k];});shaData=d;return d;}).catch(function(){ shaData={}; return shaData; });
  return shaReq;
}
function shaLabel(seg,i){
  if(seg.label) return seg.label;
  if(seg.a1>0 && seg.a2>=seg.a1) return seg.a1===seg.a2?('الآية '+seg.a1):('الآيات '+seg.a1+'–'+seg.a2);
  return 'المقطع '+(i+1);
}
function sharawiPanel(n, box){
  if(!box) return;
  shaLoad().then(function(d){
    if(!document.body.contains(box)) return;
    var segs=d&&d[String(n)];
    if(segs&&segs.length){
      var opts='';
      segs.forEach(function(s,i){ opts+='<option value="'+esc(s.u)+'">'+esc(shaLabel(s,i))+'</option>'; });
      box.innerHTML='<div class="aud"><b>تفسير الشعراوي</b><select id="swsel" class="sel" style="margin:8px 0 0">'+opts+'</select>'+
        '<audio id="swaud" controls preload="none" src="'+esc(segs[0].u)+'"></audio>'+
        '<div class="tiny">'+(segs[0].source?'تفسير صوتي للشيخ محمد متولي الشعراوي.':'خواطر الشيخ محمد متولي الشعراوي، مقسمة حسب الآيات.')+' التسجيلات من '+esc(segs[0].source||'myhuda.com')+'</div></div>';
      var s=box.querySelector('#swsel'), a=box.querySelector('#swaud');
      if(s&&a) s.onchange=function(){ a.src=s.value; var p=a.play(); if(p&&p.catch) p.catch(function(){}); };
      return;
    }
    var f=SHA_ARCH_FILES[n];
    if(f){
      box.innerHTML='<div class="aud"><b>تفسير الشعراوي</b><audio controls preload="none" src="'+SHA_ARCH+f+'"></audio>'+
        '<div class="tiny">تسجيل كامل للسورة. المصدر: archive.org</div></div>';
      return;
    }
    box.innerHTML='<div class="aud"><b>تفسير الشعراوي</b><div class="tiny">لم نعثر على تسجيل موثوق متاح لتفسير هذه السورة بصوت الشيخ الشعراوي.</div></div>';
  });
}

/* ---------- MEMORIZATION ---------- */
function memGet(){ try{ return JSON.parse(localStorage.getItem('mem')||'{}'); }catch(e){ return {}; } }
function memView(n){
  if(!inShow) histRecord(function(){ memView(n); }, '#/mem/'+n);
  get('data/quran.json').then(function(d){
    var S=d.surahs[n-1], N=S.ayahs.length, store=memGet(), done=store[n]||[];
    hdr('حفظ — سورة '+S.name);
    var from=1, to=Math.min(N,10), mode='full';
    function opts(sel){ var o=''; for(var i=1;i<=N;i++) o+='<option value="'+i+'"'+(i===sel?' selected':'')+'>'+i+'</option>'; return o; }
    view.innerHTML=backBtn('السورة')+'<h2 class="sec">حفظ وتسميع — سورة '+esc(S.name)+'</h2>'+
      '<div class="tiny">اخفِ الآيات، وحاول تقرأها من حفظك، ثم اضغط على الآية لتكشفها وتتأكد. تقييم الحفظ يتم بنفسك، والتطبيق لا يستمع لصوتك.</div>'+
      '<div class="row2"><select id="mf" class="sel">'+opts(from)+'</select><select id="mt" class="sel">'+opts(to)+'</select>'+
      '<select id="mm" class="sel"><option value="full">إخفاء الآية كلها</option><option value="w1">أظهر أول كلمة</option><option value="w3">أظهر أول 3 كلمات</option></select></div>'+
      '<div class="acts" style="flex-wrap:wrap"><button class="btn" id="mshow">اكشف الكل</button> <button class="btn" id="mhide">أخفِ الكل</button> <button class="btn" id="mshuf">آية عشوائية</button> <button class="btn" id="mturn">دورك الآن</button> <button class="btn" id="mjrn">رحلة الحفظ</button></div>'+
      '<div class="tiny" id="mprog"></div><div id="mlist" class="mem"></div>';
    function prog(){ var full=done.length>=N; document.getElementById('mprog').textContent='حفظتَ '+done.length+' من '+N+' آية في هذه السورة'+(full?' — نجمة ذهبية ⭐':(done.length?' — نجمة فضية':' — لم تبدأ')); }
    function paint(){
      from=parseInt(document.getElementById('mf').value,10); to=parseInt(document.getElementById('mt').value,10);
      mode=document.getElementById('mm').value;
      if(to<from){ to=from; document.getElementById('mt').value=String(to); }
      var out='';
      for(var i=from;i<=to;i++){
        var words=S.ayahs[i-1].split(' '), k=mode==='w1'?1:(mode==='w3'?3:0);
        var vis=words.slice(0,k).join(' '), hid=words.slice(k).join(' ');
        out+='<div class="ayah'+(done.indexOf(i)>=0?' done':'')+'" data-a="'+i+'"><span class="txt">'+(vis?esc(vis)+' ':'')+
          '<span class="hid" data-h="1">'+esc(hid)+'</span></span> <span class="n">'+i+'</span> '+
          '<button class="btn" data-ok="'+i+'" style="font-size:11px;padding:2px 8px">'+(done.indexOf(i)>=0?'✓ محفوظة':'حفظتها')+'</button></div>';
      }
      var el=document.getElementById('mlist'); el.innerHTML=out; applyFont();
      Array.prototype.forEach.call(el.querySelectorAll('.ayah'),function(row){
        row.onclick=function(e){
          if(e.target.getAttribute('data-ok')) return;
          var h=row.querySelector('[data-h]'); h.classList.toggle('hid');
        };
      });
      Array.prototype.forEach.call(el.querySelectorAll('[data-ok]'),function(b){
        b.onclick=function(){
          var i=parseInt(b.getAttribute('data-ok'),10), p=done.indexOf(i);
          if(p>=0) done.splice(p,1); else done.push(i);
          var s=memGet(); s[n]=done; localStorage.setItem('mem',JSON.stringify(s));
          prog(); paint();
        };
      });
    }
    ['mf','mt','mm'].forEach(function(id){ document.getElementById(id).onchange=paint; });
    document.getElementById('mshow').onclick=function(){ Array.prototype.forEach.call(document.querySelectorAll('[data-h]'),function(x){x.classList.remove('hid');}); };
    document.getElementById('mhide').onclick=function(){ Array.prototype.forEach.call(document.querySelectorAll('[data-h]'),function(x){x.classList.add('hid');}); };
    document.getElementById('mshuf').onclick=function(){
      var rows=document.querySelectorAll('#mlist .ayah'); if(!rows.length) return;
      Array.prototype.forEach.call(document.querySelectorAll('[data-h]'),function(x){x.classList.add('hid');});
      var r=rows[Math.floor(Math.random()*rows.length)]; r.scrollIntoView({block:'center'});
      r.style.outline='1px solid #c9a24a'; setTimeout(function(){ r.style.outline=''; },1800);
    };
    var __turn=null;
    document.getElementById('mturn').onclick=function(){
      var secs=parseInt(localStorage.getItem('turntime')||'60',10);
      Array.prototype.forEach.call(document.querySelectorAll('[data-h]'),function(x){x.classList.add('hid');});
      var el=document.getElementById('mprog'), left=secs;
      function fmt(n){ return ar(two(Math.floor(n/60)))+':'+ar(two(n%60)); }
      el.textContent='دورك الآن: سمّع من حفظك — '+fmt(left);
      if(__turn) clearInterval(__turn);
      __turn=setInterval(function(){
        if(!document.body.contains(el)){ clearInterval(__turn); return; }
        left--;
        if(left<=0){ clearInterval(__turn); Array.prototype.forEach.call(document.querySelectorAll('[data-h]'),function(x){x.classList.remove('hid');}); el.textContent='انتهى الوقت — قارن تسميعك، وعلّم الآيات اللي حفظتها.'; toast('انتهى وقت التسميع'); return; }
        el.textContent='دورك الآن: سمّع من حفظك — '+fmt(left);
      },1000);
    };
    document.getElementById('mjrn').onclick=function(){ if(__turn) clearInterval(__turn); show(journeyView); };
    prog(); paint();
  });
}

/* ---------- INFO ---------- */
function infoView(){
  hdr('المصادر');
  show(function(){
    view.innerHTML=backBtn()+
    '<h2 class="sec">مصادر المحتوى</h2>'+
    '<div class="card"><b>نص القرآن الكريم</b><div class="src">مشروع تنزيل (Tanzil.net) — النص العثماني، الإصدار 1.1، برخصة المشاع الإبداعي 3.0 (نسب المصنف). النص منقول كما هو دون تغيير. www.tanzil.net</div></div>'+
    '<div class="card"><b>التفسير</b><div class="src">التفسير الميسر — إعداد مجمع الملك فهد لطباعة المصحف الشريف، عبر حزمة tafsir_api المفتوحة.</div></div>'+
    '<div class="card"><b>الأحاديث المشروحة</b><div class="src">موسوعة الأحاديث النبوية HadeethEnc.com، مختارات بنصوصها وشروحها ودرجاتها دون تعديل، محفوظة في 2026-12-01. إعادة الاستخدام دون تغيير المعنى مع نسب المصدر، والمحتوى مجاني بلا إعلانات. hadeethenc.com/ar/home/developers</div></div>'+
    '<div class="card"><b>الأذكار</b><div class="src">حصن المسلم — نص كامل مع المصادر.</div></div>'+
    '<div class="card"><b>كتب الحديث</b><div class="src">البخاري، مسلم، أبو داود، الترمذي، النسائي، ابن ماجه، موطأ مالك، الأربعون النووية، الأربعون القدسية: النصوص العربية والدرجات من hadith-api. سنن الدارمي، مسند أحمد (1374 حديثاً فقط من المسند، وليس كاملاً)، ورياض الصالحين: من مشروع hadith-json (منقولة من sunnah.com) وبدون درجات. الكتب التي بدون درجات يُكتب عليها ذلك صراحة.</div></div>'+
    '<div class="card"><b>تسجيل الأذان</b><div class="src">Beautiful adhan.ogg من Wikimedia Commons برخصة CC0 1.0، دون تعديل. commons.wikimedia.org/wiki/File:Beautiful_adhan.ogg . لا ننسبه لمؤذن مشهور، ولم تُعتمد دقة الأداء بمراجعة بشرية.</div></div>'+
    '<div class="card"><b>ملاحظة</b><div class="src">المحتوى النصي يعمل بدون إنترنت. روابط الكتب والفيديوهات تحتاج إنترنت وتتصل بمواقع خارجية. تنزيله من خارج المتجر يتطلب السماح بتثبيت التطبيقات من مصادر غير معروفة.</div></div>'+
    '<div class="card"><b>الإصدار</b><div class="src">4.1 (نسخة تجريبية)</div></div>';
  });
}

/* ---------- TABS / INIT ---------- */
var tabs=document.querySelectorAll('.tab');
function setTab(t){
  if(histReady && t===curTab && vstack.length && vstack[vstack.length-1].hash==='#/'+t){ return; }
  curTab=t;
  Array.prototype.forEach.call(tabs,function(b){ b.classList.toggle('active', b.getAttribute('data-tab')===t); });
  stack=[];
  pendingHash='#/'+t;
  if(t==='quran') show(quranHome);
  else if(t==='adhkar') show(adhkarHome);
  else if(t==='more') show(moreHome);
  else show(hadithHome);
}
Array.prototype.forEach.call(tabs,function(b){ b.onclick=function(){ setTab(b.getAttribute('data-tab')); }; });
document.getElementById('btn-info').onclick=function(){ show(function(){ infoView(); }); };
document.getElementById('btn-font').onclick=function(){
  QFS = QFS>=34 ? 20 : QFS+2;
  localStorage.setItem('qfs',String(QFS));
  applyFont();
  toast('حجم خط القرآن: '+QFS);
};
applyFont();
setTab('quran');
/* optional deep link: #s=2 opens a surah, #d=3 opens an adhkar chapter, #b=bukhari opens a book */
try{
  var h=location.hash||'';
  var m;
  if(h.indexOf('#/')===0){
    var hp=h.slice(2).split('/');
    if(hp[0]==='surah'&&hp[1]){ surahView(parseInt(hp[1],10),parseInt(hp[2],10)||null); }
    else if(hp[0]==='book'&&hp[1]){ bookView(hp[1]); }
    else if(hp[0]==='adhkar'&&hp[1]){ adhkarCat(parseInt(hp[1],10)); }
    else if(hp[0]==='mem'&&hp[1]){ memView(parseInt(hp[1],10)); }
    else if(['quran','adhkar','hadith','more'].indexOf(hp[0])>=0){ setTab(hp[0]); }
  }
  else if((m=h.match(/#s=(\d+)/))){ surahView(parseInt(m[1],10)); }
  else if((m=h.match(/#m=(\d+)/))){ memView(parseInt(m[1],10)); }
  else if(h.indexOf('#t=more')===0){ setTimeout(function(){ setTab('more'); var mm=h.match(/#t=more:(\d+)/); if(mm){ show(TOOLS[parseInt(mm[1],10)][2]); } },600); }
  else if((m=h.match(/#e=(\d+)/))){ (function(id){ get('data/explained.json').then(function(d){var x=d.items.filter(function(x){return x.id===id;})[0];if(x)explainedDetail(x,d);}); })(m[1]); }
  else if((m=h.match(/#d=(\d+)/))){ adhkarCat(parseInt(m[1],10)); }
  else if((m=h.match(/#b=(\w+)/))){ bookView(m[1]); }
}catch(e){}
vstack=[{tab:curTab, fn:stack[stack.length-1]||quranHome, hash:location.hash||'#/'+curTab}];
histReady=true;
/* ====== MORE: tools hub (stage A) ====== */
function store(k,d){ try{ var v=localStorage.getItem(k); return v?JSON.parse(v):d; }catch(e){ return d; } }
function save(k,v){ localStorage.setItem(k,JSON.stringify(v)); }
function ar(n){ return String(n).replace(/\d/g,function(d){ return '٠١٢٣٤٥٦٧٨٩'[d]; }); }
function two(n){ return (n<10?'0':'')+n; }

/* ---- prayer times (astronomical calc, runs offline) ---- */
var CITIES=[
 ['الإسكندرية',31.2001,29.9187,'Africa/Cairo'],['القاهرة',30.0444,31.2357,'Africa/Cairo'],['الجيزة',30.0131,31.2089,'Africa/Cairo'],
 ['طنطا',30.7865,31.0004,'Africa/Cairo'],['المنصورة',31.0409,31.3785,'Africa/Cairo'],['الزقازيق',30.5877,31.5020,'Africa/Cairo'],
 ['بورسعيد',31.2653,32.3019,'Africa/Cairo'],['السويس',29.9668,32.5498,'Africa/Cairo'],['دمياط',31.4165,31.8133,'Africa/Cairo'],
 ['الفيوم',29.3084,30.8428,'Africa/Cairo'],['بني سويف',29.0661,31.0994,'Africa/Cairo'],['المنيا',28.1099,30.7503,'Africa/Cairo'],
 ['أسيوط',27.1809,31.1837,'Africa/Cairo'],['سوهاج',26.5591,31.6948,'Africa/Cairo'],['قنا',26.1551,32.7160,'Africa/Cairo'],
 ['الأقصر',25.6872,32.6396,'Africa/Cairo'],['أسوان',24.0889,32.8998,'Africa/Cairo'],['الغردقة',27.2579,33.8116,'Africa/Cairo'],
 ['شرم الشيخ',27.9158,34.3300,'Africa/Cairo'],['مرسى مطروح',31.3543,27.2373,'Africa/Cairo'],
 ['مكة المكرمة',21.3891,39.8579,'Asia/Riyadh'],['المدينة المنورة',24.5247,39.5692,'Asia/Riyadh'],['الرياض',24.7136,46.6753,'Asia/Riyadh'],
 ['جدة',21.4858,39.1925,'Asia/Riyadh'],['دبي',25.2048,55.2708,'Asia/Dubai'],['الدوحة',25.2854,51.5310,'Asia/Qatar'],
 ['الكويت',29.3759,47.9774,'Asia/Kuwait'],['عمّان',31.9454,35.9284,'Asia/Amman'],['القدس',31.7683,35.2137,'Asia/Jerusalem'],
 ['الخرطوم',15.5007,32.5599,'Africa/Khartoum'],['طرابلس',32.8872,13.1913,'Africa/Tripoli'],['تونس',36.8065,10.1815,'Africa/Tunis'],
 ['الجزائر',36.7538,3.0588,'Africa/Algiers'],['الدار البيضاء',33.5731,-7.5898,'Africa/Casablanca'],['إسطنبول',41.0082,28.9784,'Europe/Istanbul'],
 ['لندن',51.5074,-0.1278,'Europe/London'],['نيويورك',40.7128,-74.0060,'America/New_York']
];
var METHODS={
 egypt:{n:'الهيئة المصرية العامة للمساحة',f:19.5,i:17.5},
 mwl:{n:'رابطة العالم الإسلامي',f:18,i:17},
 umm:{n:'أم القرى (مكة)',f:18.5,iMin:90},
 isna:{n:'أمريكا الشمالية (ISNA)',f:15,i:15},
 karachi:{n:'جامعة العلوم الإسلامية بكراتشي',f:18,i:18}
};
var DEG=Math.PI/180;
function dsin(x){return Math.sin(x*DEG);} function dcos(x){return Math.cos(x*DEG);} function dtan(x){return Math.tan(x*DEG);}
function darcsin(x){return Math.asin(x)/DEG;} function darccos(x){return Math.acos(x)/DEG;} function darctan2(y,x){return Math.atan2(y,x)/DEG;} function darccot(x){return Math.atan(1/x)/DEG;}
function fixa(a,b){ a=a-b*Math.floor(a/b); return a<0?a+b:a; }
function fixh(h){ return fixa(h,24); }
function julian(y,m,d){ if(m<=2){y-=1;m+=12;} var A=Math.floor(y/100), B=2-A+Math.floor(A/4); return Math.floor(365.25*(y+4716))+Math.floor(30.6001*(m+1))+d+B-1524.5; }
function sunPos(jd){
  var D=jd-2451545.0, g=fixa(357.529+0.98560028*D,360), q=fixa(280.459+0.98564736*D,360),
      L=fixa(q+1.915*dsin(g)+0.020*dsin(2*g),360), e=23.439-0.00000036*D,
      RA=darctan2(dcos(e)*dsin(L),dcos(L))/15; RA=fixh(RA);
  return {decl:darcsin(dsin(e)*dsin(L)), eq:q/15-RA};
}
function tzOffsetHours(tz,date){
  try{
    var f=new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'});
    var p={}; f.formatToParts(date).forEach(function(x){ p[x.type]=parseInt(x.value,10); });
    var asUTC=Date.UTC(p.year,p.month-1,p.day,p.hour%24,p.minute,p.second);
    return Math.round((asUTC-Math.floor(date.getTime()/1000)*1000)/36e5*60)/60;
  }catch(e){ return -date.getTimezoneOffset()/60; }
}
function prayerTimes(date,lat,lng,tz,method){
  var M=METHODS[method]||METHODS.egypt;
  var y=date.getFullYear(), mo=date.getMonth()+1, d=date.getDate();
  var noon=new Date(Date.UTC(y,mo-1,d,12,0,0));
  var off=tzOffsetHours(tz,noon);
  var jd0=julian(y,mo,d)-lng/(15*24);
  function mid(t){ return fixh(12-sunPos(jd0+t).eq); }
  function ang(a,t,ccw){
    var dec=sunPos(jd0+t).decl, z=mid(t);
    var v=darccos((-dsin(a)-dsin(dec)*dsin(lat))/(dcos(dec)*dcos(lat)))/15;
    return z+(ccw?-v:v);
  }
  function asr(f,t){ var dec=sunPos(jd0+t).decl; return ang(-darccot(f+dtan(Math.abs(lat-dec))),t); }
  var t={fajr:5,sunrise:6,dhuhr:12,asr:13,sunset:18,maghrib:18,isha:18};
  for(var k in t) t[k]/=24;
  for(var it=0;it<2;it++){
    t={fajr:ang(M.f,t.fajr,true)/24, sunrise:ang(0.833,t.sunrise,true)/24, dhuhr:mid(t.dhuhr)/24,
       asr:asr(1,t.asr)/24, sunset:ang(0.833,t.sunset)/24, maghrib:ang(0.833,t.maghrib)/24,
       isha:(M.iMin?ang(0.833,t.maghrib):ang(M.i,t.isha))/24};
  }
  var r={}, adj=off-lng/15;
  for(var k2 in t) r[k2]=fixh(t[k2]*24+adj);
  if(M.iMin) r.isha=r.maghrib+M.iMin/60;
  return r;
}
function fmtT(h){
  if(isNaN(h)) return '—';
  var m=Math.round(h*60); m=((m%1440)+1440)%1440;
  var H=Math.floor(m/60), mm=m%60, ap=H>=12?'م':'ص', h12=H%12; if(h12===0) h12=12;
  return ar(h12+':'+two(mm))+' '+ap;
}
function prayerSettings(){
  var s=store('pset',null);
  if(!s||typeof s!=='object') return {city:1,method:'egypt'};
  if(!CITIES[s.city]) s.city=1;
  if(!METHODS[s.method]) s.method='egypt';
  return s;
}
var PNAMES=[['fajr','الفجر'],['sunrise','الشروق'],['dhuhr','الظهر'],['asr','العصر'],['maghrib','المغرب'],['isha','العشاء']];
function prayerView(){
  hdr('مواقيت الصلاة');
  var s=prayerSettings(), c=CITIES[s.city]||CITIES[1], today=new Date();
  var pt=prayerTimes(today,c[1],c[2],c[3],s.method);
  var now=today.getHours()+today.getMinutes()/60, nextI=-1, order=['fajr','sunrise','dhuhr','asr','maghrib','isha'];
  for(var i=0;i<order.length;i++){ if(pt[order[i]]>now){ nextI=i; break; } }
  var copts=''; CITIES.forEach(function(x,i){ copts+='<option value="'+i+'"'+(i===s.city?' selected':'')+'>'+esc(x[0])+'</option>'; });
  var mopts=''; for(var k in METHODS) mopts+='<option value="'+k+'"'+(k===s.method?' selected':'')+'>'+esc(METHODS[k].n)+'</option>';
  var rows='';
  PNAMES.forEach(function(p,i){
    rows+='<div class="card row" style="'+(i===nextI?'border-color:#d9b56b':'')+'"><div class="t"><b>'+p[1]+'</b></div><span style="font-size:18px;color:var(--gold)">'+fmtT(pt[p[0]])+'</span></div>';
  });
  var nx='';
  if(nextI>=0){ var diff=Math.round((pt[order[nextI]]-now)*60); nx='<div class="card" style="text-align:center"><small class="tiny">الصلاة القادمة</small><div style="font-size:22px;color:var(--gold)">'+PNAMES[nextI][1]+' بعد '+ar(Math.floor(diff/60))+' س و '+ar(diff%60)+' د</div></div>'; }
  else nx='<div class="card" style="text-align:center"><small class="tiny">انتهت صلوات اليوم، الفجر غداً بإذن الله</small></div>';
  var cityNotice=s.city===0&&!store('cityConfirmed32',false)?'<div class="card"><b>راجع المدينة</b><div class="src">الإصدارات السابقة بدأت بالإسكندرية. لو تقصد القاهرة اختارها من القائمة. لم نغيّر اختيارك المحفوظ تلقائياً.</div><button class="btn" id="cityCairo">اختيار القاهرة</button> <button class="btn" id="cityKeep">الإبقاء على الإسكندرية</button></div>':'';
  view.innerHTML=backBtn('المزيد')+cityNotice+'<div class="tiny" style="margin:6px 4px">'+ar(today.toLocaleDateString('ar-EG',{weekday:'long',day:'numeric',month:'long',year:'numeric'}))+' — '+esc(hijriStr(today))+'</div>'+nx+
   '<div class="row2"><select id="pc" class="sel">'+copts+'</select><select id="pm" class="sel">'+mopts+'</select></div>'+rows+
   '<div class="card"><div class="src">المواقيت تُحسب على الجهاز بالمعادلات الفلكية بدون إنترنت، وتتطابق عادةً مع التقاويم الرسمية بفارق دقيقة أو دقيقتين. صوت الأذان والتنبيهات تجريبية، وتحتاج تفعيلها واختبارها. الإعداد من المزيد ← التنبيهات والودجت. تحقق من المواقيت المعتمدة في بلدك. المنطقة الزمنية وتوقيت الصيف يؤخذان من مدينتك المختارة.</div></div>';
  if(document.getElementById('cityCairo')) document.getElementById('cityCairo').onclick=function(){var v=prayerSettings();v.city=1;save('pset',v);save('cityConfirmed32',true);prayerView();};
  if(document.getElementById('cityKeep')) document.getElementById('cityKeep').onclick=function(){save('cityConfirmed32',true);prayerView();};
  document.getElementById('pc').onchange=function(){ save('cityConfirmed32',true); var v=prayerSettings(); v.city=parseInt(this.value,10); save('pset',v); prayerView(); };
  document.getElementById('pm').onchange=function(){ var v=prayerSettings(); v.method=this.value; save('pset',v); prayerView(); };
}

/* ---- qibla ---- */
function qiblaBearing(lat,lng){
  var kl=21.4225, kg=39.8262;
  var y=dsin(kg-lng)*dcos(kl), x=dcos(lat)*dsin(kl)-dsin(lat)*dcos(kl)*dcos(kg-lng);
  return fixa(darctan2(y,x),360);
}
var qTimer=null;
function qiblaView(){
  hdr('اتجاه القبلة');
  var s=prayerSettings(), c=CITIES[s.city]||CITIES[1], b=qiblaBearing(c[1],c[2]);
  var B=window.AndroidBridge, hasC=!!(B&&B.startCompass);
  view.innerHTML=backBtn('المزيد')+'<div class="card" style="text-align:center"><div class="tiny">من '+esc(c[0])+'</div>'+
   '<div style="font-size:26px;color:var(--gold);margin:6px 0">'+ar(Math.round(b))+'° من الشمال (باتجاه عقارب الساعة)</div>'+
   '<div id="comp" style="position:relative;width:240px;height:240px;margin:14px auto;border:2px solid var(--line);border-radius:50%;background:var(--card)">'+
   '<div id="ndl" style="position:absolute;left:50%;top:10px;width:4px;height:100px;margin-left:-2px;background:#d9b56b;border-radius:2px;transform-origin:50% 110px"></div>'+
   '<div style="position:absolute;left:50%;top:50%;width:10px;height:10px;margin:-5px;border-radius:50%;background:var(--text)"></div>'+
   '<div style="position:absolute;top:4px;left:0;right:0;text-align:center;color:var(--muted);font-size:11px">الشمال</div></div>'+
   '<div class="tiny" id="qmsg">'+(hasC?'حرّك الموبايل بشكل ٨ لمعايرة البوصلة. الذهبي يشير للقبلة.':'البوصلة الحية غير متاحة هنا. اتجه بزاوية القبلة المكتوبة من الشمال.')+'</div></div>'+
   '<div class="card"><div class="src">الزاوية محسوبة بالمعادلة الكروية لمدينة '+esc(c[0])+' (غيّر المدينة من مواقيت الصلاة). دقة البوصلة تعتمد على حساس الموبايل، وتتأثر بالمعادن والمغناطيس، فتأكد بمقارنتها بمحراب مسجد قريب.</div></div>';
  var ndl=document.getElementById('ndl');
  function rot(deg){ ndl.style.transform='rotate('+deg+'deg)'; }
  rot(b);
  if(qTimer){ clearInterval(qTimer); qTimer=null; }
  if(hasC){
    B.startCompass();
    qTimer=setInterval(function(){
      if(!document.body.contains(ndl)){ clearInterval(qTimer); qTimer=null; if(B.stopCompass) B.stopCompass(); return; }
      var h=parseFloat(B.heading()); if(isNaN(h)||h<0) return;
      rot(b-h);
    },120);
  }
}

/* ---- tasbeeh ---- */
var DHIKR=['سبحان الله','الحمد لله','الله أكبر','لا إله إلا الله','أستغفر الله','سبحان الله وبحمده','اللهم صل وسلم على نبينا محمد','لا حول ولا قوة إلا بالله'];
function tasbeehView(){
  hdr('المسبحة');
  var st=store('tasbeeh',{i:0,n:0,target:33,total:0});
  var opts=''; DHIKR.forEach(function(x,i){ opts+='<option value="'+i+'"'+(i===st.i?' selected':'')+'>'+esc(x)+'</option>'; });
  view.innerHTML=backBtn('المزيد')+'<select id="td" class="sel">'+opts+'</select>'+
   '<div class="card" style="text-align:center"><div id="tdt" style="font-size:24px;margin:6px 0;color:var(--gold)">'+esc(DHIKR[st.i])+'</div>'+
   '<button id="tbtn" style="width:190px;height:190px;border-radius:50%;border:3px solid var(--gold);background:var(--card2);color:var(--text);font-size:52px;margin:10px 0">'+st.n+'</button>'+
   '<div class="tiny">الهدف: <select id="tg" class="sel" style="width:auto;display:inline-block">'+[10,33,34,99,100,500,1000].map(function(v){return '<option value="'+v+'"'+(v===st.target?' selected':'')+'>'+ar(v)+'</option>';}).join('')+'</select> — المجموع الكلي: <span id="tt">'+ar(st.total)+'</span></div>'+
   '<div class="acts"><button class="btn" id="trs">تصفير</button></div></div>';
  var btn=document.getElementById('tbtn');
  btn.onclick=function(){
    st.n++; st.total++;
    if(st.n>=st.target){ toast('أتممت '+ar(st.target)); try{ if(window.AndroidBridge&&AndroidBridge.vibrate) AndroidBridge.vibrate(200); }catch(e){} st.n=0; }
    else { try{ if(window.AndroidBridge&&AndroidBridge.vibrate) AndroidBridge.vibrate(15); }catch(e){} }
    save('tasbeeh',st); btn.textContent=st.n; document.getElementById('tt').textContent=ar(st.total);
  };
  document.getElementById('td').onchange=function(){ st.i=parseInt(this.value,10); st.n=0; save('tasbeeh',st); tasbeehView(); };
  document.getElementById('tg').onchange=function(){ st.target=parseInt(this.value,10); save('tasbeeh',st); };
  document.getElementById('trs').onclick=function(){ st.n=0; save('tasbeeh',st); btn.textContent=0; };
}

/* ---- bookmarks ---- */
function addBookmark(n,name,a){
  var l=store('bm',[]);
  for(var i=0;i<l.length;i++) if(l[i].n===n&&l[i].a===a){ toast('الإشارة موجودة'); return; }
  l.unshift({n:n,name:name,a:a,t:Date.now()}); save('bm',l); toast('تمت إضافة إشارة');
}
function bookmarksView(){
  hdr('الإشارات المرجعية');
  var l=store('bm',[]);
  var out=backBtn('المزيد');
  if(!l.length) out+='<div class="empty">لا توجد إشارات. اضغط على آية ثم "إشارة مرجعية".</div>';
  l.forEach(function(b,i){
    out+='<div class="card row" data-i="'+i+'"><div class="num">'+b.a+'</div><div class="t"><b>سورة '+esc(b.name)+'</b><small>الآية '+ar(b.a)+'</small></div><button class="btn" data-del="'+i+'">حذف</button></div>';
  });
  view.innerHTML=out;
  Array.prototype.forEach.call(view.querySelectorAll('[data-i]'),function(el){
    el.onclick=function(e){ if(e.target.getAttribute('data-del')) return; var b=l[parseInt(el.getAttribute('data-i'),10)]; show(function(){ surahView(b.n,b.a); }); };
  });
  Array.prototype.forEach.call(view.querySelectorAll('[data-del]'),function(el){
    el.onclick=function(){ l.splice(parseInt(el.getAttribute('data-del'),10),1); save('bm',l); bookmarksView(); };
  });
}

/* ---- Quran search: complete local index, original ayah text unchanged ---- */
var qSearchIndex=null, qSearchReq=null;
function loadSearchIndex(){
  if(qSearchIndex) return Promise.resolve(qSearchIndex);
  if(qSearchReq) return qSearchReq;
  qSearchReq=Promise.all([get('data/quran.json'),Promise.all([1,2,3,4].map(function(n){return get(withBuild('quran-search-'+n+'.json'));})).then(function(parts){return [].concat.apply([],parts);})]).then(function(ds){
    var rows=[]; ds[0].surahs.forEach(function(s){ s.ayahs.forEach(function(t,i){
      rows.push({n:s.n,name:s.name,a:i+1,t:t,k:norm(t),simple:norm(ds[1][s.n-1][i])});
    }); }); qSearchIndex=rows;return rows;
  });
  qSearchReq.catch(function(){qSearchReq=null;}); return qSearchReq;
}
function qsearchView(){
  hdr('بحث في القرآن');
  view.innerHTML=backBtn('المزيد')+'<div class="search"><input id="qs" type="search" enterkeyhint="search" autocomplete="off" aria-label="بحث في نص القرآن" placeholder="اكتب كلمة أو جزءاً من آية"></div><div id="qsr" aria-live="polite"><div class="empty">ابحث في آيات القرآن كله، بالتشكيل أو بدونه.</div></div>';
  var inp=document.getElementById('qs'), out=document.getElementById('qsr'), timer, version=0;
  function search(){
    clearTimeout(timer);var request=++version, q=norm(inp.value).replace(/\s+/g,' ').trim();
    if(!q){out.innerHTML='<div class="empty">ابحث في آيات القرآن كله، بالتشكيل أو بدونه.</div>';return;}
    out.innerHTML='<div class="loading">جارٍ البحث…</div>';
    loadSearchIndex().then(function(rows){
      if(request!==version||!document.body.contains(out))return;
      var hits=rows.filter(function(x){return x.k.indexOf(q)>=0||x.simple.indexOf(q)>=0;}), shown=0;
      if(!hits.length){out.innerHTML='<div class="empty">لا نتائج مطابقة</div>';return;}
      out.innerHTML='<div class="tiny" style="margin:0 4px 8px">'+ar(hits.length)+' نتيجة</div><div id="qshits"></div>';
      var list=out.querySelector('#qshits');
      function more(){
        var old=out.querySelector('#qsmore');if(old)old.remove();
        var end=Math.min(shown+50,hits.length),h='';
        for(var i=shown;i<end;i++){var x=hits[i];h+='<button type="button" class="card qsearch-hit" data-h="'+i+'"><span class="tiny">سورة '+esc(x.name)+' ('+ar(x.n)+') · الآية '+ar(x.a)+'</span><span class="qsearch-text">'+esc(x.t)+'</span></button>';}
        list.insertAdjacentHTML('beforeend',h);shown=end;
        if(shown<hits.length){out.insertAdjacentHTML('beforeend','<button class="btn" id="qsmore">عرض المزيد ('+ar(shown)+' / '+ar(hits.length)+')</button>');out.querySelector('#qsmore').onclick=more;}
      }
      list.onclick=function(e){var el=e.target.closest('[data-h]');if(!el)return;var x=hits[parseInt(el.getAttribute('data-h'),10)];surahView(x.n,x.a);};more();
    }).catch(function(){if(request===version&&document.body.contains(out))out.innerHTML='<div class="empty">تعذر تحميل البحث. حاول مرة أخرى.</div>';});
  }
  inp.oninput=function(){clearTimeout(timer);version++;timer=setTimeout(search,180);};
  inp.onkeydown=function(e){if(e.key==='Enter'){e.preventDefault();search();}};
}

/* ---- Hijri calendar, occasions, fasting ---- */
var HM=['محرم','صفر','ربيع الأول','ربيع الآخر','جمادى الأولى','جمادى الآخرة','رجب','شعبان','رمضان','شوال','ذو القعدة','ذو الحجة'];
function hijriParts(d){
  try{
    var f=new Intl.DateTimeFormat('en-u-ca-islamic-umalqura',{day:'numeric',month:'numeric',year:'numeric'}), p={};
    f.formatToParts(d).forEach(function(x){ p[x.type]=parseInt(x.value,10); });
    if(p.day&&p.month&&p.year) return p;
  }catch(e){}
  /* fallback: tabular civil Hijri */
  var jd=Math.floor(d.getTime()/864e5)+2440588, l=jd-1948440+10632, n=Math.floor((l-1)/10631); l=l-10631*n+354;
  var j=(Math.floor((10985-l)/5316))*(Math.floor((50*l)/17719))+(Math.floor(l/5670))*(Math.floor((43*l)/15238));
  l=l-(Math.floor((30-j)/15))*(Math.floor((17719*j)/50))-(Math.floor(j/16))*(Math.floor((15238*j)/43))+29;
  var m=Math.floor((24*l)/709), dd=l-Math.floor((709*m)/24), yy=30*n+j-30;
  return {day:dd,month:m,year:yy};
}
function hijriStr(d){ var p=hijriParts(d); return ar(p.day)+' '+HM[p.month-1]+' '+ar(p.year)+' هـ'; }
var OCC={ '1-1':'رأس السنة الهجرية','1-9':'تاسوعاء (يُستحب صيامه مع عاشوراء)','1-10':'عاشوراء (صيامه يكفر سنة ماضية)','3-12':'ذكرى المولد النبوي (المشهور عند الجمهور)','7-27':'ليلة الإسراء والمعراج (المشهور، ولم يثبت تحديد يومها)','8-15':'ليلة النصف من شعبان','9-1':'أول رمضان','9-27':'ليلة السابع والعشرين (ليلة القدر تُطلب في الوتر من العشر الأواخر)','10-1':'عيد الفطر (يحرم صيامه)','12-9':'يوم عرفة (صيامه يكفر سنتين لغير الحاج)','12-10':'عيد الأضحى (يحرم صيامه)','12-11':'أيام التشريق (يحرم صيامها)','12-12':'أيام التشريق (يحرم صيامها)','12-13':'أيام التشريق (يحرم صيامها)' };
function fastInfo(d,p){
  var out=[], wd=d.getDay();
  var forb=(p.month===10&&p.day===1)||(p.month===12&&p.day>=10&&p.day<=13);
  if(forb) return ['يحرم صيامه'];
  if(wd===1) out.push('الاثنين'); if(wd===4) out.push('الخميس');
  if(p.day>=13&&p.day<=15&&p.month!==9) out.push('من الأيام البيض');
  if(p.month===10&&p.day>=2) out.push('متاح لصيام ست من شوال');
  if(p.month===9) out.push('رمضان (فرض)');
  return out;
}
function calView(){
  hdr('التقويم الهجري');
  var today=new Date(), hp=hijriParts(today);
  var out=backBtn('المزيد')+'<div class="card" style="text-align:center"><div style="font-size:24px;color:var(--gold)">'+esc(hijriStr(today))+'</div><div class="tiny">'+ar(today.toLocaleDateString('ar-EG',{weekday:'long',day:'numeric',month:'long',year:'numeric'}))+'</div></div>';
  out+='<h2 class="sec">الأيام القادمة (٦٠ يوماً): مناسبات وصيام</h2>';
  var any=false;
  for(var i=0;i<60;i++){
    var d=new Date(today.getFullYear(),today.getMonth(),today.getDate()+i,12), p=hijriParts(d);
    var key=p.month+'-'+p.day, notes=[];
    if(OCC[key]) notes.push('<b>'+esc(OCC[key])+'</b>');
    var f=fastInfo(d,p);
    var fs=f.filter(function(x){ return x!=='رمضان (فرض)'; });
    if(f[0]==='يحرم صيامه' && !OCC[key]) notes.push('يحرم صيامه');
    else if(fs.length && !OCC[key]) notes.push('صيام مستحب: '+esc(fs.join('، ')));
    else if(OCC[key] && fs.length && f[0]!=='يحرم صيامه') notes.push('<small>'+esc(fs.join('، '))+'</small>');
    if(notes.length){ any=true;
      out+='<div class="card row"><div class="t"><b>'+ar(d.getDate())+'/'+ar(d.getMonth()+1)+' — '+ar(p.day)+' '+HM[p.month-1]+'</b><small>'+notes.join(' • ')+'</small></div></div>';
    }
  }
  out+='<div class="card"><div class="src">التاريخ الهجري محسوب بتقويم أم القرى على الجهاز. قد يختلف بيوم عن إعلان دار الإفتاء ببلدك لأن الشهور تثبت بالرؤية، فاعتمد إعلان بلدك لبداية رمضان والعيدين. المناسبات الواردة معلومة عند أهل العلم، وبعضها (المولد، الإسراء، النصف من شعبان) لا يثبت فيها تخصيص عبادة بنص صحيح. أيام الصيام المستحب: الاثنين والخميس والأيام البيض (١٣ و١٤ و١٥) وعرفة وعاشوراء وست من شوال.</div></div>';
  view.innerHTML=out;
}

/* ---- wird / khatma tracker ---- */
function wirdView(){
  hdr('الورد والختمة');
  get('data/quran.json').then(function(d){
    var S=d.surahs, cum=[0], tot=0; S.forEach(function(s){ tot+=s.ayahs.length; cum.push(tot); });
    var w=store('wird',{start:Date.now(),days:30,pos:0,log:{}});
    function gidx(n,a){ return cum[n-1]+a; }
    function today(){ var x=new Date(); return x.getFullYear()+'-'+two(x.getMonth()+1)+'-'+two(x.getDate()); }
    var goal=Math.ceil(tot/w.days), tl=w.log[today()]||0;
    var days=Object.keys(w.log).filter(function(k){return w.log[k]>0;}).sort();
    var streak=0, dd=new Date(); for(;;){ var k=dd.getFullYear()+'-'+two(dd.getMonth()+1)+'-'+two(dd.getDate()); if(w.log[k]>0){ streak++; dd.setDate(dd.getDate()-1); } else if(streak===0 && k===today()){ dd.setDate(dd.getDate()-1); } else break; }
    var pct=Math.min(100,Math.round(w.pos/tot*1000)/10);
    var sopts=''; S.forEach(function(s){ sopts+='<option value="'+s.n+'">'+s.n+'. '+esc(s.name)+'</option>'; });
    var week='', mx=1; for(var i=6;i>=0;i--){ var x=new Date(); x.setDate(x.getDate()-i); var kk=x.getFullYear()+'-'+two(x.getMonth()+1)+'-'+two(x.getDate()); mx=Math.max(mx,w.log[kk]||0); }
    for(var i2=6;i2>=0;i2--){ var x2=new Date(); x2.setDate(x2.getDate()-i2); var k2=x2.getFullYear()+'-'+two(x2.getMonth()+1)+'-'+two(x2.getDate()); var v=w.log[k2]||0;
      week+='<div style="flex:1;text-align:center"><div style="height:60px;display:flex;align-items:flex-end"><div style="width:100%;background:var(--gold);height:'+Math.round(v/mx*100)+'%;border-radius:3px"></div></div><div class="tiny">'+ar(x2.getDate())+'</div></div>'; }
    var rem=tot-w.pos, daysLeft=Math.ceil(rem/goal);
    view.innerHTML=backBtn('المزيد')+
     '<div class="card" style="text-align:center"><div class="tiny">تقدم الختمة</div><div style="font-size:28px;color:var(--gold)">'+ar(pct)+'٪</div>'+
     '<div class="bar"><i style="width:'+pct+'%"></i></div><div class="tiny" style="margin-top:6px">قرأت '+ar(w.pos)+' من '+ar(tot)+' آية. المتبقي نحو '+ar(daysLeft)+' يوماً بمعدل هدفك.</div></div>'+
     '<div class="card"><b>ورد اليوم</b><div class="tiny">الهدف '+ar(goal)+' آية (ختمة في '+ar(w.days)+' يوماً) — قرأت اليوم '+ar(tl)+' — أيام متتالية: '+ar(streak)+'</div>'+
     '<div style="display:flex;gap:6px;margin-top:10px">'+week+'</div></div>'+
     '<div class="card"><b>سجّل أين وصلت</b><div class="row2"><select id="ws" class="sel">'+sopts+'</select><input id="wa" class="sel" type="number" min="1" placeholder="آخر آية قرأتها" style="color:var(--text)"></div><div class="acts"><button class="btn" id="wsv">حفظ</button></div></div>'+
     '<div class="card"><b>مدة الختمة</b><div class="row2"><select id="wd" class="sel">'+[7,15,30,60,90].map(function(v){return '<option value="'+v+'"'+(v===w.days?' selected':'')+'>'+ar(v)+' يوماً</option>';}).join('')+'</select></div><div class="acts"><button class="btn" id="wnew">بدء ختمة جديدة</button></div></div>';
    document.getElementById('wsv').onclick=function(){
      var n=parseInt(document.getElementById('ws').value,10), a=parseInt(document.getElementById('wa').value,10);
      if(!a||a<1||a>S[n-1].ayahs.length){ toast('رقم الآية غير صحيح'); return; }
      var np=gidx(n,a), delta=np-w.pos; if(delta>0){ w.log[today()]=(w.log[today()]||0)+delta; }
      w.pos=np; save('wird',w); wirdView();
    };
    document.getElementById('wd').onchange=function(){ w.days=parseInt(this.value,10); save('wird',w); wirdView(); };
    document.getElementById('wnew').onclick=function(){ w.pos=0; w.start=Date.now(); w.days=parseInt(document.getElementById('wd').value,10); save('wird',w); wirdView(); };
  });
}

/* ---- quiz (generated from the bundled Quran data) ---- */
function pick(a){ return a[Math.floor(Math.random()*a.length)]; }
function shuffle(a){ for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)); var t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function quizView(){
  hdr('اختبر نفسك');
  get('data/quran.json').then(function(d){
    var S=d.surahs, score=store('quizscore',{ok:0,all:0});
    function make(){
      var t=Math.floor(Math.random()*4), s=pick(S), q, opts, ans;
      if(t===0){ q='كم عدد آيات سورة '+s.name+'؟'; ans=s.ayahs.length; opts=[ans]; while(opts.length<4){ var v=Math.max(3,ans+Math.floor(Math.random()*40-20)); if(opts.indexOf(v)<0) opts.push(v); } }
      else if(t===1){ q='ما ترتيب سورة '+s.name+' في المصحف؟'; ans=s.n; opts=[ans]; while(opts.length<4){ var v2=1+Math.floor(Math.random()*114); if(opts.indexOf(v2)<0) opts.push(v2); } }
      else if(t===2){ q='سورة '+s.name+' مكية أم مدنية؟'; ans=s.type; opts=['مكية','مدنية']; }
      else { 
        var idx=Math.floor(Math.random()*s.ayahs.length), tx=s.ayahs[idx], w=tx.split(' ');
        if(w.length<6){ return make(); }
        var cut=Math.floor(w.length/2); q='أكمل الآية من سورة '+s.name+':\n'+w.slice(0,cut).join(' ')+' ...'; ans=w.slice(cut).join(' ');
        opts=[ans]; var tries=0; while(opts.length<4&&tries<50){ tries++; var s2=pick(S), t2=pick(s2.ayahs).split(' '); if(t2.length<6) continue; var c2=t2.slice(Math.floor(t2.length/2)).join(' '); if(opts.indexOf(c2)<0) opts.push(c2); }
      }
      return {q:q,opts:shuffle(opts.slice()),ans:ans,big:t===3};
    }
    function show1(){
      var m=make();
      var h=backBtn('المزيد')+'<div class="card" style="text-align:center"><div class="tiny">نتيجتك: '+ar(score.ok)+' صحيحة من '+ar(score.all)+'</div></div><div class="card"><div style="white-space:pre-line;font-size:'+(m.big?'20':'17')+'px;line-height:2">'+esc(m.q)+'</div></div>';
      m.opts.forEach(function(o,i){ h+='<div class="card" data-o="'+i+'" style="cursor:pointer;'+(m.big?'font-size:18px;line-height:2':'')+'">'+esc(ar(o))+'</div>'; });
      h+='<div id="qfb"></div>';
      view.innerHTML=h;
      var done=false;
      Array.prototype.forEach.call(view.querySelectorAll('[data-o]'),function(el){
        el.onclick=function(){
          if(done) return; done=true;
          var o=m.opts[parseInt(el.getAttribute('data-o'),10)], ok=(o===m.ans);
          score.all++; if(ok) score.ok++; save('quizscore',score);
          el.style.borderColor=ok?'#5fbf80':'#c0674a';
          if(!ok) Array.prototype.forEach.call(view.querySelectorAll('[data-o]'),function(e2){ if(m.opts[parseInt(e2.getAttribute('data-o'),10)]===m.ans) e2.style.borderColor='#5fbf80'; });
          document.getElementById('qfb').innerHTML='<div class="acts"><button class="btn" id="qn">'+(ok?'أحسنت! السؤال التالي':'الإجابة الصحيحة بالأخضر. السؤال التالي')+'</button></div>';
          document.getElementById('qn').onclick=show1;
        };
      });
    }
    show1();
  });
}

/* ---- zakat calculator ---- */
function zakatView(){
  hdr('حاسبة الزكاة');
  view.innerHTML=backBtn('المزيد')+'<div class="card"><div class="src">أدخل المبالغ بعملتك. الزكاة ٢٫٥٪ من المال الذي بلغ النصاب ومرّ عليه سنة هجرية. النصاب = ٨٥ جرام ذهب عيار ٢٤ (أو ٥٩٥ جرام فضة عند بعض العلماء). أدخل سعر جرام الذهب اليوم من مصدر موثوق، فالتطبيق بدون إنترنت ولا يعرف السعر.</div></div>'+
   [['gp','سعر جرام الذهب عيار ٢٤ اليوم'],['cash','النقد والمدخرات في البنك'],['gold','قيمة الذهب المدخر للاستثمار أو الزينة (عند من يرى زكاته)'],['trade','قيمة عروض التجارة'],['debt','الديون المستحقة عليك الآن']].map(function(f){
     return '<div class="card"><label class="tiny">'+f[1]+'</label><input id="z_'+f[0]+'" type="number" inputmode="decimal" class="sel" style="color:var(--text);margin-top:6px"></div>'; }).join('')+
   '<div class="acts"><button class="btn" id="zc">احسب</button></div><div id="zr"></div>';
  document.getElementById('zc').onclick=function(){
    function g(id){ return parseFloat(document.getElementById('z_'+id).value)||0; }
    var gp=g('gp'); if(gp<=0){ toast('أدخل سعر جرام الذهب'); return; }
    var nis=85*gp, total=g('cash')+g('gold')+g('trade')-g('debt'), z=total>=nis?total*0.025:0;
    document.getElementById('zr').innerHTML='<div class="card" style="text-align:center"><div class="tiny">النصاب الحالي</div><div style="font-size:20px;color:var(--gold)">'+ar(Math.round(nis).toLocaleString('en-US'))+'</div>'+
      '<div class="tiny" style="margin-top:8px">صافي مالك الزكوي</div><div style="font-size:20px">'+ar(Math.round(total).toLocaleString('en-US'))+'</div>'+
      '<div class="tiny" style="margin-top:8px">'+(z>0?'زكاتك المستحقة':'لم تبلغ النصاب، فلا زكاة عليك الآن')+'</div><div style="font-size:26px;color:var(--gold)">'+(z>0?ar(Math.round(z*100)/100):'٠')+'</div></div>'+
      '<div class="card"><div class="src">هذه حاسبة تقريبية. للتفاصيل (زكاة الأسهم والعقارات والديون) اسأل أهل العلم أو دار الإفتاء.</div></div>';
  };
}

/* ---- share ayah/hadith as image ---- */
function wrapLines(ctx,text,maxW){
  var words=text.split(' '), lines=[], cur='';
  words.forEach(function(w){ var t=cur?cur+' '+w:w; if(ctx.measureText(t).width>maxW&&cur){ lines.push(cur); cur=w; } else cur=t; });
  if(cur) lines.push(cur); return lines;
}
function shareImage(text,footer){
  var W=1080, pad=90, c=document.createElement('canvas'), ctx=c.getContext('2d');
  c.width=W; c.height=1350;
  var fs=text.length>260?40:(text.length>140?48:58), lines;
  ctx.direction='rtl'; ctx.font=fs+'px "Noto Naskh Arabic","Droid Arabic Naskh",serif';
  lines=wrapLines(ctx,text,W-pad*2);
  var lh=Math.round(fs*1.9), need=lines.length*lh+330;
  if(need>c.height) c.height=need;
  var H=c.height; ctx.direction='rtl';
  var g=ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,'#0b2b23'); g.addColorStop(1,'#08211b'); ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  ctx.strokeStyle='#d9b56b'; ctx.lineWidth=3; ctx.strokeRect(36,36,W-72,H-72);
  ctx.fillStyle='#d9b56b'; ctx.textAlign='center'; ctx.font='44px "Noto Naskh Arabic",serif'; ctx.fillText('﴿ ﴾'.replace('﴿ ﴾','۞'),W/2,130);
  ctx.fillStyle='#f3ede1'; ctx.font=fs+'px "Noto Naskh Arabic","Droid Arabic Naskh",serif';
  var y=(H-lines.length*lh)/2+lh/2; if(y<220) y=220;
  lines.forEach(function(l,i){ ctx.fillText(l,W/2,y+i*lh); });
  ctx.fillStyle='#d9b56b'; ctx.font='34px "Noto Naskh Arabic",serif'; ctx.fillText(footer,W/2,H-150);
  ctx.fillStyle='#93b0a5'; ctx.font='28px "Noto Naskh Arabic",serif'; ctx.fillText('منهاج النبوة',W/2,H-90);
  var data=c.toDataURL('image/png');
  if(window.AndroidBridge&&AndroidBridge.shareImage){ AndroidBridge.shareImage(data.split(',')[1],'minhaj_'+Date.now()); }
  else { var w=window.open(); if(w) w.document.write('<img src="'+data+'" style="max-width:100%">'); }
  return data;
}
window.__shareImage=shareImage;

/* ---- settings (theme + font) ---- */
function applyTheme(title){
  if(!localStorage.getItem('palette34')){if(!localStorage.getItem('theme'))localStorage.setItem('theme','dark');localStorage.setItem('palette34','1');}
  var t=localStorage.getItem('theme')||'colorful', r=document.documentElement.style;
  var palettes={
    colorful:{'--bg':'#0d1f1a','--bg2':'#11261f','--card':'#152e27','--card2':'#1b3830','--gold':'#c9ab74','--gold-dim':'#9c8352','--text':'#eee9de','--muted':'#a8b8a9','--line':'rgba(201,171,116,0.16)'},
    dark:{'--bg':'#0a1713','--bg2':'#0d1f1a','--card':'#122720','--card2':'#183029','--gold':'#c2a56f','--gold-dim':'#8f7a4d','--text':'#e8e3d8','--muted':'#9fb0a2','--line':'rgba(194,165,111,0.14)'},
    light:{'--bg':'#f7f3ea','--bg2':'#efe9dc','--card':'#fffdf8','--card2':'#f4eee1','--gold':'#8a6c33','--gold-dim':'#6f572a','--text':'#1f2b26','--muted':'#5c6a62','--line':'rgba(31,43,38,0.10)'}
  };
  var v=t==='light'?palettes.light:palettes.colorful;
  Object.keys(v).forEach(function(k){r.setProperty(k,v[k]);});
  r.setProperty('--glass', t==='light'?'rgba(255,253,248,0.72)':'rgba(17,38,31,0.62)');
  r.setProperty('--glass-strong', t==='light'?'rgba(255,253,248,0.9)':'rgba(13,31,26,0.86)');
  document.documentElement.setAttribute('data-theme', t==='light'?'light':'dark');
  var meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=t==='light'?'#f7f3ea':'#0b2b23';
}
function settingsView(){
  hdr('الإعدادات');
  var t=localStorage.getItem('theme')||'dark';
  view.innerHTML=backBtn('المزيد')+'<div class="card"><b>المظهر</b><div class="row2"><select id="th" class="sel" aria-label="المظهر"><option value="dark"'+(t!=='light'?' selected':'')+'>داكن</option><option value="light"'+(t==='light'?' selected':'')+'>فاتح</option></select></div></div>'+
   '<div class="card"><b>حجم خط القرآن</b><div class="row2"><input id="fz" type="range" min="18" max="40" step="2" value="'+QFS+'" style="flex:1"><span id="fzv">'+ar(QFS)+'</span></div></div>';
  var SB=window.AndroidBridge;
  view.insertAdjacentHTML('beforeend','<div class="card"><b>صوت بداية التطبيق</b><div class="src">عند فتح التطبيق يقول: صلِّ على النبي. يستخدم صوت العربية المثبّت على الجهاز بدون شبكة. لو لا يوجد صوت عربي محلي فلن يُسمع. الصوت يتبع مستوى الوسائط، ولم يُختبر على جهازك بعد.</div><button class="btn" id="startupToggle">'+(SB&&SB.startupVoiceEnabled&&SB.startupVoiceEnabled()?'إيقاف صوت البداية':'تفعيل صوت البداية')+'</button></div>');
  document.getElementById('startupToggle').onclick=function(){if(SB&&SB.setStartupVoice){SB.setStartupVoice(!SB.startupVoiceEnabled());settingsView();}else toast('متاح في تطبيق أندرويد');};
  document.getElementById('th').onchange=function(){ localStorage.setItem('theme',this.value); applyTheme(); };
  document.getElementById('fz').oninput=function(){ QFS=parseInt(this.value,10); localStorage.setItem('qfs',String(QFS)); applyFont(); document.getElementById('fzv').textContent=ar(QFS); };
  function optList(arr,cur){ var o=''; arr.forEach(function(x){ o+='<option value="'+x[0]+'"'+(String(x[0])===String(cur)?' selected':'')+'>'+x[1]+'</option>'; }); return o; }
  view.insertAdjacentHTML('beforeend','<div class="card"><b>الاسم في الشهادة</b><div class="row2"><input id="jnm" class="sel" value="'+esc(localStorage.getItem('jname')||'')+'" placeholder="اسمك كما تحبه"></div><button class="btn" id="jnms">حفظ الاسم</button></div>'+
   '<div class="card"><b>تكرار الآية ومدة التسميع</b><div class="row2"><select id="rpt" class="sel">'+optList([['1','التكرار: مرة'],['3','التكرار: ٣ مرات'],['5','التكرار: ٥ مرات'],['10','التكرار: ١٠ مرات']],localStorage.getItem('rep')||'3')+'</select><select id="trn" class="sel">'+optList([['30','التسميع: ٣٠ ثانية'],['60','التسميع: دقيقة'],['90','التسميع: دقيقة ونصف'],['120','التسميع: دقيقتان']],localStorage.getItem('turntime')||'60')+'</select></div><div class="src">التكرار يخص التلاوة المحفوظة على الجهاز. «دورك الآن» مهلة تسمّع فيها لنفسك داخل وضع الحفظ ثم تقارن، وليست تصحيحاً آلياً للتلاوة.</div></div>'+
   '<div class="card"><b>صوت الأزرار</b><div class="src">نقرة خفيفة عند الضغط. لا يغيّر صوت التلاوة ولا الأذان.</div><button class="btn" id="snd">'+(localStorage.getItem('clicksound')==='0'?'تفعيل صوت الأزرار':'إيقاف صوت الأزرار')+'</button></div>'+
   '<div class="card"><b>رحلة الحفظ</b><div class="src">نجوم السور، مسار الرحلة، وشهادات الأجزاء.</div><button class="btn" id="jgoto">افتح رحلة الحفظ</button></div>');
  document.getElementById('jnms').onclick=function(){ var v=(document.getElementById('jnm').value||'').trim(); if(v.length<2){ toast('اكتب اسماً من حرفين على الأقل'); return; } localStorage.setItem('jname',v); toast('تم حفظ الاسم'); };
  document.getElementById('rpt').onchange=function(){ localStorage.setItem('rep',this.value); };
  document.getElementById('trn').onchange=function(){ localStorage.setItem('turntime',this.value); };
  document.getElementById('snd').onclick=function(){ localStorage.setItem('clicksound',localStorage.getItem('clicksound')==='0'?'1':'0'); settingsView(); };
  document.getElementById('jgoto').onclick=function(){ show(journeyView); };
}


/* ---- Paradise hadiths (curated from the bundled books; grades from the source data) ---- */
function paradiseView(){
  hdr('أحاديث الجنة');
  view.innerHTML='<div class="loading">جارٍ التحميل…</div>';
  get('data/paradise.json').then(function(d){
    var cats=[['adhkar','أذكار توصل إلى الجنة'],['deeds','أعمال توصل إلى الجنة']];
    var out=backBtn('المزيد')+'<div class="card"><div class="src">أحاديث منتقاة من الكتب المضمنة في التطبيق. النص والدرجة كما في مصدر البيانات. ما في الصحيحين (البخاري ومسلم) صحيح بإجماع أهل العلم على صحة كتابيهما. ما في الترمذي وابن ماجه فدرجته كما وردت في المصدر. هذه الأحاديث ترغّب في الأعمال ولا تغني عن الفرائض وترك المحرمات، ودخول الجنة برحمة الله. الأرقام هي أرقام الكتب داخل التطبيق.</div></div>';
    cats.forEach(function(c){
      out+='<h2 class="sec">'+c[1]+'</h2>';
      d.items.forEach(function(x,i){
        if(x.c!==c[0]) return;
        var gs='';
        if(x.k==='bukhari'||x.k==='muslim') gs='<span class="chip ok">صحيح — '+(x.k==='bukhari'?'البخاري':'مسلم')+'</span>';
        else (x.g||[]).forEach(function(p){ var cls=/sahih|صحيح/i.test(p[1])?'ok':(/da.?if|ضعيف/i.test(p[1])?'bad':'warn'); gs+='<span class="chip '+cls+'">'+esc(p[0])+': '+esc(p[1])+'</span>'; });
        out+='<div class="card hadith"><div class="meta"><span>'+esc(x.book)+'</span><span>#'+esc(x.n)+'</span></div><b>'+esc(x.title)+'</b>'+
          '<div class="txt" style="margin-top:8px">'+esc(x.t)+'</div><div>'+gs+'</div>'+
          '<div class="acts"><button class="btn" data-cp="'+i+'">نسخ</button> <button class="btn" data-sh="'+i+'">مشاركة كصورة</button></div></div>';
      });
    });
    view.innerHTML=out;
    Array.prototype.forEach.call(view.querySelectorAll('[data-cp]'),function(b){ b.onclick=function(){ var x=d.items[parseInt(b.getAttribute('data-cp'),10)]; copyText(x.t+'\n('+x.book+')'); }; });
    Array.prototype.forEach.call(view.querySelectorAll('[data-sh]'),function(b){ b.onclick=function(){ var x=d.items[parseInt(b.getAttribute('data-sh'),10)]; var m=x.t.match(/["\u201c]([^"\u201d]{15,})["\u201d]/); shareImage(m?m[1].replace(/[\u200e\u200f]/g,'').trim():x.title, x.book+' — حديث '+ar(x.n)); }; });
  });
}




function duaTopics(){
 hdr('أدعية حسب الموضوع');
 var groups=[['الصلاة والعبادة',[13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,33,34]],['النوم والاستيقاظ',[2,29,30,31,32]],['الهم والخوف والدين',[35,36,37,38,40,42,43,44,46,47,127]],['المرض والمصيبة',[49,50,51,52,54,58,84,125,126]],['السفر والتنقل',[96,97,98,100,101,102,103,104,105,106]],['الطعام والصيام',[69,70,71,72,73,74,75,76,77]],['البيت واللباس',[3,4,5,6,7,8,9,10,11,12]],['الاستغفار والتسبيح',[45,108,130,131,132]]];
 var out=backBtn('المزيد')+'<div class="card"><div class="src">فهرس موضوعي لأبواب حصن المسلم الموجودة في التطبيق. النصوص والمراجع محفوظة كما في المصدر. هذا الفهرس ليس حصراً لكل الأدعية.</div></div>';
 groups.forEach(function(g,i){out+='<div class="card row" data-dg="'+i+'"><b>'+esc(g[0])+'</b><span>‹</span></div>';});view.innerHTML=out;
 Array.prototype.forEach.call(view.querySelectorAll('[data-dg]'),function(b){b.onclick=function(){var g=groups[parseInt(b.getAttribute('data-dg'),10)];show(function(){get('data/adhkar.json').then(function(d){hdr(g[0]);var h=backBtn();g[1].forEach(function(i){h+='<div class="card row" data-dc="'+i+'"><b>'+esc(d.cats[i].title)+'</b><span>‹</span></div>';});view.innerHTML=h;Array.prototype.forEach.call(view.querySelectorAll('[data-dc]'),function(el){el.onclick=function(){var n=parseInt(el.getAttribute('data-dc'),10);show(function(){adhkarCat(n);});};});});});};});
}


function etiquetteHome(){
 hdr('آداب المسلم');
 get('data/explained.json').then(function(d){
  var g=d.groups.filter(function(g){return g.id==='267';})[0];
  explainedList(d,g);hdr('آداب المسلم');
  view.insertAdjacentHTML('afterbegin','<div class="card"><b>آداب المسلم من السنة</b><div class="src">'+ar(g.ids.length)+' حديثاً في الآداب الشرعية، بنصوصها وشروحها ودرجاتها ومراجعها من HadeethEnc.com. يشمل السلام والكلام والطعام والسفر والنوم والزيارة واللباس وغيرها. النصوص كما وردت بالمصدر.</div></div>');
 });
}
function dhikrBank(){
 hdr('حصالة الأذكار');
 get('data/explained.json').then(function(d){
  var ids=['5516','5517','65905','65928','5402','4558'];
  var state=store('dhikrBank34',{}), out=backBtn('المزيد')+'<div class="card"><b>حصالة الأذكار</b><div class="src">تسجّل مرات الذكر التي تؤكد إتمامها بنفسك، وليست مجموعات المائة أو العشرة. افتح الدليل لتقرأ الذكر كاملاً.  لا عدد حسناتك. الأجر والقبول عند الله، ولا نضرب كل ضغطة ×١٠ ولا نضمن ثواباً لشخص. الأعداد والفضائل تُقرأ بشروطها في الحديث وشرحه.</div></div>';
  ids.forEach(function(id){var x=d.items.filter(function(x){return x.id===id;})[0];out+='<div class="card"><b>'+esc(x.title)+'</b><div class="src">المرات المسجلة: <span id="bank'+id+'">'+String(state[id]||0)+'</span></div><div class="acts" style="flex-wrap:wrap"><button class="btn" data-bank="'+id+'">أتممت مرة +١</button><button class="btn" data-undo="'+id+'">تراجع −١</button><button class="btn" data-merit="'+id+'">الفضل والدليل والشرح</button></div></div>';});
  view.innerHTML=out;
  function change(id,delta){state[id]=Math.max(0,(state[id]||0)+delta);save('dhikrBank34',state);document.getElementById('bank'+id).textContent=String(state[id]);}
  Array.prototype.forEach.call(view.querySelectorAll('[data-bank]'),function(b){b.onclick=function(){change(b.getAttribute('data-bank'),1);};});
  Array.prototype.forEach.call(view.querySelectorAll('[data-undo]'),function(b){b.onclick=function(){change(b.getAttribute('data-undo'),-1);};});
  Array.prototype.forEach.call(view.querySelectorAll('[data-merit]'),function(b){b.onclick=function(){var id=b.getAttribute('data-merit');show(function(){explainedDetail(d.items.filter(function(x){return x.id===id;})[0],d);});};});
 });
}


/* ---- righteousness: source categories, explicit love wording kept separate ---- */
function righteousnessHome(){
 hdr('أبواب البر');
 get('data/explained.json').then(function(d){
  var chosen=['273','274','277','511','282','278'];
  var loved=['3365','5797','5802'];
  var out=backBtn('المزيد')+'<div class="card"><b>أبواب البر والأعمال التي يحبها الله ورسوله</b><div class="src">كل باب يعرض أحاديثه ودرجتها وشرحها من موسوعة الأحاديث النبوية HadeethEnc.com دون تأليف شرح جديد. لا ننسب محبة عمل بعينه إلى الله أو رسوله إلا بالدليل؛ لذلك أفردنا النصوص الصريحة أدناه عن الفهرس العام لأبواب البر.</div></div><h2 class="sec">نصوص صريحة في الأعمال المحبوبة</h2>';
  loved.forEach(function(id){var x=d.items.filter(function(x){return x.id===id;})[0];out+=explainedRow(x);});
  out+='<h2 class="sec">أبواب البر، بحسب تصنيف المصدر</h2>';
  chosen.forEach(function(id){var g=d.groups.filter(function(g){return g.id===id;})[0];out+='<div class="card row" data-birr="'+id+'"><div class="t"><b>'+esc(g.title)+'</b><small>'+ar(g.ids.length)+' حديثاً مع الشرح والمراجع</small></div><span>‹</span></div>';});
  view.innerHTML=out;bindExplained(d);
  Array.prototype.forEach.call(view.querySelectorAll('[data-birr]'),function(b){b.onclick=function(){var id=b.getAttribute('data-birr'),g=d.groups.filter(function(g){return g.id===id;})[0];show(function(){explainedList(d,g);});};});
 });
}

/* ---- attributed, unchanged HadeethEnc selection ---- */
function explainedHome(){
 hdr('أحاديث مشروحة');
 get('data/explained.json').then(function(d){
  view.innerHTML=backBtn('المزيد')+'<div class="card"><b>موسوعة الأحاديث النبوية</b><div class="src">'+ar(d.items.length)+' حديثاً بشرحها ودرجتها وفوائدها كما وردت من HadeethEnc.com. محفوظة بدون إنترنت، بتاريخ '+esc(d.retrieved)+'. هذه مختارات وليست شرحاً لكل كتب الحديث. الأبواب قد تتداخل.</div><div class="src">الشرح والدرجة من المصدر، وليسا حكماً أو تأليفاً منا. لا يغني القسم عن سؤال أهل العلم في المسائل الخاصة.</div></div><div class="search"><input id="eq" placeholder="ابحث في النص والشرح"></div><div id="egroups"></div><div id="eresults"></div>';
  var groups='';d.groups.forEach(function(g,i){groups+='<div class="card row" data-eg="'+i+'"><b>'+esc(g.title)+'</b><span>'+ar(g.ids.length)+'</span></div>';});
  document.getElementById('egroups').innerHTML=groups;
  Array.prototype.forEach.call(view.querySelectorAll('[data-eg]'),function(b){b.onclick=function(){var g=d.groups[parseInt(b.getAttribute('data-eg'),10)];show(function(){explainedList(d,g);});};});
  document.getElementById('eq').oninput=function(){var q=norm(this.value.trim()), out='';if(q.length<3){document.getElementById('eresults').innerHTML='';return;}d.items.filter(function(x){return norm(x.hadeeth+' '+x.explanation).indexOf(q)>=0;}).slice(0,60).forEach(function(x){out+=explainedRow(x);});document.getElementById('eresults').innerHTML=out||'<div class="empty">لا نتائج</div>';bindExplained(d);};
 });
}
function explainedRow(x){return '<div class="card row" data-ex="'+esc(x.id)+'"><div class="t"><b>'+esc(x.title)+'</b><small>'+esc(x.grade)+' • '+esc(x.attribution)+'</small></div><span>‹</span></div>';}
function bindExplained(d){Array.prototype.forEach.call(view.querySelectorAll('[data-ex]'),function(b){b.onclick=function(){var id=b.getAttribute('data-ex');var x=d.items.filter(function(x){return x.id===id;})[0];show(function(){explainedDetail(x,d);});};});}
function explainedList(d,g){
 hdr(g.title);var out=backBtn()+'<h2 class="sec">'+esc(g.title)+'</h2>';
 d.items.forEach(function(x){if(g.ids.indexOf(x.id)>=0)out+=explainedRow(x);});view.innerHTML=out;bindExplained(d);
}
function explainedDetail(x,d){
  if(!inShow) histRecord(function(){ explainedDetail(x,d); }, '#/explained/'+x.id);
 hdr('الحديث وشرحه');
 var out=backBtn()+'<h2 class="sec">'+esc(x.title)+'</h2><div class="card hadith"><div class="txt" style="white-space:pre-wrap">'+esc(x.hadeeth)+'</div><div class="src">درجة الحديث كما في المصدر: '+esc(x.grade)+' • '+esc(x.attribution)+'</div></div><div class="card"><b>الشرح من المصدر</b><div class="txt" style="white-space:pre-wrap;line-height:2">'+esc(x.explanation)+'</div></div>';
 if(x.hints&&x.hints.length){out+='<div class="card"><b>الفوائد من المصدر</b>';x.hints.forEach(function(h){out+='<p style="line-height:2">'+esc(h)+'</p>';});out+='</div>';}
 if(x.words_meanings&&x.words_meanings.length){out+='<div class="card"><b>معاني الكلمات من المصدر</b>';x.words_meanings.forEach(function(w){out+='<p>'+esc(w.word)+': '+esc(w.meaning)+'</p>';});out+='</div>';}
 out+='<div class="card"><b>المراجع كما وردت</b><div class="src" style="white-space:pre-wrap">'+esc(x.reference)+'</div><div class="src">موسوعة الأحاديث النبوية HadeethEnc.com • رقم '+esc(x.id)+' • نسخة محفوظة '+esc(d.retrieved)+'</div><button class="btn" id="exsource">فتح بيانات المصدر بالإنترنت</button></div>';
 view.innerHTML=out;document.getElementById('exsource').onclick=function(){var u='https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id='+encodeURIComponent(x.id);if(window.AndroidBridge)window.AndroidBridge.openUrl(u);else window.open(u,'_blank');};
}

/* ---- native opt-in reminders, bounded 14-day schedule ---- */
function reminderView(){
 hdr('التنبيهات والودجت');
 var B=window.AndroidBridge, s=prayerSettings(), c=CITIES[s.city], st=B&&B.reminderStatus?B.reminderStatus():'browser';
 var labels={off:'غير مفعّلة',permission:'تحتاج إذن الإشعارات',approx:'مفعّلة بتوقيت تقريبي، تحتاج إذن المنبهات للدقة',exact:'مفعّلة بإذن المنبهات',browser:'متاحة داخل تطبيق أندرويد فقط'};
 view.innerHTML=backBtn('المزيد')+'<div class="card"><b>تذكير الصلاة والأذكار</b><div class="src">المدينة: '+esc(c[0])+'، طريقة الحساب: '+esc(METHODS[s.method].n)+'</div><div class="src">الحالة: '+esc(labels[st]||st)+'</div><div class="src">الأذان التلقائي يعمل على مستوى صوت المنبه اللي تظبطه من زر الضبط، بدون تغيير وضع الرنين أو الصامت. التنبيهات الأخرى بصوت إشعار النظام فقط. الصوت يتبع مستوى صوت المنبه ولا يرفع مستوى الصوت تلقائياً. يحتاج إذن الإشعارات، وقد تؤخره قيود البطارية. عند تغيير المدينة أو طريقة الحساب جدّد الجدول. لن نطلب استثناء البطارية تلقائياً.</div><div class="src">يُنشأ جدول ٢١ يوماً: الصلوات الخمس، وتذكير الأذكار بعد الفجر وبعد العصر. افتح الصفحة وجدّده قبل انتهائه. لن تستمر التنبيهات بعد نهاية الجدول دون تجديد.</div><div class="src" id="rdates"></div><div class="acts" style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn" id="rperm">١. السماح بالإشعارات</button> <button class="btn" id="rexact">٢. إذن المنبهات الدقيقة</button> <button class="btn" id="renable">٣. إنشاء / تجديد جدول ٢١ يوماً</button> <button class="btn" id="rtest">اختبار إشعار بعد ١٠ ثوانٍ</button> <button class="btn" id="rstop">إيقاف التنبيهات</button></div></div><div class="card"><b>تنبيه قبل الأذان</b><div class="src">إشعار قبل الموعد بعشر دقائق. التطبيق لا يغيّر وضع الرنين ولا يحوّل الموبايل للصامت.</div><button class="btn" id="rpre">'+(localStorage.getItem('preadhan')==='1'?'إيقاف التنبيه المبكر':'تفعيل التنبيه المبكر')+'</button></div><div class="card"><b>ودجت آية اليوم</b><div class="src">اضغط مطولاً على شاشة الموبايل الرئيسية، ثم الأدوات / Widgets، ثم منهاج النبوة. يعرض آية قصيرة من نص القرآن المرفق. اضغط عليه لفتح السورة. التحديث دوري وقد يؤخره النظام، ولا يحتاج إنترنت.</div></div><div class="card"><div class="src">ميزة تجريبية لم تُختبر بعد على موبايل حقيقي. لا تعتمد عليها وحدها حتى تتأكد من وصول إشعار الاختبار والتنبيهات مع إغلاق التطبيق. تشغيل الأذان بالخلفية لم يُختبر على جهاز حقيقي. تذكير الصيام لم يُضف بعد.</div></div>';
 view.innerHTML+='<div class="card"><b>صوت الأذان (تجريبي)</b><div class="src">تسجيل من Wikimedia Commons برخصة CC0. تسجيل واحد عام، ليس تسجيلاً خاصاً بالفجر. لو الصوت منخفض استخدم زر ضبط الصوت لرفع مستوى المنبه تدريجياً. هذا يغيّر مستوى منبهات الجهاز أيضاً، وليس صوت الوسائط. انتبه لسماعات الأذن. اسمعه وراجع ألفاظه قبل تفعيله؛ لم تُعتمد دقة الأداء بمراجعة بشرية. يحتاج جدول تنبيهات جديد وأذونات النظام. لا تعتمد عليه وحده حتى تجربه مع إغلاق التطبيق.</div><div class="acts" style="flex-wrap:wrap"><button class="btn" id="avol">رفع / ضبط صوت الأذان</button><button class="btn" id="aplay">اسمع الأذان الآن</button><button class="btn" id="astop">إيقاف الصوت</button><button class="btn" id="atoggle">'+(B&&B.adhanEnabled&&B.adhanEnabled()?'إيقاف الأذان التلقائي':'تفعيل الأذان التلقائي')+'</button></div></div>';
 document.getElementById('avol').onclick=function(){if(B&&B.adhanVolumeDialog)B.adhanVolumeDialog();else toast('ضبط صوت المنبه متاح في أندرويد');};
 document.getElementById('aplay').onclick=function(){if(B&&B.playAdhan)B.playAdhan();else toast('متاح في تطبيق أندرويد');};
 document.getElementById('astop').onclick=function(){if(B&&B.stopAdhan)B.stopAdhan();};
 function adhanOn(){ return !!(B&&B.adhanEnabled&&B.adhanEnabled()); }
 document.getElementById('atoggle').textContent=adhanOn()?'إيقاف الأذان التلقائي':'مراجعة وتفعيل الأذان التلقائي';
 document.getElementById('atoggle').onclick=function(){
   if(!B||!B.setAdhan){ toast('متاح داخل تطبيق أندرويد'); return; }
   if(adhanOn()){ B.setAdhan(false); toast('تم إيقاف الأذان التلقائي'); reminderView(); return; }
   openSheet('قبل تفعيل الأذان التلقائي',
     'الأذان التلقائي هيشتغل في مواعيد الصلاة على مستوى صوت المنبه اللي تظبطه. راجعه الأول وقرر بنفسك.',
     'التسجيل من Wikimedia Commons برخصة CC0. تسجيل واحد عام وليس خاصاً بالفجر، وألفاظه لم تُعتمد بمراجعة بشرية. التشغيل التلقائي والتطبيق مقفول لم يُختبر على جهاز حقيقي بعد، ويحتاج إذن الإشعارات وإذن المنبهات الدقيقة، والجدول لازم يتجدد كل ٢١ يوماً. التطبيق لا يغيّر وضع الرنين أو الصامت.',
     [{label:'اسمع التسجيل',fn:function(){ if(B&&B.playAdhan)B.playAdhan(); }},
      {label:'سمعته وموافق، فعّل',fn:function(){ B.setAdhan(true); document.getElementById('sheet').classList.add('hidden'); toast('تم تفعيل الأذان التلقائي، جدّد الجدول'); reminderView(); }}]);
 };
 var last=store('reminderEnd32',''); document.getElementById('rdates').textContent=last?'آخر جدول حتى: '+last:'';
 function nativeOK(){if(!B||!B.scheduleReminders){toast('متاح داخل تطبيق أندرويد فقط');return false;}return true;}
 document.getElementById('rperm').onclick=function(){if(nativeOK()) B.requestReminderPermission();};
 document.getElementById('rexact').onclick=function(){if(nativeOK()) B.openExactPermission();};
 document.getElementById('renable').onclick=function(){
  if(!nativeOK()) return;
  var ev=makeReminderEvents(new Date(),s,localStorage.getItem('preadhan')==='1');
  var result=B.scheduleReminders(JSON.stringify(ev));
  save('reminderEnd32',new Date(ev[ev.length-1].at).toLocaleString('ar-EG'));
  toast(result==='error'?'تعذر إنشاء الجدول':'تم حفظ الجدول، راجع الحالة والأذونات'); reminderView();
 };
 document.getElementById('rpre').onclick=function(){ localStorage.setItem('preadhan',localStorage.getItem('preadhan')==='1'?'0':'1'); toast('جدّد الجدول لتطبيق التغيير'); reminderView(); };
 document.getElementById('rtest').onclick=function(){
  if(!nativeOK()) return;
  B.testReminder();toast('أغلق التطبيق وانتظر، بدون إذن المنبهات قد يتأخر الاختبار');
 };
 document.getElementById('rstop').onclick=function(){if(nativeOK()){B.cancelReminders();save('reminderEnd32','');reminderView();}};
}
function makeReminderEvents(start,s,pre){
 var c=CITIES[s.city], ev=[], now=start.getTime();
 for(var d=0;d<21;d++){
  var dt=new Date(start.getFullYear(),start.getMonth(),start.getDate()+d,12), pt=prayerTimes(dt,c[1],c[2],c[3],s.method);
  var off=tzOffsetHours(c[3],new Date(Date.UTC(dt.getFullYear(),dt.getMonth(),dt.getDate(),12)));
  ['fajr','dhuhr','asr','maghrib','isha'].forEach(function(k){
   if(!isFinite(pt[k]))return;
   var at=Date.UTC(dt.getFullYear(),dt.getMonth(),dt.getDate())+Math.round(pt[k]*60)*60000-off*3600000;
   var name=PNAMES.filter(function(p){return p[0]===k;})[0][1];
   if(pre&&at-600000>now) ev.push({at:at-600000,title:'الصلاة بعد عشر دقائق',body:'موعد صلاة '+name+' بعد عشر دقائق، استعد للصلاة.'});
   if(at>now) ev.push({at:at,title:'موعد صلاة '+name,body:c[0]+'، موعد محسوب فلكياً. تحقق من تقويم مسجدك.',adhan:true});
   if((k==='fajr'||k==='asr')&&at+600000>now) ev.push({at:at+600000,title:k==='fajr'?'تذكير أذكار الصباح':'تذكير أذكار المساء',body:'افتح قسم الأذكار في منهاج النبوة.'});
  });
 }
 ev.sort(function(a,b){return a.at-b.at;});return ev;
}

/* ====== MEMORIZATION JOURNEY (v4.0) ====== */
var QD=null, JD=null;
function loadQ(){ if(QD) return Promise.resolve(QD); return get('data/quran.json').then(function(d){QD=d;return d;}); }
function loadJ(){ if(JD) return Promise.resolve(JD); return get('data/juz.json').then(function(d){JD=d;return d;}).catch(function(){JD={juz:[]};return JD;}); }
function memStats(){
  var m=memGet(), per={}, total=0, done=0, part=0;
  QD.surahs.forEach(function(S){
    var arr=(m[S.n]||[]).filter(function(a){return a>=1&&a<=S.ayahs.length;});
    var set={}; arr.forEach(function(a){set[a]=1;});
    per[S.n]={done:arr.length,total:S.ayahs.length,set:set};
    total+=arr.length;
    if(arr.length>=S.ayahs.length) done++; else if(arr.length>0) part++;
  });
  return {per:per,ayahs:total,surahs:done,partial:part,all:6236};
}
function juzStats(st){
  var out=[];
  ((JD&&JD.juz)||[]).forEach(function(J){
    var tot=0, dn=0;
    J.parts.forEach(function(p){
      var S=QD.surahs[p[0]-1]; if(!S) return;
      var P=st.per[p[0]]||{set:{}};
      for(var a=p[1];a<=p[2]&&a<=S.ayahs.length;a++){ tot++; if(P.set[a]) dn++; }
    });
    out.push({n:J.n,total:tot,done:dn,pct:tot?Math.round(dn*100/tot):0,parts:J.parts});
  });
  return out;
}
function journeyMap(st){
  var cols=6, gx=54, gy=52, pad=18, W=pad*2+(cols-1)*gx, rows=Math.ceil(114/cols), H=pad*2+(rows-1)*gy;
  var pos=[];
  for(var i=0;i<114;i++){ var r=Math.floor(i/cols), c=i%cols; if(r%2) c=cols-1-c; pos.push([pad+c*gx, pad+r*gy]); }
  var seg='';
  for(var i=0;i<113;i++){
    var a=pos[i], b=pos[i+1], full=st.per[i+1].done>=st.per[i+1].total;
    seg+='<line x1="'+a[0]+'" y1="'+a[1]+'" x2="'+b[0]+'" y2="'+b[1]+'" stroke="'+(full?'#d9b56b':'rgba(217,181,107,.25)')+'" stroke-width="2.2" stroke-linecap="round"/>';
  }
  var nodes='';
  for(var i=0;i<114;i++){
    var n=i+1, p=st.per[n], full=p.done>=p.total, part=p.done>0;
    var fill=full?'#d9b56b':'var(--card2)', stroke=full?'#f0d79a':(part?'#d9b56b':'rgba(217,181,107,.35)'), sw=full?1.6:(part?2.2:1.4);
    nodes+='<g class="jn" data-s="'+n+'"><title>سورة '+n+'</title><circle cx="'+pos[i][0]+'" cy="'+pos[i][1]+'" r="15" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>'+
      '<text x="'+pos[i][0]+'" y="'+(pos[i][1]+4)+'" text-anchor="middle" font-size="11" font-family="system-ui,sans-serif" fill="'+(full?'#20323a':'var(--muted)')+'">'+ar(n)+'</text></g>';
  }
  return '<svg class="jmap" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="xMidYMin meet" role="img" aria-label="خريطة السور">'+seg+nodes+'</svg>';
}
function journeyView(){
  hdr('رحلة الحفظ');
  view.innerHTML='<div class="loading">جارٍ التحميل…</div>';
  Promise.all([loadQ(),loadJ()]).then(function(){
    var st=memStats(), js=juzStats(st);
    var next=null;
    QD.surahs.some(function(S){ var p=st.per[S.n]; if(p.done<p.total){ next=S; return true; } });
    var pct=(st.ayahs*100/6236);
    var out=backBtn('المزيد')+
      '<div class="card"><b>رحلتك مع الحفظ</b>'+
      '<div class="jstats"><div><b>'+ar(st.surahs)+'</b><small>سورة كاملة</small></div><div><b>'+ar(st.ayahs)+'</b><small>آية محفوظة</small></div><div><b>'+ar(Math.round(pct))+'٪</b><small>من القرآن</small></div></div>'+
      '<div class="bar"><i style="width:'+pct.toFixed(1)+'%"></i></div>'+
      '<div class="src">تعلّم كل آية تحفظها من زر «تم الحفظ» داخل السورة، والنجمة تبقى فضية حتى تكمل السورة فتتحول ذهبية. التقييم بيدك: التطبيق لا يستمع لصوتك ولا يصحح التلاوة.</div>'+
      (next?'<div class="acts"><button class="btn" id="jnext">تابع من سورة '+esc(next.name)+'</button></div>':'<div class="src">أتممت السور كلها. جعلها الله في ميزانك.</div>')+
      '</div>'+
      '<div class="card"><b>مسار الرحلة</b><div class="src">من الفاتحة إلى الناس. اضغط أي سورة لتفتح حفظها.</div><div id="jmap">'+journeyMap(st)+'</div></div>'+
      '<div class="card"><b>الأجزاء والشهادات</b><div class="src">حدود الأجزاء مطابقة للمصحف. لما يكتمل الجزء تفتح شهادة باسمك تطبعها أو تحفظها PDF.</div><div id="jlist"></div></div>'+
      '<div id="jrem"></div>';
    view.innerHTML=out;
    Array.prototype.forEach.call(view.querySelectorAll('.jn'),function(g){ g.onclick=function(){ show(function(){ memView(parseInt(g.getAttribute('data-s'),10)); }); }; });
    if(next) document.getElementById('jnext').onclick=function(){ show(function(){ memView(next.n); }); };
    var jl='';
    js.forEach(function(j){
      jl+='<div class="jrow"><div class="jt"><b>الجزء '+ar(j.n)+'</b><small>'+ar(j.done)+' من '+ar(j.total)+' آية</small></div><div class="bar"><i style="width:'+j.pct+'%"></i></div><div class="jp">'+ar(j.pct)+'٪</div>'+
        (j.pct>=100?'<button class="btn" data-cert="'+j.n+'">الشهادة</button>':'')+'</div>';
    });
    document.getElementById('jlist').innerHTML=jl;
    Array.prototype.forEach.call(view.querySelectorAll('[data-cert]'),function(b){ b.onclick=function(){ show(function(){ certView(parseInt(b.getAttribute('data-cert'),10)); }); }; });
    memRemCard(document.getElementById('jrem'));
  }).catch(function(){ view.innerHTML='<div class="empty">تعذر تحميل بيانات الرحلة</div>'; });
}
function memRemCard(el){
  var r=store('memrem',{on:false,mode:'daily',day:5,hour:6,min:0});
  var B=window.AndroidBridge;
  var st=B&&B.memReminderStatus?B.memReminderStatus():'browser';
  var hours='', mins='', days='';
  for(var h=0;h<24;h++) hours+='<option value="'+h+'"'+(h===r.hour?' selected':'')+'>'+ar(two(h))+':00</option>';
  [0,15,30,45].forEach(function(m){ mins+='<option value="'+m+'"'+(m===r.min?' selected':'')+'>'+ar(two(m))+'</option>'; });
  ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'].forEach(function(d,i){ days+='<option value="'+i+'"'+(i===r.day?' selected':'')+'>'+d+'</option>'; });
  el.innerHTML='<div class="card"><b>منبه الحفظ</b><div class="src">تذكير ثابت للحفظ، كل يوم أو يوم واحد في الأسبوع. إشعار من النظام بدون إنترنت. '+
    (st==='browser'?'متاح داخل تطبيق أندرويد فقط.':'الحالة: '+(st==='off'?'غير مفعّل':'مفعّل'))+
    ' التطبيق لا يغيّر وضع الرنين أو الصامت، ولا يفتح نفسه.</div>'+
    '<div class="row2"><select id="mrmode" class="sel"><option value="daily"'+(r.mode==='daily'?' selected':'')+'>كل يوم</option><option value="weekly"'+(r.mode==='weekly'?' selected':'')+'>يوم واحد في الأسبوع</option></select>'+
    '<select id="mrday" class="sel"'+(r.mode==='weekly'?'':' style="display:none"')+'>'+days+'</select></div>'+
    '<div class="row2"><select id="mrh" class="sel">'+hours+'</select><select id="mrm" class="sel">'+mins+'</select></div>'+
    '<div class="acts"><button class="btn" id="mron">تشغيل التذكير</button><button class="btn" id="mroff">إيقاف</button></div></div>';
  document.getElementById('mrmode').onchange=function(){ document.getElementById('mrday').style.display=this.value==='weekly'?'':'none'; };
  function read(){
    var mode=document.getElementById('mrmode').value;
    var o={on:true,mode:mode,day:parseInt(document.getElementById('mrday').value,10),hour:parseInt(document.getElementById('mrh').value,10),min:parseInt(document.getElementById('mrm').value,10)};
    save('memrem',o); return o;
  }
  document.getElementById('mron').onclick=function(){
    var o=read();
    if(!B||!B.setMemReminder){ toast('التذكير متاح داخل تطبيق أندرويد'); return; }
    var day=o.mode==='weekly'?o.day+1:-1;
    var res=B.setMemReminder(day,o.hour,o.min);
    toast(res&&res.indexOf('off')===0?'تعذر تشغيل التذكير':'تم تشغيل تذكير الحفظ');
    memRemCard(el);
  };
  document.getElementById('mroff').onclick=function(){
    save('memrem',{on:false,mode:'daily',day:5,hour:6,min:0});
    if(B&&B.cancelMemReminder) B.cancelMemReminder();
    toast('تم إيقاف تذكير الحفظ'); memRemCard(el);
  };
}
function certView(jn){
  Promise.all([loadQ(),loadJ()]).then(function(){
    var st=memStats(), js=juzStats(st), j=null;
    js.forEach(function(x){ if(x.n===jn) j=x; });
    if(!j){ view.innerHTML='<div class="empty">الجزء غير موجود</div>'; return; }
    var name=localStorage.getItem('jname')||'';
    var p0=j.parts[0], S0=QD.surahs[p0[0]-1];
    hdr('شهادة الجزء '+ar(jn));
    var out=backBtn('رحلة الحفظ');
    if(!name){
      out+='<div class="card"><b>اكتب اسمك على الشهادة</b><div class="row2"><input id="cname" class="sel" placeholder="الاسم كما تحبه أن يظهر" value=""></div><button class="btn" id="csave">حفظ الاسم</button></div>';
    }
    out+='<div class="cert" id="cert"><div class="cert-in">'+
      '<div class="cert-top">✦</div>'+
      '<div class="cert-t1">شهادة تقدير</div>'+
      '<div class="cert-t2">تُمنح إلى</div>'+
      '<div class="cert-name">'+(name?esc(name):'—')+'</div>'+
      '<div class="cert-body">لإتمام حفظ الجزء '+ar(jn)+' من القرآن الكريم</div>'+
      '<div class="cert-sub">يبدأ من سورة '+esc(S0.name)+' — الآية '+ar(p0[1])+'</div>'+
      '<div class="cert-date">'+esc(hijriStr(new Date()))+'</div>'+
      '<div class="cert-foot">منهاج النبوة • شهادة تشجيع شخصية، وليست إجازة أو سنداً قرآنياً</div>'+
      '</div></div>'+
      '<div class="acts" style="flex-wrap:wrap"><button class="btn" id="cprint">طباعة / حفظ PDF</button><button class="btn" id="cshare">مشاركة كصورة</button></div>'+
      '<div class="src">الطباعة تفتح نافذة الطباعة في أندرويد، ومنها «حفظ كـ PDF». الشهادة داخل التطبيق فقط، وتُحفظ صورتُها في معرض الجهاز عند المشاركة.</div>';
    view.innerHTML=out;
    if(!name){
      document.getElementById('csave').onclick=function(){
        var v=(document.getElementById('cname').value||'').trim();
        if(v.length<2){ toast('اكتب اسماً من حرفين على الأقل'); return; }
        localStorage.setItem('jname',v); certView(jn);
      };
    }
    document.getElementById('cprint').onclick=function(){
      if(window.AndroidBridge&&AndroidBridge.printPage) AndroidBridge.printPage(); else if(window.print){ window.print(); } else { toast('الطباعة غير متاحة هنا'); }
    };
    document.getElementById('cshare').onclick=function(){ shareCert(localStorage.getItem('jname')||'—',jn,j.parts[0],S0.name); };
  });
}
function shareCert(name,jn,part,sname){
  var W=1080, H=1400, c=document.createElement('canvas'), ctx=c.getContext('2d');
  c.width=W; c.height=H; ctx.direction='rtl';
  var g=ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,'#0b2b23'); g.addColorStop(1,'#08211b');
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  ctx.strokeStyle='#d9b56b'; ctx.lineWidth=6; ctx.strokeRect(48,48,W-96,H-96);
  ctx.strokeStyle='rgba(217,181,107,.5)'; ctx.lineWidth=2; ctx.strokeRect(70,70,W-140,H-140);
  ctx.textAlign='center'; ctx.fillStyle='#f0d79a'; ctx.font='40px "Noto Naskh Arabic",serif'; ctx.fillText('✦',W/2,190);
  ctx.font='62px "Noto Naskh Arabic",serif'; ctx.fillText('شهادة تقدير',W/2,300);
  ctx.fillStyle='#93b0a5'; ctx.font='32px "Noto Naskh Arabic",serif'; ctx.fillText('تُمنح إلى',W/2,380);
  ctx.fillStyle='#f3ede1'; ctx.font='70px "Noto Naskh Arabic",serif'; ctx.fillText(name,W/2,490);
  ctx.strokeStyle='#d9b56b'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(300,540); ctx.lineTo(W-300,540); ctx.stroke();
  ctx.fillStyle='#f3ede1'; ctx.font='40px "Noto Naskh Arabic",serif'; ctx.fillText('لإتمام حفظ الجزء '+ar(jn)+' من القرآن الكريم',W/2,640);
  ctx.fillStyle='#93b0a5'; ctx.font='30px "Noto Naskh Arabic",serif'; ctx.fillText('يبدأ من سورة '+sname+' — الآية '+ar(part[1]),W/2,710);
  ctx.fillStyle='#f0d79a'; ctx.font='34px "Noto Naskh Arabic",serif'; ctx.fillText(hijriStr(new Date()),W/2,900);
  ctx.fillStyle='#93b0a5'; ctx.font='26px "Noto Naskh Arabic",serif'; ctx.fillText('شهادة تشجيع شخصية، وليست إجازة أو سنداً قرآنياً',W/2,H-160);
  ctx.fillStyle='#d9b56b'; ctx.font='30px "Noto Naskh Arabic",serif'; ctx.fillText('منهاج النبوة',W/2,H-100);
  var data=c.toDataURL('image/png');
  if(window.AndroidBridge&&AndroidBridge.shareImage){ AndroidBridge.shareImage(data.split(',')[1],'minhaj_cert_'+Date.now()); }
  else { var w=window.open(); if(w) w.document.write('<img src="'+data+'" style="max-width:100%">'); }
}
/* ---- button tick + open tracking ---- */
var actx=null;
function tick(){
  if(localStorage.getItem('clicksound')==='0') return;
  try{
    actx=actx||new (window.AudioContext||window.webkitAudioContext)();
    var o=actx.createOscillator(), g=actx.createGain();
    o.type='sine'; o.frequency.value=760; g.gain.value=0.035;
    o.connect(g); g.connect(actx.destination); o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime+0.05); o.stop(actx.currentTime+0.06);
  }catch(e){}
}
document.addEventListener('click',function(e){
  var t=e.target;
  if(t&&t.closest&&t.closest('button,.btn,.tab,.home-shortcut,.row,[data-home]')) tick();
},true);
try{
  var __lo=parseInt(localStorage.getItem('lastopen')||'0',10)||0;
  window.__openGap=Date.now()-__lo;
  localStorage.setItem('lastopen',String(Date.now()));
}catch(e){ window.__openGap=0; }

/* ---- hub ---- */
var TOOLS=[
 ['أحاديث الجنة','أذكار وأعمال بأحاديث صحيحة ومصادرها',paradiseView],
 ['مواقيت الصلاة','حسب مدينتك، بدون إنترنت',prayerView],['اتجاه القبلة','بوصلة وزاوية من مدينتك',qiblaView],
 ['المسبحة','عداد أذكار بأهداف',tasbeehView],['الورد والختمة','خطة وتقدم وإحصائيات',wirdView],
 ['الإشارات المرجعية','آياتك المحفوظة',bookmarksView],['بحث في القرآن','بالكلمة',qsearchView],
 ['التقويم الهجري','مناسبات وأيام الصيام',calView],['اختبر نفسك','أسئلة من القرآن',quizView],
 ['حاسبة الزكاة','بالنصاب وسعر الذهب',zakatView],['الإعدادات','المظهر وحجم الخط',settingsView],
 ['الأربعون النووية','نص الأحاديث، دون شرح مضاف',function(){bookView('nawawi');}],
 ['أذكار بعد الصلاة','من حصن المسلم، مع المراجع',function(){adhkarCat(26);}],
 ['أذكار النوم','من حصن المسلم، مع مراجع الباب وتعليقاته',function(){adhkarCat(29);}],
 ['أذكار الاستيقاظ','من حصن المسلم، مع مراجع الباب وتعليقاته',function(){adhkarCat(2);}],
 ['التنبيهات والودجت','تجريبي: إعداد الإشعارات وودجت آية اليوم',reminderView],
 ['أحاديث مشروحة','١١٧٩ حديثاً بشرح ودرجة من HadeethEnc',explainedHome],
 ['أدعية حسب الموضوع','فهرس موضوعي لأبواب حصن المسلم',duaTopics],
 ['آداب المسلم','٢٩٧ حديثاً وشرحها من موسوعة الأحاديث النبوية',etiquetteHome],
 ['حصالة الأذكار','عدّ الأذكار مع فضلها ودليلها، بدون تقدير للحسنات',dhikrBank],
 ['أبواب البر','الأعمال المحبوبة وفضائل الأعمال بالدليل والشرح',righteousnessHome],
 ['رحلة الحفظ','نجوم السور ومسار الرحلة وشهادات الأجزاء',journeyView]
];
function moreHome(){
  hdr('منهاج النبوة');
  var out=(location.protocol==='file:')?'':'<div class="card"><b>تحميل تطبيق منهاج (APK)</b>'+
    '<div class="src">نسخة أندرويد من الموقع نفسه. النصوص والسور والتنقل والتفسير تعمل بدون إنترنت، والصوت (التلاوة وتفسير الشعراوي) يحتاج اتصالاً. التنزيل من Google Drive، والتثبيت يدوي خارج المتجر.</div>'+
    '<div class="acts"><button class="btn" id="dlapk">تحميل ملف APK (11 ميجا)</button></div></div>';
  if(location.protocol==='file:') out='';
  TOOLS.forEach(function(x,i){ out+='<div class="card row" data-i="'+i+'"><div class="num">'+ar(i+1)+'</div><div class="t"><b>'+esc(x[0])+'</b><small>'+esc(x[1])+'</small></div><span class="chev">‹</span></div>'; });
  view.innerHTML=out;
  Array.prototype.forEach.call(view.querySelectorAll('[data-i]'),function(el){
    el.onclick=function(){ var f=TOOLS[parseInt(el.getAttribute('data-i'),10)][2]; show(f); };
  });
  var dl=document.getElementById('dlapk');
  if(dl) dl.onclick=function(){ window.open(APK_URL,'_blank','noopener'); };
}
applyTheme();

})();
