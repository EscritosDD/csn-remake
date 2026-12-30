# Naciones vivas con datos reales

## Métrica elegida

Variación de la temperatura media diaria en la capital de cada nación frente al día anterior.
Es noble y neutra: no mide riqueza, poder ni desgracia, y no castiga a un país por ser frío o
cálido, porque lo que cuenta es el cambio de un día a otro, no la temperatura absoluta. La moneda
se descartó porque España, Francia, Alemania e Italia comparten euro y darían el mismo dato a
cuatro naciones; deporte y cultura no tienen una fuente diaria uniforme y gratuita para las doce.

Fuente: Open-Meteo (`https://api.open-meteo.com/v1/forecast`), gratuita, sin clave ni registro,
con CORS abierto. Variable `temperature_2m_mean` diaria en las doce capitales (Madrid, Washington,
Londres, París, Berlín, Moscú, Pekín, Tokio, Roma, Brasilia, Ottawa y Canberra), con fecha de
referencia `Europe/Madrid` para que las doce lecturas compartan el mismo día. Atribución en la
pantalla del juego, como pide la licencia CC BY 4.0 de Open-Meteo.

## Efecto en partida

Cada grado de subida o bajada vale 20 puntos de puntuación (−100 a +100). La banda neutra de
±25 puntos equivale a ±1,25 °C sin efecto. El rasgo rota cada día entre moral, puntería y daño,
con los techos ya prototipados: moral ±10 PV, puntería ±3, daño ±2 %. Las tres naciones con peor
variación son las cenicientas: su efecto negativo se reduce a la mitad y, en días de puntería,
suman +2. El efecto se aplica igual a ambas escuadras en los modos de Nación y se normaliza a
cero en Guerra de Naciones, campaña, tutorial e historia.

Ejemplo real del 30/12/2026: en Madrid la temperatura media es de 6,4 °C, 1,7 °C menos que el día
anterior, y España entra con moral −1.

## Flujo diario sin servidor

El juego es estático en Vercel y no necesita servidor propio ni tarea programada para estar al día:

1. Al abrir el juego, si no hay parte real de hoy, el cliente pide las doce capitales a Open-Meteo
   en una sola petición, valida la respuesta (fechas, capitales, puntuaciones y efectos
   recalculados) y guarda el parte en `localStorage`. Como mucho, una petición por dispositivo y día.
2. Si la fuente falla o no hay red, se usa el último estado real válido: el guardado en el
   dispositivo o el empaquetado en `src/data/nation-live-state.js`. La pantalla y el chip muestran
   su fecha, sin presentarlo como hoy.
3. Si tampoco hay estado real válido, se aplica el generador determinista anterior, etiquetado
   como respaldo simulado en chip, registro de partida y pantalla. Nunca se afirma que sean datos
   reales cuando no lo son.

## Generador y semana empaquetada

`node tools/generar-naciones-vivas.mjs --days 7` consulta Open-Meteo y regenera
`src/data/nation-live-state.js` con los últimos 7 estados reales. Con
`--raw bench/fixtures/open-meteo-2026-12-30.json` guarda además la respuesta cruda que usan los
tests como fixture sin red. El 30/12/2026 quedaron generados y commiteados los estados del
24 al 30/12/2026.

Si Dani quiere además que el fichero empaquetado se refresque solo en el repo (para que incluso
sin red el respaldo sea reciente), basta programar ese mismo comando a diario donde él decida:
una acción programada de GitHub que ejecute el script y commitee el fichero, o un cron en su
entorno que haga lo mismo y suba a `main`, con lo que Vercel redespliega solo. Esa decisión es
suya; no se ha creado ninguna tarea programada. Sin ella, el juego sigue al día por el punto 1.
