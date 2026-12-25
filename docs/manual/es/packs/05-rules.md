# Reglas

La pestaña **Reglas** edita las reglas de viaje del sistema (`kind: travel-rules`): cómo va un día, a qué velocidad se mueve el grupo y por dónde, y qué puede hacer. Esta página explica cómo avanza un viaje, luego cada parte de la pestaña, construye desde cero una caravana por el desierto paso a paso y repasa los errores habituales. La ayuda junto a cada campo lo explica, con ejemplos. El texto gris en una casilla vacía es solo el valor por defecto o una pista, no un valor. Todo, con el YAML: [Tu propio sistema de viaje](../oracle/07-connecting.md#5-tu-propio-sistema-de-viaje).

## Cómo avanza un viaje

Un viaje es un reloj y un lugar. Nada en él pasa por sí solo: el reloj solo avanza cuando el grupo hace algo (los pasos de una acción llevan tiempo, marchar lleva tiempo) o cuando lo dejas correr (**Esperar para seguir**, el reloj del mundo); y el grupo solo sale de su casilla cuando una acción lo mueve.

- **Momentos.** Al avanzar, el reloj pasa por momentos: una hora (`06:00`), el principio de una parte del día del calendario (`time.part.morning`), una casilla en la que se entra (`trip.place-enter`), el final del día (`time.day-end`), una acción que se hace. En cada uno ocurren, una tras otra, las acciones que el sistema hace **automáticamente** en él y sus [comprobaciones](06-checks.md) de ese momento. Eso es lo que da forma a un día: no hay ningún día integrado.
- **Moverse.** Solo una acción con un paso **Moverse** (`travel.move`) mueve al grupo: la **marcha**. Recorre la ruta casilla a casilla mientras se cumplen su **Solo si** / **Salvo si**, y se detiene cuando dejan de cumplirse (de noche, en cuanto se gastan las horas de marcha del día), cuando la bloquea un valor del día, cuando la velocidad del clima es `0`, cuando la para una comprobación o al final del camino.
- **Cuánto se tarda en una casilla.** Una forma de viajar hace sus **km por día** en las **Horas de marcha al día**: esa es su velocidad en terreno fácil (30 km en 8 horas: 3,75 km por hora). La casilla en la que se entra la multiplica por la **Velocidad ×** de su terreno o, si el grupo entra siguiendo un camino o un río, por la de esa línea en su lugar; luego por la **Velocidad ×** del clima de hoy y por un paso **Cambiar la velocidad** que haya dado hoy una acción. Los **km por casilla** a esa velocidad es lo que se tarda: 10 km a 3,75 km/h en un bosque a `0.5` son 5 h 20 min. Lo que falte de una casilla cuando la marcha se detiene se guarda para la siguiente.
- **Todo lo demás son números que leen y cambian las acciones y tablas del sistema**: lo que lleva el grupo (comida, agua…: valores de su [hoja](07-sheet.md), u [objetos](08-items.md)), valores del día (perdidos…), las características del grupo. La app nunca los gasta ni los pone por sí sola.

![Un día de las Reglas genéricas, de medianoche a medianoche: (1) el viaje empieza a las 06:00, al empezar la mañana; (2) la marcha entra en una casilla cada 2 h 40 min; (3) a las 14:00, marchadas sus 8 horas, se detiene; (4) la tarde es del jugador, para los demás botones; (5) a las 20:00 empieza la noche y un grupo que espera acampa hasta la mañana; (6) a medianoche acaba el día y el grupo come.](trip-day.svg)

El dibujo es el día de las Reglas genéricas, del que parte todo sistema nuevo: su marcha se cumple mientras no es de noche y se han marchado menos de 8 horas, su acampada duerme hasta la mañana y su **Comer** ocurre automáticamente en `time.day-end`. Cambia cualquiera de ellas y el día cambia con ella.

## El día

No hay un día ni una marcha integrados: el grupo se mueve con las acciones que tienen un paso `travel.move` (la **march**, abajo), de día, unas horas, con antorchas…, según el sistema.

- **Los viajes empiezan**: cuándo empieza un viaje nuevo en su primer día, una hora (`06:00`) o una parte del día del calendario (`time.part.morning`, sugerida: cuando empieza). Vacío: a medianoche.
- **Horas de marcha al día**: las horas en que una forma de viajar hace sus km al día, la escala de su velocidad. Cuánto puede marchar el grupo cada día lo dice la marcha (`trip.marched: { lt: '{{system.hoursPerDay}}' }` lee este número). El tiempo de las acciones (descansar, buscar comida) no cuenta como marcha.
- **km por casilla**: la escala a la que se juega el sistema, los km que mide una casilla (un hexágono, o un cuadrado en un [mapa de casillas cuadradas](../map/01-getting-started.md#hexagonales-o-cuadradas)). Los viajes sin mapa (Viajes, **Pruébalo**) la usan; un mapa con este sistema la toma, salvo que el mapa fije su propia escala.
- **Paso en diagonal**: en mapas de casillas cuadradas, si un viaje puede pasar a una casilla que solo toca por una esquina, y cuánto cuesta ese paso en pasos por un lado (`travel.diagonals`): vacío, nunca (cuatro vecinas); `1`, como cualquier paso (ocho vecinas, como cuenta D&D 5e); `1.5`, la cuenta de 1-2-1 en promedio (como D&D 3.5 y Pathfinder); `1.41`, la distancia real. Multiplica el tiempo y los km del paso. **Cortar esquinas** (`travel.cutCorners`) deja a un paso en diagonal pasar por una esquina donde una casilla de al lado no se puede pisar (un muro, una columna, agua profunda); sin marcar, no puede. Los hexágonos no tienen diagonales.
- **Minutos por paso dentro de una sala**: cuánto tarda un paso dentro de una [sala](../map/03-regions.md#salas) (una región que se juega como un solo lugar), de casilla en casilla, sin entrar en ningún lugar (`travel.insideStep`): vacío, como cualquier paso (los km de la casilla a la velocidad de la forma de viajar); `0`, nada, para un sistema que cuenta el tiempo y la luz por salas; `1`, un minuto por paso, sea cual sea la escala del mapa.
- **Sigue por sí solo con** y **Con**: la acción que hace el viaje cuando sigue por sí solo (el reloj del mundo avanzando con un viaje en marcha, una orden de viajar), con sus parámetros: `march`, con `until: destination`, sigue marchando hasta el destino día tras día. La hace siempre que puede, y espera (con la parada) mientras no puede. Nada: el viaje solo espera.
- **Parada desde** y **Acción de la parada**: lo que hace el grupo cuando no puede marchar mientras el tiempo avanza solo (el reloj del mundo, **Esperar para seguir**, una orden de viajar mientras no se puede hacer su forma de seguir): desde ese momento (una hora, `20:00`, o una parte, `time.part.night`) hasta que acaba el día, un grupo que no está marchando hace la acción, una vez al día; acampar, por ejemplo. Si no se cumplen sus condiciones, el diario dice por qué y el tiempo pasa sin ella. Sin acción: el grupo simplemente espera.

## Formas de viajar

Cada una con su **Nombre** y su **Descripción (su ayuda)** para los jugadores (el panel del viaje enseña la de la elegida como ayuda de **Viaje**), sus **km por día** (o, para mapas de salas o puntos, sus **Minutos por paso**: lo uno o lo otro) y: Su orden cuenta: **la primera es la de un viaje nuevo**; cada ficha enseña su puesto, y su asa (⠿) la arrastra sobre otra, con el ratón o con el dedo (o ↑ / ↓ un puesto).

- **Solo por**: por dónde puede ir, una condición sobre cada casilla en la que entra, construida en filas (mira [Condiciones en filas](#condiciones-en-filas)). P. ej. la barca de las Marcas Grises por agua o costa, **Alguna de estas**: `place.water` · **es** · `true` y `place.terrain` · **es** · `coast`, o un carro solo por camino, `trip.connections` · **es** · `road`. Donde se cumple, la deja entrar incluso un terreno cerrado (o no **Transitable**).
- **Solo si**: dónde y cuándo se puede elegir, también en filas. P. ej. la barca de las Marcas Grises solo a la orilla o en el transbordador, **Alguna de estas**: `place.water` · **es** · `true`, `place.terrain` · **es** · `coast` y `place.tags` · **es** · `ferry`.
- **Salvo si**: cuándo no.

Un viaje empieza con la primera forma de la lista; el jugador elige otra en el panel del viaje.

## Terrenos, agua y caminos

- **Terrenos**: su **Nombre** para los jugadores (para un terreno propio del sistema, `mine-gallery` → _Galería de mina_, que se ve en la paleta de Map, el panel de la casilla y el diario; los habituales ya tienen el de la aplicación), cómo cambia la velocidad cada uno (**Velocidad ×**) y si se puede entrar (**Transitable**, y **Abierto cuando** / **Cerrado cuando**: condiciones sobre la casilla a la que se entra y el momento; una forma de viajar con **Solo por** va solo por eso, como arriba). P. ej. los picos de las Marcas Grises, abiertos solo en verano y cerrados con nieve o tormenta: `time.season` · **es** · `summer` / `trip.weather` · **es uno de** · `snow, storm`. **Velocidad × de los terrenos no listados** cubre cualquier terreno del mapa que no esté en la lista.
- **Casillas de agua**: lo mismo, para las casillas que el mapa marca como agua y no tienen regla propia en Terrenos. Una forma de viajar cuyo **Solo por** se cumple en el agua puede navegarlos igualmente.
- **Conexiones**: los tipos de conexión entre lugares (caminos, senderos, ríos, y los dibujados con la herramienta **Conexiones** de Mapa: un puente, una puerta, un túnel). Al seguir uno de un lugar al siguiente, su **Velocidad ×** sustituye a la del terreno (un camino a `1.5`: un 50 % más rápido). La sustituye, no la multiplica: un río a `1` hace que las montañas a su orilla se crucen como llanuras. Los tipos no listados no hacen nada; las condiciones pueden distinguirlos igualmente (`trip.connections: road`). Cada tipo puede tener también su **Nombre**, sus **Minutos de más** (un paso por él los tarda además de lo de siempre: una puerta `10`, diez minutos más; vacío o `0`, el paso de siempre; una conexión dibujada entre lugares lejanos va a su **Velocidad ×**, `1` si está vacía, por su longitud, nunca a la del terreno) y **Transitable** con **Abierto cuando** / **Cerrado cuando**, como los terrenos, viendo la conexión misma (**Cerrado cuando** `connection.state: locked`): las rutas rodean la que no se puede cruzar o, si no hay otro camino, llegan hasta ella y se paran allí, donde una acción puede cambiarla (`connection.state: open`; [Qué ven las tablas](../technical/04-what-tables-see.md#la-conexión-del-paso-connection)). El camino a un [submapa](../map/13-sub-maps.md) también es un tipo de conexión (su mapa lo nombra: `way-in`), un paso que no mide distancia: sus **Minutos de más** son lo que se tarda en entrar. Un tipo también puede decir qué hace **cruzarlo**, donde un paso lo cruza sin seguirlo (en un mapa, un paso que entra en la casilla de un río desde fuera de él, sin un camino, un sendero ni una conexión que lo cruce allí): **Al cruzarlo** (su nombre para los jugadores), **Cruzarlo: minutos de más** y **Cruzarlo, cerrado cuando** (si vadear lleva una hora más, `60`; cerrado cuando `today.flood: true`). Las comprobaciones lo leen como `trip.crossing: river`; las rutas van por un puente o un vado cuando es más rápido ([Caminos y ríos](../map/04-roads-and-rivers.md#qué-hacen-los-caminos-y-ríos-al-viajar)).

## Lo que lleva el grupo

En las reglas no hay una lista de provisiones: lo que lleva el grupo es cosa del sistema, como cualquier otro número. La comida, el agua o las antorchas son valores de la hoja del grupo (`party.values.food`, [Hoja](07-sheet.md)), con el **Mín.**, el **Máx.** y el **Empieza en** con el que arranca un viaje nuevo, u objetos que llevan sus personajes (`party.items.ration`, [Objetos](08-items.md)), repartidos entre ellos. En los dos casos solo los gastan las acciones, comprobaciones y tablas del propio sistema, nunca la app: las reglas genéricas comen un día de comida con una acción que el sistema hace al final de cada día; las Marcas Grises comen una ración por boca, y forraje a caballo.

Un límite detiene un cambio: si pasaría de su **Mín.** o su **Máx.**, se queda en él, el diario lo dice y las reglas del sistema pueden reaccionar (las Marcas Grises: una comprobación de fin de día, fatiga +1, cuando se acabaron las raciones): los pasos siguientes de la misma acción, y las comprobaciones de ese momento, ven `trip.below: party.values.food` (o `trip.above`), por su nombre completo.

## Clima

Cuánto frena al grupo cada clima (**Velocidad ×**; `0`: ese día no se viaja), y dónde: **Solo si** / **Salvo si**, una [condición](../technical/08-conditions.md) sobre el lugar en el que está el grupo (una tormenta que no llega bajo tierra: **Salvo si** `place.tags: cellar`). En otro sitio el grupo marcha como siempre. El clima no listado no cambia la velocidad; las condiciones pueden leerlo igualmente (`trip.weather: storm`). De dónde sale el clima del día lo decide una comprobación: una tabla, o un [modelo de clima](13-weather.md).

## Valores del día

Valores que las tablas, el clima y los pasos **Dar un valor del día** de las acciones (`set:`) pueden poner para el resto del día, cada uno con un nombre y lo que **Bloquea** mientras se cumple: viajar, una de las acciones del sistema o una forma de viajar como `modes.<id>` (la caja sugiere lo que declara el sistema: `modes.horse` deja los caballos atrás mientras se cumple: un grupo a caballo se detiene, y el diario dice que elijas otra forma de viajar).

Las Marcas Grises declaran **Perdidos**, que bloquea el viaje: lo pone la tabla de perderse, y las acciones que mueven al grupo (su marcha) se quedan desactivadas hasta el día siguiente, diciendo por qué.

**Usado en** lista quién fija cada valor y quién lo lee, ese día o el siguiente como `yesterday.<id>` ([Usado en](04-overview.md#usado-en)).

## Grupos de botones

Los botones del grupo pueden ir en grupos durante un viaje, cada uno bajo su nombre, en el orden en que se listan aquí: una fila cada uno, con su **id**, **Nombre** y descripción (`road` _En camino_, `camp` _Descanso y campamento_, `here` _Aquí_). Una acción entra en uno con su **Grupo** (abajo). Las acciones sin grupo quedan como están: las que mueven primero, el resto al final; sin grupos, los botones son una sola lista. Las Marcas Grises agrupan los suyos en cuatro (las marchas, lo que pasa el tiempo, lo que se hace donde está el grupo, los de un combate); Core pone acampar y descansar bajo _Tiempo_.

## Acciones

Lo que puede hacer el grupo: solo lo que declara el sistema (acampar, descansar, **marchar** y las suyas), todas iguales, como fichas (**Añadir una acción**; × quita una). Las fichas salen plegadas, cada una diciendo en una línea quién la hace y sus primeros pasos (_Descansar_ `rest`: _Con su botón · Pasan 2 h → Cambia: Fatiga −1_; una más larga acaba en _…y 3 más_); pulsa una para desplegarla, o **Desplegar todo** / **Plegar todo**. Su orden cuenta: es el de los botones del panel del viaje, y el orden en que el sistema hace por sí solo las de un mismo momento; cada ficha enseña su puesto, y su asa (⠿) la arrastra sobre otra, con el ratón o con el dedo (o ↑ / ↓ un puesto). Desplegada, empieza con una lectura corta: una línea de quién la hace y cómo (_Con su botón · una vez al día · eligiendo Hasta dónde_), y luego su **Solo si** y su **Salvo si** en palabras, cada uno en su línea (una condición con grupos, que las filas no pueden enseñar, se dice en corto: su YAML está en su campo); sus pasos son las tarjetas de debajo, cada una diciendo lo que hace. **Buscar** encuentra las fichas cuyo nombre, id, descripción, momentos o pasos tienen todas las palabras que escribas (`acampar fatigue`). Cada una tiene:

- un **id**, y un **Nombre** y una descripción para los jugadores;
- **Solo si** / **Salvo si**: cuándo se puede pulsar su botón, construidas en filas (mira [Condiciones en filas](#condiciones-en-filas) más abajo). P. ej. Buscar comida de las Marcas Grises, no con tormenta; `time.hour: { gte: 6, lt: 20 }` para solo de día;
- **Una vez al día**;
- **Justo después de**: vacío, su botón está siempre que se cumplan sus condiciones; o las acciones a las que sigue (`actions.strike`): solo se ofrece justo después de una de ellas, como quien la hizo y con lo que eligió, hasta que el jugador hace cualquier otra cosa, junto a lo que hizo (en un combate, en el escenario, sin gastar turno). _Rematar el golpe_ de Core;
- **Grupo**: el grupo de botones en el que se muestra (`groups.camp`, uno de [Grupos de botones](#grupos-de-botones)); ninguno, con las que mueven al principio si mueve, si no al final;
- **Oculta si no se puede hacer**: si no, su botón sigue, desactivado, diciendo por qué. P. ej. el rito de las Marcas Grises, solo en un santuario con luna llena;
- **Automática en**: vacío, la hace el jugador con un botón; o los momentos en que la hace el propio sistema, escritos como en el YAML con sugerencias: una hora (`06:00`: al dar esa hora), una parte del día del calendario (`time.meal.elevenses`: al empezar), `trip.place-enter`, `time.day-end`, otra acción (`actions.camp`) o su final (`actions.camp.done`), una comprobación justo después de resolverse (`checks.WEATHER_CHECK_REQUIRED`: _Un alba de tormenta_ de las Marcas Grises), o un reloj de progreso al llenarse, lo llene lo que lo llene (`world.clocks.<id>.full`, por el id que declara el sistema o, uno hecho a mano, por su nombre en minúsculas con guiones: mira [Momentos del mundo](../oracle/07-connecting.md#5-tu-propio-sistema-de-viaje)), o un turno del mundo de la campaña (`world.turn`: _Noticias del camino_ de las Marcas Grises), los momentos de un combate (`encounter.turn`…), cuando se va uno de los presentes (`present.leave`, actuando él: _Despojar a los caídos_ de las Marcas Grises), varios, cada uno una pastilla (Comer de las Marcas Grises, `time.day-end`; su _La Sierpe despierta_, `world.clocks.the-greywood-wyrm-wakes.full`). El `time` de un paso también puede llegar hasta una parte (`time: time.meal.luncheon`). Las palabras bajo la caja lo repiten. Las acciones que la siguen y sus comprobaciones (en [Comprobaciones](06-checks.md), en esta acción) van primero;
- **El Usar de un objeto**: una acción que nombra un objeto de los catálogos del sistema en su **Usar** (`use: actions.drink`, [Objetos](08-items.md#cómo-funcionan-los-objetos)) se hace desde ese objeto en la tarjeta de un personaje, nunca con un botón propio: actúa quien lo lleva, y sus pasos leen el objeto como `params.item` (su clave: `acting.items[params.item].count: -1` lo gasta). Su **Usado en** dice qué objeto.
- **Al cumplirse esto**: un momento escrito como condición, en filas: el sistema hace la acción **una vez, al cumplirse** (sea lo que sea lo que la cambió), y otra solo después de que haya dejado de cumplirse; con **Para cada miembro**, se mira para cada personaje, que actúa en ella (el _Cae un compañero_ de las Marcas Grises, `acting.values.health` como mucho `0`; su _Los mercenarios desertan_, `party.values.morale` como mucho `0`). Lo que ya se cumple al empezar un viaje llega en su primer paso. Para un estado que se cumpla todo el rato, usa el **Se cumple mientras** de una hoja ([Momentos escritos como condiciones](../oracle/07-connecting.md#5-tu-propio-sistema-de-viaje)). **Cada vez que un valor** hace que llegue en cambio **cada vez que un valor se pierde** (baja) **o se gana** (sube), cambie como cambie, en cada cambio; su condición entonces solo dice mientras qué puede llegar (las _Lecciones duras_ de Core, `acting.values.health` perdida estando Herido; _El miedo prende_ de las Marcas Grises, `acting.values.dread` ganado);
- **Parámetros**: lo que elige el jugador junto a su botón, cada uno con sus opciones (la primera es la de por defecto): `until: { choices: [destination, place, 3] }`; sus pasos y condiciones leen la elegida como `{{params.until}}`. Cada uno es una fila: su id, su **Nombre**, sus **Opciones** como píldoras (arrastra una sobre otra para cambiar su orden; la primera es la de por defecto) y su **Por defecto** cuando no es la primera; **Como mucho** deja elegir varias cuando un paso lo pregunta (`2`, o calculado, `'{{ceil(acting.values.level / 2)}}'`), y **Al menos**, cuántas hay que elegir ([Varios a la vez](../technical/10-actions-and-steps.md#varios-a-la-vez)); **Siempre se pregunta, con Nada** la pregunta aunque solo haya una en la lista, y ofrece **Nada** para dejar la acción ahí (qué comprar); **Puede venir alguien nuevo**, para a quién entre los presentes (`from: present.…`), deja al jugador traer a alguien nuevo como respuesta, creado entonces o del plantel (`meet: true`: contra quién es un combate, [Acciones y pasos](../technical/10-actions-and-steps.md)); **Junto a cada opción** es un texto que se muestra junto a cada una al preguntarla, leído para ella como `candidate` (`{{items.gear[candidate].price}} de plata`: lo que cuesta; [Comprar y vender](../technical/10-actions-and-steps.md#comprar-y-vender), el _Comprar_ y el _Vender_ de Core); **YAML** los escribe todos de una vez (el nombre de una opción: `{ id: 3, name: Tres hexes }`). Un paso `do:` los da con `with:`, y también **Sigue por sí solo con**;
- **Cuando no se aplica nada**: lo que dice el diario cuando no se aplica ninguna de sus comprobaciones;
- **Se cuenta en un combate**: cómo cuenta un combate un turno en que se hizo, con tus palabras, leídas cuando acaban sus pasos (`{{acting.name}} golpea a {{characters[params.foe].name}}`); lo que hizo (daño, estados) se cuenta después por sí solo. Vacío: su nombre, y sobre quién se hizo (**Golpear** en las Marcas Grises y en Core);
- **Qué hace**, paso a paso, cada paso una tarjeta (las flechas suben o bajan un paso).

**Marchar** es una acción como las demás: su paso `travel.move: '{{params.until}}'` mueve al grupo por la ruta, comprobando su **Solo si** / **Salvo si** por el camino, y se detiene en cuanto dejan de cumplirse (vacíos: siempre que nada más lo impida, de día y de noche). Su botón ofrece las opciones de su parámetro (hasta el destino, una casilla…). Un sistema puede llamarla como quiera (`sail`, `ride`), tener varias o ninguna: entonces el grupo nunca se mueve por su ruta.

### Condiciones en filas

**Solo si**, **Salvo si**, el **Esperar algo** de un paso, el **Solo por** de una forma de viajar y el **Abierto cuando** / **Cerrado cuando** de un terreno se construyen en filas, una por cosa que comprobar: **qué lee** (sugerido por su nombre completo: `place.terrain`, `party.stats.fatigue`, `trip.weather`…), una **comparación** y un **valor** (sugerido entre lo que declara el sistema). Por ejemplo `trip.weather` · **no es ninguno de** · `storm, snow`, o `party.stats.fatigue` · **es menos de** · `{{party.stats.endurance}}`.

- Las comparaciones: **es**, **es uno de** y **no es ninguno de** (valores separados por comas), **no es**, **es más de**, **es al menos**, **es menos de**, **es como mucho**, **existe** y **falta** (sin valor). Son los `eq`, `in`, `not`, `gt`, `gte`, `lt`, `lte` y `exists` de [Condiciones](../technical/08-conditions.md).
- Con dos filas o más, **Todas estas** (se tiene que cumplir cada fila) o **Alguna de estas** (basta con una).
- **+ Añadir una condición** añade una fila; × la quita; sin filas, no se comprueba nada.
- **YAML** muestra la misma condición como una línea de YAML (`trip.weather: { not: [storm, snow] }`), para lo que las filas no pueden decir; **Filas** vuelve. Una condición escrita con grupos dentro de grupos (un `any` cuyas ramas comprueban dos cosas, una condición entera dada la vuelta con `not:`), como la marcha de las Marcas Grises, se muestra solo como YAML, y se conserva tal cual.

### Pasos

Cada paso es una tarjeta. Plegada, su título dice en palabras lo que hace (_Pasan 3 h_, _Hacer Marchar (until: place)_, _Cambia: Fatiga −1_: lo que cambia por su nombre, como lo dice el diario del viaje) y, a su lado, su condición (_salvo si trip.below es party.items.ration_); pulsa el título para abrirla. Arrastra una tarjeta por su asa (⠿), con el ratón o con el dedo, sobre otra para llevar el paso ahí (o ↑ / ↓ de uno en uno). Abierta, **Qué hace** elige uno de los tipos de abajo, y sus campos cambian con él: un tiempo, una forma de viajar, una acción y los valores de sus parámetros, una comprobación, filas de cambios (`party.stats.fatigue` · `1`)… Cambiar el tipo conserva las condiciones del paso. Debajo, el **Solo si** / **Salvo si** del propio paso, en filas. **YAML**, arriba en la tarjeta, muestra el paso como lo escribe el pack, para lo que el formulario no cubre (un `id`, por ejemplo). Los tipos, como los escribe el YAML:

- `time: 180`: pasan tres horas (o hasta una hora, `06:00`, o una parte del día, `time.part.morning`);
- `travel.move: destination`: moverse por la ruta mientras pasa el tiempo y se cumplen las condiciones de la acción, hasta el destino (`place`: el siguiente; `3`: tres casillas; `'{{params.until}}'`: lo que diga su parámetro); una comprobación que te necesita lo detiene por el camino, y **Seguir** sigue con él;
- `travel.speed: 0.5`: el resto del movimiento de hoy va a media velocidad;
- `effects: { party.stats.fatigue: -1 }`: cambia las características del grupo, su hoja y sus objetos (`party.values.food`, `party.items.ration`) o sus personajes;
- `set: { lost: true }`: pone un valor del día;
- `do: actions.forage`: otra acción, si se cumplen sus condiciones; `do: actions.march, with: { until: place }`: con sus parámetros; con **Por cada** un parámetro, esa acción una vez por cada uno que liste, preguntando lo suyo cada vez, y **el de cada vuelta** entre los valores que pueden darse a sus parámetros (`'{{params.clock}}'`: _Hacer balance_ de Core, [Una acción por cada uno](../technical/10-actions-and-steps.md#una-acción-por-cada-uno)); con **Lo hace**, la hace otro que no es quien actúa, actuando en ella: quien tenga un rol de viaje (`by: roles.lookout`), el que eligió un parámetro (`by: params.healer`) o un personaje (`by: characters.<id>`) ([La hace otro](../technical/10-actions-and-steps.md#la-hace-otro-by));
- `roll: checks.<comprobación>`: una comprobación, ya; o algo del Oráculo (`roll: table.ruins`, `generator.<id>`, `oracle.<id>`, `deck.<id>`), tirado ya sin comprobación alrededor: su resultado en el diario con su nombre, sus valores y cambios aplicados, una pausa si su entrada lo dice (_Explorar la ruina_ de las Marcas Grises, `roll: generator.ruin-delve`; _Explorar_ de Core, `roll: generator.prompt`). El **Tirar una comprobación o una tabla** de la tarjeta ofrece las dos cosas; **Por cada** lo tira una vez por cada uno que liste ahora un parámetro (**listado por el viaje**, o sus propias opciones que deja su **Solo los que**; `each: params.piece`, cada pieza de armadura puesta), con ese parámetro valiendo cada uno por turno (un **cambio** también tiene **Por cada**);
- `travel.advance: 1`: avanza por la ruta tantas casillas o tramos de golpe, sin que pase el tiempo: progreso por movimientos, mira _Viajes por movimientos_ en [Tu propio sistema de viaje](../oracle/07-connecting.md#5-tu-propio-sistema-de-viaje);
- `travel.mode: modes.boat`: viajar de otra forma desde ahora, si se puede elegir ahora (la ruta se vuelve a planear para ella);
- `say: Los porteadores cantan`: una línea propia del sistema en el diario (`{{party.stats.morale}}` en ella lee ese valor en ese momento);
- `pause: true`: el viaje espera ahí hasta que el jugador pulse **Continuar** (`pause: El puente está caído`: diciendo por qué), y luego sigue el resto;
- `ask: params.how`: el viaje espera a que el jugador elija una opción de un **Parámetro** de la acción (`how`), un botón por opción; los pasos siguientes leen la respuesta (**solo si** `params.how: swim`), y el botón de la acción no ofrece ese parámetro; con el **Como mucho** del parámetro (`most:`), elige varias, hasta ese número, y **Por cada** las recorre;
- `wait: { today.ferry: true }, limit: '18:00'`: pasa el tiempo hasta que se cumpla la condición, como mucho hasta el límite (minutos, una hora o una parte del día);
- `reroll: last` (**Repetir una tirada**, **Toda la tirada** o **Los dados que elija el jugador**): en una acción que repite una de las tiradas del último paso, los pasos que lo siguen su precio y los de antes lo que da a la tirada que se vuelve a jugar (la _Suerte_ y el _Empujón_ de Core, la _Fortuna_ y _Mirar otra vez_ de las Marcas Grises); nunca es un botón, y su **Solo si** lee la tirada (`roll.who`, `roll.success`): mira [Repetir una tirada](../technical/10-actions-and-steps.md#repetir-una-tirada-reroll).

Un paso también puede tener un `id` (`id: song, say: …`): sus traducciones lo encuentran por él. Todos los pasos, con ejemplos y un sistema entero que los usa: [Acciones y pasos](../technical/10-actions-and-steps.md).

Un paso puede tener su propia condición: la acampada de las Marcas Grises duerme hasta la mañana y, **salvo si** `trip.below: party.items.ration` (las raciones se acabaron al final del día), quita 1 de fatiga.

## Paso a paso: una caravana por el desierto de sal

Un sistema para cruzar un desierto en camello: los camellos van más rápido que a pie pero beben, los odres aguantan tres días, un salar del camino se inunda en primavera y un oasis rellena los odres. Parte de un sistema nuevo: empieza como copia de las Reglas genéricas (el día del dibujo de arriba, las formas **A pie** y **A caballo**, la comida que se come cada noche).

1. **Créalo**: escribe _Ruta de la Sal_ bajo la lista de sistemas y pulsa **+**.
2. **Camellos**: en **Formas de viajar**, añade `camel`, con el nombre _En camello_ y **km por día** `40`. En 8 horas de marcha son 5 km por hora en terreno fácil.
3. **El terreno**: en **Terrenos**, pon `desert` a **Velocidad ×** `0.5` (la arena es lenta: una casilla de 10 km le lleva a un camello 4 horas). Añade `salt-flat`, **Velocidad ×** `1`, **Transitable** marcado y **Cerrado cuando** `time.season: spring`: las lluvias de primavera lo inundan. Deja **Conexiones** como están: un `road` a `1.5` sustituye al `0.5` del desierto allí donde el grupo sigue uno.
4. **Agua**: en **Hoja**, la hoja del grupo (_el grupo_, una copia de la de las reglas genéricas con Moral y Comida), añade un valor `water`, con el nombre _Agua_, **Empieza en** `3`, **Mín.** `0` y **Máx.** `3`: tres días en los odres, nunca más.
5. **Sedientos**: en **Valores del día**, añade `parched`, con el nombre _Sedientos_ y **Bloquea** `modes.camel`: los camellos con sed no llevan a nadie.
6. **Beber**: en **Acciones**, **Añadir una acción** `drink`, con el nombre _Beber_ y **Automática en** `time.part.morning`. Sus pasos: **Cambiar valores** con la fila `party.values.water` · `-1`; luego un segundo paso, **Dar un valor del día** `parched: true`, con **Solo si** `trip.below` · **es** · `party.values.water` (solo si los odres ya estaban vacíos: el trago llegó al **Mín.** del agua).
7. **El oasis**: **Añadir una acción** `fill`, con el nombre _Llenar los odres_ y **Solo si** `place.terrain` · **es** · `oasis`. Sus pasos: **Pasar el tiempo** `60` y luego **Cambiar valores** `party.values.water` · `3`.
8. **Pruébalo**: en **Pruébalo**, haz un camino de diez casillas: `desert` de punta a punta, salvo `salt-flat` en la casilla 6 y `oasis` en la casilla 10, con un `road` de la casilla 2 a la casilla 3. Empieza un viaje en verano, elige **En camello** y marcha día tras día; luego empieza uno en primavera.

**Lo que verás.** La ficha del grupo empieza con 3 de agua (su **Empieza en**) y, al empezar la primera mañana, el diario dice _Beber (Agua −1)_. En camello el grupo entra en la casilla 2 a las 10:00 (4 horas de arena), en la casilla 3 a las 11:20 (el camino), y la marcha se detiene a las 14:00, gastadas sus 8 horas, a dos tercios de la casilla 4. Al día siguiente sigue desde ahí: la casilla 4 a las 07:20, el 5 a las 11:20, el salar a las 13:20. La cuarta mañana los odres están vacíos: _Agua no puede bajar de 0_, y se cumple _Sedientos_: **Marchar** se detiene en el acto (_Sedientos: «En camello» no puede seguir mientras dure; elige otra forma de viajar_), y no se puede elegir **En camello**, diciendo por qué. Elige **A pie** y sigue marchando: más despacio (5 h 20 min por casilla de arena), pero el grupo llega al oasis a las 13:20. Allí **Llenar los odres** lleva una hora y los deja en 3; si lo pulsas otra vez, el diario dice _Agua no puede subir de 3_. En primavera no hay forma de pasar el salar inundado: al poner el destino dice _No hay ruta hasta allí_, y **Marchar** no va a ninguna parte. (Las horas son las de un día de buen tiempo: la comprobación de clima que conserva la copia se tira cada mañana, y la lluvia, una tormenta o la nieve frenan la marcha.)

## Lo mismo en YAML

Lo que los pasos añaden a las Reglas genéricas, como lo muestra la pestaña **YAML** (un extracto: el resto de las reglas sigue como estaba):

```yaml
modes:
  camel: { name: En camello, kmPerDay: 40 } # paso 2
terrains:
  desert: { multiplier: 0.5 } # paso 3
  salt-flat: { multiplier: 1, passable: { unless: { time.season: spring } } }
values:
  parched: { name: Sedientos, blocks: [modes.camel] } # paso 5
actions:
  drink: # paso 6
    name: Beber
    on: time.part.morning
    do:
      - { effects: { party.values.water: -1 } }
      - { when: { trip.below: party.values.water }, set: { parched: true } }
  fill: # paso 7
    name: Llenar los odres
    when: { place.terrain: oasis }
    do:
      - { time: 60 }
      - { effects: { party.values.water: 3 } }
# … el día, los terrenos, los caminos, marchar, acampar, descansar, comer y explorar de las Reglas genéricas
```

Y la hoja del grupo, como venía en la copia, con el agua del paso 4:

```yaml
kind: sheet
id: party
values:
  morale: { name: Moral, default: 3, min: 0, max: 5, display: boxes }
  food: { name: Comida, default: 6, min: 0 }
  water: { name: Agua, default: 3, min: 0, max: 3 } # paso 4
```

Las Marcas Grises juegan con todo esto y más (una barca solo por el agua, un carro solo por caminos, picos abiertos solo en verano, nieve profunda que deja atrás a los caballos, una marcha nocturna): su [página](../bundled/02-grey-marches.md) dice dónde.

## Errores habituales

- **El grupo nunca se mueve.** Ninguna acción tiene un paso **Moverse**, o el **Solo si** de la marcha nunca se cumple (una condición de hora a la que el día del calendario nunca llega, un valor que lee y nada pone). Su botón dice qué parte no se cumple.
- **Más horas de marcha no dan un día más largo.** **Horas de marcha al día** es el tiempo que llevan los **km por día** de una forma de viajar: súbelas de 8 a 10 y el grupo anda más despacio, los mismos 30 km en 10 horas. Para avanzar más, sube los **km por día** de la forma de viajar; para recorrer algún día más de lo normal, una acción con sus propias condiciones (la **Marcha forzada** de las Marcas Grises).
- **Un terreno que no frena a nadie.** El id del terreno del mapa no está en la lista (`dunes` en el mapa, `desert` en las reglas): le toca la **Velocidad × de los terrenos no listados**, o `1`.
- **Un camino que hace fáciles las montañas.** Siguiendo un camino o un río, la **Velocidad ×** de la línea sustituye a la del terreno en vez de multiplicarla. Un río a `1` que cruza montañas a `0.33` se recorre a `1`.
- **Un terreno cerrado por el que una forma de viajar pasa igualmente.** Una forma de viajar con **Solo por** va allí donde se cumple esa condición, incluso por terrenos cerrados o no **Transitables**: la barca que navega un lago que nadie puede cruzar a pie. Añade el cierre también a su **Solo por**.
- **Ninguna ruta.** Con un terreno cerrado (el salar en primavera) y sin forma de rodearlo, no hay ruta: **Marchar** no va a ninguna parte y al poner el destino dice _No hay ruta hasta allí_. En un mapa, las rutas rodean lo cerrado cuando pueden.
- **Agua que nunca baja.** La app nunca gasta lo que lleva el grupo: lo tiene que hacer una acción o una comprobación (paso 6). Y un viaje empieza con el **Empieza en** de cada valor: ponlo en la pestaña Hoja, o cámbialo en la ficha del grupo durante el viaje.
- **`trip.below: water` nunca se cumple.** Lo que llegó a un límite se nombra entero: `trip.below: party.values.water` (un objeto: `party.items.ration`; una característica: `party.stats.fatigue`).
- **Un valor del día que no hace nada.** Solo hace algo mientras se cumple: lo que **Bloquea**, o una condición que lo lee. Si se pone al acabar el día (`time.day-end`), acaba en el acto: léelo al día siguiente como `yesterday.parched`, o ponlo por la mañana, como el paso 6.
- **El grupo atascado con los camellos.** Un valor que bloquea la forma de viajar que lleva el grupo lo detiene hasta que el jugador elige otra; bloquear `travel.move` en su lugar detiene todas las formas el resto del día.
- **Un trago que nunca llegó.** Una acción **automática** en un momento ocurre cuando el reloj pasa por él: un viaje que empezó después de `time.part.morning` bebe a la mañana siguiente. Y su **Solo si** decide si ocurre siquiera.
