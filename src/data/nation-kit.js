import { WEAPONS, PISTOL } from './weapons.js';
import { isNationWorld } from './worlds.js';

export const NATION_SECONDARY_ID='secundaria_academia';

if(!WEAPONS[NATION_SECONDARY_ID]){
  WEAPONS[NATION_SECONDARY_ID]={name:'Secundaria de academia',dmg:22,rng:3,cost:1,cat:'Pistolas',real:'Arma secundaria de la academia de Nación',note:'La secundaria de todos en Nación: cuesta solo 1 de energía.',nation:true,secondary:true};
}

export function secondaryWeaponId(){
  return isNationWorld()?NATION_SECONDARY_ID:PISTOL;
}

export const NATION_KIT_NAMES={
  grenade:'Granada de academia',
  smoke:'Humo de academia',
  flash:'Aturdidora de academia',
  mine:'Mina de proximidad de academia',
  turret:'Torreta de academia',
  rocketTurret:'Torreta pesada de academia',
  medkit:'Botiquín de campaña',
  cover:'Cobertura de academia',
  gas:'Granada de gas de academia',
  molotov:'Incendiaria de academia',
  bees:'Bomba de abejas de academia',
  tranq:'Tranquilizante de academia',
  water:'Cañón de agua de academia',
  shield:'Escudo de academia',
  arty:'Artillería de academia',
  orbital:'Láser orbital de academia',
  teleport:'Salto de academia',
  sweep:'Barrido de academia',
  toolkit:'Kit de herramientas de academia',
  crate:'Caja de salud de academia',
  trunk:'Tronco de academia',
  secondary:'Secundaria de academia'
};

export const ORIGINAL_KIT_NAMES={
  grenade:'Granada M67',
  smoke:'Humo M18',
  flash:'Aturdidora M84',
  mine:'Claymore M18A1',
  turret:'Torreta M2',
  rocketTurret:'Torreta de cohetes',
  medkit:'IFAK',
  cover:'Cobertura desplegable',
  gas:'Granada de gas',
  molotov:'Cóctel molotov',
  bees:'Bomba de abejas',
  tranq:'Tranquilizante',
  water:'Cañón de agua',
  shield:'Escudo antidisturbios',
  arty:'Artillería',
  orbital:'Láser orbital',
  teleport:'Teletransporte',
  sweep:'Barrido detector',
  toolkit:'Kit de herramientas',
  crate:'Caja de salud',
  trunk:'Trunkquilizer',
  secondary:'Pistola M9'
};

export function kitName(key){
  const table=isNationWorld()?NATION_KIT_NAMES:ORIGINAL_KIT_NAMES;
  return table[key]||key;
}

const NATION_KIT_TEXT_REPLACEMENTS=[
  [/Sin Claymores/g,'Sin minas de proximidad de academia'],
  [/Claymores M18A1/g,'Minas de proximidad de academia'],
  [/Claymore M18A1/g,'Mina de proximidad de academia'],
  [/Claymores/g,'Minas de proximidad de academia'],
  [/La Claymore/g,'La mina de proximidad de academia'],
  [/la Claymore/g,'la mina de proximidad de academia'],
  [/una Claymore/g,'una mina de proximidad de academia'],
  [/Claymore/g,'mina de proximidad de academia'],
  [/torreta M2 Browning/g,'torreta de academia'],
  [/Torreta M2 Browning/g,'Torreta de academia'],
  [/torreta M2 desplegada/g,'torreta de academia desplegada'],
  [/Torreta M2/g,'Torreta de academia'],
  [/torreta M2/g,'torreta de academia'],
  [/M2 Browning/g,'Torreta de academia'],
  [/granadas de humo M18/g,'granadas de humo de academia'],
  [/Granadas de humo M18/g,'Granadas de humo de academia'],
  [/humo M18/g,'humo de academia'],
  [/Humo M18/g,'Humo de academia'],
  [/cortina M18/g,'cortina de humo de academia'],
  [/Cortina M18/g,'Cortina de humo de academia'],
  [/La M18 de humo/g,'El humo de academia'],
  [/La M18/g,'El humo de academia'],
  [/la M18/g,'el humo de academia'],
  [/una M18/g,'una granada de humo de academia'],
  [/M18A1/g,'mina de proximidad de academia'],
  [/M18/g,'humo de academia'],
  [/granadas aturdidoras M84/g,'granadas aturdidoras de academia'],
  [/aturdidoras M84/g,'aturdidoras de academia'],
  [/Aturdidoras M84/g,'Aturdidoras de academia'],
  [/Aturdidora M84/g,'Aturdidora de academia'],
  [/aturdidora M84/g,'aturdidora de academia'],
  [/La M84 aturdidora/g,'La aturdidora de academia'],
  [/La M84/g,'La aturdidora de academia'],
  [/la M84/g,'la aturdidora de academia'],
  [/una M84/g,'una aturdidora de academia'],
  [/✸ M84/g,'✸ ATURDIDORA'],
  [/M84/g,'aturdidora de academia'],
  [/granadas M67/g,'granadas de academia'],
  [/Granadas M67/g,'Granadas de academia'],
  [/Granada M67/g,'Granada de academia'],
  [/granada M67/g,'granada de academia'],
  [/La M67/g,'La granada de academia'],
  [/la M67/g,'la granada de academia'],
  [/una M67/g,'una granada de academia'],
  [/M67/g,'granada de academia'],
  [/del IFAK/g,'del botiquín de campaña'],
  [/el IFAK/g,'el botiquín de campaña'],
  [/IFAK/g,'botiquín de campaña'],
  [/El Trunkquilizer/g,'El tronco de academia'],
  [/el Trunkquilizer/g,'el tronco de academia'],
  [/Trunkquilizer/g,'tronco de academia'],
  [/Pistola M9/g,'Secundaria de academia'],
  [/la M9/g,'la secundaria de academia'],
  [/M9/g,'secundaria de academia'],
  [/torreta de cohetes/g,'torreta pesada de academia'],
  [/Torreta de cohetes/g,'Torreta pesada de academia'],
  /* Kit genérico heredado: en Nación todo el equipo es de academia.
     El (?!) evita duplicar «de academia» si el texto ya lo trae. */
  [/Escudo antidisturbios/g,'Escudo de academia'],
  [/escudo antidisturbios/g,'escudo de academia'],
  [/Cóctel molotov/g,'Incendiaria de academia'],
  [/cóctel molotov/g,'incendiaria de academia'],
  [/Sin molotovs/g,'Sin incendiarias de academia'],
  [/un molotov/g,'una incendiaria de academia'],
  [/el molotov/g,'la incendiaria de academia'],
  [/El molotov/g,'La incendiaria de academia'],
  [/Molotovs/g,'Incendiarias de academia'],
  [/molotovs/g,'incendiarias de academia'],
  [/Molotov/g,'Incendiaria de academia'],
  [/molotov/g,'incendiaria de academia'],
  [/Teletransporte/g,'Salto de academia'],
  [/teletransporte/g,'salto de academia'],
  [/se teletransporta/g,'salta'],
  [/teletransporta/g,'salta'],
  [/Barrido detector/g,'Barrido de academia'],
  [/barrido detector/g,'barrido de academia'],
  [/Kit de herramientas(?! de academia)/g,'Kit de herramientas de academia'],
  [/kit de herramientas(?! de academia)/g,'kit de herramientas de academia'],
  [/Cajas de salud(?! de academia)/g,'Cajas de salud de academia'],
  [/Caja de salud(?! de academia)/g,'Caja de salud de academia'],
  [/caja de Salud(?! de academia)/g,'caja de salud de academia'],
  [/caja de salud(?! de academia)/g,'caja de salud de academia'],
  [/Granada de gas(?! de academia)/g,'Granada de gas de academia'],
  [/granada de gas(?! de academia)/g,'granada de gas de academia'],
  [/granadas de gas(?! de academia)/g,'granadas de gas de academia'],
  [/Bomba de abejas(?! de academia)/g,'Bomba de abejas de academia'],
  [/bomba de abejas(?! de academia)/g,'bomba de abejas de academia'],
  [/bombas de abejas(?! de academia)/g,'bombas de abejas de academia'],
  [/Tranquilizante(?! de academia)/g,'Tranquilizante de academia'],
  [/tranquilizante(?! de academia)/g,'tranquilizante de academia'],
  [/tranquilizantes(?! de academia)/g,'tranquilizantes de academia'],
  [/Cañón de agua(?! de academia)/g,'Cañón de agua de academia'],
  [/cañón de agua(?! de academia)/g,'cañón de agua de academia'],
  [/Artillería(?! de academia)/g,'Artillería de academia'],
  [/artillería(?! de academia)/g,'artillería de academia'],
  [/Láser orbital(?! de academia)/g,'Láser orbital de academia'],
  [/láser orbital(?! de academia)/g,'láser orbital de academia'],
  [/Cobertura desplegable/g,'Cobertura de academia'],
  [/cobertura desplegable/g,'cobertura de academia'],
  [/despliega cobertura/g,'despliega la cobertura de academia'],
  [/Tree Mendez/g,'el Artillero del Archivo'],
  [/Hipster Dave/g,'el instructor del Archivo']
];

export function kitText(text){
  const raw=String(text==null?'':text);
  if(!isNationWorld())return raw;
  let out=raw;
  for(const pair of NATION_KIT_TEXT_REPLACEMENTS)out=out.replace(pair[0],pair[1]);
  return out;
}

export const ROLE_SHORT={
  'Francotirador':'FRA',
  'Artillero':'ART',
  'Espía':'ESP',
  'Médico':'MED',
  'Ingeniero':'ING',
  'Comando':'COM',
  'Capitán':'CAP'
};

export function roleTeamLabel(role,team){
  return String(role||'').toUpperCase()+' · '+(team==='A'?'J1':'RIVAL');
}

export function roleTeamShortLabel(role,team){
  return (ROLE_SHORT[role]||String(role||'').slice(0,3).toUpperCase())+' · '+(team==='A'?'J1':'RIVAL');
}
