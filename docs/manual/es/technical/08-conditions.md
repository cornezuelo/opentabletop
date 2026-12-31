# Condiciones

Una **condición** dice cuándo se aplica algo: una entrada que solo sale en bosques, una comprobación que solo se tira fuera de los caminos, una acción disponible solo con buen tiempo, un modo de tirada que se usa solo el día después de perderse. Se escriben igual en todas partes: `when` y `unless` en las entradas de tabla, los campos de generador, las comprobaciones, las acciones y sus pasos, las formas de viajar y los terrenos (`passable`), `through` (por dónde puede ir una forma de viajar), y `modeWhen` / `modeUnless` en tablas y oráculos, el propio `when` / `unless` de un modo de tirada (toda tirada a la que se aplica, leído con quien tira como `roller` y lo que se tira como `rolled`), `when` / `unless` en una característica del grupo que sale de sus personajes (`from`), leída con los valores de cada personaje, y el `follows` de un bestiario (si una copia sigue al grupo), leído actuando esa copia.

Una condición es un conjunto de pares `nombre: lo que debe ser` sobre los valores que ve la tirada (mira [Qué ven las tablas](04-what-tables-see.md)). Se deben cumplir todos los pares. En la casilla de un formulario escribes los pares sin llaves (`place.terrain: forest, place.danger: { gte: 3 }`); en YAML, entre llaves (`when: { place.terrain: forest, place.danger: { gte: 3 } }`). La mayoría de los formularios (los de Packs y el Oráculo) los construyen en cambio en filas de _qué lee · comparación · valor_, que escriben estos mismos pares: mira _Condiciones en filas_ en [Reglas → Acciones](../packs/05-rules.md#acciones).

Nada de una condición se ejecuta como código: los packs de cualquiera se cargan sin peligro.

## Comparar un valor

| Escribe                     | Se cumple cuando                                           | Ejemplo                                                    |
| --------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------- |
| `nombre: valor`             | el valor es exactamente ese                                | `place.terrain: forest`, `today.lost: true`, `time.day: 1` |
| `nombre: [a, b, c]`         | el valor es cualquiera de ellos                            | `place.terrain: [forest, dense-forest, heath]`             |
| `nombre: { eq: valor }`     | el valor es exactamente ese (lo mismo que `nombre: valor`) | `time.season: { eq: winter }`                              |
| `nombre: { not: valor }`    | el valor es cualquier cosa menos ese (también si falta)    | `time.season: { not: summer }`                             |
| `nombre: { not: [a, b] }`   | el valor no es ninguno de ellos                            | `trip.mode: { not: [boat, cart] }`                         |
| `nombre: { in: [a, b] }`    | el valor es cualquiera de ellos (lo mismo que una lista)   | `trip.weather: { in: [rain, storm] }`                      |
| `nombre: { gt: n }`         | el valor es un número **mayor que** n                      | `party.stats.morale: { gt: 0 }`                            |
| `nombre: { gte: n }`        | un número **mayor o igual que** n                          | `place.danger: { gte: 3 }`                                 |
| `nombre: { lt: n }`         | un número **menor que** n                                  | `party.values.food: { lt: 1 }`                             |
| `nombre: { lte: n }`        | un número **menor o igual que** n                          | `aroundCount: { lte: 2 }`                                  |
| `nombre: { exists: true }`  | el valor está (sea el que sea)                             | `place.icon.id: { exists: true }`                          |
| `nombre: { exists: false }` | el valor falta                                             | `place.region: { exists: false }`                          |

Varias comparaciones sobre el mismo valor se deben cumplir todas: `place.danger: { gte: 2, lte: 4 }` es 2, 3 o 4.

- **Los números** solo se comparan con números: `place.danger: { gte: 3 }` no se cumple donde no hay peligro, ni donde se escribió como texto.
- **Las listas** del contexto, como las `tags` de una casilla o las `holidays` del día, se cumplen cuando **contienen** el valor: `place.tags: landmark` se cumple en una casilla con las etiquetas `ford, landmark`; `place.tags: [ford, toll]`, en uno con cualquiera de las dos.
- **Los grupos por nombre**, como las conexiones que salen de un lugar por tipo, se cumplen cuando tienen ese nombre: `place.connections: door` se cumple donde sale una puerta del lugar; `place.connections.door.state: locked` lee dentro.
- **Los valores que faltan** no encajan, salvo con `not` y `exists: false`.
- **Los nombres con puntos** leen dentro de un valor: `party.stats.survival`, `icon.guards`, `time.moons.pale`, `yesterday.lost`.
- **Los nombres completos** dicen de dónde sale un valor, y una característica con el mismo nombre no los tapa: `place.terrain: forest` es `terrain: forest`, `time.part: night` es `part: night`, `trip.mode: boat` es `mode: boat`. Todos, con su nombre corto: [Lo que ven las tablas](04-what-tables-see.md#como-leer-esta-pagina).

## Variables y tiradas: `{{…}}`

Un valor escrito como `'{{nombre}}'` es una **variable**: otro valor del contexto, leído al comprobar la condición, en vez de uno fijo. Escrito como `'{{dados}}'` es una **tirada**. Cualquiera de las dos va donde va un valor: tras `gte`, `lt`…, en una lista, tras `not`. En YAML, **ponlas entre comillas** (`'{{system.hoursPerDay}}'`): sin comillas, las llaves abren un valor dentro de otro (ver [Sintaxis](09-syntax.md#valores-clave-valor)).

| Escribe                                                     | Se cumple cuando                                              |
| ----------------------------------------------------------- | ------------------------------------------------------------- |
| `place.danger: { gt: '{{party.stats.stealth}}' }`           | el peligro supera el sigilo del grupo                         |
| `time.hour: { gte: '{{system.part.night}}' }`               | es cuando empieza la noche del calendario, o más tarde        |
| `party.stats.fatigue: { gte: '{{party.stats.endurance}}' }` | la fatiga ha llegado al aguante                               |
| `place.faction: '{{rival}}'`                                | la facción de la casilla es la del valor `rival`              |
| `place.tags: '{{wanted}}'`                                  | la casilla tiene alguna de las etiquetas de la lista `wanted` |
| `party.stats.wits: { gte: '{{1d20}}' }`                     | un d20 saca el ingenio del grupo o menos                      |
| `place.danger: { gt: '{{1d6}}' }`                           | un d6 saca menos que el peligro                               |
| `acting.items.tags: 'help-{{params.move}}'`                 | un objeto tiene la etiqueta `help-` y el movimiento elegido   |

Una variable que no está (o que no es un número, tras `gte`…) nunca se cumple; un número escrito como texto sí lo es (una elección cuyo id es `'2'`, o un valor del día que un paso fijó con ella: `set: { hits: '{{params.how-many}}' }`, y luego `when: { today.hits: { gte: 2 } }`). Un texto con variables dentro se lee con cada una escrita en su sitio, como los textos en todas partes: con `params.move` a `strike`, `'help-{{params.move}}'` es `help-strike`, así una sola condición encuentra la etiqueta del movimiento que se haga (`acting.items.tags: ['help-{{params.move}}', 'help-{{params.move}}-{{params.stat}}']`, cualquiera de las dos). Tras `gte`, `lt`… solo va un `{{…}}` entero: escribe el cálculo dentro (`'{{party.stats.stealth + 2}}'`).

**Una parte nombrada por otro valor.** Una parte de un nombre entre corchetes se lee primero, y nombra esa parte: `acting.values[params.skill]` es el valor de quien actúa que nombra el parámetro `skill` (`acting.values.stealth` si el jugador eligió el sigilo), así que una tabla prueba la habilidad que una acción haya preguntado. Vale en claves y en variables por igual. En YAML, una clave con corchetes se escribe fuera de llaves, o entre comillas dentro de ellas (ahí los corchetes abren una lista):

```yaml
when:
  acting.values[params.skill]: { gte: '{{roll}}' } # una tirada por debajo de la habilidad elegida
… # un fragmento de la entrada de una tabla
```

_Explorando el camino_ de las Marcas Grises es una.

Un nombre entre corchetes puede tener corchetes propios, que se leen de dentro afuera: `present[characters[params.foe].template].count` es cuántas copias de la plantilla del enemigo elegido hay aquí (cada copia sabe su `template`).

Lo que nombra la parte puede ser cualquier valor que vea la tabla, también uno que da una entrada (`set:`): así varias filas comparten una regla, y cada una nombra su parte. Donde cae un golpe, cada fila dice qué armadura cuenta ahí (`set: { armor: armor-legs }`, y luego `table: table.hurt`), y la única tabla que tiran la lee: `'{{max(0, dmg - characters[params.foe].values[armor])}}'`.

**Uno de una lista por su posición.** Una lista (`party.allies.fighters.ids`, `present.fighters.ids`…) se lee por su posición entre corchetes, contando desde 1: `party.allies.fighters.ids[1]` es el primero de los aliados del grupo aquí, `party.allies.fighters.ids[pick]` el que está en la posición que dice `pick`; fuera de la lista, nada. Con una tirada para la posición (`pick: { roll: '1d{{party.allies.fighters.count}}' }`, un campo de un generador), una tabla elige uno de ellos al azar y sigue leyéndolo: `'{{characters[party.allies.fighters.ids[pick]].name}}'`, `'characters[party.allies.fighters.ids[pick]].values.health': -1`. _Un golpe desviado_ de las Marcas Grises es una.

**Cuántos tiene una lista.** Cualquier lista leída con `.count` detrás es cuántos tiene, un número: `party.members.count` (los personajes del grupo), `present.fighters.ids.count`, `'characters[params.foe].by.marked.count'` (cuántos marcaron a un enemigo); también en cuentas, `'{{2 * party.members.count}}'`. Una lista vacía cuenta 0. El _Muro de escudos_ de las Marcas Grises y la posición de retaguardia de El Anillo Único lo leen.

**Una tirada es la misma durante todo un momento.** Donde se vuelva a leer en el mismo momento, los mismos dados dan el mismo total, así que lo que decide no cambia al volver a mirarlo:

- En un **viaje** (comprobaciones, acciones y sus pasos, la marcha, formas de viajar, terrenos y `through`), un momento es el día, la casilla y lo que está pasando: un momento como `trip.place-enter` o `time.day-end`, o la acción que se hace (`march` para la marcha). Una acción cuyo `when` tira `'{{1d20}}'` está disponible o no todo el día en esa casilla, la ruta no cambia mientras la planeas, y los efectos de la acción ven la misma tirada. Cada viaje tira las suyas. Una acción que se hace guarda los dados que tiró su propio `when` / `unless`, y el turno de un combate los dibuja bajo el nombre de la acción, así que se ve por qué ha pasado (a un enemigo se le quiebra el valor con `acting.values.morale: { lt: '{{2d6}}' }`).
- En una **tabla** (entradas, campos de generador, `modeWhen` / `modeUnless`), un momento es una tirada de la tabla, con lo que tire después: una entrada con `when` y otra con `unless` sobre el mismo `'{{1d20}}'` ven el mismo d20, así que sale una de las dos (una tirada por debajo). La tarjeta del resultado muestra la tirada. Una tabla con tirada propia da además a sus entradas ese total como `'{{roll}}'`: `party.stats.survival: { gte: '{{roll}}' }` es una tirada por debajo con el propio dado de la tabla (mira [Dados y variables](../oracle/08-dice-and-templates.md)).

**Las condiciones de una comprobación se leen justo antes de tirarla.** Las comprobaciones de un momento llegan una a una, en el orden en que las listan las reglas: el `when` / `unless` de cada una ve lo que fijaron las anteriores (el clima recién tirado, un valor del día, sus `effects`, lo que sus tablas pusieron en la ficha propia del lugar). Al alba, después de la del clima, `when: { trip.weather: storm }` lee la tormenta de hoy; al entrar en una sala, después de una comprobación cuya tabla pone `place.values.lair: '=1'`, `unless: { place.values.lair: 1 }` se salta allí el encuentro.

Todo lo que puede leer una condición está en [Qué ven las tablas](04-what-tables-see.md); los dados, en [Dados y variables](../oracle/08-dice-and-templates.md).

## Juntar condiciones

| Escribe      | Se cumple cuando                  | Ejemplo                                                                               |
| ------------ | --------------------------------- | ------------------------------------------------------------------------------------- |
| varios pares | se cumplen todos                  | `{ place.terrain: forest, timeOfDay: night }`                                         |
| `all: [ … ]` | todas las condiciones de la lista | `all: [{ place.terrain: [forest, dense-forest] }, { place.danger: { gte: 5 } }]`      |
| `any: [ … ]` | al menos una                      | `any: [{ trip.connections: road }, { trip.connections: river }, { trip.mode: boat }]` |
| `not: { … }` | la condición de dentro no         | `not: { timeOfDay: night }`                                                           |

`all`, `any` y `not` cuentan como un par más junto a los otros: `{ place.tags: market, any: [{ time.weekday: marketday }, { world.events: market-day }] }` es un pueblo con mercado en cualquiera de los dos días. Se anidan: `{ all: [{ time.moons.ember: full }, { not: { place.tags: haunted } }] }`. `all` hace falta cuando un valor aparece dos veces, porque un par solo se puede escribir una vez (`{ all: [{ place.tags: ford }, { place.tags: toll }] }`: una casilla con las dos etiquetas).

`not` tiene dos sentidos según lo que le sigue: `time.season: { not: summer }` compara un valor; `not: { time.season: summer }`, arriba del todo, da la vuelta a una condición entera. Aquí se cumplen en los mismos casos; con más pares dentro, la segunda dice «no todos estos».

## `when` y `unless`

- `when` se debe cumplir para que se aplique; sin él, se aplica siempre.
- `unless` **no** se debe cumplir; sin él, nada lo impide.
- Una acción también puede tener `needs`, que se lee después: sin ella el botón sigue a la vista, desactivado, diciendo por qué ([Conectar](../oracle/07-connecting.md)).
- Con los dos, se miran los dos: `when: { place.terrain: forest }, unless: { trip.connections: road }` es un bosque al que no se llega por camino.
- **Cuando una detiene una acción o una marcha, el viaje dice por qué**: los pares que han fallado, con lo que han leído y lo que pedían (cada rama de un `any` que falla; en un `unless`, los pares que se cumplían). En el tooltip de un botón y en el diario: _la hora es 21:00: hace falta menos de 20:00_, _A la luz de las antorchas no se cumple_, _el clima es storm_ (un `unless`). Los datos se nombran para los jugadores cuando el viaje los conoce (la hora, la marcha del día, el clima, el terreno, una característica o un valor del día por el nombre del sistema), el resto tal como están escritos.

## Dónde las verás, en las Marcas Grises

- Entradas: la Sierpe de la tabla de encuentros, `when: { all: [{ place.terrain: [forest, dense-forest] }, { place.danger: { gte: 5 } }] }`; la cacería, `when: { all: [{ time.moons.ember: full }, { timeOfDay: night }] }`; la patrulla del Valle, `when: { place.region: { eq: Ashford Vale } }, unless: { timeOfDay: night }`.
- Campos de generador: la trampa de _Explorar una ruina_, `when: { danger: { lte: 2 } }`, y su ruina intacta, `unless: { untouched: { lt: 90 } }`.
- Comprobaciones: los encuentros `at: [trip.place-enter, actions.rest]`, `when: { any: [{ trip.moment: trip.place-enter, time.tags: { not: dark }, place.danger: { gt: '{{party.stats.stealth}}' } }, { trip.moment: actions.rest, place.danger: { gte: 3 } }] }`, `unless: { trip.connections: road }`; perderse, `unless: { any: [{ trip.connections: [road, river] }, { trip.mode: boat }] }`; el vado, `when: { all: [{ place.tags: ford }, { not: { trip.mode: boat } }] }`.
- Acciones y pasos: buscar comida, `unless: { trip.weather: storm }`; la noche bien comidos de la acampada, `unless: { trip.below: party.items.ration }`; comer forraje, `when: { trip.mode: horse }`; los pasos del transbordador tras su pregunta, `when: { params.fare: wait }`, y su espera a Brenna, `wait: { time.part: [afternoon, evening] }` (un paso que espera hasta que se cumpla su condición: mira [Acciones y pasos](10-actions-and-steps.md#esperar-algo-wait-y-limit)); la Fortuna que repite, solo una tirada que falló, `when: { roll.success: false }` ([Repetir una tirada](10-actions-and-steps.md#repetir-una-tirada-reroll)).
- Formas de viajar: la barca va `through: { any: [{ place.water: true }, { place.terrain: coast }] }` y se sube `when: { any: [{ place.water: true }, { place.terrain: coast }, { place.tags: ferry }] }` (solo se elige a la orilla o en el transbordador; si no, sale desactivada en el panel del viaje, diciendo por qué).
- Clima: bajo los Túmulos Hondos ningún clima de arriba frena a la Compañía, `storm: { speed: 0, unless: { place.terrain: barrow-floor } }` (el `weather` de las reglas de viaje, leído en el lugar en el que está el grupo).
- Terrenos: los picos son `passable: { when: { time.season: summer }, unless: { trip.weather: [snow, storm] } }`; los lagos, `passable: { when: { time.month: [deepwinter, wolfmoon] } }` (helados). Ven la casilla a la que se entra y el momento, como `through`.
- Hojas: un estado que se cumple por sí solo mientras se cumpla su `when`, que nunca ponen los efectos. Un compañero está _Aterrado_ `when: { self.values.dread: { gte: 6 } }` (lo suyo, como `self.*`) y _Mareado_ `when: { trip.mode: boat, self.values.nerve: { lte: 6 } }` (también el mundo, en un viaje); una facción está _Quebrada_ `when: { self.values.strength: { lte: 0 } }`. Mira [Hojas](07-kinds.md#hojas).
- Crear un compañero: el paso _Una maña de lo salvaje_ solo se pregunta a quien su habilidad y su pasado dejaron con Supervivencia 2 o más, `when: { self.values.survival: { gte: 2 } }`, leído en el compañero tal como lo dejaron los pasos anteriores (`self.*`) y lo que eligieron (`chosen.<elección>`); en Core, un soldado que conservó su escudo no elige equipo, `unless: { self.items.shield.count: { gte: 1 } }`. Lo que un personaje escribe (`texts`) también los lleva: _Lo que vio_, que solo se pregunta a quien tiene mucho pavor, `when: { self.values.dread: { gte: 2 } }`. Y las formas en que mejora un personaje (los `advances` de una hoja): _Crecer en lo que cuentan las Marcas_ se ofrece `when: { self.values.renown: { gte: '{{self.values.rank * 3}}' }, self.values.rank: { lt: 5 } }`, y su maña se pregunta `when: { chosen.gain: knack }`, la fila elegida de su tabla. Ver [Hojas](07-kinds.md#hojas).
- Objetos: dónde **cabe** un objeto, una condición sobre el lugar (la cota de malla `fits: { place.tags: worn }`), y qué objetos cuenta un valor que sale de ellos (`where`: la armadura puesta, `{ max: items.armour, where: { place.tags: worn } }`, leyendo `item.*` y `place.*`; `item.about`, de quién trata, el id de un personaje); un compañero está _Cargado_ `when: { self.values.load: { gt: '{{self.values.capacity}}' } }`, y el vado cuenta quién lleva cuerda, `when: { items.tags: climbing }`. Mira [Objetos](../packs/08-items.md).
- Piezas: los Túmulos Hondos se mantienen abiertos mientras haya menos de ocho piezas, `keepOpen: { pieces.total: { lt: 8 } }` (`discover.piece`), así que ningún derrumbe cierra el último camino antes de la tumba.
- Bestiarios: los lobos siguen a la Compañía cuando se marcha mientras `follows: { all: [{ acting.conditions: hostile }, { not: { acting.conditions: fed } }] }` (hasta que se les echa carne), los bandidos mientras `{ all: [{ acting.conditions: hostile }, { not: { trip.mode: horse } }] }`. Ver [Bestiarios](07-kinds.md#bestiarios).

Un valor del día no es una condición, pero funciona como una: mientras se cumple, **bloquea** lo que lista (`blocks: [travel.move]`, una acción, `actions.forage`, una forma de viajar, `modes.horse`). Mira [Conectar tablas con mapas y viajes](../oracle/07-connecting.md).

- Modos de tirada: toda prueba de quien está agotado, peor, con el propio `when: { roller.values.fatigue: { gte: 16 }, rolled.tags: check }` de un modo; perderse con desventaja al día siguiente, `modeWhen: { roll-modes.disadvantage: { yesterday.lost: true } }`; el _Con buena labia_ propio de las puertas cuando el Carisma supera a los guardias, `modeWhen: { roll-modes.charm: { party.stats.charisma: { gt: '{{icon.guards}}' } } }`.
- Variables y tiradas: acampar y descansar mientras `party.stats.fatigue: { lt: '{{party.stats.endurance}}' }`; encuentros solo donde `place.danger: { gt: '{{party.stats.stealth}}' }`; el d6 del peaje bajo el Carisma, `party.stats.charisma: { gte: '{{1d6}}' }`; el d6 de la _Pesca_ bajo la Supervivencia con la propia tirada de la tabla, `party.stats.survival: { gte: '{{roll}}' }`; un día largo, `trip.marched: { gt: '{{system.hoursPerDay}}' }`.
- El viaje y el mundo: el santuario solo la primera vez, `trip.visits: 1`; morriña en `trip.day: [10, 20, 30]`; fuera del Bosque Gris, `from.region: The Greywood`; pescar junto al agua, `around.water: true`; día de mercado, `any: [{ time.weekday: marketday }, { world.events: market-day }]`; la Sierpe cuando `world.clocks.the-greywood-wyrm-wakes: { gte: 6 }`.
- Personajes: la Supervivencia del mejor de los que no están heridos, `from: { max: survival, unless: { conditions: wounded } }`; curar a los heridos solo mientras alguien lo esté, `party.stats.wounded: { gte: 1 }`, y solo quien actúe con `acting.values.survival: { gte: 2 }`.

Cuando una condición está mal escrita (un operador desconocido, una lista donde va un número), el pack muestra un problema en esa línea al cargar.
