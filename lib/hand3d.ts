// @ts-nocheck
// Maillage et squelette : MakeHuman (CC0).
import * as T from "three";
import D from "./handData.json";
const buf=(s,A)=>new A(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
const col=c=>new T.Color(c);
// UN SEUL moteur 3D pour toutes les mains : les navigateurs coupent les contextes WebGL en trop.
let shared = null;
export function createHand(el, mirror, skin="#e8a884", sleeve="#e8492f", long=false) {
 const pose=0; let id=0;
 if(!shared){shared=new T.WebGLRenderer({antialias:true,alpha:true});shared.setSize(Math.round(560*Math.min(devicePixelRatio,1.5)),Math.round(420*Math.min(devicePixelRatio,1.5)),false)}
 const R=shared,out=document.createElement("canvas"),ctx=out.getContext("2d");out.width=R.domElement.width;out.height=R.domElement.height;out.style.width="100%";el.append(out);
 const S=new T.Scene(),C=long?new T.OrthographicCamera(-2.9,1.35,1.594,-1.594,.1,20):new T.OrthographicCamera(-2.05,1.35,1.275,-1.275,.1,20);C.position.z=8;
 const l=new T.DirectionalLight(0xffffff,.55);l.position.set(-2,3,4);S.add(l,new T.AmbientLight(0xffffff,.55));
 const grad=new T.DataTexture(new Uint8Array([120,120,120,190,190,190,255,255,255]),3,1,T.RGBFormat);grad.minFilter=grad.magFilter=T.NearestFilter;
 const g=new T.BufferGeometry(),p=buf(D.p,Float32Array),nail=buf(D.n,Uint8Array),cs=[];
 g.setAttribute('position',new T.BufferAttribute(p,3));g.setIndex(new T.BufferAttribute(buf(D.i,Uint16Array),1));
 // Plis des phalanges, jointures et bouts des doigts rosés.
 const base=col(skin),crease=col(skin).multiplyScalar(.66),blush=col(skin).lerp(col('#d9605a'),.35),H=D.head;
 nail.forEach((v,i)=>{const x=p[i*3],y=p[i*3+1],z=p[i*3+2];let fold=0,pink=0;
  for(let f=2;f<=5&&!v;f++){const k=6+(f-1)*3;
   for(let j=0;j<3;j++){const h=H[k+j],prev=j?H[k+j-1]:H[1],d=[h[0]-prev[0],h[1]-prev[1],h[2]-prev[2]],n=Math.hypot(...d),r=[x-h[0],y-h[1],z-h[2]];
    const dist=Math.hypot(...r);if(dist>.13||z<h[2])continue;
    if(j){const along=(r[0]*d[0]+r[1]*d[1]+r[2]*d[2])/n;fold=Math.max(fold,Math.exp(-((along/.016)**2)))}else pink=Math.max(pink,Math.exp(-((dist/.08)**2)))}}
  const c=v?col('#f9d0c8'):base.clone().lerp(blush,pink).lerp(crease,fold*.18);cs.push(c.r,c.g,c.b)});g.setAttribute('color',new T.Float32BufferAttribute(cs,3));
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(Array.from(buf(D.si,Uint8Array)),4));g.setAttribute('skinWeight',new T.BufferAttribute(buf(D.sw,Float32Array),4));g.computeVertexNormals();
 const bones=D.head.map(()=>new T.Bone()),root=new T.Group();
 bones.forEach((b,i)=>{const q=D.par[i],h=D.head[i],o=q<0?[0,0,0]:D.head[q];b.position.set(h[0]-o[0],h[1]-o[1],h[2]-o[2]);(q<0?root:bones[q]).add(b)});
 const line=new T.MeshBasicMaterial({color:col(skin).multiplyScalar(.45),side:T.BackSide,skinning:true});
 line.onBeforeCompile=s=>s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position+normal*0.009;');
 const sk=new T.Skeleton(bones);S.add(root);root.updateMatrixWorld(true);sk.calculateInverses();
 [new T.MeshToonMaterial({vertexColors:true,gradientMap:grad,skinning:true}),line].forEach(m=>{const me=new T.SkinnedMesh(g,m);me.frustumCulled=false;root.add(me);me.bind(sk,new T.Matrix4())});
 const [x0,cy,cz,ry,rz]=D.s;
 const part=(geo,c,x,y,z)=>{const m=new T.Mesh(geo,new T.MeshToonMaterial({color:col(c),gradientMap:grad}));m.position.set(x,y,z);root.add(m);return m};
 const tube=(r1,r2,len,c,x,k)=>{const m=part(new T.CylinderGeometry(r1,r2,len,48),c,x,cy,cz);m.rotation.z=-Math.PI/2;m.scale.set(ry*k,1,rz*k)};
 tube(1.12,1.5,2.4,sleeve,x0-1.3,1.05);tube(1.2,1.2,.24,'#f6ead0',x0,1.05);part(new T.SphereGeometry(.05,20,16),sleeve,x0,cy-ry*.5,cz+rz*1.25);
 const thumbsUp=D.q[0].map((q,i)=>i>=6&&i<=8?D.q[1][i]:q);
 const Q=[...D.q,thumbsUp].map(a=>a.map(q=>new T.Quaternion(...q)));
 const h={pose,shake:0};const draw=()=>{R.render(S,C);ctx.clearRect(0,0,out.width,out.height);ctx.drawImage(R.domElement,0,0)};let last=0;bones.forEach((b,i)=>b.quaternion.copy(Q[pose][i]));
 const frame=t=>{id=requestAnimationFrame(frame);const k=1-Math.exp(-12*Math.min((t-last)/1000,.05));last=t;
  bones.forEach((b,i)=>b.quaternion.slerp(Q[h.pose][i],k));
  const roll=h.pose===0?-.45:0;root.rotation.x+=(roll+Math.sin(t/700)*.1-root.rotation.x)*k;root.rotation.y=-.3;
  const s=(t-h.shake)/1000;root.rotation.z=h.shake&&s<1.5?Math.abs(Math.sin(s*Math.PI*2))*.3:Math.sin(t/1100)*.025;
  draw()};
 id=requestAnimationFrame(frame);
 return {pose:m=>{h.pose=Q[m]?m:0},snap:m=>{if(!Q[m])m=0;bones.forEach((b,i)=>b.quaternion.copy(Q[m][i]));root.rotation.set(m===0?-.45:0,-.3,0);draw();return out.toDataURL()},dispose:()=>{cancelAnimationFrame(id);S.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});sk.dispose();out.remove()}};
}
