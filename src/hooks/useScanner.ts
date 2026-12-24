import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { createBarcodeReader, type BarcodeReader } from '@/lib/barcodeReader'
import { buzz, HAPTIC } from '@/lib/haptics'
import { fileToCanvas, toCanvas, toJpeg } from '@/lib/labelPhoto'
import { CONFIDENCE_THRESHOLD, ocrProvider } from '@/lib/ocr'
import { lookupBarcode, type OffProduct } from '@/lib/openfoodfacts'
import { sfx } from '@/lib/sfx'

export type ScanMode = 'barcode' | 'ocr'
export type ScanPhase = 'camera' | 'processing' | 'confirm' | 'fallback'

/** What the scanner knows about the thing in front of it. */
export interface ScanFind {
  /** Changes with every scan, so the form starts fresh. */
  id: number
  product: OffProduct | null
  perServing: number | null
  per100: number | null
  servingText: string | null
  photo: Blob | null
}

export interface Scanner {
  mode: ScanMode
  phase: ScanPhase
  cameraReady: boolean
  cameraAsked: boolean
  snapshot: string | null
  find: ScanFind | null
  busyCode: string | null
  torch: { on: boolean; toggle: () => void } | null
  videoRef: RefObject<HTMLVideoElement>
  capture: () => Promise<void>
  readFile: (file: File | null) => Promise<void>
  lookUp: (code: string) => Promise<void>
  reset: (mode?: ScanMode) => void
}

/** `torch` is missing from the DOM typings. */
function hasTorch(track: MediaStreamTrack | undefined): boolean {
  const caps = track?.getCapabilities?.() as { torch?: boolean } | undefined
  return Boolean(caps?.torch)
}

/** Camera, barcode loop and label reading; the screen only draws the result. */
export function useScanner(initialMode: ScanMode): Scanner {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const readerRef = useRef<BarcodeReader | null>(null)
  const scanId = useRef(0)

  const [mode, setMode] = useState(initialMode)
  const [phase, setPhase] = useState<ScanPhase>('camera')
  const [cameraReady, setCameraReady] = useState(false)
  const [cameraAsked, setCameraAsked] = useState(false)
  const [snapshot, setSnapshot] = useState<string | null>(null)
  const [find, setFind] = useState<ScanFind | null>(null)
  const [busyCode, setBusyCode] = useState<string | null>(null)
  const [torchOn, setTorchOn] = useState<boolean | null>(null)

  useEffect(() => {
    let cancelled = false
    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1920 } },
          audio: false,
        })
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        streamRef.current = stream
        if (hasTorch(stream.getVideoTracks()[0])) setTorchOn(false)
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
        }
        setCameraReady(true)
      } catch {
        if (!cancelled) setCameraReady(false)
      } finally {
        if (!cancelled) setCameraAsked(true)
      }
    }
    void start()
    return () => {
      cancelled = true
      streamRef.current?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  // The video element is new every time the camera comes back in view.
  useEffect(() => {
    if (phase === 'camera' && streamRef.current && videoRef.current) {
      videoRef.current.srcObject = streamRef.current
      void videoRef.current.play().catch(() => {})
    }
  }, [phase, mode])

  const reader = useCallback(() => (readerRef.current ??= createBarcodeReader()), [])

  const lookUp = useCallback(async (code: string) => {
    const clean = code.replace(/\D/g, '')
    if (clean.length < 8) return
    const id = ++scanId.current
    setBusyCode(clean)
    setPhase('processing')
    const product = await lookupBarcode(clean)
    if (id !== scanId.current) return
    setFind({
      id,
      product,
      perServing: product?.protein_per_serving ?? null,
      per100: product?.protein_per_100g ?? null,
      servingText: product?.serving_description || null,
      photo: null,
    })
    if (product) {
      sfx.claim()
      buzz(HAPTIC.success)
    }
    setPhase(product ? 'confirm' : 'fallback')
  }, [])

  // Live barcode loop: one frame at a time, never two reads at once.
  useEffect(() => {
    if (mode !== 'barcode' || phase !== 'camera' || !cameraReady) return
    let active = true
    let timer: ReturnType<typeof setTimeout>
    let previous: string | null = null
    async function tick() {
      const video = videoRef.current
      if (active && video && video.readyState >= 2) {
        const code = await reader()(video).catch(() => null)
        if (!active) return
        // Two equal reads in a row: a smudge must not become another product.
        if (code && code === previous) {
          setSnapshot(toCanvas(video, 1280).toDataURL('image/jpeg', 0.7))
          void lookUp(code)
          return
        }
        previous = code
      }
      if (active) timer = setTimeout(() => void tick(), previous ? 60 : 220)
    }
    void tick()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [mode, phase, cameraReady, reader, lookUp])

  const readLabel = useCallback(async (canvas: HTMLCanvasElement) => {
    const id = ++scanId.current
    setBusyCode(null)
    setSnapshot(canvas.toDataURL('image/jpeg', 0.7))
    setPhase('processing')
    const photo = await toJpeg(canvas, 0.85)
    if (!photo) {
      setPhase('camera')
      return
    }
    const ocr = await ocrProvider.extract(photo)
    if (id !== scanId.current) return
    const found =
      ocr.confidence >= CONFIDENCE_THRESHOLD &&
      (ocr.protein_per_serving ?? ocr.protein_per_100g) !== null
    setFind({
      id,
      product: null,
      perServing: ocr.protein_per_serving,
      per100: ocr.protein_per_100g,
      servingText: ocr.serving_size ?? null,
      photo,
    })
    if (found) {
      sfx.claim()
      buzz(HAPTIC.success)
    }
    setPhase(found ? 'confirm' : 'fallback')
  }, [])

  const capture = useCallback(async () => {
    const video = videoRef.current
    if (!video || !cameraReady || !video.videoWidth) return
    await readLabel(toCanvas(video, 1280))
  }, [cameraReady, readLabel])

  const readFile = useCallback(
    async (file: File | null) => {
      if (!file) return
      const canvas = await fileToCanvas(file, 1280).catch(() => null)
      if (!canvas) return
      if (mode === 'barcode') {
        const code = await reader()(canvas).catch(() => null)
        if (code) {
          setSnapshot(canvas.toDataURL('image/jpeg', 0.7))
          await lookUp(code)
          return
        }
      }
      await readLabel(canvas)
    },
    [mode, reader, lookUp, readLabel],
  )

  const reset = useCallback((next?: ScanMode) => {
    scanId.current++
    if (next) setMode(next)
    setPhase('camera')
    setSnapshot(null)
    setFind(null)
    setBusyCode(null)
  }, [])

  const toggleTorch = useCallback(() => {
    const track = streamRef.current?.getVideoTracks()[0]
    const next = !torchOn
    void track
      ?.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] })
      .then(() => setTorchOn(next))
      .catch(() => {})
  }, [torchOn])

  return {
    mode,
    phase,
    cameraReady,
    cameraAsked,
    snapshot,
    find,
    busyCode,
    torch: torchOn === null ? null : { on: torchOn, toggle: toggleTorch },
    videoRef,
    capture,
    readFile,
    lookUp,
    reset,
  }
}
