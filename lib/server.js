import { stitchFmp4 } from './stitchFmp4.js';

import { fetchSyncedLyrics, probeDuration, renderCodeLyrics, detectChorus, pickBestClip, sweepTmp, CLIP_SECONDS } from './codeLyrics.js';
import { withRenderSlot } from './renderQueue.js';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { spawn } from 'child_process';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
export const CHUNK_SECONDS = 15; // smaller chunks = more parallel functions, faster wall time
export function ffmpegBin(){ try{ const p=require('ffmpeg-static'); if(p&&fs.existsSync(p)) return p; }catch{} return 'ffmpeg'; }
export async function downloadAudio(url){
  if(!/^https?:\/\//i.test(url||'')) throw new Error('audioUrl must be a direct http(s) audio link');
  // VPS hosting: never fetch private/local addresses (this box also runs payments).
  let host; try{ host=new URL(url).hostname.toLowerCase(); }catch{ throw new Error('audioUrl is not a valid URL'); }
  if(host==='localhost'||host.endsWith('.local')||host==='::1'||
     /^127\./.test(host)||/^10\./.test(host)||/^192\.168\./.test(host)||
     /^172\.(1[6-9]|2\d|3[01])\./.test(host)||/^169\.254\./.test(host)||host==='0.0.0.0')
    throw new Error('audioUrl must be a public audio link');
  let last;
  for(let attempt=0;attempt<3;attempt++){
    try{
      const r = await fetch(url,{signal:AbortSignal.timeout(60000),headers:{'User-Agent':'LyriCode'}});
      if(!r.ok) throw new Error('audio download failed HTTP '+r.status);
      const buf = Buffer.from(await r.arrayBuffer());
      const cl=+r.headers.get('content-length')||0;
      if(buf.length<10000||(cl&&buf.length<cl*0.95)) throw new Error('audio file too small');
      if(buf.length>60*1024*1024) throw new Error('audio file too large (60MB max)');
      return buf;
    }catch(e){ last=e; if(attempt<2) await new Promise(r=>setTimeout(r,600*(attempt+1))); }
  }
  throw last;
}
export async function prepare({query,audioBuffer,mode='clip',start=null,audioTitle='',syncOffset=0}){
  sweepTmp();
  const duration = await probeDuration(audioBuffer);
  if(!duration) throw new Error('could not read audio duration');
  const song = await fetchSyncedLyrics(query,duration,audioTitle,audioBuffer);
  // Manual timing nudge: + = lyrics later, - = lyrics earlier.
  const nudge = Math.max(-5, Math.min(5, +syncOffset || 0));
  if(song?.lines?.length && nudge) song.lines = song.lines.map(l => ({...l, time: Math.max(0, l.time + nudge)}));
  if(!song?.lines?.length) throw new Error('no synced lyrics found — try "Song by Artist"');
  if(song.match?.confidence==='mismatch')
    throw new Error(`audio (${song.match.audioDuration}s) and synced lyrics (${song.match.lyricsDuration}s) look like different recordings — try the official audio, or upload/paste the exact song file`);
  const chorus=detectChorus(song.lines); song.lines=chorus.lines;
  // Cap: max 30 seconds per generation for now (Briton, 2026-12-18).
  mode='clip';
  let from=0, seconds=duration, clipReason=null;
  {
    if(start!=null){ from=Math.max(0,+start); seconds=CLIP_SECONDS; clipReason='chosen start'; }
    else { const pick=pickBestClip(song.lines,duration,{title:song.title});
      from=pick.start; seconds=pick.seconds; clipReason=pick.reason; }
    from=Math.min(from,Math.max(0,duration-seconds)); seconds=Math.min(seconds,duration-from);
  }
  const chunks=[];
  for(let s=from;s<from+seconds-0.05;s+=CHUNK_SECONDS)
    chunks.push({index:chunks.length,start:+s.toFixed(2),seconds:+Math.min(CHUNK_SECONDS,from+seconds-s).toFixed(2)});
  return {title:song.title,artist:song.artist,chorus:chorus.ranges,clipReason,match:song.match,duration:+duration.toFixed(2),lrcDuration:song.duration,offset:song.offset,mode,from:+from.toFixed(2),seconds:+seconds.toFixed(2),totalSeconds:+seconds.toFixed(2),lines:song.lines,chunks};
}
export function windowLines(lines,start,seconds){
  // keep a few lines before/after so scroll + ghost code look right at chunk edges
  return lines.filter((l,i)=>{
    const next=lines[i+1]?.time ?? l.time+4;
    return next>start-12 && l.time<start+seconds+12;
  });
}
export const THEMES=['code','mono','dracula'];
export async function renderChunk({audioBuffer,title,artist,lines,start,seconds,fragmented=false,from=null,totalSeconds=0,audioStart=null,theme='code'}){
  const win=windowLines(lines,start,seconds);
  const safeTheme=THEMES.includes(theme)?theme:'code';
  return withRenderSlot(()=>renderCodeLyrics({audioBuffer,title,artist,lines:win,start,seconds,fragmented,audioStart,theme:safeTheme,
    displayOffset:from==null?0:Math.max(0,start-from),totalSeconds,
    lineOffset:Math.max(0,lines.indexOf(win[0])),totalLines:lines.length}));
}
// WhatsApp (and some players) reject fragmented MP4 ("video unavailable").
// Remux fMP4 -> regular MP4 with moov first (faststart), stream copy only.
export async function remuxFaststart(buf){
  sweepTmp();
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'videeo-'));
  const inp=path.join(dir,'in.mp4'), out=path.join(dir,'out.mp4');
  try{
    fs.writeFileSync(inp,buf);
    await new Promise((res,rej)=>{
      const ff=spawn(ffmpegBin(),['-y','-i',inp,'-map','0:v:0','-map','0:a:0?','-c','copy','-movflags','+faststart',out],{stdio:['ignore','ignore','pipe']});
      let err=''; ff.stderr.on('data',d=>err+=d);
      ff.on('error',rej); ff.on('close',c=>c===0?res():rej(new Error('remux failed: '+err.slice(-200))));
    });
    const outBuf=fs.readFileSync(out);
    if(outBuf.length<10000) throw new Error('remux output too small');
    return outBuf;
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
}
export async function stitch(buffers, offsets){
  if(!offsets) throw new Error('stitch needs chunk offsets (fMP4) — or stitch in the browser');
  return remuxFaststart(stitchFmp4(buffers, offsets));
}
export const jsonErr=(e,status=400)=>Response.json({error:String(e?.message||e)},{status});
export const mp4=(buf,name='lyricode.mp4')=>new Response(buf,{headers:{'Content-Type':'video/mp4','Content-Disposition':`attachment; filename="${name}"`,'Cache-Control':'no-store'}});
