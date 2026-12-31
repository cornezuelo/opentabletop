# Tipos de definición

Un pack es una carpeta de ficheros YAML (o JSON). Cada fichero tiene una o varias **definiciones**, separadas por una línea con `---`, y cada definición dice qué es con `kind:`. Esta página enumera todos los tipos: para qué sirve cada uno, quién lo lee y cómo se escribe. Todos se comprueban al cargar el pack: un error aparece en **Problemas** de la aplicación Oráculo, con su fichero y su línea.

Los tipos son un **conjunto fijo**: cada uno lo lee un motor que lo conoce, y un pack no puede añadir tipos propios (uno que las aplicaciones no conocen se guarda, pero nadie lo lee). Lo que el pack elige libremente es el contenido: sus tablas, su calendario, su clima, sus modos de tirada, sus reglas de viaje y sus características, con los nombres y las reglas de su juego.

| Tipo           | Qué es                                                                                    | Quién lo lee                                                                                                | Cuántos por pack |
| -------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------- |
| `table`        | Una lista de resultados que se eligen por dados o por peso                                | El Oráculo; cualquier cosa que tira, si la nombra (abajo)                                                   | Los que quieras  |
| `oracle`       | Una tabla cuyas respuestas dependen de una pregunta (una entrada)                         | El Oráculo; cualquier cosa que tira, si lo nombra (abajo)                                                   | Los que quieras  |
| `generator`    | Varias tiradas unidas en un texto                                                         | El Oráculo; cualquier cosa que tira, si lo nombra (abajo)                                                   | Los que quieras  |
| `deck`         | Cartas que se roban sin devolverlas                                                       | El Oráculo; cualquier cosa que tira, si lo nombra (roba una carta)                                          | Los que quieras  |
| `roll-modes`   | Formas de tirar una tabla varias veces y quedarse con un total                            | El Oráculo (cada tirada)                                                                                    | Uno              |
| `dice`         | Un dado con caras propias: lo que cuenta cada una, sus marcas, lo que lleva dibujado      | El Oráculo (las tiradas que lo nombran: `2d(dice.feat)`)                                                    | Cualquiera       |
| `travel-rules` | Cómo funciona un viaje: velocidades, terrenos, acciones, comprobaciones…                  | Jugar de Mapa, la aplicación Viajes                                                                         | Uno por sistema  |
| `bindings`     | Qué tabla responde a cada comprobación del viaje, las características                     | Jugar de Mapa, la aplicación Viajes                                                                         | Uno por sistema  |
| `calendar`     | Meses, estaciones, días de la semana, lunas y fiestas                                     | Los viajes, el reloj del mundo (el panel Mundo de Mapa, la aplicación Campaña)                              | Uno por sistema  |
| `weather`      | Clima con memoria: el de hoy sigue al de ayer, por estación                               | Los viajes (un binding con `weather:`)                                                                      | Los que quieras  |
| `land`         | Terreno con memoria: el de una casilla vacía sigue a la tierra que la rodea               | El descubrimiento (un binding con `land:`), el **Generar** de Mapa                                          | Los que quieras  |
| `sheet`        | Lo que tiene cada personaje del grupo: valores, estados                                   | Los viajes (los personajes del grupo), la aplicación Packs                                                  | Uno por sistema  |
| `factions`     | Los poderes de su mundo: sus tierras y sus turnos del mundo                               | El reloj del mundo (el panel Mundo de Mapa, la aplicación Campaña), la aplicación Packs                     | Uno por sistema  |
| `clocks`       | Los relojes de progreso con los que empieza su mundo, y qué hace cada uno al llenarse     | El reloj del mundo (el panel Mundo de Mapa, la aplicación Campaña), la aplicación Packs                     | Uno por sistema  |
| `items`        | Lo que pueden llevar sus personajes: objetos con etiquetas, números y lugares             | Las tarjetas de los personajes (viajes, fichas, la aplicación Personajes), los efectos, la aplicación Packs | Cualquiera       |
| `bestiary`     | Plantillas de personajes (criaturas, tipos de PNJ) de las que los resultados hacen copias | Los viajes (los presentes: efectos `present.<plantilla>`)                                                   | Cualquiera       |
| `places`       | Plantillas de puntos de interés que los resultados crean en la casilla del grupo          | Los viajes (efectos `place.pois.<lugar>`), escritos en el mapa por Mapa                                     | Cualquiera       |
| `pieces`       | Formas de casillas con las que crece un mapa según va el grupo                            | Jugar en Mapa (**Por las salidas, pieza a pieza**)                                                          |
| `style`        | Cómo se dibuja un mapa: papel, terreno, arte, costas, caminos, suelos, muros, nombres     | Mapa (**Ajustes del mapa → Estilo**)                                                                        | Cualquiera       |
| `system`       | Un sistema de juego: cuáles de los anteriores usa, y qué packs                            | Cada aplicación que juega con un sistema: Mapa, Viajes, Campaña, Personajes, Packs                          | Los que quieras  |

**Quién lee qué.** Las tablas, oráculos, generadores y mazos son todo cosas que se tiran, y cualquier cosa que tira puede tirar cualquiera de ellas: el Oráculo a mano, una comprobación del viaje o el descubrimiento si un binding la nombra (`resolve: deck.omens` roba una carta), el paso `roll:` de una acción (`roll: table.ruins`), una entrada o carta que tira otra (`table:`), el campo de un generador, un reloj de progreso al llenarse (`resolve:`) y el turno del mundo de una facción (`turn:`). **Cuántos:** uno de los tipos que describen el sistema entero (sus modos de tirada, reglas de viaje, bindings, calendario, hoja: un sistema tiene una forma de hacer cada cosa), los que quieras del resto. Un pack con varios [sistemas](#sistemas) tiene un juego de ellos para cada uno, distinguidos por sus ids. Los modelos de clima pueden ser varios porque un sistema puede tener varios climas (la costa y las montañas, cada uno atado a su comprobación).

Las traducciones de nombres y textos van en ficheros `locales/<idioma>/` con el mismo nombre, para todos los tipos; los que no son tablas, por tipo e id (`calendar/marcher-reckoning:`): mira [Traducciones](../packs/23-translations.md#reglas-calendarios-clima-y-modos-de-tirada). Los ejemplos de abajo van solo en el idioma base.

## Tablas

```yaml
kind: table
id: weather
name: Clima
roll: 1d6 # vacío: elegir por peso
modes: [roll-modes.advantage, roll-modes.disadvantage] # modos de tirada que se ofrecen a mano
entries:
  - { id: clear, range: 1-3, result: Despejado, set: { weather: clear } }
  - { id: storm, range: 4-6, result: Tormenta, table: table.storm-damage }
```

Las entradas tienen un `range` de totales (o un `weight`), un texto `result` (que puede llevar [estilo](09-syntax.md#textos-con-estilo): `'[**hostiles**]{red}'`) y, si hace falta, `when` / `unless` (condiciones), `set` (valores que da el resultado), `table` / `generator` (tirar otra), `once` / `maxOccurrences` (límites por sesión), `again` (vuelve a tirar su propia tabla esas veces más, «tira dos veces»: `again: 2`, los textos que dan como `{{result}}`; una fila que vuelve a tirar, o que ya salió, se tira de nuevo, salvo con `again: { times: 2, repeats: true }`; no junto con `table` / `generator`), `effects` (cambios en los valores del grupo), `pause` (detener el viaje cuando sale) y `notable` (`true`: un momento importante del viaje, que se muestra delante; `false`: nunca lo es, ni lo que provoca: su pausa, el combate que empieza). La tabla puede tener además `against` (el número con el que se compara su tirada, para que sus entradas vayan por cómo fue: [Tirada contra un número](../oracle/08-dice-and-templates.md#tirada-contra-un-número)), `choose` (la elige el jugador en vez de tirarla, y entonces sin `roll`: `true`, o `{ by: '{{encounter.target}}', score: guard }`, quién elige y el valor que fija cada entrada, mostrado a su lado y el más alto el del ordenador: [Se elige, no se tira](../oracle/08-dice-and-templates.md#se-elige-no-se-tira)), `by` (de quién es la tirada, leído al tirarla, como lo dice el campo tirado de un generador: `by: '{{who}}'`; si no está, quien actúa), `clamp`, `onExhausted`, `modes`, `modeWhen` y `modeUnless`, y, como toda tabla, oráculo, generador y mazo, `tags`: palabras que la clasifican (`tags: [people, names]`), que lee el **Filtrar** del Oráculo y de Mapa; no significan nada más, y `rules` es solo la costumbre de nuestros packs para lo que tiran sus sistemas. Todo sobre ellas: [Editar](../oracle/04-editing.md) y [YAML](../packs/24-yaml-reference.md).

**Qué ven otras tablas:** una tabla tirada desde otra (`table:`) da su texto como `{{result}}` y sus valores `set` al viaje y a las comprobaciones siguientes del día (mira [Qué ven las tablas](04-what-tables-see.md)).

## Oráculos

Una tabla con una **entrada** (una pregunta: la probabilidad, lo que está en juego…) y una lista de entradas por cada opción. La entrada se elige al tirar o la dan los bindings de un viaje (`context: { odds: even }`). Cada variante puede tener su propio `roll`.

```yaml
kind: oracle
id: yes-no
inputs:
  odds: { options: [unlikely, even, likely], default: even }
roll: 1d6
variants:
  unlikely: { entries: [{ id: yes, range: 1, result: 'Sí' }, { id: no, range: 2-6, result: 'No' }] }
  even: { entries: [{ id: yes, range: 1-3, result: 'Sí' }, { id: no, range: 4-6, result: 'No' }] }
  likely: { entries: [{ id: yes, range: 1-5, result: 'Sí' }, { id: no, range: 6, result: 'No' }] }
```

## Generadores

Campos que se tiran en orden (cada uno ve los anteriores), unidos por una plantilla (`template`). Un campo es una `table`, un `generator`, un `deck`, dados (`roll`) o un valor fijo (`value`), y puede tener `when` / `unless` (solo se tira entonces; si no, queda vacío) y su propio `context`.

```yaml
kind: generator
id: npc
fields:
  name: { table: table.npc-names }
  might: { roll: 4d6kh3 }
template: '{{name}} (fuerza {{might}})'
```

Un campo `table`, `generator` o `deck` puede tirarse **una vez por cada uno de una lista**: `each:` nombra la lista, que se lee al tirar (`'{{party.fighters.ids}}'`, el grupo y sus aliados aquí; `'{{present.fighters.ids}}'`, los enemigos), y `as:` el nombre con el que se lee a cada uno (`each`, si no lo dice), o la ruta de uno que ya se lee: con `as: encounter.target`, un golpe escrito para aquel a por quien va el turno de un enemigo alcanza a cada uno de vosotros. Sus textos salen uno tras otro, y se hacen los cambios de todos.

Un campo `deck` roba una carta, que queda fuera como cualquier carta robada. Con `shuffle: true`, todas las cartas vuelven y el mazo se baraja antes de ese robo: en el primer campo de una mano o una tirada, empieza del mazo entero y nunca repite carta. Cuando sus cartas tienen [caras](#mazos), la tirada se pone en la mesa: `at: [columna, fila]` (desde arriba a la izquierda, desde 0) coloca la carta de un campo en su sitio, y `across: true` la pone cruzada sobre la carta del mismo sitio, girada un cuarto (la cruz de algunas tiradas de tarot); las cartas sin `at` quedan en fila tras las demás. Dónde quedan no cambia nada de lo que dicen.

```yaml
kind: generator
id: reading
fields:
  past: { deck: deck.omens, shuffle: true, at: [0, 0] }
  now: { deck: deck.omens, at: [1, 0] }
  crossing: { deck: deck.omens, at: [1, 0], across: true } # cruzada sobre `now`
  future: { deck: deck.omens, at: [2, 0] }
template: '{{past}}, {{now}} cruzada por {{crossing}}, luego {{future}}'
---
kind: deck
id: omens
face: { ink: black }
cards:
  - { id: crows, result: Cuervos, face: { symbol: '♣' } }
  - { id: storm, result: Una tormenta, face: { symbol: '☈' } }
  - { id: sun, result: El sol, face: { symbol: '☀' } }
  - { id: moon, result: La luna, face: { symbol: '☾' } }
```

Un campo `roll` puede llevar [modos de tirada](#modos-de-tirada) propios, `modeWhen` y `modeUnless` como una tabla, usados **solo en esa tirada** cuando se cumplen sus condiciones (nunca se ofrecen a mano): dos tiradas que se comparan, ventaja en una de ellas.

```yaml
kind: generator
id: duel
fields:
  # Leída en los dos sentidos cuando quien ataca tiene ventaja; la defensa se tira tal cual.
  attack: { roll: d%, modeWhen: { core/roll-modes.either-way: { acting.values.edge: { gte: 1 } } } }
  defence: { roll: d% }
template: '{{attack}} contra {{defence}}'
```

Un campo `roll` puede decir también **para qué es** y **de quién es la tirada**. `label` es un nombre corto que ve quien la tira cuando se le pide (_Kael: tira 1d4 para Daño_) y delante de sus dados una vez tirada, así un momento con varios dados lee cada uno como lo que es (sin él, un dado de un momento que tiran varias tablas dice el nombre de su tabla); se traduce en `labels:` del overlay, por campo. `by` dice de quién es la tirada, leído al tirarla (un id, normalmente de un campo anterior: `'{{foe}}'`; una lista, el primero): cuando es un enemigo presente y el jugador solo tira lo suyo (**Quién tira los dados**: _Tiro mis tiradas_), la tira el ordenador sin pedírsela nunca, ni la marca como del jugador: la defensa de la criatura en el ataque del jugador. Si tira también por los enemigos, se le pide como las demás. Es también quién es `roller` para los [modos de tirada](#modos-de-tirada) de toda tirada (una tabla lo dice igual, con su propio `by`). Una tirada que es solo un valor (`roll: '{{harm-dice}}'`) tira los dados que guarda ese valor cuando son dados (el `harm-dice: 2d6kh1` de una fila), o ese número: una fila dice cuánto hace, y el generador lo tira solo cuando acierta (`when:`).

Un campo `roll` puede estar además **fijado**: `preset` se lee al tirar, y si da un número la tirada no se tira, sale ese número (un dado solo muestra esa cara), marcada _fijado_ junto a sus dados y en el diario; nunca se le pide al jugador ni se ofrece repetirla. Si da otra cosa (nada, un texto vacío, una palabra), se tira como siempre. Así se escribe una capacidad que fija un dado antes de tirar (_fija tu dado de acción en 5_): la acción pasa el número, y el generador tira cuando no pasa ninguno.

```yaml
kind: generator
id: steady-check
fields:
  # Fijado cuando la acción pasa un número (`with: { die: 5 }`); si no, se tira.
  die: { roll: 1d6, label: Tu dado, preset: '{{params.die}}' }
  total: { value: '{{die + params.skill}}' }
template: '{{total}}'
```

```yaml
kind: generator
id: swing
fields:
  foe: { value: '{{params.foe}}' }
  atk: { roll: 1d100, label: Your attack }
  # La tirada del propio enemigo: nunca se le pide a quien solo tira lo suyo.
  def: { roll: 1d100, label: Its defence, by: '{{foe}}' }
  # Solo se tira cuando el golpe acierta: un dado que no sirve de nada no se tira.
  dmg: { roll: 1d6, label: Damage, when: { atk: { gt: '{{def}}' } } }
template: '{{atk}} contra {{def}}'
```

**Qué ven otras tablas:** cada campo por su nombre, dentro del generador (`{{name}}`), y desde un generador que tire este, como `{{npc.name}}`. Lo que fijan, cambian y pausan sus tablas llega al viaje (o a lo que lo tiró) como lo de una tabla: sus valores `set` (con el mismo nombre, ganan sus propios campos), sus `effects` sumados, y una `pause` en cualquiera de ellas detiene el viaje.

## Mazos

Cartas que se roban sin reponer hasta que se baraja (`reshuffle: when-empty`, `manual` o `after-draw`). Una carta puede tener copias (`count`), tirar una tabla, poner valores, tener `effects`, `pause` y `notable`, como una entrada.

```yaml
kind: deck
id: omens
reshuffle: when-empty # when-empty, manual o after-draw
cards:
  - { id: crows, result: Los cuervos os siguen todo el día, count: 3 } # tres copias
  - { id: stranger, result: 'Un desconocido en el camino: {{result}}', table: generator.npc }
  - { id: cache, result: 'El escondite de un cazador', effects: { party.items.ration: 2 } }
  - { id: wyrm-sign, result: Árboles chamuscados, set: { omen: wyrm }, pause: true }
```

Cada carta necesita un `id` (lo usan las traducciones y el registro de cartas robadas). **Lo que ven las tablas:** los valores `set` de una carta, como los de una entrada; una tabla que tira una carta da su texto como `{{result}}`.

**Caras.** Una carta robada se muestra como carta (en el Oráculo, en manos y tiradas, en el diario de un viaje) cuando tiene `face`: una imagen de un pack (`image`, por su nombre completo `<pack>/<ruta>`, un PNG, JPEG o WebP de un pack cargado), o una cara dibujada con sus partes: `corner` (el índice escrito en dos esquinas, hasta cuatro caracteres), `symbol` (un signo grande en el centro), `icon` (un icono incluido en el centro, `game:anchor`), `pips` (las dos mitades de un dominó, de 0 a 9 cada una) e `ink` (`red`, `black` o un color, `#2a5d8f`). `turned` es una [condición](08-conditions.md): la carta se dibuja boca abajo cuando se cumple sobre lo que pone la carta (con la tabla que tira) y sobre lo que ve el robo (un reloj, los valores de un viaje); una carta del revés (abajo) sale boca abajo sin ella. Una `face` en el mazo es la de todas las cartas; la de cada carta se suma a ella. Una carta sin ninguna se reparte en el Oráculo con sus palabras escritas en ella, y en otros sitios se cuenta solo con su texto.

```yaml
kind: deck
id: fates
face: { ink: '#2a5d8f', turned: { world.clocks.doom: { gte: 4 } } } # la de todas
cards:
  - { id: king, result: El rey, face: { corner: K, symbol: '♚' } }
  - { id: tower, result: La torre, face: { icon: 'game:stone-tower' } }
  - { id: tile, result: 'Seis y tres', face: { pips: [6, 3], ink: black } }
```

**De cualquier lado.** Con `reversible`, las cartas de un mazo salen al derecho o **del revés**, decidido al robar cada una, como una carta de tarot: `reversible: true` es mitad y mitad, `reversible: { chance: 0.25 }` una de cada cuatro del revés (de `0`, nunca, a `1`, siempre). Una carta del revés se dibuja boca abajo y lee su texto `reversed` (su `result` si no lo tiene); lo que tira ve `reversed: true` (`false` si salió al derecho), así que una tabla que tira puede elegir por ello (`when: { reversed: true }`), y el resultado del robo lo lleva junto a `card`. Solo las cartas de un mazo reversible pueden tener texto `reversed`; las traducciones lo dan en el `reversed:` de la capa, por id de carta.

```yaml
kind: deck
id: fortunes
reversible: true # mitad al derecho, mitad del revés
cards:
  - { id: sun, result: 'El Sol: alegría', reversed: 'El Sol, del revés: alegría que tarda' }
  - { id: lamp, result: 'La Lámpara, {{result}}', table: table.lamp }
---
kind: table
id: lamp
entries: # sin dados: se elige entre las filas que se cumplen (aquí, una)
  - { result: una luz que extravía, when: { reversed: true } }
  - { result: un camino seguro a casa, unless: { reversed: true } }
```

**Su dorso.** `back:` da a las cartas de un mazo su propio dorso en la mesa de cartas, donde están boca abajo antes de darles la vuelta (una imagen de un pack, `back: my-pack/cards/back.webp`); sin él, el dorso de la mesa.

Las imágenes propias de un pack van en su carpeta (`cards/fool.webp`) y se nombran con su id (`my-pack/cards/fool.webp`); ver [Packs](../packs/22-packs.md).

## Entradas de los oráculos

La entrada de un oráculo puede tener `label` y `labels` para sus opciones, que se muestran en lugar de los ids y se traducen en `locales/`:

```yaml
inputs:
  odds:
    label: Probabilidad
    options: [unlikely, even, likely]
    labels: { unlikely: Improbable, even: Igualada, likely: Probable }
    default: even
```

## Modos de tirada

Las formas en que un sistema tira una tabla **varias veces y se queda con un total**: ventaja, desventaja o cualquier otra (tres tiradas quedándose con la del medio…). Las aplicaciones no conocen ninguna: las declara un pack, con sus nombres, y sus tablas dicen cuáles usan. Una definición `roll-modes` por pack, con los modos que quieras. En la aplicación Packs, la pestaña **Modos de tirada** de un sistema edita los de sus packs con un formulario.

```yaml
kind: roll-modes
id: default
modes:
  advantage:
    name: Ventaja
    description: Tira dos veces y quédate con el total más alto.
    repeat: 2 # cuántas veces se hace toda la tirada
    keep: highest # highest (el más alto), lowest (el más bajo) o middle (el del medio; con un número par, el más bajo de los dos del medio)
    cancels: roll-modes.disadvantage # juntos, no se aplica ninguno: tirada normal
  disadvantage: { name: Desventaja, repeat: 2, keep: lowest }
```

O `extra` en lugar de `repeat`: se tiran esos **dados** de más y se conservan tantos como antes, así que deciden los dados de la propia tirada. Un ejemplo inventado:

```yaml
kind: roll-modes
id: edge
modes:
  edge: { name: Ventaja, extra: 1, keep: highest } # 2d6 pasa a 3d6, los dos mejores sumados
```

O `swap: true`: un dado de porcentaje (`d%`, `d66`) se lee de las dos maneras, con decenas y unidades cambiadas cuando eso da el total que se queda (el más alto o el más bajo); una tirada sin dado de porcentaje se tira tal cual. Un ejemplo inventado, para tirar por debajo de una probabilidad:

```yaml
kind: roll-modes
id: luck
modes:
  lucky: { name: Con suerte, swap: true, keep: lowest } # un 73 puede leerse como 37
```

Una tabla u oráculo los usa con (el campo `roll` de un generador también lleva `modeWhen` y `modeUnless`, solo para su tirada: [Generadores](#generadores)):

- `modes: [roll-modes.advantage, roll-modes.disadvantage]`: se ofrecen al tirar a mano (la opción junto a **Tirar**).
- `modeWhen: { roll-modes.advantage: { party.stats.explorer: { gte: 1 } } }`: se usa por sí solo cuando se cumple la condición, también en un viaje. Un modo puede estar en `modeWhen` sin estar en `modes`.
- `modeUnless: { roll-modes.disadvantage: { place.tags: lit } }`: no se usa por sí solo cuando se cumple la condición. Con `modeWhen` para el mismo modo, se aplica cuando se cumple la primera y no esta (`modeWhen: { roll-modes.disadvantage: { timeOfDay: night } }` + esta: de noche, salvo donde hay luz); sola, el modo se usa siempre menos entonces (una tabla maldita que se tira con desventaja salvo `{ blessed: true }`).

Un modo puede decir también, él mismo, cuándo se aplica **a toda tirada** (de una tabla, de un oráculo, el campo tirado de un generador), sea del pack que sea: su propio `when` y `unless`, leídos con **quien tira** como `roller` (el `by` de la tirada si lo dice, si no quien actúa: sus valores, estados y objetos, como los lee `acting.*`) y **lo que se tira** como `rolled` (`rolled.id`, su tipo e id: `table.strike`; `rolled.pack`; `rolled.tags`). Una tirada sin nadie que tire (el Oráculo a mano) nunca lo lleva. Un ejemplo inventado: quien esté así de cansado tira peor toda prueba, y las pruebas son las tablas con la etiqueta `check`:

```yaml
kind: roll-modes
id: weary
modes:
  weary:
    name: Weary
    repeat: 2
    keep: lowest
    when: { roller.values.fatigue: { gte: 16 }, rolled.tags: check }
    unless: { roller.conditions: rested } # solo, toda tirada salvo entonces
```

`roller` y `rolled` los leen también el `modeWhen` y el `modeUnless` de una tabla. La desventaja de Core se aplica al golpe de un miembro Herido (`when: { roller.conditions: wounded, rolled.pack: core, rolled.id: table.strike }`); el _Acobardado_ de las Marcas Grises, a toda tirada de temple de quien está Aterrado, salvo que su temple sea un d12.

Cuando se aplican varios (uno elegido a mano más otros por sí solos), los que se anulan entre sí se caen y se usa el primero de los demás (el elegido a mano, luego el orden de `modeWhen`, luego el de `modeUnless`, luego los modos de toda tirada). Los modos se referencian como las tablas, por su tipo e id (`roll-modes.advantage`): primero los del propio pack, luego los de sus dependencias (las Marcas Grises usan el `roll-modes.advantage` de Core), o con el pack delante (`core/roll-modes.advantage`). Core declara ventaja y desventaja y las Marcas Grises añaden _Con cuidado_ (tres tiradas, la del medio). El antiguo `advantage: true` ya no hace nada y avisa.

**Qué ven las tablas:** nada: los modos no son valores; una tabla los usa con `modes`, `modeWhen` y `modeUnless`, y un modo con su propio `when` / `unless` se aplica a toda tirada a la que corresponda.

## Dados propios

Un dado con **caras propias**, para juegos cuyos dados no van numerados desde el 1: una cara que cuenta 0 (un ojo), otra que gana sea cual sea el total (una runa), un signo junto a un número. Una definición por dado. En la aplicación Packs, la pestaña **Dados** de un sistema los edita ([Dados](../packs/16-dice.md)). Un ejemplo inventado:

```yaml
kind: dice
id: omen
name: Dado de augurio
sides: 8 # caras numeradas del 1 al 8, cada una cuenta su número…
faces: # …salvo que diga otra cosa, por su número
  1: { value: 0, marks: curse, show: '☠', name: la calavera } # cuenta 0, marcada
  8: { marks: [blessing, crown], show: '♛', name: la corona } # cuenta 8, dos marcas
```

- `value`: lo que suma la cara al total (si falta, su número); quedarse con la más alta o la más baja va por esto.
- `marks`: una palabra o una lista, que cuentan las tablas que lo tiran como `dice.marks.<marca>` (cuántos de los dados que se quedan la muestran).
- `show`: lo que lleva dibujado la cara en lugar de su número (8 caracteres como mucho); `name`: la cara dicha con palabras, que se dice donde el jugador la elige.

Una tirada lo nombra entre paréntesis después de la `d`, por su clase y su id: `1d(dice.omen)`, `3d(dice.omen)kh2`, `1d(dice.omen) + 2d6`; el de otro pack con su pack delante (`d(otro/dice.omen)`, una dependencia); un valor puede nombrarlo (`d(dice.{{today.die}})`: el valor es el id del dado, y una tirada sin él falla diciéndolo). Los tiran las tablas, los oráculos y los generadores (su `roll`, los campos de un generador, los `{{…}}` de los textos); un dado que no declara ningún pack es un problema del pack. Un modo de tirada con `extra` añade uno de los dados del primer término. Traducciones: `dice/omen: { name: …, faces: { 1: { name: … } } }`.

**Lo que ven las tablas:** una tabla que los tira lee `roll` (su total), `dice.faces` (lo que cuentan los dados que se quedan) y `dice.marks.<marca>`.

## Reglas de viaje

Cómo funciona un viaje: cuándo empiezan los viajes, la escala de sus velocidades (`hoursPerDay`), cómo sigue el viaje por sí solo (`travel.onward`: una acción y sus parámetros) y qué hace el grupo cuando no puede marchar (`travel.halt`), los terrenos y sus velocidades y si se puede entrar (`passable`: `false`, o `{ when, unless }` para un paso cerrado en invierno o un lago que se cruza sobre el hielo), el agua (lo mismo), los caminos y ríos, las formas de viajar (km por día, por dónde pueden ir: `through`, y cuándo se pueden elegir: `when` / `unless`), el clima que frena, sus **valores del día** (`values`: `lost` con lo que `blocks`: `travel.move`, una de sus acciones (`actions.forage`) o `modes.<id>`), las **acciones** del grupo (solo las que declara, todas iguales: marchar, acampar, descansar, buscar comida…; `when` / `unless`, `oncePerDay`, `follows` (solo justo después de otra), `params` (lo que se elige al hacerla, leído como `{{params.<id>}}`), `on:` para las que hace el propio sistema en un momento o tras otra acción (o varios: una lista), y sus pasos, `do`: `time`, `travel.move`, `travel.speed`, `travel.advance`, `effects`, `set`, `do` (con `with:`), `roll`) y las **comprobaciones**: qué se tira a una hora o en una parte del día del calendario (la mañana), al entrar en una casilla, al final del día, con una acción (acampar, por ejemplo) o solo con el `roll:` de un paso, y cuándo (`when` / `unless`); una comprobación puede tener `effects` propios y `pause: true` (detenerse tras ella hasta **Continuar**). Un pack con reglas de viaje es un **sistema** que se juega en Mapa (Jugar → Con reglas) y en la aplicación Viajes. En detalle: [Conectar tablas con mapas y viajes](../oracle/07-connecting.md) y las pestañas [Reglas](../packs/05-rules.md) y [Comprobaciones](../packs/06-checks.md) de la aplicación Packs.

Todas las claves, en un sistema pequeño (los comentarios dicen qué hace cada una):

```yaml
kind: travel-rules
id: default
travel:
  hoursPerDay: 8 # las horas en que una forma de viajar hace su kmPerDay (la escala de su velocidad)
  cellKm: 10 # km por casilla, hexagonal o cuadrada (la escala)
  diagonals: 1.5 # en cuadradas, un paso por una esquina cuesta 1,5 pasos (vacío: ninguno)
  cutCorners: false # un paso en diagonal nunca pasa por una esquina que no puede pisar (lo de siempre)
  insideStep: 1 # un paso dentro de una sala tarda un minuto (vacío: como cualquier paso; 0: nada)
  start: '06:00' # cuándo empieza un viaje nuevo (una hora o una parte del día; vacío: medianoche)
  onward: { do: actions.march, with: { until: destination } } # cómo sigue el viaje por sí solo
  halt: { at: '20:00', do: actions.camp } # desde entonces, un grupo que no puede marchar acampa por sí solo
modes: # formas de viajar
  foot: { name: A pie, kmPerDay: 24 }
  horse: { name: A caballo, kmPerDay: 40, unless: { trip.weather: snow } }
  boat:
    {
      kmPerDay: 50,
      through: { place.water: true },
      when: { any: [{ place.water: true }, { place.tags: ferry }] },
    }
terrains:
  plains: { multiplier: 1 }
  forest: { multiplier: 0.5 }
  peaks: { multiplier: 0.25, passable: { when: { time.season: summer } } }
  lake: { multiplier: 0.5, passable: { when: { time.month: [1, 12] } } } # helado en pleno invierno
  crypt-floor: { name: Crypt floor, multiplier: 1 } # un terreno propio, con nombre para los jugadores
defaultTerrain: { multiplier: 1 } # velocidad × de los terrenos no listados
water: { passable: false } # casillas de agua sin regla propia
connections: # por un camino o río; por una puerta dibujada en el mapa
  road: { multiplier: 1.5 }
  river: { multiplier: 1, crossing: { name: Vadear, extra: 60 } } # cruzarlo: una hora más
  door: { name: Puerta, extra: 10, passable: { unless: { connection.state: locked } } }
weather: # cuánto frena cada clima la marcha; donde su when / unless se cumplan en el lugar del grupo
  storm: { speed: 0, unless: { place.tags: underground } }
  heavy-rain: { speed: 0.5 }
values: # valores del día que ponen tablas y acciones
  lost: { name: Perdidos, blocks: [travel.move] }
  snowbound: { blocks: [modes.horse] }
  torchlit: { name: Con antorchas }
groups: # los botones del grupo bajo sus nombres, en este orden
  time: { name: Tiempo }
actions:
  camp:
    group: groups.time
    when: { party.values.food: { gte: 1 } } # si no, la parada pasa sin ello
    do:
      - { time: '06:00' }
      - { unless: { trip.below: party.values.food }, effects: { party.stats.fatigue: -1 } }
  rest:
    group: groups.time
    when: { time.hour: { gte: 6, lt: 20 } }
    do: [{ time: 120 }, { effects: { party.stats.fatigue: -1 } }]
  march: # se mueve mientras se cumpla (de día 8 h, o con antorchas), hasta donde se elija
    params:
      until: { name: Hasta dónde, choices: [destination, place, { id: 3, name: Tres casillas }] }
    when:
      {
        any:
          [
            { time.hour: { gte: 6, lt: 20 }, trip.marched: { lt: '{{system.hoursPerDay}}' } },
            { today.torchlit: true },
          ],
      }
    do: [{ travel.move: '{{params.until}}' }]
  night-march: # desde las 20:00, enciende las antorchas y marcha; su botón se oculta de día
    when: { time.hour: { gte: 20 } }
    hideWhenUnavailable: true
    do:
      - { set: { torchlit: true } }
      - { effects: { party.stats.fatigue: 1 } }
      - { do: actions.march, with: { until: destination } }
  forage:
    oncePerDay: true
    unless: { trip.weather: storm }
    needs: { place.terrain: [forest, plains] } # desactivada, diciendo por qué, donde nada crece
    nothing: 'no hay nada que buscar en {terrain}' # el diario cuando no se aplica ninguna comprobación
    do: [{ time: 180 }, { travel.speed: 0.5 }]
  # no es un botón; la comida es un valor de la hoja del grupo (`partySheet` en su sistema)
  eat: { on: time.day-end, do: [{ effects: { party.values.food: -1 } }] }
  # una vez por cada personaje, actuando cada uno
  mend:
    { on: actions.rest.done, for: party.members, do: [{ effects: { acting.values.health: 1 } }] }
checks:
  - { event: WEATHER_CHECK_REQUIRED, at: '06:00' }
  - {
      event: NAVIGATION_CHECK_REQUIRED,
      name: Perderse,
      at: '06:00',
      unless: { trip.connections: road },
    }
  - {
      event: ENCOUNTER_CHECK_REQUIRED,
      at: [trip.place-enter, actions.rest],
      when: { place.danger: { gte: 2 } },
    }
  - { event: FORAGE_CHECK_REQUIRED, at: actions.forage }
  - {
      event: HUNGRY_DAY,
      at: time.day-end,
      when: { trip.below: party.values.food },
      effects: { party.stats.fatigue: 1 },
    }
  - {
      event: SHRINE_CHECK_REQUIRED,
      at: trip.place-enter,
      when: { place.tags: shrine },
      pause: true,
    }
```

Un paso hace una cosa: `time` (minutos, una hora, `'14:00'`, o una parte del día del calendario, `time.meal.luncheon`: hasta que vuelve a llegar), `travel.move` (por la ruta mientras pasa el tiempo y se cumplen el `when` / `unless` de la acción: `destination`, `hex`, un número de casillas o una variable), `travel.speed` (lo que queda de movimiento hoy), `travel.advance` (tantas casillas por la ruta de golpe, un número o una variable), `travel.mode` (otra forma de viajar, si se puede elegir), `effects`, `set`, `do` (otra acción, con `with:` sus parámetros y `by:` quién la hace en lugar de quien actúa, quien tiene un rol `roles.lookout` o el elegido por un parámetro `params.healer`, o un turno del mundo de la campaña, `do: world.turn`, que juega la aplicación), `roll` (una comprobación, o algo del Oráculo: `table.<id>`…; con `each: params.<id>`, que `effects` también admite, una vez por cada uno que liste un parámetro: la lista del viaje, o sus propias `choices`, las que deja su `where:`), `say` (una línea en el diario), `pause` (`true` o un texto: el viaje espera a **Continuar**), `ask` (uno de los parámetros de la acción, que elige el jugador mientras la acción avanza; varios a la vez con el `most:` y el `least:` del parámetro, mira [Varios a la vez](10-actions-and-steps.md#varios-a-la-vez)) `wait` (una condición, con `limit:` lo más que espera) o `reroll` (`last` o `{ dice: chosen }`: el primero de una acción que repite una de las tiradas del último paso, seguido solo de su precio, `effects`, `set` y `say`, y su `when` lee la tirada como `roll.*`; mira [Repetir una tirada](10-actions-and-steps.md#repetir-una-tirada-reroll)); cada paso puede tener `when` / `unless`, y un `id` por el que lo nombran sus traducciones. Todos los pasos, con ejemplos: [Acciones y pasos](10-actions-and-steps.md). Los `params` de una acción tienen cada uno sus `choices` (valores, o `{ id, name, description }`) y quizá un `default` (si no, la primera), un `detail` (un texto junto a cada opción al preguntarla, leído para cada una como `candidate`: lo que cuesta) y `optional: true` (siempre se pregunta, con **Nada** para dejar la acción: [Comprar y vender](10-actions-and-steps.md#comprar-y-vender)); un `with:` da una opción o una variable (`'{{params.until}}'`). El `on:` de una acción es `trip.place-enter`, `time.day-end`, una hora (`'06:00'`: al dar esa hora) o una parte del día del calendario (`time.meal.elevenses`: al empezar), marchando, esperando o dormidos en el campamento (mira [Divisiones del día](#calendarios)), otra acción, `actions.camp`, o su final, `actions.camp.done`, una de sus comprobaciones justo después de resolverse, `checks.WEATHER_CHECK_REQUIRED`, uno de los relojes de progreso del sistema al llenarse, `world.clocks.<id>.full`, o un turno del mundo de la campaña, `world.turn` (o una lista). `travel.start` y el `at` de la parada admiten una hora o una parte (`halt: { at: time.meal.supper, do: actions.camp }`). El `at:` de una comprobación admite los mismos momentos (o una lista); sin `at`, solo la tira el `roll:` de un paso. Las comprobaciones de un momento se deciden una a una, en el orden de la lista, cada una justo antes de tirarla: su `when` / `unless` ven lo que fijaron las anteriores (el clima, valores del día, `effects`); una que pausa deja en espera el resto de su momento hasta que el jugador sigue. Los valores del día duran hasta que acaba el día (`lasts: day`, la única opción por ahora). `groups` son grupos de los botones del grupo (cada uno con su `name` y `description`), que un viaje muestra bajo sus nombres en el orden declarado; una acción entra en uno con `group: groups.<id>` (uno que declaren las reglas). Las acciones sin grupo quedan como sin grupos: las que mueven primero, el resto al final. El `told` de una acción es cómo cuenta un combate un turno en que se hizo, leído cuando acaban sus pasos, con lo que eligieron (`'{{acting.name}} golpea a {{characters[params.foe].name}}'`); lo que hizo se cuenta después por sí solo, y sin él, su nombre y sobre quién se hizo. Un parámetro que lista el viaje (`from:`) dado con la acción (pulsando la tarjeta de un enemigo) no lo vuelve a preguntar su paso `ask:` mientras siga entre los listados.

**Nada que el sistema no declare.** En las reglas no hay provisiones: lo que lleva el grupo son los valores de su hoja (`party.values.food`) u objetos (`party.items.ration`, los suyos y los de sus personajes juntos), con sus límites; los pasos siguientes de una acción ven lo que los anteriores les cambiaron. Sin una acción con un paso `travel.move`, el grupo nunca se mueve por su ruta (una marcha sin `when` se mueve siempre que nada más lo impida: un valor del día, el clima, el camino, de día y de noche); sin `onward`, el viaje que sigue por sí solo solo espera; sin `halt`, un grupo que no puede marchar simplemente espera; sin acciones, no hay ninguna (ni marchar, ni acampar ni descansar propios del motor); sin `values`, no hay ninguno. Lo que bloquea `travel.move` bloquea también las acciones que mueven. Un movimiento que una comprobación detiene por el camino sigue en curso: seguir (**Seguir**) lo acaba, y después los pasos que van tras él. La **parada** (`travel.halt`): desde su momento hasta que acaba el día, un grupo que no está marchando mientras el tiempo avanza solo (el reloj del mundo, una orden de viajar mientras no se puede hacer su forma de seguir, **Esperar para seguir**) hace su acción, una vez al día; si no puede (su `when` / `unless`, un valor que la bloquea), el diario lo dice y el tiempo pasa hasta que el viaje pueda seguir.

Los packs escritos para un formato de pack anterior no se leen (mira [Formatos de fichero](02-file-formats.md#packs)).

**Qué ven las tablas:** los datos del viaje (`place.terrain`, `trip.connections`, `trip.mode`, `time.day`, `time.season`, `trip.weather`, `yesterday.<valor>`…) y el grupo (`party.stats.fatigue`, `party.values.food`, `party.items.ration.count`): la lista completa está en [Qué ven las tablas](04-what-tables-see.md).

## Bindings

La otra mitad de un sistema: qué tabla (`resolve:`) o modelo de clima (`weather:`) responde a cada comprobación, con `context` extra; las **características** del grupo (nombre, descripción, valor inicial) que leen las tablas (`{{party.stats.charisma}}`), y cuáles salen de sus personajes (`from`); **reads**, nombres para los demás valores que leen sus tablas (`icon.guards`, `fordModifier`…); y el **descubrimiento** (qué tablas deciden las casillas vacías). En detalle: [Conectar tablas con mapas y viajes](../oracle/07-connecting.md).

```yaml
kind: bindings
id: default
stats: # los números del grupo, que se editan durante el viaje
  survival: { name: Supervivencia, description: Se suma al buscar comida., default: 1 }
  hirelings: { name: Mercenarios, default: 0, min: 0 }
  fatigue: { name: Fatiga, default: 0, min: 0 }
  # Con personajes en el grupo, sale de los suyos (la hoja del sistema): el mejor Rastreo,
  navigation: { name: Orientación, default: 0, from: { max: pathfinding } }
  # o cuántos comen, sin dejar a nadie fuera (sin personajes: 1, su valor inicial).
  mouths: { name: Bocas, default: 1, from: { count: true } }
roles: # roles de viaje que el jugador da a los personajes (se leen como roles.<id>)
  guide: { name: Guía, description: Abre el camino. }
reads: # nombres para otros valores que leen sus tablas (en el panel de tirada y el mapa)
  danger: { name: Peligro, description: Lo peligrosa que es la casilla. }
  icon.guards: { name: Guardias }
discover: # tablas que deciden las casillas vacías según viaja el grupo
  terrain: { resolve: table.next-terrain } # o un modelo de tierra: { land: land.default }
  contents: { resolve: table.hex-contents }
  piece: { resolve: table.next-piece, first: room, otherwise: dead-end, keepOpen: true } # see Pieces
  reveal: neighbors # or entered, or pieces
  foresee: [ENCOUNTER_CHECK_REQUIRED] # ya tirada para un lugar visto de antemano (place.ahead)
on: # por evento de comprobación: qué la responde
  WEATHER_CHECK_REQUIRED: { weather: weather.sky } # un modelo de clima
  NAVIGATION_CHECK_REQUIRED: { resolve: table.getting-lost } # una tabla, oráculo, generador o mazo
  ENCOUNTER_CHECK_REQUIRED: { resolve: table.encounter, context: { timeOfDay: day } }
  FORD_CHECK_REQUIRED: { resolve: oracle.ford, context: { odds: even } } # la entrada de un oráculo
```

Una comprobación sin binding se apunta en el diario (con sus `effects`, si tiene) y solo detiene el viaje si dice `pause: true`.

**Características que salen de los personajes** (`from`, cuando el sistema tiene una [hoja](#hojas)): mientras el grupo tenga personajes, la característica sale de las suyas, y los efectos sobre ella se sobrescriben; mientras no tenga ninguno, se guarda como cualquier otra, así que el mismo sistema se juega con personajes o sin ellos. Una de:

- `max: <valor>` — la mejor de ellos; `min: <valor>` — la peor; `sum: <valor>` — la de todos juntos; `count: true` — cuántos son.
- `pick: <valor>` — la de un personaje: el que elija el jugador en el viaje (**Tira**), el mejor si no se elige a nadie. Con **Preguntar en cada tirada** marcado en el viaje, cada comprobación que se tira en una tabla espera a la elección antes de tirar (el Carisma de las Marcas Grises: quien hable).
- `party: <valor>` — no la de los personajes sino un valor de la hoja del propio grupo (`partySheet`), siempre: mira [Hojas](#hojas).
- `when` / `unless` — solo los personajes para los que se cumple esta [condición](08-conditions.md), leída con los valores de cada uno (`unless: { conditions: wounded }`, `when: { values.health: { gt: 0 } }`).
- `none` — lo que vale cuando no cuenta ningún personaje (0 si no se dice).

Sin personajes, el grupo la guarda como un todo.

**Roles de viaje** (`roles`): tareas que el jugador da a los personajes en un viaje (guiar, montar guardia, buscar comida…), cada una con un `name` y una `description` para los jugadores. Las comprobaciones, tablas y acciones leen a quien tiene una como `roles.<id>.…` (`roles.guide.values.pathfinding: { gte: 2 }`) y sus efectos le llegan (`roles.lookout.values.health: -1`); si nadie tiene el rol, lo que lo lee no se cumple y sus efectos no cambian nada.

**Qué ven las tablas:** cada característica por su nombre (`{{party.stats.charisma}}`, `when: { party.stats.morale: { lte: 0 } }`) y el `context` del binding (`timeOfDay: night`).

## Calendarios

Los meses del año (con sus días y estaciones), los días de la semana, las lunas (ciclo y fase) y las fiestas, y el año del día 1. Los viajes con ese sistema ponen fecha a su diario con él, y las tablas ven `time.month`, `time.year`, `time.weekday`, `time.moons.<luna>` (new, waxing, full, waning) y `time.holidays`. El reloj del mundo (el panel [Mundo](../map/12-world.md) de Mapa, la aplicación Campaña) usa el calendario del sistema de la campaña. Sin uno, se usa un calendario sencillo de días y cuatro estaciones (las reglas genéricas nombran el de Core, `core/calendar.default`, que añade sus partes del día). En la aplicación Packs, la pestaña **Calendario** de un sistema lo edita con un formulario (renombrar un mes arrastra sus fiestas y traducciones).

```yaml
kind: calendar
id: marcher-reckoning
name: El cómputo de las Marcas
startYear: 412
months:
  - { id: thaw, name: Deshielo, days: 30, season: spring }
  - { id: highsun, name: Altosol, days: 30, season: summer }
weekdays: [{ id: moonday, name: Díalunar }]
moons: [{ id: pale, name: La Luna Pálida, cycle: 28 }]
holidays: [{ id: midsummer, name: Pleno Verano, month: highsun, day: 15 }]
```

**Qué ven las tablas:** `{{time.month}}` (el id del mes), `{{time.year}}`, `{{time.weekday}}`, la fase de cada luna como `time.moons.<luna>` (`when: { time.moons.pale: full }`) y las fiestas de hoy como una lista (`when: { time.holidays: midsummer }`), además de `time.season`, que sale del mes. Ids, no nombres: las condiciones comparan ids, y el diario muestra los nombres.

**Divisiones del día** (`divisions`): las maneras en que el calendario divide el día, tantas como quiera el sistema (comidas, guardias, campanadas, rezos…), ninguna si no declara ninguna. Cada una va bajo su id y tiene o bien `parts` (cada parte con un `id`, un `from` y, si quieres, `until`, `name`, `description`, `tags` y `light`) o bien `every` (horas: partes numeradas de la misma duración desde la medianoche, 1, 2, 3…). Las partes numeradas se leen como números (`time.watch: 2`), se escriban con `every` o como `parts` que se llaman todas con números enteros (`id: '2'`): el **Dividir en partes iguales…** de la aplicación Packs las escribe así. Una parte dura hasta que empieza la siguiente de su división, en el orden del día se escriban en el orden que se escriban (la última hasta la primera, pasada la medianoche); `until` la acaba antes y deja un hueco sin ninguna parte de la división. Las etiquetas solo significan lo que las reglas de un sistema hagan con ellas. `light` dice cuánta luz hay durante una parte, de `0` (oscuridad total) a `1` (pleno día): un mapa en juego se dibuja así de más oscuro, y la barra del día sobre el mapa sombrea sus horas con ella; si lo dicen partes de varias divisiones, cuenta la más oscura, y un calendario que no lo dice en ninguna deja el mapa como está dibujado (de día). Un id no puede ser un nombre que el momento ya tiene (`day`, `hour`, `minute`, `season`, `year`, `month`, `weekday`, `moons`, `holidays`, `tags`…). El panel [Mundo](../map/12-world.md) de Mapa avanza el tiempo hasta la siguiente parte de cada división, o hasta una parte elegida. Los nombres se traducen por los ids (`divisions: { meal: { name: …, parts: { elevenses: { name: … } } } }`).

```yaml
kind: calendar
id: hearth-reckoning
months: [{ id: first, days: 30 }]
divisions:
  meal:
    name: Comidas
    parts:
      - { id: breakfast, name: el desayuno, from: '07:00' }
      - { id: elevenses, name: el tentempié, from: '11:00', tags: [meal] }
      - { id: supper, name: la cena, from: '21:00', tags: [meal, dark], light: 0.3 }
  watch:
    name: Guardias
    parts: # solo de noche: la última acaba a las 07:00
      - { id: first, from: '21:00' }
      - { id: middle, from: '01:00' }
      - { id: morning, from: '04:00', until: '07:00' }
  bell: { name: Campanadas, every: 0.5 }
```

## Modelos de clima

Clima con memoria (una cadena de Markov): por estación, para cada tipo de clima, lo probable que es cada tipo mañana, así que la lluvia se instala varios días y las tormentas pasan. Cada tipo de clima tiene un nombre y los valores que da al día (`set: { fordModifier: -1 }`), como el resultado de una tabla. Un viaje usa uno cuando un binding dice `weather: <modelo>` en vez de `resolve:`; el clima de hoy pasa a ser `trip.weather` para las comprobaciones siguientes y las velocidades de las reglas de viaje. En la aplicación Packs, la pestaña **Clima** de un sistema edita sus modelos con un formulario: los tipos de clima, y por estación una cuadrícula de pesos del clima de ayer al de hoy, con la frecuencia de cada uno a lo largo de muchos días.

```yaml
kind: weather
id: sky
states:
  clear: { name: Cielo despejado }
  rain: { name: Lluvia constante, set: { fordModifier: -1 } }
seasons:
  spring:
    start: clear # o pesos: { clear: 2, rain: 1 }
    next:
      clear: { clear: 3, rain: 1 }
      rain: { rain: 2, clear: 1 }
```

Una estación puede ser en cambio una **flor hexagonal**: 19 casillas, cinco filas de 3, 4, 5, 4 y 3 tipos de clima, de arriba abajo. Cada día 2d6 mueve el clima una casilla (por defecto 2–3 al noreste, 4–5 al este, 6–7 al sureste, 8–9 al suroeste, 10–11 al oeste, 12 al noroeste; `moves` lo cambia), así que el clima deriva hacia sus vecinas; al salirse por el borde vuelve por el lado opuesto (`edge: wrap`) o se queda (`edge: stay`). Un modelo puede mezclar las dos cosas, estación a estación.

```yaml
kind: weather
id: highland-skies
states:
  clear: { name: Despejado }
  grey: { name: Cubierto }
  snow: { name: Nieve, set: { snowed-in: true } }
  storm: { name: Ventisca }
seasons:
  winter:
    flower:
      start: snow # el primer día: la casilla con él más cercana al centro (sin poner: el centro)
      rows:
        - [storm, storm, snow]
        - [storm, snow, snow, snow]
        - [snow, snow, grey, grey, grey]
        - [grey, grey, clear, clear]
        - [clear, clear, clear]
      moves: { ne: '2-3', e: '4-5', se: '6-7', sw: '8-9', w: '10-11', nw: '12' } # los de por defecto
      edge: wrap
```

El reloj del mundo de una campaña también tira su propio clima cada día con el modelo de su sistema mientras no haya un viaje en marcha ([El reloj del mundo](../map/12-world.md#avanzar-el-tiempo)).

**Qué ven las tablas:** `{{trip.weather}}`, el id del clima de hoy (`rain`), y cada valor que pone su estado, por su nombre (`{{today.fordModifier}}`, `when: { today.fordImpossible: true }`); al día siguiente, los mismos valores como `yesterday.weather`, `yesterday.fordModifier`. No hay `{{trip.weather.value}}`: el clima es su id, y sus valores son valores del día como el `set` de cualquier tabla.

Las Marcas Grises usan todos los tipos: mira [Las Marcas Grises](../bundled/02-grey-marches.md#donde-esta-cada-cosa).

## Modelos de tierra

Terreno con memoria: para cada terreno, lo probable que es que una casilla **junto a él** sea cada terreno, así la tierra que se decide o se genera sale coherente (los bosques siguen siendo bosques, las colinas se juntan en cordilleras, el agua en lagos) en vez de un mosaico. Son las tablas de probabilidades de los modelos de clima, puestas en el espacio en vez de en el tiempo.

```yaml
kind: land
id: default
name: La forma de la tierra
next: # para cada terreno, los pesos del terreno de una casilla vecina
  forest: { forest: 6, hills: 2, plains: 2 }
  hills: { hills: 4, mountains: 2, forest: 1 }
  mountains: { mountains: 5, hills: 3 }
  plains: { plains: 5, forest: 1, hills: 1 }
  lake: { lake: 5, plains: 1 }
start: { plains: 3, forest: 2 } # sin ningún vecina conocida
weights: { from: 2 } # la casilla desde la que se ve cuenta doble (sin esto: como cualquier otra)
```

- **Cómo se decide una casilla:** se suman las filas de todas sus **vecinas conocidas** (pintadas, o ya decididas) y se elige un terreno con esos pesos. Dos vecinos de bosque cuentan la fila del bosque dos veces; una casilla entre bosque y colinas tira hacia los dos. Un terreno sin fila en el modelo no suma nada. Sin ningún vecina conocida con fila, `start`; si todos los pesos son 0, la casilla se queda vacía.
- **`weights: { from: N }`**: la casilla desde la que se ve (la tierra que pisa el grupo, al descubrir) cuenta `N` veces en vez de una, así un viaje hacia lo desconocido tiende a seguir su propia tierra. Sin esto, todos las vecinas cuentan igual. Al generar tierra no hay tal casilla.
- Los ids son los terrenos del sistema (`place.terrain`); un modelo que nombra un terreno que las reglas de viaje de su sistema no tienen es un aviso.
- **Dónde se usa**, una vez que su sistema lo lista (`land: [land.default]`): en el **descubrimiento**, cuando los bindings dicen `discover: { terrain: { land: land.default } }` en vez de una tabla, o cuando la tabla del terreno le **pasa la decisión** (una entrada con `set: { land: land.default }`: la tabla decide primero, y el modelo el resto, mira [Descubrir el mapa](../oracle/07-connecting.md#7-descubrir-el-mapa)); y en el **Generar** de Mapa, que rellena casillas vacías con él.
- Solo decide el terreno: lo que hay en una casilla sigue siendo cosa de la tabla de contenido.

Traducciones: `name` y `description` en `locales/<idioma>/`, con la clave `land/<id>`. _La tierra sencilla_ de Core es el más pequeño, y sus _Las cuevas_ lo mismo bajo tierra; _La tierra de las Marcas_ de las Marcas Grises cuenta doble la tierra de la que vienes, y _Las galerías de los clanes_ corre por la roca en cuadrículas. Un modelo funciona en cualquier rejilla, con los terrenos que nombra.

## Hojas

Lo que tiene cada personaje del grupo, cuando un sistema los juega uno a uno (`sheet:` en su [sistema](#sistemas)). Los viajes tienen entonces una sección **Personajes** donde los añades, eliges quién actúa y cambias sus valores; las características del grupo pueden salir de ellos ([bindings](#bindings): `from`), y los objetos del grupo son los suyos juntos (`items.share`, abajo). PJ, compañeros, mercenarios o enemigos son todos personajes de una hoja.

```yaml
kind: sheet
id: companion
name: Compañero
values: # números que tiene cada personaje, con los límites que les da el sistema (ninguno: sin límite)
  survival: { name: Supervivencia, default: 1, min: 0, max: 5, display: pips, group: skills } # 5 puntos
  pathfinding: { name: Rastreo, default: 0, min: 0, max: 3, group: skills }
  maxHealth: { name: Salud máxima, default: 3, min: 1, max: 6, group: body }
  health: # otro valor como límite; una barra, roja por debajo de la mitad de su máximo, ámbar desde la mitad, verde desde tres cuartos
    {
      name: Salud,
      default: 3,
      min: 0,
      max: '{{self.values.maxHealth}}',
      display: bar,
      tones: { 0: danger, 50%: warning, 75%: good },
      group: body,
    }
  water: { name: Agua, default: 2, min: 0, max: 6, display: of } # 2 / 6
  nerve: { name: Temple, default: 8, steps: [4, 6, 8, 10, 12], display: die } # d8; -1 lo hace d6
  dread: { name: Pavor, default: 0, min: 0, max: 6, display: boxes } # 6 casillas
  vow: { name: Un juramento, default: 0, min: 0, max: 40, display: ticks } # diez casillas de cuatro marcas
  harm: # un nombre para cada valor, desde su mínimo: 0 es Ileso, 3 es Moribundo
    display: levels
    min: 0
    max: 3
    levels:
      [
        { id: unhurt, name: Ileso },
        { id: bruised, name: Magullado },
        { id: wounded, name: Herido },
        { id: dying, name: Moribundo },
      ]
  wounds: # sale de otros valores, nunca se pone: los sigue
    { name: Heridas, from: '{{self.values.maxHealth - self.values.health}}', min: 0, group: body }
main: health # el valor dibujado junto al nombre donde no cabe la hoja entera (las tarjetas de un combate, el grupo de un vistazo); sin él, el primero dibujado contra un máximo
glance: [harm] # más valores dichos debajo ahí, como los dibuja la hoja (el nombre de un nivel, un número); sin él, ninguno
build: { points: 2, values: [survival, pathfinding], max: 2 } # puntos que un personaje nuevo reparte entre ellos al crearlo
groups: # las tarjetas en las que se muestran los valores, en este orden
  skills: { name: Habilidades }
  body: { name: Cuerpo, folded: true } # plegado: solo lo que el juego ha cambiado (nunca lo que sale de otros), y un botón para verlo todo
conditions: # estados que un personaje tiene o no, y lo que el grupo no puede hacer mientras alguien lo tenga
  wounded: { name: Herido, blocks: [actions.forced-march] } # una acción del sistema
  sprained: { name: Tobillo torcido, blocks: [travel.move] } # marchar
  saddle-sore: { name: Molido de la silla, blocks: [modes.horse] } # una forma de viajar
  terrified: # se cumple por sí solo mientras el pavor esté lleno
    { name: Aterrado, when: { self.values.dread: { gte: 6 } }, blocks: [actions.night-march] }
  seasick: { name: Mareado, when: { trip.mode: boat } } # se cumple por sí solo, leyendo el mundo
  dazed: { name: Aturdido, lasts: rounds } # se da por unas rondas de un combate
  hidden: { name: Oculto, lasts: places } # se da por unos lugares, que se descuentan al entrar en cada uno
  steadied: { name: Entonado, lasts: minutes } # se da por unos minutos del tiempo del viaje
  marked: { name: Marcado, until: encounter.end, givers: true } # se va al acabar el combate; guarda quién lo dio
  shielded: { name: Protegido, adds: { health: 1 } } # mientras dura, la salud se lee con uno más (su valor no cambia)
relations: # tipos de relación que un personaje puede tener con cualquier cosa con referencia
  bond: { name: Vínculo, value: { min: 0, max: 3, display: pips } } # con un número, como puntos
  home: { name: Hogar }
```

- `values`: `default` (lo que tiene un personaje nuevo, 0 si falta; o dados entre llaves que se tiran para cada personaje nuevo, `default: '{{3d6}}'`, los mismos por muchas veces que se haga el mismo personaje; o los valores anteriores en la lista, `default: '{{self.values.toughness}}'`, así que la salud empieza en un máximo tirado para cada uno, o que da una plantilla), `min` / `max` (un número, o los otros valores de la hoja entre llaves, `'{{self.values.<id>}}'` o con [aritmética](09-syntax.md#variables), `'{{self.values.might * 2}}'`: el valor baja cuando baja ese; cada uno leído como está ahora, con lo que le suman condiciones y objetos, así que un máximo que una condición baja, `adds: { maxMomentum: -1 }`, baja también el valor), `steps` (los únicos números que puede ser, sus límites en lugar de `min` / `max`, `steps: [4, 6, 8]`: el `-1` de un efecto lo baja un escalón, de d8 a d6, `+1` lo sube uno, nunca más allá de los extremos, `'=N'` al escalón más cercano a N; un `default` es uno de ellos; se lee y se tira como el número, `1d{{self.values.nerve}}`), `from` (un valor que **sale de otros**, `'{{self.values.maxHealth - self.values.health}}'`: no se cambia a mano ni con efectos, los sigue tras cada cambio, dentro de su propio `min` / `max`; solo los valores de la hoja, sin dados, sin `default`, nunca hecho de sí mismo; un efecto sobre él no cambia nada y el diario lo dice), `plus` (lo que **suman los objetos** a un valor que se guarda como cualquier otro, mientras cuentan: se escribe como `from` con objetos, `{ sum: items.stealth, where: { place.tags: worn } }`, y su `where` lee cada objeto, su lugar y al personaje como `self.*` tal como lo guarda; así lo leen las tablas, las condiciones y la tarjeta, dentro de su propio `min` / `max`, como el `adds` de un estado, mientras los efectos cambian lo que guarda; llevado adonde su `where` no lo deja pasar, no suma nada; no va con `from`), `gain` / `loss` (cuánto suma o quita de verdad un efecto que le suma o le quita: una expresión entre llaves que lee `change`, cuánto escribe el efecto, siempre en positivo, y al personaje como `self.*`, nunca menos de 0, así que una ganancia nunca se vuelve pérdida: `gain: '{{max(1, change - self.values.hardy)}}'`, uno menos, al menos uno; `loss: '{{change + self.values.dread}}'`; solo los efectos que suman o quitan, nunca uno que fija, `'=0'`, ni lo que se edita a mano en la ficha; no va con `from`), `display` (cómo se dibuja: `number`, lo normal; `of`, el número y su máximo; `bar`, una barra; `boxes`, casillas; `ticks`, casillas que se llenan marca a marca, `ticks` por casilla (de 1 a 4, 4 si no lo dice), una pista de progreso con `max: 40`; `pips`, puntos redondos; `dial`, un reloj redondo; `levels`, un nombre de `levels`; `die`, un dado de su tamaño, `d8`, elegido entre sus `steps` si los tiene (no necesita `max`); `check`, una casilla para un sí o no, marcada mientras está por encima de su `min` (0 si falta), y un clic pone su `max` (1 si falta) o su `min`; todos menos `number`, `levels`, `die` y `check` necesitan un `max`, y dibujan tantas casillas, puntos o segmentos como él; `of` y `bar` pueden llevar un `of` en su lugar), `of` (frente a qué lo dibujan `of` y `bar` cuando no es su máximo, un número o valores de la hoja entre llaves, `of: '{{self.values.capacity}}'`: nunca es un límite, el valor puede pasarse, y las partes de `tones` son partes de él), `levels` (con `display: levels`: nombres en orden, cada uno un id o `{ id, name, description }`, el primero para el `min` del valor o el 0; más allá se ve el número), `tones` (un color desde un valor hacia arriba, `{ 0: danger, 2: warning, 4: good }`, o desde una parte de su máximo tal como esté, `{ 0: danger, 50%: warning, 75%: good }` (necesita un `max`), entre `good`, `warning`, `danger` y `accent`; un umbral también puede ser valores de la hoja entre llaves, `'{{self.values.capacity}}': danger`), `group` (uno de `groups`, cada uno una tarjeta). `track: true`, la forma antigua, es `display: boxes`. Cómo se muestra un valor no cambia nada de cómo juega. Mira [Hoja](../packs/07-sheet.md#cómo-se-muestran-los-valores).
- `build`: cómo se hacen los valores de un personaje nuevo, uno o una lista de ellos, cada uno un paso (`name`, y un `id` por el que se encuentra su traducción; un valor está solo en uno): `array` (números que coloca entre los valores, cada uno una vez: tantos como valores, o menos, y los que no reciben ninguno se quedan como empiezan; una serie fija, `array: [3, 3, 2, 1, 1]`), `adds: true` (cada número se suma al `default` del valor, en vez de ocupar su lugar), `only` (para un número, los valores que pueden recibirlo: `only: { 60: [swords, axes] }`; todo número tiene que caber en alguno), `points` (cuántos reparte entre ellos, una compra por puntos; con `array`, subiendo los números colocados; al menos uno de los dos), `values` (los valores a los que van, cada uno con un número del que empezar: sin dados, sin `from`, sin `steps`), `max` / `min` (lo que puede ser cualquiera de ellos al crearlo; si faltan, los límites de cada valor), `lower` (cuántos pueden quedar por debajo de su inicio, devolviendo cada uno un punto; si falta, cualquiera), `higher` (cuántos pueden quedar por encima; si falta, cualquiera: `higher: 1`, uno de dos, no los dos), `rise` (cuántos pasos puede subir cada uno; si falta, hasta su máximo: `rise: 1`, un rango cada uno), `with` (los puntos de un valor del personaje en vez de `points`, `with: self.values.xp`: tantos como tenga en ese paso, los gastados se le quitan y el resto se guarda, sin obligación de gastarlos; para la experiencia que se gasta al mejorar, no va con `points`, nunca es uno de sus `values` ni uno hecho de otros), `when` / `unless` (solo se pregunta cuando se cumplen, leídos como los de una tabla leen los pasos anteriores, `chosen.method: array`: colócalo tras ellos con `order`; si no se pregunta, deja sus valores como los dejaron esos pasos). Cada punto sube un valor un paso por encima de su inicio: su número de la serie, o si no su `default`. **Nuevo personaje**, en Personajes, los pide, y los valores cuyo `default` los lee (`'{{1d6 + self.values.res}}'`) se tiran después. Un personaje creado en otro sitio (un viaje, una ficha, una plantilla) empieza con los valores por defecto. `cost`: lo que cuesta cada paso en puntos, para juegos donde un rango más alto cuesta más, una lista desde 1 (`cost: [1, 2, 3, 5]`: llegar a 1 cuesta 1, llegar a 4 cuesta 5), o listas por el id de un valor o el de su grupo (`cost: { skills: [1, 2, 3, 5], combat: [2, 4, 6] }`, el resto un punto por paso); ninguno pasa del último paso con precio al crearlo, uno devuelto devuelve lo que costó y pueden sobrar puntos que ya no compran nada. Ver [Hoja](../packs/07-sheet.md#números-y-puntos-que-dar).
- `order`: el orden en que se piden los pasos de un personaje nuevo, cuando no es el de siempre (nombre, repartos, tiradas, tablas, elecciones, textos): cada paso por su clase y su id, `name`, `rolls`, `build` (el único reparto de la hoja), `build.<id>` (uno de una lista, o `build.0` por su sitio), `tables.<id>`, `items.choose.<id>`, `texts.<id>`; primero los de la lista, en ese orden, y el resto después, como siempre. Un reparto pedido después de una tabla, una elección o un texto parte de los valores que dejaron esos pasos (las habilidades de una cultura, y luego la experiencia encima); uno creado donde nadie elige (un jugador nuevo de una campaña) lo reparte por defecto desde ahí. Ver [Hoja](../packs/07-sheet.md#el-orden-de-los-pasos).
- `tables`: tablas que se tiran al crear un personaje nuevo, por id, cada una un paso de su creación (tras su `build` y sus tiradas, antes de sus `items.choose`, en el orden de la hoja, salvo que su `order` diga otro): `rolledOnly: true` (el jugador no puede quedarse con una de sus filas en vez de tirar, como puede por defecto) o `chosenOnly: true` (no se tira nada: se elige una de sus filas, que después se lee como `chosen.<id>: <fila>`), `table` (la tabla, oráculo o generador que se tira, `table.<id>` del pack de la hoja o `<pack>/<id>`), `when` / `unless` (como los de una elección, sobre los pasos anteriores), `name` y `description`. Lo que sale se escribe en el personaje con sus efectos sobre `self.*`: `self.values.<id>` (un número, `'=N'`, o dados que se tiran al crearlo, `'{{1d3}}'`), `self.items.<id>` (se da donde quepa) y `self.conditions.<id>`; los demás efectos no se tocan. La fila lee el personaje tal como va (`self.*`, `chosen.*`). Una tabla que tira una fila (`table:`) y que se elige (`choose: true`) la elige el jugador en el mismo paso, una al azar mientras no lo haga. **Tirar este paso** la vuelve a tirar; uno creado donde nadie elige también la tira, allí donde esté el Oráculo (un viaje, una ficha, los personajes de una campaña nueva). `tables: { past: { name: Pasado, table: table.past } }`, con las filas de la tabla `- { id: soldier, range: 1-2, result: 'Soldado', effects: { self.items.shield: 1 } }`.
- `conditions`: `blocks` dice lo que todo el grupo no puede hacer mientras alguno de sus personajes lo tenga: una acción (`actions.<id>`), `travel.move`, o una forma de viajar (`modes.<id>`). El viaje dice quién lo tiene. `when` hace que **se cumpla por sí solo** mientras se cumpla una [condición](08-conditions.md); no se pone ni se quita a mano ni con efectos (un efecto sobre él no cambia nada, y el diario lo dice): lee al personaje como `self.*` (`self.values.dread: { gte: 6 }`, `self.conditions: wounded`, `self.tags`) y, en un viaje, el mundo como lo ven las tablas (`trip.mode: boat`, `time.season: winter`, `place.terrain`…). Se recalcula tras cada cambio (un efecto, un resultado, un cambio a mano en la ficha, un paso del viaje, un turno del mundo); uno que lee el mundo lo sigue en el viaje, y fuera de uno (la aplicación Personajes) se queda como estaba la última vez. `unless` es una **inmunidad**: mientras se cumpla esa [condición](08-conditions.md) (que lee lo mismo que `when`), el estado que la lleva no se da, el que el personaje ya tenía se va, y el que se cumple por sí solo no se cumple (`poisoned: { unless: { self.tags: stone } }`; el _Tambaleándose_ de Core, nunca mientras se está _Firme_). Un estado es una condición con `when`; lo que pasa una vez (una línea, un efecto) es una [acción](10-actions-and-steps.md). `leaves: true` quita una copia de una [plantilla](#bestiarios) de los presentes en cuanto tiene el estado (por sí solo o por un efecto); a los personajes del propio grupo no les hace nada. `until` dice los momentos que lo acaban al llegar (`encounter.end`, `actions.camp.done` cuando el grupo ha acampado, `time.day-end`, `world.turn`… uno, o una lista: el primero que llegue), así que no hace falta que nada más lo quite: el _Desanimada_ de las Marcas Grises dura hasta que la Compañía descansa. Con `givers: true` guarda quién lo dio (quien actuaba en cada efecto), que se lee como `by.<estado>`: una marca que solo ayuda a quien la puso (`'characters[params.foe].by.marked': '{{acting.id}}'`, el _Calado_ de las Marcas Grises). `lasts: rounds` (o `turns`) lo hace un estado que se da **por un tiempo** en un combate: el número de un efecto lo da durante tantos (`acting.conditions.dazed: 2`, `'{{1d4}}'`; dado otra vez se suman, `'=0'` lo acaba, `true` lo da sin fin), que se descuentan al empezar cada ronda nueva (o cada turno propio del personaje), y se va cuando no queda ninguno y cuando acaba el combate; `lasts: places` lo da durante unos lugares, haya combate o no, que se descuentan al entrar el grupo en cada uno (también en la hoja del propio grupo: `party.conditions.hidden: 3`); `lasts: minutes` lo da durante unos minutos del tiempo del viaje, haya combate o no (las rondas de un combate no gastan ninguno): se descuentan según pasa el tiempo, marchando, descansando, esperando (`acting.conditions.steadied: 60`, una hora; `'{{60 * acting.values.level}}'`, una hora por nivel), y la tarjeta muestra el tiempo que queda (_quedan 1 h 15_); lo que queda se lee como `characters.<id>.left.<estado>`. No con `when`. `told: { gains, loses }` dice cómo lo cuentan un combate y el diario cuando alguien lo gana y cuando lo pierde, con las palabras del pack (traducidas como su nombre), `{{name}}` el nombre de ese: `told: { gains: '{{name}} cae' }`; sin él, _Nombre: Estado_. `adds: { <valor>: <número> }` suma a los valores del personaje mientras lo tiene (`adds: { dodge: -10 }`): así lo leen las tablas, las condiciones y la tarjeta, dentro de los límites de cada valor; el valor en sí (el que cambian los efectos) se queda como estaba. Cada clave, un valor de esta hoja. Una cantidad puede escribirse con lo que lee, un `{{…}}` entero sin dados: `adds: { dodge: '{{0 - 10 * map.values.howls}}' }`; se lee de nuevo cada vez que se asientan las condiciones (con lo que ven las tablas en un viaje: el mapa, el lugar, el grupo), la cantidad se guarda en la condición del personaje, y se queda como se leyó por última vez donde eso no se conoce (una lista de personajes). _Conoce el terreno_ de Core (guardia tanto como se haya explorado el mapa, dos como mucho), _Entre muertos inquietos_ de las Marcas Grises (Sigilo uno menos por cada punto de inquietud del mapa).
- `advances`: cómo mejoran sus personajes (un nivel, un rango), por id, cada uno ofrecido en su tarjeta mientras se cumple: `when` / `unless` (sobre `self.*`), `effects` (sobre `self.*`, antes de sus pasos: `{ self.values.xp: -3, self.values.level: 1 }`), `name`, `description`, y los pasos `build`, `tables`, `choose` (como `items.choose`) y `texts`, escritos como los de la hoja, que empiezan en el personaje tal como está. Ver [Hoja](../packs/07-sheet.md#cómo-mejora-niveles-y-rangos).
- `texts`: lo que un personaje escribe con sus palabras al crearlo, por id, cada cosa un paso tras sus elecciones y guardada en su tarjeta: `name`, `description`, `suggest` (una tabla, un oráculo o un generador que lo sugiere, tirado con **Sugerir**, que lee al personaje tal como va como `self.*`), `lines` (1 por defecto), `when` / `unless` (como los de una elección). Se lee como `self.texts.<id>` (`characters.<id>.texts.<id>` en un viaje). `texts: { vow: { name: Tu juramento, suggest: table.vows } }`.
- `items` (opcional): lo que tiene todo objeto y dónde va. `fields`: números que tiene cada objeto, como los valores (`default`, `min`, `max`, `steps` en su lugar para un dado que sube y baja de escalón, `display`, `levels`, `tones`; un límite puede leer los otros campos del objeto, `max: '{{item.segments}}'`, para que cada objeto tenga el suyo: un reloj de cuatro o de diez), y `spent: true` para uno que se gasta (al llegar a su `min` se acaba uno de ese objeto: la cantidad baja y el siguiente empieza de nuevo; necesita un `min`); nunca con el nombre de una clave propia de un objeto (`name`, `tags`, `count`, `place`…). `places`: dónde pueden ir los objetos, cada uno con `tags` (lo que lee `fits`), `size` (el campo de los objetos que mide lo que hay en él, cuando no es el `size` de la hoja: las manos se llenan por `hands`, las bolsas por `slots`), `room` (un número, o valores de la hoja entre llaves), `over` (como el de la hoja, para este lugar), `takes` (una condición sobre el objeto, `item.tags: ability`, además de su `fits`: lo que acepta el lugar), `carried: false` (lo que hay en él no cuenta en el `room` total: capacidades, un alijo) y `display: cards` (se muestra como cartas, cada una con su descripción y sus campos, en lugar de una lista con cantidades). Las **capacidades** (talentos, mañas, los niveles de una Maestría) son objetos en un lugar así: entradas de un catálogo con su etiqueta, que se dan y se quitan con efectos (`acting.items.tough: 1`), con lo que hacen escrito como valores hechos de ellas (`from: { count: items, where: { item.id: tough } }`) y acciones disponibles mientras se tiene una. `size`: el campo que ocupa el sitio de un lugar (× cuántos; si falta: uno por objeto); un campo que un objeto no lleva (guardado antes de declararse) lee su `default`. `bundle`: el campo que dice cuántos de un mismo objeto comparten una unidad de su tamaño (cosas ligeras de diez en diez por hueco, monedas de cien en cien): un montón ocupa su cantidad entre él, redondeando hacia arriba, × su tamaño, así que uno más en un fardo que no está lleno no ocupa sitio (`bundle: bundle`, raciones con `bundle: 3`). `over`: si los lugares (y `room`) admiten más de su sitio: `allow` (por defecto: el sitio solo se muestra) o `refuse` (no entra nada que no tenga sitio: se rechaza moverlo ahí, y lo que dé un efecto va al primer lugar donde quepa con sitio, luego a un contenedor con sitio, luego a un lugar que admita más; lo que siga sin sitio queda como diga `full`); si el sitio encoge después, lo que ya hay se queda. `room`: cuánto lleva un personaje en total (un número, o los valores de la hoja entre llaves, `room: '{{self.values.capacity * 2}}'`), medido con `size` sobre todos los objetos, también los de dentro de contenedores y los que no están en ningún lugar; con `over: refuse` no se admite más, y cada lugar conserva su propio `over`. `full`: qué pasa con lo que da un efecto sin sitio libre, cuando ya entró todo lo que cabía: `leave` (por defecto: se queda atrás, con una línea en el diario) o `ask` (espera en la tarjeta del personaje en ningún lugar, y el viaje espera hasta que el jugador suelte algo o lo mueva a un lugar); una tarjeta nunca añade a mano lo que no tiene sitio. Lo que gana el grupo va primero a los personajes con sitio, y a uno cuya hoja pregunte si nadie tiene. `share`: cómo se reparte entre los personajes de esta hoja lo que el grupo gasta o gana de un objeto: `even` (lo normal: se quita a quien más lleva y se da a quien menos, de uno en uno) u `order` (primero el primer personaje); el **Preguntar quién da** de un viaje deja que el jugador lo cambie cada vez. `start`: lo que lleva un personaje nuevo de esta hoja, de los catálogos del sistema (`start: { ration: 2 }`); en la hoja del propio grupo, con lo que empieza un viaje nuevo. `choose`: lo que un personaje nuevo elige entre las entradas de un catálogo al crearlo, por id de elección: `from` (el catálogo, `items.<id>`), `where` (una [condición](08-conditions.md) sobre cada entrada, leída como `item.*`: su `id`, `tags` y números, con el personaje tal como va como `self.*` y el id de la entrada como `candidate`; sin ella, todas; las que tienen un `needs` que el personaje no cumple no se ofrecen), `effects` (lo que hace elegir cada una en vez de darla, con la elegida como `entry`: `{ 'self.items[entry].power': 1 }`; hace falta cuando `from` es lo que tiene en uno de sus lugares, `self.places.<lugar>`), `count` (cuántas distintas, 1 si falta) y `default` (el id de una entrada o una lista, no más que `count`: lo que da **Crear ya** al hacer un personaje paso a paso (**Nuevo personaje** de Personajes, **Añadir un personaje** de un viaje, la hoja de una ficha, los personajes de una campaña nueva), o a uno creado donde nadie elige, y lo elegido de entrada; sin él, nada), `when` / `unless` (una [condición](08-conditions.md) sobre los pasos anteriores: solo se pregunta mientras `when` se cumpla y `unless` no, leída en el personaje tal como lo dejaron los pasos anteriores, `self.*`, y lo que eligieron, `chosen.<elección>`; una que no se pregunta no da nada, ni su `default`), `buy` (se compra, no se da: `with`, el valor del personaje con que se paga tal como lo dejaron los pasos anteriores, `self.values.<id>`, no uno hecho de otros, y `price`, el campo de las entradas que dice lo que cuesta cada una, `item.<campo>`; una entrada puede comprarse varias veces, `count` pasa a ser lo más en total, y lo gastado se resta del valor; lo que no puede pagar no se compra); `name` y `description` como cualquier parte. `choose: { weapon: { from: items.gear, where: { item.tags: weapon }, default: sword } }`. **Nuevo personaje** en Personajes las pide, y lo elegido va donde quepa, como lo que da `start`. Un valor puede **salir de los objetos**: `from: { sum: items.slots }`, `{ max: items.armour, where: … }`, `{ min: … }`, `{ count: items }` (cuántos), con `where` una condición sobre cada objeto (`item.id`, `item.tags`, `item.place`, `item.within`, el lugar de más arriba, `item.inside`, dentro de un contenedor, sus campos) y su lugar (`place.tags`). Las tablas leen los objetos de un personaje como `characters.<id>.items.<objeto>.count` (y los campos del primero, `….items.torch.uses`), `….items.tags` (todas las etiquetas) `….places.<lugar>.used` / `.room` / `.keys` (las claves de los objetos que hay justo en él, una por cada uno: `mail`, `mail-2`) / `.slots` (hueco a hueco, cada clave tantas veces como el sitio que ocupa: `'acting.items[acting.places.belt.slots[1]]': -1` pierde lo que llena el primer hueco), un objeto por su clave cuando no es su id (`….items.mail-2.wear`), cuántos se llevan sin identificar y conocidos (`….items.flask.unknown`, `.known`), y `….carried.used` / `.room` (todo lo que lleva, frente a `room`) y `….carried.keys` (cada objeto que tiene por su clave, esté donde esté: el `from: acting.carried.keys` de un parámetro ofrece cada uno); los efectos los cambian, `acting.items.torch: -1`, `party.members.items.torch.uses: -1`, y uno de ellos por su clave (`acting.items[params.piece].wear: -1`), o se lo pasan a otro personaje (`acting.items[params.piece].to: '{{params.trader}}'`). Mira [Objetos](../packs/08-items.md) y los [catálogos](#catalogos-de-objetos).
- `relations`: a qué puede estar unido un personaje, por referencia (`character:mara`, `poi:<id>`, `region:<nombre>`, `hex:<col,fila>`, una nota…), cada relación de uno de estos tipos, con un número si el tipo tiene límites (`value: { min, max }`, dibujado con su propio `display` y `tones`, todos menos `levels`). Un viaje las lee donde está el grupo: `place.related` (quién está unido a esta casilla, su región o un lugar en ella) y `place.relations.<tipo>`; Mapa las dibuja como hilos desde el grupo (**Jugar → Mostrar relaciones**).
- Las condiciones y tablas leen cada personaje como `characters.<id>.…`, al que actúa ahora como `acting.…`, y los ids del grupo como `party.members`; los efectos los cambian (`party.members.values.health: 1`, `acting.conditions.wounded: true`). Mira [Lo que ven las tablas](04-what-tables-see.md#personajes).
- Se traduce como cualquier otro tipo, con la clave `sheet/<id>`, por valor, grupo, estado y relación (`values: { health: { name: Salud } }`), y los niveles por id (`values: { harm: { levels: { unhurt: Ileso } } }`).
- **La hoja del propio grupo** (`partySheet:` en su [sistema](#sistemas)) es una hoja como esta para el grupo en sí: lo que es de todo el grupo (moral, fatiga, mercenarios…), en cada viaje, viaje quien viaje, mientras los personajes se unen y se van. Las tablas la leen como `party.values.<id>`, `party.conditions` y `party.tags`; los efectos la cambian (`party.values.morale: -1`, `party.conditions.shaken: true`), dentro de sus límites; un viaje nuevo empieza con el `default` de cada valor. Lo que lleva el grupo es un valor de ella (`party.values.food`), u objetos: `party.items.<objeto>` son los suyos y los de sus personajes juntos (`party.items.ration.count`, todo objeto de los catálogos está ahí desde 0; cada uno de los que tienen por su clave en `party.carried.keys`, para que el `from:` de un parámetro los ofrezca todos, cada uno leído como `party.items[candidate]`), un efecto sobre ellos (`party.items.ration: -3`) quita primero de los suyos y luego de los personajes según el `share` de su hoja, y lo ganado va a los personajes igual (a los suyos si no tiene ninguno); los `blocks` de sus estados detienen a todo el grupo. Una característica del grupo puede ser uno de sus valores (`stats: { morale: { from: { party: morale } } }`): la característica es ese valor, toma sus límites, y los efectos sobre `party.stats.morale` cambian la hoja. El viaje enseña su ficha encima de los personajes.
- **La hoja propia de cada mapa** (`mapSheet:` en su [sistema](#sistemas)) es una hoja como esta para cada mapa: lo que un mapa guarda como suyo (la alarma de una mazmorra, los dados de un dominio, cuán inquietos están sus muertos), llegue quien llegue. Las tablas leen la del mapa en el que está el grupo como `map.values.<id>`, `map.conditions` y `map.tags`; los efectos la cambian (`map.values.alarm: 1`), dentro de sus límites; sus estados se cumplen por sí solos con `when` (`self.values.alarm: { gte: 3 }`). Cada mapa tiene la suya, que guarda su campaña: un mapa empieza con el `default` de cada valor la primera vez que un viaje juega en él (los tirados, `'{{1d6}}'`, tirados para ese mapa), y un viaje que se va y vuelve, o un viaje nuevo allí, la encuentra como la dejó. Un viaje sin mapa (Viajes) guarda una propia. El viaje enseña su tarjeta en la pestaña **Grupo**, con el nombre que le da la hoja (_Este mapa_ si no tiene).
- **La hoja propia de cada lugar** (`placeSheet:` en su [sistema](#sistemas)) es una hoja como esta para cada lugar de un mapa (una casilla, una sala que se juega como un lugar): lo que recuerda un lugar (una ruina explorada, la trampa de una sala, una cripta que sigue inquieta). Las tablas y las condiciones leen la del lugar en el que está el grupo como `place.values.<id>` y `place.conditions` (junto a lo que el mapa dice del lugar: `place.terrain`, `place.tags`, sus valores), y una comprobación al entrar en un lugar lee la de ese lugar; los efectos la cambian (`place.values.searched: 1`, `place.conditions.trapped: false`), dentro de sus límites; sus estados se cumplen por sí solos con `when`. Sus etiquetas no se leen: las etiquetas de un lugar son las del mapa. Un lugar empieza con el `default` de cada valor (los tirados, tirados para ese lugar de ese mapa, los mismos cada vez que se lee); solo se guardan los lugares en los que algo cambió, en la campaña para cada mapa (un viaje sin mapa guarda los suyos). Una acción que se toma una vez en cada lugar: `unless: { place.values.searched: { gte: 1 } }`. El viaje enseña su tarjeta en la pestaña **Aquí** (_Este lugar_ si no tiene nombre).

```yaml
kind: sheet
id: dungeon
name: La mazmorra
values:
  alarm: { name: Alarma, default: 0, min: 0, max: 3 }
  depth: { name: Profundidad, default: '{{1d6}}' } # tirada para cada mapa
conditions:
  roused: { name: Alerta, when: { self.values.alarm: { gte: 3 } } }
```

## Catálogos de objetos

Lo que pueden llevar los personajes de un sistema (`items:` en su [sistema](#sistemas), una lista: tantos catálogos como quiera). En la tarjeta de un personaje, **Añadir un objeto** los ofrece por su nombre; los efectos dan un objeto de ellos cuando un personaje aún no tiene ninguno. Lo que tiene todo objeto (sus campos) y dónde va (los lugares) lo dice el `items:` de la [hoja](#hojas).

```yaml
kind: items
id: gear
name: Gear
items:
  rope: { name: Rope, description: Fifty feet of hemp., tags: [climbing] }
  torch: { name: Torch, uses: 3, tags: [light] } # un número para un campo de la hoja
  mail: { name: Mail shirt, slots: 2, armour: 2, fits: { place.tags: worn } } # solo puesta
  backpack: { name: Backpack, fits: { place.tags: back }, holds: { room: 6, tags: [pack] } }
  flask: # se encuentra sin identificar; lo usa Bebérselo de las reglas
    { name: Healing draught, unknown: { name: A cloudy flask }, use: actions.drink }
```

- Cada objeto, con un id con el que lo nombran los efectos y las tablas (nunca `tags`, sin puntos): `name`, `description`, `tags`, un número por cada campo que declara la hoja (si falta: el `default` del campo; un campo que la hoja no declara es un aviso), `fits` (una [condición](08-conditions.md) sobre el lugar, `place.id` y `place.tags`; si falta: cualquier lugar) `holds` (un contenedor: `room`, cuánto cabe dentro, `tags`, qué es como lugar, y `over`, `allow` o `refuse` como un lugar de la hoja; si falta: el de la hoja) y `needs` (lo que necesita un personaje para tenerlo, una condición leída con él como `self` y la entrada como `item`: `self.values.level: { gte: 3 }`, `self.items.quick.count: { gte: 1 }`; una acción que lista el catálogo solo ofrece aquellos cuyo `needs` se cumple, y uno que se da de todos modos se da, con una línea en el diario), `unknown` (lo que se lleva mientras nadie sabe qué es: un `name` y una `description` que se enseñan en lugar de los suyos; se da así con `acting.items.<id>.unknown: 1` y se identifica con `….known: 1`) y `use` (una de las acciones del sistema, `actions.<id>`, que hace el **Usar** del objeto en la tarjeta de un personaje durante un viaje, actuando el personaje y con el objeto leído como `params.item`; si no se sabe qué es, primero se identifica; esa acción no tiene botón propio; una acción que el sistema no tiene es un aviso).
- Un personaje guarda una copia de lo que tenía un objeto al cogerlo, así que se lee igual sean cuales sean los packs cargados (también sus etiquetas, que un efecto puede cambiar para ese solo: `….items[params.blade].tags: '+hallowed'`, [Sintaxis](09-syntax.md#cambiar-el-grupo-effects)); un objeto escrito a mano tiene un nombre, cuántos, sus etiquetas y los valores por defecto de la hoja.
- Dos catálogos con el mismo id de objeto: gana el primero de la lista.
- Se lee por su id allí donde se lee un valor: `items.<catálogo>.<entrada>.<campo>` (`'{{items.gear.rope.price}}'`, `items.gear[params.ware].price`), lo que cobra una tienda que vende de él ([Lo que ven las tablas](04-what-tables-see.md#los-catalogos-del-sistema-items), [Comprar y vender](10-actions-and-steps.md#comprar-y-vender)).
- Se traduce con la clave `items/<id>`, por objeto (`items: { rope: { name: Cuerda } }`).
- Cómo se juega, con un ejemplo que seguir: [Objetos](../packs/08-items.md).

## Bestiarios

Plantillas de personajes de las que los resultados de un sistema hacen copias (`bestiary:` en su [sistema](#sistemas), una lista: tantos como quiera): criaturas y tipos de PNJ (un guardia, un bandido) por igual. Un efecto `present.<plantilla>: 3` hace tres copias donde está el grupo, cada una un personaje de la hoja de la plantilla que tira sus propios números; un viaje las guarda como **los presentes**, junto al grupo, hasta que se van. Los PNJ únicos no son plantillas: son personajes del plantel.

```yaml
kind: bestiary
id: beasts
name: Beasts
sheet: sheet.beast # la hoja de cada plantilla, salvo que una diga la suya
behind: leave # las copias que el grupo deja atrás desaparecen (sin él: se quedan)
templates:
  wolf:
    name: Wolf
    tags: [beast, pack]
    values: { health: '{{1d4+1}}', bite: 1 } # cada copia tira la suya
    actions: table.wolf-turn # lo que hace en su turno en un combate (sin él: lo del sistema)
    follows: { not: { acting.conditions: fed } } # va con el grupo cuando se marcha, salvo si está saciada
    token: { icon: 'game:wolf-head', kind: enemy } # cómo se dibuja en un mapa
  leader:
    like: wolf # una variante: lo del lobo, y lo que cambia
    name: Pack leader
    tags: [leader]
    values: { health: '{{2d4+2}}' }
  bandit:
    sheet: sheet.companion # un tipo de PNJ sobre la hoja de los personajes
    name: Bandit
    names: table.names # cada copia con un nombre de una tabla (sin él: Bandit 1, Bandit 2 y así)
    items: { knife: 1, ration: '{{1d2}}' } # de los catálogos del sistema
    conditions: [outlaw]
    behind: stay # esta se queda donde se la encontró
  chest:
    sheet: sheet.chest # una cosa con una hoja propia (su cerradura, su trampa)
    name: Chest
    fights: false # una cosa de aquí, no un enemigo: no es un bando de un combate
```

- Cada plantilla, por un id con el que la nombran los efectos y las tablas (nunca `all`, `count`, `tags`, `ids` ni `fighters`, sin puntos): `name`, `description`, `sheet` (una [hoja](#hojas) de este pack o de una dependencia; sin ella: la del bestiario), `values` (números, o `{{…}}` que tira cada copia; sin ellos: el `default` de la hoja), los `conditions` y `tags` con los que empieza, `items` (cuántos de cada uno, de los [catálogos](#catalogos-de-objetos) del sistema, números o tiradas; sin ellos: el `items.start` de la hoja), `names` (una tabla, oráculo o generador que se tira para el nombre de cada copia), `actions` (lo que hace una copia en su turno en un [combate por turnos](#combates): una tabla que se tira por ella, actuando como ella), `token` (cómo se dibuja en un mapa: `icon`, `kind`, uno de `pc`, `npc` o `enemy`, y `color`; su `icon` es también su cara en las tarjetas y el orden de un combate, si no su inicial), `behind`, `follows`, `fights`, `side` y `like`.
- `like`: una variante de otra plantilla de este bestiario: toma la hoja, los valores, los objetos, los textos y el token de esa, y añade sus etiquetas y estados; lo que escribe ella gana. Una plantilla que es variante de sí misma se rechaza.
- `behind`: qué pasa con las copias cuando el grupo deja su sitio: `stay` (lo normal: siguen ahí, y vuelven a estar presentes si el grupo vuelve) o `leave` (desaparecen, con una línea en el diario, así que la siguiente visita tira su encuentro de nuevo). El del bestiario, salvo que una plantilla diga otra cosa. Una copia que el jugador arrastra a otro lugar en un mapa no se deja atrás: se queda allí.
- `follows`: si las copias se van con el grupo cuando deja su sitio (una persecución): `true`, `false` (lo normal) o una [condición](08-conditions.md), leída para cada copia actuando ella (`acting.*`: sus estados, valores, etiquetas) y con el viaje tal como está al llegar al siguiente sitio, antes de que se tire nada allí (lo que dura hasta otro sitio, `lasts: places`, aún vale). Las que lo siguen están entre los presentes allí, con una línea en el diario (_Os siguen hasta aquí: Lobo gris, Lobo gris 2_); las demás se quedan atrás, según diga `behind`. Así un sistema declara cómo darles esquinazo: por la forma de viajar (`not: { trip.mode: riding }`), por un estado que les da una acción a un coste (carne que se echa a los lobos: `not: { acting.conditions: fed }`) o uno que da al grupo (`not: { party.conditions: got-away }`). El del bestiario, salvo que una plantilla diga otra cosa; una variante toma el de su plantilla. Una copia que el jugador aparta del grupo arrastrándola no sigue a nadie.
- `side`: en qué bando están sus copias, `foes` (los que encuentra el grupo: por defecto) o `party`, sus **aliados** (un sabueso, una criatura invocada, un mercenario). Un aliado va con el grupo a donde vaya (como `follows: true`, salvo que su propio `follows` diga otra cosa: `follows: { place.region: { eq: Ashford Vale } }` cabalga con él solo ahí, y se queda atrás más allá), lucha en su bando en un [combate por turnos](#combates) y juega sus propios turnos con su `actions`. Se muestra en **Aquí**, marcado **Aliado**, pero no está entre los que se encuentra: `present.*` (`present.count`, `present.ids`, `present.tags`, `present.fighters`, `present.highest`…) y `present.all` lo dejan fuera, y lo lee `party.allies.*` (`party.allies.count`, `.ids`, `.tags`, `.conditions`, `.highest.values.<id>`, `.lowest.values.<id>`), con efectos que alcanzan a cada aliado como `party.allies.values.health: '=8'`; `present.<plantilla>` (sus copias) y `characters.<id>` lo siguen nombrando. Sus datos dicen `side: party` (`acting.side`, `characters[target].side`); los que se encuentra dicen `side: foes`. Un aliado que no lucha (también con `fights: false`) es alguien a cargo del grupo: marcado **Con vosotros**, va con él, en `party.allies` pero no en `party.allies.fighters` ni en un combate (el _Caminante_ de Core). El del bestiario, salvo que una plantilla diga otra cosa; una variante toma el de su plantilla.
- `played: true`: los turnos de un aliado en un [combate por turnos](#combates) los juega **el jugador**, como los de un miembro: las acciones del combate, actuando como él (con sus valores y sus objetos), en lugar de su tabla de `actions`. No cuenta para un enemigo.
- `copies`: **como quién** se hace una copia (`'{{acting.id}}'`, quien la hace venir): los valores, los objetos y las etiquetas de ese personaje tal como están entonces, con los de la plantilla por encima. Necesita la misma `sheet` que él; si no se encuentra a nadie, se hace como cualquier copia. Con `side: party` y `played: true`, un doble que juegas tú (la _Imagen_ de Core, el _Doble de niebla_ de las Marcas Grises).
- `fights`: si sus copias luchan (sin él: sí). `fights: false` hace una **cosa presente que no lucha**: un cofre, una trampa, un altar, alguien con quien uno se cruza y que no es un enemigo. Está entre los presentes como cualquier copia (su tarjeta en **Aquí**, `present.<plantilla>`, `present.count`, `present.ids`, los efectos y las acciones dirigidas a ella), pero un [combate por turnos](#combates) la deja fuera (sin turno, no está en el bando de los enemigos) y `present.fighters` no la cuenta, así que los combates de un sistema y su _acosado_ leen `present.fighters.count` y un cofre solo no es motivo para luchar. Las acciones dirigidas a una la eligen entre las de aquí con un parámetro (`chest: { from: present.ids, where: { 'characters[candidate].conditions': locked } }`) y la cambian (`'characters[params.chest].values.lock': '=0'`); el estado de su hoja que `leaves` (_Abierto_) la quita cuando ya se ha terminado con ella. Una variante lo toma de la plantilla a la que se parece; un personaje del elenco traído aquí conserva el de su plantilla.
- Una copia se hace una vez: los cambios posteriores de la plantilla no tocan las copias ya hechas. Su id es el de la plantilla (`wolf`, `wolf-2`, `wolf-3`), y su nombre el de la plantilla, numerado desde 1 cuando llegan varias a la vez (_Lobo 1_, _Lobo 2_; una sola es _Lobo_), o tirado en `names`.
- Un estado de la [hoja](#hojas) con `leaves: true` quita una copia de los presentes en cuanto lo tiene: uno que se cumple por sí solo (`down` con `when: { self.values.health: { lte: 0 } }`) o uno que pone un efecto (`routed`).
- Cuando una copia deja a los presentes (por un estado así, quitada por un efecto, `present.foe: -1`, o dejada atrás; no cuando la quita el jugador), llega el momento `present.leave`, actuando ella (`acting.*`), leída tal como estaba al irse: una acción `on: present.leave` (o una comprobación `at:`) registra lo que llevaba, su condición dice cómo se fue (`when: { acting.conditions: down }`), sus etiquetas y `acting.template` quién era. El _Registrar al caído_ de Core, el _Despojar a los caídos_ de las Marcas Grises.
- Las tablas, las condiciones y los efectos llegan a ellas como `present.*` y `characters.<id>.*`: [Lo que ven las tablas](04-what-tables-see.md#los-presentes-present), [Sintaxis](09-syntax.md#cambiar-el-grupo-effects).
- Una plantilla cuya hoja no se encuentra es un problema; los valores y estados que su hoja no declara, y los objetos que no tiene ningún catálogo del sistema, son avisos.
- Un pack que añade un mapa o una campaña trae también sus bestiarios, después de los del sistema.
- Se traduce con la clave `bestiary/<id>`, por plantilla (`templates: { wolf: { name: Lobo } }`).

## Lugares

Plantillas de puntos de interés que los resultados de un sistema crean en la casilla del grupo (`places:` en su [sistema](#sistemas), una lista: tantos como quiera): ruinas, santuarios, campamentos, guaridas. Un efecto `place.pois.<lugar>: 1` crea uno allí; sobre un mapa en la aplicación Mapa se escribe en el mapa como un punto de interés que recuerda de qué se hizo (**Hecho a partir de**), con las etiquetas de la plantilla añadidas a su casilla, como el descubrimiento escribe lo que encuentra; en un viaje sin mapa (la aplicación Viajes) lo anota el diario.

```yaml
kind: places
id: sites
name: Sitios
places:
  ruins:
    name: Ruinas
    description: '{{result}}' # el texto del resultado que lo crea
    icon: game:castle-ruins # un icono del mapa
    tags: [ruins] # se dan a su casilla: las leen las reglas (place.tags: ruins)
  camp:
    name: Campamento
    description: Un campamento de {{1d6+2}} viajeros # se tira al crearlo
    icon: game:campfire
    tags: [camp]
    fields: { fires: '{{1d3}}', kind: travellers } # los campos del punto de interés
```

- Cada lugar, con un id por el que lo nombran los efectos (sin puntos): `name` (obligatorio), `description`, `icon` (el id de un icono del mapa, `game:<nombre>`, como los lista el selector de iconos de Mapa), `tags` y `fields`.
- `description` y los valores de `fields` pueden llevar `{{…}}`: se leen del resultado que crea el lugar (`{{result}}`, sus valores `set`, los datos del viaje) y se tiran (`{{1d6}}`), una vez, al crearlo.
- `tags` van al **casilla**, no al punto de interés: son lo que leen las condiciones (`place.tags: shrine`), como el `set: { tags }` del descubrimiento. Sus `fields` se quedan en el punto de interés y se leen en su casilla como `place.poi.<campo>`.
- Un lugar se crea una vez: los cambios posteriores a su plantilla no tocan los lugares ya creados, y en el mapa es vuestro para editarlo o quitarlo como cualquier otro punto de interés.
- Los resultados los crean con un efecto: los `effects: { place.pois.ruins: 1 }` de una entrada, un paso de una acción, una carta de un mazo, o el contenido del **descubrimiento** (`discover.contents`), cuya entrada crea entonces el lugar en vez de un punto de interés simple hecho de su texto ([Descubrir el mapa](../oracle/07-connecting.md#7-descubrir-el-mapa)). El número dice cuántos (`2`, `'{{1d2}}'`); un lugar que no tiene ningún catálogo no crea nada, y el diario lo dice.
- Un pack que añade un mapa o una campaña trae también sus catálogos de lugares, después de los del sistema.
- Se traduce con la clave `places/<id>`, por lugar (`places: { ruins: { name: Ruinas } }`).

## Piezas

Formas de casillas dibujadas en texto, colocadas en casillas vacías según llega el grupo (`pieces:` en su [sistema](#sistemas), una lista). Qué hace cada parte, en palabras sencillas: [Piezas](../packs/25-pieces.md).

```yaml
kind: pieces
id: deep
name: The deep ways
grid: square # or hex: rows half a cell apart, marks two characters from each other
marks: # what each mark lays; a space lays nothing
  '.': stone-floor
pieces:
  passage:
    name: Passage
    cells: |
      A
      .
      .
      B
    exits: # each letter stands on the cell beyond the piece, next to one of its cells
      A: { kind: door, entry: true } # entry: it may be the way in (none says: any)
      B: { kind: door, tags: [narrow] }
  stairs:
    name: Stairs down
    cells: |
      A
      .
      B
    exits:
      A: { kind: door }
      B: { kind: way-in, newMap: { name: The deeper ways } } # a map of its own, made as it's laid
  crypt:
    name: Crypt
    room: true # played as one place
    tags: [crypt] # on its cells: place.tags
    fields: { danger: 2 } # on its cells or its room: place.danger
    contents: table.crypt-contents # rolled on coming in, instead of discover.contents
    turn: false # laid as drawn (by default it may be turned and mirrored)
    cells: |2
       A
      ...
      ...
    exits:
      A: { kind: door }
```

- `marks` y `cells` son obligatorios. Las letras mayúsculas de un dibujo son salidas y todas deben declararse en `exits`, cada una con su `kind` de conexión; una letra debe quedar junto a exactamente una casilla de la pieza, lo que da su dirección.
- Una primera línea que empieza más adentro que la siguiente necesita `|2` tras `cells:`, para que YAML conserve sus espacios.
- Una pieza sin salidas se coloca desde cualquier lado.
- `exits` admite también `name`, `tags` y `fields`: `C: { kind: hidden-path, fields: { state: hidden } }` es un camino que encuentra una comprobación, y `B: { kind: door, fields: { state: barred } }` una puerta colocada cerrada, que el `passable` de su tipo mantiene así hasta que una acción cambia su estado. Los dados de un valor se tiran al colocar la pieza, cada salida su tirada, y quedan en el mapa: `fields: { state: barred, bar: '{{1d3}}' }`.
- `exits:` junto a `pieces:` (el del catálogo) dice qué tiene cada salida de un tipo, salvo que la salida diga otra cosa: `exits: { door: { fields: { lock: '{{min(max(1d20 - 11, 0), 1)}}' } } }` tira una cerradura para cada puerta colocada; los `fields` propios de una salida ganan en una clave que compartan.
- `newMap: true` (o `newMap: { name: … }`, el nombre del mapa nuevo, traducido como los demás textos): la salida lleva a un mapa propio, creado al colocar la pieza: un [submapa](../map/13-sub-maps.md) en blanco dibujado como el mapa, que cuelga de la casilla de la pieza junto a la letra, con un camino del `kind` de la salida; sin nombre, se llama como el mapa de arriba. Nunca es la entrada, y no deja conexión más allá. [Piezas](../packs/25-pieces.md#una-salida-a-un-mapa-nuevo).
- Se ata como `discover.piece` en los [bindings](#bindings): `piece: { resolve: table.next-piece, first: room, tries: 3, otherwise: dead-end, keepOpen: true }`, una tabla o un mazo cuyos resultados hacen `set: { piece: <id> }`. `keepOpen` (`true`, o una condición sobre lo que ve la tabla, `{ pieces.total: { lt: 8 } }`, también la hoja del propio mapa: `{ pieces.room: { lt: '{{map.values.rooms}}' } }`): mientras se cumple, una pieza que no dejaría ninguna salida por cruzar en todo el mapa no cabe; `otherwise` se coloca igualmente.
- Se traduce con la clave `pieces/<id>`, por pieza (`pieces: { passage: { name: Pasillo } }`).

## Facciones

Los poderes del mundo de un sistema (`factions:` en su [sistema](#sistemas)): cada uno, un personaje de una [hoja](#hojas) (sus valores, estados y relaciones) que tiene casillas de un mapa, y juega un turno en cada **turno del mundo**. En la vista Mundo de Mapa se traen a un mapa, se dibujan y se juegan ([Facciones](../map/12-world.md#facciones)).

```yaml
kind: factions
id: default
name: Los poderes del reino
sheet: sheet.faction # la kind: sheet con la que se hace cada facción (de este pack, o pack/kind.id)
turn: table.faction-turn # lo que tira cada una en su turno: una tabla, oráculo, generador o mazo
every: 7 # días del reloj del mundo entre turnos (sin poner o 0: solo a mano)
factions:
  the-crown:
    name: La Corona
    color: '#c9a227' # sus tierras en el mapa
    values: { strength: 4 } # valores iniciales (el resto: los de la hoja)
    # Dónde empieza: todas las casillas cuyo lugar cumple esta condición, en cualquier mapa
    # (una facción posterior en la lista se queda la casilla que quiere una anterior).
    territory:
      any: [{ place.region: The Royal Vale }, { place.tags: royal-castle }]
  the-rebels:
    name: Los Rebeldes
    color: '#8b1e1e'
    turn: core/table.faction-turn # una tabla de turno propia (aquí, la de Core)
```

- Una **tabla de turno** ve a la facción a la que le toca como `faction.*` (`faction.values.strength`, `faction.territory`: cuántas casillas tiene, `faction.id`) y a todas como `factions.<id>.*`, además de lo del reloj del mundo. Los **efectos** de sus entradas cambian el mundo: `faction.values.strength: 1`, `faction.conditions.at-war: true`, `factions.the-rebels.values.strength: -1` (otra facción), `faction.territory: 1` (una casilla más, desde su frontera: primero tierra de nadie, luego la de un vecino) o `-1`, `world.clocks.the-siege: 1` (un [reloj de progreso](#relojes-de-progreso), por su id).
- En todo lo demás (viajes, tiradas a mano, descubrimiento), `factions.<id>.*` y `place.faction` (el id de la facción que tiene la casilla) las leen: [Lo que ven las tablas](04-what-tables-see.md). En un mapa que las tenga, los resultados de un viaje también las cambian, y hacen avanzar los relojes de progreso del reloj del mundo: `factions.fort-keld.values.reputation: 1`, `world.clocks.the-wyrm-wakes: 1` (el peaje y las luces embrujadas de las Marcas Grises).
- Se traduce con la clave `factions/<id>`, por facción (`factions: { the-crown: { name: La Corona } }`). La `core/table.faction-turn` de Core es una tabla de turno para cualquier juego (crece, aguanta, conspira o pierde terreno).

## Relojes de progreso

Los relojes de progreso con los que empieza el mundo de un sistema (`clocks:` en su [sistema](#sistemas)): segmentos que se llenan según algo avanza (una amenaza, un plan, una temporada de saqueos), cada uno con qué es de él una vez lleno. Lo que pasa cuando uno se llena es cosa de las [reglas del mundo](#las-reglas-del-mundo). Llegan con el reloj del mundo al ponerlo en marcha (el panel Mundo de Mapa, la aplicación Campaña) ([Relojes de progreso](../map/12-world.md#relojes-de-progreso)); los viajes, las tablas y los turnos de las facciones los llenan con efectos, y las condiciones los leen.

```yaml
kind: clocks
id: default
name: Amenazas del reino
clocks:
  the-siege: # su id: cómo lo nombran las reglas (world.clocks.the-siege)
    name: El asedio de la capital
    description: Los rebeldes se atrincheran alrededor de las murallas.
    segments: 8 # cualquier número desde 1
    filled: 2 # ya lleno al poner en marcha el reloj del mundo (sin él: nada)
    then: reset # una vez lleno: keep (por defecto), se queda lleno; reset, vuelve a empezar; remove, desaparece
  the-reprisals:
    name: Represalias
    segments: 4
```

- **Lo llenan los efectos**, allí donde van efectos: los resultados y acciones de un viaje, una tabla tirada a mano en un mapa, el turno de una facción, una reacción del mundo. `world.clocks.the-siege: 1` llena un segmento, `-2` vacía dos, `'=0'` lo fija (vacío), `'{{1d3}}'` tira. **Lo leen las condiciones** y las tablas: `world.clocks.the-siege: { gte: 8 }` (lleno), `{{world.clocks.the-siege}}` en un texto.
- Las reglas nombran un reloj declarado por **su id**, aunque el jugador lo renombre en el mapa; uno creado a mano en el mapa se nombra por su nombre en minúsculas con guiones (_The Wyrm wakes_ es `the-wyrm-wakes`).
- **Cuando se llena**, una vez, es el momento `world.clocks.<id>.full`: pasan las reacciones del mundo a él (palabras en la cronología, una tabla tirada, efectos sobre relojes y facciones), y después se queda lleno, vuelve a empezar vacío o desaparece, según diga `then`. El viaje en marcha también lo oye ([Momentos del mundo](../oracle/07-connecting.md#5-tu-propio-sistema-de-viaje)).
- Se traduce con la clave `clocks/<id>`, por reloj (`clocks: { the-siege: { name: El asedio } }`). `core/clocks.threat`, de Core, es un reloj para cualquier juego: la amenaza crece y vuelve a empezar al llenarse; `core/world.threat`, de Core, la hace golpear con uno de los giros de Core.
- El formato de pack 8 escribía lo que pasa al llenarse en el propio reloj (`onFull`); desde el formato 9 es una reacción del mundo.

## Las reglas del mundo

Lo que el mundo de un sistema hace por sí solo (`world:` en su [sistema](#sistemas)), haya o no un viaje en marcha: reacciones escritas como las acciones de un viaje, cada una con los momentos en que llega, sus condiciones y sus pasos. Se juegan allí donde se mueva el mundo (el panel Mundo de Mapa, la aplicación Campaña, el tiempo que avanza bajo un viaje). En la aplicación Packs: su pestaña **Mundo** ([Mundo](../packs/11-world.md)). Todos los momentos y el orden en que se juegan: [Qué reacciona a qué](11-what-reacts-to-what.md).

```yaml
kind: world
id: default
name: Cómo se mueve el reino
reactions:
  the-capital-falls: # su id: cómo la trae otra reacción (world.reactions.the-capital-falls)
    name: Cae la capital
    on: world.clocks.the-siege.full # al llenarse un reloj
    do:
      - say: Cae la capital. # una línea en la cronología
      - roll: table.the-fall # una tabla, oráculo, generador o mazo: su texto a la cronología, sus efectos aplicados
      - effects: { factions.the-crown.territory: -1, world.clocks.the-reprisals: 2 }
  news:
    on: world.turn # tras cada turno del mundo
    do:
      - say: 'Noticias del reino (el asedio: {{world.clocks.the-siege}}).'
  the-crown-breaks:
    on: { when: { factions.the-crown.values.strength: { lte: 0 } } } # una vez, al pasar a cumplirse
    unless: { world.events: truce-day } # solo mientras esto no se cumpla (también `when:`)
    do:
      - effects: { factions.the-rebels.values.strength: 1 }
      - do: world.turn # un turno del mundo al momento
        when: { factions.the-rebels.conditions: at-war } # este paso, solo mientras esto se cumpla
      - do: world.reactions.news # otra reacción (con sus propias condiciones)
  the-bridge:
    on: { when: { factions.the-crown.values.strength: { lte: 0 } } }
    params: # lo que puede preguntar al jugador
      who:
        name: Who takes the bridge?
        choices: [{ id: rebels, name: The Rebels }, { id: nobody, name: Nobody }]
    do:
      - pause: The bridge stands empty. # el mundo espera a Seguir (o `pause: true`)
      - ask: params.who # el mundo espera una opción
      - when: { params.who: rebels } # los pasos siguientes leen la respuesta
        effects: { factions.the-rebels.territory: 1 }
```

- **Momentos** (`on:`, uno o una lista): `world.turn` (tras cada turno del mundo), `world.clocks.<id>.full` (un reloj que se llena, por su id declarado o por su nombre como id), o una condición `{ when, unless }` sobre lo que muestra el mundo (`world.clocks.*`, `world.events`, `factions.<id>.*`, `time.*`), que llega una vez al pasar a cumplirse y otra solo después de haber dejado de cumplirse.
- **Pasos** (`do:`, en orden, cada uno una cosa, cada uno con su propio `when` / `unless`): `say` (con `{{…}}`), `roll`, `effects` (relojes y facciones; el `territory` de una facción cambia tierra en el mapa que se está jugando), `do` (`world.reactions.<id>` o `world.turn`), `pause` (`true` o un texto: el mundo espera a **Seguir**) y `ask` (`params.<id>`, uno de los `params` de la reacción, cada uno con `name`, `description` y `choices` como los de una acción, sin `default`: el mundo espera una opción, y los pasos siguientes la leen como `params.<id>`). Los pasos de un viaje (`time`, `travel.*`, `set`, `wait`, `with`) se rechazan: el mundo no tiene grupo.
- **Esperar**: una `pause` o un `ask` detiene el mundo; la campaña guarda lo que espera y lo que quedaba (`waiting`), y nada mueve el mundo hasta que el jugador responde; luego sigue lo que quedaba, en orden (los demás pasos de la reacción, las demás reacciones del momento, el `then` de un reloj lleno, los turnos que tocaban, los días que faltaban). Un viaje que salta las pausas salta también las del mundo.
- **Orden**: tras cualquier cosa que cambie el mundo, sus momentos en el orden en que pasaron (las reacciones de cada uno en el orden declarado), luego las condiciones, mirándolas otra vez hasta que no pase a cumplirse nada nuevo; avanzar el tiempo varios días mira el comienzo de cada día. La campaña guarda qué condiciones se cumplían (una campaña que no guardó nada da por visto lo que se cumple).
- **Bucles**: las reacciones que se traen unas a otras por momentos con nombre o por `do:` (una reacción en `world.turn` que hace `world.turn`, las reacciones de dos relojes que se llenan uno a otro) se rechazan al cargar el pack; las que hacen bucle por condiciones se paran tras 10 seguidas, con una línea en la cronología.
- Se traduce con la clave `world/<id>`, por reacción, sus pasos por su `id` (`reactions: { the-capital-falls: { name: Cae la capital, do: { falls: { say: Cae la capital. } } } }`, con `id: falls` en el paso: `say` y `pause`), sus preguntas por las suyas (`params: { who: { name: ¿Quién toma el puente?, choices: { rebels: Los rebeldes } } }`).

## Sistemas

Un sistema nombra, en un solo sitio, lo que usa una partida jugada con él: sus reglas de viaje, bindings, calendario, modelos de clima y de tierra, hojas, catálogos de objetos, bestiarios, lugares, facciones, relojes de progreso y reglas del mundo, y los packs cuyas tablas, oráculos y mazos trae consigo. Una campaña se juega con un sistema, compartido por sus mapas y viajes: lo elige la campaña de un mapa de la aplicación Mapa en **Ajustes del mapa → Campaña → Sistema** (sus viajes, el calendario de su panel Mundo y su panel Oráculo usan lo que trae el sistema), y un viaje de la aplicación Viajes en la página del sistema (un viaje mantiene el sistema con el que empezó); ambos los muestran por su nombre.

```yaml
kind: system
id: default
name: The Grey Marches
description: A haunted frontier, travelled on foot, on horseback or by cart.
travel: travel-rules.default # sus reglas de viaje (kind: travel-rules, id: default)
bindings: bindings.default # sus bindings
calendar: calendar.marcher-reckoning # su calendario
sheet: sheet.companion # la hoja de sus personajes
partySheet: sheet.company # la hoja del propio grupo
mapSheet: sheet.this-place # la hoja propia de cada mapa
placeSheet: sheet.place # la hoja propia de cada lugar
factions: factions.default # los poderes de su mundo
clocks: clocks.default # los relojes de progreso con los que empieza su mundo
world: world.default # lo que su mundo hace por sí solo
items: [items.gear] # lo que pueden llevar sus personajes (catálogos de objetos)
bestiary: [bestiary.marches] # las plantillas de las que sus resultados hacen copias
places: [places.default] # los lugares que sus resultados crean en la casilla del grupo
pieces: [pieces.deep-barrows] # las piezas con las que pueden crecer sus mapas
weather: [weather.sky] # los modelos de clima que pueden usar sus bindings
land: [land.default] # sus modelos de tierra: los del descubrimiento y Generar
packs: [core] # packs cuyas tablas trae
maps: [maps/grey-marches.otd.json] # mapas de ejemplo, ficheros de este pack
startMaps: [maps/unmapped-march.otd.json] # de los que parten los mapas nuevos, ficheros de este pack
style: core/parchment # el estilo con el que empiezan sus mapas en blanco
```

- Todas las partes son opcionales. Sin `travel`, el sistema no viaja (Jugar y Viajes lo dicen; su mundo, su oráculo y sus facciones se siguen jugando), y cualquier sistema puede nombrar las de Core, `travel: core/travel-rules.default`, las **reglas genéricas** (con `calendar: core/calendar.default`, cuyas partes del día nombran, y `bindings: core/bindings.default` con `weather: [core/weather.default]`, que tiran su comprobación de clima); sin `bindings`, ninguna tabla responde a sus comprobaciones (solo se apuntan en el diario, y detienen el viaje solo con `pause: true`) y el grupo no tiene características; sin `calendar`, el de por defecto; sin `weather`, sus bindings no pueden nombrar un modelo de clima; sin `land`, no tiene modelo de tierra con el que descubrir o generar; sin `clocks`, su mundo empieza sin relojes de progreso (se pueden seguir creando a mano); sin `partySheet`, el grupo no tiene hoja propia; sin `mapSheet`, los mapas no guardan valores propios; sin `sheet`, su grupo se juega como un todo; sin `bestiary`, sus resultados no hacen copias de plantillas; sin `places`, no crean lugares con plantillas. El propio sistema de Core, `core`, es el que juega un mapa que no elige ninguno: [las reglas genéricas](../bundled/01-core.md#las-reglas-genericas).
- Cada parte es una definición de este pack, por su kind y su id (`travel: travel-rules.default`), o de un pack del que depende (`travel: core/travel-rules.slow`, con `core` en sus `dependencies`). `packs` también lista dependencias; el pack del propio sistema siempre va incluido.
- **Su id:** un sistema con `id: default` se elige por el id de su pack (`grey-marches`), cualquier otro por pack e id (`grey-marches/winter`). Un pack puede declarar varios, p. ej. la misma tierra en verano y en invierno con otras reglas de viaje.
- `name` y `description` son lo que leen los jugadores (si falta el nombre, es el del pack); se traducen en `locales/<idioma>/` con la clave `system/<id>`, como los demás tipos.
- `maps` lista **mapas de ejemplo** en los que jugar el sistema: ficheros de mapa (`.otd.json`, lo que escribe **Guardar** en Mapa) guardados en este pack, por su ruta en él (normalmente una carpeta `maps/`). Mapa los ofrece en **Mapas → Mapas de ejemplo**, y el **Resumen** del sistema en la aplicación Packs los añade y los quita. Los mapas de ejemplo cuyos ficheros nombran la misma campaña (`campaign` en el fichero) se abren en una sola campaña y comparten su reloj del mundo y sus facciones: los dos mapas de las Marcas Grises. Los ficheros de mapa de un pack no son definiciones: nada más los lee.
- `startMaps` lista los **mapas en los que se juega**, también ficheros de este pack: cada mapa nuevo es una copia de uno (lo dibujado, su cuadrícula, su escala, su paleta, su estilo y cómo se descubre), con ids y campaña propios, sin mapa por encima y sin viaje. Mapa los lista en **Nuevo mapa → Empezar desde**; el primero se ofrece al elegir el sistema en un mapa vacío, en Viajes (**Jugar en un mapa**) y en **Nuevo mapa en esta campaña** de Campaña. Un fichero puede estar en las dos listas.
- **Los packs antiguos** que tienen reglas de viaje pero no `kind: system` siguen funcionando: son un sistema con el nombre del pack, con sus reglas de viaje, bindings y calendario, y los modelos de clima y de tierra de todos los packs. En cuanto un pack declara un sistema, solo cuenta lo que declara.
- Un sistema viaja entero: el **Resumen → Exportar como .zip** de la aplicación Packs escribe su pack con todos los packs que necesita (los de `packs`, de los que vienen sus partes y sus dependencias), e **Importar un sistema (.zip)…** lo vuelve a leer ([Llevarlo a otra parte](../packs/04-overview.md#llevarlo-a-otra-parte)).

La aplicación Packs escribe uno en cada sistema nuevo, lo edita en el **Resumen** del sistema y declara el de un pack antiguo (**Declararlo**). Las Marcas Grises declaran el suyo en `system.yaml`.

### Combates

Un sistema cuyos combates van por turnos, o sin turnos en un escenario propio, dice cómo con `encounter:` (sin él, los combates se juegan como un todo, con acciones sobre [los presentes](#bestiarios)). Es un extracto de un `kind: system`:

```yaml
encounter: # (en un kind: system, junto a travel, sheet…)
  # Quién actúa primero: por bandos, el del grupo o el de los enemigos (`first`, el grupo si falta)…
  order: { by: side, first: party }
  # …o cada uno en el orden de lo que saca, de mayor a menor: un valor para todos, o uno
  # por bando (`acting.*` es quien tira).
  # order: { by: participant, value: { party: '{{1d6 + acting.values.stealth}}', foes: '{{1d6 + acting.values.harm}}' } }
  # …leído otra vez al empezar cada asalto (`each: round`), terminado su momento: lo ordena una postura elegida.
  # order: { by: participant, value: '{{acting.values.stance}}', each: round }
  # …o sin turnos: el jugador actúa cuando quiere (ver abajo).
  # order: { by: none }
  actions: [actions.strike, actions.shout, actions.fall-back] # lo que hace un miembro en su turno
  free: { actions: [actions.shout], most: 1 } # las de ellas que no gastan el turno, tantas por ronda
  foes: table.foe-turn # lo que hace un enemigo en su turno, salvo que su plantilla lo diga
  aim: party.members.random # a quién va el turno de un enemigo, elegido antes de tirar
  aimWhere: { not: { 'characters[candidate].conditions': hidden } } # a por quién puede ir un turno, cada uno leído como candidate
  allies: table.ally-turn # lo que hace uno de los aliados del grupo en su turno, salvo que su plantilla lo diga
  alliesAim: present.fighters.spread # a quién va el turno de un aliado, elegido antes de tirar
  minutes: 1 # lo que dura una ronda (sin él, no pasa el tiempo)
  ends: { present.fighters.count: 0 } # cuándo acaba por sí solo, leído tras cada turno: no queda enemigo
  standoff: { closes: [actions.rest] } # con enemigos aquí y sin combate, lo que no se puede hacer
  skip: { acting.conditions: stunned } # cuándo se pierde un turno, leído al empezar cada uno
  turns: '{{1 + max(acting.values.extra, 0)}}' # cuántos turnos tiene cada uno en una ronda
  whole: true # un grupo sin personajes pelea como un todo, con su propia hoja (sin él: el combate espera a que haya alguno)
  position: [{ condition: in-control, tone: good }, { condition: bad-spot, tone: danger }] # dónde está cada uno, en el escenario
  tracks: { where: { item.tags: objective }, main: progress, glance: [rank] } # las cartas del grupo por las que se pelea, cada una un marcador en el escenario
```

- **Empieza y acaba con un efecto**: `encounter: start` (el paso de una acción, el resultado de una comprobación o de una tabla: _Luchar_, una emboscada) y `encounter: end` (_Replegarse_, un parlamento). Acaba por sí solo cuando se cumple `ends`, o cuando no queda nadie en un bando. El jugador también puede empezar uno a mano (**Empezar un combate**, con los presentes, en un sistema sin ninguna acción propia que lo haga) o acabarlo (**Terminar el combate**), en el escenario del combate de Travel, del Jugar de Map y de las escenas de Campaña (un combate sin viaje). El **Resumen** de Packs escribe `encounter:` con un formulario.
- **Quién participa**: los miembros del grupo, sus aliados aquí que luchan (copias de una plantilla con `side: party`, [Bestiarios](#bestiarios); no una con `fights: false`) y los presentes en el lugar del grupo que luchan (no aquellos cuya plantilla dice `fights: false`: un cofre, un viajero). Un grupo sin personajes solo pelea si el sistema lo dice con `whole: true`, como un todo, con su propia hoja (las tablas de los enemigos golpean entonces lo que tenga esa hoja: si el golpe de un enemigo quita `health`, la hoja del grupo necesita uno); sin él, un combate pedido espera: no sigue nada más hasta que un personaje se une al viaje y lo libra, o el jugador lo deja estar (en un sistema sin hoja de personajes no hay a quién esperar, y no empieza). Ni las Marcas Grises ni Core lo dicen: sus combates son de sus personajes. Quienes llegan durante el combate se suman al final de la ronda siguiente; quienes se van pierden sus turnos.
- **Enemigos aquí y ningún combate en marcha** (un combate que se ha dejado estar, enemigos que aún miden al grupo): `standoff` dice qué acciones del sistema esperan mientras tanto. O las que cierra, `standoff: { closes: [actions.camp] }`, o las únicas que deja abiertas, `standoff: { allows: [actions.fight, actions.march] }` (y entonces esperan todos los demás botones, también las acciones del propio combate: nadie golpea fuera de turno). Se aplica mientras haya aquí alguien que luche, salvo que su `when` diga otra cosa (`when: { present.conditions: hostile }`). Nunca impide al grupo seguir andando, ni lo que el sistema hace por sí solo (`on:`), ni el **Usar** de un objeto. Para que los enemigos que se dejaron atrás ataquen cuando el grupo vuelve, escribe una acción del momento: `on: trip.place-enter`, `when: { present.fighters.count: { gte: 1 }, trip.visits: { gte: 2 } }`, `encounter: start`.
- **El orden** se lee una vez, tras el momento `encounter.start`: sus acciones pueden decir qué bando va primero con un efecto, `encounter.first: foes` (una emboscada), por encima de `first`. Por participante, los empates son para el bando del grupo, y un bando dicho primero con `encounter.first` actúa entero antes que el otro, cada uno en el orden que sacó. Con `each: round` se lee otra vez al empezar cada asalto, una vez terminado el momento de ese asalto (`encounter.round`) y respondido lo que preguntaron sus acciones: lo que hicieron ordena ese asalto (la postura que eligió cada uno, una velocidad gastada), y lo que se tira se tira de nuevo. Las Marcas Grises lo tiran de nuevo cada asalto; El Anillo Único ordena cada asalto por la posición que eligió cada héroe.
- **Un turno del grupo** espera al jugador: quien tiene el turno es quien actúa (`acting.*`), y solo están abiertas las acciones de `actions` (con sus propios `when`, `needs` y `ask`); viajar y lo demás esperan a que acabe el combate. Tomar una termina el turno cuando acaba. Fuera de un combate, esas acciones están tan abiertas como diga su `when`: escribid `when: { encounter.round: { gte: 1 } }` para una que solo sea de combate.
- **Acciones libres**: las de `actions` que lista `free.actions` no terminan el turno: quien hace una sigue y hace otra (un grito, una poción del cinto, y luego el golpe). `free.most` dice cuántas puede hacer cada miembro en una ronda, todas juntas: un número, o uno calculado (`'{{1 + max(acting.values.quickness, 0)}}'`), leído actuando como aquel de quien es el turno; si falta, las que quiera. Cuando no quedan, se cierran hasta la ronda siguiente. Un combate cuyo `ends` se cumple tras una (el último enemigo cayó con ella) acaba ahí. Son libres _Sacar fuerzas_, de Core, y _Amedrentar a uno_ y _Sacudírselo_, de las Marcas Grises.
- **Lo que sigue a un turno**: una acción con `follows:` (una de las acciones del combate, `follows: actions.strike`) se ofrece justo después de ella, como quien la hizo, junto a lo que hizo, y no gasta turno: el combate sigue sin ella (el turno siguiente, o **Siguiente** antes del de un enemigo), y sigue abierta hasta que el jugador hace cualquier otra cosa. No va en `actions`. _Rematar el golpe_ de Core, _Rematarlo_ de las Marcas Grises ([Conectar](../oracle/07-connecting.md)).
- **Varios turnos por ronda**: `turns` se lee actuando como cada uno al empezar una ronda (un valor suyo, `acting.values.extra`, que falta en quien no lo tiene: `max(…, 0)` lo deja en 0); ese tiene entonces tantos turnos seguidos, cada uno un turno propio (su momento, su tabla, lo que dura sus turnos contando hacia atrás), y el escenario del combate los lista todos. Si falta: uno cada uno.
- **Otro turno al momento**: un efecto, `encounter.next: acting` (o el id de alguien, `encounter.next: '{{params.foe}}'`), da a uno de los que combaten otro turno justo después del que está en marcha, suyo del todo (su momento, su tabla), solo en esa ronda. _Insistir_ en Core, _Aprovechar el momento_ en las Marcas Grises.
- **A por quién puede ir un turno**: `aimWhere` se lee para cada uno a por quien podría ir un turno (el `aim` de un enemigo, el `alliesAim` de un aliado) como `candidate`, actuando aquel de quien es el turno; a quien no la cumple (escondido, caído) se le pasa por alto por el siguiente. Si no queda nadie, el turno no va a por ninguno: falta `encounter.target`, y `skip: { acting.side: foes, encounter.target: { exists: false } }` hace que ese turno se pierda. Core y las Marcas Grises dejan en paz a los caídos.
- **Una pregunta en el turno de un enemigo**: una acción `on: encounter.turn` puede preguntarle algo al jugador con `ask` (¿le perdonáis la vida?, ¿a quién se extiende?); el turno del enemigo espera la respuesta y luego sigue. La _Clemencia_ de las Marcas Grises.
- **Un turno perdido**: al empezar cada turno se lee `skip`, actuando como aquel de quien es el turno; mientras se cumple, ese turno pasa solo (el diario dice _Kael pierde el turno_): no se tira ninguna tabla por un enemigo, y el turno de un miembro no espera al jugador. El momento `encounter.turn` llega igualmente (lo que pasa en cada turno, como sangrar, sigue pasando). Se lee antes de que cuente hacia atrás lo que se le dio hasta su turno, así que un estado con `lasts: turns` dado `1` pierde exactamente un turno: _Cogido por sorpresa_, el enemigo _Tambaleándose_ de Core, el compañero _Derribado_ por un lobo en las Marcas Grises.
- **El turno de un enemigo** pasa por sí solo: ocurren las acciones `on: encounter.turn`, con `acting.*` el enemigo (`when: { encounter.side: foes }`); luego, si sigue ahí, se tira su tabla actuando como él: el `actions` de su plantilla ([Bestiarios](#bestiarios)), o si no el `foes` del sistema; y llega el turno siguiente. Un resultado apunta a alguien con `set: { target: … }`, y sus efectos lo nombran como `characters[target]`:

```yaml
kind: table
id: wolf-turn
roll: 1d6
entries:
  - { range: 1-2, result: '{{acting.name}} ronda, gruñendo' }
  - range: 3-6
    set: { target: party.members.lowest.values.health } # el más herido de ellos
    result: '{{acting.name}} va a por el más débil de vosotros'
    effects: { 'characters[target].values.health': '-{{acting.values.bite}}' }
```

`target` toma el id de un miembro, o una de las formas cortas: `party.members.random` (uno de ellos, tirado), `party.members.all` (cada uno de ellos: el resultado se juega una vez por cada uno, con una línea del diario cada uno, como se explica abajo), `party.members.lowest.values.<id>` y `party.members.highest.values.<id>` (el que tiene menos o más de un valor, el primero en un empate; el propio valor se lee como `party.lowest.values.<id>` / `party.highest.values.<id>`, y entre los presentes como `present.lowest.values.<id>` / `present.highest.values.<id>`, ver [Lo que ven las tablas](04-what-tables-see.md)). Un grupo jugado como un todo (sin miembros) recibe él mismo el golpe, en su hoja de grupo (`characters[target]` es la hoja del grupo, así que `characters[target].values.health` cambia la `health` del grupo, si su hoja la tiene); si tampoco hay hoja de grupo, no se apunta a nadie, y esos efectos no hacen nada.

Un resultado que fija `target` lee sus efectos cuando ya se sabe a quién apunta, así que pueden leer los valores de ese (`'-{{max(1d3 - characters[target].values.armour, 0)}}'`: 1d3 menos la armadura que lleva), y sus dados se tiran entonces, para cada uno al que apunta: con `party.members.all`, cada uno del grupo recibe su propia tirada. Lo enseñan los muertos inquietos de las Marcas Grises (_El turno de los muertos inquietos_) y el barrido de Core (_El turno de un enemigo_).

- **Más formas cortas**, para `target`, `aim` y `alliesAim`, sobre cuatro grupos: `party.members` (los miembros del grupo), `party.fighters` (sus miembros, y luego sus aliados aquí que luchan), `party.allies` (solo esos aliados: un golpe perdido) y `present.fighters` (los de aquí que luchan contra el grupo: ni cosas ni sus aliados), cada uno `.random`, `.lowest.values.<id>`, `.highest.values.<id>` o `.spread`. **Spread** es uno cada uno: el primer enemigo en el orden del combate va a por el primero del bando del grupo (sus miembros primero, luego sus aliados), el segundo a por el segundo, y así; los enemigos que sobran van a por los miembros, dando la vuelta (`party.fighters.spread`). Desde el otro bando, `present.fighters.spread` manda a cada uno del bando del grupo contra el enemigo que ocupa su mismo puesto entre ellos, o el siguiente en pie si ese cayó: con Kael, Mara y un sabueso contra tres lobos, el lobo 1 va a por Kael, el 2 a por Mara, el 3 a por el sabueso, y el sabueso a por el lobo 3.
- **A quién va un enemigo, antes de tirar** (`aim`): uno del grupo elegido al empezar el turno de cada enemigo, con una de las formas cortas de arriba que nombran a uno (`party.members.random`, `party.members.lowest.values.<id>`, `party.fighters.spread`…; nunca `party.members.all`). Su tabla, y cada tabla o generador al que lleva, lo leen como `encounter.target`, así que lo que tira puede depender de él antes de los dados: `roll: '1d6 - {{characters[encounter.target].values.armour}}'` (su armadura baja la tirada), una defensa leída en el campo de un generador, una prueba de resistencia bajo su propio valor; sus efectos lo nombran como `characters[encounter.target]`. El diario lo dice con el turno (_Turno de Lobo gris, contra Mara_). El `set: { target: … }` de una fila sigue apuntando después de la tirada, y puede apuntar a otro. Lo enseñan _El turno de un enemigo_ de las Marcas Grises y el golpe de Core.

- **Los aliados del grupo** (una plantilla con `side: party`: un sabueso, una criatura invocada, un mercenario) están en su bando pero juegan sus propios turnos, como los de un enemigo: pasan las acciones `on: encounter.turn` con `acting.*` el aliado, y luego se tira el `actions` de su plantilla actuando como él, si no el `allies` del sistema. A quién va, elegido al empezar su turno, es `alliesAim` (una forma corta de `present.fighters`), leído como `encounter.target`. Antes del turno de un aliado, como antes del de un enemigo, el combate espera a **Siguiente**. `encounter.side` es `party` en su turno; `acting.side: party` distingue a un aliado de un miembro (que no tiene `side`) y de un enemigo (`acting.side: foes`). El sabueso de Core y el batidor del Valle de las Marcas Grises lo enseñan. Un enemigo puede **cambiar de bando** en pleno combate (un efecto `'characters[params.foe].side': party`: hechizado, comprado, convencido): desde entonces es un aliado como cualquier otro, diga lo que diga su plantilla, y si cambia al empezar su propio turno, ese turno va contra sus antiguos amigos; un combate que acaba cuando no quedan enemigos acaba con el último que se pasa. `side: foes` vuelve a un aliado contra el grupo. _Ponerlo de vuestro lado_ en Core, _Clemencia_ y _Un juramento roto_ en las Marcas Grises.
- **Momentos**: `encounter.start`, `encounter.round` (el comienzo de cada ronda), `encounter.turn` (el comienzo de cada turno), `encounter.end`, para el `on:` de las acciones y el `at:` de las comprobaciones. Las condiciones leen `encounter.round`, `encounter.turn` (de quién es el turno: un id), `encounter.side` (`party` o `foes`) y `encounter.order` ([Lo que ven las tablas](04-what-tables-see.md#un-encuentro-encounter)).
- El diario cuenta cada parte: _Empieza un combate_, _Ronda 2_, _Turno de Mara_ (el de un enemigo con a quién va: _Turno de Bandido, contra Kael_), _Se acabó el combate_.
- **Sin turnos** (`order: { by: none }`), para un juego en el que solo tiran los jugadores y lo que hacen los enemigos sale de cómo salen esas tiradas (un fallo, un éxito débil): sin rondas, sin orden y sin **Siguiente**. Quien actúa (**Actúa** del viaje) hace cualquiera de `actions` cuando nada espera, tantas veces como quiera, y todo lo demás que no sea viajar sigue abierto (en el escenario, bajo **Todos los movimientos**); solo viajar y lo que hace avanzar el viaje esperan al final del combate. Los enemigos nunca actúan solos, y no pasa más tiempo que el de las acciones. `ends` se lee tras cualquier cosa hecha. Los momentos son solo `encounter.start` y `encounter.end`; las condiciones leen `encounter.round` (siempre 1) y `encounter.order`, nunca `encounter.turn` ni `encounter.side`. Un combate sin turnos no tiene `turns`, `minutes`, `skip`, `free`, `foes`, `aim`, `allies` ni `alliesAim` (se rechazan). El diario dice lo que hace cada uno (_Kira: Atacar_) y el escenario cuenta cada cosa de una pieza. Ironsworn juega así sus combates.
- **Dónde está cada uno** (`position`): estados de la ficha de los personajes, cada uno con un tono opcional (`good`, `warning`, `danger`, `accent`); el primero que tiene un personaje es su posición, que se muestra en el escenario (arriba para quien actúa, y en su carta) en su tono, nunca otra vez entre sus estados. Un estado que se cumple por sí solo mientras dura un combate representa a quienes no tienen otro: `bad-spot: { when: { encounter: { exists: true }, not: { self.conditions: in-control } } }`. _Con la iniciativa_ y _Sin la iniciativa_ de Ironsworn.
- **Los marcadores de la pelea** (`tracks`): las cartas del grupo (objetos de su ficha) que son aquello por lo que se pelea, cada una con un marcador, para un juego en que peleas por un objetivo más que contra la salud de un enemigo: `where`, qué cartas, una condición leída para cada carta que tiene alguien del grupo (`item.tags: objective`, `item.about`); `main`, el campo que se dibuja como su marcador (uno con `display: ticks` se cuenta en casillas, _3/10_); `glance`, campos que se dicen por su nombre al lado (un rango). En el escenario, una carta que trata de alguien que está aquí (`item.about`, puesto por un efecto: `acting.items.objective.newest.about: '{{params.foe}}'`, [Sintaxis](09-syntax.md)) se dibuja en la carta de ese; una que no trata de nadie de aquí (escapar, proteger a alguien) es una carta propia, punteada, entre las de los enemigos. Las acciones del combate que piden una de las cartas de quien actúa (un parámetro `from: acting.places.objectives.keys`) se hacen en la propia carta, con esa carta dada. El `ends` del sistema dice cuándo acaba la pelea (`{ not: { party.items.tags: objective } }`: no queda ningún objetivo). Los objetivos de combate de Starforged.

### Otros tipos de escena

Además de su combate (`encounter:`), un sistema puede declarar otros tipos de escena en `scenes:`, cada uno con un id: una persecución, un pulso, un desafío de escena, cualquier tramo del juego con turnos (o sin ellos), acciones propias y su propio final. Cada uno se escribe como `encounter:` (`order`, `actions`, `free`, `foes`, `ends`, `minutes`, `skip`, `position`, `tracks`…, todo menos `standoff`, que es del combate) y añade un `name` (cómo lo llaman el escenario y el diario, traducido en las capas de idioma del pack como cualquier texto: `scenes: { chase: { name: Una persecución } }`) y una `description` opcional.

```yaml
kind: system
id: mis-reglas
name: Mis reglas
travel: travel-rules.mis-reglas
scenes:
  chase:
    name: Una persecución
    order: { by: side, first: party }
    actions: [actions.sprint, actions.hide]
    foes: table.pursuit # lo que hacen los perseguidores en su turno
    ends: { any: [{ party.values.lead: { gte: 3 } }, { party.values.lead: { lte: 0 } }] }
```

- **Empieza** con un efecto que la nombra, `encounter: chase` (`encounter: start` es el combate; `encounter: end` acaba la que esté en curso). Solo hay una escena a la vez: empezar un combate desde el final de una persecución (`encounter: start` en una acción `on: encounter.chase.end`) convierte una en la otra.
- **Sus momentos** son suyos: `encounter.chase.start`, `encounter.chase.round`, `encounter.chase.turn`, `encounter.chase.end`, así que lo que hace el final de un combate (experiencia, botín) no pasa tras una persecución. Un estado `until: encounter.end` se va igual al acabar cualquier escena.
- **Cuál está en curso**: las condiciones leen `encounter.scene`, el id de la escena (`fight` en un combate): `when: { encounter.scene: chase }` deja una acción para la persecución, y el resto de `encounter.*` se lee como en un combate.
- **Los turnos de los enemigos**: en una escena con tabla `foes`, se tira en cada turno de un enemigo antes de lo que hace la plantilla del propio enemigo.
- Sus ids no pueden ser `fight`, `start`, `end`, `round`, `turn`, `first`, `next` ni `scene`, que usa la sintaxis.
- El escenario la muestra como un combate, con su nombre de título (_Una persecución, ronda 2_); el diario dice _Empieza: Una persecución_ y _Se acabó: Una persecución, en la ronda 3_.

## Estilos de mapa

Cómo se dibuja un mapa, nunca lo que contiene: **Ajustes del mapa → Estilo** en Mapa ofrece los estilos de todos los packs cargados, y el mapa nombra aquel en el que se dibuja. Core trae siete: **Esquemático** (colores planos y un símbolo por terreno, cada casilla con sus coordenadas), el aspecto de todo mapa sin estilo; **Pergamino** (tinta sobre papel viejo) y **Pintado** (colores que se funden entre sí, dibujos con luz y sombra) y **Relieve** (el terreno de Pintado con las montañas, colinas y árboles como dibujos); y, para mapas con suelo, **Mazmorra clásica** (suelo blanco, muros negros, la roca rayada) y **Cueva** (muros toscos, roca punteada); y, para pueblos, **Aldea** (calles empedradas, edificios bajo tejados de tejas). Elegir un estilo **copia** parte de sus ajustes al mapa (los de sus nombres, regiones, coordenadas y símbolos), que luego cambias a tu gusto en Ajustes del mapa y en el panel Terreno; el resto (la línea de la rejilla, el papel, el terreno, el arte, las costas, el aspecto de los caminos, los suelos, los muros y cómo se dibujan las conexiones) se lee del estilo mientras se dibuja el mapa, así que un cambio en el estilo se ve enseguida.

```yaml
kind: style
id: ink
name: Tinta
description: Una rejilla tenue, sin coordenadas, árboles y colinas a tinta.
grid: { color: '#3a2a1a', opacity: 0.15, coords: false } # la línea de la rejilla; ¿se ven las coordenadas?
glyphs: 0 # los símbolos de los terrenos, de 0 (ocultos) a 1
paper: '#efe3c4' # las casillas sin nada pintado
ground: { wash: 0.6, blend: 0.2, ragged: 0.3, grain: 0.3 }
texture: { image: my-art/paper.webp, opacity: 0.4, scale: 4 } # una imagen de un pack sobre el mapa
art:
  mode: ink # o painted
  ink: '#3b2a1a'
  terrains: # por id de terreno: el pintor que lo dibuja, o imágenes
    forest: conifers
    dense-forest: { painter: forest, density: 1.3 }
    hills: { painter: hills, size: 1.2 }
    mountains: { images: [my-art/mountain-1.svg, my-art/mountain-2.svg], size: 1.3 } # una por casilla
    woods: { images: my-art/tree.png, count: 3, color: '#556b2f' } # tres por casilla, teñidas
shores: { lines: 3, color: '#3b2a1a' }
paths: { wobble: 0.5, river: { color: '#3d6f96', width: 0.15 } }
floors: { color: '#ffffff', wash: 1, grid: 0.25 } # suelo: losas blancas con una rejilla tenue
walls: { color: '#1b1b1b', width: 0.14, outside: hatch, band: 0.4 } # la roca de fuera, rayada
roofs: { kind: none } # sin tejados: suelo y muros siempre a la vista (los de un pueblo: tiles, slate o thatch)
connections: # por el tipo de conexión o de camino, como lo nombra el sistema
  door: door # una puerta en su muro
  ford: { symbol: ford, line: dashed, color: '#3d6f96' }
  way-in: stair # un camino a un submapa o fuera de él, dibujado como una escalera en su casilla
captions: # cómo se dibuja cada clase de nombre
  hexNames: { font: cinzel, size: 0.9 }
  regionNames: { font: cinzel, italic: false, color: '#5a3a1a', halo: true, haloColor: '#f4eedd' }
  tokenNames: { show: false } # no se muestran
regions: { fill: 0.08, border: 0.05, dashed: true, borderOpacity: 0.6 }
```

- Cualquier clave puede faltar: lo que un estilo no dice es lo del Esquemático.
- `grid`: `color` (`#rrggbb`), `opacity` (de 0 a 1) y `coords` (`true` / `false`: las **Coordenadas** del mapa).
- `paper`: el color de las casillas sin nada pintado, y de la hoja bajo un mapa cuyos bordes serpentean o se funden.
- `ground`, cada uno de 0 a 1: `wash` mezcla el color de cada terreno hacia el del papel (0 tal cual, `0.6` una aguada suave); `blend` suaviza los bordes entre terrenos; `ragged` los hace serpentear fuera de los lados de las casillas (igual a ambos lados, así que nunca abren un hueco); `grain` pone el grano del papel sobre todo.
- `art`: lo que se dibuja en las casillas de cada terreno. `mode`: `ink` (líneas sobre el color del terreno) o `painted` (formas con un lado iluminado y otro en sombra); `ink`: el color de las líneas; `terrains`: por id de terreno, un **pintor** (`forest: conifers`) o un pintor con `density` (cuántos, 1 lo normal, de 0 a 3), `size` (de qué tamaño, de 0 a 3) y `color` (uno propio, en vez del del terreno). Un terreno que no se nombra no tiene arte. Los pintores: `grass`, `farmland`, `conifers`, `broadleaf`, `forest` (las dos clases de árbol, apretados), `reeds`, `hills`, `mountains`, `peaks` (nieve en la cima), `volcano`, `dunes`, `rocks`, `waves`, `cobbles` (piedras redondeadas en hileras, una calle empedrada), `dots`. O **imágenes** de un pack en vez de un pintor: `images` (una, o una lista: cada casilla toma una de ellas, siempre la misma para esa casilla), nombradas por el id del pack y la ruta de la imagen en él (`my-art/hill.svg`, ver [Formatos de fichero → Imágenes](02-file-formats.md#packs)), con `count` (cuántas muestra una casilla, de 1 a 12, repartidas por ella), `size` (1 más o menos el ancho de una casilla) y `color` (un tinte: los colores de la imagen multiplicados por él); un terreno tiene un pintor o imágenes, no las dos cosas. El dibujo de cada casilla es suyo, y el mismo cada vez. Una imagen que no tiene ningún pack cargado es un problema del estilo, y en su lugar no se dibuja nada.
- `texture`: una imagen de un pack puesta sobre todo el mapa, repetida, y fundida con él (multiplicada: sus partes claras dejan el mapa como está, las oscuras lo oscurecen): la textura de un papel, un lienzo o un pergamino. `image` (por su nombre completo, como las del arte), `opacity` (de 0 a 1, `0.5` lo de siempre) y `scale` (cuántas casillas de ancho ocupa cada repetición, más de 0 y hasta 40, `4` lo de siempre). Una imagen que se repite sin costuras queda mejor.
- `shores`: donde el agua (un terreno con **Agua**) se junta con la tierra, del lado del agua: `lines` (de 0 a 5 líneas a lo largo de la costa, más tenues cuanto más lejos; en modo `ink`, la costa entintada también), `color` y `band` (de 0 a 1: una franja clara de aguas someras).
- `paths`: `wobble` (de 0 a 1: caminos, sendas y ríos dibujados a mano) y, para `river`, `road` y `trail`, su `color` y su `width` (en casillas).
- `floors`: las casillas de un terreno marcado como **Suelo** (salas, pasillos): `color`, `wash` (de 0 a 1: cuánto ceden los colores de los terrenos al suyo, `1` todo el color del suelo; el agua conserva el suyo) y `grid` (de 0 a 1: una rejilla dibujada solo sobre el suelo, en el color de la rejilla; un estilo puede ocultarla en el resto con `grid.opacity: 0`).
- `walls`: los muros alrededor del suelo y los dibujados a mano: `color`, `width` (en casillas, hasta `0.5`), `outside` (lo que se dibuja más allá, del lado contrario al suelo: `none`, `hatch` (grupos de trazos cortos, como dibujan la roca los módulos de siempre), `shadow` (una sombra que se desvanece) o `stipple` (puntos densos junto al muro y cada vez más ralos, la roca de una cueva)) y `band` (de 0 a 1: su profundidad, en casillas). No se dibuja nada sobre el suelo (la sala de al lado) ni fuera del mapa. Con `ground.ragged`, los muros siguen los mismos bordes irregulares: una cueva.
- `roofs`: los edificios vistos desde fuera (un **edificio** son casillas de suelo unidas por un lado; dos casas pared con pared son dos cuando cada una es su propia sala, una región que se juega como un solo lugar): `kind` (`tiles`, tejas; `slate`, pizarra; `thatch`, paja; `plain`, liso; o `none`, lo de siempre: sin tejados), `color` y `shadow` (de 0 a 1: la sombra que proyecta un edificio). Un tejado a dos aguas sobre cada rectángulo de un edificio, con la cumbrera a lo largo del lado más largo. Un edificio se abre (se ven su suelo y sus muros, sus puertas interiores, los nombres de sus salas, iconos, nombres de casilla, marcadores de notas y tokens) mientras la party está dentro o hay una de sus casillas seleccionada; ocultar la capa **Tejados** de Mapa los abre todos. Bajo un tejado cerrado no se dibuja lo que contiene el edificio, y sus tokens no se pueden pulsar.
- `connections`: por el tipo de una [conexión](../map/04-roads-and-rivers.md#conexiones) o de un [camino entre mapas](../map/13-sub-maps.md) (su id, como lo nombra el sistema: `door`, `ford`, `way-in`), cómo se dibuja: un `symbol` solo (`door: door`) o con `line` y `color`. Los símbolos: `diamond` (lo normal en una conexión, en medio de su línea), `door` (una hoja en su muro, con el muro llegando hasta ella), `arch` (una abertura entre dos jambas), `bridge` (un puente), `ford` (piedras para cruzar), `stair` (una escalera), `ladder` (una escala), `mouth` (la boca de una cueva), `badge` (lo normal en un camino: un disco con una flecha hacia abajo si entra o hacia arriba si sale) y `none` (ninguno). `line`: `dashed` (discontinua, lo normal con el rombo), `solid` (continua) o `none` (ninguna, lo normal con cualquier otro símbolo). El símbolo de una conexión va en el lado que comparten sus dos casillas (una puerta en su muro), o a medio camino entre lugares lejanos; el de un camino, en su casilla. `color`: sin él, la tinta del arte (el morado de siempre en un rombo). Un tipo que el estilo no nombra se dibuja como siempre.
- `captions`, por clase (`hexNames`, `regionNames`, `tokenNames`): `show`, `font` (`fell`, `cinzel` o `sans`), `size` (1 el normal), `color` (sin él: automático), `italic`, `halo` y `haloColor`, como **Ajustes del mapa → Textos del mapa**.
- `regions`: `fill` y `borderOpacity` (de 0 a 1), `border` (en tamaños de casilla, 0 para ninguno) y `dashed`, como **Ajustes del mapa → Regiones**.
- Un mapa cuyo estilo no está cargado se dibuja en el Esquemático, y sigue nombrando el suyo.
- Se edita en formularios en la aplicación Packs ([Estilos de mapa](../packs/21-map-styles.md)) y junto al mapa en **Ajustes del mapa → Estilo → Editar**; **Hacer una copia** crea allí un estilo tuyo (en el pack `my-styles`) a partir de uno incluido.
- Se traduce con la clave `style/<id>` (`name`, `description`).
