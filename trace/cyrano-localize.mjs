/*
 * Localizes Cyrano challenge content and local validation without touching the
 * French version, browser storage, calls, scoring rules or parent messages.
 * Call BEFORE generic text substitutions for the two exact published sources.
 */
const FR=[
 ['regard','sourire','douceur','lumière','tendresse'],
 ['manque','souvenir','voix','chaleur','patience'],
 ['amour','confiance','avenir','retrouver','promesse'],
];
export const CYRANO={
 es:{
  words:[
   ['mirada','sonrisa','dulzura','luz','ternura'],
   ['ausencia','recuerdo','voz','calor','paciencia'],
   ['amor','confianza','futuro','reencuentro','promesa'],
  ],
  speech:'es-ES',
  greeting:/(?:^|[\n.!?])\s*[¡¿]?(?:amor mio|mi amor|querid[oa]|carino|mi vida|cielo mio|corazon mio|amada|amado|adorada|adorado|a ti)\b/m,
  to:/\b(tu|ti|te|tus|contigo|usted|ustedes|vos|vosotros|vuestra|vuestro)\b/,
  self:/\b(yo|me|mi|mis|nos|nosotras|nosotros|nuestro|nuestra|nuestros|nuestras|conmigo)\b/,
  emotions:[
   /\b(amor|am[oa]|amand|amar|ternur|dulzur|afect|carin)/,
   /\b(dese|abraz|bes|carici|corazon)/,
   /\b(falt|ausenc|esper|pacien|reencuentr|extrañ|extran)/,
   /\b(sonri|mirad|emocion|felic|alegri|bellez)/,
   /\b(junt|promes|futur|confian|recuerd)/,
  ],
  phrases:[
   ['Tu mirada sigue conmigo cuando cierro los ojos, incluso entre estos muros.',
    'Vuelvo a ver tu sonrisa en las horas más silenciosas del día.',
    'En el recuerdo de nuestro encuentro hay una dulzura que no me abandona.',
    'La luz que dejaste en mí me recuerda que aún nos queda mucho por vivir.',
    'Busco palabras para decirte toda la ternura que guardo para ti.',
    'Cuando pienso en tu mirada, recupero la sonrisa que creía perdida.',
    'Echo de menos tu dulzura, pero sigue atravesando los días hasta llegar a mí.'],
   ['A veces tu ausencia lo ocupa todo, pero no me impide pensar en ti.',
    'Cada recuerdo de los dos aligera un poco la distancia.',
    'Todavía oigo tu voz cuando el silencio parece más hondo.',
    'Me queda el calor de tus manos, incluso cuando solo tengo un papel delante.',
    'Aprendo a tener paciencia, no para olvidar, sino para cuidar lo que hemos construido.',
    'Tu recuerdo me abriga más que la luz que entra por la ventana.',
    'La distancia no borra tu voz; le da otro lugar dentro de mí.'],
   ['Amor mío, ojalá estas palabras te lleguen como una mano tendida.',
    'Tengo confianza en la fuerza tranquila de lo que aún nos une.',
    'No sé qué traerá el mañana, pero quiero creer en nuestro futuro.',
    'Sueño con nuestro reencuentro, sin barreras y con todo el tiempo para hablar.',
    'No te hago ninguna promesa imposible; solo la de cuidar nuestras palabras.',
    'Si nuestro amor resiste estos muros, quizá sea porque ya sabía cómo escapar de ellos.',
    'La confianza que me has dado me permite mirar al futuro sin bajar la vista.'],
  ],
  messages:[
   'Prueba desconocida.',
   'Palabras obligatorias que faltan: ',
   'Desarrolla la carta: 65 palabras como mínimo.',
   'Evita las repeticiones: exprésate con tus propias palabras.',
   'Empieza con un saludo afectuoso para tu persona amada.',
   'Dirígete directamente a tu persona amada.',
   'Expresa un sentimiento personal.',
   'Aún no se perciben suficientemente el amor, la ternura o las ganas de volver a ver a esa persona.',
   'Escribe varias frases que se relacionen entre sí, no una simple lista de palabras.',
  ]
 },
 en:{
  words:[
   ['gaze','smile','gentleness','light','tenderness'],
   ['absence','memory','voice','warmth','patience'],
   ['love','trust','future','reunite','promise'],
  ],
  speech:'en-US',
  greeting:/(?:^|[\n.!?])\s*(?:my love|my dear|my darling|my dearest|dear\b|darling\b|dearest\b|beloved|sweetheart|my heart|to the one i love|hello)/m,
  to:/\b(you|your|yours|yourself)\b/,
  self:/\b(i|me|my|mine|we|us|our|ours|myself)\b/,
  emotions:[
   /\b(lov|tender|gentle|affection|dear)/,
   /\b(desir|embrac|kiss|caress|heart|longing)/,
   /\b(miss|absenc|wait|patien|reunit)/,
   /\b(smil|gaz[e]|happi|joy|beaut|feel)/,
   /\b(together|promis|futur|trust|memor|remember)/,
  ],
  phrases:[
   ['Your gaze stays with me when I close my eyes, even within these walls.',
    'I can still see your smile in the quietest hours of the day.',
    'There is a gentleness in the memory of our meeting that never leaves me.',
    'The light you left in me reminds me that we still have so much to live for.',
    'I look for the words to share all the tenderness I hold for you.',
    'When I think of your gaze, I find the smile I thought I had lost.',
    'I miss your gentleness, but it still reaches me as the days pass.'],
   ['Sometimes your absence fills the room, but it cannot keep me from thinking of you.',
    'Every memory of the two of us makes the distance a little easier to bear.',
    'I still hear your voice when the silence seems deepest.',
    'The warmth of your hands stays with me, even when all I have is paper.',
    'I am learning patience, not to forget but to look after what we have built.',
    'Your memory warms me more than the light through the window.',
    'Distance does not erase your voice; it gives it a new place within me.'],
   ['My love, I hope these words reach you like an outstretched hand.',
    'I trust the quiet strength of what still connects us.',
    'I do not know what tomorrow holds, but I want to believe in our future.',
    'I dream that we will reunite, with nothing between us and all the time in the world to talk.',
    'I make no impossible promise, only to take care of our words.',
    'If our love can endure these walls, perhaps it already knew how to escape them.',
    'The trust you have given me lets me face the future without looking down.'],
  ],
  messages:[
   'Unknown challenge.',
   'Required words still missing: ',
   'Develop your letter: at least 65 words.',
   'Avoid repetition: write in your own words.',
   'Open with a loving greeting.',
   'Address the person you love directly.',
   'Express a personal feeling.',
   'The letter could show more love, tenderness or longing to see the other person again.',
   'Write several connected sentences, not just a list of words.',
  ]
 },
};

const LANG='window.TDAGameI18n?.lang';
const pick=(original,en,es)=>`(${LANG}==="en"?${en}:${LANG}==="es"?${es}:${original})`;
const exact=(src,re,replacement,description)=>{
 const m=src.match(re);
 if(!m) throw Error('Cyrano: could not locate '+description);
 return src.replace(re,()=>typeof replacement==='function'?replacement(...m):replacement);
};
const known=(arr,k)=>FR[k]?.every((w,n)=>arr[n]===w)&&arr.length===5;
function patchWords(source,variant){
 let i=0;
 const r=/required\s*:\s*\[([^\[\]]+)\]/g;
 const out=source.replace(r,(all,list)=>{
  const raw=list.match(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g)||[];
  const cooked=raw.map(x=>x.slice(1,-1).replace(/\\x([a-f0-9]{2})/gi,(_,h)=>String.fromCodePoint(parseInt(h,16))).replace(/\\u([a-f0-9]{4})/gi,(_,h)=>String.fromCodePoint(parseInt(h,16))));
  if(!known(cooked,i))return all;
  const n=i++;
  return 'required:'+pick('['+list+']',JSON.stringify(CYRANO.en.words[n]),JSON.stringify(CYRANO.es.words[n]));
 });
 if(i!==3)throw Error('Cyrano: expected three French word lists in '+variant+', got '+i);
 return out;
}
function patchComic(source){
 let i=0;
 // Do the narrower phrase list replacement before the required array.
 source=source.replace(/(required:\[[^\[\]]+\],phrases:)\[([\s\S]*?)\n \]/g,(_all,prefix,phrases)=>{
  if(i>=3)throw Error('Cyrano: unexpected fourth comic phrase list');
  const n=i++;
  return prefix+pick('['+phrases+'\n ]',JSON.stringify(CYRANO.en.phrases[n]),JSON.stringify(CYRANO.es.phrases[n]));
 });
 if(i!==3)throw Error('Cyrano: expected three comic phrase lists');
 source=patchWords(source,'comic');
 source=exact(source,/\/\\b\(tu\|toi\|te\|ton\|ta\|tes\|vous\|votre\|vos\)\\b\//,
  original=>pick(original,String(CYRANO.en.to),String(CYRANO.es.to)), 'comic direct address');
 source=exact(source,/\/\\b\(je\|j'\|mon\|ma\|mes\|nous\|notre\)\\b\//,
  original=>pick(original,String(CYRANO.en.self),String(CYRANO.es.self)), 'comic personal feeling');
 return source;
}
function patchThreeD(source){
 source=patchWords(source,'3D');
 const out=Object.fromEntries(['en','es'].map(l=>[l,[
  CYRANO[l].messages, String(CYRANO[l].greeting), String(CYRANO[l].to), String(CYRANO[l].self), CYRANO[l].emotions.map(String)
 ]]));
 const record=l=>`[${JSON.stringify(out[l][0])},${out[l].slice(1,4).join(',')},[${out[l][4].join(',')}]]`;
 // The localized evaluator has exactly the same nine checks and score as FR.
 const evalFn=`function tdaCyranoLocalized(i,e){
  let [msg,greeting,to,self,emotions]=${LANG}==="es"?${record('es')}:${record('en')};
  let t=ya[e];if(!t)return{ok:false,issues:[msg[0]],missing:[],words:0,score:0};
  let n=String(i||""),s=As(n),r=Ma(n),a=new Set(r),o=t.required.filter(v=>!a.has(As(v))),c=[];
  if(o.length)c.push(msg[1]+o.join(", ")+".");
  if(r.length<65)c.push(msg[2]);
  if(a.size<28||a.size/Math.max(1,r.length)<.25)c.push(msg[3]);
  if(!greeting.test(s))c.push(msg[4]);
  if(!to.test(s))c.push(msg[5]);
  if(!self.test(s))c.push(msg[6]);
  let f=emotions.filter(v=>v.test(s)).length;
  if(f<3)c.push(msg[7]);
  if(n.split(/[.!?\\n]+/).filter(v=>v.trim().length>7).length<4)c.push(msg[8]);
  return{ok:c.length===0,issues:c,missing:o,words:r.length,score:Math.max(0,Math.round(100-c.length*16)),emotion:f}
 }`;
 source=exact(source,/function Vc\(i,e=0\)\{let t=ya\[e\];[\s\S]*?emotion:f\}\}(?=var re=)/,
  (original)=>{
   for(const expected of ['r.length<65','l.size<28','<.25','f<3','trim().length>7','length<4','100-c.length*16'])if(!original.includes(expected))throw Error('Cyrano: validation changed: '+expected);
   return original.replace('function Vc(i,e=0){',`function Vc(i,e=0){if(${LANG}==="en"||${LANG}==="es")return tdaCyranoLocalized(i,e);`)+evalFn;
  },'3D validation score');
 // The player can dictate their own letter in the selected language. Keep
 // the source French narration voice: it reads the original dialogue, not
 // the independently translated on-screen captions.
 return exact(source,/bn\.lang="fr-FR"/,
  `bn.lang=${pick('"fr-FR"',JSON.stringify(CYRANO.en.speech),JSON.stringify(CYRANO.es.speech))}`,
  '3D dictation language');
}
/**
 * Static transform that adds runtime branches, preserving one original path.
 * Must run before generic DOM/engine localization to match original text.
 */
export function localizeCyranoSource(source, filename){
 if(filename.replace(/^\//,'')==='jeu-cyrano-bd.html')return patchComic(source);
 if(filename.replace(/^\//,'')==='cyrano-runtime.js')return patchThreeD(source);
 return source;
}
