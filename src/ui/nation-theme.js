export const NATION_THEME_DEFAULTS={'--nation-1':'#7a2230','--nation-2':'#8a9a5b','--nation-3':'#c9a227'};

const HEX=/^#[0-9a-f]{6}$/i;

export function nationThemeVars(nation){
  const colors=nation&&Array.isArray(nation.colors)?nation.colors:[];
  const vars={};
  ['--nation-1','--nation-2','--nation-3'].forEach((key,i)=>{
    vars[key]=HEX.test(colors[i]||'')?colors[i]:NATION_THEME_DEFAULTS[key];
  });
  return vars;
}

export function nationAccentColors(nation){
  const colors=Object.values(nationThemeVars(nation)).filter(color=>{
    const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
    return Math.max(...rgb)-Math.min(...rgb)>=45;
  });
  const first=colors[0]||'#c9a227';
  const distinct=colors.find(color=>color.toLowerCase()!==first.toLowerCase());
  return {'--nation-accent':first,'--nation-highlight':distinct||'#c9a227'};
}

export function applyNationTheme(nation,root){
  const el=root||(typeof document!=='undefined'?document.documentElement:null);
  const vars=nationThemeVars(nation);
  if(el){
    for(const [key,value] of Object.entries({...vars,...nationAccentColors(nation)}))el.style.setProperty(key,value);
    if(nation&&nation.id)el.dataset.nation=nation.id;
    else delete el.dataset.nation;
  }
  return vars;
}
