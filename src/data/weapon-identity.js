import { ARMAS_PROPIAS_BY_ID } from './armas-propias.js';
import { lsGet, lsSet } from '../core/storage.js';

export const WEAPON_FUNCTIONS=[
  {id:'precision',label:'Precisión larga',tag:'PRECISIÓN',color:'#6fd2ff',shape:'aguja',shapeLabel:'trazadora aguja, fina y larga',cats:['Francotirador']},
  {id:'supresion',label:'Supresión',tag:'SUPRESIÓN',color:'#ffb03a',shape:'rafaga-punteada',shapeLabel:'ráfaga punteada de cinco',cats:['Ametralladoras']},
  {id:'asalto-corto',label:'Automática corta',tag:'AUTOMÁTICA',color:'#4fe0c0',shape:'rafaga-corta',shapeLabel:'ráfaga corta de cuatro',cats:['Subfusiles']},
  {id:'fusil',label:'Fusil',tag:'FUSIL',color:'#f2ede4',shape:'rafaga-media',shapeLabel:'ráfaga media de tres',cats:['Fusiles de asalto']},
  {id:'dispersion',label:'Dispersión',tag:'DISPERSIÓN',color:'#ff8a5c',shape:'abanico',shapeLabel:'abanico de perdigones',cats:['Escopetas']},
  {id:'area',label:'Área',tag:'ÁREA',color:'#ff6b5e',shape:'parabola',shapeLabel:'proyectil grueso en arco',cats:['Lanzacohetes','Lanzagranadas']},
  {id:'secundaria',label:'Secundaria',tag:'SECUNDARIA',color:'#a8b8d8',shape:'tiro-corto',shapeLabel:'tiro corto único',cats:['Pistolas']},
  {id:'contacto',label:'Cuerpo a cuerpo',tag:'CONTACTO',color:'#cdb2ff',shape:'arco',shapeLabel:'arco de filo',cats:['Cuerpo a cuerpo','Herramientas','Equipo médico']}
];

export const WEAPON_FUNCTION_BY_CAT=Object.fromEntries(
  WEAPON_FUNCTIONS.flatMap(fn=>fn.cats.map(cat=>[cat,fn]))
);

export function weaponFunctionForCat(cat){
  return WEAPON_FUNCTION_BY_CAT[cat]||WEAPON_FUNCTIONS[3];
}

export function weaponFunctionForWeapon(weaponId){
  const own=weaponId&&ARMAS_PROPIAS_BY_ID[weaponId];
  return own?weaponFunctionForCat(own.cat):null;
}

export const WEAPON_SIGNATURES={
  'Francotirador':{count:1,staggerMs:0,lifeMs:150,thickness:0.5,length:1.6,arc:0,spread:0,holdMs:90,recoil:1.4,shake:3,crackFreq:3200,crackDur:0.03,tailDur:0.38,tailVol:0.10,envelope:'seco-largo'},
  'Ametralladoras':{count:5,staggerMs:55,lifeMs:170,thickness:1,length:0.55,arc:0,spread:0.05,holdMs:20,recoil:0.55,shake:0.8,crackFreq:2400,crackDur:0.02,tailDur:0.06,tailVol:0.04,envelope:'martillo'},
  'Subfusiles':{count:4,staggerMs:45,lifeMs:120,thickness:0.8,length:0.4,arc:0,spread:0.04,holdMs:10,recoil:0.4,shake:0.4,crackFreq:3600,crackDur:0.015,tailDur:0.04,tailVol:0.03,envelope:'cosido'},
  'Fusiles de asalto':{count:3,staggerMs:70,lifeMs:140,thickness:0.9,length:0.6,arc:0,spread:0.02,holdMs:25,recoil:0.7,shake:0.7,crackFreq:2800,crackDur:0.02,tailDur:0.09,tailVol:0.05,envelope:'rafaga-media'},
  'Escopetas':{count:6,staggerMs:0,lifeMs:110,thickness:0.7,length:0.35,arc:0,spread:0.16,holdMs:45,recoil:1.2,shake:2,crackFreq:1500,crackDur:0.04,tailDur:0.22,tailVol:0.09,envelope:'golpe-ancho'},
  'Lanzacohetes':{count:1,staggerMs:0,lifeMs:320,thickness:2.2,length:0.5,arc:0.25,spread:0,holdMs:70,recoil:1.1,shake:2.5,crackFreq:900,crackDur:0.08,tailDur:0.55,tailVol:0.10,envelope:'salida-y-estela'},
  'Lanzagranadas':{count:1,staggerMs:0,lifeMs:380,thickness:1.6,length:0.35,arc:1.1,spread:0,holdMs:60,recoil:0.9,shake:1.2,crackFreq:1100,crackDur:0.05,tailDur:0.30,tailVol:0.08,envelope:'tubo-y-arco'},
  'Pistolas':{count:1,staggerMs:0,lifeMs:110,thickness:0.7,length:0.35,arc:0,spread:0,holdMs:15,recoil:0.5,shake:0.3,crackFreq:3800,crackDur:0.015,tailDur:0.05,tailVol:0.03,envelope:'chasquido'},
  'Cuerpo a cuerpo':{count:1,staggerMs:0,lifeMs:160,thickness:1.4,length:0.3,arc:0.35,spread:0,holdMs:35,recoil:0.6,shake:0.5,crackFreq:2000,crackDur:0.03,tailDur:0.08,tailVol:0.02,envelope:'filo'}
};

export function weaponSignatureForCat(cat){
  const key=cat==='Herramientas'||cat==='Equipo médico'?'Cuerpo a cuerpo':cat;
  const sig=WEAPON_SIGNATURES[key];
  return sig?Object.assign({cat:key},sig):null;
}

export function weaponSignatureForWeapon(weaponId){
  const own=weaponId&&ARMAS_PROPIAS_BY_ID[weaponId];
  return own?weaponSignatureForCat(own.cat):null;
}

export const WEAPON_RARITY_FRAME={
  bronce:{label:'Bronce',frameColor:'#d9a05b',frameWidth:1,frameStyle:'solid'},
  plata:{label:'Plata',frameColor:'#d7dde6',frameWidth:2,frameStyle:'solid'},
  oro:{label:'Oro',frameColor:'#f0c040',frameWidth:3,frameStyle:'double'},
  soberano:{label:'Soberano',frameColor:'#cdb2ff',frameWidth:4,frameStyle:'double'}
};

export function weaponRarityFrame(metal){
  return WEAPON_RARITY_FRAME[metal]||WEAPON_RARITY_FRAME.bronce;
}

export const LS_EDITORIAL_CUT='csn_editorial_cut_v1';
export const EDITORIAL_CUT_MS=500;

export function editorialCutEnabled(){
  return lsGet(LS_EDITORIAL_CUT)!=='0';
}

export function setEditorialCutEnabled(on){
  lsSet(LS_EDITORIAL_CUT,on?'1':'0');
  return !!on;
}

export function editorialCutDecision(opts){
  const o=opts||{};
  const supreme=Number(o.tierIndex)>=15;
  const decisive=!!o.kill;
  if(!o.nationWeapon)return {show:false,reason:'fuera-de-nacion',durationMs:0};
  if(o.enabled===false)return {show:false,reason:'desactivado',durationMs:0};
  if(o.reducedMotion)return {show:false,reason:'movimiento-reducido',durationMs:0};
  if(!supreme&&!decisive)return {show:false,reason:'sin-baja-ni-suprema',durationMs:0};
  return {show:true,reason:supreme&&decisive?'suprema-y-baja':supreme?'suprema':'baja-decisiva',durationMs:EDITORIAL_CUT_MS};
}
