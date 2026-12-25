# Acciones y pasos

Todo lo que hace el grupo en un viaje es una **acción** de su sistema: marchar, acampar, descansar, buscar comida, cruzar un río. El motor no tiene ninguna propia. Cada acción dice **cuándo** se puede hacer (`when` / `unless`, `oncePerDay`), **quién** la hace (el jugador con un botón, el propio sistema en un momento: `on:`, o el **Usar** de un objeto, `use: actions.<id>` en una entrada de un catálogo: entonces no es un botón, actúa quien lleva el objeto y sus pasos leen el objeto como `params.item`, su clave, y `acting.items[params.item].count: -1` lo gasta; mira [Objetos](../packs/08-items.md#cómo-funcionan-los-objetos)) y **qué hace**: una lista de **pasos** (`do:`), en orden. Esta página reúne todos los pasos, con un ejemplo de cada uno y, al final, un sistema entero que los usa todos. El resto de una acción (sus parámetros, sus comprobaciones, el alto, cómo sigue el viaje por sí solo) está en [Tu propio sistema de viaje](../oracle/07-connecting.md#5-tu-propio-sistema-de-viaje); el YAML de todo el tipo, en [Tipos de definición](07-kinds.md#reglas-de-viaje).

En la aplicación Packs cada acción es una tarjeta en **Reglas → Acciones**, y cada paso una tarjeta propia en **Qué hace**: una elección de lo que hace (_Pasar el tiempo_, _Moverse_, _Hacer otra acción_…) y los campos de ese tipo, su propio **Solo si** / **Salvo si** en filas, y **YAML** para escribirlo como aquí (`time: 180`). Mira [Reglas](../packs/05-rules.md#acciones).

El mundo tiene reacciones propias, escritas igual pero sin grupo: sus pasos son `say`, `roll`, `effects` (relojes y facciones), `do` (otra reacción, `world.reactions.<id>`, o un turno del mundo, `world.turn`), `pause` y `ask` (el mundo espera al jugador, y nada lo mueve hasta que responde). Mira [Las reglas del mundo](07-kinds.md#las-reglas-del-mundo). Qué momentos oyen un viaje y el mundo, y en qué orden: [Qué reacciona a qué](11-what-reacts-to-what.md).

## Todos los pasos de un vistazo

| Paso                                             | Qué hace                                                                                                  | Pasa el tiempo    | Detiene el viaje para el jugador           |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------- | ----------------- | ------------------------------------------ |
| `time: 180`                                      | pasan tres horas (o hasta una hora del reloj, o una parte del día)                                        | sí                | no                                         |
| `travel.move: destination`                       | avanza por la ruta mientras se cumplen las condiciones de la acción                                       | sí                | una comprobación puede pararlo en camino   |
| `travel.speed: 0.5`                              | lo que queda de movimiento hoy, a media velocidad                                                         | no                | no                                         |
| `travel.advance: 1`                              | una casilla por la ruta de golpe                                                                          | no                | una comprobación puede pararlo             |
| `travel.mode: modes.boat`                        | viajar de otra forma desde ahora                                                                          | no                | no                                         |
| `effects: { party.stats.fatigue: 1 }`            | cambia el grupo, sus personajes, el mundo                                                                 | no                | no                                         |
| `set: { lost: true }`                            | da un valor del día                                                                                       | no                | no                                         |
| `do: actions.forage`                             | hace otra acción (con `with:`, sus parámetros)                                                            | como esa acción   | como esa acción                            |
| `do: world.turn`                                 | trae un turno del mundo de la campaña, que juega la aplicación                                            | no                | no                                         |
| `roll: checks.ENCOUNTER_CHECK_REQUIRED`          | tira una comprobación ya (o `roll: table.ruins`: una tabla del Oráculo)                                   | no                | lo que diga la comprobación (o la entrada) |
| `{ roll: table.wear, each: params.piece }`       | lo tira (o hace `effects:`) una vez por cada uno que liste un parámetro, o de los que se eligieron varios | no                | lo que diga cada entrada                   |
| `{ do: actions.watch, by: roles.lookout }`       | hace esa acción con otro actuando en ella: quien tiene un rol, el que eligió un parámetro                 | lo que esa acción | lo que esa acción                          |
| `{ do: actions.mend, each: params.piece }`       | hace esa acción una vez por cada uno, leyendo su `with:` como ese                                         | como esa acción   | como esa acción, cada vez                  |
| `say: Los porteadores cantan`                    | escribe una línea propia del sistema en el diario                                                         | no                | no                                         |
| `pause: El transbordador está en la otra orilla` | el viaje espera, diciéndolo, hasta **Continuar**                                                          | no                | **sí**                                     |
| `ask: params.how`                                | el viaje espera a que el jugador elija el valor de un parámetro                                           | no                | **sí**                                     |
| `wait: { today.ferry: true }`                    | pasa el tiempo hasta que se cumpla una condición, como mucho hasta su `limit`                             | sí                | no                                         |
| `reroll: last`                                   | repite una de las tiradas del último paso (tras lo que da, antes de lo que cuesta)                        | como el paso      | como el paso                               |

Cada paso puede tener su propio `when` / `unless` (solo ocurre cuando se cumplen) y un `id` (para traducir lo que dice). Nada más va en un paso: cada uno hace exactamente una de las cosas de arriba, y si no, el pack muestra un problema en esa línea.

## El tiempo: `time`

`time: 180` deja pasar 180 minutos. `time: '14:00'` deja pasar el tiempo hasta que esa hora vuelva a dar; `time: time.part.morning` (una parte del día del calendario, `<división>.<parte>`), hasta que vuelva a empezar. Todo lo que hay por el camino ocurre a su hora: las comprobaciones y acciones de cada momento (`at: '12:00'`, `on: time.part.night`), y cada día que acaba por el camino acaba con sus acciones y comprobaciones de `time.day-end`. Lo que sale por el camino detiene el paso ahí, igual que detiene una marcha: un encuentro nocturno a las 23:00 se juega a las 23:00 y, una vez resuelto (y pulsado **Continuar**, si pausa), pasa el resto de la noche; los momentos siguientes ven lo que hizo. Acampar suele ser solo `time: time.part.morning`.

## Moverse

- `travel.move: destination` mueve al grupo por su ruta, minuto a minuto, mientras se sigan cumpliendo el `when` / `unless` de la propia acción: una marcha de día se para al caer la noche. Llega tan lejos como dice: `destination`, `place` (el siguiente), un número de casillas (`3`) o una variable (`'{{params.until}}'`: lo que diga su parámetro). Una comprobación que necesita al jugador lo detiene por el camino; **Seguir** sigue con él, y luego con los pasos de después.
- `travel.speed: 0.5` hace que lo que queda de movimiento hoy vaya a la mitad (`1.5`: más rápido; `0`: no más movimiento hoy). Multiplica la velocidad del clima y cualquier `travel.speed` anterior del día (un clima a `0.5` y este: a un cuarto).
- `travel.advance: 2` mueve al grupo dos casillas (o tramos de un camino) por su ruta de golpe, sin que pase el tiempo: progreso por movimientos en vez de marchando. También una variable: `'{{party.stats.rank}}'`. Mira _Viajes por movimientos_ en [Tu propio sistema de viaje](../oracle/07-connecting.md#5-tu-propio-sistema-de-viaje).
- `travel.mode: modes.boat` cambia la forma de viajar (uno de los `modes` del sistema, o una variable: `'{{params.by}}'`), si se puede elegir ahora: se cumplen su `when` / `unless` y ningún valor del día la bloquea. Si no, no cambia nada. Con un destino, la ruta se vuelve a planear para la nueva forma (la más rápida), y el diario lo dice («Ahora viajáis así: En barca»).

## Cambiar cosas: `effects` y `set`

- `effects: { party.stats.fatigue: 1, party.values.food: -1 }` cambia el grupo como los efectos de una tabla: un número suma o resta, `'=0'` fija, `'-{{party.stats.mouths}}'` quita tantos como otro valor, `'+{{1d3}}'` una tirada; la clave y su valor pueden nombrar lo que eligieron los parámetros de la acción, entre corchetes (`'acting.items[params.item][params.skill]': '{{acting.items[params.item].choose}}'`: el objeto elegido da a la Habilidad elegida lo que guarda). Un cambio más allá del `min` / `max` de un valor se queda ahí, y los pasos siguientes lo ven en `trip.below` / `trip.above`, por su nombre completo (`trip.below: party.values.food`). Lo que cambia un paso lo ve el siguiente: las características del grupo, los valores de su hoja y sus objetos (`party.items.ration.count`), y los valores, los campos de sus cosas y los estados de quien actúa (`acting.conditions.wounded: true`, y luego un paso `when: { acting.conditions: wounded }`: una segunda herida leída como tal), y las cosas que lleva cualquiera en cuanto un paso da, quita, entrega o etiqueta una (`acting.items.sword: 1`, y luego un parámetro `from: acting.carried.keys` la ofrece; `'acting.items[params.thing].tags': '+hallowed'`, y luego `when: { 'acting.items[params.thing].tags': hallowed }`; **Bebérsela** de Core dice si era la última poción, **Ponerlo en el altar** de las Marcas Grises cómo ha quedado la cosa). Los estados que se dan por sí solos (`when:` en la hoja) se calculan de nuevo cuando se aplican los cambios de la acción, tras un paso que cambia cosas, o tras una tirada o una pregunta por el camino, no entre otros dos pasos seguidos. También personajes (`party.members.values.health: 1`, `acting.conditions.wounded: false`), facciones y relojes: mira [Qué ven las tablas](04-what-tables-see.md).
- `set: { lost: true }` da un valor del día que declara el sistema (`values:`): dura hasta que acaba el día, y bloquea lo que enumera mientras se cumple.

## Otras acciones y comprobaciones: `do` y `roll`

- `do: actions.forage` hace otra acción, si se cumplen sus condiciones (si no, no pasa nada); ven la acción que la hace como `trip.doing`, así que una pensada solo para que la hagan otras (una tirada que hacen todos los movimientos) dice `when: { trip.doing: { exists: true } }` con `hideWhenUnavailable`, y no es un botón. `{ do: actions.march, with: { until: place } }` le da los valores de sus parámetros. Así marcha una marcha forzada, con una acción que hace otra: `[{ travel.speed: 1.5 }, { do: actions.march }]`.
- `do: world.turn` trae ahora un turno del mundo de la campaña: el turno de cada facción, y luego las reacciones del mundo a él, como un turno que toca con el tiempo. No lo juega el viaje (sus reglas no conocen el mundo): lo juega la aplicación en la que se juega, y el diario dice lo que hicieron las facciones; sin una campaña cuyo sistema declare facciones, no pasa nada. No lleva `with:`, y es lo único del mundo que puede hacer un paso. Mira [Turnos del mundo](../oracle/07-connecting.md#5-tu-propio-sistema-de-viaje).
- `roll: checks.ENCOUNTER_CHECK_REQUIRED` tira una comprobación ya: todas las comprobaciones con ese evento cuyas condiciones se cumplan, sea cual sea su `at`. El resto de la acción espera a que se resuelva (y a **Continuar**, si pausa), como con las comprobaciones de su propio momento: los pasos siguientes ven lo que dio (`{ when: { today.loot: true }, … }`).
- `roll: table.ruins` tira en su lugar algo del Oráculo (una tabla, `oracle.<id>`, `generator.<id>`, `deck.<id>`; la de otro pack como `core/table.twists`), sin comprobación ni binding alrededor: el resto de la acción la espera como a una comprobación, su resultado va al diario con el nombre de la tabla, sus valores `set` y sus `effects` llegan al viaje, y una entrada con `pause: true` lo detiene hasta **Continuar**. Lo que tira ve los parámetros de la acción (`params.<id>`, también una respuesta recién preguntada), así que una tabla puede probar la habilidad que se haya elegido (`acting.values[params.skill]`, mira [Condiciones](08-conditions.md#variables-y-tiradas); _Explorar el camino_ de las Marcas Grises), y la acción en curso como `trip.doing`, así que una tabla puede servir a varias acciones, una fila para cada una (`when: { trip.doing: dardo-ardiente }`). Con `each: params.<id>`, un parámetro listado por el viaje (`from:`), se tira una vez por cada uno que liste ese parámetro ahora, con el parámetro valiendo cada uno por turno: una tirada por cada pieza de armadura que se lleva puesta (`piece: { from: acting.places.body.keys }`, las claves de lo que hay justo en ese lugar), y sus efectos nombran esa pieza como `acting.items[params.piece].wear: -1`; si no lista ninguno, no se tira nada (_Revisar la malla_ de las Marcas Grises). Un paso `effects:` también admite `each:`, y hace sus cambios una vez por cada uno (`{ effects: { 'characters[params.foe].values.health': -1 }, each: params.foe }`). Con un parámetro del que el jugador eligió varios (`most:`, [abajo](#varios-a-la-vez)), recorre los elegidos. Un parámetro con sus propias `choices` funciona igual, y su `where:` deja solo aquellas para las que se cumple, cada una como `candidate`: `skill: { choices: [bladed, dodge, stealth], where: { acting.conditions: '{{candidate}}' } }` con `each: params.skill` tira una vez por cada habilidad marcada (un estado que se llama como la habilidad). Un nombre que no es algo que tirar es un problema al cargar el pack. _Explorar la ruina_ de las Marcas Grises: `[{ time: 180 }, { roll: generator.ruin-delve }]`; su _Pescar_ tira su comprobación tras dos horas y lo dice cuando no picó nada: `[{ time: 120 }, { roll: checks.FISHING_CHECK_REQUIRED }, { when: { today.skunked: true }, say: … }]`.

## Hablar con el jugador: `say`, `pause` y `ask`

- `say: Los porteadores cantan mientras caminan.` escribe esa línea en el diario, como palabras del propio sistema. Los valores que lleve se leen en ese momento: `say: 'Al otro lado, con {{party.values.food}} de comida.'` escribe «Al otro lado, con 4 de comida.». Sirve para dar color, o para decir por qué pasó algo (`{ when: { trip.below: party.values.food }, say: No queda nada que comer. }`).
- `pause: true` detiene el viaje ahí. El panel del viaje muestra la acción esperando, con **Continuar**; hasta que se pulsa, nada hace avanzar el viaje (marchar, esperar y las demás acciones salen en gris, diciendo por qué), aunque el destino, la forma de viajar, los personajes y la hoja del grupo se pueden seguir cambiando a mano. **Continuar** sigue enseguida con el resto de pasos de la acción, y luego con lo que la pausa detuvo (una marcha durante la que una acción se hizo por el camino, mira más abajo). Con un texto en vez de `true` (`pause: El transbordador está en la otra orilla.`), la caja de espera y el diario lo dicen.
- `ask: params.how` detiene el viaje igual, pero para preguntar: la caja de espera muestra el parámetro `how` de la acción (su `name` como pregunta, su `description` como ayuda) y un botón por cada una de sus `choices` (sus nombres, sus descripciones al pasar el ratón). Elegir una es seguir: los pasos de después leen la respuesta como `params.how`, así que pueden ramificarse con sus propias condiciones (`when: { params.how: swim }`). Con un `where:`, solo se ofrecen las opciones para las que se cumple, cada una leída como `candidate` (`skill: { choices: [survival, stealth], where: { 'acting.values[candidate]': { lt: 3 } } }`, las habilidades que aún no están en 3; las opciones que son números se comparan como números: cuántas gastar, `spend: { choices: [1, 2, 3], where: { party.values.torches: { gte: '{{candidate}}' } } }`, las que tengáis); si solo queda una, es esa, y no se pregunta nada; si no queda ninguna, tampoco, y los pasos de después la encuentran sin valor. _Un compañero sube_, de las Marcas Grises, solo ofrece las habilidades que no están en su tope. El parámetro tiene que ser de la propia acción; su botón no lo ofrece (se pregunta mientras la acción avanza), y lo que se le diera (un `with:`, su `default`) es lo elegido si el jugador no da nada; una de sus opciones dada con la propia acción (`with:`, una elección hecha antes de tomarla) no se pregunta. Las opciones de un parámetro también pueden **darlas el viaje** al preguntarlo, en vez de escribirlas: `foe: { from: present.ids }` ofrece un botón por cada uno de los que están aquí ahora (por su nombre), `from: party.members` por cada personaje del grupo, `from: place.connections.door.ids` por cada puerta que sale del lugar (por su nombre, o su tipo y el lado por el que sale: _Puerta (norte)_), `from: place.connections.door.near` solo las que están al alcance, tocando la casilla donde está el grupo (en una sala, la puerta junto a la que está). Si el viaje lista **una sola**, es esa: no se pregunta nada (una puerta al alcance, un personaje), salvo que el parámetro diga `optional: true` (siempre se pregunta, con **Nada** además; y su `detail:` muestra un texto junto a cada opción: [Comprar y vender](#comprar-y-vender)). Si no lista **ninguna**, una acción que la pregunta antes de que sus pasos cambien nada no se ofrece (_No hay nada aquí con lo que hacerlo_; con `hideWhenUnavailable`, oculta): las acciones de las puertas de una sala aparecen junto a la puerta. Preguntada más tarde, o por un paso con su propio `when` / `unless` (un enemigo que solo se pregunta para un hechizo que lo necesita: puede que nunca se pregunte), no se pregunta nada y los pasos de después encuentran el parámetro sin valor. Lo que tiene quien actúa se lista por sus claves, cada pieza por separado: `from: acting.places.hands.keys`, lo que está justo en un lugar (las armas en la mano); `from: acting.carried.keys`, todo lo que tiene esté donde esté (y lo de otro, `from: 'characters[params.trader].carried.keys'`), y `where:` deja los que importan (`'acting.items[candidate].magic': 1`, un objeto mágico aún sin sintonizar). `from: items.knacks` lista en cambio **las entradas de un catálogo** (cada una leída como `item.*`: su id, sus etiquetas y sus números), dejando fuera aquellas cuyo propio `needs` no se cumple para quien actúa, leído con lo que cambiaron los pasos anteriores (un nivel ganado justo antes de elegir lo que trae); estas se preguntan siempre, aunque solo quede una. `where:` deja solo los listados para los que se cumple, cada uno leído como `candidate` (y una entrada, como `item`): `who: { from: party.members, where: { 'characters[candidate].values.health': { gte: 1 } } }` solo ofrece a los que siguen en pie, `knack: { from: items.knacks, where: { item.tags: knack } }` solo las mañas del catálogo. Un parámetro así solo lo elige `ask:`, no tiene valor por defecto, y al elegido se le lee entre corchetes: `characters[params.foe].values.health: '-{{1d6}}'` ([Condiciones](08-conditions.md#variables-y-tiradas); _Golpear a uno_ de las Marcas Grises). **Alguien nuevo como respuesta**: un parámetro de a quién, entre los presentes (`from: present.…`, eligiendo uno), puede decir `meet: true`: al preguntarlo, el jugador puede traer además a alguien nuevo (**＋ Alguien nuevo**: creado entonces con una de las plantillas del sistema, con nombre y cambios antes de llegar, o un personaje del plantel), que llega entre los presentes y es el elegido. Ese paso se pregunta aunque no haya nadie en la lista, o solo uno (nunca se elige por el jugador), y la acción está abierta sin nadie aquí: `foe: { name: ¿Contra quién?, from: present.fighters.ids, meet: true }` (_Buscar pelea_ de Core, _Desafiar_ de las Marcas Grises, _Entrar a la Refriega_ de Ironsworn).

```yaml
params:
  how:
    name: ¿Cómo cruzáis?
    description: La corriente es fuerte tras las lluvias.
    choices:
      - { id: swim, name: A nado, description: Rápido, pero acabáis empapados. }
      - { id: ferry, name: Esperar al transbordador }
do:
  - { ask: params.how }
  - { when: { params.how: swim }, effects: { party.stats.fatigue: 1 } }
  - { when: { params.how: ferry }, wait: { today.ferry: true }, limit: '18:00' }
… # un fragmento de una acción
```

**Una pausa por el camino.** Cuando una acción que el sistema hace por sí solo pausa, pregunta o espera una tirada (una con `on: trip.place-enter`, por ejemplo un peaje en un puente, u `on: '23:00'` en mitad de una acampada), detiene también lo que estaba en marcha: la marcha que entró en la casilla queda a medias, la noche de la acampada espera. Las comprobaciones de su momento llegan cuando acaba, así que ven lo que cambió. **Continuar** (o la elección) sigue con los pasos del peaje, y luego con la marcha, hasta donde iba. Cuando dos pasos fueran a esperar a la vez (dos acciones en el mismo momento), espera el primero, y el segundo pregunta después.

## Varios a la vez

Un parámetro con `most:` deja que su `ask:` elija **varios**, hasta ese número: escrito, o calculado al preguntarlo (`'{{ceil(acting.values.level / 2)}}'`, la mitad del nivel de quien actúa, hacia arriba; una fracción se redondea hacia abajo). El jugador pulsa cada uno, para elegirlo o soltarlo, y luego **Continuar**. `least:` dice cuántos hay que elegir (`1` si falta; `0`, vale ninguno; lo mismo que `most:`, exactamente esos).

```yaml
actions:
  volley:
    name: Lanzar una andanada
    params:
      foe: { name: ¿A quiénes?, from: present.fighters.ids, most: 3 }
    do:
      - { ask: params.foe }
      - { roll: table.arrow, each: params.foe }
      # …
```

El parámetro es entonces **la lista** de los elegidos: un paso con `each: params.foe` se hace una vez por cada uno, leyendo ese como `params.foe`; una condición lee la lista (`when: { params.skill: bow }`, el arco está entre ellas). No se pregunta cuando no hay nada que decidir: nadie entre quien elegir (la lista queda vacía), o no más de los que hay que elegir de todos modos (son todos). El que venga dado con la acción (la tarjeta de un enemigo pulsada) sale ya elegido; una lista dada con `with:` no se pregunta, si son tantos como admite. Lo hacen _Golpe amplio_, de Core (dos enemigos, un cambio por cada uno), y _Golpear a diestro y siniestro_, de las Marcas Grises (tantos como el rango del compañero y uno más, una tirada por cada uno).

## Una acción por cada uno

Un paso `do:` con `each:` hace otra acción una vez por cada uno que liste un parámetro (o de los que se eligieron), uno tras otro: lo que pregunte esa acción se pregunta otra vez cada vez, así que una misma pregunta puede ir a cada una de varias cosas por turno. `with:` le da el de cada vuelta (`'{{params.clock}}'`). Si se para por el camino (la acción espera una respuesta), los demás vienen en cuanto se responde.

```yaml
actions:
  take-stock:
    name: Hacer balance
    params:
      clock: { name: Qué reloj, from: world.clocks.ids }
    do:
      - { do: actions.clock-moves, each: params.clock, with: { clock: '{{params.clock}}' } }
  clock-moves:
    name: ¿Avanza un reloj?
    # Solo la hace otra acción, nunca es un botón propio.
    when: { trip.doing: { exists: true } }
    hideWhenUnavailable: true
    params:
      clock: { name: Qué reloj, from: world.clocks.ids }
      moves: { name: ¿Avanza?, choices: ['yes', 'no'] }
    do:
      - { say: '{{world.clocks.names[params.clock]}} va por {{world.clocks[params.clock]}}.' }
      - { ask: params.moves }
      - { when: { params.moves: 'yes' }, effects: { 'world.clocks[params.clock]': 1 } }
```

`world.clocks.ids` lista todos los relojes de progreso del mundo de la campaña, los que declara el sistema y los creados a mano en el panel Mundo; `world.clocks.names[…]` y `world.clocks.segments[…]` leen el nombre y el tamaño de uno ([Lo que ven las tablas](04-what-tables-see.md#el-mundo-world-y-las-facciones)). Un efecto sobre `world.clocks[params.clock]` llena (o vacía) ese, en la campaña. _Hacer balance_, de Core, es este ejemplo; _Oír las noticias_, de las Marcas Grises, pregunta por cada amenaza que ha empezado a agitarse si la Compañía paga por correr la voz.

## La hace otro: `by:`

Un paso `do:` con `by:` hace que la acción la haga otro que no es quien actúa ahora: se juega con **él** actuando, así que todo lo que en ella dice `acting` es él: sus condiciones (`when: { acting.values.survival: { gte: 2 } }`), sus efectos (`acting.conditions.bleary: 240` le cae a él), lo que leen sus tiradas y los modos de tirada que llegan por sí solos, y de quién es la tirada (la mesa de dados y el diario lo nombran). Al terminar, quien actuaba sigue con los pasos de después. `by:` nombra a uno del grupo (o de los que están aquí):

- `roles.lookout`: quien tenga ese rol de viaje ([Comprobaciones → Roles de viaje](../packs/06-checks.md#roles-de-viaje)), la guardia nocturna que hace el vigía, sea quien sea el que el jugador tiene actuando;
- `params.healer`: el que eligió un parámetro de esta acción (listado `from: party.members`, con un `where:` que deja a los que pueden), preguntado justo antes;
- `characters.kael`: un personaje por su id;
- una variable que da un id: `'{{roles.guide.id}}'`, `'{{today.target}}'`.

Si **no hay nadie** (un rol que no tiene nadie, un parámetro sin elegir), la acción no se hace, y el diario lo dice (_Hacer la guardia: no hay nadie que lo haga (Vigía)_). La línea de la acción en el diario empieza por su nombre (_Mara: Hacer la guardia_).

```yaml
actions:
  tend:
    name: Curar a los heridos
    params:
      healer:
        name: ¿Quién los cura?
        from: party.members
        where: { 'characters[candidate].values.survival': { gte: 2 } }
    do:
      - { ask: params.healer }
      - { time: 60 }
      - { do: actions.bind-wounds, by: params.healer }
  bind-wounds:
    name: Vendar las heridas
    # Solo la hace otra acción, nunca un botón propio.
    when: { trip.doing: { exists: true } }
    hideWhenUnavailable: true
    do:
      - { say: '{{acting.name}} venda las heridas.' }
      - { effects: { party.members.conditions.wounded: false } }
… # un fragmento de las acciones de las reglas de viaje
```

Si solo uno puede, no se pregunta; si nadie, la acción no se ofrece. _Un respiro_ de Core es lo más pequeño (un compañero que eliges recupera el aliento); _Curar a los heridos_ de las Marcas Grises es este ejemplo, y su _Acampar_ hace que el vigía haga la guardia (`{ do: actions.keep-watch, by: roles.lookout }`), tirando contra el Sigilo del vigía.

## Comprar y vender

Nada en las herramientas sabe de dinero ni de precios: un sistema dice lo que cuesta un objeto (un campo de los objetos de su hoja, `price`, cada entrada de su catálogo con el suyo) y con qué se paga (un valor, `party.values.coins`, o un objeto, `party.items.coin`), y comerciar es una acción como cualquier otra. Cuatro piezas hacen que se lea bien:

- **Una entrada de un catálogo, por su id**: `items.<catálogo>.<entrada>.<campo>` lee los números y etiquetas de una entrada allí donde se lee un valor (`'{{items.gear.rope.price}}'`), y entre corchetes la que eligió un parámetro: `items.gear[params.ware].price`. Una tienda que vende del propio catálogo lo lista (`from: items.gear`) y paga eso.
- **Lo que lleva otro**: un parámetro lista las cosas de otro como lista las tuyas, `from: 'characters[params.trader].carried.keys'` (cada una leída como `characters[params.trader].items[candidate]`). El mercader es una copia de una plantilla que no lucha, y su género, sus `items:`. Lo que lleva todo el grupo, lo tenga quien lo tenga, es `from: party.carried.keys` (cada cosa leída como `party.items[candidate]`).
- **Pasado de mano**: `'characters[params.trader].items[params.ware].to': acting` pasa esa cosa (una de un montón) a quien actúa, con sus campos, lo que lleve dentro y si está sin identificar; `'acting.items[params.ware].to': '{{params.trader}}'`, al revés. Va donde quepa en el otro, como cualquier cosa que se da. A alguien que no está aquí, no se mueve nada. `party.items.rope.to: …` lo da quien lleve una.
- **Lo que cuesta cada opción**, a su lado al preguntarla: el `detail:` del parámetro, un texto leído para cada una como `candidate` (`'{{items.gear[candidate].price}} de plata'`), que se traduce como su nombre. Y `optional: true`: siempre se pregunta, aunque solo haya uno en la lista (si no, uno solo se toma sin preguntar), con **Nada** además, que deja la acción ahí, sin hacer los pasos que siguen (el diario dice _¿Qué compras? → nada_).

```yaml
params:
  trader: { name: ¿A quién?, from: present.ids, where: { 'characters[candidate].template': trader } }
  ware:
    name: ¿Qué compras?
    optional: true
    from: 'characters[params.trader].carried.keys'
    where: { 'characters[params.trader].items[candidate].price': { gte: 1, lte: '{{party.values.coins}}' } }
    detail: 'precio {{characters[params.trader].items[candidate].price}}'
do:
  - { ask: params.trader }
  - { ask: params.ware }
  - { effects: { party.values.coins: '-{{characters[params.trader].items[params.ware].price}}' } }
  - { effects: { 'characters[params.trader].items[params.ware].to': acting } }
… # un extracto de una acción: el Comprar de Core
```

Con un solo mercader aquí, no se pregunta a quién; lo que lleva, cada cosa con su precio, sí. Vender es lo mismo al revés: `from: acting.carried.keys` (o `party.carried.keys`, cualquier cosa que lleve el grupo), la mitad del precio (`'{{floor(acting.items[params.ware].price / 2)}}'`) y `.to` al mercader, o `-1` a un mercado que se lo queda. El _Comprar_ y el _Vender_ de Core son esto en lo más pequeño (su _Vender_ toma cualquier cosa que lleve el grupo); el buhonero de las Marcas Grises regatea (su precio menos el Carisma de quien regatea) y se queda reliquias, y su mercado vende del catálogo (`from: items.gear`, pagando `items.gear[params.ware].price`) y no las toca.

## Esperar algo: `wait` y `limit`

`wait: { today.ferry: true }` deja pasar el tiempo hasta que se cumpla su condición, minuto a minuto, viviendo todo lo del camino como `time:` (las comprobaciones y acciones de cada momento, el final del día). `limit:` es obligatorio: lo más que espera, escrito como `time:` (minutos desde ahora, `'18:00'`, `time.part.night`). Si la condición ya se cumple, no pasa el tiempo; si no llega a cumplirse, la espera acaba en el límite. Los pasos de después pueden saber cuál de las dos fue preguntando la misma condición otra vez.

Qué puede hacer que se cumpla: el propio tiempo (`time.hour: { gte: 14 }`, `time.part: [afternoon, evening]`) y cualquier cosa que cambien los momentos del camino: una acción `on: '12:00'` que da un valor del día (`set: { ferry: true }`), una comprobación cuyo resultado lo da. Qué no cambia mientras se espera: los valores de la aplicación que solo cambian entre tus clics.

## Repetir una tirada: `reroll`

Una acción con un paso `reroll` repite una de las tiradas del último paso del viaje, a un precio: los pasos que lo siguen. Los pasos de antes, si los hay, son lo que da a la tirada que se vuelve a jugar: se hacen antes de jugar el paso otra vez, así que la nueva tirada los lee (un +1, un valor del día que suma una tabla). Así escribe un sistema un Punto de Destino, un punto de Suerte, forzar una tirada, intentarlo otra vez con más empeño.

```yaml
# En las acciones de las reglas de viaje (un fragmento: la hoja declara luck)
luck:
  name: Luck
  when: { acting.values.luck: { gte: 1 } } # quién puede pagar: alguien con Suerte
  do:
    - { reroll: last, when: { roll.who: '{{acting.id}}' } } # solo las tiradas propias
    - { effects: { acting.values.luck: -1 } }
```

- **Nunca un botón**: el viaje la ofrece bajo las tiradas del último paso que puede repetir (**↻ Suerte**), y el jugador elige cuál; mira [Repetir una tirada](../travel/02-playing.md#repetir-una-tirada).
- `reroll: last`: la tirada entera otra vez. `reroll: { dice: chosen }`: el jugador elige cuáles de sus dados (los demás se quedan como salieron), y puede elegir a la vez dados de las otras tiradas de la misma prueba (un dado de acción y uno de desafío, cada uno su tirada); una tirada que no son dados sin más (un d66, las dos tiradas de un modo de tirada, dados que explotaron) se repite entera.
- **Qué ve**: su `when` / `unless` leen la tirada como `roll.*`: `roll.who` (para quién se tiró: el id de un personaje, ausente para el grupo entero), `roll.table` (lo que se tiró, con su pack: `grey-marches/ruins`), `roll.check` (la comprobación para la que se tiró, si la hay), `roll.total`, `roll.dice` (sus dados, `2d6`), `roll.label`, `roll.tags` (las de su tabla), `roll.entry` (la entrada en que cayó), `roll.field` (el campo del generador que la tiró), `roll.again` (cuántas veces se ha repetido ya: `roll.again: 0` para una vez cada una), `roll.result` (lo que dio su resultado), `roll.byHand` y, en una tirada contra un número, `roll.success` y `roll.margin`. Con lo demás que ve una acción: el `when` de la propia acción dice quién puede pagar (`acting.*`), y `roll.who` si la tirada es suya. Mira [Lo que ven las tablas](04-what-tables-see.md#la-tirada-que-se-repite-roll).
- **Quién paga**: aquel para quien se tiró, si es uno del grupo; si no, quien actúa. Nunca un enemigo, aunque su hoja tenga el mismo valor: en el turno de un enemigo, la tirada del grupo (una defensa) es suya, y la del enemigo no es de nadie.
- **Qué pasa**: primero los pasos de antes de `reroll`, si los hay, como quien paga (un `say` entre ellos se cuenta antes del paso que se vuelve a jugar); luego el paso se juega otra vez desde donde empezó, cada una de las demás tiradas cae como antes y esta de nuevo; luego los pasos que siguen a `reroll`, como quien paga, escritos en el diario con lo que salió y lo que sale (`ROLLED_AGAIN`). Antes y después, solo `effects`, `set` y `say`. En un combate no gasta turno ni cierra nada.
- **Lo que da a la tirada**: un paso antes de `reroll` cambia lo que lee el paso que se vuelve a jugar. Lo más sencillo es un valor del día: `{ set: { heave: 1 } }` antes, una tabla que tira `'1d6 + {{today.heave}}'` (un valor que falta cuenta ahí como 0; en aritmética, `max(today.heave, 0)`), y la acción que la tira lo vuelve a poner a 0 tras su tirada, para que ayude solo a esa. Repetida una segunda vez, lo que dio cada una se da otra vez.
- **Una tirada dada a mano** se repite a mano: el paso vuelve a donde la pidió, y el jugador la da otra vez.
- Una vez en su acción; sin `on:`, `for:` ni `follows:` (nada la hace por sí sola). Varias acciones así pueden ofrecer la misma tirada: el jugador elige cuál paga.

La **Fortuna** de las Marcas Grises es de la Compañía, la gasta quien actúa en una tirada contra un número que falló, eligiendo los dados: `{ reroll: { dice: chosen }, when: { roll.success: false } }`, luego `party.values.fortune: -1` y una línea que lo dice. Su **Mirar otra vez** da algo a la tirada: una exploración tuya que falló, `{ set: { effort: 1 } }` y una línea antes de `reroll` (la exploración tira contra la habilidad `+ max(today.effort, 0)`), y la fatiga de la Compañía después. El **Empujón** de Core es lo más pequeño: `{ set: { heave: 1 } }`, y luego un cofre forzado otra vez con `1d6 + {{today.heave}}`, por 1 de salud.

## La condición de un paso, y su `id`

- `when` / `unless` en un paso hacen que solo ocurra cuando se cumplen: `{ unless: { trip.below: party.values.food }, effects: { party.stats.fatigue: -1 } }` (una noche con comida). Ven lo mismo que las condiciones de la acción, más `params.<id>` (sus parámetros), `trip.below` / `trip.above` (lo que llegó a un límite durante la acción), `trip.doing` (la acción en marcha) y `trip.moment` (cuándo la hizo el sistema).
- `id` da nombre a un paso para poder traducir sus textos: en `locales/<idioma>/`, un paso se encuentra por su `id` en el `do` de su acción (`actions: { grumble: { do: { sulk: { say: … } } } }`), y solo se traducen los textos de `say` y `pause`. Mira [Traducciones](../packs/23-translations.md#reglas-calendarios-clima-y-modos-de-tirada).

## Un ejemplo entero: cruzar un río

Un sistema diminuto cuya única acción interesante es cruzar un río: el jugador elige cómo (`ask`), espera al transbordador que llega a mediodía (`wait`, con una acción que el sistema hace a las `'12:00'` y da el valor que espera) o construye una balsa (tres horas, y luego `travel.mode`), el diario dice cómo fue (`say`, leyendo la comida que queda, un valor de la hoja del grupo) y el viaje espera al jugador antes de seguir (`pause`).

```yaml
kind: system
id: default
travel: travel-rules.river-crossing
partySheet: sheet.party
---
kind: sheet
id: party
values:
  food: { name: Comida, default: 5, min: 0 }
---
kind: travel-rules
id: river-crossing
travel:
  hoursPerDay: 8
  start: '06:00'
  onward: { do: actions.march, with: { until: destination } }
  halt: { at: '20:00', do: actions.camp }
terrains: { plains: { multiplier: 1 } }
modes:
  foot: { name: A pie, kmPerDay: 30 }
  # Solo cuando hay balsa (un valor del día).
  raft: { name: En balsa, kmPerDay: 60, when: { today.raft: true } }
values:
  ferry: { name: Ha llegado el transbordador }
  raft: { name: Hay una balsa }
actions:
  march:
    name: Marchar
    params: { until: { choices: [destination, place] } }
    when: { time.hour: { gte: 6, lt: 20 } }
    do: [{ travel.move: '{{params.until}}' }]
  camp:
    name: Acampar
    do: [{ time: '06:00' }]
  # El transbordador llega a mediodía: no es un botón, lo hace el sistema a esa hora.
  horn:
    on: '12:00'
    do: [{ set: { ferry: true } }]
  cross:
    name: Cruzar el río
    params:
      how:
        name: ¿Cómo cruzáis?
        choices:
          - { id: ferry, name: Esperar al transbordador }
          - { id: raft, name: Construir una balsa }
    do:
      - { ask: params.how }
      - { when: { params.how: ferry }, wait: { today.ferry: true }, limit: '18:00' }
      - { when: { params.how: raft }, time: 180 }
      - { when: { params.how: raft }, set: { raft: true } }
      - { when: { params.how: raft }, travel.mode: modes.raft }
      - { id: over, say: 'Listos para cruzar, con {{party.values.food}} de comida.' }
      - { pause: true }
```

Lo que ves en el viaje, empezando a las 08:00 con 5 de comida:

1. **Cruzar el río**: el viaje se detiene y pregunta «¿Cómo cruzáis?», con **Esperar al transbordador** y **Construir una balsa** (el diario: «Cruzar el río: ¿Cómo cruzáis? (elige para seguir)»).
2. **Esperar al transbordador**: el tiempo va hasta las 12:00, cuando la bocina da **Ha llegado el transbordador**; el diario dice «¿Cómo cruzáis? → Esperar al transbordador», luego «Listos para cruzar, con 5 de comida.», y el viaje vuelve a esperar (la pausa), con **Continuar**.
3. **Construir una balsa**, en cambio: pasan tres horas (las 11:00), la forma de viajar pasa a **En balsa** («Ahora viajáis así: En balsa»), y luego la misma línea y la misma pausa.

## Avance: experiencia, niveles y capacidades

Nada en las herramientas conoce la experiencia ni los niveles: son valores de la [hoja](../packs/07-sheet.md) del personaje (`xp`, `level`, como los llame tu juego), que se ganan con acciones que se hacen por sí solas y se gastan en la tarjeta del personaje, y una capacidad es un objeto en un lugar de capacidades (un lugar que solo `takes` esas, que no se carga y se muestra como cartas). Una acción y los `advances` de la hoja hacen el ciclo entero:

```yaml
# En las acciones de las reglas de viaje (un extracto: la hoja declara xp y level, items.yaml una capacidad Tough)
victory: # tras un combate sin enemigos, cada uno que sigue en pie gana 1
  on: encounter.end
  for: party.members
  when: { present.fighters.count: 0, acting.values.health: { gte: 1 } }
  do:
    - { effects: { acting.values.xp: 1 } }
```

```yaml
# En la hoja de los personajes (un extracto)
advances:
  level-up: # listo con 3 de experiencia, que gasta
    when: { self.values.xp: { gte: 3 } }
    effects: { self.values.xp: -3, self.values.level: 1 }
    choose:
      ability: # en el nivel 2, una capacidad que aprender
        from: items.gear
        where: { item.tags: ability }
        when: { self.values.level: 2 }
```

- **Lo que la da** es cualquier momento que oigan tus reglas: el final de un combate (`encounter.end`), un sitio al que se entra (`trip.place-enter`), el resultado de una comprobación (un efecto `acting.values.xp: 50` en la fila de una tabla).
- **Un umbral** es el `when` del avance, leído en el personaje: mientras se cumple, lo ofrece su tarjeta ([Cómo mejora](../packs/07-sheet.md#cómo-mejora-niveles-y-rangos)), y gastar la experiencia (`-3`) lo termina hasta el siguiente nivel. El viaje no se detiene a preguntar. Lo que tiene que pasar en el acto, se quiera o no, sigue siendo una reacción para cada miembro (`on: { when: …, for: party.members }`).
- **Lo que da un nivel** puede ser fijo (sus `effects`) o elegido, paso a paso: puntos que repartir, filas de una tabla que solo se eligen (un beneficio), una entrada de un catálogo (`from: items.<catalogue>`), comprobando su `needs:` al ofrecerla ([Tipos](07-kinds.md#catalogos-de-objetos)).
- **Una capacidad que se activa y se desactiva** es un objeto con un campo propio (`active`), que pone una acción (`'characters[params.who].items.night-eyes.active': '=1'`) y quita otra, leído mientras está activa en un valor hecho de ella (`where: { item.id: night-eyes, item.active: 1 }`) que las reglas leen como cualquier otro: los _Ojos de la noche_ de las Marcas Grises ([Objetos](../packs/08-items.md)).
- El `when` de un paso lee al personaje como estaba al empezar la acción: lo que cambió el paso anterior léelo en la acción siguiente (una reacción al valor que cambió), no en la misma.

_Victoria_ y _Subir de nivel_ de Core son este ciclo en lo más pequeño.

## Errores comunes

- **Dos cosas en un paso**: `{ time: 60, effects: { … } }` son dos pasos; escríbelos uno tras otro.
- **`wait` sin `limit`** (o `limit` sin `wait`): el pack muestra un problema; una espera siempre dice lo más que espera.
- **`reroll` dos veces en una acción**, u otro paso a su alrededor que no es `effects`, `set` ni `say`: el pack muestra un problema; antes va solo lo que da a la tirada, después solo su precio.
- **`ask` de algo que no es un parámetro de la acción**: decláralo antes, con sus opciones, en los `params` de la acción.
- **Un `wait` de algo que nada cambia**: un valor que solo cambia el jugador a mano, o una característica, no cambia mientras se espera; la espera llega hasta su límite.
- **`travel.mode` a una forma que no se puede elegir ahí** (una barca tierra adentro): no cambia nada. Pon en el `when` de esa forma el sitio donde se puede tomar, o da antes el valor que necesita (como la balsa de arriba).
- **Una `pause` que el jugador no ve venir**: di por qué (`pause: El puente está caído.`), o dilo con `say` justo antes.

Las Marcas Grises usan todos los pasos: **Tomar el transbordador** (el de Brenna sobre el Saltmere) pregunta cómo pagar, espera a su travesía de la tarde, dice lo que queda, pasa a la barca y hace una pausa; **Desembarcar** vuelve a cambiar la forma; las quejas de los mercenarios lo dicen en el diario. Mira [Las Marcas Grises](../bundled/02-grey-marches.md).
