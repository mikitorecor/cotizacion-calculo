/** Lado mayor máximo (px) al que se reduce una foto antes de enviarla. */
const LADO_MAXIMO = 2000;
/** Calidad JPEG inicial. */
const CALIDAD = 0.82;

/**
 * Reduce y convierte una imagen (JPG/PNG) a JPEG para que pese poco
 * y quepa en el límite de subida. Si ya es pequeña, la devuelve igual.
 */
export async function comprimirImagen(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;

  try {
    const bitmap = await createImageBitmap(file);
    const escala = Math.min(1, LADO_MAXIMO / Math.max(bitmap.width, bitmap.height));
    const ancho = Math.max(1, Math.round(bitmap.width * escala));
    const alto = Math.max(1, Math.round(bitmap.height * escala));

    const canvas = document.createElement("canvas");
    canvas.width = ancho;
    canvas.height = alto;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    // Fondo blanco por si la imagen original (PNG) tiene transparencia.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, ancho, alto);
    ctx.drawImage(bitmap, 0, 0, ancho, alto);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", CALIDAD),
    );
    if (!blob) return file;

    const yaEsPequeña =
      escala === 1 && (file.type === "image/jpeg" || file.type === "image/png") && file.size <= blob.size;
    if (yaEsPequeña) return file;

    const nombre = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], nombre, { type: "image/jpeg", lastModified: Date.now() });
  } catch {
    // Si el navegador no puede procesarla, se envía tal cual.
    return file;
  }
}
