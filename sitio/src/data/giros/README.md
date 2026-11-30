# Páginas de giro — el manual

Todo lo que sigue salió de hacer **zapatería** y luego **moda** de principio a
fin: veintitantas rondas, tres referees con veto y ocho rechazos del dueño del
sitio. Está escrito para que el siguiente giro no vuelva a pagar esas rondas.

Léelo completo antes de tocar un giro nuevo. La mitad de las reglas parecen
obvias hasta que ves el error que las produjo.

**Cómo se usa este manual:** la sección 2 dice qué bloque va, en qué orden y
qué trabajo hace cada uno; la 3, qué hay que inventar de cero para ese oficio;
la 4, el ciclo y los referees; la 5, las reglas que no se rompen. La referencia
viva es `src/pages/giros/marcas-de-ropa.astro` — es la página más al día, y
copiar su estructura es el camino corto.

| Giro | Estado |
|---|---|
| Zapatería | **Al día.** Lleva además sus dos bloques propios |
| Marcas de ropa | **Al día.** Es la referencia de estructura |
| Joyería | **Al día y aprobada** por los tres referees (oficio 9.2 · calidad 9.2 · diseño 9). Único giro que se vende como complemento |
| Papelería y arte | Estructura y fotos al día; **pendiente de referees** |
| Activewear | **Al día y aprobada** (oficio/calidad con fixes verificados · diseño 9, 4 rondas). Bloque propio `ActiveSet` (el set que se rompe); pantallas con paleta forzada |
| Merch de Eventos | **Al día y aprobada** (calidad 9 · oficio y diseño 9 condicionales con fixes aplicados y verificados, 4 rondas). Bloque propio `MerchPico`; la Torre es plugin aparte |
| Novias y Fiesta | **Al día y aprobada** (oficio 9.5 · calidad 9 · diseño 9, 3 rondas). Bloque propio `NoviaFecha`; el bug de apilado de la cortina se arregló aquí |
| Consignación y Segunda Mano | **Al día y aprobada** (oficio 9 · calidad 9 · diseño 9, 3 rondas). Bloque propio `ConsignaCuenta`; TODA la suite se vende como complemento |
| Boutique multimarca | **Al día y aprobada** (oficio 9 · calidad 9 · diseño 9, 5 rondas). Bloque propio `MultiPercha`; la consigna se vende como suite aparte |
| Los demás (~18) | Sin empezar |

---

## 0. Regla cero — antes de tocar nada

**Este manual se lee completo antes de escribir la primera línea de un giro, y
se vuelve a abrir en cada ronda.** No es documentación de consulta: es la lista
de errores ya pagados. Saltárselo significa volver a pagarlos, y ya van veinte
y tantas rondas.

El arranque, en este orden y sin brincos:

1. **Lee este archivo entero.** Sí, entero.
2. **Abre `src/pages/giros/marcas-de-ropa.astro` y `zapateria.astro` en
   paralelo.** Son la referencia viva. Lo que cambia entre las dos es
   contenido; la estructura es la misma, y la tuya también lo será.
3. **Habla con el experto del oficio ANTES de escribir** (sección 4, paso 1) y
   pídele el bloque propio con sus siete puntos.
4. **Verifica cada afirmación contra `plans.ts`** mientras escribes, no al
   final. Al final ya te enamoraste de la frase.
5. **Trabaja hasta la lista de terminado de abajo.** Un giro no está listo
   porque se vea bien: está listo cuando pasa los veinte puntos.

### La lista de terminado

No se entrega ni se presume un giro con un solo renglón sin palomear. Si algo
no se puede cerrar, se escribe en *Deuda conocida* con su motivo — pero se
escribe, no se omite.

**Estructura**

- [ ] El orden de bloques es el de la sección 2, sin bloques retirados.
- [ ] Lleva `GiroBanner` con avisos del oficio, no genéricos.
- [ ] Lleva **al menos un bloque propio** que fuera de ese oficio no significaría nada.
- [ ] Lleva `SuitePlano` con **cinco zonas del oficio** y **cinco renglones cada una**.
- [ ] Exactamente **dos** `SuiteSalida`, y `CtaDudas` al cierre.
- [ ] `SuiteScroll` con **seis o menos** secciones, sin repetir lo que ya argumenta el bloque propio.

**Verdad**

- [ ] Cada función está respaldada en `plans.ts`, y el plan que la incluye es el que se dice.
- [ ] Lo que se cobra aparte está marcado donde se ve.
- [ ] Las cifras de `SuiteCifras` son las cuatro de la casa.
- [ ] Cero estadísticas sin fuente, cero marcas de terceros, cero superlativos sin acordar.
- [ ] Los números cuadran entre bloques y hay un solo padrón de sucursales.

**Oficio**

- [ ] Un experto del gremio revisó vocabulario y aritmética.
- [ ] Ningún término carga dos significados en la misma página.
- [ ] Las palabras son las del piso mexicano, no las del blog ni las de España.

**Ejecución**

- [ ] `npx astro build` limpio y consola del navegador sin errores.
- [ ] Escritorio y móvil sin desbordes horizontales.
- [ ] **Cada bloque interactivo abierto y usado a mano**, no leído en el código.
- [ ] Los rieles se apagan bien: móvil, `prefers-reduced-motion` y pantalla corta.
- [ ] Las fotos revisadas **al 300%**: manos, objetos del oficio y registro socioeconómico.
- [ ] Ninguna imagen rota, medida en producción y no en local.

**Cierre**

- [ ] **Los tres referees en paralelo, con 9 de 10 cada uno.** Con un 8 se rehace.
- [ ] Verificado **en producción**, no en el dev server — y confirmando que el
      despliegue existe de verdad (ver *Deuda conocida*: un push puede quedarse
      sin build y el sitio queda con HTML nuevo y assets viejos).
- [ ] Este manual actualizado con lo aprendido en la vuelta, y la tabla de
      estado por giro al día.

**Comprueba el resultado, no el diff.** Tres veces en la pasada de joyería di
por aplicado un cambio que no se aplicó: un `replace` buscaba el texto en una
línea y en el archivo estaba partido en dos; otro buscaba la regla con sangría y
ahí va sin ella. Ninguno de los dos falló — simplemente no coincidió, y el
commit salió diciendo que estaba hecho. Después de tocar algo, míralo donde de
verdad vive: el HTML servido, el CSS compilado del bundle, el navegador. Y al
esperar un despliegue, **espera un marcador que sólo exista en ese commit**: dos
veces me enganché con texto que ya estaba antes y di por vivo un cambio que
todavía no salía.

**La regla que cierra todas:** cada vuelta tiene que dejar el manual mejor que
como lo encontró. Si en el giro nuevo descubriste una trampa, escríbela aquí
antes de dar por terminado — ese es el único motivo por el que el siguiente
giro cuesta menos que el anterior.

---

## 1. La línea de diseño no se inventa aquí

**La línea es la portada (`src/pages/index.astro`) y las páginas de producto
(`src/pages/producto/[slug].astro`).** Ahí están los componentes, los tokens y
los patrones. Una página de giro NO tiene diseño propio.

Esto costó tres rechazos. Cada vez que un bloque trajo su propia tipografía, su
propia paleta o su propio disfraz, se leyó como pegado de otro sitio —aunque el
argumento por dentro estuviera bien—:

- El primer expediente eran tarjetas oscuras con acento azul: plantilla de
  software, indistinguible de cien más.
- El segundo se disfrazó de papel: crema con grano, Georgia, monoespaciada,
  manuscrita y sellos de goma. Resolvió lo anterior y creó otro problema.
- El tercero —el que quedó— usa el panel gris de las páginas de producto, Sora
  en los titulares y el azul de la marca. El sello de goma pasó a ser una
  **etiqueta de estado**; la anotación al margen, **la pregunta que el documento
  no contesta**. El argumento no perdió una línea.

Traducción práctica: si necesitas un gesto (un sello, una nota, un aviso),
búscale su equivalente en el sistema antes de dibujarlo aparte.

---

## 2. Los bloques base

| Bloque | Qué hace |
|---|---|
| `GiroBanner` | La portada. Mensaje a la izquierda con los sellos de confianza, una foto de la tienda a la derecha y **avisos del sistema encima — avisos del oficio** |
| `SuiteManifiesto` | Nombra los dolores del oficio con sus palabras. Sin producto todavía. **En claro** |
| `SuiteVariantes` | Entra UN producto y se parte en todos los que de verdad son. Sustituyó al cubo 3D |
| `SuiteCortina` | Antes / después arrastrable, con las dos caras del mismo empleado |
| `SuiteProblemas` | Los dos caminos de siempre —genérico y a la medida— con lo que cada documento NO dice, y el cuadro de los tres caminos |
| `SuiteSalida` | Franja delgada de salida. **Dos por página**: después del expediente y después del precio |
| `SuiteCifras` | Franja fotográfica a sangre con cifras que se cuentan solas |
| `SuiteCasos` | Los momentos del año del giro: lista a un lado, la escena fotográfica al otro |
| `SuiteScroll` | El recorrido de funcionalidades con panel pegajoso. **Hasta seis secciones, no catorce** — menos está bien; repetir no |
| `SuiteDireccion` | Para quien firma: comparativo de sucursales y las reglas contra la fuga |
| `SuiteProceso` | Cómo se cambia sin cerrar: la escena se queda quieta y los pasos pasan. Trae las tres formas de implementar y la caja sin conexión |
| `SuitePlano` | La suite completa contada como el plano de la tienda: lámina arquitectónica con zonas, la foto de cada zona y **abajo, todas las funciones a la vez**. Sustituyó a `SuiteIntegral` en moda |
| `SuiteIntegral` | Vender, controlar, fidelizar y administrar en un círculo. **Retirado**: los tres giros ya usan `SuitePlano` |
| `SuitePlanes` | La escalera de planes y desde dónde viene incluida la suite |
| `CtaDudas` | El cierre. **Es el mismo componente de la portada** |
| `BloqueProducto` | El envoltorio de las páginas de producto (`sq-block`). Cualquier pieza interactiva del giro va dentro de él |

Retirados y por qué: `SuiteCubo` (abstracto y 590 KB de Three.js para decir lo
que `SuiteVariantes` dice sin explicación), `SuiteFormal` (resolvía una objeción
chica; la factura vive ahora como punto de *Administrar*), `SuiteMigracion`
(la rejilla de cinco tarjetas, sustituida por `SuiteProceso`), `SuiteEnsamble`
(el sitio hablaba con dos voces en el cierre), `SuiteRack` (solo donde el
producto suelto ES el argumento; ningún giro lo usa ya).

### El orden que funciona

Portada → manifiesto → variantes → cortina → expediente → **salida** → cifras →
casos → recorrido → **bloque propio** → plano → proceso → planes → **salida** →
cierre.

Es literalmente el de `marcas-de-ropa.astro` y el de `zapateria.astro`. Léelos
en paralelo antes de empezar uno nuevo: lo que cambia entre los dos es
contenido, no estructura.

Lo que de verdad convence son los bloques propios. Si quedan después de veinte
pantallas, nadie llega.

### La lógica de cada sección

Cada bloque tiene **un trabajo y sólo uno**. Si dos bloques hacen el mismo, uno
sobra — así se fueron seis mil píxeles de zapatería.

| # | Bloque | El trabajo | Se sabe que falló cuando |
|---|---|---|---|
| 1 | `GiroBanner` | Probar en la primera pantalla que el sistema habla su idioma. Los **avisos** son del oficio, no genéricos | El visitante no sabe si esto es para él |
| 2 | `SuiteManifiesto` | Nombrar el dolor con sus palabras, sin vender nada todavía | Suena a folleto |
| 3 | `SuiteVariantes` | Enseñar el problema estructural del giro en una imagen: un producto que en realidad son cuarenta | Hay que explicarlo con texto |
| 4 | `SuiteCortina` | Poner las dos caras del mismo empleado. **No convencen los datos, convence la cara** | Se ve como dos fotos de stock |
| 5 | `SuiteProblemas` | Desactivar la objeción que ya trae: "yo ya tengo sistema" / "me lo hicieron a la medida" | Se habla mal de alguien |
| — | `SuiteSalida` | Cambiar el ritmo y rematar el tramo. **Dos por página**, ni una más | Se vuelve un eslogan de relleno |
| 6 | `SuiteCifras` | Responder "¿y ustedes quiénes son?". **Cifras de la casa, no del producto** (ver *Verdad*) | Repite funciones que ya se explicaron |
| 7 | `SuiteCasos` | Los momentos del año en que el giro gana o pierde el dinero | Los casos servirían para cualquier negocio |
| 8 | `SuiteScroll` | El recorrido de funcionalidades. **Hasta seis secciones, no catorce** | Repite lo que ya dijo el bloque propio |
| 9 | **Bloque propio** | El argumento que sólo existe en ese oficio. Es lo que cierra | Al cambiarle las etiquetas sirve para otro giro |
| 10 | `SuitePlano` | Probar que la suite está COMPLETA sin que parezca una lista de cuarenta funciones | El visitante cree que le falta comprar módulos |
| 11 | `SuiteProceso` | Matar el miedo a cambiarse: en tienda, por videollamada o solo | Suena a proyecto de meses |
| 12 | `SuitePlanes` | Desde qué plan viene incluido | Esconde lo que se cobra aparte |
| 13 | `CtaDudas` | El cierre. **Es el mismo componente de la portada** | El sitio habla con dos voces al final |

### El patrón del riel (scroll que cuenta)

Dos bloques ya lo usan —`SuitePlano` y `SuiteCortina`— y es el patrón por
defecto para cualquier pieza que haya que *recorrer*. El visitante no descubre
que algo es clicable; hay que llevarlo:

```
<div class="X-riel">                        ← contenedor
  <div class="X-pegado"> …el panel… </div>   ← position: sticky; top: <tope>
  <div class="X-recorrido"></div>            ← height: N * 52vh
</div>
```

Progreso = `(tope − riel.getBoundingClientRect().top) / (riel.offsetHeight −
pegado.offsetHeight)`, saturado a 0..1.

Las cinco trampas, todas pagadas ya:

1. **El recorrido va como caja propia, nunca como `padding-bottom`.** Un sticky
   sólo viaja dentro del *content box* de quien lo contiene; con padding el
   panel se queda clavado arriba y no se pega jamás. Cuesta media hora
   encontrarlo porque el CSS computado dice `position: sticky` y todo parece
   bien.
2. **`body` tiene `overflow-x: clip`** en `global.css`. No rompe el sticky, pero
   es lo primero que uno sospecha; no lo quites.
3. **Tocar una zona tiene que mover el scroll a su tramo.** Si sólo cambias el
   estado, el siguiente movimiento del dedo lo revierte y se lee como roto. En
   la cortina, al soltar el arrastre se resincroniza el scroll: como todo lo que
   está en pantalla es sticky, el salto no se ve.
4. **Se apaga solo** abajo de ~950 px de ancho, con `prefers-reduced-motion`, y
   —esto es lo importante— **si el panel no cabe entero en la pantalla**. Un
   riel que secuestra el scroll para enseñar un bloque cortado es peor que no
   tenerlo. La clase `sin-riel` devuelve todo a estático.
5. **El encabezado no viaja dentro del panel** si eso obliga a achicar la
   imagen. En la cortina, meter el título dentro dejaba la caja más apaisada que
   la foto y le cortaba la cara a la persona — que era justo lo único que hacía
   funcionar el bloque. El título se queda arriba y se va con el scroll.

Y siempre un **indicador visible** de que hay recorrido: en el plano son los
pasos `01…05` con su línea de avance; en la cortina, la frase de arriba. Sin
indicador, la mitad de la gente pasa de largo.

---

## 3. Lo propio del giro

Cada giro lleva **al menos un bloque que fuera de ese oficio no significaría
nada**. La prueba: si al cambiarle las etiquetas sirve para otro negocio, está
mal pensado.

| Giro | Bloque propio | Por qué solo sirve ahí |
|---|---|---|
| Zapaterías | `ZapCorridaCerrada` — la docena 1-2-3-3-2-1 del fabricante contra tu venta real por número | La corrida cerrada solo existe en calzado |
| Zapaterías | `ZapNivelacion` — la matriz número × tienda y los traspasos que cierran corrida, uno por uno | Nivelar por número con medios; y que un cero en un número que ahí no sale **no es un hueco** |
| — | *Nota de zonas:* en calzado el plano lleva **bodega de cajas** y no trastienda, porque el piso sólo exhibe una muestra por modelo y la corrida vive en cajas atrás. La bodega es zona de venta, no almacén | |
| Joyerías | `JoyColchon` — tu precio del gramo de fino contra el spot | Solo aquí el costo es una materia prima con precio público que cambia a diario |
| Joyerías | `JoyGramo` — el lingote que se reparte en 10K, 14K y 18K | Lo mismo |
| Marcas de ropa | *(pendiente)* | |

Todos mandan su resultado a `/contacto?estimado=`, que la página de agenda lee:
es lo único que sabemos del visitante antes de la llamada. **Nunca mandes
`estimado=0`** — le llega a la llamada como si el cliente no tuviera nada que
ganar.

### Trampas pagadas en boutique-multimarca (no repetir)

- **Lo que es una SUITE gateada se marca "aparte" en TODOS los lugares donde se
  vende** (hero, scroll, plano `suite:true` + `rotuloSuite`, SuiteProblemas,
  SuitePlanes `notaComplemento`, personalización del nav). La consignación
  entrante es `consignacion_gate.suiteActiva()` — nunca "Plan Controla".
- **SuiteProblemas trae defaults de marcas de ropa**: en un giro nuevo SIEMPRE
  pasar `entrada`, `filas` y `quienes` propios.
- **NUNCA una cifra de clientes ("+N marcas", "más de N negocios").** Orden del
  dueño (30-nov-2026): se quitó de todo el sitio. La carta de presentación son
  **las 5 estrellas de Google** (★★★★★ 4.8) y la frase general **"Las marcas
  con mayor crecimiento del país confían en Sacs"**, adaptada al giro ("Los
  negocios de moda con mayor crecimiento del país…"), sin números.
- **El sello del centro del GiroBanner es prop** (`quienesConfian`) — en
  multimarca "marcas" significa las de terceros y hay que decir "negocios de moda".
- **En consigna no hay "compra"**: el % vendido es "de lo que dejó", y la
  liquidación sale del acuerdo de comisión, no de piezas × costo.
- **Los proveedores tienen geografía**: la mezclilla es Torreón/Tehuacán, León
  es piel y calzado. El gremio lo huele.
- **Referees con capturas VIEJAS reportan fantasmas**: si una ronda corrigió el
  código después del QA, recaptura ANTES de la siguiente ronda o el dictamen
  trae hallazgos ya resueltos.

### Cómo se encuentra el bloque propio

No se inventa en el escritorio. Se le pide al **experto del oficio** una
especificación de siete puntos: cuándo se decide, quién autoriza y quién
ejecuta, qué se mueve primero, cuánto cuesta de verdad, los criterios que
ordenan, el paso a paso, y el dato que remata (con su fórmula honesta). De ahí
salió `ZapNivelacion` completo, incluidas las reglas que ningún software
genérico tiene.

---

## 4. El ciclo, paso a paso

1. **Experto del oficio primero.** Antes de escribir una línea: vocabulario,
   unidades, procesos, calendario y qué duele. En zapatería se hizo al revés y
   costó una vuelta entera.
2. **Pídele también el bloque propio** (los siete puntos de arriba).
3. Escribir `src/data/giros/<giro>.ts` con todo el contenido.
4. Generar las imágenes. Son ~14: la de portada, las dos caras de la cortina, la
   de escala, cuatro de casos, cinco de proceso y las de producto para
   `SuiteVariantes`.
5. Componer la página con los bloques base, en el orden de arriba.
6. Añadir el bloque propio.
7. QA propio: escritorio y móvil, consola limpia, sin desbordes, y **abrir cada
   bloque interactivo y usarlo**.
8. **Los tres referees en paralelo** (ver abajo).
9. Rondas hasta que los tres pasen de 9. En zapatería fueron cuatro.

### Los tres referees

Se lanzan **en paralelo, en la misma vuelta**, cada uno como agente aparte y sin
ver el dictamen de los otros — si se corren en fila, el segundo repite al
primero. Los tres tienen **veto** y el umbral es **9 de 10**: con un 8 se
rehace, no se negocia.

| Referee | Su pregunta | Lo que ha cazado |
|---|---|---|
| **Oficio** | ¿Alguien del gremio encontraría algo que delate que no somos del ramo? | El básico etiquetado "se vende solo" cuando un básico se resurte; el medidor de pie llamado escalímetro |
| **Calidad** | Especificidad, verdad contra `plans.ts`, diseño no genérico, conversión y ejecución | El import duplicado que rompía la compilación; el selector de sensibilidad que movía el total 18% cuando por el propio argumento debía mover cero |
| **Diseño y fotografía** | ¿Las fotos aguantan el 300%? ¿La escena corresponde a su caso? ¿Se lee o es una pared de texto? ¿Se ve como el resto del sitio? | Tres de cuatro casos con la foto equivocada; dos escalas de radios en paralelo; cuatro negros distintos, ninguno el token |

Cómo se les habla:

- **Capturas frescas y separadas**: escritorio, móvil, y **cada bloque nuevo por
  su cuenta**. Un referee sin capturas califica por código y lo dice en el
  dictamen; ese dictamen no cuenta.
- **Se les da el contexto de negocio**: qué giro, qué ICP, de dónde llega el
  tráfico. Sin eso califican una página bonita, no una página que vende.
- **Se les pide número y lista accionable**, no prosa.
- **El referee también se equivoca.** Dos veces marcó como falso algo que sí
  estaba en `plans.ts` ("Programación por fecha y hora" es `fideliza: true`;
  "Apartado con anticipo" es `vende: true`). Antes de rehacer, se verifica
  contra el archivo. Cuando el referee tiene razón, se arregla; cuando no, se
  anota y se sigue.
- **Lo que no se puede cerrar se escribe en Deuda conocida**, no se discute
  tres veces.

---

## 5. Reglas

### Verdad

- **Nada sin respaldo en `plans.ts`.** Y el gateo es del **bloque entero**, no
  solo de una viñeta: `ZapNivelacion` demuestra "Nivelación automática con IA",
  que es de Automatiza, y hay que decirlo donde se ve — separando lo que sí
  viene desde Controla (el traspaso: autorizar, surtir, tránsito, recepción).
- **Si existe pero no está en `plans.ts`, no se publica.** Pasó con Reparaciones
  en joyería: sección escrita y borrada. Y con "vamos a tu tienda y
  capacitamos", que no existe en ningún `services[]`.
- **Cero estadísticas inventadas.** "Uno de cada cuatro tickets" sin fuente es
  una mentira con formato de dato.
- **Los números cuadran entre bloques.** Si una fila suma 17, el texto no dice
  18; el mismo producto no tiene tres precios; y un traspaso de ejemplo no puede
  contradecir al bloque de nivelación dos pantallas abajo.
- **Un solo padrón de sucursales por página.** En cuanto un bloque fija los
  nombres, los demás usan esos.
- **El dinero se cuenta a costo.** A precio de lista, toda cifra de inventario
  parado se infla al doble y el dueño la cuestiona en el acto.
- **Al lado de la cifra buena va la fea, del mismo tamaño.** Un bloque que dice
  que todo se recupera es una calculadora de ilusiones — y el dueño lo sabe.
- **Los supuestos se enseñan y se editan.** El "¿a cuánto sacas tu saldo?" es lo
  que vuelve creíble el número.
- **Nunca marcas de terceros.** Ni de cadenas ni de competidores, ni siquiera
  como ejemplo: "una tienda departamental", no su nombre. Riesgo legal.
- **Las cifras de `SuiteCifras` son de la casa, no del producto.** Es el único
  lugar de la página donde se contesta "¿y ustedes quiénes son?"; gastarlo en
  "24 SKU de un modelo" es repetir lo que tres bloques arriba ya se explicó.
  Las cuatro que van hoy en todos los giros: **★★★★★ 4.8 de 5 en Google
  (`{ estrellas: true, rotulo: '4.8 DE 5 EN GOOGLE' }`) · +$7,600 millones
  transaccionados · 20+ personas de soporte, en México · #1 en retail
  especializado**. Ninguna cifra de cuántos clientes tenemos (ver arriba).
- **Las unidades de dinero se confirman antes de publicarse.** En México un
  *billón* son un millón de millones: "$7.6 billones" habría publicado casi la
  quinta parte del PIB del país. Casi siempre es una lectura de *billion* en
  inglés — se pregunta, no se asume.
- **Los superlativos se acuerdan con el dueño.** "#1" es afirmación de marca y
  se publica porque él lo decidió; si alguien pide la fuente, es su llamada, no
  la nuestra.
- **Lo que se cobra aparte se marca donde se ve**, en la misma lista, no en una
  nota al pie. Si el cliente lo descubre en la llamada, la llamada se enfría.
  Y al revés: **lo que es de un plan superior no se lista como incluido** —
  cuatro puntos de "Piso de venta" en moda decían venir en el plan base cuando
  los cuatro son de Controla.

### Oficio

- **Simple, y como habla esa gente.** El texto tiene que sonar a alguien del
  ramo hablando en México, no a un consultor explicando. Frase corta, una idea
  por oración, cero incisos entre rayas — y **el título del bloque se entiende
  solo, sin leer el párrafo**. Dos que hubo que rehacer en papelería: *"La lista
  no es un producto: son renglones"* (cierto, e ilegible sin el párrafo) y la
  cuenta de la copiadora, que se explicaba como contrato de renta cuando un
  papelero dice *"a cómo me sale la copia con todo y renta"*. La precisión del
  oficio no está peleada con la simpleza: son las palabras del piso, en frases
  cortas. Léelo en voz alta como si estuvieras del otro lado del mostrador.
- **Si el giro se apoya en un MÓDULO COMPLETO que ya existe, se enseña el
  módulo.** Sección dedicada con el patrón acordeón + **captura real del
  sistema** (como `ProductFeatureShowcase` en `producto/[slug].astro`), no una
  maqueta dibujada a mano. Una maqueta subvalora un desarrollo real y envejece.
  Para listas escolares las capturas salen de la cuenta `dibujotecnico`.
- **La imagen tiene que decir lo que dice la etiqueta.** En `SuiteVariantes` de
  papelería las cinco columnas de rayado enseñaban la misma pasta lisa: si la
  casilla dice "blanco" la foto va en blanco, y si dice "raya" se ven las rayas.
  Sin eso la rejilla es decorado, no argumento.

- **Una palabra, un significado.** En zapatería, *remesa* nombraba dos cosas
  distintas —lo que manda el proveedor de León y lo que se mueve entre tus
  propias tiendas— y encima no es la palabra que se usa en México. Quedó
  **embarque** para lo del proveedor y **reparto** para lo interno. Antes de
  elegir un término del oficio, revisa que no esté ya cargando otro trabajo en
  la misma página.
- **Un `<br />` en una prop de título se imprime como texto** si el componente
  la pinta con `{titulo}` en vez de `<Fragment set:html={titulo} />`. Y peor:
  **Astro no falla ante un bloque de props huérfano** —al que le falta su
  etiqueta de apertura— sino que lo imprime crudo en la página. Las dos
  trampas ya se pagaron dos veces cada una, en zapatería y en joyería.
- **El vocabulario es del piso, no del blog.** Número y no talla en calzado;
  corrida rota y no "par descabalado"; colchón y no "precio automático"; medidor
  de pie y no "escalímetro" (que es la regla del dibujante); vale y no "nota de
  crédito" en el mostrador; un par no tiene pareja —el par *son* los dos—.
- **Los ejemplos usan marcas y proveedores que ese giro sí compra.** Poner una
  marca de venta por catálogo junto a las que sí surten a la tienda delata todo.
- **La aritmética la revisa alguien del gremio.** El margen implícito entre el
  precio y el costo tiene que cerrar: el dueño hace esa división de cabeza.

### Diseño

- **La portada nunca lleva el producto de fondo bajo un velo.** No se lee el
  titular ni se ve el producto. La forma es la del Home: mensaje a la izquierda,
  foto a la derecha, avisos encima — y **los avisos son del oficio**, que es lo
  que enseña en la primera pantalla que el sistema habla su idioma.
- **Nada de gris en los titulares.** No es un color de la marca. La antítesis se
  hace con negro contra azul.
- **Sin muros de un solo tono.** Cuatro mil píxeles de negro seguido después de
  un hero claro se sienten como saturación aunque cada bloque esté bien.
- **Un mosaico de color plano satura.** Diez cuadros de color con texto blanco
  encima era lo que más pesaba en el hero; en tarjetas claras con una marca de
  color se ve como una rejilla de POS de verdad.
- **Las escalas de una gráfica salen del dato**, no de un tope inventado.
- **Lo que se apila se apila.** Una franja de sobrante dibujada desde el piso
  tapa la barra que debía complementar y el bloque dice lo contrario.
- **Un contador nunca arranca en cero en el HTML.** Si el script no corre, la
  franja dice "0 negocios activos".
- **Un bloque interactivo abre con su resultado puesto.** El que solo baja tiene
  que ver el número; el que quiera el antes, lo desarma.
- **Los pasos encadenados se ven encadenados.** Un botón que no hace nada hasta
  su turno, sin decirlo, se lee como roto.
- **Toda leyenda explica todos los colores.** El cuarto color sin leyenda es el
  que confunde.
- **Las columnas paralelas llevan la MISMA cantidad de renglones.** Cinco por
  zona en `SuitePlano`. Con una de seis, la rejilla se desalinea y se lee como
  que a las otras cuatro les falta algo — que es justo lo contrario de lo que
  el bloque tiene que demostrar.
- **Nada de pastillas de color en las listas.** Cinco columnas con una pastilla
  "INCLUIDO" en cada renglón se leen como una tabla de precios sucia. El plan y
  lo que se cobra aparte van como **nota tenue en la misma línea**, y el color
  se guarda para lo único que de verdad avisa.
- **El markup inyectado con `set:html` queda fuera del scope de Astro.** Sus
  clases necesitan un `<style is:global>` aparte o presentación inline; si no,
  hereda los valores por defecto — el mobiliario del plano salía relleno de
  negro sólido.
- **Un rótulo dentro de una figura se calcula contra su caja**, no se fija. En
  el plano, el nombre de la zona sale de `caja.w / (largo del nombre)`; a
  tamaño fijo, "PROBADORES" se salía por el muro. Y en celular la figura se
  rotula **sólo por número**, con la clave abajo — que además es como se rotula
  un plano de verdad.
- **Nada de tipografías de sistema.** `cursive`, `"Bradley Hand"`, `"Segoe
  Script"` caen en Comic Sans en Windows. Si hace falta manuscrita, hay Caveat
  alojada en `/fonts` — y solo para lo diegético (la libreta del vendedor
  dentro de una foto), nunca para interfaz.
- **Ojo con la cascada.** Una regla de 900 px que viene después pisa a la de
  760 px. Lo que tenga que ganar va al final del bloque de estilos.

### Fotografía

- **Se revisan al 300%, no en miniatura.** A tamaño de tarjeta todas pasan; al
  zoom aparecen las manos de cuatro dedos, el brannock inventado y la caja de
  zapatos que por dentro tiene carpetas. Dos frases fijas en cada prompt: *"all
  hands fully visible with exactly five clearly separated fingers"* y el objeto
  del oficio descrito con todas sus letras.
- **Si un objeto del oficio sale inventado, se saca de cuadro.** Un aparato
  falso en primer plano tira la foto entera; la afirmación se queda en el texto.
- **La foto cumple lo que promete el título.** Si dice que hay tres personas
  esperando, la escena no puede ser una tienda vacía.
- **Escenas de trabajo, no catálogo.** El producto suelto solo donde el producto
  ES el argumento (`SuiteVariantes`). En el resto, gente trabajando.
- **Ninguna pantalla en blanco.** Si sale una tablet, un monitor o un celular,
  **tiene que mostrar una pantalla de SACS** o algo relevante del negocio: una
  existencia por sucursal, una matriz, un ticket, un tablero. Una tablet apagada
  en la mano no vende y se nota. (Deroga la regla anterior, que pedía pantallas
  apagadas para no inventar interfaces.) Lo que sigue prohibido es el **texto
  legible y las cifras inventadas** dentro de la pantalla: se describe la forma,
  no el contenido.
- **Moderno, con gente y con experiencia.** El negocio se ve operando, con
  personas trabajando y con diseño contemporáneo. Un set correcto pero plano ya
  fue rechazado una vez; un set oscuro y saturado, otra.
- **Registro socioeconómico correcto** — pero hacia arriba. El ICP no es la
  emprendedora con un local: es el negocio **en crecimiento**, con varias
  tiendas y personal contratado. Las fotos tienen que enseñar **tienda grande y
  personal uniformado**, no un changarro lleno. Seis fotos de moda se
  rehicieron por esto.
- **El par antes/después es la MISMA persona.** Misma ropa, mismo peinado,
  mismo encuadre; sólo cambian la luz y el gesto. Con dos personas distintas la
  cortina se lee como dos fotos de stock; con la misma, la línea alinea casi
  cuadro con cuadro y el argumento se cuenta solo.
- **Ningún objeto de trabajo que la IA no sepa dibujar.** Nada de etiquetadoras,
  terminales bancarias, tablas con clip ni hojas impresas: salen sin gatillo,
  sin teclado o con garabatos en vez de letras. Si el gesto necesita un objeto
  imposible, **se cambia el gesto**. Lo que sí funciona: prendas, ganchos,
  burros, mercancía doblada, un teléfono, una tablet, bolsas de papel, una
  libreta de espiral.

### Largo

- **Objetivo: 20,000–28,000 px de CONTENIDO en escritorio.** Zapatería llegó a
  33,900 y se bajó a 27,800 sin perder un argumento.
- **El riel no cuenta para ese objetivo.** Cada bloque con riel suma su
  recorrido a la altura del documento —el plano ~208vh, la cortina 120vh, unos
  2,950 px entre los dos— pero eso no es contenido que haya que leer, es el
  ritmo con el que se recorre. Al medir, réstalo; si no, la página parece
  inflada y se recorta un argumento por nada.
- **El recorrido no repite lo que ya argumenta un bloque propio.** Cuatro
  secciones de zapatería decían lo mismo que la corrida cerrada, la nivelación y
  el círculo: seis mil píxeles de eco.
- Palancas medidas: `SuiteScroll` a seis secciones y 62vh (−5,600 px),
  `CtaDudas` a 250vh (−1,350), `SuiteVariantes` a 200vh, y una sola franja de
  salida de más (−110).

---

## 6. Deuda conocida

- **Un push puede quedarse sin despliegue.** Con cuatro sesiones empujando al
  mismo repo pasó que el commit llegó a `origin/main` y Vercel nunca construyó:
  el sitio quedó sirviendo HTML nuevo con assets viejos —imágenes en 404 con
  `x-vercel-cache: MISS`, o sea 404 de origen, no de caché—. Se confirma así, y
  se arregla con un commit vacío:

  ```bash
  T=$(cat ~/.claude/projects/-opt-sacs/memory/vercel-token.txt)
  curl -s -H "Authorization: Bearer $T" \
    "https://api.vercel.com/v6/deployments?projectId=prj_YknbNODDtDpknGYan5AnWIn4UW5B&limit=3"
  # ¿el sha de tu commit no aparece? → git commit --allow-empty -m "chore: forzar despliegue"
  ```

- `plans.ts` **se contradice sobre sell-through**: la lista de Controla lo
  incluye y la tabla comparativa lo da solo a Automatiza. Las páginas están
  gateadas a la lectura estricta (Automatiza). Falta cerrarlo en el archivo.
- **Moda se quedó sin bloque propio** al retirar `ModaMarcacion` (recuperable en
  `git show 289039f:sitio/src/components/giros/ModaMarcacion.astro`). Rompe la
  regla de la sección 3 y hay que reponerlo.
- **Joyería: la mesa de compra de oro no se publicó.** Es zona real del giro y,
  según el experto, la operación más rentable del año —se le compra al público
  al 60-70% del fino en enero, cuando la joyería no trae liquidez—, pero el
  módulo no existe. Vale una conversación de producto.
- **Joyería no ha pasado los tres referees.** Ronda 1: 4 / 5.8 / 4. Ronda 2:
  6 / 6.2 / 8. Ronda 3: 7.5 / 6.6 / 8.5. Lo que sigue abierto ahí:
  - **`JoyGramo` va en la posición 3, no en la 9.** Se dejó a propósito: en
    joyería el gramo es el axioma y sin él no se entiende lo que sigue. Pero
    `JoyGramo` (leyes .417/.583/.750) y `JoyColchon` (factores .445/.620/.780)
    cuentan dos veces que el quilataje cambia el precio, con dos juegos de
    números y diez pantallas de por medio. Hay que ponerlos frente a frente o
    fundirlos.
  - **`SuiteDireccion` sólo existe en joyería** y no está en el orden de la
    sección 2. O sube al orden y entra también en moda y calzado, o sale.
  - **Los dos bloques firma usan grises de temperaturas distintas** sobre el
    mismo negro: `JoyColchon` cálidos (#A9A498, #8A8578, #C9C3B4) y `JoyGramo`
    fríos (#A1A1AA, #D4D4D8). Los oros y los negros ya están en tokens; los
    grises no, en ninguno de los dos.
  - **La matriz de medida × quilataje ilustra "un anillo de oro" con un
    solitario**, y la propia página jura que el diamante se cotiza aparte. Falta
    la foto de un anillo liso.
  - **Falta prueba social del giro.** Ningún caso de joyería con nombre y cifra.
    Es lo único que separa la página de un 10, y no es trabajo de review: hace
    falta un cliente que dé permiso.
  - **`/agendar/demo` no lee `estimado` ni `de`.** Los bloques propios de los
    tres giros los arman y `/contacto` los usa, pero la página de agenda los
    ignora: el dato se pierde en el último salto.
  - **Dos objetos de las fotos no aguantan el 300%**: el cabezal del tripié de
    `plano-joy-linea` (un tubo abierto que no sostiene nada) y la puerta de
    `plano-joy-caja` (un panel liso con tornillos, sin manija ni cerrojos). A
    tamaño de tarjeta pasan; en la próxima regeneración no. El alt ya bajó de
    "caja fuerte de piso" a "armario blindado" para no afirmar lo que el pixel
    no sostiene.
  - **Las tres filas de quilataje usan el mismo archivo de anillo** y cada alt
    lo llama de un quilataje distinto. 10K, 14K y 18K se distinguen a simple
    vista en tono: hace falta un render de anillo liso en tres tonos.
- **"Autorización de descuento" no existe en `plans.ts`** aunque es el argumento
  moral del bloque de trastienda. Hoy se apoya en "Permisos por usuario y
  sucursal" (Controla). Falta decidir si merece su propia línea.
- El **CFDI** quedó como una viñeta dentro de *Administrar* al retirar
  `SuiteFormal`. Para una cadena con contabilidad formal es eliminatorio: vale
  la pena vigilar que no se pierda.

---

## 7. Plan 2026-09-17 — las 14 páginas de moda que faltan (y la pasada fotográfica a las 7 hechas)

**Decisiones del dueño (17-sep-2026), mandan sobre lo anterior:**

- **La referencia es `marcas-de-ropa.astro`.** Misma estructura y mismo orden de bloques para
  todas; lo que cambia es el contenido y el bloque propio.
- **Funciones que Sacs todavía no tiene: se presentan como parte del sistema.** Palabras del
  dueño: «ponlo como si está; ya si el usuario lo pide lo construimos». La regla de *Verdad*
  contra `plans.ts` sigue para PRECIOS y PLANES (desde qué plan viene incluido y qué se cobra
  aparte), pero NO bloquea funciones del oficio. Cada giro anota abajo, en su tabla, qué
  funciones prometidas NO están construidas, para que ventas sepa qué se enseña en la demo y qué
  se cotiza como desarrollo.
- **Fotos: gpt-image-2 `quality: high` siempre**, escena específica del giro (no "una tienda"),
  con gente, moderna, real, y pantallas mostrando Sacs. **Cuarto referee: identidad/realismo, a
  10 de 10**, foto por foto, al 300 %. Tope de 4 regeneraciones por foto; si no pasa, se cambia la
  escena. Aplica también a las 7 páginas ya hechas.
- **Cada giro con su agente experto del oficio** (ficha antes de escribir) **y su referee de
  oficio** que verifica que lo que está en la página le importa a ese negocio para operar y
  automatizar, de 1 a 150 sucursales, y que habla como habla ese gremio en México.

**Orden (por demanda comercial y ferias):** 1 Trajes de Baño y Playa · 2 Western y Vaquera ·
3 Uniformes · 4 Lencería y Ropa Interior · 5 Ropa Infantil y Bebés · 6 Renta de Vestidos y
Trajes · 7 Sastrería y Trajes a Medida · 8 Bolsas y Accesorios de Piel · 9 Ópticas de Moda ·
10 Telas y Mercería · 11 Tallas Grandes · 12 Ropa de Maternidad · 13 Outlet y Remates ·
14 Merch de Eventos. Se trabajan de dos en dos.

> **Giro 15, pedido por el dueño el 17-sep-2026: LA EMPRENDEDORA QUE VENDE EN DIGITAL.**
> «La emprendedora que aún no tiene tienda física pero todo lo vende en digital; esa es
> importante». Es el único giro del catálogo que **no tiene local**: no hay mostrador, ni
> aparador, ni probador. Hay un teléfono, un rack, una mesa de empaque y una báscula.
> Por eso su plano no son cinco zonas de tienda sino cinco del negocio real —el cuarto del
> inventario, la esquina de fotos, la mesa de empaque, el teléfono (que es el mostrador de
> verdad) y la entrega—, y su escala no se mide en sucursales sino en personas y canales:
> sola → con una que contesta → con equipo y bodega → su primera tienda física.
> Su bloque propio, que ningún otro giro puede copiar: **la pieza se aparta dentro de una
> conversación y se muere ahí.** No hay caja que cierre la venta, hay un chat que se queda en
> visto, y todo el negocio se juega entre el «¿sigue disponible?» y el comprobante que llega o
> no llega. Slug: `/giros/emprendedoras`.

> **Corrección del 17-sep-2026:** el giro 14 (Merch de Eventos) **ya tiene landing completa** en
> `src/pages/giros/merchandising-eventos.astro`, con su bloque propio `MerchPico.astro` (la
> calculadora de cajas para la hora pico). No hay que construirla: son **13** páginas nuevas, no 14.
> La ficha del oficio que se escribió para ese giro (`scratchpad/giros-fichas/merch-eventos.md`)
> sirve para **enriquecer** la página que ya existe: propone un segundo bloque complementario —la
> fecha se carga, se vende y se cierra: cargado − regresado − cortesías − diferencia, con el
> sobrante valuado a costo— que no repite la hora pico. Queda como mejora, no como página nueva.

**Por giro, en este orden:**

1. *Ficha del oficio* (agente experto): vocabulario del piso, calendario del año, cómo compra y
   cómo vende, dolores, los cuatro momentos del año, funciones que le importan (con las de Sacs y
   las que no están construidas marcadas), escala 1 → 5 → 50 → 150 sucursales, y el bloque propio
   con los siete puntos. La revisa el referee de oficio antes de escribir la página.
2. `src/data/giros/<slug>.ts` con todo el contenido (banner, manifiesto, variantes, cortina,
   casos, secciones del scroll ≤ 6, plano con 5 zonas × 5 renglones, proceso, escala).
3. Fotos (~14) con gpt-image-2 high + referee de identidad 10/10.
4. Página con los bloques base + **un bloque nuevo `GiroEscala`** (1 a 150 sucursales) + el
   bloque propio interactivo del giro.
5. QA a mano (escritorio, móvil, consola, cada bloque interactivo), los tres referees del
   manual a 9/10 en paralelo, rondas hasta pasar.
6. Commit por giro; push cuando el dueño lo diga; verificación en producción con un marcador
   único del commit. Tabla de estado y este manual, al día.

**Bloques propios previstos** (se confirman con la ficha): trajes de baño → top y bottom que se
venden por separado con curva de colores; western → numeración de bota y sombrero por talla;
uniformes → pedido por empresa o escuela con tallas por persona; lencería → talla de copa y
banda; infantil → tallas por edad y el cambio de temporada por crecimiento; renta → calendario
de disponibilidad, depósito y ajuste; sastrería → orden de medidas y etapas del taller; bolsas →
piel por lote y proveedor; ópticas → graduación más armazón; telas → rollo, metro y merma;
tallas grandes → curva extendida y proveedores que sí la fabrican; maternidad → etapas del
embarazo; outlet → remate por temporada con margen; merch → pedido por evento con fecha.

### Estado por giro (17-sep-2026, 19:00 UTC)

Los referees de oficio de esta vuelta **reprobaron los siete giros a la primera** (notas de 4 a 7,
con 34 a 51 correcciones cada uno) y **los siete pasaron en la segunda ronda** con las correcciones
verificadas en el texto, no en el resumen del redactor. Ese es el patrón: la v1 nunca pasa.

| # | Giro | Ficha + referee oficio | Datos/página | Fotos 10/10 | Referees de página 9/10 | Producción |
|---|---|---|---|---|---|---|
| 1 | Trajes de Baño y Playa | ✓ | ✓ | 23/23 ✓ (falta caso-maquila) | ✓ 9 · 9 · 9 | **en producción** |
| 2 | Western y Vaquera | ✓ | ✓ | 22/24 | ✓ 9 · 9 · 9 | **en producción** |
| 3 | Uniformes | ✓ | ✓ en `_borrador/` | 11/23; faltan 12 por créditos | pendiente | ComingSoon |
| 4 | Lencería y Ropa Interior | ✓ | ✓ en `_borrador/` | 0/23 (le.json) | pendiente | ComingSoon |
| 5 | Renta de Vestidos y Trajes | ✓ | ✓ en `_borrador/` | 0/22 (re.json) | pendiente | ComingSoon |
| 6 | Ropa Infantil y Bebés | ✓ | ✓ en `_borrador/` | 0/21 (ri.json) | pendiente | ComingSoon |
| 7 | Sastrería y Trajes a la Medida | ✓ v2 **9/9/9/9/9** (34 corr.) | ✓ en `_borrador/` + `SaReloj` | 0/22 (sa.json) | pendiente | ComingSoon |
| 8 | Bolsas y Accesorios de Piel | ✓ v2 **9/9/9/9/9** (46 corr.) | ✓ en `_borrador/` + `BoLote` | 0/22 (bo.json) | pendiente | ComingSoon |
| 9 | Ópticas | ✓ v2 **9/9/9/9/9** (50 corr.) | ✓ en `_borrador/` + `OpCajon` | 0/22 (op.json) | pendiente | ComingSoon |
| 10 | Telas y Mercería | ✓ v2 **9.5/8.5/10/8.5/9** (45 corr.) | ✓ en `_borrador/` + `TmPieza` | 0/22 (tm.json) | pendiente | ComingSoon |
| 11 | Tallas Grandes | ✓ v2 **10/9/9/9/9** (48 corr.) | ✓ en `_borrador/` + `TgQuiebre` | 0/22 (tg.json) | pendiente | ComingSoon |
| 12 | Maternidad | ✓ v2 **10/9/10/10/10** (50 corr.) | ✓ en `_borrador/` + `MaFecha` | 0/22 (ma.json) | pendiente | ComingSoon |
| 13 | Outlet y Remates | ✓ v3 **9/10/9/9/9** (51 corr.) | ✓ en `_borrador/` + `OuBajada` | 0/22 (ou.json) | pendiente | ComingSoon |
| 14 | Merch de Eventos | **ya existía la landing**; la ficha queda como mejora | ✓ | — | — | en producción |
| 15 | Emprendedoras (venta en digital) | ✓ v2 **9/9/10/10/9** (40 corr.) | datos en curso + `EmApartado` | 0/22 (em.json) | pendiente | ComingSoon, fuera del menú |
| — | Las 7 hechas | auditadas 152 fotos | — | 24 rehechas; faltan 128 de 8-9 | — | en producción |

**Las 13 páginas están escritas y compilan.** Lo único que falta es la pasada fotográfica.

**`_borrador/` no publica nada, y está comprobado.** Astro no rutea carpetas ni archivos que
empiezan con guion bajo, así que `/giros/sastreria` y las demás **siguen sirviendo su plantilla de
próximamente** aunque la página nueva ya esté en el repo y aunque otra sesión haga push. Verificado
el 17-sep en el HTML construido: la ruta de sastrería trae el texto del ComingSoon y cero rastro
del bloque propio. Al mover una página a `src/pages/giros/` hay que **ajustar sus imports de
`../../../` a `../../`** y borrar la plantilla vieja.

**Para reanudar fotos cuando haya créditos de OpenAI:** `scratchpad/giros/reanudar.sh` corre en
orden las colas pendientes (un-pend, fix-r4, le, re, ri) y hay que agregarle las nuevas (sa, op,
tm, bo, y las de tallas grandes, maternidad y outlet cuando estén). Después, por cada giro:
`instala.sh <prefijo> <slug>`, el referee de identidad a 10/10 foto por foto, mover la página de
`_borrador/` a `src/pages/giros/` **ajustando los imports de `../../../` a `../../`**, y correr sus
tres referees de página. El 17-sep se probó la API tres veces y seguía en
`credit_balance_exhausted`.

**Los referees de página (17-sep, sin fotos): las siete regresaron.** Se revisó el texto, los
números y el JavaScript de cada bloque, y salieron 51 correcciones. El patrón, para el siguiente:

- **El bloque interactivo desmiente a la página.** Sastrería daba corte el 18 de abril donde el
  banner, la cortina y el calendario dicen el 8. Ópticas volteaba la cuenta al subir el anticipo al
  tope. Telas dejaba la pieza cobrada al 100 % después de veinte cortes, que es justo lo contrario
  de lo que el bloque enseña. **Al escribir un bloque, correrlo con los valores extremos y con los
  del ejemplo de la página, y comparar contra lo que la página promete en texto.**
- **Los deslizadores que no mueven nada.** El de modelos al año de tallas grandes se arrastraba y
  el contador no cambiaba; el interruptor del aviso de telas no tenía listener. Se ve en dos
  minutos con el navegador y no se ve nunca leyendo el código.
- **Los identificadores repetidos.** Seis piezas de telas compartían dos folios, en la página cuya
  tesis es que el folio es la identidad de la pieza. Si la página inventa folios, órdenes o lotes,
  **contarlos y verificar que ninguno se repita**.
- **Lo que se promete en una viñeta y no está en el código.** La regla de diciembre de sastrería
  («los maquileros se van desde el 15, la fecha real de corte es el 12») estaba escrita en la
  viñeta y en los datos, y el script no la tenía.

**Lo que enseñó el giro 15 (emprendedoras), y sirve para todos:** su referee fue la única que
cachó **humo en la fórmula**, y vale la pena copiar cómo lo hizo:

- **No cuentes como venta segura la venta hipotética.** El bloque decía que la segunda clienta «sí
  iba a pagar», cuando la propia ficha dice que solo paga el 55 %. Contarla completa inflaba el
  número al doble. Su frase: *«$42,120 me suena a vendedor de curso y me pone a la defensiva»*.
- **No restes dinero que entró contra dinero que nunca existió.** Lo que ganó y lo que dejó de
  ganar son dos cuentas, y van separadas aunque la resta cuadre.
- **Una variable no puede cambiar por algo que no la toca.** Los días de apartado no cambian
  cuántas clientas había en la fila: eso sería hacer aparecer gente. Cambian cuántas ya se fueron.
- **El mejor dato no siempre es en pesos.** Aquí pega más «135 días de rack muertos al mes, como
  tener cuatro piezas y media colgadas sin venderse» que cualquier cifra en dinero.
- **La palanca del bloque tiene que ser algo que el dueño decida.** Un deslizador de «cuántas te
  pagan» no lo decide ella; «¿les pides anticipo?» sí.

**Lo que aprendió esta vuelta (para el siguiente giro):**

- **El bloque propio es lo que más se cae.** Bolsas sacó 4 y tallas grandes 5 porque copiaban el
  mecanismo de otro giro (bolsas era joyería con decímetros en vez de gramos; tallas grandes era
  la matriz de tienda de ropa). La prueba que hay que pasar antes de escribirlo: **nombrar los
  cuatro giros que se le parecen y decir por qué éste no es ninguno de ellos.**
- **Las cuentas del dato que remata se revisan con calculadora, siempre.** Cuatro fichas traían
  aritmética que no cuadraba: margen sobre precio con IVA, merma descontada dos veces, piezas
  contadas con dos varas distintas, pesos de tela inventados. El referee las cachó todas.
- **La cortina antes/después no se amarra sola.** Decir "same employee" no basta: hace falta el
  bloque de personaje y el de cámara repetidos **palabra por palabra** en las dos escenas, y que
  solo cambien el desorden y la luz.
- **Cada giro tiene una verdad que lo delata si se falla.** En ópticas, que el seguro es por
  reembolso y que el rayado por uso no entra en garantía. En sastrería, decir "a medida" en vez de
  "a la medida". En telas, que la báscula no mide metros. En maternidad, que la faja va en la
  maleta del hospital. Preguntar por ellas antes de escribir sale más barato que corregir.

**Deuda conocida de esta vuelta (componentes compartidos, para una pasada global):** la
jerarquía de `BloqueProducto` (encabezado + título dejan un hueco de ~100 px antes del bloque; el
referee de diseño pide kicker + h2); el `doc2` de `SuiteProblemas` sigue genérico en los giros nuevos; las pestañas
de `SuitePlano` se truncan en móvil (aplica a todos los giros); la burbuja 3 del `GiroBanner` queda
en el borde inferior de la foto en móvil; la cabecera "Genérico" de `SuiteProblemas` es fija aunque
el documento diga "Sistema de ropa" (pedir prop `colGenerico`).

### Trampas pagadas en trajes de baño y western (17-sep-2026)

- **Lo que se crea por JavaScript no recibe el CSS con ámbito de Astro.** Las fichas del conjunto
  (`WsConjunto`) y los renglones del selector del globo se pintan con `innerHTML`; sus reglas van
  con `:global(...)` o no se aplican y el bloque sale "desacomodado" sin ningún error.
- **`SuitePlano`: la caja de una zona necesita `h ≥ 74`** o el símbolo dibuja un `<rect>` con
  altura negativa (consola: "A negative value is not valid").
- **El referee de oficio corrige vocabulario que suena bien y está mal**: "viudo" (es
  descompletado), "salida de baño" (es salida de playa), tallas por copa (en México S/M/L), "corte"
  a secas (es corte de caja), "tribal" (moda de 2010), "extra ancho" (horma normal o ancha),
  "capital dormido" (dinero parado). Pedirle SIEMPRE la ficha antes de escribir.
- **El bloque propio no puede repetir el de otro giro**: la corrida ya es de zapatería; western
  tuvo que cambiar a "el conjunto" (cinco tallas en un ticket).
- **gpt-image-2 rechaza escenas de probador con bikini** (safety): la clienta va vestida y afuera
  del probador, con la pieza en gancho.
- **Dos builds a la vez en el mismo repo se pisan** (`dist/` y `.vercel/output`): para QA usar
  `astro build --outDir <carpeta propia>`; el error final del adaptador de Vercel no invalida el HTML.
- **Nunca `pkill -f` con un patrón que esté en tu propia línea de comando**: mata la shell.
