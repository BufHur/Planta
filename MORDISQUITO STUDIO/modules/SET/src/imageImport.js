export const MAX_IMPORT_IMAGE_BYTES = 4 * 1024 * 1024;
export const MAX_IMPORT_IMAGE_PIXELS = 30_000_000;
export const MAX_STORED_IMAGE_EDGE = 2560;
const KEEP_ORIGINAL_BELOW_BYTES = 500 * 1024;

export const IMPORTABLE_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

export const isImportableImageFile = (file) => Boolean(
  file
  && (IMPORTABLE_IMAGE_TYPES.has(file.type) || /\.(png|jpe?g|webp|gif)$/i.test(file.name ?? "")),
);

function fileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("No se pudo leer el archivo seleccionado."));
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("No se pudo leer la imagen seleccionada."));
    image.src = src;
  });
}

function canvasAsBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

async function blobAsDataUrl(blob) {
  return fileAsDataUrl(blob);
}

export async function prepareImportedImage(file) {
  if (!isImportableImageFile(file)) throw new Error("Formato no compatible. Usa PNG, JPG, WEBP o GIF.");
  if (file.size > MAX_IMPORT_IMAGE_BYTES) throw new Error("La imagen supera 4 MB. Redúcela antes de añadirla a SET.");

  const originalSrc = await fileAsDataUrl(file);
  const image = await loadImage(originalSrc);
  const naturalWidth = Math.max(1, Number(image.naturalWidth) || 1);
  const naturalHeight = Math.max(1, Number(image.naturalHeight) || 1);
  if (naturalWidth * naturalHeight > MAX_IMPORT_IMAGE_PIXELS) {
    throw new Error("La imagen tiene demasiada resolución. Usa una imagen de menos de 30 megapíxeles.");
  }

  const scale = Math.min(1, MAX_STORED_IMAGE_EDGE / Math.max(naturalWidth, naturalHeight));
  const storedWidth = Math.max(1, Math.round(naturalWidth * scale));
  const storedHeight = Math.max(1, Math.round(naturalHeight * scale));
  if (file.size <= KEEP_ORIGINAL_BELOW_BYTES && scale === 1 && file.type !== "image/gif") {
    return { src: originalSrc, naturalWidth, naturalHeight, storedBytes: file.size, compressed: false };
  }

  const canvas = document.createElement("canvas");
  canvas.width = storedWidth;
  canvas.height = storedHeight;
  const context = canvas.getContext("2d", { alpha: true });
  if (!context) return { src: originalSrc, naturalWidth, naturalHeight, storedBytes: file.size, compressed: false };
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, storedWidth, storedHeight);
  const blob = await canvasAsBlob(canvas, "image/webp", 0.84);
  if (!blob || (scale === 1 && blob.size >= file.size)) {
    return { src: originalSrc, naturalWidth, naturalHeight, storedBytes: file.size, compressed: false };
  }
  return {
    src: await blobAsDataUrl(blob),
    naturalWidth,
    naturalHeight,
    storedBytes: blob.size,
    compressed: true,
  };
}

