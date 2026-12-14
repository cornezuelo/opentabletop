# Copias de seguridad y exportaciones

Todas las aplicaciones de OpenTabletop guardan tu trabajo en este navegador: sin cuenta ni servidor. Una **copia de seguridad** lo reúne todo en un fichero, para llevar tus partidas a otro ordenador o tener una copia por si se pierden los datos del navegador (borrar los datos del sitio, un perfil nuevo, un disco roto).

## Hacer una copia

Abre el selector de aplicaciones (los nueve puntos, en cualquier aplicación) y pulsa **Guardar una copia**. Se descarga el fichero `opentabletop-backup-<fecha>.json`. Guárdalo en un lugar seguro, como cualquier otro documento. Antes se guardan el mapa abierto y su campaña, así que la copia los tiene tal y como los ves.

Contiene todo lo que las aplicaciones guardan en este navegador:

- **Mapas**: todos los de la biblioteca de Mapa, con su estado de juego (grupo, rastro, viaje, diario) y la tierra que tiene en él cada facción.
- **Campañas**: el mundo en el que se juega cada mapa: su reloj del mundo y su clima, sus facciones y su Oráculo (historial, mazos, resultados que solo salen una vez), y su diario (el [Diario](../campaign/01-getting-started.md): los momentos de sus viajes, sus sesiones y notas).
- **Imágenes**: las que has añadido (retratos y similares), cada una una vez, la use lo que la use, y las que elegiste para objetos y plantillas de los packs (aparte de los packs).
- **Notas**: todas las páginas de la aplicación [Notas](../notes/01-getting-started.md), por campaña y General.
- **Tus packs**: los que has creado o editado, y las copias editadas de packs incluidos.
- **El plantel de la aplicación Personajes**: cada personaje y grupo que guarda, con sus notas, dónde juega y los miembros de un grupo; y sus borradores, los personajes a medio hacer en **Nuevo personaje**.
- **Los viajes de la aplicación Viajes**, el historial, los mazos y la semilla de la **aplicación Oráculo**, y los **favoritos**.
- **Preferencias**: idioma, aplicación de notas, los packs ocultos en el Oráculo, el último sistema elegido, la campaña en la que juegas, disposición de paneles y similares.

Los packs incluidos no van en ella: vienen con las aplicaciones.

## Restaurar una copia

En el selector de aplicaciones, pulsa **Restaurar una copia…** y elige el fichero. OpenTabletop dice cuándo se hizo la copia y qué tiene, y pregunta cómo restaurarla:

- **Añadir a lo mío**: la copia se suma a lo que ya tiene este navegador. Si ambos tienen un mapa (o una campaña, su diario, una imagen o una página de Notas), se queda la versión más reciente; los packs con la misma carpeta y los favoritos se juntan (gana la copia del pack que viene en la copia de seguridad); también se juntan los personajes del plantel, y de un personaje que tengan los dos se queda la copia cambiada más tarde; lo demás (el viaje, los historiales, las preferencias) se toma de la copia.
- **Sustituirlo todo**: este navegador queda exactamente como la copia. Se borran los mapas, campañas y datos que no estén en ella.

Después la página se recarga. Cierra antes otras pestañas de OpenTabletop: una pestaña abierta aún tiene los datos antiguos y podría volver a guardarlos.

Restaurar una copia no se deshace con Ctrl+Z. Si dudas, haz antes una copia de este navegador.

## Pasar a otro ordenador

1. En el ordenador antiguo: **Guardar una copia**.
2. Lleva el fichero al nuevo (un USB, tu carpeta en la nube, un correo a ti mismo).
3. En el ordenador nuevo, abre cualquier aplicación de OpenTabletop desde el sitio que vayas a usar a partir de ahora y pulsa **Restaurar una copia…** → **Sustituirlo todo** (o **Añadir a lo mío** si ya tiene trabajo propio).

Las aplicaciones comparten sus datos solo cuando se sirven desde el mismo sitio (por ejemplo, todas bajo `http://localhost:8080/`). Una copia hecha en un sitio y restaurada en otro lo traslada todo.

## Exportar e importar parte

Una copia de seguridad se lo lleva todo. Para elegir qué va (una campaña para un amigo, tus packs caseros a otro ordenador, unos cuantos personajes), usa **Exportar…** en el selector de aplicaciones, debajo de los botones de las copias.

Muestra lo que has hecho como un árbol con casillas, todas marcadas al principio:

- **Tus packs**: los packs que has hecho o editado, y tus copias de packs incluidos. Una copia de un pack cuya licencia solo permite el uso personal va marcada **Uso personal**, y marcarla avisa de que el fichero no se puede compartir.
- **Campañas**, cada una con sus **mapas** (los de Mapa) y **viajes** (los de Viajes) debajo. Marcar una campaña marca también sus mapas y viajes; desmarca cualquiera para dejarlo fuera. El diario de una campaña no se exporta: solo lo guarda una copia de seguridad.
- **Mapas y viajes** cuya campaña no se guarda aquí, si los hay.
- **Personajes**: los del plantel.

**Todo** y **Nada** lo marcan o desmarcan todo. Pulsa **Exportar** y se descarga `opentabletop-export-<fecha>.zip`.

Cuando algo marcado necesita algo que no lo está, **Se queda fuera** dice qué y por qué, por ejemplo:

- `Pack «Casero» depende de Pack «Saber».`: las `dependencies` de un pack (ver [Formatos de fichero](02-file-formats.md)).
- `Viaje «A la costa» se juega en Campaña «El Norte».`: un mapa o viaje sin su campaña no tiene reloj del mundo, facciones ni Oráculo en otro sitio.
- `Campaña «El Norte» se juega con Pack «Casero».`: el pack del sistema con el que se juega una campaña, un viaje o la hoja de un personaje, y los packs que una campaña añade a los de su sistema.
- `Brenna juega en Viaje «A la costa».`: un personaje del plantel y el mapa o viaje en el que juega, en los dos sentidos.
- `Brenna está en el grupo La Compañía.`: un grupo del plantel y sus miembros.

**Añadir lo que falta** lo marca todo, y lo que eso necesite a su vez. Puedes exportar igualmente sin ello. Los packs que traen las aplicaciones (Core, las Marcas Grises…) nunca van en el fichero ni se piden: toda copia de OpenTabletop los tiene. Las preferencias, el historial de la aplicación Oráculo y los viajes de prueba de Packs solo van en las copias de seguridad.

Para traer una exportación, pulsa **Importar…** en el selector de aplicaciones y elige el fichero. El mismo árbol muestra lo que trae, cada cosa marcada así:

- **Nuevo**: no está aquí; va marcado.
- **Ya está**: está aquí y es igual; no hay nada que hacer, así que no se puede marcar.
- **Sustituye lo tuyo**: está aquí con el mismo id, pero distinto (seguiste jugando un viaje en los dos sitios, por ejemplo); no va marcado. Márcalo para sustituir lo tuyo por lo del fichero: OpenTabletop pregunta antes, porque no se puede deshacer.

**Se queda fuera** funciona igual, contando lo que ya tiene este navegador: un viaje cuya campaña está aquí no necesita nada más. Importar añade lo que marcaste junto a todo lo demás que hay aquí (no se quita nada) y recarga la página; cierra antes otras pestañas de OpenTabletop.

**Nuevo ▾ → Importar un .zip…** de la aplicación Packs también lee una exportación, y toma solo sus packs.

## Tus imágenes

Las imágenes que has añadido (retratos, estandartes, imágenes de objetos, los iconos y símbolos importados en Mapa) son una sola biblioteca, compartida por todas las aplicaciones. Para verlas todas, abre el selector de aplicaciones y pulsa **Tus imágenes…**: todas, buscadas por nombre o etiqueta; **Sin usar** muestra solo las que nada usa, para limpiarlas. Elige una para verla en grande, renombrarla, etiquetarla y ver qué la usa en **Usada por**: un personaje o grupo del plantel (_Mara_), algo dentro de uno (_Cuerda de seda · personaje Mara_, un objeto que lleva), un viaje o un mapa cuyos personajes o tokens la muestran (_Brenna · viaje Al lago de sal_), un mapa que la lleva entre sus propias imágenes, un objeto o plantilla de un pack a la que se la diste (_rope · objeto de core/gear_), una página de [Notas](../notes/01-getting-started.md#escribir) que la muestra (_Old Tobin · página_) o una nota del Diario de una campaña (_El Valle · diario de la campaña_). **Borrar…** la saca de la biblioteca, diciendo antes qué la usa: eso se queda sin imagen, salvo un mapa, que conserva su propia copia.

## El fichero

Un fichero JSON:

```json
{
  "format": "opentabletop-backup",
  "version": 2,
  "created": "2026-10-07T21:30:00.000Z",
  "storage": { "opentabletop.userPacks": "[…]", "opentabletop.locale": "\"es\"", "…": "…" },
  "maps": [{ "id": "greymarches1", "name": "The Grey Marches", "modified": "…", "json": "{…}" }],
  "campaigns": [
    { "id": "greymarches1", "name": "The Grey Marches", "modified": "…", "json": "{…}" }
  ]
}
```

- `storage` copia como texto las entradas del almacenamiento del navegador cuyas claves empiezan por `opentabletop.` (o `hexmapper.`, de cuando Mapa se llamaba Hexmapper). Quedan fuera las copias de emergencia del mapa abierto de la aplicación Mapa y de su campaña (`opentabletop.map.pending`, `opentabletop.map.pendingCampaign`). Una copia hecha hasta la v0.25.0 se restaura igual: lo que guardaba con los nombres del Hexmapper pasa a los de Mapa la próxima vez que se abre una aplicación.
- `maps` copia la biblioteca de Mapa tal cual: cada `json` es un mapa en el formato propio de Mapa, que lleva su versión y se migra al abrirlo. Para compartir un solo mapa con otras herramientas, usa **Guardar** en Mapa (un paquete OTD, ver [Formatos de fichero](02-file-formats.md)).
- `campaigns` copia las campañas igual, cada `json` en su propio formato con versión. Las copias hechas antes de las campañas (`version` 1) no tienen: cada uno de sus mapas crea la suya al abrirse.
- `version` es la versión de este envoltorio. Las copias más recientes de lo que entiende la aplicación se rechazan en lugar de leerse mal.

## El fichero de una exportación

Un .zip:

```
opentabletop-export.json        lo que trae: { "format": "opentabletop-export", "version": 1, "created", "packs", "maps", "campaigns", "images" }
packs/<id>/pack.yaml, …         cada pack como carpeta de pack
maps/<id>.json                  cada mapa tal y como lo guarda la biblioteca de Mapa
campaigns/<id>.json             cada campaña en su propio formato
trips/<id>.json                 cada viaje de Travel tal y como lo guarda Travel
characters/<id>.json            cada personaje del plantel con sus notas y dónde juega (un grupo, con sus miembros)
images/<id>.json                cada imagen de la biblioteca de imágenes que nombra lo que va, tal y como la guarda la biblioteca
```

- `opentabletop-export.json` lista los packs (con aquello en lo que se basaba una copia de un pack incluido) y los nombres y fechas de mapas y campañas; viajes y personajes llevan los suyos. Una exportación de una `version` más reciente de lo que entiende la aplicación se rechaza.
- Cada mapa, campaña, viaje y personaje conserva la versión de su propio formato y se migra cuando lo lee su aplicación, como en una copia de seguridad.
- Las imágenes no se eligen en el árbol: van con lo que las nombra (el retrato de un personaje, el estandarte de un grupo, la imagen de un objeto). Al importar se añaden a la biblioteca de imágenes, donde una que ya está se queda salvo que la del fichero sea más reciente. Las exportaciones hechas antes de las imágenes no traen ninguna.
- Los ids con caracteres que un nombre de fichero no admite se escriben escapados (`%2F` por `/`).
