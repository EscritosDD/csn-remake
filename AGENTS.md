# AGENTS

## Objetivo
- Mantener CSN como juego estático HTML5/Canvas/Three.js, sin bundlers ni dependencias npm.
- `index.html` solo contiene HTML/CSS estático y dos tags module: `src/main.js` y `src/viewer/main.js`.
- Todo JavaScript vivo debe estar en `src/**/*.js`. No reintroducir `<script>` inline.

## Arranque y gate
- Servidor local: `node server.js` → `http://127.0.0.1:8000/`.
- Gate obligatorio tras cualquier cambio:
  - `npm run lint`
  - `npm test`
  - `powershell -ExecutionPolicy Bypass -File "D:\Juegos\CSN-repo\bench\VERIFICAR.ps1"`
- `npm run verify` es atajo equivalente a `VERIFICAR.ps1`.
- `npm run build` equivale al chequeo de sintaxis de `bench/check-syntax.js`.
- Si el humo headless falla de forma aislada con `visor: exit -1073740791`, repetir `VERIFICAR.ps1` antes de investigar.

## Reglas de modificación
- Conservar intactas las reglas tácticas base y compatibilidad de tests; separar estrictamente Modo Historia (IPA) y Modo Competitivo (`.glb`).
- No añadir `"type":"module"` a `package.json` raíz; `src/package.json` ya declara módulos ES.
- `assets/three.min.js` se carga como script clásico, no como módulo.
- Modo Historia usa el IPA en `assets/soldier/`; Modo Competitivo usa `.glb` en `assets/competitive/`. No mezclar fuentes.
- Hay **4 `WebGLRenderer` en `src/`**, no uno: `src/viewer/card-stage.js:72` (visor y tarjetas 3D; el único para el visor, reutilizar `getCardStage()` en lugar de crear otro), `src/render3d/camera3d.js:40` (renderer principal del juego 3D), `src/game/demo.js:19` (demo) y `src/render3d/real-sprites.js:26` (sprites 2D con captura). Los cuatro son intencionales; no crear un quinto.
- Todos los módulos nuevos deben añadirse a los arrays `modules` de:
  - `bench/rules.test.js`
  - `bench/harness.js`
- `bench/rules.test.js` exige el marcador literal `/* ================= INIT ================= */` en `src/main.js`; conservarlo antes del IIFE de INIT.
- `src/main.js` debe seguir importando/refreshando el bridge en dos fases: `installEarlyBridge` antes del marcador INIT y `installFullBridge` después.
- La vista de campaña vive en `#campaignHub` y el despliegue se decide en `showMissionBriefing()`; enlazar los botones del modal después de `showModal()`, sin `onclick` inline.

## Arquitectura actual
- `styles/`: `theme.css`, `layout.css`, `game.css`, `viewer.css`, `cards.css`.
- `src/data/`: naciones, armas, roles, cast, mapas, map-pieces, textos UI, desplegables, nombres de skins y catálogo competitivo.
- `src/core/`: storage, RNG, tiempo y geometría.
- `src/audio/`: sonido sintetizado y audio original.
- `src/core-and-audio.js`: agregador de core/audio.
- `src/game/`: reglas, IA, input, turnos, misiones, personajes, demo, teclado, quick actions, progresión de armas (`weapon-progress.js`) y vista previa de desarrollo de peldaños/niveles con aplicar/revertir (`weapon-dev.js`, sin tocar la progresión al explorar).
- `src/render2d/`: tablero, tiles, sprites, FX y fachada `index.js`.
- `src/render3d/`: escena, assets, clips, retarget, movimiento propio del patrón Tripo (`pattern-motion.js`), soldados, armas, FX, FX arcade (`fx-arcade.js`, pool de trazadoras/impactos/flotantes), cámara, runtime, carga GLTF, actor GLB, caché de assets y fachada `index.js`.
- `src/ui/`: shell, campaña, recuento de campaña (`campaign-tally.js`), HUD arcade (`arcade-hud.js`), previsualización de escuadra, unit card, arsenal (colección escaneable de Nación), detalle grande de arma con visor 3D y navegación de desarrollo (`weapon-detail.js`), paquetes, habilidades, cuartel, laboratorio GLB, wiring y fachada `index.js`.
- `src/bridge.js`: `installEarlyBridge`/`installFullBridge`; exporta las variables de `main.js` a `window` para capturas, visor y tests.
- `src/viewer/`: `main.js` (visor/galería), `card-stage.js` (renderer del visor y las tarjetas), `body-loader.js` (carga y escalado de cuerpos con rig), `inspector.js` y `troop-cards.js`.
- `assets/competitive/`: `manifest.json` y contenedores `chars/`, `weapons/`, `anims/` para el Modo Competitivo.

## Alias y compatibilidad
- Conservar alias históricos usados por tests/capturas: `MESHY_LOADING→MESHY_MODELS`, `DOM_MAX_ROUNDS→DOM_TARGET`, `ESCORT_DRONE_*`/`ESCORT_GUIDES_PER_ROUND→ESCORT_MAX_ROUNDS`, `LS_WINS`/`LS_GAMES→LS_NATION`, `FLASH_RANGE`/`STUN_*→FLASH_COST`.
- El bridge completo incluye getters para todo el estado y helpers; los setters activos son: `G`, `W`, `H`, `BEACON`, `TURRET_POS`, `NATIVE_GRID`, `flowStep`, `myNation`, `pickedNation`, `setup`, `uid`, `hoverTile`, `arsFilter`, `DEMO`, `CHAR_PREFS`, `T3` y `viewMode`.
- `window.__build3D`, `window.__render3D`, `window.__renderDemo`, `window.quickStart`, `window.quickSmoke` y `window.quickFlash` son wrappers definidos en `src/main.js`; no sobreescribirlos con bridge getters.

## Tamaño y estilo
- Objetivo: cada módulo en `src/` por debajo de 450 líneas.
- Estado actual (30/12/2026, frente Armería): `src/main.js` 448 líneas; `src/viewer/main.js` 484 líneas; `src/viewer/card-stage.js` 449 líneas; módulo más grande `src/ui/ui-shell.js` 635 líneas, sobre el objetivo; 115 módulos en `src/`.
- Preferir extraer bloques completos a módulos con `ctx` antes que duplicar estado.
- Si se compactan líneas, validar siempre con `npm run lint` y la suite headless.
- No añadir comentarios nuevos salvo marcadores funcionales exigidos por tests.

## Archivos generados
- `docs/capturas/` contiene capturas locales generadas por `_capture_all.mjs`; está ignorado por `.gitignore`.
- `bench/` contiene tests y verificaciones; no abrir desde el servidor HTTP.
- Los scripts temporales de refactorización viven fuera del repo, en `%TEMP%\opencode`, y no deben versionarse.

## Notas para el visor
- `src/viewer/main.js` depende de globals exponidas por el bridge de `main.js` (`ROLES`, `WEAPONS`, `CLIPLIB`, `REAL`, etc.).
- Nación usa el patrón Tripo de Dani en los 7 roles con la Antimaterial Barrett M82-Air; su rig, poses y movimiento son propios (`src/render3d/pattern-motion.js`, pipeline `tools/patron-tripo.py`) y no usan el esqueleto ni los clips del original. Los 6 cuerpos propios anteriores están borrados.
- Las armas comparten el cargador del juego; no reintroducir alias temporales de carga.
- `mount()` debe reenganchar el modelo sin saltos y alinear la plataforma.

## Tests útiles
- `npm test`: suite node:test de reglas, datos, clips, XSS, UI, tarjetas, movimiento, colisiones y combate.
- `node --test bench/map-collision.test.js`: rejillas IPA y físicas.
- `node _capture_all.mjs <mapa> <prefijo> 12000 --2d`: captura/debugGrid.
- `node _capture_all.mjs viewer:audit-all VIEWAUDIT 8000`: auditoría del visor.
- `node _capture_all.mjs move:skirmish MOVE 8000`: movimiento 3D.
- `node _capture_all.mjs combat:skirmish COMBAT 8000`: eventos de clip en combate.
- `node _capture_all.mjs mobile:sw:game MOBILE_SW 8000`: móvil y SwiftShader.

## Bloqueo de la armería (orden de Dani, 25/11/2026)

La armería original está PERFECTA y NO se toca. Tampoco se tocan los desplegables ni los objetos. El bloqueo lo hace cumplir `bench/armoury-lock.test.js` contra los hashes de `bench/armoury-lock.json` (153 ficheros); si un fichero protegido cambia o se borra, el gate falla. Las armas que Dani desarrolle en el futuro van en ficheros NUEVOS, sin modificar estos. Un cambio legítimo en un fichero protegido exige actualizar su hash en el manifiesto y la aprobación expresa de Dani antes. Ficheros cubiertos: `assets/weapons/` (23 mallas, texturas y JSONs), `assets/audio/sfx/weapons/`, `assets/props/` (desplegables y objetos), los sonidos de despliegue de `assets/audio/sfx/abilities/`, `src/data/weapons.js`, `src/data/deployables.js`, `src/render3d/assets-weapons.js` (visor) y `src/render3d/gun-pose.js` (postura). La calibración de Mendez y Tesla (rigs aproximados, hacha vertical, palo de Tito) se trabaja sobre los RIGS de esos dos personajes y sobre offsets nuevos por personaje, NO sobre las armas bloqueadas.
