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
