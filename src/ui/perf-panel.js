import { lsGet, lsSet } from '../core/storage.js';
import { T3 } from '../render3d/scene.js';

import { helpTipMarkup } from './help-tip.js';
export const LS_PERF_PANEL='csn_perf_panel_v1';
export const PERF_WINDOW_FRAMES=240;
export const PERF_WORST_WINDOW_FRAMES=30;

export function perfPanelEnabled(){
  return lsGet(LS_PERF_PANEL)==='1';
}
export function setPerfPanelEnabled(on){
  lsSet(LS_PERF_PANEL,on?'1':'0');
  return !!on;
}

export function createPerfTracker(){
  return {dts:[],last:null,frames:0};
}

export function recordPerfDt(tracker,dtMs){
  const dt=Number(dtMs);
  if(!tracker||!Number.isFinite(dt)||dt<=0||dt>1000)return tracker;
  tracker.dts.push(dt);
  if(tracker.dts.length>PERF_WINDOW_FRAMES)tracker.dts.splice(0,tracker.dts.length-PERF_WINDOW_FRAMES);
  tracker.frames++;
  return tracker;
}

export function perfSummary(tracker){
  const dts=tracker&&Array.isArray(tracker.dts)?tracker.dts:[];
  if(!dts.length)return {frames:0,fps:0,worstFps:0,frameMs:0,worstMs:0,verdict:'Sin fotogramas medidos todavía'};
  const avg=dts.reduce((a,b)=>a+b,0)/dts.length;
  const worstMs=Math.max.apply(null,dts);
  const win=Math.min(PERF_WORST_WINDOW_FRAMES,dts.length);
  let worstAvg=avg;
  for(let i=0;i+win<=dts.length;i++){
    let sum=0;
    for(let j=0;j<win;j++)sum+=dts[i+j];
    worstAvg=Math.max(worstAvg,sum/win);
  }
  const fps=1000/avg;
  const worstFps=1000/worstAvg;
  const verdict=fps>=55&&worstFps>=45?'Fluido: cerca de 60 FPS estables'
    :fps>=30&&worstFps>=24?'Jugable: objetivo de tablet modesta cumplido'
    :fps>=30?'Media jugable, con caídas en el peor tramo'
    :'Por debajo del objetivo: conviene bajar carga o resolución';
  return {frames:tracker.frames||dts.length,fps:fps,worstFps:worstFps,frameMs:avg,worstMs:worstMs,verdict:verdict};
}

/* Estimación de memoria GPU desde la escena viva (ciclo 6): texturas
   únicas por dimensiones (RGBA + mipmaps, factor 4/3) y geometrías
   únicas por bytes de atributos e índice. Es estimación, no medición
   del driver: no cuenta framebuffers, shadow map ni programas. */
export function perfSceneMemoryMb(scene){
  if(!scene||typeof scene.traverse!=='function')return null;
  const textures=new Set(),geometries=new Set();
  let texBytes=0,geoBytes=0;
  scene.traverse(object=>{
    if(object.geometry&&!geometries.has(object.geometry)){
      geometries.add(object.geometry);
      const attrs=object.geometry.attributes||{};
      for(const key in attrs){const attr=attrs[key];if(attr&&attr.array)geoBytes+=attr.array.byteLength;}
      if(object.geometry.index&&object.geometry.index.array)geoBytes+=object.geometry.index.array.byteLength;
      if(object.isInstancedMesh&&object.instanceMatrix&&object.instanceMatrix.array)geoBytes+=object.instanceMatrix.array.byteLength;
    }
    const mats=Array.isArray(object.material)?object.material:(object.material?[object.material]:[]);
    for(const mat of mats)for(const key in mat){
      const value=mat[key];
      if(!value||!value.isTexture||textures.has(value))continue;
      textures.add(value);
      const img=value.image;
      if(img&&img.width&&img.height)texBytes+=img.width*img.height*4*(value.generateMipmaps===false?1:4/3);
    }
  });
  return {textureMb:texBytes/1048576,geometryMb:geoBytes/1048576,sceneTextures:textures.size,sceneGeometries:geometries.size};
}

export function perfSnapshot(renderer,tracker,heapBytes,scene){
  const info=renderer&&renderer.info?renderer.info:null;
  const render=info&&info.render?info.render:{};
  const memory=info&&info.memory?info.memory:{};
  const canvas=renderer&&renderer.domElement?renderer.domElement:null;
  const summary=perfSummary(tracker);
  return {
    rendererReady:!!info,
    fps:summary.fps,
    worstFps:summary.worstFps,
    frameMs:summary.frameMs,
    worstMs:summary.worstMs,
    frames:summary.frames,
    verdict:summary.verdict,
    calls:Number(render.calls)||0,
    triangles:Number(render.triangles)||0,
    points:Number(render.points)||0,
    lines:Number(render.lines)||0,
    geometries:Number(memory.geometries)||0,
    textures:Number(memory.textures)||0,
    programs:info&&Array.isArray(info.programs)?info.programs.length:0,
    canvasWidth:canvas?Number(canvas.width)||0:0,
    canvasHeight:canvas?Number(canvas.height)||0:0,
    cssWidth:canvas?Number(canvas.clientWidth)||0:0,
    cssHeight:canvas?Number(canvas.clientHeight)||0:0,
    pixelRatio:renderer&&typeof renderer.getPixelRatio==='function'?Number(renderer.getPixelRatio())||0:0,
    heapMb:Number.isFinite(Number(heapBytes))&&Number(heapBytes)>0?Number(heapBytes)/1048576:null,
    sceneMemory:perfSceneMemoryMb(scene)
  };
}

const perfFmt=(value,digits)=>Number.isFinite(Number(value))?Number(value).toFixed(digits==null?1:digits).replace('.',','):'sin dato';
const perfInt=value=>Math.round(Number(value)||0).toLocaleString('es-ES');

export function perfPanelMarkup(snap){
  const s=snap||perfSnapshot(null,null,null);
  const rows=[
    ['FPS medio',perfFmt(s.fps,1)+' FPS'],
    ['Peor tramo',perfFmt(s.worstFps,1)+' FPS en la ventana de 30 fotogramas más lenta'],
    ['Tiempo por fotograma',perfFmt(s.frameMs,1)+' ms de media · peor fotograma '+perfFmt(s.worstMs,1)+' ms'],
    ['Draw calls',perfInt(s.calls)+' llamadas de dibujo por fotograma, pase de sombras incluido'],
    ['Triángulos',perfInt(s.triangles)+' por fotograma, pase de sombras incluido'],
    ['Geometrías en GPU',perfInt(s.geometries)],
    ['Texturas en GPU',perfInt(s.textures)],
    ['Memoria de texturas',s.sceneMemory?perfFmt(s.sceneMemory.textureMb,1)+' MB estimados en la escena viva':'sin dato'],
    ['Memoria de geometrías',s.sceneMemory?perfFmt(s.sceneMemory.geometryMb,1)+' MB estimados en la escena viva':'sin dato'],
    ['Programas shader',perfInt(s.programs)],
    ['Lienzo',s.canvasWidth+' × '+s.canvasHeight+' píxeles reales · '+s.cssWidth+' × '+s.cssHeight+' CSS'],
    ['Pixel ratio',s.pixelRatio?perfFmt(s.pixelRatio,2):'sin dato'],
    ['Memoria JS',s.heapMb==null?'sin dato en este navegador':perfFmt(s.heapMb,1)+' MB de heap usado']
  ];
  const note=s.rendererReady
    ?'Lectura del renderer principal del juego, sin crear otro. Compara el mismo mapa y la misma cámara entre LOD y mapas: menos triángulos y draw calls con FPS estable es mejor.'
    :'El renderer principal aún no ha dibujado: entra en una partida en vista 3D para medir. En vista 2D estas cifras no se actualizan.';
  return '<div class="perf-head has-help">'+helpTipMarkup('rendimiento',note+' Objetivo orientativo: 30 FPS estables en tablet modesta y 60 donde el dispositivo lo permita; son cifras de tu aparato, no una promesa.')+'<h2>Rendimiento en este dispositivo</h2><p class="perf-verdict">'+s.verdict+'</p></div>'+
    '<dl class="perf-grid">'+rows.map(row=>'<div><dt>'+row[0]+'</dt><dd>'+row[1]+'</dd></div>').join('')+'</dl>'+
    '';
}

const perfTracker=createPerfTracker();
let perfLastPaint=0;

export function renderPerfPanel(now){
  if(typeof document==='undefined')return false;
  const panel=document.getElementById('perfPanel');
  const button=document.getElementById('perfBtn');
  const on=perfPanelEnabled();
  if(button){
    button.textContent='Rendimiento: '+(on?'sí':'no');
    button.setAttribute('aria-pressed',on?'true':'false');
  }
  if(!panel)return false;
  panel.hidden=!on;
  if(!on)return true;
  const t=Number(now)||0;
  if(t&&perfLastPaint&&t-perfLastPaint<500)return true;
  perfLastPaint=t;
  const heap=typeof performance!=='undefined'&&performance.memory?performance.memory.usedJSHeapSize:null;
  panel.innerHTML=perfPanelMarkup(perfSnapshot(T3&&T3.renderer,perfTracker,heap,T3&&T3.scene));
  return true;
}

export function recordPerfFrame(nowMs){
  if(!perfPanelEnabled()){perfTracker.last=null;return false;}
  const now=Number(nowMs);
  if(!Number.isFinite(now))return false;
  if(perfTracker.last!=null)recordPerfDt(perfTracker,now-perfTracker.last);
  perfTracker.last=now;
  renderPerfPanel(now);
  return true;
}

export function wirePerfPanel(){
  if(typeof document==='undefined')return false;
  const button=document.getElementById('perfBtn');
  if(!button||button._perfBound)return false;
  button._perfBound=true;
  renderPerfPanel(0);
  button.onclick=()=>{
    setPerfPanelEnabled(!perfPanelEnabled());
    perfTracker.dts.length=0;
    perfTracker.last=null;
    perfLastPaint=0;
    renderPerfPanel(0);
  };
  return true;
}

wirePerfPanel();
