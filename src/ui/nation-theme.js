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

export function applyNationTheme(nation,root){
  const el=root||(typeof document!=='undefined'?document.documentElement:null);
  const vars=nationThemeVars(nation);
  if(el){
    for(const key of Object.keys(vars))el.style.setProperty(key,vars[key]);
    if(nation&&nation.id)el.dataset.nation=nation.id;
    else delete el.dataset.nation;
  }
  return vars;
}
