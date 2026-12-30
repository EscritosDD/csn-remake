import { ROLES } from '../data/roles.js';
import { roleTeamLabel } from '../data/nation-kit.js';

export function makeRoleTeamLabel(un){
  if(typeof THREE==='undefined'||typeof document==='undefined')return null;
  try{
    const roleColor=(ROLES[un.role]&&ROLES[un.role].color)||'#e8e4d8';
    const teamColor=un.team==='A'?'#4fdc6e':'#4f8fe0';
    const cv=document.createElement('canvas');cv.width=384;cv.height=96;
    const cx=cv.getContext('2d');
    cx.fillStyle='rgba(12,14,10,0.82)';
    cx.beginPath();cx.roundRect(4,10,376,76,18);cx.fill();
    cx.lineWidth=7;cx.strokeStyle=teamColor;cx.stroke();
    cx.fillStyle=roleColor;cx.fillRect(4,10,26,76);
    cx.fillStyle='#f4f1e6';
    cx.font='800 40px Barlow, sans-serif';
    cx.textAlign='center';cx.textBaseline='middle';
    cx.fillText(roleTeamLabel(un.role,un.team),202,50);
    const tex=new THREE.CanvasTexture(cv);
    tex.colorSpace=THREE.SRGBColorSpace;
    const spr=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));
    spr.scale.set(0.78,0.195,1);
    spr.position.set(0,1.52,0);
    spr.userData.isRoleTeamLabel=true;
    return spr;
  }catch(e){return null;}
}
