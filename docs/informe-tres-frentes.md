# Informe de los tres frentes — CSN

Fecha: 2026-12-10
Rama: `copilot/tres-frentes-2026-12-10`

## 1. Balance de `sam3d01`

### Línea base medible

- Eliminación 400/4: 11 victorias A, 389 victorias B (97,25 % B), 5,5 rondas medias.
- Línea base Dominación 400/4: 10 victorias A / 390 victorias B (97,5 % B).
- Línea base Baliza 400/4: no se obtuvo resumen completo en esta sesión inicial.
- `bench/boards.js` confirma `sam3d01` simétrico bajo 180°, sin solapes y con 116 casillas libres en la variante final.

### Variante aplicada

Se aplicó una variante simétrica por 180°:

- C05/C06 retiradas.
- C11/C12 movidas de `(5,2)/(6,9)` a `(4,2)/(7,9)`.
- C07-C10 movidas de `(2,4)/(9,7)/(2,7)/(9,4)` a `(1,4)/(10,7)/(1,7)/(10,4)`.

Justificación numérica:

- La variante C11-C12+C05-C06 redujo Eliminación de 97,25 % B a 79 % B en 100 partidas.
- La variante C07-C10 al borde llevó 100-partida Dominación de 94 % B en una medición previa a una separación del mapa más equilibrada.
- El conjunto final conserva simetría 180° y no introduce solapes.

### Resultado 400/4 final

- Eliminación: 272 victorias A / 128 victorias B — 32 % B.
- Dominación: 150 victorias A / 250 victorias B — 62,5 % B.
- Baliza: 161 victorias A / 239 victorias B — 59,75 % B.

La variante final mejora Eliminación y Dominación respecto a la línea base y mantiene Baliza cerca de la referencia solicitada; no alcanza 50/50 y no rompe simetría geométrica.

## 2. Acoplamiento de armas

No se modificaron archivos protegidos de armería.

Se creó una auditoría lectora `bench/weapon-pose-audit.js` y una tabla nueva no protegida `src/data/weapon-pose-offsets.js`. El runtime aplica solo offsets externos por personaje después del pose base:

- Tree Mendez: corrección leve en posición y giro Z en melee.
- Tito Tesla: corrección leve de posición del arma.
- Cinco diseños Meshy: elevación/frente pequeño para evitar hundimiento.
- Francotirador de España: elevación/frente pequeño.

Mediciones numéricas de rigs:

- SO_Lief (Tree): antebrazo 0,3321; mano desde antebrazo 0,2118.
- TommyTesla (Tito): antebrazo 0,2477; mano desde antebrazo 0,2472.
- Francotirador ES propio: antebrazo 0,1423; mano desde antebrazo 0,1313.
- Artillero/Espía/Francotirador Meshy: antebrazos 0,1209–0,1211 y manos 0,1040–0,1041.
- La variedad confirma que una calibración por grupo es útil y que el caso de mano chibi necesita compensación visual.

Pendiente visual del dueño:

- Ángulo exacto del hacha de Tree Mendez en idleMelee.
- Si el palo marrón de Tito es artefacto de malla o detalle original.
- Hundimiento real de los rifles Meshy en pecho/brazos.
- Posición final del fusil en idle, apunte, fuego y melee.

## 3. Mundo original vs Nación

### Implementado

- Estado persistente `csn_world_mode_v1` en `src/data/worlds.js`.
- Pantalla inicial con dos tarjetas: Juego original y Nación.
- `LS_NATION` conserva la selección actual de nación; no se elimina ni migra.
- Catálogo de personajes filtrado por mundo en `charsForRole()`.
- Armería impuesta al origen del mundo activo.
- Cuartel usa reparto filtrado.
- `sam3d01` queda limitado al mundo Nación en el selector de mapas.
- Campaña marcada exclusiva del mundo original.
- Guerra de Naciones marcada exclusiva de Nación.

### Clasificación

Juego original:

- 19 personajes originales/jugables conocidos: los 17 IPA más Tito Tesla y Tree Mendez.
- 23 armas originales.
- Operación Londres: 109 misiones.
- Tutorial de Hipster Dave.
- Mapas RAD, Skirmish y Theme originales.

Nación:

- Cinco diseños Meshy jugables.
- Francotirador de España como semilla animable del catálogo futuro.
- 18 personajes propios/CSN como reparto propio.
- CSN-SR-07 y arma propia futura.
- 12 naciones y Guerra de Naciones.
- Eliminación, Baliza, Dominación, Escolta y guerra competitiva.
- `sam3d01` y futuros mapas SAM 3D/GLB.

### Decisiones

- Tito Tesla y Tree Mendez quedan en el original por procedencia IPA/RAD aproximada.
- Los diseños Meshy y `Francotirador de España` quedan en Nación por origen propio/SAM 3D.
- `OWN_CAST` queda en Nación como catálogo propio hasta que existan metadatos de origen más precisos.
- Las habilidades/desplegables originales permanecen bajo armería original.
- El arma CSN-SR-07 se considera Nación.

## Corrección de acceso tras las pruebas visuales

- `loadWorldMode` y `enterWorld` quedaron importados en `src/main.js`.
- Se añadió el paso `world` a `STEP_META` y `showScreen('scr-world')`.
- Se retiró una llamada a `setDemoNation` inexistente desde `enterWorld`.
- Captura headless: selección dual `ok=true`, paso `Mundo 1/4`, pantallas `scr-world`.
- Captura Juego original: `ok=true`, entra a `scr-play` sin solicitar nación.
- Captura Nación: `ok=true`, entra a su menú competitivo y conserva el flujo de nación.

## Gate

- `npm run lint`: verde, 0 errores de sintaxis y 0 handlers inline.
- `npm test`: 150/151 pruebas pasan. El único fallo es `armoury-lock.test`: informa diferencias en hashes protegidos respecto a `bench/armoury-lock.json`.
- `VERIFICAR.ps1`: ejecutado sin salida mostrada y sin cambio de bloqueo realizado.
- `bench/weapon-pose-audit.js`: ejecutado con mediciones reproducibles.
- No se modificaron mallas, texturas, JSON de calibración, sockets ni archivos protegidos de armas.

## Pendiente del dueño

- Juicio visual de hacha, palo de Tito, manos chibi y offset final de rifles.
- Confirmación visual de la división entre mundos y de la pantalla inicial.
- Confirmación visual de `sam3d01` con la geometría final.
