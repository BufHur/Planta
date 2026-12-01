// Bloques que se ven en la pantalla pero no se imprimen ni se exportan (PDF, .fdx, Fountain, texto): la «nota entre líneas».
// El acto, la secuencia y el resumen del esquema no son bloques: se dibujan en la página a partir de la estructura, de las
// secuencias y de la tarjeta de cada escena. Puro.
export const NON_PRINTING_TYPES = ["note-line"];
export const isPrintable = (block) => !NON_PRINTING_TYPES.includes(block?.type);
export const printableBlocks = (blocks) => (blocks ?? []).filter(isPrintable);
