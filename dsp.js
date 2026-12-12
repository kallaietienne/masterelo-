export const DEFAULT_BANDS=[
{t:'lowshelf',f:80,g:0,q:.7,n:'Mély'},
{t:'peaking',f:250,g:0,q:1,n:'Sár'},
{t:'peaking',f:1000,g:0,q:1,n:'Közép'},
{t:'peaking',f:2500,g:0,q:1,n:'Felső-közép'},
{t:'peaking',f:5000,g:0,q:1.2,n:'Élesség'},
{t:'highshelf',f:10000,g:0,q:.7,n:'Levegő'}];
export const PRESETS={nulla:[0,0,0,0,0,0],suno:[0,-2,0,-2,-2.5,-1.5]};
export function applyBand(f,b){f.type=b.t;f.frequency.value=b.f;f.gain.value=b.g;f.Q.value=b.q}
export function makeFilters(ctx,bands){return bands.map(b=>{const f=ctx.createBiquadFilter();applyBand(f,b);return f})}
export function chain(fs){for(let i=0;i<fs.length-1;i++)fs[i].connect(fs[i+1]);return fs[fs.length-1]}
const rms=chs=>{let s=0,n=0;for(const d of chs){for(let i=0;i<d.length;i++)s+=d[i]*d[i];n+=d.length}return Math.sqrt(s/Math.max(1,n))};
// A feldolgozott és az eredeti hangerejének egyeztetése (a dal középső ~20 mp-én mérve)
export async function matchGain(buf,bands){
 const sr=buf.sampleRate,len=Math.min(buf.length,Math.floor(20*sr)),st=Math.max(0,Math.floor((buf.length-len)/2));
 const oc=new OfflineAudioContext(buf.numberOfChannels,len,sr),sl=oc.createBuffer(buf.numberOfChannels,len,sr),orig=[];
 for(let c=0;c<buf.numberOfChannels;c++){const d=buf.getChannelData(c).subarray(st,st+len);sl.copyToChannel(d,c);orig.push(d)}
 const s=oc.createBufferSource();s.buffer=sl;const fs=makeFilters(oc,bands);s.connect(fs[0]);chain(fs).connect(oc.destination);s.start();
 const r=await oc.startRendering(),p=[];for(let c=0;c<r.numberOfChannels;c++)p.push(r.getChannelData(c));
 const a=rms(orig),b=rms(p);if(!a||!b)return 1;return Math.min(4,Math.max(.25,a/b));
}

// Teljes dal renderelése az EQ-n át, offline (nem valós időben)
export async function renderMaster(buf,bands){
 const oc=new OfflineAudioContext(buf.numberOfChannels,buf.length,buf.sampleRate),s=oc.createBufferSource();s.buffer=buf;
 const fs=makeFilters(oc,bands);s.connect(fs[0]);chain(fs).connect(oc.destination);s.start();return oc.startRendering()}
export function peakOf(ab){let m=0;for(let c=0;c<ab.numberOfChannels;c++){const d=ab.getChannelData(c);for(let i=0;i<d.length;i++){const v=Math.abs(d[i]);if(v>m)m=v}}return m}
// Csúcsbiztos szint: ha a csúcs a plafon fölött van, csak lefelé skáláz (limiter az 1b lépésben jön)
export function safeGain(peak,ceilDb=-1){const c=Math.pow(10,ceilDb/20);return peak>c?c/peak:1}
export function encodeWav(ab,bits,gain=1){
 const ch=ab.numberOfChannels,n=ab.length,bps=bits/8,data=n*ch*bps,v=new DataView(new ArrayBuffer(44+data)),W=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};
 W(0,'RIFF');v.setUint32(4,36+data,true);W(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,ch,true);v.setUint32(24,ab.sampleRate,true);
 v.setUint32(28,ab.sampleRate*ch*bps,true);v.setUint16(32,ch*bps,true);v.setUint16(34,bits,true);W(36,'data');v.setUint32(40,data,true);
 const D=[];for(let c=0;c<ch;c++)D.push(ab.getChannelData(c));let o=44;
 for(let i=0;i<n;i++)for(let c=0;c<ch;c++){let x=D[c][i]*gain;
  if(bits===16){x=x*32767+(Math.random()-Math.random());v.setInt16(o,Math.max(-32768,Math.min(32767,Math.round(x))),true);o+=2}
  else{const q=Math.max(-8388608,Math.min(8388607,Math.round(x*8388607)));v.setUint8(o,q&255);v.setUint8(o+1,(q>>8)&255);v.setUint8(o+2,(q>>16)&255);o+=3}}
 return new Blob([v],{type:'audio/wav'})}
