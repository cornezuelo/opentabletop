import { vocabulary } from '@open-tabletop/ui-kit'
import type { Messages } from '@open-tabletop/ui-kit'
import type { en } from './en'

export const es: Messages<typeof en> = {
  app: {
    title: vocabulary.es.apps.packs,
    tagline: 'Crea y edita sistemas de juego.',
  },
  library: {
    packsTab: 'Packs',
    search: 'Buscar…',
    new: 'Nuevo',
    newSystemItem: 'Sistema…',
    newPack: 'Pack…',
    newDefinition: 'Definición…',
    importAny: 'Importar un .zip…',
    sideLabel: 'Qué lista la columna',
    system: 'Sistema',
    files: 'Ficheros',
    images: 'Imágenes',
    newSystemTitle: 'Nuevo sistema',
    newSystemName: 'Su nombre',
    newSystemHelp:
      'Crea un pack tuyo con un sistema dentro, a partir de una copia de las reglas genéricas.',
    create: 'Crear',
    cancel: 'Cancelar',
    nameTaken: 'Ya hay un sistema o un pack con ese nombre.',
    holds: 'Qué trae',
    holdsHelp:
      'Todo lo que declara este pack, por kind. Un clic abre el primero; la columna izquierda los lista todos.',
    noHolds: 'Aún nada: **Nuevo → Definición…** añade lo primero.',
    form: 'Formulario',
    yaml: 'YAML',
    used: 'La tiran',
    defTabs: 'Qué ver de ella',
    roll: 'Tirarla en el Oráculo ↗',
    readOnlyForm:
      'Una definición incluida no tiene formulario que rellenar: léela en YAML, o haz una copia para cambiarla.',
    withSystem:
      'Esto se edita con su sistema, {system}, en las pestañas que lo muestran con lo que necesita.',
    openSystem: 'Abrirlo allí',
    noSystem:
      'Ningún sistema nombra esto aún, así que su formulario no tiene con qué trabajar: nómbralo desde el Resumen de un sistema, o edítalo en YAML.',
    readWith: 'Ningún sistema usa esto aún: lo que sugiere su formulario viene de {system}.',
    notFound: 'Esta definición ya no está en su pack.',
    more: 'Más',
    duplicate: 'Duplicar',
    copyTo: 'Copiar a {pack}',
    delete: 'Borrar',
    confirmDelete: '¿Borrar «{name}»? Ctrl+Z lo trae de vuelta.',
    loneRules:
      'Ningún sistema las nombra aún: se editan aquí, y un sistema las toma desde su Resumen.',
    noRules:
      'Estos bindings no tienen reglas de viaje en su pack a las que responder: añádelas con **Nuevo → Definición…**, o edita los bindings en YAML.',
    openStyle: 'Abrir su formulario',
    kindNames: {
      table: 'Tablas',
      oracle: 'Oráculos',
      generator: 'Generadores',
      deck: 'Mazos',
      'travel-rules': 'Reglas de viaje',
      bindings: 'Bindings',
      'roll-modes': 'Modos de tirada',
      dice: 'Dados',
      sheet: 'Hojas',
      items: 'Catálogos de objetos',
      bestiary: 'Bestiarios',
      places: 'Lugares',
      pieces: 'Piezas',
      factions: 'Facciones',
      clocks: 'Relojes',
      world: 'Reglas del mundo',
      calendar: 'Calendarios',
      weather: 'Modelos de clima',
      land: 'Modelos de tierra',
      style: 'Estilos de mapa',
      files: 'Ficheros',
    },
  },
  shortcuts: {
    packs: 'Tus packs',
  },
  nav: {
    paneList: 'Lista',
    paneView: 'Edición',
    showSidebar: 'Mostrar la lista de sistemas',
    hideSidebar: 'Ocultar la lista de sistemas (más espacio)',
    showHelp: 'Mostrar la ayuda',
    hideHelp: 'Ocultar la ayuda (más espacio)',
    systems: 'Sistemas',
    help: 'Ayuda y manual',
    undo: 'Deshacer el último cambio en tus packs',
    redo: 'Rehacer',
    problems: '{count} problemas',
  },
  styles: {
    copy: 'Hacer una copia',
    remove: 'Quitar',
    confirmRemove:
      '¿Quitar el estilo «{name}»? Los mapas dibujados con él se dibujan con el Esquemático hasta que vuelva (↶ lo deshace).',
    readOnly: 'Este estilo viene incluido y es de solo lectura: haz una copia para cambiarlo.',
    missing: 'El estilo «{style}» no está cargado.',
    help: '**Hacer una copia** crea un estilo tuyo a partir de este, en tu pack **Mis estilos de mapa**, para cambiarlo en formularios (un estilo incluido nunca cambia). Su id es el de la copia; elígelo para un mapa en [Mapa]({map}) (**Ajustes del mapa → Estilo**, donde **Editar** abre este mismo formulario junto al mapa).\nMientras un mapa dibujado con un estilo está abierto en Mapa, en otra pestaña, cada cambio aquí se ve en él al momento (sus nombres, regiones, coordenadas y símbolos se copian en un mapa al elegir el estilo, así que le llegan cuando se vuelve a elegir).',
  },
  origin: {
    bundled: 'incluido',
    edited: 'editado',
    personal: 'uso personal',
    user: 'tuyo',
    updated: 'actualización',
    yoursGroup: 'Tuyos',
    bundledGroup: 'Incluidos',
  },
  welcome: {
    title: vocabulary.es.apps.packs,
    body: 'Un sistema es aquello con lo que se juega una partida: sus reglas de viaje (a qué velocidad se va por cada terreno y camino, qué se lleva encima, qué puede hacer el grupo), las comprobaciones que se tiran por el camino y las tablas que las responden. Elige uno a la izquierda para verlo y editarlo, o crea uno nuevo debajo de la lista. Los sistemas incluidos son de solo lectura: **Duplicad** uno para hacerlo vuestro. Juégalos en la aplicación Viajes (viajes sin mapa) o sobre un mapa en la aplicación Mapa.',
  },
  tabs: {
    label: 'Las páginas de un sistema',
    groups: { rules: 'Reglas', characters: 'Personajes', world: 'El mundo' },
    overview: 'Resumen',
    rules: 'Reglas',
    checks: 'Comprobaciones',
    sheet: 'Hoja',
    bestiary: 'Bestiario',
    places: 'Lugares',
    pieces: 'Piezas',
    items: 'Objetos',
    factions: 'Facciones',
    clocks: 'Relojes',
    world: 'Mundo',
    calendar: 'Calendario',
    weather: 'Clima',
    land: 'Tierra',
    modes: 'Modos de tirada',
    dice: 'Dados',
    try: 'Pruébalo',
    yaml: 'YAML',
  },
  parts: {
    items: {
      title: 'Sus objetos',
      intro:
        'Lo que pueden llevar sus personajes (`kind: items`): catálogos de objetos, cada uno con su nombre, descripción, etiquetas, los lugares donde cabe y los números que la hoja da a todo objeto (su sección **Objetos**: huecos, peso, usos…). En la tarjeta de un personaje, **Añadir un objeto** los ofrece por su nombre; cualquier otro se escribe a mano. Los efectos dan un objeto de ellos cuando un personaje aún no tiene ninguno.',
      help: 'Catálogos de objetos, tantos como quiera el sistema (equipo, armas, magia), nombrados en su **Resumen** (`items:`). Las tablas y condiciones leen lo que tiene un personaje:\n• `characters.kael.items.torch.count: { gte: 1 }` — tiene una antorcha\n• `acting.items.tags: light` — lleva algo con la etiqueta light\nLos efectos los dan y los quitan:\n• `acting.items.torch: -1` — una antorcha menos\n• `party.members.items.ration: 1` — una ración a cada uno, del catálogo si no tienen ninguna',
      none: 'Este sistema no tiene catálogos de objetos: sus personajes pueden llevar igualmente objetos escritos a mano.',
      create: 'Nuevo catálogo',
    },
    pieces: {
      title: 'Sus piezas',
      intro:
        'Formas con las que crece un mapa según va el grupo (`kind: pieces`): cada una dibujada en texto, con sus salidas, colocada en un mapa jugado **Por las salidas, pieza a pieza**.',
      help: 'Catálogos de piezas, tantos como quiera el sistema, nombrados en su **Resumen** (`pieces:`). **Comprobaciones → Descubrir el mapa** dice qué elige la siguiente pieza.',
      none: 'Este sistema no tiene catálogo de piezas: sus mapas se descubren casilla a casilla.',
      create: 'Nuevo catálogo de piezas',
    },
    places: {
      title: 'Sus lugares',
      intro:
        'Lugares que un resultado puede crear en la casilla del grupo (`kind: places`): plantillas de puntos de interés, cada una con su nombre, texto, icono, campos y las etiquetas que da a la casilla. Una tabla, una acción o el contenido de una casilla descubierta crea uno con un efecto (`place.pois.ruins: 1`); sobre un mapa en la aplicación Mapa se escribe en el mapa, en un viaje sin mapa lo anota el diario. Un lugar conserva con lo que se hizo: cambiar una plantilla solo afecta a los lugares hechos después.',
      help: 'Catálogos de lugares, tantos como quiera el sistema, nombrados en su **Resumen** (`places:`), y los de los paquetes que añade un mapa o una campaña. Los efectos los crean en la casilla del grupo:\n• `place.pois.ruins: 1` — unas **Ruinas**\n• En el contenido del descubrimiento, `effects: { place.pois.shrine: 1 }` — la casilla encontrada tiene un santuario, en vez de un punto de interés hecho con el texto del resultado',
      none: 'Este sistema no tiene catálogo de lugares: los resultados aún pueden crear puntos de interés simples con su texto al descubrir.',
      create: 'Nuevo catálogo de lugares',
    },
    bestiary: {
      title: 'Su bestiario',
      intro:
        "Criaturas y clases de gente que puede crear (`kind: bestiary`): plantillas, cada una un personaje de una hoja escrito como se escribe uno, con tiradas (`2d4`) que se resuelven para cada copia. Una tabla o una acción hace copias con un efecto (`present.wolf: '{{1d4+2}}'`), y quedan entre los presentes del viaje. Una copia conserva con lo que se hizo: cambiar una plantilla solo afecta a las copias hechas después.",
      help: 'Bestiarios, tantos como quiera el sistema, nombrados en su **Resumen** (`bestiary:`), y los de los paquetes que añade un mapa o una campaña. Los efectos y las condiciones leen las copias:\n• `present.wolf: 3` — llegan tres lobos\n• `present.wolf.count: { gte: 1 }` — hay algún lobo\n• `present.all.values.morale: -1` — cada copia pierde un punto de moral',
      none: 'Este sistema no tiene bestiario.',
      create: 'Nuevo bestiario',
    },
    clocks: {
      title: 'Sus relojes de progreso',
      intro:
        'Relojes de su mundo (`kind: clocks`): segmentos que se llenan según algo avanza (una amenaza, un plan, una temporada de saqueos), cada uno con qué es de él una vez lleno; lo que pasa cuando se llena es cosa del mundo (pestaña **Mundo**). En Mapa llegan con el reloj del mundo al ponerlo en marcha; los viajes, las tablas y los turnos de las facciones los llenan con efectos, y las condiciones los leen.',
      help: "Una definición de relojes por sistema, nombrada en su **Resumen** (`clocks:`). Las condiciones y las tablas leen cada uno por su id:\n• `world.clocks.the-wyrm-wakes: { gte: 6 }` — una vez lleno\nLos efectos lo llenan, desde un viaje, una tabla o el turno de una facción:\n• `world.clocks.the-wyrm-wakes: 1` — un segmento más\n• `world.clocks.the-wyrm-wakes: -2` — dos menos\n• `world.clocks.the-wyrm-wakes: '=0'` — vacío",
      none: 'Este sistema no declara relojes de progreso: se pueden seguir creando a mano en un mapa.',
      create: 'Nuevos relojes',
    },
    world: {
      title: 'Lo que hace su mundo',
      intro:
        'Las reglas de su mundo (`kind: world`): lo que el mundo hace por sí solo, haya o no un viaje en marcha, cuando algo pasa en él: se llena un reloj de progreso, se juega un turno del mundo, pasa a cumplirse una condición (un valor de una facción, el día de un evento). Cada reacción hace sus pasos: palabras en la cronología, una tabla tirada, cambios en relojes y facciones, otra reacción o un turno del mundo.',
      help: 'Una definición de reglas del mundo por sistema, nombrada en su kind: system (`world:`). Cada reacción llega en:\n• `world.turn` — tras cada turno del mundo\n• `world.clocks.the-siege.full` — al llenarse un reloj\n• `{ when: { factions.the-crown.values.strength: { lte: 0 } } }` — una vez, al pasar a cumplirse\nSus pasos: `say`, `roll`, `effects`, `do` (`world.reactions.<id>`, `world.turn`).',
      none: 'Este sistema no tiene reglas del mundo: su mundo solo se mueve con sus relojes y sus facciones.',
      create: 'Nuevas reglas del mundo',
    },
    factions: {
      title: 'Sus facciones',
      intro:
        'Los poderes de su mundo (`kind: factions`): cada uno, un personaje de una hoja (sus valores, estados y relaciones) que tiene tierras en un mapa. En cada turno del mundo cada uno tira una tabla, y lo que sale lo cambia a él, a otra facción, su territorio o los relojes de progreso del reloj del mundo. Su tierra son las casillas que tienen en un mapa: cada uno empieza con las casillas que cumplen su **Empieza en** (una región, una etiqueta…, en cualquier mapa) cuando un mapa las trae (el panel Mundo de Mapa); desde entonces es del mapa, se pinta a mano allí y se gana o se pierde casilla a casilla en los turnos del mundo.',
      help: 'Una definición de facciones por sistema, nombrada en su **Resumen** (`factions:`). Las tablas y condiciones las leen en todas partes:\n• `factions.the-crown.values.strength: { gte: 3 }`\n• `place.faction: the-crown` — quién tiene la casilla\nSus tablas de turno las cambian con efectos:\n• `faction.values.strength: 1` — la facción a la que le toca\n• `factions.the-rebels.values.strength: -1` — otra\n• `faction.territory: 1` — una casilla más, desde su frontera\n• `world.clocks.the-siege: 1` — un reloj de progreso del reloj del mundo',
      none: 'Este sistema no tiene facciones.',
      create: 'Nuevas facciones',
    },
    sheet: {
      title: 'Sus hojas: el grupo y sus personajes',
      intro:
        'Dos hojas, las dos opcionales. **La del propio grupo** (`partySheet`): lo que es de todo el grupo (moral, fatiga, mercenarios…), en cada viaje, viaje quien viaje. **La de sus personajes** (`sheet`): lo que tiene cada personaje, para que el grupo pueda estar hecho de personajes que se unen y se van; la pestaña **Comprobaciones** dice qué características del grupo salen de ellos, y los objetos del grupo son los suyos juntos. **La de cada mapa** (`mapSheet`): lo que guarda un mapa como suyo (la alarma de una mazmorra, los dados de un dominio), guardado para cada mapa y recordado cuando el grupo vuelve. **La de cada lugar** (`placeSheet`): lo que recuerda un lugar (unas ruinas saqueadas, la trampa de una sala), guardado para cada lugar de cada mapa. Cada una tiene valores con sus límites, contadores, estados y relaciones. Si el sistema tiene facciones, **su hoja** (elegida en la pestaña **Facciones**) se edita aquí también.',
      help: 'Nombradas en su **Resumen** (`partySheet:`, `sheet:`, `mapSheet:`, `placeSheet:`). Las condiciones y las tablas leen la hoja del grupo, cada personaje, y el mapa y el lugar en los que está el grupo:\n• `party.values.morale: { gte: 3 }` — el grupo\n• `map.values.alarm: { gte: 2 }` — el mapa\n• `place.values.searched: { gte: 1 }` — el lugar\n• `characters.kael.values.health: { lte: 1 }` — uno por su id\n• `acting.values.wits: { gte: 3 }` — el que actúa ahora\nLos efectos los cambian:\n• `party.values.morale: -1`\n• `party.members.values.health: -1` — a todos los personajes\nUna característica del grupo puede ser un valor de la hoja de grupo: `from: { party: morale }` (en **Comprobaciones**).',
      none: 'Este sistema no tiene hoja: su grupo se juega como un todo, con sus características.',
      create: 'Nueva hoja de personajes',
      createParty: 'Nueva hoja de grupo',
      createMap: 'Nueva hoja de mapa',
      createPlace: 'Nueva hoja de lugar',
      partyTab: 'el grupo',
      mapTab: 'cada mapa',
      placeTab: 'cada lugar',
      charactersTab: 'sus personajes',
      factionsTab: 'las facciones',
      onlyParty:
        'Esta es la hoja del propio grupo; el sistema aún no tiene una para sus personajes.',
    },
    calendar: {
      title: 'El calendario del sistema',
      intro:
        'El calendario con el que sus viajes y el reloj del mundo nombran el tiempo: las divisiones del día (comidas, guardias…), meses y sus estaciones, días de la semana, lunas y fiestas.',
      help: 'Un calendario por sistema (`kind: calendar`), nombrado en su **Resumen**. Las tablas y comprobaciones leen lo que dice de cada momento:\n• `time.month: seedtime`, `time.weekday: fairday`, `time.year: { gte: 1022 }`\n• `time.moons.silver: full`\n• `time.holidays: lantern-night`\nSin él, el calendario por defecto cuenta días y cuatro estaciones de 90 días.',
      none: 'Este sistema no tiene calendario: usa el de por defecto (días y cuatro estaciones).',
      create: 'Nuevo calendario',
    },
    weather: {
      title: 'Sus modelos de clima',
      intro:
        'Clima con inercia: hoy sigue a ayer, con probabilidades por estación. Una comprobación cuyo binding nombra un modelo lo tira (`weather: weather.highland-skies`).',
      help: 'Modelos de clima (`kind: weather`) que pueden nombrar los bindings del sistema, enumerados en su **Resumen**. Cada tipo de clima puede fijar valores del día (`set: { snowed-in: true }`) que leen las condiciones; el clima del día es `weather` en tablas y condiciones:\n• `trip.weather: storm`\n• `trip.weather: [rain, storm]`',
      none: 'Este sistema no nombra modelos de clima.',
      create: 'Nuevo modelo de clima',
    },
    land: {
      starts: { open: 'Tierra abierta', caves: 'Cuevas', town: 'Un pueblo' },
      title: 'Sus modelos de tierra',
      intro:
        'Terreno con memoria: para cada terreno, lo probable que es que una casilla junto a él sea cada terreno, así la tierra sale coherente (los bosques siguen siendo bosques, las colinas se juntan en cordilleras). **Generar tierra** de Mapa rellena con uno las casillas vacías, y el descubrimiento puede decidir con uno las casillas vacías (`discover.terrain: { land: land.default }`).',
      help: 'Modelos de tierra (`kind: land`), listados en su **Resumen** (`land:`). Una casilla vacía suma las filas de los terrenos de sus vecinas conocidas y elige con esos pesos:\n• dos vecinos de bosque cuentan dos veces la fila del bosque\n• sin ninguno conocido: **Donde no se conoce nada**\nEl descubrimiento usa uno por sus bindings (`discover.terrain: { land: land.default }`), o una tabla de terreno le pasa la decisión (`set: { land: land.default }` en una entrada).',
      none: 'Este sistema no nombra modelos de tierra.',
      create: 'Nuevo modelo de tierra',
    },
    modes: {
      title: 'Los modos de tirada de sus packs',
      intro:
        'Formas de tirar sus tablas: ventaja, desventaja o las tuyas (tres tiradas quedándose con la del medio…). Las tablas las ofrecen con `modes:` y las usan solas con `modeWhen:`.',
      help: 'Modos de tirada (`kind: roll-modes`) de los packs que trae el sistema, primero el suyo; los de otro pack (los de Core) son de solo lectura aquí, porque los comparten todos los sistemas que lo traen: para cambiarlos, haz los tuyos en el pack del sistema. Una tabla los usa:\n• `modes: [roll-modes.advantage, roll-modes.disadvantage]` — se ofrecen al tirar a mano\n• `modeWhen: { roll-modes.advantage: { party.stats.explorer: { gte: 1 } } }` — solo cuando se cumple',
      none: 'Los packs de este sistema no declaran modos de tirada.',
      create: 'Nuevos modos de tirada',
    },
    dice: {
      title: 'Los dados de sus packs',
      intro:
        'Dados con caras propias (`kind: dice`): lo que cuenta cada cara, sus marcas y lo que lleva dibujado. Una tirada nombra uno entre paréntesis, `2d(dice.fortune)kh1`, y una tabla lee cuántas marcas de cada clase muestran sus dados como `dice.marks.<marca>`.',
      help: "Dados propios (`kind: dice`) de los packs que trae el sistema, primero el suyo; los de otro pack son de solo lectura aquí. Una tabla, un oráculo o un generador los tiran:\n• `roll: '1d(dice.fortune) + 2d6'` — uno de ellos y dos d6 normales\n• `roll: '2d(dice.fortune)kh1'` — dos, quedándose con el que más cuenta\n• `when: { dice.marks.star: { gte: 1 } }` — una entrada cuando un dado que cuenta muestra una estrella\nUn modo de tirada con `extra` añade uno de ellos a la tirada y se queda con el que más (o menos) cuentan sus caras.",
      none: 'Los packs de este sistema no declaran dados propios.',
      create: 'Nuevo dado',
    },
  },
  itemsForm: {
    picture: 'Su imagen',
    pictureOf: 'Imagen de {name}',
    pictureHelp:
      'Una imagen de tu biblioteca para este objeto: se ve en su fila allí donde un personaje lo lleve, salvo que ese tenga una imagen propia. Es tuya, guardada en este navegador (y en sus copias de seguridad), no en el pack, así que puedes ponérsela a un objeto de un pack que no puedes editar.',
    name: 'Nombre',
    nameHelp: 'Cómo se llama este catálogo.\n• **Equipo**\n• **Armas**',
    items: 'Objetos',
    itemsHelp:
      'Cada objeto, con un id por el que lo nombran las tablas y los efectos (`items.<id>`): su nombre y descripción, sus etiquetas, dónde cabe, qué guarda si es un contenedor, y un número por cada campo que la hoja da a los objetos (vacío: el valor por defecto del campo).\n• `torch` — etiquetas `light`, usos `3`\n• `backpack` — guarda `6`, guarda como `pack`',
    itemName: 'Nombre',
    tags: 'Etiquetas',
    tagsHelp:
      "Palabras por las que lo leen las condiciones, cada una una pastilla; un efecto puede cambiar más tarde las de un objeto concreto (`acting.items[params.blade].tags: '+hallowed'`, `-cursed`), que ya no se apila con los demás:\n• `light` — `acting.items.tags: light`\n• `food`, `climbing`, `weapon`",
    needs: 'Requiere',
    needsHelp:
      "Lo que necesita un personaje para tenerlo, leído con él como `self` y la entrada como `item`: el nivel anterior de una capacidad, un nivel, una habilidad. Una acción que ofrece el catálogo (un parámetro **listado** desde `items.<catálogo>`) solo ofrece aquellos cuyo **Requiere** se cumple para quien actúa; si se da a mano o con un efecto, se da igual, y el diario lo dice.\n• `self.values.level` al menos `3`\n• `self.items.quick.count` al menos `1` — el nivel anterior\n• `self.values.level` al menos `'{{item.tier}}'` — su propio nivel\nVacío: cualquiera puede tenerlo.",
    fits: 'Cabe en',
    fitsHelp:
      'Los lugares donde puede ir, como una condición sobre el lugar (sus etiquetas, según los **Lugares** de la hoja):\n• `place.tags` es `head` — un yelmo\n• `place.tags` en `hand, back` — un escudo\nVacío: cualquier lugar.',
    unknownName: 'Sin identificar como',
    unknownNameHelp:
      'Lo que se lleva mientras nadie sabe qué es: dado sin identificar (`acting.items.<id>.unknown: 1`, o `party.items.<id>.unknown: 1`), se enseña y se cuenta con este nombre, el suyo oculto, hasta que se identifica (un efecto, `acting.items.<id>.known: 1`; su **Usar**; o a mano en la tarjeta). Las tablas leen `items.<id>.unknown` (cuántos sin identificar) y `items.<id>.known`. Vacío: nunca se lleva sin identificar.\n• **Un frasco tapado** — una poción\n• **Una llave oxidada** — una llave cuya puerta nadie conoce aún',
    unknownDescription: 'Sin identificar, descrito',
    unknownDescriptionHelp:
      'Lo que dice su tarjeta mientras se lleva sin identificar, en lugar de su descripción.\n• **Vidrio verde, sellado con cera. Pruébalo, o bébetelo y verás.**',
    use: 'Usar',
    useHelp:
      'La acción del sistema que hace un botón **Usar** en el objeto, en la tarjeta de un personaje durante un viaje: actúa quien lo lleva, y los pasos de la acción leen el objeto como `params.item` (su clave), así que una acción sirve a varios objetos. Si no se sabe qué es, primero se identifica. Esa acción no tiene botón propio.\n• `actions.drink` — con los pasos `acting.items[params.item].count: -1` (se gasta) y lo que haga\nVacío: sin **Usar**.',
    useNone: 'ninguna',
    holdsRoom: 'Guarda',
    holdsRoomHelp:
      'Un contenedor: cuánto cabe dentro (medido como los lugares de la hoja, por **Lo que ocupa un lugar**). Lo que lleva dentro va con él. Vacío y sin etiquetas: no es un contenedor.\n• `6` — una mochila',
    holdsOverHelp:
      'Si admite más de lo que **Guarda**, como el **Más de lo que cabe** de un lugar en **Hoja → Objetos**: **allow** (atiborrado, su sitio se pone en rojo) o **refuse** (no entra nada que no tenga sitio). Vacío: lo que diga la hoja para sus lugares.\n• `allow` — un saco en el que siempre cabe una cosa más',
    holdsTags: 'Guarda como',
    holdsTagsHelp:
      'Qué es como lugar, para que los objetos quepan en él por estas etiquetas igual que en los lugares de la hoja:\n• `pack` — todo lo que cabe en una mochila cabe dentro',
    noFields:
      'La hoja aún no da campos a los objetos: añádelos en **Hoja → Objetos** (huecos, peso, usos…) y cada objeto de aquí tendrá una casilla para ellos.',
  },
  piecesForm: {
    name: 'Nombre',
    nameHelp: 'Cómo se llama este catálogo.\n• **Las cuevas hondas**',
    grid: 'Rejilla',
    gridHelp:
      'Las casillas para las que están dibujadas sus piezas. Un mapa solo coloca las de su rejilla, así que dos catálogos pueden usar los mismos ids:\n• **Cuadradas** — una marca por casilla\n• **Hexagonales** — filas a media casilla, marcas a dos caracteres unas de otras',
    squares: 'Cuadradas',
    hexes: 'Hexagonales',
    marks: 'Marcas',
    exitKinds: 'Qué tienen las salidas de cada tipo',
    exitKindsHelp:
      "Valores que tiene cada salida de un tipo de conexión, salvo que la salida diga otra cosa: se escriben en cada conexión al colocar su pieza, y en un viaje se leen y cambian como `connection.<clave>` o `place.connections[params.door].<clave>`. Los dados de un valor se tiran al colocar la pieza, cada salida su tirada.\n• `lock` — `'{{min(max(1d20 - 11, 0), 1)}}'`: una puerta cerrada con llave con 12 o más en un D20, tirada para cada una\n• `state` — `shut`: todas las puertas se colocan cerradas, hasta que una acción las abre",
    marksHelp:
      'Qué coloca cada marca del dibujo, por id de terreno. Un espacio no coloca nada; las letras mayúsculas son salidas.\n• `.` — `stone-floor`\n• `~` — `black-water`',
    pieces: 'Piezas',
    piecesHelp: 'Cada pieza, por el id con el que la nombra una tabla (`set: { piece: <id> }`).',
    pieceName: 'Nombre',
    room: 'Una sala',
    roomHelp:
      'Se juega como un solo lugar, igual que una región con **Se juega como un solo lugar** marcado: un paso para entrar, una comprobación, sus valores leídos como `place.*`.',
    turn: 'Se puede girar',
    turnHelp:
      'Se puede girar y reflejar para que encaje. Sin marcar, se coloca como está dibujada.',
    contents: 'Contenido',
    contentsHelp:
      'Lo que se tira al entrar, en lugar de `discover.contents`.\n• `table.crypt-contents`',
    tags: 'Etiquetas de sus casillas',
    tagsHelp:
      'Etiquetas que reciben sus casillas, lo que leen las reglas.\n• `crypt` — `place.tags: crypt`',
    fields: 'Valores',
    fieldsHelp:
      'Valores de sus casillas, o de su sala, leídos como `place.<clave>`.\n• `danger: 2`',
    cells: 'Dibujo',
    cellsHelp:
      'La pieza en texto, lo que ves es su forma: una marca de **Marcas** por casilla, un espacio para nada y una letra mayúscula en la casilla **más allá** de la pieza por cada salida, junto a exactamente una de sus casillas:\n• `A` sobre `.` — una salida hacia arriba',
    exits: 'Salidas',
    exitsHelp:
      'Lo que deja en el mapa cada letra del dibujo: una conexión de su tipo, un camino que nadie ha cruzado aún. **Entrada**: se puede entrar por ella. Si ninguna está marcada, por cualquiera. Una pieza sin salidas se coloca desde cualquier lado, como una loseta.',
    exitKind: 'Tipo de conexión',
    noKind: '(elige)',
    entry: 'Entrada',
    entryHelp: 'El grupo puede entrar por esta salida. Si ninguna está marcada, por cualquiera.',
    newMap: 'Mapa nuevo',
    newMapHelp:
      'Esta salida lleva a un **mapa propio**, creado al colocar la pieza: un submapa que cuelga de la casilla de la pieza junto a la letra, dibujado como este mapa y en blanco, que se descubre del mismo modo cuando el grupo entra. La vía es del tipo de la salida, y el grupo la toma con **Entrar**, como cualquier vía a un submapa. Nunca es una entrada.\n• **Mapa nuevo** marcado, sin nombre — el mapa nuevo se llama como este (_Bajo Los Caminos Hondos_)\n• nombre `Los caminos más hondos` — ese nombre, numerado si ya lo tiene un mapa',
    newMapName: 'Nombre del mapa nuevo',
    noExits: 'No hay letras en el dibujo: se coloca desde cualquier lado.',
  },
  placesForm: {
    name: 'Nombre',
    nameHelp: 'Cómo se llama este catálogo.\n• **Lugares de las marcas**',
    places: 'Lugares',
    placesHelp:
      'Cada lugar, con un id por el que lo nombran los efectos (`place.pois.<id>`): su nombre y texto, su icono, las etiquetas que recibe su casilla y sus campos.\n• `ruins` — icono `game:castle-ruins`, etiquetas `ruins`\n• `shrine` — etiquetas `shrine`, leídas por una acción que solo funciona allí (`place.tags: shrine`)',
    placeName: 'Nombre',
    descriptionHelp:
      'Lo que dice el punto de interés. Las variables y las tiradas se leen del resultado que lo crea:\n• `{{result}}` — el texto del propio resultado\n• `Un campamento de {{1d6+2}} viajeros`',
    icon: 'Icono',
    iconHelp:
      'Un icono del mapa, por su id, para distinguirlo entre los puntos de interés de la casilla:\n• `game:castle-ruins`\n• `game:totem`\nVacío: ninguno.',
    tags: 'Etiquetas de la casilla',
    tagsHelp:
      'Etiquetas que recibe la casilla cuando el lugar se crea en ella, como el `set: { tags }` del descubrimiento: lo que leen las reglas.\n• `ruins` — `place.tags: ruins`\n• `danger`, `landmark`',
    fields: 'Campos',
    fieldsHelp:
      'Los campos del punto de interés, pares `clave: valor`; los valores pueden llevar variables y tiradas, que se leen al crearlo:\n• `skulls: {{1d6+2}}`\n• `god: forgotten`',
  },
  bestiaryForm: {
    name: 'Nombre',
    nameHelp: 'Cómo se llama este bestiario.\n• **Criaturas de las marcas**',
    sheet: 'Hoja',
    sheetHelp:
      'La hoja con la que se hacen todas las plantillas, salvo que una nombre la suya (`sheet.beast`). Las criaturas suelen tener una hoja más ligera que la del grupo.',
    templateSheetHelp: 'La hoja de esta plantilla, cuando no es la del bestiario.\n• `sheet.beast`',
    sheetBestiary: 'la del bestiario',
    behind: 'Al dejarlas atrás',
    behindHelp:
      'Qué pasa con las copias cuando el grupo deja el lugar donde se hicieron: se **quedan** allí (se vuelven a encontrar al volver) o **se van** (desaparecen; al volver puede salir una nueva). Lo decide el sistema. Vacío: se quedan.\n• `leave` — un encuentro nuevo en cada visita',
    behindDefault: 'se quedan (por defecto)',
    follows: 'Siguen al grupo',
    followsHelp:
      'Si las copias se van con el grupo cuando deja su sitio (una persecución): llegan con él al siguiente sitio, antes de que se tire nada allí, y vuelven a estar entre los presentes. Las que no lo siguen se quedan atrás (**Al dejarlas atrás**).\n• **Siempre** — `follows: true`\n• **Mientras…** una condición, leída con la copia actuando y el viaje tal como está al llegar al siguiente sitio (lo que dura hasta otro sitio aún vale): `acting.conditions: hostile` — solo mientras quiere hacer daño\n• `not: { trip.mode: riding }` — no si el grupo se aleja a caballo (si el sistema tiene una forma de viajar llamada así)\n• `not: { acting.conditions: fed }` — no cuando tiene un estado que da una acción (una huida que cuesta: comida que se les echa)\nUna copia que se aparta del grupo a mano no sigue a nadie. Vacío en una plantilla: lo del bestiario; en el bestiario: no lo siguen.',
    followsDefault: 'no (por defecto)',
    followsBestiary: 'lo del bestiario',
    followsNever: 'Nunca',
    followsAlways: 'Siempre',
    followsWhile: 'Mientras…',
    templates: 'Plantillas',
    templateName: 'Nombre',
    like: 'Variante de',
    values: 'Valores',
    conditions: 'Condiciones',
    items: 'Objetos',
    tags: 'Etiquetas',
    fights: 'Lucha',
    actions: 'En su turno',
    names: 'Nombres',
    noSheet:
      'No se encuentra su hoja: elige una arriba, o da al bestiario una **Hoja**, para editar sus valores.',
    templatesHelp:
      'Cada plantilla, plegada en una línea; pulsa una para desplegar su editor: la hoja con que se hace, los valores con que empieza (un número o una tirada, resuelta para cada copia), sus condiciones, etiquetas y objetos, la plantilla de la que es variante, sus nombres y su ficha. Su id es como la nombran las tablas y los efectos (`present.<id>`). Las plantillas solo se editan aquí: la aplicación Personajes las muestra y hace copias.\n• `wolf` — valores `health: {{2d4}}`\n• `wolf-leader` — una variante de `wolf`, etiquetas `leader`',
  },
  clocksForm: {
    name: 'Nombre',
    nameHelp: 'Cómo se llaman estos relojes en conjunto.\n• **Amenazas del reino**',
    clocks: 'Relojes',
    clocksHelp:
      'Cada reloj, por un id con el que lo leen las tablas y las condiciones (`world.clocks.<id>`): su nombre, sus segmentos, por dónde empieza y qué es de él una vez lleno. Lo que pasa cuando se llena es cosa del mundo (pestaña **Mundo**): **Al llenarse** lista esas reacciones.',
    clockName: 'Nombre',
    segments: 'Segmentos',
    segmentsHelp:
      'Cuántos segmentos tiene: cualquier número desde 1.\n• `4` — una amenaza corta\n• `12` — una campaña larga',
    filled: 'Empieza en',
    filledHelp:
      'Segmentos ya llenos cuando se pone en marcha el reloj del mundo (vacío: ninguno).\n• `2` — ya en marcha',
    then: 'Después',
    thenHelp:
      'Qué es de él una vez lleno:\n• `keep` — se queda lleno (por defecto): las condiciones lo leen lleno\n• `reset` — vuelve a empezar, vacío, y puede volver a llenarse\n• `remove` — desaparece',
    keepByDefault: 'keep',
    whenFull: 'Al llenarse',
    whenFullHelp:
      'Lo que hace el mundo cuando se llena: las reacciones de las reglas del mundo del sistema en `world.clocks.<id>.full` (pestaña **Mundo**), en orden: palabras para la cronología, una tabla tirada, cambios en relojes y facciones.\n• **Añadir qué pasa al llenarse** — una reacción nueva a él, en la pestaña Mundo\nLo llene lo que lo llene (un viaje, una tabla, el turno de una facción, un clic en el panel Mundo), pasa una vez, al llenarse.',
    nothingWhenFull: 'Nada: solo se llena.',
    addWhenFull: 'Añadir qué pasa al llenarse',
  },
  worldForm: {
    name: 'Nombre',
    nameHelp: 'Cómo se llaman estas reglas.\n• **Cómo se mueve el reino**',
    reactions: 'Reacciones',
    reactionsHelp:
      'Lo que el mundo hace por sí solo, haya o no un viaje en marcha: cada reacción llega en sus momentos (**En**), si se cumplen sus condiciones, y hace sus pasos en orden. Se juegan allí donde se mueva el mundo (el panel Mundo, la aplicación Campaña, el tiempo que avanza bajo un viaje), y en el orden de esta lista cuando llegan varias a la vez.\n• tras cada turno del mundo, un rumor en la cronología\n• cuando se llena el reloj del asedio, cae la capital\n• en cuanto la fuerza de una facción llega a 0, se rompe',
    none: 'Aún no hay reacciones: el mundo no hace nada por sí solo salvo sus relojes y sus facciones.',
    reactionName: 'Nombre',
    on: 'En',
    onHelp:
      'Cuándo llega, cada momento una píldora (Intro o una coma la añade):\n• `world.turn` — tras cada turno del mundo, cuando todas las facciones han jugado el suyo\n• `world.clocks.<id>.full` — al llenarse un reloj de progreso, lo llene lo que lo llene; uno creado a mano se nombra por su nombre en minúsculas y con guiones\nO **Al cumplirse esto**: una condición, que llega una vez al cumplirse y otra solo después de haber dejado de cumplirse.\n• `factions.the-crown.values.strength` como mucho `0` — cae la corona\n• `world.events` es `market-day` — al empezar un día de mercado',
    asTrueHelp:
      'Un momento escrito como condición: llega **una vez, al pasar a cumplirse**, y otra solo después de haber dejado de cumplirse. Se mira tras todo lo que cambia el mundo (el tiempo que avanza, un turno, un reloj, los efectos de un viaje, un cambio a mano), y al empezar cada día cuando el tiempo avanza varios días de golpe. Lo que ya se cumple en una campaña que nunca ha mirado no llega.\nEjemplos:\n• `factions.the-crown.values.strength` como mucho `0`\n• `world.events` es `market-day` — el día de un evento\n• `world.clocks.the-siege` al menos `4`\n• `time.season` es `winter` — al empezar el invierno',
    when: 'Solo si',
    whenHelp:
      'Solo pasa mientras esto se cumple, mirado al llegar su momento (vacío: siempre).\n• `factions.the-vale.values.strength` como mucho `2` — solo un Valle debilitado',
    unless: 'Salvo si',
    unlessHelp: 'No pasa mientras esto se cumple.\n• `factions.the-crown.conditions` es `at-war`',
    do: 'Pasos',
    doHelp:
      'Lo que hace, en orden, cada paso viendo lo que cambiaron los anteriores:\n• **Decir** — una línea en la cronología; `{{…}}` leen el mundo: `El asedio: {{world.clocks.the-siege}}`\n• **Tirar** — una tabla, oráculo, generador o mazo: lo que sale va a la cronología y se aplican sus efectos\n• **Cambiar** — relojes y facciones: `world.clocks.the-siege` · `1`, `factions.the-crown.values.strength` · `-1`, `factions.the-rebels.territory` · `1`\n• **Traer** — otra reacción (`world.reactions.<id>`) o un turno del mundo (`world.turn`)\n• **Pausar** — el mundo espera a que el jugador pulse **Seguir**, diciendo esto (o nada): `El puente queda vacío.`\n• **Preguntar** — el mundo espera a que el jugador elija una de las opciones de una **Pregunta**; los pasos siguientes leen la respuesta como `params.<id>` (`params.who` es `clans`)\nMientras el mundo espera nada lo mueve (el tiempo, los turnos, un viaje); luego sigue el resto. Un viaje que salta las pausas salta también las del mundo; las preguntas siguen esperando.\nCada uno puede tener su propio **Solo si**. Las reacciones que se traen unas a otras en bucle se rechazan al cargar el pack; las que hacen bucle por condiciones se paran tras 10 seguidas, con una línea en la cronología.',
    stepKind: 'Qué hace',
    kinds: {
      say: 'Decir',
      roll: 'Tirar',
      effects: 'Cambiar',
      do: 'Traer',
      pause: 'Pausar',
      ask: 'Preguntar',
    },
    pauseEmpty: 'nada que decir: solo Seguir',
    askNone: 'Añade antes una pregunta arriba (Preguntas).',
    params: 'Preguntas',
    paramsHelp:
      'Lo que la reacción puede preguntar al jugador (un paso **Preguntar**), cada una con un id con el que sus pasos leen la respuesta (`params.<id>`): su pregunta (**Nombre**) y sus opciones.\n• `who` · **¿Quién toma el puente?** · `clans`, `vale` — y luego un paso **Solo si** `params.who` es `clans`\nEl nombre propio de una opción (`{ id: clans, name: Los Clanes }`) se escribe en YAML.',
    stepWhen: 'Solo si',
    stepWhenHelp:
      'Solo este paso, mientras esto se cumple (vacío: siempre), mirado cuando le llega el turno.\n• `factions.iron-clans.conditions` es `at-war`',
    addStep: 'Añadir un paso',
    up: 'Subir',
    down: 'Bajar',
    worldTurn: 'Un turno del mundo',
    afterTurn: 'Tras un turno del mundo',
    clockFills: 'Se llena {clock}',
    asTrue: 'Cuando {when}',
    unknownMoment:
      'Un momento que el mundo no tiene: se espera world.turn o world.clocks.<id>.full.',
  },
  factionsForm: {
    name: 'Nombre',
    nameHelp: 'Cómo se llaman estas facciones en conjunto.\n• **Los poderes del reino**',
    sheet: 'Su hoja',
    sheetHelp:
      'La hoja con la que se hace cada facción (`kind: sheet`): sus valores (fuerza, riqueza…), estados (en guerra…) y tipos de relación (aliado, rival). Puede ser la de los personajes o una propia, que se edita en la pestaña **Hoja**.',
    turn: 'Su turno',
    turnHelp:
      'Lo que tira cada facción en un turno del mundo (una tabla, oráculo, generador o mazo), con sus propios valores como `faction.*`:\n• `table.faction-turn` — una tabla de este pack\n• `generator.schemes` — un generador de este pack\n• `core/table.faction-turn` — la de Core, para cualquier juego: crece, aguanta o pierde terreno',
    every: 'Cada (días)',
    everyHelp:
      'Días del reloj del mundo entre turnos. Vacío o 0: solo a mano (el **Turno del mundo** de Mapa).\n• `7` — un turno a la semana',
    byHand: 'a mano',
    factions: 'Facciones',
    factionsHelp:
      'Cada facción, con un id con el que la leen las tablas (`factions.<id>.*`): su nombre, su color en el mapa, sus valores iniciales, dónde empieza y, si la tiene, una tabla de turno propia.\nSu orden cuenta: un turno del mundo va facción a facción en este orden, y cada una ve lo que hicieron las anteriores. Arrastra una ficha por su asa (⠿) sobre otra, o ↑ ↓, para cambiarlo.',
    factionName: 'Nombre',
    color: 'Color',
    colorHelp: 'Su color en el mapa, como `#rrggbb`.\n• `#8b1e1e`',
    values: 'Empieza con',
    valuesHelp:
      'Valores iniciales de su hoja, una fila cada uno (valor · con cuánto empieza); el resto, los de por defecto de la hoja.\n• `strength` · `4`\n• `reputation` · `-1`',
    territory: 'Empieza en',
    territoryHelp:
      'Dónde empieza: todas las casillas de un mapa que cumplen esta condición, leída como el lugar de la casilla (su región, etiquetas, terreno…), en cualquier mapa al que se traigan las facciones (panel Mundo de Mapa). Cada casilla es de la última facción de la lista que la quiere. Desde entonces su tierra es del mapa (se pinta a mano y se gana y se pierde en los turnos del mundo): cambiar esto no la mueve.\n• `place.region: El Valle` — todas las casillas de una región (y de las regiones dentro de ella)\n• `place.tags: fort` — las casillas con esa etiqueta en el mapa\n• `any: [{ place.region: Las Colinas }, { place.tags: watchtower }]` — las dos\n• `place.terrain: [hills, mountains]` — por terreno',
    nowhere: 'En ningún sitio',
    ownTurn: 'Turno propio',
    ownTurnHelp: 'Una tabla de turno propia, en vez de la de las facciones.\n• `clan-turn`',
  },
  reaction: {
    when: 'Al cumplirse esto',
    whenHelp:
      'Un momento escrito como condición: llega **una vez, al cumplirse esto**, y otra solo después de que haya dejado de cumplirse. Se mira tras cada cambio del viaje (un paso, un efecto, un resultado, un cambio a mano), leyendo lo que ven las tablas, y lo que llega se juega allí mismo. Lo que ya se cumple al empezar un viaje llega en su primer paso.\nEjemplos:\n• `party.values.morale` como mucho `0` — los mercenarios se van\n• `party.values.food` como mucho `0` — el grupo empieza a pasar hambre\n• `world.clocks.the-siege` al menos `6` — una vez, al llegar a 6 el reloj del asedio\nPara un estado que deba cumplirse todo el rato (sobrecargado, agotado), dale al estado de la hoja un **Se cumple mientras**. Vacío: ningún momento así.',
    each: 'Para cada miembro',
    eachHelp:
      'Se mira miembro a miembro, leyendo a cada uno como `acting` (`acting.values.health` como mucho `0`), y se juega con ese miembro actuando, así que sus efectos sobre `acting.…` le llegan a él; el diario dice a quién. Cada miembro llega una vez, al cumplirse para él.',
    said: 'Al cumplirse {when}',
    saidEach: 'Al cumplirse {when}, para cada miembro',
    change: 'Cada vez que un valor',
    changeHelp:
      'Un momento que llega **cada vez que un valor baja** (**se pierde**) **o sube** (**se gana**), cambie como cambie: un efecto, un resultado, un daño, un cambio a mano. Vuelve a llegar en cada cambio, sin necesidad de dejar de cumplirse antes. Su condición de abajo, si la tiene, solo dice mientras qué puede llegar, leída justo tras cambiar el valor. Lo que vale un valor al empezar un viaje (o al unirse un miembro) solo se anota.\nEjemplos:\n• **se pierde** `acting.values.sanity`, para cada miembro — cada vez que alguien pierde cordura, una tirada\n• **se pierde** `acting.values.health`, mientras `acting.conditions.cursed` — la maldición muerde cada vez que le hieren\n• **se gana** `party.values.renown` — cada vez que el grupo gana renombre, un rumor\nSin elegir: el momento llega al cumplirse su condición.',
    changeNone: '— (por su condición)',
    lost: 'se pierde',
    gained: 'se gana',
    whileChange: 'Solo mientras',
    saidLost: 'Cada vez que se pierde {value}',
    saidGained: 'Cada vez que se gana {value}',
    saidForEach: ', para cada miembro',
  },
  sheet: {
    name: 'Nombre',
    nameHelp: 'El nombre de la hoja, que se ve donde se crean personajes.\n• **Compañero**',
    descriptionHelp:
      'Para qué es la hoja, se ve donde se crean los personajes. Markdown básico.\n• _Uno de la Compañía: sus habilidades, sus heridas y las raciones que lleva._',
    values: 'Valores',
    valuesHelp:
      "Números que tiene cada personaje, con los límites que les da el sistema (ninguno: sin límite, puede bajar de cero). Las tablas y condiciones los leen como `characters.<id>.values.<valor>` y `acting.values.<valor>`:\n• `wits` — empieza en `2`, mín. `0`, máx. `5`\n• `health` — máx. `'{{self.values.maxHealth}}'`: otro valor es su límite\n• `stress` — máx. `9`, mostrado como **casillas**",
    valueName: 'Nombre',
    default: 'Empieza en',
    defaultHelp: 'Lo que tiene un personaje nuevo (vacío: 0).\n• `2`',
    startRolledHelp:
      'Lo que tiene un personaje nuevo (vacío: 0): un número, dados que se tiran para cada personaje nuevo (los mismos por muchas veces que se haga el mismo), o un valor anterior a este en la lista.\n• `2`\n• `{{3d6}}` — tres dados de seis caras, sumados\n• `{{1d6+10}}` — de 11 a 16\n• `{{self.values.toughness}}` — empieza tan alto como su Dureza, tirada o dada antes',
    min: 'Mín.',
    max: 'Máx.',
    boundHelp:
      "Los efectos nunca lo llevan más allá. Un número, o los otros valores de la hoja entre llaves, con aritmética como en **Sale de**:\n• `0`\n• `'{{self.values.maxHealth}}'` — tan alto como el maxHealth del personaje\n• `'{{self.values.might * 2}}'` — el doble de Might\nEn un valor que **Sale de** los objetos, limita lo que se muestra, no lo que se lleva (una carga de 12 muestra 8): para ver una carga frente a un límite, usa **Frente a**; para que no quepa más, el espacio de un lugar con **Más de lo que cabe** `refuse`.\nVacío: sin límite.",
    from: 'Sale de',
    fromHelp:
      "Un valor que se calcula a partir de los otros valores de la hoja; no se cambia a mano ni con efectos: los sigue al momento (tras cada cambio, dentro de su propio mín. y máx.). Escribe los valores entre llaves, con `+ - * /`, paréntesis y `floor`, `ceil`, `round`, `min`, `max`, `abs`; un menos entre nombres lleva espacios (los ids pueden tener guiones):\n• `'{{self.values.might * 2 + 4}}'` — el doble de Might, más 4\n• `'{{self.values.maxHealth - self.values.health}}'` — las heridas recibidas\n• `'{{floor(self.values.wits / 2)}}'` — la mitad de Wits, redondeando hacia abajo\nO calculado a partir de los objetos, como un mapa (`{ … }`): `sum`, `max` o `min` de un campo, o `count: items`, entre los que deje pasar su `where` (lee `item.*` y `place.*`):\n• `{ sum: items.slots }` — la carga: los huecos de todos los objetos\n• `{ max: items.armour, where: { place.tags: worn } }` — la mejor armadura puesta\n• `{ count: items, where: { item.tags: light } }` — cuántas luces\nUn **Máx.** lo limita sin impedir que se lleve nada: para un límite, mira **Frente a** y **Más de lo que cabe**.\nSin dados (cambiaría cada vez que se lee). Vacío: un valor que se cambia a mano y con efectos.",
    plus: 'Suman los objetos',
    plusHelp:
      'Lo que suman los objetos al valor mientras cuentan, encima de lo que guarda: los efectos y la tarjeta siguen cambiando el propio valor, y todo lo que lo lee (tablas, condiciones, la tarjeta) lee las dos cosas. Se escribe como **Sale de** con objetos, como un mapa: `sum`, `max` o `min` de un campo de los objetos, o `count: items`, entre los que deje pasar su `where` (lee `item.*`, `place.*` y al personaje como `self.*`, lo que guarda):\n• `{ sum: items.stealth, where: { place.tags: worn } }` — lo que se lleva puesto suma su sigilo: una capa con `stealth: 1` hace que un Sigilo de 2 se lea 3\n• `{ sum: items.guard }` — cada escudo que se lleve suma su guardia\n• `{ max: items.ward, where: { place.tags: worn, item.attuned: 1 } }` — la mejor protección entre los amuletos puestos y sintonizados\nDentro del **Mín.** y el **Máx.** del propio valor. Si se quita (se mueve adonde su `where` no lo deja pasar), no suma nada. No va con **Sale de**. Vacío: no le suma nada.',
    gain: 'Cada ganancia',
    gainHelp:
      "Cuánto suma de verdad un efecto que suma al valor: una expresión entre llaves que lee `change` (cuánto suma el efecto) y al personaje como `self.*`, nunca menos de 0, así que una ganancia nunca se vuelve pérdida. Solo los efectos que suman (`+2`, `'{{1d4}}'`); uno que fija (`'=3'`) y lo que se edita en la ficha quedan como están escritos:\n• `'{{max(1, change - self.values.hardy)}}'` — uno menos por cada punto de Hardy, al menos uno\n• `'{{change * 2}}'` — cada ganancia, el doble\n• `'{{max(0, change - 10 * self.values.forgetful)}}'` — 10 menos por cada punto de un valor que cuenta lo olvidadizo que es\nNo con **Sale de**. Vacío: una ganancia es la que escribe el efecto.",
    loss: 'Cada pérdida',
    lossHelp:
      "Cuánto quita de verdad un efecto que quita al valor: una expresión entre llaves que lee `change` (cuánto quita el efecto, en positivo) y al personaje como `self.*`, nunca menos de 0, así que una pérdida nunca se vuelve ganancia. Solo los efectos que quitan (`-2`, `'-{{1d6}}'`); uno que fija (`'=0'`) y lo que se edita en la ficha quedan como están escritos:\n• `'{{change + self.values.dread}}'` — cada pérdida, tanto más como su pavor\n• `'{{max(1, change - self.values.ward)}}'` — uno menos por cada punto de una protección, al menos uno\n• `'{{ceil(change / 2)}}'` — la mitad de cada pérdida, redondeando hacia arriba\nNo con **Sale de**. Vacío: una pérdida es la que escribe el efecto.",
    steps: 'Escalones',
    stepsHelp:
      "Los únicos números que puede ser el valor, en lugar de un **Mínimo** y un **Máximo**: un dado que baja y sube por una cadena de tamaños (un dado de uso, un dado escalonado). El `-1` de un efecto lo baja un escalón, `+1` lo sube uno, nunca más allá del primero ni del último; `'=N'` lo pone en el escalón más cercano a N. Se lee en los dados tal cual: `1d{{map.values.exit}}`.\n• `4, 6, 8` — un d8 que baja a d6 y luego a d4\n• `6, 8, 10, 12` — un dado que crece según sube el valor\n• en un campo de los objetos, `4, 6, 8, 10, 12` — el dado de desgaste de cada pieza de armadura, que baja con `acting.items[params.piece].wear: -1`\nCon **Se muestra como** `die`, se muestra como `d8` y se elige entre sus escalones.",
    display: 'Se muestra como',
    displayHelp:
      'Cómo se dibuja el valor allí donde se muestra un personaje (vacío: una casilla con el número). Todos menos **number**, **levels**, **die** y **check** necesitan un máximo:\n• `number` — una casilla con el número\n• `of` — el número y su máximo (o su **Frente a**): **3 / 5**\n• `bar` — una barra llena hasta su máximo (o su **Frente a**)\n• `boxes` — casillas que marcar, tantas como su máximo (estrés, experiencia, un juramento)\n• `ticks` — casillas que se llenan marca a marca, su máximo en marcas (una pista de progreso: máximo 40, diez casillas de cuatro)\n• `pips` — puntos redondos, tantos como su máximo (una puntuación de 1 a 5)\n• `dial` — un reloj redondo con tantos segmentos como su máximo\n• `levels` — el nombre de uno de sus **Niveles**: el primero es su mínimo (o 0), el siguiente uno más…\n• `die` — un dado de su tamaño, `d8`; con **Escalones**, elegido entre ellos\n• `check` — una casilla para un sí o no (una vez por ronda, usado): marcada, su máximo (o 1); vacía, su mínimo (o 0)',
    ticks: 'Marcas por casilla',
    ticksHelp:
      'Con **Se muestra como** `ticks`, cuántas marcas llenan una de sus casillas, de 1 a 4 (vacío: 4). El valor cuenta marcas, y su máximo dice cuántas en total:\n• máximo `40`, vacío — diez casillas de cuatro marcas, una pista de progreso\n• máximo `12`, `2` — seis casillas de dos marcas',
    levels: 'Niveles',
    levelsHelp:
      'Con **Se muestra como** `levels`, los nombres que elige el valor, cada uno una pastilla (Intro o una coma lo añade), desde su mínimo (o 0) hacia arriba; más allá se muestra el número. Sus nombres se traducen en el archivo de traducción, por id:\n• `unhurt, bruised, wounded, dying` — 0 es **unhurt**, 3 es **dying**\n• `d4, d6, d8, d10, d12` — un tamaño de dado que crece con el valor\n• con mín. `-3`: `hated, wary, neutral, …` — −3 es **hated**',
    tones: 'Tonos',
    tonesHelp:
      "El color que toma desde un valor hacia arriba, `valor: tono`, entre los del tema: `good`, `warning`, `danger` y `accent`:\n• `0: danger, 2: warning, 4: good` — rojo en 0 y 1, ámbar en 2 y 3, verde desde 4\n• `5: danger` — rojo solo desde 5\n• `0: danger, 50%: warning, 75%: good` — partes de su máximo, que lo siguen cuando cambia: con máx. 3, rojo en 0 y 1, ámbar en 2, verde en 3 (con un **Frente a**, partes de él)\n• `0: good, '{{self.values.capacity}}': danger` — rojo desde la capacidad: un umbral puede ser otros valores de la hoja entre llaves\nVacío: el color de acento del tema.",
    of: 'Frente a',
    ofHelp:
      "Con **Se muestra como** `of` o `bar`, frente a qué se dibuja el valor cuando no es su máximo: nunca es un límite y puede pasarse (una carga frente a una capacidad); las partes de **Tonos** son partes de él. Un número, o los otros valores de la hoja entre llaves:\n• `'{{self.values.capacity}}'` — **28 / 8**, una barra llena\n• `10`\nVacío: su máximo.",
    relationDisplayHelp:
      'Cómo se dibuja el número de una relación, como el **Se muestra como** de un valor (necesita un máximo, salvo **number**):\n• `pips` — un vínculo de 0 a 3 como puntos\n• `bar`',
    preview: 'Vista previa',
    previewHelp:
      'Un personaje hecho con esta hoja tal como está ahora, dibujado como en todos los sitios donde se muestran personajes. Pruébalo: lo que cambies aquí no se guarda en ningún sitio.',
    previewName: 'Ejemplo',
    group: 'Grupo',
    groupHelp:
      'La tarjeta en la que se muestra, bajo el nombre del grupo.\n• `attributes`\n• `meters`',
    groups: 'Grupos',
    groupsHelp:
      'Los encabezados bajo los que se muestran los valores, en este orden, con un nombre en cada idioma. Un valor dice su grupo en su columna **Grupo**.\n• `skills` — **Habilidades**\n• `body` — **Cuerpo**',
    groupName: 'Nombre',
    folded: 'Plegado',
    foldedHelp:
      'En la ficha de un personaje, el grupo enseña solo los valores que el juego ha cambiado (los que no están como los tiene un personaje nuevo, y nunca los que salen de otros), y un botón para verlos todos. Para lo que casi nunca se mira: números que las reglas llevan contados mientras juegas (las reacciones de esta ronda, lo que tiene en la mano), lo que añade cada cosa puesta…',
    conditions: 'Estados',
    conditionsHelp:
      'Estados que un personaje tiene o no (herido, hambriento, un trauma). Cada uno puede bloquear cosas a todo el grupo mientras alguien lo tenga. Los efectos los ponen y los quitan, o uno se cumple por sí solo mientras se cumpla su **Se cumple mientras**; las condiciones los leen:\n• `acting.conditions.wounded: true` — el personaje que actúa queda herido\n• `characters.mara.conditions: wounded` — si Mara lo está\n• `unless: { conditions: wounded }` en una característica del grupo — cuenta solo a los que no están heridos',
    conditionName: 'Nombre',
    blocks: 'Bloquea',
    blocksHelp:
      'Lo que el grupo no puede hacer mientras algún miembro lo tenga, cada cosa una pastilla (Intro o una coma la añade):\n• `travel.move` — no se sigue avanzando\n• `actions.forced-march` — una acción del sistema\n• `modes.horse` — una forma de viajar\nEl viaje dice quién lo tiene.',
    holdsWhen: 'Se cumple mientras',
    holdsWhenHelp:
      "Un estado que se cumple por sí solo mientras esto sea cierto; no se pone ni se quita a mano ni con efectos: es un estado, no algo que pasa. Lee al personaje como `self` y, en un viaje, también el mundo:\n• `self.values.dread: { gte: 6 }` — mientras el pavor esté lleno\n• `self.values.load: { gt: '{{self.values.capacity}}' }` — mientras lleve más de lo que puede\n• `trip.mode: boat` — mientras el grupo viaje en barco\n• `time.season: winter` y `self.values.health: { lt: 2 }` — herido en invierno\nUno que lee el mundo lo sigue en el viaje; en el roster se queda como estaba la última vez. Lo que deba pasar una vez (una línea, un efecto) es una acción, no un estado. Vacío: lo ponen y lo quitan los efectos.",
    byEffects: 'lo ponen los efectos',
    lasts: 'Dura',
    toldGains: 'Se cuenta al ganarlo',
    toldLoses: 'Se cuenta al perderlo',
    toldHelp:
      'Cómo lo cuentan un combate y el diario cuando alguien lo gana o lo pierde, con las palabras de tu sistema; `{{name}}` es el nombre de ese. Vacío: lo genérico, _Nombre: Estado_.\n• `{{name}} cae` — un enemigo abatido\n• `{{name}} se recompone` — ya no aturdido',
    adds: 'Suma',
    addsHelp:
      'Lo que suma a los valores del personaje mientras dura: las tablas, las condiciones y la tarjeta leen el valor con ello; el valor en sí (el que cambian los efectos) se queda como estaba, y se lee como antes cuando la condición se va. Dentro de los límites del valor.\n• `dodge` — `-10`: esquiva peor mientras dura\n• `armor` — `1`: un punto más de armadura\n• `dodge` — `{{0 - 10 * map.values.howls}}`: tanto como diga el mapa, leído de nuevo cuando cambia (sin dados)\nCon **Dura** en **places**, el efecto de una poción durante unas salas; con **Se cumple mientras**, un penalizador mientras está herido.',
    until: 'Hasta',
    untilHelp:
      'Los momentos que lo acaban al llegar, quede lo que quede de él: no hace falta que nada más lo quite.\n• `encounter.end` — hasta que acabe el combate\n• `actions.camp.done` — hasta que el grupo haya acampado (cualquier acción del sistema, una vez hecha)\n• `time.day-end` — hasta que acabe el día\nVarios: el primero que llegue. Vacío: hasta que algo lo quite, o se agote lo que dura.',
    immuneWhen: 'Inmune mientras',
    never: 'Nunca',
    immuneWhenHelp:
      'Lo que libra de él a un personaje: mientras se cumpla no se le da, el que ya tenía se va y el que se cumple por sí solo no se cumple. El personaje se lee como `self.*`.\n• `self.tags: stone` — los que son de piedra\n• `self.items.charm.count: { gte: 1 }` — quien lleva el amuleto',
    givers: 'Guarda quién lo dio',
    giversHelp:
      "Recuerda quién actuaba cuando un efecto lo dio, para una marca que solo ayuda a quien la puso: se lee como `by.<id>`, una lista.\n• `'characters[params.foe].by.marked': '{{acting.id}}'` — quien actúa marcó a ese enemigo",
    lastsHelp:
      "Un estado que se da **por un tiempo**: el número de un efecto lo da durante tantos, que se descuentan al empezar cada uno (una ronda, su propio turno) o al entrar en él (un lugar), o según pasa el tiempo del viaje (minutos), y se va cuando no queda ninguno; los de rondas y turnos, también cuando acaba el combate:\n• **rounds** (rondas) — `acting.conditions.dazed: 2`: dos rondas\n• **turns** (turnos) — `characters[target].conditions.braced: 1`: hasta su próximo turno\n• **places** (lugares) — `party.conditions.hidden: 3`: hasta entrar en el tercer lugar desde aquí, haya combate o no\n• **minutes** (minutos) — `acting.conditions.steadied: 60`: durante una hora del viaje (marchando, descansando, esperando), haya combate o no; `'{{60 * acting.values.level}}'`, una hora por nivel\n• `'{{1d4}}'` — una tirada de ellos; dado otra vez, se suman; `'=0'` lo acaba\n`true` sigue dándolo sin fin. Las condiciones leen lo que queda como `acting.left.dazed`. Vacío: dura hasta que se quite. No para uno que se cumple por sí solo.",
    relations: 'Tipos de relación',
    relationsHelp:
      'Relaciones que un personaje puede tener con cualquier cosa que tenga referencia (otro personaje, un lugar, una facción, una nota), como los vínculos de Ironsworn. Un tipo con límites lleva un número:\n• `bond` — mín. `0`, máx. `10`\n• `home` — sin número',
    items: 'Objetos',
    itemsHelp:
      'Qué tienen los objetos en este sistema y dónde van; los objetos en sí están en los catálogos de la pestaña **Objetos**, o se escriben a mano en un personaje. Nada de esto es obligatorio: una hoja sin ello también deja a los personajes llevar objetos por nombre y cantidad.',
    itemFields: 'Campos de todo objeto',
    itemFieldsHelp:
      "Los números que tiene todo objeto en este sistema, con sus límites y cómo se muestran, igual que los valores. Las tablas los leen como `characters.<id>.items.<objeto>.<campo>`, y un valor **Sale de** `{ sum: items.<campo> }` los suma:\n• `slots` — por defecto `1`, mín `0`\n• `weight` — mín `0`\n• `uses` — mín `0`, máx `3`, mostrado como **pips**, **Se gasta**\nUn límite puede leer los otros campos del objeto, y así cada objeto tiene el suyo: `filled` — mín `0`, máx `'{{item.segments}}'` (un reloj de cuatro, otro de diez)",
    spent: 'Se gasta',
    spentHelp:
      'Al llegar a su mínimo se acaba uno de ese objeto: su cantidad baja y el siguiente empieza de nuevo en su número (una antorcha de 3 usos, tres antorchas). El último desaparece. Sin marcar: el objeto se queda, vacío (un farol sin aceite).',
    places: 'Lugares',
    placesHelp:
      "Dónde pueden ir los objetos (manos, cinturón, mochila, las alforjas de un caballo…), cada uno con etiquetas por las que caben los objetos (el **Cabe en** de un objeto) y cuánto sitio (un número, o valores de la hoja: `'{{self.values.might}}'`). Cualquier cuerpo: una bestia de tres cabezas declara tres lugares con la etiqueta `head`. Vacío: los objetos son una sola lista.\n• `hands` — etiquetas `hand`, sitio `2`\n• `pack` — etiquetas `pack`, sitio `'{{self.values.capacity}}'`",
    placeName: 'Nombre',
    placeTags: 'Etiquetas',
    placeTakes: 'Acepta',
    placeTakesHelp:
      'Lo que acepta el lugar, una condición sobre el objeto (sus `item.tags`, `item.id`, `item.fields.<id>`), además del **Cabe en** del objeto: un lugar de capacidades solo acepta capacidades, así que el equipo nunca acaba ahí.\n• `item.tags: ability` — solo capacidades\n• `item.fields.slots: 0` — solo lo que no pesa\nVacío: cualquier cosa que quepa.',
    placeCarried: 'Se carga',
    placeCarriedHelp:
      'Si lo que hay en él se lleva encima. Sin marcar, no cuenta en el **Sitio en total**: las capacidades que conoce un personaje, un alijo que se deja en casa. Su propio **Sitio** sigue contando.',
    placeDisplay: 'Se muestra como',
    placeDisplayHelp:
      'Cómo lo enseña la ficha del personaje:\n• **lista** (por defecto): nombres, cantidades y adónde va cada uno\n• **cartas**: cada uno una carta con su descripción y sus campos, para capacidades, mañas, talentos',
    placeDisplayList: 'lista (por defecto)',
    room: 'Sitio',
    placeSize: 'Se mide por',
    placeSizeHelp:
      'El campo de los objetos que dice cuánto sitio ocupa cada uno en este lugar, cuando no es el **Lo que ocupa un lugar** de la hoja: algo ocupa una mano pero pesa dos en las bolsas.\n• `weight` — las bolsas se llenan por peso, mientras las manos se llenan por `slots`\nVacío: el **Lo que ocupa un lugar** de la hoja.',
    placeSizeSheet: 'el de la hoja',
    bundle: 'Agrupados por',
    bundleHelp:
      'El campo de los objetos que dice cuántos de un mismo objeto comparten una unidad de sitio (cosas ligeras en fardos, monedas de cien en cien): un montón ocupa su cantidad entre él, redondeando hacia arriba, por su tamaño, así que uno más en un fardo que no está lleno no ocupa sitio.\n• `bundle` — raciones con `bundle: 10`: de 1 a 10 ocupan un hueco, 11 ocupan dos\n• monedas con `bundle: 100`: 250 monedas ocupan tres\nVacío: cada objeto ocupa su propio sitio.',
    bundleNone: 'ninguno',
    size: 'Lo que ocupa un lugar',
    sizeHelp:
      'El campo que dice cuánto sitio ocupa un objeto (por cuántos haya). Vacío: cada objeto ocupa uno.\n• `slots`',
    sizeCount: 'uno cada uno',
    share: 'Reparto',
    shareHelp:
      'Cómo se reparte entre los personajes de esta hoja lo que el grupo gasta o gana de un objeto (`party.items.ration: -3`, `party.items.ration: 2`): primero los objetos del propio grupo, luego los suyos.\n• **even** (por defecto): se quita a quien más tiene y se da a quien menos, de uno en uno\n• **order**: el primer personaje da (o recibe) todo lo que pueda, luego el siguiente\nSin personajes, los guarda la propia hoja del grupo.',
    shareEven: 'even (por defecto)',
    build: 'Números y puntos que dar',
    buildHelp:
      'Cómo se hacen los valores de un personaje nuevo: números que coloca entre algunos valores, uno a cada uno (una serie fija), puntos que reparte entre ellos (una compra por puntos), o ambas cosas, y entonces los puntos suben los números colocados. Cada punto sube un valor un paso por encima de donde empieza, y bajar uno por debajo de su inicio devuelve un punto. **Nuevo personaje**, en Personajes, los pide y no lo crea hasta que todos los números están colocados y todos los puntos gastados; lo que la hoja tira a partir de ellos (una salud a partir de un atributo) se tira después.\n• **Números** `2, 1, 1, 0` — cada uno una vez, a un valor; si hay menos números que valores, los demás se quedan como empiezan\n• **Puntos** `4` — cuántos se reparten\n• **Entre** `might`, `wits`, `grace` — los valores a los que van, cada uno empezando en un número\n• **Como mucho** `2` — ninguno más alto al crearlo (vacío: el máximo de cada valor)\n• **Como poco** `-1` — ninguno más bajo al crearlo (vacío: el mínimo de cada valor)\n• **Bajo su inicio** `1` — cuántos pueden quedar por debajo de donde empiezan (vacío: cualquiera; `0`: ninguno)\nCon **Números** y **Puntos** vacíos, no hay nada que dar.',
    buildName: 'Nombre del paso',
    buildOne: 'Valores {n}',
    buildAdd: '+ Otro, en un paso propio',
    buildRemove: 'Quitar',
    buildAdds: 'Se suman a lo que cada uno tiene al empezar',
    buildAddsHelp:
      'Cada número se suma a lo que el valor tiene en **Empieza en**, en vez de ocupar su lugar.\n`60` en una habilidad que empieza en `10` — 70 (sin esto, 60)',
    buildOnly: 'Números que solo pueden recibir algunos',
    buildOnlyHelp:
      'Para cada número, los valores que pueden recibirlo; si no hay ninguno, cualquiera.\n`60` — `swords`, `axes`: el 60 va a un arma',
    buildOnlyOf: 'Valores que pueden recibir {n}',
    buildArray: 'Números',
    buildPoints: 'Puntos',
    buildValues: 'Entre',
    buildMax: 'Como mucho',
    buildMin: 'Como poco',
    buildLower: 'Bajo su inicio',
    buildWith: 'Puntos de',
    buildWithHelp:
      'En vez de un número de **Puntos**, los de un valor del personaje: tantos como tenga cuando llega el paso; los gastados se le quitan y el resto se guarda para más adelante (la experiencia que se gasta al mejorar). No hace falta gastarlos.\n• `self.values.xp` — gasta experiencia en los valores de la lista\n• `self.values.skill-points` con **Lo que cuesta cada paso** `4, 8, 12` — cada rango más caro cuanto más alto\nVacío: los **Puntos** dados.',
    buildHigher: 'Sobre su inicio',
    buildHigherHelp:
      'Cuántos de los valores pueden quedar por encima de donde empiezan; vacío, cualquiera.\n• `1` — uno de ellos, no los dos (un rango de uno o del otro)\n• `0` — ninguno sube, solo se mueven puntos',
    buildRise: 'Sube como mucho',
    buildRiseHelp:
      'Cuántos pasos puede subir cada valor esta vez; vacío, hasta su máximo.\n• `1` — un rango en cada uno como mucho\n• `2` — dos pasos como mucho',
    buildDescription: 'Qué representan',
    buildCost: 'Lo que cuesta cada paso',
    buildCostHelp:
      'Para juegos donde un rango más alto cuesta más puntos: el precio de llegar a cada paso, desde 1, una fila para todos los valores o una para algunos (un valor, o un grupo de valores); el resto cuesta un punto por paso. Ninguno pasa del último paso con precio al crearlo, y uno devuelto devuelve lo que costó.\n• (todos) · `1, 2, 3, 5` — llegar a 1 cuesta 1, llegar a 4 cuesta 5\n• `combat` · `2, 4, 6` — los valores del grupo _combat_, más caros, 3 como mucho\nVacío: un punto por paso.',
    buildCostFor: 'Para',
    buildCostAll: 'todos',
    buildCostAdd: '+ Precios',
    order: 'Orden de los pasos',
    orderHelp:
      'El orden en que **Nuevo personaje** de Personajes pregunta los pasos, cuando no es el de siempre (nombre, números y puntos, tiradas, tablas, elecciones, lo escrito): primero los de la lista, en este orden (arrastra para reordenar), y el resto después, como siempre. Los puntos pedidos después de una tabla o una elección parten de los valores que esos pasos dejaron: una cultura que da a las habilidades sus rangos, y luego puntos de experiencia encima.\n• `name`, `tables.culture`, `build.experience` — primero la cultura, luego los puntos\nVacío: el orden de siempre.',
    main: 'Valor principal',
    mainHelp:
      'El valor que dice de un vistazo cómo está un personaje de esta hoja, dibujado junto a su nombre donde no cabe la hoja entera (las tarjetas de un combate), como dice el valor que se muestra.\n• **El primero con máximo** — el primer valor dibujado contra un máximo (una barra, casillas, marcas, `of`, un dial), o ninguno\n• `main: health` — la salud, aunque se muestre como un simple número',
    mainFirst: 'El primero con máximo',
    glance: 'También de un vistazo',
    glanceHelp:
      'Más valores dichos bajo el principal donde no cabe la hoja entera (las cartas de un combate), como se muestra cada uno: un nivel por su nombre, un número tal cual. Vacío: solo el principal.\n• `glance: [rank]` — el rango de un enemigo bajo su marcador\n• `glance: [armour, speed]` — dos números',
    over: 'Más de lo que cabe',
    overHelp:
      "Si un lugar con **Sitio** admite más de lo que le cabe:\n• **allow** (por defecto): su sitio solo se muestra, y se pone en rojo cuando se pasa; una condición dice qué supone pasarse (`self.values.load: { gt: '{{self.values.capacity}}' }`)\n• **refuse**: no entra nada que no tenga sitio. Las tarjetas de los personajes no ofrecen lugares llenos, se rechaza moverlo ahí y lo que dé un efecto va adonde haya sitio; si no hay, **Si no cabe** dice qué pasa con ello\nEn la hoja vale para todos los lugares y para el **Sitio en total**; cada lugar puede decir otra cosa en su propia columna (una mochila que admite más, unas manos que no). Si el sitio encoge después, lo que ya hay se queda.",
    overAllow: 'allow (por defecto)',
    roomAll: 'Sitio en total',
    roomAllHelp:
      "Cuánto lleva un personaje en total, además del sitio de cada lugar, medido con **Lo que ocupa un lugar** sobre todo lo que tiene (también lo que va dentro de contenedores y en ningún lugar). Un número, o los valores de la hoja entre llaves. Con **Más de lo que cabe** `refuse`, no entra nada más pasado ese sitio (cada lugar puede seguir admitiendo más del suyo). Las tablas lo leen como `self.carried.room`, y lo que lleva como `self.carried.used`.\n• `'{{self.values.capacity}}'` — no más que la capacidad\n• `'{{self.values.capacity * 2}}'` — más lento pasada la capacidad (una condición), parado al doble\n• `10`\nVacío: sin sitio en total; solo cuentan los lugares.",
    roomAllNone: 'ninguno',
    fullLeave: 'leave (por defecto)',
    full: 'Si no cabe',
    fullHelp:
      'Qué pasa con un objeto que da un efecto (lo que encuentra una tabla, la parte de lo que gana el grupo) cuando no le queda sitio, si un lugar o el **Sitio en total** no admite más. Entran tantos como quepan; el resto:\n• **leave** (por defecto): se queda atrás, y lo dice el diario\n• **ask**: espera en la tarjeta del personaje, en ningún lugar, y el viaje espera a que el jugador haga sitio (soltando algo, o moviéndolo a un lugar)\nLa tarjeta de un personaje nunca añade a mano lo que no tiene sitio.',
    overSheet: 'el de la hoja',
    start: 'Empieza con',
    startHelp:
      'Lo que lleva un personaje nuevo de esta hoja, de los catálogos del sistema (la pestaña **Objetos**), una fila cada cosa: el objeto y cuántos. En la hoja del propio grupo, con lo que empieza cada viaje nuevo (las reservas de un grupo sin personajes).\n• `ration` · `2` — dos raciones cada uno\n• `torch` · `1`',
    startItem: 'Objeto',
    choose: 'Elegido al crearlo',
    chooseHelp:
      'Lo que un personaje nuevo elige entre las entradas de un catálogo al crearlo, cada elección una fila: **Nuevo personaje** en Personajes lista las entradas y no crea el personaje hasta que se elija cada una; lo elegido queda entre sus objetos, donde quepa.\n• **De**: el catálogo que se lista.\n• **Cuáles**: una condición sobre cada entrada, leída como `item.*`: `item.tags: weapon` — sus armas; `item.id: [rope, torch]` — esas dos; `item.price: { lte: 2 }` — las de un campo de 2 o menos.\n• **Cuántas**: entradas distintas que elegir (1 si está vacío).\n• **Por defecto**: lo que recibe uno creado donde nadie elige (en un viaje, una ficha), y lo elegido de entrada en Nuevo personaje; vacío: nada.',
    chooseName: 'Nombre',
    chooseFrom: 'De',
    chooseFromHelp:
      'El catálogo cuyas entradas se ofrecen (`items.<id>`), uno de los del sistema; o lo que el personaje tiene en uno de sus lugares (`self.places.<lugar>`), para mejorar una de esas cosas.',
    chooseWhere: 'Cuáles',
    chooseWhereHelp:
      'Una condición sobre cada entrada, leída como `item.*` (su id, etiquetas y números): `item.tags: weapon` — las que tienen la etiqueta weapon; `item.id: [rope, torch]` — esas dos. Vacía: todo el catálogo.',
    chooseEffects: 'Qué hace elegirla',
    chooseEffectsHelp:
      'En vez de darla: cambios en el personaje, con `entry` como nombre de la elegida. Con **De** en un lugar (`self.places.<lugar>`) se ofrece lo que tiene allí, para mejorar una de esas cosas:\n• `self.items[entry].power: 1` — uno más de poder a la elegida',
    chooseCount: 'Cuántas',
    chooseCountHelp: 'Cuántas entradas distintas se eligen: `2` — dos de ellas. Vacío: una.',
    chooseDefault: 'Por defecto',
    chooseDefaultHelp:
      'Entradas que recibe uno creado donde nadie elige (en un viaje, una ficha), y elegidas de entrada al crearlo en Personajes; no más de **Cuántas**. Vacío: nada.',
    advances: 'Cómo mejora',
    advancesHelp:
      'Las formas en que mejora un personaje de esta hoja: un nivel, un rango. Cada una se ofrece en su tarjeta mientras se cumple **Listo cuando**, gasta y da lo que dice **Cambios**, y pasa por sus propios pasos (puntos, tablas, elecciones, lo que escribe), los mismos que un personaje nuevo, empezando por el personaje tal como está. Vacío: no se ofrece nada.',
    advanceWhen: 'Listo cuando',
    advanceWhenHelp:
      'Una condición sobre el personaje, como `self.*`:\n• `self.values.xp: { gte: 10 }` — con 10 de experiencia\n• `self.values.xp: { gte: "{{self.values.level * 5}}" }` — con cinco veces su nivel',
    advanceUnless: 'No mientras',
    advanceEffects: 'Cambios',
    advanceEffectsHelp:
      'Lo que gasta y da antes de sus pasos, que ya lo leen:\n• `self.values.xp: -10` — gasta diez de experiencia\n• `self.values.level: 1` — un nivel más',
    stepTables: 'Tablas',
    stepChoices: 'Elecciones',
    stepTexts: 'Lo que escribe',
    advanceSteps: 'Pasos de {name}',
    texts: 'Lo que escribe al crearlo',
    textsHelp:
      'Lo que un personaje nuevo escribe con sus palabras al crearlo (un juramento, un vínculo, su aspecto), cada cosa en un paso propio tras las elecciones, y después en su tarjeta, donde se puede cambiar.\n`vow` — **Tu juramento**, sugerido por una tabla de metas\n`bonds` — **Tus vínculos**, 3 líneas\nLas condiciones lo leen como `self.texts.vow`.',
    textSuggest: 'Lo sugiere',
    textSuggestHelp:
      'Una tabla, un oráculo o un generador del sistema: **Sugerir**, en el paso, lo tira y escribe lo que salga, para dejarlo o cambiarlo. Lee al personaje tal como va (`self.*`). Vacío: no se sugiere nada.',
    textLines: 'Líneas',
    tables: 'Tablas que se tiran al crearlo',
    tablesHelp:
      "Tablas que se tiran al crear un personaje, cada una un paso de **Nuevo personaje** en Personajes (tras sus valores y tiradas, antes de sus elecciones): de dónde viene, qué le pasó. Lo que dice el resultado se escribe en el personaje con sus efectos, leídos como `self.*`:\n• `effects: { self.items.shield: 1 }` — un escudo en su equipo\n• `effects: { self.values.might: 1 }` — un punto más de un valor\n• `effects: { self.values.dread: '{{1d3}}' }` — dados, tirados al crearlo\n• `effects: { self.conditions.scarred: true }` — un estado\n**Tirar este paso** la tira de nuevo; los pasos siguientes leen lo que dio.",
    tableChosenOnly: 'Solo se elige',
    tableChosenOnlyHelp:
      'No se tira nada: el jugador se queda con una de las filas que se cumplen (su `when`), y los pasos siguientes leen cuál (`chosen.<id>: <fila>`). Para una clase, un origen o lo que da un nivel.',
    tableRolledOnly: 'Solo se tira',
    tableRolledOnlyHelp:
      'El jugador puede quedarse con una de las filas de la tabla en vez de tirarla: su paso las lista. Marcado, solo se tira.',
    tableRolled: 'Tabla',
    tableRolledHelp:
      'La tabla (o el oráculo, o el generador) que se tira: una de este pack o de un pack del que depende. Los efectos de sus resultados sobre `self.*` se escriben en el personaje que se crea.',
    buyWith: 'Se compra con',
    buyWithHelp:
      'Se compra, no se da: el valor del personaje con que se paga cada entrada, tal como lo dejaron los pasos anteriores (uno tirado al crearlo, una bolsa). Cada entrada cuesta su **Precio**, puede comprarse varias veces, y lo gastado se resta del valor; **Cuántas** pasa a ser lo más que se compra en total (vacío: tantas como pague). Vacío: se da, no se compra.\n`self.values.silver` — se paga con su propia plata',
    buyPrice: 'Precio',
    buyPriceHelp:
      'El campo de las entradas que dice lo que cuesta cada una (uno de los campos de objeto de la hoja): `item.price`. Una entrada sin él no cuesta nada.',
    stepWhen: 'Se pregunta si',
    stepWhenHelp:
      'Solo se pregunta si esto se cumple, leído en el personaje tal como lo dejaron los pasos anteriores (`self.*`) y lo que eligieron (`chosen.<elección>`); si no, el paso se deja fuera, y lo que había decidido con él. Vacío: siempre.\n`self.values.survival: { gte: 2 }` — quien tenga Supervivencia 2 o más\n`self.items.shield.count: { gte: 1 }` — quien ya tenga un escudo\n`chosen.calling: mystic` — quien eligió el místico\nUn paso solo lee los anteriores: las tablas van antes que las elecciones, cada una en el orden de la hoja (o como diga **Orden de los pasos**).\nUn reparto que solo se pregunta si esto se cumple (una matriz para quien la eligió) parte de los valores como los dejaron los pasos anteriores, y los deja así cuando no se pregunta.',
    stepUnless: 'No se pregunta si',
    stepUnlessHelp:
      'Se deja fuera mientras esto se cumpla, leído como **Se pregunta si**: `self.items.shield.count: { gte: 1 }` — no a quien ya tenga un escudo. Vacío: nunca se deja fuera.',
    relationName: 'Nombre',
    relationMin: 'Número desde',
    relationMax: 'hasta',
    relationValueHelp:
      'Los límites del número que lleva una relación de este tipo; los dos vacíos: ninguno.',
  },
  calendar: {
    name: 'Nombre',
    nameHelp: 'El nombre del calendario, que se muestra junto a sus fechas.\n• **El cómputo real**',
    startYear: 'Año del día 1',
    startYearHelp: 'El año en el que cae el primer día de juego (por defecto 1).\n• `1021`',
    startMonth: 'El día 1 cae en',
    startHelp:
      'El mes y el día del primer día de juego (por defecto el primer día del primer mes). Un viaje que empieza en una estación empieza el primer día de esa estación.',
    firstMonth: 'el primer mes',
    startDay: 'el día',
    hoursPerDay: 'Horas del día',
    hoursPerDayHelp: 'Lo que dura un día (por defecto 24).\n• `30` — un mundo de días más largos',
    divisions: 'Divisiones del día',
    divisionsHelp:
      'Las maneras en que tu mundo divide el día, tantas como quieras: comidas, guardias, campanadas, rezos… Cada una tiene sus partes, y cada parte dura hasta que empieza la siguiente (la última hasta la primera, pasada la medianoche). Las condiciones y las tablas leen lo que es ahora como `time.<id>`, y las etiquetas de las partes en que está como `time.tags`; el panel Mundo espera hasta cualquier parte.\n• `meal` con **elevenses** desde las `11:00` — `time.meal: elevenses` se cumple desde las 11:00 hasta la siguiente comida\n• `watch` dividida en partes de `4` horas (**Dividir en partes iguales…**) — `time.watch: 2` de 04:00 a 08:00\n• una parte con **Hasta** `07:00` — ninguna de su división desde las 07:00 hasta la siguiente parte\n• **Etiquetas** `dark` en la noche — `time.tags: dark`',
    divisionIdHelp:
      'Cómo la leen las condiciones y las tablas: `time.<id>` (`time.meal: elevenses`). No puede ser un nombre que el momento ya tiene (`day`, `hour`, `season`, `tags`…).',
    divisionReserved: '«{id}» ya es un nombre del momento (time.{id}); elige otro.',
    split: 'Dividir en partes iguales…',
    splitTitle: 'Dividir el día en partes iguales',
    splitMessage:
      '¿Partes de cuántas horas cada una, numeradas desde la medianoche? Sustituyen a las partes que tenga esta división; después renómbralas o ajústalas a tu gusto.',
    splitHours: '{hours} h',
    splitHelp:
      'Escribe el día como partes numeradas de la misma duración desde la medianoche, una fila cada una, para verlas, renombrarlas o ajustarlas: los turnos de una guardia, campanadas, rezos a horas fijas. Las partes que se llaman 1, 2, 3… se leen como números.\n• `4` horas — **1** desde las `00:00`, **2** desde las `04:00` … **6** desde las `20:00`: `time.watch: 2` de 04:00 a 08:00\nPara tramos propios (la mañana, la noche, las comidas), escribe las filas, cada una desde su hora.',
    everyNote:
      'Partes numeradas cada {hours} horas desde la medianoche (escritas con every en el YAML), como enseña la franja: se leen como números, como time.watch: 2.',
    writeRows: 'Escribirlas como filas',
    partFrom: 'Desde',
    partFromHelp:
      'Cuándo empieza; dura hasta que empieza la siguiente parte, en el orden del día, se escriban en el orden que se escriban.\n• `11:00`',
    partUntil: 'Hasta',
    partUntilHelp:
      'Cuándo acaba, si es antes de que empiece la siguiente parte: hasta entonces, ninguna parte de esta división.\n• guardias solo de noche: la última **Hasta** `06:00`\nVacío: hasta la siguiente parte.',
    partTags: 'Etiquetas',
    partTagsHelp:
      'Palabras que un sistema puede leer mientras dura (`time.tags`), cada una una pastilla (Intro o una coma la añade); solo significan lo que tus reglas hagan con ellas.\n• `dark` — `when: { time.tags: dark }`\n• `meal, rest`',
    partLight: 'Luz',
    partLightHelp:
      'Cuánta luz hay mientras dura, de `0` (oscuridad total) a `1` (pleno día): un mapa en juego se dibuja así de más oscuro. Si varias partes lo dicen, cuenta la más oscura.\n• `0.25` — una noche cerrada\n• `0.7` — el atardecer\nVacío: no dice nada de la luz (de día).',
    addDivision: 'Añadir una división',
    months: 'Meses',
    monthsHelp:
      'Los meses de un año, en orden, cada uno con sus días y su estación (la estación que leen las tablas mientras dura):\n• `seedtime` — **Siembra**, 30 días, `spring`\nLas estaciones son cualquier nombre: las cuatro de siempre, o las de tu mundo (`wet`, `dry`).',
    itemName: 'Nombre',
    days: 'Días',
    season: 'Estación',
    seasonHelp: 'La estación durante este mes: `spring`, `summer`, `autumn`, `winter`, o la tuya.',
    yearDays: 'Un año de {days} días.',
    weekdays: 'Días de la semana',
    weekdaysHelp:
      'Los días de la semana, en orden; las tablas leen `time.weekday: fairday`. Vacío: sin semana.',
    moons: 'Lunas',
    moonsHelp:
      'Las lunas y sus fases (nueva, creciente, llena, menguante), que se leen como `moons.<id>: full`.\n• `moon` — 28 días\n• `red` — 45 días, desfase 20',
    cycle: 'Ciclo (días)',
    cycleHelp: 'Días de una luna nueva a la siguiente.',
    offset: 'Desfase',
    offsetHelp: 'El día de su ciclo en el día 1 (por defecto 0: nueva el día 1).',
    holidays: 'Fiestas',
    holidaysHelp:
      'Días fijos del año, que se leen como `time.holidays: lantern-night` (una lista, porque pueden caer varias el mismo día).',
    month: 'Mes',
    day: 'Día',
  },
  land: {
    hexes: 'Hexes',
    squares: 'Cuadrículas',
    fromPalette: 'Añadir de la paleta…',
    name: 'Nombre',
    nameHelp:
      'El nombre del modelo.\n• **La forma de la tierra**\n• **Tierras salvajes del norte**',
    from: 'La casilla desde la que se ve cuenta',
    fromHelp:
      'Al descubrir, cuántas veces cuenta la casilla que pisa el grupo entre las vecinas de la casilla que se decide (vacío: una, como cualquier otra). Al generar tierra no hay tal casilla.\n• `2` — la tierra de la que vienes cuenta doble: un viaje hacia lo desconocido sigue su propia tierra\n• `0` — solo cuentan las demás vecinas',
    rows: 'Junto a cada terreno',
    rowsHelp:
      'Para cada terreno (filas), lo probable que es que una casilla junto a él sea cada terreno (columnas): pesos, no porcentajes; vacío es 0. Una casilla vacía suma las filas de todas sus vecinas conocidas.\n• Fila **Bosque**: `forest 6`, `hills 2`, `plains 2` — los bosques tienden a seguir siendo bosque\n• Fila **Colinas**: `hills 4`, `mountains 2` — las colinas se juntan en cordilleras\nUn terreno sin fila no suma nada; una columna sin fila nunca es un vecino que tire.',
    fromTo: 'Junto a ↓ / se vuelve →',
    start: 'Donde no se conoce nada',
    startHelp:
      'Los pesos de una casilla sin ningún vecina conocida con fila en el modelo: la primera casilla de un mapa en blanco, una casilla en mitad de la nada.\n• `plains 3`, `forest 2` — sobre todo tierra abierta',
    shares: 'A lo largo de muchas casillas',
    sharesHelp:
      'Cuánto de cada terreno tiene una extensión grande que crece desde la nada con estos pesos: una comprobación de que la tierra se siente bien.',
    newTerrain: 'Terreno',
    addTerrain: 'Añadir un terreno',
    preview: 'Un trozo de esta tierra',
    previewHelp:
      'Tierra que crece desde la nada con este modelo, del centro hacia fuera, con los colores de terreno de Mapa. **Hexes** y **Cuadrículas** lo enseñan en cada rejilla, con muros alrededor del suelo en cuadrículas. **Otro** saca otro trozo; **Generar tierra** de Mapa la hace crecer en cambio desde la tierra que pintaste.',
    again: 'Otro',
  },
  weather: {
    name: 'Nombre',
    nameHelp: 'El nombre del modelo.\n• **Cielo de montaña**',
    states: 'Tipos de clima',
    statesHelp:
      'Cada tipo de clima que puede dar el modelo, por su id (lo que las tablas leen como `weather`), con su nombre para el diario y lo que fija para el día:\n• `storm` — **Tormenta**, fija `stormy: true`\n• `snow` — fija `snowed-in: true`, con lo que las reglas de viaje pueden bloquear una forma de viajar',
    stateName: 'Nombre',
    set: 'Fija para el día',
    setHelp:
      'Valores del día que fija este clima, una fila cada uno (valor · cuál es). Duran el día si las reglas los declaran (Reglas → Valores del día):\n• `climbModifier` · `-1`\n• `snowed-in` · `true`',
    setNothing: 'nada',
    season: 'Estación: {season}',
    start: 'Empieza como',
    startHelp:
      'El clima del primer día de un viaje en esta estación, y siempre que el de ayer no tenga fila.',
    startWeights: 'pesos (en YAML)',
    fromTo: 'Ayer ↓ / hoy →',
    matrixHelp:
      'Para cada clima de ayer (filas), cuán probable es cada clima hoy (columnas): pesos, no porcentajes; vacío es 0.\n• Fila **Lluvia**: `rain 3`, `grey 2`, `storm 1` — la lluvia se asienta y a veces se vuelve tormenta\nUna fila vacía vuelve a empezar como empieza la estación.',
    shares: 'En muchos días',
    sharesHelp:
      'Con qué frecuencia sale cada clima en esta estación a lo largo de muchos días, según los pesos de arriba: para comprobar que la estación se siente bien.',
    flowerStart: 'Empieza en',
    flowerStartHelp:
      'El clima en el que empieza el primer día: la casilla con él más cercana al centro. Vacío: la casilla del centro.',
    flowerMiddle: 'el centro',
    edge: 'En el borde',
    edgeHelp:
      'Cuando un día saldría de la flor: **vuelve por el lado opuesto** (por la misma línea), o **se queda** donde está.',
    edgeWrap: 'vuelve por el lado opuesto',
    edgeStay: 'se queda',
    flowerHelp:
      'Una flor hexagonal: 19 casillas (filas de 3, 4, 5, 4 y 3), cada una un tipo de clima; el clima del día es el de la casilla en que está. Cada día 2d6 lo mueve a una casilla vecina (la brújula de al lado dice hacia dónde va cada tirada), así que el clima de mañana se parece al de hoy: deriva en vez de saltar.\n• el día está en **Lluvia**, en el centro; 2d6 saca 7, sureste: mañana es la casilla de abajo a la derecha, por ejemplo **Gris**\n• pon los climas duros arriba y los buenos abajo: las tiradas del medio (6–7, las más comunes) van al sureste, así que el tiempo tiende a despejar\n• más casillas de un tipo lo hacen más común: tres de **Despejado** abajo, una de **Tormenta** arriba\n**En el borde** dice qué pasa cuando una tirada saldría de la flor.',
    flower: 'La flor',
    paint: 'Pintar con',
    paintHelp:
      'Elige aquí un tipo de clima y haz clic en casillas de la flor para dárselo (también Intro sobre una casilla). Cada color es un tipo, como en esta lista.',
    moves: 'Adónde va cada 2d6',
    movesHelp:
      'Desde la casilla en que está el día (el centro), los totales de 2d6 que lo mueven en cada dirección: 2–3 al noreste, 4–5 al este, 6–7 al sureste… Un pack puede cambiarlos (`moves` en el YAML).',
    toFlower: 'Convertir en flor hexagonal',
    toFlowerConfirm: '¿Cambiar los pesos de esta estación por una flor hexagonal?',
    toWeights: 'Usar pesos',
    toWeightsConfirm: '¿Cambiar la flor hexagonal de esta estación por pesos?',
    newSeason: 'Estación',
    addSeason: 'Añadir una estación',
  },
  diceForm: {
    name: 'Nombre',
    nameHelp: 'Cómo se llama el dado donde se muestra (una tirada que te espera, el Oráculo).',
    sides: 'Caras',
    sidesHelp:
      'Cuántas caras tiene, numeradas desde 1. Cada una cuenta su número salvo que una fila de abajo diga otra cosa.\n• `12` — un dado de doce caras\n• `6` — un dado de seis caras cuyas caras cambias abajo',
    writtenHelp:
      'Cómo lo nombra una tirada de su pack: `1d(dice.<id>)`; varios, `3d(dice.<id>)`; dos quedándose con el mejor, `2d(dice.<id>)kh1`; el de otro pack, `<pack>/dice.<id>`.',
    faces: 'Caras que cambian',
    facesHelp:
      'Solo las caras que no son simplemente su número: lo que cuenta cada una, sus marcas, lo que lleva dibujado y su nombre.\n• **Cuenta** `0` — una cara que no suma nada al total\n• **Marcas** `star` — las leen las tablas como `dice.marks.star` (cuántos dados que cuentan la muestran)\n• **Dibujo** `★` — lo que muestra el dado en lugar de su número\n• **Nombre** — lo que se dice donde se elige la cara (una tirada en tu propia mesa) o se lee en voz alta',
    face: 'Cara',
    value: 'Cuenta',
    valueHelp:
      'Lo que suma la cara al total; vacío, su número. Quedarse con la más alta o la más baja va por esto.',
    marks: 'Marcas',
    marksHelp:
      'Palabras que una tabla lee como `dice.marks.<marca>`: cuántos de los dados que cuentan la muestran.',
    show: 'Dibujo',
    showHelp:
      'Lo que lleva dibujado la cara en lugar de su número: un texto corto o un símbolo (8 caracteres como mucho).',
    faceName: 'Nombre',
    faceNameHelp:
      'La cara dicha con palabras: donde la eliges, habiendo tirado en tu propia mesa, y para quien no ve el dado.',
    preview: 'Sus caras',
    faceLabel: 'Cara {n}: {shown}',
  },
  modes: {
    title: 'Modos de tirada',
    help: 'Cada modo hace la tirada entera varias veces y se queda con una, tira un dado más o lee un dado de porcentaje de las dos maneras:\n• `advantage` — 2 tiradas, la más alta, anula `disadvantage`\n• `careful` — 3 tiradas, la del medio\n• `edge` — 1 dado extra, el más alto\n• `lucky` — del derecho o del revés, la más baja',
    name: 'Nombre',
    repeat: 'Tiradas',
    repeatHelp:
      'Cuántas veces se hace la tirada entera, quedándose con un total.\n• `2` — tira dos veces\n• `3` — tira tres veces\nDéjalo vacío para usar **Dados extra** o **Del derecho o del revés**.',
    extra: 'Dados extra',
    extraHelp:
      'Cuántos dados más se tiran, quedándose con tantos como tenía la tirada.\n• `1` sobre `2d6`, los más altos — tira `3d6` y suma los dos mejores\n• `1` sobre `1d20`, los más bajos — tira `2d20` y toma el menor\nDéjalo vacío para usar **Tiradas** o **Del derecho o del revés**: un modo tiene una de las tres.',
    swap: 'Del derecho o del revés',
    swapHelp:
      'Un dado de porcentaje (`d%`, `d66`) leído de las dos maneras, con decenas y unidades cambiadas cuando eso da el total que se queda.\n• activado, quedándose con el más bajo — un `73` puede leerse como `37`\n• activado, quedándose con el más alto — un `25` puede leerse como `52`\nUna tirada sin dado de porcentaje se tira tal cual.',
    keep: 'Quedarse con',
    keepHelp:
      'Qué total se queda: `highest` (el más alto), `lowest` (el más bajo) o `middle` (el del medio; con un número par, el menor de los dos del medio). **Dados extra** y **Del derecho o del revés** se quedan con el más alto o el más bajo.',
    cancels: 'Anula',
    cancelsHelp:
      'Modos con los que se anula: si se aplican los dos, no se aplica ninguno (una tirada normal).\n• `disadvantage`',
    when: 'Toda tirada cuando',
    whenHelp:
      'Se aplica automáticamente a toda tirada (de una tabla, un oráculo, una prueba, el campo tirado de un generador) cuando esto se cumple. `roller` es quien tira: el **De quién es** de la tirada si lo dice, si no el personaje que actúa. Una tirada sin nadie que tire (el Oráculo a mano) nunca lo lleva.\n• `roller.values.exhaustion: { gte: 16 }` — quien esté así de agotado tira con él\n• `roller.conditions: blinded` — quien esté cegado\nDéjalo vacío para un modo que solo ofrecen o dan las tablas.',
    unless: 'Salvo',
    unlessHelp:
      'No en una tirada cuando esto se cumple, aunque se cumpla **Toda tirada cuando**. Solo, el modo se aplica a toda tirada de cualquiera salvo entonces.\n• `roller.conditions: rested`',
  },
  discover: {
    title: 'Descubrir el mapa',
    help: 'Lo que decide las casillas vacías mientras viaja el grupo (`discover`), en un mapa con **Descubrir el mapa al viajar** activado.\n• Un terreno por un modelo de tierra: `terrain: { land: land.default }`\n• O por una tabla: `terrain: { resolve: table.next-terrain }`\n• Lo que hay en una casilla: `contents: { resolve: table.cell-contents }`',
    terrain: 'Terreno',
    terrainHelp:
      'Lo que da su terreno a una casilla vacía: un modelo de tierra, o una tabla cuyas entradas hacen `set: { terrain: hills }`.',
    contents: 'Lo que hay en una casilla',
    contentsHelp:
      'Se tira la primera vez que el grupo entra en una casilla descubierta: su texto se convierte en un punto de interés.',
    reveal: 'Qué se decide al entrar',
    revealHelp:
      'Si entrar en una casilla decide también sus vecinas vacías, lo que el grupo ve desde ella, o solo la propia casilla.',
    none: '(nada)',
    models: 'Modelos de tierra',
    neighbors: 'La casilla y sus vecinas',
    entered: 'Solo la casilla',
    pieces: 'Por las salidas, pieza a pieza',
    piece: 'Siguiente pieza',
    pieceHelp:
      'Lo que nombra la siguiente pieza: una tabla o un mazo cuyos resultados hacen `set: { piece: <id> }`. Ve `exit.kind`, `exit.tags`, `pieces.total` y `pieces.<id>`.',
    first: 'Empieza con',
    firstHelp: 'La pieza con la que empieza un mapa vacío, bajo el grupo.\n• `stair-foot`',
    tries: 'Intentos',
    triesHelp: 'Tiradas antes de rendirse cuando lo que sale no cabe. Vacío: 3.',
    otherwise: 'Si no',
    foresee: 'Previstas',
    foreseeHelp:
      'Las comprobaciones al entrar en un lugar que ya se tiran cuando un efecto deja al grupo verlo de antemano (`place.ahead`): el diario dice lo que salió, y llega cuando el grupo entra. Sus eventos, entre comas.\n• `ENCOUNTER_CHECK_REQUIRED` — se sabe quién espera allí',
    keepOpen: 'Mantenerlo abierto',
    keepOpenHelp:
      'Si el lugar puede cerrarse por azar. Marcado, una pieza que no dejaría ninguna salida por cruzar en todo el mapa no encaja, y se vuelve a sacar (**Si no** se sigue colocando cuando nada encajó). Sin condición es siempre así; con una, mientras se cumple.\n• marcado, sin condición — el lugar nunca se cierra por sí solo\n• `pieces.total: { lt: 8 }` — abierto hasta que haya 8 piezas, y después puede acabar',
    otherwiseHelp:
      'La pieza que se coloca cuando ninguna ha cabido. Una pieza de una casilla siempre cabe.\n• `dead-end`',
  },
  scenes: {
    title: 'Otras clases de escena',
    help: 'Escenas que el sistema juega como juega sus combates, además de ellos (`scenes:`): una persecución, un pulso, un desafío de escena. Cada una sigue las mismas reglas que un combate (quién actúa primero, o sin turnos; las acciones abiertas en ella; el turno de un enemigo; cuándo acaba por sí sola; las cartas que son sus marcadores), y su escenario es el del combate, con su nombre. Empieza con un efecto que la nombra (`encounter: chase`) y acaba con `encounter: end` o con su propia regla.\nSus momentos son suyos, así que lo que sigue a un combate nunca la sigue a ella:\n• `on: encounter.chase.end` — cuando acaba la persecución\n• `encounter.scene: chase` — se lee mientras dura (`fight` en un combate)',
    none: 'Ninguna: solo sus combates, si los tiene.',
    add: '+ Clase de escena',
    summary: '{order} · {n} acciones',
    name: 'Nombre',
    nameHelp:
      'Cómo la llaman el escenario, el diario y el viaje (_Una persecución_, _Un pulso_). Se traduce como cualquier texto del sistema.',
    idHelp:
      'Cómo la llaman los efectos y las condiciones:\n• `encounter: chase` — un efecto que la empieza\n• `encounter.scene: chase` — una condición que se cumple mientras dura\n• `on: encounter.chase.end` — una acción que se hace cuando acaba\nNo puede ser `fight`, `start`, `end`, `round`, `turn`, `first`, `next` ni `scene`.',
    reserved: '«{id}» está cogido: el combate es `encounter:`, y los efectos usan start y end',
  },
  encounter: {
    title: 'Combates',
    help: 'Cómo van los combates del sistema (`encounter:`), turno a turno o sin turnos: quién actúa primero, qué puede hacer un miembro del grupo en su turno, cuánto dura una ronda y cuándo acaba un combate por sí solo. Sin esto, un combate se juega de una vez, con las acciones y tablas que lo cuentan. Un combate empieza con un efecto `encounter: start` (una acción, el resultado de una comprobación) o a mano con **Empezar un combate** en un viaje (solo aparece si ninguna acción del sistema empieza uno), y acaba con `encounter: end`, con su regla (**Acaba cuando**) o a mano.\n• `encounter: { order: { by: side }, actions: [actions.strike] }` — el grupo primero, sus miembros golpeando por turnos',
    on: 'Sus combates se juegan en un escenario propio',
    by: 'Quién actúa primero',
    byHelp:
      'Cómo se lee el orden cuando empieza un combate:\n• **Por bando** — todo un bando y luego el otro; un efecto de un momento `encounter.start` puede decir cuál (`encounter.first: foes`), a partir del resultado de una tabla: una tirada de iniciativa\n• **Cada uno por lo que tira** — cada uno de los que toman parte tira una vez, el más alto primero (en un empate, primero el bando del grupo)\n• **Sin turnos** — sin rondas ni orden: el jugador actúa con cualquiera de las acciones del combate abiertas ahora, como quien actúe, como en un juego en el que solo tiran los jugadores y lo que hacen los enemigos sale de cómo salen sus tiradas (un fallo)',
    bySide: 'Por bando',
    byParticipant: 'Cada uno por lo que tira',
    byNone: 'Sin turnos',
    first: 'El bando que va primero',
    firstHelp:
      'Qué bando actúa primero, salvo que un efecto de `encounter.start` diga otra cosa (`encounter.first: foes`).\n• **El grupo** — lo normal\n• **Los enemigos** — un sistema en el que al grupo siempre lo pillan por sorpresa',
    firstParty: 'El grupo',
    firstFoes: 'Los enemigos',
    perSide: 'Uno para cada bando',
    eachRound: 'Otra vez cada asalto',
    eachRoundHelp:
      "El orden se lee otra vez al empezar cada asalto, una vez terminado su momento (`encounter.round`: lo que hicieron y preguntaron sus acciones), no solo al empezar el combate. Para un orden que cambia: lo que cada uno eligió para el asalto, una postura o una velocidad, o una tirada nueva cada asalto.\n• un valor que cada uno pone en `encounter.round` (`'{{acting.values.stance}}'`) — quien eligió lo más audaz va primero\n• `'{{1d6 + acting.values.agility}}'` — se tira de nuevo cada asalto",
    valueHelp:
      "Lo que tira cada uno de los que toman parte por su sitio en el orden, una vez al empezar el combate (o cada asalto, con **Otra vez cada asalto**), el más alto primero. `acting` es quien tira. Uno para todos, o uno para el bando del grupo y otro para el de los enemigos.\n• `'{{acting.values.agility + 1d6}}'` — su agilidad y un dado\n• `'{{1d10}}'` — solo un dado\n• grupo `'{{acting.values.speed}}'`, enemigos `'{{1d6}}'` — los del grupo por un valor, los enemigos al azar",
    value: 'Lo que tira cada uno',
    partyRolls: 'Lo que tira el bando del grupo',
    foesRolls: 'Lo que tira el bando de los enemigos',
    foes: 'El turno de un enemigo',
    foesHelp:
      "Lo que hace un enemigo en su turno: una tabla (o cualquier cosa que tire el Oráculo) que se tira por él, actuando como él (`acting.values.harm`), para los enemigos cuya plantilla no dice nada (el **En su turno** de una plantilla, en el Bestiario, va primero). Un resultado apunta a alguien con `set: { target: … }`, y sus efectos lo nombran como `characters[target]`. Vacío: el turno de un enemigo es solo su momento (`encounter.turn`), para las acciones del sistema.\n• `table.foe-turn`\n• `set: { target: party.members.random }` — en una entrada: uno del grupo, tirado\n• `set: { target: party.members.all }` — cada uno de ellos, la entrada jugada para cada uno con sus propios dados\n• `characters[target].values.health: '-{{acting.values.harm}}'` — su efecto",
    aim: 'Un enemigo apunta a',
    aimHelp:
      "A quién apunta el turno de un enemigo, elegido al empezar su turno, antes de tirar nada: lo que tira, y cada tabla a la que lleva, lo leen como `encounter.target`, así que una defensa o una armadura se pueden leer antes de los dados (el `set: { target: … }` de una fila apunta después de la tirada). Vacío: no se elige a nadie de antemano.\n• `party.members.random` — uno del grupo, al azar\n• `party.members.lowest.values.health` — el más herido\n• `party.fighters.spread` — uno cada uno: el primer enemigo al primero del grupo, el siguiente al siguiente (sus aliados tras sus miembros), los que sobran a los miembros\n• `party.fighters.random` — uno del grupo o de sus aliados, al azar\n• `characters[encounter.target].values.dodge` — en sus tablas, la esquiva de aquel a quien apunta\n• `'characters[encounter.target].values.health': -2` — un efecto sobre él",
    allies: 'El turno de un aliado',
    alliesHelp:
      "Lo que hace uno de los aliados del grupo en su turno (una plantilla con `side: party`: un sabueso, una criatura invocada): una tabla que se tira por él, actuando como él, para los aliados cuya plantilla no dice nada (el **En su turno** de una plantilla va primero). Sus turnos se juegan solos, como los de un enemigo. Vacío: el turno de un aliado es solo su momento.\n• `table.ally-turn`\n• `'characters[encounter.target].values.health': -2` — en ella, un golpe al enemigo al que apunta",
    aimWhere: 'Se puede ir a por',
    aimWhereHelp:
      'A quién puede ir un turno (de un enemigo o de un aliado), leído para cada uno como `candidate`: a quien no la cumple se le pasa por alto, y si no queda nadie el turno no va a por ninguno. Vacío: cualquiera.\n• `not: { characters[candidate].conditions: hidden }` — nunca a quien está escondido',
    alliesAim: 'Un aliado apunta a',
    alliesAimHelp:
      'A quién apunta el turno de un aliado, elegido al empezar su turno, leído como `encounter.target` por lo que tira. Vacío: no se elige a nadie de antemano.\n• `present.fighters.spread` — el enemigo que ocupa su mismo puesto entre ellos (el primero del bando del grupo, el primer enemigo, y así)\n• `present.fighters.random` — uno de los enemigos, al azar\n• `present.fighters.lowest.values.health` — el enemigo más herido',
    minutes: 'Minutos que dura una ronda',
    minutesHelp:
      'El tiempo que dura una ronda, para que las luces se gasten y los relojes avancen durante un combate. Vacío: no pasa el tiempo.\n• `1` — un minuto por ronda\n• `0.1` — seis segundos',
    actions: 'Qué hace un miembro en su turno',
    actionsHelp:
      'Las acciones del sistema que un miembro del grupo puede hacer en su turno: las únicas abiertas durante un combate (viajar y lo demás esperan a que acabe). Hacer una termina el turno. Cada una conserva su `when`, sus costes y sus parámetros: un objetivo es un parámetro cuyas opciones son los presentes (`from: present.ids`).\n• `actions.strike` — un golpe a un enemigo elegido\n• `actions.flee` — cuyo efecto es `encounter: end`',
    free: 'Acción libre',
    freeHelp:
      '**Acción libre**, marcada junto a una, no gasta el turno: se hace y el mismo miembro sigue (`free: { actions: [actions.shout] }`).',
    freeMost: 'Acciones libres por ronda, como mucho',
    freeMostHelp:
      'Cuántas acciones libres puede hacer cada miembro en una ronda, todas juntas, leído actuando como aquel de quien es el turno. Vacío: las que quiera.\n• `1` — una por ronda\n• `{{1 + max(acting.values.quickness, 0)}}` — una, y más para quien sea rápido',
    noActions: 'El sistema no tiene acciones que haga un jugador: añádelas en **Reglas**.',
    ends: 'Acaba cuando',
    endsHelp:
      'Cuándo acaba un combate por sí solo: se lee al empezar y después de cada turno. Vacío: solo lo acaban un efecto o el jugador.\n• `present.fighters.count: 0` — no queda ningún enemigo (las cosas que no luchan, un cofre, no cuentan)\n• `party.conditions: fled` — el grupo ha huido',
    skip: 'Se pierde un turno cuando',
    skipHelp:
      'Cuándo pierde su turno uno de los que luchan: se lee al empezar cada turno, actuando como aquel de quien es el turno, antes de que cuente hacia atrás lo que se le dio hasta su turno. El turno pasa solo (el diario lo dice); su momento (`encounter.turn`) llega igualmente, así que lo que pasa en cada turno sigue pasando. Vacío: no se pierde ningún turno.\n• `acting.conditions: stunned` — mientras está aturdido\n• `acting.conditions: surprised` — con `lasts: turns` en la hoja y dado `1`: pierde el primer turno y se le pasa',
    standoff: 'Con enemigos delante y sin combate',
    standoffHelp:
      'Lo que no se puede hacer mientras hay enemigos aquí y ningún combate en marcha (el grupo no lo ha empezado, o lo ha dejado estar): el botón dice que primero, ellos. Elige si la lista es de lo que se cierra o de lo único que queda abierto; irse andando no lo cierra nunca.\n• **Cierra**: `actions.camp` — nadie duerme con enemigos a la vista\n• **Solo deja abiertas**: `actions.fight`, `actions.march` — luchar o seguir andando; nada más',
    standoffNone: 'Se puede hacer todo',
    standoffCloses: 'Cierra estas acciones',
    standoffAllows: 'Solo deja abiertas estas acciones',
    standoffWhen: 'Cuándo hay enemigos que cuenten',
    standoffWhenHelp:
      'Cuándo se aplica. Vacío: mientras haya aquí alguien que luche (`present.fighters`).\n• `present.conditions: hostile` — solo con alguien hostil',
    position: 'Dónde está cada uno',
    positionHelp:
      'Estados de la ficha de los personajes que dicen dónde está cada uno en un combate: el primero de ellos que tiene un personaje se muestra en el escenario como su posición (arriba para quien actúa, y en cada carta), en su tono. Un estado que se cumple por sí solo (`when`) puede ser la posición de quienes no tienen otro. Vacío: no se muestra ninguna.\n• `in-control` (bueno), `bad-spot` (peligro) — donde `bad-spot` se cumple por sí solo cuando no se tiene `in-control`\n• `initiative` (bueno) — solo se marca a quien la tiene',
    positionCondition: 'Estado',
    positionTone: 'Tono',
    toneNone: 'Sin tono',
    tones: { good: 'Bueno', warning: 'Aviso', danger: 'Peligro', accent: 'Destacado' },
    positionAdd: '+ Posición',
    positionRemove: 'Quitar',
    positionNoSheet: 'El sistema no tiene ficha de personajes: sus estados son las posiciones.',
    tracks: 'Cartas que son los marcadores de la pelea',
    tracksHelp:
      "Cartas del grupo (objetos de su ficha) que son aquello por lo que se pelea, cada una con un marcador: en el escenario, una que trata de alguien que está aquí (`item.about`, puesto por un efecto como `acting.items.meta.newest.about: '{{params.foe}}'`) se dibuja en la carta de ese, con las acciones que piden una de esas cartas; una que no trata de nadie de aquí es una carta propia, punteada. Sin marcar: no se muestra ninguna.\n• **Qué cartas**: `item.tags: meta` — las cartas con esa etiqueta\n• **Su marcador**: el campo que se dibuja como marcador (`progreso`, contado en casillas)\n• **Dicho al lado**: campos que se dicen por su nombre debajo (un rango)",
    tracksNoFields:
      'La ficha de personajes no tiene campos para sus objetos: un marcador es uno de ellos.',
    tracksWhere: 'Qué cartas',
    tracksMain: 'Su marcador',
    tracksGlance: 'Dicho al lado',
    whole: 'Un grupo sin personajes pelea como un todo',
    wholeHelp:
      'Si un viaje sin personajes pelea o no: marcado, el grupo pelea como un todo, con su propia hoja, así que lo que quitan las tablas de los enemigos (el `health` de un golpe) tiene que estar en esa hoja; sin marcar, un combate pedido espera a que el viaje tenga personajes que lo libren, o a que el jugador lo deje estar.\n• **Marcado**: un sistema que se juega sin personajes, con lo que golpean los enemigos en su hoja de grupo\n• **Sin marcar**: los combates son de los personajes (un viaje necesita alguno para pelear)',
  },
  overview: {
    sheet: 'Hoja de personajes',
    sheetHelp:
      'La hoja con la que se hacen sus personajes (`sheet:`). Se edita en **Hoja**.\n• `sheet.default`\n• `core/sheet.default`, la de otro pack',
    partySheet: 'Hoja del grupo',
    partySheetHelp:
      'Una hoja del propio grupo, además de la de sus personajes (`partySheet:`).\n• `sheet.party`',
    mapSheet: 'Hoja de cada mapa',
    mapSheetHelp:
      'Una hoja que cada mapa tiene como suya (`mapSheet:`): lo que guarda un mapa, que en un viaje se lee y se cambia como `map.values.<id>`, guardado para cada mapa y recordado cuando el grupo vuelve. Un mapa nuevo empieza con sus valores por defecto, los tirados tirados para ese mapa.\n• `sheet.dungeon`\n• `map.values.alarm: 1` — un efecto en el mapa en el que está el grupo',
    placeSheet: 'Hoja de cada lugar',
    placeSheetHelp:
      'Una hoja que cada lugar tiene como suya (`placeSheet:`): lo que recuerda un lugar (una casilla, una sala), que en un viaje se lee y se cambia como `place.values.<id>` y `place.conditions` del lugar en el que está el grupo, guardado para cada lugar de cada mapa y recordado cuando el grupo vuelve. Un lugar empieza con sus valores por defecto, los tirados tirados para ese lugar.\n• `sheet.place`\n• `place.values.searched: 1` — un efecto en el lugar en el que está el grupo\n• `unless: { place.values.searched: { gte: 1 } }` — una acción una vez por lugar',
    factions: 'Facciones',
    factionsHelp:
      'Los poderes de su mundo (`factions:`). Se editan en **Facciones**.\n• `factions.default`',
    clocks: 'Relojes',
    clocksHelp:
      'Sus relojes de progreso (`clocks:`). Se editan en **Relojes**.\n• `clocks.default`',
    world: 'Reglas del mundo',
    worldHelp:
      'Lo que hace su mundo por sí solo (`world:`). Se editan en **Mundo**.\n• `world.default`',
    items: 'Catálogos de objetos',
    itemsHelp:
      'Lo que pueden llevar sus personajes (`items:`), tantos como quiera, de este pack o de los que necesita.',
    bestiary: 'Bestiarios',
    bestiaryHelp: 'Las criaturas y gente que puede crear (`bestiary:`), tantos como quiera.',
    places: 'Catálogos de lugares',
    placesHelp: 'Los lugares que pueden crear sus resultados (`places:`), tantos como quiera.',
    noItems: 'No hay catálogos de objetos en este pack ni en sus dependencias.',
    noBestiary: 'No hay bestiarios en este pack ni en sus dependencias.',
    noPlaces: 'No hay catálogos de lugares en este pack ni en sus dependencias.',
    pieces: 'Catálogos de piezas',
    piecesHelp: 'Piezas con las que pueden crecer sus mapas (`pieces:`), tantas como quiera.',
    noPieces: 'No hay catálogos de piezas en este pack ni en sus dependencias.',
    style: 'El estilo de sus mapas',
    styleHelp:
      'El estilo de mapa con el que empieza un mapa en blanco de este sistema (`style:`), y un submapa en blanco bajo uno de sus mapas. No cambia nada en los mapas ya hechos.\n• `core/parchment`',
    noStyle: 'El de Mapa por defecto',
    implicit:
      'Este sistema viene de un pack antiguo: sus reglas de viaje forman un sistema con el nombre del pack, con sus bindings y su calendario. Declararlo escribe un system.yaml que nombra lo que usa, para que puedas elegir aquí sus partes y los packs que trae; se juega igual.',
    declare: 'Declararlo',
    name: 'Nombre',
    nameHelp:
      'El nombre del sistema, como lo muestran todas las aplicaciones (vacío: el nombre del pack).\n• **Caminos del desierto**\nSe escribe en el idioma actual: el del pack, o su fichero de traducción.',
    description: 'Descripción',
    descriptionHelp:
      'Para qué es el sistema, en pocas líneas; se muestra donde se elige. Markdown básico: `**negrita**`, `_cursiva_`, `` `código` ``, listas con `- `.\n• _Un desierto que se cruza en caravana, con el agua escasa y tormentas de arena._',
    parts: 'Sus partes',
    partsHelp:
      'Las definiciones con las que se juega el sistema, cada una por su kind y su id: de este pack (`travel-rules.default`) o de una dependencia (`core/travel-rules.default`).\n• **Reglas de viaje** — cómo va un viaje (`kind: travel-rules`); ninguna: las reglas Genéricas\n• **Bindings** — qué tabla responde a cada comprobación, y las características del grupo (`kind: bindings`)\n• **Calendario** — cómo se nombran los días, en los viajes y en el reloj del mundo (`kind: calendar`); ninguno: el de por defecto',
    travel: 'Reglas de viaje',
    travelHelp:
      'Cómo va un viaje: el día, las velocidades, las acciones, las comprobaciones (`travel: default`). **Abrir** las edita en la pestaña Reglas; **Crear** empieza unas nuevas a partir de las Genéricas.\n• ninguna — las reglas Genéricas',
    bindings: 'Bindings',
    bindingsHelp:
      'Qué tabla responde a cada comprobación, y las características del grupo (`bindings: default`). **Abrir** los edita en la pestaña Comprobaciones; **Crear** añade unos vacíos.\n• ninguno — cada comprobación espera al jugador',
    calendar: 'Calendario',
    calendarHelp:
      'Cómo nombran los días sus viajes y el reloj del mundo: meses, días de la semana, estaciones, lunas, fiestas (`calendar: royal-reckoning`, un `kind: calendar`).\n• ninguno — el calendario por defecto: días y cuatro estaciones',
    no: {
      sheet: '(ninguna)',
      partySheet: '(ninguna)',
      mapSheet: '(ninguna)',
      placeSheet: '(ninguna)',
      factions: '(ninguna)',
      clocks: '(ninguno)',
      world: '(ninguna)',
      travel: '(ninguna: las reglas Genéricas)',
      bindings: '(ninguno)',
      calendar: '(ninguno: el de por defecto)',
    },
    open: 'Abrir',
    create: 'Crear',
    weather: 'Modelos de clima',
    weatherHelp:
      'Los modelos de clima (`kind: weather`) que sus bindings pueden nombrar en una comprobación (`weather: weather.highland-skies`), para que el clima del día tenga inercia: los de este pack y los de sus dependencias.\n• `weather: [weather.highland-skies]`\n• `weather: [weather.coast, core/weather.plains]`',
    noWeather: 'No hay modelos de clima en este pack ni en sus dependencias.',
    land: 'Modelos de tierra',
    landHelp:
      'Los modelos de tierra (`kind: land`) con los que **Generar tierra** de Mapa rellena las casillas vacías, y que el descubrimiento puede usar: los de este pack y sus dependencias.\n• `land: [land.default]`\n• `land: [land.hills, core/land.default]`',
    noLand: 'No hay modelos de tierra en este pack ni en sus dependencias.',
    packs: 'Packs que trae',
    packsHelp:
      'Los packs cuyas tablas, oráculos, generadores y mazos vienen con el sistema: el suyo siempre, y las dependencias que marques (`packs: [core]`). Un mapa que se juega con el sistema los muestra en su panel del Oráculo. Para traer otro pack, añádelo a las dependencias del pack (`pack.yaml`).',
    ownPack: 'el suyo · {count} para tirar',
    rollables: '{count} para tirar',
    noDependencies:
      'Este pack no tiene dependencias: añade una a su pack.yaml para traer las tablas de otro pack.',
    startMaps: 'Mapas en los que se juega',
    startMapsHelp:
      'Mapas preparados para jugar el sistema, guardados en su pack como ficheros de mapa (`.otd.json`, los que escribe **Guardar** en Mapa): sus casillas, su escala y sus terrenos, lo que traigan dibujado y si se descubren al viajar. Cada mapa nuevo es una copia de uno, sin viaje empezado. El primero es el que se ofrece:\n• en Mapa, al elegir este sistema con el mapa vacío, y en **Mapa nuevo → Empezar desde**\n• en Viajes, **Jugar en un mapa**\n• en Campaña, **Nuevo mapa en esta campaña**\n• `startMaps: [maps/nivel.otd.json]`',
    noStartMaps: 'Ninguno: sus mapas nuevos empiezan en blanco.',
    maps: 'Mapas de ejemplo',
    mapsHelp:
      'Mapas para jugar el sistema, guardados en su pack como ficheros de mapa (`.otd.json`, escritos por **Guardar** en Mapa) y listados en `maps:`. Mapa los ofrece en **Mapas → Mapas de ejemplo**, listos con este sistema elegido.\n• `maps: [maps/frontier.otd.json]`\n**Añadir un fichero de mapa…** copia un mapa guardado en la carpeta `maps/` del pack; **Quitar** lo saca del pack.',
    noMaps: 'Sin mapas de ejemplo.',
    addMap: 'Añadir un fichero de mapa…',
    export: 'Llevarlo a otra parte',
    exportHelp:
      'Guarda el sistema en un solo .zip con todos los packs que necesita: el suyo, los que trae, los que tienen sus partes y sus dependencias. Otro navegador (u otra persona) lo recibe entero importando ese fichero.\n• **Importar un sistema (.zip)…**, bajo la lista de sistemas, lo vuelve a leer\n• el **Importar .zip** de la Oráculo también lo lee\nLos packs que ya están sin cambios se dejan como están; una versión distinta de uno solo se sustituye si lo dices (↶ lo deshace).',
    exportIncludes: 'El fichero lleva: {packs}',
    exportButton: 'Exportar como .zip',
    exportPersonal: 'Incluye packs de uso personal: guárdate el fichero, no lo compartas.',
    openInMap: 'Abrir en Mapa →',
    confirmRemoveMap: '¿Quitar el mapa «{name}» del pack? Su fichero se va también.',
    mapError: {
      missing: 'El pack no tiene ese fichero',
      notJson: 'Ese fichero no es un mapa guardado (no es JSON).',
      notBundle: 'Ese fichero no es un mapa guardado de OpenTabletop.',
      noMap: 'Ese fichero no tiene ningún mapa.',
    },
  },
  forms: {
    partDescriptionHelp:
      'La descripción de la definición, en Markdown básico: para qué sirve, se muestra en sus listas y la lee quien abre el pack.',
    yes: 'sí',
    no: 'no',
    search: 'Buscar…',
    whatItDoes: 'Qué hace',
    description: 'Descripción (su ayuda)',
    descriptionHelp:
      'Qué es y para qué sirve, en una o dos frases: los jugadores la leen como su ayuda donde se lo encuentran (el panel del viaje, la ficha de un personaje o de una facción, el panel Mundo), antes de lo que añaden las aplicaciones (cómo lo leen las tablas, sus límites…). Markdown básico. Escrita en el idioma actual: el del pack o su fichero de traducción.\n• _Se pierde en vados, emboscadas y con el frío; una noche bien comidos en el campamento devuelve una._',
    confirmRemove:
      '¿Quitar «{name}»? Los formularios no lo pueden deshacer (edita el YAML para recuperarlo).',
    id: 'Id',
    add: 'Añadir',
    remove: 'Quitar',
    removeItem: 'Quitar {name}',
    moveUp: 'Subir',
    moveDown: 'Bajar',
    idExists: 'Ya hay uno que se llama «{id}».',
    badFlow: 'Escríbelo como pares clave: valor, p. ej. tags: landmark o terrain: [forest, hills].',
    problems: 'Este fichero tiene {count} problemas: abre el YAML para verlos.',
  },
  rules: {
    water: 'Casillas de agua',
    waterHelp:
      'Casillas cuyo terreno el mapa marca como **agua** (Mapa: Editar paleta → Agua) y que no tienen regla propia en Terrenos.\nA menudo **no se cruzan**; una forma de viajar cuyo **Solo por** se cumple en el agua sí puede navegarlos:\n• una barca: `place.water: true`\n• una barca que además bordea la costa: `any: [{ place.water: true }, { place.terrain: coast }]`\nUn terreno listado en Terrenos (un `lake` helado con **Abierto cuando** `time.season: winter`) usa su propia regla.',
    day: 'El día',
    dayHelp:
      'Cuándo empiezan los viajes, la escala de sus velocidades y qué hace el grupo cuando no puede marchar. Cuándo y hasta dónde marcha el grupo lo dicen sus acciones (Acciones, abajo: una acción con un paso `travel.move`, como **Marchar**), y cómo sigue el viaje por sí solo es una de ellas (**Sigue por sí solo con**).\n• **Los viajes empiezan** `06:00` o `time.part.morning` — el primer momento de un viaje nuevo\n• **Parada** `time.part.night` → `camp` — desde entonces, un grupo que no puede marchar acampa por sí solo',
    tripStart: 'Los viajes empiezan',
    tripStartHelp:
      'Cuándo empieza un viaje nuevo en su primer día: una hora o una parte del día del calendario (cuando empieza). Vacío: a medianoche.\n• `06:00`\n• `time.part.morning` — si el calendario divide su día en `part` con una `morning`',
    halt: 'Parada',
    haltAt: 'Parada desde',
    haltDo: 'Acción de la parada',
    haltHelp:
      'Lo que hace el grupo cuando **no puede marchar y el tiempo avanza solo**: el reloj del mundo avanzando con un viaje en marcha, una orden de viajar sin nada más que marchar, **Esperar para seguir**. Desde este momento (una hora o una parte del día) hasta que acaba el día, un grupo que no está marchando hace la acción, una vez al día.\n• **desde** `20:00`, **acción** `camp`\n• **desde** `time.part.night`, **acción** `watch`\nSi la acción **no se puede hacer** (su **Solo si** / **Salvo si**, o un valor que la bloquea), el diario dice por qué y el tiempo pasa sin ella hasta que el grupo pueda marchar.\n• camp con **Solo si** `party.values.food: { gte: 1 }` — un grupo sin comida duerme a la intemperie\nSin acción: el grupo simplemente espera.',
    haltNone: 'nada: el grupo espera',
    onwardDo: 'Sigue por sí solo con',
    onwardHelp:
      'La acción que hace el viaje **cuando sigue por sí solo**: el reloj del mundo avanzando con un viaje en marcha, o una orden de viajar. La hace siempre que puede (su **Solo si** / **Salvo si**) y espera si no (con la **Parada**). Suele ser la acción que mueve al grupo, con hasta dónde:\n• **acción** `march`, **con** `until: destination` — sigue marchando hasta el destino, día tras día\n• **acción** `sail`, **con** `until: place` — de casilla en casilla\nNada: el viaje solo espera; el jugador lo mueve con los botones de las acciones.',
    onwardNone: 'nada: el viaje solo espera',
    onwardWith: 'Con',
    onwardWithHelp:
      'Los valores de los **Parámetros** de esa acción, como pares `parámetro: opción`; los que no se ponen toman el suyo por defecto.\n• `until: destination`\n• `until: 3` — tres casillas\nVacío: cada parámetro con su valor por defecto.',
    hoursPerDay: 'Horas de marcha al día',
    hoursPerDayHelp:
      "Las horas en que una forma de viajar hace sus **km al día**: la escala de su velocidad (km por hora). Cuánto puede marchar el grupo cada día lo dice la acción **Marchar** (`trip.marched: { lt: '{{system.hoursPerDay}}' }` lee este número).\n• `8` — 24 km al día son 3 km por hora\n• `10` — los mismos 24 km a 2,4 km por hora",
    cellKm: 'km por casilla',
    cellKmHelp:
      'La escala a la que se juega el sistema: cuántos km mide una casilla (un hexágono, un cuadrado). Con las velocidades de sus formas de viajar, dice cuánto se tarda en una casilla.\n• `30` — casillas grandes: más o menos una al día para una forma de viajar que hace 30 km\n• `10` — casillas pequeñas: varias al día\nLos viajes sin mapa (Viajes, **Pruébalo**) se juegan a ella; un mapa con este sistema la toma, salvo que el mapa fije la suya (Mapa: Ajustes del mapa → Mapa). Vacío: la del mapa o la del camino, 10 por defecto.',
    diagonals: 'Paso en diagonal',
    noDiagonals: 'ninguno',
    diagonalsHelp:
      'En mapas de casillas cuadradas, si un viaje puede pasar a una casilla que solo toca por una esquina, y cuánto cuesta ese paso en pasos por un lado. **Vacío: sin pasos en diagonal** (cuatro vecinas).\n• `1` — una diagonal cuesta lo que cualquier paso: ocho vecinas, todas iguales\n• `1.5` — la cuenta de 1, 2, 1, 2… casillas, en promedio\n• `1.41` — la distancia real\nMultiplica el tiempo del paso y sus km. Los hexágonos no tienen diagonales.',
    cutCorners: 'Cortar esquinas',
    cutCornersHelp:
      'Si un paso en diagonal puede pasar por una esquina donde una de las dos casillas de al lado no se puede pisar (un muro, agua profunda, un terreno que la forma de viajar no cruza). **Sin marcar**: no puede, así que nadie se cuela entre dos columnas ni dobla la esquina de un muro.',
    insideStep: 'Minutos por paso dentro de una sala',
    insideStepHelp:
      'Cuánto tarda un paso dentro de una sala (una región que se juega como un solo lugar, en un mapa), de casilla en casilla, sin entrar en ningún lugar: solo cruzar su borde es entrar en uno. **Vacío**: como cualquier paso, los km de la casilla a la velocidad de la forma de viajar. Ejemplos:\n• vacío — un salón de casillas cruzado a un paso de tiempo cada una, como en cualquier sitio\n• `0` — un sistema que cuenta el tiempo y la luz por salas: cruzar una no lleva nada\n• `1` — un minuto por paso, sea cual sea la escala',
    insideStepNone: 'Como cualquier paso',
    modes: 'Formas de viajar',
    modesHelp:
      'Formas de viajar: a pie, a caballo, en barca… Cada una tiene una velocidad en **km por día de marcha** en terreno fácil (los terrenos y caminos la cambian) y puede limitarse a algunos sitios y momentos.\n• `foot` — 24 km al día\n• `horse` — 40 km al día, **Salvo si** `trip.weather: snow`\n• `boat` — 50 km al día, **Solo por** `place.water: true`\nEl panel del viaje deja al jugador cambiar de una a otra.\nSu orden cuenta: la primera es la de un viaje nuevo. Arrastra una ficha por su asa (⠿) sobre otra, o ↑ ↓, para cambiarlo.',
    kmPerDay: 'km por día',
    stepMinutes: 'Minutos por paso',
    stepMinutesHelp:
      'En lugar de **km por día**, cuánto tarda cada paso en terreno fácil, sea cual sea su distancia (lo uno o lo otro, no ambos): para mapas de salas o puntos donde la distancia no importa.\n• `10` — diez minutos por sala\n• `60` — una hora de un punto al siguiente\nLos terrenos lo frenan como frenarían una distancia (`0.5`: el doble de tiempo); los **Minutos de más** de una conexión se suman.',
    name: 'Nombre',
    nameHelp:
      'Lo que leen los jugadores en el panel del viaje y el diario en lugar del id:\n• `horse` → _A caballo_\n• `food` → _Raciones_\nSe escribe en el idioma actual: el del pack, o su fichero de traducción (`locales/<idioma>/`) si la interfaz está en otro. Vacío: el id (o el nombre de la aplicación para los habituales: foot, horse, food…).',
    allowedTerrains: 'Solo por',
    allowedTerrainsHelp:
      'Por dónde puede ir esta forma de viajar: una condición sobre **cada casilla en la que entra** (su terreno, agua, etiquetas, región, campos, los caminos o ríos del paso).\n• una barca: `place.water: true`\n• una barca que además sigue la costa: `any: [{ place.water: true }, { place.terrain: coast }]`\n• un carro solo por camino: `trip.connections: road`\n• una montura que evita los bosques: `not: { place.terrain: [forest, dense-forest] }`\nDonde se cumple, ni los terrenos cerrados la paran; donde no, no puede ir, diga lo que diga el terreno (mira **Transitable** en Terrenos). Vacío: por donde dejen los terrenos.',
    anyTerrain: 'por donde dejen los terrenos',
    terrains: vocabulary.es.terms.terrains,
    terrainsHelp:
      'Cómo cambia la velocidad cada terreno, y si se puede entrar. Los ids son los que usa el mapa:\n• `forest` × `0.5` — a la mitad\n• `plains` × `1` — velocidad normal\n• `peaks` × `0.25`, **Abierto cuando** `time.season: summer`\nLos terrenos no listados usan **Velocidad × de los terrenos no listados**.',
    terrain: vocabulary.es.terms.terrain,
    terrainNameHelp:
      'Lo que leen los jugadores de este terreno en la paleta de Map, el panel de la casilla y el diario, para un terreno propio del sistema:\n• `mine-gallery` → _Galería de mina_\n• `black-water` → _Agua negra_\nSe escribe en el idioma actual: el del pack, o su fichero de traducción (`locales/<idioma>/`) si la interfaz está en otro. La paleta de un mapa aún puede llamarlo a su manera (**Editar paleta**). Vacío: el nombre de la aplicación para los habituales (bosque, colinas…), o el id.',
    multiplier: 'Velocidad ×',
    multiplierHelp:
      'Lo rápido que se cruza este terreno, comparado con el terreno fácil:\n• `1` — velocidad normal\n• `0.5` — a la mitad\n• `0.25` — a un cuarto\n• `2` — el doble de rápido\nPor ejemplo, con una forma de viajar de 24 km al día y casillas de 12 km, una casilla a `0.5` lleva un día entero de marcha.',
    passable: 'Transitable',
    passableHelp:
      'Si se puede entrar en una casilla de este terreno. Cómo encaja con lo demás:\n• Una forma de viajar con **Solo por** (Formas de viajar) va solo por eso: donde se cumple su condición entra, abierto o cerrado (una barca en un lago); donde no, no entra\n• Cualquier otra: **Sin marcar**, nadie entra (las rutas lo rodean); **Marcado**, entra mientras se cumpla **Abierto cuando** (vacío: siempre) y no **Cerrado cuando** (vacío: nunca)\nPor ejemplo:\n• **Abierto cuando** `time.season: winter` — un lago que se cruza sobre el hielo\n• **Cerrado cuando** `trip.weather: [snow, storm]` — un paso cerrado por el clima',
    openWhen: 'Abierto cuando',
    closedWhen: 'Cerrado cuando',
    passableWhenHelp:
      'Cuándo se puede entrar en el terreno, como condición sobre **la casilla a la que se entra y el momento**: su terreno, etiquetas, región, campos, los caminos o ríos del paso, la forma de viajar, el clima, la estación y el calendario, los valores del día.\n• **Abierto cuando** `time.season: winter` — solo mientras se cumple: un lago que se cruza sobre el hielo\n• **Abierto cuando** `time.month: [1, 12]` — los dos meses más fríos del calendario\n• **Cerrado cuando** `any: [{ time.season: winter }, { trip.weather: snow }]` — un paso de montaña\n• **Cerrado cuando** `trip.mode: horse` — no para jinetes\nVacío: siempre abierto / nunca cerrado.',
    defaultTerrain: 'Velocidad × de los terrenos no listados',
    defaultTerrainHelp:
      'La velocidad de cualquier terreno que no esté arriba:\n• `1` — normal (lo que vale si está vacío)\n• `0.75` — el terreno desconocido es algo más lento\nUn mapa con un terreno que el sistema no conoce (`badlands`) usa esto.',
    connections: 'Conexiones',
    connectionsHelp:
      'Seguir un camino, sendero o río, o cruzar cualquier otra conexión que dibuje un mapa, **de un lugar al siguiente**: su velocidad sustituye a la del terreno.\n• `road` × `1.5` — la mitad más rápido que a campo abierto\n• `trail` × `1` — como a campo abierto, aunque cruce un bosque\n• `river` × `2` — río abajo en barca\nLos tipos no listados no hacen nada. Las comprobaciones también las distinguen: `trip.connections: road` en una condición.',
    connection: 'Tipo',
    connectionExtra: 'Minutos de más',
    connectionExtraHelp:
      'Minutos que tarda un paso por este tipo de conexión además de su tiempo de siempre (su distancia a la velocidad de la forma de viajar); el mayor, si un paso tiene varios:\n• `10` — diez minutos más para abrir una puerta y pasar\n• `60` — una hora más para vadear un río\nVacío o `0`: el paso tarda lo de siempre.',
    connectionWhenHelp:
      'Cuándo se puede cruzar este tipo de conexión, como condición sobre **el paso**: la conexión misma (`connection.state`, `connection.tags`, sus valores), el lugar en el que se entra, la forma de viajar, el clima, el calendario, los valores del día.\n• **Cerrado cuando** `connection.state: locked` — una puerta, hasta que algo la abra\n• **Abierto cuando** `time.season: [summer, autumn]` — un vado\n• **Cerrado cuando** `trip.weather: storm` — un puente de cuerda\nMientras no se puede cruzar, las rutas la rodean; si no hay otro camino, llegan hasta ella y se paran allí.',
    connectionPassableHelp:
      'Si este tipo de conexión se puede cruzar. **Sin marcar**: nunca (las rutas la rodean, o se paran antes); **Marcada**: mientras se cumpla **Abierto cuando** (vacío: siempre) y no **Cerrado cuando** (vacío: nunca).',
    crossingName: 'Al cruzarlo',
    crossingExtra: 'Cruzarlo: minutos de más',
    crossingClosedWhen: 'Cruzarlo, cerrado cuando',
    crossingHelp:
      'Lo que hace un paso que **cruza** este tipo sin seguirlo: en un mapa, uno que entra en la casilla de un río desde fuera de él donde no lo cruza un camino, un sendero ni una conexión. Las condiciones lo leen como `trip.crossing`. Vacío: cruzarlo es un paso como cualquier otro.\n• **Al cruzarlo** `Vadear el río` — su nombre para los jugadores\n• `60` — si vadearlo lleva una hora más que el paso\n• `trip.crossing: river` en el **Solo si** de una comprobación — una tirada cada vez que se vadea\nLas rutas van por un puente, un vado o un camino cuando es más rápido.',
    crossingWhenHelp:
      'Cuándo **no se puede cruzar** este tipo donde nada lleva al grupo al otro lado, como condición sobre el paso, igual que **Cerrado cuando** arriba:\n• `today.flood: true` — si un valor del día dice que el río va crecido\n• `time.season: winter` — si en invierno no se puede vadear\nMientras se cumple, las rutas rodean por un puente, vado o camino; si no hay ninguno, llegan hasta él y se paran.',

    connectionMultiplierHelp:
      'Velocidad por este tipo de conexión, en lugar de la del terreno:\n• `1.5` — la mitad más rápido que a campo abierto\n• `1` — velocidad de campo abierto, sea cual sea el terreno\nUn camino a `1.5` por un terreno a `0.5` es el triple de rápido que ese terreno. Una conexión dibujada entre lugares lejanos (un túnel) no cruza las tierras de en medio: va a esta velocidad, `1` si está vacía.',
    weather: vocabulary.es.terms.weather,
    weatherHelp:
      'Cómo frena cada clima al grupo. Las tablas lo fijan con `set: { weather: … }` (normalmente al alba), o un modelo de clima con inercia.\n• `storm` × `0` — ese día no se viaja\n• `heavy-rain` × `0.5` — a media velocidad\n• `fog` × `0.75`\nLos climas no listados no cambian la velocidad; las condiciones aún pueden leerlos (`trip.weather: storm`).',
    weatherState: vocabulary.es.terms.weather,
    weatherWhenHelp:
      'Dónde frena al grupo este clima (**Solo si**) o no (**Salvo si**), como condición sobre el lugar en el que está el grupo. En otro sitio marcha como siempre; las condiciones siguen leyendo el clima (`trip.weather`).\n• una tormenta que no llega bajo tierra: **Salvo si** `place.tags: [vault, cellar]`\n• una nieve que solo frena en las alturas: **Solo si** `place.terrain: [hills, mountains]`\nVacío: en todas partes.',
    speed: 'Velocidad ×',
    speedHelp:
      'A qué velocidad marcha el grupo con este clima:\n• `0` — ese día no se viaja (es un día perdido)\n• `0.5` — a media velocidad\n• `1` — como siempre',
    actions: 'Acciones',
    actionsHelp:
      "Lo que puede hacer el grupo: **marchar**, **acampar**, **descansar** y las propias del sistema (buscar comida, rezar, hablar con los porteadores…), cada una un botón en el panel del viaje, o hecha por el propio sistema (**Automática en**). Nada viene de serie: marchar es una acción como las demás.\nCada una dice cuándo se puede hacer (**Solo si** / **Salvo si**, **Una vez al día**) y qué hace, **paso a paso**:\n• marchar: `travel.move: '{{params.until}}'`, con un parámetro `until` (hasta el destino o una casilla)\n• descansar: `time: 120`, luego `effects: { party.stats.fatigue: -1 }`\n• buscar comida: `time: 180`, `travel.speed: 0.5`, su comprobación en `forage`\n• comer, automática en `time.day-end`: `effects: { party.values.food: -1 }`\nSu orden cuenta: es el de los botones del panel del viaje, y el orden en que el sistema hace por sí solo las de un mismo momento. Arrastra una ficha por su asa (⠿) sobre otra, o ↑ ↓, para cambiarlo.",
    oncePerDay: 'Una vez al día',
    modeWhenHelp:
      'Cuándo se puede elegir (**Solo si**) o no (**Salvo si**), como condición sobre dónde está el grupo y el momento.\n• una barca solo a la orilla: `any: [{ place.water: true }, { place.tags: ferry }]`\n• sin caballos con nieve: **Salvo si** `trip.weather: snow`\n• un carro solo en verano: **Solo si** `time.season: summer`\nVacío: siempre. Un valor del día también puede bloquearla (**Bloquea** `modes.<id>`).',
    values: 'Valores del día',
    valuesHelp:
      'Valores que las tablas y acciones de este sistema pueden poner **para el resto del día**, con lo que bloquean mientras se cumplen. Las tablas los leen al día siguiente como `yesterday.<id>`.\n• `lost` — lo pone `set: { lost: true }`, bloquea `travel.move`\n• `snowed-in` — bloquea `modes.horse`\n• `mutinous` — bloquea `travel.move` hasta que una acción lo quita (`set: { mutinous: false }`)\nSin ninguno, nada bloquea el viaje.',
    blocks: 'Bloquea',
    blocksHelp:
      'Lo que no se puede hacer mientras se cumple el valor:\n• `travel.move` — no se sigue avanzando hoy\n• una acción, p. ej. `actions.camp` o `actions.forage` — su botón se desactiva\n• una forma de viajar, p. ej. `modes.horse` — esa forma de viajar: no se puede elegir, y un grupo que ya viaja así se detiene hasta que cambie\nLa caja sugiere lo que declara este sistema. Los botones bloqueados siguen visibles, desactivados, diciendo por qué (salvo que la acción esté **Oculta si no se puede hacer**).',
    blocksNothing: 'nada',
    groups: 'Grupos de botones',
    groupsHelp:
      'Grupos en los que se muestran los botones del grupo durante un viaje, cada uno bajo su nombre, en este orden; una acción entra en uno con su **Grupo**.\n• `road` — **En camino**: las marchas\n• `camp` — **Descanso y campamento**: lo que pasa el tiempo\n• `here` — **Aquí**: lo que se hace donde está el grupo\nLas acciones sin grupo quedan como están: las que mueven primero, el resto al final. Sin grupos, los botones son una sola lista, las que mueven primero.',
  },
  actions: {
    needs: 'Necesita',
    needsHelp:
      'Lo que la acción necesita antes de hacerse. Sin ello el botón sigue a la vista, desactivado, diciendo por qué, aunque se oculte cuando no se puede hacer: úsalo para lo que el jugador puede arreglar.\n• `acting: { exists: true }` — alguien elegido para actuar\n• `place.terrain: [forest, plains]` — solo donde esto puede funcionar',
    search: 'Buscar en las acciones (nombre, id, momento, paso…)',
    stepCount: 'Pasos: {count}',
    when: 'Solo si',
    unless: 'Salvo si',
    whenHelp:
      "Cuándo se puede hacer la acción (**Solo si**) o no (**Salvo si**), con condiciones como las de las tablas:\n• `trip.weather: storm` — el clima de hoy\n• `place.terrain: [forest, hills]` — la casilla donde está el grupo\n• `place.tags: shrine` — una etiqueta de esa casilla\n• `party.stats.fatigue: { lt: 2 }` — el grupo\n• `party.values.food: { gte: 1 }` — queda comida\n• `mutinous: true` — un valor del día\n• `time.moons.silver: full` — el calendario\n• `time.hour: { gte: 6, lt: 20 }` — solo de día, de 06:00 a 20:00; `time.part: night`, `time.tags: dark` — una parte del día del calendario, o sus etiquetas\n• `trip.visits: 1` — la primera vez aquí; `around.terrain: lake` — junto a un lago\n• `trip.doneToday: forage` — si hoy se buscó comida; `trip.marched: { gte: 6 }` — tras 6 horas de marcha\n• `trip.km: { gte: 100 }`, `trip.taken.camp: { gte: 7 }`, `trip.spent.party.values.food: { gte: 10 }` — lo que lleva hecho el viaje\n• `party.stats.fatigue: { lt: '{{party.stats.endurance}}' }` — una variable: comparado con otro valor (entre comillas)\n• `party.stats.wits: { gte: '{{1d20}}' }` — una tirada: la misma durante todo el momento\nCada valor por su **nombre completo**, que dice de dónde sale (`place.*`, `time.*`, `trip.*`, `system.*`, `world.*`, `party.*`): nunca lo tapa una característica con el mismo nombre\nSi no, su botón sale desactivado y dice por qué (o se oculta, con **Oculta si no se puede hacer**); la acción de la parada que no se puede hacer deja pasar el tiempo sin ella.",
    params: 'Parámetros',
    paramsHelp:
      "Lo que elige el jugador al hacerla (junto a su botón, una elección por cada uno), y lo que le da un paso `do:` o **Sigue por sí solo con**. Cada parámetro tiene sus **opciones** (la primera es la de por defecto, salvo que `default` diga otra); sus pasos y condiciones leen la elegida como `{{params.<id>}}`.\n• `until: { choices: [destination, place, 3] }` — hasta dónde va una marcha: con el paso `travel.move: '{{params.until}}'`\n• `pace: { choices: [steady, quick], default: steady }` — con **Solo si** `params.pace: quick` en un paso\nUna opción puede llevar un nombre que mostrar: `{ id: 3, name: Three cells }` (traducido en los locales del pack). Vacío: sin elecciones, solo el botón.\nCada parámetro es una fila: su id, su **Nombre**, sus **Opciones** como píldoras (arrastra una sobre otra para cambiar su orden: la primera es la de por defecto) y su **Por defecto** cuando no es la primera. **YAML** los escribe todos de una vez, para el nombre de una opción.\nO sus opciones **las da el viaje** al preguntarlo (**Por defecto** → _las que da el viaje_): `foe: { from: present.ids }` ofrece a los que están aquí ahora, `from: party.members` a los personajes del grupo, `from: place.connections.door.near` las puertas al alcance (las que tocan la casilla del grupo); si solo hay una, es esa y no se pregunta, y si no hay ninguna, una acción que lo pregunta primero no se ofrece; solo un paso `ask:` lo elige, y una clave puede nombrar al elegido entre corchetes: `characters[params.foe].values.health: -1`.",
    paramName: 'Nombre',
    paramChoices: 'Opciones',
    paramDefault: 'Por defecto',
    paramFirst: 'la primera',
    paramFrom: 'Las que da el viaje',
    paramListed: 'las que da el viaje',
    paramWritten: 'opciones escritas',
    paramNeedsChoice: 'Un parámetro necesita al menos una opción.',
    addParam: 'Añadir un parámetro',
    paramsRows: 'Filas',
    noParams: 'ninguno: solo el botón',
    group: 'Grupo',
    groupHelp:
      'El grupo de botones en el que se muestra durante un viaje (**Grupos de botones**, encima de las acciones): `groups.camp`. Ninguno: con las que mueven al principio si mueve, si no al final.',
    groupNone: 'ninguno',
    hide: 'Oculta si no se puede hacer',
    hideHelp:
      '**Sin marcar**: su botón siempre está, desactivado (diciendo por qué) mientras no se puede hacer, así los botones no cambian de sitio.\n**Marcada**: su botón solo aparece mientras se puede hacer. Para acciones que solo tienen sentido de vez en cuando:\n• un rito solo en un santuario con luna llena\n• convencer a los porteadores solo mientras se niegan a marchar',
    nothing: 'Cuando no se aplica nada',
    told: 'Se cuenta en un combate',
    toldHelp:
      'Cómo cuenta un combate un turno en que se hizo esta acción, con las palabras de tu sistema y lo que lee ya rellenado cuando acaban sus pasos (quién actúa, el enemigo elegido). Lo que hizo (daño, estados) se cuenta después por sí solo. Vacío: su nombre.\n• `{{acting.name}} golpea a {{characters[params.foe].name}}`\n• `{{acting.name}} retrocede con el arma en alto`',
    nothingHelp:
      'Lo que dice el diario cuando **no se aplica ninguna de sus comprobaciones** donde está el grupo; `{terrain}` es el terreno de la casilla.\n• `no hay nada que buscar en {terrain}` → «no hay nada que buscar en Colinas»\nVacío: una frase genérica. Una acción sin comprobaciones no dice nada más.',
    nothingPlaceholder: 'no hay nada que encontrar en {terrain}',
    steps: 'Qué hace',
    stepsHelp:
      'Lo que hace la acción, **un paso por tarjeta, en orden**: elige qué hace cada uno en su primera caja y rellena sus campos (cada uno se explica solo). Pulsa el título de una tarjeta para plegarla o abrirla; plegada, se lee en palabras (_Pasan 3 h_, _Hacer Marchar (until: place)_). Arrastra una por su asa (⠿) sobre otra para llevarla ahí, o usa ↑ y ↓.\n**Solo si** / **Salvo si** en un paso: solo ocurre cuando se cumplen, construidas en filas (qué lee · comparación · valor). Además de lo que ven las condiciones de la propia acción, ven:\n• `params.how` — los parámetros de la acción\n• `trip.below` es `food` — la comida llegó a su mínimo durante la acción (`trip.above`: a un máximo)\n• `trip.moment` es `trip.place-enter` — cuándo la hizo el sistema\n• `trip.doing` — la acción en curso\n**Editar como YAML** en una tarjeta muestra el paso como lo escribe el pack (`time: 180`, `do: actions.march, with: { until: place }`), para lo que el formulario no cubre; nada de lo escrito ahí se pierde por el formulario. Ahí un paso puede tener un `id` (`id: song`), que nombran sus traducciones.\nLas acciones que siguen a esta, y sus comprobaciones (Comprobaciones → **Cuándo**: esta acción), van primero.',
    on: 'Automática en',
    onHelp:
      '**Vacío**: la hace el jugador, con un botón.\nSi no, los **momentos en que la hace el propio sistema**, si se cumplen sus condiciones; entonces no es un botón, y va antes de las comprobaciones de ese momento:\n• una hora, p. ej. `06:00` — al dar esa hora\n• una parte del día del calendario, p. ej. `time.part.morning` — al empezar\n• `trip.place-enter` — al entrar en cada casilla\n• `time.day-end` — al acabar cada día, se acampe o no\n• una acción, p. ej. `actions.camp` — justo al empezar esa acción\n• el final de una acción, p. ej. `actions.forage.done` — cuando acaban sus pasos\n• una comprobación, p. ej. `checks.WEATHER` — justo después de resolverse (tras **Continuar**, si pausó), antes de las siguientes comprobaciones de su momento, que ven lo que cambió esta acción: el clima de hoy recién tirado, por ejemplo\n• un reloj de progreso al llenarse, p. ej. `world.clocks.the-threat.full` — en cuanto acaba el paso que lo llenó, o al momento si se llena a mano o en otra aplicación (allí, en el siguiente paso del viaje); uno hecho a mano se nombra por su nombre en minúsculas con guiones\n• `world.turn` — tras un turno del mundo de la campaña (los turnos de sus facciones), lo traiga lo que lo traiga: el tiempo que avanza, una mano en el panel Mundo o un paso `do: world.turn`; en el siguiente paso del viaje\n• los momentos de un combate, `encounter.start`, `encounter.round`, `encounter.turn`, `encounter.end` — en un combate por turnos, al empezar, al empezar cada asalto y cada turno, al acabar\n• `present.leave` — cuando se va uno de los presentes (caído por una condición de su hoja que lo hace irse, quitado por un efecto o dejado atrás), actuando él: su botín, por ejemplo (`acting.tags`, `acting.conditions`)\nVarios, cada uno una pastilla (Intro o una coma lo añade): `06:00` y `trip.place-enter`. Sus condiciones ven cuál es como `trip.moment` (`when: { trip.moment: trip.place-enter }`).\nEjemplos:\n• comer al acabar cada día: `time.day-end`\n• los porteadores refunfuñan por la mañana tras un día de hambre: `time.part.morning` (o `06:00`) con **Solo si** `yesterday.hungry: true`',
    onButton: 'nada: un botón para el jugador',
    follows: 'Justo después de',
    followsHelp:
      '**Vacío**: su botón está siempre que se cumplan sus condiciones.\nSi no, las acciones a las que **sigue**: solo se ofrece justo después de una de ellas, como quien la hizo y con lo que eligió (un parámetro del mismo nombre, por ejemplo el enemigo al que golpeó). Es una opción junto a lo que hizo esa acción, nunca una pregunta que la detenga: el juego sigue, y se sigue ofreciendo hasta que el jugador hace otra cosa (otra acción, **Siguiente**). En un combate no gasta turno.\nEjemplos:\n• `actions.strike` — más daño a un precio cuando un golpe acierta, con **Solo si** un valor que dejó el golpe\n• `actions.search` — llevarse lo encontrado, justo después de buscar',
    followsNone: 'nada: siempre que se pueda',
    paramMost: 'Como mucho',
    paramOne: 'solo uno',
    paramLeast: 'Al menos',
    paramOptional: 'Siempre se pregunta, con Nada',
    paramOptionalHelp:
      '**Marcado**: su paso siempre pregunta, aunque solo haya uno en la lista (sin marcar, uno solo se toma sin preguntar), y ofrece además **Nada**, que deja la acción ahí: los pasos que siguen no se hacen. Para una elección en la que el jugador puede no querer ninguna.\n• qué comprar a un mercader: si solo hay una cosa que se pueda pagar, no se compra sin preguntar\n• qué vender: **Nada** y te vas',
    paramMeet: 'Puede venir alguien nuevo',
    paramMeetHelp:
      'Para a quién, entre los presentes (`from: present.…`). **Marcada**: al preguntarlo su paso, el jugador puede traer además a alguien nuevo como respuesta (**＋ Alguien nuevo**): creado entonces con una de las plantillas del sistema, con nombre y cambios antes de llegar, o un personaje del plantel. Su paso se pregunta aunque no haya nadie, o solo uno, y la acción está abierta sin nadie aquí.\n• `foe: { from: present.fighters.ids, meet: true }` — contra quién es un combate: uno de aquí, o alguien nuevo',
    paramDetail: 'Junto a cada opción',
    paramDetailHelp:
      'Un texto que se muestra junto a cada opción al preguntarla, leído para cada una como `candidate`: lo que cuesta, lo que da. Sus traducciones son las del pack, como su nombre.\n• `{{items.gear[candidate].price}} de plata` — una entrada de un catálogo, por su id: su precio\n• `{{characters[params.trader].items[candidate].price}} monedas` — lo que lleva alguien que está aquí\n• `{{floor(acting.items[candidate].price / 2)}} de plata` — la mitad del precio de lo que llevas\nVacío: solo el nombre.',
    paramMostHelp:
      "Cuántos puede elegir el jugador cuando un paso lo **pregunta**. Vacío: solo uno. Con un número, varios: cada uno se marca o se desmarca con un clic, y luego **Continuar**; un paso **Por cada** uno recorre los elegidos, y las condiciones los leen como una lista.\n• `2` — hasta dos\n• `'{{ceil(acting.values.level / 2)}}'` — hasta la mitad del nivel de quien actúa, redondeando hacia arriba\n**Al menos** es cuántos hay que elegir (vacío: uno; `0`: vale ninguno). Si no hay más que esos entre los que elegir, se toman todos sin preguntar.",
    paramWhere: 'Solo los que',
    paramWhereHelp:
      "Una condición sobre cada uno de los que lista el viaje (o cada una de sus propias opciones): solo se ofrecen aquellos para los que se cumple, o se tira por ellos con **Por cada** (si no queda ninguno, no se pregunta nada). Cada uno se lee como `candidate`; una entrada de un catálogo (`items.<catálogo>`), también como `item.*` (sus `item.tags`, `item.id`, sus números), y una entrada cuyo propio **Requiere** no se cumple para quien actúa nunca se ofrece.\n• `characters[candidate].values.health` al menos `1` — solo los que siguen en pie\n• `item.tags` `knack` — solo las mañas del catálogo\n• `item.tier` como mucho `'{{acting.values.rank}}'` — solo las de un nivel al que ha llegado\nVacío: todos los listados.",
    forEachHelp:
      'Se juega en sus momentos una vez por cada miembro, uno tras otro, cada uno como `acting`, en lugar de una vez con quien actúe entonces; su propio **Cuándo** se lee para cada uno, así que puede llegar solo a algunos. Sin momento es un botón, y se juega una vez.\n• **Cuándo** `encounter.end` — tras un combate, se revisa la armadura de cada miembro (`acting.places.body.keys`)\n• con **Cuándo** `acting.values.health` al menos `1` — solo los que siguen en pie',
    onAfter: 'Tras: {action}',
    step: 'Paso',
    badStep:
      "Un paso hace una cosa: time: 60, travel.move: destination, travel.speed: 0.5, travel.advance: 1, travel.mode: modes.<forma>, effects: { … }, set: { … }, do: <acción> (y su with: { … }), roll: checks.<comprobación> (y su each: params.<…>, que también pueden llevar effects y do), say: <texto>, pause: true, ask: <parámetro> o wait: { … } con limit: '18:00'.",
    up: 'Subir',
    down: 'Bajar',
    reading: {
      button: 'Con su botón',
      byItself: 'Por sí sola ({moments})',
      oncePerDay: 'una vez al día',
      follows: 'justo después de {actions}',
      choosing: 'eligiendo {params}',
      grouped: 'una condición con grupos (mira su campo, abajo)',
      more: '…y {count} más',
    },
    noSteps: 'Sin pasos: no hace nada salvo tirar sus comprobaciones.',
    addStep: 'Añadir un paso',
    add: 'Añadir una acción',
  },
  steps: {
    kind: 'Qué hace',
    kindHelp:
      'Lo que hace este paso: una cosa, elegida aquí; sus campos cambian con ella.\n• **Pasar el tiempo** — minutos, o hasta una hora o una parte del día\n• **Moverse** — por la ruta mientras pasa el tiempo\n• **Cambiar la velocidad**, **Avanzar casillas**, **Cambiar la forma de viajar** — el resto del movimiento del viaje\n• **Cambiar valores** — el grupo, sus personajes, facciones, relojes\n• **Dar un valor del día** — uno que declara el sistema\n• **Hacer otra acción**, **Tirar una comprobación o una tabla** — las del propio sistema, o las del Oráculo\n• **Decir**, **Pausar**, **Preguntar al jugador** — hablarle al jugador\n• **Esperar algo** — pasa el tiempo hasta que se cumple una condición\nCambiarlo conserva las condiciones del paso.',
    kinds: {
      time: 'Pasar el tiempo',
      'travel-move': 'Moverse',
      'travel-speed': 'Cambiar la velocidad',
      'travel-advance': 'Avanzar casillas',
      'travel-mode': 'Cambiar la forma de viajar',
      effects: 'Cambiar valores',
      set: 'Dar un valor del día',
      do: 'Hacer otra acción, o un turno del mundo',
      roll: 'Tirar una comprobación o una tabla',
      say: 'Decir',
      pause: 'Pausar',
      ask: 'Preguntar al jugador',
      wait: 'Esperar algo',
      reroll: 'Repetir una tirada',
    },
    fields: {
      time: 'Cuánto, o hasta cuándo',
      'travel-move': 'Hasta dónde',
      'travel-speed': 'Velocidad',
      'travel-advance': 'Cuántos',
      'travel-mode': 'Forma de viajar',
      effects: 'Cambios',
      set: 'Valores del día',
      do: 'Acción',
      with: 'Con',
      roll: 'Qué tira',
      say: 'Texto',
      pause: 'Por qué (opcional)',
      ask: 'Parámetro',
      wait: 'Hasta que',
      reroll: 'Qué dados',
      limit: 'Como mucho hasta',
      each: 'Por cada',
      by: 'Lo hace',
    },
    help: {
      time: "Minutos que pasan, o hasta cuándo pasa el tiempo, viviendo todo lo que hay por el camino (las comprobaciones y acciones de cada momento, el final del día):\n• `180` — tres horas\n• `'14:00'` — hasta que el reloj vuelva a dar las 14:00\n• `time.part.morning` — hasta que vuelva a empezar esa parte del día del calendario",
      'travel-move':
        "Hasta dónde se mueve el grupo por su ruta, minuto a minuto, mientras se cumplen el **Solo si** / **Salvo si** de la acción (una marcha de día se para al caer la noche):\n• `destination` — hasta el final de la ruta\n• `place` — el siguiente lugar\n• `3` — tres casillas\n• `'{{params.until}}'` — lo que diga el parámetro de la acción\nUna comprobación que necesita al jugador la para por el camino; **Seguir** sigue con ella.",
      'travel-speed':
        'A qué velocidad va el resto del movimiento de hoy, multiplicada por la del clima:\n• `0.5` — a mitad de velocidad\n• `1.5` — más rápido\n• `0` — hoy ya no se mueve más',
      'travel-advance':
        "Casillas (o tramos de un camino) que avanza el grupo por su ruta de golpe, sin que pase el tiempo: progreso por movimientos en vez de marchas.\n• `1` — una casilla\n• `'{{party.stats.rank}}'` — tantos como diga un valor",
      'travel-mode':
        "La forma de viajar desde ahora, si se puede elegir en ese momento (se cumplen sus propias condiciones y nada la bloquea); si no, no cambia nada. Con destino, la ruta se vuelve a planear para ella.\n• `modes.boat` — una de las formas del sistema\n• `'{{params.by}}'` — lo que diga el parámetro de la acción",
      effects:
        'Lo que cambia, una fila por cosa: un número suma o resta.\n• `party.stats.fatigue` · `1` — suma 1\n• `party.values.food` · `-1` — resta 1\n• `party.stats.fatigue` · `=0` — lo fija\n• `party.items.ration` · `-{{party.stats.mouths}}` — tanto como otro valor\n• `party.members.values.health` · `1`, `acting.conditions.wounded` · `false` — sus personajes\nUn cambio que pasa del **Mín** o el **Máx** de un valor se queda ahí, y los pasos siguientes ven `trip.below` / `trip.above`.',
      set: 'Valores del día que declara el sistema (**Reglas → Valores del día**), una fila por valor; duran hasta que acaba el día.\n• `lost` · `true`\n• `ferry` · `true` — lo que puede esperar un paso **Esperar algo**',
      do: 'Otra acción del sistema, que se hace ahora si se cumplen sus condiciones (si no, no pasa nada). **Con** le da sus parámetros; vacío, cada uno toma el suyo por defecto.\n• **Marchar**, con **until** `place` — un lugar de marcha\n• una marcha forzada: **Cambiar la velocidad** `1.5`, y luego **Hacer otra acción** Marchar\nO **Un turno del mundo** (`do: world.turn`): en una campaña, sus facciones juegan su turno ahora y el mundo reacciona, como con un turno que toca al avanzar el tiempo; el diario dice qué hicieron. Sin una campaña cuyo sistema declare facciones no pasa nada, y el diario lo dice.\n• noticias llevadas a un fuerte: **Decir** `La guarnición se entera de las incursiones.`, y luego **Un turno del mundo**',
      roll: 'Lo que se tira ahora; los pasos siguientes esperan su resultado y lo ven (los `today.<valor>` que da), y a **Continuar** si pausa:\n• una comprobación del sistema (**Comprobaciones**), sea cual sea su **Cuándo**\n• una tabla, oráculo, generador o mazo de los packs del sistema, p. ej. `table.ruins`: sin comprobación alrededor, su resultado en el diario con su nombre, sus valores y cambios llegan al viaje, y una entrada con pausa lo detiene',
      say: 'Una línea propia del sistema en el diario. Los valores que lleve se leen en ese momento:\n• `Los porteadores cantan mientras caminan.`\n• `Al otro lado, con {{party.values.food}} de comida.`',
      pause:
        'El viaje espera aquí hasta que el jugador pulse **Continuar**, y luego sigue con el resto. Vacío: solo espera; con un texto, la caja de espera y el diario lo dicen (`La barca está en la otra orilla.`).',
      ask: 'El viaje espera a que el jugador elija uno de los **Parámetros** de esta acción, con un botón por opción; los pasos siguientes leen la respuesta, p. ej. **Solo si** `params.how` es `swim`.',
      wait: 'Pasa el tiempo hasta que se cumple esta condición, minuto a minuto, viviendo los momentos del camino. Si ya se cumple, no pasa el tiempo.\n• `today.ferry` es `true` — lo da una acción a mediodía\n• `time.part` es uno de `afternoon, evening`',
      each: "Lo hace (una tirada, un cambio u otra acción) una vez por cada opción que tenga ahora un parámetro: las que eligió el jugador, si elige varias (**Como mucho**), las que **lista el viaje**, o sus propias opciones (las que deja su **Solo los que**), con ese parámetro valiendo cada una por turno (se lee como `params.<id>`); si no queda ninguna, no se hace nada. Vacío: una vez.\n• **skill**, sus opciones las habilidades y **Solo los que** `acting.conditions` `'{{candidate}}'` — una vez por cada habilidad marcada (un estado que se llama como la habilidad)\n• **piece** listado por `acting.places.body.keys`, tirando `table.wear` — una vez por cada objeto llevado en el cuerpo, y sus efectos nombran ese como `acting.items[params.piece].wear: -1`\n• **foe** listado por `present.ids` — una vez por cada uno de los que están aquí\n• **clock** listado por `world.clocks.ids`, haciendo la acción `advance-clock` con su **clock** como **el de cada vuelta** — esa acción una vez por cada reloj de progreso del mundo, preguntando lo que pregunte cada vez",
      by: "Quién hace esa acción en lugar de quien actúa ahora: se juega con él actuando (`acting.*` es él, sus tiradas y lo que hacen son suyas), y después sigue quien actuaba. Vacío: quien actúa.\n• `roles.guide` — quien tenga ese papel de viaje (**Comprobaciones → Roles de viaje**)\n• `params.healer` — el que eligió el parámetro de esta acción (listado `from: party.members`)\n• `characters.kael` — un personaje por su id\n• `'{{roles.lookout.id}}'` — una variable que da un id\nSi no hay nadie (un papel vacío), la acción no se hace, y el diario lo dice.",
      reroll:
        "Repite una de las tiradas del último paso del viaje, el resto del paso jugado otra vez tal como salió, y luego los pasos que lo siguen (lo que cuesta) los paga aquel de quien era la tirada. Solo pueden ir después de él (lo que cuesta) o antes (lo que da a la tirada que se vuelve a jugar, hecho antes de jugar el paso otra vez: `acting.values.bonus: 2`, una bonificación) **Cambiar**, **Fijar un valor del día** y **Decir**; la acción se ofrece bajo las tiradas, nunca como botón, y no gasta turno. Su **Solo si** lee la tirada: `roll.who`, `roll.success`, `roll.total`, `roll.table`, `roll.tags`, `roll.entry`, `roll.field`, `roll.check`, `roll.byHand`, `roll.again`.\n• **Toda la tirada** — todos los dados otra vez\n• **Los dados que elija el jugador** — los demás se quedan como salieron; cualquier dado de las tiradas de la misma prueba, a la vez\n• **Solo si** `roll.who` es `'{{acting.id}}'` — solo las tiradas propias\n• **Solo si** `roll.success` es `false` — solo una tirada fallida\n• **Solo si** `roll.again` es `0` — cada tirada una sola vez\n• **Solo si** `roll.entry` es `broke` — solo una tirada que cayó en esa fila\nUna tirada dada a mano se repite a mano: el paso vuelve a donde la pidió.",
      limit:
        "Lo máximo que espera, escrito como en **Pasar el tiempo**:\n• `60` — minutos desde ahora\n• `'18:00'`\n• `time.part.night`",
    },
    by: {
      acting: 'quien actúa',
    },
    each: {
      once: 'una vez',
    },
    with: {
      default: 'el de por defecto',
      inTurn: '{name}: el de cada vuelta',
      none: 'Esta acción no tiene parámetros.',
    },
    pairs: {
      key: 'Qué cambia',
    },
    noChoice: '— elige —',
    rerollDice: { all: 'Toda la tirada', chosen: 'Los dados que elija el jugador' },
    noParams: 'Esta acción no tiene parámetros que preguntar: declara uno antes en **Parámetros**.',
    open: 'Mostrar este paso',
    close: 'Plegar este paso',
    drag: 'Arrastra para mover este paso',
    yaml: 'Editar como YAML',
    form: 'Editar como formulario',
    unknown: 'Este paso no hace una sola cosa que el viaje conozca: arréglalo como YAML.',
    partBegins: 'que empiece {part}',
    onlyWhen: 'solo si {condition}',
    notWhen: 'salvo si {condition}',
    say: {
      time: 'Pasan {time}',
      timeUntil: 'Pasa el tiempo hasta {time}',
      moveDestination: 'Moverse hasta el destino',
      moveHex: 'Moverse una casilla',
      moveHexes: 'Moverse {count} casillas',
      move: 'Moverse: {value}',
      speed: 'Velocidad ×{value} el resto del día',
      advance: 'Avanzar {value} por la ruta',
      mode: 'Viajar: {mode}',
      effects: 'Cambia: {changes}',
      effectsEach: 'Cambia, por cada {param}: {changes}',
      cleared: '{name} (ya no)',
      set: 'Da: {values}',
      do: 'Hacer {action}',
      doWith: 'Hacer {action} ({with})',
      doBy: '{taken}, lo hace {by}',
      doWorldTurn: 'Traer un turno del mundo',
      roll: 'Tirar {check}',
      rollEach: 'Tirar {check} por cada {param}',
      say: 'Decir «{text}»',
      pause: 'Pausar hasta Continuar',
      pauseText: 'Pausar: «{text}»',
      ask: 'Preguntar: {param}',
      wait: 'Esperar a que {condition} (como mucho {limit})',
      reroll: 'Repetir una de las últimas tiradas',
      rerollChosen: 'Repetir los dados que elija el jugador',
      unknown: 'Paso desconocido: {step}',
    },
  },
  kinds: vocabulary.es.kinds,
  checks: {
    search: 'Buscar en las comprobaciones (nombre, evento, momento, tabla…)',
    paused: 'pausa',
    title: 'Comprobaciones',
    help: 'Qué se tira por el camino, cuándo y en qué tabla. Una comprobación sin tabla solo se apunta en el diario (con sus **Cambios**); solo **Pausar después** detiene el viaje.\nSu orden cuenta: las comprobaciones de un momento llegan una a una en este orden, y cada una ve lo que pusieron las anteriores (primero el clima, luego lo que lo lee). Arrastra una ficha por su asa (⠿) sobre otra, o ↑ ↓, para cambiarlo.',
    event: 'Comprobación',
    name: 'Nombre',
    nameHelp:
      'Lo que leen los jugadores en el panel del viaje y el diario en lugar del id del evento:\n• `NAVIGATION_CHECK_REQUIRED` → _Perderse_\n• `HUNGER_CHECK_REQUIRED` → _Hambre_\nEsta caja lo edita en el idioma actual: el del pack, o su fichero de traducción si la interfaz está en otro.',
    at: 'Cuándo',
    atOptions: {
      'hex-enter': 'Al entrar en una casilla',
      camp: 'Al acampar',
      'day-end': 'Al final del día',
    },
    atNone: 'solo cuando un paso la tira',
    atPart: 'Al empezar {part}',
    atClock: 'A las {clock}',
    atFull: 'Al llenarse {clock}',
    atDone: 'Al acabar {action}',
    atCheck: 'Tras la comprobación {check}',
    atHelp:
      'Cuándo se tira:\n• una hora, p. ej. `06:00` — al dar esa hora, marchando, esperando o durmiendo\n• una parte del día del calendario, p. ej. `time.part.morning` — al empezar\n• `trip.place-enter` — al entrar en cada casilla\n• `time.day-end` — al acabar cada día (tras las acciones day-end del sistema)\n• una acción, p. ej. `actions.camp` o `actions.forage` — cuando el grupo la hace, antes de sus pasos (que la esperan)\n• el final de una acción, p. ej. `actions.forage.done` — cuando acaban sus pasos (tras tres horas buscando comida, por ejemplo)\n• otra comprobación, p. ej. `checks.WEATHER` — justo después de resolverse\n• un reloj de progreso al llenarse, p. ej. `world.clocks.the-threat.full` — lo llene lo que lo llene: el viaje, el turno de una facción o una mano en el panel Mundo; uno hecho a mano se nombra por su nombre en minúsculas con guiones\n• `world.turn` — tras un turno del mundo de la campaña (los turnos de sus facciones), lo traiga lo que lo traiga, en el siguiente paso del viaje\n• los momentos de un combate, `encounter.start`, `encounter.round`, `encounter.turn`, `encounter.end` — en un combate por turnos, al empezar, al empezar cada asalto y cada turno, al acabar\n• `present.leave` — cuando se va uno de los presentes (caído por una condición de su hoja que lo hace irse, quitado por un efecto o dejado atrás), actuando él: su botín, por ejemplo (`acting.tags`, `acting.conditions`)\nVarios, cada uno una pastilla (Intro o una coma lo añade): `trip.place-enter` y `actions.rest`. Sus condiciones y su tabla ven cuál es como `trip.moment` (`when: { trip.moment: actions.rest }`).\nVacío: solo cuando la tira un paso de una acción (`roll: checks.<su evento>`).',
    atAction: 'Acción: {action}',
    when: 'Solo si',
    unless: 'Salvo si',
    conditionHelp:
      "Cuándo se tira la comprobación (**Solo si**) o se salta (**Salvo si**), con condiciones como las de las tablas, una fila cada una (qué lee · comparación · valor), o como YAML:\n• `place.terrain: forest` — la casilla\n• `place.tags: landmark` — una etiqueta de la casilla\n• `trip.connections: [road, river]` — el camino o río del paso\n• `place.danger: { gte: 2 }` — un valor de la casilla o de su región\n• `time.season: winter`, `trip.weather: storm` — el momento\n• `time.hour: { gte: 20 }` — desde las 20:00; `time.watch: 3` — la tercera guardia\n• `time.meal: elevenses`, `time.tags: dark` — una parte del día del calendario, o sus etiquetas\n• `from.terrain: forest` — saliendo de un bosque; `trip.visits: { gte: 2 }` — de vuelta\n• `world.clocks.the-flood: { gte: 4 }` — un reloj del reloj del mundo; `world.events: market-day` — el evento de hoy\n• `danger: { gt: '{{party.stats.stealth}}' }` — una variable: comparado con otro valor\n• `party.stats.wits: { gte: '{{1d20}}' }` — una tirada bajo una característica\nCada valor por su **nombre completo**, que dice de dónde sale (`place.*`, `time.*`, `trip.*`, `system.*`, `world.*`, `party.*`): nunca lo tapa una característica con el mismo nombre\n• `party.values.food: { lt: 1 }` — el grupo\n• `acting.values.survival: { gte: 2 }`, `characters.kael.conditions: wounded`, `party.members: kael` — sus personajes, cuando el sistema tiene hoja\n• `trip.below: party.values.food` — la comida llegó hoy a su mínimo (en `time.day-end`)\n• `trip.moment: actions.rest` — cuál de sus momentos es (si tiene varios)\n• `any: [{ place.terrain: forest }, { danger: { gte: 3 } }]` — cualquiera de los dos\nSe leen justo antes de tirar la comprobación: las de un mismo momento llegan una a una, en el orden de la lista, y cada una ve lo que fijaron las anteriores (al alba, después de la del clima, `trip.weather: storm` es el de hoy)",
    always: 'siempre',
    never: 'nunca',
    resolve: 'Se tira en',
    resolveHelp:
      'La tabla, oráculo, generador o mazo que la resuelve. Su resultado va al diario, y sus valores `set` y `effects` llegan al viaje.\n• `table.getting-lost` — pone `lost: true` con una mala tirada\n• `oracle.ford` — un oráculo, con su entrada desde el contexto de la comprobación\n• un modelo de clima — el clima del día con inercia\n• **sin tabla** — solo se apunta en el diario, con sus **Cambios**; marca **Pausar después** para resolverla a mano',
    weatherModels: 'Clima con inercia',
    weatherModel: 'Modelo de clima: {model}',
    waits: '— sin tabla —',
    effects: 'Cambios',
    effectsHelp:
      'Lo que cambia la propia comprobación cuando sale, con o sin tabla, una fila cada cosa (qué cambia · valor): un número suma o resta.\n• `party.stats.fatigue` · `1` — suma 1\n• `party.values.food` · `-1` — quita 1\n• `party.stats.fatigue` · `=0` — lo fija\n• `party.items.ration` · `-{{party.stats.mouths}}` — tantos como dice otro valor (una variable)\n• `party.members.values.health` · `-1`, `acting.conditions.wounded` · `true` — sus personajes (todos, el que actúa)\nEs como un sistema escribe sus reglas como datos, p. ej. un día sin comida suficiente: **Cuándo** `time.day-end`, **Solo si** `trip.below: party.values.food`, **Cambios** `party.stats.fatigue: 1`.',
    pause: 'Pausar después',
    pauseHelp:
      'El viaje **se detiene** cuando sale esta comprobación (tras tirarla, si algo la resuelve) y espera a que pulses **Continuar**: tiempo para describir el lugar, escribir lore o decidir algo. Es lo único que hace que una comprobación detenga el viaje: sin ello, una sin tabla solo se apunta en el diario.\n• un santuario encontrado por el camino, tirado en su tabla\n• un hito que describir, sin tabla\nUna entrada de tabla también puede pausar, solo cuando sale (`pause: true` en la entrada).',
    context: 'Contexto extra',
    contextKey: 'Qué ve la tabla',
    contextHelp:
      'Valores que la tabla ve **solo en esta comprobación**, una fila cada uno (qué ve la tabla · valor):\n• `timeOfDay` · `night` — un encuentro nocturno tirado en la tabla de día\n• `danger` · `3` — como si la casilla fuera más peligrosa',
    none: 'Sin comprobaciones: los viajes solo pasan el tiempo y hacen lo que hagan sus acciones.',
    add: 'Añadir una comprobación',
    orphans: 'Tablas asociadas a comprobaciones que estas reglas no tienen: {events}.',
    removeOrphans: 'Quitarlas',
    stats: 'Características del grupo',
    statsHelp:
      'Números del grupo que pueden usar las tablas, editados durante el viaje:\n• `survival` — en una tirada: `1d6 + {{party.stats.survival}}`\n• `morale` — en una condición: `party.stats.morale: { lte: 1 }`\n• `fatigue` — lo cambian los efectos: `party.stats.fatigue: 1`',
    statName: 'Nombre',
    statDescription: 'Descripción',
    statDefault: 'Empieza en',
    noStats: 'Sin características del grupo.',
    addStat: 'Añadir una característica',
    statFrom: 'De las hojas',
    statFromHelp:
      'Con personajes en el grupo, la característica sale de las suyas (y los efectos sobre ella se sobrescriben); sin ellos, se guarda como cualquier otra. Una de:\n• `max: survival` — la mejor Supervivencia entre ellos\n• `min: stealth` — la peor\n• `sum: strength` — la de todos juntos\n• `count: true` — cuántos son\n• `pick: charisma` — el que elija el jugador para tirar en el viaje (el mejor por defecto)\nAñade `when` / `unless` para contar solo a algunos, y `none` para cuando no cuenta nadie:\n• `count: true, unless: { conditions: wounded }` — los que no están heridos\n• `max: wits, when: { values.health: { gt: 0 } }, none: 0` — la mejor de los que siguen en pie\nNecesita una hoja (la pestaña **Hoja**).\nO un valor de la hoja del propio grupo, siempre: la característica es ese valor, y los efectos sobre ella cambian la hoja:\n• `party: morale` — la Moral de la hoja de grupo',
    statFromNone: 'la guarda el grupo',
    roles: 'Roles de viaje',
    reads: 'Otros valores que lee',
    readsHelp:
      'Nombres para otros valores que leen sus tablas, que aparecen en el panel de tirada y en el mapa (`reads`).\n• `danger` · **Peligro**: un valor de una casilla o región\n• `token.guards` · **Guardias**: un valor de lo que hay allí',
    rolesHelp:
      'Tareas que asumen los personajes del grupo durante el viaje (guiar, montar guardia, buscar comida…), al estilo de Forbidden Lands: en un viaje, cada rol se le da a un personaje, y las comprobaciones, tablas y acciones del sistema leen a quien lo tiene y le cambian cosas:\n• `roles.guide.values.pathfinding: { gte: 2 }` — el guía es lo bastante bueno\n• `modeWhen: { roll-modes.advantage: { roles.lookout.values.stealth: { gte: 2 } } }` — una tabla tirada con ventaja\n• `roles.lookout.values.health: -1` — un efecto sobre el vigía\nNecesita una hoja.',
    roleName: 'Nombre',
  },
  edit: {
    readOnly:
      'Este sistema viene incluido y es de solo lectura: Duplicar crea uno vuestro para cambiarlo.',
    editedCopy: 'Tu copia editada de un sistema incluido: sustituye al incluido en este navegador.',
    updatedTip:
      'La versión incluida de este sistema ha cambiado desde que hiciste tu copia: ábrelo para coger o conservar cada cambio.',
    confirmRevert:
      '¿Descartar tus cambios en este sistema y volver a la versión incluida? (↶ lo deshace.)',
    dependency:
      'De {pack}, un pack que trae este sistema: aquí es de solo lectura, porque lo comparten todos los sistemas que lo traen. Para cambiarlo en este sistema, haz el tuyo en el pack del sistema.',
    duplicate: 'Duplicar',
    duplicateName: '{name} (copia)',
    duplicateHelp:
      'Crea a partir de este un sistema vuestro, independiente de él: un pack nuevo con todo lo que tiene el pack de este (sus reglas, sus partes, sus tablas, sus traducciones), llamado _… (copia)_ (se renombra en su **Resumen**), para cambiarlo a vuestro gusto. El original nunca cambia, sea incluido o vuestro.\n• A partir de las **Reglas genéricas**: una base sencilla sobre la que montar vuestro juego\n• A partir de una ambientación incluida: sus reglas, para ajustarlas a vuestra mesa\nSus mapas de ejemplo no vienen (nombran el sistema original); lo que trae de otros packs (las tablas de Core) sigue siendo de ellos.',
    more: 'Más',
    delete: 'Borrar este sistema',
    confirmDelete:
      '¿Borrar «{name}»? Se va con él todo su pack ({pack}), con cada tabla y parte que tenga. Los mapas, viajes y campañas jugados con él conservan su estado, pero se juegan sin él. (↶ lo deshace.)',
    staleCopy:
      'Este sistema usa tu copia de «{pack}», y el «{pack}» incluido ha cambiado desde que la hiciste. Tu copia sustituye entero al pack incluido, así que lo que trae el nuevo (una tabla que este sistema nombra…) falta hasta que lo cojas:',
    staleTip:
      'Un pack que usa este sistema es tu copia de un pack incluido que ha cambiado desde entonces: ábrelo para coger o conservar cada cambio.',
    playInTravel: 'Jugarlo en Viajes →',
  },
  try: {
    intro:
      'Un viaje sin mapa para probar el sistema mientras lo haces: describe un camino casilla a casilla y recórrelo. Juega las reglas tal como están ahora, así que un cambio en otra pestaña cuenta desde el siguiente paso; **Nuevo viaje** empieza de nuevo con los cambios también en el primer día. Estos viajes de prueba se guardan aparte de los de la aplicación Viajes.',
  },
  uses: {
    title: 'Usado en',
    help: 'Dónde se usa esto en los packs del sistema: las acciones y comprobaciones de las reglas de viaje, los bindings, las hojas, los relojes y facciones, y las tablas, oráculos, generadores y mazos. Cada sitio dice si lo **lee** (una condición, un `{{…}}`), lo **cambia** (efectos), lo **fija** (`set`), **sale de** él (el `from` de una característica) o lo **nombra** (`do: actions.march`, `blocks: [modes.horse]`, `roll: table.ruins`, la tabla siguiente de una entrada).\n• El número es en cuántos sitios se usa; púlsalo para verlos debajo de la fila, cada uno con un enlace a donde se edita (las tablas se abren en el Oráculo).\n• **–** quiere decir que nada lo usa aún: a menudo está bien (un valor que lee el jugador), a veces es un error (una característica que no lee ninguna tabla, un nombre escrito de otra manera).\nNo se listan lo que da el mapa (los valores propios de una casilla) ni lo que los motores leen por su cuenta.',
    count: 'Se usa en {n} sitios',
    find: 'Buscar un nombre',
    findHelp:
      'Todos los sitios de los packs del sistema que leen, cambian o fijan un nombre, tal como está escrito o por su nombre completo: también las tablas, que ninguna otra pestaña enseña.\n• `pathfinding` — un valor de la hoja de los personajes\n• `party.stats.morale` — una característica del grupo por su nombre completo; también la encuentra donde está escrito en corto (`morale`)\n• `roles.guide` — todo lo que se lee de quien tiene un rol\n• `today.lost` — un valor del día\nUn nombre que nada del sistema declara suele ser una errata: lo dice, con los nombres a los que se parece.',
    findPlaceholder: 'pathfinding, party.stats.morale…',
    nothing: 'Nada de este sistema lo usa.',
    undeclared: 'Nada de este sistema lo declara, y los motores no lo dan: ¿una errata?',
    close: 'Nombres parecidos: {names}',
  },
  yaml: { line: 'línea {line}' },
  terrains: vocabulary.es.terrains,
  terrainGroups: vocabulary.es.terrainGroups,
  connectionKinds: vocabulary.es.pathKinds,
  storage: {
    full: 'El almacenamiento del navegador está lleno: exporta tus packs para no perderlos.',
  },
}
