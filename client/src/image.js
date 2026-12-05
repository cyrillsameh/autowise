// Shrinks a photo in the browser before it is uploaded (phone photos are often 5 MB+).
export async function shrinkImage(file, maxSide = 1400, quality = 0.85) {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    return blob && blob.size < file.size ? blob : file;
  } catch (e) {
    return file;   // could not shrink: send the original
  }
}

export const MAX_PHOTO = 5 * 1024 * 1024;
export const okImageType = (f) => /^image\/(jpeg|png|webp)$/.test(f.type);
