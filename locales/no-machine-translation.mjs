// Let the site's authored FR/EN/ES editions take precedence over Chrome's
// automatic machine translation. Preserve the existing language navigation,
// canonical/hreflang and all non-HTML resources.
export function protectMachineTranslation(html,filename=''){
 if(!/<html\b[^>]*>/i.test(html)||!/<head\b[^>]*>/i.test(html)||!/<body\b[^>]*>/i.test(html)||/<meta\b[^>]*http-equiv\s*=\s*["']?refresh\b/i.test(html)||/(^|\/)google[a-f0-9]+\.html$/i.test(filename))return html;
 const edition=String(filename).replace(/^\/+/, '').match(/^(en|es)\//)?.[1];
 const value=part=>part[1]??part[2]??part[3]??'';
 const classAttr=/\s+class\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;
 const langAttr=/\s+lang\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;
 html=html.replace(/<html\b([^>]*)>/i,(_,attrs)=>{
  attrs=attrs.replace(/\s+translate(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?(?=\s|$)/gi,'');
  if(edition)attrs=langAttr.test(attrs)?attrs.replace(langAttr,' lang="'+edition+'"'):attrs+' lang="'+edition+'"';
  else if(!langAttr.test(attrs))attrs+=' lang="fr"';
  const cls=attrs.match(classAttr);
  if(cls){if(!value(cls).split(/\s+/).includes('notranslate'))attrs=attrs.replace(classAttr,(_,a,b,c)=>' class="'+value([null,a,b,c]).replace(/"/g,'&quot;')+' notranslate"');}
  else attrs+=' class="notranslate"';
  return '<html'+attrs+' translate="no">';
 });
 const hasDirective=[...html.matchAll(/<meta\b[^>]*>/gi)].some(([meta])=>/\sname\s*=\s*(?:"google"|'google'|google(?=\s|\/?>))/i.test(meta)&&/\scontent\s*=\s*(?:"notranslate"|'notranslate'|notranslate(?=\s|\/?>))/i.test(meta));
 if(!hasDirective)html=html.replace(/<head\b[^>]*>/i,tag=>tag+'<meta name="google" content="notranslate">');
 return html;
}
