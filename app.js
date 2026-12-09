"use strict";
const $=s=>document.querySelector(s), MAX=300, MAX_LEN=100000, APP=!!window.clipvault;
let S={v:2,clips:[],tagTs:{},set:{filter:true,watch:APP,quick:APP,images:APP,autostart:false,winHotkey:true,tagSort:"alpha",lang:"tr"}}, F={view:"all",tags:[],tagMode:"any",q:""}, last="", lastQp=null, lastSys=null, openDd=null;

const LANGS=[["tr","TR","Türkçe"],["en","EN","English"],["de","DE","Deutsch"]];
const I18N={
  tr:{
    title:"ClipVault – Akıllı Pano Yöneticisi",locale:"tr-TR",sortLocale:"tr",
    langAria:"Dil seçimi",navAria:"Kategoriler",tagSortAria:"Etiket sıralaması",activeTagsAria:"Seçili etiketler",
    navAll:"Tümü",navFav:"Favoriler",navLink:"Bağlantılar",navCode:"Kod",navText:"Metin",
    kind:{link:"Bağlantı",code:"Kod",text:"Metin"},
    tagsHeading:"Etiketler",settingsHeading:"Ayarlar",
    sortAlpha:"Alfabetik",sortAlphaTip:"Etiketleri A–Z sırasıyla listele",
    sortRecent:"Son eklenen",sortRecentTip:"En son eklenen etiketleri üstte listele",
    sortCount:"En çok",sortCountTip:"En fazla kayıtta geçen etiketleri üstte listele",
    clear:"Temizle",clearN:n=>"Temizle ("+n+")",
    tagsEmpty:"Kayıtlara etiket ekleyince burada görünür.",
    sFilterTitle:"Hassas bilgileri kaydetme",sFilterDesc:"Parola, API anahtarı, kart no, özel anahtar",
    sQuickTitle:"Hızlı yapıştırma (Ctrl+Alt+1–9)",sQuickDesc:"Son 9 kaydı her uygulamada yapıştırır",
    sQuickWarn:"Bazı klavyelerde AltGr (=Ctrl+Alt) ile yazılan karakterleri engelleyebilir (ör. Türkçe Q'da AltGr+7/8/9). Sorun olursa kapat.",
    sWatchTitle:"Panoyu otomatik izle",sWatchDescWeb:"Bu sekme açıkken, tarayıcı izin verirse",sWatchDescApp:"Pencere kapalıyken de çalışır (sistem tepsisinde)",
    exportBtn:"Dışa aktar (JSON)",exportFile:"clipvault-yedek.json",clearNonFavBtn:"Favoriler dışındakini sil",
    searchPlaceholder:"Kopyaladıklarında ara…",searchAria:"Ara",addBtn:"Panodan ekle",
    activeLabelOne:"Seçili etiket:",activeLabelMany:n=>"Seçili etiketler ("+n+"):",
    removeTagSel:t=>t+" etiket seçimini kaldır",
    matchAll:"Eşleşme: Tümü",matchAny:"Eşleşme: Herhangi biri",
    matchAllTip:"Tüm seçili etiketlere sahip kayıtlar gösteriliyor. Değiştirmek için tıkla.",
    matchAnyTip:"Seçili etiketlerden herhangi birine sahip kayıtlar gösteriliyor. Değiştirmek için tıkla.",
    filterTag:t=>"Etikete göre filtrele: "+t,unfilterTag:t=>"Etiket filtresini kaldır: "+t,removeTagClip:t=>t+" etiketini kaldır",
    newTagPlaceholder:"etiket",newTagAria:"Yeni etiket",addTagBtn:"+ Etiket",
    expand:"Genişlet",collapse:"Daralt",open:"Aç",
    favOn:"★ Favori",favOff:"☆ Favori",favAddAria:"Favorilere ekle",favRemAria:"Favoriden çıkar",
    copyBtn:"Kopyala",deleteBtn:"Sil",hotkeyTip:"Kopyalamak için bu tuşa bas",
    stats:(lines,chars)=>lines+" satır · "+chars+" karakter",
    relNow:"az önce",relMin:n=>n+" dk önce",relHour:n=>n+" sa önce",relDay:n=>n+" gün önce",
    emptyNoneTitle:"Henüz bir şey kaydetmedin",emptyNoneBody:"Bir şey kopyala, sonra “Panodan ekle” düğmesine bas ya da bu sayfada Ctrl+V yap.",
    emptyMatchTitle:"Eşleşen kayıt yok",emptyMatchBody:"Aramayı veya filtreyi değiştir.",
    emptyMatchAllTags:"Seçili etiketlerin tümüne sahip kayıt yok. Eşleşme modunu değiştirebilir veya filtreyi temizleyebilirsin.",
    keysAdd:"panodan ekle",keysSearch:"ara",keysCopy:"kopyala",keysToggle:"pencereyi aç/gizle",keysPaste:"her yerde yapıştır",ctrl:"Ctrl",
    toastSaveErr:"Kayıtlar diske yazılamadı (depolama dolu olabilir). Eski kayıtları sil veya dışa aktar.",
    toastTooLong:m=>"Pano içeriği çok büyük (en fazla "+m+" karakter), kaydedilmedi",
    toastTooLongShort:"Pano içeriği çok büyük, kaydedilmedi",
    toastSensitive:r=>"Hassas bilgi algılandı ("+r+"). Kaydedilmedi.",
    toastDup:"Zaten kayıtlı, en üste taşındı",toastSaved:"Kaydedildi",toastCopied:"Kopyalandı",
    toastEmpty:"Pano boş",toastReadErr:"Pano okunamadı",toastNoAccess:"Panoya erişilemedi. İzin ver veya Ctrl+V ile yapıştır.",
    toastFilterOn:"Hassas bilgiler kaydedilmeyecek",toastFilterOff:"Hassas bilgi koruması kapalı",
    toastQuickOn:"Hızlı yapıştırma açık",toastQuickOff:"Hızlı yapıştırma kapalı",
    toastWatchOnApp:"Pano arka planda izleniyor",toastWatchOff:"Pano izleme durduruldu",
    toastWatchOnWeb:"Pano izleniyor (sekme açıkken)",toastWatchDenied:"Pano izni verilmedi",
    toastNoClear:"Silinecek kayıt yok",confirmClear:n=>n+" kayıt silinecek. Favoriler korunur. Devam edilsin mi?",
    qpOff:"Kapalı",qpActive:(n,bad)=>n+"/9 kısayol aktif"+(bad.length?" · Çakışan: "+bad.map(x=>"Ctrl+Alt+"+x).join(", "):""),
    qpConflict:bad=>"Bazı hızlı yapıştırma kısayolları başka bir uygulama tarafından kullanılıyor: "+bad.map(x=>"Ctrl+Alt+"+x).join(", ")+". ",
    toastMerged:n=>n+" tekrar eden kayıt birleştirildi",
    navImage:"Görseller",kindImage:"Görsel",sImagesTitle:"Görselleri kaydet",sImagesDesc:"Ekran görüntüsü ve kopyalanan resimler. Yalnızca bu bilgisayarda saklanır, şifrelenmez.",viewBtn:"Büyüt",closeBtn:"Kapat",imgAlt:"Kopyalanan görsel",imgNoThumb:"Önizleme yok",imgFormat:"Biçim",imgDims:"Çözünürlük",imgSize:"Dosya boyutu",imgDate:"Son kopyalanma",toastImgSaved:"Görsel kaydedildi",toastImgDup:"Görsel zaten kayıtlı, en üste taşındı",toastImgTooBig:"Görsel çok büyük, kaydedilmedi",toastImgInvalid:"Görsel okunamadı veya biçimi desteklenmiyor, kaydedilmedi",toastImgCopyErr:"Görsel panoya kopyalanamadı",toastImgGone:"Görsel dosyası bulunamadı",toastImgPruned:n=>n+" eski görsel, depolama sınırı nedeniyle silindi",toastImgOn:"Görseller kaydedilecek",toastImgOff:"Görsel kaydı kapalı",
    sAutoStartTitle:"Windows başlangıcında otomatik başlat",sAutoStartDesc:"Bilgisayar açılınca sistem tepsisinde gizli başlar",
    sWinHotkeyTitle:"Kapalıyken Ctrl+Alt+V ile başlat",sWinHotkeyDesc:"Windows Başlat Menüsü kısayolu (.lnk) kullanır",
    sWinHotkeyFallback:"Windows .lnk kısayolu etkin (Explorer Ctrl+Alt+V'yi yönetiyor; açık/kapalı geçişi yedek yoldan çalışır)",
    sWinHotkeyConflict:"Ctrl+Alt+V başka bir uygulama tarafından kullanılıyor olabilir",
    sWinOnlyNote:"Kapalıyken Ctrl+Alt+V ile başlatma yalnızca Windows'ta desteklenir.",
    quitBtn:"Uygulamadan çık",
    toastAutoStartOn:"Windows başlangıcında otomatik başlatma açıldı",toastAutoStartOff:"Windows başlangıcında otomatik başlatma kapatıldı",toastAutoStartErr:"Windows başlangıç ayarı güncellenemedi",
    toastWinHotkeyOn:"Kapalıyken Ctrl+Alt+V kısayolu ayarlandı",toastWinHotkeyOff:"Kapalıyken Ctrl+Alt+V kısayolu kaldırıldı",toastWinHotkeyErr:"Windows kısayolu (.lnk) güncellenemedi"
  },
  en:{
    title:"ClipVault – Smart Clipboard Manager",locale:"en-US",sortLocale:"en",
    langAria:"Language",navAria:"Categories",tagSortAria:"Tag sorting",activeTagsAria:"Selected tags",
    navAll:"All",navFav:"Favorites",navLink:"Links",navCode:"Code",navText:"Text",
    kind:{link:"Link",code:"Code",text:"Text"},
    tagsHeading:"Tags",settingsHeading:"Settings",
    sortAlpha:"Alphabetical",sortAlphaTip:"Sort tags alphabetically (A–Z)",
    sortRecent:"Recent",sortRecentTip:"Show most recently added tags first",
    sortCount:"Most used",sortCountTip:"Show tags with the most clips first",
    clear:"Clear",clearN:n=>"Clear ("+n+")",
    tagsEmpty:"Tags you add to clips will appear here.",
    sFilterTitle:"Skip sensitive data",sFilterDesc:"Passwords, API keys, card numbers, private keys",
    sQuickTitle:"Quick paste (Ctrl+Alt+1–9)",sQuickDesc:"Paste the latest 9 clips into any app",
    sQuickWarn:"May conflict with AltGr (=Ctrl+Alt) characters on some keyboard layouts. Turn off if needed.",
    sWatchTitle:"Watch clipboard automatically",sWatchDescWeb:"While this tab is open, if browser permits",sWatchDescApp:"Runs even when window is closed (in system tray)",
    exportBtn:"Export (JSON)",exportFile:"clipvault-backup.json",clearNonFavBtn:"Delete non-favorites",
    searchPlaceholder:"Search your clips…",searchAria:"Search",addBtn:"Add from clipboard",
    activeLabelOne:"Selected tag:",activeLabelMany:n=>"Selected tags ("+n+"):",
    removeTagSel:t=>"Deselect tag "+t,
    matchAll:"Match: All",matchAny:"Match: Any",
    matchAllTip:"Showing clips with all selected tags. Click to switch.",
    matchAnyTip:"Showing clips with any selected tag. Click to switch.",
    filterTag:t=>"Filter by tag: "+t,unfilterTag:t=>"Remove tag filter: "+t,removeTagClip:t=>"Remove tag "+t,
    newTagPlaceholder:"tag",newTagAria:"New tag",addTagBtn:"+ Tag",
    expand:"Expand",collapse:"Collapse",open:"Open",
    favOn:"★ Favorite",favOff:"☆ Favorite",favAddAria:"Add to favorites",favRemAria:"Remove from favorites",
    copyBtn:"Copy",deleteBtn:"Delete",hotkeyTip:"Press this key to copy",
    stats:(lines,chars)=>lines+" lines · "+chars+" chars",
    relNow:"just now",relMin:n=>n+"m ago",relHour:n=>n+"h ago",relDay:n=>n+"d ago",
    emptyNoneTitle:"Nothing saved yet",emptyNoneBody:"Copy something, then click “Add from clipboard” or press Ctrl+V here.",
    emptyMatchTitle:"No matching clips",emptyMatchBody:"Try changing your search or filter.",
    emptyMatchAllTags:"No clips have all selected tags. Try switching the match mode or clearing the filter.",
    keysAdd:"add from clipboard",keysSearch:"search",keysCopy:"copy",keysToggle:"show/hide window",keysPaste:"paste anywhere",ctrl:"Ctrl",
    toastSaveErr:"Could not save clips to disk (storage may be full). Delete old clips or export.",
    toastTooLong:m=>"Clipboard content is too large (max "+m+" chars), not saved",
    toastTooLongShort:"Clipboard content is too large, not saved",
    toastSensitive:r=>"Sensitive data detected ("+r+"). Not saved.",
    toastDup:"Already saved, moved to top",toastSaved:"Saved",toastCopied:"Copied",
    toastEmpty:"Clipboard is empty",toastReadErr:"Could not read clipboard",toastNoAccess:"Cannot access clipboard. Grant permission or press Ctrl+V.",
    toastFilterOn:"Sensitive data will not be saved",toastFilterOff:"Sensitive data protection is off",
    toastQuickOn:"Quick paste enabled",toastQuickOff:"Quick paste disabled",
    toastWatchOnApp:"Watching clipboard in background",toastWatchOff:"Clipboard watching stopped",
    toastWatchOnWeb:"Watching clipboard (while tab is open)",toastWatchDenied:"Clipboard permission denied",
    toastNoClear:"No clips to delete",confirmClear:n=>"Delete "+n+" clip(s)? Favorites are kept. Continue?",
    qpOff:"Off",qpActive:(n,bad)=>n+"/9 shortcuts active"+(bad.length?" · Conflicts: "+bad.map(x=>"Ctrl+Alt+"+x).join(", "):""),
    qpConflict:bad=>"Some quick paste shortcuts are used by another app: "+bad.map(x=>"Ctrl+Alt+"+x).join(", ")+". ",
    toastMerged:n=>n+" duplicate clip(s) merged",
    navImage:"Images",kindImage:"Image",sImagesTitle:"Save images",sImagesDesc:"Screenshots and copied pictures. Stored only on this computer, not encrypted.",viewBtn:"Enlarge",closeBtn:"Close",imgAlt:"Copied image",imgNoThumb:"No preview",imgFormat:"Format",imgDims:"Resolution",imgSize:"File size",imgDate:"Last copied",toastImgSaved:"Image saved",toastImgDup:"Image already saved, moved to top",toastImgTooBig:"Image is too large, not saved",toastImgInvalid:"Image could not be read or format is unsupported, not saved",toastImgCopyErr:"Could not copy image to clipboard",toastImgGone:"Image file not found",toastImgPruned:n=>n+" old image(s) deleted because of the storage limit",toastImgOn:"Images will be saved",toastImgOff:"Image saving is off",
    sAutoStartTitle:"Start automatically with Windows",sAutoStartDesc:"Starts hidden in the system tray at sign-in",
    sWinHotkeyTitle:"Launch with Ctrl+Alt+V when closed",sWinHotkeyDesc:"Uses a Windows Start Menu shortcut (.lnk)",
    sWinHotkeyFallback:"Windows .lnk shortcut active (Explorer owns Ctrl+Alt+V; toggle uses fallback path)",
    sWinHotkeyConflict:"Ctrl+Alt+V may already be used by another app",
    sWinOnlyNote:"Launching with Ctrl+Alt+V while closed is only supported on Windows.",
    quitBtn:"Quit ClipVault",
    toastAutoStartOn:"Start with Windows enabled",toastAutoStartOff:"Start with Windows disabled",toastAutoStartErr:"Could not update Windows startup setting",
    toastWinHotkeyOn:"Closed-app Ctrl+Alt+V shortcut enabled",toastWinHotkeyOff:"Closed-app Ctrl+Alt+V shortcut disabled",toastWinHotkeyErr:"Could not update Windows shortcut (.lnk)"
  },
  de:{
    title:"ClipVault – Intelligenter Zwischenablage-Manager",locale:"de-DE",sortLocale:"de",
    langAria:"Sprache",navAria:"Kategorien",tagSortAria:"Tag-Sortierung",activeTagsAria:"Ausgewählte Tags",
    navAll:"Alle",navFav:"Favoriten",navLink:"Links",navCode:"Code",navText:"Text",
    kind:{link:"Link",code:"Code",text:"Text"},
    tagsHeading:"Tags",settingsHeading:"Einstellungen",
    sortAlpha:"Alphabetisch",sortAlphaTip:"Tags alphabetisch (A–Z) sortieren",
    sortRecent:"Neueste",sortRecentTip:"Zuletzt hinzugefügte Tags zuerst",
    sortCount:"Häufigste",sortCountTip:"Am häufigsten verwendete Tags zuerst",
    clear:"Zurücksetzen",clearN:n=>"Zurücksetzen ("+n+")",
    tagsEmpty:"Tags, die du hinzufügst, erscheinen hier.",
    sFilterTitle:"Sensible Daten ignorieren",sFilterDesc:"Passwörter, API-Schlüssel, Kartennummern, private Schlüssel",
    sQuickTitle:"Schnelleinfügen (Strg+Alt+1–9)",sQuickDesc:"Fügt die letzten 9 Einträge in jeder App ein",
    sQuickWarn:"Kann auf manchen Tastaturen mit AltGr (=Strg+Alt) kollidieren. Bei Problemen deaktivieren.",
    sWatchTitle:"Zwischenablage automatisch überwachen",sWatchDescWeb:"Solange dieser Tab offen ist, falls der Browser es erlaubt",sWatchDescApp:"Läuft auch bei geschlossenem Fenster (im Infobereich)",
    exportBtn:"Exportieren (JSON)",exportFile:"clipvault-sicherung.json",clearNonFavBtn:"Nicht-Favoriten löschen",
    searchPlaceholder:"Einträge durchsuchen…",searchAria:"Suchen",addBtn:"Aus Zwischenablage",
    activeLabelOne:"Ausgewählter Tag:",activeLabelMany:n=>"Ausgewählte Tags ("+n+"):",
    removeTagSel:t=>"Tag-Auswahl "+t+" entfernen",
    matchAll:"Treffer: Alle",matchAny:"Treffer: Beliebig",
    matchAllTip:"Zeigt Einträge mit allen gewählten Tags. Zum Wechseln klicken.",
    matchAnyTip:"Zeigt Einträge mit mindestens einem gewählten Tag. Zum Wechseln klicken.",
    filterTag:t=>"Nach Tag filtern: "+t,unfilterTag:t=>"Tag-Filter entfernen: "+t,removeTagClip:t=>"Tag "+t+" entfernen",
    newTagPlaceholder:"Tag",newTagAria:"Neuer Tag",addTagBtn:"+ Tag",
    expand:"Erweitern",collapse:"Einklappen",open:"Öffnen",
    favOn:"★ Favorit",favOff:"☆ Favorit",favAddAria:"Zu Favoriten hinzufügen",favRemAria:"Aus Favoriten entfernen",
    copyBtn:"Kopieren",deleteBtn:"Löschen",hotkeyTip:"Zum Kopieren diese Taste drücken",
    stats:(lines,chars)=>lines+" Zeilen · "+chars+" Zeichen",
    relNow:"gerade eben",relMin:n=>"vor "+n+" Min.",relHour:n=>"vor "+n+" Std.",relDay:n=>"vor "+n+" Tg.",
    emptyNoneTitle:"Noch nichts gespeichert",emptyNoneBody:"Kopiere etwas und klicke auf „Aus Zwischenablage“ oder drücke hier Strg+V.",
    emptyMatchTitle:"Keine passenden Einträge",emptyMatchBody:"Ändere die Suche oder den Filter.",
    emptyMatchAllTags:"Keine Einträge haben alle gewählten Tags. Wechsle den Treffermodus oder setze den Filter zurück.",
    keysAdd:"aus Zwischenablage",keysSearch:"suchen",keysCopy:"kopieren",keysToggle:"Fenster ein-/ausblenden",keysPaste:"überall einfügen",ctrl:"Strg",
    toastSaveErr:"Einträge konnten nicht gespeichert werden (Speicher evtl. voll). Alte Einträge löschen oder exportieren.",
    toastTooLong:m=>"Inhalt zu groß (max. "+m+" Zeichen), nicht gespeichert",
    toastTooLongShort:"Inhalt zu groß, nicht gespeichert",
    toastSensitive:r=>"Sensible Daten erkannt ("+r+"). Nicht gespeichert.",
    toastDup:"Bereits gespeichert, nach oben verschoben",toastSaved:"Gespeichert",toastCopied:"Kopiert",
    toastEmpty:"Zwischenablage ist leer",toastReadErr:"Zwischenablage konnte nicht gelesen werden",toastNoAccess:"Kein Zugriff auf Zwischenablage. Erlaubnis erteilen oder Strg+V drücken.",
    toastFilterOn:"Sensible Daten werden nicht gespeichert",toastFilterOff:"Schutz für sensible Daten ist aus",
    toastQuickOn:"Schnelleinfügen aktiviert",toastQuickOff:"Schnelleinfügen deaktiviert",
    toastWatchOnApp:"Zwischenablage wird im Hintergrund überwacht",toastWatchOff:"Überwachung gestoppt",
    toastWatchOnWeb:"Zwischenablage wird überwacht (solange Tab offen)",toastWatchDenied:"Zugriff auf Zwischenablage verweigert",
    toastNoClear:"Keine Einträge zum Löschen",confirmClear:n=>n+" Einträge löschen? Favoriten bleiben erhalten. Fortfahren?",
    qpOff:"Aus",qpActive:(n,bad)=>n+"/9 Kürzel aktiv"+(bad.length?" · Konflikte: "+bad.map(x=>"Strg+Alt+"+x).join(", "):""),
    qpConflict:bad=>"Einige Schnelleinfügen-Kürzel werden von einer anderen App genutzt: "+bad.map(x=>"Strg+Alt+"+x).join(", ")+". ",
    toastMerged:n=>n+" doppelte Einträge zusammengeführt",
    navImage:"Bilder",kindImage:"Bild",sImagesTitle:"Bilder speichern",sImagesDesc:"Screenshots und kopierte Bilder. Nur auf diesem Computer gespeichert, nicht verschlüsselt.",viewBtn:"Vergrößern",closeBtn:"Schließen",imgAlt:"Kopiertes Bild",imgNoThumb:"Keine Vorschau",imgFormat:"Format",imgDims:"Auflösung",imgSize:"Dateigröße",imgDate:"Zuletzt kopiert",toastImgSaved:"Bild gespeichert",toastImgDup:"Bild bereits gespeichert, nach oben verschoben",toastImgTooBig:"Bild zu groß, nicht gespeichert",toastImgInvalid:"Bild nicht lesbar oder Format nicht unterstützt, nicht gespeichert",toastImgCopyErr:"Bild konnte nicht in die Zwischenablage kopiert werden",toastImgGone:"Bilddatei nicht gefunden",toastImgPruned:n=>n+" alte(s) Bild(er) wegen Speicherlimit gelöscht",toastImgOn:"Bilder werden gespeichert",toastImgOff:"Bildspeicherung ist aus",
    sAutoStartTitle:"Mit Windows automatisch starten",sAutoStartDesc:"Startet bei Anmeldung minimiert im Infobereich",
    sWinHotkeyTitle:"Bei geschlossener App per Strg+Alt+V starten",sWinHotkeyDesc:"Verwendet eine Windows-Startmenü-Verknüpfung (.lnk)",
    sWinHotkeyFallback:"Windows-.lnk-Kürzel aktiv (Explorer verwaltet Strg+Alt+V; Umschalten per Fallback)",
    sWinHotkeyConflict:"Strg+Alt+V wird möglicherweise von einer anderen App genutzt",
    sWinOnlyNote:"Das Starten per Strg+Alt+V bei geschlossener App wird nur unter Windows unterstützt.",
    quitBtn:"ClipVault beenden",
    toastAutoStartOn:"Autostart mit Windows aktiviert",toastAutoStartOff:"Autostart mit Windows deaktiviert",toastAutoStartErr:"Windows-Autostart konnte nicht aktualisiert werden",
    toastWinHotkeyOn:"Strg+Alt+V-Startverknüpfung aktiviert",toastWinHotkeyOff:"Strg+Alt+V-Startverknüpfung deaktiviert",toastWinHotkeyErr:"Windows-Verknüpfung (.lnk) konnte nicht aktualisiert werden"
  }
};
const L=()=>I18N[S.set.lang]||I18N.tr;

/* Depolama katmanı. Şimdilik düz (şifresiz) localStorage. Şifreli depolamaya geçerken yalnızca bu nesne
   değişir (ör. ana süreçte Electron safeStorage ile, preload'a load/save IPC'si eklenerek); arayüz kodu
   zaten async çağırdığı için aynı kalır. Şema sürümü (v) ileride geçiş (migrate) için tutulur. */
const Store={
  KEY:"clipvault:v1",
  async load(){try{const r=localStorage.getItem(this.KEY);return r?this.migrate(JSON.parse(r)):null}catch(e){return null}},
  async save(d){try{localStorage.setItem(this.KEY,JSON.stringify(d));return true}catch(e){return false}},
  migrate(d){return ClipHistory.migrate(d)} /* v1 -> v2: görsel kayıtları eklendi; metin kayıtları değişmez */
};
const save=()=>{Store.save(S).then(ok=>{if(!ok&&!save.warned){save.warned=true;toast(L().toastSaveErr,true);setTimeout(()=>{save.warned=false},10000)}});pushList()};
/* Quick Paste: en yeni 9 kaydı (yeniden eskiye) ana sürece ilet; yalnızca liste değiştiyse */
let qSent=[];
function pushList(){if(!APP)return;const l=S.clips.filter(c=>c.kind!=="image").slice(0,9).map(c=>c.text); /* Hızlı yapıştırma yalnızca metinle çalışır; görseller sırayı kaydırmaz */if(l.length===qSent.length&&l.every((t,k)=>t===qSent[k]))return;qSent=l;window.clipvault.setQuickList(l)}

/* Hassas bilgi tespiti: sensitive.js; metin türü algılama: history.js (testlerle ortak modüller) */
function kind(t){return ClipHistory.detectKind(t)}
const KINDS={link:1,code:1,text:1,image:1};

function toast(m,w){const t=$("#toast");t.textContent=m;t.className="on"+(w?" warn":"");clearTimeout(toast.t);toast.t=setTimeout(()=>t.className="",2600)}
function h(tag,p,...kids){const e=document.createElement(tag);for(const k in p||{}){const v=p[k];if(k==="class")e.className=v;else if(k.startsWith("on"))e.addEventListener(k.slice(2),v);else if(v!==false&&v!=null)e.setAttribute(k,v===true?(k.startsWith("aria-")?"true":""):v)}for(const c of kids.flat())if(c!=null&&typeof c!=="boolean")e.append(c);return e}
function rel(ts){const d=L(),s=(Date.now()-ts)/1000;if(s<60)return d.relNow;if(s<3600)return d.relMin(Math.floor(s/60));if(s<86400)return d.relHour(Math.floor(s/3600));if(s<604800)return d.relDay(Math.floor(s/86400));return new Date(ts).toLocaleDateString(d.locale)}

function renderQpStatus(){
  const el=$("#qpStatus"),d=L();if(!el)return;
  if(!lastQp){el.textContent=d.sQuickDesc;return}
  if(!lastQp.enabled){el.textContent=d.qpOff;return}
  el.textContent=d.qpActive(lastQp.reg.length,lastQp.bad);
}
function renderSysStatus(){
  const d=L(),ar=$("#autoStartRow"),wr=$("#winHotkeyRow"),wn=$("#winOnlyNote"),sa=$("#sAutoStart"),sw=$("#sWinHotkey"),dw=$("#dWinHotkey"),qb=$("#quit");
  if(qb)qb.hidden=!APP;
  if(!APP||!lastSys){if(ar)ar.hidden=true;if(wr)wr.hidden=true;if(wn)wn.hidden=true;return}
  if(ar)ar.hidden=!lastSys.autostartSupported;
  if(wr)wr.hidden=!lastSys.winHotkeySupported;
  if(wn)wn.hidden=!!lastSys.winHotkeySupported;
  if(sa)sa.checked=!!S.set.autostart;
  if(sw)sw.checked=!!S.set.winHotkey;
  if(dw){
    if(lastSys.toggleMode==="windows-shortcut-fallback")dw.textContent=d.sWinHotkeyFallback;
    else if(lastSys.toggleMode==="conflict")dw.textContent=d.sWinHotkeyConflict;
    else dw.textContent=d.sWinHotkeyDesc;
  }
}
function renderDropdown(host,cfg){
  if(!host)return;
  const open=openDd===cfg.id;
  const cur=cfg.items.find(x=>x.id===cfg.value)||cfg.items[0];
  const others=cfg.items.filter(x=>x.id!==cur.id);
  host.className="dd"+(cfg.full?" dd-full":"")+(cfg.right?" dd-right":"")+(open?" open":"");
  const btn=h("button",{
    class:"dd-btn",type:"button","aria-haspopup":"listbox","aria-expanded":String(open),
    "aria-label":cfg.ariaLabel+": "+cur.label,title:cur.tip||cfg.ariaLabel,
    onclick:e=>{if(e&&e.stopPropagation)e.stopPropagation();openDd=open?null:cfg.id;renderDropdowns()}
  },h("span",{class:"dd-lbl"},cur.label),h("span",{class:"dd-arrow","aria-hidden":"true"},"▾"));
  const menu=open?h("div",{class:"dd-menu",role:"listbox","aria-label":cfg.ariaLabel},
    ...others.map(x=>h("button",{
      class:"dd-item",type:"button",role:"option",title:x.tip||x.label,
      onclick:e=>{if(e&&e.stopPropagation)e.stopPropagation();openDd=null;cfg.onPick(x.id)}
    },x.label))
  ):null;
  if(menu)host.replaceChildren(btn,menu);else host.replaceChildren(btn);
}
function renderDropdowns(){
  const d=L();
  renderDropdown($("#langSwitch"),{
    id:"lang",ariaLabel:d.langAria,value:S.set.lang||"tr",right:true,
    items:LANGS.map(([id,,label])=>({id,label,tip:label})),
    onPick:code=>{if(S.set.lang===code){renderDropdowns();return}S.set.lang=code;save();applyLang();render()}
  });
  renderDropdown($("#tagSort"),{
    id:"tagSort",ariaLabel:d.tagSortAria,value:S.set.tagSort||"alpha",full:true,
    items:[
      {id:"alpha",label:d.sortAlpha,tip:d.sortAlphaTip},
      {id:"recent",label:d.sortRecent,tip:d.sortRecentTip},
      {id:"count",label:d.sortCount,tip:d.sortCountTip}
    ],
    onPick:k=>{S.set.tagSort=k;save();render()}
  });
}
function applyLang(){
  const d=L();
  if(document.documentElement)document.documentElement.lang=S.set.lang||"tr";
  document.title=d.title;
  const setText=(sel,txt)=>{const e=$(sel);if(e)e.textContent=txt};
  const setAttr=(sel,k,v)=>{const e=$(sel);if(e)e.setAttribute(k,v)};
  setAttr("#nav","aria-label",d.navAria);
  setAttr("#activeTags","aria-label",d.activeTagsAria);
  setText("#hTags",d.tagsHeading);
  setText("#hSettings",d.settingsHeading);
  setText("#lFilter",d.sFilterTitle);
  setText("#dFilter",d.sFilterDesc);
  setText("#lQuick",d.sQuickTitle);
  renderQpStatus();
  setText("#dQuickWarn",d.sQuickWarn);
  setText("#lWatch",d.sWatchTitle);setText("#lImages",d.sImagesTitle);setText("#dImages",d.sImagesDesc);
  setText("#dWatch",APP?d.sWatchDescApp:d.sWatchDescWeb);
  setText("#lAutoStart",d.sAutoStartTitle);setText("#dAutoStart",d.sAutoStartDesc);
  setText("#lWinHotkey",d.sWinHotkeyTitle);setText("#dWinOnlyNote",d.sWinOnlyNote);
  renderSysStatus();
  setText("#export",d.exportBtn);
  setText("#clear",d.clearNonFavBtn);
  setText("#quit",d.quitBtn);
  const qEl=$("#q");if(qEl){qEl.placeholder=d.searchPlaceholder;qEl.setAttribute("aria-label",d.searchAria)}
  setText("#add",d.addBtn);
  const kh=$("#keysHint");
  if(kh){
    kh.replaceChildren(
      h("kbd",{},"Alt"),"+",h("kbd",{},"V")," "+d.keysAdd+" · ",
      h("kbd",{},"/")," "+d.keysSearch+" · ",
      h("kbd",{},"1"),"–",h("kbd",{},"9")," "+d.keysCopy+" · ",
      h("kbd",{},d.ctrl),"+",h("kbd",{},"Alt"),"+",h("kbd",{},"V")," "+d.keysToggle+" · ",
      h("kbd",{},d.ctrl),"+",h("kbd",{},"Alt"),"+",h("kbd",{},"1"),"–",h("kbd",{},"9")," "+d.keysPaste
    );
  }
  renderDropdowns();
}

function add(raw){
  const d=L(),t=(raw||"").replace(/\s+$/,"");if(!t.trim())return false;
  if(t.length>MAX_LEN){toast(d.toastTooLong(MAX_LEN.toLocaleString(d.locale)),true);return false}
  if(S.set.filter){const w=Sensitive.check(t);if(w){toast(d.toastSensitive(w),true);return false}}
  // Tekrar algılama ve sınırlama history.js içinde (testli). Tekrarsa mevcut kayıt (id, etiket, favori korunarak) en üste taşınır.
  const r=ClipHistory.upsert(S.clips,t,{create:x=>({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),text:x,kind:kind(x),fav:false,tags:[],ts:Date.now()})});
  if(!r)return false;
  if(r.duplicate)toast(d.toastDup);
  else{const gone=[];ClipHistory.prune(S.clips,MAX,gone);dropFiles(gone);toast(d.toastSaved)}
  last=raw;save();render();return true;
}
async function fromClip(){
  const d=L();
  try{
    if(APP){const r=await window.clipvault.capture();
      if(r.status==="ok")add(r.text);
      else if(r.status==="image")addImage(r.meta);
      else if(r.status==="image_skipped")toast(r.reason==="too_big"?d.toastImgTooBig:d.toastImgInvalid,true);
      else if(r.status==="blocked")toast(d.toastSensitive(r.reason),true);
      else if(r.status==="too_long")toast(d.toastTooLongShort,true);
      else if(r.status==="error")toast(d.toastReadErr,true);
      else toast(d.toastEmpty);
      return}
    const t=await navigator.clipboard.readText();if(!t||!t.trim())return toast(d.toastEmpty);add(t)
  }catch(e){toast(d.toastNoAccess,true)}
}
async function copy(c){
  if(c.kind==="image")return copyImage(c);
  try{if(APP){if(!(await window.clipvault.write(c.text)))throw new Error("write")}else await navigator.clipboard.writeText(c.text)}catch(e){const a=h("textarea",{},c.text);document.body.append(a);a.select();try{document.execCommand("copy")}catch(_){}a.remove()}
  last=c.text;toast(L().toastCopied);
}
function setTag(c,v){const t=v.trim().toLowerCase().replace(/\s+/g,"-").slice(0,20);if(t&&!c.tags.includes(t)){c.tags.push(t);const prev=Math.max(0,...Object.values(S.tagTs));S.tagTs[t]=Math.max(Date.now(),prev+1)}save();render()}
const TAG_SORT_KEYS=["alpha","recent","count"];
function tagMeta(t){
  if(typeof S.tagTs[t]==="number")return [S.tagTs[t],0];
  let ts=0,pos=-1;
  for(const c of S.clips){const idx=c.tags.indexOf(t);if(idx>-1&&(c.ts>ts||(c.ts===ts&&idx>pos))){ts=c.ts||0;pos=idx}}
  return [ts,pos];
}
function sortTags(ts,tc){
  const m=S.set.tagSort||"alpha",loc=L().sortLocale;
  if(m==="count")return ts.sort((a,b)=>tc[b]-tc[a]||a.localeCompare(b,loc));
  if(m==="recent"){const meta=Object.fromEntries(ts.map(t=>[t,tagMeta(t)]));return ts.sort((a,b)=>(meta[b][0]-meta[a][0])||(meta[b][1]-meta[a][1])||a.localeCompare(b,loc))}
  return ts.sort((a,b)=>a.localeCompare(b,loc));
}

function openLink(u){const url=/^https?:\/\//i.test(u)?u:"https://"+u;if(APP)window.clipvault.openLink(url);else window.open(url,"_blank","noopener")}
function hasTag(t){return F.tags.includes(t)}
function toggleTag(t){const i=F.tags.indexOf(t);if(i>-1)F.tags.splice(i,1);else F.tags.push(t);render()}
function clearTags(){if(!F.tags.length)return;F.tags=[];render()}
function matchTags(c){if(!F.tags.length)return true;return F.tagMode==="all"?F.tags.every(t=>c.tags.includes(t)):F.tags.some(t=>c.tags.includes(t))}
function visible(){const q=F.q.toLowerCase();return S.clips.filter(c=>(F.view==="all"||(F.view==="fav"?c.fav:c.kind===F.view))&&matchTags(c)&&(!q||c.text.toLowerCase().includes(q)||c.tags.some(t=>t.includes(q))))}

/* ---------- Görseller (Fotoğraf Panosu) ----------
   Görsel baytları localStorage'da DEĞİL, ana sürecin dosya deposunda durur; kayıtta yalnızca küçük meta bilgi (img) vardır. */
const IMG_MAX_TOTAL=500*1024*1024; // toplam görsel dosyası sınırı; aşılınca en eski favori olmayan görseller silinir
const imgCache=new Map(),imgPending=new Map(),expanded=new Set(); // "hash:thumb" -> blob URL (en çok 150, LRU)
let io=null,viewerOpen=false,viewerUrl=null,viewerToken=0;
const fmtName=f=>f==="jpg"?"JPEG":String(f).toUpperCase();
const fmtBytes=(n,loc)=>n<1024?n+" B":n<1048576?(n/1024).toLocaleString(loc,{maximumFractionDigits:1})+" KB":(n/1048576).toLocaleString(loc,{maximumFractionDigits:1})+" MB";
function imgStats(m){return fmtName(m.fmt)+" · "+m.w+"×"+m.h+" · "+fmtBytes(m.bytes,L().locale)}
function thumbDims(m){
  const edge=Math.max(m.w,m.h),s=edge>256?256/edge:1;
  let w=Math.max(1,Math.round(m.w*s)),h=Math.max(1,Math.round(m.h*s));
  if(h>160){w=Math.max(1,Math.round(w*160/h));h=160}
  return [w,h];
}
function imgCachedThumb(c){
  const key=c.img.hash+":thumb",hit=imgCache.get(key);
  if(hit){imgCache.delete(key);imgCache.set(key,hit);return hit}
  return null;
}
function imgThumbUrl(c){
  if(!APP||!window.clipvault.readImage)return Promise.resolve(null);
  const hit=imgCachedThumb(c);if(hit)return Promise.resolve(hit);
  const key=c.img.hash+":thumb";
  if(imgPending.has(key))return imgPending.get(key);
  const p=window.clipvault.readImage(c.img.hash,c.img.fmt,"thumb").then(r=>{
    imgPending.delete(key);
    if(!r||!r.data)return null;
    const prev=imgCache.get(key);if(prev)return prev;
    const url=URL.createObjectURL(new Blob([r.data],{type:r.mime}));
    imgCache.set(key,url);
    if(imgCache.size>150){const k=imgCache.keys().next().value;URL.revokeObjectURL(imgCache.get(k));imgCache.delete(k)}
    return url;
  }).catch(()=>{imgPending.delete(key);return null});
  imgPending.set(key,p);
  return p;
}
function imageBody(c){
  const d=L(),[tw,th]=thumbDims(c.img),cached=c.img.thumb?imgCachedThumb(c):null;
  const img=h("img",{class:cached?"thumb":"thumb loading",alt:d.imgAlt+" "+c.text,draggable:"false",width:String(tw),height:String(th),src:cached||undefined});
  const ph=h("span",{class:"noimg"},d.imgNoThumb);
  const btn=h("button",{class:"thumbbtn",type:"button","aria-label":d.viewBtn+": "+c.text,onclick:()=>openViewer(c)},c.img.thumb?img:ph);
  if(c.img.thumb&&!cached){
    const showImg=()=>{img.className="thumb"};
    img.addEventListener("load",showImg);
    img.addEventListener("error",()=>btn.replaceChildren(ph));
    const load=()=>imgThumbUrl(c).then(u=>{if(u){img.setAttribute("src",u);if(img.complete)showImg()}else btn.replaceChildren(ph)});
    if(typeof IntersectionObserver==="function"){ // yalnızca görünür kartların küçük resmi yüklenir
      if(!io)io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);if(e.target.__load)e.target.__load()}}),{rootMargin:"300px"});
      btn.__load=load;io.observe(btn);
    }else load();
  }
  return h("div",{class:"imgwrap"},btn);
}
function dropFiles(rs){ // silinen/budanan görsel kayıtlarının dosyalarını da sil
  const hs=rs.filter(c=>c&&c.kind==="image"&&c.img).map(c=>c.img.hash);if(!hs.length)return;
  for(const k of [...imgCache.keys()])if(hs.some(x=>k.startsWith(x+":"))){URL.revokeObjectURL(imgCache.get(k));imgCache.delete(k)}
  if(APP&&window.clipvault.deleteImages)window.clipvault.deleteImages(hs).catch(()=>{});
}
function addImage(m){
  const d=L();if(!S.set.images)return false;
  const r=ClipHistory.upsertImage(S.clips,m,{create:x=>({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),text:ClipHistory.imageLabel(x),kind:"image",fav:false,tags:[],ts:Date.now(),img:x})});
  if(!r)return false;
  if(r.duplicate)toast(d.toastImgDup); // mevcut kayıt (etiket/favori/id korunarak) en üste taşındı
  else{const gone=[];ClipHistory.prune(S.clips,MAX,gone);ClipHistory.pruneImages(S.clips,IMG_MAX_TOTAL,gone);dropFiles(gone);
    const gi=gone.filter(x=>x.kind==="image").length;toast(gi?d.toastImgPruned(gi):d.toastImgSaved,!!gi)}
  save();render();return true;
}
async function copyImage(c){
  const d=L();
  if(!APP||!window.clipvault.copyImage){toast(d.toastImgCopyErr,true);return}
  try{const r=await window.clipvault.copyImage(c.img.hash,c.img.fmt);
    if(r&&r.ok)toast(d.toastCopied);else toast(r&&r.reason==="missing"?d.toastImgGone:d.toastImgCopyErr,true)}
  catch(e){toast(d.toastImgCopyErr,true)}
}
function closeViewerUrl(){if(viewerUrl){URL.revokeObjectURL(viewerUrl);viewerUrl=null}}
function closeViewer(){viewerOpen=false;viewerToken++;const v=$("#viewer"),im=$("#viewerImg");if(v)v.hidden=true;if(im)im.removeAttribute("src");closeViewerUrl()}
function openViewer(c){
  const v=$("#viewer");if(!v)return;
  const d=L(),im=$("#viewerImg"),info=$("#viewerInfo"),vx=$("#viewerClose"),vc=$("#viewerCopy");
  closeViewerUrl();viewerOpen=true;v.hidden=false;
  const token=++viewerToken;
  vx.setAttribute("aria-label",d.closeBtn);vc.textContent=d.copyBtn;vc.onclick=()=>copyImage(c);
  im.removeAttribute("src");im.setAttribute("alt",d.imgAlt+" "+c.text);
  info.replaceChildren(...[[d.imgFormat,fmtName(c.img.fmt)],[d.imgDims,c.img.w+"×"+c.img.h+" px"],[d.imgSize,fmtBytes(c.img.bytes,d.locale)],[d.imgDate,new Date(c.ts).toLocaleString(d.locale)]].flatMap(([k,x])=>[h("dt",{},k),h("dd",{},x)]));
  if(APP&&window.clipvault.readImage){
    window.clipvault.readImage(c.img.hash,c.img.fmt,"preview").then(r=>{
      if(token!==viewerToken)return;
      if(!r||!r.data){toast(d.toastImgGone,true);return}
      viewerUrl=URL.createObjectURL(new Blob([r.data],{type:r.mime}));im.setAttribute("src",viewerUrl);
    }).catch(()=>{if(token===viewerToken)toast(d.toastImgGone,true)});
  }
  if(vx&&vx.focus)vx.focus();
}

function renderNav(){
  const d=L(),N=[["all",d.navAll],["fav",d.navFav],["link",d.navLink],["code",d.navCode],["text",d.navText],["image",d.navImage]];
  $("#nav").replaceChildren(...N.map(([k,l])=>h("button",{type:"button","aria-current":F.view===k,onclick:()=>{F.view=k;render()}},l,h("span",{class:"n"},String(S.clips.filter(c=>k==="all"||(k==="fav"?c.fav:c.kind===k)).length)))));
}
function card(c,i){
  const d=L(),isImg=c.kind==="image",long=!isImg&&(c.text.length>240||c.text.split("\n").length>5),isOpen=long&&expanded.has(c.id);
  const el=h("li",{class:"clip "+c.kind+(isOpen?" open":"")});
  const body=isImg?imageBody(c):h("pre",{class:"body"+(c.kind==="code"?" mono":"")},c.text);
  const favBtn=h("button",{class:"ghost sm",type:"button","aria-pressed":String(!!c.fav),"aria-label":c.fav?d.favRemAria:d.favAddAria,onclick:()=>{
    c.fav=!c.fav;save();
    if(F.view==="fav"){render();return}
    const ld=L();
    favBtn.setAttribute("aria-pressed",String(!!c.fav));
    favBtn.setAttribute("aria-label",c.fav?ld.favRemAria:ld.favAddAria);
    favBtn.replaceChildren(c.fav?ld.favOn:ld.favOff);
    renderNav();
  }},c.fav?d.favOn:d.favOff);
  const tagRow=h("div",{class:"row"},
    c.tags.map(t=>{const on=hasTag(t);return h("span",{class:"chip"+(on?" active":"")},h("button",{type:"button","aria-pressed":String(on),"aria-label":on?d.unfilterTag(t):d.filterTag(t),onclick:()=>toggleTag(t)},on?h("span",{class:"chk","aria-hidden":"true"},"✓"):null,"#"+t),h("button",{type:"button","aria-label":d.removeTagClip(t),onclick:()=>{c.tags=c.tags.filter(x=>x!==t);save();render()}},"×"))}),
    h("button",{class:"ghost sm",type:"button",onclick:e=>{let done=false;const inp=h("input",{class:"taginp",placeholder:d.newTagPlaceholder,maxlength:20,"aria-label":d.newTagAria});
      const finish=saveVal=>{if(done)return;done=true;saveVal&&inp.value.trim()?setTag(c,inp.value):render()};
      inp.addEventListener("keydown",ev=>{if(ev.key==="Enter")finish(true);if(ev.key==="Escape"){inp.value="";finish(false)}});
      inp.addEventListener("blur",()=>finish(true));e.target.replaceWith(inp);inp.focus()}},d.addTagBtn),
    h("span",{class:"sp"}),
    long&&h("button",{class:"ghost sm",type:"button","aria-expanded":String(isOpen),onclick:e=>{const o=!expanded.has(c.id);if(o)expanded.add(c.id);else expanded.delete(c.id);el.className="clip "+c.kind+(o?" open":"");e.target.textContent=o?L().collapse:L().expand;e.target.setAttribute("aria-expanded",String(o))}},isOpen?d.collapse:d.expand),
    c.kind==="link"&&h("button",{class:"ghost sm",type:"button",onclick:()=>openLink(c.text.trim())},d.open),
    favBtn,
    isImg&&h("button",{class:"ghost sm",type:"button",onclick:()=>openViewer(c)},d.viewBtn),
    h("button",{class:"ghost sm",type:"button",onclick:()=>copy(c)},d.copyBtn),
    h("button",{class:"ghost sm danger",type:"button","aria-label":d.deleteBtn,onclick:()=>{expanded.delete(c.id);S.clips=S.clips.filter(x=>x!==c);dropFiles([c]);save();render()}},d.deleteBtn));
  el.append(h("div",{class:"meta"},h("span",{class:"k"},isImg?d.kindImage:d.kind[c.kind]),h("span",{},rel(c.ts)),h("span",{},isImg?imgStats(c.img):d.stats(c.text.split("\n").length,c.text.length.toLocaleString(d.locale))),i<9&&h("span",{class:"hot"},h("kbd",{title:d.hotkeyTip},String(i+1)))),body,tagRow);
  return el;
}
function render(){
  const d=L(),tc={};S.clips.forEach(c=>c.tags.forEach(t=>tc[t]=(tc[t]||0)+1));
  F.tags=F.tags.filter(t=>tc[t]>0);
  const at=$("#activeTags");
  if(F.tags.length){
    at.hidden=false;
    at.replaceChildren(
      h("span",{class:"active-label"},F.tags.length===1?d.activeLabelOne:d.activeLabelMany(F.tags.length)),
      ...F.tags.map(t=>h("button",{class:"active-chip",type:"button","aria-label":d.removeTagSel(t),onclick:()=>toggleTag(t)},h("span",{class:"chk","aria-hidden":"true"},"✓"),"#"+t,h("span",{class:"x","aria-hidden":"true"},"×"))),
      h("span",{class:"active-actions"},
        F.tags.length>1?h("button",{class:"ghost sm",type:"button",title:F.tagMode==="all"?d.matchAllTip:d.matchAnyTip,onclick:()=>{F.tagMode=F.tagMode==="all"?"any":"all";render()}},F.tagMode==="all"?d.matchAll:d.matchAny):null,
        h("button",{class:"ghost sm",type:"button",onclick:clearTags},d.clear))
    );
  }else{at.hidden=true;at.replaceChildren()}
  const ct=$("#clearTags");
  if(ct){ct.hidden=!F.tags.length;ct.textContent=F.tags.length>1?d.clearN(F.tags.length):d.clear}
  if(io)io.disconnect();
  const list=$("#list"),v=visible();list.replaceChildren();
  if(!v.length){
    const hint=F.tags.length>1&&F.tagMode==="all"?d.emptyMatchAllTags:d.emptyMatchBody;
    list.append(h("li",{class:"empty"},S.clips.length?h("b",{},d.emptyMatchTitle):h("b",{},d.emptyNoneTitle),S.clips.length?hint:d.emptyNoneBody));
  }else v.forEach((c,i)=>list.append(card(c,i)));
  renderNav();
  const ts=sortTags(Object.keys(tc),tc);
  renderDropdowns();
  $("#tags").replaceChildren(...(ts.length?ts.map(t=>{const on=hasTag(t);return h("button",{class:"tagbtn"+(on?" active":""),type:"button","aria-pressed":String(on),onclick:()=>toggleTag(t)},h("span",{class:"tagname"},on?h("span",{class:"chk","aria-hidden":"true"},"✓"):null,"#"+t),h("span",{class:"n"},String(tc[t])))}):[h("div",{class:"opt"},h("small",{},d.tagsEmpty))]));
}

/* Olaylar */
$("#add").onclick=fromClip;
$("#clearTags").onclick=clearTags;
$("#q").oninput=e=>{F.q=e.target.value;render()};
const push=()=>{if(APP)window.clipvault.setSettings({watch:!!S.set.watch,filter:!!S.set.filter,quick:!!S.set.quick,images:!!S.set.images})};
$("#sFilter").onchange=e=>{S.set.filter=e.target.checked;save();push();toast(S.set.filter?L().toastFilterOn:L().toastFilterOff,!S.set.filter)};
$("#sQuick").onchange=e=>{S.set.quick=e.target.checked;save();push();toast(S.set.quick?L().toastQuickOn:L().toastQuickOff)};
{const si=$("#sImages");if(si)si.onchange=e=>{S.set.images=e.target.checked;save();push();toast(S.set.images?L().toastImgOn:L().toastImgOff)}}
{const sa=$("#sAutoStart");if(sa)sa.onchange=async e=>{
  if(!APP||!window.clipvault.setAutoStart)return;
  const next=e.target.checked;
  const r=await window.clipvault.setAutoStart(next).catch(()=>({ok:false}));
  if(r&&r.info)lastSys=r.info;
  if(r&&r.ok){S.set.autostart=next;save();toast(next?L().toastAutoStartOn:L().toastAutoStartOff)}
  else{S.set.autostart=!!(lastSys&&lastSys.autostartEnabled);e.target.checked=S.set.autostart;toast(L().toastAutoStartErr,true)}
  renderSysStatus();
}}
{const sw=$("#sWinHotkey");if(sw)sw.onchange=async e=>{
  if(!APP||!window.clipvault.setWinHotkey)return;
  const next=e.target.checked;
  const r=await window.clipvault.setWinHotkey(next).catch(()=>({ok:false}));
  if(r&&r.info)lastSys=r.info;
  if(r&&r.ok){S.set.winHotkey=next;save();toast(next?L().toastWinHotkeyOn:L().toastWinHotkeyOff)}
  else{S.set.winHotkey=!!(lastSys&&lastSys.winHotkeyEnabled);e.target.checked=S.set.winHotkey;toast(L().toastWinHotkeyErr,true)}
  renderSysStatus();
}}
{const qb=$("#quit");if(qb)qb.onclick=()=>{if(APP&&window.clipvault.quitApp)window.clipvault.quitApp()}}
$("#sWatch").onchange=async e=>{
  if(APP){S.set.watch=e.target.checked;save();push();toast(S.set.watch?L().toastWatchOnApp:L().toastWatchOff);return}
  if(e.target.checked){try{last=await navigator.clipboard.readText();S.set.watch=true;toast(L().toastWatchOnWeb)}catch(x){e.target.checked=false;S.set.watch=false;toast(L().toastWatchDenied,true)}}else S.set.watch=false;save()};
setInterval(async()=>{if(APP||!S.set.watch||!document.hasFocus())return;try{const t=await navigator.clipboard.readText();if(t&&t!==last){last=t;add(t)}}catch(e){}},1500);
document.addEventListener("click",e=>{if(openDd&&!(e.target&&e.target.closest&&e.target.closest(".dd"))){openDd=null;renderDropdowns()}});
document.addEventListener("paste",e=>{if(e.target.closest("input,textarea"))return;const t=e.clipboardData&&e.clipboardData.getData("text");if(t){e.preventDefault();add(t)}});
$("#export").onclick=()=>{const a=h("a",{href:URL.createObjectURL(new Blob([JSON.stringify(S.clips,null,2)],{type:"application/json"})),download:L().exportFile});a.click();URL.revokeObjectURL(a.href)};
$("#clear").onclick=()=>{const d=L(),n=S.clips.filter(c=>!c.fav).length;if(!n)return toast(d.toastNoClear);if(confirm(d.confirmClear(n))){const rm=S.clips.filter(c=>!c.fav);rm.forEach(c=>expanded.delete(c.id));dropFiles(rm);S.clips=S.clips.filter(c=>c.fav);save();render()}};
addEventListener("keydown",e=>{
  if(e.key==="Escape"&&viewerOpen){closeViewer();return}
  const typing=/INPUT|TEXTAREA/.test(document.activeElement.tagName);
  if(e.altKey&&!e.ctrlKey&&!e.metaKey&&e.code==="KeyV"){e.preventDefault();fromClip()}
  else if((e.key==="/"&&!typing)||((e.ctrlKey||e.metaKey)&&e.code==="KeyK")){e.preventDefault();$("#q").focus()}
  else if(e.key==="Escape"&&openDd){openDd=null;renderDropdowns()}
  else if(e.key==="Escape"&&document.activeElement===$("#q")){$("#q").value="";F.q="";render();$("#q").blur()}
  else if(e.key==="Escape"&&!typing&&F.tags.length){clearTags()}
  else if(!typing&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&/^[1-9]$/.test(e.key)){const c=visible()[+e.key-1];if(c)copy(c)}
});
/* Başlangıç: kayıtlı veriyi doğrulayarak yükle (bozuk/şüpheli alanlar atılır) */
async function boot(){
  const d=await Store.load();let merged=0;
  if(d){
    if(Array.isArray(d.clips))S.clips=d.clips.map(c=>ClipHistory.sanitizeClip(c)).filter(Boolean).slice(0,MAX); // metin + görsel kayıtları doğrulanır
    merged=ClipHistory.mergeDuplicates(S.clips); // eski sürümlerden kalan tekrarlar (etiket/favori kaybolmadan)
    if(d.tagTs&&typeof d.tagTs==="object"){S.tagTs={};for(const [k,v] of Object.entries(d.tagTs))if(typeof v==="number"&&Number.isFinite(v))S.tagTs[k]=v}
    if(d.set&&typeof d.set==="object"){
      S.set.filter=d.set.filter!==false;S.set.watch=!!d.set.watch;S.set.quick=d.set.quick!==false;S.set.images=d.set.images!==false;
      S.set.autostart=d.set.autostart===true;S.set.winHotkey=d.set.winHotkey!==false;
      S.set.tagSort=TAG_SORT_KEYS.includes(d.set.tagSort)?d.set.tagSort:"alpha";
      S.set.lang=I18N[d.set.lang]?d.set.lang:"tr";
    }
  }
  $("#sFilter").checked=S.set.filter;$("#sWatch").checked=S.set.watch;$("#sQuick").checked=S.set.quick;if(!APP)$("#qpRow").hidden=true;
  {const si=$("#sImages");if(si)si.checked=S.set.images;const ir=$("#imgRow");if(ir&&!APP)ir.hidden=true;const vw=$("#viewer");if(vw){vw.addEventListener("click",e=>{if(e.target===vw)closeViewer()});const vx=$("#viewerClose");if(vx)vx.onclick=closeViewer}}
  if(APP){
    window.clipvault.onClip(t=>{if(S.set.watch)add(t)});
    window.clipvault.onSkipped(()=>toast(L().toastTooLong(MAX_LEN.toLocaleString(L().locale)),true));
    window.clipvault.onQuickStatus(s=>{
      const reg=Array.isArray(s.registered)?s.registered:[],bad=Array.isArray(s.failed)?s.failed:[],w=Array.isArray(s.warnings)?s.warnings:[];
      lastQp={enabled:!!s.enabled,reg,bad};renderQpStatus();
      if(s.enabled&&s.fresh&&(bad.length||w.length))toast((bad.length?L().qpConflict(bad):"")+w.join(" "),true)});
    window.clipvault.onBlocked(r=>toast(L().toastSensitive(r),true));
    window.clipvault.onImage(m=>addImage(m));
    window.clipvault.onImageSkipped(r=>toast(r==="too_big"?L().toastImgTooBig:L().toastImgInvalid,true));
    if(window.clipvault.onSystemStatus)window.clipvault.onSystemStatus(info=>{lastSys=info;renderSysStatus()});
    if(window.clipvault.getSystemInfo){
      window.clipvault.getSystemInfo().then(async info=>{
        if(!info)return;
        lastSys=info;
        // Güncelleme/yeniden kurulum sonrası yolların güncel kalması için kayıtlı tercihleri Windows'a yansıt.
        if(info.autostartSupported&&S.set.autostart&&window.clipvault.setAutoStart){
          const r=await window.clipvault.setAutoStart(true).catch(()=>null);
          if(r&&r.info)lastSys=r.info;
        }
        if(info.winHotkeySupported&&window.clipvault.setWinHotkey){
          const r=await window.clipvault.setWinHotkey(!!S.set.winHotkey).catch(()=>null);
          if(r&&r.info)lastSys=r.info;
        }
        renderSysStatus();
      }).catch(()=>{});
    }
    if(d&&window.clipvault.gcImages)window.clipvault.gcImages(ClipHistory.imageHashes(S.clips)).catch(()=>{}); // yetim dosyalar (yalnızca kayıtlar yüklendiyse)
  }
  if(merged)save();
  applyLang();pushList();push();render();
  if(merged)toast(L().toastMerged(merged));
}
boot();
