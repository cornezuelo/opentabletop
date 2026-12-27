# Editar

**Editar** (en **Cómo funciona**, en la página de una definición) abre un formulario sobre el fichero YAML: solo cambia lo que tocas y conserva los comentarios y el orden. Los packs incluidos son de solo lectura: haz una copia primero.

## Una tabla tuya

**Nuevo ▾** en la cabecera hace una **Tabla**, un **Oráculo**, un **Generador** o un **Mazo**: ponle un nombre (una tabla también se puede hacer a partir de un texto pegado, una lista numerada copiada de un PDF, por ejemplo) y se abre en su pestaña **Editar**, lista para rellenarla y tirarla desde **Tirar**, con sus resultados de ejemplo (_Primer resultado_…) escritos en el idioma base del pack. Va al pack abierto, si es tuyo, o a otro tuyo que elijas. Si aún no tienes ningún pack, se crea uno para ella, _Mis tablas_, y lo siguiente que hagas irá ahí también; cámbiale el nombre, expórtalo o haz más en la [aplicación Packs](../packs/22-packs.md), donde se hacen los packs enteros y los sistemas.

**↶ ↷** en la cabecera (o <kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Ctrl</kbd>+<kbd>Mayús</kbd>+<kbd>Z</kbd> o <kbd>Ctrl</kbd>+<kbd>Y</kbd> fuera de las cajas de texto) deshacen y rehacen cambios en tus packs: ediciones de formularios, definiciones nuevas y borradas, ficheros y packs. Escribir en el editor YAML cuenta como un cambio por pausa; dentro del editor, <kbd>Ctrl</kbd>+<kbd>Z</kbd> deshace el propio texto. El historial dura mientras la página está abierta.

## Cualquier definición

Nombre, descripción, **Etiquetas** (palabras que la clasifican, las que elija el pack: `encounters`, `names`, `rules` para lo que tiran las propias reglas del sistema; el **Filtrar** de la lista las muestra u oculta, mira [Primeros pasos](01-getting-started.md)) y, en tablas y oráculos, los **dados** (`1d6`, `2d6`, `d66`, `d%`, `1d6 + {{modifier}}`… vacío = elegir por peso) y sus **modos de tirada**: por cada modo que declara su sistema (ventaja…), si se ofrece al tirar a mano y, en **solo cuando**, la condición que lo aplica solo (`party.stats.explorer: { gte: 1 }`), y en **salvo**, la que impide que se aplique solo (`place.tags: lit`; escrita sola, el modo se aplica siempre menos entonces). En tablas y oráculos además:

- **Ajustar totales** (activado por defecto): un total por debajo del rango más bajo toma la primera entrada y por encima del más alto la última, así los modificadores nunca te dejan sin resultado. Desactivado, ese total no da nada.
- **Al agotarse**: qué pasa cuando la entrada que sale ya llegó a su límite (ver abajo): **Tirar otra vez**, **Tomar la siguiente** disponible o **Nada**.

Las descripciones (de tablas, oráculos, generadores y mazos, y de las comprobaciones, acciones y características de un sistema de viaje) admiten **Markdown básico**: una línea en blanco empieza un párrafo nuevo, `**negrita**`, `_cursiva_`, `` `código` ``, listas (`- elemento`), citas (`> …`) enlaces a la web (`[texto](https://…)`) y un color o un subrayado (`[texto]{red}`, [Textos con estilo](../technical/09-syntax.md#textos-con-estilo)). Nada más: el HTML y las imágenes que traiga un pack se ven como texto, porque los packs pueden venir de cualquiera. En YAML, escribe una descripción larga como bloque: `description: |-` y el texto sangrado debajo. Las descripciones de las Marcas Grises lo usan: un párrafo con para qué sirve cada una y luego **Enseña:** con lo que enseña.

## Tablas

**Contra**, bajo los dados, hace de la tabla una tirada contra un número: **igual o menos**, **menos**, **igual o más** o **más**, y el número (`4`, o un valor leído al tirar: `{{acting.values.stealth}}`, con sugerencias). A quien tira se le dice lo que necesita, y las entradas van por cómo fue (`against.success: true` en **Solo si**) y no necesitan rango ([Tirada contra un número](08-dice-and-templates.md#tirada-contra-un-número)). **nada (por rangos)** la deja como siempre.

**De quién es**, debajo, dice de quién es la tirada de la tabla, leído al tirarla (`{{who}}`, `{{encounter.target}}`): es quién es **roller** en las condiciones de un modo de tirada (arriba), y la tirada de un enemigo la hace el ordenador cuando el jugador tira solo las suyas. Vacío: quien actúa. Un compañero que resiste el hechizo de un enemigo en el turno del enemigo tira él, no el enemigo.

**Se elige, no se tira** hace de la tabla una de la que el jugador elige una entrada en vez de tirarla (una defensa elegida cuando ataca un enemigo), con **Quién elige** (`{{encounter.target}}`: si es uno del grupo se le pregunta, un enemigo o un aliado presente elige con el ordenador) y **Puntuación** (un valor que **Fija** cada entrada, mostrado junto a cada opción, el más alto el del ordenador): [Se elige, no se tira](08-dice-and-templates.md#se-elige-no-se-tira). Una tabla así no tiene dados.

Cada **entrada** tiene:

- un **id** (necesario para traducciones y entradas de una vez; **Dar id a las entradas** los rellena),
- un **rango** de totales (`3` o `2-5`; ninguno en una tabla tirada **Contra** un número, salvo para algunos totales), o un **peso** cuando la tabla no tiene dados (lo probable que es frente a las demás: [Sin dados: pesos](08-dice-and-templates.md#sin-dados-pesos)),
- el texto del **resultado**, que puede incluir dados (`{{1d6}} lobos`) y valores del contexto (`{{time.season}}`), y llevar estilo: `**negrita**`, `_cursiva_`, un color o un subrayado (`[**hostiles**]{red}`, `[amistosos]{green}`; mira [Textos con estilo](../technical/09-syntax.md#textos-con-estilo)),
- **luego tira**: otra tabla o generador que se tira después y cuyo resultado se añade.

Añade, duplica, mueve y quita entradas. **Numerar 1–N** les da rangos consecutivos y ajusta los dados.

**⋯** en una fila abre sus condiciones, valores y límites (las filas que tienen alguno lo indican bajo su texto):

- **Solo si**: la entrada solo puede salir cuando el contexto encaja, en filas de qué lee · comparación · valor, p. ej. `place.terrain` **es** `forest`, `time.season` **es uno de** `autumn, winter`, `place.danger` **es al menos** `3`, `place.tags` **es** `landmark` (la casilla tiene esa etiqueta); **Todas estas** o **Alguna de estas** las une. Vacío: siempre. Si ninguna entrada encaja, la tabla no da nada. Las claves que puede leer una tabla están en [Qué ven las tablas](../technical/04-what-tables-see.md), y todas las formas de compararlas (`not`, `lt`, `exists`, `any`…) en [Condiciones](../technical/08-conditions.md).
- **Salvo**: la entrada no puede salir cuando esto encaja, p. ej. `timeOfDay` **es** `night` (la patrulla del Valle de las Marcas Grises, con el contexto que le da su binding). Con **Solo si** también, se comprueban las dos.
- **Fija**: valores que da la entrada cuando sale, una fila cada uno (un nombre y su valor), p. ej. `weather` · `storm` y `lost` · `true`, o `count` · `{{2d6}}`. Los leen el texto del resultado, las tablas y campos de generador siguientes y el viaje (ver [Conectar tablas](07-connecting.md)).
- **Vuelve a tirar la tabla** / **Puede repetirse**: la entrada tira esta misma tabla esas veces más y da lo que da cada tirada, una tras otra (el _tira dos veces_ de un libro): escribe `{{result}}` en su **Resultado** donde van (`Tira dos veces: {{result}}`). Una entrada que vuelve a tirar se tira de nuevo si sale, y también una que ya salió, salvo que esté marcado **Puede repetirse** (un sistema que dice «si salen iguales, empeóralo»). No junto con **Luego tira**.
- **Cambios**: lo que cambia la entrada en el grupo de un viaje, una fila cada cosa (`party.stats.morale` · `-1`, `party.values.food` · `2`, `party.items.ration` · `1`; `=3` lo fija), con sugerencias de las características del sistema, los valores de su hoja de grupo y sus objetos. Mira [efectos](07-connecting.md).
- **Pausar**: si la entrada sale durante un viaje, el viaje se detiene tras la tirada hasta que pulses **Continuar** (`pause: true`; tirada a mano no hace nada). Las cartas de un mazo tienen el mismo **⋯**, con **Fija**, **Cambios**, **Pausar** e **Importante**.
- **Importante**: si el resultado es un momento importante de un viaje, que se muestra delante (en la tarjeta al pie del mapa, del camino o de la escena) y no solo en el diario: **Lo normal** (solo cuando lo es lo que hace: una pausa, un combate, un sitio hecho, un reloj lleno), **Sí** (`notable: true`: un presagio que importa) o **No** (`notable: false`: nunca, ni lo que provoca; su pausa sigue esperando en el panel del viaje). Una tabla con alguna fila marcada **Sí** es una cuya tirada es tuya cuando las **Tiradas** de un viaje son **Tiro mis tiradas** ([Tirar tú mismo](../travel/02-playing.md#tirar-tú-mismo)).

**YAML**, al lado de cada una, la muestra como la escribe el pack, para lo que las filas no pueden decir (un grupo dentro de otro, `not` de una condición entera): una condición escrita así se queda en YAML, y nada de lo escrito ahí se pierde.

## Oráculos

Una **entrada** (su id, una **etiqueta** que mostrar y sus **opciones**, cada una con su etiqueta) y, para cada opción, su propia lista de entradas. Al renombrar una opción se renombra su lista. Una opción que aún no tiene entradas lo dice, con **Crearlas** para empezar su lista. La opción **por defecto** es la que aparece seleccionada al tirar.

## Generadores

Los **campos** se tiran en orden (uno de una tabla, un generador o un mazo puede tirarse **Una vez por cada uno de** una lista, en **Condiciones y contexto**: un estallido que alcanza a todos); cada uno (**Añadir campo**) tiene un nombre y **Sale de** una tabla, un generador, un mazo, unos dados o un valor fijo, y los siguientes pueden usar los anteriores. Un campo de mazo tiene **Barajar antes**: todas las cartas vuelven antes de ese robo, así una mano o una tirada empieza del mazo entero; y **En la mesa**, una **Columna** y una **Fila** donde queda su carta cuando se muestra la tirada, y **Cruzada** para ponerla sobre la carta del mismo sitio. La **plantilla** escribe el resultado: haz clic en un `{{campo}}` para añadirlo. **Condiciones y contexto**, bajo cada campo: **Solo si** / **Salvo** en filas (el campo solo se tira entonces; si no, queda vacío, p. ej. la trampa de _Explorar una ruina_ solo cuando `place.danger` **es como mucho** `2`) y **Contexto**, una fila por valor que recibe la tabla o generador que tira (`timeOfDay` · `night`, `danger` · `3`). Un campo de dados tiene ahí también **Modos de tirada**: cada modo del sistema con sus filas **solo cuando** / **salvo**, usado solo en la tirada de ese campo (ventaja en un ataque, la defensa tirada tal cual; ver [Generadores](../technical/07-kinds.md#generadores)), y **De quién es** (`by`: `'{{foe}}'`, la tirada del propio enemigo, que nunca se le pide a un jugador que solo tira lo suyo), y **Fijado a** (`preset: '{{params.die}}'`: si da un número, la tirada sale ese número, sin tirarse; ver [Generadores](../technical/07-kinds.md#generadores)). Un campo de dados tiene **Para qué se tira** bajo sus dados (`label`: _Tu ataque_, _Daño_): se ve al pedirla y junto a sus dados.

## Mazos

**Cartas** (**Añadir carta**) con un id, el número de **copias**, un texto y una tabla o generador opcional; y cuándo **barajar** (cuando se acaba el mazo, solo a mano o tras cada robo). **Su dorso** es la imagen del dorso de sus cartas en la mesa de cartas (una imagen de un pack; vacío, el de la mesa). **De cualquier lado** dice si sus cartas salen al derecho o del revés al robarlas, como una carta de tarot: **Nunca**, **Mitad y mitad** u **Otra probabilidad** (un porcentaje del revés); entonces cada carta tiene un segundo texto, ↻ **Texto invertido**, que dice cuando sale del revés (vacío, su texto de siempre), y una carta del revés se dibuja boca abajo. Una tabla que tira la carta ve de qué lado salió (`when: { reversed: true }`): ver [Tipos de definición](../technical/07-kinds.md#mazos). **Cómo se ven sus cartas** (plegado sobre las cartas) es la cara de todas, y **Su cara** (bajo **⋯** en la fila de una carta) la propia de cada una, que se suma: una **Imagen** de un pack, o un **Índice**, un **Signo** o un **Icono**, **Puntos** para un dominó y una **Tinta**, y **Boca abajo cuando**, una condición en filas; al lado, la carta **Así se ve** ([Tipos de definición](../technical/07-kinds.md#mazos)).

## Lo que no editan los formularios

Las condiciones anidadas (`any`, `all`, `not`), son más cómodos en el YAML. Consulta [Referencia YAML](../packs/24-yaml-reference.md).
