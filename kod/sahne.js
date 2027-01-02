/* Maç yayını sahneleri: yalnızca tahtada (TV modu) yüklenir.
   Stat, gol canlandırması ve konfeti kanvasa çizilir; yazılar sayfanın kendi öğeleridir. */
'use strict';
const Sahne = (() => {
  const sakin = matchMedia('(prefers-reduced-motion: reduce)').matches, TAU = Math.PI*2;
  const rs = t => { const x = Math.sin(t*127.1 + 311.7)*43758.5453; return x - Math.floor(x); };
  const rgb = h => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h||'')); const n = m ? parseInt(m[1], 16) : 0x13693f; return [n>>16, n>>8&255, n&255]; };
  const ton = (h, k) => { const c = rgb(h).map(v => Math.round(k < 0 ? v*(1+k) : v + (255-v)*k)); return `rgb(${c})`; };
  const yaz = (h, a) => `rgba(${rgb(h)},${a})`;

  /* ---------- Gece stadı ---------- */
  function statCiz(w, h, A, B){
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), uf = h*.56;
    let s = g.createLinearGradient(0, 0, 0, uf); s.addColorStop(0, '#020a12'); s.addColorStop(.6, '#07202a'); s.addColorStop(1, '#0d3a38'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    // tribün: sıralar geriye doğru yükselir, yarısı ev sahibinin yarısı konuğun rengi
    for(let r = 0; r < 26; r++){
      const y = uf - 6 - r*(h*.0155), k = 1 - r/40, adim = 7.5*k + 1.5; g.fillStyle = `rgba(2,14,18,${.5})`; g.fillRect(0, y - 3, w, h*.0155);
      for(let x = (r%2)*adim/2; x < w; x += adim){
        const q = rs(x*1.7 + r*91), t = x/w < .5 ? A : B, e = Math.sin(x/w*Math.PI)*h*.035; if(q < .1) continue;
        g.globalAlpha = (.28 + .5*rs(x + r*7))*(1 - r/38); g.fillStyle = q < .58 ? ton(t, .1) : q < .74 ? '#e9f2ee' : q < .87 ? '#c69a72' : '#2b3c44';
        g.beginPath(); g.arc(x, y - e + rs(x*3 + r)*2.5, 1.5*k + .9, 0, TAU); g.fill();
      }
    }
    g.globalAlpha = 1;
    // saha
    s = g.createLinearGradient(0, uf, 0, h); s.addColorStop(0, '#0e5a33'); s.addColorStop(1, '#0a3f24'); g.fillStyle = s; g.fillRect(0, uf, w, h - uf);
    const kx = (x, d) => w/2 + (x - .5)*w*(.9 + d*1.9), ky = d => uf + Math.pow(d, 1.35)*(h - uf);
    for(let i = 0; i < 14; i += 2){ g.fillStyle = 'rgba(255,255,255,.045)'; g.beginPath(); g.moveTo(kx(i/14, 0), uf); g.lineTo(kx((i+1)/14, 0), uf); g.lineTo(kx((i+1)/14, 1), h); g.lineTo(kx(i/14, 1), h); g.fill(); }
    g.strokeStyle = 'rgba(255,255,255,.34)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, uf + 9); g.lineTo(w, uf + 9); g.moveTo(w/2, uf + 9); g.lineTo(w/2, h); g.stroke();
    g.beginPath(); g.ellipse(w/2, ky(.5), w*.25, (h - uf)*.3, 0, 0, TAU); g.stroke();
    // reklam panosu
    g.fillStyle = '#04171a'; g.fillRect(0, uf - 7, w, 13); for(let x = 0; x < w; x += 92){ g.fillStyle = (x/92)%2 ? yaz(x < w/2 ? A : B, .9) : 'rgba(244,196,48,.85)'; g.fillRect(x + 6, uf - 4, 78, 7); }
    // projektörler
    [[.07,.1],[.31,.055],[.69,.055],[.93,.1]].forEach(([x, y]) => { const X = x*w, Y = y*h, r = g.createRadialGradient(X, Y, 2, X, Y, h*.34); r.addColorStop(0, 'rgba(235,250,255,.75)'); r.addColorStop(.14, 'rgba(190,232,255,.26)'); r.addColorStop(1, 'rgba(160,220,255,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = r; g.fillRect(X - h*.34, Y - h*.34, h*.68, h*.68); g.globalCompositeOperation = 'source-over';
      for(let i = 0; i < 4; i++) for(let j = 0; j < 2; j++){ g.fillStyle = '#fbffff'; g.beginPath(); g.arc(X + (i - 1.5)*11, Y + (j - .5)*11, 4.1, 0, TAU); g.fill(); } });
    return c;
  }
  /* Zemin: gorseller/stat-*.webp (Blender ile çizildi). Yavaş yaklaşma CSS'te; kanvasta yalnız flaşlar, toz ve ışık huzmeleri var */
  const TEMA = {gece:{ad:'Gece stadı', gc:'#13693f', hz:.13, hr:['200,236,255']}, gunduz:{ad:'Gündüz stadı', gc:'#1248a8', hz:0, hr:[]}, arena:{ad:'Işıklı arena', gc:'#5a1fd0', hz:.3, hr:['150,70,255','40,150,255']}};
  const stat = {
    kut:null, raf:0, anah:'',
    ac(kut, tema, A, B){
      if(!TEMA[tema]) tema = 'gece'; const k = tema + A + B; if(this.kut === kut && this.anah === k) return; this.kapat(); this.kut = kut; this.anah = k; const T = TEMA[tema];
      kut.innerHTML = '<div class="sb-z"></div><canvas></canvas>'; const z_ = kut.firstChild, cv = kut.lastChild, im = new Image(); im.onload = () => { z_.style.backgroundImage = `url(${im.src})`; }; im.onerror = () => { z_.style.backgroundImage = `url(${statCiz(1120, 630, A, B).toDataURL('image/jpeg', .85)})`; }; im.src = `gorseller/stat-${tema}.webp`;
      const w = cv.width = 960, h = cv.height = 540, g = cv.getContext('2d'), toz = Array.from({length:30}, (_, i) => ({x:rs(i)*w, y:rs(i+50)*h, v:.15 + rs(i+99)*.5, r:.7 + rs(i+7)*1.7})); let fl = [], son = 0, ara = 32, yuk = 0;
      const ciz = t => {
        this.raf = sakin ? 0 : requestAnimationFrame(ciz); if(t - son < ara && son) return; if(son && t - son < 1500){ yuk = yuk*.9 + (t - son)*.1; if(yuk > 75) ara = 110; } son = t; const s = t/1000; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
        if(T.hz) [[.1,.02,.5],[.33,.03,.22],[.67,.03,-.22],[.9,.02,-.5]].forEach(([x, y, a], i) => { const X = x*w, Y = y*h, d = Math.PI/2 - a*.9 + Math.sin(s*(T.hz > .2 ? .8 : .4) + i*1.9)*(T.hz > .2 ? .42 : .2), L = h*1.05, r = T.hr[i%T.hr.length], l = g.createLinearGradient(X, Y, X + Math.cos(d)*L, Y + Math.sin(d)*L); l.addColorStop(0, `rgba(${r},${T.hz})`); l.addColorStop(1, `rgba(${r},0)`); g.fillStyle = l; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(d-.07)*L, Y + Math.sin(d-.07)*L); g.lineTo(X + Math.cos(d+.07)*L, Y + Math.sin(d+.07)*L); g.fill(); });
        if(Math.random() < (tema === 'gunduz' ? .18 : .5)) fl.push({x:Math.random()*w, y:h*(.32 + Math.random()*.27), o:1, r:4 + Math.random()*9});
        fl = fl.filter(f => (f.o -= .13) > 0); fl.forEach(f => { g.fillStyle = `rgba(255,255,255,${f.o})`; g.beginPath(); g.arc(f.x, f.y, 1.5, 0, TAU); g.fill(); g.fillStyle = `rgba(215,238,255,${f.o*.28})`; g.beginPath(); g.arc(f.x, f.y, f.r, 0, TAU); g.fill(); });
        toz.forEach(p => { p.y -= p.v; p.x += Math.sin(s + p.r*9)*.25; if(p.y < 0) p.y = h; g.fillStyle = 'rgba(255,240,200,.22)'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); });
      }; this.raf = requestAnimationFrame(ciz);
    },
    kapat(){ cancelAnimationFrame(this.raf); this.raf = 0; this.anah = ''; if(this.kut) this.kut.innerHTML = ''; this.kut = null; }
  };

  /* ---------- Konfeti ---------- */
  function konfeti(cv, renkler, sn, ust){
    const w = cv.width = 1120, h = cv.height = 630, g = cv.getContext('2d'), t0 = performance.now(); let raf = 0, on = t0, dur = false;
    const P = Array.from({length:ust ? 130 : 170}, (_, i) => { const sol = i%2, a = (sol ? -1.05 : -2.09) + (Math.random()-.5)*.75, v = 480 + Math.random()*620;
      return {x:ust ? Math.random()*w : sol ? -10 : w+10, y:ust ? -Math.random()*h*1.2 : h*.92, vx:ust ? (Math.random()-.5)*50 : Math.cos(a)*v, vy:ust ? 90 + Math.random()*90 : Math.sin(a)*v, d:Math.random()*6, w:7 + Math.random()*9, r:renkler[i%renkler.length], s:3 + Math.random()*6}; });
    const ciz = t => { if(dur) return; const d = Math.min(.05, (t - on)/1000), g0 = (t - t0)/1000; on = t; g.clearRect(0, 0, w, h); g.globalAlpha = Math.max(0, Math.min(1, (sn - g0)/1.2));
      P.forEach(p => { if(!ust){ p.vy += 560*d; p.vx *= 1 - 1.1*d; if(p.vy > 170) p.vy += (170 - p.vy)*3*d; } p.x += p.vx*d + Math.sin(t/300 + p.d)*.8; p.y += p.vy*d; p.d += p.s*d; if(ust && p.y > h + 20){ p.y = -20; p.x = Math.random()*w; }
        g.save(); g.translate(p.x, p.y); g.rotate(p.d*.7); g.scale(1, Math.cos(p.d)); g.fillStyle = p.r; g.fillRect(-p.w/2, -p.w*.3, p.w, p.w*.6); g.restore(); });
      if(g0 < sn) raf = requestAnimationFrame(ciz); else g.clearRect(0, 0, w, h); };
    if(!sakin) raf = requestAnimationFrame(ciz); return () => { dur = true; cancelAnimationFrame(raf); g.clearRect(0, 0, w, h); };
  }

  /* ---------- Gol: top kaleye gider, file esner ---------- */
  function golSim(cv, A, B, vurus){
    const w = cv.width = 1120, h = cv.height = 630, g = cv.getContext('2d'); let raf = 0, dur = false, t0 = 0, on = 0, zaman = 0, vurdu = false, sars = 0, tv = 0;
    const NX = 30, NY = 13, GW = 3.66, GH = 2.44, N = [], ix = (i, j) => j*(NX+1) + i, hx = (Math.random() < .5 ? -1 : 1)*(1.5 + Math.random()*.9), hy = 1.35 + Math.random()*.55;
    for(let j = 0; j <= NY; j++) for(let i = 0; i <= NX; i++){ const v = j/NY, x = -GW + 2*GW*i/NX, y = GH*(1-v), z = .95 + v*1.25; N.push({x, y, z, px:x, py:y, pz:z, s:j===0 || j===NY || i===0 || i===NX, x0:x, y0:y, z0:z}); }
    const LX = 2*GW/NX*1.03, LY = Math.hypot(GH, 1.25)/NY*1.03, top = {x:-hx*.5, y:.11, z:-9.6, vx:0, vy:0, vz:0, a:0, hal:0}, UC = .55, R = .2;
    const AZ = top.z, AX = top.x, yama = []; { const f = (1 + Math.sqrt(5))/2, n = Math.hypot(1, f); for(const a of [-1, 1]) for(const b of [-f, f]) yama.push([0, a/n, b/n], [a/n, b/n, 0], [b/n, 0, a/n]); }
    const kam = {x:0, y:1.45, z:-13}; const pr = (x, y, z) => { const d = z - kam.z, f = 1150/d; return [w/2 + (x - kam.x)*f, h*.53 - (y - kam.y)*f, f]; };
    const adim = d => {
      if(top.hal === 0){ const u = Math.min(1, Math.max(0, (zaman - .25)/UC)), ue = 1.35; top.z = AZ + (ue - AZ)*u; top.x = AX + (hx - AX)*u + Math.sin(u*Math.PI)*-hx*.28; top.y = .2 + (hy - .2)*u + Math.sin(u*Math.PI)*.75; top.a += d*(u > 0 ? 13 : 0); if(u >= 1){ top.hal = 1; top.vx = hx*.5; top.vy = -.6; top.vz = 15; } }
      else { top.vy -= 9.8*d; top.x += top.vx*d; top.y += top.vy*d; top.z += top.vz*d; top.a += d*5; if(top.y < R){ top.y = R; top.vy *= -.42; top.vx *= .8; top.vz *= .8; } }
      for(const n of N){ if(n.s) continue; const vx = (n.x - n.px)*.985, vy = (n.y - n.py)*.985, vz = (n.z - n.pz)*.985; n.px = n.x; n.py = n.y; n.pz = n.z; n.x += vx + (n.x0 - n.x)*.012; n.y += vy - 2.2*d*d + (n.y0 - n.y)*.012; n.z += vz + (n.z0 - n.z)*.012; }
      if(top.hal){ let it = 0; for(const n of N){ if(n.s) continue; const dx = n.x - top.x, dy = n.y - top.y, dd = Math.hypot(dx, dy); if(dd < R*1.9){ const on_ = top.z + R*Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(1, dd/(R*1.9)), 2))); if(n.z < on_){ it += Math.max(0, n.z0 + .0 - n.z + (on_ - n.z)); n.z = on_; } } }
        if(it > 0){ if(!vurdu){ vurdu = true; sars = 1; vurus && vurus(); } top.vz -= 62*d; if(top.vz < -2.2) top.vz = -2.2; top.vx *= 1 - 2*d; } }
      for(let k = 0; k < 3; k++) for(let j = 0; j <= NY; j++) for(let i = 0; i <= NX; i++){ const a = N[ix(i, j)]; if(i < NX) bag(a, N[ix(i+1, j)], LX); if(j < NY) bag(a, N[ix(i, j+1)], LY); }
    };
    const bag = (a, b, L) => { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.sqrt(dx*dx + dy*dy + dz*dz) || 1; if(d <= L) return; const k = (d - L)/d*(a.s || b.s ? 1 : .5); if(a.s && b.s) return; if(!a.s){ a.x += dx*k; a.y += dy*k; a.z += dz*k; } if(!b.s){ b.x -= dx*k; b.y -= dy*k; b.z -= dz*k; } };
    const topCiz = () => { const [x, y, f] = pr(top.x, top.y, top.z), r = R*f, [gx, gy] = pr(top.x, 0, top.z); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(gx, gy, r*1.1, r*.28, 0, 0, TAU); g.fill();
      if(top.hal === 0 && zaman > .31){ for(let i = 1; i < 6; i++){ const u = Math.max(0, (zaman - .25 - i*.018)/UC), z = AZ + (1.35 - AZ)*u, q = pr(AX + (hx - AX)*u + Math.sin(u*Math.PI)*-hx*.28, .2 + (hy - .2)*u + Math.sin(u*Math.PI)*.75, z); g.fillStyle = `rgba(255,255,255,${.17 - i*.028})`; g.beginPath(); g.arc(q[0], q[1], R*q[2], 0, TAU); g.fill(); } }
      const s = g.createRadialGradient(x - r*.35, y - r*.4, r*.1, x, y, r); s.addColorStop(0, '#fff'); s.addColorStop(.65, '#e6ecef'); s.addColorStop(1, '#8d9aa3'); g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = s; g.fill(); g.clip(); g.fillStyle = '#182229';
      const ca = Math.cos(top.a), sa = Math.sin(top.a); yama.forEach(([a, b, c]) => { const Y = b*ca - c*sa, Z = b*sa + c*ca, X = a*.8 + Z*.6, Z2 = Z*.8 - a*.6; if(Z2 > -.05) return; const k = Math.max(.12, -Z2); g.save(); g.translate(x + X*r, y - Y*r); g.rotate(Math.atan2(-Y, X)); g.scale(k, 1); g.beginPath(); for(let i = 0; i < 5; i++) g.lineTo(Math.cos(i*TAU/5)*r*.34, Math.sin(i*TAU/5)*r*.34); g.fill(); g.restore(); }); g.restore(); };
    const ciz = t => {
      if(dur) return; raf = requestAnimationFrame(ciz); if(!t0){ t0 = on = t; } const gercek = Math.min(.05, (t - on)/1000); on = t; const yavas = vurdu && zaman < UC + .25 + .3 ? .42 : 1, d = gercek*yavas; zaman += d; const n = Math.max(1, Math.round(d/.008)); for(let i = 0; i < n; i++) adim(d/n);
      const ue = Math.min(1, Math.max(0, (zaman - .2)/1.2)), e = 1 - Math.pow(1 - ue, 3); kam.z = -13 + e*3.4; kam.x = e*hx*.12; kam.y = 1.45 + e*.15; sars *= .9; const ox = (Math.random()-.5)*26*sars, oy = (Math.random()-.5)*20*sars;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(1, 0, 0, 1, ox, oy); const top_ = top.z > .05; if(top_) topCiz();
      // file
      g.lineWidth = 1.15; g.strokeStyle = 'rgba(240,248,250,.62)'; g.beginPath(); const Q = N.map(n => pr(n.x, n.y, n.z));
      for(let j = 0; j <= NY; j++) for(let i = 0; i <= NX; i++){ const a = Q[ix(i, j)]; if(i < NX){ const b = Q[ix(i+1, j)]; g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } if(j < NY){ const b = Q[ix(i, j+1)]; g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } } g.stroke();
      g.strokeStyle = 'rgba(240,248,250,.34)'; g.beginPath(); for(let i = 0; i <= NX; i++){ const a = pr(-GW + 2*GW*i/NX, GH, 0), b = Q[ix(i, 0)]; g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); }
      for(const s of [-1, 1]) for(let j = 0; j <= NY; j++){ const y = GH*(1 - j/NY), a = pr(s*GW, y, 0), b = Q[ix(s < 0 ? 0 : NX, j)]; g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } g.stroke();
      // direkler
      const d1 = pr(-GW, 0, 0), d2 = pr(-GW, GH, 0), d3 = pr(GW, GH, 0), d4 = pr(GW, 0, 0), yol = () => { g.beginPath(); g.moveTo(d1[0], d1[1]); g.lineTo(d2[0], d2[1]); g.lineTo(d3[0], d3[1]); g.lineTo(d4[0], d4[1]); g.stroke(); }; g.lineJoin = 'round'; g.lineWidth = d1[2]*.13; g.strokeStyle = '#98a7ad'; yol(); g.lineWidth = d1[2]*.085; g.strokeStyle = '#fff'; yol();
      if(!top_) topCiz();
      if(vurdu){ if(!tv) tv = zaman; const q = Math.max(0, 1 - (zaman - tv)*4); if(q > 0){ g.fillStyle = `rgba(255,255,255,${q*.32})`; g.fillRect(-40, -40, w + 80, h + 80); } }
      if(zaman > 6.5){ cancelAnimationFrame(raf); dur = true; }
    };
    raf = requestAnimationFrame(ciz); return () => { dur = true; cancelAnimationFrame(raf); };
  }

  /* ---------- Sahneler ---------- */
  const el = (k, ic) => { const e = document.createElement('div'); e.className = k; if(ic !== undefined) e.innerHTML = ic; return e; }, vh = v => Math.round(Math.min(innerHeight, innerWidth*.62)*v/100);
  /* Geçiş: takım renginde eğik şeritler ekranı kapatır, tam kapanınca sahne değişir */
  function gecis(kok, renk, orta, kapaninca, uzun){
    const e = el('sg-gec' + (uzun ? ' uz' : ''), `<i></i><i></i><i></i><i></i><div>${orta}</div>`); e.style.setProperty('--r', renk); e.style.setProperty('--r2', ton(renk, -.45)); kok.append(e); setTimeout(kapaninca, sakin ? 0 : uzun ? 700 : 470); setTimeout(() => e.remove(), sakin ? 60 : uzun ? 2650 : 1150);
  }
  const plaka = (ust, alt) => `<div class="sg-pl"><b>${ust}</b>${alt ? `<span>${alt}</span>` : ''}</div>`;
  const form = l => l.length ? `<div class="sg-fr">${l.map(x => `<i class="${x}">${x.toUpperCase()}</i>`).join('')}</div>` : '';
  const oyHtml = x => x.oy ? `<span>${x.oy.g}</span><b>${esc(x.oy.ad)}</b>${x.oy.no ? `<i>${esc(x.oy.no)}</i>` : ''}` : x.tek ? '<em>Oyuncu seçiliyor</em>' : '';
  /* Oyuncu seçilince bütün sahne yeniden oynamasın, yalnız kartı değişsin */
  function oyYaz(ym, d){ [['sol', d.ev], ['sag', d.dep]].forEach(([y, x]) => { const k = ym.querySelector(`.sg-t.${y} .sg-oy`), h = oyHtml(x); if(k && k._h !== h){ k._h = h; k.innerHTML = h; k.classList.remove('yn'); void k.offsetWidth; k.classList.add('yn'); } }); }
  function ilk(d){
    const t = (x, yon) => `<div class="sg-t ${yon}" style="--r:${esc(x.t.renk)};--ra:${yaz(x.t.renk, .93)};--rb:${yaz(x.t.renk, .3)}"><div class="sg-zm"></div><div class="sg-lg"><em></em>${logo(x.t, vh(37))}</div><h2>${esc(x.t.ad)}</h2><div class="sg-al">${x.sira ? `<span>${x.sira}</span>` : ''}${form(x.form)}</div><div class="sg-oy">${oyHtml(x)}</div>${x.kadro.length ? `<ul>${x.kadro.map((o, i) => `<li style="--i:${i}">${o.no ? `<b>${esc(o.no)}</b>` : ''}${esc(o.ad)}</li>`).join('')}</ul>` : ''}</div>`;
    return `${t(d.ev, 'sol')}${t(d.dep, 'sag')}<div class="sg-bas">${d.logo}<div><b>${esc(d.ad)}</b><span>${esc(d.tur)}</span></div></div><div class="sg-vs"><b>VS</b></div><div class="sg-alt"><span>Maç birazdan başlıyor</span></div>`;
  }
  /* Maç öncesi karşılaştırma: ortada sayılar, yanlarda son maçlar ve golcüler */
  function kar(v){
    const d = v.kar, yan = (x, y) => `<div class="sg-ky ${y}" style="--r:${esc(x.t.renk)}"><div class="sg-kb">${logo(x.t, vh(15))}<h2>${esc(x.t.ad)}</h2></div><h3>Son maçları</h3>${x.son.length ? x.son.map((s, i) => `<p style="--i:${i}"><i class="${s.s}">${s.s.toUpperCase()}</i>${logo(s.r, vh(4))}<span>${esc(s.r.ad)}</span>${d.kz ? '' : `<b>${s.a}-${s.b}</b>`}</p>`).join('') : '<p class="yk">Henüz maç oynamadı</p>'}${d.kz ? '' : `<h3>Golcüleri</h3>`.replace('Golcüleri', d.sa === 'Gol' ? 'Golcüleri' : 'En skorerleri') + (x.gol.length ? x.gol.map((g, i) => `<p style="--i:${i+3}"><span>${esc(g.ad)}</span><b>${g.n}</b></p>`).join('') : '<p class="yk">Henüz yok</p>')}</div>`;
    return `<div class="sg-ku">${plaka('Karşılaştırma', esc(v.tur))}</div>${yan(d.ev, 's')}<div class="sg-ko">${d.st.map(([ad, a, b, y], i) => { const s = y === 0 ? (+a||99) < (+b||99) ? 1 : (+b||99) < (+a||99) ? -1 : 0 : y === 2 ? 0 : Math.sign(a - b)*y; return `<p style="--i:${i}"><b class="${s > 0 ? 'on' : ''}">${a}</b><span>${esc(ad)}</span><b class="${s < 0 ? 'on' : ''}">${b}</b></p>`; }).join('')}<div>${d.ar.length ? `Aralarındaki maçlar: ${d.kz ? d.ar.map(x => x[0] > x[1] ? esc(d.ev.t.ad) : x[1] > x[0] ? esc(d.dep.t.ad) : 'berabere').join(', ') : d.ar.map(x => `<b>${x[0]}-${x[1]}</b>`).join(' ')}` : 'İlk kez karşılaşıyorlar'}</div></div>${yan(d.dep, 'd')}`;
  }
  function skorSerit(d){ return `<div class="sg-sk"><div style="--r:${esc(d.ev.t.renk)}"><span>${esc(d.ev.t.ad)}</span>${logo(d.ev.t, vh(13))}</div><b>${d.g[0]}<i>-</i>${d.g[1]}</b><div style="--r:${esc(d.dep.t.renk)}">${logo(d.dep.t, vh(13))}<span>${esc(d.dep.t.ad)}</span></div></div>`; }
  /* Her oyuncu bir kez yazılır: ad, gol sayısı, dakikalar (aynı dakikadakiler ×n) */
  const grup = l => { const m = new Map(); l.forEach(o => { const x = m.get(o.ad) || {ad:o.ad, n:0, dk:new Map()}; x.n++; if(o.dk) x.dk.set(o.dk, (x.dk.get(o.dk) || 0) + 1); m.set(o.ad, x); }); return [...m.values()].sort((a, b) => b.n - a.n); };
  const goller = (l, c) => `<div class="sg-go ${c}">${grup(l).slice(0, 3).map((x, i) => `<p style="--i:${i}"><strong>${esc(x.ad)}</strong>${x.n > 1 ? `<u>${x.n}</u>` : ''}${x.dk.size ? `<span>${[...x.dk].map(([d, n]) => `${d}'${n > 1 ? '×' + n : ''}`).join(', ')}</span>` : ''}</p>`).join('')}</div>`;
  const sirada = d => d.sonraki ? `<div class="sg-sr"><b>Sıradaki maç</b>${logo(d.sonraki.ev, vh(4.6))}<span>${esc(d.sonraki.ev.ad)}</span><i>-</i><span>${esc(d.sonraki.dep.ad)}</span>${logo(d.sonraki.dep, vh(4.6))}<em>${esc(d.sonraki.z)}</em></div>` : '';
  /* ---------- Günün özeti ---------- */
  const ozSonuc = (l, s, ad) => `${plaka('Günün sonuçları', esc(ad))}<div class="oz-s ${l.length > 3 ? 'iki' : ''}">${l.map((x, i) => `<div style="--i:${i};--r:${esc(x.ev.renk)};--r2:${esc(x.dep.renk)}"><span class="${x.g[0] < x.g[1] ? 'kb' : ''}">${esc(x.ev.ad)}</span>${logo(x.ev, vh(8))}<b>${x.g[0]} - ${x.g[1]}</b>${logo(x.dep, vh(8))}<span class="${x.g[1] < x.g[0] ? 'kb' : ''}">${esc(x.dep.ad)}</span></div>`).join('')}</div>`;
  const ozGolcu = (l, s) => { const m = l[0]; return `<div class="sg-my" style="--r:${esc(m.t.renk)};--k:${ton(m.t.renk, -.55)}"><div class="sg-mf"><div class="sg-is"></div><div class="sg-mc">${m.g}</div><div class="sg-ml">${logo(m.t, vh(15))}</div></div><div class="sg-mb">${plaka('Günün golcüsü', '')}<h1>${esc(m.ad)}</h1><h3>${esc(m.t.ad)}<i>${m.n} ${esc(s.toLocaleLowerCase('tr'))}</i></h3>${l.length > 1 ? `<div class="oz-g">${l.slice(1).map((x, i) => `<p style="--i:${i}">${logo(x.t, vh(4.4))}<span>${esc(x.ad)}</span><b>${x.n}</b></p>`).join('')}</div>` : ''}</div></div>`; };
  const ozTablo = l => `${plaka('Yeni puan durumu', '')}<div class="oz-t ${l.length > 6 ? 'iki' : ''}" style="--n:${l.length > 6 ? Math.ceil(l.length/2) : l.length}">${l.map((x, i) => `<p style="--i:${i}"><i>${x.s}</i><u class="${x.f > 0 ? 'yu' : x.f < 0 ? 'as' : ''}">${x.f > 0 ? '▲' + x.f : x.f < 0 ? '▼' + -x.f : ''}</u>${logo(x.t, vh(5))}<span>${esc(x.t.ad)}</span><em>${x.o} maç</em><b>${x.p}</b></p>`).join('')}</div>`;
  const ozSira = l => `${plaka('Sıradaki maçlar', '')}<div class="oz-s">${l.map((x, i) => `<div style="--i:${i};--r:${esc(x.ev.renk)};--r2:${esc(x.dep.renk)}"><span>${esc(x.ev.ad)}</span>${logo(x.ev, vh(8))}<b class="z">${esc(x.z)}</b>${logo(x.dep, vh(8))}<span>${esc(x.dep.ad)}</span></div>`).join('')}</div>`;
  function ara(d){
    return `${plaka('Devre arası', esc(d.ad))}${skorSerit(d)}<div class="sg-iki">${goller(d.ev.goller, 's')}${goller(d.dep.goller, 'd')}</div>${d.tablo.length ? `<div class="sg-tb${d.tablo.length < 5 ? ' tek' : ''}"><h3>Puan durumu</h3><div>${d.tablo.map((x, i) => `<p class="${x.bu ? 'bu' : ''}" style="--i:${i}"><i>${x.s}</i>${logo(x.t, vh(3.6))}<span>${esc(x.t.ad)}</span><em>${x.o} maç</em><b>${x.p}</b></p>`).join('')}</div></div>` : ''}`;
  }
  function son(d){
    const k = d.g[0] === d.g[1] ? null : d.g[0] > d.g[1] ? d.ev : d.dep;
    return `<canvas class="sg-kf"></canvas>${k ? `<div class="sg-kz" style="--r:${esc(k.t.renk)};--k:${ton(k.t.renk, -.5)}"><div class="sg-is"></div><div class="sg-lg"><em></em>${logo(k.t, vh(27))}</div></div>${plaka('Kazanan', '')}<h1>${esc(k.t.ad)}</h1>` : `${plaka('Maç sonu', '')}<h1>Dostluk kazandı</h1>`}${skorSerit(d)}<div class="sg-iki">${goller(d.ev.goller, 's')}${goller(d.dep.goller, 'd')}</div>${sirada(d)}`;
  }
  /* Maçın oyuncusu: sistemdeki fotoğrafı (yoksa simgesi), takımı ve sayıları */
  function mvp(d){
    const m = d.mvp, say = (n, t, i) => `<div style="--i:${i}"><b>${n}</b><span>${t}</span></div>`;
    return `<canvas class="sg-kf"></canvas><div class="sg-my" style="--r:${esc(m.t.renk)};--k:${ton(m.t.renk, -.55)}"><div class="sg-mf"><div class="sg-is"></div><div class="sg-mc ${m.foto ? 'ft' : ''}">${m.g}</div><div class="sg-ml">${logo(m.t, vh(15))}</div></div><div class="sg-mb">${plaka('Maçın oyuncusu', '')}<h1>${esc(m.ad)}</h1><h3>${m.no ? `<i>${esc(m.no)}</i>` : ''}${esc(m.t.ad)}</h3><div class="sg-ms">${say(m.mac, esc(d.sayi) + ', bu maçta', 0)}${say(m.top, esc(d.sayi) + ', turnuvada', 1)}${m.kez > 1 ? say(m.kez, 'kez maçın oyuncusu', 2) : ''}</div></div></div>${sirada(d)}`;
  }
  /* Gol sahnesi kendi kendine biter; yeni gol gelirse baştan başlar */
  let golBit = null;
  function gol(kok, d, bitince){
    if(golBit) golBit(true); const s = el('sg-gol'), zm = []; let bitti = false, durdur = [];
    s.style.setProperty('--r', d.t.renk); s.style.setProperty('--k', ton(d.t.renk, -.55)); const z = (ms, f) => zm.push(setTimeout(f, ms));
    golBit = hemen => { if(bitti) return; bitti = true; golBit = null; zm.forEach(clearTimeout); durdur.forEach(f => f()); if(hemen) s.remove(); };
    kok.append(s); s.innerHTML = `<canvas class="sg-sm"></canvas><canvas class="sg-kf"></canvas><div class="sg-yz" aria-label="${esc(d.yazi)}">${[...d.yazi].map((h, i) => `<b style="--i:${i}">${esc(h)}</b>`).join('')}</div>
      <div class="sg-kt"><div class="sg-lg"><em></em>${logo(d.t, vh(20))}</div><div class="sg-ki"><small>${esc(d.t.ad)}${d.dk ? `<i>${d.dk}. dakika</i>` : ''}</small><strong>${esc(d.ad || d.t.ad)}</strong></div>${d.kac > 1 ? `<div class="sg-kc"><b>${d.kac}.</b><span>golü</span></div>` : ''}<div class="sg-sn"><span class="${d.yan ? '' : 'yn'}">${d.g[0]}</span><i>-</i><span class="${d.yan ? 'yn' : ''}">${d.g[1]}</span></div></div>`;
    /* Uzun ad şeride sığana kadar küçülür; yine sığmazsa iki satıra iner */
    const st = s.querySelector('.sg-ki strong'), sg = () => { st.className = ''; st.style.fontSize = ''; let f = parseFloat(getComputedStyle(st).fontSize); const en = f*.62; while(st.scrollWidth > st.clientWidth + 1 && f > en){ f -= 1; st.style.fontSize = f + 'px'; } if(st.scrollWidth > st.clientWidth + 1) st.className = 'ik'; }; sg(); if(document.fonts && document.fonts.ready) document.fonts.ready.then(sg);
    const ht = d.futbol && d.kac === 3, uz = ht ? 1900 : 0; if(ht) s.insertAdjacentHTML('beforeend', `<div class="sg-ht"><span>⚽</span><span>⚽</span><span>⚽</span><b>Hat-trick!</b></div>`);
    let bir = false; const patla = () => { if(bitti || bir) return; bir = true; if(ht) z(2100, () => s.classList.add('hat')); s.classList.add('vur'); durdur.push(konfeti(s.querySelector('.sg-kf'), [d.t.renk, ton(d.t.renk, .45), '#f4c430', '#ffffff'], 4)); z(650, () => s.classList.add('kart')); };
    if(d.futbol && !sakin){ durdur.push(golSim(s.querySelector('.sg-sm'), d.t.renk, d.t.renk, patla)); z(1250, patla); } else z(150, patla);
    z(5300 + uz, () => s.classList.add('git')); z(5800 + uz, () => { s.remove(); if(golBit) golBit(true); bitince && bitince(); });
  }
  /* ---------- İntro (10 sn): çivi çakılır, okul adı ve logosu, takım logoları, top çivilerden sekip gol olur, lig logosu iner ----------
     Görüntü gorseller/intro.mp4 (Blender ile çizildi, okul adı filmin içinde). Logolar ve lig adı canlı veriden gelir.
     Kesmeler: 1.4 okul, 4.2 takımlar, 7.0 top, 8.1 gol ve lig. Film her ekranda 16:9 durur. */
  const INTRO_SN = 10, FILM_OKUL = 'YUNUS EMRE ILKOKULU';
  /* Yuvarlak okul logosu madalyonu kenarına kadar doldurur: resmin çevresindeki boşluk ölçülüp dışarıda bırakılır. Yuvarlak olmayan logo kesilmez, sığdırılır */
  function doldur(im){
    const olc = () => { try{
      const n = 160, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', {willReadFrequently:true}), k = n/Math.max(im.naturalWidth, im.naturalHeight), w = im.naturalWidth*k, h = im.naturalHeight*k; g.drawImage(im, (n - w)/2, (n - h)/2, w, h);
      const p = g.getImageData(0, 0, n, n).data, dl = (x, y) => { const i = (Math.round(y)*n + Math.round(x))*4; return p[i+3] > 60 && Math.min(p[i], p[i+1], p[i+2]) < 236; }; let x0 = n, y0 = n, x1 = -1, y1 = -1;
      for(let y = 0; y < n; y++) for(let x = 0; x < n; x++) if(dl(x, y)){ if(x < x0) x0 = x; if(x > x1) x1 = x; if(y < y0) y0 = y; if(y > y1) y1 = y; }
      const gw = x1 - x0 + 1, gh = y1 - y0 + 1; if(x1 < 0) return; const q = Math.max(gw, gh), m = q*.07, yv = Math.abs(gw - gh) < q*.06 && ![[x0 + m, y0 + m], [x1 - m, y0 + m], [x0 + m, y1 - m], [x1 - m, y1 - m]].some(([x, y]) => dl(x, y));
      const s = n/q*(yv ? 1.04 : .74), dx = (n/2 - (x0 + x1 + 1)/2)/n, dy = (n/2 - (y0 + y1 + 1)/2)/n; im.style.transform = `scale(${s.toFixed(3)}) translate(${(dx*100).toFixed(2)}%,${(dy*100).toFixed(2)}%)`;
    }catch(e){} };
    im.addEventListener('load', olc); if(im.complete && im.naturalWidth) olc();
  }
  function intro(kok, d){
    const px = v => Math.round(Math.min(innerHeight, innerWidth*.5625)*v/100), n = Math.min(d.tk.length, 24), sr = n <= 5 ? 1 : n <= 12 ? 2 : 3, st = Math.ceil(n/sr), ar = n > 1 ? Math.min(.2, 1.05/(n - 1)) : 0, gn = Math.min([0, 36, 32, 25][sr], 164/st), b = Math.min([0, 33, 28, 21][sr], gn*.9), e = el('sg-in');
    const ok = String(d.okul || '').toLocaleUpperCase('tr').replace(/\s+/g, ' ').trim(), film = d.film && (!ok || ok.replace(/İ/g, 'I').includes(FILM_OKUL)), yer = i => { const r = Math.floor(i/st), m = r < sr - 1 ? st : n - st*(sr - 1); return `--x:${((i%st - (m - 1)/2)*gn).toFixed(1)};--y:${((r - (sr - 1)/2)*(b + 3.5)).toFixed(1)}`; };
    const ad = (k, t, en) => `<div class="in-yz ${k}"><b style="--n:${Math.max(en, t.length)}" data-t="${esc(t)}">${esc(t)}</b></div>`;
    e.innerHTML = `<div class="in-f">${d.film ? '<video muted playsinline preload="auto"></video>' : '<div class="in-z"></div>'}${film ? '' : `<div class="in-od">${ok ? ad('in-ok', ok, 14) : ''}</div>`}<div class="in-kr"></div>${d.okulLogo ? `<div class="in-ol"><span class="in-md dolu">${d.okulLogo(px(21))}</span></div>` : ''}
      <div class="in-tk">${d.tk.slice(0, n).map((t, i) => `<span class="in-md" style="width:${px(b)}px;height:${px(b)}px;--t:${(4.4 + i*ar).toFixed(2)}s;${yer(i)}">${logo(t, px(b*.7))}<i></i></span>`).join('')}</div>
      <div class="in-fl"></div><div class="in-is"></div><div class="in-hl"></div><div class="in-lo">${logo(d.logo, px(44))}</div>${ad('in-ad', d.ad, 12)}<div class="in-br u"></div><div class="in-br a"></div>${d.kanal ? `<img class="in-kn" src="${d.kanal}" alt="" style="--lg:${d.kg}" onerror="this.remove()">` : ''}</div>`;
    kok.append(e); const ol = e.querySelector('.in-ol img'); if(ol) doldur(ol); const v = e.querySelector('video'); if(v){ v.src = d.film; v.onerror = () => v.replaceWith(el('in-z')); v.play().catch(() => {}); } return e;
  }
  /* Öğretmenin yüklediği video: kesilmeden, bütün olarak gösterilir */
  function video(kok, url, sesli){
    const e = el('sg-in oz'); e.innerHTML = '<video playsinline preload="auto"></video>'; kok.append(e); const v = e.firstChild; v.src = url; v.muted = !sesli; v.volume = .95; v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); return e;
  }
  /* Başlık yazı tipi önceden iner, intro başlayınca hazır olur */
  if(document.fonts) document.fonts.load('400 40px "Baslik"', 'ÇİVİ').catch(() => {});
  return {intro, video, INTRO_SN, sakin, stat, TEMA, oyYaz, ilk, kar, ara, son, mvp, ozSonuc, ozGolcu, ozTablo, ozSira, gol, gecis, konfeti, durGol:() => golBit && golBit(true), golVar:() => !!golBit, ton};
})();
window.Sahne = Sahne;
