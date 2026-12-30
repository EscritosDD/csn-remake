import { lsGet } from '../core/storage.js';
import { DMR_WEAPONS, WEAPON_SFX, weaponSfxFile } from '../data/weapons.js';

import { CHAR_VOICE } from '../data/cast.js';
import { DEPLOYABLES } from '../data/deployables.js';
import { VOICE_FILES } from '../data/roles.js';
import { originalWeaponProfile } from '../render3d/assets-weapons.js';
import { isNationWorld } from '../data/worlds.js';
import { isNationWeaponId, nationWeaponSoundProfile } from '../data/nation-weapons.js';
import { weaponSignatureForCat, weaponSignatureForWeapon } from '../data/weapon-identity.js';


export const LS_SOUND='radsoldiers_sound';

export let AC=null, soundOn=(lsGet(LS_SOUND)!=='0');

export function audioCtx(){if(!soundOn)return null;try{if(!AC)AC=new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();return AC;}catch(e){return null;}}

export function tone(freq,dur,type,vol,slideTo){const ac=audioCtx();if(!ac)return;const o=ac.createOscillator(),g=ac.createGain();o.type=type||'square';o.frequency.setValueAtTime(freq,ac.currentTime);if(slideTo)o.frequency.exponentialRampToValueAtTime(Math.max(30,slideTo),ac.currentTime+dur);g.gain.setValueAtTime(vol||0.05,ac.currentTime);g.gain.exponentialRampToValueAtTime(0.0001,ac.currentTime+dur);o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+dur+0.02);}

export function noiseBurst(dur,vol,freqEnd){const ac=audioCtx();if(!ac)return;const len=Math.max(1,(ac.sampleRate*dur)|0);const buf=ac.createBuffer(1,len,ac.sampleRate);const d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);const src=ac.createBufferSource();src.buffer=buf;const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(3200,ac.currentTime);f.frequency.exponentialRampToValueAtTime(Math.max(60,freqEnd||300),ac.currentTime+dur);const g=ac.createGain();g.gain.setValueAtTime(vol||0.12,ac.currentTime);g.gain.exponentialRampToValueAtTime(0.0001,ac.currentTime+dur);src.connect(f);f.connect(g);g.connect(ac.destination);src.start();}

export function sfx(kind){if(!soundOn)return;try{
  if(kind==='shoot'){noiseBurst(0.12,0.10,900);tone(160,0.08,'square',0.03,70);}
  else if(kind==='boom'){noiseBurst(0.5,0.22,120);tone(70,0.4,'sine',0.16,34);}
  else if(kind==='place'){tone(190,0.07,'square',0.05,120);setTimeout(()=>tone(1250,0.05,'square',0.03),70);}
  else if(kind==='flash'){noiseBurst(0.16,0.15,2600);tone(2600,0.24,'sine',0.10,880);setTimeout(()=>tone(1750,0.13,'sine',0.05,660),45);}
  else if(kind==='turn'){tone(520,0.09,'triangle',0.05);setTimeout(()=>tone(660,0.1,'triangle',0.05),95);}
  else if(kind==='win'){[523,659,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,0.16,'triangle',0.06),i*120));}
  else if(kind==='lose'){[392,330,262,196].forEach((f,i)=>setTimeout(()=>tone(f,0.16,'triangle',0.06),i*120));}
 }catch(e){}}

export const AU_BASE='assets/audio/';

export let AU_AMBIENT=null;

const AUDIO_BUFFERS=new Map(),AUDIO_PENDING=new Map();

export function auBufferAsync(path){
  if(AUDIO_BUFFERS.has(path))return Promise.resolve(AUDIO_BUFFERS.get(path));
  if(AUDIO_PENDING.has(path))return AUDIO_PENDING.get(path);
  const ac=audioCtx();
  if(!ac)return Promise.resolve(null);
  const pending=fetch(AU_BASE+path).then(r=>{if(!r.ok)throw new Error(path);return r.arrayBuffer();}).then(data=>new Promise((resolve,reject)=>{const req=ac.decodeAudioData(data,resolve,reject);if(req&&req.then)req.then(resolve,reject);}))
    .then(buffer=>{AUDIO_BUFFERS.set(path,buffer);AUDIO_PENDING.delete(path);return buffer;}).catch(()=>{AUDIO_PENDING.delete(path);return null;});
  AUDIO_PENDING.set(path,pending);return pending;
}

function playElement(path,level,loop){
  const a=new Audio(AU_BASE+path);
  a.volume=level;a.loop=!!loop;
  try{const playing=a.play();if(playing&&playing.catch)playing.catch(()=>{});}catch(e){}
  return a;
}

function playBuffer(ac,buffer,level){
  const src=ac.createBufferSource(),gain=ac.createGain();
  src.buffer=buffer;gain.gain.value=level;src.connect(gain);gain.connect(ac.destination);src.start();return src;
}

export function auPlay(path,vol,loop){
  if(isNationWorld())return null;
  if(!soundOn)return null;
  const level=vol==null?0.6:vol;
  try{
    if(loop===true)return playElement(path,level,true);
    let ac=null;
    try{ac=audioCtx();}catch(e){}
    if(!ac)return playElement(path,level,false);
    if(ac.state==='suspended')ac.resume();
    const cached=AUDIO_BUFFERS.get(path);
    if(cached)return playBuffer(ac,cached,level);
    auBufferAsync(path).then(buffer=>{
      if(!buffer){playElement(path,level,false);return;}
      if(ac.state==='suspended')ac.resume();
      playBuffer(ac,buffer,level);
    }).catch(()=>{});
    return null;
  }catch(e){return null;}
}

function nationNoiseAt(ac,t0,dur,vol,filterFrom,filterTo){
  const len=Math.max(1,(ac.sampleRate*dur)|0);
  const buf=ac.createBuffer(1,len,ac.sampleRate);
  const data=buf.getChannelData(0);
  for(let i=0;i<len;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/len,1.6);
  const src=ac.createBufferSource();src.buffer=buf;
  const filter=ac.createBiquadFilter();filter.type='lowpass';
  filter.frequency.setValueAtTime(filterFrom,t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(50,filterTo),t0+dur);
  const gain=ac.createGain();
  gain.gain.setValueAtTime(vol,t0);
  gain.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
  src.connect(filter);filter.connect(gain);gain.connect(ac.destination);
  src.start(t0);src.stop(t0+dur+0.02);
}

function nationThumpAt(ac,t0,freq,dur,vol){
  const osc=ac.createOscillator(),gain=ac.createGain();
  osc.type='sine';
  osc.frequency.setValueAtTime(freq,t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(35,freq*0.45),t0+dur);
  gain.gain.setValueAtTime(vol,t0);
  gain.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
  osc.connect(gain);gain.connect(ac.destination);
  osc.start(t0);osc.stop(t0+dur+0.02);
}

function nationCrackAt(ac,t0,freq,dur,vol){
  const len=Math.max(1,(ac.sampleRate*dur)|0);
  const buf=ac.createBuffer(1,len,ac.sampleRate);
  const data=buf.getChannelData(0);
  for(let i=0;i<len;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.2);
  const src=ac.createBufferSource();src.buffer=buf;
  const filter=ac.createBiquadFilter();filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=1.1;
  const gain=ac.createGain();
  gain.gain.setValueAtTime(vol,t0);
  gain.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
  src.connect(filter);filter.connect(gain);gain.connect(ac.destination);
  src.start(t0);src.stop(t0+dur+0.02);
}

export function auNationWeapon(cat,weaponName){
  if(!soundOn)return null;
  const ac=audioCtx();if(!ac)return null;
  try{
    const profile=nationWeaponSoundProfile(cat,weaponName);
    const sig=weaponSignatureForWeapon(weaponName)||weaponSignatureForCat(profile.cat);
    const t0=ac.currentTime+0.01;
    for(let shot=0;shot<profile.shots;shot++){
      const at=t0+shot*profile.spacing;
      const jitter=0.96+Math.random()*0.08;
      nationNoiseAt(ac,at,profile.noiseDur,profile.noiseVol,profile.filterFrom*profile.pitch*jitter,profile.filterTo*profile.pitch);
      nationThumpAt(ac,at,profile.thumpFreq*profile.pitch*jitter,profile.thumpDur,profile.thumpVol);
      if(sig)nationCrackAt(ac,at,sig.crackFreq*profile.pitch*jitter,sig.crackDur,0.12);
    }
    if(sig&&sig.tailDur>0)nationNoiseAt(ac,t0+profile.shots*profile.spacing,sig.tailDur,sig.tailVol,sig.crackFreq*0.6,140);
    if(profile.cat==='Lanzacohetes')nationNoiseAt(ac,t0+0.08,0.55,0.10,1400,140);
    if(profile.cat==='Lanzagranadas')nationThumpAt(ac,t0+0.16,70,0.30,0.14);
    return sig?Object.assign({},profile,{envelope:sig.envelope,crackFreq:sig.crackFreq,tailDur:sig.tailDur}):profile;
  }catch(e){return null;}
}

export function auNationHit(){
  if(!soundOn)return null;
  const ac=audioCtx();if(!ac)return null;
  try{
    const t0=ac.currentTime+0.01;
    nationNoiseAt(ac,t0,0.09,0.10,2800,500);
    nationThumpAt(ac,t0,150,0.08,0.05);
    return true;
  }catch(e){return null;}
}

export function auWeapon(cat,weaponName){
  if(isNationWeaponId(weaponName)||isNationWorld())return auNationWeapon(cat,weaponName);
  const f=weaponSfxFile(cat,weaponName);if(f)auPlay('sfx/weapons/'+f,f.endsWith('.wav')?0.35:0.45);
  return null;
}

export function auWeaponFile(file){
  if(isNationWorld())return auNationWeapon('Francotirador','csn_m82_barrett');
  const profile=originalWeaponProfile(file);
  if(!profile||!profile.sfx)return null;
  return auPlay('sfx/weapons/'+profile.sfx,profile.sfx.endsWith('.wav')?0.35:0.45);
}

export function auDeployable(key){
  if(isNationWorld()){sfx('place');return null;}
  const prop=DEPLOYABLES.find(item=>item.key===key);
  if(!prop||!prop.sfx)return null;
  return auPlay(prop.sfx,prop.sfx.endsWith('.wav')?0.35:0.45);
}

export function auClick(){if(isNationWorld()){tone(880,0.045,'triangle',0.035,660);return;}auPlay('sfx/ui/ui_click.mp3',0.35);}

const NATION_VOICE_BASE={'Francotirador':392,'Artillero':262,'Espía':494,'Médico':440,'Ingeniero':349,'Comando':330,'Capitán':294};
export function auVoice(un,ev,vol){
  if(!un||typeof un.role!=='string'||!un.role)return;
  if(isNationWorld()){
    if(!soundOn)return;
    const base=NATION_VOICE_BASE[un.role]||392;
    const level=Math.min(0.09,(vol==null?0.5:vol)*0.14);
    if(ev==='select'){tone(base,0.07,'triangle',level);setTimeout(()=>tone(base*1.25,0.07,'triangle',level),70);}
    else if(ev==='confirm'){tone(base*1.25,0.07,'triangle',level);setTimeout(()=>tone(base*1.5,0.09,'triangle',level),70);}
    else if(ev==='firing'){tone(base*0.75,0.06,'square',level*0.7,base*0.5);}
    else if(ev==='pain'){tone(base*1.4,0.09,'sawtooth',level,base*0.8);}
    else if(ev==='death'){tone(base,0.28,'triangle',level,base*0.45);}
    else if(ev==='thanks'){tone(base*1.5,0.08,'triangle',level);setTimeout(()=>tone(base*1.25,0.1,'triangle',level),85);}
    return;
  }
  let folder=null;
  try{
    const named=typeof un.name==='string'&&un.name.trim()?un.name:'';
    const nm=named||(globalThis.charNameFor?globalThis.charNameFor(un.role):'');
    if(typeof nm==='string'&&CHAR_VOICE[nm])folder=CHAR_VOICE[nm];
  }catch(e){}
  if(!folder)folder=VOICE_FILES[un.role];
  if(!folder)return;
  auPlay('voice/'+folder+'/'+ev+'.mp3',vol==null?0.5:vol);
}

export const AMBIENT_FILE={astillero:'ambient/skirmish04/amb0.mp3',platform:'ambient/skirmish04/amb0.mp3',cruce:'ambient/rotonda/amb0.mp3',depot:'ambient/skirmish03/amb0.mp3',terminal:'ambient/skirmish03/amb0.mp3',skirmish13:'ambient/market/amb0.mp3',t2beach:'ambient/dock/amb0.mp3',t2favela:'ambient/yard/amb0.mp3',t2oldtown:'ambient/plaza/amb0.mp3',t2centro:'ambient/market/amb0.mp3',t2construction:'ambient/warehouse/amb0.mp3',t2lapa:'ambient/plaza/amb0.mp3'};

function nationLoop(kind){
  const ac=audioCtx();if(!ac)return null;
  const gain=ac.createGain();gain.gain.value=kind==='music'?0.035:0.02;gain.connect(ac.destination);
  const nodes=[];
  const freqs=kind==='music'?[110,164.81,220,261.63]:[55,82.41];
  freqs.forEach((freq,i)=>{
    const osc=ac.createOscillator();osc.type=kind==='music'?'triangle':'sine';osc.frequency.value=freq;
    const og=ac.createGain();og.gain.value=kind==='music'?(i===0?0.7:0.32):0.5;
    const lfo=ac.createOscillator();lfo.frequency.value=0.05+i*0.037;
    const lfoGain=ac.createGain();lfoGain.gain.value=kind==='music'?0.14:0.18;
    lfo.connect(lfoGain);lfoGain.connect(og.gain);
    osc.connect(og);og.connect(gain);osc.start();lfo.start();
    nodes.push(osc,lfo);
  });
  return {pause(){nodes.forEach(node=>{try{node.stop();}catch(e){}});try{gain.disconnect();}catch(e){}}};
}

export function auAmbient(theme){if(AU_AMBIENT){try{AU_AMBIENT.pause();}catch(e){}AU_AMBIENT=null;}if(isNationWorld()){AU_AMBIENT=soundOn?nationLoop('ambient'):null;return;}const f=auPlay(AMBIENT_FILE[theme]||('ambient/'+theme+'/amb0.mp3'),0.20,true);AU_AMBIENT=f;}

export const MUSIC_TRACKS=['game_subtle_01','game_subtle_02','game_subtle_03','game_subtle_04','game_subtle_05','game_subtle_06','game_subtle_07'];

export let AU_MUSIC=null;

export function auMusicStart(){
  if(!soundOn)return;
  auMusicStop();
  if(isNationWorld()){AU_MUSIC=nationLoop('music');return;}
  const t=MUSIC_TRACKS[Math.floor(Math.random()*MUSIC_TRACKS.length)];
  AU_MUSIC=auPlay('music/'+t+'.mp3',0.15,true);
}

export function auMusicStop(){if(AU_MUSIC){try{AU_MUSIC.pause();}catch(e){}AU_MUSIC=null;}}

export function auStopAmbient(){if(AU_AMBIENT){try{AU_AMBIENT.pause();}catch(e){}AU_AMBIENT=null;}}

export function renderSoundBtn(){const b=document.getElementById('soundBtn');if(b)b.textContent=soundOn?'Sonido: sí':'Sonido: no';}
