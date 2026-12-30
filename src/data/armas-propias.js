import { ARMAS_PROPIAS_ART } from './armas-propias-manifest.js';

const ROWS=[
['csn_m82_barrett','Antimaterial Barrett M82-Air','Francotirador','Principal','Francotirador',100,10,5,'Antimaterial de un solo golpe que castiga cualquier asomo lejano, a cambio de devorar energía.'],
['csn_awm_charger','AWM Charger','Francotirador','Principal','Francotirador',72,10,4,'Cerrojo clásico para cerrar pasillos largos con un disparo medido y sin prisas.'],
['csn_vss_vintorez','VSS Vintorez','Francotirador','Principal','Francotirador',54,8,3,'Semiautomático contenido para enlazar tiros de apoyo desde la segunda línea.'],
['csn_m200_intervention','M200 Intervention','Francotirador','Principal','Francotirador',70,10,4,'Precisión de largo alcance pensada para decidir duelos de francotiradores.'],
['csn_psg1_marksman','PSG1 Marksman','Francotirador','Principal','Francotirador',50,10,3,'Ritmo semiautomático para rematar objetivos que un cerrojo dejaría escapar.'],
['csn_dsr1_sniper','DSR-1 Sniper','Francotirador','Principal','Francotirador',68,9,4,'Golpe seco a media-larga distancia, ideal para guardar una esquina clave.'],
['csn_tac50_sniper','TAC-50 Sniper','Francotirador','Principal','Francotirador',92,10,4,'Casi antimaterial, pero un punto más barato que el M82 para quien acierta a la primera.'],
['csn_dvl10_sniper','DVL-10 Sniper','Francotirador','Principal','Francotirador',62,9,3,'Cerrojo económico que premia la paciencia sin exigir tanta energía por tiro.'],
['csn_axmc_sniper','AXMC Sniper','Francotirador','Principal','Francotirador',71,9,4,'Daño alto en distancias algo menores, perfecto para dominar el centro del mapa.'],
['csn_orsis_sniper','ORSIS Sniper','Francotirador','Principal','Francotirador',67,10,4,'Alcance pleno con pegada sólida para vigilar rutas sin exponerse.'],
['csn_cg84_launcher','CG84 Launcher','Artillero','Principal','Lanzacohetes',82,6,5,'Cohete de área para desalojar coberturas, caro pero capaz de abrir una brecha.'],
['csn_vulcan_minigun','Vulcan Minigun','Artillero','Principal','Ametralladoras',36,6,4,'Muro de fuego en corto-medio alcance que obliga al rival a no cruzar.'],
['csn_m249_saw','M249 SAW','Artillero','Principal','Ametralladoras',28,6,3,'Supresión sostenida y barata para acompañar el avance del equipo.'],
['csn_pkm_heavy','PKM Heavy','Artillero','Principal','Ametralladoras',32,7,4,'Pegada pesada a larga distancia para convertir una ventana en fortín.'],
['csn_milkor_mgl','Milkor MGL','Artillero','Principal','Lanzagranadas',52,5,4,'Granadas en arco que castigan a quien se atrinchera tras un muro bajo.'],
['csn_mg5_artillery','MG5 Artillery','Artillero','Principal','Ametralladoras',30,7,4,'Equilibrio entre daño y alcance para sostener una línea de tiro.'],
['csn_negev_artillery','Negev Artillery','Artillero','Principal','Ametralladoras',25,6,3,'Opción ligera de fuego continuo cuando la energía escasea.'],
['csn_m60e6_artillery','M60E6 Artillery','Artillero','Principal','Ametralladoras',34,6,4,'Daño contundente en distancias medias, pensado para aguantar oleadas.'],
['csn_rpk16_artillery','RPK-16 Artillery','Artillero','Principal','Ametralladoras',25,7,3,'Apoyo móvil de largo alcance que no frena tanto al artillero.'],
['csn_m240l_artillery','M240L Artillery','Artillero','Principal','Ametralladoras',31,7,4,'Fiable en la defensa de un punto, con daño constante tiro a tiro.'],
['csn_vityaz_spy','Vityaz Spy','Espía','Principal','Subfusiles',22,4,2,'Subfusil equilibrado para infiltrarse y salir disparando sin hacer ruido de más.'],
['csn_mp7_stealth','MP7 Stealth','Espía','Principal','Subfusiles',19,3,1,'Barato y compacto, para rematar de cerca tras una buena infiltración.'],
['csn_vector_vial','Vector Vial','Espía','Principal','Subfusiles',26,3,2,'Ráfaga brutal a quemarropa que se apaga en cuanto crece la distancia.'],
['csn_asval_spy','AS Val Spy','Espía','Principal','Subfusiles',24,4,2,'Pegada contenida para emboscar patrullas antes de que den la alarma.'],
['csn_mpx_spy','MPX Spy','Espía','Principal','Subfusiles',20,4,1,'Económico y manejable, útil cuando la energía debe guardarse para huir.'],
['csn_p90stealth_spy','P90 Stealth','Espía','Principal','Subfusiles',22,4,2,'Ritmo constante para limpiar habitaciones sin perder el paso.'],
['csn_apc9sd_spy','APC9 SD Spy','Espía','Principal','Subfusiles',18,3,1,'El más discreto del lote, pensado para pasar y no para protagonizar tiroteos.'],
['csn_mp5sd6_spy','MP5SD6 Spy','Espía','Principal','Subfusiles',21,4,2,'Control fino y sigilo para tiros cortos desde la sombra.'],
['csn_scorpion_spy','Scorpion Spy','Espía','Principal','Subfusiles',17,4,1,'Pequeño y baratísimo, un seguro de vida cuando todo sale mal de cerca.'],
['csn_rattler_spy','Rattler Spy','Espía','Principal','Subfusiles',25,3,2,'El subfusil con más mordida del espía, a costa de hacerse notar.'],
['csn_p90_medic','P90 Medic','Médico','Principal','Subfusiles',23,4,2,'Defensa cercana y constante mientras se cubre a un compañero caído.'],
['csn_g36c_medic','G36C Medic','Médico','Principal','Fusiles de asalto',27,6,3,'Fusil compacto para apoyar desde segunda línea sin perder movilidad.'],
['csn_mp5_medic','MP5 Medic','Médico','Principal','Subfusiles',20,4,1,'Sencillo y barato, deja energía libre para curar y reposicionarse.'],
['csn_mp9_medic','MP9 Medic','Médico','Principal','Subfusiles',18,3,1,'Defensa personal mínima para quien prefiere gastar en el equipo.'],
['csn_auga3_medic','AUG A3 Medic','Médico','Principal','Fusiles de asalto',29,6,3,'Pegada de fusil pleno para que el médico también gane duelos medios.'],
['csn_scarl_medic','SCAR-L Medic','Médico','Principal','Fusiles de asalto',28,7,3,'Alcance extra para cubrir rescates desde una posición segura.'],
['csn_g36k_medic','G36K Medic','Médico','Principal','Fusiles de asalto',26,6,2,'Eficiente y dócil, el fusil de quien dispara solo cuando importa.'],
['csn_umpmed_medic','UMP Medic','Médico','Principal','Subfusiles',24,3,2,'Golpes cortos y fuertes para despejar la zona del herido.'],
['csn_hk416med_medic','HK416 Medic','Médico','Principal','Fusiles de asalto',27,7,3,'Precisión a distancia para mantener a raya a quien caza al médico.'],
['csn_f2000_medic','F2000 Medic','Médico','Principal','Fusiles de asalto',29,5,3,'Bullpup de daño alto en corto-medio, cómodo entre coberturas.'],
['csn_ump_breacher','UMP Breacher','Ingeniero','Principal','Subfusiles',24,3,2,'Para entrar primero en una sala y que el segundo disparo no haga falta.'],
['csn_m32_breacher','M32 Breacher','Ingeniero','Principal','Lanzagranadas',48,5,4,'Granadas para reventar defensas antes de cruzar la puerta.'],
['csn_spas12_engineer','SPAS-12 Engineer','Ingeniero','Principal','Escopetas',54,2,3,'Escopeta de asalto que limpia esquinas con autoridad.'],
['csn_scar_eglm','SCAR EGLM','Ingeniero','Principal','Fusiles de asalto',28,6,3,'Fusil versátil para el ingeniero que no quiere depender solo de la escopeta.'],
['csn_aa12_engineer','AA-12 Engineer','Ingeniero','Principal','Escopetas',42,2,2,'Automática y barata por tiro, ideal para saturar un pasillo.'],
['csn_ksg_engineer','KSG Engineer','Ingeniero','Principal','Escopetas',60,2,3,'Un solo cartucho que decide el duelo si el ingeniero llega a su distancia.'],
['csn_m1014_engineer','M1014 Engineer','Ingeniero','Principal','Escopetas',48,2,2,'Semiautomática eficiente para encadenar tiros sin vaciar la energía.'],
['csn_origin12_engineer','Origin-12 Engineer','Ingeniero','Principal','Escopetas',44,3,2,'Un paso más de alcance que la media, útil en salas amplias.'],
['csn_vepr12_engineer','Vepr-12 Engineer','Ingeniero','Principal','Escopetas',52,3,3,'Daño y alcance de escopeta para defender la obra sin retroceder.'],
['csn_saiga12_engineer','Saiga-12 Engineer','Ingeniero','Principal','Escopetas',46,2,2,'Robusta y económica, la escopeta de trabajo diario del ingeniero.'],
['csn_aug_bullpup','AUG Bullpup','Comando','Principal','Fusiles de asalto',28,7,3,'Bullpup de largo alcance para comandar el centro con tiros precisos.'],
['csn_m4_carbine','M4 Carbine','Comando','Principal','Fusiles de asalto',27,6,2,'El fusil de referencia, equilibrado en daño, alcance y coste.'],
['csn_honey_badger','Honey Badger','Comando','Principal','Subfusiles',25,3,1,'Compacto y barato para asaltos relámpago por el flanco.'],
['csn_ak105_commando','AK-105 Commando','Comando','Principal','Fusiles de asalto',29,5,2,'Mucha pegada en corto-medio sin disparar el coste de energía.'],
['csn_mk18_commando','MK18 Commando','Comando','Principal','Fusiles de asalto',26,7,2,'Carabina eficiente que rinde sorprendentemente bien de lejos.'],
['csn_famas_commando','FAMAS Commando','Comando','Principal','Fusiles de asalto',29,6,3,'Ráfagas de daño máximo para ganar el duelo medio a pulso.'],
['csn_acr_commando','ACR Commando','Comando','Principal','Fusiles de asalto',28,6,3,'Suave y constante, pensado para no perder el hilo del tiroteo.'],
['csn_x95_commando','X95 Commando','Comando','Principal','Fusiles de asalto',27,5,2,'Bullpup ágil para girar esquinas sin ceder daño.'],
['csn_g36kv_commando','G36KV Commando','Comando','Principal','Fusiles de asalto',26,6,2,'Ligero de coste y fiable, para avanzar tiro a tiro.'],
['csn_ak47_commando','AK-47 Commando','Comando','Principal','Fusiles de asalto',30,5,3,'El clásico golpe duro de cerca, pagado con energía extra.'],
['csn_hk417_officer','HK417 Officer','Capitán','Principal','Fusiles de asalto',31,6,3,'Fusil de batalla de oficial, daño serio para liderar desde el frente.'],
['csn_mcx_spear','MCX Spear','Capitán','Principal','Fusiles de asalto',30,7,3,'Alcance y pegada para que el capitán marque el ritmo del avance.'],
['csn_bren2_officer','Bren 2 Officer','Capitán','Principal','Fusiles de asalto',27,7,2,'Eficiente a distancia, reserva energía para las órdenes y el equipo.'],
['csn_fal_osw','FAL OSW','Capitán','Principal','Fusiles de asalto',33,5,3,'Corto y brutal, un FAL recortado para mandar en espacios cerrados.'],
['csn_galil_captain','Galil Captain','Capitán','Principal','Fusiles de asalto',29,6,2,'Duro y económico, el fusil de un capitán que no desperdicia nada.'],
['csn_g28_captain','G28 Captain','Capitán','Principal','Francotirador',44,8,3,'Tirador designado para castigar de lejos sin dejar de ser capitán.'],
['csn_hk433_captain','HK433 Captain','Capitán','Principal','Fusiles de asalto',28,6,2,'Moderno y equilibrado, sin florituras ni gastos de más.'],
['csn_scarh_captain','SCAR-H Captain','Capitán','Principal','Fusiles de asalto',32,6,3,'Pegada pesada en cada tiro para imponer respeto en el centro.'],
['csn_sg553_captain','SG 553 Captain','Capitán','Principal','Fusiles de asalto',27,6,2,'Preciso y barato de usar, ideal para un mando que calcula.'],
['csn_arx160_captain','ARX160 Captain','Capitán','Principal','Fusiles de asalto',28,7,3,'Alcance generoso para cubrir al escuadrón mientras avanza.'],
['csn_mk23_socom','MK23 SOCOM','Espía','Alternativa','Pistolas',32,3,2,'Pistola grande de operaciones especiales, casi un subfusil de bolsillo.'],
['csn_saber_captain_alt','Saber','Capitán','Alternativa','Cuerpo a cuerpo',52,1,3,'Sable de oficial para resolver a la antigua cuando el rival se acerca.'],
['csn_ghillie_knife_sniper_alt','Ghillie Knife','Francotirador','Alternativa','Cuerpo a cuerpo',40,1,2,'Cuchillo de camuflaje para el francotirador descubierto en su nido.'],
['csn_vp9_sniper_alt','VP9','Francotirador','Alternativa','Pistolas',24,3,1,'Secundaria barata para defender el puesto mientras se reubica.'],
['csn_revolver_artillery_alt','Revolver Artillery','Artillero','Alternativa','Pistolas',38,3,2,'Revólver de daño máximo para cuando la ametralladora se queda seca.'],
['csn_p226_medic_alt','P226 Medic','Médico','Alternativa','Pistolas',25,3,1,'Pistola fiable y económica para no dejar al herido sin cobertura.'],
['csn_wrench_engineer_alt','Wrench','Ingeniero','Alternativa','Herramientas',16,1,1,'Llave inglesa de apuro, más herramienta que arma, pero duele igual.'],
['csn_m9a3_commando_alt','M9A3','Comando','Alternativa','Pistolas',23,3,1,'Secundaria clásica de coste mínimo para seguir en la pelea.'],
['csn_m9bayonet_commando_alt','M9 Bayonet','Comando','Alternativa','Cuerpo a cuerpo',42,1,2,'Bayoneta de asalto para el último metro del avance.'],
['csn_karambit_spy_alt','Karambit','Espía','Alternativa','Cuerpo a cuerpo',46,1,2,'Garra curva de espía, rápida y silenciosa en el cuerpo a cuerpo.'],
['csn_sledgehammer_artillery_alt','Sledgehammer','Artillero','Alternativa','Cuerpo a cuerpo',62,1,3,'Maza de demolición que convierte un golpe en sentencia.'],
['csn_scalpel_medic_alt','Scalpel','Médico','Alternativa','Equipo médico',20,1,1,'Bisturí de precisión, daño pequeño pero coste casi nulo.'],
['csn_usp_engineer_alt','USP','Ingeniero','Alternativa','Pistolas',28,3,2,'Pistola sólida para defender la posición mientras se repara.'],
['csn_katana_spy_alt','Katana','Espía','Alternativa','Cuerpo a cuerpo',56,1,3,'Filo largo y letal para quien se infiltra hasta tocar al rival.'],
['csn_hiddenblades_spy_alt','Hidden Blades','Espía','Alternativa','Cuerpo a cuerpo',44,1,2,'Hojas ocultas de asesinato cercano, sin ruido ni aviso.'],
['csn_dualpistols_spy_alt','Dual Pistols','Espía','Alternativa','Pistolas',34,3,2,'Dos pistolas a la vez, espectáculo y daño cuando la cobertura salta.'],
['csn_p226_captain_alt','P226 Captain','Capitán','Alternativa','Pistolas',30,3,2,'Versión de oficial, más pegada para mandar también de cerca.'],
['csn_revolver_captain_alt','Revolver Captain','Capitán','Alternativa','Pistolas',36,3,2,'Revólver de mando que impone en cada disparo suelto.'],
['csn_kukri_sniper_alt','Kukri','Francotirador','Alternativa','Cuerpo a cuerpo',48,1,2,'Hoja curva pesada para defender el nido sin gastar energía de tiro.'],
['csn_contender_sniper_alt','Contender','Francotirador','Alternativa','Pistolas',54,7,3,'Pistola de un solo tiro y largo alcance, un francotirador de bolsillo.'],
['csn_g18auto_sniper_alt','G18 Auto','Francotirador','Alternativa','Pistolas',25,2,1,'Automática nerviosa para espantar a quien sube a por el francotirador.'],
['csn_dagger_captain_alt','Dagger','Capitán','Alternativa','Cuerpo a cuerpo',38,1,1,'Daga barata de oficial, último recurso sin coste apenas.'],
['csn_1911_captain_alt','1911','Capitán','Alternativa','Pistolas',34,3,2,'Clásica de gran calibre, daño honesto en cada disparo.'],
['csn_deserteagle_artillery_alt','Desert Eagle','Artillero','Alternativa','Pistolas',38,3,2,'La pistola más bruta, a juego con el carácter del artillero.'],
['csn_tomahawk_engineer_alt','Tomahawk','Ingeniero','Alternativa','Cuerpo a cuerpo',50,1,2,'Hacha de brecha que sirve para puertas y para duelos.'],
['csn_m320snub_artillery_alt','M320 Snub','Artillero','Alternativa','Lanzagranadas',64,4,3,'Lanzagranadas corto de gran daño para limpiar una cobertura cercana.'],
['csn_sapperaxe_artillery_alt','Sapper Axe','Artillero','Alternativa','Cuerpo a cuerpo',58,1,3,'Hacha de zapador, herramienta de asedio y arma a la vez.'],
['csn_sawedoff_engineer_alt','Sawed-Off','Ingeniero','Alternativa','Escopetas',54,2,2,'Recortada de bolsillo, devastadora si el ingeniero deja acercarse.'],
['csn_tanto_engineer_alt','Tanto','Ingeniero','Alternativa','Cuerpo a cuerpo',43,1,2,'Hoja corta y firme para peleas entre maquinaria y escombros.'],
['csn_medrevolver_medic_alt','Med Revolver','Médico','Alternativa','Pistolas',33,3,2,'Revólver del médico, para que curar no signifique estar indefenso.'],
['csn_medinjector_medic_alt','Med Injector','Médico','Alternativa','Equipo médico',16,1,1,'Inyector de campaña, daño simbólico y coste mínimo en apuros.'],
['csn_medbaton_medic_alt','Med Baton','Médico','Alternativa','Equipo médico',26,1,2,'Porra médica para apartar enemigos del herido a golpes.'],
['csn_fnx45_commando_alt','FNX-45','Comando','Alternativa','Pistolas',31,3,2,'Pistola táctica de buen daño para cerrar el asalto.'],
['csn_lighttomahawk_commando_alt','Light Tomahawk','Comando','Alternativa','Cuerpo a cuerpo',36,1,1,'Hacha ligera y baratísima para el golpe de gracia.'],
['csn_raffica_commando_alt','Raffica','Comando','Alternativa','Pistolas',25,4,2,'Pistola de ráfaga con un paso extra de alcance para el comando.']
];

export const ARMAS_PROPIAS=ROWS.map(([id,name,role,slot,cat,dmg,rng,cost,desc])=>({
  id,name,role,slot,cat,dmg,rng,cost,desc,
  progressKey:id==='csn_tac50_sniper'?'CSN-SR-07':id
}));
export const ARMAS_PROPIAS_BY_ID=Object.fromEntries(ARMAS_PROPIAS.map(weapon=>[weapon.id,weapon]));
export const ARMAS_PROPIAS_TIER_KEYS=[
  ...Array.from({length:5},(_,star)=>['bronce','plata','oro'].map(metal=>'star'+(star+1)+'-'+metal)).flat(),
  'suprema'
];

export function armaPropiaTierKey(tierIndex){
  const index=Math.max(0,Math.min(ARMAS_PROPIAS_TIER_KEYS.length-1,Math.floor(Number(tierIndex))||0));
  return ARMAS_PROPIAS_TIER_KEYS[index];
}

export function armaPropiaArtInfo(id,tierIndex=0,manifest=ARMAS_PROPIAS_ART){
  const available=manifest&&Array.isArray(manifest[id])?manifest[id]:[];
  const tier=armaPropiaTierKey(tierIndex);
  const hasTierArt=available.includes(tier);
  const file=hasTierArt?tier:'estandar';
  return {
    tier,
    file,
    hasTierArt,
    path:'assets/armas-propias/'+id+'/'+file+'.jpg',
    thumbPath:'assets/armas-propias-mini/'+id+'/'+file+'.webp'
  };
}

export function armaPropiaArtPath(id,tierIndex=0,manifest=ARMAS_PROPIAS_ART){
  return armaPropiaArtInfo(id,tierIndex,manifest).path;
}

export function armasPropiasForRole(role){
  return ARMAS_PROPIAS.filter(weapon=>weapon.role===role);
}
