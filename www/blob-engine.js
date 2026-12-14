(function(G){
'use strict';
const REF_D="M184.1 80.4C186.1 85.3 188.4 90.8 188.9 96.1C189.4 101.4 189.2 107.4 187.1 112.1C185.0 116.8 180.8 121.4 176.2 124.4C171.6 127.4 164.7 128.8 159.3 130.2C153.9 131.5 148.4 131.8 143.7 132.5C139.1 133.3 135.3 134.1 131.4 134.8C127.5 135.5 124.0 136.2 120.5 136.7C116.9 137.1 113.5 137.4 110.1 137.7C106.7 137.9 103.4 138.1 100.0 138.2C96.6 138.3 93.3 138.3 89.8 138.2C86.3 138.2 82.9 138.1 79.1 137.9C75.4 137.7 71.5 137.5 67.3 137.1C63.1 136.6 58.8 136.1 53.9 135.4C49.1 134.6 43.5 134.0 38.1 132.3C32.8 130.7 26.4 128.8 22.0 125.5C17.7 122.1 13.9 117.3 12.1 112.4C10.4 107.5 10.6 101.4 11.4 96.1C12.2 90.7 14.6 85.2 16.8 80.4C19.0 75.6 22.1 71.2 24.7 67.1C27.3 63.0 30.0 59.4 32.4 55.8C34.9 52.2 37.1 48.8 39.4 45.4C41.8 42.1 44.0 38.7 46.6 35.6C49.2 32.5 52.0 29.5 55.1 26.9C58.1 24.2 61.5 21.8 65.0 19.7C68.4 17.6 72.2 15.9 76.0 14.4C79.8 13.0 83.8 11.9 87.8 11.1C91.8 10.4 95.9 10.0 100.0 10.0C104.1 9.9 108.2 10.1 112.3 10.7C116.4 11.3 120.5 12.2 124.4 13.5C128.3 14.8 132.2 16.5 135.8 18.4C139.5 20.4 143.0 22.7 146.2 25.3C149.5 27.9 152.6 30.8 155.4 33.9C158.3 37.0 160.8 40.4 163.3 43.9C165.7 47.4 167.7 51.1 170.0 55.0C172.2 58.8 174.4 62.7 176.7 66.9C179.1 71.1 182.0 75.6 184.1 80.4Z";
const FLOOR=138.2, FACE_S=1.22, TAU=Math.PI*2;
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
// fixed material (was the 60% slider position in v2)
const SOFT=.6, LIQ=.6;
const K_S=lerp(.16,.035,SOFT), BETA=lerp(.18,.42,SOFT), K_P=lerp(.35,.9,LIQ), DAMP120=lerp(.972,.9925,LIQ);

/* ---------- ref shape → N points by arc length (pure math, no DOM) ---------- */
const SAMPLES={};
function sampleRef(N){
  if(SAMPLES[N])return SAMPLES[N];
  const v=REF_D.match(/-?\d*\.?\d+/g).map(Number);const poly=[];let x=v[0],y=v[1];
  for(let k=2;k+5<v.length;k+=6){const [a,b,c,d,e,f]=v.slice(k,k+6);
    for(let s=0;s<16;s++){const t=s/16,u=1-t;poly.push([u*u*u*x+3*u*u*t*a+3*u*t*t*c+t*t*t*e,u*u*u*y+3*u*u*t*b+3*u*t*t*d+t*t*t*f])}x=v[k+4];y=v[k+5]}
  const L=[0];for(let i=1;i<=poly.length;i++){const p=poly[i%poly.length],q=poly[i-1];L.push(L[i-1]+Math.hypot(p[0]-q[0],p[1]-q[1]))}
  const tot=L[L.length-1],out=[];let j=0;
  for(let i=0;i<N;i++){const s=tot*i/N;while(L[j+1]<s)j++;const t=(s-L[j])/(L[j+1]-L[j]),p=poly[j],q=poly[(j+1)%poly.length];out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])}
  return SAMPLES[N]=out;
}
/* ---------- colour palettes + sprites (cached per colour & dpr) ---------- */
const hexRgb=h=>{h=h.trim();if(h.startsWith('rgb')){return h.match(/\d+/g).slice(0,3).map(Number)}h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');const n=parseInt(h,16);return [n>>16&255,n>>8&255,n&255]};
const mixc=(a,b,t)=>[0,1,2].map(i=>Math.round(a[i]+(b[i]-a[i])*t));
const rgba=(c,a)=>`rgba(${c[0]},${c[1]},${c[2]},${a})`;
const PAL={};
function palette(hex){
  if(PAL[hex])return PAL[hex];
  const c=hexRgb(hex),lum=(.2126*c[0]+.7152*c[1]+.0722*c[2])/255,white=lum>.93;
  // hue-preserving shade: darken + keep saturation (no grey mud); white gets a cool neutral
  const shade=white?[118,126,142]:mixc(c,[0,0,0],.5);
  const light=white?[255,255,255]:mixc(c,[255,255,255],.6);
  const p={c,fill:rgba(c,1),light,shade,white,lum,rimS:rgba(shade,white?.08:.11),rimL:rgba(light,.11)};
  // sheen sprite (64×40 world units, drawn rotated/affine-mapped onto the body, clipped)
  const S=4,W=64*S,H=40*S,cv=mk(W,H),x=cv.getContext('2d');
  x.save();x.translate(W/2,H/2);x.scale(1,H/W);
  let g=x.createRadialGradient(0,0,0,0,0,W/2);
  const a=white?0:(lum>.7?.5:.62);
  g.addColorStop(0,rgba(light,a));g.addColorStop(.55,rgba(light,a*.42));g.addColorStop(1,rgba(light,0));
  x.fillStyle=g;x.beginPath();x.arc(0,0,W/2,0,TAU);x.fill();x.restore();
  // crisp specular: small, near-white, tight falloff
  x.save();x.translate(W*.36,H*.42);x.scale(1,.55);
  g=x.createRadialGradient(0,0,0,0,0,9*S);const sa=white?.0:.92;
  g.addColorStop(0,`rgba(255,255,255,${sa})`);g.addColorStop(.55,`rgba(255,255,255,${sa*.8})`);g.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=g;x.beginPath();x.arc(0,0,9*S,0,TAU);x.fill();x.restore();
  p.sheen=cv;
  const fm=(t)=>rgba(mixc(c,white?[118,126,142]:shade,t),1);
  p.fur=white?{front:[fm(0),fm(.05),fm(.2)],back:fm(.2)}:{front:[rgba(mixc(c,light,.1),1),fm(.1),fm(.36)],back:fm(.4)};
  return PAL[hex]=p;
}
function mk(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
const BS=128;
const SKD={
  smooth:{gloss:'full',rim:'full'},
  fluffy:{gloss:null,rim:null,tex:'fuzz',fur:true},
  matte:{gloss:null,rim:'velvet',tex:'grain'},
  jelly:{gloss:null,rim:'jelly',tex:'jelly',alpha:.84}
};
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const TW=320,TH=220;
function texSprite(P,kind){
  const T=P.tex||(P.tex={});if(T[kind])return T[kind];
  const c=mk(TW,TH),x=c.getContext('2d'),R=rng(kind.length*131+7),li=P.light,sh=P.shade,w=P.white;
  const sheen=(cx,cy,r,a)=>{const g=x.createRadialGradient(cx,cy,0,cx,cy,r);g.addColorStop(0,rgba(li,a));g.addColorStop(1,rgba(li,0));x.fillStyle=g;x.save();x.translate(0,cy*(1-.7));x.scale(1,.7);x.fillRect(cx-r,cy-r,2*r,2*r);x.restore()};
  if(kind==='fuzz'){
    sheen(TW*.34,TH*.3,TW*.42,w?0:.13);
    x.lineCap='round';x.lineWidth=1.5;
    for(let i=0;i<1100;i++){const px=R()*TW,py=R()*TH,ang=Math.PI/2+(R()-.5)*1.5+(px/TW-.5)*1.1,l=3+R()*5,lite=R()<.5;
      x.strokeStyle=lite?(w?'rgba(255,255,255,.0)':rgba(li,.1+R()*.14)):rgba(sh,(w?.07:.1)+R()*.1);
      if(w&&lite)continue;
      x.beginPath();x.moveTo(px,py);x.lineTo(px+Math.cos(ang)*l,py+Math.sin(ang)*l);x.stroke()}
  }else if(kind==='grain'){
    sheen(TW*.34,TH*.3,TW*.5,w?0:.17);
    for(let i=0;i<2600;i++){const px=R()*TW,py=R()*TH,lite=R()<.5;
      if(w&&lite)continue;x.fillStyle=lite?rgba(li,.12+R()*.12):rgba(sh,.07+R()*.1);x.fillRect(px,py,1.4,1.4)}
  }else if(kind==='jelly'){
    let g=x.createRadialGradient(TW*.5,TH*.86,0,TW*.5,TH*.86,TW*.5);g.addColorStop(0,rgba(w?[255,255,255]:li,w?.5:.42));g.addColorStop(1,rgba(li,0));
    x.save();x.translate(0,TH*.86*(1-.5));x.scale(1,.5);x.fillStyle=g;x.fillRect(0,0,TW,TH*2);x.restore();
    x.lineCap='round';x.strokeStyle='rgba(255,255,255,.78)';x.lineWidth=9;x.beginPath();x.ellipse(TW*.5,TH*.62,TW*.36,TH*.38,0,Math.PI*1.1,Math.PI*1.36);x.stroke();
    x.lineWidth=5;x.strokeStyle='rgba(255,255,255,.55)';x.beginPath();x.ellipse(TW*.5,TH*.62,TW*.36,TH*.38,0,Math.PI*1.4,Math.PI*1.46);x.stroke();
    x.fillStyle='rgba(255,255,255,.7)';x.beginPath();x.arc(TW*.2,TH*.5,4.5,0,TAU);x.fill();
    [[.66,.6,13],[.76,.42,7],[.3,.72,9],[.55,.76,6],[.8,.66,9],[.42,.55,5],[.17,.62,5],[.63,.33,4]].forEach(([u,v,r])=>{const bx=TW*u,by=TH*v;
      x.fillStyle=rgba(li,.14);x.beginPath();x.arc(bx,by,r,0,TAU);x.fill();x.strokeStyle='rgba(255,255,255,.55)';x.lineWidth=1.8;x.beginPath();x.arc(bx,by,r,0,TAU);x.stroke();
      x.fillStyle='rgba(255,255,255,.85)';x.beginPath();x.arc(bx-r*.35,by-r*.38,Math.max(1.3,r*.22),0,TAU);x.fill()});
  }
  return T[kind]=c;
}
function bodySprite(P,skin){if(skin==='jelly')return jellyBody(P);
  const c=mk(BS,BS),x=c.getContext('2d');x.fillStyle=P.fill;x.fillRect(0,0,BS,BS);x.scale(BS,BS);
  const g=x.createRadialGradient(.38,.3,0,.42,.38,.78);g.addColorStop(0,rgba(P.light,P.white?0:.22));g.addColorStop(.42,rgba(P.light,0));g.addColorStop(.72,rgba(P.shade,0));g.addColorStop(1,rgba(P.shade,P.white?.3:.34));
  x.fillStyle=g;x.fillRect(0,0,1,1);
  const s=x.createLinearGradient(0,0,0,1),sc=P.white?[0,0,0]:P.shade,sa=P.white?1:1.25;[[0,0],[.55,0],[.78,.06],[.9,.14],[1,.27]].forEach(([o,a])=>s.addColorStop(o,rgba(sc,a*sa)));
  x.fillStyle=s;x.fillRect(0,0,1,1);return c}
function jellyBody(P){const c=mk(BS,BS),x=c.getContext('2d');x.fillStyle=P.white?'rgb(232,241,252)':P.fill;x.fillRect(0,0,BS,BS);x.scale(BS,BS);
  const g=x.createRadialGradient(.5,.6,0,.5,.55,.78),w=P.white;g.addColorStop(0,rgba(P.light,w?0:.3));g.addColorStop(.45,rgba(P.light,w?0:.08));g.addColorStop(.8,rgba(P.shade,w?.14:.3));g.addColorStop(1,rgba(P.shade,w?.34:.46));
  x.fillStyle=g;x.fillRect(0,0,1,1);return c}
const HORN_SIL='M43.25 155.25C43.25 155.25 43.38 152.92 45.25 156.25C47.12 159.58 51.58 170.12 54.50 175.25C57.42 180.38 60.25 183.75 62.75 187.00C65.25 190.25 66.58 191.92 69.50 194.75C72.42 197.58 74.96 200.50 80.25 204.00C85.54 207.50 92.54 212.38 101.25 215.75C109.96 219.12 126.29 220.08 132.50 224.25C138.71 228.42 137.46 235.50 138.50 240.75C139.54 246.00 138.92 251.96 138.75 255.75C138.58 259.54 138.00 261.38 137.50 263.50C137.00 265.62 136.50 266.75 135.75 268.50C135.00 270.25 134.08 272.17 133.00 274.00C131.92 275.83 131.54 277.33 129.25 279.50C126.96 281.67 121.83 285.33 119.25 287.00C116.67 288.67 117.00 288.75 113.75 289.50C110.50 290.25 104.62 292.12 99.75 291.50C94.88 290.88 90.33 288.83 84.50 285.75C78.67 282.67 69.75 276.75 64.75 273.00C59.75 269.25 56.42 265.38 54.50 263.25C52.58 261.12 54.29 261.58 53.25 260.25C52.21 258.92 50.42 258.79 48.25 255.25C46.08 251.71 42.46 244.96 40.25 239.00C38.04 233.04 35.88 227.83 35.00 219.50C34.12 211.17 34.54 196.83 35.00 189.00C35.46 181.17 36.38 178.12 37.75 172.50C39.12 166.88 43.25 155.25 43.25 155.25Z';
const HORN_DARK='M42.00 162.25C42.46 165.75 41.00 182.67 41.50 191.50C42.00 200.33 42.92 207.75 45.00 215.25C47.08 222.75 50.83 230.96 54.00 236.50C57.17 242.04 61.46 245.79 64.00 248.50C66.54 251.21 66.50 250.79 69.25 252.75C72.00 254.71 76.33 258.08 80.50 260.25C84.67 262.42 89.92 264.75 94.25 265.75C98.58 266.75 103.08 266.54 106.50 266.25C109.92 265.96 112.08 265.33 114.75 264.00C117.42 262.67 120.38 260.25 122.50 258.25C124.62 256.25 125.88 254.83 127.50 252.00C129.12 249.17 131.33 244.92 132.25 241.25C133.17 237.58 132.12 230.58 133.00 230.00C133.88 229.42 136.54 234.75 137.50 237.75C138.46 240.75 138.71 244.04 138.75 248.00C138.79 251.96 138.46 257.79 137.75 261.50C137.04 265.21 135.83 267.54 134.50 270.25C133.17 272.96 132.08 275.17 129.75 277.75C127.42 280.33 125.04 283.46 120.50 285.75C115.96 288.04 107.08 290.96 102.50 291.50C97.92 292.04 96.42 290.25 93.00 289.00C89.58 287.75 87.00 287.00 82.00 284.00C77.00 281.00 67.71 274.71 63.00 271.00C58.29 267.29 56.25 264.67 53.75 261.75C51.25 258.83 50.29 257.62 48.00 253.50C45.71 249.38 42.12 242.92 40.00 237.00C37.88 231.08 36.04 226.12 35.25 218.00C34.46 209.88 34.67 196.17 35.25 188.25C35.83 180.33 37.62 174.83 38.75 170.50C39.88 166.17 41.54 158.75 42.00 162.25Z';
const HORN_LIGHT='M43.20 155.20C43.20 155.20 43.32 152.87 45.20 156.20C47.08 159.53 51.57 170.07 54.50 175.20C57.43 180.33 60.30 183.73 62.80 187.00C65.30 190.27 66.60 191.97 69.50 194.80C72.40 197.63 74.92 200.50 80.20 204.00C85.48 207.50 92.48 212.43 101.20 215.80C109.92 219.17 127.12 222.25 132.50 224.20C137.88 226.15 133.67 226.03 133.50 227.50C133.33 228.97 132.17 231.08 131.50 233.00C130.83 234.92 130.42 237.83 129.50 239.00C128.58 240.17 127.08 239.67 126.00 240.00C124.92 240.33 124.00 240.83 123.00 241.00C122.00 241.17 121.00 240.83 120.00 241.00C119.00 241.17 118.00 241.83 117.00 242.00C116.00 242.17 115.00 242.17 114.00 242.00C113.00 241.83 112.00 241.17 111.00 241.00C110.00 240.83 109.00 241.17 108.00 241.00C107.00 240.83 106.00 240.50 105.00 240.00C104.00 239.50 103.00 238.33 102.00 238.00C101.00 237.67 100.00 238.33 99.00 238.00C98.00 237.67 97.00 236.50 96.00 236.00C95.00 235.50 94.00 235.33 93.00 235.00C92.00 234.67 91.00 234.50 90.00 234.00C89.00 233.50 88.00 232.67 87.00 232.00C86.00 231.33 85.00 230.67 84.00 230.00C83.00 229.33 82.00 228.50 81.00 228.00C80.00 227.50 79.00 227.67 78.00 227.00C77.00 226.33 77.00 225.83 75.00 224.00C73.00 222.17 68.00 218.00 66.00 216.00C64.00 214.00 64.00 213.33 63.00 212.00C62.00 210.67 61.00 209.17 60.00 208.00C59.00 206.83 58.00 206.33 57.00 205.00C56.00 203.67 55.00 201.83 54.00 200.00C53.00 198.17 52.00 197.00 51.00 194.00C50.00 191.00 49.00 185.00 48.00 182.00C47.00 179.00 45.80 180.47 45.00 176.00C44.20 171.53 43.20 155.20 43.20 155.20Z';
const HORN_BOX={x0:30,y0:150,w:114,h:146,ax:95,ay:268};
const _hornSpr={};
function hornMark(id){
  const one='<g clip-path="url(#'+id+')"><path d="'+HORN_SIL+'" fill="#ED231D"/><path d="'+HORN_DARK+'" fill="#A80304"/><path d="'+HORN_LIGHT+'" fill="#F23A31"/></g>';
  return '<defs><clipPath id="'+id+'"><path d="'+HORN_SIL+'"/></clipPath></defs>'
    +'<g transform="translate(-72 -94.94) scale(0.34)">'+one+'</g>'
    +'<g transform="translate(72 -94.94) scale(-0.34 0.34)">'+one+'</g>';
}
function hornSprite(dk){if(_hornSpr[dk])return _hornSpr[dk];
  const R=2,c=mk(Math.ceil(HORN_BOX.w*R),Math.ceil(HORN_BOX.h*R)),g=c.getContext('2d'),pal=dk?['#A3120E','#6E0806','#B21A14']:['#ED231D','#A80304','#F23A31'];g.scale(R,R);g.translate(-HORN_BOX.x0,-HORN_BOX.y0);
  const sil=new Path2D(HORN_SIL);g.fillStyle=pal[0];g.fill(sil);g.clip(sil);g.fillStyle=pal[1];g.fill(new Path2D(HORN_DARK));g.fillStyle=pal[2];g.fill(new Path2D(HORN_LIGHT));
  return _hornSpr[dk]={cv:c,x:HORN_BOX.x0-HORN_BOX.ax,y:HORN_BOX.y0-HORN_BOX.ay,w:HORN_BOX.w,h:HORN_BOX.h,scale:0.2667,fl:0.67,sink:14.7,k:0.4}}
let SHADOW=null;
function shadowSprite(){if(SHADOW)return SHADOW;const W=256,H=64,c=mk(W,H),x=c.getContext('2d');x.translate(W/2,H/2);x.scale(1,H/W);
  const g=x.createRadialGradient(0,0,0,0,0,W/2);g.addColorStop(0,'rgba(0,0,0,.55)');g.addColorStop(.5,'rgba(0,0,0,.28)');g.addColorStop(1,'rgba(0,0,0,0)');
  x.fillStyle=g;x.beginPath();x.arc(0,0,W/2,0,TAU);x.fill();return SHADOW=c}

/* ---------- shared scheduler: one RAF for all blobs, stops when nothing moves ---------- */
const BLOBS=new Set();let raf=0,last=0;
const perf={frames:0,tickMs:0,tickMax:0,ticks:[],physMs:0,renderMs:0};
let MANUAL=false,simNow=0;
function wakeLoop(){if(!MANUAL&&!raf&&!document.hidden)raf=requestAnimationFrame(tick)}
// deterministic stepping for tests/recording: physics + CSS animations advanced by the same clock
function manual(on){MANUAL=on;if(on&&raf){cancelAnimationFrame(raf);raf=0}if(!on){last=0;wakeLoop()}}
function advance(dt){simNow+=dt;for(const b of BLOBS)b._frame(dt,simNow*1000);
  for(const a of document.getAnimations()){if(a.__t0===undefined){a.__t0=simNow;a.pause()}a.currentTime=(simNow-a.__t0)*1000}}
function tick(now){raf=0;const t0=performance.now();const dt=last?Math.min(.05,(now-last)/1000):1/60;last=now;let any=false;
  for(const b of BLOBS)if(b._frame(dt,now))any=true;
  const ms=performance.now()-t0;perf.frames++;perf.tickMs+=ms;perf.tickMax=Math.max(perf.tickMax,ms);if(perf.ticks.length<4000)perf.ticks.push(ms);
  if(any)wakeLoop();else last=0}
document.addEventListener('visibilitychange',()=>{last=0;if(!document.hidden){for(const b of BLOBS)b._wake();wakeLoop()}});
// shared cursor for gaze
const PTR={x:-1,y:-1,in:false};
addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;PTR.x=e.clientX;PTR.y=e.clientY;PTR.in=true;for(const b of BLOBS)b._faceWake();wakeLoop()},{passive:true});
document.addEventListener('pointerleave',()=>{PTR.in=false},{passive:true});
let IO=null;
function io(){if(IO||!('IntersectionObserver'in window))return IO;IO=new IntersectionObserver(es=>{for(const e of es){const b=e.target.__blob;if(!b)continue;b.visible=e.isIntersecting;if(b.visible){b._wake();wakeLoop()}}});return IO}
addEventListener('scroll',()=>{for(const b of BLOBS)b._rect=null},{passive:true,capture:true});
addEventListener('resize',()=>{for(const b of BLOBS){b._rect=null;b._resize()}},{passive:true});

/* ---------- behaviours: poses (idle attitude) and agent states ---------- */
const pulse=(t,p)=>{const s=Math.sin(TAU*t/p);return s>0?s*s:0};
const rnd=(a,b)=>a+Math.random()*(b-a);
const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
// o = {sx,sy,lean,tilt,lift,gx,gy,cw,busy}; cw = how much gaze follows the cursor.
// b.ph(p) phase 0..1 since state start (in sync with the CSS icon animation, which restarts on switch)
// b.beat(key,p,off) fires once per period at phase `off` → physics impulses synced to icon beats.
function idleLife(b,t,o){// shared idle life: glances + weight shifts (each wakes physics briefly)
  const e=b.ev;if(t>e.next){e.next=t+rnd(2,4);const k=Math.random();
    if(k<.55){e.gUntil=t+rnd(.6,1.1);e.gx=rnd(-4.5,4.5);e.gy=rnd(-3.5,2.5)}
    else if(k<.85){e.sUntil=t+rnd(1.2,1.8);e.lean=rnd(-1,1)>0?7:-7;b.imp.push(e.lean>0?1:-1,90)}
    else b.imp.hopA(120)}
  if(t<(e.gUntil||0)){o.gx=e.gx;o.gy=e.gy;o.cw=.15}
  if(t<(e.sUntil||0)){o.lean+=e.lean*ease((e.sUntil-t)/.5)}}
const POSES={
  normal:   {label:'Обычный',   f:(b,t,o)=>{o.cw=1;idleLife(b,t,o)}},
  curious:  {label:'Любопытный',f:(b,t,o)=>{o.sy=1.04;o.sx=.97;o.lean=8;o.tilt=.24;o.lift=-1.5;o.gx=4.2;o.gy=-3.4;o.cw=0;const e=b.ev;
               if(t>e.next){e.next=t+rnd(2.2,3.6);e.until=t+rnd(.6,1);b.imp.push(-1,45)} if(t<e.until){o.cw=1;o.tilt=.1;o.lean=4}}},
  confident:{label:'Уверенный', f:(b,t,o)=>{o.sy=1.08;o.sx=.94;o.lift=-3.5;o.gy=-1.6;o.cw=.3;o.lean=5.5*Math.sin(t*1.1);o.tilt=-.05*Math.sin(t*1.1);o.busy=true}},
  shy:      {label:'Застенчивый',f:(b,t,o)=>{o.sx=1.05;o.sy=.94;o.lean=-9;o.tilt=-.17;o.lift=2.5;o.gx=-4.2;o.gy=3.4;o.cw=0;const e=b.ev;
               if(t>e.next){e.next=t+rnd(1.8,3.4);e.until=t+rnd(.3,.5)} if(t<e.until){o.cw=.9;o.lean=-6}}},
  dreamy:   {label:'Мечтательный',f:(b,t,o)=>{o.lean=7*Math.sin(t*.7);o.tilt=.12*Math.sin(t*.7+1);o.lift=-2;o.gx=1.5+2.2*Math.sin(t*.37);o.gy=-4;o.cw=0;o.sy=1+.025*Math.sin(t*1.4);o.sx=1-.02*Math.sin(t*1.4);o.busy=true}},
  lively:   {label:'Бодрый',    f:(b,t,o)=>{o.cw=0;const e=b.ev;if(t>e.next){e.next=t+rnd(.4,.75);e.gx=rnd(-4.8,4.8);e.gy=rnd(-3.8,2)}o.gx=e.gx||0;o.gy=e.gy||0;
               if(t>(e.hop||0)){e.hop=t+rnd(.85,1.2);b.imp.hopA(190)}o.busy=true}},
  rest:     {label:'Покой',    f:(b,t,o)=>{o.cw=0}},
};
// body behaviour per state (shared by PC and phone sets; phone-only keys reuse/extend)
const BEH={
  think:(b,t,o)=>{const p=b.ph(3.2);o.gx=-2.8+1.2*Math.sin(TAU*p);o.gy=-4.4;o.cw=0;o.lean=-11*Math.sin(TAU*p);o.tilt=.13*Math.sin(TAU*p);
    const d=pulse(t-b.t0,1.2);o.sx=1+.03*d;o.sy=1-.03*d;o.busy=true},
  search:(b,t,o)=>{const s=Math.sin(TAU*b.ph(2.2));o.gx=5*s;o.gy=-.8;o.cw=0;o.lean=9*s;o.tilt=.05*s;
    if(b.beat('a',2.2,.25)||b.beat('b',2.2,.75))b.imp.jiggle(1.4);o.busy=true},
  websearch:(b,t,o)=>{const p=b.ph(2);o.gx=4.5*Math.sin(TAU*p);o.gy=-1-2.2*Math.sin(2*TAU*p);o.cw=0;o.lean=5*Math.sin(TAU*p);o.busy=true},
  read:(b,t,o)=>{const p=b.ph(2.4),row=Math.floor(p*4)%4,ph=(p*4)%1;o.gx=row===3?-4.5:-4.5+9*ease(ph/.85);o.gy=-2.2+2.6*Math.min(row,2);o.cw=0;o.lean=8;o.tilt=.14;o.sy=.985;
    if(b.beat('r',.6,.92))b.imp.nod(75);o.busy=true},
  files:(b,t,o)=>{const e=b.ev;if(b.beat('j',.53,0)){e.gx=rnd(-5,5);e.gy=rnd(-3,4);b.imp.jiggle(3)}o.gx=e.gx||0;o.gy=e.gy||0;o.cw=0;o.lean=9*Math.sin(TAU*b.ph(.8));o.tilt=.08*Math.sin(TAU*b.ph(.8));o.busy=true},
  write:(b,t,o)=>{const p=b.ph(1.8),k=pulse(t-b.t0-.05,.45);o.gx=-3.4+6.8*ease(p/.9);if(p>.9)o.gx=lerp(3.4,-3.4,(p-.9)/.1);o.gy=3.8+.8*Math.sin(TAU*p*4);o.cw=0;
    o.lean=5*Math.sin(TAU*p*2)+2;o.tilt=.07*Math.sin(TAU*p*2);o.sy=1-.07*k;o.sx=1+.05*k;o.lift=1;
    if(b.beat('n',.45,.05))b.imp.nod(280);if(b.beat('cr',1.8,.9)){b.imp.hopA(130);b.imp.jiggle(2.4)}o.busy=true},
  code:(b,t,o)=>{o.gx=.6*Math.sin(t*11);o.gy=2.8;o.cw=0;b.imp.tremble(1.4);if(b.beat('c',.5,0))b.imp.nod(60);o.busy=true},
  dl:(b,t,o)=>{const p=b.ph(1.4);o.gx=1.8*Math.sin(TAU*p);o.cw=0;
    if(p<.3){o.gy=-4;o.sy=1+.07*ease(p/.3);o.sx=1-.05*ease(p/.3);o.lift=-3}            // anticipation: gather up
    else if(p<.62){o.gy=lerp(-4,3,ease((p-.3)/.32));o.sy=1.07;o.sx=.95}                  // follow the arrow down
    else{const q=(p-.62)/.38;o.gy=3;o.sy=1-.12*Math.exp(-q*4)*Math.cos(q*9);o.sx=1+.09*Math.exp(-q*4)*Math.cos(q*9)}  // landing squash + rebound
    if(b.beat('d',1.4,.62)){b.imp.nod(340);b.imp.jiggle(2)}if(b.beat('d2',1.4,.3))b.imp.hopA(70);o.busy=true},
  send:(b,t,o)=>{const p=b.ph(1.8);o.lean=p<.3?lerp(0,-12,ease(p/.3)):p<.5?lerp(-12,11,ease((p-.3)/.2)):lerp(11,0,ease((p-.5)/.5));o.gx=p<.3?-1:4.5;o.gy=p<.3?1:-3;o.cw=0;
    if(b.beat('s',1.8,.32))b.imp.push(1,220);o.busy=true},
  ask:(b,t,o)=>{const s=Math.sin(TAU*b.ph(1.8));o.gx=2;o.gy=-2.2;o.cw=.7;o.tilt=.14*s;o.sy=1+.06*s;o.sx=1-.045*s;o.busy=true},
  done:(b,t,o)=>{o.cw=.6;o.gy=-2;if(b.beat('h',2.6,0))b.imp.hopA(300);o.busy=true},
  err:(b,t,o)=>{o.cw=0;o.gy=2.2;o.gx=0;o.lift=1.5;o.sy=.97;o.sx=1.02;if(b.beat('e',2.4,0))b.shake(.55);o.busy=true},
  err1:(b,t,o)=>{o.cw=0;o.gy=2.2;o.lift=1.5;o.sy=.97;o.sx=1.02;if(b.beat('e',1e9,0))b.shake(.55);o.busy=true},
  screen:(b,t,o)=>{const e=b.ev;if(b.beat('l',.9,0)){e.gx=rnd(-4.5,4.5);e.gy=rnd(-3,2.5)}o.gx=e.gx||0;o.gy=e.gy||0;o.cw=0;o.lean=6*Math.sin(TAU*b.ph(3));if(b.beat('l2',.9,0))b.imp.jiggle(1.5);o.busy=true},
  act:(b,t,o)=>{o.gx=4;o.gy=-2.5;o.cw=0;o.lean=4;if(b.beat('k',1.2,.18))b.imp.nod(150);o.busy=true},
  listen:(b,t,o)=>{const k=Math.sin(TAU*b.ph(.9));o.lean=10;o.tilt=.18;o.gx=3.4;o.gy=-.5;o.cw=.3;o.sx=1+.045*k;o.sy=1+.045*k;o.busy=true},
  speak:(b,t,o)=>{const k=pulse(t-b.t0,.3)*(.65+.35*Math.sin(t*2.3));o.sy=1-.08*k;o.sx=1+.06*k;o.cw=.8;o.busy=true},
};
// icon sets — PC: corner badge (states.html markup, centre 170,22); phone: bubble beside the blob (centre 0,0)
const PC=[
 ['think','Думает','<g fill="#fff"><circle class="d" cx="162" cy="22" r="2.6"/><circle class="d" cx="170" cy="22" r="2.6"/><circle class="d" cx="178" cy="22" r="2.6"/></g>'],
 ['search','Ищет','<g class="bi"><circle class="ic" cx="168" cy="20" r="6"/><path class="ic" d="M172.5 24.5L177 29"/></g>'],
 ['read','Читает','<path class="ic" d="M163 12h9l5 5v13h-14z"/><path class="ic ln" d="M166 20h8"/><path class="ic ln" d="M166 24h8"/><path class="ic ln" d="M166 28h5"/>'],
 ['files','Файлы','<path class="ic" d="M160 17h7l2 2h9v10h-18z"/><path class="ic tab" d="M163 14h9"/>'],
 ['write','Пишет','<path class="ic" d="M161 30l1-4 10-10 3 3-10 10z"/><path class="ic wl" d="M168 30h11"/>'],
 ['code','Код','<path class="ic" d="M161 17l5 5-5 5"/><path class="ic cur" d="M169 28h8"/>'],
 ['dl','Загрузка','<g class="bi"><path class="ic" d="M170 13v12M165 20l5 5 5-5"/></g><path class="ic" d="M163 30h14"/>'],
 ['send','Отправка','<g class="bi"><path class="ic" d="M160 16h20v12h-20z"/><path class="ic" d="M160 16l10 7 10-7"/></g>'],
 ['ask','Спрашивает','<g class="bi"><path class="ic" d="M165.5 17a4.5 4.5 0 1 1 6.5 4c-1.5.8-2 1.6-2 3"/><circle cx="170" cy="29" r="1.6" fill="#fff"/></g>'],
 ['done','Готово','<path class="ic ck" d="M163 22l5 5 9-10"/>'],
 ['err','Ошибка','<path class="ic" d="M170 14v10"/><circle cx="170" cy="29" r="1.6" fill="#ff6b6b"/>'],
];
const PHONE=[
 ['think','Думает','think','<g fill="#fff"><circle class="pd" cx="-6" cy="0" r="2.3"/><circle class="pd" cx="0" cy="0" r="2.3"/><circle class="pd" cx="6" cy="0" r="2.3"/></g>'],
 ['web','Ищет в сети','websearch','<g class="f8"><circle class="ic" cx="-1" cy="-1" r="4.6"/><path class="ic" d="M2.4 2.4L6 6"/></g>'],
 ['screen','Смотрит экран','screen','<g class="eyeb"><path class="ic" d="M-9 0Q0-8 9 0Q0 8-9 0Z"/><circle class="pup" r="2.5" fill="#fff"/></g>'],
 ['write','Пишет','write','<path class="ic quill" d="M5-8C1-7-3-3-4 4L-5 6M-4 4C0 3 3 0 5-8"/><path class="ic wl2" d="M-7 8H7"/>'],
 ['act','Действует на ПК','act','<circle class="rip" cx="-3" cy="-6" r="2" fill="none" stroke="#fff" stroke-width="1.4"/><path class="ic clk" d="M-3-6V6L0 3L2.4 8L4.4 7L2 2.2H6Z"/>'],
 ['dl','Загрузка','dl','<g class="dn"><path class="ic" d="M0-7V3M-4-1L0 3L4-1"/></g><path class="ic" d="M-6 7.5H6"/>'],
 ['done','Готово','done','<path class="ic ck2" d="M-6 0L-2 4L6-4"/>'],
 ['err','Ошибка','err1','<g class="sh1"><path class="ic" d="M0-7V2"/><circle cx="0" cy="6.5" r="1.6" fill="#ff6b6b"/></g>'],
 ['listen','Слушает','listen','<g fill="#fff"><rect class="wb" x="-8" y="-5" width="2.6" height="10" rx="1.3"/><rect class="wb" x="-3.6" y="-7" width="2.6" height="14" rx="1.3"/><rect class="wb" x=".8" y="-5" width="2.6" height="10" rx="1.3"/><rect class="wb" x="5.2" y="-3" width="2.6" height="6" rx="1.3"/></g>'],
 ['speak','Говорит','speak','<path class="ic" d="M-8-2.5H-5L-1-6V6L-5 2.5H-8Z"/><path class="ic sw1" d="M2-3Q4 0 2 3"/><path class="ic sw2" d="M5-5.5Q8.5 0 5 5.5"/>'],
];
const ICON_CSS=`
.bl-badge,.bl-bubble{position:absolute;left:0;top:0;overflow:visible;will-change:transform;pointer-events:none;opacity:0;transition:opacity .18s ease-out}
.bl-badge.on,.bl-bubble.on{opacity:1}
.bl-badge *,.bl-bubble *{transform-box:fill-box}
.bl-pop{transform-origin:center;animation:blpop .45s cubic-bezier(.3,1.5,.5,1) both}@keyframes blpop{from{transform:scale(0)}}
.bl-badge .bg,.bl-bubble .bg{fill:#1f1f23;stroke:#2c2c31;stroke-width:1.5}
.ic{stroke:#fff;stroke-width:2.4;fill:none;stroke-linecap:round;stroke-linejoin:round}.bl-bubble .ic{stroke-width:2}
.st-done .bg{fill:#163322;stroke:#1f5a36}.st-err .bg,.st-err1 .bg{fill:#3a1717;stroke:#6b2424}.st-err .ic,.st-err1 .ic{stroke:#ff6b6b}
.d{animation:bld 1.2s ease-in-out infinite}.d:nth-child(2){animation-delay:.15s}.d:nth-child(3){animation-delay:.3s}@keyframes bld{0%,60%,100%{opacity:.35}30%{opacity:1}}
.st-search .bi{animation:blloupe 2.2s ease-in-out infinite}@keyframes blloupe{0%,100%{transform:translate(-3px,0)}50%{transform:translate(3px,0)}}
.ln{animation:blln 2.4s steps(1) infinite;opacity:.35}.ln:nth-child(3){animation-delay:.6s}.ln:nth-child(4){animation-delay:1.2s}@keyframes blln{0%{opacity:1}25%,100%{opacity:.35}}
.tab{animation:bltab 1.6s ease-in-out infinite}@keyframes bltab{50%{transform:translateY(-2px)}}
.wl{stroke-dasharray:14;animation:blwl 1.8s linear infinite}@keyframes blwl{0%{stroke-dashoffset:14}50%,100%{stroke-dashoffset:0}}
.cur{animation:blcur 1s steps(1) infinite}@keyframes blcur{50%{opacity:0}}
.st-dl .bi{animation:bldrop 1.4s ease-in infinite}@keyframes bldrop{0%{transform:translateY(-6px);opacity:0}25%{opacity:1}70%{transform:translateY(3px);opacity:1}100%{transform:translateY(4px);opacity:0}}
.st-send .bi{animation:blfly 1.8s ease-in-out infinite}@keyframes blfly{0%{transform:translate(-4px,2px);opacity:0}20%{opacity:1;transform:translate(0,0)}70%{opacity:1}100%{transform:translate(8px,-5px);opacity:0}}
.st-ask .bi{transform-origin:50% 80%;animation:blqb 1.8s ease-in-out infinite}@keyframes blqb{0%,100%{transform:rotate(-10deg)}50%{transform:rotate(10deg)}}
.ck{stroke:#34c759;stroke-dasharray:24;animation:blck 2.6s ease-out infinite}@keyframes blck{0%,8%{stroke-dashoffset:24}25%,100%{stroke-dashoffset:0}}
.pd{animation:blpd 1s ease-in-out infinite}.pd:nth-child(2){animation-delay:.15s}.pd:nth-child(3){animation-delay:.3s}@keyframes blpd{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-3.5px)}}
.f8{animation:blf8 2s linear infinite}@keyframes blf8{0%{transform:translate(0,0)}12.5%{transform:translate(2.8px,-2px)}25%{transform:translate(4px,0)}37.5%{transform:translate(2.8px,2px)}50%{transform:translate(0,0)}62.5%{transform:translate(-2.8px,-2px)}75%{transform:translate(-4px,0)}87.5%{transform:translate(-2.8px,2px)}100%{transform:translate(0,0)}}
.eyeb{transform-origin:center;animation:blblink 2.6s ease-in-out infinite}@keyframes blblink{0%,88%,100%{transform:scaleY(1)}93%{transform:scaleY(.1)}}
.pup{animation:blpup 2.7s ease-in-out infinite}@keyframes blpup{0%,100%{transform:translate(0,0)}25%{transform:translate(-3.5px,-1px)}50%{transform:translate(3.5px,.5px)}75%{transform:translate(1px,1.5px)}}
.quill{transform-origin:20% 100%;animation:blquill 1.2s ease-in-out infinite}@keyframes blquill{0%,100%{transform:rotate(-12deg)}50%{transform:rotate(10deg)}}
.wl2{stroke-dasharray:16;animation:blwl2 1.8s linear infinite}@keyframes blwl2{0%{stroke-dashoffset:16}55%,100%{stroke-dashoffset:0}}
.clk{transform-origin:0 0;animation:blclk 1.2s ease-out infinite}@keyframes blclk{0%,10%,30%,100%{transform:scale(1)}18%{transform:scale(.82)}}
.rip{transform-origin:center;animation:blrip 1.2s ease-out infinite;opacity:0}@keyframes blrip{0%,15%{transform:scale(.5);opacity:0}20%{opacity:1}70%,100%{transform:scale(3.4);opacity:0}}
.dn{animation:bldn 1.1s ease-in infinite}@keyframes bldn{0%{transform:translateY(-4px);opacity:0}25%{opacity:1}75%{transform:translateY(2px);opacity:1}100%{transform:translateY(3px);opacity:0}}
.ck2{stroke:#34c759;stroke-dasharray:20;animation:blck2 .7s ease-out both}@keyframes blck2{from{stroke-dashoffset:20}to{stroke-dashoffset:0}}
.sh1{animation:blsh1 .5s ease-in-out 1 both}@keyframes blsh1{20%,60%{transform:translateX(-2.5px)}40%,80%{transform:translateX(2.5px)}}
.wb{transform-origin:center;animation:blwb .9s ease-in-out infinite}.wb:nth-child(2){animation-delay:.15s}.wb:nth-child(3){animation-delay:.3s}.wb:nth-child(4){animation-delay:.45s}@keyframes blwb{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}
.sw1,.sw2{animation:blsw .9s ease-in-out infinite}.sw2{animation-delay:.2s}@keyframes blsw{0%,100%{opacity:.25}40%{opacity:1}}
.bl-wrap.sleep .eye>*{animation:none!important;transform-box:fill-box;transform-origin:center;transform:scaleY(.12)}
.bl-wrap.sleep .eye>.lash{transform:scaleY(.42)}
.blob-engine .bl-wrap>.face,.blob-engine .bl-wrap>.head,.blob-engine .bl-wrap>.bl-badge,.blob-engine .bl-wrap>.bl-bubble{position:absolute;left:0;top:0;width:auto;height:auto;max-width:none;overflow:visible;pointer-events:none}
.blob-engine .bl-wrap>canvas{position:absolute;left:0;top:0;display:block}
.blob-engine .acc{opacity:0}.blob-engine .acc.on{opacity:1}
.blob-engine .head{display:none}
`;
const BUBBLE_D='M-8-15H8A12 12 0 0 1 20-3V1A12 12 0 0 1 8 13H-3L-13 20L-10 13A12 12 0 0 1-20 1V-3A12 12 0 0 1-8-15Z';
let cssDone=false;function injectCSS(){if(cssDone)return;cssDone=true;const s=document.createElement('style');s.textContent=ICON_CSS;document.head.appendChild(s)}

/* ================================== the Blob ================================== */
class Blob{
  constructor(opt){
    this.o=opt;this.stage=opt.stage;this.wrap=opt.wrap;this.cv=opt.canvas;this.faceEl=opt.face;this.headEl=opt.head||null;
    // Same placement as the head layer: CSS translate of the svg. The head stays put in WebView; a matrix on an inner group does not.
    this.faceEl.setAttribute('viewBox','-50 -40 100 80');this.faceEl.style.transform='';this.faceEl.style.visibility='hidden';this.headOn=false;this.hs={x:0,y:0,a:0,vx:0,vy:0,va:0,init:false,str:''};if(this.headEl)this.headEl.style.visibility='hidden';this.interactive=opt.interactive!==false;
    this.low=!!opt.lowPower;this.N=this.low?24:32;this.H=this.low?1/60:1/120;
    this.scaleOpt=opt.scale;this.visible=true;this.awake=true;this.calmT=0;this.t=0;this.acc=0;this.frameN=0;
    const N=this.N,R=sampleRef(N);
    let mx=0,my=0;R.forEach(p=>{mx+=p[0];my+=p[1]});mx/=N;my/=N;this.restC={x:mx,y:my};
    this.q0=new Float64Array(2*N);R.forEach((p,i)=>{this.q0[2*i]=p[0]-mx;this.q0[2*i+1]=p[1]-my});
    let yb=-1e9,yt=1e9;for(let i=0;i<N;i++){yb=Math.max(yb,this.q0[2*i+1]);yt=Math.min(yt,this.q0[2*i+1])}this.HH=yb-yt;
    const A=n=>new Float64Array(n);this.X=A(N);this.Y=A(N);this.OX=A(N);this.OY=A(N);this.GX=A(N);this.GY=A(N);this.DX=A(N);this.DY=A(N);this.NX=A(N);this.NY=A(N);
    this.tq=A(2*N);this.tInv=[1,0,0,1];this.tArea=1;this.L={sx:1,sy:1,lean:0};this._Lkey='';
    for(let i=0;i<N;i++){this.X[i]=this.OX[i]=R[i][0];this.Y[i]=this.OY[i]=R[i][1]}
    this.areaRest=Math.abs(this._polyArea(this.X,this.Y));
    this.ori=1;{this._normals();let s=0;for(let i=0;i<N;i++)s+=this.NX[i]*(this.X[i]-mx)+this.NY[i]*(this.Y[i]-my);this.ori=s<0?-1:1}
    this._buildTarget(1,1,0);
    this.grab=null;this.ripples=[];this.shakeT=0;this.maxV=0;this.ev={next:0,until:0};
    this.pose='normal';this.state=null;this.beh=null;this.bh={};this.mode=opt.mode||'pc';this.t0=0;this.beats={};this.crouchUntil=0;this.pendingHop=0;
    injectCSS();const NS='http://www.w3.org/2000/svg';
    const mkSvg=(cls,vb,inner)=>{const s=document.createElementNS(NS,'svg');s.setAttribute('class',cls);s.setAttribute('viewBox',vb);s.innerHTML=inner;this.wrap.appendChild(s);return s};
    this.badgeEl=mkSvg('bl-badge','148 0 44 44','');this.bubbleEl=mkSvg('bl-bubble','-24 -18 48 40','');this.bubbleSide=opt.bubbleSide||'top';
    const self=this;this.imp={
      nod(str){const c=self._mean(),H=self.H;for(let i=0;i<self.N;i++){const w=clamp((c.y-self.Y[i])/(self.HH*.45),0,1);self.OY[i]-=str*w*H}self._wake()},
      push(dir,str){const c=self._mean(),H=self.H;for(let i=0;i<self.N;i++){const w=clamp((c.y-self.Y[i])/(self.HH*.5)+.3,0,1.2);self.OX[i]-=dir*str*w*H}self._wake()},
      jiggle(a){self._normals();const ph=Math.random()*6,k=3+Math.floor(Math.random()*2);for(let i=0;i<self.N;i++){const s=a*Math.sin(TAU*k*i/self.N+ph);self.X[i]+=self.NX[i]*s;self.Y[i]+=self.NY[i]*s}self._wake()},
      tremble(a){const c=self._mean();for(let i=0;i<self.N;i++){const w=clamp((c.y-self.Y[i])/(self.HH*.5)+.4,0,1);self.X[i]+=(Math.random()-.5)*a*w}},
      hopA(v){if(self.t<self.crouchUntil||self.pendingHop||!self._onFloor())return;self.crouchUntil=self.t+.14;self.pendingHop=v;self._wake()}};
    this.face={a:[1,0,0,1],v:[0,0,0,0],x:mx,y:my-9,vx:0,vy:0,init:false,str:''};this.gz={x:0,y:0,vx:0,vy:0};this.hl={x:0,y:0,vx:0,vy:0,init:false};
    this.skin=SKD[opt.skin]?opt.skin:'smooth';this.horns=null;this.fr=null;
    this.badgeP={x:0,y:0,init:false,str:''};this.fitM=[1,0,0,1];this.fitC={x:mx,y:my};this.faceTarget=null;this.bounds={x0:-400,x1:600,y0:-200};
    this.stats={steps:0,heal:0,nan:0,areaMin:9,areaMax:0,sleeps:0};
    this.prevDirty=null;this.ctx=this.cv.getContext('2d');this.pat=null;
    this.setColor(opt.color||'#FFFFFF');this._resize();this._bindPointer();
    this.stage.__blob=this;const O=io();O&&O.observe(this.stage);
    if(typeof ResizeObserver!=='undefined'){this._ro=new ResizeObserver(()=>{this._rect=null;this._resize();this._dirtyAll=true;this._wake();wakeLoop()});this._ro.observe(this.stage)}
    BLOBS.add(this);wakeLoop();
  }
  /* ---------- public API ---------- */
  setColor(hex){this.pal=palette(hex);this.pat=null;this.pats=null;this._dirtyAll=true;this._wake();wakeLoop()}
  setSkin(k){if(!SKD[k]||k===this.skin)return;this.skin=k;this.pat=null;this.pats=null;this.fr=null;this._dirtyAll=true;this._wake();wakeLoop()}
  setHorns(h){this.horns=h||null;this._dirtyAll=true;this._wake();wakeLoop()}
  setPose(p){if(!POSES[p])return;this.pose=p;this.ev={next:this.t+rnd(.8,1.6),until:0};this._wake();wakeLoop()}
  setMode(m){this.mode=m==='phone'?'phone':'pc';this.setState(null)}
  setState(key){
    const set=this.mode==='phone'?PHONE:PC,row=set.find(r=>r[0]===key)||null;
    const next=row?key:null;
    if(this.state===next)return;
    this.state=next;this.beh=row?(this.mode==='phone'?row[2]:row[0]):null;this.t0=this.t;this.beats={};this.ev={next:0,until:0};
    this.wrap.style.setProperty('--breathe',this.beh==='ask'?'1.8s':'3.2s');
    const pc=this.mode==='pc';this.badgeEl.classList.toggle('on',!!row&&pc);this.bubbleEl.classList.toggle('on',!!row&&!pc);
    if(row){const el=pc?this.badgeEl:this.bubbleEl,ic=pc?row[2]:row[3];
      el.setAttribute('class',(pc?'bl-badge':'bl-bubble')+' on st-'+row[0]+' st-'+this.beh);   // restarts the icon CSS animations in sync with t0
      el.innerHTML=pc?`<g class="bl-pop"><circle class="bg" cx="170" cy="22" r="17"/>${ic}</g>`:`<g class="bl-pop"><path class="bg" d="${BUBBLE_D}"/>${ic}</g>`}
    if(this.o.onState)this.o.onState(this.state);this._wake();wakeLoop()}
  ph(p){return ((this.t-this.t0)%p)/p}
  beat(k,p,off){const idx=Math.floor((this.t-this.t0)/p-off);const last=this.beats[k]??-1;if(idx>last){this.beats[k]=idx;return true}return false}
  setHead(on){this.headOn=!!on;if(this.headEl){this.headEl.style.display=on?'block':'none';if(!on)this.headEl.style.visibility='hidden'}this.hs.init=false;this.hs.str='';if(on&&this.S>0)this._updateHead(1/60);this._wake();wakeLoop()}
  /* Run the body to rest and pin the face on it before the first paint. A fresh blob used to show the face at the corner, then slide it on over the next second. */
  settle(){
    const o={};
    this.ev.next=1e9;
    for(let i=0;i<96;i++){
      o.sx=1;o.sy=1;o.lean=0;o.tilt=0;o.lift=0;o.gx=0;o.gy=0;o.cw=0;o.busy=false;
      if(this.beh)BEH[this.beh](this,this.t,o);else POSES[this.pose].f(this,this.t,o);
      this._buildTarget(o.sx,o.sy,o.lean);
      this._step();
      this.t+=this.H;
      if(i>24&&this.maxV<.35&&this._onFloor()&&!o.busy)break;
    }
    this.ev.next=this.t+.9;
    this.face.init=false;this.face.str='';this.face.v=[0,0,0,0];this.face.vx=0;this.face.vy=0;
    this.hs.init=false;this.hs.str='';this.hs.vx=this.hs.vy=this.hs.va=0;this.hl.init=false;
    this._dirtyAll=true;
    if(!(this.S>0))this._resize();
    if(this.S>0){this._render();this._updateFace(1/60,o)}
    this.awake=false;this.calmT=1;this.maxV=0;
  }
  hop(v=200){this.imp.hopA(v)}
  shake(d=.5){this.shakeT=d;this._wake()}
  poke(i){i=i??Math.floor(this.N*.3);this._poke(i,12);this._wake();wakeLoop()}
  destroy(){BLOBS.delete(this);IO&&IO.unobserve(this.stage);this._ro&&this._ro.disconnect();clearTimeout(this._tmo)}
  /* ---------- geometry helpers ---------- */
  _polyArea(xs,ys){let a=0;const N=this.N;for(let i=0;i<N;i++){const j=i+1===N?0:i+1;a+=xs[i]*ys[j]-xs[j]*ys[i]}return a/2}
  _normals(){const N=this.N,X=this.X,Y=this.Y,o=this.ori;for(let i=0;i<N;i++){const a=i?i-1:N-1,b=i+1===N?0:i+1;let tx=X[b]-X[a],ty=Y[b]-Y[a];const l=Math.hypot(tx,ty)||1;this.NX[i]=o*ty/l;this.NY[i]=-o*tx/l}}
  _buildTarget(sx,sy,lean){// pose target = rest shape through L=[[sx,-k],[0,sy]] (k from lean)
    const key=sx.toFixed(4)+sy.toFixed(4)+lean.toFixed(3);if(key===this._Lkey)return;this._Lkey=key;
    const N=this.N,q=this.tq,q0=this.q0,k=lean*2.2/this.HH;let a=0,b=0,c=0;
    for(let i=0;i<N;i++){const x=q0[2*i],y=q0[2*i+1];const X=sx*x-k*y,Y=sy*y;q[2*i]=X;q[2*i+1]=Y;a+=X*X;b+=X*Y;c+=Y*Y}
    const d=a*c-b*b;this.tInv=[c/d,-b/d,-b/d,a/d];this.tArea=this.areaRest*sx*sy;}
  _mean(){let x=0,y=0;const N=this.N;for(let i=0;i<N;i++){x+=this.X[i];y+=this.Y[i]}return {x:x/N,y:y/N}}
  _fit(q,inv,c,out){// best area-normalised affine q→current + rotation angle
    const N=this.N,X=this.X,Y=this.Y;let a11=0,a12=0,a21=0,a22=0;
    for(let i=0;i<N;i++){const px=X[i]-c.x,py=Y[i]-c.y,qx=q[2*i],qy=q[2*i+1];a11+=px*qx;a12+=px*qy;a21+=py*qx;a22+=py*qy}
    const th=Math.atan2(a21-a12,a11+a22);let m11=a11*inv[0]+a12*inv[2],m12=a11*inv[1]+a12*inv[3],m21=a21*inv[0]+a22*inv[2],m22=a21*inv[1]+a22*inv[3];
    const det=m11*m22-m12*m21;if(det>.02){const s=1/Math.sqrt(det);m11*=s;m12*=s;m21*=s;m22*=s}else{const C=Math.cos(th),S=Math.sin(th);m11=C;m12=-S;m21=S;m22=C}
    out[0]=m11;out[1]=m12;out[2]=m21;out[3]=m22;return th}
  _onFloor(){for(let i=0;i<this.N;i++)if(this.Y[i]>=FLOOR-.6)return true;return false}
  _kick(vx,vy){const H=this.H;for(let i=0;i<this.N;i++){this.OX[i]-=vx*H;this.OY[i]-=vy*H}}
  _poke(i,str){const N=this.N;this._normals();const w2=(N/32)*(N/32)*5;for(let d=-5;d<=5;d++){const j=(i+d+N)%N,w=Math.exp(-d*d/w2);this.X[j]-=this.NX[j]*str*w;this.Y[j]-=this.NY[j]*str*w}this.ripples.push({i,a:str*.45,age:0})}
  /* ---------- physics step ---------- */
  _step(){
    const N=this.N,H=this.H,X=this.X,Y=this.Y,OX=this.OX,OY=this.OY,GX=this.GX,GY=this.GY,DX=this.DX,DY=this.DY,r=H*120;
    const grab=this.grab,kS=(1-Math.pow(1-K_S,r))*(grab?.45:1),beta=grab?.8:BETA,kL=.3,dampIn=Math.pow(DAMP120,r),g=980*H*H*(grab?2.8:1);
    let vcx=0,vcy=0;for(let i=0;i<N;i++){vcx+=X[i]-OX[i];vcy+=Y[i]-OY[i]}vcx/=N;vcy/=N;
    let maxV=0;const vmax=14*r;
    for(let i=0;i<N;i++){let vx=X[i]-OX[i],vy=Y[i]-OY[i];vx=vcx+(vx-vcx)*dampIn;vy=vcy+(vy-vcy)*dampIn;const sp=Math.hypot(vx,vy);if(sp>vmax){vx*=vmax/sp;vy*=vmax/sp}
      if(sp>maxV)maxV=sp;OX[i]=X[i];OY[i]=Y[i];X[i]+=vx;Y[i]+=vy+g}
    this.maxV=maxV/r;
    const c=this._mean(),F=this.fitM,th0=this._fit(this.tq,this.tInv,c,F);
    const th=clamp(th0,-.6,.6)*(grab?.9:.55),co=Math.cos(th),si=Math.sin(th);
    const m11=lerp(co,F[0],beta),m12=lerp(-si,F[1],beta),m21=lerp(si,F[2],beta),m22=lerp(co,F[3],beta),q=this.tq;
    for(let i=0;i<N;i++){const qx=q[2*i],qy=q[2*i+1];GX[i]=c.x+m11*qx+m12*qy;GY[i]=c.y+m21*qx+m22*qy}
    if(this.ripples.length){this._normals();for(const rp of this.ripples){const age=rp.age,amp=rp.a*Math.exp(-age*4.2),sc=N/72;
      for(let i=0;i<N;i++){let ds=Math.abs(i-rp.i);ds=Math.min(ds,N-ds)/sc;let w=Math.exp(-((ds-age*44)**2)/40)+(ds<4?Math.exp(-age*9):0);w*=clamp((FLOOR-Y[i])/22,.05,1);if(w<.01)continue;
        const o=amp*w*Math.cos(age*26-ds*.5);GX[i]+=this.NX[i]*o;GY[i]+=this.NY[i]*o}}}
    for(let i=0;i<N;i++){DX[i]=X[i]-GX[i];DY[i]=Y[i]-GY[i]}
    for(let i=0;i<N;i++){const a=i?i-1:N-1,b=i+1===N?0:i+1;X[i]+=-DX[i]*kS+((DX[a]+DX[b])*.5-DX[i])*kL;Y[i]+=-DY[i]*kS+((DY[a]+DY[b])*.5-DY[i])*kL}
    const A=Math.abs(this._polyArea(X,Y));let per=0;for(let i=0;i<N;i++){const j=i+1===N?0:i+1;per+=Math.hypot(X[j]-X[i],Y[j]-Y[i])}
    const push=(1-Math.pow(1-K_P,r))*(this.tArea-A)/per;this._normals();for(let i=0;i<N;i++){X[i]+=this.NX[i]*push;Y[i]+=this.NY[i]*push}
    if(grab){const ex=grab.mx-grab.gx,ey=grab.my-grab.gy,d=Math.hypot(ex,ey),m=900*H,f=d>m?m/d:1;grab.gx+=ex*f;grab.gy+=ey*f;
      const dx=grab.gx-grab.x0,dy=grab.gy-grab.y0,kk=1-Math.pow(.7,r);for(const p of grab.pts){const k=kk*p.w;X[p.i]+=(p.sx+dx-X[p.i])*k;Y[p.i]+=(p.sy+dy-Y[p.i])*k}}
    if(this.shakeT>0){this.shakeT-=H;const f=Math.sin(this.shakeT*55)*.9*r;for(let i=0;i<N;i++)X[i]+=f*(1-(Y[i]-c.y+60)/160)}
    const B=this.bounds;
    for(let i=0;i<N;i++){
      if(Y[i]>FLOOR){const vy=Y[i]-OY[i];Y[i]=FLOOR;OY[i]=FLOOR+vy*.12;OX[i]=X[i]-(X[i]-OX[i])*.55}
      if(Y[i]<B.y0){const vy=Y[i]-OY[i];Y[i]=B.y0;OY[i]=Y[i]+vy*.3}
      if(X[i]<B.x0){const vx=X[i]-OX[i];X[i]=B.x0;OX[i]=X[i]+vx*.3}else if(X[i]>B.x1){const vx=X[i]-OX[i];X[i]=B.x1;OX[i]=X[i]+vx*.3}}
    const ar=Math.abs(this._polyArea(X,Y))/this.areaRest;
    if(!(ar>.25&&ar<3)){this.stats.heal++;if(!isFinite(ar))this.stats.nan++;this.grab=null;const R=sampleRef(N);for(let i=0;i<N;i++){X[i]=OX[i]=R[i][0];Y[i]=OY[i]=R[i][1]}return}
    const s=this.stats;s.steps++;if(ar<s.areaMin)s.areaMin=ar;if(ar>s.areaMax)s.areaMax=ar;
  }
  /* ---------- per-frame ---------- */
  _wake(){if(!this.awake){this.awake=true;this.calmT=0;this.acc=0}this._faceWake()}
  _faceWake(){this._faceMoving=true}
  _frame(dt,now){
    if(!this.stage.isConnected){this.destroy();return false}
    if(!this.visible||document.hidden)return false;
    if(!(this.S>0)){
      this._resize();
      if(!(this.S>0)){this._sizeWait=(this._sizeWait||0)+1;return this._sizeWait<180}
    }
    this.t+=dt;const t=this.t;
    // behaviour (state overrides pose)
    const o=this.bh;o.sx=1;o.sy=1;o.lean=0;o.tilt=0;o.lift=0;o.gx=0;o.gy=0;o.cw=1;o.busy=false;
    if(this.beh)BEH[this.beh](this,t,o);else POSES[this.pose].f(this,t,o);
    // anticipation → launch → stretch in flight (landing squash comes from the physics)
    if(t<this.crouchUntil){o.sy*=.84;o.sx*=1.12;o.busy=true}else if(this.pendingHop){if(this._onFloor())this._kick(0,-this.pendingHop);this.pendingHop=0;this.airT=t}
    if(t-(this.airT||-9)<.5&&!this._onFloor()){o.sy*=1.07;o.sx*=.94}
    this._buildTarget(o.sx,o.sy,o.lean);
    if(o.busy||this.grab||this.ripples.length||this.shakeT>0)this._wake();
    const r0=performance.now();
    if(this.awake){
      this.acc+=dt;let n=0;const maxSub=this.low?2:4;while(this.acc>=this.H&&n<maxSub){this._step();this.acc-=this.H;n++}if(n>=maxSub)this.acc=0;
      for(const rp of this.ripples)rp.age+=dt;if(this.ripples.length)this.ripples=this.ripples.filter(r=>r.age<1.4);
      // sleep: settled, nothing scheduled
      if(!o.busy&&!this.grab&&!this.ripples.length&&this.shakeT<=0&&this.maxV<.9){this.calmT+=dt;if(this.calmT>.8){this.awake=false;this.stats.sleeps++}}else this.calmT=0;
      const r1=performance.now();perf.physMs+=r1-r0;
      // adaptive render rate: slow motion → 30 fps canvas (physics + face stay 60), fast motion/drag → every frame
      this.frameN++;const fast=this.grab||!this.low&&(this.maxV>.22||this.shakeT>0||!this._onFloor()||this.t<this.crouchUntil+.05);
      if(fast||this.frameN%2===0||!this.o.adaptive&&this.o.adaptive!==undefined){this._render();perf.renderMs+=performance.now()-r1}
    }else if(this._dirtyAll)this._render();
    const fm=this._updateFace(dt,o);
    if(this.awake)return true;
    if(fm)return true;
    if(this.ev&&this.ev.next>t){clearTimeout(this._tmo);this._tmo=setTimeout(()=>{this._faceWake();wakeLoop()},(this.ev.next-t)*1000+16)}
    return false;
  }
  _resize(){
    const r=this.stage.getBoundingClientRect(),W=r.width,H=r.height;if(W<2||H<2)return;
    const dpr=Math.min(devicePixelRatio||1,this.low?1.5:2);
    const bw=Math.max(1,Math.round(W*dpr)),bh=Math.max(1,Math.round(H*dpr));
    if(this._bw===bw&&this._bh===bh)return;
    this._bw=bw;this._bh=bh;this.pat=null;
    const S=this.scaleOpt||Math.min(W/240,H/204)*1;this.S=S;this.W=W;this.Hh=H;
    this.ox=(W-200*S)/2;this.oy=(H-170*S)/2;if(this.o.floorPx!=null)this.oy=this.o.floorPx-FLOOR*S;
    this.dpr=dpr;
    this.cv.width=bw;this.cv.height=bh;this.cv.style.width=W+'px';this.cv.style.height=H+'px';
    this.bounds={x0:-this.ox/S+3,x1:(W-this.ox)/S-3,y0:-this.oy/S+3};
    this.wrap.style.transformOrigin=`${(this.ox+100*S).toFixed(1)}px ${(this.oy+FLOOR*S).toFixed(1)}px`;
    if(this.headEl){this.headEl.style.width=(140*S).toFixed(1)+'px';this.headEl.style.height=(105*S).toFixed(1)+'px';this.headEl.style.transformOrigin=`${70*S}px ${50*S}px`;this.hs.init=false}
    const K=S*FACE_S;this.K=K;this.faceEl.style.width=(100*K).toFixed(1)+'px';this.faceEl.style.height=(80*K).toFixed(1)+'px';this.faceEl.style.transformOrigin=`${(50*K).toFixed(1)}px ${(40*K).toFixed(1)}px`;
    if(this.badgeEl){this.badgeEl.style.width=(44*S).toFixed(1)+'px';this.badgeEl.style.height=(44*S).toFixed(1)+'px';this.bubbleEl.style.width=(48*S).toFixed(1)+'px';this.bubbleEl.style.height=(40*S).toFixed(1)+'px'}
    this._dirtyAll=true;this.prevDirty=null;this.face.str='';this.face.init=false;this.hs.init=false;this.hs.str='';
  }
  _render(){
    const N=this.N,X=this.X,Y=this.Y,ctx=this.ctx,d=this.dpr,S=this.S,k=d*S,ox=this.ox*d,oy=this.oy*d,P=this.pal;
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(let i=0;i<N;i++){const x=X[i],y=Y[i];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
    this.bb={x0,x1,y0,y1,w:x1-x0,h:y1-y0};
    // dirty rect (device px) = body + shadow + margin, unioned with last frame
    const SK=this.skin,sk=SKD[SK]||SKD.smooth;if(sk.fur&&!this.fr)this._furInit();
    const m=(sk.fur?18:8)*k,hm=this.horns?46*k:0,dr=[x0*k+ox-m-hm*.3,y0*k+oy-m-hm,x1*k+ox+m+hm*.3,Math.max(y1,FLOOR+8)*k+oy+m];
    const pd=this.prevDirty,cr=this._dirtyAll?[0,0,this.cv.width,this.cv.height]:pd?[Math.min(pd[0],dr[0]),Math.min(pd[1],dr[1]),Math.max(pd[2],dr[2]),Math.max(pd[3],dr[3])]:dr;
    this.prevDirty=dr;this._dirtyAll=false;
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(cr[0]|0,cr[1]|0,Math.ceil(cr[2]-cr[0])+2,Math.ceil(cr[3]-cr[1])+2);
    // body path: closed Catmull-Rom through lightly low-passed points → cubic Béziers
    const p=new Path2D(),SX=this.GX,SY=this.GY;// reuse scratch arrays
    for(let i=0;i<N;i++){const a=i?i-1:N-1,b=i+1===N?0:i+1;SX[i]=(X[a]+6*X[i]+X[b])/8;SY[i]=(Y[a]+6*Y[i]+Y[b])/8}
    p.moveTo(SX[0],SY[0]);
    for(let i=0;i<N;i++){const p0=i?i-1:N-1,p2=(i+1)%N,p3=(i+2)%N;p.bezierCurveTo(SX[i]+(SX[p2]-SX[p0])/6,SY[i]+(SY[p2]-SY[p0])/6,SX[p2]-(SX[p3]-SX[i])/6,SY[p2]-(SY[p3]-SY[i])/6,SX[p2],SY[p2])}
    p.closePath();
    // 1 fill: pre-baked colour+volume+base-shade sprite used as a pattern mapped onto the bbox (no clip, no live gradients)
    const bw=x1-x0,bh=y1-y0;
    ctx.setTransform(k,0,0,k,ox,oy);
    // A CanvasPattern belongs to the context that created it. Sharing one across blobs clears every body but the first.
    const pats=this.pats||(this.pats={});
    try{
      let pat=pats[SK];if(!pat)pat=pats[SK]=ctx.createPattern(bodySprite(P,SK),'no-repeat');
      this.pat=pat;
      pat.setTransform(new DOMMatrix([bw/BS,0,0,bh/BS,x0,y0]));
      ctx.fillStyle=pat;if(sk.alpha)ctx.globalAlpha=sk.alpha;ctx.fill(p);ctx.globalAlpha=1;
    }catch(_){this.pat=null;ctx.fillStyle=P.fill;ctx.fill(p)}
    if(sk.fur){this._furPrep(SX,SY);this._furDraw(ctx,SX,SY,this.fr.F,P.fur.front)}
    ctx.globalCompositeOperation='source-atop';
    const rim=sk.rim;
    if(rim==='full'){if(!this.low){ctx.strokeStyle=P.rimS;ctx.lineWidth=9;ctx.stroke(p);
      if(!P.white){ctx.translate(2.2,3.4);ctx.strokeStyle=P.rimL;ctx.lineWidth=5;ctx.stroke(p);ctx.translate(-2.2,-3.4)}}}
    else if(rim==='velvet'){ctx.strokeStyle=P.rimS;ctx.lineWidth=this.low?7:12;ctx.stroke(p);if(!this.low&&!P.white){ctx.strokeStyle=rgba(P.light,.13);ctx.lineWidth=4;ctx.stroke(p)}}
    else if(rim==='jelly'){if(!this.low){ctx.strokeStyle=rgba(P.shade,P.white?.12:.22);ctx.lineWidth=12;ctx.stroke(p)}ctx.strokeStyle=P.white?'rgba(255,255,255,.7)':rgba(P.light,.6);ctx.lineWidth=3;ctx.stroke(p)}
    if(sk.tex)ctx.drawImage(texSprite(P,sk.tex),x0,y0,bw,bh);
    if(!P.white&&sk.gloss){const F=this.fitM,c=this._mean(),hx=c.x+F[0]*-33+F[1]*-38,hy=c.y+F[2]*-33+F[3]*-38,h=this.hl;
      if(!h.init){h.x=hx;h.y=hy;h.init=true}h.vx=h.vx*.72+(hx-h.x)*.3;h.vy=h.vy*.72+(hy-h.y)*.3;h.x+=h.vx;h.y+=h.vy;
      ctx.save();ctx.transform(F[0],F[2],F[1],F[3],h.x,h.y);ctx.rotate(-.5);ctx.drawImage(P.sheen,-32,-20,64,40);ctx.restore()}
    if(sk.fur){ctx.globalCompositeOperation='destination-over';
      this._furDraw(ctx,SX,SY,this.fr.B,[P.fur.back])}
    if(this.horns)this._drawHorns(ctx,SX,SY);
    // contact shadow behind the body (widens on squash, fades with height)
    ctx.globalCompositeOperation='destination-over';
    const hgt=Math.max(0,FLOOR-y1),f=1-Math.min(.5,hgt/180),sw=bw*1.02*f,sh=11*f;
    ctx.globalAlpha=Math.max(.15,1-hgt/110)*.9;ctx.drawImage(shadowSprite(),(x0+x1)/2-sw/2,FLOOR+1.5-sh/2,sw,sh);ctx.globalAlpha=1;
    ctx.globalCompositeOperation='source-over';
  }
  _drawHorns(ctx,SX,SY){
    const H=this.horns,N=this.N,A=this.face.a,o=this.ori,mm=Math.max(.85,Math.min(1.2,(Math.hypot(A[0],A[2])+Math.hypot(A[1],A[3]))/2)),sc=H.scale*(1+(mm-1)*.7);
    ctx.globalCompositeOperation='source-over';
    for(let sd=0;sd<2;sd++){
      const u=sd?(49/32)*N-H.fl*N:H.fl*N,fi=Math.floor(u);let t=u-fi;const i1=((fi%N)+N)%N,i0=(i1+N-1)%N,i2=(i1+1)%N,i3=(i1+2)%N;
      let x1=SX[i1],y1=SY[i1],x2=SX[i2],y2=SY[i2],c1x=x1+(x2-SX[i0])/6,c1y=y1+(y2-SY[i0])/6,c2x=x2-(SX[i3]-x1)/6,c2y=y2-(SY[i3]-y1)/6,a=1-t;
      let px=a*a*a*x1+3*a*a*t*c1x+3*a*t*t*c2x+t*t*t*x2,py=a*a*a*y1+3*a*a*t*c1y+3*a*t*t*c2y+t*t*t*y2;
      let uu=u;const lim=this.face.y-26;
      if(py>lim){let best=-1,bd=1e9;for(let q=0;q<N*4;q++){const uq=q/4,f2=Math.floor(uq),t2=uq-f2,j1=f2%N,j0=(j1+N-1)%N,j2=(j1+1)%N,j3=(j1+2)%N;
          const X1=SX[j1],Y1=SY[j1],X2=SX[j2],Y2=SY[j2],A1x=X1+(X2-SX[j0])/6,A1y=Y1+(Y2-SY[j0])/6,A2x=X2-(SX[j3]-X1)/6,A2y=Y2-(SY[j3]-Y1)/6,b=1-t2;
          const qx=b*b*b*X1+3*b*b*t2*A1x+3*b*t2*t2*A2x+t2*t2*t2*X2,qy=b*b*b*Y1+3*b*b*t2*A1y+3*b*t2*t2*A2y+t2*t2*t2*Y2;
          if(qy<=lim&&(qx-(this.bb.x0+this.bb.x1)/2)*(sd?1:-1)>=0){let dd=Math.abs(uq-u);dd=Math.min(dd,N-dd);if(dd<bd){bd=dd;best=uq}}}
        if(best>=0){uu=best;const f3=Math.floor(uu),t3=uu-f3,k1=f3%N,k0=(k1+N-1)%N,k2=(k1+1)%N,k3=(k1+2)%N;
          const X1=SX[k1],Y1=SY[k1],X2=SX[k2],Y2=SY[k2];c1x=X1+(X2-SX[k0])/6;c1y=Y1+(Y2-SY[k0])/6;c2x=X2-(SX[k3]-X1)/6;c2y=Y2-(SY[k3]-Y1)/6;
          x1=X1;y1=Y1;x2=X2;y2=Y2;t=t3;a=1-t3;px=a*a*a*x1+3*a*a*t*c1x+3*a*t*t*c2x+t*t*t*x2;py=a*a*a*y1+3*a*a*t*c1y+3*a*t*t*c2y+t*t*t*y2}}
      const tx=3*a*a*(c1x-x1)+6*a*t*(c2x-c1x)+3*t*t*(x2-c2x),ty=3*a*a*(c1y-y1)+6*a*t*(c2y-c1y)+3*t*t*(y2-c2y),l=Math.hypot(tx,ty)||1;
      const nx=o*ty/l,ny=-o*tx/l,th=Math.max(-1,Math.min(1,Math.atan2(nx,-ny)))*H.k;
      ctx.save();ctx.translate(px,py);ctx.rotate(th+(sd?-0.52:0.52));ctx.translate(0,H.sink);ctx.scale(sd?-sc:sc,sc);
      ctx.drawImage(H.cv,H.x,H.y,H.w,H.h);ctx.restore();
    }
  }
  _furInit(){
    const N=this.N,q=this.q0,R=rng(11+N);let hh=0;for(let i=0;i<N;i++)hh=Math.max(hh,Math.abs(q[2*i+1]));
    const zone=i=>{const v=q[2*i+1]/hh;return v<-.3?0:v>.3?2:1};
    const mkSet=(per,l0,l1,single)=>{const it=[];for(let i=0;i<N;i++)for(let j=0;j<per;j++)it.push({i,t:(j+R()*.8)/per,len:l0+R()*(l1-l0),lean:(R()-.5)*1.5,ph:R()*6.28,b:single?0:zone(i)});
      it.sort((a,b)=>a.b-b.b);const n=it.length,S={n,seg:new Uint8Array(n),t:new Float32Array(n),len:new Float32Array(n),lean:new Float32Array(n),ph:new Float32Array(n),bs:[0,0,0,0]};
      it.forEach((e,k)=>{S.seg[k]=e.i;S.t[k]=e.t;S.len[k]=e.len;S.lean[k]=e.lean;S.ph[k]=e.ph;for(let b=e.b+1;b<4;b++)S.bs[b]=k+1});
      if(single)S.bs=[0,n,n,n];return S};
    const A=n=>new Float32Array(n);
    this.fr={F:mkSet(4,3.2,5.6,false),B:mkSet(2,5,8.2,true),pl:(()=>{const a=A(2*N),R2=rng(5+N);for(let j=0;j<2*N;j++)a[j]=2+R2()*2.4;return a})(),nx:A(N),ny:A(N),sx:A(N),sy:A(N),vx:A(N),vy:A(N)};
  }
  _furPrep(SX,SY){
    const N=this.N,f=this.fr,X=this.X,Y=this.Y,OX=this.OX,OY=this.OY,o=this.ori;
    for(let i=0;i<N;i++){const a=i?i-1:N-1,b=i+1===N?0:i+1,tx=SX[b]-SX[a],ty=SY[b]-SY[a],l=Math.hypot(tx,ty)||1;f.nx[i]=o*ty/l;f.ny[i]=-o*tx/l;
      let tgx=-(X[i]-OX[i])*3.5,tgy=-(Y[i]-OY[i])*3.5;tgx=tgx<-5?-5:tgx>5?5:tgx;tgy=tgy<-5?-5:tgy>5?5:tgy;
      f.vx[i]=f.vx[i]*.72+(tgx-f.sx[i])*.2;f.sx[i]+=f.vx[i];f.vy[i]=f.vy[i]*.72+(tgy-f.sy[i])*.2;f.sy[i]+=f.vy[i]}
  }
  _furPoly(ctx,SX,SY,col){
    const N=this.N,f=this.fr,nx=f.nx,ny=f.ny,sx=f.sx,sy=f.sy,L=f.pl,t=this.t,ymax=FLOOR+1.5,M=2*N;
    ctx.beginPath();
    for(let j=0;j<M;j++){const i=j>>1,i2=i+1===N?0:i+1,u=(j&1)?.75:.25,iu=1-u;
      const um=(j&1)?.5:0,iv=1-um,vx=SX[i]*iv+SX[i2]*um-(nx[i]*iv+nx[i2]*um)*-1.2,vy=SY[i]*iv+SY[i2]*um+(ny[i]*iv+ny[i2]*um)*1.2;
      const px=SX[i]*iu+SX[i2]*u,py=SY[i]*iu+SY[i2]*u,len=L[j],ax=nx[i]*iu+nx[i2]*u,ay=ny[i]*iu+ny[i2]*u,k=len*.16,wx=sx[i]*iu+sx[i2]*u+Math.sin(t*2.3+j)*.5,wy=sy[i]*iu+sy[i2]*u;
      let ty=py+ay*len+wy*k;ty=ty>ymax?ymax:ty;const vyy=vy>ymax?ymax:vy;
      ctx.lineTo(vx,vyy);ctx.lineTo(px+ax*len+wx*k,ty)}
    ctx.closePath();ctx.fillStyle=col;ctx.fill();ctx.lineJoin='round';ctx.lineWidth=4.2;ctx.strokeStyle=col;ctx.stroke();ctx.lineJoin='miter';
  }
  _furDraw(ctx,SX,SY,S,cols){
    const N=this.N,f=this.fr,nx=f.nx,ny=f.ny,sx=f.sx,sy=f.sy,t=this.t,ymax=FLOOR+1.5,back=cols.length===1;
    ctx.lineCap='round';ctx.lineWidth=back?3.2:2.5;
    for(let b=0;b<cols.length;b++){const a0=S.bs[b],a1=S.bs[b+1];if(a1<=a0)continue;
      ctx.beginPath();
      for(let j=a0;j<a1;j++){const i=S.seg[j],i2=i+1===N?0:i+1,u=S.t[j],iu=1-u,len=S.len[j],ln=S.lean[j]*len;
        const px=SX[i]*iu+SX[i2]*u,py=SY[i]*iu+SY[i2]*u;let ax=nx[i]*iu+nx[i2]*u,ay=ny[i]*iu+ny[i2]*u;const l=Math.hypot(ax,ay)||1;ax/=l;ay/=l;
        const wx=sx[i]*iu+sx[i2]*u+Math.sin(t*2.3+S.ph[j])*.5,wy=sy[i]*iu+sy[i2]*u,k=len*.14;
        let by=py-ay*2.2,cy=py+ay*len*.55+ax*ln*.5+wy*len*.05,ey=py+ay*len+ax*ln+wy*k;
        by=by>ymax?ymax:by;cy=cy>ymax?ymax:cy;ey=ey>ymax?ymax:ey;
        ctx.moveTo(px-ax*2.2,by);ctx.quadraticCurveTo(px+ax*len*.55-ay*ln*.5+wx*len*.05,cy,px+ax*len-ay*ln+wx*k,ey)}
      ctx.strokeStyle=cols[b];ctx.stroke()}
  }
  _updateFace(dt,o){
    // body fit relative to the rest pose → face affine (clamped), plus pose tilt/lift
    // Fit every frame, including while the body sleeps. The old skip kept a pose from before
    // the body settled, and the face stayed off to the side.
    const c=this._mean(),M0=[1,0,0,1];this._fit(this.q0,this._q0inv||(this._q0inv=this._inv(this.q0)),c,M0);
    const th0=Math.atan2(M0[2]-M0[1],M0[0]+M0[3]),C0=Math.cos(th0),S0=Math.sin(th0);
    let s11=C0*M0[0]+S0*M0[2],s12=C0*M0[1]+S0*M0[3],s21=-S0*M0[0]+C0*M0[2],s22=-S0*M0[1]+C0*M0[3];const sy=(s12+s21)/2;
    let e11=s11-1,e22=s22-1,e12=sy;const n=Math.hypot(e11,e22,e12*1.4),kk=n>.3?.3/n:1;e11*=kk;e22*=kk;e12*=kk;
    const tgt=this.faceTarget={c,th:clamp(th0,-.5,.5)*.8,S:[1+e11,e12,e12,1+e22]};
    const th=tgt.th+o.tilt,C=Math.cos(th),S_=Math.sin(th),Sm=tgt.S;
    const M=[C*Sm[0]-S_*Sm[2],C*Sm[1]-S_*Sm[3],S_*Sm[0]+C*Sm[2],S_*Sm[1]+C*Sm[3]];
    const offy=-9+o.lift,fx=tgt.c.x+M[1]*offy,fy=tgt.c.y+M[3]*offy;
    const F=this.face,ks=1-Math.pow(1-.22,dt*60),kd=Math.pow(.68,dt*60);
    if(!F.init){F.a=M.slice();F.x=fx;F.y=fy;F.init=true}
    let mv=0;for(let i=0;i<4;i++){F.v[i]=F.v[i]*kd+(M[i]-F.a[i])*ks;F.a[i]+=F.v[i];mv+=Math.abs(F.v[i])+Math.abs(M[i]-F.a[i])}
    F.vx=F.vx*kd+(fx-F.x)*ks;F.vy=F.vy*kd+(fy-F.y)*ks;F.x+=F.vx;F.y+=F.vy;mv+=Math.abs(F.vx)+Math.abs(F.vy)+Math.abs(fx-F.x)*.1+Math.abs(fy-F.y)*.1;
    // gaze: mix cursor gaze and behaviour gaze (ref ranges ±5 / ±4), smoothed like the ref loop
    let cgx=0,cgy=0;if(PTR.in&&o.cw>0){const r=this._rect||(this._rect=this.stage.getBoundingClientRect());const px=r.left+this.ox+F.x*this.S,py=r.top+this.oy+F.y*this.S;
      cgx=clamp((PTR.x-px)/(this.W*.5),-1,1)*5;cgy=clamp((PTR.y-py)/(this.Hh*.4),-1,1)*4}
    const tx=lerp(o.gx,cgx,o.cw),ty=lerp(o.gy,cgy,o.cw),g=this.gz,kg=1-Math.pow(1-.14,dt*60);
    g.x+=(tx-g.x)*kg;g.y+=(ty-g.y)*kg;mv+=Math.abs(tx-g.x)+Math.abs(ty-g.y);
    // Face center in stage px. The svg's user (0,0) sits at (50K, 40K); translate that point onto the body, like the head.
    const K=this.K,A=F.a,GZ=1.3;
    if(Number.isFinite(K)&&K>0&&Number.isFinite(this.S)&&Number.isFinite(this.ox)){
      const cx=this.ox+F.x*this.S+K*GZ*(A[0]*g.x+A[1]*g.y),cy=this.oy+F.y*this.S+K*GZ*(A[2]*g.x+A[3]*g.y);
      if(Number.isFinite(cx)&&Number.isFinite(cy)){
        const sx=clamp(Math.hypot(A[0],A[2]),.75,1.3),sy=clamp(Math.hypot(A[1],A[3]),.75,1.3),th=Math.atan2(A[2],A[0]);
        const ox=50*K,oy=40*K;
        const str=`translate(${(cx-ox).toFixed(1)}px,${(cy-oy).toFixed(1)}px) rotate(${th.toFixed(3)}rad) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
        if(str!==F.str){this.faceEl.style.transformOrigin=`${ox.toFixed(1)}px ${oy.toFixed(1)}px`;this.faceEl.style.transform=str;this.faceEl.style.visibility='visible';F.str=str}
      }
    }
    if(this.state&&this.bb){const pc=this.mode==='pc',side=this.bubbleSide,B=this.badgeP;
      const bx=pc?this.bb.x1-19:side==='right'?this.bb.x1+26:this.bb.x1-6,by=pc?this.bb.y0+12:side==='right'?this.bb.y0+10:this.bb.y0-16;if(!B.init){B.x=bx;B.y=by;B.init=true}
      const kb=1-Math.pow(1-.2,dt*60);B.x+=(bx-B.x)*kb;B.y+=(by-B.y)*kb;mv+=Math.abs(bx-B.x)*.05+Math.abs(by-B.y)*.05;
      const el=pc?this.badgeEl:this.bubbleEl,hw=pc?22:24,hh=pc?22:18;
      const s=`translate(${(this.ox+B.x*this.S-hw*this.S).toFixed(1)}px,${(this.oy+B.y*this.S-hh*this.S).toFixed(1)}px)`;if(s!==B.str||el!==B.el){el.style.transform=s;B.str=s;B.el=el}}
    if(this.headOn&&this.headEl)mv+=this._updateHead(dt);
    this._faceMoving=mv>.004;return this._faceMoving;
  }
  /* head-worn accessories: anchored to the TOP contour (apex + fitted tangent), own underdamped spring → wobble/lag; scales with body squash */
  _updateHead(dt){
    const N=this.N,X=this.X,Y=this.Y,S=this.S;let y0=1e9;for(let i=0;i<N;i++)if(Y[i]<y0)y0=Y[i];
    let n=0,sx=0,sy=0,sxx=0,sxy=0;for(let i=0;i<N;i++)if(Y[i]<y0+14){n++;sx+=X[i];sy+=Y[i];sxx+=X[i]*X[i];sxy+=X[i]*Y[i]}
    const den=n*sxx-sx*sx,slope=Math.abs(den)>1e-3?(n*sxy-sx*sy)/den:0;
    const ax=sx/n,ay=y0+1.5,a=clamp(Math.atan(slope),-.7,.7),h=this.hs;
    if(!h.init){h.x=ax;h.y=ay;h.a=a;h.vx=h.vy=h.va=0;h.init=true}
    const f=dt*60,kd=Math.pow(.74,f),ka=Math.pow(.84,f);
    h.vx=h.vx*kd+(ax-h.x)*.15*f;h.vy=h.vy*kd+(ay-h.y)*.15*f;h.va=h.va*ka+(a-h.a)*.12*f;h.x+=h.vx;h.y+=h.vy;h.a+=h.va;
    const A=this.face.a,ssx=clamp(Math.hypot(A[0],A[2]),.8,1.25),ssy=clamp(Math.hypot(A[1],A[3]),.8,1.25);
    const s=`translate(${(this.ox+h.x*S-70*S).toFixed(1)}px,${(this.oy+(h.y+9)*S-50*S).toFixed(1)}px) rotate(${h.a.toFixed(3)}rad) scale(${ssx.toFixed(3)},${ssy.toFixed(3)})`;
    if(s!==h.str){this.headEl.style.transform=s;this.headEl.style.visibility='visible';h.str=s}
    return Math.abs(h.vx)+Math.abs(h.vy)+Math.abs(h.va)*20+Math.abs(ax-h.x)*.2+Math.abs(a-h.a)*4;
  }
  _inv(q){let a=0,b=0,c=0;for(let i=0;i<this.N;i++){const x=q[2*i],y=q[2*i+1];a+=x*x;b+=x*y;c+=y*y}const d=a*c-b*b;return [c/d,-b/d,-b/d,a/d]}
  /* ---------- pointer (passive; touch-action:none on the stage) ---------- */
  _toWorld(e){const r=this._rect||(this._rect=this.stage.getBoundingClientRect());return {x:(e.clientX-r.left-this.ox)/this.S,y:(e.clientY-r.top-this.oy)/this.S}}
  _inside(x,y){let c=false;const N=this.N,X=this.X,Y=this.Y;for(let i=0,j=N-1;i<N;j=i++){if(((Y[i]>y)!==(Y[j]>y))&&(x<(X[j]-X[i])*(y-Y[i])/(Y[j]-Y[i])+X[i]))c=!c}return c}
  _nearest(x,y){let bi=0,bd=1e9;for(let i=0;i<this.N;i++){const d=(this.X[i]-x)**2+(this.Y[i]-y)**2;if(d<bd){bd=d;bi=i}}return {i:bi,d:Math.sqrt(bd)}}
  grabAt(x,y){const n=this._nearest(x,y),pts=[];for(let i=0;i<this.N;i++){const d=Math.hypot(this.X[i]-x,this.Y[i]-y),w=Math.exp(-d*d/(2*30*30));if(w>.03)pts.push({i,w,sx:this.X[i],sy:this.Y[i]})}
    if(!pts.length)pts.push({i:n.i,w:1,sx:this.X[n.i],sy:this.Y[n.i]});this.grab={x0:x,y0:y,mx:x,my:y,gx:x,gy:y,pts,t0:performance.now(),path:0,i:n.i};this._wake();wakeLoop()}
  moveGrab(x,y){if(this.grab){this.grab.mx=x;this.grab.my=y}}
  release(){if(this.grab){this.grab=null;this._wake();wakeLoop()}}
  _bindPointer(){
    if(!this.interactive)return;
    const st=this.stage;
    st.addEventListener('pointerdown',e=>{this._rect=null;const p=this._toWorld(e),n=this._nearest(p.x,p.y);if(!this._inside(p.x,p.y)&&n.d>16)return;
      this.grabAt(p.x,p.y);st.classList.add('drag');try{st.setPointerCapture(e.pointerId)}catch(_){}} ,{passive:true});
    st.addEventListener('pointermove',e=>{const g=this.grab;if(!g)return;const p=this._toWorld(e);g.path+=Math.hypot(p.x-g.mx,p.y-g.my);g.mx=clamp(p.x,this.bounds.x0,this.bounds.x1);g.my=clamp(p.y,this.bounds.y0,FLOOR)},{passive:true});
    const end=()=>{const g=this.grab;if(!g)return;this.grab=null;st.classList.remove('drag');if(performance.now()-g.t0<250&&g.path<5)this._poke(g.i,12);this._wake();wakeLoop()};
    st.addEventListener('pointerup',end,{passive:true});st.addEventListener('pointercancel',end,{passive:true});
  }
}
const bodyCache=new Map();
function restLayout(px){
  if(restLayout._c&&restLayout._c.px===px)return restLayout._c;
  const R=sampleRef(32);
  let mx=0,my=0,y0=1e9,x0=1e9,x1=-1e9,y1=-1e9;
  for(const p of R){mx+=p[0];my+=p[1];if(p[0]<x0)x0=p[0];if(p[0]>x1)x1=p[0];if(p[1]<y0)y0=p[1];if(p[1]>y1)y1=p[1]}
  mx/=R.length;my/=R.length;
  let n=0,ax=0;for(const p of R)if(p[1]<y0+14){n++;ax+=p[0]}
  ax=n?ax/n:mx;
  const S=Math.min(px/240,px/204),ox=(px-200*S)/2,oy=(px-170*S)/2,K=S*FACE_S;
  const lay={px,S,ox,oy,K,mx,my,x0,y0,x1,y1,faceX:ox+mx*S,faceY:oy+(my-9)*S,headX:ox+ax*S,headY:oy+(y0+1.5+9)*S,shapeX:ox+((x0+x1)/2)*S,shapeY:oy+((y0+y1)/2)*S};
  return restLayout._c=lay;
}
/* Same rest-pose body the live blob draws, as a cached image for list and chat icons. */
function bodyUrl(color,px,skin){
  const SK=SKD[skin]?skin:'smooth',sk=SKD[SK],dpr=Math.min(devicePixelRatio||1,2),key=color+'|'+px+'|'+dpr+'|'+SK;
  if(bodyCache.has(key))return bodyCache.get(key);
  const L=restLayout(px),c=mk(Math.round(px*dpr),Math.round(px*dpr)),ctx=c.getContext('2d'),P=palette(color);
  const S=L.S*dpr,ox=L.ox*dpr,oy=L.oy*dpr,p=new Path2D(REF_D),bw=L.x1-L.x0,bh=L.y1-L.y0;
  ctx.setTransform(S,0,0,S,ox,oy);
  try{const pat=ctx.createPattern(bodySprite(P,SK),'no-repeat');pat.setTransform(new DOMMatrix([bw/BS,0,0,bh/BS,L.x0,L.y0]));ctx.fillStyle=pat;if(sk.alpha)ctx.globalAlpha=sk.alpha}catch(_){ctx.fillStyle=P.fill}
  ctx.fill(p);ctx.globalAlpha=1;
  ctx.globalCompositeOperation='source-atop';
  if(sk.rim==='full'){ctx.strokeStyle=P.rimS;ctx.lineWidth=9;ctx.stroke(p);
    if(!P.white){ctx.translate(2.2,3.4);ctx.strokeStyle=P.rimL;ctx.lineWidth=5;ctx.stroke(p);ctx.translate(-2.2,-3.4)}}
  else if(sk.rim==='velvet'){ctx.strokeStyle=P.rimS;ctx.lineWidth=12;ctx.stroke(p)}
  else if(sk.rim==='jelly'){ctx.strokeStyle=P.white?'rgba(255,255,255,.7)':rgba(P.light,.6);ctx.lineWidth=3;ctx.stroke(p)}
  if(sk.tex)ctx.drawImage(texSprite(P,sk.tex),L.x0,L.y0,bw,bh);
  if(!P.white&&sk.gloss){ctx.save();ctx.transform(1,0,0,1,L.mx-33,L.my-38);ctx.rotate(-.5);ctx.drawImage(P.sheen,-32,-20,64,40);ctx.restore()}
  ctx.globalCompositeOperation='destination-over';
  const sw=bw*1.02,sh=11;ctx.globalAlpha=.9;ctx.drawImage(shadowSprite(),(L.x0+L.x1)/2-sw/2,FLOOR+1.5-sh/2,sw,sh);ctx.globalAlpha=1;
  ctx.globalCompositeOperation='source-over';
  const url=c.toDataURL('image/png');bodyCache.set(key,url);return url;
}
G.BlobEngine={manual,advance,Blob,POSES,PC,PHONE,BEH,perf,REF_D,FLOOR,FACE_S,blobs:BLOBS,wakeLoop,restLayout,bodyUrl,hornSprite,hornMark};
})(window);