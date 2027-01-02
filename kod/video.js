/* Kendi intro videosu: seçilen video tahtada oynayacak hâle getirilir, parça parça veritabanına yazılır. Ayarlar → Maç introsu açılınca gerektiğinde yüklenir. */
'use strict';
const IntroVideo = (() => {
  const EN_UZUN = 30, EN_BUYUK = 12e6, PARCA = 450000, YEREL_UZUN = 305; let D = null;   // PARCA 3'ün katı: base64 parçaları ayrı ayrı çözülebilsin
  const mb = b => (b/1e6).toFixed(1).replace('.', ',') + ' MB', q = s => D && D.el.querySelector(s), dur = () => { throw {iptal:true}; };
  /* iPhone ve yeni telefonların HEVC videoları tahtada açılmayabilir */
  async function hevc(f){ const t = new TextDecoder('latin1').decode(await (f.size > 12e6 ? new Blob([f.slice(0, 2e6), f.slice(-8e6)]) : f).arrayBuffer()); return /hvc1|hev1|dvh1/.test(t); }
  function ac(f){
    if(!f) return; if(!/^video\//.test(f.type) && !/\.(mp4|mov|webm|m4v|mkv)$/i.test(f.name)){ toast('Bu bir video dosyası değil'); return; }
    const u = URL.createObjectURL(f);
    sheet(`<div class="iv"><div class="sh"><h2>Kendi introm</h2><button class="x" aria-label="Kapat" onclick="sheetKapat()">✕</button></div><div class="iv-v"><video src="${u}" controls playsinline preload="auto"></video></div><p class="iv-b">Video açılıyor…</p><label class="iv-s" hidden>Nereden başlasın? <b></b><input type="range" min="0" step="0.1" value="0"></label><div class="iv-i" hidden><i></i></div><div class="iv-a"><button class="btn" onclick="sheetKapat()">Vazgeç</button><button class="btn p" disabled>Kullan</button></div></div>`);
    const el = document.querySelector('#sheet .iv'), v = el.querySelector('video'), d = D = {el, v, f, u, bas:0};
    const bak = setInterval(() => { if(el.isConnected && document.querySelector('#sheet').classList.contains('ac')) return; clearInterval(bak); d.iptal = true; try{ v.pause(); }catch(e){} v.removeAttribute('src'); URL.revokeObjectURL(u); if(D === d) D = null; }, 300);
    v.onerror = () => { if(d.iptal) return; q('.iv-b').textContent = 'Bu video bu cihazda açılamadı. MP4 bir video seçin ya da videoyu çekildiği telefondan yükleyin.'; };
    v.onloadedmetadata = async () => {
      if(!isFinite(v.duration)){ v.currentTime = 1e7; await new Promise(r => { v.ontimeupdate = r; setTimeout(r, 3000); }); v.ontimeupdate = null; v.currentTime = 0; }
      if(!v.videoWidth){ v.onerror(); return; } d.sn = v.duration; if(!isFinite(d.sn) || d.sn < 1){ q('.iv-b').textContent = 'Video çok kısa, en az 1 saniye olmalı.'; return; }
      q('.iv-b').textContent = `${Math.round(d.sn)} saniye, ${mb(f.size)}` + (d.sn > EN_UZUN + .5 ? `. En çok ${EN_UZUN} saniyesi kullanılır, başlangıcı seçin.` : '');
      if(d.sn > EN_UZUN + .5){ const s = q('.iv-s'), r = s.querySelector('input'); s.hidden = false; r.max = (d.sn - EN_UZUN).toFixed(1); const yz = () => { s.querySelector('b').textContent = `${Math.round(d.bas)}. – ${Math.round(d.bas + EN_UZUN)}. saniye`; }; yz(); r.oninput = () => { d.bas = +r.value; v.currentTime = d.bas; yz(); }; }
      const b = q('.iv-a .p'); b.disabled = false; b.onclick = () => kullan(d);
    };
  }
  function ilerle(d, t, o){ if(d.iptal) dur(); q('.iv-b').textContent = t; const i = q('.iv-i'); i.hidden = false; i.firstChild.style.width = Math.round(o*100) + '%'; }
  /* Büyük, uzun ya da tahtada açılmayabilecek video burada bir kez oynatılıp 720p olarak yeniden kaydedilir */
  async function kucult(d, uz = EN_UZUN, il = ilerle){
    const {v} = d, T = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)), c = document.createElement('canvas');
    if(!T || !c.captureStream) throw new Error('Bu cihaz videoyu küçültemiyor. 12 MB’tan küçük bir MP4 seçin');
    const sn = Math.min(d.sn - d.bas, uz), k = Math.min(1, 1280/Math.max(v.videoWidth, v.videoHeight), 720/Math.min(v.videoWidth, v.videoHeight)); c.width = Math.round(v.videoWidth*k/2)*2; c.height = Math.round(v.videoHeight*k/2)*2; const g = c.getContext('2d', {alpha:false});
    v.controls = false; v.pause(); v.muted = false; v.volume = 1; v.currentTime = d.bas; await new Promise(r => { v.onseeked = r; setTimeout(r, 2500); }); v.onseeked = null; g.drawImage(v, 0, 0, c.width, c.height);
    const ak = c.captureStream(30); let ac_ = null; try{ ac_ = new (window.AudioContext || window.webkitAudioContext)(); await ac_.resume(); const h = ac_.createMediaStreamDestination(); ac_.createMediaElementSource(v).connect(h); h.stream.getAudioTracks().forEach(t => ak.addTrack(t)); }catch(e){}
    const r = new MediaRecorder(ak, {mimeType:T, videoBitsPerSecond:2600000, audioBitsPerSecond:128000}), p = []; r.ondataavailable = e => e.data.size && p.push(e.data); const son = new Promise((ok, no) => { r.onstop = ok; r.onerror = () => no(new Error('Video kaydedilemedi')); });
    let n = 0, gizli = false; const gz = () => { if(document.hidden) gizli = true; }; document.addEventListener('visibilitychange', gz);
    try{
      await v.play(); r.start(500); let sonT = -1, dz = Date.now();
      await new Promise((ok, no) => { const ad = () => { try{
        if(gizli) throw new Error('Hazırlarken ekrandan ayrıldınız, yeniden deneyin'); if(v.currentTime !== sonT){ sonT = v.currentTime; dz = Date.now(); } else if(Date.now() - dz > 8000) throw new Error('Video oynatılamadı');
        g.drawImage(v, 0, 0, c.width, c.height); const g_ = v.currentTime - d.bas; if(!(n++ % 8)) il(d, 'Hazırlanıyor, bu ekrandan ayrılmayın…', Math.min(1, g_/sn)*.6); if(g_ >= sn || v.ended) ok(); else requestAnimationFrame(ad); }catch(e){ no(e); } }; ad(); });
      r.stop(); await son;
    } finally{ document.removeEventListener('visibilitychange', gz); if(r.state !== 'inactive') try{ r.stop(); }catch(e){} v.pause(); ak.getTracks().forEach(t => t.stop()); if(ac_) ac_.close().catch(() => {}); }
    return {blob:new Blob(p, {type:T.split(';')[0]}), sn};
  }
  const b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = no; r.readAsDataURL(b); });
  async function kullan(d){
    q('.iv-a .p').disabled = true; q('.iv-s').hidden = true; const v = Date.now().toString(36), yol = 'gorsel/_intro/' + v; let yazildi = false;
    try{
      ilerle(d, 'Video inceleniyor…', .02); d.v.pause(); const dogru = d.f.size <= EN_BUYUK && d.sn <= EN_UZUN + .5 && Math.max(d.v.videoWidth, d.v.videoHeight) <= 1920 && !/\.mkv$/i.test(d.f.name) && !(await hevc(d.f)); if(d.iptal) dur();
      const {blob, sn} = dogru ? {blob:new Blob([d.f], {type:/webm/.test(d.f.type) ? 'video/webm' : 'video/mp4'}), sn:d.sn} : await kucult(d); if(blob.size < 2000) throw new Error('Video hazırlanamadı'); const b0 = dogru ? .05 : .6;
      const bulut = Store.mod === 'bulut', n = bulut ? Math.ceil(blob.size/PARCA) : 0;
      for(let i = 0; i < n; i++){ ilerle(d, `Yükleniyor: ${mb(i*PARCA)} / ${mb(blob.size)}`, b0 + (1 - b0)*i/n); const s = await b64(blob.slice(i*PARCA, (i + 1)*PARCA)); yazildi = true; await Store.update({[yol + '/' + i]:s}, {ham:true, kesin:true}); }
      if(d.iptal) dur(); await EK.kasa(1, 'introv|' + v, blob); const eski = (S.kurum || {}).intro;
      await Store.update({'kurum/intro':{tip:'ozel', v, n, sn:Math.round(sn*100)/100, boy:blob.size, mime:blob.type, ad:String(d.f.name || 'Video').slice(0, 60)}, ...(eski && eski.v && bulut ? {['gorsel/_intro/' + eski.v]:null} : {})}, {ham:true, kesin:true});
      yazildi = false; sheetKapat(); toast('Videonuz intro oldu');
    }catch(e){
      if(yazildi && Store.mod === 'bulut') Store.update({[yol]:null}, {ham:true}).catch(() => {});
      if(e && e.iptal){ toast('Video yükleme iptal edildi'); return; } console.error(e); if(D !== d) return; d.v.controls = true; q('.iv-i').hidden = true; q('.iv-b').textContent = 'Olmadı: ' + ((e && e.message) || 'bağlantıyı kontrol edip yeniden deneyin'); q('.iv-a .p').disabled = false;
    }
  }
  /* Yüklemeden: video yalnızca bu cihazın tarayıcısında saklanır, internete çıkmaz. Cihaz videoyu açabiliyor mu burada görülür */
  let K = null;
  function kapat(){ const k = K; if(!k) return; K = null; k.el.remove(); URL.revokeObjectURL(k.u); }
  function yerel(f){
    if(!f) return; if(!/^video\//.test(f.type) && !/\.(mp4|mov|webm|m4v|mkv)$/i.test(f.name)){ toast('Bu bir video dosyası değil'); return; } kapat();
    const u = URL.createObjectURL(f), el = document.createElement('div'); el.id = 'ivK'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Bu cihazdaki video');
    el.innerHTML = `<div class="ivk iv"><h2>Bu cihazdaki video</h2><div class="iv-v"><video controls playsinline preload="auto"></video></div><p class="iv-b">Video açılıyor…</p><div class="iv-a"><button class="btn" data-v>Vazgeç</button><button class="btn p" data-t disabled>İntro yap</button></div></div>`;
    document.body.append(el); const k = K = {el, u}, v = el.querySelector('video'), b = el.querySelector('.iv-b'), t = el.querySelector('[data-t]'); el.querySelector('[data-v]').onclick = kapat; let sn = 0;
    el.onkeydown = e => { if(e.key === 'Escape'){ e.stopPropagation(); kapat(); } };
    const olmaz = () => { t.disabled = true; b.textContent = 'Bu cihaz bu videoyu açamıyor. Videoyu MP4 (H.264) olarak kaydedip yeniden seçin.'; };
    v.onerror = () => { if(K === k) olmaz(); };
    v.onloadedmetadata = async () => {
      if(!isFinite(v.duration)){ v.currentTime = 1e7; await new Promise(r => { v.ontimeupdate = r; setTimeout(r, 3000); }); v.ontimeupdate = null; v.currentTime = 0; } if(K !== k) return;
      if(!v.videoWidth){ olmaz(); return; } sn = v.duration; if(!isFinite(sn) || sn < 1){ b.textContent = 'Video çok kısa, en az 1 saniye olmalı.'; return; }
      if(sn > YEREL_UZUN){ b.textContent = `Video ${Math.round(sn/60)} dakika. İntro en çok 5 dakika olabilir.`; return; } b.textContent = `${Math.round(sn)} saniye, ${mb(f.size)}. İnternete yüklenmez. Telefondaysa yayında tahtaya gönderilir.`; t.disabled = false; t.focus({preventScroll:true});
    };
    v.src = u;
    t.onclick = async () => {
      t.disabled = true; v.pause(); b.textContent = 'Kaydediliyor…';
      try{ await sakla(new Blob([f], {type:/webm/.test(f.type) ? 'video/webm' : 'video/mp4'}), sn, f.name, await hevc(f)); if(K === k) kapat(); introYerelBitti('Video bu cihazda hazır'); }
      catch(e){ console.error(e); if(K === k){ b.textContent = 'Olmadı: ' + ((e && e.message) || 'yeniden deneyin'); t.disabled = false; } }
    };
  }
  async function sakla(blob, sn, ad, hv){
    const i = Date.now().toString(36);
    try{ await navigator.storage.persist(); }catch(e){} await EK.kasa(1, 'introl|' + i, blob); const y = await EK.kasa(0, 'introl|' + i); if(!y || y.size !== blob.size){ EK.kasa(1, 'introl|' + i, null); throw new Error('Tarayıcının saklama alanı yetmedi. Cihazda yer açın ya da gizli sekme kullanıyorsanız normal sekmede deneyin'); }
    const e = introYerel(); localStorage.setItem('tm_introL', JSON.stringify({v:i, sn:Math.round(sn*100)/100, boy:blob.size, mime:blob.type, ad:String(ad || 'Video').slice(0, 60), hv:hv ? 1 : 0, ac:true})); if(e) EK.kasa(1, 'introl|' + e.v, null);
  }
  /* Tahta bu video türünü açamadıysa telefonda bir kez oynatılıp herkesin açabildiği türe çevrilir */
  async function donustur(o){
    const f = await EK.kasa(0, 'introl|' + o.v); if(!f){ toast('Video bulunamadı, yeniden seçin'); return; } kapat();
    const u = URL.createObjectURL(f), el = document.createElement('div'); el.id = 'ivK'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Video dönüştürülüyor');
    el.innerHTML = `<div class="ivk iv"><h2>Video dönüştürülüyor</h2><div class="iv-v"><video playsinline preload="auto"></video></div><p class="iv-b">Bu ekrandan ayrılmayın…</p><div class="iv-i"><i></i></div><button class="btn blk" data-v>Vazgeç</button></div>`; document.body.append(el);
    const k = K = {el, u}, v = el.querySelector('video'); el.querySelector('[data-v]').onclick = kapat;
    try{
      await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('Video açılamadı')); v.src = u; }); if(K !== k) return;
      const r = await kucult({v, sn:o.sn, bas:0, f}, YEREL_UZUN, (d, t, p) => { if(K !== k) dur(); el.querySelector('.iv-i i').style.width = Math.round(p/.6*100) + '%'; }); if(K !== k) return;
      await sakla(r.blob, r.sn, o.ad, false); if(K === k) kapat(); introYerelBitti('Video dönüştürüldü');
    }catch(e){ if(e && e.iptal) return; console.error(e); if(K === k) el.querySelector('.iv-b').textContent = 'Olmadı: ' + ((e && e.message) || 'yeniden deneyin'); }
  }
  return {ac, yerel, donustur, kapat, acikMi:() => !!K};
})();
window.IntroVideo = IntroVideo;
