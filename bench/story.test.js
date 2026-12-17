'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

let dataPromise;
function loadData() {
  if (!dataPromise) {
    dataPromise = Promise.all([
      import('../src/data/story.js'),
      import('../src/data/nations.js'),
      import('../src/data/maps.js')
    ]).then(([story, nations, maps]) => ({ ...story, ...nations, ...maps }));
  }
  return dataPromise;
}

const OPERACIONES_PROHIBIDAS = [
  'tormenta del desierto', 'desert storm', 'escudo del desierto', 'desert shield',
  'libertad duradera', 'enduring freedom', 'libertad iraquí', 'iraqi freedom',
  'overlord', 'barbarroja', 'barbarossa', 'market garden', 'antorchas aliadas',
  'operación anaconda', 'anaconda', 'furia épica', 'epic fury'
];
const VILLANOS_PROHIBIDOS = [
  'los nazis', 'el eje', 'los soviéticos', 'los comunistas', 'el vietcong',
  'los talibanes', 'al qaeda', 'al-qaeda', 'isis', 'daesh', 'estado islámico',
  'enemigo alemán', 'enemigos alemanes', 'enemigo japonés', 'enemigos japoneses',
  'enemigo ruso', 'enemigos rusos', 'enemigo chino', 'enemigos chinos'
];
const PAIS_AGRESOR = /\b(alemania|rusia|china|japón|francia|españa|italia|brasil|canadá|australia)\s+(invadió|atacó|agredió|arrasó|masacró)\b/i;

test('6 eras con años crecientes y campos completos', async () => {
  const { STORY_ERAS } = await loadData();
  assert.equal(STORY_ERAS.length, 6);
  const ids = new Set(STORY_ERAS.map(era => era.id));
  assert.equal(ids.size, 6, 'ids de era únicos');
  for (let i = 0; i < STORY_ERAS.length; i++) {
    const era = STORY_ERAS[i];
    assert.match(era.id, /^[a-z0-9-]+$/);
    assert.ok(era.name && era.summary && era.music, 'era incompleta: ' + era.id);
    assert.ok(Number.isInteger(era.from), 'año inicial entero: ' + era.id);
    assert.ok(era.to === null || era.to > era.from, 'rango de años válido: ' + era.id);
    if (i > 0) assert.ok(era.from > STORY_ERAS[i - 1].from, 'años de era crecientes');
  }
});

test('capítulos: ids únicos, referencias válidas y campos completos', async () => {
  const data = await loadData();
  const { STORY_CHAPTERS, STORY_ERAS, STORY_MODES, NATIONS, MAP_DEFS, validateStoryRefs } = data;
  const ids = STORY_CHAPTERS.map(chapter => chapter.id);
  assert.equal(new Set(ids).size, ids.length, 'ids de capítulo únicos');
  const eraIds = new Set(STORY_ERAS.map(era => era.id));
  const nationIds = new Set(NATIONS.map(nation => nation.id));
  for (const chapter of STORY_CHAPTERS) {
    assert.match(chapter.id, /^[a-z0-9-]+$/, 'slug estable: ' + chapter.id);
    assert.ok(chapter.title && chapter.mechanic && chapter.music, 'capítulo incompleto: ' + chapter.id);
    assert.ok(eraIds.has(chapter.era), 'era desconocida en ' + chapter.id);
    assert.ok(STORY_MODES.includes(chapter.mode), 'modo inválido en ' + chapter.id);
    assert.ok(MAP_DEFS[chapter.map], 'mapa desconocido en ' + chapter.id + ': ' + chapter.map);
    for (const nationId of chapter.nations) {
      assert.ok(nationIds.has(nationId), 'nación desconocida en ' + chapter.id + ': ' + nationId);
    }
    if (chapter.era !== 'ejercicio-nacion') {
      assert.ok(chapter.nations.length >= 1, 'sin nación protagonista: ' + chapter.id);
    }
  }
  assert.deepEqual(validateStoryRefs({ nations: NATIONS, maps: MAP_DEFS, modes: STORY_MODES }), []);
});

test('las 12 naciones protagonizan al menos un capítulo', async () => {
  const { STORY_CHAPTERS, NATIONS } = await loadData();
  const protagonistas = new Set(STORY_CHAPTERS.map(chapter => chapter.nations[0]).filter(Boolean));
  for (const nation of NATIONS) {
    assert.ok(protagonistas.has(nation.id), 'sin protagonismo: ' + nation.id);
  }
});

test('cada era tiene al menos 3 capítulos y los helpers filtran bien', async () => {
  const { STORY_ERAS, STORY_CHAPTERS, storyChaptersByEra, storyChaptersByNation, storyEraById } = await loadData();
  let total = 0;
  for (const era of STORY_ERAS) {
    const chapters = storyChaptersByEra(era.id);
    assert.ok(chapters.length >= 3, 'era con menos de 3 capítulos: ' + era.id);
    assert.ok(chapters.every(chapter => chapter.era === era.id));
    total += chapters.length;
  }
  assert.equal(total, STORY_CHAPTERS.length);
  assert.equal(storyEraById(STORY_ERAS[0].id), STORY_ERAS[0]);
  assert.equal(storyEraById('no-existe'), null);
  for (const chapter of storyChaptersByNation('br')) assert.ok(chapter.nations.includes('br'));
  assert.ok(storyChaptersByNation('jp').length >= 1);
  assert.ok(storyChaptersByNation('cn').length >= 1);
});

test('notas históricas con tono de la biblia: sin operaciones recientes ni países villanos', async () => {
  const { STORY_CHAPTERS, STORY_ERAS } = await loadData();
  const textos = [
    ...STORY_ERAS.map(era => era.name + ' ' + era.summary + ' ' + era.music),
    ...STORY_CHAPTERS.map(chapter => chapter.title + ' ' + chapter.note + ' ' + chapter.mechanic + ' ' + chapter.music)
  ];
  for (const chapter of STORY_CHAPTERS) {
    assert.ok(chapter.note.trim().length > 80, 'nota histórica vacía o corta: ' + chapter.id);
    const frases = chapter.note.split(/[.!?]+/).filter(parte => parte.trim().length > 0);
    assert.ok(frases.length >= 2 && frases.length <= 3, 'nota de 2-3 frases en ' + chapter.id + ': ' + frases.length);
  }
  const contiene = (texto, frase) => new RegExp('(^|[^a-záéíóúñ])' + frase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-záéíóúñ]|$)', 'i').test(texto);
  for (const texto of textos) {
    for (const prohibida of OPERACIONES_PROHIBIDAS) {
      assert.ok(!contiene(texto, prohibida), 'operación real prohibida: ' + prohibida);
    }
    for (const prohibido of VILLANOS_PROHIBIDOS) {
      assert.ok(!contiene(texto, prohibido), 'villano prohibido: ' + prohibido);
    }
    assert.ok(!PAIS_AGRESOR.test(texto), 'país como agresor: ' + texto.slice(0, 60));
  }
});
