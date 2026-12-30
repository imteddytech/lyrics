
// One-shot API: POST {query, audioUrl?, mode:"clip"|"full", start?} — audioUrl optional, fetched by query server-side.
// clip = single render. full = chunks rendered in PARALLEL inside this
// request, then stitched. For very long songs prefer prepare/chunk/stitch
// so each chunk is its own Vercel function invocation.
import { downloadAudio, prepare, renderChunk, stitch, mp4, jsonErr } from '@/lib/server.js';
import { resolveAudioByQuery, fetchAudioBuffer } from '@/lib/audioByQuery.js';
import { generationLimit, tooMany } from '@/lib/rateLimit.js';
export const runtime='nodejs'; export const maxDuration=300;
export async function POST(req){
  const rl=generationLimit(req); if(!rl.ok) return tooMany(rl,'generations');
  try{
    let {query,audioUrl,mode='clip',start=null,audioTitle='',syncOffset=0,videoId='',theme='code'}=await req.json();
    if(!query) throw new Error('query is required (audioUrl optional)');
    if(!audioUrl){ const r=await resolveAudioByQuery(query,videoId); audioUrl=r.audioUrl; audioTitle=r.title||''; }
    const audioBuffer=audioUrl.includes('apix.wolvarex.com')?await fetchAudioBuffer(audioUrl):await downloadAudio(audioUrl);
    const plan=await prepare({query,audioBuffer,mode,start,audioTitle,syncOffset});
    const frag=plan.chunks.length>1;
    // VPS hosting: cap parallel renders (was unbounded Promise.all for Vercel).
    const parts=new Array(plan.chunks.length); let next=0;
    await Promise.all(Array.from({length:Math.min(3,plan.chunks.length)},async()=>{
      while(next<plan.chunks.length){ const i=next++; const c=plan.chunks[i];
        parts[i]=await renderChunk({audioBuffer,...plan,start:c.start,seconds:c.seconds,fragmented:frag,theme}); }
    }));
    const buf=parts.length===1?parts[0]:await stitch(parts,plan.chunks.map(c=>c.start-plan.from));
    return mp4(buf,`lyricode-${plan.title.replace(/[^\w]+/g,'-')}.mp4`);
  }catch(e){ return jsonErr(e,500); }
}
export async function GET(req){
  const u=new URL(req.url);
  return POST(new Request(req.url,{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({query:u.searchParams.get('query'),audioUrl:u.searchParams.get('audioUrl'),mode:u.searchParams.get('mode')||'clip',start:u.searchParams.get('start')})}));
}
