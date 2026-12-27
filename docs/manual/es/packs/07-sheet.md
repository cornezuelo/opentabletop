# Hoja

La pestaña **Hoja** edita las hojas del sistema, todas opcionales (`kind: sheet`): **la de sus personajes** (`sheet`), lo que tiene cada personaje, **la del propio grupo** (`partySheet`), lo que es de todo el grupo (moral, fatiga, mercenarios…) en cada viaje, viaje quien viaje, **la de cada mapa** (`mapSheet`), lo que un mapa guarda como suyo (la alarma de una mazmorra, los dados de un dominio), y **la de cada lugar** (`placeSheet`), lo que recuerda un lugar (una ruina explorada, la trampa de una sala). Esta página explica cómo funcionan las hojas, luego cada parte de la pestaña, monta una compañía de tres desde cero paso a paso y enumera los errores habituales. La ayuda junto a cada campo lo explica, con ejemplos.

## Cómo funcionan las hojas

Una hoja es un formulario en blanco: dice lo que tiene un personaje (Supervivencia, Salud, Pavor…), con los límites que el sistema da a cada número, y los estados que puede tener un personaje (herido, cojo). Un **personaje** es ese formulario relleno: Kael, con Supervivencia 3 y Salud 2, cojo desde esta mañana. La hoja es el único sitio donde se declara todo esto: los personajes no tienen valores propios fuera de ella.

- **Sin hoja de personajes**, el grupo se juega como un todo: sus características son números del grupo ([Comprobaciones](06-checks.md)), y lo que lleva es de su propia hoja (abajo).
- **Con ella**, la pestaña **Grupo** de un viaje tiene una sección **Personajes** donde los añades ([Jugar un viaje](../travel/02-playing.md#personajes)), y **el grupo son sus miembros**, como dice la pestaña [Comprobaciones](06-checks.md): una característica del grupo puede salir de sus valores (la mejor Supervivencia entre ellos, cuántos son), los objetos del grupo son los suyos juntos (las raciones que lleva cada uno: lo que el viaje come se les quita a ellos, por igual o en orden, [abajo](#objetos)), y un estado que tenga uno de ellos puede **bloquear** algo a todo el grupo (un compañero cojo: no marcha nadie).
- **Los valores no salen de sus límites.** Los efectos nunca llevan un valor más allá de su **Mín.** y su **Máx.**; un límite puede ser otro valor de la misma hoja (la Salud hasta la Dureza), y cuando ese baja, el primero baja con él; uno hecho de otros (la Dureza a partir del Poder) se calcula antes, así que un cambio que sube los dos a la vez conserva lo que dio. Un valor sin límites puede ir a cualquier parte, también por debajo de 0.
- **Algunas partes se mantienen por sí solas.** Un valor puede **salir de otros** (**Sale de**: las Heridas son la Salud máxima menos la Salud; la Capacidad, el doble de Might más 4): nadie lo pone, los sigue al momento. Un estado puede **cumplirse mientras** algo sea cierto (**Se cumple mientras**: Aterrado mientras el Pavor esté lleno; Mareado mientras el grupo viaje en barco): nadie lo pone ni lo quita, viene y se va por sí solo, y bloquea lo que dice mientras se cumple. Los dos se recalculan tras cada cambio (un efecto, un resultado, un cambio a mano en la ficha, un paso del viaje, un turno del mundo), así que un estado nunca llega tarde. En la ficha de un personaje se ven, pero no se editan: la casilla del valor y la marca del estado salen en gris, el estado en cursiva. **Un estado es una condición que se cumple por sí sola; lo que pasa una vez (una línea, un efecto, una pausa) es una acción**: no escribas un estado como una acción en cada momento.
- **Los objetos** son lo que lleva un personaje, cada uno con cuántos: la hoja dice qué tiene todo objeto (sus campos) y dónde van los objetos (sus lugares), y la pestaña [Objetos](08-items.md) lista lo que se puede elegir. Abajo: [Objetos](#objetos).
- **La hoja del propio grupo** es un personaje más, el grupo mismo, en cada viaje viaje quien viaje: sus valores (la moral, la comida, el agua) y sus objetos (las reservas de un grupo sin personajes) se quedan mientras los personajes se unen y se van, y un viaje nuevo empieza con el **Empieza en** de cada valor. Una característica del grupo puede ser uno de sus valores (`party: morale`): la característica y el valor son el mismo número. Lo que lleva el grupo es una de dos: un simple valor de esta hoja (`party.values.food`), u objetos (`party.items.ration`).
- **La hoja propia de cada mapa** es un personaje más, el propio mapa: cada mapa tiene la suya, que guarda su campaña, y un viaje lee y cambia la del mapa en el que está (`map.values.alarm`). Un mapa empieza con el **Empieza en** de cada valor la primera vez que un viaje juega en él (los dados, tirados para ese mapa), y guarda lo que tiene cuando el grupo se va: un viaje que vuelve, o un viaje nuevo allí, la encuentra como estaba. Un viaje sin mapa (Viajes) guarda una propia.
- **La hoja propia de cada lugar** es lo mismo para cada lugar de un mapa (una casilla, una sala que se juega como un lugar): un viaje lee y cambia la del lugar en el que está el grupo (`place.values.searched`, `place.conditions: trapped`), junto a lo que el mapa dice de ese lugar (`place.terrain`, `place.tags`). Un lugar empieza con el **Empieza en** de cada valor (los dados, tirados para ese lugar de ese mapa, los mismos cada vez) y guarda lo que se cambió cuando el grupo se va: al volver, está como estaba. Solo se guardan los lugares en los que algo cambió, en la campaña para cada mapa. Con ella una acción se toma una vez en cada lugar: `unless: { place.values.searched: { gte: 1 } }`, y el paso de la acción `place.values.searched: 1`.
- **A quién llega un efecto** lo dice su nombre: `party.members.values.health: -1` (a todos), `acting.values.health: -1` (a quien actúa ahora, elegido en el viaje), `roles.guide.…` (a quien tiene un [rol de viaje](06-checks.md#roles-de-viaje)), `characters.kael.…` (a uno por su id), `party.values.morale: -1` (a la hoja del grupo), `map.values.alarm: 1` (a la hoja del mapa en el que está el grupo), `place.values.searched: 1` (a la hoja del lugar en el que está). Las condiciones los leen igual (`characters.kael.conditions: lame`, `acting.values.survival: { gte: 2 }`).

![Una hoja de personajes y los personajes hechos con ella (Kael, Mara, Tobin), cada uno con sus valores y estados; el grupo hecho de ellos: la Supervivencia es la mejor de los que no están heridos, las raciones son las de todos juntas y lo que el viaje come se reparte entre ellos, y un estado que bloquea (Cojo: travel.move) detiene a todo el grupo. Al lado, la hoja del propio grupo: la Moral, que es la característica Moral.](sheet-party.svg)

## La pestaña

Con más de una hoja, una pestaña encima del formulario elige cuál (_el grupo_, _sus personajes_, _cada mapa_, _cada lugar_). Si el sistema tiene [facciones](09-factions.md), su hoja se edita aquí también, en una pestaña propia (_faction · las facciones_), salvo que sea una de esas dos. **Nueva hoja de personajes**, **Nueva hoja de grupo**, **Nueva hoja de mapa** y **Nueva hoja de lugar** hacen una pequeña y la nombran en el sistema (`sheet:`, `partySheet:`, `mapSheet:`, `placeSheet:` en su **Resumen**). Allí donde se juega una hoja (la pestaña **Grupo** del viaje, la hoja de una ficha en Mapa), dice cuál es y de qué sistema, con **Editar en Packs ↗** para venir aquí. El YAML de una hoja: [Hojas](../technical/07-kinds.md#hojas).

- Su **Nombre** y su **Descripción** (para qué es la hoja).
- Su **Valor principal**, bajo los valores: el que se dibuja junto al nombre de un personaje donde no cabe su hoja entera (las tarjetas de un combate, el grupo de un vistazo), como dice el valor que se muestra; **El primero con máximo** (lo normal) toma el primer valor dibujado contra un máximo (una barra, casillas, marcas, `of`, un dial). Elige uno para mostrar otro, incluso un simple número (la salud de los enemigos de las Marcas Grises, `main: health`; la moral de la Compañía, `main: morale`, no su forraje).
- **También de un vistazo**, a su lado: más valores dichos bajo el principal ahí, cada uno como se muestra (un nivel por su nombre, un número tal cual): el rango de un enemigo bajo su marcador (el de Ironsworn). Vacío: solo el principal.
- Sus **Valores**, cada uno con un id, un nombre, el valor en que **Empieza** (el de un personaje nuevo: un número, dados que se tiran para cada uno, `{{3d6}}`, que Personajes enseña tal como salieron con **Volver a tirar** ([Un personaje nuevo](../characters/01-getting-started.md#un-personaje-nuevo)), o un valor de la lista anterior a él, `{{self.values.toughness}}`: la salud que empieza en un máximo tirado), **Mín.** y **Máx.** (un número, u otro valor entre llaves, `'{{self.values.toughness}}'`: tan alto como la Dureza del personaje; vacío: sin límite), cómo **Se muestra** (con sus **Niveles** y **Tonos**: [más abajo](#cómo-se-muestran-los-valores)) y **Grupo**. Un valor que **Sale de** otros lleva ahí su fórmula en vez de **Empieza**: los valores de la hoja entre llaves, con `+ - * /`, paréntesis y `floor`, `ceil`, `round`, `min`, `max`, `abs` (`'{{self.values.might * 2 + 4}}'`; un menos entre nombres lleva espacios, `self.values.maxHealth - self.values.health`). Los límites admiten la misma aritmética (`'{{self.values.might * 2}}'`).
- **Cada ganancia** y **Cada pérdida**: cuánto suma o quita de verdad un efecto que suma al valor o le quita, leído de `change` (cuánto escribe el efecto, en positivo) y del personaje (`self.*`), nunca menos de 0. `'{{max(1, change - self.values.hardy)}}'` como **Cada ganancia** de la Fatiga: cada punto de Hardy quita uno a lo que le canse, nunca menos de uno. `'{{change + self.values.dread}}'` como **Cada pérdida** del Temple: cada susto cuesta tanto más como su Pavor. Solo los efectos que suman o quitan: uno que fija (`'=0'`) y lo que se edita a mano en la ficha quedan como están escritos. No con **Sale de**. _Duro_ de Core (cada pérdida de salud, una menos, al menos una), el Pavor de las Marcas Grises (uno más cada vez mientras su temple está en un d4).
- Sus **Números y puntos que dar** ([abajo](#números-y-puntos-que-dar)).
- Los **Grupos** en los que se muestran los valores, en orden, con sus nombres: cada grupo es una tarjeta propia, tantas una al lado de otra como quepan.
- Sus **Estados**, cada uno con lo que **Bloquea** a todo el grupo mientras alguien lo tenga: `travel.move` (seguir moviéndose), una de las acciones del sistema (`actions.forced-march`), una forma de viajar (`modes.horse`) (la casilla los sugiere). Con **Se cumple mientras**, una [condición](../technical/08-conditions.md) en filas, se cumple por sí solo mientras se cumpla esa: lee al personaje como `self.*` (`self.values.dread: { gte: 6 }`) y, en un viaje, el mundo como lo ven las tablas (`trip.mode: boat`, `time.season: winter`). Uno que lee el mundo lo sigue en un viaje; en la aplicación Personajes, fuera de cualquier viaje, se queda como estaba la última vez. Con **Dura** (**rounds**, rondas, o **turns**, turnos) es un estado que se da **por un tiempo** en un combate: un efecto lo da durante unas rondas (o turnos propios del personaje), `acting.conditions.dazed: 2` o `'{{1d4}}'`, que se descuentan al empezar cada una, y se va cuando no queda ninguna o acaba el combate; con **places** (lugares), durante unos lugares, haya combate o no: se descuenta uno al entrar el grupo en cada lugar (`party.conditions.hidden: 3` se va al entrar en el tercer lugar desde aquí), en la hoja del grupo como en las de sus personajes; con **minutes** (minutos), durante unos minutos del tiempo del viaje, haya combate o no: se descuentan según pasa el tiempo, marchando, descansando o esperando (`acting.conditions.steadied: 60` es una hora; las rondas de un combate no gastan tiempo); la tarjeta del personaje muestra lo que queda (_quedan 2_, _quedan 1 h 15_) y las condiciones lo leen como `acting.left.dazed`. El _Tambaleándose_ de Core y el _Aturdido_ de las Grey Marches son así, y el _Entonado_ de Core y el _Reconfortado_ de las Marcas Grises duran minutos; ver [Tipos](../technical/07-kinds.md#hojas). **Se cuenta al ganarlo** y **Se cuenta al perderlo** dicen cómo lo cuentan un combate y el diario, con tus palabras, `{{name}}` quien sea (`{{name}} cae`: _Lobo gris cae_); vacíos, lo genérico, _Lobo gris: Abatido_. Los enemigos de las Marcas Grises caen, huyen y cogen la comida con sus propias palabras; el _Tambaleándose_ de Core se tambalea. **Suma** dice lo que suma a los valores del personaje mientras lo tiene (`dodge: -10`, `armor: 1`, o tanto como diga algo, escrito con lo que lee y leído de nuevo cuando cambia: `'{{0 - 10 * map.values.howls}}'`, sin dados): las tablas, las condiciones y la tarjeta leen cada valor con ello, dentro de sus límites, y el valor en sí (el que cambian los efectos) se queda como estaba, así que se lee como antes cuando el estado se va; la tarjeta enseña lo que vale ahora junto a su base, marcado hacia arriba o abajo (_40 ↓30_), y un clic en ello enseña por qué (_Base 40, Piel de piedra −10, Ahora 30_; mira [Su base y lo que vale ahora](../characters/01-getting-started.md)). Con **Dura** en **places** es el efecto de una poción durante unas salas; en **minutes**, durante unas horas del viaje (el _Entonado_ de Core, +1 a la guardia durante una hora); con **Se cumple mientras**, un penalizador mientras se cumple: el _Cargado_ de las Marcas Grises quita un punto de Sigilo mientras la carga es excesiva (`adds: { stealth: -1 }`). Un valor que limita a otro (un impulso máximo, una salud máxima) también se lee con lo que se le suma: una condición que baja el máximo baja el valor que hay debajo, y no le deja subir por encima (el _Herido_ de las Marcas Grises, `adds: { maxHealth: -1 }`; una debilidad que quita un punto a un impulso máximo).
- Sus **Objetos**: los campos que tiene todo objeto, sus lugares y lo que los ocupa ([abajo](#objetos)).
- Sus **Tipos de relación**, con los límites del número que lleva una (un vínculo de 0 a 3) y cómo **Se muestra**: a qué puede estar ligado un personaje (otro personaje, un lugar, una región), que se lee donde está el grupo (`place.related`).

Bajo los valores, la **Vista previa** es un personaje hecho con la hoja tal como está ahora, dibujado como en todos los sitios donde se muestran personajes: cambia una columna y cambia con ella; haz clic en sus casillas, barras y puntos para probarlos (nada de lo que hagas ahí se guarda).

Los valores y estados tienen una columna **Usado en**: las características que salen de cada valor, los límites que lo leen (el `{{self.values.toughness}}` de la Salud), y las tablas, acciones y comprobaciones que lo leen o lo cambian en un personaje, en quien tiene un rol o en el grupo ([Usado en](04-overview.md#usado-en)). También los tipos de relación: dónde se leen, por quien los tiene (`characters.mara.relations.home`) o hacia un lugar (`place.relations.home`, quién lo tiene con la casilla en la que se entra).

Los valores, grupos, estados y tipos de relación tienen cada uno una **Descripción (su ayuda)**: qué es, en una o dos frases. Donde se enseñe la hoja (la ficha de un personaje, la del grupo, la de una facción), su nombre tiene ayuda (se subraya con puntos al pasar el puntero) y al hacer clic la columna de ayuda enseña primero esa descripción, antes de lo que añaden las aplicaciones (cómo lo leen las tablas, sus límites, lo que bloquea). Como los nombres, se escribe en el idioma actual: el del pack o su fichero de traducción. Las Marcas Grises describen cada parte de las suyas.

Un grupo puede ir **Plegado**: en una ficha enseña solo los valores que el juego ha cambiado (los que no están como los tiene un personaje nuevo; nunca los que **salen de otros**, que calculan las reglas), con **+ N más** para ver el resto. Va bien en una hoja con muchos números que casi nunca se miran, y para los números que las reglas llevan contados mientras juegas (las reacciones de esta ronda, lo que tiene en la mano, la paga de una escolta): ponlos en un grupo plegado propio, y solo se ven mientras están en juego. Las Marcas Grises pliegan _Posición_ (un compañero que aún no ha ganado nada no enseña nada ahí) y _En juego_; Core pliega _En juego_ (agacharse esta ronda, Duro).

Lo que el grupo toma de sus personajes se dice en [Comprobaciones](06-checks.md) (**De las hojas** en una característica del grupo) y en sus objetos ([abajo](#objetos): cómo se reparte lo que gasta).

## Cómo se muestran los valores

Cada valor dice cómo se dibuja allí donde se muestra un personaje (la pestaña **Grupo** de un viaje, la hoja de un token, una facción en el panel del Mundo, la aplicación Personajes), en su columna **Se muestra como**. No cambia nada de cómo juega el valor: las tablas y los efectos leen y cambian el mismo número.

| Se muestra como | Se ve como                                                                                                                | Para                                                             |
| --------------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| (vacío)         | una casilla con el número                                                                                                 | cualquier cosa; valores sin máximo                               |
| `of`            | el número junto a su máximo: **2 / 6**                                                                                    | lo que se lleva, lo que queda                                    |
| `bar`           | una barra llena hasta su máximo, con **−** y **+**                                                                        | la salud, los puntos de golpe, una reserva que se vacía          |
| `boxes`         | casillas que marcar, tantas como su máximo                                                                                | estrés, experiencia, el progreso de un juramento                 |
| `ticks`         | casillas que se llenan marca a marca, cuatro por casilla (**Marcas por casilla**), su máximo en marcas, con **−** y **+** | una pista de progreso (máximo 40: diez casillas), un reloj lento |
| `pips`          | puntos redondos, tantos como su máximo                                                                                    | puntuaciones de 1 a 5, un vínculo de 0 a 3                       |
| `dial`          | un reloj redondo con tantos segmentos como su máximo                                                                      | la fuerza de una facción, una cuenta atrás                       |
| `levels`        | una lista de nombres entre los que elegir                                                                                 | el daño (_Ileso_ … _Moribundo_), cómo te ve una facción          |
| `die`           | un dado de su tamaño, **d8**; con **Escalones**, elegido entre ellos                                                      | un dado de uso, un dado que sube y baja de paso                  |
| `check`         | una casilla, marcada o no: un clic la marca (su máximo, o 1) o la vacía (su mínimo, o 0)                                  | un sí o no: una vez por ronda, usado, registrado                 |

- **Las marcas** se cuentan, dibujadas como trazos en una casilla (uno, una cruz, una cruz y una línea, una estrella): un valor de 9 con máximo 40 son dos casillas llenas y una marca en la tercera, de diez. **Marcas por casilla** hace que una casilla tome menos (de 1 a 4). Hacer clic en una casilla llena hasta ella; hacer clic en la última llena la vacía; **−** y **+** quitan o añaden una marca.
- **Todos menos el vacío, `levels`, `die` y `check` necesitan un Máx.**, un número u otro valor (una barra hasta la Dureza del personaje crece y mengua con ella). Hacer clic en una casilla, punto o segmento pone el valor en él; hacer clic en el último lleno lo vacía; nunca por debajo del **Mín.**
- **Los escalones** son los únicos números que puede ser un valor, en lugar de un **Mín.** y un **Máx.**: `4, 6, 8` es un dado de cuatro, seis u ocho caras. El `-1` de un efecto lo baja un escalón (de d8 a d6) y `+1` lo sube uno, nunca más allá del primero ni del último; `'=7'` lo pone en el escalón más cercano. Las tablas lo tiran tal cual: `roll: '1d{{map.values.exit}}'`, y lo leen como un número (`map.values.exit: 4`, en su último escalón). Con **Se muestra como** `die` se dibuja como `d8`; con cualquier otro, como el número.
- **Los niveles** son nombres en orden, cada uno una pastilla (Intro o una coma lo añade): el primero es el **Mín.** del valor (0 si no tiene), el siguiente uno más, y así. Con Mín. `-3`, `hated, cold, wary, neutral, liked, trusted, beloved` hace −3 _Odiado_ y 3 _Querido_ (con esos nombres traducidos). Más allá del último se muestra el número. Sus nombres (y una descripción, que sale en la ayuda del valor) se traducen como el resto de la hoja, por id; un nivel sin nombre enseña su id (`d8`).
- **Los tonos** colorean el valor desde un número hacia arriba, con los colores del tema: `good` (verde), `warning` (ámbar), `danger` (rojo) y `accent` (el de siempre). `0: danger, 2: warning, 4: good` es rojo en 0 y 1, ámbar en 2 y 3, verde desde 4; `5: danger` solo se pone rojo en 5. Un umbral puede ser también **una parte del Máx.**, que sigue a un máximo que cambia: `0: danger, 50%: warning, 75%: good` es rojo por debajo de la mitad, ámbar desde la mitad, verde desde tres cuartos (con Máx. 3: rojo en 0 y 1, ámbar en 2, verde en 3; con Máx. 6: verde desde 5). Las barras, casillas, puntos, diales y números lo toman todos; una barra vacía conserva su tono en el marco.
- **Frente a** otro valor, cuando lo que lo mide no es su máximo: con `of` o `bar`, **Frente a** `'{{self.values.capacity}}'` dibuja una carga como **9 / 8** y una barra llena hasta arriba. Nunca es un límite (a diferencia del **Máx.**, el valor puede pasarse), y las partes de **Tonos** son partes de él: `0: good, 100%: warning, 101%: danger` es verde por debajo de la capacidad, ámbar al llegar y rojo al pasarla.
- **Un umbral de Tonos puede ser otro valor**, entre llaves: `0: good, '{{self.values.capacity}}': danger` se pone rojo desde la capacidad, siguiéndola cuando cambia.
- **Un tipo de relación** con número tiene su propio **Se muestra como** (no `levels`): un vínculo de 0 a 3 como `pips`.

Las Marcas Grises usan cada uno: las habilidades como puntos, la salud como una barra cuyo tono baja con ella, el forraje de la Compañía como `6 / 12`, la carga de un compañero frente a su capacidad (`9 / 8`, en rojo), el pavor como casillas que se ponen rojas, la leyenda de la Compañía como una pista de progreso de marcas, el temple como un dado que sube de paso de d4 a d12, un vínculo como puntos, y la fuerza de sus facciones como un dial y la reputación como niveles con nombre y tonos, de _Hostil_ a _Amigos jurados_ ([su página](../bundled/02-grey-marches.md)).

## Objetos

Qué tienen los objetos en este sistema y dónde van, todo opcional (una hoja sin ello también deja a los personajes llevar objetos por nombre y cantidad). Los objetos en sí están en los catálogos de la pestaña [Objetos](08-items.md), o se escriben a mano en la tarjeta de un personaje.

- **Campos de todo objeto**: números que tiene cada objeto (huecos, peso, usos, armadura), con **Empieza en**, **Mín.**, **Máx.** (o **Escalones**, un dado que sube y baja: el desgaste de una armadura) y cómo **Se muestra**, igual que los valores. **Se gasta** hace que al llegar al mínimo se acabe uno (las horas de una antorcha). Las tablas los leen como `characters.<id>.items.<objeto>.<campo>`.
- **Lugares**: dónde pueden ir los objetos (manos, cuerpo, cinturón, espalda…), cada uno con **Etiquetas** por las que caben los objetos (`hand`, `worn`) y su **Sitio** (un número, o valores de la hoja: `'{{self.values.might}}'`). Cualquier cuerpo: una criatura de tres cabezas declara tres lugares con la etiqueta `head`; un personaje raro puede añadir lugares propios en su tarjeta. Un lugar puede decir qué **Acepta** (una condición sobre el objeto: `item.tags: ability`, para que el equipo nunca acabe ahí), si **Se carga** (sin marcar: lo que hay en él no cuenta en el **Sitio en total**) y cómo **Se muestra** (**cartas**: cada uno una carta con su descripción y sus campos). Así guarda una hoja las **capacidades** (talentos, mañas): un lugar que solo las acepta, que no se carga y se muestra como cartas; las _Capacidades_ de Core son uno.
- **Lo que ocupa un lugar**: el campo que dice cuánto sitio ocupa un objeto (× cuántos); vacío: uno por objeto. Un lugar puede medirse por un campo propio (**Se mide por**): las manos se llenan por `hands` (cuántas manos ocupa algo), las bolsas por `slots`, así que un arco ocupa las dos manos pero un solo hueco colgado a la espalda (el de las Marcas Grises).
- **Agrupados por**: el campo que dice cuántos de un mismo objeto comparten una unidad de sitio: raciones con `bundle: 3` ocupan un hueco de 1 a 3 y dos de 4 a 6, así que una más en un fardo que no está lleno no ocupa sitio; monedas con `bundle: 100`. Vacío: cada uno ocupa el suyo. Las raciones de las Marcas Grises de tres en tres por hueco, las de Core de cinco en cinco por cosa.
- **Más de lo que cabe**: si un lugar admite más de lo que le cabe. **allow** (por defecto): su sitio solo se muestra, en rojo cuando se pasa, y una condición dice qué supone pasarse. **refuse**: no entra nada que no tenga sitio: la tarjeta no ofrece lugares llenos, se rechaza moverlo ahí y lo que dé un efecto sin sitio en ninguna parte queda como diga **Si no cabe**. Puesto en la hoja, vale para todos los lugares y para el **Sitio en total**; cada lugar puede decir otra cosa en su propia columna **Más de lo que cabe**, y un contenedor en su catálogo (pestaña **Objetos**). Si el sitio encoge después (una capacidad que baja), lo que ya hay se queda, y se ve que se pasa.
- **Sitio en total**: cuánto lleva un personaje en total, además del sitio de cada lugar: un número o los valores de la hoja entre llaves (`'{{self.values.capacity * 2}}'`), contado con **Lo que ocupa un lugar** sobre todo lo que tiene, también lo de dentro de contenedores y lo que no está en ningún lugar. La tarjeta lo muestra (**Lleva 9 / 16**); con **Más de lo que cabe** `refuse`, no entra nada pasado ese sitio. Las tablas leen `acting.carried.used` y `.room`.
- **Si no cabe**: qué pasa con lo que da un efecto sin sitio libre, cuando ya entró todo lo que cabía. **leave** (por defecto): se queda atrás, y el diario dice _no queda sitio para 2, se queda atrás_. **ask**: espera en la tarjeta del personaje, marcado, en ningún lugar, y el viaje espera hasta que el jugador suelte algo o lo mueva a un lugar. A mano, la tarjeta no añade nada que no tenga sitio.
- **Reparto**: cómo se reparte entre los personajes de esta hoja lo que el grupo gasta o gana de un objeto: **even** (por defecto: se quita a quien más lleva y se da a quien menos, de uno en uno) u **order** (el primer personaje da, o recibe, todo lo que pueda, luego el siguiente). En un viaje, **Preguntar quién da** deja que el jugador lo cambie cada vez ([Jugar](../travel/02-playing.md)).
- **Empieza con**: lo que lleva un personaje nuevo de esta hoja, de los catálogos del sistema (`ration` · `2`): un compañero que sale con dos raciones. En la hoja del propio grupo, con lo que empieza cada viaje nuevo (las reservas de un grupo sin personajes).
- **Elegido al crearlo**: lo que un personaje nuevo elige entre las entradas de un catálogo, cada elección una fila: su **Nombre**, **De** (el catálogo), **Cuáles** (una condición sobre cada entrada, leída como `item.*`: `item.tags: weapon` para sus armas, `item.id: [rope, torch]` para esas dos), **Cuántas** (entradas distintas, 1 si está vacío) y **Por defecto** (lo que da **Crear ya** a un personaje hecho paso a paso, o a uno creado donde nadie elige, y lo elegido de entrada). **Nuevo personaje** en Personajes pide cada elección en un paso propio, con el nombre de la elección, que lista las entradas; **Tirar este paso** elige al azar, y **Crear ya** toma lo de por defecto ([Un personaje nuevo](../characters/01-getting-started.md#un-personaje-nuevo)); lo elegido va donde quepa, como **Empieza con**. Un héroe que elige un arma: **De** `items.gear`, **Cuáles** `item.tags: weapon`, **Por defecto** `sword`. **Se compra con** y **Precio** hacen que se compre, no que se dé: cada entrada cuesta su **Precio** (un campo de objeto, `item.price`), pagado con un valor del personaje (`self.values.silver`, tal como lo dejaron los pasos anteriores), puede comprarse varias veces, y **Cuántas** pasa a ser lo más en total; lo gastado se resta del valor. Un compañero con una bolsa tirada al crearlo: **Se compra con** `self.values.purse`, **Precio** `item.price`. **Se pregunta si** y **No se pregunta si** la preguntan solo a algunos personajes, según lo que decidieron los pasos anteriores ([abajo](#tablas-que-se-tiran-al-crearlo-y-pasos-que-dependen-de-otros)).
- **Valores que salen de los objetos**: el **Sale de** de un valor admite un mapa en vez de una fórmula: `{ sum: items.slots }` (la carga), `{ max: items.armour, where: { place.tags: worn } }` (la mejor armadura puesta), `{ count: items, where: { item.tags: light } }` (cuántas luces). `where` es una condición sobre cada objeto (`item.tags`, `item.place`, `item.inside`, sus campos) y el lugar donde está (`place.tags`).
- **Valores a los que suman los objetos**: un valor que se guarda como cualquier otro (los efectos lo cambian, un nivel lo sube) también puede llevar lo que le suman los objetos mientras cuentan, su **Suman los objetos**, escrito igual: `{ sum: items.stealth, where: { place.tags: worn } }` hace que un Sigilo de 2 se lea 3 mientras se lleva puesta una capa con `stealth: 1`, y 2 otra vez en cuanto va a la mochila. Las tablas, las condiciones y la tarjeta leen las dos cosas; el valor de la tarjeta guarda lo que guarda, con lo que se lee ahora al lado, y un clic dice por qué (_Base 2, Una capa de caminante del pantano +1, Ahora 3_). Dentro del mín. y el máx. del propio valor. La capa de caminante del pantano de las Marcas Grises, el escudo de Core y su guardia.

**Los objetos del grupo** son los de su propia hoja y los de sus personajes juntos: `party.items.ration.count` lee cuántos hay en total (todo objeto de los catálogos del sistema está ahí, a `0` mientras nadie tenga ninguno), y un efecto sobre ellos (`party.items.ration: -3`) quita primero de los del propio grupo y luego de los personajes como diga el **Reparto**; lo que se gana va a los personajes igual (a la hoja del grupo cuando no tiene ninguno). Para darle algo a un personaje en concreto, nómbralo: `acting.items.ration: 1`. Para elegir una de todas las cosas que lleva el grupo, la tenga quien la tenga, un parámetro lista `from: party.carried.keys` (cada una por su clave, leída como `party.items[candidate]`), y un efecto sobre `party.items[params.ware]` cambia esa donde esté. Lo que llega a `0` se cuenta en el diario y se ve como `trip.below: party.items.ration`.

En la tarjeta de un personaje, la sección **Objetos** los agrupa por lugar, cada uno con cuántos, sus campos dibujados como se declaran y adónde moverlo. Las Marcas Grises dan a sus compañeros cuatro lugares y una carga frente a una capacidad ([su página](../bundled/02-grey-marches.md)); un ejemplo entero: [Objetos](08-items.md#paso-a-paso-el-equipo-de-un-explorador).

## Paso a paso: una compañía de tres

Una compañía que cruza unas colinas a pie: cada compañero tiene una Supervivencia, una Dureza y una Salud que no puede pasar de ella; la compañía lleva su comida entre todos; el grupo se orienta tan bien como su mejor compañero que no esté herido; los pedregales de las colinas pueden herir y dejar cojo a quien va delante, y nadie marcha mientras alguien esté cojo; las noches sin comida hieren a todos y desgastan la moral de la compañía. Parte de un sistema nuevo: empieza como copia de las Reglas genéricas, con su hoja de grupo (Moral y Comida) y sin hoja de personajes (su día, la marcha y la comida de cada noche: mira [Reglas](05-rules.md)).

1. **Créalo**: escribe _La Compañía_ bajo la lista de sistemas y pulsa **+**.
2. **La hoja de personajes**: en **Hoja**, **Nueva hoja de personajes**, y llámala _Compañero_. En **Grupos**, `skills` con el nombre _Habilidades_ y `body` con el nombre _Cuerpo_. En **Valores**, cambia su primer valor a `survival`, _Supervivencia_, **Empieza en** `1`, **Mín.** `0`, **Máx.** `5`, **Grupo** `skills`, y añade `toughness` (_Dureza_, `3`, `1`, `6`, `body`), y `health` (_Salud_, `3`, `0`, **Máx.** `'{{self.values.toughness}}'`, **Se muestra como** `bar`, `body`).
3. **Sus estados**: cambia su primer estado a `wounded`, _Herido_, sin bloquear nada, y añade `lame`, _Cojo_, **Bloquea** `travel.move`.
4. **La hoja del grupo**: la pestaña _el grupo_ es la copia de la de las Reglas genéricas: cámbiale el nombre a _La Compañía_ y deja sus valores como están: `morale` (_Moral_, **Empieza en** `3`, **Mín.** `0`, **Máx.** `5`, **Se muestra como** `boxes`) y `food` (_Comida_, `6`, **Mín.** `0`), la comida que las reglas se comen al acabar cada día.
5. **Lo que el grupo toma de ellos**: en **Comprobaciones**, en **Características del grupo**, **Añadir una característica** _Supervivencia_ (cambia su id a `survival`) con **De las hojas** `max: survival, unless: { conditions: wounded }, none: 0` (la mejor de los que no están heridos; si no queda nadie: 0), y una característica _Moral_ (id `morale`) con `party: morale`.
6. **Pedregal**: **Añadir una comprobación**, con **Comprobación** `SCREE` y el nombre _Pedregal_. **Cuándo** `trip.place-enter`; **Solo si** las filas `place.terrain` · **es** · `hills` y `party.stats.survival` · **es menos de** · `{{1d6}}` (un d6 por encima de la Supervivencia del grupo); sin tabla; **Cambios** las filas `acting.values.health` · `-1` y `acting.conditions.lame` · `true`.
7. **Hambre**: **Añadir una comprobación**, con **Comprobación** `HUNGER` y el nombre _Hambre_. **Cuándo** `time.day-end`; **Solo si** `trip.below` · **es** · `party.values.food`; **Cambios** las filas `party.members.values.health` · `-1` y `party.values.morale` · `-1`.
8. **Pruébalo**: en **Pruébalo**, haz un camino de seis casillas: `plains`, `hills`, `hills`, `hills`, `plains`, `plains`. En la pestaña **Grupo** del viaje, **Añadir un personaje** tres veces: _Kael_ con Supervivencia `3`, _Mara_, y _Tobin_ con Dureza `4` y Salud `4`. En la ficha de La Compañía, pon la Comida a `1`; elige a Kael en **Actúa** y marcha día tras día, esperando a la mañana siguiente cada vez que la marcha se detenga.

**Lo que verás.** Encima de los personajes, la ficha de **La Compañía** con la Moral como cinco casillas, tres llenas; la Salud de cada compañero es una barra, llena. La Supervivencia del grupo sale en gris, `3`, la de Kael; la Comida de la Compañía, `1`. Marca **Herido** en Kael: la Supervivencia baja a `1` (la de Mara y Tobin), y vuelve al desmarcarlo. Baja la Dureza de Tobin a `2`: la Salud de Tobin baja a `2` con ella. En las colinas, cada casilla en que se entra tira un d6 contra la Supervivencia (**Todo** lo enseña: _Pedregal no sale_ con la tirada, cuando no pasa de 3); cuando sale, el diario dice lo que le hizo a quien actúa (_Kael: Salud: 3 → 2_, _Kael: Cojo desde ahora_), y la marcha se detiene: _Kael: Cojo: el grupo no puede viajar mientras dure_; **Marchar** sale en gris, con el Cojo de Kael como motivo. Desmarca **Cojo** en Kael y sigue marchando. La primera noche el grupo se come su última comida (Comida `0`); la segunda no hay nada que comer: _Comida no puede bajar de 0_, _No queda nada que comer._, la Salud de todos baja uno (_Todos: Salud_) y la Moral de la Compañía baja uno (quedan dos casillas).

## Lo mismo en YAML

Las dos hojas, como las enseña la pestaña **YAML**:

```yaml
# sheet.yaml
kind: sheet
id: sheet # paso 2
name: Compañero
values:
  survival: { name: Supervivencia, default: 1, min: 0, max: 5, group: skills }
  toughness: { name: Dureza, default: 3, min: 1, max: 6, group: body }
  health:
    { name: Salud, default: 3, min: 0, max: '{{self.values.toughness}}', display: bar, group: body }
groups:
  skills: { name: Habilidades }
  body: { name: Cuerpo }
conditions: # paso 3
  wounded: { name: Herido }
  lame: { name: Cojo, blocks: [travel.move] }
---
kind: sheet
id: party # paso 4
name: La Compañía
values:
  morale: { name: Moral, default: 3, min: 0, max: 5, display: boxes }
  food: { name: Comida, default: 6, min: 0 }
```

Lo que añaden los demás pasos al sistema, a las Reglas genéricas y a sus bindings (un extracto: el resto queda como estaba):

```yaml
# system.yaml (kind: system), nombradas por los pasos 2 y 4
sheet: sheet.sheet
partySheet: sheet.party
---
# travel.yaml: las reglas (kind: travel-rules)
checks:
  - event: SCREE # paso 6
    name: Pedregal
    at: trip.place-enter
    when: { place.terrain: hills, party.stats.survival: { lt: '{{1d6}}' } }
    effects: { acting.values.health: -1, acting.conditions.lame: true }
  - event: HUNGER # paso 7
    name: Hambre
    at: time.day-end
    when: { trip.below: party.values.food }
    effects: { party.members.values.health: -1, party.values.morale: -1 }
# … el día, los terrenos, las formas de viajar, la comida y las acciones de las Reglas genéricas
---
# travel.yaml: los bindings (kind: bindings), paso 5
stats:
  survival:
    name: Supervivencia
    from: { max: survival, unless: { conditions: wounded }, none: 0 }
  morale: { name: Moral, from: { party: morale } }
```

Las Marcas Grises juegan con todo esto y más (una hoja de la Compañía con moral, fatiga y mercenarios; compañeros con habilidades, salud bajo su máximo como barra, el pavor como casillas, heridas, un tobillo torcido y las rozaduras de montar; Supervivencia, Sigilo y Bocas hechas de ellos; raciones como objetos que llevan, comidas primero de las reservas de la Compañía y luego repartidas; el forraje como un valor de la Compañía; un guía y un vigía; hogares que levantan la moral): su [página](../bundled/02-grey-marches.md) dice dónde.

## Números y puntos que dar

Una hoja puede dar a un personaje nuevo números que colocar entre algunos de sus valores al crearlo, puntos que repartir entre ellos, o ambas cosas, como hacen personajes muchos juegos. Los **Números** (`2, 1, 1, 0`) se colocan uno a cada valor, cada número una vez (una serie fija: tantos números como valores); **Puntos** (una compra por puntos) es cuántos se reparten, y cada uno sube un valor un paso por encima de donde empieza: su número, con **Números**, o si no su **Empieza en**. Con ambos, primero se colocan los números y los puntos los suben. **Entre**, los valores a los que van (cada uno empezando en un número: ni dados ni hecho de otros); **Como mucho** y **Como poco**, lo que puede ser cualquiera de ellos al crearlo (vacío: el **Máx.** y el **Mín.** de cada valor, que siguen valiendo después); **Bajo su inicio**, cuántos pueden quedar por debajo de donde empiezan (vacío: cualquiera; `0`: ninguno). Bajar un valor por debajo de su inicio devuelve un punto. **Nuevo personaje**, en Personajes, los pide en un paso propio (**Valores**), que solo está bien cuando todos los números están colocados y todos los puntos gastados; **Tirar este paso** los coloca y reparte al azar, y **Crear ya** toma los números en orden y reparte los puntos de uno en uno ([Un personaje nuevo](../characters/01-getting-started.md#un-personaje-nuevo)); los valores que empiezan a partir de ellos (`'{{1d6 + self.values.res}}'`: una salud de un dado más un atributo) se tiran después, con ellos. Con **Números** y **Puntos** vacíos, no hay nada que dar.

```yaml
kind: sheet
id: hero
values:
  might: { name: Poderío, default: 0, max: 5 }
  wits: { name: Ingenio, default: 0, max: 5 }
  grace: { name: Gracia, default: 0, max: 5 }
  health: { name: Salud, default: '{{1d6 + self.values.might}}', min: 0 } # se tira después de los puntos
build:
  points: 4 # cuatro que repartir entre los tres
  values: [might, wits, grace]
  max: 2 # ninguno por encima de 2 al crearlo (5 después)
  min: -1 # ninguno por debajo de -1
  lower: 1 # uno puede bajar de su inicio, devolviendo un punto
```

Una serie fija sola, cada número colocado y nada más (un personaje con dos números altos, uno mediano y dos bajos):

```yaml
kind: sheet
id: wanderer
values:
  edge: { name: Filo, default: 1, max: 4 }
  grit: { name: Temple, default: 1, max: 4 }
  lore: { name: Saber, default: 1, max: 4 }
  guile: { name: Astucia, default: 1, max: 4 }
  heart: { name: Corazón, default: 1, max: 4 }
build:
  array: [3, 3, 2, 1, 1] # uno a cada uno, cada número una vez
  values: [edge, grit, lore, guile, heart]
```

Dos pasos, como en los juegos de porcentajes: unas sumas sobre lo que cada habilidad tiene al empezar, las dos más altas solo para armas, y luego una resistencia más alta que la otra:

```yaml
kind: sheet
id: delver
values:
  blades: { name: Filos, default: 0, max: 80 }
  hammers: { name: Martillos, default: 0, max: 80 }
  dodge: { name: Esquivar, default: 10, max: 80 }
  lore: { name: Saber, default: 0, max: 80 }
  stealth: { name: Sigilo, default: 0, max: 80 }
  body: { name: Cuerpo, default: 20 }
  mind: { name: Mente, default: 20 }
build:
  - id: skills # por el que se encuentra su traducción
    name: Habilidades
    array: [60, 40, 20, 10] # cuatro números para cinco habilidades: una se queda sin ninguno
    adds: true # sobre lo que cada una tiene al empezar: esquivar 10 + 20 = 30
    only: { 60: [blades, hammers], 40: [blades, hammers] }
    values: [blades, hammers, dodge, lore, stealth]
  - id: resistances
    name: Resistencias
    array: [40] # una a 40, la otra como empieza
    values: [body, mind]
```

**Se suman a lo que cada uno tiene al empezar** suma el número a lo que el valor tiene en **Empieza en**, en vez de ocupar su lugar. **Números que solo pueden recibir algunos** nombra, para un número, los valores que pueden recibirlo; un número sin ninguno va a cualquiera. Con menos números que valores, los que no reciben ninguno se quedan como empiezan. **+ Otro, en un paso propio** da un segundo juego, con su **Nombre del paso**, sus números y sus valores; un valor está solo en uno.

Los compañeros de las Marcas Grises colocan 1, 1, 0, 0 entre sus habilidades (las dos en que se entrenaron) y luego reparten 2 puntos, ninguna por encima de 2 ni por debajo del número que se le dio, y subir una a 2 cuesta los dos (`cost: [1, 2]`); después, en un segundo paso, _Lo que dejaron los años_: 2, 1 y 1 que se suman a su renombre, su pavor y su salud, el 2 nunca a la salud, pedido después de que les lean las cartas ([abajo](#el-orden-de-los-pasos)), y no a los nacidos en los pantanos.

**Se pregunta si** y **No se pregunta si** piden un paso de números o puntos solo a algunos personajes, como los de una tabla o una elección ([abajo](#tablas-que-se-tiran-al-crearlo-y-pasos-que-dependen-de-otros)): una matriz para quien eligió colocar una, mientras los demás tiran sus valores en una tabla. Dale su sitio en el [orden](#el-orden-de-los-pasos), tras los pasos que lee. Si no se pregunta, deja sus valores como los dejaron los pasos anteriores, y muestra **No se pregunta** en Nuevo personaje.

```yaml
tables:
  method: { name: Cómo se hacen los valores, table: table.method, chosenOnly: true } # filas: rolled (cada valor '={{3d6}}'), array
build:
  id: array
  array: [14, 12, 11]
  values: [str, dex, con]
  when: { chosen.method: array } # solo a quien eligió la matriz
order: [name, tables.method, build.array]
```

**Lo que cuesta cada paso** (`cost`) es para juegos donde un rango más alto cuesta más puntos: una lista de lo que cuesta llegar a cada paso, desde 1, para todos los valores, o una fila para algunos (un valor, o un grupo de valores), el resto un punto por paso. Con `1, 2, 3, 5`, subir una habilidad de 0 a 2 cuesta 3, y de 3 a 4 cuesta 5; nada pasa del último paso con precio al crearlo (4 ahí), un paso devuelto devuelve lo que costó y pueden sobrar puntos que ya no compran nada (un punto, cuando cada paso que queda cuesta dos). En **Nuevo personaje**, **+** dice lo que cuesta el paso siguiente (_Uno más (cuesta 3)_).

```yaml
kind: sheet
id: hero
groups: { skills: { name: Habilidades }, combat: { name: Combate } }
values:
  lore: { name: Saber, default: 0, max: 6, group: skills }
  song: { name: Cantar, default: 0, max: 6, group: skills }
  swords: { name: Espadas, default: 0, max: 6, group: combat }
build:
  points: 10
  values: [lore, song, swords]
  cost: { skills: [1, 2, 3, 5], combat: [2, 4, 6] } # una habilidad a 4 como mucho, combate a 3
```

Un valor que empieza en otro (`default: '{{self.values.max-health}}'`) lo sigue hasta el final: lo que un paso posterior sume al máximo también está en él, salvo que un paso haya cambiado el propio valor.

## El orden de los pasos

**Orden de los pasos** (`order`) cambia el orden en que los pide **Nuevo personaje**, cuando el libro crea los personajes en otro: primero los de la lista, en ese orden (cada uno por su clase y su id: `name`, `rolls`, `build.<id>`, `tables.<id>`, `items.choose.<id>`, `texts.<id>`), y el resto después, como siempre. Los puntos pedidos después de una tabla o una elección **parten de lo que dejaron esos pasos**: una cultura elegida primero da a las habilidades sus rangos, y los puntos de experiencia las suben desde ahí (en **Nuevo personaje**, cada valor empieza donde lo dejó la cultura). Creado donde nadie elige (un jugador nuevo de una campaña), se reparten como hace la hoja por defecto, también desde ahí.

```yaml
kind: sheet
id: hero
values:
  lore: { name: Saber, default: 0, max: 6 }
  song: { name: Cantar, default: 0, max: 6 }
tables:
  culture: { name: Cultura, table: table.culture, chosenOnly: true } # sus filas fijan las habilidades: self.values.lore: '=2'
build:
  id: experience
  name: Experiencia previa
  points: 4
  values: [lore, song]
order: [name, tables.culture, build.experience]
```

Los personajes de Core escriben _Lo que le mueve_ justo después de su nombre (`order: [name, texts.goal]`); a los compañeros de las Marcas Grises se les dice lo que les dejaron los años después de que les lean las cartas en la posada, así que se suma a lo que dijeron las cartas.

## Tablas que se tiran al crearlo, y pasos que dependen de otros

**Tablas que se tiran al crearlo** son tablas que un personaje nuevo tira como un paso propio (tras sus valores y tiradas, antes de sus elecciones, salvo que el [orden](#el-orden-de-los-pasos) diga otro), cada una una fila: **Nombre**, **Tabla** (una del pack, o de un pack del que depende) y sus propios **Se pregunta si** / **No se pregunta si**. Lo que sale se escribe en el personaje con los efectos del resultado sobre `self.*`: `self.items.shield: 1` (se da donde quepa), `self.values.might: 1` (o dados, `'{{1d3}}'`, tirados al crearlo), `self.conditions.scarred: true`. **Nuevo personaje** en Personajes muestra lo que salió, **Tirar este paso** la vuelve a tirar, y los pasos siguientes leen lo que dio. El jugador también puede **elegir una fila** en vez de tirar: el paso lista las que se cumplen en ese momento. **Solo se tira** (`rolledOnly: true`) no lista ninguna.

Una fila puede tirar otra tabla (su `table:`, lo que salió escrito en su texto como `{{result}}`). Cuando esa tabla **se elige** (`choose: true`, [Se elige, no se tira](../oracle/08-dice-and-templates.md#se-elige-no-se-tira)), la elige el jugador, en el mismo paso: Nuevo personaje lista sus filas bajo lo que salió, una al azar mientras el jugador no coja otra, y **Tirar este paso** lo vuelve a tirar todo. Así un resultado pregunta algo suyo: _+2 a un atributo físico_, repartido a gusto del jugador; lo que un vagabundo guardó del camino.

**Se pregunta si** y **No se pregunta si**, en una tabla o una elección, la preguntan solo a algunos personajes: una [condición](../technical/08-conditions.md) leída en el personaje tal como lo dejaron los pasos anteriores (`self.values.survival: { gte: 2 }`, `self.items.shield.count: { gte: 1 }`) y lo que eligieron (`chosen.calling: mystic`). Un paso que no se pregunta muestra **No se pregunta** en Nuevo personaje, y no da nada, ni lo de por defecto; se vuelve a preguntar en cuanto se cumple. Las tablas van antes que las elecciones, cada una en el orden de la hoja, así que una elección puede leer una tabla, y una elección posterior una anterior.

```yaml
kind: sheet
id: wanderer
values:
  survival: { name: Supervivencia, default: 1, max: 5 }
  silver: { name: Plata, default: '{{2d6}}', min: 0 }
tables:
  past: { name: Pasado, table: table.past } # sus filas: efectos sobre self.*
items:
  choose:
    kit:
      name: Equipo
      from: items.gear
      where: { item.tags: [climbing, light] }
      unless: { self.items.shield.count: { gte: 1 } } # no a quien su pasado dio un escudo
    knack:
      name: Una maña
      from: items.knacks
      when: { self.values.survival: { gte: 2 } } # solo a quien está en su casa en lo salvaje
    market:
      from: items.gear
      buy: { with: self.values.silver, price: item.price } # pagado con su propia plata, cada cosa a su precio
```

Los personajes de Core tiran su **Pasado** (un soldado conserva un escudo, y no elige equipo; un vagabundo elige qué le dejó el camino, cinco raciones o una cuerda); los compañeros de las Grey Marches tiran **Antes de la Compañía** tras sus habilidades (un hijo de buhonero elige qué guardó del carro), y se les pregunta _Una maña de lo salvaje_ solo cuando su Supervivencia llega a 2.

## Lo que escribe al crearlo

**Lo que escribe al crearlo** (`texts`) es lo que un personaje escribe con sus palabras, cada cosa una fila y un paso propio tras las elecciones: **Nombre**, **Descripción** (qué escribir), **Lo sugiere** (una tabla, un oráculo o un generador: **Sugerir**, en el paso, lo tira y escribe lo que salga, tantas veces como se pida, y la tabla lee al personaje tal como va, `self.*`), **Líneas** (1 si está vacío) y sus propios **Se pregunta si** / **No se pregunta si**. Lo escrito se queda en la tarjeta del personaje, donde se puede cambiar; las condiciones lo leen como `self.texts.<id>`.

```yaml
kind: sheet
id: sworn
values:
  dread: { name: Pavor, default: 0, max: 6 }
texts:
  vow: { name: Tu juramento, description: Lo que juraste y aún debes., suggest: table.vows }
  bonds: { name: Tus vínculos, description: 'Quienes te esperan, uno por línea.', lines: 3 }
  seen:
    name: Lo que viste
    when: { self.values.dread: { gte: 1 } } # solo a quien carga con pavor
```

Los personajes de Core escriben _Lo que le mueve_; los compañeros de las Marcas Grises, _Por qué se unió_ (su tabla lee su pavor y su Carisma) y, solo con mucho pavor, _Lo que vio_.

## Cómo mejora: niveles y rangos

**Cómo mejora** (`advances`) es la forma en que un personaje de la hoja sube de nivel, gana un rango o aprende algo, cada una una fila: **Nombre**, **Descripción**, **Listo cuando** (una condición sobre el personaje, `self.*`), **No mientras**, **Cambios** (lo que gasta y da primero) y, en **Pasos de…**, los mismos pasos que un personaje nuevo: puntos y números, tablas, elecciones, lo que escribe. Empiezan en el personaje tal como está, tras los cambios: un punto sube el Poderío desde lo que es ahora, y un paso puede preguntar por el nivel nuevo (`when: { self.values.level: 3 }`).

Mientras está listo, lo ofrece la tarjeta del personaje, allí donde se muestre ([Personajes](../characters/01-getting-started.md#mejorar)): nada se detiene a preguntar, y el jugador lo hace cuando quiere. Uno sin ningún paso que preguntar se hace sin más.

**La experiencia que se gasta** son los puntos de un valor (**Puntos de**, `with: self.values.xp`) en vez de un número de **Puntos**: el paso ofrece tantos como tenga el personaje, le quita los que reparte y guarda el resto para más adelante; no hace falta gastarlos. **Sube como mucho** (`rise`) deja cada valor en tantos pasos esta vez (un rango cada uno), y **Sobre su inicio** (`higher`), en tantos de ellos subidos (uno de dos, no los dos). Con **Lo que cuesta cada paso**, cada rango más caro cuanto más alto:

```yaml
kind: sheet
id: trained
values:
  skill-points: { name: Puntos de habilidad, default: 0, min: 0 }
  swords: { name: Espadas, default: 1, max: 6 }
  bows: { name: Arcos, default: 0, max: 6 }
  valour: { name: Valor, default: 1, max: 6 }
  wisdom: { name: Sabiduría, default: 1, max: 6 }
advances:
  train:
    name: Entrenamiento
    when: { self.values.skill-points: { gte: 4 } } # el rango más barato
    build:
      {
        with: self.values.skill-points,
        values: [swords, bows],
        cost: [4, 8, 12, 20],
        rise: 1,
        lower: 0,
      }
  grow:
    name: Valor o Sabiduría
    when: { self.values.skill-points: { gte: 8 } }
    build:
      {
        with: self.values.skill-points,
        values: [valour, wisdom],
        cost: [0, 8, 12, 20],
        rise: 1,
        higher: 1,
        lower: 0,
      }
```

Dos cosas que pueden hacer los pasos, aquí y al crear un personaje:

- **Una tabla que solo se elige** (**Solo se elige**, `chosenOnly: true`): no se tira nada; el jugador se queda con una de sus filas, de las que se cumplen en el personaje (su `when`), y sus efectos se escriben en él. Los pasos siguientes leen cuál: `chosen.gain: art`. Así se ofrece una clase, un origen o el beneficio de un nivel.
- **Mejorar algo que ya tiene**: una elección **De** uno de los lugares de la hoja (`self.places.arts`) lista lo que el personaje tiene allí, y **Qué hace elegirla** cambia la elegida, que se llama `entry`: `self.items[entry].power: 1`.

Una elección ofrece solo las entradas cuyo **Necesita** cumple el personaje, y su **Cuáles** también puede leerlo (`self.*`, con la entrada como `candidate`).

```yaml
kind: sheet
id: seeker
values:
  xp: { name: Experiencia, default: 0, min: 0 }
  level: { name: Nivel, default: 1, min: 1 }
  might: { name: Poderío, default: 1, max: 5 }
  wits: { name: Ingenio, default: 1, max: 5 }
  health: { name: Salud, default: 4, min: 0 }
items:
  fields: { power: { name: Poder, default: 0 } }
  places: { arts: { name: Artes, tags: [art], takes: { item.tags: art }, carried: false } }
advances:
  level-up:
    name: Subir de nivel
    when: { self.values.xp: { gte: '{{self.values.level * 5}}' } } # 5 para el segundo nivel, 10 para el tercero…
    effects: { self.values.xp: '-{{self.values.level * 5}}', self.values.level: 1 }
    build: { points: 1, values: [might, wits], lower: 0 } # un punto, sobre lo que tiene ahora
    tables:
      gain: { name: Qué gana, table: table.level-gain, chosenOnly: true } # filas: health, art, better
    choose:
      art:
        name: Un arte nueva
        from: items.arts
        where: { not: { 'self.items[candidate].count': { gte: 1 } } } # ninguna que ya tenga
        when: { chosen.gain: art }
      better:
        name: Qué arte crece
        from: self.places.arts # una que tiene…
        effects: { 'self.items[entry].power': 1 } # …con uno más de poder
        when: { chosen.gain: better }
```

Los personajes de Core tienen lo más pequeño (_Subir de nivel_: 3 de experiencia, y _Duro_ en el nivel 2); los compañeros de las Marcas Grises _crecen en lo que cuentan las Marcas_, con una ganancia que se elige entre las filas de una tabla, una maña entre las que pueden aprender y una hazaña que escribir.

## Errores habituales

- **Efectos que no cambian a nadie.** `acting.…` solo llega a quien actúa (**Actúa**: el primer miembro mientras no se elija a otro); en un grupo sin personajes, el diario dice _No actúa nadie, así que … no cambia nada_. Escribe `party.members.…` para todos.
- **Una característica del grupo que no puedes cambiar.** Una característica hecha de los personajes (**De las hojas**) los sigue y sale en gris: cambia sus valores. Los efectos sobre ella se sobrescriben en cuanto cambian los personajes; para bajar el ánimo del grupo, dale al grupo una hoja y escribe `party.values.morale`.
- **Raciones que no van a ninguna parte.** Lo que gana el grupo en objetos va a sus personajes (según el **Reparto**), o a su propia hoja si no tiene ninguno; un objeto que no está en ningún catálogo del sistema no se le puede dar a quien no tenga ya alguno: añádelo a un catálogo ([Objetos](08-items.md)).
- **Comida que nunca se acaba.** El viaje empieza con el **Empieza en** de cada valor del grupo; sin él, empieza en 0, y sin **Mín.** puede bajar de cero: dale los límites que tenga tu juego.
- **Un estado que no bloquea nada.** **Bloquea** se escribe con el nombre completo: `travel.move`, `actions.forced-march`, `modes.horse`; un `march` o un `horse` a secas no bloquea nada. La casilla sugiere lo que tiene el sistema.
- **Un límite escrito como un nombre.** `max: toughness` no es otro valor: escribe `'{{self.values.toughness}}'`, entre comillas (los problemas del sistema lo dicen).
- **Escribir en lo que se mantiene por sí solo.** Un efecto sobre un valor que **Sale de** otros, o sobre un estado con **Se cumple mientras**, no cambia nada: el diario dice _«Kael: Heridas» se mantiene por sí solo…_. Cambia aquello de lo que sale (la Salud), o lo que lee el estado (el Pavor).
- **Un menos sin espacios.** `self.values.maxHealth-self.values.health` se lee como un solo nombre (los ids pueden tener guiones) y no da nada: escribe `self.values.maxHealth - self.values.health`.
- **Un estado escrito como una acción.** Una acción `on: trip.place-enter` que pone _Sobrecargado_ cuando la carga es demasiada solo mira en la casilla siguiente: entre casillas, y tras un cambio a mano, la hoja va desfasada. Dale al estado un **Se cumple mientras**.
- **Una carga escrita como acción.** Sumar lo que se lleva en cada casilla con una acción llega tarde y se desfasa: haz de la carga un valor que **Sale de** `{ sum: items.slots }`.
- **Casillas, una barra o un dial sin Máx.** Se dibujan hasta el **Máx.** (`of` y una barra, o hasta su **Frente a**), así que los problemas de la hoja lo dicen hasta que tenga uno.
- **Una carga que se para en su capacidad.** Un **Máx.** de `'{{self.values.capacity}}'` impide que la carga muestre nunca más que ella, pero nada impide llevar más: una carga de 12 muestra 8, y un estado _mientras la carga pase de la capacidad_ nunca se cumple. Deja la carga sin máximo y muéstrala frente a la capacidad con **Frente a**; para que no quepa más, da a la hoja ese **Sitio en total** (o ese sitio a un lugar) con **Más de lo que cabe** `refuse` ([límites a lo que se lleva](08-items.md#limites-a-lo-que-se-lleva)). Con **Se muestra como** `levels`, necesita sus **Niveles**.
- **Niveles desplazados en uno.** El primer nivel es el **Mín.**: con Mín. `1`, `d4, d6, d8` hace del 1 un d4. Sin Mín., es el 0.
- **Los heridos siguen contando.** `max: survival` cuenta a todos; para dejar fuera a algunos, añade `unless: { conditions: wounded }`, y `none` para cuando no queda nadie (si no, 0).
- **Un valor que baja de cero.** Sin **Mín.**, los efectos llevan un valor por debajo de 0. Dale los límites que tenga tu juego, o ninguno cuando de verdad no tiene.
- **Personajes de otro sistema.** Un viaje toma personajes hechos con las hojas de su sistema: el **Del plantel** del grupo enseña los de la hoja de sus personajes (y, en la ficha de **El grupo**, los grupos del plantel con su hoja de grupo), y el de **Aquí** los de la hoja de sus personajes y de sus plantillas (criaturas, PNJ); un personaje de otro sistema se queda en el plantel.
