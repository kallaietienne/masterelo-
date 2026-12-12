import {DEFAULT_BANDS,PRESETS,makeFilters,applyBand,chain,matchGain,renderMaster,peakOf,safeGain,encodeWav} from './dsp.js';
const $=s=>document.querySelector(s);
let ctx,buf,filters,dry,wet,master,an,src,mg=1,tok=0,tmr,drag=false,seeking=false;
let bands=(()=>{try{const v=JSON.parse(localStorage.getItem('bands'));return v&&v.length===6?v:structuredClone(DEFAULT_BANDS)}catch(e){return structuredClone(DEFAULT_BANDS)}})();
let sel=3,mode='B',match=true,playing=false,off=0,t0=0;
const save=()=>{try{localStorage.setItem('bands',JSON.stringify(bands))}catch(e){}};
const fmtF=f=>f>=1000?(f/1000).toFixed(f>=10000?1:2).replace(/\.?0+$/,'')+' kHz':Math.round(f)+' Hz';
const fmtT=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const toast=m=>$('#toast').textContent=m||'';
const f2s=f=>Math.log(f/20)/Math.log(1000)*1000, s2f=v=>20*Math.pow(1000,v/1000);
function init(){if(ctx)return;ctx=new AudioContext();filters=makeFilters(ctx,bands);dry=ctx.createGain();wet=ctx.createGain();master=ctx.createGain();an=ctx.createAnalyser();an.fftSize=2048;
 chain(filters).connect(wet);dry.connect(master);wet.connect(master);master.connect(an);an.connect(ctx.destination);gains()}
function gains(){const t=ctx.currentTime;dry.gain.setTargetAtTime(mode==='A'?1:0,t,.02);wet.gain.setTargetAtTime(mode==='B'?(match?mg:1):0,t,.02)}
const pos=()=>playing?Math.min(buf.duration,ctx.currentTime-t0):off;
function play(){if(!buf)return;init();ctx.resume();if(off>=buf.duration-.05)off=0;
 src=ctx.createBufferSource();src.buffer=buf;src.connect(dry);src.connect(filters[0]);const s=src;
 s.onended=()=>{if(src===s&&playing){playing=false;off=0;src=null;ui()}};s.start(0,off);t0=ctx.currentTime-off;playing=true;ui();tick()}
function stop(){if(!playing)return;off=pos();const s=src;src=null;s.onended=null;s.stop();playing=false;ui()}
function seekTo(x){const was=playing;if(was)stop();off=x;if(was)play();else ui()}
function tick(){if(!playing)return;upd();requestAnimationFrame(tick)}
const pkArr=new Float32Array(2048);
function upd(){if(!buf)return;if(!seeking)$('#seek').value=pos()/buf.duration*1000;$('#tm').textContent=fmtT(pos())+' / '+fmtT(buf.duration);
 if(an){an.getFloatTimeDomainData(pkArr);let m=0;for(const v of pkArr)m=Math.max(m,Math.abs(v));const d=20*Math.log10(m||1e-5);$('#pk').textContent=(m?d.toFixed(1):'–∞')+' dBFS';$('#pk').className=d>-1?'hot':''}}
function recalc(){clearTimeout(tmr);tmr=setTimeout(async()=>{if(!buf)return;const k=++tok;try{const r=await matchGain(buf,bands);if(k!==tok)return;mg=r;if(ctx)gains();$('#mv').textContent=(20*Math.log10(mg)>=0?'+':'')+(20*Math.log10(mg)).toFixed(1)+' dB'}catch(e){}},350)}
function changed(){if(filters)filters.forEach((f,i)=>applyBand(f,bands[i]));save();ui();draw();recalc()}
function ui(){$('#play').textContent=playing?'❚❚':'▶';upd();const b=bands[sel];
 $('#chips').innerHTML='';bands.forEach((x,i)=>{const e=document.createElement('button');e.className='btn'+(i===sel?' on':'');e.textContent=x.n;e.onclick=()=>{sel=i;ui();draw()};$('#chips').append(e)});
 $('#g').value=b.g;$('#f').value=f2s(b.f);$('#q').value=b.q;$('#vg').textContent=(b.g>0?'+':'')+b.g.toFixed(1)+' dB';$('#vf').textContent=fmtF(b.f);$('#vq').textContent=b.q.toFixed(2);
 $('#qw').style.display=b.t==='peaking'?'':'none';$('#bA').className='btn'+(mode==='A'?' on':'');$('#bB').className='btn'+(mode==='B'?' on':'')}
const cv=$('#cv'),g2=cv.getContext('2d');
function draw(){init();const dp=devicePixelRatio||1,W=cv.width=cv.clientWidth*dp,H=cv.height=cv.clientHeight*dp,N=200,fr=new Float32Array(N),m=new Float32Array(N),p=new Float32Array(N),tot=new Float32Array(N).fill(1);
 for(let i=0;i<N;i++)fr[i]=20*Math.pow(1000,i/(N-1));filters.forEach(f=>{f.getFrequencyResponse(fr,m,p);for(let i=0;i<N;i++)tot[i]*=m[i]});
 const X=f=>Math.log(f/20)/Math.log(1000)*W,Y=d=>H/2-d/15*(H/2-8*dp);g2.clearRect(0,0,W,H);g2.font=11*dp+'px system-ui';g2.fillStyle='#8b93a3';g2.lineWidth=1;
 for(const d of[-12,-6,0,6,12]){g2.strokeStyle=d?'#222833':'#3a4252';g2.beginPath();g2.moveTo(0,Y(d));g2.lineTo(W,Y(d));g2.stroke();g2.fillText((d>0?'+':'')+d,3*dp,Y(d)-3*dp)}
 for(const f of[100,1000,10000]){g2.strokeStyle='#222833';g2.beginPath();g2.moveTo(X(f),0);g2.lineTo(X(f),H);g2.stroke();g2.fillText(fmtF(f),X(f)+3*dp,H-4*dp)}
 g2.strokeStyle='#f5b14c';g2.lineWidth=2.5*dp;g2.beginPath();for(let i=0;i<N;i++){const y=Y(20*Math.log10(tot[i]||1e-6));i?g2.lineTo(X(fr[i]),y):g2.moveTo(X(fr[i]),y)}g2.stroke();
 bands.forEach((b,i)=>{g2.fillStyle=i===sel?'#f5b14c':'#0e1014';g2.strokeStyle='#f5b14c';g2.lineWidth=2*dp;g2.beginPath();g2.arc(X(b.f),Y(b.g),(i===sel?9:6)*dp,0,7);g2.fill();g2.stroke()})}
function pt(e){const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,py=e.clientY-r.top,d=(r.height/2-py)/(r.height/2-8)*15;return{f:20*Math.pow(1000,Math.min(1,Math.max(0,x))),g:Math.round(Math.max(-12,Math.min(12,d))*10)/10}}
cv.onpointerdown=e=>{const p=pt(e);let bi=0,bd=1e9;bands.forEach((b,i)=>{const d=Math.abs(Math.log(b.f/p.f));if(d<bd){bd=d;bi=i}});sel=bi;drag=true;cv.setPointerCapture(e.pointerId);cv.onpointermove(e)};
cv.onpointermove=e=>{if(!drag)return;const p=pt(e),b=bands[sel];b.f=Math.round(p.f);b.g=p.g;changed()};
cv.onpointerup=cv.onpointercancel=()=>{drag=false};
$('#g').oninput=e=>{bands[sel].g=+e.target.value;changed()};$('#f').oninput=e=>{bands[sel].f=Math.round(s2f(+e.target.value));changed()};$('#q').oninput=e=>{bands[sel].q=+e.target.value;changed()};
$('#z').onclick=()=>{bands[sel].g=0;changed()};
const preset=a=>{bands=structuredClone(DEFAULT_BANDS);a.forEach((v,i)=>bands[i].g=v);changed()};
$('#p0').onclick=()=>preset(PRESETS.nulla);$('#p1').onclick=()=>preset(PRESETS.suno);
$('#bA').onclick=()=>{mode='A';init();gains();ui()};$('#bB').onclick=()=>{mode='B';init();gains();ui()};
$('#mt').onchange=e=>{match=e.target.checked;if(ctx)gains()};
$('#play').onclick=()=>playing?stop():play();
$('#seek').oninput=e=>{seeking=true;if(buf)$('#tm').textContent=fmtT(e.target.value/1000*buf.duration)+' / '+fmtT(buf.duration)};
$('#seek').onchange=e=>{seeking=false;if(buf)seekTo(e.target.value/1000*buf.duration)};
async function loadBlob(blob,name){try{toast('Betöltés…');init();if(playing)stop();off=0;buf=await ctx.decodeAudioData(await blob.arrayBuffer());$('#fn').textContent=name;toast('');ui();recalc()}catch(e){toast('Ezt a fájlt nem tudtam betölteni.')}}
$('#file').onchange=e=>{const f=e.target.files[0];if(f)loadBlob(f,f.name)};
(async()=>{if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
 if(location.search.includes('shared')){try{const c=await caches.open('shared'),r=await c.match('shared-file');if(r){await loadBlob(await r.blob(),decodeURIComponent(r.headers.get('x-name')||'dal'));await c.delete('shared-file')}}catch(e){}history.replaceState(null,'','./')}})();
let bits=24,out=null;
$('#b24').onclick=()=>{bits=24;$('#b24').className='btn on';$('#b16').className='btn'};$('#b16').onclick=()=>{bits=16;$('#b16').className='btn on';$('#b24').className='btn'};
$('#ex').onclick=async()=>{if(!buf){toast('Előbb tölts be egy dalt.');return}if(playing)stop();toast('');$('#exr').style.display='none';$('#ex').disabled=true;$('#exs').textContent='Renderelés… (tartsd előtérben az appot)';
 try{const r=await renderMaster(buf,bands),pk=peakOf(r),gn=safeGain(pk),db=x=>(20*Math.log10(x)).toFixed(1);
  const nm=($('#fn').textContent||'dal').replace(/\.[^.]+$/,'')+'_master.wav';out=new File([encodeWav(r,bits,gn)],nm,{type:'audio/wav'});
  $('#exs').textContent='Kész: '+nm+' ('+(out.size/1048576).toFixed(1)+' MB). Csúcs: '+db(pk*gn)+' dBFS'+(gn<1?' (a túl hangos csúcsot '+db(gn)+' dB-lel visszavettem)':'');$('#exr').style.display='flex'}
 catch(e){$('#exs').textContent='';toast('Az exportálás nem sikerült.')}$('#ex').disabled=false};
$('#sh').onclick=async()=>{const s=$('#exs');if(!out)return;try{
 if(!navigator.share){s.textContent='Ez a böngésző nem tud megosztani, használd a Mentést.';return}
 if(navigator.canShare&&!navigator.canShare({files:[out]})){s.textContent='A fájlmegosztás ezen az eszközön nem támogatott ('+out.type+'), használd a Mentést.';return}
 await navigator.share({files:[out]})}catch(e){if(e.name!=='AbortError')s.textContent='Megosztási hiba: '+e.name+' – '+e.message}};
$('#sv').onclick=()=>{if(!out)return;const u=URL.createObjectURL(out),l=document.createElement('a');l.href=u;l.download=out.name;document.body.append(l);l.click();l.remove();$('#exs').textContent='Mentés elindítva: nézd meg a Letöltések mappát ('+out.name+').';setTimeout(()=>URL.revokeObjectURL(u),6e4)};
init();ui();draw();addEventListener('resize',draw);
