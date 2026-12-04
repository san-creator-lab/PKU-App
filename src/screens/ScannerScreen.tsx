import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { defaultMealType } from '@/lib/meals'
import { useAppStore } from '@/hooks/useAppStore'
import { backend, type MealType } from '@/lib/backend'
import { CONFIDENCE_THRESHOLD, ocrProvider, type OcrResult } from '@/lib/ocr'
import { DEMO_BARCODES, lookupBarcode, type OffProduct } from '@/lib/openfoodfacts'
import { MEAL_EMOJI, MEAL_LABELS, t } from '@/lib/i18n'
import { sfx } from '@/lib/sfx'

type ScanMode = 'barcode' | 'ocr'
type Phase = 'camera' | 'processing' | 'confirm' | 'fallback'
type PortionMode = 'servings' | 'scale'

interface BarcodeDetectorLike {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue?: string }>>
}

declare global {
  interface Window {
    BarcodeDetector?: new (opts?: { formats?: string[] }) => BarcodeDetectorLike
  }
}

const SCAN_MESSAGES = [
  'Scanner draait op volle kracht… ⚡',
  'Röntgenblik geactiveerd… 🦸',
  'Brandstofwaarden zoeken… 🔍',
]

export function ScannerScreen() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialMode: ScanMode = searchParams.get('mode') === 'ocr' ? 'ocr' : 'barcode'

  const addEntry = useAppStore((s) => s.addEntry)
  const addCustomFood = useAppStore((s) => s.addCustomFood)
  const customFoods = useAppStore((s) => s.customFoods)
  const myProfile = useAppStore((s) => s.myProfile)

  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const [mode, setMode] = useState<ScanMode>(initialMode)
  const [phase, setPhase] = useState<Phase>('camera')
  const [cameraReady, setCameraReady] = useState(false)
  const [detectorSupported] = useState(
    () => typeof window !== 'undefined' && typeof window.BarcodeDetector !== 'undefined',
  )
  const [snapshot, setSnapshot] = useState<string | null>(null)
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null)
  const [result, setResult] = useState<OcrResult | null>(null)
  const [barcodeProduct, setBarcodeProduct] = useState<OffProduct | null>(null)
  const [manualEan, setManualEan] = useState('')
  const [scanMsg, setScanMsg] = useState(SCAN_MESSAGES[0])

  // confirm state
  const [portionMode, setPortionMode] = useState<PortionMode>('servings')
  const [grams, setGrams] = useState('')
  const [per100State, setPer100State] = useState<number | null>(null)
  const [weighedGrams, setWeighedGrams] = useState('100')
  const [servings, setServings] = useState(1)
  const [mealType, setMealType] = useState<MealType>(defaultMealType())
  const [foodName, setFoodName] = useState('')
  const [saveToLibrary, setSaveToLibrary] = useState(false)
  const [busy, setBusy] = useState(false)

  // -- camera lifecycle ----------------------------------------------------
  useEffect(() => {
    let cancelled = false
    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1920 } },
          audio: false,
        })
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
        }
        setCameraReady(true)
      } catch {
        setCameraReady(false)
      }
    }
    void start()
    return () => {
      cancelled = true
      streamRef.current?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  // Re-attach video stream when returning to camera phase
  useEffect(() => {
    if (phase === 'camera' && streamRef.current && videoRef.current) {
      videoRef.current.srcObject = streamRef.current
      void videoRef.current.play().catch(() => {})
    }
  }, [phase, mode])

  useEffect(() => {
    if (phase !== 'processing') return
    const id = setInterval(
      () => setScanMsg(SCAN_MESSAGES[Math.floor(Math.random() * SCAN_MESSAGES.length)]),
      1400,
    )
    return () => clearInterval(id)
  }, [phase])

  const handleBarcodeCode = useCallback(async (code: string) => {
    const clean = code.replace(/\D/g, '')
    if (clean.length < 8) return
    setPhase('processing')
    setScanMsg(`Streepjescode ${clean} opzoeken… 🛰️`)
    const found = await lookupBarcode(clean)
    if (found) {
      sfx.claim()
      setBarcodeProduct(found)
      setResult(null)
      setFoodName(found.name)
      setGrams(String(found.protein_per_serving).replace('.', ','))
      setPer100State(found.protein_per_100g)
      setPortionMode('servings')
      setServings(1)
      setWeighedGrams('100')
      setSaveToLibrary(false)
      setPhase('confirm')
    } else {
      setBarcodeProduct(null)
      setPer100State(null)
      setFoodName('')
      setGrams('')
      setPhase('fallback')
    }
  }, [])

  // Live camera BarcodeDetector loop
  useEffect(() => {
    if (mode !== 'barcode' || phase !== 'camera' || !cameraReady || !detectorSupported) {
      return
    }
    let active = true
    let detector: BarcodeDetectorLike | null = null
    try {
      detector = new window.BarcodeDetector!({
        formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'],
      })
    } catch {
      return
    }

    const timer = setInterval(() => {
      const video = videoRef.current
      if (!active || !detector || !video || video.readyState < 2) return
      void detector
        .detect(video)
        .then((codes) => {
          if (!active || codes.length === 0) return
          const raw = codes[0]?.rawValue
          if (raw && raw.replace(/\D/g, '').length >= 8) {
            active = false
            void handleBarcodeCode(raw)
          }
        })
        .catch(() => {})
    }, 300)

    return () => {
      active = false
      clearInterval(timer)
    }
  }, [mode, phase, cameraReady, detectorSupported, handleBarcodeCode])

  const runOcr = useCallback(async (blob: Blob, previewUrl: string) => {
    setSnapshot(previewUrl)
    setPhotoBlob(blob)
    setBarcodeProduct(null)
    setPhase('processing')
    const ocr = await ocrProvider.extract(blob)
    setResult(ocr)
    setPer100State(ocr.protein_per_100g)
    const value = ocr.protein_per_serving ?? ocr.protein_per_100g
    if (ocr.confidence >= CONFIDENCE_THRESHOLD && value !== null) {
      setGrams(String(value).replace('.', ','))
      setPortionMode('servings')
      setServings(1)
      setPhase('confirm')
    } else {
      setPhase('fallback')
    }
  }, [])

  async function capture() {
    const video = videoRef.current
    if (!video || !cameraReady) return
    const scale = Math.min(1, 1280 / video.videoWidth)
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(video.videoWidth * scale)
    canvas.height = Math.round(video.videoHeight * scale)
    canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.85),
    )
    if (blob) await runOcr(blob, canvas.toDataURL('image/jpeg', 0.7))
  }

  async function onFile(file: File | null) {
    if (!file) return
    const url = URL.createObjectURL(file)
    const img = new Image()
    await new Promise((res, rej) => {
      img.onload = res
      img.onerror = rej
      img.src = url
    })
    const scale = Math.min(1, 1280 / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    URL.revokeObjectURL(url)

    // In barcode mode, try reading a barcode from the uploaded photo first
    if (mode === 'barcode' && window.BarcodeDetector) {
      try {
        const detector = new window.BarcodeDetector({
          formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'],
        })
        const codes = await detector.detect(canvas)
        if (codes[0]?.rawValue) {
          setSnapshot(canvas.toDataURL('image/jpeg', 0.7))
          await handleBarcodeCode(codes[0].rawValue)
          return
        }
      } catch {
        // Fall through to OCR
      }
    }

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.85),
    )
    if (blob) await runOcr(blob, canvas.toDataURL('image/jpeg', 0.7))
  }

  function submitManualBarcode(e: FormEvent) {
    e.preventDefault()
    if (manualEan.replace(/\D/g, '').length >= 8) {
      void handleBarcodeCode(manualEan)
    }
  }

  function computedTotalGrams(): number {
    if (portionMode === 'scale' && per100State !== null) {
      const w = Number(weighedGrams.replace(',', '.'))
      if (!Number.isFinite(w) || w < 0) return 0
      return Math.round(((w * per100State) / 100) * 10) / 10
    }
    const base = Number(grams.replace(',', '.'))
    if (!Number.isFinite(base) || base < 0) return 0
    return Math.round(base * servings * 10) / 10
  }

  async function log(source: 'scan' | 'manual') {
    const total = computedTotalGrams()
    if (Number.isNaN(total) || total < 0) return
    setBusy(true)
    try {
      let photoUrl: string | null = null
      if (photoBlob && myProfile?.family_id && source === 'scan') {
        photoUrl = await downscaleAndUpload(photoBlob, myProfile.family_id)
      }

      const trimmedName = foodName.trim()
      const entryLabel =
        portionMode === 'scale' && per100State !== null
          ? `${trimmedName || 'Gescand product'} (${weighedGrams.replace('.', ',')} g)`
          : servings !== 1 && trimmedName
            ? `${trimmedName} ×${String(servings).replace('.', ',')}`
            : trimmedName ||
              (result?.serving_size ? `Gescand (${result.serving_size})` : 'Gescand etiket')

      if (saveToLibrary && barcodeProduct) {
        const exists = customFoods.some(
          (f) => f.name.toLowerCase() === (trimmedName || barcodeProduct.name).toLowerCase(),
        )
        if (!exists) {
          await addCustomFood({
            name: trimmedName || barcodeProduct.name,
            protein_per_100g: barcodeProduct.protein_per_100g,
            protein_per_serving: barcodeProduct.protein_per_serving,
            serving_description: barcodeProduct.serving_description,
            category: 'Snacks',
            emoji: barcodeProduct.emoji,
            is_favorite: true,
          })
        }
      }

      await addEntry({
        food_name: entryLabel,
        protein_grams: total,
        meal_type: mealType,
        source,
        photo_url: photoUrl,
      })
      navigate('/')
    } finally {
      setBusy(false)
    }
  }

  function resetScanner(nextMode: ScanMode = mode) {
    setMode(nextMode)
    setPhase('camera')
    setSnapshot(null)
    setPhotoBlob(null)
    setResult(null)
    setBarcodeProduct(null)
    setSaveToLibrary(false)
  }

  const perServing = barcodeProduct?.protein_per_serving ?? result?.protein_per_serving ?? null
  const per100 = barcodeProduct?.protein_per_100g ?? result?.protein_per_100g ?? null
  const totalPreview = computedTotalGrams()

  return (
    <div className="relative mx-auto flex min-h-dvh max-w-lg flex-col bg-[#0A1220]">
      {/* top bar with mode switcher */}
      <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 p-4">
        <button
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border-2 border-ink bg-white text-xl font-black text-ink shadow-comic-sm"
          onClick={() => navigate(-1)}
          aria-label={t('common.back')}
        >
          ✕
        </button>
        <div
          className="flex rounded-[8px] border-2 border-ink bg-white p-1 shadow-comic-sm"
          role="tablist"
          aria-label="Scanmodus"
        >
          <button
            role="tab"
            aria-selected={mode === 'barcode'}
            className={`min-h-[38px] rounded-[5px] px-3 font-display text-xs font-black transition ${
              mode === 'barcode'
                ? 'border border-ink bg-comic-yellow text-ink'
                : 'text-stone-600'
            }`}
            onClick={() => resetScanner('barcode')}
          >
            📊 Streepjescode
          </button>
          <button
            role="tab"
            aria-selected={mode === 'ocr'}
            className={`min-h-[38px] rounded-[5px] px-3 font-display text-xs font-black transition ${
              mode === 'ocr'
                ? 'border border-ink bg-comic-yellow text-ink'
                : 'text-stone-600'
            }`}
            onClick={() => resetScanner('ocr')}
          >
            📸 Etiket (OCR)
          </button>
        </div>
      </div>

      {/* camera / snapshot layer */}
      <div className="relative min-h-[260px] flex-1 overflow-hidden">
        {phase === 'camera' && (
          <video
            ref={videoRef}
            className="absolute inset-0 h-full w-full object-cover"
            playsInline
            muted
          />
        )}
        {snapshot && phase !== 'camera' && (
          <img
            src={snapshot}
            alt="Gescand etiket"
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}

        {/* visor HUD */}
        {(phase === 'camera' || phase === 'processing') && (
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute inset-0 bg-navy-950/50" />
            <div
              className={`absolute left-1/2 top-1/2 w-[85%] -translate-x-1/2 -translate-y-1/2 ${
                mode === 'barcode' ? 'h-44' : 'h-64'
              }`}
            >
              <div className="absolute inset-0 rounded-2xl shadow-[0_0_0_9999px_rgba(10,18,32,0.55)]" />
              {[
                'left-0 top-0 border-l-4 border-t-4 rounded-tl-2xl',
                'right-0 top-0 border-r-4 border-t-4 rounded-tr-2xl',
                'left-0 bottom-0 border-l-4 border-b-4 rounded-bl-2xl',
                'right-0 bottom-0 border-r-4 border-b-4 rounded-br-2xl',
              ].map((cls) => (
                <div key={cls} className={`absolute h-10 w-10 border-electric-500 ${cls}`} />
              ))}
              <motion.div
                className="absolute inset-x-3 h-0.5 rounded bg-electric-400 shadow-glow"
                animate={{ top: ['10%', '88%', '10%'] }}
                transition={{ duration: mode === 'barcode' ? 1.8 : 3, repeat: Infinity, ease: 'easeInOut' }}
              />
              <div className="absolute -top-7 left-0 font-mono text-[10px] tracking-widest text-electric-500/80">
                {mode === 'barcode'
                  ? `EAN-13 · ${detectorSupported ? 'AUTO-SCAN AAN' : 'HANDMATIG / FOTO'}`
                  : 'OCR · VOEDINGSWAARDEN'}
              </div>
            </div>
            <p className="absolute inset-x-6 bottom-6 text-center font-display text-base text-white drop-shadow">
              {phase === 'processing'
                ? scanMsg
                : mode === 'barcode'
                  ? 'Richt op de streepjescode of typ de code hieronder'
                  : 'Richt je vizier op de voedingswaardentabel'}
            </p>
          </div>
        )}

        {/* processing spinner */}
        {phase === 'processing' && (
          <div className="absolute inset-0 z-10 flex items-center justify-center">
            <motion.div
              className="h-20 w-20 rounded-full border-4 border-electric-500 border-t-transparent"
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
              aria-label={t('common.loading')}
            />
          </div>
        )}
      </div>

      {/* bottom controls */}
      <div className="safe-bottom relative z-20 border-t-[3px] border-ink bg-paper p-4 text-ink">
        {phase === 'camera' && mode === 'barcode' && (
          <div className="flex flex-col gap-3">
            <form className="flex gap-2" onSubmit={submitManualBarcode}>
              <input
                className="input-hero flex-1 font-mono text-base"
                inputMode="numeric"
                placeholder="Streepjescode (bijv. 8715700407760)"
                value={manualEan}
                onChange={(e) => setManualEan(e.target.value.replace(/\D/g, '').slice(0, 14))}
                aria-label="Streepjescode invoeren"
              />
              <button
                type="submit"
                className="btn-hero px-5 text-sm"
                disabled={manualEan.length < 8}
              >
                Zoek 🔍
              </button>
            </form>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs text-slate-400">
                <span>Snel testen met voorbeeld-barcodes:</span>
                <button
                  type="button"
                  className="text-electric-400 underline"
                  onClick={() => fileRef.current?.click()}
                >
                  📁 Foto kiezen
                </button>
              </div>
              <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
                {DEMO_BARCODES.slice(0, 4).map((demo) => (
                  <button
                    key={demo.code}
                    type="button"
                    className="glass-card min-h-[42px] shrink-0 px-3 py-1.5 text-left text-xs transition active:scale-95"
                    onClick={() => void handleBarcodeCode(demo.code)}
                  >
                    <span aria-hidden="true">{demo.emoji}</span>{' '}
                    <span className="font-display font-semibold">{demo.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => void onFile(e.target.files?.[0] ?? null)}
              aria-label="Upload een foto"
            />
          </div>
        )}

        {phase === 'camera' && mode === 'ocr' && (
          <div className="flex items-center justify-center gap-6">
            <button
              className="btn-ghost h-14 px-4 text-sm"
              onClick={() => fileRef.current?.click()}
            >
              📁 Upload foto
            </button>
            <button
              className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-electric-500 bg-electric-500/20 text-3xl shadow-glow transition active:scale-90 disabled:opacity-40"
              onClick={() => void capture()}
              disabled={!cameraReady}
              aria-label="Maak foto van etiket"
            >
              ⚡
            </button>
            <div className="w-24 text-xs text-slate-400">
              {cameraReady ? 'Klaar om te scannen!' : 'Geen camera? Upload een foto.'}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => void onFile(e.target.files?.[0] ?? null)}
              aria-label="Upload een foto van het etiket"
            />
          </div>
        )}

        <AnimatePresence>
          {(phase === 'confirm' || phase === 'fallback') && (
            <motion.div
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              className="flex flex-col gap-3"
            >
              {phase === 'confirm' ? (
                <div className="glass-card border-electric-500/40 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-display text-xl text-electric-400">
                      {barcodeProduct ? `${barcodeProduct.emoji} ${barcodeProduct.name}` : 'Gevonden! 🎯'}
                    </h2>
                    {barcodeProduct && (
                      <span className="shrink-0 rounded-full bg-electric-500/15 px-2.5 py-0.5 font-mono text-[10px] text-electric-300">
                        EAN {barcodeProduct.code}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-300">
                    {perServing !== null ? (
                      <>
                        <strong>{String(perServing).replace('.', ',')} g</strong> brandstof{' '}
                        {barcodeProduct?.serving_description
                          ? `(${barcodeProduct.serving_description})`
                          : result?.serving_size
                            ? `(${result.serving_size})`
                            : t('add.perServing')}
                        {per100 !== null && (
                          <span className="text-slate-400">
                            {' '}· {String(per100).replace('.', ',')} g {t('add.per100')}
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        <strong>{String(per100).replace('.', ',')} g</strong> brandstof{' '}
                        {t('add.per100')}
                      </>
                    )}
                  </p>
                </div>
              ) : (
                <div className="glass-card border-gold-500/40 p-4">
                  <h2 className="font-display text-xl text-gold-400">
                    {mode === 'barcode'
                      ? 'Streepjescode nog onbekend! 🛰️'
                      : 'Mijn scanner heeft hulp nodig! 🛠️'}
                  </h2>
                  <p className="text-sm text-slate-300">
                    {mode === 'barcode'
                      ? 'Dit product staat nog niet in Open Food Facts. Scan het etiket met 📸 Etiket of vul de waarde hieronder in!'
                      : 'Ik kon de brandstofwaarde niet goed lezen. Vul hem zelf in — teamwork!'}
                  </p>
                  {mode === 'barcode' && (
                    <button
                      type="button"
                      className="btn-ghost mt-2 min-h-[40px] w-full py-1.5 text-xs text-electric-300"
                      onClick={() => resetScanner('ocr')}
                    >
                      📸 Wissel naar Etiket-scanner (OCR)
                    </button>
                  )}
                </div>
              )}

              {/* Portion vs Kitchen scale toggle when per-100g is known */}
              {phase === 'confirm' && per100State !== null && (
                <div className="grid grid-cols-2 gap-1 rounded-hero border-2 border-ink bg-white p-1" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={portionMode === 'servings'}
                    className={`min-h-[38px] rounded-[6px] font-display text-xs font-black transition ${
                      portionMode === 'servings'
                        ? 'border border-ink bg-comic-yellow text-ink'
                        : 'text-stone-600'
                    }`}
                    onClick={() => setPortionMode('servings')}
                  >
                    🍽️ Porties
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={portionMode === 'scale'}
                    className={`min-h-[38px] rounded-[6px] font-display text-xs font-black transition ${
                      portionMode === 'scale'
                        ? 'border border-ink bg-comic-yellow text-ink'
                        : 'text-stone-600'
                    }`}
                    onClick={() => setPortionMode('scale')}
                  >
                    ⚖️ Weegschaal (gram)
                  </button>
                </div>
              )}

              {portionMode === 'scale' && per100State !== null ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-end gap-2">
                    <div className="flex-1">
                      <label className="mb-1 block text-xs font-semibold text-slate-300" htmlFor="sc-weighed">
                        Afgewogen gewicht (gram)
                      </label>
                      <input
                        id="sc-weighed"
                        className="input-hero text-center font-display text-2xl text-electric-400"
                        inputMode="decimal"
                        value={weighedGrams}
                        onChange={(e) => setWeighedGrams(e.target.value.replace(/[^0-9.,]/g, ''))}
                        placeholder="100"
                      />
                    </div>
                    <div className="rounded-hero bg-white/5 px-4 py-3 text-center">
                      <div className="text-[10px] text-slate-400">Brandstof</div>
                      <div className="font-display text-2xl font-bold text-gold-400">
                        {totalPreview.toFixed(1).replace('.', ',')} g
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    {[25, 50, 75, 100, 150].map((w) => (
                      <button
                        key={w}
                        type="button"
                        className={`min-h-[38px] flex-1 rounded-hero border text-xs font-semibold ${
                          weighedGrams === String(w)
                            ? 'border-electric-500 bg-electric-500/20 text-electric-300'
                            : 'border-white/15 bg-white/5 text-slate-300'
                        }`}
                        onClick={() => setWeighedGrams(String(w))}
                      >
                        {w}g
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label className="mb-1 block text-xs font-semibold text-slate-300" htmlFor="sc-grams">
                      {t('add.grams')} {phase === 'confirm' && perServing !== null ? t('add.perServing') : ''}
                    </label>
                    <input
                      id="sc-grams"
                      className="input-hero text-center font-display text-2xl text-electric-400"
                      inputMode="decimal"
                      value={grams}
                      onChange={(e) => setGrams(e.target.value.replace(/[^0-9.,]/g, ''))}
                      placeholder="0,0"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="mb-1 block text-xs font-semibold text-slate-300" htmlFor="sc-servings">
                      {t('add.servings')}
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        className="btn-ghost h-12 w-12 p-0 text-xl"
                        onClick={() => setServings((s) => Math.max(0.5, s - 0.5))}
                        aria-label="Minder porties"
                      >
                        −
                      </button>
                      <output id="sc-servings" className="flex-1 text-center font-display text-2xl">
                        {String(servings).replace('.', ',')}
                      </output>
                      <button
                        type="button"
                        className="btn-ghost h-12 w-12 p-0 text-xl"
                        onClick={() => setServings((s) => Math.min(5, s + 0.5))}
                        aria-label="Meer porties"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <input
                className="input-hero"
                placeholder={`${t('add.foodName')} (mag leeg)`}
                value={foodName}
                onChange={(e) => setFoodName(e.target.value)}
                aria-label={t('add.foodName')}
              />

              {barcodeProduct && (
                <label className="flex min-h-[42px] cursor-pointer items-center gap-2.5 rounded-hero bg-white/5 px-3 py-2 text-sm text-slate-200">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-cyan-400"
                    checked={saveToLibrary}
                    onChange={(e) => setSaveToLibrary(e.target.checked)}
                  />
                  <span>⭐ Bewaar dit merkproduct in mijn handboek</span>
                </label>
              )}

              <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label={t('add.mealType')}>
                {(Object.keys(MEAL_LABELS) as MealType[]).map((mt) => (
                  <button
                    key={mt}
                    type="button"
                    role="radio"
                    aria-checked={mealType === mt}
                    className={`flex min-h-[56px] flex-col items-center justify-center rounded-hero border-2 p-1 transition ${
                      mealType === mt ? 'border-gold-500 bg-gold-500/15' : 'border-white/15 bg-white/5'
                    }`}
                    onClick={() => setMealType(mt)}
                  >
                    <span aria-hidden="true">{MEAL_EMOJI[mt]}</span>
                    <span className="text-[9px] font-semibold text-slate-300">
                      {t(MEAL_LABELS[mt])}
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <button
                  className="btn-ghost flex-1"
                  onClick={() => resetScanner()}
                >
                  🔄 Opnieuw
                </button>
                <button
                  className="btn-hero flex-[2]"
                  disabled={busy || (portionMode === 'servings' && grams === '')}
                  onClick={() => void log(phase === 'confirm' ? 'scan' : 'manual')}
                >
                  {busy
                    ? t('common.loading')
                    : `+${totalPreview.toFixed(1).replace('.', ',')} g — ${t('add.log')}`}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

/** Downscale to 640px and store via the backend (signed URL or data URL). */
async function downscaleAndUpload(blob: Blob, familyId: string): Promise<string | null> {
  try {
    const bitmap = await createImageBitmap(blob)
    const scale = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const small = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.7),
    )
    if (!small) return null
    return await backend.uploadLabelPhoto(familyId, small)
  } catch {
    return null
  }
}
