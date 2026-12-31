// Needs: npm i @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer sharp
// Rocketbox FBX + TGA -> one compact GLB per person. Usage: node tools/convert-people.mjs <in> <out> <name...>
import fs from "fs"; import * as THREE from "three"; import {tga} from "./tga.mjs"; import sharp from "sharp";
globalThis.window=globalThis; globalThis.self=globalThis; globalThis.document={createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(v){}})};
globalThis.FileReader=class{ readAsArrayBuffer(b){b.arrayBuffer().then(r=>{this.result=r;this.onloadend()})} readAsDataURL(b){b.arrayBuffer().then(r=>{this.result="data:;base64,"+Buffer.from(r).toString("base64");this.onloadend()})} };
const {FBXLoader}=await import("three/examples/jsm/loaders/FBXLoader.js"); const {GLTFExporter}=await import("three/examples/jsm/exporters/GLTFExporter.js"); const {mergeVertices}=await import("three/examples/jsm/utils/BufferGeometryUtils.js");
const {NodeIO}=await import("@gltf-transform/core"); const {ALL_EXTENSIONS,EXTTextureWebP,EXTMeshoptCompression}=await import("@gltf-transform/extensions"); const {quantize,reorder,prune,dedup}=await import("@gltf-transform/functions"); const {MeshoptEncoder,MeshoptDecoder}=await import("meshoptimizer");
await MeshoptEncoder.ready;
const [,,IN,OUT,...names]=process.argv; fs.mkdirSync(OUT,{recursive:true});
const TONE={Medical_Female_01:[112,72,52],Chef_Female_01:[100,64,46],Female_Adult_03:[92,59,43],Male_Adult_01:[98,64,47],Male_Adult_04:[96,63,46],Male_Adult_17:[114,75,55],Business_Male_05:[88,57,42],Construction_Male_08:[104,68,49]};
const MORPHS={AU_45_Blink:"blink",AU_04_BrowLowerer:"pain",AK_25_JawOpen:"jaw"};
const smooth=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
function skinness(r,g,b){const mx=Math.max(r,g,b),mn=Math.min(r,g,b);if(mx<20)return 0;const s=(mx-mn)/mx;if(r<g||g<b*0.92)return 0;const h=60*(g-b)/(mx-mn||1);return smooth(.14,.24,s)*(1-smooth(.72,.85,s))*smooth(2,7,h)*(1-smooth(36,43,h))*smooth(45,80,mx)}
/** Marks the texture area used by the given bones, so clothes keep their colour. */
function uvMask(geo,bones,size){const m=new Uint8Array(size*size),uv=geo.attributes.uv,si=geo.attributes.skinIndex,sw=geo.attributes.skinWeight,ix=geo.index;
 const ok=(v)=>{let best=0,b=0;for(let k=0;k<4;k++){const w=sw.getComponent(v,k);if(w>best){best=w;b=si.getComponent(v,k)}}return bones[b]};
 for(let t=0;t<ix.count;t+=3){const v=[0,1,2].map(k=>ix.getX(t+k));if(v.filter(ok).length<2)continue;const P=v.map(q=>[uv.getX(q)*size,uv.getY(q)*size]);
  const x0=Math.max(0,Math.floor(Math.min(...P.map(p=>p[0])))-2),x1=Math.min(size-1,Math.ceil(Math.max(...P.map(p=>p[0])))+2),y0=Math.max(0,Math.floor(Math.min(...P.map(p=>p[1])))-2),y1=Math.min(size-1,Math.ceil(Math.max(...P.map(p=>p[1])))+2);
  const A=(P[1][0]-P[0][0])*(P[2][1]-P[0][1])-(P[2][0]-P[0][0])*(P[1][1]-P[0][1]);if(!A)continue;const e=3/Math.sqrt(Math.abs(A));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const a=((P[1][0]-x)*(P[2][1]-y)-(P[2][0]-x)*(P[1][1]-y))/A,b=((P[2][0]-x)*(P[0][1]-y)-(P[0][0]-x)*(P[2][1]-y))/A;if(a>-e&&b>-e&&a+b<1+e)m[y*size+x]=1}}return m}
function tint(t,tone,where){const d=t.data,R=[],G=[],B=[];for(let i=0,p=0;p<d.length;p+=4,i++){if(i%37||!where(i))continue;if(skinness(d[p],d[p+1],d[p+2])>.8&&d[p]>110){R.push(d[p]);G.push(d[p+1]);B.push(d[p+2])}}
 const med=a=>a.sort((x,y)=>x-y)[a.length>>1];if(R.length<30)return 0;const k=[tone[0]/med(R),tone[1]/med(G),tone[2]/med(B)];
 for(let i=0,p=0;p<d.length;p+=4,i++){if(!where(i))continue;const w=skinness(d[p],d[p+1],d[p+2]);if(w<=0)continue;for(let c=0;c<3;c++)d[p+c]=Math.min(255,d[p+c]*(1+w*(k[c]-1)))}return R.length}
async function webp(t,size,opts){return sharp(t.data,{raw:{width:t.w,height:t.h,channels:4}}).removeAlpha().resize(Math.min(size,t.w),Math.min(size,t.h),{kernel:"lanczos3"}).webp(opts).toBuffer()}
for(const n of names){
 const dir=`${IN}/${n}`,b=fs.readFileSync(`${dir}/${n}_facial.fbx`),g=new FBXLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),"");
 let src;g.traverse(o=>{if(o.isSkinnedMesh)src=o});const geo=src.geometry,mats=[].concat(src.material),dict=src.morphTargetDictionary;
 const out=new THREE.Group();out.name=n;let top=src.skeleton.bones[0];while(top.parent?.isBone)top=top.parent;g.updateMatrixWorld(true);
 // Keep the skeleton exactly where the file puts it.
 const holder=new THREE.Group();top.parent.matrixWorld.decompose(holder.position,holder.quaternion,holder.scale);holder.name="Rig";holder.add(top);out.add(holder);
 out.updateMatrixWorld(true);
 // Store the body upright in the same axes as the skeleton, so points on it can be found.
 const T=(i)=>src.skeleton.bones[i].matrixWorld.clone().multiply(src.skeleton.boneInverses[i]).multiply(src.bindMatrix);
 const up=T(0);const off=Math.max(...src.skeleton.bones.map((_,i)=>Math.max(...T(i).elements.map((e,k)=>Math.abs(e-up.elements[k])))));if(off>.05)console.log(n,"rest pose differs by",off);
 src.skeleton.boneInverses=src.skeleton.bones.map(b=>b.matrixWorld.clone().invert());const turn=new THREE.Matrix3().setFromMatrix4(up);
 const parts=[];
 mats.forEach((m,mi)=>{const idx=[];for(const gr of geo.groups)if(gr.materialIndex===mi)for(let i=gr.start;i<gr.start+gr.count;i++)idx.push(i);if(!idx.length)return;
  const pick=a=>{const s=a.itemSize,arr=new a.array.constructor(idx.length*s);idx.forEach((v,i)=>{for(let k=0;k<s;k++)arr[i*s+k]=a.array[v*s+k]});return new THREE.BufferAttribute(arr,s,a.normalized)};
  let q=new THREE.BufferGeometry();for(const k of ["position","normal","uv","skinIndex","skinWeight"])q.setAttribute(k,pick(geo.attributes[k]));
  const kind=(m.name.match(/(body|head|opacity|helmet|tools)$/)||[,m.name])[1];
  if(kind==="head"||kind==="opacity"){q.morphTargetsRelative=true;q.morphAttributes.position=Object.keys(MORPHS).map(k=>pick(geo.morphAttributes.position[dict["blendShape1."+k]]));}
  {const u=q.attributes.uv;for(let i=0;i<u.count;i++)u.setY(i,1-u.getY(i))} // glTF counts from the top
  q.attributes.position.applyMatrix4(up);q.attributes.normal.applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(up));for(const a of q.morphAttributes.position||[])a.applyMatrix3(turn);
  q=mergeVertices(q,1e-4);
  const mat=new THREE.MeshStandardMaterial({name:kind,roughness:1,metalness:0});const mesh=new THREE.SkinnedMesh(q,mat);mesh.name=kind;out.add(mesh);mesh.bind(src.skeleton,new THREE.Matrix4());
  if(q.morphAttributes.position){mesh.updateMorphTargets();mesh.morphTargetDictionary=Object.fromEntries(Object.values(MORPHS).map((k,i)=>[k,i]))}
  parts.push({kind,q});
 });
 out.updateMatrixWorld(true);
 const glb=await new Promise((ok,no)=>new GLTFExporter().parse(out,ok,no,{binary:true}));
 const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.encoder":MeshoptEncoder,"meshopt.decoder":MeshoptDecoder});
 const doc=await io.readBinary(new Uint8Array(glb));doc.createExtension(EXTTextureWebP).setRequired(true);
 const files=fs.readdirSync(dir),find=(k,c)=>files.find(f=>f.includes(`_${k}_${c}`)&&f.endsWith(".tga"));let tinted=[];
 for(const m of doc.getRoot().listMaterials()){const kind=m.getName(),cf=find(kind,"color"),nf=find(kind,"normal");if(!cf){console.log(n,"no texture for",kind);continue}
  const t=tga(`${dir}/${cf}`),big=kind==="head"||kind==="body"?1024:512;
  if(TONE[n]&&(kind==="head"||kind==="body")){let where;if(kind==="head")where=i=>!((i%t.w)<t.w*.36&&Math.floor(i/t.w)>t.h*.6);else{const part=parts.find(p=>p.kind==="body").q;const re=n.startsWith("Female")||n.startsWith("Chef")?/Hand|Finger|Forearm|UpperArm|Clavicle|Neck|Spine2|Calf|Foot|Toe/:/Hand|Finger|Forearm|UpperArm|Calf|Neck/;const bones=src.skeleton.bones.map(x=>re.test(x.name));const mk=uvMask(part,bones,t.w);where=i=>mk[i]}
   tinted.push(kind+":"+tint(t,TONE[n],where))}
  if(kind==="head"&&TONE[n]){ // the shared light iris becomes brown
   const u=t.w/2048,cx=538*u,cy=1909*u,R=38*u;for(let y=Math.floor(cy-R);y<=cy+R;y++)for(let x=Math.floor(cx-R);x<=cx+R;x++){const r=Math.hypot(x-cx,y-cy)/R;if(r>1)continue;const p=(y*t.w+x)*4,L=(t.data[p]+t.data[p+1]+t.data[p+2])/3;if(L>190)continue;const w=1-smooth(.88,1,r);[.62,.36,.2].forEach((c,k)=>{t.data[p+k]=t.data[p+k]*(1-w)+L*c*w})}}
  if(kind==="head"){const u=t.w/2048,cx=538*u,cy=1909*u,R=120*u;for(let y=Math.floor(cy-R);y<=Math.min(t.h-1,cy+R);y++)for(let x=Math.floor(cx-R);x<=cx+R;x++){const r=Math.hypot(x-cx,y-cy)/R;if(r>1)continue;const p=(y*t.w+x)*4;[.66,.62,.58].forEach((c,k)=>{t.data[p+k]*=c})}}
  let image;if(kind==="opacity"){image=await sharp(t.data,{raw:{width:t.w,height:t.h,channels:4}}).resize(512,512).webp({quality:82,alphaQuality:85}).toBuffer();m.setAlphaMode("MASK").setAlphaCutoff(.35).setDoubleSided(true)}else image=await webp(t,kind==='head'?1536:big,{quality:82});
  m.setBaseColorTexture(doc.createTexture(kind+"_color").setMimeType("image/webp").setImage(image));
  if(nf)m.setNormalTexture(doc.createTexture(kind+"_normal").setMimeType("image/webp").setImage(await webp(tga(`${dir}/${nf}`),kind==="head"?1024:big,{quality:72})));
 }
 await doc.transform(dedup(),prune(),reorder({encoder:MeshoptEncoder}),quantize({pattern:/^(NORMAL|TEXCOORD|WEIGHTS|JOINTS)/,quantizationVolume:"mesh"}));
 doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER});
 const bin=await io.writeBinary(doc);fs.writeFileSync(`${OUT}/${n}.glb`,bin);
 console.log(n,(bin.length/1024).toFixed(0)+"KB","parts",parts.map(p=>`${p.kind}:${p.q.attributes.position.count}`).join(" "),"tint",tinted.join(" "));
}
