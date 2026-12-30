import { WEAPONS } from './weapons.js';

export const CSN_WEAPONS={
 'CSN-SR-07':{name:'CSN-SR-07 · Rifle Antimaterial TAC-50C Clear',dmg:92,rng:10,cost:4,cat:'Francotirador',real:'.50 BMG · cerrojo · chasis McMillan TAC-50C · depósito neumático de vidrio',note:'Antimaterial neumático de CSN: daño de Barrett con un ciclo más ligero.'}
};

export const CSN_WEAPON_MESH_FILE={'CSN-SR-07':'CSN-SR-07','csn_m82_barrett':'csn_m82_barrett'};

Object.assign(WEAPONS,CSN_WEAPONS);
