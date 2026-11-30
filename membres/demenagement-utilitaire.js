import {BoxGeometry,CircleGeometry,CylinderGeometry,Group,Mesh,MeshStandardMaterial,MeshBasicMaterial} from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export function createMovingTruck() {
 const truck=new Group();
 truck.name='Utilitaire plateau du déménagement';
 const paint=new MeshStandardMaterial({color:0xd3c3a4,roughness:.58});
 const glass=new MeshStandardMaterial({color:0x263b43,roughness:.22,metalness:.24});
 const rubber=new MeshStandardMaterial({color:0x22201d,roughness:.96});
 const steel=new MeshStandardMaterial({color:0x747875,roughness:.52,metalness:.52});
 const wood=new MeshStandardMaterial({color:0x7a6a56,roughness:.89});
 const headlamp=new MeshStandardMaterial({color:0xece2ba,emissive:0x544522,roughness:.35});
 const tail=new MeshStandardMaterial({color:0x9c3923,roughness:.45});
 const box=(w,h,d,x,y,z,material,radius=0)=>{
  const geometry=radius?new RoundedBoxGeometry(w,h,d,2,radius):new BoxGeometry(w,h,d);
  const mesh=new Mesh(geometry,material);
  mesh.position.set(x,y,z);truck.add(mesh);return mesh;
 };
 const shadow=new Mesh(new CircleGeometry(1,32),new MeshBasicMaterial({color:0x54473a,opacity:.18,transparent:true,depthWrite:false}));
 shadow.rotation.x=-Math.PI/2;shadow.scale.set(1.08,2.59,1);shadow.position.y=.009;truck.add(shadow);
 box(1.53,.23,4.20,0,.55,0,steel,.06);
 box(1.68,.84,1.58,0,1.02,.99,paint,.09);
 box(1.61,.68,1.28,0,1.65,.85,paint,.08);
 const windshield=box(1.39,.50,.045,0,1.66,1.485,glass,.018);
 windshield.rotation.x=-.13;
 for(const x of [-.32,.32]){
  const wiper=box(.49,.024,.026,x,1.48,1.525,rubber,.006);
  wiper.rotation.z=.12;
 }
 box(1.27,.057,.045,0,1.41,1.56,paint,.016);
 box(1.66,.15,.18,0,.67,1.80,rubber,.04);
 box(.61,.14,.065,0,.94,1.80,rubber,.018);
 box(.29,.085,.016,0,.70,1.90,paint,.004);
 for(const side of [-1,1]){
  box(.28,.16,.08,side*.57,1.00,1.79,headlamp,.016);
  box(.035,.47,.78,side*.803,1.67,.99,glass,.015);
  box(.023,.47,.034,side*.824,1.67,1.07,rubber);
  box(.035,.043,.14,side*.84,1.31,.65,rubber,.008);
  box(.18,.07,.075,side*.90,1.58,1.30,steel,.009);
  box(.105,.17,.14,side*.983,1.60,1.28,rubber,.018);
  for(const z of [1.12,-1.50]){
   const wheel=new Mesh(new CylinderGeometry(.349,.349,.205,32),rubber);
   wheel.rotation.z=Math.PI/2;wheel.position.set(side*.78,.35,z);truck.add(wheel);
   const rim=new Mesh(new CylinderGeometry(.187,.187,.035,24),steel);
   rim.rotation.z=Math.PI/2;rim.position.set(side*.89,.35,z);truck.add(rim);
   const hub=new Mesh(new CylinderGeometry(.071,.071,.043,20),rubber);
   hub.rotation.z=Math.PI/2;hub.position.set(side*.914,.35,z);truck.add(hub);
  }
  box(.065,.28,2.60,side*.84,.85,-.97,paint,.02);
  box(.21,.13,.06,side*.67,.62,-2.32,tail,.012);
 }
 box(1.70,.12,2.65,0,.70,-.98,wood,.023);
 box(1.69,.27,.07,0,.86,-2.29,paint,.018);
 for(const x of [-.29,.29]){
  box(.052,.070,2.34,x,.91,-1.00,steel,.007);
 }
 for(let i=0;i<10;i++)box(.57,.034,.038,0,.93,-2.01+i*.219,steel);
 truck.position.set(-.81,0,-3.6);
 truck.rotation.y=.55;
 return truck;
}
