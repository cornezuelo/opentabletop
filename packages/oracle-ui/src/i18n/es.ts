import { vocabulary } from '@open-tabletop/ui-kit'
import type { Messages } from '@open-tabletop/ui-kit'
import type { en } from './en'

export const es: Messages<typeof en> = {
  kinds: vocabulary.es.kinds,
  rolledBy: {
    title: 'La tiran',
    help: 'Dónde la tiran los sistemas que traen este pack: el paso de una acción (`roll: table.ruins`), el binding de una comprobación, un reloj de progreso al llenarse, la entrada de otra tabla o el campo de un generador. Cada sitio enlaza a donde se edita (las reglas en Packs, las tablas aquí).\n• **Nada la tira** — se tira a mano, o desde un pack que no trae ningún sistema\nLo que un mapa o un viaje tira por sí solo (las tablas del clima, el descubrimiento) lo dicen los bindings del sistema, que también salen.',
    count: '{n} sitios',
    countOne: '1 sitio',
    none: 'Nada la tira',
  },
  roll: {
    table: 'La tabla',
    rows: '{n} filas',
    roll: 'Tirar',
    draw: 'Robar',
    shuffle: 'Barajar',
    context: 'Contexto',
    contextHelp:
      'Valores que lee esta definición, como el terreno o la estación. Los que la aplicación ya conoce (la casilla, el viaje) aparecen en gris; escribe para cambiarlos. En blanco significa desconocido.\n• `forest` en terrain — como si se tirara en un bosque\n• `3` en danger\n• `night` en timeOfDay',
    mode: 'Modo de tirada',
    normal: 'Normal',
    modeHelp: 'Formas de tirar esta tabla que declara su sistema:',
    modeRule: 'tira {times} veces y quédate con el total {keep}.',
    modeRuleExtra: 'tira {dice} dados más y quédate con los de total {keep}.',
    keep: { highest: 'más alto', lowest: 'más bajo', middle: 'del medio' },
    nothing: 'No se aplica ninguna entrada. Revisa los valores del contexto.',
    entries: 'Entradas',
    weight: 'peso {weight}',
    then: 'luego {target}',
    conditional: 'solo si {condition}',
    ruledOut: '{n} más que aquí no pueden salir',
    ruledOutHelp:
      'Filas cuyas condiciones no se cumplen con lo que se sabe aquí (el lugar, el grupo, la hora…): esta tirada no puede darlas ahora. Siguen siendo parte de la tabla, y salen donde sus condiciones se cumplen.',
    dice: 'Dados',
    details: 'Detalles',
    error: 'No se pudo tirar: {message}',
    keyHint: 'Espacio o Intro vuelve a tirar',
    needed: 'Hace falta para tirar',
    missing: 'Para tirarla, pon: {names}',
    odds: 'Probabilidades',
    oddsHelp:
      'Lo probable que es cada entrada **con el contexto escrito arriba y el modo de tirada elegido**: la tabla se tira unos miles de veces como en juego (cuentan las condiciones, los rangos, los pesos y los modos; los límites como `once`, no). Con un margen de un uno por ciento o así.\nCon dados, las barras de arriba muestran lo probable que es cada total, exacto.\n• Escribe `forest` en el terreno para ver las probabilidades en un bosque\n• Elige un **Modo de tirada** para ver cómo las cambia',
    oddsNothing: 'no sale ninguna entrada',
    totals: 'Probabilidad de cada total',
  },
  values: {
    place_faction: 'Facción',
    place: 'Sitio',
    terrain: vocabulary.es.terms.terrain,
    water: 'Agua',
    tags: vocabulary.es.terms.tags,
    region: vocabulary.es.terms.region,
    name: 'Nombre del lugar',
    icon: 'Valor del icono',
    icon_id: 'Icono',
    token: 'Valor del token',
    token_name: 'Nombre del token',
    token_kind: 'Tipo de token',
    season: vocabulary.es.terms.season,
    weather: vocabulary.es.terms.weather,
    mode: 'Forma de viajar',
    day: 'Día',
    month: 'Mes',
    year: 'Año',
    weekday: 'Día de la semana',
    holidays: 'Fiestas',
    connections: 'Conexiones',
    moons: 'Luna',
    party_mode: 'Forma de viajar',
    party_stats: 'Grupo',
    yesterday: 'Ayer',
    below: 'En su mínimo',
    above: 'En su máximo',
    doing: 'Acción en curso',
    from: 'Visto desde',
    around: 'Vecinos conocidos de un terreno',
    aroundCount: 'Vecinos conocidos',
    common: 'Tierra más común alrededor',
    commonCount: 'Casillas de la tierra más común',
  },
  valueHelp: {
    place_faction: 'El id de la facción que tiene la casilla, con facciones en el mapa.',
    place: 'El sitio de la tirada (la casilla seleccionada, o donde está el grupo).',
    terrain: 'El terreno de la casilla, por su id (forest, hills…).',
    water: 'true en las casillas de agua (lagos, mares…).',
    tags: 'Las etiquetas de la casilla, una lista: una condición se cumple si la lista tiene la etiqueta.',
    region:
      'El nombre de la región de la casilla; una lista, de la más interior hacia fuera, si esa región está dentro de otras (una condición se cumple si alguna es la escrita).',
    name: 'El nombre de la casilla, si tiene.',
    icon: 'Un valor del icono de la casilla en el mapa (selecciona la casilla antes de tirar).',
    icon_id: 'El icono de la casilla, por su id.',
    token: 'Un valor del token seleccionado en el mapa.',
    token_name: 'El nombre del token seleccionado.',
    token_kind: 'El tipo del token seleccionado: pc, npc, enemy o party.',
    season: 'spring, summer, autumn o winter (primavera, verano, otoño o invierno).',
    weather: 'El clima de hoy, por su id.',
    mode: 'La forma de viajar del grupo, por su id.',
    day: 'El número de día del viaje o del reloj del mundo.',
    month: 'El mes, por su id (con un calendario propio del sistema).',
    year: 'El año (con un calendario propio del sistema).',
    weekday: 'El día de la semana, por su id.',
    holidays: 'Las fiestas de hoy, una lista: una condición se cumple si la lista tiene la fiesta.',
    connections: 'Los tipos de conexión del tramo en el que está el grupo: caminos, ríos, puertas…',
    moons: 'La fase de una luna: new, waxing, full o waning (nueva, creciente, llena o menguante).',
    party_mode: 'La forma de viajar del grupo, por su id.',
    party_stats: 'Una característica del grupo.',
    yesterday: 'Un valor del día anterior.',
    below:
      'Lo que un efecto intentó bajar de su mínimo hoy, por su nombre completo (below: party.values.food).',
    above: 'Los valores que un efecto intentó subir de su máximo hoy, por id.',
    doing: 'La acción en curso (doing: camp); al acabar un día, aquella en la que acabó.',
    from: 'Al descubrir el mapa: la casilla desde la que se ve la vacía.',
    around:
      'Al descubrir el mapa: cuántos vecinas conocidas de la casilla tienen ese terreno (around.lake: 2).',
    aroundCount: 'Al descubrir el mapa: cuántas vecinas de la casilla se conocen.',
    common:
      'Al descubrir el mapa: el terreno que tienen la mayoría de sus vecinas conocidas (en empate, el de la casilla desde la que se ve).',
    commonCount: 'Al descubrir el mapa: cuántos vecinas conocidas tienen el terreno más común.',
  },
  history: {
    confirmClear: '¿Borrar todo el historial de tiradas? No se puede deshacer.',
    confirmReset:
      '¿Empezar una sesión nueva? Las cartas robadas vuelven a sus mazos y las entradas de una sola vez pueden volver a salir. No se puede deshacer.',
    title: 'Historial',
    empty: 'Aquí aparecen tus tiradas.',
    clear: 'Borrar',
    resetState: 'Nueva sesión',
    resetStateTip:
      'Olvida las entradas que solo pueden salir una vez y devuelve a su mazo todas las cartas robadas. Con semilla, las tiradas vuelven a empezar desde ella.',
    seeded: 'Semilla: {seed}',
    seededHelp:
      'Las tiradas siguen esta semilla: la misma semilla da los mismos resultados a las mismas tiradas, en el mismo orden.\n• **Nueva sesión** vuelve a empezar la secuencia: tira las mismas tablas y saldrán los mismos resultados\n• Comparte la semilla y otra persona podrá repetir tu sesión\nCámbiala o bórrala en **Preferencias** (el engranaje de arriba).',
  },
  picker: {
    favorites: 'Favoritos',
    search: 'Buscar tablas…',
    none: 'No hay coincidencias.',
    choose: 'Elige una tabla, oráculo, generador o mazo para tirarlo.',
  },
  /** Narrowing a list of definitions by kind and tags. */
  filter: {
    title: 'Filtrar',
    titleCount: 'Filtrar ({count})',
    clear: 'Mostrar todo',
    kinds: 'Tipos',
    kindNames: vocabulary.es.kinds,
    tags: vocabulary.es.terms.tags,
    tagOff: 'Mostrar solo lo que tiene la etiqueta {tag} (otro clic: solo lo que no la tiene)',
    tagOnly: 'Solo se ve lo que tiene la etiqueta {tag}; clic para ver solo lo que no la tiene',
    tagNot: 'Se oculta lo que tiene la etiqueta {tag}; clic para olvidar la etiqueta',
    noTags: 'Nada de lo que hay aquí tiene etiquetas.',
  },
  /** Where something is used (Packs' Used by, the Oracle's Rolled by). */
  uses: {
    how: {
      reads: 'lo lee',
      changes: 'lo cambia',
      sets: 'lo fija',
      derives: 'sale de él',
      names: 'lo nombra',
    },
    kinds: {
      action: 'acción',
      check: 'comprobación',
      rules: 'reglas de viaje',
      stat: 'característica del grupo',
      bindings: 'bindings',
      sheet: 'hoja',
      clock: 'reloj',
      clocks: 'relojes',
      faction: 'facción',
      factions: 'facciones',
      weather: 'modelo de clima',
      table: 'tabla',
      oracle: 'oráculo',
      generator: 'generador',
      deck: 'mazo',
    },
    none: 'Sin usar aún',
    as: 'como {name}',
  },
  edit: {
    name: 'Nombre',
    description: 'Descripción',
    tags: vocabulary.es.terms.tags,
    tagsHelp:
      'Palabras que clasifican esta definición: el **Filtrar** de la lista de packs (aquí y en el panel de Oráculo de Mapa) muestra solo lo que tiene una etiqueta, o lo oculta. Una etiqueta es cualquier palabra que elija el pack; Intro o una coma la añaden.\n• `encounters`, `people`, `places` — de qué trata\n• `names` — una tabla de nombres\n• `rules` — la tiran las reglas del propio sistema (las comprobaciones de un viaje, un turno del mundo), así que un filtro `−rules` deja lo que tirarías a mano',
    removeTag: 'Quitar {name}',
    roll: 'Dados',
    rollHelp:
      'Los dados que se tiran en la tabla; el **Rango** de cada entrada dice qué totales la eligen.\n• `1d6`, `2d6`, `1d20` — los dados de siempre\n• `d66` — dos d6 leídos como decenas y unidades (11–66)\n• `d%` — de 1 a 100\n• `2d6kh1` — tira 2d6 y quédate con el más alto\n• `1d6 + {{survival}}` — más un valor que recibe la tirada (una característica del grupo, un campo)\nVacío: se elige una entrada por **Peso**.',
    against: 'Contra',
    againstHelp:
      'El número contra el que se tiran los dados, comparado con su total: la mesa de dados lo dice al lanzarlos (_Necesitas 4 o menos_) y si se consiguió. Las entradas leen entonces cómo fue, y no necesitan **Rango**:\n• **igual o menos** `4` — tirar por debajo: del 1 al 4 lo consiguen\n• **igual o más** `8` — igualar o superar 8\n• **igual o menos** `{{acting.values.stealth}}` — un valor de quien actúa\n• `{{acting.values.stealth + 2}}` — con un modificador\nEl **Cuando** de una entrada lee `against.success: true` (lo consiguió), `against.margin: { gte: 3 }` (por 3 o más; negativo si falló) o `against.target`. Vacío: las entradas van por sus rangos.',
    againstValue: 'El número',
    choose: 'Se elige, no se tira',
    chooseHelp:
      'El jugador elige una de sus entradas en vez de tirarla, en mitad de lo que la tire (una defensa elegida cuando ataca un enemigo): se ofrecen las entradas cuyo **Solo si** se cumple, cada una con su **Resultado** como nombre. Nada de la tirada ocurre hasta que elige; con **El ordenador elige por mí** (Preferencias), o tirada donde nadie pregunta (el Oráculo), el ordenador toma la entrada de mejor puntuación. Una tabla que se elige no tiene dados.\n• **Quién elige** `{{encounter.target}}` — aquel a quien va el turno de un enemigo: si es un enemigo o un aliado presente, elige el ordenador\n• **Puntuación** `guard` — un valor que **Fija** cada entrada, mostrado a su lado, el más alto el del ordenador\nVacío, elige el grupo, y el ordenador toma la primera entrada.',
    chooseBy: 'Quién elige',
    chooseScore: 'Puntuación',
    againstOps: {
      none: 'nada (por rangos)',
      lte: 'igual o menos',
      lt: 'menos',
      gte: 'igual o más',
      gt: 'más',
    },
    entries: 'Entradas',
    range: 'Rango',
    rangeHelp:
      'Los totales que eligen esta entrada:\n• `3` — solo un 3\n• `2-5` — del 2 al 5\n• `11-16` — con `d66`\nLos rangos no deben solaparse; la lista de problemas dice qué totales faltan. Sin dados, usa **Peso**.',
    weight: 'Peso',
    weightHelp:
      'Probabilidad relativa cuando la tabla no tiene dados (por defecto `1`):\n• `3` en una entrada y `1` en otra — el triple de probable\n• `0` — nunca, salvo que la elija una condición',
    result: 'Resultado',
    resultHelp:
      'Lo que dice la entrada cuando sale; `{{result}}` pone ahí lo que dio **Luego tira**.\n• `Un vado, con el agua por la cintura`\n• `[**¡Emboscada!**]{red}` — en rojo y negrita\n• `Son [amistosos]{green}`\n• `Un rumor: _{{result}}_` — en cursiva' +
      '\nPuede llevar estilo: `**negrita**`, `_cursiva_`, y `[texto]{red}` para un color o un subrayado (`red`, `orange`, `yellow`, `green`, `blue`, `purple`, `grey`, `underline`; varios a la vez: `[texto]{red underline}`).',
    then: 'Luego tira',
    thenHelp:
      'Otra tabla o generador que se tira **cuando sale esta entrada**; su resultado se añade a este.\n• `table.ruins` — qué son las ruinas\n• `generator.npc` — un generador: a quién encontráis\n• `core/table.npc` — una tabla de otro pack (`pack/kind.id`)\nLa tabla que tira ve lo que esta entrada **Fija**.',
    nothing: 'nada',
    id: 'Id',
    idHelp:
      'Nombre estable de la entrada, que usan las **traducciones** (`entries: { bandits: … }` en `locales/`) y los límites (**Solo una vez**, **Como mucho**).\n• `bandits`, `old-shrine`\nCambiarlo rompe sus traducciones; reordenar las entradas no.',
    addEntry: 'Añadir entrada',
    remove: 'Quitar',
    moveUp: 'Subir',
    moveDown: 'Bajar',
    renumber: 'Numerar 1–{count}',
    renumberHelp:
      'Da a las entradas rangos seguidos `1`, `2`, `3`… y ajusta los dados (`1d6` para seis entradas). Útil tras añadir o quitar entradas.',
    clamp: 'Ajustar totales',
    clampHelp:
      'Los modificadores pueden sacar una tirada del rango (`1d6 + 3` da 9). **Activado**: un total por debajo del rango más bajo toma la primera entrada, por encima del más alto la última.\n**Desactivado**: no sale nada.\n• una tirada de reacción `2d6 + {{charisma}}` — normalmente activado',
    onExhausted: 'Al agotarse',
    onExhaustedHelp:
      'Qué pasa cuando la entrada que sale ya llegó a su límite (**Solo una vez** o **Como mucho**):\n• **Tirar otra vez** — hasta una entrada que aún pueda salir\n• **Tomar la siguiente** — la siguiente de la lista\n• **Nada** — esta vez no hay resultado',
    exhausted: { reroll: 'Tirar otra vez', next: 'Tomar la siguiente', none: 'Nada' },
    advanced: 'Tiene condiciones, valores o límites (⋯ para verlos).',
    more: 'Condiciones, valores y límites',
    when: 'Solo si',
    whenHelp:
      "Cuándo puede salir la entrada, en filas de qué lee · comparación · valor, sobre lo que ve la tabla (el mapa, el viaje, las entradas, campos anteriores); **YAML** la escribe como el pack:\n• `place.terrain: forest` — solo en bosques\n• `place.tags: landmark` — una etiqueta de la casilla\n• `place.danger: { gte: 3 }` — un valor de la casilla o la región, 3 o más\n• `time.season: [autumn, winter]` — cualquiera de las dos estaciones\n• `time.part: night` — una parte del día del calendario\n• `place.danger: { gt: '{{party.stats.stealth}}' }` — una variable: comparado con otro valor\n• `party.stats.str: { gte: '{{1d20}}' }` — una tirada bajo una característica (el mismo d20 para todas las entradas de la tirada)\n• `party.stats.survival: { gte: '{{roll}}' }` — bajo una característica con la propia **Tirada** de la tabla (`roll`: su total, también en el texto de la entrada, sus `set` y sus cambios)\nCada valor por su **nombre completo**, que dice de dónde sale (`place.*`, `time.*`, `trip.*`, `system.*`, `world.*`, `party.*`): nunca lo tapa una característica con el mismo nombre\n**Salvo**: no puede salir cuando se cumple:\n• `trip.connections: road` — no por camino\nVacío: siempre. Una entrada que no puede salir se salta como si no estuviera.",
    unless: 'Salvo',
    set: 'Fija',
    setKey: 'Qué da',
    effectsKey: 'Qué cambia',
    contextKey: 'Qué le pasa',
    setHelp:
      "Valores que da la entrada cuando sale, una fila cada uno (un nombre y su valor). Las tablas siguientes, la plantilla y el viaje los leen:\n• `weather: storm` — el clima del día\n• `lost: true` — un valor del día que declara el sistema (puede bloquear el viaje)\n• `count: '{{2d6}}'` — un número tirado ahora\n• `terrain: '{{common}}'` — copiado de lo que ve la tabla\n• `rolled: '{{roll}}'` — el total de la propia tirada de la tabla",
    effects: 'Cambios',
    effectsHelp:
      "Lo que cambia la entrada en el grupo del viaje cuando sale, una fila cada cosa:\n• `party.stats.morale: -1` — quita 1\n• `party.values.food: '{{1d3}}'` — suma una cantidad tirada (`party.items.ration: 1`: un objeto)\n• `party.stats.fatigue: '=0'` — lo fija\n• `acting.values.health: -1` — el personaje que actúa, cuando el sistema tiene personajes\nLos valores son los del sistema (características, la hoja y los objetos del grupo, personajes). Durante un viaje se aplican al momento; tirada a mano, se ofrecen al viaje (**Aplicar al viaje**).",
    once: 'Solo una vez',
    onceHelp:
      'Sale **como mucho una vez por sesión** (un PNJ único, un tesoro irrepetible); después la tabla hace lo que diga **Al agotarse**. Necesita **Id**.',
    pause: 'Pausar',
    pauseHelp:
      'Cuando sale **durante un viaje**, el viaje se detiene tras la tirada y espera a que pulses **Continuar**: tiempo para describir el lugar, escribir lore o decidir algo.\n• una guarida encontrada en el bosque\n• una emboscada\nTirada a mano, no hace nada.',
    notable: 'Importante',
    notableHelp:
      'Si este resultado es un **momento importante** de un viaje, que se muestra delante (en la tarjeta al pie del mapa, del camino o de la escena) y no solo en el diario.\n• **Lo normal** — importante solo cuando lo es lo que hace (una pausa, un combate, un sitio hecho, un reloj lleno…)\n• **Sí** — siempre: un presagio que importa, una señal de lo que viene\n• **No** — nunca, ni lo que provoca (su pausa sigue esperando en el panel del viaje): un resultado tranquilo de una comprobación que siempre pausa\nUna fila marcada **Sí** hace además que la tirada de su tabla sea del jugador cuando las **Tiradas** de un viaje son **Tiro mis tiradas**. Tirado a mano, no hace nada.',
    notableKind: 'Lo normal',
    notableYes: 'Sí',
    notableNo: 'No',
    maxOccurrences: 'Como mucho',
    maxOccurrencesHelp:
      'Veces que puede salir por sesión:\n• `2` — dos veces, luego **Al agotarse**\nVacío: sin límite. Necesita **Id**.',
    again: 'Vuelve a tirar la tabla',
    againHelp:
      'Tira esta misma tabla esas veces más cuando sale esta fila, y da lo que da cada tirada, una tras otra («tira dos veces»): escribe `{{result}}` en su texto donde van.\n• `2` — con **Resultado** `Tira dos veces: {{result}}`, otras dos filas\nUna fila que vuelve a tirar se tira de nuevo si sale, y también una que ya salió, salvo con **Puede repetirse**. No junto con **Luego tira**: una fila tira otra tabla o esta.',
    againRepeats: 'Puede repetirse',
    againRepeatsHelp:
      'La misma fila puede volver a salir en las tiradas de **Vuelve a tirar la tabla** (un sistema que dice «si salen iguales, empeóralo»). Sin marcar, una repetida se tira de nuevo.',
    language: 'Idioma',
    baseLanguage: '{locale} (base)',
    translationHelp:
      'Las traducciones se guardan en `locales/<idioma>/` junto al fichero (`locales/es/encounters.yaml`), por id de definición y de entrada. Elige aquí un idioma y escribe los textos; los campos vacíos usan el idioma base.',
    needsIds: 'Las entradas necesitan id para poder traducirse.',
    assignIds: 'Dar id a las entradas',
    deleteDefinition: 'Borrar',
    confirmDelete: '¿Borrar "{name}"? No se puede deshacer.',
    coverage: 'Los rangos no cubren todas las tiradas; mira los problemas de abajo.',
    duplicateRow: 'Duplicar',
    input: 'Entrada',
    inputHelp:
      'Lo que eliges **antes de tirar**, cada opción con su propia lista de entradas:\n• la probabilidad: `low`, `even`, `high`\n• la actitud de un PNJ: `hostile`, `wary`, `friendly`\nLas tablas y los viajes también pueden elegirla, con un valor del mismo nombre (`odds: high`).',
    inputLabel: 'Etiqueta',
    labelHelp:
      'Se muestra en lugar del id al tirar, y se puede traducir:\n• `odds` → _Probabilidad_\n• `even` → _Igualada_\nVacío: se muestra el id.',
    optionLabel: 'Etiqueta',
    modes: 'Modos de tirada',
    modesHelp:
      'Formas de tirar esta tabla que declara su sistema (`kind: roll-modes`), como la ventaja: tirar toda la tirada varias veces y quedarse con un total. Solo salen los modos que usa: **+ Modo de tirada** añade uno, ✕ lo quita.\n**Se ofrece a mano**: se ofrece al tirar a mano.\n**+ Automático cuando**: se usa sin preguntar cuando se cumple la condición:\n• `explorer: { gte: 1 }` — una característica del grupo\n• `yesterday.lost: true` — ayer se perdieron\n• `trip.weather: clear`\n**+ Salvo**: no se usa automáticamente cuando se cumple (escrito solo, el modo se usa siempre salvo entonces):\n• `place.terrain: dense-forest`\nDos modos que se anulan (ventaja y desventaja), juntos, dan una tirada normal.',
    modeWhen: 'automático cuando',
    modeUnless: 'salvo',
    addMode: '+ Modo de tirada',
    offered: 'Se ofrece a mano',
    removeMode: 'No usa este modo',
    addModeWhen: '+ Automático cuando',
    addModeUnless: '+ Salvo',
    unusedModes: 'Se tira sin más: no ofrece ningún modo ni usa uno automáticamente.',
    noModes:
      'Este pack y sus dependencias no declaran modos de tirada. Añade una definición kind: roll-modes (Nueva definición → Modos de tirada) para tirar tablas con ventaja o de cualquier otra forma.',
    default: 'Por defecto',
    defaultHelp:
      'La opción elegida al abrir el panel de tirada:\n• `even` — para la probabilidad\nVacío: la primera.',
    firstOption: 'La primera',
    options: 'Opciones',
    optionsHelp:
      'Las opciones de la entrada, cada una con su lista de entradas:\n• `low`, `even`, `high`\nCambiar el nombre de una opción cambia también el de su lista de entradas.',
    newOption: 'Nueva opción',
    addOption: 'Añadir opción',
    optionExists: 'Ya hay una opción «{option}».',
    variant: '{input}: {option}',
    missingVariant: 'Todavía no hay entradas para «{option}».',
    createVariant: 'Crearlas',
    template: 'Plantilla',
    templateHelp:
      'Texto del resultado: escribe `{{campo}}` donde va el valor de cada campo.\n• `Las ruinas de {{site}}, guardadas por {{guardian}}.`\n• `{{count}} lobos ({{mood}})`\nLas fichas de abajo añaden un campo al final. Vacío: se listan los campos, uno por línea.\nPuede llevar estilo: `**negrita**`, `_cursiva_`, y `[texto]{red}` para un color o un subrayado (`red`, `orange`, `yellow`, `green`, `blue`, `purple`, `grey`, `underline`; varios a la vez: `[texto]{red underline}`).',
    insertField: 'Añadir a la plantilla',
    fields: 'Campos',
    fieldsHelp:
      'Cada campo se tira **en orden**; los campos y tablas siguientes pueden usar los valores anteriores (`{{danger}}`). Un campo sale de:\n• una **Tabla** — `ruins`\n• un **Generador** — otro generador\n• un **Mazo** — `deck.omens`: se roba una carta, que no vuelve hasta barajar\n• **Dados** — `2d6kl1`, `d%`\n• un **Valor fijo** — `3`, o un texto con variables: `peligro {{danger}} de 6`',
    fieldName: 'Nombre',
    fieldSource: 'Sale de',
    fieldValue: 'Tabla, mazo, dados o valor',
    sources: {
      table: 'Tabla',
      generator: 'Generador',
      deck: 'Mazo',
      roll: 'Dados',
      value: 'Valor fijo',
    },
    fieldShuffle: 'Barajar antes',
    fieldShuffleHelp:
      'Todas las cartas vuelven y el mazo se baraja **antes de este robo**, así una mano o una tirada nunca repite carta ni depende de robos anteriores. Márcalo en el primer campo que roba; los siguientes toman lo que queda.\n• `first: { deck: deck.omens, shuffle: true }`\n• `second: { deck: deck.omens }`\nDesmarcado: la carta sale de lo que queda del mazo.',
    fieldModes: 'Modos de tirada',
    fieldModesHelp:
      'Formas de tirar que declara su sistema (`kind: roll-modes`), usadas **solo en la tirada de este campo** cuando se cumple su condición; las demás tiradas del generador quedan como están: ventaja en una de dos tiradas que se comparan. **+ Modo de tirada** añade uno.\n**Automático cuando**: se usa cuando se cumple, sobre lo que ve el generador (sus entradas, campos anteriores, el viaje):\n• `acting.values.edge: { gte: 1 }` — quien tira tiene ventaja\n• `danger: { gte: 3 }` — un campo anterior\n**Salvo**: no se usa cuando se cumple (escrito solo, se usa siempre salvo entonces).\nDos modos que se anulan entre sí, juntos, dan una tirada normal.',
    fieldLabel: 'Para qué se tira',
    fieldLabelHelp:
      'Un nombre corto para **esta tirada**, que ve quien la tira cuando se le pide (_Kael: tira 1d4 para Daño_) y delante de sus dados una vez tirada, para que cada dado se lea como lo que es. Se traduce como los demás textos del generador.\n• `label: Tu ataque`\n• `label: Su defensa`\n• `label: Daño`\nVacío: solo el nombre del generador.',
    tableBy: 'De quién es',
    tableByHelp:
      'De quién es esta tirada, leído al tirarla: un id, normalmente uno que nombra el viaje o una tabla anterior. Es quién es **roller** en las condiciones de un modo de tirada, y, si es un enemigo presente y el jugador tira solo las suyas (**Quién tira los dados**: _Tiro mis tiradas_), la tira el ordenador.\n• `{{who}}` — a quien nombró una tabla anterior\n• `{{encounter.target}}` — a quien apunta el turno de un enemigo\nVacío: quien actúa.',
    fieldBy: 'De quién es',
    fieldByHelp:
      "De quién es esta tirada, leído al tirarla: un id, normalmente de un campo anterior o del viaje. Cuando es un enemigo presente y el jugador solo tira lo suyo (**Quién tira los dados**: _Tiro mis tiradas_), la tira el ordenador sin preguntar: al jugador no se le pide la defensa de la criatura.\n• `by: '{{foe}}'` — el enemigo que nombró un campo anterior\n• `by: '{{acting.id}}'` — quien actúa\nVacío: quien tira las demás tiradas del generador.",
    fieldPreset: 'Fijado a',
    fieldPresetHelp:
      "Un valor que se lee al tirar: si da un número, la tirada no se tira y sale ese número, mostrado como **fijado** (un dado puesto a 5 por una capacidad), sin pedírsela al jugador ni ofrecer repetirla. Si da otra cosa (nada, un texto vacío), se tira como siempre.\n• `preset: '{{params.die}}'` — el número que pasó una acción, si pasó alguno\n• `preset: '{{acting.values.steady}}'` — un valor de quien tira\nVacío: siempre se tira.",
    fieldMore: 'Condiciones y contexto',
    fieldWhenHelp:
      '**Solo si**: el campo solo se tira cuando se cumple, en filas (qué lee · comparación · valor), sobre lo que ve el generador (sus entradas, campos anteriores, el mapa o el viaje); si no, queda vacío.\n• `time.season: winter`\n• `danger: { lte: 2 }` — un campo anterior\n**Salvo**: no cuando se cumple:\n• `untouched: { lt: 90 }`\nVacío: siempre.',
    fieldEach: 'Una vez por cada uno de',
    fieldEachHelp:
      'Se tira una vez por cada uno de una lista que se lee al tirar, con sus textos uno tras otro y los cambios de todos.\n• `{{party.fighters.ids}}` — cada uno del grupo y sus aliados aquí: un estallido que alcanza a todos\n• `{{present.fighters.ids}}` — cada enemigo de aquí\nVacío: se tira una vez.',
    fieldAs: 'Cada uno se lee como',
    fieldAsHelp:
      'El nombre con el que lo que se tira lee a cada uno, o la ruta de uno que ya lee.\n• `foe` — `characters[foe].name`\n• `encounter.target` — a por quién va el turno de un enemigo, para que un golpe escrito para uno alcance a cada uno\nVacío: `each`.',
    fieldContext: 'Contexto',
    fieldContextHelp:
      "Valores que recibe la tabla o generador que tira este campo, una fila cada uno (un nombre y su valor):\n• `danger: 3` — como si el lugar fuera más peligrosa\n• `timeOfDay: night`\n• `terrain: '{{terrain}}'` — pasado de lo que ve el generador",
    fieldExists: 'Ya hay un campo «{field}».',
    addField: 'Añadir campo',
    fieldAt: 'En la mesa',
    fieldAtHelp:
      'Dónde queda su carta cuando se muestra la tirada: una **columna** y una **fila** desde arriba a la izquierda, desde 0. Las cartas sin sitio quedan en fila tras las que lo tienen. Si una tirada de tres cartas las pone una junto a otra:\n• `past: { deck: deck.omens, at: [0, 0] }`\n• `present: { deck: deck.omens, at: [1, 0] }`\n• `future: { deck: deck.omens, at: [2, 0] }`\nDónde quedan no cambia nada de lo que dicen.',
    fieldAtColumn: 'Columna',
    fieldAtRow: 'Fila',
    fieldAcross: 'Cruzada',
    fieldAcrossHelp:
      'Su carta queda **cruzada** sobre la que está en el mismo sitio, girada un cuarto (la carta que cruza a otra en algunas tiradas de tarot):\n• `crossing: { deck: deck.omens, at: [1, 1], across: true }`',
    deckFace: 'Cómo se ven sus cartas',
    deckFaceHelp:
      'Cómo se ve cada carta del mazo al robarla; la cara propia de cada carta (**⋯** en su fila) se suma a esta. Se dibuja como carta en el Oráculo, en manos y tiradas, y en el diario de un viaje:\n• `turned: { reversed: true }` — todas boca abajo cuando lo que ponen lo dice\n• `ink: red` — todas en rojo\nVacío: las cartas se cuentan solo con su texto.',
    cardFace: 'Su cara',
    cardFaceHelp:
      'Cómo se ve esta carta al robarla: una **imagen** de un pack, o una cara dibujada con sus partes (un índice en las esquinas, un signo o un icono en el centro, los puntos de un dominó, su tinta). Lo que el mazo pone a todas las cartas se ve debajo.\n• `image: my-pack/cards/fool.webp`\n• `corner: K` y `symbol: ♠` — un rey de picas\n• `pips: [6, 3]` — un dominó',
    faceImage: 'Imagen',
    faceImageHelp:
      'Una imagen de un pack dibujada como la carta, por su nombre completo (`<pack>/<ruta>`): uno de los ficheros PNG, JPEG o WebP de los packs cargados.\n• `my-pack/cards/fool.webp`\nCon ella, la carta es la imagen; las partes de abajo se dibujan cuando no hay.',
    faceCorner: 'Índice',
    faceCornerHelp:
      'Se escribe en dos esquinas, como en una carta de póker (hasta cuatro caracteres):\n• `K`, `7`, `A`',
    faceSymbol: 'Signo',
    faceSymbolHelp:
      'Se dibuja grande en el centro, y bajo el índice (hasta cuatro caracteres):\n• `♠`, `☘`, `ᚠ`',
    faceIcon: 'Icono',
    faceIconHelp:
      'Uno de los iconos incluidos, dibujado en el centro en lugar del signo:\n• `game:anchor`\n• `game:caravel`',
    facePips: 'Puntos',
    facePipsHelp:
      'Las dos mitades de un dominó, cada una con su número de puntos (0 a 9):\n• `pips: [6, 3]`',
    faceInk: 'Tinta',
    faceInkHelp:
      'El color con que se dibujan su índice, su signo y sus puntos: negro, rojo o cualquier color.',
    faceInks: { none: '—', black: 'Negro', red: 'Rojo', colour: 'Un color…' },
    faceTurned: 'Boca abajo cuando',
    faceTurnedHelp:
      'Se dibuja boca abajo cuando esto se cumple sobre lo que pone la carta (sus propios valores y los de la tabla que tira) y sobre lo que ve el robo. Las cartas invertidas de un mazo reversible ya salen boca abajo; esto es para otros motivos:\n• `world.clocks.doom: { gte: 4 }` — todas boca abajo mientras un reloj del mundo esté en 4 o más\n• `omen: bad` — cuando su tabla puso `omen: bad`\nVacío: solo cuando sale invertida.',
    facePreview: 'Así se ve',
    reshuffle: 'Barajar',
    reshuffleHelp:
      'Cuándo vuelven al mazo las cartas robadas:\n• **Cuando se acaba el mazo** — como un mazo de verdad\n• **Solo a mano** — un mazo que se vacía para siempre\n• **Tras cada robo** — todas las cartas siempre posibles',
    reshuffles: {
      'when-empty': 'Cuando se acaba el mazo',
      manual: 'Solo a mano',
      'after-draw': 'Tras cada robo',
    },
    deckBack: 'Su dorso',
    deckBackHelp:
      'La imagen del dorso de sus cartas, boca abajo en la mesa antes de darles la vuelta: una imagen de un pack, por su nombre completo. Vacío, el dorso de la mesa:\n• `my-pack/cards/back.webp`',
    reversible: 'De cualquier lado',
    reversibleHelp:
      'Si sus cartas salen al derecho o **invertidas**, decidido al robar cada una (como una carta de tarot). Una carta invertida se dibuja boca abajo, lee su **Texto invertido** (sin él, el de siempre) y lo que tira ve `reversed: true` (en las condiciones de una tabla, por ejemplo):\n• **Nunca** — siempre al derecho\n• **Mitad y mitad** — `reversible: true`\n• **25 %** — `reversible: { chance: 0.25 }`, una de cada cuatro invertida',
    reversibleNever: 'Nunca',
    reversibleHalf: 'Mitad y mitad',
    reversibleChance: 'Otra probabilidad',
    reversedChance: 'Probabilidad de invertida',
    reversedText: 'Texto invertido',
    reversedTextHelp:
      'Lo que dice la carta cuando sale invertida; vacío, su texto de siempre:\n• `La Torre, invertida: el desastre se aplaza, de momento`',
    cards: 'Cartas ({count} en el mazo)',
    cardIdHelp:
      'Nombre estable de la carta, que usan las **traducciones** (`cards: { ace: … }`) y el registro de cartas robadas:\n• `ace-of-cups`',
    copies: 'Copias',
    copiesHelp:
      'Cuántas de esta carta tiene el mazo:\n• `3` — el triple de probable que una carta sola\n• `1` — una carta única',
    cardText: 'Texto',
    addCard: 'Añadir carta',
  },
}
