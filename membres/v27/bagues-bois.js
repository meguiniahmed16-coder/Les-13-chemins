// Display replicas from Ahmed's published photographs. The circumference sizes
// are known; the external profiles are estimated from front and side views.
const models={
 '9d49e9e3-3506-439f-a2c8-409e9cf35d9a':{circ:60,width:10.1,wall:2.9,crown:.57,rough:.52,tone:0xc9a875,irregular:.16,brass:true,source:'/api/creations/media/6c9ec8a5-486e-4e5e-8351-57aa1985421e.webp',crop:[724/1534,1222/2048,98/1534,28/2048]},
 '74e03ca2-0548-48c1-bb16-bbb1ffad4d40':{circ:50,width:10.1,wall:2.9,crown:.83,rough:.83,tone:0x80563b,irregular:.29,source:'/api/creations/media/314ec18f-2869-4aea-93c8-088f10771028.webp',crop:[427/1534,450/2048,283/1534,100/2048]},
 'santal-rose':{circ:50,width:8.8,wall:3.1,crown:.91,rough:.40,tone:0x98412e,irregular:.10,source:'/assets/atelier/bague-profil.webp',crop:[613/1150,613/1536,229/1150,46/1536]},
 '7cac210e-723f-4bae-a901-1106556a0143':{circ:60,width:11.4,wall:2.65,crown:.55,rough:.71,tone:0xc3a985,irregular:.15,source:'/api/creations/media/ec03ae72-e8d5-497f-8faa-f7c8dbf67285.webp',crop:[645/1534,1055/2048,197/1534,135/2048]}
};
const mm=.001, tau=Math.PI*2;
export function ringSpec(id){return models[id];}
function section(T,{circ,width,wall,crown}){
 const r=circ/tau,h=width/2,w=wall;
 return [[r+.03,-h+.43],[r+.04,-h+.20],[r+.16,-h+.02],[r+.43,-h],[r+w*.56,-h],[r+w*.76,-h+.24],[r+w*.91,-h+.62],
 [r+w,-h*.64],[r+w+crown*.20,-h*.30],[r+w+crown*.32,0],[r+w+crown*.22,h*.35],[r+w,h*.65],[r+w*.91,h-.60],[r+w*.76,h-.25],
 [r+w*.55,h],[r+.41,h],[r+.12,h-.12],[r+.02,h-.40],[r,h*.59],[r,-h*.58],[r+.03,-h+.43]].map(([a,b])=>new T.Vector2(a*mm,b*mm));
}
function photosurface(T,p,mat){
 const im=new Image();
 im.onload=()=>{
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=192;
  const g=canvas.getContext('2d');const [x,y,w,h]=p.crop,sw=im.naturalWidth,sh=im.naturalHeight;
  for(let i=0;i<4;i++){g.save();g.translate((i+(i%2))*192,0);if(i%2)g.scale(-1,1);
   g.drawImage(im,x*sw,y*sh,w*sw,h*sh,0,0,192,192);g.restore();}
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;tex.wrapS=T.RepeatWrapping;
  mat.color.setHex(0xffffff);mat.map=tex;mat.needsUpdate=true;
 };
 im.src=p.source;
}
export function ringShowcase(T){
 const cache=new Map();
 const brass=new T.MeshStandardMaterial({color:0xb98d43,metalness:.51,roughness:.3,emissive:0x52350a,emissiveIntensity:.23});
 function part(p,name){
  if(cache.has(name))return cache.get(name);
  const pts=section(T,p), slices=88, geo=new T.LatheGeometry(pts,slices);
  const vertices=geo.attributes.position,uv=geo.attributes.uv;
  for(let i=0;i<=slices;i++){
   const a=tau*i/slices;const wave=p.irregular*mm*(.66*Math.sin(3*a+.2)+.32*Math.sin(7*a+.9));
   for(let j=0;j<pts.length;j++){
    const idx=i*pts.length+j,v=uv.getY(idx);
    const outer=pts[j].x>(p.circ/tau+.55)*mm;
    if(outer)vertices.setXYZ(idx,vertices.getX(idx)+Math.sin(a)*wave,vertices.getY(idx)+.38*wave,vertices.getZ(idx)+Math.cos(a)*wave);
    uv.setY(idx,outer?Math.max(.025,Math.min(.975,.5+vertices.getY(idx)/(p.width*mm))):1-v);
   }
  }
  geo.computeVertexNormals();
  // Weld the shading normals at the circular UV seam, without removing UVs.
  const n=geo.attributes.normal;
  for(let j=0;j<pts.length;j++){const k=slices*pts.length+j;const normal=new T.Vector3().fromBufferAttribute(n,j).add(new T.Vector3().fromBufferAttribute(n,k)).normalize();n.setXYZ(j,normal.x,normal.y,normal.z);n.setXYZ(k,normal.x,normal.y,normal.z);}
  const mat=new T.MeshStandardMaterial({color:p.tone,roughness:p.rough});
  if(p.source)photosurface(T,p,mat);
  let wire=null;
  if(p.brass){
   const path=[]; const r=(p.circ/tau+p.wall+p.crown*.3+.26)*mm;
   for(let i=0;i<=65;i++){const t=i/65,a=-.83+(tau+1.66)*t;path.push(new T.Vector3(r*Math.sin(a),(.0038*(t-.5)),r*Math.cos(a)));}
   wire=new T.TubeGeometry(new T.CatmullRomCurve3(path),96,.00059,8);
  }
  const asset={geo,mat,wire};cache.set(name,asset);return asset;
 }
 return (product)=>{
  const p=models[product.id]||{circ:56,width:9.5,wall:2.7,crown:.65,irregular:.16,rough:.65,tone:0xa27d56};
  const {geo,mat,wire}=part(p,product.id);
  const g=new T.Group();const band=new T.Mesh(geo,mat);g.add(band);
  if(wire){const b=new T.Mesh(wire,brass);g.add(b);}
  const showScale=1.77;g.scale.setScalar(showScale);
  return g;
 };
}
