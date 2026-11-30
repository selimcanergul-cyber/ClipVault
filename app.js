"use strict";
const $=s=>document.querySelector(s), MAX=300, MAX_LEN=100000, APP=!!window.clipvault;
let S={v:2,clips:[],set:{filter:true,watch:APP,lang:"tr"}}, F={view:"all",tag:null,q:""}, last="";

/* Depolama katmanı. Şimdilik düz (şifresiz) localStorage. Şifreli depolamaya geçerken yalnızca bu nesne
   değişir (ör. ana süreçte Electron safeStorage ile, preload'a load/save IPC'si eklenerek); arayüz kodu
   zaten async çağırdığı için aynı kalır. Şema sürümü (v) ileride geçiş (migrate) için tutulur. */
const Store={
  KEY:"clipvault:v1",
  async load(){try{const r=localStorage.getItem(this.KEY);return r?this.migrate(JSON.parse(r)):null}catch(e){return null}},
  async save(d){try{localStorage.setItem(this.KEY,JSON.stringify(d));return true}catch(e){return false}},
  migrate(d){return d&&typeof d==="object"?d:null}
};

const SENSITIVE_EN={
  "özel anahtar":"private key","AWS anahtarı":"AWS key","Stripe anahtarı":"Stripe key",
  "API anahtarı":"API key","Google API anahtarı":"Google API key",
  "kimlik bilgisi içeren bağlantı":"URL with credentials","parola veya gizli anahtar":"password or secret key",
  "kart numarası":"card number","T.C. kimlik no":"Turkish ID number",
  "anahtar benzeri rastgele dizge":"random key-like string","parola yöneticisi işaretli":"marked by password manager"
};
const I18N={
  tr:{
    locale:"tr-TR",title:"ClipVault – Akıllı Pano Yöneticisi",
    btnLang:"Türkçe ▾",btnLangAria:"Dil seç",btnLangTitle:"Dil seç",
    navAria:"Kategoriler",hTags:"Etiketler",hSet:"Ayarlar",
    lFilter:"Hassas bilgileri kaydetme",sFilterDesc:"Parola, API anahtarı, kart no, özel anahtar",
    lWatch:"Panoyu otomatik izle",sWatchApp:"Pencere kapalıyken de çalışır (sistem tepsisinde)",sWatchWeb:"Bu sekme açıkken, tarayıcı izin verirse",
    exportBtn:"Dışa aktar (JSON)",exportFile:"clipvault-yedek.json",clearBtn:"Favoriler dışındakini sil",
    searchPh:"Kopyaladıklarında ara…",searchAria:"Ara",addBtn:"Panodan ekle",
    keys:[" panodan ekle · "," ara · "," kopyala · "," pencereyi aç/gizle"],
    kinds:{link:"Bağlantı",code:"Kod",text:"Metin"},
    nav:[["all","Tümü"],["fav","Favoriler"],["link","Bağlantılar"],["code","Kod"],["text","Metin"]],
    justNow:"az önce",agoMin:n=>n+" dk önce",agoHour:n=>n+" sa önce",agoDay:n=>n+" gün önce",
    saveErr:"Kayıtlar diske yazılamadı (depolama dolu olabilir). Eski kayıtları sil veya dışa aktar.",
    tooLongMax:n=>"Pano içeriği çok büyük (en fazla "+n+" karakter), kaydedilmedi",
    tooLong:"Pano içeriği çok büyük, kaydedilmedi",
    sensitive:r=>"Hassas bilgi algılandı ("+r+"). Kaydedilmedi.",
    alreadySaved:"Zaten kayıtlı, en üste taşındı",saved:"Kaydedildi",
    readErr:"Pano okunamadı",clipEmpty:"Pano boş",
    clipPerm:"Panoya erişilemedi. İzin ver veya Ctrl+V ile yapıştır.",copied:"Kopyalandı",
    filterTagAria:t=>"Etikete göre filtrele: "+t,removeTagAria:t=>t+" etiketini kaldır",
    tagPh:"etiket",tagAria:"Yeni etiket",addTag:"+ Etiket",
    collapse:"Daralt",expand:"Genişlet",open:"Aç",
    unfavAria:"Favoriden çıkar",favAria:"Favorilere ekle",favOn:"★ Favori",favOff:"☆ Favori",
    copyBtn:"Kopyala",delBtn:"Sil",
    stats:(l,c)=>l+" satır · "+c+" karakter",hotTitle:"Kopyalamak için bu tuşa bas",
    emptyTitle:"Henüz bir şey kaydetmedin",emptyDesc:"Bir şey kopyala, sonra “Panodan ekle” düğmesine bas ya da bu sayfada Ctrl+V yap.",
    noMatchTitle:"Eşleşen kayıt yok",noMatchDesc:"Aramayı veya filtreyi değiştir.",
    noTags:"Kayıtlara etiket ekleyince burada görünür.",
    filterOn:"Hassas bilgiler kaydedilmeyecek",filterOff:"Hassas bilgi koruması kapalı",
    watchBgOn:"Pano arka planda izleniyor",watchBgOff:"Pano izleme durduruldu",
    watchWebOn:"Pano izleniyor (sekme açıkken)",watchWebDeny:"Pano izni verilmedi",
    clearNone:"Silinecek kayıt yok",clearConfirm:n=>n+" kayıt silinecek. Favoriler korunur. Devam edilsin mi?"
  },
  en:{
    locale:"en-US",title:"ClipVault – Smart Clipboard Manager",
    btnLang:"English ▾",btnLangAria:"Select language",btnLangTitle:"Select language",
    navAria:"Categories",hTags:"Tags",hSet:"Settings",
    lFilter:"Ignore sensitive data",sFilterDesc:"Passwords, API keys, card numbers, private keys",
    lWatch:"Watch clipboard automatically",sWatchApp:"Works even when window is closed (in system tray)",sWatchWeb:"While this tab is open, if browser allows",
    exportBtn:"Export (JSON)",exportFile:"clipvault-backup.json",clearBtn:"Delete non-favorites",
    searchPh:"Search your clips…",searchAria:"Search",addBtn:"Add from clipboard",
    keys:[" add from clipboard · "," search · "," copy · "," show/hide window"],
    kinds:{link:"Link",code:"Code",text:"Text"},
    nav:[["all","All"],["fav","Favorites"],["link","Links"],["code","Code"],["text","Text"]],
    justNow:"just now",agoMin:n=>n+"m ago",agoHour:n=>n+"h ago",agoDay:n=>n+"d ago",
    saveErr:"Could not save to disk (storage may be full). Delete old clips or export.",
    tooLongMax:n=>"Clipboard content is too large (max "+n+" characters), not saved",
    tooLong:"Clipboard content is too large, not saved",
    sensitive:r=>"Sensitive data detected ("+(SENSITIVE_EN[r]||r)+"). Not saved.",
    alreadySaved:"Already saved, moved to top",saved:"Saved",
    readErr:"Could not read clipboard",clipEmpty:"Clipboard is empty",
    clipPerm:"Could not access clipboard. Grant permission or paste with Ctrl+V.",copied:"Copied",
    filterTagAria:t=>"Filter by tag: "+t,removeTagAria:t=>"Remove tag "+t,
    tagPh:"tag",tagAria:"New tag",addTag:"+ Tag",
    collapse:"Collapse",expand:"Expand",open:"Open",
    unfavAria:"Remove from favorites",favAria:"Add to favorites",favOn:"★ Favorite",favOff:"☆ Favorite",
    copyBtn:"Copy",delBtn:"Delete",
    stats:(l,c)=>l+(l===1?" line · ":" lines · ")+c+(c===1?" char":" chars"),hotTitle:"Press this key to copy",
    emptyTitle:"Nothing saved yet",emptyDesc:"Copy something, then click “Add from clipboard” or press Ctrl+V here.",
    noMatchTitle:"No matching clips",noMatchDesc:"Try changing your search or filter.",
    noTags:"Tags will appear here once added to clips.",
    filterOn:"Sensitive data will not be saved",filterOff:"Sensitive data protection disabled",
    watchBgOn:"Watching clipboard in background",watchBgOff:"Clipboard watching stopped",
    watchWebOn:"Watching clipboard (while tab is open)",watchWebDeny:"Clipboard permission denied",
    clearNone:"No clips to delete",clearConfirm:n=>n+(n===1?" clip":" clips")+" will be deleted. Favorites are kept. Continue?"
  }
};
const L=()=>I18N[S.set.lang]||I18N.tr;
const save=()=>{Store.save(S).then(ok=>{if(!ok&&!save.warned){save.warned=true;toast(L().saveErr,true);setTimeout(()=>{save.warned=false},10000)}})};

/* Hassas bilgi tespiti: sensitive.js | İçerik türü sınıflandırma: classify.js */
const { kind, LABELS: KL } = Classify;

function toast(m,w){const t=$("#toast");t.textContent=m;t.className="on"+(w?" warn":"");clearTimeout(toast.t);toast.t=setTimeout(()=>t.className="",2600)}
function h(tag,p,...kids){const e=document.createElement(tag);for(const k in p||{}){const v=p[k];if(k==="class")e.className=v;else if(k.startsWith("on"))e.addEventListener(k.slice(2),v);else if(v!==false&&v!=null)e.setAttribute(k,v===true?"":v)}for(const c of kids.flat())if(c!=null&&c!==false&&c!==true)e.append(c);return e}
function rel(ts){const t=L(),s=(Date.now()-ts)/1000;if(s<60)return t.justNow;if(s<3600)return t.agoMin(Math.floor(s/60));if(s<86400)return t.agoHour(Math.floor(s/3600));if(s<604800)return t.agoDay(Math.floor(s/86400));return new Date(ts).toLocaleDateString(t.locale)}

function applyLang(){
  const t=L(),lang=S.set.lang==="en"?"en":"tr";
  if(document.documentElement)document.documentElement.lang=lang;
  document.title=t.title;
  const lb=$("#langBtn"),lm=$("#langMenu");
  if(lb){lb.textContent=t.btnLang;lb.setAttribute("aria-label",t.btnLangAria);lb.title=t.btnLangTitle}
  if(lm){
    const opts=[...lm.querySelectorAll("[data-lang]")].sort((a,b)=>(b.dataset.lang===lang)-(a.dataset.lang===lang));
    opts.forEach(b=>b.setAttribute("aria-selected",String(b.dataset.lang===lang)));
    lm.replaceChildren(...opts);
  }
  $("#nav").setAttribute("aria-label",t.navAria);
  $("#hTags").textContent=t.hTags;$("#hSet").textContent=t.hSet;
  $("#lFilter").textContent=t.lFilter;$("#sFilterDesc").textContent=t.sFilterDesc;
  $("#lWatch").textContent=t.lWatch;$("#sWatchDesc").textContent=APP?t.sWatchApp:t.sWatchWeb;
  $("#export").textContent=t.exportBtn;$("#clear").textContent=t.clearBtn;
  $("#q").placeholder=t.searchPh;$("#q").setAttribute("aria-label",t.searchAria);
  $("#add").textContent=t.addBtn;
  $("#keys").replaceChildren(
    h("kbd",{},"Alt"),"+",h("kbd",{},"V"),t.keys[0],
    h("kbd",{},"/" ),t.keys[1],
    h("kbd",{},"1"),"–",h("kbd",{},"9"),t.keys[2],
    h("kbd",{},"Ctrl"),"+",h("kbd",{},"Alt"),"+",h("kbd",{},"V"),t.keys[3]
  );
}

function add(raw){
  const t=(raw||"").replace(/\s+$/,"");if(!t.trim())return false;
  const l=L();
  if(t.length>MAX_LEN){toast(l.tooLongMax(MAX_LEN.toLocaleString(l.locale)),true);return false}
  if(S.set.filter){const w=Sensitive.check(t);if(w){toast(l.sensitive(w),true);return false}}
  const i=S.clips.findIndex(c=>c.text===t);
  if(i>-1){const[c]=S.clips.splice(i,1);c.ts=Date.now();S.clips.unshift(c);toast(l.alreadySaved)}
  else{S.clips.unshift({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),text:t,kind:kind(t),fav:false,tags:[],ts:Date.now()});
    while(S.clips.length>MAX){const j=S.clips.map(c=>c.fav).lastIndexOf(false);if(j<0)break;S.clips.splice(j,1)}toast(l.saved)}
  last=raw;save();render();return true;
}
async function fromClip(){
  const l=L();
  try{
    if(APP){const r=await window.clipvault.capture();
      if(r.status==="ok")add(r.text);
      else if(r.status==="blocked")toast(l.sensitive(r.reason),true);
      else if(r.status==="too_long")toast(l.tooLong,true);
      else if(r.status==="error")toast(l.readErr,true);
      else toast(l.clipEmpty);
      return}
    const t=await navigator.clipboard.readText();if(!t||!t.trim())return toast(l.clipEmpty);add(t)
  }catch(e){toast(l.clipPerm,true)}
}
async function copy(c){
  try{if(APP){if(!(await window.clipvault.write(c.text)))throw new Error("write")}else await navigator.clipboard.writeText(c.text)}catch(e){const a=h("textarea",{},c.text);document.body.append(a);a.select();try{document.execCommand("copy")}catch(_){}a.remove()}
  last=c.text;toast(L().copied);
}
function setTag(c,v){const t=v.trim().toLowerCase().replace(/\s+/g,"-").slice(0,20);if(t&&!c.tags.includes(t))c.tags.push(t);save();render()}

function openLink(u){const url=/^https?:\/\//i.test(u)?u:"https://"+u;if(APP)window.clipvault.openLink(url);else window.open(url,"_blank","noopener")}
function visible(){const q=F.q.toLowerCase();return S.clips.filter(c=>(F.view==="all"||(F.view==="fav"?c.fav:c.kind===F.view))&&(!F.tag||c.tags.includes(F.tag))&&(!q||c.text.toLowerCase().includes(q)||c.tags.some(t=>t.includes(q))))}

function card(c,i){
  const l=L(),long=c.text.length>240||c.text.split("\n").length>5;
  const el=h("li",{class:"clip "+c.kind});
  const body=h("pre",{class:"body"+(c.kind==="code"?" mono":"")},c.text);
  const tagRow=h("div",{class:"row"},
    c.tags.map(t=>h("span",{class:"chip"},h("button",{"aria-label":l.filterTagAria(t),onclick:()=>{F.tag=t;render()}},"#"+t),h("button",{"aria-label":l.removeTagAria(t),onclick:()=>{c.tags=c.tags.filter(x=>x!==t);save();render()}},"×"))),
    h("button",{class:"ghost sm",onclick:e=>{const inp=h("input",{class:"taginp",placeholder:l.tagPh,maxlength:20,"aria-label":l.tagAria});
      inp.addEventListener("keydown",ev=>{if(ev.key==="Enter")setTag(c,inp.value);if(ev.key==="Escape"){inp.value="";render()}});
      inp.addEventListener("blur",()=>{inp.value.trim()?setTag(c,inp.value):render()});e.target.replaceWith(inp);inp.focus()}},l.addTag),
    h("span",{class:"sp"}),
    long&&h("button",{class:"ghost sm","aria-expanded":"false",onclick:e=>{const o=el.classList.toggle("open");e.target.textContent=o?l.collapse:l.expand;e.target.setAttribute("aria-expanded",o)}},l.expand),
    c.kind==="link"&&h("button",{class:"ghost sm",onclick:()=>openLink(c.text.trim())},l.open),
    h("button",{class:"ghost sm","aria-pressed":c.fav,"aria-label":c.fav?l.unfavAria:l.favAria,onclick:()=>{c.fav=!c.fav;save();render()}},c.fav?l.favOn:l.favOff),
    h("button",{class:"ghost sm",onclick:()=>copy(c)},l.copyBtn),
    h("button",{class:"ghost sm danger","aria-label":l.delBtn,onclick:()=>{S.clips=S.clips.filter(x=>x!==c);save();render()}},l.delBtn));
  el.append(h("div",{class:"meta"},h("span",{class:"k"},l.kinds[c.kind]),h("span",{},rel(c.ts)),h("span",{},l.stats(c.text.split("\n").length,c.text.length.toLocaleString(l.locale))),i<9&&h("span",{class:"hot"},h("kbd",{title:l.hotTitle},String(i+1)))),body,tagRow);
  return el;
}
function render(){
  const l=L(),list=$("#list"),v=visible();list.replaceChildren();
  if(!v.length){list.append(h("li",{class:"empty"},S.clips.length?h("b",{},l.noMatchTitle):h("b",{},l.emptyTitle),S.clips.length?l.noMatchDesc:l.emptyDesc))}
  else v.forEach((c,i)=>list.append(card(c,i)));
  $("#nav").replaceChildren(...l.nav.map(([k,lbl])=>h("button",{"aria-current":F.view===k,onclick:()=>{F.view=k;render()}},lbl,h("span",{class:"n"},String(S.clips.filter(c=>k==="all"||(k==="fav"?c.fav:c.kind===k)).length)))));
  const tc={};S.clips.forEach(c=>c.tags.forEach(t=>tc[t]=(tc[t]||0)+1));
  const ts=Object.keys(tc).sort();
  $("#tags").replaceChildren(...(ts.length?ts.map(t=>h("button",{class:"tagbtn","aria-current":F.tag===t,onclick:()=>{F.tag=F.tag===t?null:t;render()}},"#"+t,h("span",{class:"n"},String(tc[t])))):[h("div",{class:"opt"},h("small",{},l.noTags))]));
}

/* Olaylar */
function setLangMenu(open){
  const m=$("#langMenu"),b=$("#langBtn");
  if(!m||!b)return;
  m.hidden=!open;
  b.setAttribute("aria-expanded",String(open));
}
$("#langBtn").onclick=e=>{e.stopPropagation();setLangMenu($("#langMenu").hidden)};
$("#langMenu").onclick=e=>{
  const opt=e.target.closest("[data-lang]");
  if(!opt)return;
  S.set.lang=opt.dataset.lang==="en"?"en":"tr";
  setLangMenu(false);save();applyLang();render();
};
document.addEventListener("click",e=>{const w=$("#langWrap");if(w&&!$("#langMenu").hidden&&!w.contains(e.target))setLangMenu(false)});
$("#add").onclick=fromClip;
$("#q").oninput=e=>{F.q=e.target.value;render()};
const push=()=>{if(APP)window.clipvault.setSettings({watch:!!S.set.watch,filter:!!S.set.filter})};
$("#sFilter").onchange=e=>{S.set.filter=e.target.checked;save();push();toast(S.set.filter?L().filterOn:L().filterOff,!S.set.filter)};
$("#sWatch").onchange=async e=>{
  const l=L();
  if(APP){S.set.watch=e.target.checked;save();push();toast(S.set.watch?l.watchBgOn:l.watchBgOff);return}
  if(e.target.checked){try{last=await navigator.clipboard.readText();S.set.watch=true;toast(l.watchWebOn)}catch(x){e.target.checked=false;S.set.watch=false;toast(l.watchWebDeny,true)}}else S.set.watch=false;save()};
setInterval(async()=>{if(APP||!S.set.watch||!document.hasFocus())return;try{const t=await navigator.clipboard.readText();if(t&&t!==last){last=t;add(t)}}catch(e){}},1500);
document.addEventListener("paste",e=>{if(e.target.closest("input,textarea"))return;const t=e.clipboardData&&e.clipboardData.getData("text");if(t){e.preventDefault();add(t)}});
$("#export").onclick=()=>{const a=h("a",{href:URL.createObjectURL(new Blob([JSON.stringify(S.clips,null,2)],{type:"application/json"})),download:L().exportFile});a.click();URL.revokeObjectURL(a.href)};
$("#clear").onclick=()=>{const l=L(),n=S.clips.filter(c=>!c.fav).length;if(!n)return toast(l.clearNone);if(confirm(l.clearConfirm(n))){S.clips=S.clips.filter(c=>c.fav);save();render()}};
addEventListener("keydown",e=>{
  const typing=/INPUT|TEXTAREA/.test(document.activeElement.tagName);
  if(e.altKey&&e.code==="KeyV"){e.preventDefault();fromClip()}
  else if(e.key==="Escape"&&$("#langMenu")&&!$("#langMenu").hidden){setLangMenu(false);$("#langBtn").focus()}
  else if((e.key==="/"&&!typing)||((e.ctrlKey||e.metaKey)&&e.code==="KeyK")){e.preventDefault();$("#q").focus()}
  else if(e.key==="Escape"&&document.activeElement===$("#q")){$("#q").value="";F.q="";render();$("#q").blur()}
  else if(!typing&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&/^[1-9]$/.test(e.key)){const c=visible()[+e.key-1];if(c)copy(c)}
});
/* Başlangıç: kayıtlı veriyi doğrulayarak yükle (bozuk/şüpheli alanlar atılır) */
async function boot(){
  const d=await Store.load();
  let migrated=false;
  if(d){
    const reclassify=!d.v||d.v<2;
    if(Array.isArray(d.clips))S.clips=d.clips.filter(c=>c&&typeof c.text==="string").slice(0,MAX).map(c=>({
      id:String(c.id||Date.now().toString(36)+Math.random().toString(36).slice(2,6)),text:c.text,
      kind:(!reclassify&&KL[c.kind])?c.kind:kind(c.text),fav:!!c.fav,tags:Array.isArray(c.tags)?c.tags.filter(t=>typeof t==="string").slice(0,20):[],ts:+c.ts||Date.now()}));
    if(d.set&&typeof d.set==="object"){S.set.filter=d.set.filter!==false;S.set.watch=!!d.set.watch;S.set.lang=d.set.lang==="en"?"en":"tr"}
    migrated=reclassify;
  }
  $("#sFilter").checked=S.set.filter;$("#sWatch").checked=S.set.watch;
  if(APP){
    window.clipvault.onClip(t=>{if(S.set.watch)add(t)});
    window.clipvault.onSkipped(()=>toast(L().tooLongMax(MAX_LEN.toLocaleString(L().locale)),true));
    window.clipvault.onBlocked(r=>toast(L().sensitive(r),true));
  }
  if(migrated)save();
  applyLang();push();render();
}
boot();
