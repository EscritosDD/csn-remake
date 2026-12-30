# Laboratorio de equilibrio y economía — 2026-12-30

Generado por `node bench/lab.js report` desde los datos crudos de `bench/lab-data/`
(no versionados). Método: espejo con semillas controladas, 60 parejas por mapa y modo (cada pareja: misma semilla, escuadras X/Y intercambiadas de bando;
X = armas por defecto de Nación, Y = AK-47/AWM/AUG A3/AA-12), 4 contra 4, IA normal en ambos
bandos, mundo original para aislar el rasgo vivo del día y el bonus de estrella. En Escolta,
A siempre escolta: mide escolta contra defensa, no solo primer jugador. Ablación: 12 parejas por arma
en 5 contra 5 sustituyendo solo el arma del rol contra rival fijo de armas por defecto,
rotando mapa y modo; la alternativa se equipa como arma única del soldado. Economía: Monte
Carlo con las funciones reales de paquetes, victoria al 50 %, paquetes abiertos al ganarlos,
elección de conversión resuelta con la primera opción ofrecida.

## Ventaja de A (primer jugador; en Escolta, escolta) por mapa y modo

| Mapa | Modo | Parejas | A/B | Empates | Cuota A | IC95 Wilson | IC95 pareado | Rondas mediana/p90 |
|---|---|---|---|---|---|---|---|---|
| azotea01 | eliminacion | 60 | 24/96 | 0 | 20,0 % | 13,8 %–28,0 % | 12,9 %–27,1 % | 10/12 |
| azotea01 | baliza | 60 | 56/64 | 0 | 46,7 % | 38,0 %–55,6 % | 36,5 %–56,8 % | 13/16 |
| azotea01 | dominacion | 60 | 50/70 | 0 | 41,7 % | 33,2 %–50,6 % | 33,2 %–50,1 % | 15/15 |
| azotea01 | escolta | 60 | 50/70 | 0 | 41,7 % | 33,2 %–50,6 % | 34,6 %–48,7 % | 11/13 |
| sam3d01 | eliminacion | 60 | 48/72 | 0 | 40,0 % | 31,7 %–48,9 % | 32,7 %–47,3 % | 7/8 |
| sam3d01 | baliza | 60 | 50/70 | 0 | 41,7 % | 33,2 %–50,6 % | 31,5 %–51,9 % | 8/11 |
| sam3d01 | dominacion | 60 | 51/69 | 0 | 42,5 % | 34,0 %–51,4 % | 35,2 %–49,8 % | 8/10 |
| sam3d01 | escolta | 60 | 13/107 | 0 | 10,8 % | 6,4 %–17,7 % | 5,6 %–16,1 % | 5/7 |
| puerto01 | eliminacion | 60 | 74/46 | 0 | 61,7 % | 52,7 %–69,9 % | 51,7 %–71,6 % | 7/11 |
| puerto01 | baliza | 60 | 66/54 | 0 | 55,0 % | 46,1 %–63,6 % | 46,7 %–63,3 % | 10/13 |
| puerto01 | dominacion | 60 | 59/61 | 0 | 49,2 % | 40,4 %–58,0 % | 41,3 %–57,1 % | 7/9 |
| puerto01 | escolta | 60 | 32/88 | 0 | 26,7 % | 19,6 %–35,2 % | 19,5 %–33,8 % | 5/8 |
| desierto01 | eliminacion | 60 | 70/50 | 0 | 58,3 % | 49,4 %–66,8 % | 49,6 %–67,1 % | 8/10 |
| desierto01 | baliza | 60 | 62/58 | 0 | 51,7 % | 42,8 %–60,4 % | 43,0 %–60,4 % | 10/13 |
| desierto01 | dominacion | 60 | 81/39 | 0 | 67,5 % | 58,7 %–75,2 % | 58,8 %–76,2 % | 9/10 |
| desierto01 | escolta | 60 | 39/81 | 0 | 32,5 % | 24,8 %–41,3 % | 26,0 %–39,0 % | 7/9 |
| nieve01 | eliminacion | 60 | 74/46 | 0 | 61,7 % | 52,7 %–69,9 % | 52,2 %–71,1 % | 8/9 |
| nieve01 | baliza | 60 | 54/66 | 0 | 45,0 % | 36,4 %–53,9 % | 36,4 %–53,6 % | 11/14 |
| nieve01 | dominacion | 60 | 81/39 | 0 | 67,5 % | 58,7 %–75,2 % | 61,4 %–73,6 % | 7/10 |
| nieve01 | escolta | 60 | 43/77 | 0 | 35,8 % | 27,8 %–44,7 % | 29,2 %–42,5 % | 5/5 |
| selva01 | eliminacion | 60 | 77/43 | 0 | 64,2 % | 55,3 %–72,2 % | 56,1 %–72,3 % | 9/11 |
| selva01 | baliza | 60 | 52/68 | 0 | 43,3 % | 34,8 %–52,3 % | 34,2 %–52,5 % | 11/14 |
| selva01 | dominacion | 60 | 64/56 | 0 | 53,3 % | 44,4 %–62,0 % | 43,5 %–63,2 % | 9/10 |
| selva01 | escolta | 60 | 28/92 | 0 | 23,3 % | 16,7 %–31,7 % | 16,6 %–30,1 % | 4/5 |

Agregado por modo (todas las parejas de los 6 mapas) y por mapa (los 4 modos):

| Grupo | Parejas | A/B | Cuota A | IC95 Wilson |
|---|---|---|---|---|
| modo eliminacion | 360 | 367/353 | 51,0 % | 47,3 %–54,6 % |
| modo baliza | 360 | 340/380 | 47,2 % | 43,6 %–50,9 % |
| modo dominacion | 360 | 386/334 | 53,6 % | 50,0 %–57,2 % |
| modo escolta | 360 | 205/515 | 28,5 % | 25,3 %–31,9 % |
| mapa azotea01 | 240 | 180/300 | 37,5 % | 33,3 %–41,9 % |
| mapa sam3d01 | 240 | 162/318 | 33,8 % | 29,7 %–38,1 % |
| mapa puerto01 | 240 | 231/249 | 48,1 % | 43,7 %–52,6 % |
| mapa desierto01 | 240 | 252/228 | 52,5 % | 48,0 %–56,9 % |
| mapa nieve01 | 240 | 252/228 | 52,5 % | 48,0 %–56,9 % |
| mapa selva01 | 240 | 221/259 | 46,0 % | 41,6 %–50,5 % |

## Mapas de calor posicionales por mapa

Casillas pisadas al cierre de cada turno (rejilla 12×12, filas y=0..11, intensidad relativa
al máximo del mapa), celdas donde más se estanca el combate (turnos sin daño de ningún bando),
desde dónde se abate sin respuesta en el turno siguiente y dónde se muere. Las coordenadas
son x,y con despliegue A a la izquierda y B a la derecha.

### azotea01 (480 partidas)

```
            
            
 .          
.           
 + :      +:
=++@ : * *: 
 .* :-. @+:-
.*      - @ 
           :
 -        = 
  - .       
     -    . 
```
- Más pisadas: 8,6 (3968), 3,5 (3874), 10,7 (3693), 1,7 (2491), 7,5 (2466), 9,5 (2429), 2,6 (2385), 2,5 (2282)
- Estancamiento: 8,6 (2219), 10,7 (1769), 3,5 (1731), 1,4 (1224), 10,4 (1172), 2,6 (1147), 1,7 (1110), 2,5 (1031)
- Daño desde: 7,5 (93831), 4,6 (45506), 3,5 (44717), 1,7 (33220), 2,10 (33189), 5,6 (28424), 6,6 (24444), 10,4 (24122)
- Abates desde: 7,5 (205), 10,7 (176), 1,7 (154), 5,11 (147), 0,5 (135), 10,4 (132), 3,5 (121), 9,5 (95)
- Abates sin respuesta: 10,7 (147), 5,11 (143), 0,5 (115), 1,7 (108), 10,4 (98), 7,5 (82), 10,5 (64), 2,10 (56)
- Muertes en: 7,5 (349), 5,5 (270), 6,6 (250), 4,6 (198), 10,9 (121), 5,6 (121), 10,11 (116), 3,5 (104)

### sam3d01 (480 partidas)

```
            
      .     
            
.. :       .
. .%.- :*: @
  .   .. -. 
  : .+ : : .
:  .- .-%- .
   -       -
            
            
            
```
- Más pisadas: 11,4 (3103), 3,4 (2710), 8,7 (2619), 8,4 (2055), 5,6 (1778), 5,4 (1240), 9,5 (1240), 11,8 (1226)
- Estancamiento: 3,4 (515), 11,8 (443), 11,4 (402), 3,8 (313), 10,5 (313), 11,6 (297), 8,7 (296), 4,7 (222)
- Daño desde: 11,4 (129644), 8,7 (63685), 5,6 (61961), 3,4 (48850), 0,7 (44915), 7,7 (36702), 8,4 (32431), 5,4 (28528)
- Abates desde: 11,4 (393), 0,7 (194), 5,6 (166), 11,7 (160), 3,4 (154), 8,7 (150), 8,4 (106), 11,3 (96)
- Abates sin respuesta: 11,4 (336), 0,7 (182), 11,7 (130), 5,6 (62), 8,4 (60), 0,4 (57), 3,4 (52), 4,7 (48)
- Muertes en: 3,4 (357), 5,4 (228), 5,6 (221), 8,7 (197), 8,4 (150), 7,7 (136), 9,7 (96), 7,4 (75)

### puerto01 (480 partidas)

```
    -       
  .         
   :        
. .      *  
 - -    .  *
 =      +@: 
..@%      =.
:...  . : : 
. +    .   -
            
     .   :  
       -    
```
- Más pisadas: 2,6 (3074), 9,5 (3062), 3,6 (2495), 9,3 (1998), 11,4 (1846), 2,8 (1675), 8,5 (1656), 1,5 (1535)
- Estancamiento: 9,5 (516), 2,6 (502), 3,6 (494), 11,4 (410), 1,5 (329), 9,3 (323), 2,8 (275), 11,8 (270)
- Daño desde: 3,6 (92746), 8,5 (80013), 11,4 (50715), 9,5 (30294), 4,0 (29055), 3,4 (26416), 0,7 (26157), 7,11 (22984)
- Abates desde: 3,6 (341), 8,5 (261), 11,4 (169), 9,5 (98), 0,7 (82), 2,6 (74), 10,7 (71), 4,0 (67)
- Abates sin respuesta: 11,4 (124), 8,5 (120), 3,6 (77), 0,7 (65), 10,7 (50), 9,5 (49), 4,0 (41), 2,8 (41)
- Muertes en: 8,5 (155), 9,5 (146), 3,4 (132), 3,6 (127), 8,7 (114), 2,6 (110), 5,6 (100), 9,3 (83)

### desierto01 (480 partidas)

```
      .     
        . - 
     :   : :
.   - .     
 .%@  :    *
 : =+:.   . 
. .  . :* :.
   . .  @@ .
     . ::  -
- . . .     
 - .        
     -      
```
- Más pisadas: 9,7 (3090), 3,4 (2962), 8,7 (2851), 2,4 (2522), 8,6 (1996), 11,4 (1912), 4,5 (1593), 3,5 (1245)
- Estancamiento: 2,4 (677), 11,8 (619), 11,4 (598), 3,4 (576), 11,6 (493), 10,5 (481), 9,7 (384), 0,9 (359)
- Daño desde: 3,4 (63863), 8,6 (52343), 5,11 (49914), 11,4 (48158), 9,7 (37645), 8,7 (37178), 4,5 (35833), 10,1 (34190)
- Abates desde: 3,4 (230), 11,4 (174), 10,1 (169), 5,11 (148), 1,10 (147), 9,7 (116), 2,9 (86), 8,7 (72)
- Abates sin respuesta: 11,4 (164), 3,4 (154), 5,11 (135), 10,1 (132), 1,10 (107), 2,9 (64), 9,7 (53), 2,4 (35)
- Muertes en: 8,7 (399), 4,5 (182), 5,8 (128), 5,5 (127), 6,4 (93), 4,3 (92), 7,8 (88), 8,6 (76)

### nieve01 (480 partidas)

```
   -    .   
  :  : . -  
   .+ ..: . 
- .%  . .  =
 - .  ... :@
: . ..:   :.
     ..    +
:.  :.  . @ 
.  = .  @= @
 - .-- =-.. 
  = . =: -  
   *    -   
```
- Más pisadas: 11,4 (2051), 11,8 (1921), 8,8 (1864), 10,7 (1855), 3,3 (1752), 3,11 (1343), 11,6 (1092), 4,2 (1066)
- Estancamiento: 11,8 (600), 11,4 (548), 11,6 (508), 3,3 (444), 8,8 (402), 10,5 (330), 4,2 (300), 2,10 (278)
- Daño desde: 11,4 (58172), 3,11 (49639), 8,8 (41811), 1,4 (28822), 11,8 (27437), 10,7 (27427), 3,0 (23750), 9,8 (21646)
- Abates desde: 11,4 (259), 11,8 (135), 3,0 (120), 3,11 (116), 1,4 (97), 7,9 (65), 10,7 (61), 2,1 (58)
- Abates sin respuesta: 11,4 (167), 3,0 (106), 11,8 (97), 3,11 (91), 1,4 (65), 10,7 (48), 2,10 (37), 2,1 (33)
- Muertes en: 6,5 (136), 5,1 (91), 8,8 (86), 8,11 (84), 5,6 (70), 5,7 (67), 8,5 (64), 4,4 (60)

### selva01 (480 partidas)

```
     .      
    .    .  
.    .     .
. .      :  
 *        *@
::% ...  +-.
.:+      =.:
-#        @ 
         ..:
           .
  :    :    
     ..     
```
- Más pisadas: 10,7 (3448), 11,4 (3238), 2,5 (2854), 1,7 (2689), 1,4 (2399), 10,4 (2175), 2,6 (1851), 9,5 (1812)
- Estancamiento: 10,7 (791), 11,4 (787), 1,7 (774), 2,5 (752), 1,4 (655), 10,4 (591), 9,6 (476), 9,5 (454)
- Daño desde: 11,4 (116322), 10,7 (68764), 1,7 (60198), 5,11 (38831), 0,7 (38802), 9,5 (37139), 6,5 (19645), 2,6 (19294)
- Abates desde: 11,4 (323), 10,7 (188), 1,7 (178), 5,11 (139), 9,5 (117), 0,7 (102), 10,4 (77), 2,6 (67)
- Abates sin respuesta: 11,4 (265), 1,7 (133), 10,7 (123), 5,11 (102), 0,7 (74), 9,5 (71), 2,11 (61), 10,4 (47)
- Muertes en: 6,6 (136), 10,10 (97), 2,6 (93), 11,9 (91), 1,7 (87), 6,5 (86), 5,5 (82), 6,11 (81)

## Ablación marginal de las 105 armas

Cuota de victoria de la escuadra candidata y daño por activación del soldado sustituido,
con diferencia pareada contra el arma por defecto de su rol (misma semilla, mapa y modo).
Ruido: con 12 parejas la cuota de victoria es gruesa (IC95 de unos ±20 puntos); el daño por activación pareado es la señal fina.

| Arma | Rol | Slot | Daño/alc/coste | Cuota victoria | Δ pareado vs base (IC95) | Daño/act | Δ daño/act (IC95) |
|---|---|---|---|---|---|---|---|
| Bren 2 Officer | Capitán | Principal | 27/7/2 | 70,8 % | 20,8 (6,3 a 35,4) | 20,7 | 2,1 (-5,7 a 10,0) |
| CG84 Launcher | Artillero | Principal | 82/6/5 | 62,5 % | 12,5 (-5,1 a 30,1) | 27,3 | 8,7 (3,0 a 14,3) |
| Vepr-12 Engineer | Ingeniero | Principal | 52/3/3 | 62,5 % | 12,5 (-5,1 a 30,1) | 13,3 | -0,6 (-4,3 a 3,1) |
| Hidden Blades | Espía | Alternativa | 44/1/2 | 62,5 % | 12,5 (-0,3 a 25,3) | 21,1 | 6,4 (-0,9 a 13,7) |
| Karambit | Espía | Alternativa | 46/1/2 | 62,5 % | 12,5 (-0,3 a 25,3) | 21,5 | 6,7 (-0,7 a 14,1) |
| M320 Snub | Artillero | Alternativa | 64/4/3 | 62,5 % | 12,5 (-8,8 a 33,8) | 21,2 | 0,7 (-7,2 a 8,5) |
| MK18 Commando | Comando | Principal | 26/7/2 | 58,3 % | 8,3 (-2,7 a 19,3) | 39,4 | 0,5 (-3,1 a 4,2) |
| Galil Captain | Capitán | Principal | 29/6/2 | 58,3 % | 8,3 (-2,7 a 19,3) | 18,6 | 0,9 (-6,2 a 7,9) |
| HK433 Captain | Capitán | Principal | 28/6/2 | 58,3 % | 8,3 (-2,7 a 19,3) | 18,3 | 0,5 (-6,5 a 7,5) |
| SG 553 Captain | Capitán | Principal | 27/6/2 | 58,3 % | 8,3 (-2,7 a 19,3) | 18,4 | 0,5 (-6,4 a 7,5) |
| MK23 SOCOM | Espía | Alternativa | 32/3/2 | 58,3 % | 8,3 (-12,0 a 28,6) | 21,4 | 6,4 (0,5 a 12,3) |
| Origin-12 Engineer | Ingeniero | Principal | 44/3/2 | 58,3 % | 8,3 (-12,0 a 28,6) | 14,2 | 1,1 (-2,3 a 4,6) |
| G28 Captain | Capitán | Principal | 44/8/3 | 58,3 % | 8,3 (-8,0 a 24,7) | 26,2 | 7,7 (1,8 a 13,6) |
| Dual Pistols | Espía | Alternativa | 34/3/2 | 58,3 % | 8,3 (-12,0 a 28,6) | 21,9 | 7,0 (1,0 a 13,1) |
| Vector Vial | Espía | Principal | 26/3/2 | 54,2 % | 4,2 (-14,7 a 23,1) | 19,7 | 4,5 (-1,3 a 10,2) |
| USP | Ingeniero | Alternativa | 28/3/2 | 54,2 % | 4,2 (-14,7 a 23,1) | 18,1 | 4,2 (-2,2 a 10,5) |
| Tanto | Ingeniero | Alternativa | 43/1/2 | 54,2 % | 4,2 (-14,7 a 23,1) | 17,1 | 3,4 (-1,2 a 7,9) |
| AS Val Spy | Espía | Principal | 24/4/2 | 54,2 % | 4,2 (-4,0 a 12,3) | 19,2 | 1,7 (0,2 a 3,2) |
| Rattler Spy | Espía | Principal | 25/3/2 | 54,2 % | 4,2 (-14,7 a 23,1) | 19,4 | 4,1 (-1,6 a 9,8) |
| Saber | Capitán | Alternativa | 52/1/3 | 54,2 % | 4,2 (-21,3 a 29,6) | 14,6 | -3,9 (-13,3 a 5,5) |
| TAC-50 Sniper | Francotirador | Principal | 92/10/4 | 50,0 % | 0,0 (0,0 a 0,0) | 57,6 | 0,0 (0,0 a 0,0) |
| M249 SAW | Artillero | Principal | 28/6/3 | 50,0 % | 0,0 (0,0 a 0,0) | 19,1 | 0,0 (0,0 a 0,0) |
| Negev Artillery | Artillero | Principal | 25/6/3 | 50,0 % | 0,0 (0,0 a 0,0) | 17,7 | -1,5 (-2,7 a -0,3) |
| RPK-16 Artillery | Artillero | Principal | 25/7/3 | 50,0 % | 0,0 (-17,1 a 17,1) | 19,6 | 0,1 (-2,3 a 2,6) |
| Vityaz Spy | Espía | Principal | 22/4/2 | 50,0 % | 0,0 (0,0 a 0,0) | 16,8 | 0,0 (0,0 a 0,0) |
| P90 Medic | Médico | Principal | 23/4/2 | 50,0 % | 0,0 (-17,1 a 17,1) | 11,0 | -3,1 (-6,2 a -0,1) |
| MP5 Medic | Médico | Principal | 20/4/1 | 50,0 % | 0,0 (-17,1 a 17,1) | 10,4 | -3,9 (-6,9 a -0,8) |
| AUG A3 Medic | Médico | Principal | 29/6/3 | 50,0 % | 0,0 (0,0 a 0,0) | 15,2 | 0,7 (-0,0 a 1,4) |
| HK416 Medic | Médico | Principal | 27/7/3 | 50,0 % | 0,0 (-12,1 a 12,1) | 13,8 | 0,5 (-4,3 a 5,3) |
| UMP Breacher | Ingeniero | Principal | 24/3/2 | 50,0 % | 0,0 (-17,1 a 17,1) | 16,4 | 2,5 (-3,7 a 8,7) |
| SPAS-12 Engineer | Ingeniero | Principal | 54/2/3 | 50,0 % | 0,0 (0,0 a 0,0) | 13,9 | 0,0 (0,0 a 0,0) |
| G36KV Commando | Comando | Principal | 26/6/2 | 50,0 % | 0,0 (0,0 a 0,0) | 40,3 | -0,8 (-1,9 a 0,3) |
| HK417 Officer | Capitán | Principal | 31/6/3 | 50,0 % | 0,0 (0,0 a 0,0) | 17,2 | 0,0 (0,0 a 0,0) |
| Tomahawk | Ingeniero | Alternativa | 50/1/2 | 50,0 % | 0,0 (-20,9 a 20,9) | 17,6 | 3,9 (-0,7 a 8,5) |
| AWM Charger | Francotirador | Principal | 72/10/4 | 50,0 % | 0,0 (-17,1 a 17,1) | 54,6 | -3,2 (-9,9 a 3,4) |
| P90 Stealth | Espía | Principal | 22/4/2 | 50,0 % | 0,0 (0,0 a 0,0) | 16,8 | 0,0 (0,0 a 0,0) |
| MP5SD6 Spy | Espía | Principal | 21/4/2 | 50,0 % | 0,0 (0,0 a 0,0) | 16,5 | -0,4 (-0,6 a -0,2) |
| G36C Medic | Médico | Principal | 27/6/3 | 50,0 % | 0,0 (0,0 a 0,0) | 14,3 | 0,0 (0,0 a 0,0) |
| SCAR-L Medic | Médico | Principal | 28/7/3 | 50,0 % | 0,0 (-12,1 a 12,1) | 14,2 | 0,9 (-3,9 a 5,8) |
| M32 Breacher | Ingeniero | Principal | 48/5/4 | 50,0 % | 0,0 (-17,1 a 17,1) | 23,0 | 10,9 (3,9 a 17,9) |
| SCAR EGLM | Ingeniero | Principal | 28/6/3 | 50,0 % | 0,0 (-17,1 a 17,1) | 19,2 | 5,5 (0,8 a 10,2) |
| KSG Engineer | Ingeniero | Principal | 60/2/3 | 50,0 % | 0,0 (0,0 a 0,0) | 14,3 | 0,4 (0,0 a 0,7) |
| M4 Carbine | Comando | Principal | 27/6/2 | 50,0 % | 0,0 (0,0 a 0,0) | 41,3 | 0,0 (0,0 a 0,0) |
| AK-105 Commando | Comando | Principal | 29/5/2 | 50,0 % | 0,0 (-17,1 a 17,1) | 39,1 | -2,0 (-5,0 a 0,9) |
| X95 Commando | Comando | Principal | 27/5/2 | 50,0 % | 0,0 (-17,1 a 17,1) | 36,6 | -4,1 (-6,9 a -1,3) |
| AK-47 Commando | Comando | Principal | 30/5/3 | 50,0 % | 0,0 (-17,1 a 17,1) | 39,9 | -1,4 (-5,3 a 2,5) |
| MCX Spear | Capitán | Principal | 30/7/3 | 50,0 % | 0,0 (-12,1 a 12,1) | 18,5 | -0,9 (-5,4 a 3,6) |
| SCAR-H Captain | Capitán | Principal | 32/6/3 | 50,0 % | 0,0 (0,0 a 0,0) | 17,5 | 0,4 (0,2 a 0,7) |
| ARX160 Captain | Capitán | Principal | 28/7/3 | 50,0 % | 0,0 (-12,1 a 12,1) | 17,6 | -1,7 (-6,2 a 2,8) |
| P226 Medic | Médico | Alternativa | 25/3/1 | 50,0 % | 0,0 (-17,1 a 17,1) | 10,8 | -2,4 (-5,9 a 1,0) |
| Katana | Espía | Alternativa | 56/1/3 | 50,0 % | 0,0 (-20,9 a 20,9) | 18,2 | 2,9 (-3,9 a 9,6) |
| Dagger | Capitán | Alternativa | 38/1/1 | 50,0 % | 0,0 (-17,1 a 17,1) | 20,8 | 2,5 (-4,8 a 9,8) |
| Milkor MGL | Artillero | Principal | 52/5/4 | 45,8 % | -4,2 (-23,1 a 14,7) | 16,8 | -2,4 (-7,0 a 2,3) |
| APC9 SD Spy | Espía | Principal | 18/3/1 | 45,8 % | -4,2 (-18,7 a 10,4) | 15,6 | 1,1 (-3,0 a 5,2) |
| Scorpion Spy | Espía | Principal | 17/4/1 | 45,8 % | -4,2 (-12,3 a 4,0) | 17,4 | 2,0 (-0,4 a 4,4) |
| G36K Medic | Médico | Principal | 26/6/2 | 45,8 % | -4,2 (-12,3 a 4,0) | 16,5 | 1,8 (-1,2 a 4,8) |
| AA-12 Engineer | Ingeniero | Principal | 42/2/2 | 45,8 % | -4,2 (-18,7 a 10,4) | 13,2 | 0,1 (-2,8 a 3,0) |
| M1014 Engineer | Ingeniero | Principal | 48/2/2 | 45,8 % | -4,2 (-18,7 a 10,4) | 13,6 | 0,5 (-2,4 a 3,4) |
| ACR Commando | Comando | Principal | 28/6/3 | 45,8 % | -4,2 (-12,3 a 4,0) | 40,6 | -0,0 (-3,3 a 3,3) |
| Wrench | Ingeniero | Alternativa | 16/1/1 | 45,8 % | -4,2 (-23,1 a 14,7) | 14,3 | 0,5 (-4,8 a 5,7) |
| M9 Bayonet | Comando | Alternativa | 42/1/2 | 45,8 % | -4,2 (-23,1 a 14,7) | 46,2 | 6,1 (-5,3 a 17,4) |
| Sledgehammer | Artillero | Alternativa | 62/1/3 | 45,8 % | -4,2 (-23,1 a 14,7) | 18,4 | -2,6 (-8,5 a 3,3) |
| Sapper Axe | Artillero | Alternativa | 58/1/3 | 45,8 % | -4,2 (-23,1 a 14,7) | 18,4 | -2,5 (-8,5 a 3,4) |
| Raffica | Comando | Alternativa | 25/4/2 | 45,8 % | -4,2 (-23,1 a 14,7) | 45,5 | 3,2 (-3,2 a 9,7) |
| M200 Intervention | Francotirador | Principal | 70/10/4 | 45,8 % | -4,2 (-18,7 a 10,4) | 54,0 | -3,0 (-8,9 a 3,0) |
| MG5 Artillery | Artillero | Principal | 30/7/4 | 45,8 % | -4,2 (-18,7 a 10,4) | 20,9 | 0,4 (-4,3 a 5,1) |
| M240L Artillery | Artillero | Principal | 31/7/4 | 45,8 % | -4,2 (-18,7 a 10,4) | 21,0 | 0,6 (-4,1 a 5,3) |
| MP7 Stealth | Espía | Principal | 19/3/1 | 45,8 % | -4,2 (-18,7 a 10,4) | 15,8 | 1,4 (-2,7 a 5,6) |
| Saiga-12 Engineer | Ingeniero | Principal | 46/2/2 | 45,8 % | -4,2 (-18,7 a 10,4) | 13,4 | 0,4 (-2,5 a 3,3) |
| FAMAS Commando | Comando | Principal | 29/6/3 | 45,8 % | -4,2 (-12,3 a 4,0) | 40,8 | 0,2 (-3,1 a 3,5) |
| Sawed-Off | Ingeniero | Alternativa | 54/2/2 | 45,8 % | -4,2 (-18,7 a 10,4) | 14,0 | 1,2 (-2,2 a 4,6) |
| Med Revolver | Médico | Alternativa | 33/3/2 | 45,8 % | -4,2 (-18,7 a 10,4) | 12,1 | -1,1 (-4,7 a 2,5) |
| MPX Spy | Espía | Principal | 20/4/1 | 41,7 % | -8,3 (-19,3 a 2,7) | 18,6 | 3,4 (0,5 a 6,2) |
| 1911 | Capitán | Alternativa | 34/3/2 | 41,7 % | -8,3 (-24,7 a 8,0) | 19,8 | 2,8 (-6,5 a 12,0) |
| Vulcan Minigun | Artillero | Principal | 36/6/4 | 41,7 % | -8,3 (-19,3 a 2,7) | 17,4 | -2,4 (-6,2 a 1,4) |
| PKM Heavy | Artillero | Principal | 32/7/4 | 41,7 % | -8,3 (-24,7 a 8,0) | 19,6 | -0,6 (-5,5 a 4,2) |
| M60E6 Artillery | Artillero | Principal | 34/6/4 | 41,7 % | -8,3 (-19,3 a 2,7) | 17,2 | -2,4 (-5,9 a 1,1) |
| MP9 Medic | Médico | Principal | 18/3/1 | 41,7 % | -8,3 (-24,7 a 8,0) | 9,1 | -4,7 (-7,8 a -1,6) |
| FAL OSW | Capitán | Principal | 33/5/3 | 41,7 % | -8,3 (-19,3 a 2,7) | 15,8 | -1,7 (-3,6 a 0,2) |
| Scalpel | Médico | Alternativa | 20/1/1 | 41,7 % | -8,3 (-24,7 a 8,0) | 13,3 | -1,3 (-5,7 a 3,1) |
| M82 Barrett | Francotirador | Principal | 100/10/5 | 37,5 % | -12,5 (-25,3 a 0,3) | 53,7 | -5,6 (-12,0 a 0,9) |
| Honey Badger | Comando | Principal | 25/3/1 | 37,5 % | -12,5 (-33,8 a 8,8) | 47,2 | 4,7 (-2,6 a 12,0) |
| P226 Captain | Capitán | Alternativa | 30/3/2 | 37,5 % | -12,5 (-25,3 a 0,3) | 19,0 | 2,0 (-7,5 a 11,4) |
| FNX-45 | Comando | Alternativa | 31/3/2 | 37,5 % | -12,5 (-33,8 a 8,8) | 45,9 | 3,6 (-4,2 a 11,4) |
| UMP Medic | Médico | Principal | 24/3/2 | 37,5 % | -12,5 (-30,1 a 5,1) | 10,2 | -3,9 (-7,0 a -0,8) |
| F2000 Medic | Médico | Principal | 29/5/3 | 37,5 % | -12,5 (-25,3 a 0,3) | 15,2 | 1,0 (-2,1 a 4,2) |
| M9A3 | Comando | Alternativa | 23/3/1 | 37,5 % | -12,5 (-33,8 a 8,8) | 46,9 | 4,4 (-3,0 a 11,7) |
| Revolver Captain | Capitán | Alternativa | 36/3/2 | 37,5 % | -12,5 (-30,1 a 5,1) | 20,1 | 3,2 (-6,1 a 12,5) |
| Med Baton | Médico | Alternativa | 26/1/2 | 37,5 % | -12,5 (-30,1 a 5,1) | 14,2 | -0,3 (-5,0 a 4,4) |
| Light Tomahawk | Comando | Alternativa | 36/1/1 | 37,5 % | -12,5 (-30,1 a 5,1) | 46,8 | 6,9 (-4,3 a 18,0) |
| PSG1 Marksman | Francotirador | Principal | 50/9/3 | 33,3 % | -16,7 (-30,6 a -2,7) | 39,8 | -18,0 (-24,6 a -11,3) |
| AUG Bullpup | Comando | Principal | 28/7/3 | 33,3 % | -16,7 (-30,6 a -2,7) | 35,1 | -7,3 (-18,9 a 4,3) |
| Revolver Artillery | Artillero | Alternativa | 38/3/2 | 33,3 % | -16,7 (-35,1 a 1,8) | 22,0 | 2,9 (-4,2 a 10,1) |
| Med Injector | Médico | Alternativa | 8/1/1 | 33,3 % | -16,7 (-35,1 a 1,8) | 10,8 | -4,1 (-8,8 a 0,7) |
| DVL-10 Sniper | Francotirador | Principal | 62/9/3 | 33,3 % | -16,7 (-35,1 a 1,8) | 45,8 | -11,0 (-17,0 a -5,1) |
| ORSIS Sniper | Francotirador | Principal | 67/10/4 | 33,3 % | -16,7 (-30,6 a -2,7) | 51,4 | -5,4 (-11,6 a 0,9) |
| Desert Eagle | Artillero | Alternativa | 38/3/2 | 33,3 % | -16,7 (-35,1 a 1,8) | 22,0 | 2,9 (-4,2 a 10,1) |
| DSR-1 Sniper | Francotirador | Principal | 68/9/4 | 29,2 % | -20,8 (-35,4 a -6,3) | 46,3 | -10,4 (-16,7 a -4,0) |
| VSS Vintorez | Francotirador | Principal | 46/8/3 | 25,0 % | -25,0 (-44,1 a -5,9) | 39,1 | -19,1 (-26,8 a -11,5) |
| AXMC Sniper | Francotirador | Principal | 71/9/4 | 25,0 % | -25,0 (-39,8 a -10,2) | 46,9 | -10,0 (-17,0 a -3,0) |
| Contender | Francotirador | Alternativa | 54/7/3 | 16,7 % | -33,3 (-47,3 a -19,4) | 49,9 | -3,1 (-15,8 a 9,6) |
| Ghillie Knife | Francotirador | Alternativa | 40/1/2 | 12,5 % | -37,5 (-50,3 a -24,7) | 35,8 | -20,1 (-31,8 a -8,3) |
| Kukri | Francotirador | Alternativa | 48/1/2 | 12,5 % | -37,5 (-50,3 a -24,7) | 37,4 | -18,0 (-30,6 a -5,5) |
| G18 Auto | Francotirador | Alternativa | 22/2/1 | 8,3 % | -41,7 (-52,7 a -30,7) | 36,6 | -21,1 (-32,5 a -9,7) |
| VP9 | Francotirador | Alternativa | 24/3/1 | 8,3 % | -41,7 (-52,7 a -30,7) | 33,5 | -20,9 (-31,3 a -10,5) |

## Monte Carlo de economía

1000 jugadores por perfil, 12 semanas, victoria al 50,0 %. «Pieza que cambia la partida» = arma nueva o subida de estrella (el cambio de metal no
altera el daño). Sequía = días seguidos sin pieza así entre dos días con pieza.

| Perfil | Paquetes/semana | 1er paquete (partida) | 1ª duplicada med/p90 | 1ª estrella med/p90 (partida) | 1ª estrella med/p90 (día) | Sequía med/p90 días | Sequía máx med/p90 | Armas al final med/p90 |
|---|---|---|---|---|---|---|---|---|
| 2/día | 15,0 | 1 | 13/20 | 67/95 | 34/48 | 0/1 | 3/4 | 89/93 |
| 5/día | 25,6 | 1 | 17/31 | 101/136 | 21/28 | 0/1 | 2/3 | 105/105 |
| 15/día | 60,5 | 1 | 21/38 | 123/178 | 9/12 | 0/0 | 1/1 | 105/105 |

Probabilidad anunciada frente a observada (sorteo aislado, colección vacía):
- academia: principal anunciada 75,0 %, observada 75,1 % en 70000 sorteos.
- guerra: principal anunciada 60,0 %, observada 59,8 % en 70000 sorteos.

Duplicada según tamaño de colección (paquete de academia, sin piedad acumulada):

| Armas poseídas | 0 | 10 | 30 | 50 | 70 | 90 | 100 | 105 |
|---|---|---|---|---|---|---|---|---|
| P(duplicada) | 0,0 % | 10,8 % | 32,2 % | 53,5 % | 75,1 % | 89,1 % | 96,5 % | 100,0 % |

Nivel por turnos activos: 1 XP por turno activo, tope 24 por partida. Partidas para alcanzar cada nivel según turnos activos por partida del arma equipada:

| Turnos activos/partida | Nv. 10 | Nv. 25 | Nv. 50 | Nv. 75 | Nv. 100 |
|---|---|---|---|---|---|
| 6 | 9 | 38 | 121 | 251 | 426 |
| 10 | 6 | 23 | 73 | 151 | 256 |
| 14 | 4 | 16 | 52 | 108 | 183 |
| 24 | 3 | 10 | 31 | 63 | 107 |

## Ajustes aplicados tras la medición (antes y después, mismas semillas)

- Escolta: la defensa ganaba el 71,5 % agregado y el dron caía en casi todas las partidas
  de SAM (58 de 60 destruido con escuadras idénticas), porque las armas propias pegan más
  que las originales para las que se calibraron sus 240 PV. Dron a 360 PV solo en Nación
  (el original conserva 240): en el subconjunto de 30 parejas por mapa, la escolta pasa
  en Selva de 13/60 a 32/60, en Puerto de 19/60 a 25/60 y en Ciudad se queda en 5/60
  (allí cae la escuadra escolta, no solo el dron: queda como deuda de mapa e IA).
- VSS Vintorez 46→54 de daño (victorias de ablación 6/24→7/24, daño/act 39,1→41,9) y
  PSG1 Marksman alcance 9→10 (8/24→8/24, daño/act 39,8→42,8): salen del fondo de
  Francotirador y el PSG1 deja de estar estrictamente dominado.
- Med Injector 8→16 de daño (8/24→9/24, daño/act 10,8→13,2) y G18 Auto 22→25
  (2/24→2/24, daño/act 36,6→35,3, sin mejora medible; deja de estar dominada por la VP9).
- Quedan 39 armas estrictamente dominadas dentro de rol, slot y categoría (41 al medir):
  forman una escalera de calidad de colección y aplanarlas es decisión de diseño, no un
  ajuste que los datos impongan por sí solos. La lista completa sale de `dominatedWeapons`
  en bench/lab.js y el gate impide que crezca.
- Sin ajuste: Azotea Eliminación favorece a B (cuota A 20 %, y 13 % con escuadras X
  idénticas) porque la IA que avanza entra en la línea del francotirador apostado; es
  sesgo de IA contra IA y corregirlo por geometría o despliegue es decisión de Dani.

## Incentivo de alargar partidas y sesgos

El nivel sube por turnos activos con tope de 24 XP por partida: con rondas medianas de
7 a 15 según mapa y modo, el tope casi nunca ata, así que alargar una partida sí acelera
el nivel del arma equipada (a 14 turnos activos por partida, nivel 50 en 52 partidas;
a 6, en 121). Los paquetes no dependen de la duración. Señalado, sin tocar la regla.
Sesgos: IA contra IA con la misma IA en ambos bandos no es juego humano (la IA avanza
a líneas de tiro que un humano evitaría y no adapta loadouts); mundo original aísla el
rasgo vivo y el bonus de estrella; la alternativa se midió como arma única, no como
secundaria; la economía supone victoria al 50 % y apertura inmediata de paquetes. Que
un paquete se sienta generoso, o que una sequía duela, no es simulable: las cifras dan
la frecuencia, el juicio es de Dani jugando.
