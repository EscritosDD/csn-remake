# Equilibrio de la rotación de Nación — medición harness 30/12/2026

Medición superada por el laboratorio en espejo con semillas controladas y armas
propias: ver `bench/lab-report.md` y `bench/lab-results.json`. Este documento
queda como registro de la primera jornada (armas originales, n=40-50).

Harness IA contra IA (`bench/harness.js`), formato 4 contra 4, dificultad
normal, escuadras por defecto. En Escolta, A es la escolta y B la defensa.
Las cifras son de la geometría y la IA finales del Frente D; selva01 se
remidió con n=40 tras su último reajuste y el resto con n=50.

| Mapa | Eliminación A/B | Baliza A/B | Dominación A/B | Escolta A/B | Sin resolver |
|---|---|---|---|---|---|
| azotea01 | 37/13 | 29/21 | 33/17 | 37/13 | 0 |
| sam3d01 | 33/17 | 20/30 | 18/32 | 17/33 | 0 |
| puerto01 | 23/27 | 23/27 | 24/26 | 32/18 | 0 |
| desierto01 | 28/22 | 23/27 | 23/27 | 25/25 | 0 |
| nieve01 | 43/7 | 28/22 | 25/24 (+1 empate) | 15/35 | 0 |
| selva01 (n=40) | 10/30 | 19/21 | 9/31 | 18/22 | 0 |

Lectura honesta: Baliza es el modo más parejo en los seis mapas.
Eliminación se inclina al primer jugador en nieve y azotea y a B en selva;
Dominación se inclina a B en selva y SAM; Escolta favorece a la defensa
en nieve y SAM y a la escolta en azotea desde que la ruta del dron evita
la plataforma. Son sesgos de IA contra IA con n=40-50 (error típico de
unos 7 puntos), no necesariamente del juego humano: quedan como deuda de
equilibrio para playtest, no como cifras cerradas.

Antes del Frente D, la IA no valoraba la altura al moverse. Medido en
azotea01 Dominación n=40: 30/9 (+1 empate) antes y 29/11 después del
bonus de altura suavizado; en selva01 la primera versión con cresta
central dio Dominación 34/6 a favor de A y se rediseñó. La ruta del dron
que evita la altura pasó Escolta en azotea01 de 4/46 a 37/13 (n=50):
evitar la plataforma es lo que haría un jugador, y la defensa humana
tendrá que interceptar los carriles laterales.
