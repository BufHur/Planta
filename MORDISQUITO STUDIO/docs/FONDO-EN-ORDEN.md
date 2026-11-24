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

- Un interruptor «Ver como modelo ICAA» que reorganiza las mismas líneas en los capítulos del
  modelo oficial de presupuesto, sin duplicar datos. Capítulos de referencia (comprobar con el
  modelo oficial vigente antes de darlo por bueno):
  01 Guion y música · 02 Personal artístico · 03 Equipo técnico · 04 Escenografía ·
  05 Estudios de rodaje y sonorización y varios de producción · 06 Maquinaria de rodaje y
  transportes · 07 Viajes, hoteles y comidas · 08 Película virgen o soporte · 09 Laboratorio y
  postproducción · 10 Seguros · 11 Gastos generales · 12 Gastos de explotación, comerciales y
  financieros.
- Cada línea lleva su código ICAA (capítulo y concepto). Se pone solo a partir de la partida
  sencilla y de su origen (una persona del equipo técnico va al 03, el reparto al 02, las dietas
  al 07…) y se puede cambiar a mano.
- Las partidas que el modelo pide y la app no sabe calcular se muestran vacías, para rellenar.
- Exporta en el formato del modelo (PDF y hoja de cálculo con sus capítulos, conceptos y
  totales).
- **Antes de programarlo**, conseguir el modelo oficial vigente (la hoja del ICAA o la orden que
  lo publica) y ajustar capítulos y conceptos a él. Si no se puede comprobar, avisar al central:
  no se publica un «modelo ICAA» que no coincida con el oficial.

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
    icaa: null,                  // código del modelo ICAA, p. ej. "03.01": se pone solo y se puede cambiar
    concept, quantity, unit,     // "jornada" | "unidad" | "global"
    price, free: false, estimate: null,
    source: { kind: "person" | "per-diem" | "location" | "breakdown" | "equipment", id } | null,
    manual: false,               // true: la persona la cambió y ya no se recalcula
  }],
  funding: [{ id, kind, name, amount, status }],   // status: "previsto" | "pedido" | "conseguido"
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
