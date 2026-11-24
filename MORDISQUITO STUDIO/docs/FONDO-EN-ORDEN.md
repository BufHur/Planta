# FONDO dentro de ORDEN: presupuesto

Decisión de Juan (24-11-2026): FONDO no es una app aparte; es la pestaña **«Presupuesto»** de
ORDEN, junto a Producción. Se hace en el chat de ORDEN. Principio: sencillo por defecto, potente
si lo pides; ORDEN propone importes a partir de lo que ya sabe, la persona decide.

## Para qué sirve

Saber cuánto cuesta rodar lo que se ha planificado, sin hacer una hoja de cálculo aparte. Un
estudiante quiere saber si su corto cabe en 500 €; una producción pequeña, cuánto pedir y a quién.

## Lo que ORDEN ya sabe (de ahí salen los importes)

- Reparto y equipo (`people`) y en qué jornadas está citada cada persona.
- Jornadas, localizaciones y su tipo (natural o estudio).
- El desglose de cada escena: elementos, cantidades, procedencia (comprar, alquilar, propio…).
- Los planos de SET con su equipo (cámara, trípode, dolly…), solo lectura.

## Lo que hay que añadir

### 1. Partidas sencillas, en este orden

1. Guion y derechos
2. Equipo técnico
3. Reparto
4. Localizaciones y permisos
5. Arte: decorado, atrezo, vestuario y maquillaje
6. Material técnico: cámara, luz, sonido
7. Transporte y dietas
8. Postproducción y música
9. Seguros y varios
10. Imprevistos (porcentaje, 10 % por defecto)

### 2. Líneas que se rellenan solas

Cada línea: concepto, cantidad, unidad (jornada, unidad, global), precio y total.

- **Equipo y reparto**: una línea por persona, cantidad = jornadas en que está citada, precio =
  su tarifa por jornada (que se escribe en la línea).
- **Dietas**: personas citadas por jornada × jornadas × importe por persona.
- **Localizaciones**: una línea por localización × jornadas en ella.
- **Arte**: los elementos del desglose que hay que comprar o alquilar, con su cantidad.
- **Material técnico**: sugerencias a partir del equipo de los planos de SET.

Las automáticas se actualizan si cambia el plan (otra jornada, otra persona). Si la persona edita
una a mano, pasa a manual y ya no se toca. Se puede volver a automática.

Cualquier línea se puede marcar **«cedido / gratis»**: cuenta 0 €, pero guarda el valor estimado
(muy habitual en cortos de estudiantes, y útil para justificar aportaciones en especie).

### 3. Totales

Total por partida, subtotal, imprevistos y total. IVA opcional (apagado por defecto). Moneda: euro.

### 4. Financiación (potente si lo pides; plegada por defecto)

Fuentes con importe y estado (previsto, pedido, conseguido): fondos propios, micromecenazgo,
subvención o ayuda, patrocinio, aportación en especie. Balance: presupuesto frente a financiación
conseguida y prevista.

### 5. Modelo del ICAA (potente si lo pides; añadido por Juan el 24-11)

Para quien vaya a pedir una ayuda pública o necesite presentar el presupuesto en el formato
oficial del Instituto de la Cinematografía y de las Artes Audiovisuales.

**Fuente comprobada** (24-11-2026): el modelo oficial «Presupuesto/coste de la película
largo/cortometraje» que el Ministerio de Cultura publica en la ficha de las ayudas de 2026
(`presupuesto-coste-2025.zip`, guardado en `docs/icaa/`). Los gastos que se aceptan los regula
la Orden ECD/2784/2015. La lista completa de capítulos, subcapítulos y cuentas, ya limpia, está en
**`docs/icaa/modelo-icaa-2025.json`**: ORDEN la copia a su código (p. ej. `src/icaaModel.js`) y
no la lee de `docs/` al funcionar. El zip trae también un modelo de animación: no entra ahora.

En la hoja oficial hay cinco cuentas mal numeradas (copiadas de la 02.08.06); en el JSON van ya
corregidas siguiendo el orden: Cajero-pagador 03.02.07, Carpintero 03.04.09, Atrezzo adquirido
04.02.04, 06.01.19 (sin nombre) y Corte de negativo 09.03.01.

**Los 12 capítulos oficiales:** 01 Guion y música · 02 Personal artístico · 03 Equipo técnico ·
04 Escenografía · 05 Estudios de rodaje/sonorización y varios de producción · 06 Maquinaria de
rodaje y transportes · 07 Viajes, hoteles y comidas · 08 Película virgen · 09 Laboratorio ·
10 Seguros · 11 Gastos generales · 12 Gastos de explotación, comercial y financieros.

**Cómo funciona:**

- Un interruptor «Ver como modelo ICAA» reorganiza las mismas líneas en los capítulos oficiales,
  sin duplicar datos. Por defecto se ven solo las cuentas con importe; «Ver todas las cuentas»
  enseña el modelo entero.
- Cada línea lleva en `icaa` una **cuenta** («03.03.01») o un **subcapítulo** («02.01»). Con un
  subcapítulo, la cuenta se numera al exportar, una por línea y seguidas. Así lo pide el modelo
  para el reparto (02.01.01, 02.01.02… una por actor) y para las líneas que no tienen cuenta
  propia («añadir las líneas necesarias numerándolas consecutivamente»).
- Detrás del nombre de la cuenta va el de la persona o empresa (lo pide el modelo): «03.03.01
  Director de fotografía — Ana Gil». Si varias líneas van a la misma cuenta, se listan debajo y se
  suman.
- El código se pone solo y se puede cambiar a mano con un selector de cuentas del modelo.
  Sugerencias:

| Lo que hay en el presupuesto sencillo | Cuenta ICAA sugerida |
| --- | --- |
| Guion, argumento, derechos | 01.01.03 Guión · 01.01.02 Argumento original · 01.01.01 Derechos de autor |
| Música (compositor, derechos) | 01.02.03 Compositor música de fondo · 01.02.01 Derechos autor músicas |
| Reparto | 02.02 Principales (por defecto); la persona lo cambia a 02.01 Protagonistas, 02.03 Secundarios o 02.04 Pequeñas partes |
| Figuración | 02.05 Figuración |
| Equipo técnico | 03.xx según su puesto: dirección 03.01, producción 03.02, fotografía 03.03, arte 03.04, vestuario 03.05, maquillaje 03.06, peluquería 03.07, efectos 03.08, sonido 03.09, montaje 03.10, eléctricos y maquinistas 03.11. Puesto que no encaja: el subcapítulo más cercano |
| Localización natural | 04.01.08 Alquiler de interiores naturales |
| Plató / estudio | 05.01.01 Alquiler de platós |
| Permisos de rodaje, limpieza | 05.03 Varios producción (05.03.10 Limpieza; permisos, línea nueva) |
| Desglose: atrezo | 04.02.02 alquilado · 04.02.04 adquirido |
| Desglose: mobiliario | 04.02.01 alquilado · 04.02.03 adquirido |
| Desglose: vestuario | 04.03.01 alquilado · 04.03.02 adquirido |
| Desglose: maquillaje y peluquería | 04.05.02 · 04.05.01 |
| Desglose: vehículos, comida, armas, animales, efectos | 04.02.07 · 04.02.08 · 04.02.06 · 04.04.01 · 04.02.09 |
| Material: cámara, objetivos | 06.01.01 · 06.01.03 |
| Material: luz, maquinaria (trípode, dolly), grúa | 06.01.07 · 06.01.08 · 06.01.11 |
| Material: sonido | 06.01.21 |
| Transporte | 06.02 Transportes (06.02.01 coches de producción, 06.02.08 furgoneta de cámaras…) |
| Dietas (comidas del equipo en rodaje) | 07.03.03 Comidas en fechas de rodaje |
| Hotel | 07.03.01 Facturación hotel |
| Postproducción | 05.02 Montaje y sonorización (sala de montaje, mezclas) · 09.03.07 Títulos de crédito |
| Seguros | 10.01.03 Responsabilidad civil · 10.01.04 Accidentes · 10.01.02 Materiales de rodaje |

  «Alquilado» o «adquirido» sale de la procedencia del desglose (alquilar → alquilado; comprar →
  adquirido).

- **Imprevistos no existen en el modelo ICAA.** En la vista ICAA se muestran aparte, «fuera del
  modelo», y no entran en su total. El IVA tampoco: la vista ICAA va sin IVA.
- Las líneas «cedido / gratis» cuentan 0 € también aquí. Su valor estimado no entra en el coste.
- Capítulos 01, 02 y 03: el modelo tiene columnas de remuneración bruta, IRPF, Seguridad Social,
  dietas y participación extranjera. ORDEN rellena **remuneración bruta** con el total de la
  línea. IRPF y Seguridad Social quedan vacías para rellenar a mano, porque las nóminas no entran
  ahora. Participación extranjera, solo para coproducciones: no ahora.
- **Resumen complementario** (lo pide el modelo):
  - Coste de realización = capítulos 01 a 10 sin el productor ejecutivo (03.02.01).
  - Límites sobre ese subtotal: productor ejecutivo 5 %, gastos generales (cap. 11) 7 %,
    publicidad (12.02) 40 % e intereses (12.03) 20 %.
  - Si alguno se pasa, sale un aviso (sugerir, nunca bloquear).
- **Portada del modelo:** título, formato, color o blanco y negro, empresa productora, director y
  países. Lo que ya está en el contrato (`work`, `people`) se toma de ahí. Lo demás se escribe en
  `modules.ORDEN.budget.icaaInfo`.
- Exporta en el formato del modelo:
  - **PDF:** portada, resumen por capítulos, un capítulo por página con cuentas, nombres e
    importes, y el resumen complementario. Lleva la cabecera y el pie comunes y la nota «Modelo
    ICAA presupuesto/coste 2025».
  - **Hoja de cálculo:** cuenta, concepto, nombre, importe y totales por capítulo.
  - La exportación es una ayuda para rellenar el modelo oficial, no lo sustituye: para presentar
    la solicitud manda el modelo del Ministerio.
- Si el Ministerio publica un modelo nuevo, se cambia el JSON (chat central) y ORDEN lo vuelve a
  copiar.

### 6. Exportar

PDF del presupuesto con cabecera y pie comunes (resumen por partidas y detalle) y una hoja de
cálculo (CSV o Excel) para quien quiera seguir en otra herramienta.

## Datos

Todo en `modules.ORDEN` (ORDEN es la única que escribe), enlazado por id:

```js
modules.ORDEN.budget = {
  currency: "EUR", vat: false, vatRate: 21, contingency: 10,
  lines: [{
    id, chapter,                 // 1-10 (partidas sencillas)
    icaa: null,                  // cuenta ICAA ("03.03.01") o subcapítulo ("02.01"): se pone sola y se puede cambiar
    concept, quantity, unit,     // "jornada" | "unidad" | "global"
    price, free: false, estimate: null,
    source: { kind: "person" | "per-diem" | "location" | "breakdown" | "equipment", id } | null,
    manual: false,               // true: la persona la cambió y ya no se recalcula
  }],
  funding: [{ id, kind, name, amount, status }],   // status: "previsto" | "pedido" | "conseguido"
  icaaView: false,               // interruptor «Ver como modelo ICAA»
  icaaInfo: { format, color, companies, countries },  // portada del modelo; lo que no esté en work/people
}
```

No hace falta cambiar el contrato: las tarifas viven en las líneas del presupuesto, no en
`people`. Si algo pidiera un campo común, se pide al chat central.

## No ahora

Nóminas y Seguridad Social (cálculo de costes laborales: depende de convenios y cambia cada año;
mejor más adelante y revisado por alguien de producción o gestoría), varias monedas, comparar
versiones del presupuesto.

## Cómo saber que está bien

- En el ejemplo «La cena»: el presupuesto sale con Marta Pérez (Lucía, 1 jornada: el salón) y
  Daniel Ruiz (Toni, 2 jornadas: salón y coche) en Reparto, dietas de las dos jornadas y el salón
  en Localizaciones.
- Añadir una jornada al plan actualiza las líneas automáticas y no las manuales.
- Marcar una línea como cedida la deja a 0 € con su valor estimado.
- PDF y hoja de cálculo cuadran con los totales de pantalla.
- Guardar y abrir el `.mordi`: el presupuesto vuelve igual y SET y TRAMA no lo pierden.
- Funciona en ORDEN suelta y dentro de la aplicación única.
- Modelo ICAA, en «La cena»:
  - Marta y Daniel salen en 02.02 Principales como 02.02.01 y 02.02.02, con su nombre.
  - Las dietas salen en 07.03.03 y el salón en 04.01.08.
  - Los imprevistos salen aparte, fuera del total ICAA.
  - Cambiar a Marta a 02.01 la numera 02.01.01.
  - Poner un productor ejecutivo por encima del 5 % da el aviso.
  - Las cuentas y los nombres de capítulo coinciden con `docs/icaa/modelo-icaa-2025.json`.
