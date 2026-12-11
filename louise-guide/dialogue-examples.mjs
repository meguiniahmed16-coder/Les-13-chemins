const words=raw=>String(raw??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const stop=new Set('pour pourquoi quoi quel quelle quels quelles est sont faire quand comment fais des une les lui leur ils elle elles vous nous ton tes dans aux sur avec que peu deja encore alors est ce ici la le te tu il je moi toi mon mes de du et un en ma a'.split(' '));
const terms=raw=>[...new Set(words(raw).split(' ').filter(x=>x.length>2&&!stop.has(x)))];
const hash=raw=>Array.from(String(raw??'')).reduce((n,c)=>Math.imul(n^c.charCodeAt(0),16777619)>>>0,2166136261);
export function createDialogueExamples(records){
 const rows=records.map(record=>({record,phrase:words(record.question),keys:new Set(terms(record.question))}));
 const exact=new Map(rows.map(x=>[x.phrase,x]));
 const inverse=new Map();
 for(const row of rows)for(const term of row.keys){const group=inverse.get(term)??[];group.push(row);inverse.set(term,group);}
 return (question,lastReply='')=>{
  const normalized=words(question),key=exact.get(normalized);
  let picked=key;
  if(!picked){
   const q=terms(question);
   if(q.length<2)return '';
   const scores=new Map();
   for(const t of q)for(const row of inverse.get(t)??[]){
    const score=scores.get(row)??{n:0,weight:0};
    score.n++;score.weight+=1+Math.log((1+rows.length)/(1+inverse.get(t).length));
    scores.set(row,score);
   }
   const best=[...scores].filter(([row,score])=>score.n>=2&&score.n/Math.max(1,q.length)>=.45&&score.n/Math.max(1,row.keys.size)>=.5)
    .sort((a,b)=>b[1].weight-a[1].weight)[0];
   picked=best?.[0];
  }
  if(!picked)return '';
  const variants=picked.record.answers.filter(a=>words(a)!==words(lastReply));
  if(!variants.length)return '';
  const response=variants[hash(question+'|'+lastReply)%variants.length];
  return JSON.stringify({question:picked.record.question,exemple:response});
 };
}
