// Fotos de referencia de continuidad: se reducen a JPEG de 1200 px como mucho por el lado
// largo (como TRAMA con la imagen de las fichas) antes de guardarse dentro del proyecto.
export const PHOTO_MAX_SIDE = 1200;

// Tamaño final de una foto: la escala se aplica solo si el lado largo pasa del máximo.
export function reducedSize(width, height, max = PHOTO_MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export async function reducePhoto(file) {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) throw new Error("Formato de imagen no compatible.");
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("No se pudo leer la imagen."));
      element.src = url;
    });
    const { width, height } = reducedSize(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Una foto guardada (data URL JPEG) lista para el PDF: bytes como cadena binaria y su tamaño.
export function decodePhoto(dataUrl) {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      try {
        resolve({ jpeg: atob(String(dataUrl).split(",")[1]), pixelWidth: image.naturalWidth, pixelHeight: image.naturalHeight });
      } catch {
        resolve(null);
      }
    };
    image.onerror = () => resolve(null);
    image.src = dataUrl;
  });
}
