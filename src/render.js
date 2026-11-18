'use strict';

/* =====================================================================
   二、3D 画面
   ===================================================================== */
const V={bri:100,q:'high',lh:true,stop:0,shake:0,buf:null,mouse:{x:0,y:0,nx:0,ny:0,wx:0,wy:0,down:false,inside:false},cam:{x:FOUNT[0].x,z:FOUNT[0].y,zoom:1,lock:true},fx:[],tele:[],hover:null,w:1,h:1,dpr:1};
let renderer,scene,camera,dyn,ov,octx;
const GEO={},MAT={};
function geo(k,f){return GEO[k]||(GEO[k]=f())}
const M=(c,o)=>{const k=c+JSON.stringify(o||0);return MAT[k]||(MAT[k]=new THREE.MeshLambertMaterial(Object.assign({color:c},o)))};
const cyl=(a,b,h,s)=>geo('c'+a+'_'+b+'_'+h+'_'+(s||12),()=>new THREE.CylinderGeometry(a,b,h,s||12));
const sph=r=>geo('s'+r,()=>new THREE.SphereGeometry(r,14,10));
const box=(w,h,d)=>geo('b'+w+'_'+h+'_'+d,()=>new THREE.BoxGeometry(w,h,d));
const cone=(r,h,s)=>geo('k'+r+'_'+h+'_'+(s||8),()=>new THREE.ConeGeometry(r,h,s||8));
const torus=(r,t,arc)=>geo('t'+r+'_'+t+'_'+arc,()=>new THREE.TorusGeometry(r,t,6,16,arc));
function P(g,m,x,y,z,parent){const s=new THREE.Mesh(g,m);s.position.set(x,y,z);parent.add(s);return s}
function arm(parent,x,y,z,r,len,m,m2){const s=new THREE.Group();s.position.set(x,y,z);const a=new THREE.Group();s.add(a);const h=len*.5;m2=m2||m;
 P(cyl(r,r*.86,h,10),m,0,-h/2,0,a);P(sph(r*.92),m2,0,-h,0,a);
 const f=new THREE.Group();f.position.set(0,-h,0);f.rotation.z=.3;a.add(f);P(cyl(r*.9,r*.72,h,10),m2,0,-h/2,0,f);P(sph(r*.85),m,0,-h-r*.3,0,f);
 parent.add(s);return {s,a,f,h,handOffset:r*.3}}
function leg(parent,x,y,z,r,len,m,m2,mf){const p=new THREE.Group();p.position.set(x,y,z);const h=len*.5;
 P(cyl(r,r*.82,h,10),m,0,-h/2,0,p);const k=new THREE.Group();k.position.set(0,-h,0);p.add(k);P(sph(r*.86),m2,4,0,0,k);
 P(cyl(r*.8,r*.62,h-8,10),m2,0,-(h-8)/2,0,k);const an=new THREE.Group();an.position.set(0,-h+9,0);k.add(an);P(box(r*2.3,10,r*1.6),mf,r*.45,-4,0,an);parent.add(p);p.userData.k=k;p.userData.an=an;return p}
function limb(parent,x,y,z,r,len,m){const p=new THREE.Group();p.position.set(x,y,z);P(cyl(r,r*.85,len,8),m,0,-len/2,0,p);parent.add(p);return p}
function flat(g){g.rotateX(-Math.PI/2);return g}
const basic=(c,op)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:op===undefined?1:op,depthWrite:false,side:THREE.DoubleSide});
function baseDisc(g,r,team,hero){
 if(hero){const ring=P(geo('uring',()=>flat(new THREE.RingGeometry(.84,1,40))),basic(TEAM_HEX[team],.9),0,5,0,g);ring.scale.set(r+26,1,r+26)}}

/* Low-poly hero models. Local axes: +X forward, +Y up, Z shoulders.
   Keep body / legL / legR / aL / aR / wp intact for the existing rig. */
function hm(color, emission=0) {
 const key='hero:'+color+':'+emission;
 return MAT[key] || (MAT[key]=new THREE.MeshStandardMaterial({color,emissive:emission,flatShading:true,roughness:.78,metalness:.12}));
}
function facet(parent, material, x,y,z, sx,sy,sz) {
 const mesh=P(geo('hero-ico',()=>new THREE.IcosahedronGeometry(1,0)),material,x,y,z,parent);
 mesh.scale.set(sx,sy,sz); return mesh;
}
// Extruded silhouettes lie in X/Z, with thickness along Y (weapon blade plane).
function silhouette(parent, points, thickness, material, x=0,y=0,z=0) {
 const key='hero-poly:'+JSON.stringify([points,thickness]);
 const geometry=geo(key,()=>{
  const shape=new THREE.Shape();points.forEach(([a,b],i)=>i?shape.lineTo(a,b):shape.moveTo(a,b));shape.closePath();
  const g=new THREE.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false,curveSegments:1});
  g.rotateX(Math.PI/2);g.translate(0,thickness/2,0);g.computeVertexNormals();return g;
 }); return P(geometry,material,x,y,z,parent);
}
function spike(parent, material, from, to, radius) {
 const a=new THREE.Vector3(...from),b=new THREE.Vector3(...to),v=b.clone().sub(a);
 const m=P(cone(radius,v.length(),5),material,...a.clone().add(b).multiplyScalar(.5).toArray(),parent);
 m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());return m;
}
function band(parent, material, x,y,z, radius,height=5) {return P(cyl(radius,radius,height,8),material,x,y,z,parent)}
function heroBase(team, p) {
 const g=new THREE.Group(),u=g.userData,b=new THREE.Group();g.add(b);u.body=b;
 baseDisc(g,p.width,team,true);
 const spread=p.spread||27, hip=p.hip||88, lr=p.legRadius||20;
 u.legL=leg(b,0,hip,-spread,lr,hip,p.legs,p.boots,p.boots);
 u.legR=leg(b,0,hip,spread,lr,hip,p.legs,p.boots,p.boots);
 P(cyl(p.waist,p.waist+5,24,8),p.dark,0,100,0,b);
 P(cyl(p.chest,p.waist,86,8),p.torso,0,157,0,b).scale.x=.78;
 band(b,p.trim,0,108,0,p.waist+5,9);
 facet(b,p.trim,p.waist*.85,108,0,7,12,15);
 const shoulder=p.shoulder||p.chest+9,ar=p.armRadius||16;
 u.aL=arm(b,0,194,-shoulder,ar,p.armLength||92,p.arms||p.torso,p.gloves||p.dark);
 u.aR=arm(b,0,194,shoulder,ar,p.armLength||92,p.arms||p.torso,p.gloves||p.dark);
 for(const A of [u.aL,u.aR]){
  P(cyl(ar+3,ar,29,7),p.gloves||p.dark,0,-24,0,A.f);
  band(A.f,p.trim,0,-10,0,ar+3,4);
 }
 for(const L of [u.legL,u.legR]){
  facet(L.userData.k,p.trim,lr*.7,0,0,9,14,lr*.9);
  P(box(6,26,lr),p.dark,lr*.7,-19,0,L.userData.k);
 }
 return g;
}
function shoulders(b,mat,edge,width=72,size=34,spiked=false) {
 for(const s of [-1,1]){
  facet(b,mat,-2,198,s*width,size,size*.58,size*1.15);
  facet(b,edge,2,189,s*(width+14),size*.87,size*.25,size*.88);
  if(spiked)for(let i=0;i<3;i++)spike(b,edge,[-15+i*15,211,s*(width+6)],[ -22+i*18,241+(i===1?12:0),s*(width+25)],7);
 }
}
function clothTail(u,mat,width=74,length=120,top=202) {
 u.cape=[];let parent=u.body;
 for(let i=0;i<4;i++){
  const section=new THREE.Group();section.position.set(i?0:-36,i?-length/4:top,0);parent.add(section);
  P(cyl(width*.50,width*.54,length/4,4),mat,0,-length/8,0,section).scale.set(.09,1,1);
  u.cape.push(section);parent=section;
 }
}
function humanHead(b,skin,hair,{beard=false,short=false}={}) {
 P(cyl(12,16,18,7),skin,6,214,0,b);
 facet(b,skin,8,239,0,23,29,23);
 facet(b,hair,-3,251,0,24,19,25);
 P(box(8,7,32),hair,24,255,0,b).rotation.z=-.25;
 P(box(7,9,7),skin,31,237,0,b);
 for(const s of [-1,1])P(box(3,3,6),hm(0x20212b),29,245,s*10,b);
 if(beard)facet(b,hair,24,222,0,13,15,18);
 if(!short)for(const s of [-1,1])facet(b,hair,-11,228,s*19,13,24,10);
}
function weapon(u,handle,trim,length=280) {
 const w=new THREE.Group();w.position.set(26,128,54);u.body.add(w);u.wp=w;
 P(cyl(6,6,length,8),handle,length/2-65,0,0,w).rotation.z=Math.PI/2;
 for(const x of [-48,-20,8]){const m=band(w,trim,x,0,0,7,5);m.rotation.z=Math.PI/2}
 facet(w,trim,-70,0,0,12,12,12);return w;
}
function modelRage(team) {
 const skin=hm(0x60734a),light=hm(0x9b9e65),dark=hm(0x303e2a),gold=hm(0xb69a50),edge=hm(0xeee2ac),plate=hm(0x424d43),red=hm(0x63352b);
 const g=heroBase(team,{width:67,waist:43,chest:65,spread:32,legRadius:23,torso:skin,legs:skin,boots:dark,dark,trim:gold,arms:skin,gloves:plate,shoulder:72,armRadius:21});
 const u=g.userData,b=u.body;
 // Broad reptile chest, long jaw and articulated-looking tapering tail.
 facet(b,light,43,156,0,11,40,38);
 for(let i=0;i<4;i++)P(box(4,4,58-i*5),dark,52,132+i*15,0,b);
 const tail=new THREE.Group();u.tail=tail;tail.position.set(-30,96,0);b.add(tail);
 const path=[[-10,0,0],[-64,-17,0],[-112,-38,-9],[-154,-52,-27],[-185,-57,-47]];
 for(let i=0;i<path.length-1;i++)spike(tail,skin,path[i],path[i+1],26-i*5);
 for(let i=0;i<4;i++)spike(tail,dark,[-30-i*35,-i*14, -i*6],[-36-i*35,24-i*14,-i*6],10-i);
 shoulders(b,plate,gold,76,33);
 facet(b,skin,8,229,0,34,31,32);
 facet(b,skin,44,235,0,43,20,27);facet(b,light,49,215,0,39,9,24);
 P(box(59,3,43),dark,49,221,0,b);
 for(const s of [-1,1]){
  facet(b,dark,25,250,s*23,21,8,12);
  facet(b,hm(0xf7b338,0x9b4905),35,243,s*27,7,4,4);
  for(let i=0;i<4;i++)spike(b,edge,[27+i*13,226,s*21],[30+i*13,215,s*21],3);
  for(let i=0;i<3;i++)spike(s<0?u.legL:u.legR,edge,[14,-78,-12+i*12],[33,-81,-12+i*12],4);
 }
 for(let i=0;i<4;i++)spike(b,dark,[-29,166+i*20,0],[-51,182+i*20,0],12);
 P(box(7,47,26),red,42,78,0,b);
 // Single enormous crescent blade, not paired daggers.
 const w=weapon(u,dark,gold,145);
 silhouette(w,[[42,-8],[72,-61],[143,-94],[216,-82],[247,-42],[196,-59],[137,-54],[109,-18],[110,18],[137,54],[196,59],[247,42],[216,82],[143,94],[72,61],[42,8]],12,gold);
 silhouette(w,[[72,-61],[143,-94],[216,-82],[247,-42],[222,-65],[148,-78],[89,-48]],14,edge);
 silhouette(w,[[72,61],[143,94],[216,82],[247,42],[222,65],[148,78],[89,48]],14,edge);
 facet(w,hm(0x3caaa0,0x123f35),91,9,0,18,8,18);
 return g;
}
function modelBleed(team) {
 const steel=hm(0x495463),edge=hm(0x9da8b3),dark=hm(0x222932),red=hm(0x8d2432),skin=hm(0xc49a85),hair=hm(0x25242b);
 const g=heroBase(team,{armLength:112,width:65,waist:40,chest:61,torso:steel,legs:dark,boots:steel,dark,trim:edge,arms:skin,armRadius:19,gloves:dark});const u=g.userData,b=u.body;
 shoulders(b,steel,edge,73,38,true);clothTail(u,red,95,142);
 for(const s of [-1,1]){facet(b,edge,42,173,s*24,10,30,28);P(box(7,49,8),red,48,170,s*15,b).rotation.x=s*.35;}
 for(let i=0;i<3;i++)facet(b,dark,37,131+i*12,0,10,9,33-i*4);
 humanHead(b,skin,hair,{short:true});P(box(4,14,2),red,30,239,-14,b);
 const w=weapon(u,dark,edge,300);
 silhouette(w,[[179,-9],[199,-45],[239,-81],[289,-96],[310,-70],[296,-24],[262,7],[226,14],[205,38],[178,32]],14,steel);
 silhouette(w,[[239,-81],[289,-96],[310,-70],[296,-24],[262,7],[249,-2],[282,-31],[295,-69],[282,-81]],16,edge);
 silhouette(w,[[198,10],[223,11],[250,51],[221,43],[201,31]],12,edge);
 facet(w,red,214,10,-12,16,7,20);return g;
}
function modelBlade(team) {
 const red=hm(0x8a3139),muscle=hm(0xb24b48),dark=hm(0x292631),plate=hm(0x4b4651),edge=hm(0x91919c),glow=hm(0xff6555,0x9b1717);
 const g=heroBase(team,{armLength:112,width:65,waist:34,chest:59,torso:red,legs:red,boots:dark,dark,trim:plate,arms:red,gloves:dark,shoulder:66});const u=g.userData,b=u.body;
 shoulders(b,dark,plate,69,33,true);
 for(const s of [-1,1]){facet(b,muscle,39,179,s*23,14,24,25);spike(b,plate,[4,209,s*69],[-31,254,s*94],13);}
 for(let i=0;i<3;i++)for(const s of [-1,1])facet(b,muscle,31,147-i*12,s*12,9,8,11);
 facet(b,dark,8,239,0,23,31,23);facet(b,red,27,231,0,9,19,16);
 for(const s of [-1,1]){
  spike(b,dark,[0,253,s*18],[-14,288,s*39],11);spike(b,plate,[-14,288,s*39],[19,306,s*38],7);
  P(box(4,4,12),glow,29,245,s*10,b).rotation.x=s*.25;
  // Folded blade-like back structures keep the idle silhouette compact.
  spike(b,plate,[-30,184,s*30],[-75,250,s*74],12);
  spike(b,dark,[-75,250,s*74],[-56,162,s*94],9);
 }
 u.wings=[];
 for(const side of [-1,1]){
  const wing=new THREE.Group();wing.position.set(-29,184,side*28);b.add(wing);u.wings.push(wing);
  const membrane=silhouette(wing,[[0,0],[-25,side*37],[-90,side*156],[-74,side*58],[-104,side*100],[-76,side*12]],3,red);
  membrane.rotation.z=-.8;
  spike(wing,plate,[0,0,0],[-64,65,side*125],7);
  spike(wing,dark,[-64,65,side*125],[-85,-18,side*145],5);
 }
 const w=weapon(u,dark,plate,120);
 silhouette(w,[[30,-12],[61,-42],[93,-24],[232,-35],[306,0],[232,35],[93,24],[61,42],[30,12]],15,dark);
 silhouette(w,[[91,-24],[232,-35],[306,0],[232,-20],[112,-14]],17,edge);
 silhouette(w,[[91,24],[232,35],[306,0],[232,20],[112,14]],17,edge);
 silhouette(w,[[62,0],[108,-10],[240,-9],[277,0],[240,9],[108,10]],18,red);
 facet(w,glow,94,12,0,19,8,11);spike(w,red,[57,0,-19],[29,0,-58],11);spike(w,red,[57,0,19],[29,0,58],11);
 return g;
}
function modelIron(team) {
 const iron=hm(0x3b4850),edge=hm(0x7e9297),dark=hm(0x18292b),green=hm(0x54ebbd,0x147d61);
 const g=heroBase(team,{armLength:112,width:73,waist:49,chest:74,spread:33,legRadius:26,torso:iron,legs:iron,boots:dark,dark,trim:edge,shoulder:87,armRadius:24,gloves:iron});const u=g.userData,b=u.body;u.sc=1.08;
 shoulders(b,iron,edge,90,46,true);
 for(const s of [-1,1])for(let i=0;i<3;i++){
  const m=P(box(10,8,46-i*8),edge,51,183-i*17,s*24,b);m.rotation.x=s*.4;
  P(box(5,4,34-i*6),green,55,176-i*17,s*22,b).rotation.x=s*.4;
 }
 for(const s of [-1,1]){const t=facet(b,iron,0,75,s*46,29,43,18);t.rotation.x=s*.18;}
 facet(b,dark,8,235,0,26,32,25);facet(b,iron,23,251,0,16,21,26);
 P(box(6,26,7),edge,36,235,0,b);
 for(const s of [-1,1]){
  P(box(6,5,13),green,33,241,s*12,b).rotation.x=s*.2;
  spike(b,iron,[0,252,s*23],[-16,282,s*43],12);spike(b,edge,[-16,282,s*43],[4,309,s*35],7);
  spike(b,iron,[19,229,s*18],[25,208,s*9],8);
 }
 clothTail(u,dark,98,133);
 const w=weapon(u,dark,edge,290);
 facet(w,green,252,0,0,35,34,34);
 for(let i=0;i<6;i++){
  const a=i*Math.PI/3,y=Math.cos(a),z=Math.sin(a);
  const f=P(box(86,12,40),iron,252,y*28,z*28,w);f.rotation.x=a;
  spike(w,edge,[266,y*34,z*34],[281,y*62,z*62],13);
 }
 spike(w,edge,[286,0,0],[333,0,0],18);return g;
}
function modelWM(team) {
 const purple=hm(0x51446f),light=hm(0x78618d),dark=hm(0x282839),gold=hm(0xbda06a),wrap=hm(0xaaa592),glow=hm(0xffcf65,0x8e5a17);
 const g=heroBase(team,{width:65,waist:42,chest:57,torso:purple,legs:dark,boots:dark,dark,trim:gold,arms:purple,gloves:wrap,shoulder:68,armLength:112});const u=g.userData,b=u.body;
 P(cyl(42,65,61,8),purple,0,76,0,b);P(box(8,56,26),light,45,76,0,b);
 shoulders(b,dark,gold,72,29);clothTail(u,purple,79,98);
 facet(b,purple,0,239,0,35,39,35);facet(b,light,-10,259,0,27,24,29);
 facet(b,dark,27,235,0,12,27,25);
 for(const [y,z] of [[251,0],[243,-13],[243,13],[230,-16],[230,16],[220,-9],[220,9]]){
  facet(b,gold,36,y,z,4,5,5);facet(b,glow,39,y,z,3,3,3);
 }
 for(const A of [u.aL,u.aR])for(let i=0;i<3;i++)band(A.f,wrap,0,-15-i*9,0,18-i,4);
 const w=weapon(u,dark,gold,340);
 // Recognizable lamppost: cage, warm core, flared hood, no spear blade.
 facet(w,glow,293,0,0,30,22,22);
 for(const x of [262,322]){const m=P(cyl(33,29,12,6),gold,x,0,0,w);m.rotation.z=Math.PI/2;}
 for(let i=0;i<6;i++){const a=i*Math.PI/3;P(box(57,5,5),dark,292,Math.cos(a)*26,Math.sin(a)*26,w);}
 P(cone(37,30,6),dark,343,0,0,w).rotation.z=-Math.PI/2;
 facet(w,gold,364,0,0,8,8,8);return g;
}
function modelDuel(team) {
 const coat=hm(0xe1dcd5),dark=hm(0x292a3b),blue=hm(0x4a5369),gold=hm(0xb8a28a),skin=hm(0xe1b9a5),hair=hm(0x292738),red=hm(0xa23857),steel=hm(0xdfe9ed);
 const g=heroBase(team,{width:54,waist:27,chest:39,spread:19,legRadius:14,hip:96,torso:coat,legs:dark,boots:dark,dark,trim:gold,shoulder:45,armRadius:11,arms:coat,gloves:dark});const u=g.userData,b=u.body;
 for(const s of [-1,1]){P(box(8,66,15),blue,29,165,s*18,b).rotation.x=s*.25;facet(b,coat,0,197,s*48,22,12,21);}
 P(box(7,12,49),red,29,113,0,b);clothTail(u,blue,56,75,132);
 humanHead(b,skin,hair,{short:true});
 // Asymmetric dark bob and magenta fringe, rather than a blond ponytail.
 facet(b,hair,-10,236,-19,17,29,10);facet(b,hair,13,249,-20,20,18,8);
 const fringe=facet(b,red,22,255,-12,14,17,7);fringe.rotation.z=-.5;
 const w=weapon(u,dark,gold,80);
 const guard=P(torus(18,3,5),gold,10,0,0,w);guard.rotation.y=Math.PI/2;
 P(cyl(19,12,7,8),gold,19,0,0,w).rotation.z=Math.PI/2;
 silhouette(w,[[24,-5],[248,-3],[290,0],[248,3],[24,5]],5,steel);
 P(box(218,2,2),blue,135,3,0,w);return g;
}
function modelTryn(team) {
 const skin=hm(0xc79775),shade=hm(0xa67459),dark=hm(0x3c3030),leather=hm(0x5a3e35),fur=hm(0xaaa99d),steel=hm(0xa5b1b9),gold=hm(0xb99b61),hair=hm(0x332a29);
 const g=heroBase(team,{width:66,waist:39,chest:63,spread:29,legRadius:22,torso:skin,legs:leather,boots:dark,dark,trim:gold,arms:skin,gloves:leather,shoulder:73,armRadius:21});const u=g.userData,b=u.body;
 for(const s of [-1,1])facet(b,skin,39,181,s*24,19,23,27);
 for(let i=0;i<3;i++)for(const s of [-1,1])facet(b,shade,32,150-i*13,s*12,9,8,11);
 facet(b,steel,0,204,-78,40,23,43);facet(b,fur,-5,210,-75,43,16,45);
 for(let i=0;i<5;i++)spike(b,fur,[-15+i*8,202,-100],[-20+i*9,182,-113],8);
 P(cyl(42,56,35,7),leather,0,86,0,b);
 humanHead(b,skin,hair,{beard:true});
 facet(b,steel,-1,259,0,27,18,27);P(box(9,27,9),gold,25,260,0,b);
 for(const s of [-1,1]){spike(b,gold,[-1,262,s*22],[-14,276,s*49],11);spike(b,steel,[-14,276,s*49],[5,291,s*57],7);}
 const w=weapon(u,leather,gold,100);
 silhouette(w,[[26,-15],[85,-22],[232,-28],[306,-8],[277,32],[95,22],[26,15]],12,steel);
 silhouette(w,[[26,15],[95,22],[277,32],[306,-8],[288,17],[98,11],[26,7]],14,hm(0xe4e4d8));
 P(box(205,14,7),dark,154,0,-20,w);
 silhouette(w,[[25,-13],[42,-42],[63,-45],[51,-13],[51,13],[63,45],[42,42],[25,13]],16,gold);
 return g;
}

function modelGaren(team){
 const steel=hm(0xb5c4d1),edge=hm(0xe4e9e9),blue=hm(0x233b73),dark=hm(0x27323d),gold=hm(0xc7a356),skin=hm(0xd9ad89),hair=hm(0x443427);
 const g=heroBase(team,{width:68,waist:43,chest:64,spread:26,legRadius:22,torso:steel,legs:dark,boots:steel,dark,trim:gold,arms:steel,gloves:dark,shoulder:76,armRadius:21,armLength:112});
 const u=g.userData,b=u.body;shoulders(b,steel,gold,78,36);clothTail(u,blue,83,112,145);
 for(const z of [-1,1]){facet(b,blue,17,211,z*70,28,19,34);P(box(7,42,8),gold,42,170,z*26,b);}
 facet(b,edge,42,176,0,9,38,29);facet(b,gold,52,185,0,7,14,17);
 P(cyl(44,53,36,8),blue,0,88,0,b);humanHead(b,skin,hair,{short:true});
 const w=weapon(u,dark,gold,90);
 silhouette(w,[[26,-19],[225,-17],[283,0],[225,17],[26,19]],13,steel);
 silhouette(w,[[30,0],[264,0],[225,8],[30,9]],15,edge);
 P(box(13,91,19),gold,23,0,0,w);facet(w,blue,27,0,0,12,17,16);
 return g;
}

function modelSett(team){
 const skin=hm(0xc9977c),shade=hm(0x986650),red=hm(0x612b3f),fur=hm(0xd9cfb7),gold=hm(0xc6a16a),dark=hm(0x242634),hair=hm(0x934a67);
 const g=heroBase(team,{width:68,waist:38,chest:60,spread:28,legRadius:21,torso:skin,legs:dark,boots:dark,dark,trim:gold,arms:skin,gloves:gold,shoulder:72,armRadius:24});
 const u=g.userData,b=u.body;clothTail(u,red,83,85,174);
 for(const sign of [-1,1]){facet(b,red,-3,196,sign*60,30,24,24);facet(b,fur,9,208,sign*48,29,19,30);for(let i=0;i<3;i++)facet(b,shade,39,160-i*13,sign*12,8,8,10);}
 humanHead(b,skin,hair,{short:true});
 for(const sign of [-1,1]){spike(b,hair,[-5,260,sign*18],[-4,284,sign*32],11);spike(b,hair,[12,258,sign*12],[30,271,sign*21],9);}
 for(const A of [u.aL,u.aR]){facet(A.f,gold,0,-A.h-5,0,24,19,23);for(let i=0;i<3;i++)facet(A.f,fur,12,-A.h-9,i*9-9,7,6,5);}
 return g;
}

function modelMinion(e){const g=new THREE.Group(),u=g.userData,body=new THREE.Group();g.add(body);u.body=body;
 const tc=M(TEAM_HEX[e.team]),dk=M(e.team?0x5c1f1f:0x1c3a5e),metal=M(0xb9c2cc),glowT=M(0xffffff,{emissive:TEAM_HEX[e.team]});
 baseDisc(g,e.r,e.team,false);
 if(e.kind==='cannon'){P(box(120,54,72),dk,0,52,0,body);P(box(70,30,60),tc,-10,92,0,body);const b=P(cyl(15,19,92,10),metal,58,92,0,body);b.rotation.z=-Math.PI/2+.2;const b2=P(cyl(20,20,10,10),dk,96,100,0,body);b2.rotation.z=-Math.PI/2+.2;P(box(4,50,4),metal,-50,110,0,body);P(box(4,22,30),glowT,-50,124,16,body);
  for(const x of [-38,38])for(const z of [-42,42]){const w=P(cyl(24,24,12,12),metal,x,24,z,body);w.rotation.x=Math.PI/2}}
 else if(e.kind==='melee'){
  for(const s of [-1,1]){P(cyl(9,8,30,8),dk,0,15,s*13,body);P(box(22,7,13),metal,5,4,s*13,body)}
  P(cyl(27,22,46,10),tc,0,52,0,body);P(cyl(29,29,8,10),metal,0,34,0,body);for(const s of [-1,1])P(sph(13),metal,0,74,s*26,body);
  P(sph(19),dk,2,94,0,body);P(sph(21),metal,0,100,0,body).scale.set(1,.7,1);P(cone(7,22,6),tc,0,122,0,body);P(box(5,5,24),glowT,19,95,0,body);
  const sh=P(cyl(26,26,6,10),metal,32,56,-16,body);sh.rotation.z=Math.PI/2;const bs=P(cyl(10,10,9,8),tc,34,56,-16,body);bs.rotation.z=Math.PI/2;
  u.arm=limb(body,0,76,30,7,30,dk);P(box(5,48,9),metal,0,-54,0,u.arm);P(box(6,5,22),tc,0,-30,0,u.arm)}
 else{P(cyl(15,32,66,10),tc,0,36,0,body);P(cyl(34,34,6,10),dk,0,4,0,body);P(cyl(17,17,7,10),metal,0,62,0,body);P(box(5,40,10),dk,22,34,0,body);
  P(sph(17),dk,2,86,0,body);P(cone(24,46,8),tc,-4,102,0,body).rotation.z=.25;P(box(4,4,16),glowT,18,86,0,body);
  P(cyl(3.5,3.5,124,6),metal,24,62,28,body);const rg=P(torus(13,3,6.3),metal,24,130,28,body);rg.rotation.y=Math.PI/2;P(sph(9),glowT,24,130,28,body)}
 return g}
function modelTower(e){const g=new THREE.Group(),u=g.userData,st=M(0x6b7684),dk=M(0x414b57),tc=M(TEAM_HEX[e.team],{emissive:TEAM_HEX[e.team],emissiveIntensity:.7});
 baseDisc(g,150,e.team,false);
 P(cyl(120,140,60,10),dk,0,30,0,g);P(cyl(70,100,250,10),st,0,185,0,g);P(cyl(96,74,36,10),dk,0,328,0,g);
 for(let i=0;i<4;i++){const a=i*Math.PI/2+.4;P(box(26,70,26),st,Math.cos(a)*78,372,Math.sin(a)*78,g);const a2=a+Math.PI/4,bn=P(box(5,110,44),M(TEAM_HEX[e.team]),Math.cos(a2)*90,210,Math.sin(a2)*90,g);bn.rotation.y=-a2;const w=P(box(8,36,14),M(0x1a2028),Math.cos(a)*84,230,Math.sin(a)*84,g);w.rotation.y=-a}
 for(const y of [66,306]){const r=P(torus(y<100?118:80,8,6.3),M(0x8a733f),0,y,0,g);r.rotation.x=Math.PI/2}
 u.cry=P(geo('oct',()=>new THREE.OctahedronGeometry(52)),tc,0,440,0,g);u.cry.scale.y=1.5;
 u.range=P(geo('uring2',()=>flat(new THREE.RingGeometry(.985,1,96))),basic(0xff5d5d,.55),0,6,0,g);u.range.scale.set(e.range,1,e.range);u.range.visible=false;
 return g}
const WSC={garen:.60,rage:.85,bleed:.6,blade:.78,iron:.7,wm:.62,duel:.7,tryn:.7};   // 武器缩放：长度控制在身高的 1~1.4 倍
const RIG={sett:[110,218],garen:[110,218],tryn:[112,214],rage:[110,212],bleed:[110,218],blade:[110,210],iron:[110,208],wm:[110,212],duel:[112,218]};
const _hv=new THREE.Vector3();
function handPos(u){const A=u.aR;A.s.updateMatrix();A.a.updateMatrix();A.f.updateMatrix();_hv.set(0,-A.h-A.handOffset,0).applyMatrix4(A.f.matrix).applyMatrix4(A.a.matrix).applyMatrix4(A.s.matrix);return _hv}
function rigModel(m,kind){const u=m.userData,b=u.body,R=RIG[kind];if(!R)return;const W=R[0],N=R[1];
 const up=new THREE.Group();up.position.set(0,W,0);
 for(const ch of b.children.slice())if(ch!==u.legL&&ch!==u.legR&&ch.position.y>=W){b.remove(ch);ch.position.y-=W;up.add(ch)}
 b.add(up);u.up=up;u.W=W;
 const hd=new THREE.Group();hd.position.set(6,N-W,0);
 for(const ch of up.children.slice())if(ch.isMesh&&ch.position.y>=N-W&&Math.abs(ch.position.z)<40){up.remove(ch);ch.position.x-=6;ch.position.y-=N-W;hd.add(ch)}
 up.add(hd);u.head=hd;
 if(u.wp&&WSC[kind])u.wp.scale.setScalar(WSC[kind]);
 if(u.wp){u.aR.a.rotation.z=.7;u.aR.s.rotation.y=-.25;u.wpOff=new THREE.Vector3(0,0,0);u.aR.a.rotation.z=0;u.aR.s.rotation.y=0}}
function makeModel(e){const m=e.type==='hero'?({rage:modelRage,bleed:modelBleed,blade:modelBlade,iron:modelIron,wm:modelWM,duel:modelDuel,tryn:modelTryn,garen:modelGaren,sett:modelSett})[e.kind](e.team):e.type==='tower'?modelTower(e):modelMinion(e);if(e.type==='hero')rigModel(m,e.kind);m.traverse(o=>{if(o.isMesh&&o.material.type!=='MeshBasicMaterial')o.castShadow=true});dyn.add(m);return m}

function inRiver(x,y){const u=(x-2010+y-1960)*.7071,v=(-(x-2010)+(y-1960))*.7071;return u>150&&Math.abs(v)<380}
// 程序生成的纹理：一张画布画一次，之后重复平铺
function canvasTex(n,draw,rep){const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d');draw(g,n);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;if(rep)t.repeat.set(rep,rep);t.anisotropy=4;return t}
function speckle(g,n,cols,cnt,r0,r1,a){for(let i=0;i<cnt;i++){g.globalAlpha=a*(.4+.6*Math.random());g.fillStyle=cols[i%cols.length];const r=r0+Math.random()*(r1-r0),x=Math.random()*n,y=Math.random()*n;
 g.beginPath();g.ellipse(x,y,r,r*(.5+Math.random()*.6),Math.random()*3,0,6.3);g.fill();
 if(x<r1){g.beginPath();g.ellipse(x+n,y,r,r*.7,0,0,6.3);g.fill()}if(y<r1){g.beginPath();g.ellipse(x,y+n,r,r*.7,0,0,6.3);g.fill()}}g.globalAlpha=1}
function buildEnv(){
 const env=new THREE.Group();scene.add(env);const D=new THREE.Object3D(),C=new THREE.Color();
 // 草地：深浅斑块 + 细草纹
 const grassT=canvasTex(512,(g,n)=>{g.fillStyle='#2f6236';g.fillRect(0,0,n,n);speckle(g,n,['#3b7440','#27542e','#46803f','#2c5a2f'],380,10,46,.55);
  g.lineWidth=1.4;for(let i=0;i<2600;i++){const x=Math.random()*n,y=Math.random()*n;g.strokeStyle=Math.random()<.5?'rgba(120,170,90,.35)':'rgba(20,50,25,.35)';g.beginPath();g.moveTo(x,y);g.lineTo(x+rnd(-3,3),y-rnd(5,11));g.stroke()}},34);
 P(flat(new THREE.PlaneGeometry(30000,30000)),new THREE.MeshLambertMaterial({map:grassT}),4700,-3,4800,env).renderOrder=-2000;
 // 土路：碎石、车辙、深浅变化
 const dirtImg=(base,cols)=>canvasTex(512,(g,n)=>{g.fillStyle=base;g.fillRect(0,0,n,n);speckle(g,n,cols,260,14,60,.35);speckle(g,n,['#5a4c36','#9a8a66','#4d4030'],900,1.5,4.5,.7);
  g.strokeStyle='rgba(60,48,32,.18)';g.lineWidth=10;for(const y of [n*.3,n*.7]){g.beginPath();g.moveTo(0,y);for(let x=0;x<=n;x+=32)g.lineTo(x,y+Math.sin(x*.05)*6);g.stroke()}});
 const dirtT=dirtImg('#77664a',['#86745a','#6a5a40','#8f7d5c']),edgeT=dirtImg('#5d5a3c',['#4f6a3a','#6a6444','#3f5a32']);
 const tm=(t,w,h)=>{const c=t.clone();c.needsUpdate=true;c.repeat.set(w/520,h/520);return new THREE.MeshLambertMaterial({map:c})};
 for(const g of SEG){const cx=g.ax+g.dx*g.len/2,cy=g.ay+g.dy*g.len/2,a=-Math.atan2(g.dy,g.dx);
  P(flat(new THREE.PlaneGeometry(g.len,HW*2+230)),tm(edgeT,g.len,HW*2+230),cx,-1,cy,env).rotation.y=a;      // 路边过渡带
  P(flat(new THREE.PlaneGeometry(g.len,HW*2+90)),tm(dirtT,g.len,HW*2+90),cx,1,cy,env).rotation.y=a;
  P(flat(new THREE.CircleGeometry(HW+115,32)),tm(edgeT,HW*2,HW*2),g.ax,-.5,g.ay,env);P(flat(new THREE.CircleGeometry(HW+45,32)),tm(dirtT,HW*2,HW*2),g.ax,1.5,g.ay,env)}
 P(flat(new THREE.CircleGeometry(POCKET[0].r+90,32)),tm(edgeT,800,800),POCKET[0].x,.3,POCKET[0].y,env);P(flat(new THREE.CircleGeometry(POCKET[0].r+20,32)),tm(dirtT,700,700),POCKET[0].x,1.8,POCKET[0].y,env);
 // 河道：流动的水纹 + 岸边浪花
 const wavT=canvasTex(256,(g,n)=>{g.fillStyle='#2b7fae';g.fillRect(0,0,n,n);speckle(g,n,['#3a92c0','#226d99','#4aa6cf'],120,8,30,.5);
  g.strokeStyle='rgba(220,245,255,.28)';g.lineWidth=2;for(let i=0;i<40;i++){const x=Math.random()*n,y=Math.random()*n,l=rnd(14,40);g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+l/2,y-4,x+l,y);g.stroke()}},1);
 const wavT2=wavT.clone();wavT2.needsUpdate=true;
 const water=new THREE.MeshLambertMaterial({map:wavT,transparent:true,opacity:.88,emissive:0x0c2f4a}),water2=new THREE.MeshLambertMaterial({map:wavT2,transparent:true,opacity:.88,emissive:0x0c2f4a});
 const bank=new THREE.MeshLambertMaterial({map:dirtImg('#8f8862',['#9f9874','#7d7656','#a8a07a'])}),foam=basic(0xe8f6ff,.35);
 P(flat(new THREE.CircleGeometry(POCKET[1].r+80,32)),bank,POCKET[1].x,.6,POCKET[1].y,env);
 const pond=P(flat(new THREE.CircleGeometry(POCKET[1].r-30,40)),water,POCKET[1].x,1.6,POCKET[1].y,env);wavT.repeat.set(2.5,2.5);
 const fr=P(flat(new THREE.RingGeometry(POCKET[1].r-34,POCKET[1].r-12,48)),foam,POCKET[1].x,1.8,POCKET[1].y,env);
 const RX=POCKET[1].x+2600*.7071+120,RY=POCKET[1].y+2600*.7071+120;
 P(flat(new THREE.PlaneGeometry(5200,840)),bank,RX,.3,RY,env).rotation.y=-Math.PI/4;
 P(flat(new THREE.PlaneGeometry(5200,620)),water2,RX,1.4,RY,env).rotation.y=-Math.PI/4;wavT2.repeat.set(16,2);
 for(const sd of [-1,1]){const f=P(flat(new THREE.PlaneGeometry(5200,26)),foam,RX+sd*300*.7071,1.6,RY-sd*300*.7071,env);f.rotation.y=-Math.PI/4}
 // 路面石板
 // 少量、低对比、顺着路的方向铺，免得和小兵、技能特效抢视线
 const slab=new THREE.InstancedMesh(flat(new THREE.PlaneGeometry(1,1)),M(0xffffff),160);
 for(let i=0;i<160;i++){const s0=rnd(0,TOTAL),p=ptAt(s0,rnd(-HW+110,HW-110)),q=ptAt(Math.min(TOTAL,s0+20),0),o=ptAt(Math.max(0,s0-20),0);
  D.position.set(p.x,2.5,p.y);D.rotation.set(0,-Math.atan2(q.y-o.y,q.x-o.x)+rnd(-.25,.25),0);D.scale.set(rnd(70,150),1,rnd(45,90));D.updateMatrix();slab.setMatrixAt(i,D.matrix);
  slab.setColorAt(i,C.setHSL(.09,rnd(.14,.2),rnd(.35,.39)))}env.add(slab);
 // 岩墙：每块颜色略有不同，部分带青苔
 const rocks=[],trees=[];
 for(let x=-900;x<10100;x+=150)for(let y=-800;y<10400;y+=150){const jx=x+rnd(-45,45),jy=y+rnd(-45,45);if(inRiver(jx,jy))continue;const d=wdist(jx,jy);
  if(d>180&&d<350)rocks.push([jx,jy,1]);else if(d>=350&&d<520&&Math.random()<.45)rocks.push([jx,jy,1.45])}
 const rk=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(120,0),new THREE.MeshLambertMaterial({color:0xffffff,flatShading:true}),rocks.length);
 rocks.forEach((r,i)=>{D.position.set(r[0],rnd(20,70),r[1]);D.rotation.set(rnd(0,3),rnd(0,3),rnd(0,3));const height=rnd(.8,1.5),clearance=wdist(r[0],r[1])-75;
  const sc=Math.min(r[2]*rnd(.8,1.35),clearance/(120*Math.max(1,height)));D.scale.set(sc,sc*height,sc);D.updateMatrix();rk.setMatrixAt(i,D.matrix);
  if(Math.random()<.25)rk.setColorAt(i,C.setHSL(rnd(.22,.3),rnd(.15,.3),rnd(.3,.38)));else rk.setColorAt(i,C.setHSL(rnd(.55,.62),rnd(.05,.12),rnd(.3,.44)))});
 env.add(rk);
 // 树：三层树冠，颜色各不相同，少量秋叶
 for(let i=0;i<2600&&trees.length<520;i++){const x=rnd(-250,10200),y=rnd(-100,10400),d=wdist(x,y);if(d>540&&d<2300&&!inRiver(x,y))trees.push([x,y])}
 const n=trees.length,lm=()=>new THREE.MeshLambertMaterial({color:0xffffff,flatShading:true});
 const trunk=new THREE.InstancedMesh(new THREE.CylinderGeometry(20,30,180,6),M(0x4a3723),n),L1=new THREE.InstancedMesh(new THREE.ConeGeometry(135,300,7),lm(),n),
  L2=new THREE.InstancedMesh(new THREE.ConeGeometry(105,250,7),lm(),n),L3=new THREE.InstancedMesh(new THREE.ConeGeometry(70,190,7),lm(),n);
 trees.forEach((t,i)=>{const sc=rnd(.6,1.2),aut=Math.random()<.08,h=aut?rnd(.07,.12):rnd(.28,.4),sat=aut?rnd(.55,.7):rnd(.35,.55),l0=rnd(.2,.28);
  D.rotation.set(0,rnd(0,3),0);D.scale.set(sc,sc,sc);D.position.set(t[0],90*sc,t[1]);D.updateMatrix();trunk.setMatrixAt(i,D.matrix);
  for(const [Lm,y,dl] of [[L1,290,0],[L2,430,.05],[L3,550,.1]]){D.position.y=y*sc;D.rotation.y+=.6;D.updateMatrix();Lm.setMatrixAt(i,D.matrix);Lm.setColorAt(i,C.setHSL(h,sat,l0+dl))}});
 env.add(trunk,L1,L2,L3);
 // 草丛（可藏身）：颜色有深浅
 V.bushMat=[];
 BUSH.forEach(bs=>{const mat=new THREE.MeshLambertMaterial({color:0xffffff,transparent:true,opacity:1});V.bushMat.push(mat);
  const cnt=190,im=new THREE.InstancedMesh(new THREE.ConeGeometry(26,150,4),mat,cnt);
  for(let i=0;i<cnt;i++){const p=ptAt(bs+rnd(-280,280),rnd(175,HW+30));D.position.set(p.x,70,p.y);D.rotation.set(rnd(-.2,.2),rnd(0,3),rnd(-.2,.2));const sc=rnd(.8,1.4);D.scale.set(sc,sc,sc);D.updateMatrix();im.setMatrixAt(i,D.matrix);
   im.setColorAt(i,C.setHSL(rnd(.27,.33),rnd(.45,.6),rnd(.3,.42)))}
  env.add(im);for(let k=-2;k<=2;k++){const p=ptAt(bs+k*125,HW-110);P(flat(new THREE.CircleGeometry(150,16)),M(0x2f6b38),p.x,2.5,p.y,env)}});
 // 点缀：路边草簇、野花、碎石（批量绘制，不投阴影）
 const tufts=[],flowers=[],peb=[];
 for(let i=0;i<5000&&tufts.length<1400;i++){const x=rnd(-200,10000),y=rnd(-200,10200),d=wdist(x,y);if(inRiver(x,y))continue;
  const L=locate(x,y);if(L.d>HW+40&&L.d<HW+170&&Math.random()<.9)tufts.push([x,y]);else if(d>520&&d<1600&&Math.random()<.15)tufts.push([x,y]);
  if(d>500&&d<1400&&Math.random()<.05&&flowers.length<320)flowers.push([x,y]);if(L.d>HW-60&&L.d<HW+60&&Math.random()<.3&&peb.length<260)peb.push([x,y])}
 const tm2=new THREE.InstancedMesh(new THREE.ConeGeometry(14,70,3),new THREE.MeshLambertMaterial({color:0xffffff}),tufts.length);
 tufts.forEach((t,i)=>{D.position.set(t[0],30,t[1]);D.rotation.set(rnd(-.3,.3),rnd(0,3),rnd(-.3,.3));const sc=rnd(.6,1.3);D.scale.set(sc,sc,sc);D.updateMatrix();tm2.setMatrixAt(i,D.matrix);tm2.setColorAt(i,C.setHSL(rnd(.24,.32),rnd(.4,.6),rnd(.28,.42)))});
 const fm=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(9,0),new THREE.MeshLambertMaterial({color:0xffffff,emissive:0x222222}),flowers.length);
 const fcol=[0xf2d14e,0xf2f0e6,0xd96a9a,0x9a7ae0,0xff8a5a];
 flowers.forEach((t,i)=>{D.position.set(t[0],10,t[1]);D.rotation.set(0,0,0);D.scale.set(1,.7,1);D.updateMatrix();fm.setMatrixAt(i,D.matrix);fm.setColorAt(i,C.setHex(fcol[i%fcol.length]))});
 const pm=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(16,0),new THREE.MeshLambertMaterial({color:0xffffff,flatShading:true}),peb.length);
 peb.forEach((t,i)=>{D.position.set(t[0],4,t[1]);D.rotation.set(rnd(0,3),rnd(0,3),rnd(0,3));const sc=rnd(.6,1.6);D.scale.set(sc,sc*.6,sc);D.updateMatrix();pm.setMatrixAt(i,D.matrix);pm.setColorAt(i,C.setHSL(.08,.08,rnd(.35,.55)))});
 env.add(tm2,fm,pm);
 // 萤火虫：野区里缓慢飘动的光点
 const FN=160,fg=new THREE.BufferGeometry(),fpos=new Float32Array(FN*3),fbase=[];
 for(let i=0;i<FN;i++){let x,y,k=0;do{x=rnd(-200,10000);y=rnd(-200,10200);k++}while(k<30&&!(wdist(x,y)>300&&wdist(x,y)<1800));fbase.push([x,rnd(60,260),y,rnd(0,6.3),rnd(.4,1)])}
 fg.setAttribute('position',new THREE.BufferAttribute(fpos,3));
 const ff=new THREE.Points(fg,new THREE.PointsMaterial({color:0xfff2a0,size:14,transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));env.add(ff);
 // 泉水
 for(const t of [0,1]){const f=FOUNT[t];P(cyl(520,560,16,32),M(0x56616d),f.x,4,f.y,env);
  P(flat(new THREE.RingGeometry(380,440,48)),basic(TEAM_HEX[t],.8),f.x,14,f.y,env);P(flat(new THREE.CircleGeometry(380,48)),basic(TEAM_HEX[t],.16),f.x,13,f.y,env);
  const b=ptAt(FS[t],t?-300:300);P(cyl(60,90,120,8),M(0x6b7684),b.x,60,b.y,env);
  const c=P(new THREE.OctahedronGeometry(70),M(TEAM_HEX[t],{emissive:TEAM_HEX[t],emissiveIntensity:.6}),b.x,230,b.y,env);c.scale.y=1.6}
 // 地面贴片：不写深度，按高度顺序绘制，叠在一起也不会闪烁（Z-fighting）
 env.traverse(o=>{if(!o.isMesh||o.position.y>20)return;const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();const b=g.boundingBox;
  if(b.max.y-b.min.y>.01||b.max.x-b.min.x>20000)return;const ms=Array.isArray(o.material)?o.material:[o.material];
  for(const m of ms){m.depthWrite=false;m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-4}o.renderOrder=-1000+Math.round((o===slab?2.5:o.position.y)*10)});
 env.traverse(o=>{if(o.isMesh&&o.material.type!=='MeshBasicMaterial'){o.receiveShadow=true;if(o.isInstancedMesh&&o!==slab&&o!==tm2&&o!==fm&&o!==pm)o.castShadow=true}});
 // 每帧：水纹流动、浪花呼吸、萤火虫飘动
 let T=0;V.envAnim=dt=>{T+=dt||0;wavT.offset.set(T*.03,T*.012);wavT2.offset.set(-T*.05,0);fr.material.opacity=foam.opacity=.25+.12*Math.sin(T*1.6);
  ff.visible=V.q!=='low';if(!ff.visible)return;for(let i=0;i<FN;i++){const b=fbase[i];fpos[i*3]=b[0]+Math.sin(T*.5*b[4]+b[3])*60;fpos[i*3+1]=b[1]+Math.sin(T*1.3*b[4]+b[3]*2)*30;fpos[i*3+2]=b[2]+Math.cos(T*.4*b[4]+b[3])*60}
  fg.attributes.position.needsUpdate=true;ff.material.opacity=.55+.3*Math.sin(T*2.2)}}
function initRender(){
 renderer=new THREE.WebGLRenderer({canvas:$('gl'),antialias:true});
 scene=new THREE.Scene();scene.background=new THREE.Color(0x1a2f2a);scene.fog=new THREE.Fog(0x1f3a33,5600,11500);
 camera=new THREE.PerspectiveCamera(40,16/9,50,14000);
 scene.add(new THREE.HemisphereLight(0xd8ecff,0x55613a,.95));
 const rim=new THREE.DirectionalLight(0x9cc8ff,.28);rim.position.set(-3000,2200,-2600);scene.add(rim);   // 冷色补光，勾出轮廓
 const sun=V.sun=new THREE.DirectionalLight(0xffe4b8,1.0);scene.add(sun,sun.target);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
 const sc=sun.shadow.camera;sc.left=-2700;sc.right=2700;sc.top=2300;sc.bottom=-2300;sc.near=200;sc.far=6500;sc.updateProjectionMatrix();sun.shadow.bias=-.0006;sun.shadow.normalBias=3;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 buildEnv();dyn=new THREE.Group();scene.add(dyn);
 V.click=P(geo('uring',()=>flat(new THREE.RingGeometry(.84,1,40))),basic(0x7dff9a,0),0,7,0,scene);
 V.hoverRing=P(GEO.uring,basic(0xff4d4d,.95),0,8,0,scene);V.hoverRing.visible=false;
 V.aaRing=P(geo('uring2',()=>flat(new THREE.RingGeometry(.985,1,96))),basic(0xffffff,.35),0,6,0,scene);V.aaRing.visible=false;
 ov=$('ov');octx=ov.getContext('2d');resize();
}
function resize(){const W=window.innerWidth||1280,H=window.innerHeight||720,sc=Math.min(W/1280,H/720);   // 固定 16:9，等比缩放，四周留黑边
 V.w=1280;V.h=720;V.scale=sc;$('stage').style.transform='translate('+Math.round((W-1280*sc)/2)+'px,'+Math.round((H-720*sc)/2)+'px) scale('+sc+')';
 const pr=Math.min(2.5,(window.devicePixelRatio||1)*sc);V.dpr=V.q==='low'?Math.min(pr,sc):pr;
 renderer.setPixelRatio(V.dpr);renderer.setSize(1280,720,false);camera.aspect=16/9;camera.updateProjectionMatrix();
 ov.width=Math.round(1280*V.dpr);ov.height=Math.round(720*V.dpr)}
function resetRender(){while(dyn.children.length){const child=dyn.children[0];releaseChampion(child);dyn.remove(child)}for(const f of V.fx)scene.remove(f.m);V.fx=[];for(const t of V.tele)scene.remove(t.m);V.tele=[];V.cam.x=FOUNT[0].x;V.cam.z=FOUNT[0].y;V.cam.lock=true}
const _v=new THREE.Vector3(),_ray=new THREE.Raycaster(),_plane=new THREE.Plane(new THREE.Vector3(0,1,0),0),_v2=new THREE.Vector2();
function proj(x,h,y){_v.set(x,h,y).project(camera);return {x:(_v.x+1)/2*V.w,y:(1-_v.y)/2*V.h,ok:_v.z<1}}
function updMouseWorld(){_v2.set(V.mouse.nx,V.mouse.ny);_ray.setFromCamera(_v2,camera);if(_ray.ray.intersectPlane(_plane,_v)){V.mouse.wx=_v.x;V.mouse.wy=_v.z}}

function spawnFx(o){let m,upd;const c=o.c||0xffffff;
 if(o.k==='ring'){m=new THREE.Mesh(GEO.uring,basic(c,.9));upd=p=>{const s=o.r*(.25+.75*p);m.scale.set(s,1,s);m.material.opacity=.9*(1-p)}}
 else if(o.k==='click'){m=new THREE.Mesh(GEO.uring,basic(c,.9));upd=p=>{const s=70*(1-p)+18;m.scale.set(s,1,s);m.material.opacity=1-p}}
 else if(o.k==='spin'){m=new THREE.Mesh(geo('sect'+(o.inner||.3),()=>flat(new THREE.RingGeometry(o.inner||.3,1,32,1,0,4.4))),basic(c,.75));m.scale.set(o.r,1,o.r);upd=p=>{m.rotation.y=-p*7;m.material.opacity=.75*(1-p*p)}}
 else if(o.k==='slash'){m=new THREE.Mesh(geo('arc',()=>flat(new THREE.RingGeometry(.7,1,16,1,-.9,1.8))),basic(c,.9));m.position.y=90;m.rotation.y=-o.ang;upd=p=>{const s=o.r*(.7+.6*p);m.scale.set(s,1,s);m.material.opacity=.9*(1-p)}}
 else if(o.k==='cone'){m=new THREE.Mesh(geo('cone'+o.half,()=>flat(new THREE.CircleGeometry(1,20,-o.half,o.half*2))),basic(c,.4));m.scale.set(o.r,1,o.r);m.rotation.y=-o.ang;upd=p=>{m.material.opacity=.4*(1-p)}}
 else if(o.k==='beam'){const dx=o.x2-o.x1,dy=o.y2-o.y1,L=Math.hypot(dx,dy)||1;m=new THREE.Mesh(geo('ubox',()=>new THREE.BoxGeometry(1,1,1)),basic(c,.85));m.scale.set(L,o.w||8,o.w||8);o.x=(o.x1+o.x2)/2;o.y=(o.y1+o.y2)/2;m.position.y=110;m.rotation.y=-Math.atan2(dy,dx);upd=p=>{m.material.opacity=.85*(1-p)}}
 else if(o.k==='arc'){m=new THREE.Mesh(geo('arc2',()=>flat(new THREE.RingGeometry(.42,1,28,1,-1.05,2.1))),basic(c,.85));m.position.y=118;m.scale.set(o.r,1,o.r);upd=p=>{m.rotation.y=-(o.ang+o.dir*(-1.2+1.9*Math.min(1,p*1.6)));m.material.opacity=.85*(1-p*p)}}
 else if(o.k==='burst'){m=new THREE.Mesh(sph(40),basic(c,.8));m.position.y=110;upd=p=>{const s=(.6+3*p)*(o.sz||1);m.scale.set(s,s,s);m.material.opacity=.8*(1-p)}}
 else if(o.k==='pillar'){m=new THREE.Mesh(geo('pil',()=>new THREE.CylinderGeometry(90,90,600,20,1,true)),basic(c,.5));m.position.y=300;upd=p=>{m.scale.set(1-p*.5,1,1-p*.5);m.material.opacity=.5*(1-p)}}
 else if(o.k==='vslash'){m=new THREE.Mesh(geo('vsl',()=>new THREE.RingGeometry(.78,1,24,1,-.2,Math.PI*.75)),basic(c,.95));m.position.y=40;m.rotation.y=-o.ang;upd=p=>{const s=170*(.85+.3*p);m.scale.set(s,s,s);m.material.opacity=.95*(1-p*p)}}
 else if(o.k==='spark'){const mat=basic(c,1);m=new THREE.Group();m.material=mat;const ps=[];for(let i=0;i<(o.n||6);i++){const q=new THREE.Mesh(geo('ubox',()=>new THREE.BoxGeometry(1,1,1)),mat);const a=Math.random()*6.28,sp=rnd(250,620);q.userData.v=[Math.cos(a)*sp,rnd(250,650),Math.sin(a)*sp];q.scale.setScalar(rnd(7,13));m.add(q);ps.push(q)}
  m.position.y=110;upd=p=>{const T=p*(o.life||.3);for(const q of ps){const v=q.userData.v;q.position.set(v[0]*T,v[1]*T-900*T*T,v[2]*T)}mat.opacity=1-p*p}}
 else return;
 m.position.x=o.x;m.position.z=o.y;if(!m.position.y)m.position.y=9;scene.add(m);upd(0);V.fx.push({m,t:0,life:o.life||.3,upd})}

/* Hero motion layer: seconds use the simulation clock, never wall time.
   Visual casts observe successful gameplay actions; they do not schedule damage.
   Angles are radians. Weapon +X points from grip toward the blade. */
// Default skin and animation sources are listed in art/SOURCES.md.
// Clip-local timing is retargeted to this game's simulation hit clocks.
const MOTION_IDLE = {
 sett:{rR:1.05,rL:1.15,sR:-.3,sL:.35,eR:1.5,eL:1.55,wy:0,wz:0,twist:-.15,lean:.08},
 garen:{rR:.85,rL:.5,sR:-.3,sL:.5,eR:.35,eL:.5,wy:-.45,wz:.25,lean:.04},
 rage: {rR:.72,rL:.54,sR:-.5,sL:.5,eR:.35,eL:.5,wy:-.4,wz:-.12,lean:.18},
 bleed:{grip:1,rR:.9,rL:.8,sR:-.26,sL:.35,eR:.4,eL:.6,wy:-.45,wz:.3,lean:.04},
 blade:{rR:.65,rL:.45,sR:-.3,sL:.5,eR:.25,eL:.4,wy:-.52,wz:-.3,lean:.08},
 iron: {rR:.65,rL:.45,sR:-.26,sL:.5,eR:.35,eL:.5,wy:-.45,wz:-.4,lean:.03},
 wm:   {rR:1.1,rL:1.1,sR:0,sL:0,eR:.7,eL:.7,wy:-1.18,wz:.46,lean:.1,grip:1},
 duel: {rR:1.2,rL:.2,sR:-.28,sL:.9,eR:.2,eL:1,wy:0,wz:.08,twist:-.3,lean:.08},
 tryn: {rR:-.28,rL:.3,sR:-.12,sL:.45,eR:.12,eL:.5,wy:Math.PI-.12,wz:-.3,lean:.12}
};
const JAX_R_IMPACT=.28;
const HERO_GAIT={sett:{pace:.034,stride:.57,bob:4},garen:{pace:.033,stride:.55,bob:3},rage:{pace:.033,stride:.48,bob:5},bleed:{pace:.031,stride:.5,bob:3},blade:{pace:.034,stride:.58,bob:4},iron:{pace:.025,stride:.42,bob:2},wm:{pace:.042,stride:.67,bob:6},duel:{pace:.046,stride:.46,bob:2},tryn:{pace:.036,stride:.64,bob:5}};
const MOTION_ZERO={twist:0,lean:0,fwd:0,crouch:0,rL:.7,rR:.7,sL:.35,sR:-.25,wy:0,wz:0,wx:0,st:0,eL:.3,eR:.3,nod:0,lift:0,turn:0,grip:0};
const motionEase=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
function motionMix(a,b,t){const out={...a};for(const k in b)out[k]=(a[k]||0)+(b[k]-(a[k]||0))*t;return out}
function motionTrack(keys,time,base){
 let a={...base,...keys[0][1]},at=keys[0][0];
 for(let i=1;i<keys.length;i++){
  const [bt,value]=keys[i],b={...base,...value};
  if(time<=bt)return motionMix(a,b,motionEase((time-at)/Math.max(.001,bt-at)));
  a=b;at=bt;
 }
 return a;
}
function recordHeroCast(h,i,before){
 if(h.kind==='garen'&&i!==3)return;if(h.kind==='sett'&&i===0)return;
 // Aatrox E can reposition a live Q without replacing its swing animation.
 if(h.kind==='blade'&&i===2&&h._motionCast?.i===0&&G.t-h._motionCast.start<.82)return;
 // Attack empowers should not interrupt a current cast or attack.
 if(i===1&&['rage','bleed','wm'].includes(h.kind))return;
 if(i===2&&h.kind==='duel')return;
 // Riot Q/R clips: these buffs retain locomotion and attack poses.
 if(h.kind==='duel'&&i===3)return;
 const times={sett:[0,.95,.55,.85],garen:[0,0,3,.8],rage:[.32,0,.3,.65],bleed:[1.05,0,.65,.64],blade:[.88,.55,.25,.7],iron:[.82,.45,.6,.7],wm:[.65,0,2.3,.68],duel:[.45,1,0,.45],tryn:[.4,.55,.6,.65]};
 let hit=0,duration=times[h.kind][i];if(h.kind==='sett')hit=[0,SETT.wWindup,.2,SETT.grabDuration][i];
 if(h.kind==='wm'&&i===3)hit=JAX_R_IMPACT;if(h.kind==='garen'&&i===3)hit=.45;
 if(h.kind==='bleed')hit=[.75,0,.25,.3667][i];
 if(h.kind==='blade')hit=[.6,.25,0,0][i];
 if(h.kind==='iron')hit=[.5,0,.5,.5][i];
 if((h.kind==='wm'||h.kind==='duel')&&i===0){hit=h.dash?.t||.2;duration=hit+.25;}
 if(h.kind==='duel'&&i===1)hit=.75;
 if((h.kind==='tryn'||h.kind==='rage')&&i===2)duration=h.dash?.t||.5;
 if(h.kind==='wm'&&i===2){duration=h.ce>0?2.3:.32;hit=h.ce>0?2:0;}
 h._motionCast={i,start:G.t,duration,hit,stage:before.stage||0,release:h.kind==='wm'&&i===2&&!(h.ce>0)};
}
function heroMotion(e,c){
 const base={...MOTION_ZERO,...MOTION_IDLE[e.kind]},a=e._motionCast;
 let p={...base},active=false;
 if(e.kind==='garen'&&e.gq>0){p={...p,rR:1.4,eR:.5,wy:0,wz:1.1};}
 // Auto attacks: windup ends at the damage frame, then the blade follows through.
 if(e.wind>0||e.swing>0){
  active=true;
  const charge=e.wind>0?motionEase(1-e.wind/(e.windD||.2)):0;
  const recovery=e.swing>0?clamp(1-e.swing/(e.swingD||.3),0,1):0;
  let prep={rR:1.5,wy:-1.5,twist:-.5,eR:.55,wz:.35,st:.6},hit={rR:1.3,wy:.65,twist:.45,eR:.1,wz:-.15,fwd:12,st:.8};
  if(e.kind==='sett'){
   const right=e.wind>0?e.settRight:e._motionAttack?.right;prep=right?{rR:.65,eR:1.9,twist:-.45}:{rL:.65,eL:1.9,twist:.35};hit=right?{rR:1.5,eR:.03,twist:.4,fwd:18}:{rL:1.5,eL:.03,twist:-.4,fwd:18};
  }else if(e.kind==='duel'){
   prep={rR:.7,eR:1.1,wy:0,wz:.1,twist:-.6,fwd:-8,st:.4};
   hit={rR:1.55,eR:.03,wy:0,wz:0,twist:.18,fwd:24,crouch:-7,st:.8};
  }else if(e.kind==='blade'&&(e.wind>0?e.pasT<=0:e._motionAttack?.passive)){
   // Deathbringer Stance: a straight thrust, not a regular cleave.
   prep={rR:.8,eR:1.25,wy:0,wz:.03,twist:-.48,fwd:-12,st:.7};
   hit={rR:1.5,eR:.02,wy:0,wz:-.04,twist:.1,fwd:28,lean:.18,st:1};
  }else if((e.kind==='garen'&&(e.wind>0?e.gq>0:e._motionAttack?.emp))||e.kind==='iron'||(e.kind==='tryn'&&e.critA)||(e.kind==='bleed'&&(e.wind>0?e.wBuff>0:e._motionAttack?.emp))){
   prep={rR:2.5,eR:.65,wy:-.1,wz:1.65,twist:-.2,lean:-.15,st:.8};
   hit={rR:1.3,eR:.12,wy:.1,wz:-.6,lean:.3,crouch:-9,fwd:13,st:1};
  }else if(e.kind==='blade'){
   prep={rR:1.6,eR:.7,wy:-1.7,wz:.55,twist:-.65,st:.8};
   hit={rR:1.3,eR:.15,wy:.8,wz:-.25,twist:.5,lean:.2,st:.9};
  }else if(e.kind==='wm'){
   prep={rR:1.8,eR:.7,wy:-1,wz:1.1,twist:-.5,st:.7};
   hit={rR:1.3,eR:.1,wy:.5,wz:-.3,twist:.4,st:.9};
  }
  if(e.kind==='tryn'&&e.critA){prep.grip=1;hit.grip=1;prep.lift=14;hit.crouch=-16;}
  if(e.kind==='rage'&&(e.swingN||1)>1&&e.swing>0){
   const phase=(recovery*e.swingN)%1;
   p=motionMix({...base,...hit},{...base,...prep},Math.sin(phase*Math.PI)*.8);
  }else p=e.wind>0?motionMix(base,{...base,...prep},charge):motionMix({...base,...hit},base,motionEase(recovery));
 }
 const t=a?G.t-a.start:Infinity;
 if(a&&t>=0&&t<a.duration&&!(e.stun>0)){
  active=true;
  const d=a.duration,H=a.hit,q=a.i,kind=e.kind;
  const sample=keys=>motionTrack(keys,t,base);
  const chop=(height=0)=>sample([[0,{}],[Math.max(.02,H*.65),{rR:2.6,eR:.65,wz:1.9,wy:-.12,lean:-.2,lift:height,st:1,grip:1}],
   [H,{rR:1.35,eR:.05,wz:-.48,wy:.08,lean:.32,crouch:-18,fwd:22,st:1,grip:1}],
   [H+.07,{rR:1.1,eR:.12,wz:-.65,lean:.35,crouch:-20,fwd:20,st:1,grip:1}],[d,{}]]);
  if(kind==='sett'){
   if(q===1)p=sample([[0,{}],[.45,{rR:.5,eR:1.8,rL:1,eL:1.2,twist:-.6,crouch:-20,lean:.2}],[.65,{rR:1.55,eR:.02,rL:.5,eL:1.1,twist:.5,fwd:30,lean:.3,st:1}],[d,{}]]);
   else if(q===2)p=sample([[0,{rR:1.5,rL:1.5,eR:.08,eL:.08,sR:-1.2,sL:1.2}],[.2,{rR:1.3,rL:1.3,eR:1.6,eL:1.6,sR:-.1,sL:.1,crouch:-12}],[d,{}]]);
   else p=sample([[0,{rR:1.5,rL:1.5,eR:.2,eL:.2}],[.3,{rR:2.4,rL:2.4,eR:.8,eL:.8,lean:-.2}],[.65,{rR:1.4,rL:1.4,eR:.1,eL:.1,crouch:-30,lean:.45}],[d,{}]]);
  }else if(kind==='garen'&&q===3)p=chop();
  else if(kind==='rage'&&q===0){
   p=sample([[0,{rR:1.4,wy:-1.2,st:1}],[d*.6,{rR:1.5,wy:1.2,twist:.5,st:1}],[d,{}]]);
   p.turn=-Math.PI*2*motionEase(t/d);p.crouch=-13*Math.sin(Math.PI*t/d);
  }else if(kind==='bleed'&&q===0){
   p=sample([[0,{}],[.5,{rR:1.4,eR:.45,wy:-1.9,twist:-.65,st:.8,grip:1}],
    [.75,{rR:1.45,eR:.1,wy:.35,twist:.35,st:1,grip:1}],
    [.9,{rR:1.2,wy:2.5,twist:.7,st:.7,grip:1}],[d,{}]]);
  }else if(kind==='blade'&&q===0){
   if(a.stage===1)p=sample([[0,{}],[.43,{rR:1.65,eR:.55,wy:-2,wz:.05,twist:-.8,crouch:-8,grip:1,st:1}],
    [.6,{rR:1.4,eR:.1,wy:.65,wz:0,twist:.5,grip:1,st:1}],
    [.7,{rR:1.2,wy:1.65,twist:.65,grip:1,st:1}],[d,{}]]);
   else p=chop(a.stage===2?90:0);
  }else if((kind==='iron'&&q===0)||(kind==='bleed'&&q===3)||(kind==='wm'&&q===0))p=chop();
  else if(kind==='bleed'&&q===2){
   p=sample([[0,{}],[.19,{rR:1.55,eR:.05,wy:-.1,wz:.05,fwd:16,grip:1,st:.8}],
    [.25,{rR:.6,eR:1.1,wy:.15,wz:.3,fwd:-12,lean:-.15,grip:1,st:.9}],[d,{}]]);
  }else if(kind==='duel'&&(q===0||q===1)){
   const block={rR:1.3,eR:.85,wy:1.15,wz:.4,wx:1.3,rL:.3,sL:1.1,twist:-.55,crouch:-6,st:.7};
   p=sample([[0,q===1?block:{}],[Math.max(.01,H-.08),q===1?block:{rR:.9,eR:.75,wy:0,wz:.02,lean:.22,crouch:-10,st:.8}],
    [H,{rR:1.57,eR:.02,wy:0,wz:0,wx:0,fwd:27,lean:.2,twist:.1,st:1}],
    [H+.07,{rR:1.5,eR:.1,wy:0,wz:0,fwd:18,st:.8}],[d,{}]]);
  }else if(kind==='wm'&&q===2){
   if(e.ce>0){p={...base,rR:2.8,eR:.15,rL:1.1,eL:.9,wy:t*17,wz:0,wx:0,st:.5};}
   else p=sample([[0,{rR:1.7,wy:-1.5,wz:.1,st:1}],[d*.4,{rR:1.5,wy:1.2,twist:.5,st:1}],[d,{}]]);
  }else if(kind==='tryn'&&q===2){
   p={...base,rR:1.45,eR:.05,wy:-.2,wz:0,rL:1.4,sL:1.1,crouch:-14,lean:.1,st:1,turn:-Math.PI*4*t/d};
  }else if(kind==='rage'&&q===2){
   p={...base,rR:1.2,eR:.2,wy:-.1,wz:0,rL:1.1,sL:.9,crouch:-18,st:.9,turn:-Math.PI*2*t/d};
  }else if(q===2&&kind==='blade'){
   p={...base,rR:.35,eR:.2,wy:-1.3,wz:-.12,rL:-.4,lean:.45,crouch:-15,st:.7};
  }else if(kind==='wm'&&q===3){
   // Riot R video 3.52–4.30: coil, airborne overhead strike, landing.
   p=sample([[0,{crouch:-12,st:.6}],
    [.12,{rR:2.6,eR:.55,wz:1.75,wy:-.08,crouch:-5,lift:48,st:1,grip:1}],
    [.2,{rR:2.5,eR:.45,wz:1.4,wy:0,lift:62,st:1,grip:1}],
    [H,{rR:1.25,eR:.08,wz:-.7,wy:.08,crouch:-24,lean:.3,st:1,grip:1}],
    [.38,{rR:1.05,eR:.3,wz:-.55,crouch:-16,lean:.18,st:.7}], [d,{}]]);
  }else if(kind==='blade'&&q===1){
   // Infernal Chains launches from a low sword strike (Riot W .2–1.1).
   p=sample([[0,{}],[H*.6,{rR:1.75,eR:.6,wy:-.35,wz:.95,twist:-.45,grip:1,st:.8}],
    [H,{rR:1.35,eR:.05,wy:0,wz:-.4,lean:.25,fwd:18,grip:1,st:1}], [d,{}]]);
  }else if(kind==='tryn'&&q===1){
   // Mocking Shout: short chest/head gesture, sword stays behind him.
   p=sample([[0,{}],[.14,{rR:-.2,eR:.18,wy:Math.PI-.12,wz:-.3,
    rL:.85,eL:.65,sL:.8,lean:-.08,nod:-.18,twist:-.12}], [d,{}]]);
  }else if(kind==='iron'&&q===3){
   // Realm of Death: challenge with the mace aimed at the opponent.
   p=sample([[0,{}],[.18,{rR:1.55,eR:.05,wy:0,wz:.08,rL:.65,eL:.7,twist:-.12,st:.5}],
    [H,{rR:1.55,eR:.05,wy:0,wz:.08,rL:.65,eL:.7,twist:-.12,st:.5}],[d,{}]]);
  }else if(kind==='iron'&&q===2){
   p=sample([[0,{}],[Math.max(.06,H*.6),{rL:1.55,eL:.05,sL:0,rR:.65,wy:-.5,twist:.3,st:.6}],
    [Math.max(.1,H),{rL:.6,eL:1.2,sL:.35,twist:-.25,st:.7}],[d,{}]]);
  }else if(kind==='rage'&&q===3){
   p=sample([[0,{}],[d*.35,{rR:1.2,rL:1.1,sR:-.8,sL:.8,eR:.4,eL:.5,wz:.6,wy:-.4,lean:-.18,nod:-.22,st:.7}],[d,{}]]);
  }else if(kind==='blade'&&q===3){
   p=sample([[0,{}],[d*.4,{rR:1.75,rL:1.45,sR:-1,sL:1.2,eR:.25,eL:.15,wz:.8,wy:-.5,lean:-.13,nod:-.15,st:.7}],[d,{}]]);
  }else if(kind==='iron'&&q===1){
   p=sample([[0,{}],[d*.35,{rL:1.4,eL:1.3,sL:-.2,nod:.15,lean:.1,st:.4}],[d,{}]]);
  }else p=sample([[0,{}],[d*.35,{rL:1.5,eL:.1,wy:0,wz:.15,twist:-.2,st:.5}],[d,{}]]);
 }
 if(e.kind==='garen'&&e.ge>0){p={...base,rR:1.4,eR:.05,rL:1.25,sL:1,wy:0,wz:0,st:1,crouch:-10,turn:-(3-e.ge)*Math.PI*5};active=true;}
 // Counter Strike may end automatically, without another cast call.
 if(e.kind==='wm'&&e.ce>0){p={...base,rR:2.8,eR:.15,rL:1.1,eL:.9,wy:G.t*17,wz:0,st:.5};active=true;}
 if(e.kind==='wm'&&e.anim?.k==='spin'&&!(e.ce>0)&&!(a?.i===3&&t<a.duration)){
  const f=clamp(e.anim.t/e.anim.d,0,1);p={...base,rR:1.5,wy:-1.8+3.6*f,twist:-.5+f,st:1};active=true;
 }
 if(e.stun>0)return null;
 if(e.recall>0){
  // Recall poses: observed default-skin model viewer, 2026-11-17. Timings are retargeted to the eight-second channel, not frame-exact imports.
  const rt=clamp(8-e.recall,0,8);
  if(e.kind==='tryn')p=motionTrack([[0,{}],[.7,{rR:.45,eR:.5,wy:0,wz:1.4,rL:1.5,eL:.08,sL:.1,nod:-.12}],[8,{rR:.45,eR:.5,wy:0,wz:1.4,rL:1.5,eL:.08,sL:.1,nod:-.12}]],rt,base);
  else if(e.kind==='bleed')p=motionTrack([[0,{}],[1.1,{rR:2.3,eR:.25,wz:1.35,wy:0,rL:.2,nod:-.28,lean:-.08}],[8,{rR:2.3,eR:.25,wz:1.35,wy:0,rL:.2,nod:-.28,lean:-.08}]],rt,base);
  else if(e.kind==='wm')p=motionTrack([[0,{}],[1,{rR:1.5,wz:1.2,wy:-.5,twist:-.3}],[2.7,{rR:2.4,eR:.3,wz:.4,wy:1.2,twist:.6}],[4.2,{rR:1.1,wz:1.5,eR:.3,crouch:-12}],[6.2,{rR:2.7,wz:1.3,eR:.1,rL:1.3,nod:-.25}],[7.7,{rR:1,wz:.6,crouch:-24,lean:.2}],[8,{}]],rt,base);
  else if(e.kind==='garen')p=motionTrack([[0,{}],[.8,{rR:.2,eR:.15,sR:-.2,rL:.2,eL:.25,wz:-1.3,wy:.1,grip:0}],[7.8,{rR:.2,eR:.15,sR:-.2,rL:.2,eL:.25,wz:-1.3,wy:.1,grip:0}],[8,{}]],rt,base);
  else if(e.kind==='duel')p=motionTrack([[0,{}],[.8,{rR:1.4,eR:1.1,wz:1.5,wy:0,rL:.15,eL:.9,twist:-.3,nod:-.1}],[7.7,{rR:1.4,eR:1.1,wz:1.5,wy:0,rL:.15,eL:.9,twist:-.3,nod:-.1}],[8,{}]],rt,base);
  else if(e.kind==='iron')p=motionTrack([[0,{}],[1.4,{rR:1.05,eR:.5,wz:-1.55,wy:0,rL:.2,eL:.3,crouch:-32,lean:.2,grip:0}],[4,{rR:.9,eR:.6,wz:-1.55,wy:0,rL:.2,eL:.3,crouch:-12,lean:.08,grip:0}],[7.8,{rR:.9,eR:.6,wz:-1.55,wy:0,rL:.2,eL:.3,crouch:-12,grip:0}],[8,{}]],rt,base);
  else if(e.kind==='blade')p=motionTrack([[0,{}],[1.5,{rR:2.8,eR:.1,wz:.1,wy:1.3,rL:.8,eL:1.4,nod:-.25,grip:0}],[3.6,{rR:1.3,eR:.65,wz:-1.55,wy:0,crouch:-34,lean:.15,rL:.4,grip:0}],[7.5,{rR:1.3,eR:.65,wz:-1.55,wy:0,crouch:-34,lean:.15,rL:.4,grip:0}],[8,{}]],rt,base);
  else if(e.kind==='rage')p=motionTrack([[0,{}],[.8,{rR:1.8,eR:1.4,wy:2.3,wz:.45,rL:1.7,eL:.2,sL:.45,nod:-.15,lean:-.1}],[7.8,{rR:1.8,eR:1.4,wy:2.3,wz:.45,rL:1.7,eL:.2,sL:.45,nod:-.15,lean:-.1}],[8,{}]],rt,base);
  else if(e.kind==='sett')p=motionTrack([[0,{}],[1.6,{rR:.8,rL:.8,eR:.5,eL:.5,sR:-.8,sL:.8,twist:0,lean:-.08}],[4.5,{rR:1.1,rL:1.1,eR:1.4,eL:1.4,sR:-.3,sL:.3,twist:-.4}],[7.5,{rR:1.1,rL:1.1,eR:1.4,eL:1.4,sR:-.3,sL:.3,twist:-.4}],[8,{}]],rt,base);
  return {pose:p,active:true,trail:false};
 }
 return {pose:p,active};
}
// Two-bone off-hand IK: polearms remain gripped through the swing.
const MOTION_IK={target:new THREE.Vector3(),direction:new THREE.Vector3(),pole:new THREE.Vector3(),elbow:new THREE.Vector3(),down:new THREE.Vector3(0,-1,0),q:new THREE.Quaternion()};
function gripOffhand(u,weight){
 if(!u.wp||weight<=0)return;
 const A=u.aL;u.up.updateWorldMatrix(true,true);
 const beforeUpper=A.a.quaternion.clone(),beforeLower=A.f.quaternion.clone();
 solveWeaponHand(A,u.wp,-36,-1);
 A.a.quaternion.slerpQuaternions(beforeUpper,A.a.quaternion.clone(),weight);
 A.f.quaternion.slerpQuaternions(beforeLower,A.f.quaternion.clone(),weight);
}
// Jax's staff owns two grip sockets. Both hands solve to the same rigid prop.
// This avoids a right-hand attachment with an unreachable, floating off-hand.
const JAX_GRIPS={left:0,right:64,mid:32};
function solveWeaponHand(arm,weapon,socket,side){
 const target=new THREE.Vector3(socket,0,0);weapon.localToWorld(target);arm.s.worldToLocal(target);
 const upper=arm.h,lower=arm.h+arm.handOffset;
 const distance=clamp(target.length(),Math.abs(upper-lower)+.001,upper+lower-.001);
 const direction=target.clone().normalize();
 const pole=new THREE.Vector3(-.15,-1,side*.5).addScaledVector(direction,-new THREE.Vector3(-.15,-1,side*.5).dot(direction)).normalize();
 const along=(upper*upper-lower*lower+distance*distance)/(2*distance);
 const elbow=direction.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)));
 arm.a.quaternion.setFromUnitVectors(new THREE.Vector3(0,-1,0),elbow.clone().normalize());
 const forearm=direction.multiplyScalar(distance).sub(elbow).normalize().applyQuaternion(arm.a.quaternion.clone().invert());
 arm.f.quaternion.setFromUnitVectors(new THREE.Vector3(0,-1,0),forearm);
}
function poseJaxWeapon(e,u,p,dt){
 const staff=u.wp;if(!staff)return;
 const pose=p||MOTION_IDLE.wm;
 // Carry across the chest; raise the grip midpoint for overhead blows.
 const overhead=clamp(((pose.rR||0)-1.3)/1.3,0,1);
 const centre=new THREE.Vector3(22+clamp(pose.fwd||0,-12,16)*.3,175-u.W+70*overhead,0);
 const target=new THREE.Quaternion().setFromEuler(new THREE.Euler(pose.wx||0,pose.wy,pose.wz));
 if(!u.staffQ)u.staffQ=target.clone();
 // Counter Strike has a continuously rotating prop; don't damp away its spin.
 if(e.ce>0)u.staffQ.copy(target);else u.staffQ.slerp(target,1-Math.exp(-dt*28));
 staff.quaternion.copy(u.staffQ);
 staff.position.copy(centre).sub(new THREE.Vector3(JAX_GRIPS.mid*staff.scale.x,0,0).applyQuaternion(staff.quaternion));
 u.up.updateWorldMatrix(true,true);
 solveWeaponHand(u.aR,staff,JAX_GRIPS.right,1);
 // E is a one-handed overhead twirl in the reference; other combat/carry states use both grips.
 if(!(e.ce>0))solveWeaponHand(u.aL,staff,JAX_GRIPS.left,-1);
 u.up.updateWorldMatrix(true,true);
}

// Garen: two hilt sockets, never on the blade. The sword is 78% of body height.
const GAREN_GRIPS={left:-48,right:0,mid:-24};
function poseGarenWeapon(e,u,p,dt){
 if(!u.wp)return;
 const pose=p||MOTION_IDLE.garen;
 const qCarry=e.gq>0&&!e.wind&&!e.swing&&!(e.ge>0);
 const overhead=qCarry?1:clamp(((pose.rR||0)-1.3)/1.3,0,1);
 const centre=new THREE.Vector3(43,174-u.W+64*overhead,0);
 const target=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,qCarry?0:pose.wy,qCarry?1.2:pose.wz));
 if(!u.swordQ)u.swordQ=target.clone();
 u.swordQ.slerp(target,1-Math.exp(-dt*28));u.wp.quaternion.copy(u.swordQ);
 u.wp.position.copy(centre).sub(new THREE.Vector3(GAREN_GRIPS.mid*u.wp.scale.x,0,0).applyQuaternion(u.wp.quaternion));
 u.up.updateWorldMatrix(true,true);
 solveWeaponHand(u.aR,u.wp,GAREN_GRIPS.right,1);solveWeaponHand(u.aL,u.wp,GAREN_GRIPS.left,-1);
 u.up.updateWorldMatrix(true,true);
}

// Two-handed strikes share a reachable hilt midpoint; never chase an unreachable right-hand prop.
function poseHeavyWeapon(e,u,p){
 const weight=p?.grip||0;if(!u.wp||weight<=0)return;
 const overhead=clamp(((p.rR||0)-1.3)/1.3,0,1);
 const centre=new THREE.Vector3(37,174-u.W+65*overhead,0);
 const position=centre.sub(new THREE.Vector3(-18*u.wp.scale.x,0,0).applyQuaternion(u.wp.quaternion));
 u.wp.position.lerp(position,weight);u.up.updateWorldMatrix(true,true);
 solveWeaponHand(u.aR,u.wp,0,1);gripOffhand(u,weight);u.up.updateWorldMatrix(true,true);
}

// Grounded recall props keep the real tip on the floor, then solve the hand to the hilt.
function posePlantedRecall(e,u,m){
 if(!(e.recall>0)||!['garen','blade','iron'].includes(e.kind)||8-e.recall<1.5)return;
 const tipLength=TRAIL_TIPS[e.kind];u.wp.position.x=38;u.wp.position.z=0;
 m.updateWorldMatrix(true,true);
 const tip=u.wp.localToWorld(new THREE.Vector3(tipLength,0,0));
 const target=u.up.worldToLocal(new THREE.Vector3(tip.x,8,tip.z));
 const current=u.up.worldToLocal(tip.clone());u.wp.position.add(target.sub(current));
 u.up.updateWorldMatrix(true,true);solveWeaponHand(u.aR,u.wp,0,1);u.up.updateWorldMatrix(true,true);
}

function finishHeroMotion(e,u,m,motion,dt){
 const p=motion?.pose;
 if(u.wp&&!p)u.wp.rotation.x=0;
 if(p){
  m.position.y+=p.lift||0;
  if(p.turn)m.rotation.y=-e.face+p.turn;
  if(u.wp){u.wp.rotation.x=p.wx||0;u.wp.rotation.y=p.wy;u.wp.rotation.z=p.wz;}
  if(e.kind==='tryn'&&!motion.active&&u.wp){
   u.wp.rotation.y=Math.PI-.12+Math.sin((u.ph||0)*.5)*.025;
   u.wp.rotation.z=-.3;
   m.updateWorldMatrix(true,true);
   const tip=u.dragTip||(u.dragTip=new THREE.Vector3());tip.set(TRAIL_TIPS.tryn,0,0);
   u.wp.localToWorld(tip);
   // Tip height is affine in sin(pitch); two corrections handle torso lean.
   for(let i=0;i<2;i++){
    const length=TRAIL_TIPS.tryn*u.wp.scale.x*m.scale.y;
    u.wp.rotation.z+=clamp((8-tip.y)/Math.max(80,length),-.3,.3);
    u.wp.updateWorldMatrix(true,false);tip.set(TRAIL_TIPS.tryn,0,0);u.wp.localToWorld(tip);
   }
  }
  const grip=(p.grip||0);if(!['wm','garen','bleed','blade','iron'].includes(e.kind))gripOffhand(u,grip);
 }
 if(e.kind==='wm')poseJaxWeapon(e,u,p,dt);
 if(e.kind==='garen'&&!(e.recall>0))poseGarenWeapon(e,u,p,dt);
 if(['bleed','blade','iron'].includes(e.kind))poseHeavyWeapon(e,u,p);
 posePlantedRecall(e,u,m);
 if(u.tail)u.tail.rotation.y=Math.sin((u.ph||0)*.5)*.12+Math.sin(G.t*1.7)*.07;
 if(u.wings){const target=e.we>0||e.recall>0?1:0;u.wingOpen=(u.wingOpen||0)+(target-(u.wingOpen||0))*(1-Math.exp(-dt*7));u.wings.forEach((wing,i)=>{wing.scale.setScalar(.36+.64*u.wingOpen);wing.rotation.y=(i?1:-1)*(.1+u.wingOpen*1.05);wing.rotation.x=(i?1:-1)*(.1+Math.sin(G.t*3)*.05*u.wingOpen);});}
 updateWeaponTrail(e,u,m,!!motion?.active&&motion.trail!==false,dt);
}
// A small, reused ribbon follows the real weapon tip instead of a generic ground arc.
const TRAIL_COLORS={garen:0xf2d284,rage:0xdfc58b,bleed:0xc8d2de,blade:0xe65050,iron:0x54d6b4,wm:0xeac46c,duel:0xb2def2,tryn:0xe1c9a0};
const TRAIL_TIPS={garen:283,rage:230,bleed:290,blade:290,iron:306,wm:352,duel:280,tryn:290};
function updateWeaponTrail(e,u,m,active,dt){
 if(!u.wp)return;
 if(!u.trail){
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(6*6*3),3));
  const mesh=new THREE.Mesh(geometry,basic(TRAIL_COLORS[e.kind],.35));mesh.frustumCulled=false;m.add(mesh);
  u.trail={mesh,samples:[],tip:new THREE.Vector3(),root:new THREE.Vector3()};
 }
 const T=u.trail;T.mesh.visible=active&&e.alive;
 if(!T.mesh.visible){T.samples.length=0;return;}
 u.wp.updateWorldMatrix(true,false);m.updateWorldMatrix(true,false);
 T.tip.set(TRAIL_TIPS[e.kind],0,0);u.wp.localToWorld(T.tip);m.worldToLocal(T.tip);
 T.root.set(TRAIL_TIPS[e.kind]*.62,0,0);u.wp.localToWorld(T.root);m.worldToLocal(T.root);
 // Clearing old samples prevents a ribbon bridging an interrupted animation.
 const previous=T.samples[0];if(previous&&previous.tip.distanceTo(T.tip)>180)T.samples.length=0;
 T.samples.unshift({tip:T.tip.clone(),root:T.root.clone(),age:0});
 for(const s of T.samples)s.age+=dt;
 T.samples=T.samples.filter(s=>s.age<.085).slice(0,7);
 const attr=T.mesh.geometry.attributes.position;let n=0;
 for(let i=0;i<T.samples.length-1;i++){
  const a=T.samples[i],b=T.samples[i+1];
  for(const v of [a.root,a.tip,b.tip,a.root,b.tip,b.root])attr.setXYZ(n++,v.x,v.y,v.z);
 }
 T.mesh.geometry.setDrawRange(0,n);attr.needsUpdate=true;
}

function syncEnt(e,dt){
 if(!e._m){e._m=makeModel(e);const u0=e._m.userData;u0.ent=e;
  if(e.type==='hero'){attachChampion(e,e._m);u0.flash=[];e._m.traverse(o=>{if(o.isMesh&&o.material.emissive){o.material=o.material.clone();u0.flash.push({m:o.material,c:o.material.emissive.clone()})}})}}
 const m=e._m,u=m.userData;
 if(u.flash){const op=e.alive&&e.bush>=0?.45:1;if(op!==u.op){u.op=op;for(const q of u.flash){q.m.transparent=op<1;q.m.opacity=op;q.m.depthWrite=op>=1;q.m.needsUpdate=true}}}
 if(u.flash){const f=e.alive&&e.hitT>0?Math.min(1,e.hitT/.14)*.6:0;if(f!==u.lastF){u.lastF=f;for(const q of u.flash)q.m.emissive.setRGB(q.c.r+f,q.c.g+f,q.c.b+f*.85)}}
 if(e.type==='tower'){m.visible=e.alive;m.position.set(e.x,0,e.y);if(u.cry){u.cry.rotation.y+=dt*1.2;u.cry.position.y=440+Math.sin(G.t*2)*14}
  const p=G.player;u.range.visible=e.alive&&e.team!==p.team&&p.alive&&dist(p,e)<e.range+450;if(u.range.visible)u.range.material.color.setHex(e.target===p?0xff2222:0xffb0b0);return}
 if(e.type==='hero'&&!e.alive){if(u.trail){u.trail.mesh.visible=false;u.trail.samples.length=0}if(u.dieT===undefined){u.dieT=0;u.dieVis=m.visible;if(u.ceG)u.ceG.visible=false;if(u.rc)u.rc.visible=false}
  u.dieT+=dt;const k=clamp(u.dieT/.6,0,1),E=1-Math.pow(1-k,3);m.visible=u.dieVis&&u.dieT<2.6;if(!m.visible)return;
  m.position.set(e.x,u.dieT>1.7?-(u.dieT-1.7)*140:0,e.y);if(u.champion){animateChampion(e,m);return}u.body.rotation.set(0,0,1.4*E);u.body.position.set(-20*E,-12*E,0);
  if(u.up)u.up.rotation.set(0,0,.25*E);if(u.head)u.head.rotation.set(0,.3*E,.45*E);
  u.legL.rotation.z=.25*E;u.legR.rotation.z=.6*E;u.legL.userData.k.rotation.z=-.5*E;u.legR.userData.k.rotation.z=-.2*E;
  u.aL.a.rotation.z=2.2*E;u.aR.a.rotation.z=1.7*E;u.aL.f.rotation.z=.2;u.aR.f.rotation.z=.2;
  if(e.kind==='wm'){u.body.rotation.z=-1.4*E;u.body.position.x=-32*E;u.aL.a.rotation.z=.8*E;u.aR.a.rotation.z=.4*E;u.legL.userData.k.rotation.z=-1.1*E;u.legR.userData.k.rotation.z=-.75*E;}
  if(e.kind==='rage'){u.body.rotation.z=1.25*E;u.body.position.y=-24*E;u.aL.a.rotation.z=1.3*E;u.aR.a.rotation.z=1.1*E;posePlantedRecall(e,u,m);
 if(u.tail)u.tail.rotation.y=.5*E;}
  return}
 if(e.type==='hero')u.dieT=undefined;
 const vis=(e.alive||(e.type==='minion'&&m.visible))&&(e.team===G.player.team||e.seen||!e.alive);m.visible=vis;if(!vis)return;
 if(e.type==='hero'){if(e.recall>0){if(!u.rc){u.rc=new THREE.Group();m.add(u.rc);P(GEO.uring,basic(0x4ab8ff,.95),0,7,0,u.rc).scale.set(125,1,125);
   u.rcB=P(geo('rcseg',()=>flat(new THREE.RingGeometry(.6,.74,48,1,0,4.4))),basic(0xbfeaff,.9),0,9,0,u.rc);u.rcB.scale.set(125,1,125);
   u.rcD=P(geo('disc',()=>flat(new THREE.CircleGeometry(1,40))),basic(0x4ab8ff,.25),0,6,0,u.rc);
   u.rcP=P(geo('pil',()=>new THREE.CylinderGeometry(90,90,600,20,1,true)),basic(0x6cc8ff,.2),0,300,0,u.rc)}
  const pr=1-e.recall/8,k=.12+pr*.88;u.rc.visible=true;u.rc.rotation.y=-m.rotation.y;u.rcB.rotation.y=G.t*4;u.rcD.scale.set(125*pr,1,125*pr);u.rcP.scale.set(1.25,k,1.25);u.rcP.position.y=300*k;u.rcP.material.opacity=.12+.3*pr}
  else if(u.rc)u.rc.visible=false
  // 点燃：身上冒几簇跳动的小火苗，点燃结束就消失
  if(e.ignite&&e.ignite.t>0){if(!u.igG){const G2=u.igG=new THREE.Group();m.add(G2);const cg=geo('flameCone',()=>new THREE.ConeGeometry(1,1,7));u.igF=[];
    [[-34,150,8,1],[30,172,-10,.9],[0,205,12,.8],[22,124,18,.7],[-16,104,-16,.65]].forEach(([x,y,z,s],i)=>{const mo=basic(0xff5a14,.8),mi=basic(0xffd04a,.95);mo.blending=mi.blending=THREE.AdditiveBlending;mo.depthTest=mi.depthTest=false;   // 画在模型上面，不被身体挡住
     const o=P(cg,mo,x,y,z,G2),n=P(cg,mi,x,y-4,z,G2);o.renderOrder=n.renderOrder=20;u.igF.push({o,n,s:s*1.8,ph:i*1.7,y})})}
   const sc=m.scale.x||1;u.igG.visible=true;u.igG.scale.setScalar(1/sc);u.igG.rotation.y=-m.rotation.y;
   for(const f of u.igF){const k=1+.28*Math.sin(G.t*18+f.ph)+.15*Math.sin(G.t*31+f.ph*2),lift=((G.t*60+f.ph*13)%14)*.5;
    f.o.scale.set(13*f.s,44*f.s*k,13*f.s);f.n.scale.set(7*f.s,26*f.s*k,7*f.s);f.o.position.y=f.y+lift;f.n.position.y=f.y-4+lift}}
  else if(u.igG)u.igG.visible=false;
  if(e.ce>0){if(!u.ceG){const G2=u.ceG=new THREE.Group();m.add(G2);const c=0xcfe8ff;
    u.ceO=P(GEO.uring,basic(c,.9),0,8,0,G2);u.ceO.scale.set(375,1,375);
    u.ceS=new THREE.Group();G2.add(u.ceS);const sg=geo('ceSeg',()=>flat(new THREE.RingGeometry(.86,.97,10,1,0,.62)));
    for(let i=0;i<6;i++){const q=P(sg,basic(0xffffff,.85),0,10,0,u.ceS);q.scale.set(375,1,375);q.rotation.y=i*Math.PI/3}
    u.ceD=P(geo('disc',()=>flat(new THREE.CircleGeometry(1,40))),basic(c,.18),0,6,0,G2)}
   const sc=m.scale.x||1,pr=clamp(1-e.ce/2,0,1),rdy=e.cds[2]<=0;u.ceG.visible=true;u.ceG.scale.setScalar(1/sc);u.ceG.rotation.y=-m.rotation.y;
   u.ceS.rotation.y=-G.t*7;u.ceD.scale.set(375*pr,1,375*pr);u.ceD.material.opacity=.12+.22*pr;u.ceO.material.color.setHex(rdy?0xffe37a:0xcfe8ff)}
  else if(u.ceG)u.ceG.visible=false}
 let jy=0;if(e.jump>0){const d=e.jumpD||.25;jy=Math.sin(Math.PI*clamp(1-e.jump/d,0,1))*(e.type==='hero'?230:90)}
 m.position.set(e.x,jy,e.y);
 let yaw=-e.face;const an=e.anim,ap=an?an.t/an.d:0;
 const w=e.moving?Math.sin(G.t*15+e.x*.01)*.75:0;
 const hb=e.hitT>0?1+e.hitT*.9:1;
 if(u.champion){
  const scale=e.ult>0?1.22:e.we>0?1.14:1;
  m.scale.setScalar(scale);
  const delta=yaw-(u.yaw??yaw);
  u.yaw=(u.yaw??yaw)+Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*18);
  m.rotation.y=u.yaw;
  animateChampion(e,m);
  heroInd(e,m,u);
  return;
 }
 if(e.type==='hero'){
  const sc=(e.ult>0?1.22:e.we>0?1.14:1)*hb*(u.sc||1);m.scale.set(sc,sc,sc);
  const mix=(c,i,k,f)=>c<0?i+(k-i)*-c:i+(f-i)*c;
  if(!u.j)u.j={};const J=u.j,K=(k,t,r)=>{const v=J[k];return J[k]=v===undefined?t:v+(t-v)*(1-Math.exp(-(r||16)*dt))};
  // 步态相位按实际移动距离推进：减速时步子慢，加速时步子快
  const gait=HERO_GAIT[e.kind];const mv=u.lx===undefined?0:Math.min(60,Math.hypot(e.x-u.lx,e.y-u.ly));u.lx=e.x;u.ly=e.y;
  u.ph=((u.ph||0)+(e.dash?0:mv*gait.pace))%(Math.PI*400);const ph=u.ph,sn=Math.sin(ph),cs=Math.cos(ph);
  const wb=K('wb',e.moving&&!e.dash?1:0,9),idle=1-wb,br=Math.sin(G.t*2.3+e.team);
  let c=atkC(e),right=!!u.wp||e.kind!=='rage'||((e.alt?1:0)+(e._seg||0))%2===0;
  if(u.cape)u.cape.forEach((sg,i)=>{sg.rotation.z=K('cp'+i,-(e.dash?.6:.1+.25*wb)-(i?Math.sin(G.t*(2.5+6.5*wb)-i*.9)*(.04+.09*wb):0),8)});
  let twist=0,lean=.12*wb,fwd=0,crouch=0,rL,rR,sL,sR,wy=0,wz=0,st=0,eL=.3,eR=.3,nod=0,spinW=false;
  if(e.kind==='rage'){
   rL=.8;rR=.8;sL=.6;sR=-.6;
   if(c){const r=mix(c,.8,1.55,1.3),sw=mix(c,-.6,-2.2,1.15);if(right){rR=r;sR=sw;sL=.9;rL=.5;eR=.3+.7*Math.max(0,-c)-.2*Math.max(0,c)}else{rL=r;sL=-sw;sR=-.9;rR=.5;eL=.3+.7*Math.max(0,-c)-.2*Math.max(0,c)}
    twist=mix(c,0,-.7,.6)*(right?1:-1)}
  }else{
   rL=.7;rR=.7;sL=.35;sR=-.25;wy=-.35;
   if(c){wy=mix(c,-.35,-2.3,1.5);wz=c<0?.3*-c:0;rR=mix(c,.7,1.3,1.35);rL=mix(c,.7,1,1.3);sR=mix(c,-.25,-1.5,.7);sL=mix(c,.35,-.5,1);twist=mix(c,0,-.8,.65);
    eR=.3+.6*Math.max(0,-c)-.25*Math.max(0,c);eL=.3+.3*Math.max(0,-c)}
  }
  if(c&&e.kind==='tryn'&&e.critA){rR=mix(c,.7,2.8,.45);rL=mix(c,.7,2.7,.5);sR=mix(c,-.25,-.35,-.2);sL=mix(c,.35,.3,.25);eR=mix(c,.3,1.1,.1);eL=mix(c,.3,1.1,.15);
   wy=mix(c,-.35,-.1,-.05);wz=mix(c,0,2.3,-1);twist=mix(c,0,.15,-.1)}
  if(c&&e.kind==='tryn'&&e.critA){fwd=mix(c,0,-18,46);crouch=mix(c,0,4,-24);lean+=mix(c,0,-.28,.38);st=Math.abs(c);nod=mix(c,0,.15,-.25)}
  else if(c){fwd=mix(c,0,-22,52);crouch=c<0?-12*-c:-6*c;lean+=c>0?.12*c:-.1*-c;st=Math.abs(c);nod=c>0?-.14*c:.1*-c}
  if(e.ce>0&&!(an&&an.k==='spin')){rL=rR=2.4;sL=.2;sR=-.2;eL=eR=.5;wy=G.t*16;wz=0;twist=0;fwd=0;st=.6;crouch=-10;spinW=true}
  if(e.kind==='tryn'&&e.dash&&an&&an.k==='spin'){u.trT=(u.trT||0)-dt;if(u.trT<=0){u.trT=.05;fx('spin',{x:e.x,y:e.y,r:215,c:0xffb04a,life:.2,inner:.7})}}
  if(an&&an.k==='spin'){yaw-=ap*Math.PI*2*(an.n||1);rL=rR=1.5;sL=1.4;sR=-1.4;eL=eR=.15;wy=0;twist=0;fwd=0;st=.8;crouch=-14}
  else if(an&&an.k==='windQ'){wy=-.35-2.4*ap;wz=.25*ap;twist=-.9*ap;crouch=-16*ap;rR=1.3;sR=-.25-1.3*ap;eR=.3+.6*ap;lean-=.1*ap;st=ap;nod=.12*ap}
  if(e.dash&&!(an&&an.k==='spin')){lean=.45;rL=rR=-.7;sL=.9;sR=-.9;eL=eR=.6;fwd=20;st=.3;nod=-.15}
  if(e.recall>0){rL=rR=2.5;sL=sR=0;eL=eR=.9;nod=-.3}
  const stun=e.stun>0;if(stun){lean=-.2+Math.sin(G.t*20)*.05;twist=Math.sin(G.t*14)*.15}
  const motion=heroMotion(e,c);
  if(motion){
   const p=motion.pose;
   ({rL,rR,sL,sR,eL,eR,wy,wz,twist,fwd,crouch,st,nod}=p);
   lean=p.lean+(e.moving?.1:0);yaw=-e.face;spinW=e.kind==='wm'&&e.ce>0;
  }
  // 非周期部分统一平滑：姿势之间不再瞬间跳变
  const fast=motion?.active?40:c||e.dash||(an&&an.k==='windQ')?28:14;
  rL=K('rL',rL,fast);rR=K('rR',rR,fast);sL=K('sL',sL,fast);sR=K('sR',sR,fast);eL=K('eL',eL,fast);eR=K('eR',eR,fast);
  if(spinW||(an&&an.k==='spin')){J.wy=undefined;J.wz=0}else{wy=K('wy',wy,fast);wz=K('wz',wz,fast)}
  twist=K('tw',twist,fast);lean=K('ln',lean,12);fwd=K('fw',fwd,fast);crouch=K('cr',crouch,14);st=K('st',st,12);nod=K('nd',nod,14);
  const hit=e.hitT>0?Math.min(1,e.hitT/.14):0,flinch=K('fl',hit,30);
  // 腿：摆动腿抬膝，支撑腿伸直，脚掌尽量贴地；站桩时前后分腿
  const hL=sn*gait.stride*wb+(.08+.3*st)*idle+.3*st*wb*0,hR=-sn*gait.stride*wb+(-.06-.26*st)*idle;
  const kL=-(.08+.25*st+Math.pow(Math.max(0,cs),1.5)*1.05*wb),kR=-(.08+.35*st+Math.pow(Math.max(0,-cs),1.5)*1.05*wb);
  u.legL.rotation.z=hL;u.legR.rotation.z=hR;u.legL.userData.k.rotation.z=kL;u.legR.userData.k.rotation.z=kR;
  if(u.legL.userData.an){u.legL.userData.an.rotation.z=clamp(-(hL+kL)*.8,-.6,.6);u.legR.userData.an.rotation.z=clamp(-(hR+kR)*.8,-.6,.6)}
  u.legL.rotation.x=.04+.07*st;u.legR.rotation.x=-.04-.07*st;
  // 手臂：走路时和腿反向摆，肘部随摆动弯曲；持武器的手摆得少
  const armW=motion?.active?0:e.kind==='rage'?.4:.28;
  const freeArmWalk=motion?.active?0:wb;
  u.aL.a.rotation.z=rL-sn*.5*freeArmWalk+br*.03*idle;u.aR.a.rotation.z=rR+sn*armW*wb+br*.03*idle;
  u.aL.s.rotation.y=sL;u.aR.s.rotation.y=sR;
  u.aL.f.rotation.z=eL+.35*freeArmWalk*Math.max(0,sn);u.aR.f.rotation.z=eR+.3*freeArmWalk*Math.max(0,-sn);
  u.aL.a.rotation.x=.1+.06*wb+.15*flinch;u.aR.a.rotation.x=-.1-.06*wb-.15*flinch;
  if(e.kind==='tryn'&&motion&&!motion.active){u.aR.a.rotation.z=-.28+sn*.07*wb;u.aR.f.rotation.z=.12;}
  // 身体：髋部随步伐侧摆、上下起伏；上半身与髋部反向扭转，呼吸起伏
  u.body.rotation.set(sn*.05*wb+Math.sin(G.t*.8)*.015*idle,twist*.45,-lean);
  u.body.position.x=fwd;u.body.position.y=crouch+wb*(-gait.bob*Math.cos(2*ph)-2);
  if(u.up){u.up.rotation.set(-sn*.03*wb,twist*.55-sn*.15*wb,-.06*wb+.2*flinch+(stun?.08:0));u.up.position.y=u.W+br*1.6*idle-wb*2;
   const sb=1+br*.012*idle;u.up.scale.set(1,1,sb)}
  // 头：看向攻击目标或附近的对手，攻击时点头，受击后仰，眩晕时晃
  if(u.head){let rel=0;const tg=e.intent&&e.intent.type==='attack'?e.intent.target:enemyHero(e);
   if(tg&&tg.alive&&(tg.type==='tower'||tg.seen||tg.team===G.player.team)&&dist(tg,e)<1100){rel=Math.atan2(tg.y-e.y,tg.x-e.x)-e.face;rel=clamp(Math.atan2(Math.sin(rel),Math.cos(rel)),-.8,.8)}
   const hy=K('hy',clamp(-rel-u.body.rotation.y-(u.up?u.up.rotation.y:0),-.9,.9),7);
   u.head.rotation.set(stun?Math.sin(G.t*9)*.22:Math.sin(G.t*.7)*.04*idle,hy,nod+.3*flinch+.04*wb*Math.cos(2*ph)+br*.02*idle)}
  // 武器跟着右手走
  if(u.wp){if(u.wpOff)u.wp.position.copy(handPos(u)).add(u.wpOff);
   u.wp.rotation.y=wy;u.wp.rotation.z=wz}
  let dy=yaw-(u.yaw===undefined?yaw:u.yaw);dy=Math.atan2(Math.sin(dy),Math.cos(dy));const sp=an&&an.k==='spin';u.yaw=sp?yaw:(u.yaw===undefined?yaw:u.yaw)+dy*Math.min(1,dt*16);
  m.rotation.y=sp?yaw:u.yaw;
  finishHeroMotion(e,u,m,motion,dt);
  heroInd(e,m,u);
 }else{m.scale.set(hb,hb,hb);const s=an?Math.sin(Math.PI*ap):0;u.body.position.y=e.moving?Math.abs(Math.sin(G.t*13+e.y))*7:0;u.body.position.x=s*(e.kind==='melee'?34:-14);u.body.rotation.z=-.3*s;if(u.arm)u.arm.rotation.z=an?2.6*s:.3;
  // 小兵转身也补间，挤兵时不再原地抖头
  let dy=yaw-(u.yaw===undefined?yaw:u.yaw);dy=Math.atan2(Math.sin(dy),Math.cos(dy));u.yaw=(u.yaw===undefined?yaw:u.yaw)+dy*Math.min(1,dt*12);m.rotation.y=u.yaw}
}
// 英雄身上的持续状态：范围光环、护盾、格挡、锁血、强化普攻
function ind(m,u,key,on,mk){let o=u['_i'+key];if(!on){if(o)o.visible=false;return null}
 if(!o){o=u['_i'+key]=new THREE.Group();mk(o);m.add(o)}o.visible=true;o.scale.setScalar(1/(m.scale.x||1));o.rotation.y=-m.rotation.y;return o}
function auraRing(o,R,c){const g=P(GEO.uring,basic(c,.9),0,9,0,o);g.scale.set(R,1,R);o.userData.ring=g;
 const d=P(geo('disc',()=>flat(new THREE.CircleGeometry(1,40))),basic(c,.13),0,6,0,o);d.scale.set(R,1,R);o.userData.disc=d;
 const sp=new THREE.Group();o.add(sp);const sg=geo('auraSeg',()=>flat(new THREE.RingGeometry(.9,.97,10,1,0,.5)));for(let i=0;i<8;i++){const q=P(sg,basic(c,.75),0,11,0,sp);q.scale.set(R,1,R);q.rotation.y=i*Math.PI/4}o.userData.spin=sp}
function heroInd(e,m,u){const t=G.t,pulse=.5+.5*Math.sin(t*6);
 // 莫德凯撒被动黑暗升腾、雷克顿大招：375 码持续伤害光环
 let o=ind(m,u,'dr',e.alive&&e.dr>0,o=>auraRing(o,375,0x7dffb0));if(o){o.userData.spin.rotation.y=t*1.6;o.userData.ring.material.opacity=.6+.35*pulse;o.userData.disc.material.opacity=.08+.08*pulse}
 o=ind(m,u,'ult',e.alive&&e.ult>0,o=>auraRing(o,375,0xff8a3c));if(o){o.userData.spin.rotation.y=-t*2;o.userData.ring.material.opacity=.6+.35*pulse;o.userData.disc.material.opacity=.08+.08*pulse}
 // 护盾（莫德凯撒 W）：半透明罩子
 o=ind(m,u,'sh',e.alive&&e.shield>0,o=>{const b=P(sph(1),basic(0xbfffe0,.18),0,150,0,o);b.scale.set(120,170,120);o.userData.b=b});if(o)o.userData.b.material.opacity=.12+.1*pulse;
 // 菲奥娜格挡：白色罩子 + 地面圈
 o=ind(m,u,'pa',e.alive&&e.parry>0,o=>{const b=P(sph(1),basic(0xe8f6ff,.3),0,150,0,o);b.scale.set(110,160,110);o.userData.b=b;const g=P(GEO.uring,basic(0xe8f6ff,.95),0,9,0,o);g.scale.set(120,1,120)});if(o)o.userData.b.material.opacity=.2+.15*pulse;
 // 泰达米尔锁血：红色光柱
 o=ind(m,u,'ud',e.alive&&e.ud>0,o=>{const c=P(geo('pil',()=>new THREE.CylinderGeometry(90,90,600,20,1,true)),basic(0xff3b2b,.25),0,300,0,o);c.scale.set(1.1,.7,1.1);o.userData.c=c;const g=P(GEO.uring,basic(0xff3b2b,.9),0,9,0,o);g.scale.set(110,1,110)});
 if(o){o.userData.c.material.opacity=.15+.15*pulse;o.userData.c.position.y=210}
 // 亚托克斯大招：脚下暗红光环
 o=ind(m,u,'we',e.alive&&e.we>0,o=>{const g=P(GEO.uring,basic(0xff3b3b,.9),0,9,0,o);g.scale.set(130,1,130);const d=P(geo('disc',()=>flat(new THREE.CircleGeometry(1,40))),basic(0xff3b3b,.2),0,6,0,o);d.scale.set(130,1,130);o.userData.d=d});
 if(o)o.userData.d.material.opacity=.12+.12*pulse;
 // 强化普攻就绪：脚下小圈 + 武器方向一点光
 const emp=e.kind==='garen'&&e.gq>0?0xffe9a1:e.kind==='rage'&&e.wBuff>0?(e.wEmp?0xff8a3c:0xffffff):e.kind==='bleed'&&e.wBuff>0?0xcfd8e3:e.kind==='wm'&&e.jw>0?0xffbd54:e.kind==='duel'&&e.fe>0?0xffe37a:e.kind==='blade'&&e.pasT<=0?0xff3b3b:0;
 o=ind(m,u,'emp',e.alive&&!!emp,o=>{const g=P(GEO.uring,basic(0xffffff,.9),0,10,0,o);g.scale.set(95,1,95);o.userData.g=g;const s2=P(sph(14),basic(0xffffff,.8),70,150,40,o);o.userData.s=s2});
 if(o){const k=95+12*pulse;o.userData.g.scale.set(k,1,k);o.userData.g.material.color.setHex(emp);o.userData.s.material.color.setHex(emp);o.userData.s.visible=false}}
function atkC(e){const E=t=>t*t*(3-2*t);
 if(e.wind>0)return -E(clamp(1-e.wind/e.windD,0,1));
 if(e.swing>0){const n=e.swingN||1;let p=clamp(1-e.swing/(e.swingD||.3),0,.999);if(n>1){const q=p*n;e._seg=Math.floor(q);p=q-e._seg;return p<.3?-E(p/.3)*.8:p<.6?-.8+1.8*E((p-.3)/.3):1-E((p-.6)/.4)}
  e._seg=0;return p<.3?-1+2*E(p/.3):1-E((p-.3)/.7)}
 if(e.anim&&e.anim.k==='atk'){const p=e.anim.t/e.anim.d;return p<.25?-E(p/.25):p<.5?-1+2*E((p-.25)/.25):1-E((p-.5)/.5)}
 e._seg=0;return 0}
// 缩圈：黄色光墙（下浓上淡、呼吸闪烁）+ 圈外地面泛黄 + 地上白线标出下一圈
function stormRing(m,R,w){if(m.userData.R===R)return;m.userData.R=R;m.geometry.dispose();m.geometry=flat(new THREE.RingGeometry(Math.max(1,R-w),R,180))}
function stormRender(){const s=G.storm;
 if(!V.storm){if(!s)return;const g=new THREE.Group();scene.add(g);
  const cv=document.createElement('canvas');cv.width=2;cv.height=64;const x=cv.getContext('2d'),gr=x.createLinearGradient(0,0,0,64);
  gr.addColorStop(0,'rgba(255,214,70,0)');gr.addColorStop(.6,'rgba(255,204,60,.45)');gr.addColorStop(1,'rgba(255,190,40,1)');x.fillStyle=gr;x.fillRect(0,0,2,64);
  const wg=new THREE.CylinderGeometry(1,1,1,180,1,true);wg.translate(0,.5,0);
  const wall=new THREE.Mesh(wg,new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv),transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));g.add(wall);
  const out=P(flat(new THREE.RingGeometry(1,60,180)),basic(0xffc83a,.12),0,7,0,g);
  const edge=P(new THREE.BufferGeometry(),basic(0xffd23c,.95),0,9,0,g),nxt=P(new THREE.BufferGeometry(),basic(0xffffff,.7),0,9,0,g);
  V.storm={g,wall,out,edge,nxt}}
 const v=V.storm;v.g.visible=!!s;if(!s)return;
 const R=Math.round(s.r),pulse=.5+.5*Math.sin(G.t*3.2);
 v.g.position.set(STORM.c.x,0,STORM.c.y);
 v.wall.scale.set(R,300+80*pulse,R);v.wall.material.opacity=.5+.3*pulse;
 v.out.scale.set(R,1,R);v.out.material.opacity=.09+.06*pulse;
 stormRing(v.edge,R,40);v.nxt.visible=s.next<R-5;if(v.nxt.visible)stormRing(v.nxt,Math.round(s.next),16)}
function render(dt){if(V.envAnim)V.envAnim(dt);
 const p=G.player,c=V.cam;
 if(c.lock||V.space){if(p.alive||c.lock){
c.x=p.x;c.z=p.y+40}}
 else if(V.mouse.inside&&!mmPoint()){const e=24,sp=2600*dt;if(V.mouse.x<e)c.x-=sp;if(V.mouse.x>V.w-e)c.x+=sp;if(V.mouse.y<e)c.z-=sp;if(V.mouse.y>V.h-e)c.z+=sp}
 c.x=clamp(c.x,0,9400);c.z=clamp(c.z,400,9700);
 V.sun.target.position.set(c.x,0,c.z);V.sun.position.set(c.x-1100,2600,c.z+1500);V.sun.target.updateMatrixWorld();
 let sx=0,sz=0;if(V.shake>.3){sx=rnd(-1,1)*V.shake;sz=rnd(-1,1)*V.shake;V.shake*=Math.exp(-dt*16)}else V.shake=0;
 camera.position.set(c.x+sx,2380*c.zoom,c.z+1600*c.zoom+sz);camera.lookAt(c.x+sx,0,c.z+sz);camera.updateMatrixWorld();
 updMouseWorld();
 const live=new Set();
 for(const e of G.ents){syncEnt(e,dt);live.add(e._m)}
 for(let i=dyn.children.length-1;i>=0;i--){const ch=dyn.children[i],u=ch.userData;if(live.has(ch)||u.proj)continue;
  if(u.ent&&u.ent.type==='minion'&&ch.visible&&!(u.die>=.9)){u.die=(u.die||0)+dt;const k=Math.min(1,u.die/.3);ch.rotation.z=-1.35*k*k;ch.position.y=u.die>.4?-(u.die-.4)*260:0;continue}
  dyn.remove(ch)}
 // 飞行物
 for(const pr of G.projs){if(!pr._m){pr._m=new THREE.Mesh(sph(pr.tower?26:pr.big?20:13),basic(pr.tower?0xfff2b0:TEAM_HEX[pr.src.team],1));pr._m.userData.proj=pr;dyn.add(pr._m)}pr._m.position.set(pr.x,pr.h,pr.y)}
 for(let i=dyn.children.length-1;i>=0;i--){const ch=dyn.children[i];if(ch.userData.proj&&ch.userData.proj.dead)dyn.remove(ch)}
 // 蓄力预警圈
 for(const d of G.delayed){if(d.hide)continue;if(!d._m){d._m=new THREE.Group();const col=d.vivid?(d.team===p.team?0xffd45e:0xff4a3a):d.team===p.team?0x7fc4ff:0xff6e6e;
   if(d.shape){d._m.rotation.y=-d.ang;const sw=basic(0xffe37a,.45);
    if(d.shape==='trap'){const sh=new THREE.Shape();sh.moveTo(0,-d.w0/2);sh.lineTo(d.len,-d.w/2);sh.lineTo(d.len,d.w/2);sh.lineTo(0,d.w0/2);sh.lineTo(0,-d.w0/2);d._a=P(flat(new THREE.ShapeGeometry(sh)),basic(col,.2),0,0,0,d._m);
     if(d.vivid){d._p=P(flat(new THREE.ShapeGeometry(sh)),basic(col,.5),0,1,0,d._m);   // 梯形从瑟提身前逐渐长满
      const pts=[[0,-d.w0/2],[d.len,-d.w/2],[d.len,d.w/2],[0,d.w0/2]].map(q=>new THREE.Vector3(q[0],q[1],0)),lg=new THREE.BufferGeometry().setFromPoints(pts.concat([pts[0]]));lg.rotateX(-Math.PI/2);
      const ln=new THREE.Line(lg,new THREE.LineBasicMaterial({color:0xffffff}));ln.position.y=3;d._m.add(ln);
      if(d.core)P(flat(new THREE.PlaneGeometry(d.len,d.core)),basic(0xffe37a,.55),d.len/2,2,0,d._m)}}
    else if(d.shape==='rect'){d._a=P(flat(new THREE.PlaneGeometry(d.len,d.w)),basic(col,.2),d.len/2,0,0,d._m);if(d.s0)P(flat(new THREE.PlaneGeometry(d.len-d.s0,d.w)),sw,(d.len+d.s0)/2,1,0,d._m)}
    else if(d.shape==='cone'){d._a=P(flat(new THREE.CircleGeometry(d.r,24,-d.half,d.half*2)),basic(col,.2),0,0,0,d._m);P(flat(new THREE.RingGeometry(d.s0,d.r,24,1,-d.half,d.half*2)),sw,0,1,0,d._m)}
    else{d._a=P(flat(new THREE.CircleGeometry(d.r,40)),basic(col,.2),d.ox,0,0,d._m);P(flat(new THREE.CircleGeometry(d.sr,28)),sw,d.ox,1,0,d._m)}}
   else{d._a=P(flat(new THREE.RingGeometry(d.inner,d.r,64)),basic(col,.2),0,0,0,d._m);d._b=P(flat(new THREE.RingGeometry(d.r-10,d.r,64)),basic(col,.95),0,1,0,d._m);
   P(flat(new THREE.RingGeometry(d.inner-6,d.inner,48)),basic(col,.6),0,1,0,d._m)}scene.add(d._m);V.tele.push({m:d._m,d})}
  d._m.position.set(d.x,8,d.y);{const pr=1-d.t/d.total;d._a.material.opacity=(d.vivid?.3:.15)+.4*pr;if(d._p){const k=Math.max(.02,pr);d._p.scale.set(k,1,k)}}const vis=!d.follow||d.follow.team===p.team||d.follow.seen;d._m.visible=vis}
 V.tele=V.tele.filter(t=>{if(t.d.dead||t.d.t<=0){scene.remove(t.m);return false}return true});
 // 特效
 for(const o of G.fxq)spawnFx(o);G.fxq.length=0;
 V.fx=V.fx.filter(f=>{f.t+=dt;if(f.t>=f.life){scene.remove(f.m);f.m.material.dispose();return false}f.upd(f.t/f.life);return true});
 // 草丛：自己在里面时变透明
 BUSH.forEach((b,i)=>{V.bushMat[i].opacity=p.alive&&p.bush===i?.45:1});
 const hv=pointerTarget();
 V.hover=hv;V.hoverRing.visible=!!hv;if(hv){V.hoverRing.position.set(hv.x,8,hv.y);const s=hv.r+34;V.hoverRing.scale.set(s,1,s)}
 updVitals();
 if(!V.skRing){V.skRing=P(GEO.uring2,basic(0x7fc4ff,.7),0,7,0,scene);V.skRing.visible=false}
 {const k=V.skHover,r=k===undefined||k===null?0:k==='d'?400:k==='f'?600:(SRNG[p.kind]||[])[k]||0;V.skRing.visible=p.alive&&r>0;if(r){V.skRing.position.set(p.x,7,p.y);V.skRing.scale.set(r,1,r)}}
 V.aaRing.visible=G.amove&&p.alive;if(V.aaRing.visible){V.aaRing.position.set(p.x,6,p.y);const s=atkRange(p)+p.r;V.aaRing.scale.set(s,1,s)}
 $('gl').style.cursor=G.amove?'crosshair':hv?'pointer':'default';
 stormRender();
 renderer.render(scene,camera);
 drawOverlay();
}
function updVitals(){if(!V.vitM){V.vitM=[];const g=geo('vit',()=>flat(new THREE.RingGeometry(.92,1.5,14,1,-Math.PI/5,Math.PI/2.5)));for(let i=0;i<4;i++){const m=new THREE.Mesh(g,basic(0x9fe8ff,.85));m.visible=false;scene.add(m);V.vitM.push(m)}}
 let n=0;for(const h of [G.player,G.ai]){const v=h.kind==='duel'&&h.alive&&h.vit;if(!v||!v.t.alive||!(v.t.team===G.player.team||v.t.seen))continue;
  for(const sd of v.sides){if(n>=4)break;const m=V.vitM[n++],R=(v.t.r+85)*(1+.07*Math.sin(G.t*8));m.visible=true;m.scale.set(R,1,R);m.position.set(v.t.x,14,v.t.y);m.rotation.y=-sd*Math.PI/2;
   m.material.color.setHex(v.act>0?0x6a7a88:v.ult?0xffe37a:0x9fe8ff);m.material.opacity=v.act>0?.45:1}}
 for(;n<4;n++)V.vitM[n].visible=false}
function obar(x,y,w,h,f,col,lag){octx.fillStyle='rgba(0,0,0,.75)';octx.fillRect(x-1,y-1,w+2,h+2);f=clamp(f,0,1);if(lag>f){octx.fillStyle='#ffc93c';octx.fillRect(x+w*f,y,w*(Math.min(1,lag)-f),h)}octx.fillStyle=col;octx.fillRect(x,y,w*f,h)}
function drawOverlay(){
 const c=octx,p=G.player;c.setTransform(V.dpr,0,0,V.dpr,0,0);c.clearRect(0,0,V.w,V.h);c.textAlign='center';
 for(const e of G.ents){if(!e.alive)continue;if(e.team!==p.team&&!e.seen&&e.type!=='tower')continue;
  if(e.type==='minion'){const s=proj(e.x,e.kind==='cannon'?150:160,e.y);obar(s.x-22,s.y,44,4,e.hp/e.maxHp,TEAM_COL[e.team],e.hpLag/e.maxHp);
   if(V.lh&&e.team!==p.team&&p.alive){const hd=(AD(p)+(p.minionDmg||0))*100/(100+(e.armor||0)*(e.shredT>0?1-e.shred:1));
    if(e.hp<=hd){c.strokeStyle='#ffe37a';c.lineWidth=2.5;c.strokeRect(s.x-24.5,s.y-3.5,49,9);c.fillStyle='#ffe37a';c.beginPath();c.moveTo(s.x-7,s.y-15);c.lineTo(s.x+7,s.y-15);c.lineTo(s.x,s.y-7);c.fill()}
    else if(hd<e.maxHp){c.fillStyle='rgba(255,255,255,.9)';c.fillRect(s.x-22+44*hd/e.maxHp-.5,s.y-1,1.5,6)}}
   if(e.bleed){c.fillStyle='#e5383b';for(let i=0;i<e.bleed.s;i++)c.fillRect(s.x-14+i*6,s.y+7,4,4)}}
  else if(e.type==='tower'){const s=proj(e.x,560,e.y);obar(s.x-60,s.y,120,8,e.hp/e.maxHp,TEAM_COL[e.team],e.hpLag/e.maxHp);
   if(e.target&&e.target.alive){const a=proj(e.x,440,e.y),b=proj(e.target.x,90,e.target.y);c.strokeStyle=e.target.type==='hero'?'rgba(255,60,60,.9)':'rgba(255,255,255,.2)';c.lineWidth=e.target.type==='hero'?2.5:1;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke()}}
  else{const s=proj(e.x,e.ult>0?350:300,e.y),w=118,x=s.x-w/2,y=s.y-20;
   c.fillStyle='rgba(0,0,0,.8)';c.fillRect(x-22,y-2,w+24,19);
   if(e.hpLag>e.hp){c.fillStyle='#ffc93c';c.fillRect(x+w*clamp(e.hp/e.maxHp,0,1),y,w*clamp((e.hpLag-e.hp)/e.maxHp,0,1),10)}
   c.fillStyle=e.isPlayer?'#4fd17c':'#e5484d';c.fillRect(x,y,w*clamp(e.hp/e.maxHp,0,1),10);
   c.fillStyle='rgba(0,0,0,.55)';for(let v=100;v<e.maxHp;v+=100)c.fillRect(x+w*v/e.maxHp,y,1,v%1000===0?10:5);
   if(e.kind==='rage'){c.fillStyle=e.rage>=50?'#ff8a3c':'#a8663a';c.fillRect(x,y+12,w*e.rage/100,4)}else if(e.maxMp){c.fillStyle='#4a8dff';c.fillRect(x,y+12,w*e.mp/e.maxMp,4)}
   else if(e.kind==='tryn'){c.fillStyle=e.fury>=50?'#ff6a3c':'#a8483a';c.fillRect(x,y+12,w*e.fury/100,4)}
   else if(e.kind==='sett'){c.fillStyle='#d7b76b';c.fillRect(x,y+12,w*clamp(e.grit/(e.maxHp*.5),0,1),4)}
   else if(e.kind==='blade'){const cd=24-12*(e.lvl-1)/17;c.fillStyle=e.pasT<=0?'#ff3b3b':'#7a2a2a';c.fillRect(x,y+12,w*clamp(1-e.pasT/cd,0,1),4)}
   else{c.fillStyle=e.dr>0?'#7dffb0':'#4f8f78';c.fillRect(x,y+12,w*clamp(e.pot/(e.maxHp*.3),0,1),4)}
   if(e.shield>0){const sw2=w*Math.min(1,e.shield/e.maxHp);c.fillStyle='#f2f6fa';c.fillRect(Math.min(x+w*clamp(e.hp/e.maxHp,0,1),x+w-sw2),y,sw2,4)}
   c.fillStyle='#fff';c.font='bold 12px sans-serif';c.fillText(e.lvl,x-11,y+10);
   let st=e.silence>0?'沉默':e.stun>0?'眩晕':e.slow>0?'减速':e.recall>0?'回城中':'';if(e.mockT>0)st+=' 攻击力降低';if(e.ignite)st+=' 点燃';if(e.shredT>0&&e.type==='hero')st+=' 破甲';
   if(st){c.font='bold 13px sans-serif';c.fillStyle='#000';c.fillText(st,s.x+1,y-7);c.fillStyle='#ffe37a';c.fillText(st,s.x,y-8)}
   if(e.bleed){for(let i=0;i<5;i++){c.fillStyle=i<e.bleed.s?'#e5383b':'rgba(0,0,0,.6)';c.beginPath();c.arc(s.x-24+i*12,y+25,4.5,0,7);c.fill()}}
   if(e.might>0){c.fillStyle='#ff5d5d';c.font='bold 12px sans-serif';c.fillText('血怒 '+e.might.toFixed(1),s.x,y+42)}
   if(e.we>0){c.fillStyle='#ff5a4a';c.font='bold 12px sans-serif';c.fillText('灭世 '+Math.ceil(e.we),s.x,y+30)}
   if(e.dr>0){c.fillStyle='#7dffb0';c.font='bold 12px sans-serif';c.fillText('黑暗升腾 '+Math.ceil(e.dr),s.x,y+30)}else if(e.drS>0){c.fillStyle='#7dffb0';for(let i=0;i<e.drS;i++)c.fillRect(s.x-12+i*10,y+24,7,5)}
   if(e.ud>0){c.font='bold 13px sans-serif';c.fillStyle='#ff5a4a';c.fillText('不灭 '+e.ud.toFixed(1),s.x,y+30)}
   if(e.kind==='wm'){c.font='bold 12px sans-serif';if(e.ce>0){c.fillStyle='#cfe8ff';c.fillText('反击 '+e.ce.toFixed(1)+(e.ceN?' ×'+e.ceN:''),s.x,y+30)}else if(e.jr>0){c.fillStyle='#ffd27a';c.fillText('宗师 '+Math.ceil(e.jr),s.x,y+30)}
    if(e.jS>0){c.fillStyle='#ffd27a';for(let i=0;i<e.jS;i++)c.fillRect(s.x-31+i*8,y+(e.ce>0||e.jr>0?36:24),6,4)}}
   if(e.kind==='duel'){c.font='bold 12px sans-serif';if(e.parry>0){c.fillStyle='#cfeeff';c.fillText('格挡',s.x,y+30)}else if(e.fe>0){c.fillStyle='#ffe37a';c.fillText('连刺 '+e.fe,s.x,y+30)}}
   if(e.ult>0){c.fillStyle='#ff8a3c';c.font='bold 12px sans-serif';c.fillText('暴君 '+Math.ceil(e.ult),s.x,y+(e.bleed?42:30))}}}
 c.font='bold 17px sans-serif';
 for(const t of G.texts){const s=proj(t.x,t.h,t.y);c.globalAlpha=clamp(t.t*2.5,0,1);c.fillStyle='#000';c.fillText(t.txt,s.x+1,s.y+1);c.fillStyle=t.col;c.fillText(t.txt,s.x,s.y)}
 c.globalAlpha=1;
 // 比分
 c.fillStyle='rgba(10,16,22,.82)';c.fillRect(V.w/2-190,0,380,32);c.font='bold 15px sans-serif';
 c.textAlign='right';c.fillStyle=TEAM_COL[0];c.fillText('你 '+p.kills+' 杀 · '+p.cs+' 刀',V.w/2-40,21);
 c.textAlign='left';c.fillStyle=TEAM_COL[1];c.fillText(G.ai.kills+' 杀 · '+G.ai.cs+' 刀 电脑',V.w/2+40,21);
 c.textAlign='center';c.fillStyle='#e6edf3';c.fillText(fmt(G.t),V.w/2,21);
 let hy=48;
 if(G.mode==='zone'){const s=G.storm,lab=!s?'缩圈 '+fmt(Math.max(0,STORM.start-G.t)):s.left<=0?'最终圈':(s.shrinking?'缩圈中 ':'下次缩圈 ')+fmt(s.left);
  c.fillStyle='rgba(10,16,22,.82)';c.fillRect(V.w/2-70,32,140,24);c.font='bold 14px sans-serif';c.fillStyle=s?'#ffd23c':'#c9b27a';c.fillText(lab,V.w/2,49);hy=72}
 if(!V.cam.lock){c.font='12px sans-serif';c.fillStyle='#93a4b5';c.fillText('镜头已解锁（Y 锁定，空格回到英雄）',V.w/2,hy)}
 // 小地图
 const ms=Math.min(190,V.h*.26),mx=V.w-ms-10,my=V.w>=1250?V.h-ms-10:40,k=ms/10000,X=x=>mx+(x+300)*k,Y=y=>my+(y+150)*k;V.mm={mx,my,ms,k};
 c.fillStyle='rgba(10,20,16,.9)';c.fillRect(mx,my,ms,ms);c.strokeStyle='#8a733f';c.lineWidth=1;c.strokeRect(mx+.5,my+.5,ms,ms);
 c.lineCap='round';c.lineJoin='round';c.strokeStyle='#2f7fae';c.lineWidth=6;c.beginPath();c.moveTo(X(2010),Y(1960));c.lineTo(X(6500),Y(6450));c.stroke();
 c.strokeStyle='#7a6a4c';c.lineWidth=HW*2*k;c.beginPath();PATH.forEach((q,i)=>i?c.lineTo(X(q[0]),Y(q[1])):c.moveTo(X(q[0]),Y(q[1])));c.stroke();
 c.fillStyle='#7a6a4c';c.beginPath();c.arc(X(POCKET[0].x),Y(POCKET[0].y),POCKET[0].r*k,0,7);c.fill();
 c.fillStyle='#4fae54';for(const bs of BUSH){const q=ptAt(bs,HW-120);c.beginPath();c.arc(X(q.x),Y(q.y),4,0,7);c.fill()}
 for(const e of G.ents){if(!e.alive||(e.team!==p.team&&!e.seen&&e.type!=='tower'))continue;c.fillStyle=TEAM_COL[e.team];const ex=X(e.x),ey=Y(e.y);
  if(e.type==='hero'){c.beginPath();c.arc(ex,ey,5,0,7);c.fill();c.strokeStyle='#fff';c.lineWidth=1;c.stroke()}else{const s=e.type==='tower'?7:2.5;c.fillRect(ex-s/2,ey-s/2,s,s)}}
 if(G.storm){const s=G.storm;c.strokeStyle='#ffd23c';c.lineWidth=2;c.beginPath();c.arc(X(STORM.c.x),Y(STORM.c.y),s.r*k,0,7);c.stroke();
  if(s.next<s.r-5){c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=1;c.setLineDash([3,3]);c.beginPath();c.arc(X(STORM.c.x),Y(STORM.c.y),s.next*k,0,7);c.stroke();c.setLineDash([])}}
 c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=1;const vw=3300*V.cam.zoom*k,vh=1900*V.cam.zoom*k;c.strokeRect(X(V.cam.x)-vw/2,Y(V.cam.z)-vh/2,vw,vh);
 // 提示
 if(G.announce){c.globalAlpha=clamp(G.announce.t,0,1);c.font='28px '+getComputedStyle(document.body).getPropertyValue('--display');c.fillStyle='#000';c.fillText(G.announce.txt,V.w/2+2,92);c.fillStyle='#f2c14e';c.fillText(G.announce.txt,V.w/2,90);c.globalAlpha=1}
 if(p.recall>0){const w=260,x=V.w/2-w/2,y=V.h*.62;obar(x,y,w,12,1-p.recall/8,'#7fd4ff');c.font='bold 13px sans-serif';c.fillStyle='#fff';c.fillText('回城中 '+p.recall.toFixed(1),V.w/2,y-6)}
 if(G.realm&&p.realm){c.fillStyle='rgba(10,50,40,.3)';c.fillRect(0,0,V.w,V.h);c.fillStyle='#7dffb0';c.font='bold 18px sans-serif';c.fillText('幽冥领域 '+G.realm.t.toFixed(1),V.w/2,64)}
 if(G.storm&&p.alive&&p.stormOut>0){const a=.35+.2*Math.sin(G.t*8),gr=c.createRadialGradient(V.w/2,V.h/2,Math.min(V.w,V.h)*.3,V.w/2,V.h/2,Math.max(V.w,V.h)*.7);
  gr.addColorStop(0,'rgba(255,200,40,0)');gr.addColorStop(1,'rgba(255,190,30,'+a+')');c.fillStyle=gr;c.fillRect(0,0,V.w,V.h);
  c.font='bold 18px sans-serif';c.fillStyle='#000';c.fillText('在圈外！每秒 -'+Math.round(G.storm.dps*100)+'% 生命',V.w/2+1,V.h*.3+1);c.fillStyle='#ffd23c';c.fillText('在圈外！每秒 -'+Math.round(G.storm.dps*100)+'% 生命',V.w/2,V.h*.3)}
 if(!p.alive){c.fillStyle='rgba(20,0,0,.4)';c.fillRect(0,0,V.w,V.h);c.fillStyle='#fff';c.font='30px sans-serif';c.fillText('阵亡，'+Math.ceil(p.resp)+' 秒后复活',V.w/2,V.h*.4)}
 const paused=G.paused&&!G.over&&$('menu').classList.contains('hidden');
 $('pauseM').classList.toggle('hidden',!paused);
 $('pauseBtn').classList.toggle('on',paused);
}
