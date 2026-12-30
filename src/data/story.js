export const STORY_MODES = ['eliminacion', 'baliza', 'dominacion', 'escolta'];

export const STORY_ERAS = [
  {
    id: 'gran-guerra', name: 'La Gran Guerra', from: 1914, to: 1918,
    summary: 'Trincheras, barro y pueblos arrasados, estudiados como simulación: el arte de aguantar.',
    music: 'Ragtime de piano, marchas de banda y armónica de trinchera; el motivo de cada nación entra con instrumentación de época.'
  },
  {
    id: 'segunda-guerra-mundial', name: 'La Segunda Guerra Mundial', from: 1939, to: 1945,
    summary: 'Desembarcos, islas y montañas con el mayor cuidado de tono: antagonistas siempre ficticios.',
    music: 'Big band y swing en el oeste, cuerdas sobrias en el este, percusión y vientos en el Pacífico; nada de himnos ni propaganda.'
  },
  {
    id: 'guerra-fria', name: 'La Guerra Fría', from: 1950, to: 1975,
    summary: 'Corea, Vietnam y el espionaje como tono: la era del Espía, la niebla y la escucha.',
    music: 'Jazz de combo, surf y rock temprano, con la radio de campaña como textura.'
  },
  {
    id: 'guerras-de-coalicion', name: 'Guerras de coalición', from: 1991, to: 2001,
    summary: 'Operaciones conjuntas con varias naciones en la misma escuadra: el embrión del Ejercicio Nación.',
    music: 'Electrónica temprana y sintetizadores; la radio digital sustituye a la analógica.'
  },
  {
    id: 'siglo-xxi', name: 'El siglo XXI', from: 2001, to: 2021,
    summary: 'Táctica urbana y protección de convoyes, estudiadas con distancia y sin nombres recientes.',
    music: 'Producción contemporánea sobria: cuerdas y electrónica contenida.'
  },
  {
    id: 'ejercicio-nacion', name: 'Ejercicio Nación', from: 2026, to: null,
    summary: 'La liga actual: las doce naciones compiten en ejercicios conjuntos y la campaña se cierra donde empieza el competitivo.',
    music: 'El motivo de cada nación en arreglo contemporáneo y el tema principal de CSN como firma.'
  }
];

export const STORY_CHAPTERS = [
  {
    id: 'el-relevo', title: 'El relevo', era: 'gran-guerra', nations: ['fr'],
    mode: 'baliza', map: 'nieve01', mechanic: 'Cobertura y supresión: aguantar la línea.',
    theatre: 'Frente occidental · trincheras', objective: 'Aguanta la baliza central durante 5 turnos sin que la facción rival entre en la zona, o elimina a su escuadra.',
    squad: ['Comando', 'Artillero', 'Médico', 'Ingeniero'], rivalName: 'Columna de la Niebla',
    rival: ['Comando', 'Francotirador', 'Espía'], difficulty: 'recluta',
    note: 'El frente occidental se estancó en trincheras que apenas se movían en años. Relevos como este se hacían de noche y en silencio, porque sostener unos metros costaba vidas. La simulación estudia esa paciencia: cubrir, esperar y no regalar la posición.',
    music: 'Armónica y piano de salón; el motivo francés entra en un clarinete cansado.'
  },
  {
    id: 'barro-y-alambre', title: 'Barro y alambre', era: 'gran-guerra', nations: ['ca'],
    mode: 'eliminacion', map: 'selva01', mechanic: 'Avance por cobertura entre obstáculos.',
    theatre: 'Frente occidental · terreno roto', objective: 'Avanza de cobertura en cobertura y elimina a la escuadra rival de ejercicio.',
    squad: ['Comando', 'Espía', 'Francotirador', 'Capitán'], rivalName: 'Partida del Alambre',
    rival: ['Comando', 'Artillero', 'Ingeniero', 'Médico'], difficulty: 'veterano',
    note: 'Las tropas canadienses se ganaron fama de tropas de asalto en los frentes de barro y alambre de espino. Cada avance se preparaba con artillería y se pagaba en terreno ganado a palmos. Aquí se estudia el salto corto de cobertura en cobertura.',
    music: 'Marcha de banda con tambor sordo; el motivo canadiense en metales graves.'
  },
  {
    id: 'la-cota', title: 'La cota', era: 'gran-guerra', nations: ['au'],
    mode: 'dominacion', map: 'azotea01', mechanic: 'Primera altura: dominar el terreno elevado.',
    theatre: 'Colinas del frente occidental', objective: 'Domina las tres zonas y llega a 10 puntos antes que la facción rival; la zona central está en la altura.',
    squad: ['Francotirador', 'Comando', 'Ingeniero', 'Médico'], rivalName: 'Guardia de la Cota',
    rival: ['Francotirador', 'Comando', 'Espía', 'Artillero'], difficulty: 'recluta',
    note: 'Las unidades australianas pelearon lejos de casa, de las playas de Galípoli a las colinas de Francia. Tomar una cota era ver antes y disparar mejor, y también quedar expuesto a todo el frente. La altura se estudia aquí como ventaja y como riesgo.',
    music: 'Canción de trinchera a coro bajo; el motivo australiano en armónica y guitarra.'
  },
  {
    id: 'el-convoy', title: 'El convoy', era: 'gran-guerra', nations: ['gb'],
    mode: 'escolta', map: 'puerto01', mechanic: 'Escolta: proteger el suministro en movimiento.',
    theatre: 'Ruta de suministro hacia el frente', objective: 'Guía el vehículo de suministro, representado por el dron averiado, hasta la extracción del este en 15 rondas.',
    squad: ['Comando', 'Médico', 'Ingeniero', 'Artillero'], rivalName: 'Interdicción del Muelle',
    rival: ['Francotirador', 'Comando', 'Espía', 'Artillero'], difficulty: 'veterano',
    note: 'Sin convoyes no había frente: munición, comida y correo llegaban por caminos batidos por la artillería. Protegerlos era un trabajo sin gloria y decisivo. La simulación pone el acento en acompañar, no en perseguir.',
    music: 'Ragtime contenido con cuerdas; el motivo británico en trompa lejana.'
  },
  {
    id: 'llegan-los-refuerzos', title: 'Llegan los refuerzos', era: 'gran-guerra', nations: ['us'],
    mode: 'baliza', map: 'desierto01', mechanic: 'Baliza contrarreloj: llegar antes de que caiga la línea.',
    theatre: 'Frente occidental · 1918', objective: 'Toma la baliza central y aguántala durante 5 turnos sin rival dentro, o elimina a la escuadra rival.',
    squad: ['Capitán', 'Comando', 'Artillero', 'Médico'], rivalName: 'Reserva de Ejercicio',
    rival: ['Comando', 'Espía', 'Artillero', 'Ingeniero'], difficulty: 'normal',
    note: 'La llegada de tropas estadounidenses en 1918 inclinó una guerra agotada. Para los soldados que aguantaban desde 1914, ver refuerzos frescos era ver el final. El capítulo estudia la urgencia de llegar a tiempo a un punto que se apaga.',
    music: 'Ragtime de piano más vivo; el motivo estadounidense entra con la banda completa.'
  },
  {
    id: 'marea-baja', title: 'Marea baja', era: 'segunda-guerra-mundial', nations: ['us'],
    mode: 'baliza', map: 'skirmish02', mechanic: 'Despliegues: asegurar la cabeza de playa.',
    note: 'Los desembarcos de Normandía en 1944 abrieron el frente occidental a costa de miles de vidas en unas horas. La marea decidía dónde podían pisar los hombres y dónde quedaban los obstáculos. Se estudia el avance desde la orilla, con respeto por lo que costó.',
    music: 'Big band sobria, sin euforia; el motivo estadounidense en trompetas contenidas.'
  },
  {
    id: 'el-puente', title: 'El puente', era: 'segunda-guerra-mundial', nations: ['gb'],
    mode: 'dominacion', map: 'skirmish10', mechanic: 'Torretas y control de un paso obligado.',
    note: 'Los puentes fueron objetivos constantes porque un río sin paso detiene a un ejército entero. Tomarlos intactos exigía llegar antes que el demolicionista rival. La simulación estudia dominar el cruce y aguantar hasta que llegue el grueso.',
    music: 'Swing de salón de baile lejano; el motivo británico en clarinete solista.'
  },
  {
    id: 'la-cresta', title: 'La cresta', era: 'segunda-guerra-mundial', nations: ['it'],
    mode: 'eliminacion', map: 'azotea01', mechanic: 'Elevación y cobertura en terreno de montaña.',
    note: 'La campaña de Italia fue una guerra de montañas, ríos y pueblos de piedra, lenta y durísima para todos los que la pelearon. Las crestas se tomaban y se perdían al ritmo del clima. Aquí se estudia pelear en altura sin romantizarla.',
    music: 'Cuerdas y mandolina tratada con dignidad; el motivo italiano en violonchelo.'
  },
  {
    id: 'isla-verde', title: 'Isla verde', era: 'segunda-guerra-mundial', nations: ['au'],
    mode: 'eliminacion', map: 'skirmish04', mechanic: 'Emboscada y visión corta en selva.',
    note: 'En el Pacífico, las tropas australianas pelearon en selvas donde la visibilidad era de unos metros y la enfermedad hería tanto como el fuego. La paciencia y el silencio valían más que la velocidad. La simulación estudia moverse sin ser visto.',
    music: 'Percusión suave y vientos de madera; el motivo australiano en flauta grave.'
  },
  {
    id: 'el-invierno', title: 'El invierno', era: 'segunda-guerra-mundial', nations: ['ru'],
    mode: 'eliminacion', map: 'almacen', mechanic: 'Defensa y aguante con recursos escasos.',
    note: 'El frente oriental fue el teatro más mortífero de la guerra y su coste humano se cuenta en millones. Este capítulo no recrea batallas de aniquilación: estudia la defensa, el frío y el aguante de quienes resistieron. La nota es el centro; la partida, solo el estudio.',
    music: 'Cuerdas sobrias y un piano solo; el motivo ruso entra sin fanfarria.'
  },
  {
    id: 'la-fuerza-expedicionaria', title: 'La fuerza expedicionaria', era: 'segunda-guerra-mundial', nations: ['br'],
    mode: 'dominacion', map: 'azotea01', mechanic: 'Demolición y avance en montaña con escuadra aliada.',
    note: 'Brasil envió a Italia una fuerza expedicionaria de unos veinticinco mil hombres, la única de Sudamérica en pelear en Europa. Combatieron en los Apeninos con frío y barro muy lejos de su clima. El capítulo estudia su avance de cresta en cresta junto a sus aliados.',
    music: 'Big band con percusión brasileña tratada con respeto; el motivo de Brasil en trompeta cálida.'
  },
  {
    id: 'la-isla-en-silencio', title: 'La isla en silencio', era: 'segunda-guerra-mundial', nations: ['jp'],
    mode: 'eliminacion', map: 'skirmish11', mechanic: 'Estudio defensivo: posiciones preparadas y disciplina.',
    note: 'La guerra del Pacífico dejó islas enteras marcadas y a sus guarniciones y civiles pagando un precio terrible. Este capítulo estudia la defensa preparada desde el análisis, sin celebrar nada: entender cómo se sostenía una posición y lo que costaba tomarla. La memoria manda sobre el espectáculo.',
    music: 'Percusión y vientos contenidos, sin tópicos; el motivo japonés en cuerda pulsada sobria.'
  },
  {
    id: 'la-patrulla', title: 'La patrulla', era: 'guerra-fria', nations: ['us'],
    mode: 'escolta', map: 'skirmish04', mechanic: 'Patrulla y escolta en terreno de selva.',
    note: 'En Vietnam la guerra se peleó en patrullas pequeñas, con la selva cerrando la vista y la radio como cordón umbilical. Se estudia la táctica de patrulla sin convertirla en espectáculo. Acompañar y volver enteros era ya una victoria pequeña.',
    music: 'Rock temprano y radio de campaña; el motivo estadounidense en guitarra limpia.'
  },
  {
    id: 'niebla', title: 'Niebla', era: 'guerra-fria', nations: ['gb'],
    mode: 'eliminacion', map: 'almacen', mechanic: 'Humo y visión: pelear sin ver.',
    note: 'La Guerra Fría se libró también en la niebla: vigilancia, humo y decisiones con información incompleta. Las unidades británicas hicieron del reconocimiento paciente una especialidad. La simulación estudia avanzar a ciegas con método.',
    music: 'Jazz de combo con escobillas; el motivo británico en saxo tenor.'
  },
  {
    id: 'el-rio', title: 'El río', era: 'guerra-fria', nations: ['fr'],
    mode: 'dominacion', map: 'skirmish02', mechanic: 'Control de orillas y pasos fluviales.',
    note: 'En Indochina los ríos eran carreteras y fronteras a la vez, y controlar un paso era controlar la región. Aquella guerra enseñó, a un coste alto, los límites de pelear lejos de casa. El capítulo estudia el dominio paciente de una orilla.',
    music: 'Jazz de combo y acordeón discreto; el motivo francés en clarinete.'
  },
  {
    id: 'la-escucha', title: 'La escucha', era: 'guerra-fria', nations: ['de'],
    mode: 'dominacion', map: 'skirmish08', mechanic: 'Información y vigilancia: el Espía en su era.',
    note: 'Alemania partida en dos fue el centro de la escucha y el espionaje de la Guerra Fría, con una frontera que cruzaba familias enteras. Saber antes que el rival era media batalla. La simulación estudia ganar información sin disparar primero.',
    music: 'Jazz frío y electrónica primitiva; el motivo alemán en piano y contrabajo.'
  },
  {
    id: 'el-paralelo', title: 'El paralelo', era: 'guerra-fria', nations: ['cn'],
    mode: 'dominacion', map: 'azotea01', mechanic: 'Altura y logística: sostener la colina con poco.',
    note: 'En Corea, los voluntarios chinos cruzaron el río Yalu y pelearon en colinas heladas con una logística mínima y un coste enorme. La guerra terminó en armisticio, sin vencedor, y la península sigue partida. Se estudia sostener la altura administrando cada recurso.',
    music: 'Cuerdas y percusión sobrias; el motivo chino en erhu tratado con dignidad, sin tópico.'
  },
  {
    id: 'desierto-abierto', title: 'Desierto abierto', era: 'guerras-de-coalicion', nations: ['us', 'gb'],
    mode: 'eliminacion', map: 'patio', mechanic: 'Escuadras mixtas: dos naciones, un mando.',
    note: 'En el Golfo, las coaliciones pelearon por primera vez con escuadras de varias banderas bajo un mismo plan. El desierto abierto no ofrecía cobertura y la coordinación lo era todo. La simulación estudia mandar y obedecer entre aliados.',
    music: 'Sintetizadores tempranos y radio digital; los motivos estadounidense y británico se responden.'
  },
  {
    id: 'el-puerto', title: 'El puerto', era: 'guerras-de-coalicion', nations: ['fr', 'ca'],
    mode: 'dominacion', map: 'skirmish02', mechanic: 'Orden de mando del Capitán en escuadra mixta.',
    note: 'Los puertos fueron la puerta de entrada de las operaciones conjuntas y su punto más frágil. Asegurarlos entre varias naciones exigía un idioma común de órdenes. El capítulo estudia esa coordinación en un espacio cerrado y vital.',
    music: 'Electrónica temprana contenida; los motivos francés y canadiense alternan frases.'
  },
  {
    id: 'zona-segura', title: 'Zona segura', era: 'guerras-de-coalicion', nations: ['it'],
    mode: 'eliminacion', map: 'skirmish01', mechanic: 'Defensa de un perímetro de protección.',
    note: 'En los Balcanes, las fuerzas internacionales intentaron proteger a la población civil en medio de una guerra que no era la suya, con éxitos y fracasos que aún pesan. Este capítulo no recrea hechos concretos: estudia defender un perímetro de protección. La lección es el límite de lo que un perímetro puede hacer.',
    music: 'Cuerdas sobre pulso electrónico suave; el motivo italiano en violín solo.'
  },
  {
    id: 'la-ruta-de-la-ayuda', title: 'La ruta de la ayuda', era: 'guerras-de-coalicion', nations: ['es'],
    mode: 'escolta', map: 'skirmish10', mechanic: 'Escolta de convoy humanitario en coalición.',
    note: 'Las tropas españolas escoltaron convoyes de ayuda en Bosnia durante años, en carreteras de montaña y con la población esperando al final de cada ruta. Era una misión de protección, no de conquista. La simulación estudia llegar con la carga intacta.',
    music: 'Electrónica temprana y guitarra sobria; el motivo español entra sin tópico.'
  },
  {
    id: 'azoteas', title: 'Azoteas', era: 'siglo-xxi', nations: ['es'],
    mode: 'dominacion', map: 'azotea01', mechanic: 'Elevación urbana e interacciones entre azoteas.',
    note: 'Las misiones españolas de este siglo se pelearon en ciudades y valles lejanos, con la azotea como puesto de observación y de riesgo. Dominar la altura urbana sin dañar a quien vive debajo era la tensión constante. Se estudia esa lectura vertical del mapa.',
    music: 'Cuerdas y electrónica contenida; el motivo español en arreglo contemporáneo.'
  },
  {
    id: 'el-mercado', title: 'El mercado', era: 'siglo-xxi', nations: ['ca'],
    mode: 'dominacion', map: 'skirmish07', mechanic: 'Dominación urbana entre puestos y callejones.',
    note: 'Las tropas canadienses patrullaron ciudades donde el mercado era el centro de la vida y también el lugar más expuesto. Controlar un espacio así sin convertirlo en campo de batalla era el verdadero examen. La simulación estudia presencia y contención.',
    music: 'Producción sobria con piano; el motivo canadiense en cuerdas cálidas.'
  },
  {
    id: 'convoy', title: 'Convoy', era: 'siglo-xxi', nations: ['au'],
    mode: 'escolta', map: 'skirmish10', mechanic: 'Protección de convoyes en ruta urbana.',
    note: 'Proteger convoyes fue la tarea diaria de muchas unidades en las guerras de este siglo, y la más expuesta a emboscadas. Las tropas australianas hicieron de la escolta metódica una firma. El capítulo estudia avanzar sin perder a nadie por el camino.',
    music: 'Electrónica contenida y percusión seca; el motivo australiano en sintetizador grave.'
  },
  {
    id: 'el-perimetro', title: 'El perímetro', era: 'siglo-xxi', nations: ['de'],
    mode: 'baliza', map: 'patio', mechanic: 'Baliza y defensa de base avanzada.',
    note: 'Las bases avanzadas de este siglo eran islas de orden en territorio hostil, y su perímetro se defendía cada noche. Las unidades alemanas sostuvieron posiciones así durante años lejos de casa. Se estudia aguantar el anillo hasta que amanece.',
    music: 'Cuerdas tensas sobre pulso mínimo; el motivo alemán en electrónica sobria.'
  },
  {
    id: 'jornada-inaugural', title: 'Jornada inaugural', era: 'ejercicio-nacion', nations: [],
    mode: 'eliminacion', map: 'sam3d01', mechanic: 'Todo el sistema junto: primera jornada de liga.',
    note: 'El Ejercicio Nación abre la temporada con tu nación en el patio de maniobras, frente a rivales de ejercicio y sin nada que lamentar. Aquí la historia se convierte en deporte táctico. Lo aprendido en las eras anteriores se pone a prueba sin coste humano.',
    music: 'El tema principal de CSN presenta la liga; tu motivo nacional entra en arreglo contemporáneo.'
  },
  {
    id: 'la-liga', title: 'La liga', era: 'ejercicio-nacion', nations: [],
    mode: 'eliminacion', map: 'sam3d01', mechanic: 'Guerra de Naciones: tu nación contra la campeona.',
    note: 'La liga permanente enfrenta a las doce naciones en simulaciones pactadas, con reglas claras y revancha el sábado siguiente. Es la academia convertida en competición. Ganar aquí no humilla a nadie: ordena la tabla.',
    music: 'Motivos nacionales en arreglo contemporáneo, respondiéndose por turnos.'
  },
  {
    id: 'semana-grande', title: 'Semana grande', era: 'ejercicio-nacion', nations: [],
    mode: 'dominacion', map: 'sam3d01', mechanic: 'Torneo de dominación con todo el sistema junto.',
    note: 'La semana grande concentra el torneo de dominación de la liga, con las gradas llenas de cadetes de las doce naciones. Cada zona dominada cuenta para la temporada. El estudio de un siglo se resume en saber ocupar el terreno.',
    music: 'Tema principal en versión de torneo, con los doce motivos en rotación.'
  },
  {
    id: 'la-final', title: 'La final', era: 'ejercicio-nacion', nations: [],
    mode: 'baliza', map: 'sam3d01', mechanic: 'Baliza contra la nación en racha: final de temporada.',
    note: 'La final de temporada se juega a baliza contra la nación en racha, y la campaña se cierra donde empieza el competitivo. De la trinchera a la liga: ese arco es la historia del juego. El trofeo se levanta entre rivales que mañana entrenan juntos.',
    music: 'El tema principal de CSN a plena orquesta contemporánea; desenlace sin fanfarria militar.'
  }
];

export function storyEraById(eraId) {
  return STORY_ERAS.find(era => era.id === eraId) || null;
}

export function storyChaptersByEra(eraId) {
  return STORY_CHAPTERS.filter(chapter => chapter.era === eraId);
}

export function storyChaptersByNation(nationId) {
  return STORY_CHAPTERS.filter(chapter => chapter.nations.includes(nationId));
}

export function validateStoryRefs(refs) {
  const errors = [];
  const eraIds = new Set(STORY_ERAS.map(era => era.id));
  const nationIds = new Set((refs.nations || []).map(nation => nation.id));
  const mapIds = new Set(Object.keys(refs.maps || {}));
  const modes = new Set(refs.modes || STORY_MODES);
  const seen = new Set();
  for (const chapter of STORY_CHAPTERS) {
    if (seen.has(chapter.id)) errors.push('id duplicado: ' + chapter.id);
    seen.add(chapter.id);
    if (!eraIds.has(chapter.era)) errors.push(chapter.id + ': era desconocida ' + chapter.era);
    if (!modes.has(chapter.mode)) errors.push(chapter.id + ': modo desconocido ' + chapter.mode);
    if (mapIds.size && !mapIds.has(chapter.map)) errors.push(chapter.id + ': mapa desconocido ' + chapter.map);
    for (const nationId of chapter.nations) {
      if (nationIds.size && !nationIds.has(nationId)) errors.push(chapter.id + ': nación desconocida ' + nationId);
    }
    if (!chapter.note || !chapter.mechanic || !chapter.music) errors.push(chapter.id + ': campos vacíos');
  }
  return errors;
}
