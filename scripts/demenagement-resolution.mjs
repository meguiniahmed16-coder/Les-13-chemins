export function renderDemenagementHD(html) {
 const change=(old,next)=>{
  if(html.split(old).length!==2)throw new Error('Repère HD du Déménagement introuvable.');
  html=html.replace(old,next);
 };
 change('window.gameIcon=(button,key,label)=>{','window.demRenderRatio=(w,h)=>Math.max(1,Math.min(3,1920/Math.max(1,w),1440/Math.max(1,h),Math.max(devicePixelRatio||1,1080/Math.max(1,w))));\nwindow.gameIcon=(button,key,label)=>{');
 change('function Jt(){l.setSize(t.clientWidth,t.clientHeight,!1)}','function Jt(){const w=t.clientWidth,b=t.clientHeight;if(!w||!b)return;const ratio=window.demRenderRatio(w,b);if(l.getPixelRatio()!==ratio)l.setPixelRatio(ratio);l.setSize(w,b,!1)}');
 change('function S(){i.setSize(t.clientWidth,t.clientHeight,!1),o.aspect=t.clientWidth/t.clientHeight,o.updateProjectionMatrix(),me()}',
 'function S(){const w=t.clientWidth,h=t.clientHeight;if(!w||!h)return;const ratio=window.demRenderRatio(w,h);if(i.getPixelRatio()!==ratio)i.setPixelRatio(ratio);i.setSize(w,h,!1);o.aspect=w/h;o.updateProjectionMatrix();me()}');
 return html;
}
