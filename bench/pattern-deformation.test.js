'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

async function loadBody(name){
  const {MeshoptDecoder:d}=await import('../src/render3d/meshopt-decoder.js');
  await d.ready;
  const b=fs.readFileSync(path.join(__dirname,'../assets/patron',name+'.csnm'));
  const len=b.readUInt32LE(6),h=JSON.parse(b.subarray(10,10+len));
  function decode(key,index=false){
    const s=h.streams[key],out=new Uint8Array(s.count*s.stride);
    const src=b.subarray(10+len+s.offset,10+len+s.offset+s.length);
    if(index)d.decodeIndexBuffer(out,s.count,s.stride,src);
    else d.decodeVertexBuffer(out,s.count,s.stride,src);
    return out;
  }
  const raw=decode('position'),view=new DataView(raw.buffer),p=new Float32Array(h.verts*3);
  for(let v=0;v<h.verts;v++)for(let a=0;a<3;a++)
    p[v*3+a]=h.posOffset[a]+(view.getInt16(v*8+a*2,true)+32767)*h.posScale[a];
  const indices=decode('skinIndex'),weights=Float32Array.from(decode('skinWeight'),w=>w/255);
  for(let v=0;v<h.verts;v++){
    const i=v*4,sum=weights[i]+weights[i+1]+weights[i+2]+weights[i+3];
    if(sum)for(let k=0;k<4;k++)weights[i+k]/=sum;
  }
  return {p,indices,weights,triangles:new Uint32Array(decode('index',true).buffer)};
}

function rotate(q,x,y,z){
  const [a,b,c,w]=q,tx=2*(b*z-c*y),ty=2*(c*x-a*z),tz=2*(a*y-b*x);
  return [x+w*tx+b*tz-c*ty,y+w*ty+c*tx-a*tz,z+w*tz+a*ty-b*tx];
}

function edgeStretch(body,pose,motion){
  const {p,indices,weights,triangles}=body,fk=motion.patternFk(pose),q=new Float32Array(p.length);
  for(let v=0;v<p.length/3;v++)for(let k=0;k<4;k++){
    const w=weights[v*4+k],j=indices[v*4+k],bind=motion.PATTERN_BONES[j][2];
    if(!w)continue;
    const r=rotate(fk.quat[j],p[v*3]-bind[0],p[v*3+1]-bind[1],p[v*3+2]-bind[2]);
    for(let a=0;a<3;a++)q[v*3+a]+=(r[a]+fk.pos[j][a])*w;
  }
  const regions={head:[],torso:[],shoulder:[],arm:[],leg:[]};
  for(let i=0;i<triangles.length;i+=3)for(let k=0;k<3;k++){
    const a=triangles[i+k]*3,b=triangles[i+(k+1)%3]*3;
    const dist=(buf)=>Math.hypot(buf[a]-buf[b],buf[a+1]-buf[b+1],buf[a+2]-buf[b+2]);
    const d=dist(p);
    if(d<=0.002||d>=0.08)continue;
    const x=Math.abs((p[a]+p[b])/2),z=(p[a+2]+p[b+2])/2;
    const region=z>0.97&&x<0.15?'head':z>0.78&&x>0.14?'shoulder':z>0.58&&x>0.20?'arm':z>0.55?'torso':'leg';
    const strain=Math.max(0,dist(q)/d-1);
    regions[region].push(strain);
  }
  return Object.fromEntries(Object.entries(regions).map(([name,values])=>{
    values.sort((a,b)=>a-b);
    return [name,values[Math.floor(values.length*0.99)]||0];
  }));
}

test('el cuerpo patrón limita el estiramiento del torso y la cabeza al posar',async()=>{
  const motion=await import('../src/render3d/pattern-motion.js');
  const {stabilizePatternBody,stabilizePatternHead}=await import('../src/render3d/assets-pattern.js');
  for(const name of ['francotirador-alto','francotirador-partida']){
    const original=await loadBody(name);
    const fixed={...original,indices:original.indices.slice(),weights:original.weights.slice()};
    stabilizePatternBody(fixed.p,fixed.indices,fixed.weights);
    stabilizePatternHead(fixed.p,fixed.indices,fixed.weights);
    stabilizePatternHead(original.p,original.indices,original.weights);
    for(const state of ['unarmed','showcase','fire','run']){
      const pose=motion.patternPose(state,0.32,0.25,1);
      const before=edgeStretch(original,pose,motion),after=edgeStretch(fixed,pose,motion);
      assert.ok(after.torso<before.torso*0.7,name+' '+state+' torso');
      assert.ok(after.head<0.3,name+' '+state+' cabeza');
      assert.ok(after.shoulder<before.shoulder,name+' '+state+' hombros');
      assert.ok(after.arm<1.4,name+' '+state+' brazos');
      assert.ok(after.leg<1.1,name+' '+state+' piernas');
    }
  }
});
