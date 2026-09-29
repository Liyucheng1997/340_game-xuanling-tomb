import * as T from 'three';

export function buildWorld(scene) {
  let seed = 340; const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const obstacles = [], flames = [], seals = [], traps = [];
  function texture() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const ctx = c.getContext('2d');
    ctx.fillStyle = '#737870'; ctx.fillRect(0,0,256,256);
    for(let i=0;i<6500;i++){ const v=55+rand()*100;ctx.fillStyle=`rgba(${v},${v+4},${v},${rand()*.3})`;ctx.fillRect(rand()*256,rand()*256,rand()*5+1,rand()*3+1); }
    for(let i=0;i<14;i++){ ctx.strokeStyle='#242f2625';ctx.beginPath();let x=rand()*256,y=rand()*256;ctx.moveTo(x,y);for(let j=0;j<5;j++){x+=rand()*30-15;y+=rand()*30;ctx.lineTo(x,y);}ctx.stroke(); }
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;return tex;
  }
  const stoneTex=texture();
  const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.86,...extra});
  const stone=mat(0x657168,{map:stoneTex}),dark=mat(0x36433c,{map:stoneTex}),edge=mat(0x818774,{map:stoneTex});
  const bronze=mat(0x77764b,{metalness:.65,roughness:.47}),gold=mat(0xc7a65b,{metalness:.65,roughness:.36});
  const teal=mat(0x4b9480,{emissive:0x2ba18f,emissiveIntensity:.55}),wood=mat(0x3c2e22),black=mat(0x172421);
  const boxGeo=new T.BoxGeometry(1,1,1),sphereGeo=new T.SphereGeometry(1,12,10);
  function mesh(geo,material,x=0,y=0,z=0,parent=scene){const m=new T.Mesh(geo,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
  function box(x,y,z,w,h,d,m=stone,parent=scene){const o=mesh(boxGeo,m,x,y,z,parent);o.scale.set(w,h,d);return o;}
  function sphere(x,y,z,sx,sy,sz,m=stone,parent=scene){const o=mesh(sphereGeo,m,x,y,z,parent);o.scale.set(sx,sy,sz);return o;}
  function cylinder(x,y,z,rt,rb,h,m=stone,n=12,parent=scene){return mesh(new T.CylinderGeometry(rt,rb,h,n),m,x,y,z,parent);}
  function ring(x,y,z,r,t,m=bronze,parent=scene){const o=mesh(new T.TorusGeometry(r,t,8,64),m,x,y,z,parent);o.rotation.x=-Math.PI/2;return o;}
  function line(points,m=bronze,r=.035,parent=scene){const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));return mesh(new T.TubeGeometry(curve,24,r,6,false),m,0,0,0,parent);}
  function obstacle(x,z,w,d){obstacles.push({x,z,w,d});}
  function batch(items,material){const inst=new T.InstancedMesh(boxGeo,material,items.length);const o=new T.Object3D();items.forEach((it,i)=>{o.position.set(it.x,it.y,it.z);o.rotation.set(0,it.a||0,0);o.scale.set(it.w,it.h,it.d);o.updateMatrix();inst.setMatrixAt(i,o.matrix);inst.setColorAt(i,new T.Color().setScalar(.75+rand()*.4));});inst.receiveShadow=true;inst.castShadow=true;scene.add(inst);}
  // Cutaway burial hall. Real joints between each slab catch warm, grazing light.
  box(0,-.4,-2,29,.65,40,dark);
  const tiles=[];for(let x=-13;x<=13;x+=2)for(let z=-20;z<=16;z+=2)tiles.push({x,y:-.055+rand()*.025,z,w:1.95,h:.2,d:1.95});batch(tiles,stone);
  for(const x of [-13.65,13.65]){box(x,.25,-2,.5,.6,39,edge);box(x,1.05,-2,.35,.22,39,bronze);}
  const bricks=[];for(let row=0;row<9;row++)for(let x=-14;x<=14;x+=2)bricks.push({x:x+(row%2)*.5,y:.43+row*.82,z:-22,w:1.95,h:.78,d:.9});
  // Low right wall keeps the playable floor readable; the left wall is a dramatic silhouette.
  for(let row=0;row<5;row++)for(let z=-20;z<=16;z+=2)bricks.push({x:-14.3,y:.43+row*.82,z:z+(row%2)*.5,w:.9,h:.78,d:1.95});batch(bricks,dark);
  box(0,7.8,-22,29,.55,1.4,edge);box(0,7.34,-21.4,29,.14,.3,bronze);
  function pillar(x,z){
    box(x,.3,z,1.85,.6,1.85,dark);box(x,.66,z,1.55,.2,1.55,edge);cylinder(x,3.45,z,.51,.62,5.5,stone,10);
    for(let h of [1,1.3,5.6,5.9]){cylinder(x,h,z,.68,.68,.16,bronze,10);}
    box(x,6.45,z,1.6,.5,1.6,edge);box(x,6.78,z,1.95,.24,1.95,dark);
    for(let side=0;side<4;side++){const a=side*Math.PI/2;for(let h=1.8;h<5.5;h+=.65){const b=box(x+Math.sin(a)*.535,h,z+Math.cos(a)*.535,.2,.27,.055,bronze);b.rotation.y=a;b.rotation.z=Math.PI/4;}}
    line([[x-.4,1,z+.5],[x+.46,2,z+.3],[x+.3,3,z-.45],[x-.4,4,z-.2],[x-.4,5,z+.4]],dark,.1);obstacle(x,z,1.65,1.65);
  }
  for(const x of [-7,7])for(const z of [-16,-6,5,14])pillar(x,z);
  for(const z of [-16,-6]){box(0,7.08,z,16,.5,.85,dark);box(0,6.79,z,16,.09,.95,bronze);for(const x of [-7,7]){const b=box(x+(x<0?1:-1),6.3,z,2.5,.3,.7,edge);b.rotation.z=x<0?.65:-.65;}}
  // Monumental gate with a carved guardian mask.
  box(0,3.3,-21.38,7,6.6,.65,black);for(const x of [-3.7,3.7]){box(x,3.45,-21,1,6.9,1,edge);for(let y=1;y<6;y+=.6)box(x,y,-20.44,.6,.15,.15,bronze);}
  box(0,6.85,-21,8.7,.65,1.4,edge);box(0,7.3,-21,9.6,.25,1.75,dark);
  for(const x of [-1.8,1.8]){box(x,2.65,-20.94,3.3,5.2,.28,bronze);box(x,2.7,-20.7,2.9,4.7,.1,dark);for(let y=1;y<5;y+=.5)for(const dx of [-1,1])sphere(x+dx,y,-20.55,.06,.06,.05,gold);}
  const mask=new T.Group();mask.position.set(0,5.6,-20.4);scene.add(mask);sphere(0,0,0,1.35,1,.4,bronze,mask);sphere(0,-.2,.4,.3,.65,.32,edge,mask);
  for(const s of [-1,1]){sphere(s*.68,.03,.36,.42,.22,.14,dark,mask);sphere(s*.68,.03,.49,.19,.07,.05,teal,mask);line([[s*.2,.4,.2],[s*.7,.7,.3],[s*1.55,.7,.2],[s*1.9,1.3,0]],bronze,.18,mask);line([[s*.5,-.45,.3],[s*.9,-.85,.35],[s*1.4,-.45,.2]],bronze,.12,mask);}
  for(let i=0;i<7;i++)box((i-3)*.19,-.63,.38,.12,.28,.13,edge,mask);
  // Inlaid compass and burial dais.
  cylinder(0,.09,-8,4.35,4.45,.25,dark,64);ring(0,.23,-8,4.1,.035,gold);ring(0,.23,-8,3.75,.02,bronze);ring(0,.24,-8,2.4,.025,bronze);
  for(let i=0;i<32;i++){let a=i*Math.PI/16;const b=box(Math.sin(a)*3.94,.25,-8+Math.cos(a)*3.94,.035,.035,.16,gold);b.rotation.y=a;}
  for(let i=0;i<8;i++){let a=i*Math.PI/4;for(let j=0;j<3;j++){let b=box(Math.sin(a)*(3+j*.16),.255,-8+Math.cos(a)*(3+j*.16),.65,.04,.07,bronze);b.rotation.y=a;}}
  box(0,.4,-10,4.4,.5,6,dark);box(0,.7,-10,3.9,.15,5.5,edge);box(0,1.25,-10,2.55,1,4.4,bronze);box(0,1.25,-10,2.35,.73,4.47,dark);
  const coffinLid=new T.Group();coffinLid.position.set(0,1.95,-10);scene.add(coffinLid);box(0,0,0,2.9,.42,4.8,bronze,coffinLid);box(0,.25,0,2.45,.15,4.2,dark,coffinLid);box(0,.35,0,.7,.08,3.6,gold,coffinLid);
  for(const x of [-1.17,1.17])for(let z=-11.8;z<-8;z+=.58){const b=box(x,1.3,z,.18,.46,.28,bronze);b.rotation.z=Math.PI/4;}
  for(const z of [-11.55,-8.45]){ring(0,1.43,z,.3,.06,gold).rotation.x=0;}obstacle(0,-10,4.4,6);
  const relic=mesh(new T.OctahedronGeometry(.35),teal,0,2.75,-10);const relicLight=new T.PointLight(0x55ffd3,5,8,2);relicLight.position.copy(relic.position);scene.add(relicLight);relic.visible=false;relicLight.visible=false;
  // A pair of individually modelled stone beasts, with paws, fangs and coiled tails.
  function beast(x,z,flip){const g=new T.Group();g.position.set(x,0,z);g.rotation.y=flip;scene.add(g);box(0,.22,0,2.2,.45,3,edge,g);sphere(0,1.12,0,.72,.8,1,dark,g);sphere(0,1.6,-.65,.72,.85,.68,stone,g);sphere(0,1.47,-1.16,.58,.32,.37,edge,g);
    for(const s of [-1,1]){sphere(s*.48,.6,-.85,.3,.6,.36,stone,g);sphere(s*.48,.44,-1.2,.32,.2,.43,edge,g);for(let j=0;j<3;j++)box(s*.48+(j-1)*.17,.49,-1.5,.08,.07,.19,bronze,g);sphere(s*.68,1.2,-.6,.28,.57,.45,bronze,g);sphere(s*.35,1.9,-1.15,.15,.08,.06,teal,g);const fang=cylinder(s*.35,1.22,-1.4,.12,0,.4,edge,6,g);line([[s*.5,2,-.6],[s*.67,2.4,-.35],[s*.42,2.6,-.22]],bronze,.1,g);}
    line([[0,.95,.8],[.65,1.2,1.4],[.95,1.8,1],[.55,1.9,.85]],bronze,.15,g);for(let j=0;j<5;j++)sphere(0,1.7-j*.07,-.2+j*.27,.2,.24,.18,bronze,g);obstacle(x,z,2.2,3);}
  beast(-4.9,-13.8,Math.PI);beast(4.9,-13.8,Math.PI);
  // Side alcoves, archaeological debris and readable seal altars.
  const sealSpots=[[-10,5,'山','嵩岳印'],[10,-3,'水','沧溟印'],[-10,-16,'雷','震雷印']];
  for(let i=0;i<3;i++){const [x,z,rune,name]=sealSpots[i];box(x,.25,z,2,.5,2,dark);cylinder(x,.95,z,.63,.85,1.1,stone,8);cylinder(x,1.55,z,.88,.75,.16,bronze,8);const g=new T.Group();g.position.set(x,2.02,z);scene.add(g);const gem=mesh(new T.OctahedronGeometry(.28),gold,0,0,0,g);const halo=ring(0,0,0,.5,.025,teal,g);halo.rotation.x=.7;const light=new T.PointLight(0x8ce4b0,3,5,2);light.position.set(x,2.3,z);scene.add(light);seals.push({id:i,x,z,rune,name,group:g,light});obstacle(x,z,1.5,1.5);}
  function torch(x,z){cylinder(x,1.2,z,.12,.24,2.4,bronze);cylinder(x,2.35,z,.5,.24,.25,bronze);const flame=mesh(new T.SphereGeometry(.18,8,6),new T.MeshBasicMaterial({color:0xffcc72}),x,2.7,z);flame.scale.y=2.5;const outer=mesh(new T.ConeGeometry(.26,.85,8),new T.MeshBasicMaterial({color:0xff7832,transparent:true,opacity:.3,depthWrite:false}),x,2.68,z);const light=new T.PointLight(0xffb461,24,13,2);light.position.set(x,3,z);scene.add(light);flames.push({flame,outer,light,base:rand()*10});}
  for(const x of [-5,5])for(const z of [10,-3,-18])torch(x,z);
  // Faded vermilion silk and inked ritual murals break up the cold stone.
  const silk=mat(0x713e2d,{side:T.DoubleSide,roughness:1});
  for(const x of [-10,10]){const geometry=new T.PlaneGeometry(1.45,4.3,8,18);const p=geometry.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.sin(p.getX(i)*7+p.getY(i)*.7)*.09);geometry.computeVertexNormals();mesh(geometry,silk,x,4.5,-21.35);box(x,6.7,-21.25,1.85,.09,.1,bronze);}
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=512;const ctx=canvas.getContext('2d');ctx.fillStyle='#28382f';ctx.fillRect(0,0,256,512);ctx.strokeStyle='#8b8057';ctx.lineWidth=5;ctx.strokeRect(16,16,224,480);ctx.strokeRect(26,26,204,460);ctx.textAlign='center';ctx.fillStyle='#aa9a69';ctx.font='60px serif';['長','明','不','熄'].forEach((v,i)=>ctx.fillText(v,128,118+i*91));const inscription=new T.CanvasTexture(canvas);inscription.colorSpace=T.SRGBColorSpace;const mural=new T.MeshStandardMaterial({map:inscription,roughness:1});for(const x of [-5.9,5.9])mesh(new T.PlaneGeometry(1.4,2.8),mural,x,3.6,-21.43);
  for(let i=0;i<33;i++){let x=(rand()>.5?1:-1)*(9+rand()*3.7),z=rand()*35-20;if(sealSpots.some(s=>Math.hypot(x-s[0],z-s[1])<2))continue;const b=box(x,.14,z,.25+rand()*.7,.2+rand()*.3,.3+rand()*.6,dark);b.rotation.set(rand()*.2,rand()*6,rand()*.2);}
  for(let i=0;i<9;i++){let x=i%2?11.8:-12.2,z=-18+i*3.8;const points=[new T.Vector2(.2,0),new T.Vector2(.5,.12),new T.Vector2(.61,.6),new T.Vector2(.5,1),new T.Vector2(.25,1.2),new T.Vector2(.3,1.3)];mesh(new T.LatheGeometry(points,12),i%2?bronze:wood,x,0,z);}
  // Overgrown roots hang across the burial chamber, never obstructing the path.
  for(let i=0;i<15;i++){const x=-13.9+rand()*2,z=-20+rand()*36;line([[x,6+rand()*2,z],[x+.7,4.5,z+.2],[x-.3,3,z+.8],[x+.4,1,z+1.4]],wood,.04+rand()*.07);}
  for(let i=0;i<7;i++){const x=-11+i*3.5;line([[x,8,-22],[x+.5,6.7,-20.7],[x-.2,5.4,-20.4]],wood,.055);}
  // Pressure tiles warn in amber, then raise physical bronze spikes.
  for(const [x,z] of [[-3,3],[3,-1],[-3,-16],[10,8]]){const tile=box(x,.08,z,2,.16,2,bronze);const spikeGroup=new T.Group();spikeGroup.position.set(x,-1.1,z);scene.add(spikeGroup);for(let a=-.65;a<=.65;a+=.65)for(let b=-.65;b<=.65;b+=.65)mesh(new T.ConeGeometry(.08,1.1,5),edge,a,.55,b,spikeGroup);const indicator=ring(x,.19,z,.8,.025,new T.MeshBasicMaterial({color:0xd6a85a}));traps.push({x,z,group:spikeGroup,indicator,offset:rand()*4,active:false});}
  // Entrance / return beacon.
  for(const x of [-2.8,2.8]){box(x,1.4,16.7,.65,2.8,.65,edge);cylinder(x,2.95,16.7,.28,.36,.32,bronze);}
  const exitRing=ring(0,.17,15.2,1.7,.045,teal);const exitLight=new T.PointLight(0x6faea1,9,9,2);exitLight.position.set(0,3,16);scene.add(exitLight);
  const count=240,positions=new Float32Array(count*3);for(let i=0;i<count;i++){positions[i*3]=rand()*27-13.5;positions[i*3+1]=rand()*8;positions[i*3+2]=rand()*38-21;}const dustGeo=new T.BufferGeometry();dustGeo.setAttribute('position',new T.BufferAttribute(positions,3));const dust=new T.Points(dustGeo,new T.PointsMaterial({color:0xb8caac,size:.035,transparent:true,opacity:.5,depthWrite:false}));scene.add(dust);
  // Explorer: layered field jacket, boots, leather backpack, headlamp and moving limbs.
  function explorer(){const g=new T.Group();scene.add(g);const jacket=mat(0x9f8d62),cloth=mat(0x414a40),skin=mat(0xb99b77),leather=mat(0x523e2b);
    sphere(0,1.13,0,.29,.43,.2,jacket,g);box(0,.87,0,.52,.15,.35,leather,g);sphere(0,1.69,-.01,.2,.23,.19,skin,g);sphere(0,1.83,0,.23,.14,.22,cloth,g);box(0,1.78,-.18,.45,.065,.13,leather,g);sphere(0,1.79,-.25,.06,.06,.03,gold,g);box(0,1.17,.23,.44,.51,.22,leather,g);box(0,1.44,.26,.48,.1,.26,cloth,g);for(const x of [-.18,.18])box(x,1.25,-.17,.06,.49,.04,leather,g);
    const limbs=[];for(const s of [-1,1]){const leg=new T.Group();leg.position.set(s*.15,.81,0);g.add(leg);box(0,-.28,0,.2,.56,.22,cloth,leg);box(0,-.64,-.055,.23,.2,.34,leather,leg);limbs.push(leg);const arm=new T.Group();arm.position.set(s*.34,1.39,0);g.add(arm);sphere(0,-.2,0,.115,.29,.12,jacket,arm);sphere(0,-.45,-.02,.08,.1,.09,skin,arm);limbs.push(arm);}
    return {group:g,limbs};}
  const player=explorer();player.group.position.set(0,0,11.5);
  // The sentinel is a bronze funerary automaton with a floating crown and luminous eyes.
  const guardian=new T.Group();scene.add(guardian);guardian.position.set(0,0,-17);guardian.visible=false;
  sphere(0,1.9,0,.66,.9,.4,bronze,guardian);box(0,1.65,-.37,1,.7,.16,dark,guardian);sphere(0,2.9,0,.38,.48,.3,edge,guardian);for(const s of [-1,1]){sphere(s*.16,3,-.27,.09,.055,.04,teal,guardian);sphere(s*.83,2.2,0,.3,.38,.36,bronze,guardian);box(s*.81,1.54,0,.27,1,.27,dark,guardian);box(s*.32,.66,0,.36,1.1,.36,dark,guardian);box(s*.32,.14,-.12,.4,.27,.66,bronze,guardian);line([[s*.3,3.18,0],[s*.6,3.65,.04],[s*.7,3.95,.2]],bronze,.09,guardian);}ring(0,3.6,0,.58,.07,gold,guardian);
  return {obstacles,flames,seals,traps,player,guardian,coffinLid,relic,relicLight,dust,exitRing};
}
