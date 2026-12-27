// Prepara a foto de perfil no próprio aparelho: corta um quadrado no centro, reduz
// e regrava como JPEG. Regravar também descarta os metadados do arquivo original,
// como o local onde a foto foi tirada.

export const PHOTO_SIZE = 256;
/** mesmo teto da regra do banco (20261227000000_foto_perfil.sql) */
export const PHOTO_MAX_CHARS = 80_000;
const FILE_MAX_BYTES = 30 * 1024 * 1024;

/** Maior quadrado centralizado de uma imagem. */
export function centerSquare(width: number, height: number) {
  const side = Math.min(width, height);
  return { x: Math.round((width - side) / 2), y: Math.round((height - side) / 2), side };
}

async function decode(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } catch {
    throw new Error("Não foi possível abrir essa imagem. Tente uma foto em JPG ou PNG.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function preparePhoto(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Escolha um arquivo de imagem.");
  if (file.size > FILE_MAX_BYTES) throw new Error("A imagem passa de 30 MB. Escolha uma menor.");
  const img = await decode(file);
  const { x, y, side } = centerSquare(img.naturalWidth, img.naturalHeight);
  if (side < 1) throw new Error("Não foi possível abrir essa imagem. Tente uma foto em JPG ou PNG.");

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = PHOTO_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Este navegador não conseguiu preparar a foto.");
  ctx.fillStyle = "#fff"; // imagens com transparência
  ctx.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, x, y, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);

  for (const quality of [0.86, 0.7, 0.5]) {
    const data = canvas.toDataURL("image/jpeg", quality);
    if (data.length <= PHOTO_MAX_CHARS) return data;
  }
  throw new Error("Não foi possível reduzir essa imagem. Escolha outra.");
}
