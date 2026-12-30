export const NATION_MAP_MODES=['eliminacion','baliza','dominacion','escolta'];

export const NATION_MAP_MODE_LABELS={
  eliminacion:'Eliminación',
  baliza:'Baliza',
  dominacion:'Dominación',
  escolta:'Escolta'
};

export const NATION_MAP_ROTATION=[
  {id:'azotea01',theatre:'Azotea',modes:NATION_MAP_MODES,desc:'Plataforma central elevada con cuatro escaleras: quien sube manda sobre la baliza.'},
  {id:'sam3d01',theatre:'Ciudad',modes:NATION_MAP_MODES,desc:'Patio de maniobras urbano con barreras SAM 3D y carriles cortos entre muros.'},
  {id:'puerto01',theatre:'Puerto',modes:NATION_MAP_MODES,desc:'Muelle de contenedores con pasillos de carga y barriles junto a las zonas.'},
  {id:'desierto01',theatre:'Desierto',modes:NATION_MAP_MODES,desc:'Dos mesetas gemelas en esquinas opuestas y centro abierto de arena.'},
  {id:'nieve01',theatre:'Nieve',modes:NATION_MAP_MODES,desc:'Campo abierto nevado, líneas de tiro largas y poca cobertura dura.'},
  {id:'selva01',theatre:'Selva',modes:NATION_MAP_MODES,desc:'Dos crestas elevadas al norte y al sur, centro llano entre vegetación densa.'}
];

export const NATION_MAP_IDS=NATION_MAP_ROTATION.map(m=>m.id);

export function nationMapInfo(id){
  return NATION_MAP_ROTATION.find(m=>m.id===id)||null;
}

export function nationMapModesText(id){
  const info=nationMapInfo(id);
  if(!info)return '';
  return info.modes.map(mode=>NATION_MAP_MODE_LABELS[mode]||mode).join(' · ');
}
