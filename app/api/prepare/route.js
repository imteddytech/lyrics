
import { downloadAudio, prepare, jsonErr } from '@/lib/server.js';
import { resolveAudioByQuery, fetchAudioBuffer } from '@/lib/audioByQuery.js';
import { generationLimit, tooMany } from '@/lib/rateLimit.js';
export const runtime='nodejs'; export const maxDuration=300;
export async function POST(req){
  const rl=generationLimit(req); if(!rl.ok) return tooMany(rl,'generations');
  try{
    let query,mode,start,audioBuffer,audioUrl=null,audioTitle='',syncOffset=0,videoId='';
    if((req.headers.get('content-type')||'').includes('multipart')){
      const fd=await req.formData(); query=fd.get('query'); mode=fd.get('mode')||'clip'; start=fd.get('start'); syncOffset=+fd.get('syncOffset')||0;
      const f=fd.get('audio'); if(!f) throw new Error('upload an audio file or give audioUrl');
      audioBuffer=Buffer.from(await f.arrayBuffer());
    } else {
      const b=await req.json(); ({query,mode='clip',start=null,audioUrl,audioTitle='',syncOffset=0,videoId=''}=b);
      if(!query) throw new Error('query is required, e.g. "Shape of You by Ed Sheeran"');
      if(audioUrl) audioBuffer=audioUrl.includes('apix.wolvarex.com')?await fetchAudioBuffer(audioUrl):await downloadAudio(audioUrl);
      else { const r=await resolveAudioByQuery(query,videoId); audioUrl=r.audioUrl; audioTitle=r.title||''; audioBuffer=await fetchAudioBuffer(audioUrl); }
    }
    if(!query) throw new Error('query is required, e.g. "Shape of You by Ed Sheeran"');
    const plan=await prepare({query,audioBuffer,mode,start:start==null||start===''?null:+start,audioTitle,syncOffset});
    return Response.json({...plan,audioUrl});
  }catch(e){ return jsonErr(e); }
}
