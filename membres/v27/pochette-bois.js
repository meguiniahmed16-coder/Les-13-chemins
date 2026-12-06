export const pouchId='2663c360-2b0a-472e-9e7c-c0b73e708212';

/** Pleated fabric around an oval base; dimensions are estimated from the photo. */
export function createJewelryPouch(T){
 const pouch=new T.Group();
 const textile=new T.TextureLoader().load('/assets/atelier/pochette-fleurie-tissu.webp');
 textile.colorSpace=T.SRGBColorSpace;textile.anisotropy=4;
 const fabric=new T.MeshStandardMaterial({color:0xffffff,map:textile,side:T.DoubleSide,roughness:.92});
 const liner=new T.MeshStandardMaterial({color:0x294844,side:T.DoubleSide,roughness:1});
 const darkCord=new T.MeshStandardMaterial({color:0x171414,roughness:.87});
 const timber=new T.MeshStandardMaterial({color:0xb27534,roughness:.66});
 const secondWood=new T.MeshStandardMaterial({color:0x986237,roughness:.76});
 // height, radii, gathering depth, edge irregularity
 const profiles=[
  [.000,.004,.003,.000,.000], [.001,.030,.021,.0003,.000], [.004,.043,.027,.001,.000],
  [.010,.046,.026,.0019,.000], [.021,.042,.024,.0020,.001], [.036,.037,.021,.0029,.001],
  [.054,.031,.019,.0041,.0014], [.068,.024,.015,.0044,.0012], [.077,.0210,.012,.0034,.0010],
  [.083,.0197,.0105,.0031,.0009], [.088,.0210,.012,.0037,.0015], [.095,.0235,.014,.0045,.003],
  [.104,.027,.016,.0049,.0045], [.113,.0275,.017,.0050,.0055]
 ];
 const count=80, positions=[],uvs=[],indices=[],edges=[];
 for(let j=0;j<profiles.length;j++){
  const [y,rx,rz,d,edge]=profiles[j];
  for(let i=0;i<=count;i++){
   const a=i/count*Math.PI*2, pleat=d*(Math.sin(11*a+.5+j*.06)+.32*Math.sin(6*a-1-j*.07));
   const x=(rx+pleat+.002*Math.sin(a*3+1))*Math.cos(a)+.0023*Math.sin(j*.29),z=(rz+pleat*.76)*Math.sin(a)+.0018*Math.sin(j*.3);
   const h=y+edge*(.7*Math.sin(5*a-.7)+.42*Math.sin(3*a+1)+.27*Math.cos(8*a)-.44*Math.cos(a));
   positions.push(x,h,z);
   // Put the photographed front on the +Z side, with the fabric grain aligned to the hem.
   uvs.push(i/count,Math.min(1,y/.113));
   if(j===profiles.length-1)edges.push([x,h,z]);
   if(i<count&&j<profiles.length-1){const n=j*(count+1)+i,k=n+count+1;indices.push(n,k,n+1,n+1,k,k+1);}
  }
 }
 function surface(pos,ix,mat,uv){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(ix);g.computeVertexNormals();
  const o=new T.Mesh(g,mat);pouch.add(o);return o;
 }
 surface(positions,indices,fabric,uvs);
 const inside=[],insideIndices=[];
 for(const [x,y,z] of edges)inside.push(x*.994,y-.0006,z*.994,x*.63,.080,z*.53);
 for(let i=0;i<count;i++){const a=i*2;insideIndices.push(a,a+1,a+2,a+2,a+1,a+3);}
 surface(inside,insideIndices,liner);
 const geos=new Map();
 function bead(x,y,z,mat,scale){
  let g=geos.get('wood');if(!g){g=new T.SphereGeometry(1,16,12);geos.set('wood',g);}
  const o=new T.Mesh(g,mat);o.position.set(x,y,z);o.scale.set(.0054*scale,.0049*scale,.0052*scale);
  o.rotation.z=.38;pouch.add(o);
 }
 function cord(points,width,closed=false){
  const path=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)),closed,'centripetal');
  const o=new T.Mesh(new T.TubeGeometry(path,42,width,7,closed),darkCord);pouch.add(o);
 }
 // The pull cord exits at the left, loops down the front, and ends with two wooden beads.
 cord([[-.011,.086,.009],[-.021,.096,.018],[-.027,.091,.022],[-.024,.080,.025],[-.032,.064,.029],[-.039,.044,.032],[-.033,.025,.038],[-.018,.027,.038],[-.011,.046,.032],[-.013,.071,.024],[-.018,.081,.017]],.00105);
 cord([[-.015,.084,.013],[-.027,.085,.023],[-.031,.083,.026],[-.036,.081,.030]],.00114);
 cord([[-.013,.088,.012],[-.024,.099,.021],[-.033,.104,.024]],.00114);
 bead(-.032,.102,.024,timber,1.02);
 bead(-.031,.085,.029,secondWood,1.08);
 cord([[-.033,.104,.024],[-.036,.105,.025],[-.036,.107,.026]],.00147);
 cord([[-.033,.084,.032],[-.037,.083,.034],[-.038,.082,.034]],.0014);
 return pouch;
}
