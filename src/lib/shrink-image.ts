import { MAX_IMAGE_BYTES } from "./message-image";

const TARGET_BYTES = 500_000;
const STEPS = [
  { side: 1600, quality: 0.8 },
  { side: 1600, quality: 0.65 },
  { side: 1200, quality: 0.65 },
  { side: 900, quality: 0.6 },
];

/**
 * Redraws a photo as a light JPEG in the browser. Redrawing also drops its metadata (GPS position, phone model),
 * which would otherwise give the secret Santa away.
 */
export async function shrinkImage(file: File): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    let best: Blob | null = null;
    for (const { side, quality } of STEPS) {
      best = await draw(img, side, quality);
      if (best && best.size <= TARGET_BYTES) break;
    }
    if (!best || best.size > MAX_IMAGE_BYTES) throw new Error("Image trop lourde");
    return new File([best], "image.jpg", { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function draw(img: HTMLImageElement, side: number, quality: number): Promise<Blob | null> {
  const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  ctx.fillStyle = "#fff"; // JPEG has no transparency
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}
