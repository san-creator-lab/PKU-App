import { backend } from './backend'

/** Draw a picture on a canvas no larger than `max` pixels on its longest side. */
export function toCanvas(source: HTMLVideoElement | HTMLImageElement | ImageBitmap, max: number): HTMLCanvasElement {
  const width = source instanceof HTMLVideoElement ? source.videoWidth : source.width
  const height = source instanceof HTMLVideoElement ? source.videoHeight : source.height
  const scale = Math.min(1, max / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

export function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
}

export async function fileToCanvas(file: File, max: number): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    await new Promise((resolve, reject) => {
      img.onload = resolve
      img.onerror = reject
      img.src = url
    })
    return toCanvas(img, max)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Downscale to 640px and store via the backend (signed URL or data URL). */
export async function uploadLabelPhoto(blob: Blob, familyId: string): Promise<string | null> {
  try {
    const small = await toJpeg(toCanvas(await createImageBitmap(blob), 640), 0.7)
    return small ? await backend.uploadLabelPhoto(familyId, small) : null
  } catch {
    // The log matters more than its picture.
    return null
  }
}
