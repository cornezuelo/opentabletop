# Conectar tablas con mapas y viajes

No hace falta programar para crear tablas que reaccionen al mapa, ni un sistema de viaje entero que Mapa juegue por ti. Todo se escribe en los ficheros YAML del pack. Esta página lo construye paso a paso; cada paso funciona por sí solo.

> **Un ejemplo completo del que copiar:** el pack incluido **Las Marcas Grises** usa todo lo de esta página, y tiene un mapa de ejemplo para jugarlo (Mapa: Mapas → Mapas de ejemplo). Abre sus ficheros en la aplicación Oráculo, o haz una copia (**Editar una copia**) para cambiarlos. [Las Marcas Grises](../bundled/02-grey-marches.md) dice dónde está cada cosa.

## 1. Una tabla que depende del terreno

Cuando tiras desde Mapa (el panel de Oráculo o un viaje), la tabla recibe lo que el mapa sabe de la casilla. `when` mantiene una entrada solo si coincide:

```yaml
kind: table
id: what-do-we-find
name: ¿Qué encontramos aquí?
roll: 1d6
entries:
  - { id: forest, range: 1-6, when: { place.terrain: forest }, result: 'Troncos caídos y setas' }
  - {
      id: rocks,
      range: 1-6,
      when: { place.terrain: [hills, mountains] },
      result: 'La boca de una cueva en la roca',
    }
  - { id: nothing, range: 1-6, result: 'Nada especial' }
```

Todas las entradas cubren del 1 al 6: gana **la primera cuya condición se cumple**, y la última, sin condición, recoge el resto. Los terrenos se escriben por su id (`forest`, `hills`, `swamp`…), como en la paleta de Mapa.

Lo que una tabla puede leer del mapa: `terrain`, `tags` (las etiquetas de la casilla), `region` (el nombre de la región), cada **campo** de la casilla por su clave (una casilla con el campo `danger: 3` da `danger`) y `hex`. Durante un viaje, además, `season`, `weather`, `mode` (a pie, a caballo…), `day` y las características del grupo. Todos los valores, y cuál gana cuando dos se llaman igual: [Lo que ven las tablas](../technical/04-what-tables-see.md).

## 2. Etiquetas y campos

Pon etiquetas a las casillas en Mapa (`haunted`, `ruins`…) y dales campos (`danger: 3`). Después:

```yaml
entries:
  - { id: ghost, range: 1-2, when: { place.tags: haunted }, result: 'Una figura pálida os observa' }
  - { id: ambush, range: 1-6, when: { place.danger: { gte: 3 } }, result: '¡Emboscada!' }
```

`place.tags: haunted` se cumple cuando la casilla tiene esa etiqueta entre otras. `{ gte: 3 }` significa «3 o más»; también `gt`, `lt`, `lte`, `not`.

Un campo también puede cambiar los dados: `roll: '1d6 + {{place.danger}}'`.

## 3. Una tabla por estación

Una tabla puede apuntar a otra por su nombre, completándolo con un valor del contexto. Con una tabla de clima por estación (`weather-spring`, `weather-summer`…):

```yaml
kind: table
id: weather
name: El clima de hoy
roll: 1d2
entries:
  - { id: today, range: 1-2, table: 'table.weather-{{time.season}}' }
```

## 4. Resultados que entiende el viaje

Una entrada (o una carta de un mazo) cambia el grupo con **efectos** (`effects`): cada uno es un valor que declara el sistema, por la ruta con la que lo leen las tablas. Un número suma o resta; `'=valor'` lo fija; dentro funcionan una tirada o una variable (`'{{1d3+1}}'`; `'-{{party.stats.mouths}}'` quita tantos como otro valor, `'={{party.stats.endurance}}'` lo fija a él, `'-{{loss}}'` lee un valor que fija la entrada). Un valor se queda en el `min` y el `max` que declara su sistema (características y hoja del grupo por igual); sin ellos puede ir a cualquier parte, también a negativo.

```yaml
- { id: berries, range: 6, result: 'Bayas: +2 de comida', effects: { party.values.food: 2 } }
- { id: wolves, range: 5, result: Lobos, effects: { party.stats.morale: -1 } }
- { id: cordial, range: 1, result: Un cordial, effects: { party.stats.fatigue: '=0' } }
```

Otros dos valores del día cambian el viaje cuando una entrada los **fija** (`set`):

| Fija             | Efecto en el viaje                                          |
| ---------------- | ----------------------------------------------------------- |
| `weather: storm` | El clima de hoy; las reglas de viaje dicen cuánto te frena. |
| `lost: true`     | No se viaja más hoy, si el sistema declara `lost` (abajo).  |

El diario dice lo que cambió cada resultado («Buscar comida: Bayas (Comida +2)»). Un efecto sobre un valor que el sistema no declara se aplica igual, pero el pack recibe un aviso.

Las tablas leen el grupo como `party.values.food`, `party.stats.morale`, `party.items.ration.count`: `when: { party.values.food: { lt: 1 } }` para una entrada que solo sale cuando se ha acabado la comida.

**Valores del día.** Los valores que declara el sistema (en los `values` de sus reglas: `lost`, un modificador…) y el `weather` del día se mantienen el resto del día, para que las comprobaciones siguientes los usen (también las del mismo momento que van después en la lista); al día siguiente pasan a ser `yesterday.<nombre>`. Cualquier otro valor que fije un resultado dura solo esa tirada (su texto, la tabla que tira después), se llame como se llame. Algunos tipos de valor declarado, para las tablas que los leen:

- Un número que se suma a una tirada posterior. Con `lostModifier` declarado, una entrada del clima con `set: { lostModifier: -1 }` hace más difícil `roll: '1d6 + {{today.lostModifier}}'` en la tabla de perderse que viene después; si aún no se ha tirado el clima, la tabla lee 0.
- Un sí/no para algo que hoy no puede pasar. Las Marcas Grises declaran `fordImpossible`; su tormenta lo pone, y la primera entrada del vado, `when: { today.fordImpossible: true }`, dice que nadie cruza. Una acción también puede usarlo: `unless: { today.forageImpossible: true }` desactiva el botón.
- Uno que **bloquea** algo mientras se cumple (abajo): `lost` bloquea el viaje. Las aplicaciones lo hacen cumplir: el botón se desactiva y dice por qué.

## 5. Tu propio sistema de viaje

Un pack se convierte en un **sistema** con el que se puede jugar un mapa (Mapa: **Ajustes del mapa → Campaña → Sistema**) y que muestran las aplicaciones Packs y Viajes cuando tiene dos definiciones más: las **reglas de viaje** (a qué velocidad, qué comprobaciones y cuándo) y los **bindings** (qué tabla responde a cada comprobación). Ponlas en cualquier fichero del pack, p. ej. `travel.yaml`; un `kind: system` puede nombrarlas, con el calendario, el clima y los packs que van con ellas (ver [Nombrar el sistema](#nombrar-el-sistema)):

```yaml
kind: travel-rules
id: default
travel:
  hoursPerDay: 8 # las horas en que una forma de viajar hace su kmPerDay; km por casilla abajo
  cellKm: 10
  start: '06:00' # los viajes nuevos empiezan a las 06:00
  onward: { do: actions.march, with: { until: destination } } # siguiendo por sí solo, marcha
  halt: { at: '20:00', do: actions.camp } # desde las 20:00, un grupo que no puede marchar acampa
terrains:
  forest: { multiplier: 0.5 } # a media velocidad
  mountains: { multiplier: 0.33 }
  sea: { passable: false }
connections:
  road: { multiplier: 1.5 } # más rápido por los caminos
modes:
  foot: { name: A pie, kmPerDay: 30 }
  horse: { name: A caballo, kmPerDay: 60 }
weather:
  storm: { speed: 0 } # con tormenta no se viaja
values:
  lost: { name: Perdidos, blocks: [travel.move] } # lo pone la tabla de perderse: no se viaja más hoy
actions:
  march: # de día, las 8 horas del día: hasta el destino o un lugar
    params: { until: { choices: [destination, place] } }
    when: { time.hour: { gte: 6, lt: 20 }, trip.marched: { lt: '{{system.hoursPerDay}}' } }
    do: [{ travel.move: '{{params.until}}' }]
  camp: # dormir hasta las 06:00; una noche bien comidos (no se acabó la comida) baja la fatiga
    do:
      - { time: '06:00' }
      - { unless: { trip.below: party.values.food }, effects: { party.stats.fatigue: -1 } }
  rest: { do: [{ time: 120 }, { effects: { party.stats.fatigue: -1 } }] }
  forage: # una acción de este sistema: un botón Buscar comida
    name: Buscar comida
    unless: { trip.weather: storm }
    do: [{ time: 180 }, { travel.speed: 0.5 }]
    oncePerDay: true
  eat: # no es un botón: la hace el sistema al acabar cada día, se acampe o no
    on: time.day-end
    do: [{ effects: { party.values.food: -1 } }] # la comida del grupo (su hoja, abajo)
checks:
  - { event: WEATHER, at: '06:00' }
  - { event: LOST, at: '06:00', unless: { trip.connections: [road, river] } }
  - { event: ENCOUNTER, at: trip.place-enter, when: { place.terrain: [forest, swamp] } }
  - { event: NIGHT, at: actions.camp }
  - { event: FORAGE, at: actions.forage, when: { place.terrain: [forest, plains] } }
  - {
      event: HUNGRY,
      at: time.day-end,
      when: { trip.below: party.values.food },
      effects: { party.stats.fatigue: 1 },
    }
---
kind: bindings
id: default
on:
  WEATHER: { resolve: table.weather }
  LOST: { resolve: table.lost-check }
  ENCOUNTER: { resolve: table.forest-encounters }
  NIGHT: { resolve: table.night-encounters }
  FORAGE: { resolve: table.forage }
stats:
  luck: { name: Suerte, description: 'Se suma a las tiradas de encuentro', default: 0 }
  fatigue: { name: Fatiga, default: 0, min: 0 }
---
kind: sheet # la del propio grupo: lo que lleva (la comida) es uno de sus valores
id: party
values:
  food: { name: Raciones, default: 6, min: 0 } # un viaje nuevo empieza con 6, nunca por debajo de 0
---
kind: system # los nombra a todos
id: default
travel: travel-rules.default
bindings: bindings.default
partySheet: sheet.party
```

El resto de esta sección repasa cada parte de ese ejemplo: para qué sirve, qué puede decir y unas líneas que funcionan. Para construir un sistema con los formularios, paso a paso, mira [Tu primer sistema](../packs/03-your-first-system.md) en la aplicación Packs; [Un día, paso a paso](../travel/02-playing.md#un-dia-paso-a-paso) dice en qué orden lo hace todo un viaje.

### El día y la velocidad

No hay un día ni una marcha integrados: el grupo se mueve con las acciones que tienen un paso `travel.move` (su **march**, abajo), el viaje sigue por sí solo con la que nombra su `onward`, y lo que hace cuando no puede moverse es su **parada**. **travel** dice cuándo empiezan los viajes nuevos (`start`: una hora o una parte del día del calendario; vacío, medianoche) y cuántas horas lleva el día de marcha de una forma de viajar (`hoursPerDay`, la escala de su velocidad); las acciones también gastan horas. Su `cellKm` es la escala a la que se juega el sistema, cuántos km mide una casilla (`cellKm: 30`: una casilla es un día de marcha a 30 km al día): la usan los viajes sin mapa, y también un mapa con el sistema salvo que el mapa fije su propia escala (Mapa: Ajustes del mapa → Mapa). Sin ella, la del mapa o la del camino de Viajes, 10 por defecto. El `kmPerDay` de una forma de viajar es lo que recorre en esas horas por terreno fácil, y todo lo demás lo multiplica:

- **terrains**: la velocidad en cada terreno (`multiplier`: 0.5 es la mitad, 2 el doble), por los ids de la paleta de Mapa; un terreno propio del sistema puede tener su `name` y `description` para los jugadores (`crypt-floor: { name: Crypt floor, multiplier: 1 }`, traducidos en `locales/`), que Mapa enseña salvo que la paleta del mapa lo nombre ella misma. `defaultTerrain: { multiplier: 1 }` cubre los terrenos que usa el mapa y la lista no nombra.
- **connections**: los tipos de conexión entre lugares: los caminos, senderos y ríos que sigue el grupo, y los dibujados con las **Conexiones** de Mapa (un puente, una puerta, un túnel). Siguiendo uno, su `multiplier` sustituye al del terreno (`road: { multiplier: 1.5 }`); con `extra`, un paso por él tarda esos minutos además de lo de siempre (`door: { extra: 10 }`); uno dibujado entre lugares lejanos va al `multiplier` de su tipo (1 si no tiene) por su longitud, nunca al del terreno; `passable`, como el de un terreno, dice cuándo se puede cruzar, viendo la conexión misma (`passable: { unless: { connection.state: locked } }`). Una conexión que no se puede cruzar se rodea; si no hay otro camino, la ruta llega hasta ella y el grupo se para allí, donde las acciones la leen como `connection.*` y sus efectos la cambian (`connection.state: open`): [Qué ven las tablas](../technical/04-what-tables-see.md#la-conexión-del-paso-connection). Con `crossing`, un tipo dice qué hace un paso que lo cruza sin seguirlo: en un mapa, un paso que entra en la casilla de un río desde fuera de él donde no lo cruza un camino, un sendero ni una conexión (`river: { crossing: { name: Vadear, extra: 60, passable: { unless: { today.flood: true } } } }`): sus minutos `extra` y su `passable` como los de una conexión, su `name` y `description` para los jugadores; las condiciones leen lo cruzado como `trip.crossing` (`when: { trip.crossing: river }`, una comprobación que se tira cada vez que se vadea). Las rutas van por un puente, un vado o un camino cuando es más rápido; sin `crossing`, cruzarlo es un paso como cualquier otro.
- **weather**: el clima de hoy (por el id que pone una tabla o un modelo de clima) frena a todos: `storm: { speed: 0 }` (nadie viaja), `heavy-rain: { speed: 0.5 }`; solo donde su `when` / `unless` se cumplan en el lugar del grupo (`storm: { speed: 0, unless: { place.tags: cellar } }`: no bajo tierra).

Un terreno puede estar **cerrado**: `passable: false`, siempre, o con una [condición](../technical/08-conditions.md) sobre la casilla a la que se entra y el momento. Las rutas rodean lo cerrado.

```yaml
terrains:
  swamp: { multiplier: 0.33 }
  peaks: { multiplier: 0.25, passable: { when: { time.season: summer } } } # abierto solo en verano
  pass: { multiplier: 0.5, passable: { unless: { trip.weather: [snow, storm] } } } # cerrado con nieve
  lake: { passable: { when: { time.month: [deepwinter, wolfmoon] } } } # se cruza sobre el hielo
water: { passable: false } # casillas de agua cuyo terreno no está en la lista
```

**water** hace lo mismo con las casillas de agua cuyo terreno no está en la lista (Editar paleta → Agua en el mapa). Las tablas ven `water: true` en las casillas de agua.

### Formas de viajar

**modes** son las formas de viajar entre las que elige el jugador en el panel del viaje, cada una con su `kmPerDay` (o, para salas y puntos, `minutes` por paso: `turn: { minutes: 10 }`) y un `name` (y una `description`) para los jugadores: el panel y el diario muestran _A caballo_ en lugar de `horse`, traducido en `locales/` como el resto. Sin nombre, se enseña el id, más legible (`on-foot`: on foot). Dos condiciones dan forma a cada una:

- `through`: **por dónde puede ir**, una [condición](../technical/08-conditions.md) sobre cada casilla en la que entra. Ve la casilla (`terrain`, `water`, `tags`, `region`, sus campos), `connections` (los caminos o ríos de ese paso), `mode`, `weather` y los valores del día. Donde se cumple, la forma de viajar pasa, incluso por terrenos cerrados; donde no, no puede, y las rutas lo rodean. Una barca: `through: { place.water: true }` (navega por el agua, donde a pie no se puede ir); la barca de las Marcas Grises también va pegada a la costa, `through: { any: [{ place.water: true }, { place.terrain: coast }] }`; un carro solo por camino: `through: { trip.connections: road }`.
- `when` / `unless` (**Solo si** / **Salvo si** en la aplicación Packs): **cuándo se puede elegir**, visto donde está el grupo. Si no, sale desactivada en el panel del viaje, diciendo por qué. La barca de las Marcas Grises solo se coge en la orilla o en un transbordador: `when: { any: [{ place.water: true }, { place.terrain: coast }, { place.tags: ferry }] }`; un caballo, no con nieve: `unless: { trip.weather: snow }`.

Un valor del día también puede bloquear una (`blocks: [modes.horse]`, abajo): no se puede elegir, y un grupo que ya viaja así se detiene hasta que cambie.

### Lo que lleva el grupo

En las reglas no hay provisiones: la comida, el agua, las antorchas, el forraje… son cosa del sistema, como él las juegue. Un juego que las cuenta como simples números las hace **valores de la hoja del grupo** (`partySheet:`, una `kind: sheet` cuyos valores son de todo el grupo), con el `default` con el que empieza un viaje nuevo y sus límites; uno en el que cada personaje lleva su parte las hace **objetos** ([Personajes](#personajes), abajo). En los dos casos salen en el viaje (la ficha del grupo, la de cada personaje), donde el jugador también puede cambiarlas a mano. **Nada las gasta por sí solo**: lo hacen las acciones, comprobaciones y tablas del sistema, con efectos (`party.values.food: -1`, `party.items.ration: -1`). Así dice un sistema cómo se come en su juego: una vez al día, al acampar, solo a caballo, nunca.

`min` y `max` acotan un valor. Un cambio que pasaría de uno se queda en él, el diario lo dice («Raciones no puede bajar de 0») y lo que viene después en ese momento lo ve en `trip.below` (o `trip.above`), por su nombre completo: los pasos siguientes de la misma acción y las comprobaciones `time.day-end` de ese día. Así se escribe «un día sin comida cansa al grupo»:

```yaml
kind: sheet # la del propio grupo
id: party
values:
  food: { name: Raciones, default: 6, min: 0 }
  water: { name: Odres, default: 3, min: 0, max: 6 } # no se pueden llevar más de 6
# … y en las reglas de viaje:
# checks:
#   - { event: HUNGRY, at: time.day-end, when: { trip.below: party.values.food }, effects: { party.stats.fatigue: 1 } }
```

Sin `min`, un valor puede quedar en negativo (una deuda, por ejemplo).

### Valores del día

**values** son los valores del día que declara este sistema, cada uno con un `name` para los jugadores y lo que **bloquea** mientras se cumple: `travel.move` (seguir avanzando), una de las acciones del sistema (`actions.camp`, `actions.forage`…) o una forma de viajar (`modes.horse`). Lo pone el resultado de una tabla (`set: { lost: true }`), un estado del clima o el paso de una acción; se mantiene hasta que acaba el día, y al día siguiente las tablas lo leen como `yesterday.lost`.

```yaml
values:
  lost: { name: Perdidos, blocks: [travel.move] } # lo pone la tabla de perderse
  snowbound: { name: Nieve profunda, blocks: [modes.horse] } # lo pone la nieve
  mutiny: { name: Los porteadores se niegan a marchar, blocks: [travel.move, actions.forage] }
```

Los botones bloqueados siguen visibles, desactivados, y dicen por qué con el nombre del valor («Perdidos: no es posible el resto del día»). Un sistema que no declara `values` no tiene ninguno. Los valores que no bloquean nada también sirven: las condiciones los leen (`unless: { mutiny: true }`), igual que leen los valores `…Modifier` e `…Impossible` del [apartado 4](#4-resultados-que-entiende-el-viaje).

### Acciones

**actions** son lo que hace el grupo, solo las que declara el sistema. Marchar, acampar y descansar son acciones como cualquier otra: un id, condiciones, pasos; el panel del viaje muestra cada una como un botón, con su `name` (y su `description` como ayuda). Un sistema sin `camp` no acampa, y **un sistema sin una acción que mueva no se mueve**: no hay nada integrado.

**Marchar también es una acción.** Lo que mueve al grupo es el paso `travel.move`: por la ruta mientras pasa el tiempo, minuto a minuto, **mientras se cumplan el `when` / `unless` de la acción** (se comprueban por el camino: se para en cuanto dejan de cumplirse, y lo dice el diario), hasta el destino (`travel.move: destination`), el siguiente lugar (`place`) o un número de casillas (`3`). Una marcha sin `when` marcha siempre que nada más lo impida, de día y de noche; de día durante 8 horas es `when: { time.hour: { gte: 6, lt: 20 }, trip.marched: { lt: '{{system.hoursPerDay}}' } }`, o con las partes del día del calendario, `time.tags: { not: dark }`. Su id es del sistema: un barco puede `sail`, una caravana `ride`.

**Hasta dónde es un parámetro.** Una acción puede declarar `params`, cada uno con sus `choices` (la primera es la de por defecto, salvo que `default` diga otra); sus pasos y condiciones leen la elegida como `{{params.<id>}}`. Su botón ofrece las opciones a su lado (_Marchar_ · hasta el destino / una casilla), un paso `do:` las da con `with:`, y también `travel.onward`. Una opción puede llevar un nombre que mostrar (`{ id: 3, name: Three hexes }`, traducido en los `locales/` del pack).

**Cuando el viaje sigue por sí solo** (el reloj del mundo avanzando con un viaje en marcha, una orden de viajar), hace la acción que nombra `travel.onward`, con sus parámetros, siempre que puede, y espera (con la parada) mientras no puede: `onward: { do: actions.march, with: { until: destination } }`. Sin él, el viaje solo espera.

**Una comprobación detiene un movimiento por el camino** cuando necesita al jugador: el movimiento sigue **en curso**, y **Seguir** (en el panel del viaje) sigue con él: el resto del movimiento y después los pasos que van tras él. Hacer otra acción o esperar lo deja.

Un sistema puede marchar de día o, tras una marcha nocturna, a la luz de las antorchas hasta medianoche; la marcha nocturna enciende las antorchas y hace la propia marcha:

```yaml
values:
  torchlit: { name: A la luz de las antorchas }
actions:
  march:
    params: { until: { choices: [destination, place, 3] } }
    when:
      {
        any:
          [
            { time.hour: { gte: 6, lt: 20 }, trip.marched: { lt: '{{system.hoursPerDay}}' } },
            { today.torchlit: true },
          ],
      }
    do: [{ travel.move: '{{params.until}}' }]
  night-march:
    when: { time.hour: { gte: 20 } }
    do: [{ set: { torchlit: true } }, { effects: { party.stats.fatigue: 1 } }, { do: actions.march }]
… # el resto de las reglas de viaje
```

Cuándo se puede pulsar el botón:

- `when` / `unless`: condiciones (como las de una tabla) sobre los datos del viaje, los valores de hoy y el grupo. Las Marcas Grises buscan comida `unless: { trip.weather: storm }` y solo acampan `when: { party.items.ration.count: { gte: 1 }, party.stats.fatigue: { lt: 10 } }`. Si no se cumplen, el botón se desactiva y dice por qué.
- El día y la noche en esas condiciones son los del sistema: la hora (`time.hour: { gte: 6, lt: 20 }`) o las partes del día de su calendario (`time.part: night`, `time.tags: dark`). Un sistema puede descansar, buscar comida y forzar la marcha solo de día, así no se puede saltar la noche descansando, y marchar de noche solo tras una marcha nocturna.
- `needs`: una condición que se mira después de esas dos, para lo que el jugador puede arreglar. Sin ella el botón sigue a la vista, desactivado, diciendo por qué, incluso con `hideWhenUnavailable`: `needs: { any: [{ acting: { exists: true } }, { party.members: { exists: false } }] }` pide que haya alguien elegido para actuar, si el grupo tiene personajes.
- ¿`needs` o `nothing`? `needs` avisa antes de gastar nada: va bien para lo que el jugador puede ver, como el terreno. `nothing` lo dice después de gastar el tiempo, con las palabras del sistema, donde no se aplicó ninguna comprobación de la acción: va bien cuando no encontrar es la noticia, o cuando un botón desactivado delataría un secreto.
- `oncePerDay: true`: una vez al día.
- `follows: actions.strike` (o una lista): solo **justo después** de una de esas, como quien la hizo y con sus parámetros del mismo nombre (el enemigo al que golpeó), hasta que el jugador hace cualquier otra cosa. Es una opción ofrecida junto a lo que hizo esa acción, nunca una pregunta que la detenga: más daño a un precio cuando un golpe acierta, llevarse lo que encontró una búsqueda. En un combate no gasta turno, y el combate sigue sin ella. Su `when` lee lo que dejó esa acción (un valor que puso: `acting.values.landed: 1`). _Rematar el golpe_ de Core, _Rematarlo_ de las Marcas Grises.
- Un valor del día que la `blocks` (arriba).

Un botón que no se puede pulsar sigue visible, desactivado, diciendo por qué, así los botones no cambian de sitio. `hideWhenUnavailable: true` lo oculta en cambio mientras no se puede hacer: para acciones que solo tienen sentido de vez en cuando, como el rito de las Marcas Grises (en un santuario con la Luna Ascua llena), convencer a los mercenarios (solo mientras se niegan) o la marcha nocturna (solo de noche).

**Grupos de botones.** `groups:` en las reglas de viaje nombra grupos en los que se muestran los botones, bajo sus nombres, en el orden declarado; una acción entra en uno con `group: groups.<id>`. Las acciones sin grupo quedan como están: las que mueven primero, el resto al final.

```yaml
kind: travel-rules
id: grouped
groups:
  time: { name: Time, description: What passes the time where the party stands. }
actions:
  march: { do: [{ travel.move: destination }] }
  rest: { group: groups.time, do: [{ time: 120 }] }
  camp: { group: groups.time, do: [{ time: '06:00' }] }
… # el resto de las reglas de viaje
```

**Acciones que hace el propio sistema.** Con `on:` una acción no es un botón: el sistema la hace en ese momento, si se cumplen su `when` / `unless`. Los momentos son una hora (`on: '06:00'`, al dar esa hora) o una parte del día del calendario (`on: time.part.morning`, al empezar), marchando, esperando o dormidos en el campamento, `trip.place-enter` (al entrar en cada casilla), `time.day-end` (al acabar cada día, se acampe o no), otra acción (justo al empezar esa acción: `on: actions.camp`), el final de una acción (cuando acaban sus pasos: `on: actions.forage.done`), una comprobación (justo después de resolverse, tras **Continuar** si pausó: `on: checks.WEATHER_CHECK_REQUIRED`; _Un alba de tormenta_ de las Marcas Grises lee el clima recién tirado, y las siguientes comprobaciones de esa alba ven lo que cambió) o un momento del mundo (más abajo: `on: world.turn`, `on: world.clocks.<id>.full`), o varios en una lista (`on: [time.part.morning, trip.place-enter]`). Va antes de las comprobaciones de ese momento, así que ven lo que cambió; sus condiciones ven qué momento es como `trip.moment`, y en `time.day-end` la acción en curso como `trip.doing` (`trip.doing: camp`).

**Para cada miembro.** Con `for: party.members` junto a `on:`, el sistema la hace una vez por cada personaje del grupo, uno tras otro, actuando cada uno (`acting.*`), en lugar de una vez con quien actúe en ese momento; su `when` / `unless` se lee para cada uno, así que puede llegar solo a algunos. Tras un combate, por ejemplo, se revisa la armadura de cada compañero, fuera de quien fuera el turno cuando acabó: **Revisar la malla** de las Marcas Grises (`on: encounter.end`). **Recuperarse** de Core (`on: actions.rest.done`) devuelve 1 de salud a cada uno que sigue en pie tras un descanso. Un grupo jugado como un todo (sin personajes) la hace una vez.

```yaml
actions:
  eat: { on: time.day-end, do: [{ effects: { party.values.food: -1 } }] }
  feed-horses: # solo yendo a caballo
    on: time.day-end
    when: { trip.mode: horse }
    do: [{ effects: { party.values.fodder: -1 } }]
```

**Lo que hace una acción** es una lista de **pasos** (`do`), en orden. Cada paso hace una cosa, y solo si se cumple su propio `when` / `unless`:

| Paso                                  | Lo que hace                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `time: 180`                           | Pasan tres horas. `time: '14:00'` o una parte del día del calendario (`time: time.meal.luncheon`): hasta que vuelva a llegar. Los momentos del camino suceden, y cada día que acaba por el camino acaba con sus acciones y comprobaciones de `time.day-end`.                                                                                                                                                                                                  |
| `travel.move: destination`            | Mueve al grupo por su ruta mientras pasa el tiempo y se cumplen el `when` / `unless` de la acción: hasta el destino, el siguiente `place` o un número de casillas (`3`), o lo que diga una variable (`'{{params.until}}'`). Una comprobación que necesita al jugador lo deja en curso (**Seguir** sigue con él).                                                                                                                                              |
| `travel.speed: 0.5`                   | El resto del movimiento de hoy va a media velocidad (`1.5`: más rápido).                                                                                                                                                                                                                                                                                                                                                                                      |
| `effects: { party.stats.fatigue: 1 }` | Cambia al grupo, como los efectos de una tabla. Un cambio que pasaría el `min` / `max` de un valor se queda en él, y los pasos siguientes lo ven en `trip.below` / `trip.above` por su nombre completo, y los valores nuevos (las características, la hoja y los objetos del grupo).                                                                                                                                                                          |
| `set: { lost: true }`                 | Fija valores del día que declara el sistema (`values`).                                                                                                                                                                                                                                                                                                                                                                                                       |
| `do: actions.forage`                  | Hace otra acción, si se cumplen sus condiciones (si no, no pasa nada). Con `with:`, sus parámetros: `{ do: actions.march, with: { until: place } }`.                                                                                                                                                                                                                                                                                                          |
| `roll: checks.ENCOUNTER`              | Tira ya una comprobación: todas las de ese evento cuyo `when` / `unless` se cumplan, tengan el `at` que tengan. Los pasos siguientes esperan a que se resuelva, y ven su resultado. `roll: table.ruins` (o `generator.`, `oracle.`, `deck.`, la de otro pack `core/table.twists`) tira eso en su lugar, sin comprobación ni binding: su resultado va al diario con su nombre, su `set` y sus `effects` llegan al viaje, y una entrada con `pause` lo detiene. |
| `travel.advance: 1`                   | Avanza al grupo tantas casillas por su ruta de golpe, sin que pase el tiempo: cada casilla se entra como marchando (sus comprobaciones `trip.place-enter`, su visita, los totales del viaje); se detiene en el destino, en un paso que no puede tomar o en una comprobación. También una variable: `'{{party.stats.rank}}'`.                                                                                                                                  |
| `travel.mode: modes.boat`             | Viaja de otra forma desde ahora, si esa forma se puede elegir ahora (su `when` / `unless`, lo que la bloquea); la ruta se vuelve a planear para ella.                                                                                                                                                                                                                                                                                                         |
| `say: Los porteadores cantan`         | Escribe una línea propia del sistema en el diario; los `{{…}}` que lleve se leen en ese momento.                                                                                                                                                                                                                                                                                                                                                              |
| `pause: true`                         | El viaje espera ahí hasta que el jugador pulse **Continuar** (con un texto, lo dice); luego sigue el resto.                                                                                                                                                                                                                                                                                                                                                   |
| `ask: params.how`                     | El viaje espera a que el jugador elija una opción de un parámetro de la acción; los pasos siguientes la leen (`when: { params.how: swim }`). Con el `most:` del parámetro, varias.                                                                                                                                                                                                                                                                            |
| `wait: { today.ferry: true }`         | Pasa el tiempo hasta que se cumpla la condición, como mucho hasta `limit:` (obligatorio: minutos, una hora o una parte del día).                                                                                                                                                                                                                                                                                                                              |

```yaml
actions:
  camp: # dormir hasta las 06:00; una noche bien comidos baja la fatiga
    do:
      - { time: '06:00' }
      - { unless: { trip.below: party.values.food }, effects: { party.stats.fatigue: -1 } }
  forced-march: # más rápido, cansa, y en marcha enseguida: hace la marcha
    name: Marcha forzada
    when: { party.stats.fatigue: { lt: 2 } } # solo con el grupo descansado
    do:
      - { travel.speed: 1.5 }
      - { effects: { party.stats.fatigue: 1 } }
      - { do: actions.march, with: { until: destination } }
  keep-watch: # un paso que tira y luego un paso con condición
    do: [{ roll: checks.NIGHT_WATCH }, { unless: { party.stats.morale: { gte: 1 } }, time: 60 }]
```

Lo que **tira** una acción son las comprobaciones con `at: actions.<su id>` (las de acampar: `at: actions.camp`), que se tiran antes de sus pasos. `nothing` es lo que dice el diario cuando ninguna se aplica donde está el grupo (`nothing: 'no hay nada que buscar en {terrain}'`, con `{terrain}` el terreno de la casilla); sin él, el diario dice que allí no se tira ninguna de sus tiradas. En los formularios de la aplicación Packs cada paso se escribe igual, una casilla por paso, con sugerencias. Todos los pasos, con ejemplos y un sistema entero que los usa: [Acciones y pasos](../technical/10-actions-and-steps.md). Las Marcas Grises lo usan todo: mira [su acampada, descanso y búsqueda de comida](../bundled/02-grey-marches.md).

**La parada.** `travel: { halt: { at: '20:00', do: actions.camp } }` dice qué hace el grupo cuando no puede marchar mientras el tiempo avanza solo (el reloj del mundo, **Esperar para seguir**, una orden de viajar mientras no se puede hacer su forma de seguir): desde ese momento (una hora o una parte del día, `at: time.part.night`) hasta que acaba el día, un grupo que no está marchando hace esa acción, una vez al día. Si la acción no se puede hacer (la bloquea un valor o no se cumplen su `when` / `unless`), el diario dice por qué y el tiempo pasa sin ella, hasta que el viaje pueda seguir. Sin parada, el grupo simplemente espera.

### Viajes por movimientos

Algunos juegos no marchan hora a hora: un viaje se hace de **movimientos**, cada uno acerca al grupo un tanto, y llegar puede pedir una tirada. El paso `travel.advance` es ese avance: el grupo avanza por su ruta tantas casillas (o tramos de un camino, en la app Viajes) como diga, de golpe.

- **Sin marchar**: no declares ninguna acción con un paso `travel.move`, y solo los movimientos hacen avanzar al grupo.
- **Un movimiento**: una acción cuyos pasos pasan tiempo, gastan lo que lleva el grupo y avanzan (`do: [{ time: 240 }, { effects: { party.values.food: -1 } }, { travel.advance: 1 }]`); con una comprobación (`roll:` o `at:` su id) cuya tabla decide cómo fue.
- **Un avance que depende de algo**: `travel.advance: '{{party.stats.rank}}'` avanza tantos tramos como una característica; un paso con `when` solo avanza con un buen resultado del día (`when: { today.made-way: true }`, que fija la tabla del movimiento).
- **Llegar con una tirada**: el último tramo es un terreno que solo es `passable` con un valor del día (`passable: { when: { reached: true } }`), que fija una acción cuya tabla tira por ello; luego el `travel.advance: 1` de esa acción mete al grupo.

```yaml
actions: # ninguna acción se mueve por la ruta: solo los movimientos hacen avanzar al grupo
  press-on:
    name: Seguir adelante
    description: 'Medio día de camino: una ración, y un tramo más cerca.'
    do:
      - { time: 360 }
      - { effects: { party.items.ration: -1 } }
      - { travel.advance: 1 }
… # el resto de las reglas de viaje
```

El **Ir con un carretero** de las Marcas Grises lo usa en el camino.

### Comprobaciones

**checks** son lo que tira el viaje, y cuándo. Cada una tiene un `event` (el nombre que quieras: los bindings lo usan para elegir su tabla), un `name` y una `description` para los jugadores (se ven en el panel del viaje y el diario en lugar del evento; se traducen en `locales/`, mira [Traducciones](../packs/23-translations.md#reglas-calendarios-clima-y-modos-de-tirada)) y un `at`:

- una hora o una parte del día del calendario: `at: '06:00'`, `at: time.part.morning`, al llegar, marchando, esperando o dormidos en el campamento (el clima, perderse cada mañana); un viaje nuevo tiene los momentos de su primer minuto al marchar o esperar por primera vez;
- `trip.place-enter`: al entrar en cada casilla (encuentros, un peaje, un hito);
- `time.day-end`: al acabar cada día, después de las acciones `time.day-end` del sistema (el hambre). Ven `trip.below` / `trip.above`, lo que llegó a un límite ese día, y `trip.doing`, la acción en curso cuando acabó;
- una acción (`actions.<id>`): con esa acción, antes de sus pasos, que la esperan (`at: actions.camp`, `at: actions.rest`);
- el final de una acción (`actions.<id>.done`): cuando acaban sus pasos (buscar comida en las Marcas Grises, `at: actions.forage.done`, tras sus tres horas);
- otra comprobación (`checks.<evento>`): justo después de resolverse (`at: checks.WEATHER_CHECK_REQUIRED`);
- varios, en una lista: las Marcas Grises tiran encuentros `at: [trip.place-enter, actions.rest]`, y su condición distingue los dos con `trip.moment` (la tabla también lo ve);
- un momento del mundo (más abajo): `at: world.turn`, `at: world.clocks.<id>.full`;
- un momento de un combate, en un sistema cuyos combates van por turnos: `at: encounter.start`, `encounter.round`, `encounter.turn`, `encounter.end` ([Combates por turnos](../technical/07-kinds.md#sistemas)), o los de otro tipo de escena, `encounter.chase.end` ([Otros tipos de escena](../technical/07-kinds.md#sistemas));
- cuando se va uno de los presentes, en un sistema con bestiario: `at: present.leave`, actuando el que se va ([Bestiarios](../technical/07-kinds.md#bestiarios));
- una condición al cumplirse (más abajo): `at: { when: { world.clocks.the-siege: { gte: 6 } } }`, una vez, al cumplirse;
- ninguno: solo la tira el `roll:` de un paso.

**Momentos del mundo.** Que se llene un reloj de progreso de la campaña es un momento que oye el viaje en marcha en ella: `world.clocks.<id>.full`, para el `on:` de una acción o el `at:` de una comprobación. Un reloj que declara el sistema (`clocks:` en `kind: system`) se nombra por el id que declara; uno hecho a mano en el panel Mundo, por su nombre en minúsculas con guiones (_The Wyrm wakes_ es `world.clocks.the-wyrm-wakes.full`), que la aplicación Packs no puede comprobar (avisa de que el sistema no declara ese reloj). Lo llene lo que lo llene, el viaje lo oye:

- lo que hizo el viaje (los `effects` de una comprobación o de una tabla, el turno de una facción que tocaba por el camino): en cuanto acaba el paso que lo llenó (una espera larga o una noche en el campamento acaban primero, y luego llega el momento);
- una mano en el panel Mundo, una tabla tirada a mano, un turno del mundo, en la aplicación donde se juega el viaje: al momento;
- lo mismo en otra aplicación (la aplicación Campaña, otro mapa de la campaña mientras el viaje se juega en la aplicación Viajes): en el siguiente paso del viaje, antes de lo que haga.

El diario lo dice primero (**En el mundo: se llenó La Sierpe despierta**), y luego ocurren sus acciones y comprobaciones, donde está el grupo, viendo `trip.moment: world.clocks.<id>.full`; si llena otro reloj, también se oye (diez seguidos como mucho). Solo lo oye el viaje en marcha en la campaña (uno cada vez); un reloj que se llena sin ningún viaje en marcha no lo oye nadie. _La Sierpe despierta_ de las Marcas Grises (`on: world.clocks.the-greywood-wyrm-wakes.full`) sube el pavor de cada compañero cuando las luces embrujadas llenan el reloj de la Sierpe, y detiene el viaje dentro del Bosque Gris.

**Turnos del mundo.** Un turno del mundo de la campaña (el turno de cada facción, y luego las reacciones del mundo a él) también es un momento del mundo: `world.turn`, para el `on:` de una acción o el `at:` de una comprobación, que se oye como se oye un reloj al llenarse, lo traiga lo que lo traiga (un turno que toca al avanzar el tiempo, **Turno del mundo** a mano, otra aplicación, el propio viaje). El diario del viaje cuenta cada turno que se juega mientras sigue: **Turno del mundo:** y lo que hizo cada facción. Un paso trae uno: `do: world.turn` (no lleva `with:`). Las reglas de viaje no conocen el mundo, así que la aplicación en la que se juega el viaje juega el turno en el mundo de la campaña, como uno que toca con el tiempo; sin una campaña cuyo sistema declare facciones no hay turno que jugar, y el diario dice **Turno del mundo: no pasa nada**. Un turno oído que trae otro (`on: world.turn` que hace `do: world.turn`) se rechaza al cargar el pack, y la aplicación Packs avisa de un `on: world.turn` en un sistema sin facciones. _Llevar las noticias_ de las Marcas Grises (en un pueblo con mercado, una vez por viaje) trae uno; su _Noticias del camino_ los oye todos.

**Momentos escritos como condiciones** (reacciones). Algunas cosas pasan una vez, cuando algo se hace cierto, sea lo que sea lo que lo hizo cierto: _cuando la moral llega a 0, los mercenarios desertan_. Escribe el momento como una condición, `on: { when: { party.values.morale: { lte: 0 } } }` (también con `unless`), en el `on:` de una acción o el `at:` de una comprobación, solo o en una lista junto a momentos con nombre (`at: [time.part.morning, { when: … }]`). Llega **una vez, al cumplirse la condición**, y otra solo después de que haya dejado de cumplirse: cuenta una tabla que baja la moral, una acción, una mano en la ficha del grupo, el turno de una facción. Se mira tras cada cambio del viaje, leyendo lo que ven las tablas (el viaje, la casilla, la hora, el grupo, los personajes, los relojes del mundo), y lo que llega se juega allí mismo, como las acciones y comprobaciones de cualquier momento (una pausa detiene el viaje). Lo que ya se cumple al empezar un viaje llega en su primer paso (un viaje que empieza con moral 0 ve desertar a sus mercenarios); un viaje guardado antes de que existieran las reacciones toma lo que se cumple la próxima vez que se juega como ya visto. Con `for: party.members`, se mira para cada miembro, leído con ese miembro como `acting` (`on: { when: { acting.values.health: { lte: 0 } }, for: party.members }`), y se juega con él actuando (el diario dice _Por Mara, entra en juego una regla del sistema_), cada miembro una vez. Las reacciones que se desencadenan unas a otras (directamente o en cadena) se paran tras 10 seguidas, con una línea en el diario. Que se llene un reloj (`world.clocks.<id>.full`, arriba) es un caso de esto, que se oye aunque se llene fuera del viaje. **Un estado no es una reacción**: lo que deba cumplirse todo el rato (sobrecargado, agotado) es un estado de la hoja con `when:` ([Hojas](../technical/07-kinds.md#hojas)); una reacción es para algo que pasa. Las Marcas Grises: los mercenarios desertan cuando la moral llega a 0, un compañero cae cuando su salud llega a 0 (`for: party.members`), y se saca un presagio cuando el reloj de la Sierpe llega a 4 (`at: [time.part.morning, { when: { world.clocks.the-greywood-wyrm-wakes: { gte: 4 } } }]`); la _Desesperación_ de Core detiene el viaje cuando la moral llega a 0.

**Cada vez que se pierde o se gana un valor.** Algunas cosas no pasan una vez sino cada vez: _siempre que pierdas Cordura, haz una prueba de Fortaleza_. Escribe `lost:` (o `gained:`) y el valor por su nombre completo en lugar de una condición: `on: { lost: acting.values.sanity, for: party.members }`. Llega **cada vez que ese valor baja** (o, con `gained:`, sube), lo cambie lo que lo cambie (un efecto, un resultado, un daño, un cambio a mano en la ficha), en cada cambio, sin necesidad de dejar de cumplirse antes; `when` / `unless` a su lado solo dicen mientras qué puede llegar, leídos justo tras el cambio (`on: { lost: acting.values.health, when: { acting.conditions: wounded }, for: party.members }`). Lo que vale un valor la primera vez que se ve (al empezar un viaje, al unirse un miembro) solo se anota, así que entonces no llega nada. Varios valores cambiados a la vez llegan uno tras otro. Las _Lecciones duras_ de Core dan a un miembro Herido 1 de experiencia cada vez que pierde salud; _El miedo prende_ de las Marcas Grises tira el temple de un compañero contra su pavor cada vez que crece.

`when` / `unless` deciden dónde y cuándo se aplica, con las mismas [condiciones](../technical/08-conditions.md) que las tablas; `connections` son los caminos o ríos del tramo (el que acabas de recorrer al entrar en una casilla, el que tienes por delante en un momento del día y al acampar).

```yaml
checks:
  - {
      event: LOST,
      name: Perderse,
      at: time.part.morning,
      unless: { trip.connections: [road, river] },
    }
  - event: ENCOUNTER
    at: [trip.place-enter, actions.rest]
    when:
      {
        any:
          [
            { trip.moment: trip.place-enter, danger: { gte: 1 } },
            { trip.moment: actions.rest, danger: { gte: 3 } },
          ],
      }
  - { event: SHRINE, at: trip.place-enter, when: { place.tags: shrine }, pause: true } # espera a Continuar
  - {
      event: HUNGRY,
      at: time.day-end,
      when: { trip.below: party.values.food },
      effects: { party.stats.fatigue: 1 },
    }
```

Una comprobación puede tener **sus propios efectos**: sin tabla, simplemente los aplica, que es como un sistema escribe sus reglas como datos («un día sin comida suficiente: fatiga +1»). Una comprobación sin tabla ni efectos solo se apunta en el diario. `pause: true` la tira (si una tabla la resuelve) y luego detiene el viaje hasta **Continuar**, para que describas el lugar, la resuelvas tú o decidas algo: **solo `pause: true` detiene el viaje**, con tabla o sin ella (un lugar señalado que describir: `pause: true` y sin tabla). Esperar con el reloj del mundo (Mapa → [Reloj del mundo](../map/12-world.md#con-un-viaje-en-marcha)) también las tira (y hace las acciones con `on:`): cada momento al llegar, las de la acción de la parada desde su momento, `time.day-end` al acabar cada día.

### Bindings, características y lecturas

Los **bindings** (`kind: bindings`) son la otra mitad del sistema:

- `on` conecta cada comprobación, por su evento, con lo que la responde: `resolve:` una tabla, oráculo, generador o mazo del pack (o de otro pack, por su id completo: `core/weather`), o `weather:` un [modelo de clima](#clima-con-inercia). `context` añade valores solo para esa comprobación, y gana a todo lo demás: la misma tabla de encuentros responde de día y de noche con `context: { timeOfDay: night }` en la comprobación de acampar, y un oráculo recibe su pregunta como `context: { odds: likely }`. **Las comprobaciones sin binding** se apuntan en el diario (con sus efectos, si tienen), y detienen el viaje hasta **Continuar** solo si dicen `pause: true`: los hitos de las Marcas Grises.
- `stats` son los números del grupo, que aparecen en el panel del viaje, donde los pones al empezar y los cambias mientras juegas. Las aplicaciones no se inventan ninguno: cada sistema declara los suyos, con un `name`, una `description` (su ayuda en el panel del viaje), un valor inicial (`default`) y, si los tiene, `min` y `max` (la fatiga nunca baja de 0). Las tablas los leen por su nombre completo, `{{party.stats.charisma}}` (también se lee la clave sola, `{{charisma}}`, pero un dato con el mismo nombre la tapa). Las Marcas Grises declaran Carisma, Supervivencia, Orientación y Moral; las reglas genéricas no tienen ninguno (la Moral de su grupo es un valor de su hoja de grupo). Una tabla puede cambiar uno que nadie declaró (`effects: { party.stats.hirelings: 1 }`): funciona y aparece con su clave, pero el pack recibe un aviso, así que declara todas las características que cambian sus tablas.
- `reads` da nombre a los demás valores que leen las tablas del sistema y que nadie más nombra: un valor del mapa (`danger`, `icon.guards`, `token.fare`), el contexto de los bindings (`timeOfDay`) o los valores del día que ponen las tablas (`fordModifier`). Con un `name` y una `description` cada uno, el panel de tirada los muestra por su nombre, con lo que son en su ayuda: `reads: { icon.guards: { name: Guardias, description: Cuántos guardias vigilan las puertas. } }`. Los valores que dan los mapas y los viajes (terreno, estación, fiestas…) ya tienen nombre en las aplicaciones.

```yaml
kind: bindings
id: default
on:
  NIGHT: { resolve: table.encounters, context: { timeOfDay: night } }
  FORD: { resolve: oracle.ford, context: { odds: even } } # un oráculo y su pregunta
stats:
  morale:
    {
      name: Moral,
      description: Baja con el hambre y las malas noticias.,
      default: 2,
      min: -3,
      max: 3,
    }
reads:
  danger: { name: Peligro, description: Lo peligrosa que es la casilla. }
```

### Nombrar el sistema

Las reglas de viaje y los bindings bastan para un sistema con el nombre de su pack. Un `kind: system` lo dice en un solo sitio, con lo demás que trae: su calendario, los modelos de clima que usan sus bindings, tablas de otros packs (packs de los que depende) y mapas de ejemplo para jugarlo (`maps:`, ficheros de mapa del pack, que Mapa lista en **Mapas → Mapas de ejemplo**; `startMaps:`, de los que parten los nuevos). Un pack puede declarar varios, p. ej. una variante de invierno con sus propias reglas de viaje: En la aplicación Packs, el **Resumen** del sistema lo escribe con un formulario.

```yaml
kind: system
id: default # se elige por el id del pack
name: Dark Woods
travel: travel-rules.default
bindings: bindings.default
---
kind: system
id: winter # se elige como <pack>/winter
name: Dark Woods in winter
travel: travel-rules.winter # otro kind: travel-rules, con id: winter
bindings: bindings.default
```

Todas las claves están en [Packs](../technical/07-kinds.md#sistemas).

### Personajes

Un sistema puede jugar su grupo como un todo (sus características y su hoja son las del grupo) o personaje a personaje, o las dos cosas. Para los personajes, declara una **hoja** (`kind: sheet`: sus valores con límites, sus estados y lo que bloquea cada uno, los tipos de relación que tienen) y la nombra en su sistema (`sheet: sheet.companion`). Los viajes tienen entonces una sección **Personajes**: añádelos, elige quién actúa, cambia sus valores.

Luego los bindings dicen qué toma el grupo de ellos:

- **Características que salen de las suyas:** `navigation: { name: Orientación, from: { max: pathfinding } }` es el mejor Rastreo de ellos; `min` el peor, `sum` el de todos juntos, `count: true` cuántos son; `when` / `unless` dejan fuera a algunos (`count: true, unless: { conditions: wounded }`: los que no están heridos). Sin personajes la característica se guarda como siempre, así que el mismo sistema se juega de las dos formas.
- **El que elija el jugador:** `charisma: { from: { pick: charisma } }` es el Carisma de un personaje, el elegido en **Tira** del viaje (el mejor por defecto); **Preguntar en cada tirada** hace que cada comprobación en una tabla espere a la elección.
- **Valores de la hoja del propio grupo:** con `partySheet:` en el sistema, una hoja para el grupo en sí (moral, fatiga…, viaje quien viaje), `morale: { from: { party: morale } }` es ese valor: los efectos sobre la característica cambian la hoja, dentro de sus límites.
- **Lo que llevan:** objetos ([Objetos](../packs/08-items.md)): `party.items.ration` son los del propio grupo y los de sus personajes juntos; lo que come el viaje (`party.items.ration: -3`) se quita primero de los del grupo y luego de ellos, y lo que encuentra se les da a ellos, repartido como diga su hoja (`items: { share: even }`, por defecto: de quien más lleve; `share: order` para empezar por el primero). Un personaje nuevo lleva lo que diga el `items.start` de su hoja (`start: { ration: 2 }`).

- **Roles de viaje:** `roles: { guide: { name: Guía }, lookout: { name: Vigía } }`: en un viaje el jugador da cada uno a un personaje, y las comprobaciones y tablas leen a quien lo tiene, `roles.guide.values.pathfinding: { gte: 2 }`; un paso hace que quien lo tiene haga una acción, actuando en ella, `{ do: actions.keep-watch, by: roles.lookout }` ([La hace otro](../technical/10-actions-and-steps.md#la-hace-otro-by)).

Los efectos llegan a ellos: `party.members.values.health: 1` (todos los personajes), `acting.conditions.wounded: true` (el que actúa), `roles.lookout.values.health: -1` (quien tenga un rol), `characters.kael.values.health: -1` (uno). Las condiciones leen `party.members: kael`, `acting.values.survival: { gte: 2 }`, `characters.kael.conditions: wounded`.

**Las relaciones** unen a un personaje con otro, un lugar, una región o una casilla (los tipos de la hoja: un vínculo, un hogar…). Allí donde va el grupo, `place.related` dice quién está unido a la casilla (ella, su región o un lugar en ella) y `place.relations.home` quién lo tiene por hogar: una comprobación `when: { place.relations.home: { exists: true } }, unless: { from.relations.home: { exists: true } }` sale cuando el grupo llega a casa.

```yaml
kind: sheet
id: companion
name: Compañero
values:
  survival: { name: Supervivencia, default: 1, min: 0, max: 5 }
  health: { name: Salud, default: 3, min: 0, max: 3 }
  rations: { name: Raciones, default: 2, min: 0, max: 6 }
conditions:
  wounded: { name: Herido, blocks: [actions.forced-march] }
```

Las Marcas Grises juegan así su Compañía: Supervivencia del mejor de los que no están heridos, Sigilo del más torpe, una ración por boca de lo que llevan, una noche bien comidos que cura a todos, un vado que tuerce el tobillo de quien guía el cruce, **Curar a los heridos** a cargo de un compañero con Supervivencia 2 o más que elijas, un guía y un vigía que hace la guardia nocturna, y En casa cuando el grupo llega al hogar de un compañero ([Las Marcas Grises](../bundled/02-grey-marches.md)). Todas las claves están en [Hojas](../technical/07-kinds.md#hojas).

### Facciones

Los poderes del mundo del sistema son **facciones** (`kind: factions`, nombradas con `factions:` en su sistema): cada una, un personaje de una hoja (fuerza, reputación…) con tierras en un mapa. En cada turno del mundo (a mano, o cada pocos días del reloj del mundo) cada una tira una tabla de turno cuyos efectos la cambian a ella (`faction.values.strength: 1`, `faction.territory: 1`), a otra (`factions.the-vale.values.strength: -1`) o un reloj de progreso (`world.clocks.the-iron-clans-march: 1`). Cualquier tabla las lee: `factions.iron-clans.values.strength`, `place.faction: the-vale` (la patrulla de las Marcas Grises recorre las tierras que tenga el Valle). Todas las claves: [Facciones](../technical/07-kinds.md#facciones).

### Relojes de progreso

Un sistema puede declarar los **relojes de progreso** con los que empieza su mundo (`kind: clocks`, nombrados con `clocks:` en su sistema): cada uno con sus segmentos, por dónde empieza y qué es de él una vez lleno. Los efectos los llenan desde cualquier sitio (un encuentro de un viaje, el turno de una facción: `world.clocks.the-greywood-wyrm-wakes: 1`), las condiciones los leen (`world.clocks.the-greywood-wyrm-wakes: { gte: 6 }`), y una vez llenos se quedan llenos, vuelven a empezar o desaparecen (`then`). Todas las claves: [Relojes de progreso](../technical/07-kinds.md#relojes-de-progreso).

### Las reglas del mundo

Lo que el mundo hace por sí solo son sus **reacciones** (`kind: world`, nombradas con `world:` en su sistema), escritas como las acciones de un viaje: en un momento del mundo (`world.turn`, tras cada turno del mundo; `world.clocks.<id>.full`, al llenarse un reloj) o al pasar a cumplirse una condición (`{ when: { factions.fort-keld.values.strength: { lte: 0 } } }`, `{ when: { world.events: market-day } }`), con pasos que dicen una línea en la cronología, tiran una tabla (`roll: table.wyrm-wakes`), cambian facciones y relojes (la marcha de los Clanes de Hierro acerca el motín de Fort Keld), o traen otra reacción o un turno del mundo (`do: world.turn`). Se juegan allí donde se mueva el mundo, haya o no un viaje en marcha; el viaje también oye llenarse un reloj. Todas las claves: [Las reglas del mundo](../technical/07-kinds.md#las-reglas-del-mundo); la pestaña [Mundo](../packs/11-world.md) de la aplicación Packs.

## 6. Un calendario propio

Los viajes cuentan los días con un calendario sencillo (cuatro estaciones de 90 días) salvo que el sistema nombre uno propio (`calendar:` en su `kind: system`, de su pack o de una dependencia, como el `core/default` de las reglas genéricas).

```yaml
kind: calendar
id: reckoning
name: El cómputo de las Marcas
startYear: 412
divisions: { watch: { every: 4 } }
months:
  - { id: thaw, name: Deshielo, days: 30, season: spring }
  - { id: highsun, name: Altosol, days: 30, season: summer }
  # …
weekdays: [{ id: moonday, name: Lunadía }, { id: ironday, name: Hierrodía }]
moons: [{ id: pale, name: la Luna Pálida, cycle: 28 }]
holidays: [{ id: midsummer, name: Pleno Verano, month: highsun, day: 15 }]
```

- **divisions** del día, si el sistema quiere alguna (comidas, guardias…, cada una con sus partes o `every` N horas): mira [Calendarios](../technical/07-kinds.md#calendarios).
- **months** en orden, con sus días y su **season** (de aquí salen las estaciones en que puede empezar un viaje); **weekdays**, **moons** (un ciclo en días y un `offset` opcional), **holidays** (un mes y un día), el **startYear** y, si quieres, `start: { month, day }` para el primer día.
- El panel del viaje muestra la fecha («Lunadía, 1 de Deshielo, año 412»), las fases de las lunas y las fiestas del día.
- Las tablas y comprobaciones ven `month`, `year`, `weekday`, `moons.<id>` (`new`, `waxing`, `full` o `waning`) y `holidays` (una lista): `when: { time.moons.ember: full }`, `when: { time.holidays: midsummer }`.

El `calendar.yaml` de las Marcas Grises es un ejemplo completo.

### Clima con inercia

_Una estación también puede ser una flor hexagonal: 19 casillas por las que el clima deriva con 2d6, mira [Modelos de clima](../technical/07-kinds.md#modelos-de-clima)._

Una tabla de clima tira cada día de nuevo. Para un clima que dura —lluvia que se instala, tormentas que pasan—, un pack puede tener un **modelo de clima** (`kind: weather`) y ligar a él la comprobación del clima con `weather:` en lugar de `resolve:`:

```yaml
kind: weather
id: sky
states:
  clear: { name: Cielo despejado }
  rain: { name: Lluvia constante, set: { fordModifier: -1 } }
  storm: { name: 'Tormenta: nadie viaja', set: { fordImpossible: true } }
seasons:
  spring:
    start: clear # o pesos: { clear: 2, rain: 1 }
    next: # según el clima de hoy, cuán probable es cada tipo mañana
      clear: { clear: 3, rain: 1 }
      rain: { rain: 3, clear: 1, storm: 1 }
      storm: { rain: 1 }
---
kind: bindings
on:
  WEATHER_CHECK_REQUIRED: { weather: weather.sky }
```

- **states**: cada tipo de clima, con su nombre y los valores que da al día (como el `set` de una tabla); su id es lo que lee el `weather` de las reglas de viaje.
- **seasons**: por estación, dónde empieza el clima y, desde cada tipo, los pesos del día siguiente. Si la estación no tiene fila para el clima de ayer, se empieza de nuevo desde `start`.
- El diario muestra el clima del día por su nombre. En **Comprobaciones** de la aplicación Packs, elige el modelo bajo _Clima con inercia_.

El `sky.yaml` de las Marcas Grises es el ejemplo completo (sus tablas de `weather.yaml` siguen tirando el clima a mano, sin memoria).

## 7. Descubrir el mapa

Los bindings también pueden decir cómo se deciden las casillas vacías al viajar (el **Descubrir el mapa al viajar** de Mapa):

```yaml
kind: bindings
discover:
  terrain: { resolve: table.next-terrain } # el terreno de una casilla vacía
  contents: { resolve: table.hex-contents } # qué hay en una casilla, la primera vez que entras
  reveal: neighbors # o: entered (solo la casilla a la que entras), o pieces
on: { … }
```

- La tabla de **terreno** ve la casilla que pisas: `terrain`, sus etiquetas, campos y región, más `place` (la casilla que se decide) y la tierra que la rodea: `around.<terreno>` (cuántos de sus vecinas conocidas lo tienen), `common` (el más frecuente). Responde con `set: { terrain: hills }`; `set: { terrain: '{{common}}' }` hace crecer la tierra de alrededor, así lagos, bosques y cordilleras salen enteros en lugar de un mosaico; `when: { around.lake: { gte: 2 } }` junta el agua.
- **Un modelo de tierra en su lugar** (`kind: land`, [Modelos de tierra](../technical/07-kinds.md#modelos-de-tierra)): `terrain: { land: land.default }` decide cada casilla vacía con las filas de todas sus vecinas conocidas sumadas, sin tabla. El sistema tiene que listarlo (`land: [land.default]` en su `kind: system`).
- **Una tabla que pasa la decisión a un modelo:** una entrada con `set: { land: land.<id> }` (y sin `terrain`) deja que el modelo decida esa casilla. La tabla se queda con los casos especiales y el modelo con el resto; una entrada cuyo `when` lee la región le da a una región su propia tierra: `{ id: north, range: 1-6, when: { from.region: El Norte }, set: { land: land.north } }`. Un modelo que el sistema no lista no decide nada.
- La tabla de **contenido** ve la casilla a la que entras. Su texto se convierte en un punto de interés; `set: { poi: false }` significa que no hay nada que apuntar, `set: { poi: 'Un nombre' }` lo nombra de otra forma. `tags` (una o una lista) y `name` se escriben también en la casilla. Una entrada puede crear en su lugar un **lugar con una plantilla** (`effects: { place.pois.ruins: 1 }`, de los [catálogos de lugares](../technical/07-kinds.md#lugares) del sistema): el punto de interés es el de la plantilla (su nombre, texto, icono y campos, con `{{result}}` leyendo el texto de la entrada) y sus etiquetas van a la casilla, en vez de uno hecho con el texto.
- **Piezas en su lugar:** `piece: { resolve: table.next-piece, first: room, otherwise: dead-end }` y un mapa jugado **Por las salidas, pieza a pieza** coloca [piezas](../packs/25-pieces.md) en las casillas vacías: el `set: { piece: <id> }` de una tabla, que ve también `exit.kind`, `exit.tags`, `pieces.total` y `pieces.<id>`.
- Las características del grupo y los valores del día están en el contexto de ambas, como en las comprobaciones.

El `discovery.yaml` de las Marcas Grises es un ejemplo completo: un terreno que tiende a seguir, familias de tierras, un lugar señalado que solo se encuentra una vez, y al este de las Hollow Hills una entrada que pasa la decisión a su modelo de tierra (`land.yaml`).

## 8. Probarlo

1. En la aplicación Oráculo, tira cada tabla escribiendo valores en **Contexto** (terreno, estación…) para comprobar los resultados.
2. En la aplicación Viajes, elige tu sistema y abre **Jugar**: monta un camino corto con los terrenos y etiquetas que buscan tus comprobaciones, y viaja. El diario muestra cada comprobación y su resultado.
3. En un mapa: en Mapa, Jugar → **Con reglas**, elige tu pack como reglas, coloca al grupo y viaja.
4. Los problemas de las reglas de viaje o de los bindings aparecen en la página del pack, como los de cualquier otra definición.
