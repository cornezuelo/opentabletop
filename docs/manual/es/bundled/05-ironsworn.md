# Ironsworn

**Ironsworn** es un pack incluido con las reglas de [Ironsworn](https://www.ironswornrpg.com), el juego de fantasía oscura de Shawn Tomkin para jugar en solitario, en cooperativo o con un guía: juras votos de hierro y los cumples haciendo movimientos. Es un sistema entero: el personaje como lo hace el libro, todos los movimientos, juramentos, viajes, vínculos, peleas, las 78 bazas y los oráculos del libro, con un mapa de ejemplo de las Tierras del Hierro. Su texto es CC BY 4.0 (el SRD y las cartas de bazas); está escrito en español, con una traducción al inglés tomada de los originales en inglés.

A su lado, **Ironsworn — Tu mundo** trae el capítulo _Tu mundo_ del libro: las verdades de la campaña y las impresiones de cada región. Ese texto es CC BY-NC-SA 4.0 (la licencia del libro, no la del SRD), así que es un pack aparte que depende de Ironsworn, e Ironsworn sigue siendo CC BY.

Elige **Ironsworn** como sistema de un viaje (en Viajes, o en Jugar con reglas de un mapa) y sus movimientos son las acciones del viaje.

## El personaje

Un personaje nuevo se hace en su hoja ([Personajes](../characters/01-getting-started.md)):

- **Filo**, **Corazón**, **Hierro**, **Sombra** e **Ingenio**: los números 3, 2, 2, 1, 1 repartidos entre ellas, uno a cada una.
- **Salud** y **Espíritu** (de 0 a 5), **Impulso** (de −6 a su máximo), **Impulso máximo** y **Reinicio del impulso**, que cada debilidad marcada baja en uno.
- Las ocho debilidades como condiciones: _Herido_, _Estado de choque_, _Desprovisto_, _Sobrecargado_, _Mutilado_, _Corrompido_, _Maldito_ y _Atormentado_.
- **Experiencia**, **Vínculos** (un marcador de progreso de diez casillas, una raya por vínculo) y **Tu daño** (1, o 2 con un arma mortal).
- **Tres bazas** elegidas al crearlo (_Bazas_, más abajo).
- **Tu juramento de trasfondo** y **Tus vínculos de trasfondo**, escritos al crearlo, cada uno con un oráculo que lo sugiere; el juramento en sí se jura en el viaje como una carta, y cada vínculo marca una raya en **Vínculos**.
- Los **suministros** están en la hoja del grupo: los comparten todos los que viajan juntos.

## Movimientos

Cada movimiento es una acción de quien actúa, en el panel del viaje, por grupos:

- **Aventura**: Enfrentar el Peligro, Asegurar una Ventaja, Reunir Información, Curar, Reabastecer, Acampar (Asegurar una Ventaja pregunta para quién: por un aliado, es Ayudar a tu Aliado).
- **Sufrimiento**: Resistir Daño, Resistir el Estrés, Enfrentar la Muerte, Enfrentar la Desolación, Sin Suministros, Enfrentar un Revés.
- **Misión**: Hacer un Juramento de Hierro, Alcanzar un Hito, Cumplir tu Juramento, Renunciar a tu Juramento, Mejorar.
- **Viaje**: Emprender un Viaje, Alcanzar tu Destino.
- **Relación**: Forzar, Realizar una Estancia, Dibujar el Círculo, Forjar un Vínculo, Poner a Prueba tu Vínculo, Escribir tu Epílogo.
- **Combate**: Entrar a la Refriega, Atacar, Contraatacar, Revertir la Situación, Terminar la Pelea, Pelear.
- **Destino**: Pagar el Precio, Preguntar al Oráculo.

Un movimiento pregunta lo que necesita (un enfoque, cuánto daño, qué juramento) y hace la **tirada de acción**: el dado de acción + la estadística + bonificaciones (como mucho 10) contra dos dados de desafío; un **acierto fuerte** si supera a los dos, un **acierto débil** si supera a uno, un **fallo** si a ninguno, y una **coincidencia** si son iguales. El impulso negativo anula un dado de acción igual a él. Cuando quemar el impulso daría más que el dado de acción, el movimiento pregunta si lo quemas (y luego se reinicia). Lo que el movimiento da o cuesta lo hace él solo: impulso, salud, suministros, una debilidad, el movimiento de sufrimiento al que lleva un fallo.

Los **movimientos de progreso** (Cumplir tu Juramento, Alcanzar tu Destino, Terminar la Pelea, Escribir tu Epílogo) tiran en su lugar las casillas llenas de su marcador contra los dados de desafío, sin impulso.

## Juramentos, viajes y peleas

- Los **juramentos** son cartas en _Juramentos_ de la hoja: lo que juras es el nombre de la carta, con su rango (de Problemático a Épico) y su marcador de progreso. Alcanzar un Hito marca progreso según su rango.
- Un **viaje** es un marcador de progreso en la hoja del grupo. Cada punto de interés de Emprender un Viaje marca progreso según su rango y, con una ruta en el mapa, adelanta al grupo por ella en esa parte de lo que queda; Alcanzar tu Destino le hace recorrer el resto con un acierto.
- Los **vínculos** son relaciones de la hoja (Forjar un Vínculo), que el mapa dibuja como hilos.
- Los **enemigos** son los del capítulo 5 del libro, un bestiario de 29, y uno genérico de cada rango. Las peleas no tienen turnos propios, como en el libro: los enemigos actúan a través de tus fallos. **Entrar a la Refriega** pregunta contra quién: un enemigo de aquí, o **＋ Alguien nuevo**, creado entonces con un enemigo genérico de cualquier rango o uno del bestiario (su nombre tirado entre los nombres del pueblo de hierro, su rango fijado, **Notas** de lo que es, quiere y hace), o un enemigo del plantel de otras veces; luego abre el escenario del combate sin turnos ([Un combate sin turnos](../travel/02-playing.md#personajes)): arriba, si quien actúa está _Con la iniciativa_ (en verde) o no (_Sin la iniciativa_, en rojo, un estado que se cumple por sí solo mientras dura un combate); en la carta de cada enemigo, su marcador de progreso, su rango y **Atacar**, **Contraatacar** o **Terminar la Pelea**, lo que encaje ahora; **Revertir la Situación** y **Todos los movimientos** en el centro. Cada enemigo es un marcador de progreso que Atacar y Contraatacar llenan con tu daño. El combate acaba cuando no queda ningún enemigo. **Enseña:** un combate sin turnos (`order: { by: none }`), posiciones (`position`), un valor dicho de un vistazo (el rango de un enemigo, `glance`), alguien nuevo como respuesta a quién (`meet: true`), los nombres de una plantilla (`names`) y los textos escritos de la hoja en un enemigo (`texts`).

## Bazas

Las 78 bazas (acompañantes, sendas, talentos de combate y rituales) son cartas en _Bazas_ de la hoja, y cada capacidad, una carta propia. **Mejorar** compra una baza nueva (3 de experiencia) u otra capacidad (2), con los descuentos del libro. Al tirar, un movimiento pregunta si aprovechas una baza que le ayuda: su bonificación, el impulso que da con un acierto, la estadística que tiras en su lugar, el daño que suma. Los rituales y algunas sendas tienen movimiento propio (**Movimiento de una baza**); los acompañantes tienen su salud, **El Acompañante Resiste Daño** y **Curar a tu Acompañante**.

Una baza que dice _vuelve a tirar los dados que quieras_ se ofrece bajo la tirada del movimiento mientras vale ([Repetir una tirada](../travel/02-playing.md#repetir-una-tirada)): **↻ Volver a tirar con una baza** en los movimientos que nombra su carta, y eliges cuáles del dado de acción y los dos de desafío se repiten; los demás se quedan. Si lo que haces encaja con la carta (un juramento de matar una bestia, un momento crucial) lo juzgas tú. Las que dicen _una vez por pelea_ (**↻ Volver a tirar, una vez por pelea**) esperan a la siguiente pelea; las que dicen _una sola vez_ gastan una **Repetición de una sola vez** de tu hoja, que sumas a mano cuando la carta te la da (un trofeo, una flecha, un regalo); las de _tras un fallo_ solo salen con un fallo (lo que cuesta un segundo fallo lo dice la carta). **Forjar un Vínculo** ofrece la suya: **↻ Vínculo por un juramento cumplido**, si cumpliste un juramento por ellos. Cada tirada se repite una vez.

## Oráculos

En el Oráculo, bajo Ironsworn: **Preguntar al Oráculo** con sus probabilidades, **Acción y tema**, acciones de combate, giros en la trama principal, rango de desafío, la tirada de acción a mano, y los demás oráculos del libro: regiones, lugares y sus descriptores, problemas de un asentamiento, el rol, el propósito y el descriptor de un personaje, nombres de cada pueblo y nombres rápidos de asentamiento, el contragolpe místico. Una fila que dice _tira dos veces_ vuelve a tirar su tabla dos veces más por sí sola y dice las dos (la de Pagar el Precio, los problemas de un asentamiento, el propósito de un personaje…).

De **Ironsworn — Tu mundo**: cada una de las once **verdades** (El Viejo Mundo, Hierro, Legados… Abominaciones) como tres opciones que tirar o elegir, **Tus verdades**, que tira las once para una campaña nueva (escribe lo que te quedes en tus notas), las **impresiones** de cada región, y **Lo que ves aquí**, que tira la tabla de la región en la que está el grupo en el mapa.

## Las Tierras del Hierro

En Mapa, **Mapas de ejemplo** → **Las Tierras del Hierro**: 26 × 30 casillas de 20 km con las nueve regiones del libro, dibujadas a partir de dónde las sitúa el libro, con Ironsworn como sistema. Los lugares se descubren jugando ([Jugar](../map/08-play.md)).

## Lo que queda a mano

Algunas cosas que el libro deja a la ficción se quedan en tu mesa: las elecciones de la historia (lo que elige un aliado al Acampar o en una Estancia), las capacidades que cambian estadísticas o límites, y el rango de un viaje, elegido con la guía del libro.
