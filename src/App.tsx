import { MotionConfig } from 'framer-motion'
import { lazy, Suspense, useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/AppShell'
import { BringDiary } from '@/components/start/BringDiary'
import { useAppStore } from '@/hooks/useAppStore'
import { AddFoodScreen } from '@/screens/AddFoodScreen'
import { AvatarRoomScreen } from '@/screens/AvatarRoomScreen'
import { BadgeHallScreen } from '@/screens/BadgeHallScreen'
import { HeroDashboard } from '@/screens/HeroDashboard'
import { LibraryScreen } from '@/screens/LibraryScreen'
import { OnboardingScreen } from '@/screens/OnboardingScreen'

// Heavy screens are lazy: tesseract (scanner), Phaser and three.js (games)
// stay out of the initial bundle for fast loads on older phones.
const ScannerScreen = lazy(() =>
  import('@/screens/ScannerScreen').then((m) => ({ default: m.ScannerScreen })),
)
const SidekickDashboard = lazy(() =>
  import('@/screens/SidekickDashboard').then((m) => ({ default: m.SidekickDashboard })),
)
const ParentLogScreen = lazy(() =>
  import('@/screens/ParentLogScreen').then((m) => ({ default: m.ParentLogScreen })),
)
const HistoryScreen = lazy(() =>
  import('@/screens/HistoryScreen').then((m) => ({ default: m.HistoryScreen })),
)
const SettingsScreen = lazy(() =>
  import('@/screens/SettingsScreen').then((m) => ({ default: m.SettingsScreen })),
)
const GameScreen = lazy(() =>
  import('@/screens/GameScreen').then((m) => ({ default: m.GameScreen })),
)
const AstroJumpScreen = lazy(() =>
  import('@/screens/AstroJumpScreen').then((m) => ({ default: m.AstroJumpScreen })),
)
const ShopScreen = lazy(() =>
  import('@/screens/ShopScreen').then((m) => ({ default: m.ShopScreen })),
)
const StripMapScreen = lazy(() =>
  import('@/screens/StripMapScreen').then((m) => ({ default: m.StripMapScreen })),
)
const StripAlbumScreen = lazy(() =>
  import('@/screens/StripAlbumScreen').then((m) => ({ default: m.StripAlbumScreen })),
)
const StripGameScreen = lazy(() =>
  import('@/screens/StripGameScreen').then((m) => ({ default: m.StripGameScreen })),
)
// 3D flight game: three.js only loads when the child opens it
const FlightScreen = lazy(() => import('@/flight/FlightScreen'))
const NotebookScreen = lazy(() =>
  import('@/screens/NotebookScreen').then((m) => ({ default: m.NotebookScreen })),
)

function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <div className="comic-heading animate-pulse text-4xl text-comic-red">
        Hero Fuel
      </div>
    </div>
  )
}

export default function App() {
  const bootStatus = useAppStore((s) => s.bootStatus)
  const freshFamilyCode = useAppStore((s) => s.freshFamilyCode)
  const askDiary = useAppStore((s) => s.askDiary)
  const boot = useAppStore((s) => s.boot)

  useEffect(() => {
    void boot()
  }, [boot])

  if (bootStatus === 'booting') return <Splash />
  if (bootStatus !== 'ready' || freshFamilyCode) return <OnboardingScreen />
  if (askDiary) return <BringDiary />

  return (
    <MotionConfig reducedMotion="user">
      <HashRouter>
        <Suspense fallback={<Splash />}>
          <Routes>
            <Route path="/strip/:levelId" element={<StripGameScreen />} />
            <Route path="/vlucht" element={<FlightScreen />} />
            <Route path="/game" element={<GameScreen />} />
            <Route path="/game/jump" element={<AstroJumpScreen />} />
            <Route element={<AppShell />}>
              <Route index element={<HeroDashboard />} />
              <Route path="/add" element={<AddFoodScreen />} />
              <Route path="/scan" element={<ScannerScreen />} />
              <Route path="/strip" element={<StripMapScreen />} />
              <Route path="/strip/album" element={<StripAlbumScreen />} />
              <Route path="/library" element={<LibraryScreen />} />
              <Route path="/badges" element={<BadgeHallScreen />} />
              <Route path="/avatar" element={<AvatarRoomScreen />} />
              <Route path="/shop" element={<ShopScreen />} />
              <Route path="/hq" element={<SidekickDashboard />} />
              <Route path="/hq/log" element={<ParentLogScreen />} />
              <Route path="/hq/scan" element={<ScannerScreen parent />} />
              <Route path="/hq/history" element={<HistoryScreen />} />
              <Route path="/schrift" element={<NotebookScreen />} />
              <Route path="/schrift/:date" element={<NotebookScreen />} />
              <Route path="/settings" element={<SettingsScreen />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </HashRouter>
    </MotionConfig>
  )
}
