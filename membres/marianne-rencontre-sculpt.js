import {MathUtils, Vector3} from 'three';

const origin = new Vector3(.004014589, 1.530762672, .119750887);
const right = new Vector3(.996387184, .075276978, .039316934);
const up = new Vector3(-.075218442, .997162595, -.002968082);
const front = new Vector3(-.039428809, 0, .999222382);
const smooth = MathUtils.smoothstep;
const bell = (value, center, width) => Math.exp(-.5 * ((value - center) / width) ** 2);

function sculptMarianne(vertex, result) {
 result.copy(vertex).sub(origin);
 const x = result.dot(right) * 1000, y = result.dot(up) * 1000, z = result.dot(front) * 1000;
 const facing = smooth(z, -87, -38);
 const jaw = bell(y, -81, 19) * facing;
 const cheek = bell(y, -38, 18) * bell(Math.abs(x), 39, 15) * smooth(z, -74, -19);
 const chin = bell(y, -100, 13) * bell(x, 0, 30) * facing;
 const eye = bell(Math.abs(x), 31.5, 17) * bell(y, 0, 17) * smooth(z, -47, -17);
 const mouth = bell(y, -64, 13) * bell(x, 0, 31) * smooth(z, -48, -12);
 const nose = bell(x, 0, 12) * bell(y, -39, 13) * smooth(z, 0, 21);
 return result.copy(vertex)
  .addScaledVector(right, (-.095*x*jaw+.055*(x-Math.sign(x)*31.5)*eye-.035*x*mouth)/1000)
  .addScaledVector(up, (3.1*chin+.19*y*eye+.20*(y+64)*mouth+1.6*nose)/1000)
  .addScaledVector(front, (2.8*cheek+1.8*mouth-2.5*nose)/1000);
}

function sculptAhmed(vertex,result) {
 const {x,y,z}=vertex;
 const facing=smooth(z,.006,.064);
 const jaw=bell(y,1.455,.023)*facing;
 const chin=bell(y,1.434,.016)*bell(x-.004,0,.032)*facing;
 const cheek=bell(y,1.505,.018)*bell(Math.abs(x-.004),.044,.016)*facing;
 return result.set(x-(x-.004)*.038*jaw,y+.0025*chin,z+.0032*chin+.0045*cheek);
}

export function sculptMarianneRencontre(root) {
 sculptPortrait(root,sculptMarianne,[1,2,3,4,5,6,7,8,9,10,11,17]);
}

export function sculptAhmedRencontre(root) {
 sculptPortrait(root,sculptAhmed,[1,2,7,8,9,10,11,12,13]);
}

function sculptPortrait(root,sculpt,parts) {
 const seen = new Set();
 const original = new Vector3(), sample = new Vector3(), result = new Vector3();
 const delta = new Vector3(), mapped = new Vector3(), n = new Vector3(), mappedNormal = new Vector3();
 const axes = [new Vector3(.0001,0,0), new Vector3(0,.0001,0), new Vector3(0,0,.0001)];
 const directions = axes.map(()=>new Vector3());
 const cofactors = axes.map(()=>new Vector3());
 for (const number of parts) {
  root.getObjectByName('portrait-'+number)?.traverse(mesh => {
   if (!mesh.isMesh) return;
   const geometry = mesh.geometry;
   if (seen.has(geometry)) return;
   seen.add(geometry);
   const position = geometry.attributes.position.clone();
   const normal = geometry.attributes.normal.clone();
   const morphs = (geometry.morphAttributes.position||[]).map(attribute=>attribute.clone());
   const morphNormals = (geometry.morphAttributes.normal||[]).map(attribute=>attribute.clone());
   for (let i=0;i<position.count;i++) {
    original.fromBufferAttribute(position,i);
    sculpt(original,result);
    for (let axis=0;axis<3;axis++) {
     sculpt(sample.copy(original).add(axes[axis]),directions[axis]);
     directions[axis].sub(sculpt(sample.copy(original).sub(axes[axis]),mapped));
    }
    cofactors[0].crossVectors(directions[1],directions[2]);
    cofactors[1].crossVectors(directions[2],directions[0]);
    cofactors[2].crossVectors(directions[0],directions[1]);
    n.fromBufferAttribute(normal,i);
    const mapNormal = (value,dest) => dest.copy(cofactors[0]).multiplyScalar(value.x)
     .addScaledVector(cofactors[1],value.y).addScaledVector(cofactors[2],value.z).normalize();
    mapNormal(n,mappedNormal);
    for (const morph of morphs) {
     delta.fromBufferAttribute(morph,i).add(original);
     sculpt(delta,mapped).sub(result);
     morph.setXYZ(i,mapped.x,mapped.y,mapped.z);
    }
    for (const morph of morphNormals) {
     delta.fromBufferAttribute(morph,i).add(n);
     mapNormal(delta,mapped).sub(mappedNormal);
     morph.setXYZ(i,mapped.x,mapped.y,mapped.z);
    }
    position.setXYZ(i,result.x,result.y,result.z);
    normal.setXYZ(i,mappedNormal.x,mappedNormal.y,mappedNormal.z);
   }
   geometry.setAttribute('position',position);
   geometry.setAttribute('normal',normal);
   if(morphs.length) geometry.morphAttributes.position=morphs;
   if(morphNormals.length) geometry.morphAttributes.normal=morphNormals;
   geometry.computeBoundingBox();
   geometry.computeBoundingSphere();
  });
 }
}
