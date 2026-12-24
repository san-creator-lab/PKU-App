import { decodeRow } from './ean'

interface NativeDetector {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue?: string }>>
}

declare global {
  interface Window {
    BarcodeDetector?: new (opts?: { formats?: string[] }) => NativeDetector
  }
}

type Frame = HTMLVideoElement | HTMLCanvasElement

/** Reads one frame; resolves to the digits or null. */
export type BarcodeReader = (frame: Frame) => Promise<string | null>

const MAX_WIDTH = 1280
/** Heights (fraction of the frame) where a horizontal line is read. */
const LINES = [0.5, 0.46, 0.54, 0.42, 0.58, 0.38, 0.62, 0.32, 0.68, 0.25, 0.75]

/** Native detector where the browser has one, otherwise our own EAN reader. */
export function createBarcodeReader(): BarcodeReader {
  if (typeof window.BarcodeDetector !== 'undefined') {
    try {
      const native = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] })
      return async (frame) => {
        const codes = await native.detect(frame)
        const digits = codes[0]?.rawValue?.replace(/\D/g, '') ?? ''
        return digits.length >= 8 ? digits : null
      }
    } catch {
      // Constructor exists but refuses these formats: use our own reader.
    }
  }
  return createOwnReader()
}

function createOwnReader(): BarcodeReader {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  return async (frame) => {
    const width = frame instanceof HTMLVideoElement ? frame.videoWidth : frame.width
    const height = frame instanceof HTMLVideoElement ? frame.videoHeight : frame.height
    if (!ctx || !width || !height) return null
    const scale = Math.min(1, MAX_WIDTH / width)
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    ctx.drawImage(frame, 0, 0, canvas.width, canvas.height)
    for (const line of LINES) {
      const code = readLine(ctx, canvas.width, Math.round(canvas.height * line))
      if (code) return code
    }
    return null
  }
}

/** Average a few rows around `y` against sensor noise, then decode. */
function readLine(ctx: CanvasRenderingContext2D, width: number, y: number): string | null {
  const rows = 5
  const top = Math.max(0, Math.min(ctx.canvas.height - rows, y - 2))
  if (ctx.canvas.height < rows) return null
  const { data } = ctx.getImageData(0, top, width, rows)
  const line = new Float32Array(width)
  for (let r = 0; r < rows; r++) {
    for (let x = 0; x < width; x++) {
      const i = (r * width + x) * 4
      line[x] += (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / rows
    }
  }
  return decodeRow(line)
}
