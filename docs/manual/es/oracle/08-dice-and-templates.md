# Dados, variables y contexto

Esta página reúne todo lo que se puede escribir en los dados de una tabla, en sus textos y en sus condiciones, y de dónde salen los valores. No hace falta nada más: no hay que abrir ningún JSON ni declarar una lista de variables; una tabla lee lo que contenga su contexto cuando se tira.

## Dados

Los dados van en la **tirada** de una tabla u oráculo (Dados en el formulario), en los campos de generador con **Dados** y dentro de los textos como `{{…}}`.

| Escribe                      | Significa                                                                                                                                                                                             |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `1d6`, `3d8`                 | Tira N dados de M caras y súmalos (`NdM`).                                                                                                                                                            |
| `d20`                        | Un dado (`dM` es `1dM`).                                                                                                                                                                              |
| `d100`, `d%`                 | Porcentual: de 1 a 100.                                                                                                                                                                               |
| `d66`                        | Dos d6 leídos como decenas y unidades: 11, 12 … 16, 21 … 66 (36 resultados, típico de las tablas old school). Los rangos son como `11-16`.                                                            |
| `4dF`                        | Dados Fudge/Fate: cada uno da −1, 0 o +1, así que `4dF` va de −4 a +4.                                                                                                                                |
| `2d6+1`, `1d20-2`, `1d6+1d4` | Suma o resta constantes y otros dados.                                                                                                                                                                |
| `4d6kh3`                     | Tira 4d6 y **quédate con los 3 más altos** (`kh`).                                                                                                                                                    |
| `2d20kl1`                    | Tira 2d20 y **quédate con el más bajo** (`kl`).                                                                                                                                                       |
| `1d6!`, `2d10!`              | Dados que **explotan**: un dado que saca su cara más alta se vuelve a tirar y se suma, una y otra vez (`6`, `6`, `2` es 14).                                                                          |
| `1d6!1`, `3d6!2kh2`          | Que explotan como mucho esas veces por dado: `1d6!1` es de 1 a 5, o un 6 y otro d6 más (de 7 a 12).                                                                                                   |
| `1d6 + {{place.danger}}`     | Suma un valor del contexto (ver abajo). Si falta cuenta como 0; un número escrito como texto (la opción `'2'` de una acción) es ese número; si no es un número, la tirada falla con un mensaje claro. |
| `2d(dice.feat)kh1`           | Dados propios de un pack, por su clase y su id entre paréntesis: caras que cuentan lo que diga el pack, con marcas ([Dados](../packs/16-dice.md)).                                                    |

**Los modos de tirada** (ventaja, desventaja… lo que declare el sistema, ver [Tipos de definición](../technical/07-kinds.md#modos-de-tirada)) tiran la expresión entera varias veces y se quedan con el total más alto, el más bajo o el del medio, añaden un dado y se quedan con los mejores, o leen un dado de porcentaje de las dos maneras (un `73` como `37`). La tarjeta del resultado muestra cada dado, con los descartados tachados, y cada tirada de un dado que explota (`6+6+2`).

## Sin dados: pesos

Una tabla sin dados (con **Dados** vacío, sin `roll:` en YAML) elige una entrada por **peso** en vez de por rango: cada entrada tiene un `weight` (1 si no dice nada), y su probabilidad es su peso entre la suma de todos los pesos. Los pesos son relativos: solo importa cómo se comparan entre sí.

```yaml
kind: table
id: npc-roles
entries:
  - { id: pedlar, weight: 2, result: buhonero } # 2 de 6: una vez de cada tres
  - { id: pilgrim, weight: 3, result: peregrino } # 3 de 6: la mitad de las veces
  - { id: witch, weight: 1, result: bruja } # 1 de 6
```

Usa pesos cuando ningún dado da la probabilidad que quieres, o para hacer más raros algunos resultados sin renumerar los rangos. Sin ningún peso, todas las entradas son igual de probables (las _Ruinas_ de las Marcas Grises). Las entradas que una condición (`when`) deja fuera no cuentan, así que las demás se reparten su probabilidad. Una tabla usa dados y rangos o pesos, no las dos cosas; los modos de tirada necesitan dados. En las Marcas Grises, _Oficios_ y _Verano en las Marcas_ usan pesos.

## Variables en los textos

`{{…}}` lleva una **variable** (`{{time.season}}`: el valor con ese nombre) o una **tirada** (`{{2d6}}`: dados). Los textos (resultados, plantillas de generador, textos de carta) pueden incluirlas:

| Escribe           | Muestra                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `{{2d6}}`         | Una tirada, ahí mismo: `'{{2d6}} lobos'` → «7 lobos».                                                                                |
| `{{time.season}}` | Una variable: un valor del contexto.                                                                                                 |
| `{{npc.role}}`    | Una parte de un valor (el campo de un generador guarda los valores de su tabla).                                                     |
| `{{result}}`      | En una entrada con **luego tira**: el texto de la tabla que tiró, p. ej. `'Bandidos: están {{result}}'` con `table: table.reaction`. |
| `{{roll}}`        | En las entradas de una tabla: el total de la propia **Tirada** de la tabla, p. ej. `'Has sacado {{roll}}'`.                          |
| `{{campo}}`       | En la plantilla de un generador: el valor de un campo (su texto, si vino de una tabla).                                              |

Los mismos textos pueden llevar estilo, un resultado en rojo o en negrita (`'[{{2d6}} lobos]{red}'`, `'Un rumor: _{{result}}_'`): mira [Textos con estilo](../technical/09-syntax.md#textos-con-estilo).

Un valor que falta no muestra nada. Las variables nunca ejecutan código: solo buscan valores, tiran dados y hacen cuentas (`'{{place.danger * 2 + 1d6}}'`, `'{{floor(party.stats.mouths / 2)}}'`: [Sintaxis](../technical/09-syntax.md#variables)). Un valor que es entero un `'{{…}}'` (`count: '{{2d6}}'`) guarda lo que lee: un número sigue siendo un número.

Las referencias a tablas y generadores también pueden usar variables: `table: 'weather-{{time.season}}'` tira `weather-spring`, `weather-autumn`… según la estación.

## Variables y tiradas en las condiciones

Las condiciones comparan igual con una variable o una tirada: `when: { place.danger: { gt: '{{party.stats.stealth}}' } }`, o una tirada por debajo de una característica:

```yaml
kind: table
id: climb-the-wall
entries:
  - { id: up, result: Lo escalas, when: { party.stats.str: { gte: '{{1d20}}' } } }
  - { id: fall, result: Te caes, unless: { party.stats.str: { gte: '{{1d20}}' } } }
```

En una tirada de la tabla, los mismos dados son la misma tirada en todas partes, así que sale exactamente una de las dos entradas, y la tarjeta del resultado muestra el d20. Más en [Condiciones](../technical/08-conditions.md#variables-y-tiradas).

Una tabla con **Tirada** propia da a sus entradas el total como `roll`: sus condiciones pueden compararse con él, y sus textos, `set` y cambios pueden mostrarlo o usarlo. Primero se tira, y luego se eligen las entradas por sus condiciones y rangos:

```yaml
kind: table
id: pick-the-lock
roll: 1d6
entries:
  - id: open
    range: 1-6
    when: { party.stats.dex: { gte: '{{roll}}' } }
    result: 'Un {{roll}}, igual o menor que tu Destreza: se abre con un clic'
  - { id: stuck, range: 1-6, result: 'Un {{roll}}: no cede' }
```

Las dos entradas cubren todos los totales; sale la primera cuya condición se cumple. Así funciona la _Pesca_ de las Marcas Grises.

Sus entradas leen también lo que **enseñan sus dados**, como `dice.*`: `dice.doubles` se cumple cuando dos de los dados que se quedan sacan la misma cara (un `4` y un `4` en `2d6`) o cuando coinciden las decenas y las unidades de un dado de porcentaje (`33`, `100` leído como `00`), y `dice.faces` es la lista de los dados que se quedan. Con [dados propios](../packs/16-dice.md), `dice.marks.<marca>` es cuántos de los dados que se quedan muestran una marca (`dice.marks.star: { gte: 2 }`). Un ejemplo inventado, un crítico con dobles:

```yaml
kind: table
id: swing-the-axe
roll: 2d6
entries:
  - {
      id: critical,
      range: 2-12,
      when: { dice.doubles: true },
      result: 'Dobles ({{dice.faces}}): un golpe tremendo',
    }
  - { id: hit, range: 8-12, result: 'Un {{roll}}: acierta' }
  - { id: miss, range: 2-7, result: 'Un {{roll}}: falla' }
```

_Contra pronóstico_, de Core, tira por debajo de una probabilidad sobre cien con dobles para algo más; el tesoro de las Marcas Grises encuentra un escondrijo con dobles.

## Tirada contra un número

Casi todas las pruebas son una tirada contra un número: un d6 igual o menor que una habilidad, 2d6 para igualar o superar 8, un d100 por debajo de una probabilidad. Una tabla lo dice con **Contra** (`against:`): cómo se compara su total, y con qué.

- `lte` — igual o menos (tirar por debajo); `lt` — menos
- `gte` — igual o más (igualar o superar); `gt` — más

El número puede escribirse tal cual (`against: { gte: 8 }`) o leerse al tirar (`against: { lte: '{{party.stats.dex}}' }`, `'{{party.stats.dex + 2}}'` con un modificador). Entonces:

- **A quien tira se le dice lo que necesita**: la mesa de dados dice _Necesitas 4 o menos_ antes de lanzar los dados, y _Éxito_ o _Fallo_ al pararse; una tirada tuya que espera en un viaje lo dice también, y la tarjeta del resultado y el diario dicen cómo fue (_Contra 4: Éxito_).
- **Las entradas leen cómo fue**, y no necesitan **Rango**: `against.success` (`true` si lo consiguió), `against.margin` (por cuánto: cuánto por debajo del número quedó una tirada por debajo, o por encima una para superarlo; negativo si falló) y `against.target` (el número, leído). Una entrada sin rango toma cualquier total; una con rango sigue necesitando su total (una pifia en `2-4`).

```yaml
kind: table
id: pick-the-lock-against
roll: 1d6
against: { lte: '{{party.stats.dex}}' }
entries:
  - id: deftly
    when: { against.margin: { gte: 2 } }
    result: 'Un {{roll}} contra {{against.target}}: se abre a la primera'
  - id: open
    when: { against.success: true }
    result: 'Un {{roll}} contra {{against.target}}: se abre'
  - { id: stuck, result: 'Un {{roll}}: no cede' }
```

Sale la primera entrada cuya condición se cumple: por 2 o más, _a la primera_; conseguido, _se abre_; si no, _no cede_. _Contra pronóstico_ de Core tira así por debajo de una probabilidad, _Explorando el camino_ de las Marcas Grises por debajo de la habilidad elegida, y sus cerraduras para igualar o superar 7 más la cerradura.

## Se elige, no se tira

Algunos momentos de una tirada son una elección, no azar: cuando un enemigo ataca, aquel a quien ataca elige cómo defenderse (esquivar, parar, un hechizo de escudo que cuesta algo). Una tabla marcada **Se elige, no se tira** (`choose:`) la elige el jugador en vez de tirarla: en mitad de lo que la tire, se ofrecen las entradas cuyo **Solo si** se cumple, cada una con su **Resultado** como nombre, y nada de la tirada ocurre hasta que se elige una. La entrada elegida se juega como si hubiera salido: lo que **Fija**, sus efectos (un coste pagado al elegirla), la tabla a la que lleva.

- **Quién elige** (`by:`): de quién es la elección, leído al preguntarla (`'{{encounter.target}}'`, aquel a quien va el turno de un enemigo). Si es uno del grupo (o no se escribe), la elige el jugador; si es un enemigo o un aliado presente, el ordenador.
- **Puntuación** (`score:`): un valor que **Fija** cada entrada, calculado al preguntar y mostrado junto a cada opción (el número con el que defiende); el ordenador toma el más alto. Sin ella, toma la primera entrada que se cumple.
- Con una sola entrada que se cumple, no se pregunta nada: es esa. Con **El ordenador elige por mí** (**Preferencias**), o donde nadie pregunta (tirada en el Oráculo), elige el ordenador.

```yaml
kind: table
id: meet-the-blow
name: ¿Cómo encajas el golpe?
choose: { by: '{{encounter.target}}', score: guard }
entries:
  - id: take
    result: Encajarlo
    set: { guard: '{{characters[encounter.target].values.guard}}' }
  # Una vez por ronda: un valor de la hoja lo cuenta, de vuelta a 0 al empezar cada ronda.
  - id: duck
    result: 'Agacharse: +1 de guardia, una vez por ronda'
    when: { 'characters[encounter.target].values.ducked': 0 }
    set: { guard: '{{characters[encounter.target].values.guard + 1}}' }
    effects: { 'characters[encounter.target].values.ducked': 1 }
```

Una tabla o un generador que lleva a ella lee lo que fijó la entrada elegida: el campo de un generador (`react: { table: table.meet-the-blow }`) como `react.guard`, el texto de una entrada (`'Un golpe: {{harm}} de daño'`) por su nombre. El _¿Cómo encajas el golpe?_ de Core es esta tabla; el _Encajar el golpe_ de las Marcas Grises desvía daño, cada reacción de una ronda menos que la anterior. Cómo se pregunta al jugar: [Tirar tú](../travel/02-playing.md#tirar-tú-mismo).

## De dónde salen los valores del contexto

Cuando se tira una definición recibe un **contexto**: un conjunto de valores con nombre. Salen de, en este orden:

1. **Lo que escribes** en el recuadro **Contexto** del panel de tirada (la aplicación Oráculo lista los valores que lee una definición, con sugerencias sacadas de sus condiciones).
2. **Mapa**, cuando tiras desde su panel de Oráculo o en un viaje: `hex`, `terrain`, `water`, `tags`, `name`, `region`, los campos de la región y de la casilla, el icono (`icon.*`) y el token seleccionado (`token.*`); durante un viaje, `season`, `weather`, `mode`, `day`, las estadísticas del grupo, los valores del día (`weather`, `…Modifier`, `…Impossible` fijados antes ese mismo día) y `edges` (el camino o río que se sigue).
3. **Los bindings** de un sistema de viaje: `context: { … }` añade valores fijos para una comprobación.
4. **Dentro de la propia tirada**:
   - La **entrada** de un oráculo es un valor con su nombre (`odds: even`).
   - Los valores que **fija** (`set`) una entrada pasan a la tabla que tira después (**luego tira**) y forman parte del resultado.
   - Los **campos** de un generador se tiran en orden y cada uno ve los anteriores; el `context: { … }` de un campo añade valores solo para ese campo.

Las condiciones (`when`) leen el mismo contexto, y también las variables. Consulta [Referencia YAML](../packs/24-yaml-reference.md#condiciones) para su sintaxis.

## Todo junto

```yaml
kind: generator
id: encounter
name: Encuentro
fields:
  who: { table: table.wilderness-creatures } # lee terrain, season… del contexto
  mood: { table: table.reaction, context: { bonus: 1 } }
  count: { roll: '1d6 + {{place.danger}}' } # un campo de la casilla en la aplicación Mapa
template: '{{count}} × {{who}}, {{mood}}'
```

Tirado en una casilla de bosque con `danger: 2`, podría dar «5 × lobos, curiosos».
