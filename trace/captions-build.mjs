import {readFile,copyFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';

const pages=new Set(['sarajevo-v31/index.html',
 'jeu-rencontre.html','jeu-stoppub.html','jeux/demenagement/index.html']);
export function cinemaCaptionAssets(file){
 if(!pages.has(file))return '';
 return '<link rel="stylesheet" href="/trace/cinema-captions.css?v=1"><script defer src="/trace/cinema-captions.js?v=1"></script>';
}

export function parseCaptionCues(text){
 if(!text.startsWith('WEBVTT\n'))throw new Error('Expected WEBVTT header');
 const time=raw=>raw.split(':').reduce((total,part)=>total*60+Number(part),0);
 let previous=-1;
 return text.trim().split(/\n\s*\n/).slice(1).filter(block=>!/^NOTE(?:\s|$)/.test(block)).map(block=>{
  const lines=block.split('\n'), first=lines.findIndex(line=>line.includes(' --> '));
  const match=lines[first]?.match(/^(\d\d:[0-5]\d:[0-5]\d\.\d{3}) --> (\d\d:[0-5]\d:[0-5]\d\.\d{3})(?: .*)?$/);
  const start=match&&time(match[1]),end=match&&time(match[2]),words=lines.slice(first+1).join('\n');
  if(!match||start<previous||end<=start||!words.trim()||lines.slice(first+1).some(l=>l.length>65)||/[<>]/.test(words))throw new Error('Invalid subtitle: '+block);
  previous=start;
  return {start,end,words};
 });
}

export async function publishCinemaCaptions(root,output){
 const from=join(root,'trace','captions'),to=join(output,'trace','captions');
 await mkdir(to,{recursive:true});
 const source=JSON.parse(await readFile(join(from,'sources.json'),'utf8'));
 if(Object.entries(source.files).some(([file,key])=>!/^[\w.-]+\.(?:webm|mp4)$/i.test(file)||!/^[a-z0-9-]+$/.test(key)))throw new Error('Invalid caption source map');
 const keys=new Set(['demenagement',...Object.values(source.files)]);
 for(const key of keys){
  const tracks=await Promise.all(['en','es'].map(async lang=>{
   const name=key+'.'+lang+'.vtt',file=join(from,name);
   const cues=parseCaptionCues(await readFile(file,'utf8'));
   await copyFile(file,join(to,name));
   return cues;
  }));
  const [a,b]=tracks;
  if(!a.length||a.length!==b.length||a.some((cue,i)=>cue.start!==b[i].start||cue.end!==b[i].end))throw new Error('Mismatched timing: '+key);
 }
 await copyFile(join(from,'sources.json'),join(to,'sources.json'));
 for(const name of ['cinema-captions.js','cinema-captions.css'])await copyFile(join(root,'trace',name),join(output,'trace',name));
}
