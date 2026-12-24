const root='https://tectonique-des-ames.com/';
const author={'@id':root+'#author'}, site={'@id':root+'#website'};
const identity=[
 {'@type':'WebSite',...site,url:root,name:'La tectonique des âmes',inLanguage:'fr',publisher:author},
 {'@type':'Person',...author,name:'Ahmed Marie',url:root+'auteur/'}
];
function episodes(feed){
 const series={'@id':root+'podcast/#series'};
 const nodes=[{'@type':'PodcastSeries',...series,name:'La Voix des chemins',url:root+'podcast/',author}];
 for(const [,item] of feed.matchAll(/<item>([\s\S]*?)<\/item>/g)){
  const value=key=>item.split('<'+key+'>')[1]?.split('</'+key+'>')[0].trim().replace(/&amp;/g,'&');
  const url=value('link'), audio=item.match(/<enclosure[^>]*url="([^"]+)"/)?.[1];
  if(!url||!audio||!value('title')||!Date.parse(value('pubDate')))continue;
  nodes.push({'@type':'PodcastEpisode','@id':url.split('#')[0]+'#episode-'+audio.split('/').pop().split('.')[0],
   name:value('title'),description:value('description'),datePublished:new Date(value('pubDate')).toISOString(),
   url,partOfSeries:series,author,associatedMedia:{'@type':'AudioObject',contentUrl:audio}});
 }
 return nodes;
}
const encode=data=>JSON.stringify(data).replaceAll('<','\\u003c');
export function searchMetadata(html,path,feed){
 html=html.replace(/<(section|span)\b([^>]*\bclass="(?:noel-band|coin-psg-card|coin-psg-touch|coin-psg-close|coin-psg-summary-label)"[^>]*)>/gi,
  (tag,name,attrs)=>attrs.includes('data-nosnippet')?tag:'<'+name+attrs+' data-nosnippet>')
  .replace(/(<p class="tda-journal-note">)([\s\S]*?)<\/p>/g,'$1<span data-nosnippet>$2</span></p>')
  .replaceAll('/assets/louise-guide/guide.js?v=10','/assets/louise-guide/guide.js?v=11')
  .replaceAll('/assets/noel/noel-site.js?v=site5','/assets/noel/noel-site.js?v=site6');
 const podcast=path==='podcast/index.html';
 let include=podcast||path==='index.html';
 if(path==='blog/billets/au-milieu-du-gue/index.html'||/^films\/[^/]+\/index\.html$/.test(path)){
  html=html.replace(/(<script\b[^>]*type="application\/ld\+json"[^>]*>)([\s\S]*?)<\/script>/gi,(original,start,json)=>{
   if(!/VideoObject|BlogPosting/.test(json))return original;
   const data=JSON.parse(json);
   for(const node of data['@graph']||[data]){
    if(!['VideoObject','BlogPosting'].includes(node['@type'])||node.author?.name!=='Ahmed Marie')continue;
    node.author=author;
    node.publisher=author;
    if(node['@type']==='BlogPosting'){
     node.isPartOf=site;
     node.dateModified??='2026-12-19';
     node.mainEntityOfPage={'@type':'WebPage','@id':root+'blog/billets/au-milieu-du-gue/'};
    }
    include=true;
   }
   return start+encode(data)+'</script>';
  });
 }
 if(!include)return html;
 const graph={'@context':'https://schema.org','@graph':podcast?[...identity,...episodes(feed)]:identity};
 return html.replace(/<\/head>/i,()=>'<script type="application/ld+json">'+encode(graph)+'</script></head>');
}
