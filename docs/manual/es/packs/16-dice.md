# Dados

Algunos juegos tiran dados con caras propias: un dado de doce caras con un ojo y una runa en lugar del 11 y el 12, un dado de seis caras cuyo 6 lleva un signo, tabas con una luna y un sol. La pestaña **Dados** muestra los dados de los packs que trae el sistema (`kind: dice`): los suyos y, de solo lectura, los de otro pack que trae. **Nuevo dado** añade uno a su propio pack, un dado de seis caras cuyo 6 es una estrella, para empezar. El YAML: [Dados propios](../technical/07-kinds.md#dados-propios).

Un dado tiene su **Nombre**, cuántas **Caras** (de 2 a 100, numeradas desde 1) y, en **Caras que cambian**, una fila por cada cara que no es simplemente su número:

- **Cuenta**: lo que suma la cara al total; vacío, su número. Una cara que cuenta `0` no suma nada. Quedarse con el más alto o el más bajo va por esto.
- **Marcas**: palabras que lee una tabla, `star` leída como `dice.marks.star`: cuántos de los dados que cuentan la muestran.
- **Dibujo**: lo que muestra la cara en lugar de su número, un texto corto o un símbolo (`★`).
- **Nombre**: la cara dicha con palabras (_la estrella_), que se dice donde la eliges.

Debajo, **Sus caras** dibuja cada cara como lo hará la bandeja de dados.

## Tirarlos

Una tirada nombra el dado entre paréntesis después de la `d`, por su clase y su id: `1d(dice.fortune)`, `3d(dice.fortune)`, `2d(dice.fortune)kh1` (dos, quedándose con el que más cuenta), junto a cualquier otro dado y número (`1d(dice.feat) + 3d6`). El de otro pack va con su pack delante: `d(mi-pack/dice.fortune)`. Un valor puede nombrar el dado (`d(dice.{{today.die}})`, con el id de un dado en el valor): una acción que pone `die` a `fortune-weary` mientras un personaje está cansado tira esos dados en su lugar. Los tiran las tablas, los oráculos y los generadores, en su `roll`, en los campos de un generador y en los textos (`{{1d(dice.fortune)}}`); los efectos y los pasos de un viaje todavía no.

Una tabla lee su total como `roll`, y cuántas marcas de cada clase muestran los dados que cuentan como `dice.marks.<marca>`. Si el 6 de un dado está marcado `star`, una entrada con `when: { dice.marks.star: { gte: 2 } }` sale cuando dos dados que cuentan muestran una estrella, sea cual sea el total. Una marca que no muestra ningún dado no se lee como nada (no como `1`). Las entradas que solo leen marcas siguen necesitando un rango si la tabla tiene dados (`range: 1-6`), o un número contra el que se tira (`against:`).

Un [modo de tirada](15-roll-modes.md) con **Dados extra** añade uno de los primeros dados de la tirada y se queda con los que más (o menos) cuentan sus caras: una tirada favorecida que toma un segundo dado de proeza y se queda con el mejor.

## En la mesa y en la tuya

La bandeja de dados los dibuja como el dado real con tantas caras (un d12 como un d12), mostrando lo que lleva dibujado cada cara, con las caras que tienen marcas iluminadas. Cuando tiras tus propios dados (**Quién tira los dados**, en Preferencias), **Tirar** los lanza en pantalla; **⋯ → He tirado mis dados…** pide **la cara de cada dado**, no un total, porque un total no puede decir lo que mostraron: elige cada una (con los dados extra de un modo de tirada entre ellos; los que no cuentan se dejan fuera como en pantalla).

_Un giro del destino_ de Core tira su dado del destino (un ✕ tropiezo, una ★ ventura); _Echar las tabas_ de las Marcas Grises lanza tres tabas en un santuario ([Las Marcas Grises](../bundled/02-grey-marches.md)).
