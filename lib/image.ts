/** Resizes an image in the browser until its data URL fits `maxChars`. */
export async function fitImage(
  file: File,
  { width, height, maxChars, square = false }: { width: number; height: number; maxChars: number; square?: boolean }
): Promise<string> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("That file isn't an image we can read");
  });
  const side = Math.min(bitmap.width, bitmap.height);
  const source = square
    ? { x: (bitmap.width - side) / 2, y: (bitmap.height - side) / 2, w: side, h: side }
    : { x: 0, y: 0, w: bitmap.width, h: bitmap.height };
  let scale = Math.min(width / source.w, height / source.h, 1);

  for (let attempt = 0; attempt < 8; attempt++, scale *= 0.8) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(source.w * scale));
    canvas.height = Math.max(1, Math.round(source.h * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff"; // JPEG has no transparency
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, source.x, source.y, source.w, source.h, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/jpeg", 0.82);
    if (url.length <= maxChars) return url;
  }
  throw new Error("That image is too detailed to compress. Try a smaller one.");
}
