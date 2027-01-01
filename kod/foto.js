/* Yüz bulma: picojs, MIT lisansı, github.com/nenadmarkus/picojs; yuz.bin: github.com/nenadmarkus/pico, MIT */
/* This library is released under the MIT license, see https://github.com/nenadmarkus/picojs */
var pico = {};

pico.unpack_cascade = function(bytes)
{
	//
	const dview = new DataView(new ArrayBuffer(4));
	/*
		we skip the first 8 bytes of the cascade file
		(cascade version number and some data used during the learning process)
	*/
	let p = 8;
	/*
		read the depth (size) of each tree first: a 32-bit signed integer
	*/
	dview.setUint8(0, bytes[p+0]), dview.setUint8(1, bytes[p+1]), dview.setUint8(2, bytes[p+2]), dview.setUint8(3, bytes[p+3]);
	const tdepth = dview.getInt32(0, true);
	p = p + 4
	/*
		next, read the number of trees in the cascade: another 32-bit signed integer
	*/
	dview.setUint8(0, bytes[p+0]), dview.setUint8(1, bytes[p+1]), dview.setUint8(2, bytes[p+2]), dview.setUint8(3, bytes[p+3]);
	const ntrees = dview.getInt32(0, true);
	p = p + 4
	/*
		read the actual trees and cascade thresholds
	*/
	const tcodes_ls = [];
	const tpreds_ls = [];
	const thresh_ls = [];
	for(let t=0; t<ntrees; ++t)
	{
		// read the binary tests placed in internal tree nodes
		Array.prototype.push.apply(tcodes_ls, [0, 0, 0, 0]);
		Array.prototype.push.apply(tcodes_ls, bytes.slice(p, p+4*Math.pow(2, tdepth)-4));
		p = p + 4*Math.pow(2, tdepth)-4;
		// read the prediction in the leaf nodes of the tree
		for(let i=0; i<Math.pow(2, tdepth); ++i)
		{
			dview.setUint8(0, bytes[p+0]), dview.setUint8(1, bytes[p+1]), dview.setUint8(2, bytes[p+2]), dview.setUint8(3, bytes[p+3]);
			tpreds_ls.push(dview.getFloat32(0, true));
			p = p + 4;
		}
		// read the threshold
		dview.setUint8(0, bytes[p+0]), dview.setUint8(1, bytes[p+1]), dview.setUint8(2, bytes[p+2]), dview.setUint8(3, bytes[p+3]);
		thresh_ls.push(dview.getFloat32(0, true));
		p = p + 4;
	}
	const tcodes = new Int8Array(tcodes_ls);
	const tpreds = new Float32Array(tpreds_ls);
	const thresh = new Float32Array(thresh_ls);
	/*
		construct the classification function from the read data
	*/
	function classify_region(r, c, s, pixels, ldim)
	{
		 r = 256*r;
		 c = 256*c;
		 let root = 0;
		 let o = 0.0;
		 const pow2tdepth = Math.pow(2, tdepth) >> 0; // '>>0' transforms this number to int

		 for(let i=0; i<ntrees; ++i)
		 {
			let idx = 1;
			for(let j=0; j<tdepth; ++j)
				// we use '>> 8' here to perform an integer division: this seems important for performance
				idx = 2*idx + (pixels[((r+tcodes[root + 4*idx + 0]*s) >> 8)*ldim+((c+tcodes[root + 4*idx + 1]*s) >> 8)]<=pixels[((r+tcodes[root + 4*idx + 2]*s) >> 8)*ldim+((c+tcodes[root + 4*idx + 3]*s) >> 8)]);

			 o = o + tpreds[pow2tdepth*i + idx-pow2tdepth];

			 if(o<=thresh[i])
				 return -1;

			 root += 4*pow2tdepth;
		}
		return o - thresh[ntrees-1];
	}
	/*
		we're done
	*/
	return classify_region;
}

pico.run_cascade = function(image, classify_region, params)
{
	const pixels = image.pixels;
	const nrows = image.nrows;
	const ncols = image.ncols;
	const ldim = image.ldim;

	const shiftfactor = params.shiftfactor;
	const minsize = params.minsize;
	const maxsize = params.maxsize;
	const scalefactor = params.scalefactor;

	let scale = minsize;
	const detections = [];

	while(scale<=maxsize)
	{
		const step = Math.max(shiftfactor*scale, 1) >> 0; // '>>0' transforms this number to int
		const offset = (scale/2 + 1) >> 0;

		for(let r=offset; r<=nrows-offset; r+=step)
			for(let c=offset; c<=ncols-offset; c+=step)
			{
				const q = classify_region(r, c, scale, pixels, ldim);
				if (q > 0.0)
					detections.push([r, c, scale, q]);
			}
		
		scale = scale*scalefactor;
	}

    return detections;
}

pico.cluster_detections = function(dets, iouthreshold)
{
	/*
		sort detections by their score
	*/
	dets = dets.sort(function(a, b) {
		return b[3] - a[3];
	});
	/*
		this helper function calculates the intersection over union for two detections
	*/
	function calculate_iou(det1, det2)
	{
		// unpack the position and size of each detection
		const r1=det1[0], c1=det1[1], s1=det1[2];
		const r2=det2[0], c2=det2[1], s2=det2[2];
		// calculate detection overlap in each dimension
		const overr = Math.max(0, Math.min(r1+s1/2, r2+s2/2) - Math.max(r1-s1/2, r2-s2/2));
		const overc = Math.max(0, Math.min(c1+s1/2, c2+s2/2) - Math.max(c1-s1/2, c2-s2/2));
		// calculate and return IoU
		return overr*overc/(s1*s1+s2*s2-overr*overc);
	}
	/*
		do clustering through non-maximum suppression
	*/
	const assignments = new Array(dets.length).fill(0);
	const clusters = [];
	for(let i=0; i<dets.length; ++i)
	{
		// is this detection assigned to a cluster?
		if(assignments[i]==0)
		{
			// it is not:
			// now we make a cluster out of it and see whether some other detections belong to it
			let r=0.0, c=0.0, s=0.0, q=0.0, n=0;
			for(let j=i; j<dets.length; ++j)
				if(calculate_iou(dets[i], dets[j])>iouthreshold)
				{
					assignments[j] = 1;
					r = r + dets[j][0];
					c = c + dets[j][1];
					s = s + dets[j][2];
					q = q + dets[j][3];
					n = n + 1;
				}
			// make a cluster representative
			clusters.push([r/n, c/n, s/n, q]);
		}
	}

	return clusters;
}

pico.instantiate_detection_memory = function(size)
{
	/*
		initialize a circular buffer of `size` elements
	*/
	let n = 0;
	const memory = [];
	for(let i=0; i<size; ++i)
		memory.push([]);
	/*
		build a function that:
		(1) inserts the current frame's detections into the buffer;
		(2) merges all detections from the last `size` frames and returns them
	*/
	function update_memory(dets)
	{
		memory[n] = dets;
		n = (n+1)%memory.length;
		dets = [];
		for(i=0; i<memory.length; ++i)
			dets = dets.concat(memory[i]);
		//
		return dets;
	}
	/*
		we're done
	*/
	return update_memory;
}

/* Fotoğraf ayarlama penceresi: yüzü bulup ortalar; elle kaydırma, yakınlaştırma ve döndürme yapılır.
   Yüz bulma tamamen bu cihazda çalışır, fotoğraf hiçbir yere gönderilmez. İlk fotoğraf eklenince yüklenir. */
'use strict';
const Foto = (() => {
  const CIKTI = 360; let kas = null, D = null;
  const kaskad = () => kas = kas || fetch('kod/yuz.bin').then(r => { if(!r.ok) throw 0; return r.arrayBuffer(); }).then(b => pico.unpack_cascade(new Int8Array(b))).catch(() => { kas = null; return null; });
  /* En belirgin yüz: {x, y, s} (resim pikseli). Kenara dayanan yüzler için çevreye boşluk eklenir, eğik başlar için üç açı denenir */
  async function yuzBul(src){
    const K = await kaskad(); if(!K) return null; const w = src.width, h = src.height, m = Math.max(w, h), k = 360/m, bw = Math.round(w*k), bh = Math.round(h*k), P = Math.round(Math.min(bw, bh)*.3), W = bw + 2*P, H = bh + 2*P, hep = [];
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', {willReadFrequently:true});
    for(const a of [0, -18, 18]){
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#9aa4ad'; g.fillRect(0, 0, W, H); g.translate(W/2, H/2); g.rotate(a*Math.PI/180); g.drawImage(src, -bw/2, -bh/2, bw, bh);
      const d = g.getImageData(0, 0, W, H).data, p = new Uint8Array(W*H); for(let i = 0; i < p.length; i++) p[i] = (d[i*4]*3 + d[i*4+1]*6 + d[i*4+2])/10;
      const t = -a*Math.PI/180, r = pico.cluster_detections(pico.run_cascade({pixels:p, nrows:H, ncols:W, ldim:W}, K, {shiftfactor:.08, minsize:Math.round(Math.min(bw, bh)*.12), maxsize:Math.max(W, H), scalefactor:1.1}), .2);
      for(const q of r){ const x = q[1] - W/2, y = q[0] - H/2; hep.push({x:(bw/2 + x*Math.cos(t) - y*Math.sin(t))/k, y:(bh/2 + x*Math.sin(t) + y*Math.cos(t))/k, s:q[2]/k, q:q[3]}); }
      await new Promise(r => setTimeout(r));
    }
    const l = hep.filter(y => y.q > 25 && y.x > 0 && y.y > 0 && y.x < w && y.y < h); if(!l.length) return null; const en = Math.max(...l.map(y => y.q));
    const ad = l.filter(y => y.q > en*.3).sort((a, b) => b.s*Math.sqrt(b.q) - a.s*Math.sqrt(a.q))[0], es = l.filter(y => Math.hypot(y.x - ad.x, y.y - ad.y) < ad.s*.35 && y.s > ad.s*.6 && y.s < ad.s*1.6), T = es.reduce((a, y) => a + y.q, 0);
    return ['x', 'y', 's'].reduce((o, n) => (o[n] = es.reduce((a, y) => a + y[n]*y.q, 0)/T, o), {});
  }
  const oku = kaynak => new Promise((ok, hata) => { const im = new Image(), u = typeof kaynak === 'string' ? kaynak : URL.createObjectURL(kaynak), bit = () => { if(u !== kaynak) URL.revokeObjectURL(u); };
    im.onload = () => { const k = Math.min(1, 1600/Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth*k)); c.height = Math.max(1, Math.round(im.naturalHeight*k)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); bit(); ok(c); };
    im.onerror = e => { bit(); hata(e); }; im.src = u; });
  /* Görünüm: cx, cy ortadaki resim noktası; z bir resim pikselinin çerçeve payı (çerçeve eni = 1) */
  const sinir = () => { const {c} = D; return [1/Math.max(c.width, c.height), Math.max(8/Math.min(c.width, c.height), 1/40)]; };
  function kis(){ const {c} = D, [a, b] = sinir(), y = .5/(D.z = Math.min(b, Math.max(a, D.z))); D.cx = c.width <= 2*y ? c.width/2 : Math.min(c.width - y, Math.max(y, D.cx)); D.cy = c.height <= 2*y ? c.height/2 : Math.min(c.height - y, Math.max(y, D.cy)); }
  function resmet(g, n){
    const {c, cx, cy, z} = D, k = z*n; g.fillStyle = '#e8ece9'; g.fillRect(0, 0, n, n); g.imageSmoothingQuality = 'high';
    if(c.width*k < n - 1 || c.height*k < n - 1){ const q = Math.min(c.width, c.height), u = D.bl = D.bl || (() => { const s = document.createElement('canvas'); s.width = s.height = 16; s.getContext('2d').drawImage(c, (c.width - q)/2, (c.height - q)/2, q, q, 0, 0, 16, 16); return s; })(); g.drawImage(u, 0, 0, n, n); }
    g.drawImage(c, n/2 - cx*k, n/2 - cy*k, c.width*k, c.height*k);
  }
  function ciz(){ if(!D) return; kis(); const v = D.el.querySelector('canvas'); resmet(v.getContext('2d'), v.width); const [a, b] = sinir(); D.el.querySelector('input').value = Math.round(1000*Math.log(D.z/a)/Math.log(b/a)); }
  const yaklas = (k, x = .5, y = .5) => { const z0 = D.z, [a, b] = sinir(), z = Math.min(b, Math.max(a, z0*k)); D.cx += (x - .5)*(1/z0 - 1/z); D.cy += (y - .5)*(1/z0 - 1/z); D.z = z; ciz(); };
  const not = t => { const e = D && D.el.querySelector('.fk-n'); if(e) e.textContent = t; };
  async function ortala(){
    const d = D, {c} = d, m = Math.min(c.width, c.height); d.cx = c.width/2; d.cy = c.height > c.width ? m/2 + (c.height - m)*.3 : c.height/2; d.z = 1/m; ciz(); not('Yüz aranıyor…'); await new Promise(r => setTimeout(r, 30));
    const y = await yuzBul(c).catch(() => null); if(D !== d || d.c !== c) return; if(d.el0) { not(KUL); return; }
    if(!y){ not('Yüz bulunamadı, elle ayarlayın'); return; } d.cx = y.x; d.cy = y.y - y.s*.02; d.z = 1/Math.min(y.s*2.05, m); ciz(); not('Yüz ortalandı. ' + KUL);
  }
  const KUL = 'Kaydırmak için sürükleyin, yakınlaştırmak için iki parmağınızı açın';
  function kapat(s){ const d = D; if(!d) return; D = null; removeEventListener('resize', d.boy); d.el.remove(); d.coz(s || null); }
  function cikti(){ const n = Math.round(Math.min(CIKTI, Math.max(200, 1/D.z))), c = document.createElement('canvas'); c.width = c.height = n; kis(); resmet(c.getContext('2d'), n); return c.toDataURL('image/jpeg', .84); }
  /* Sonuç: ayarlanmış kare fotoğraf ya da vazgeçilince null */
  async function ac(kaynak){
    const c = await oku(kaynak); if(D) kapat(); return new Promise(coz => {
      const el = document.createElement('div'); el.id = 'fotoK'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Fotoğrafı ayarla');
      el.innerHTML = `<div class="fk-k"><h2>Fotoğrafı ayarla</h2><div class="fk-s"><canvas></canvas><i></i></div><p class="fk-n" aria-live="polite"></p><div class="fk-z"><button data-u aria-label="Uzaklaştır">−</button><input type="range" min="0" max="1000" aria-label="Yakınlaştırma"><button data-y aria-label="Yakınlaştır">+</button></div><div class="fk-a"><button class="btn sm" data-o>🎯 Yüzü ortala</button><button class="btn sm" data-d>↻ Döndür</button></div><div class="fk-b"><button class="btn" data-v>Vazgeç</button><button class="btn p" data-t>Tamam</button></div></div>`;
      document.body.append(el); const s = el.querySelector('.fk-s'), v = s.querySelector('canvas'), q = x => el.querySelector(x), P = new Map(); D = {c, el, coz, cx:c.width/2, cy:c.height/2, z:1/Math.min(c.width, c.height), el0:false};
      D.boy = () => { const n = s.clientWidth; v.width = v.height = Math.round(n*Math.min(2, devicePixelRatio || 1)); ciz(); }; addEventListener('resize', D.boy); D.boy();
      const elle = () => { if(!D.el0){ D.el0 = true; not(KUL); } };
      s.onpointerdown = e => { e.preventDefault(); try{ s.setPointerCapture(e.pointerId); }catch(x){} P.set(e.pointerId, [e.clientX, e.clientY]); elle(); };
      s.onpointermove = e => { const o = P.get(e.pointerId); if(!o || !D) return; const n = s.clientWidth, r = s.getBoundingClientRect(), y = [e.clientX, e.clientY];
        if(P.size === 1){ D.cx -= (y[0] - o[0])/n/D.z; D.cy -= (y[1] - o[1])/n/D.z; P.set(e.pointerId, y); ciz(); return; }
        const b = [...P].find(([k]) => k !== e.pointerId)[1], u0 = Math.hypot(o[0] - b[0], o[1] - b[1]) || 1, u1 = Math.hypot(y[0] - b[0], y[1] - b[1]) || 1; D.cx -= (y[0] - o[0])/2/n/D.z; D.cy -= (y[1] - o[1])/2/n/D.z; P.set(e.pointerId, y); yaklas(u1/u0, ((y[0] + b[0])/2 - r.left)/n, ((y[1] + b[1])/2 - r.top)/n); };
      s.onpointerup = s.onpointercancel = e => P.delete(e.pointerId);
      s.addEventListener('wheel', e => { e.preventDefault(); elle(); const r = s.getBoundingClientRect(); yaklas(Math.exp(-e.deltaY*.0016), (e.clientX - r.left)/r.width, (e.clientY - r.top)/r.height); }, {passive:false});
      q('input').oninput = e => { elle(); const [a, b] = sinir(); D.z = a*Math.pow(b/a, e.target.value/1000); ciz(); };
      q('[data-u]').onclick = () => { elle(); yaklas(1/1.15); }; q('[data-y]').onclick = () => { elle(); yaklas(1.15); };
      q('[data-o]').onclick = () => { D.el0 = false; ortala(); };
      q('[data-d]').onclick = () => { const a = D.c, b = document.createElement('canvas'); b.width = a.height; b.height = a.width; const g = b.getContext('2d'); g.translate(b.width, 0); g.rotate(Math.PI/2); g.drawImage(a, 0, 0); D.c = b; D.bl = null; D.el0 = false; ortala(); };
      q('[data-v]').onclick = () => kapat(); q('[data-t]').onclick = () => kapat(cikti());
      el.addEventListener('keydown', e => { if(e.key === 'Escape'){ e.stopPropagation(); kapat(); } else if(e.key === 'Tab'){ const l = [...el.querySelectorAll('button,input')], i = l.indexOf(document.activeElement); e.preventDefault(); l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length].focus(); } }); q('[data-t]').focus({preventScroll:true}); ortala();
    });
  }
  return {ac, kapat, yuzBul, oku, acikMi:() => !!D};
})();
window.Foto = Foto;
