import * as T from 'three';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
const srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
// The source atlas has many independent UV islands, including hair.
// Work only on warm, sufficiently luminous skin pixels; keep every other pixel.
export function skinConfidence(r,g,b){
 const l=.2126*r+.7152*g+.0722*b;
 return smooth(.38,.56,r)*smooth(.24,.42,g)*smooth(.27,.48,l)*
        smooth(.014,.065,r-g)*smooth(.015,.065,g-b)*
        (1-smooth(.18,.30,r-g))* (1-smooth(.23,.34,g-b));
}
function box(source,w,h,r,axis){
 const out=new Float32Array(source.length);
 const lines=axis===0?h:w,count=axis===0?w:h,stride=axis===0?1:w;
 for(let line=0;line<lines;line++){
  const start=axis===0?line*w:line;let sum=0;
  for(let k=-r;k<=r;k++)sum+=source[start+clamp(k,0,count-1)*stride];
  for(let k=0;k<count;k++){out[start+k*stride]=sum/(2*r+1);sum+=source[start+clamp(k+r+1,0,count-1)*stride]-source[start+clamp(k-r,0,count-1)*stride];}
 }
 return out;
}
function blur(a,w,h,r){return box(box(a,w,h,r,0),w,h,r,1);}
// Rebuild the skin albedo rather than retint the whole portrait. Low-frequency
// baked illumination is reduced, while high-frequency skin detail is retained.
// This function has no dependency on the renderer and never changes source bytes.
export function rebuildFacePixels(pixels,w,h,target,radius=Math.max(3,Math.round(Math.max(w,h)/100))){
 if(pixels.length!==w*h*4||!target.every(Number.isFinite))throw Error('Texture de peau invalide');
 const n=w*h,mask=new Float32Array(n),lum=new Float32Array(n),r=new Float32Array(n),g=new Float32Array(n),b=new Float32Array(n);
 for(let i=0;i<n;i++){const k=i*4,R=pixels[k]/255,G=pixels[k+1]/255,B=pixels[k+2]/255,m=skinConfidence(R,G,B)*(pixels[k+3]/255);mask[i]=m;const a=linear(R),d=linear(G),e=linear(B);lum[i]=.2126*a+.7152*d+.0722*e;r[i]=a*m;g[i]=d*m;b[i]=e*m;}
 const weights=blur(mask,w,h,radius),R=blur(r,w,h,radius),G=blur(g,w,h,radius),B=blur(b,w,h,radius),out=new Uint8ClampedArray(pixels);
 const targetLum=.2126*target[0]+.7152*target[1]+.0722*target[2];let changed=0;
 for(let i=0;i<n;i++){
  const m=mask[i],weight=weights[i];if(m<.008||weight<.035)continue;
  const k=i*4,local=[R[i]/weight,G[i]/weight,B[i]/weight],L=.2126*local[0]+.7152*local[1]+.0722*local[2];
  const detail=clamp(lum[i]/Math.max(.055,L),.64,1.40);
  const broad=clamp(L/Math.max(.055,targetLum),.50,1.65);
  // 72% of the source micro-contrast survives; only 20% of its broad
  // illumination is retained. Restrict chromatic residuals to natural values.
  const shade=Math.pow(detail,.72)*Math.pow(broad,.20);
  const mixWeight=m*.92;
  for(let j=0;j<3;j++){const old=linear(pixels[k+j]/255),chroma=clamp(old/Math.max(.035,local[j])/Math.max(.2,detail),.82,1.19),v=clamp(target[j]*shade*Math.pow(chroma,.40));out[k+j]=Math.round(255*clamp(srgb(old*(1-mixWeight)+v*mixWeight)));}
  changed++;
 }
 return {pixels:out,changed};
}
const cache=new WeakMap();
export function rebuiltFaceTexture(source,target){
 if(!source?.image||typeof document==='undefined')return null;
 const old=cache.get(source);if(old)return old;
 const im=source.image,w=im.width,h=im.height;if(!w||!h)return null;
 // Limit working memory on Android. Keep the original texture for the hair
 // and other details; the rebuilt map is only sampled on the face.
 const scale=Math.min(1,1536/Math.max(w,h)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
 const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return null;
 try{ctx.drawImage(im,0,0,canvas.width,canvas.height);const image=ctx.getImageData(0,0,canvas.width,canvas.height),res=rebuildFacePixels(image.data,canvas.width,canvas.height,[target.r,target.g,target.b]);if(!res.changed)return null;image.data.set(res.pixels);ctx.putImageData(image,0,0);
 const tex=new T.CanvasTexture(canvas);tex.name='Marianne - peau reconstruite';tex.flipY=source.flipY;tex.colorSpace=T.SRGBColorSpace;tex.wrapS=source.wrapS;tex.wrapT=source.wrapT;tex.magFilter=source.magFilter;tex.minFilter=source.minFilter;tex.anisotropy=source.anisotropy;tex.generateMipmaps=true;tex.needsUpdate=true;cache.set(source,tex);return tex;
 }catch{return null;}
}
