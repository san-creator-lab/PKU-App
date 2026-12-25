import { motion } from 'framer-motion'
import { useState, type FormEvent, type ReactNode } from 'react'
import { ComicBolt, ComicCheck, ComicTeam } from '@/components/ComicIcons'
import { BigButton, Field, Heading, Problem, TeamCodeInput, TextButton } from '@/components/start/fields'
import { StartFrame } from '@/components/start/StartFrame'
import { useAppStore } from '@/hooks/useAppStore'
import { backend, type UserRole } from '@/lib/backend'
import { t } from '@/lib/i18n'
import { isNetworkError } from '@/lib/outbox'

type Step = 'splash' | 'choice' | 'signup' | 'join' | 'login'

const ERROR_TEXT: Record<string, string> = {
  invalid_family_code: 'Die teamcode klopt niet. Check de 6 cijfers, of maak een nieuwe code bij Instellingen.',
  too_many_attempts: 'Dat was te vaak een foute code. Wacht een uur en probeer het dan opnieuw.',
  email_confirmation_required: 'Aanmelden staat nog niet goed. Zet "Confirm email" uit in Supabase.',
  already_in_family: 'Dit account zit al in een team.',
  email_in_use: 'Er bestaat al een account met dit e-mailadres.',
  invalid_credentials: 'E-mailadres of wachtwoord klopt niet.',
  weak_password: 'Kies een wachtwoord van minstens 6 tekens.',
}

function friendlyError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err)
  for (const [key, text] of Object.entries(ERROR_TEXT)) {
    if (msg.includes(key)) return text
  }
  if (isNetworkError(err)) return 'Geen verbinding. Kijk of je internet hebt en probeer het nog eens.'
  if (msg.toLowerCase().includes('password')) return ERROR_TEXT.weak_password
  if (msg.toLowerCase().includes('already registered')) return ERROR_TEXT.email_in_use
  if (msg.toLowerCase().includes('invalid login')) return ERROR_TEXT.invalid_credentials
  if (/email.*invalid|validate email/i.test(msg)) return 'Dit e-mailadres klopt niet. Kijk het nog eens na.'
  return 'Er ging iets mis. Probeer het nog eens!'
}

export function OnboardingScreen() {
  const bootStatus = useAppStore((s) => s.bootStatus)
  const freshFamilyCode = useAppStore((s) => s.freshFamilyCode)
  const clearFreshFamilyCode = useAppStore((s) => s.clearFreshFamilyCode)
  const signUp = useAppStore((s) => s.signUp)
  const signIn = useAppStore((s) => s.signIn)
  const createFamily = useAppStore((s) => s.createFamily)
  const joinFamily = useAppStore((s) => s.joinFamily)
  const signOut = useAppStore((s) => s.signOut)
  const startDemoMode = useAppStore((s) => s.startDemoMode)
  const hasDiary = useAppStore((s) => s.deviceDiaries.length > 0)

  const [step, setStep] = useState<Step>('splash')
  const [role, setRole] = useState<UserRole>('sidekick')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function show(next: Step) {
    setError(null)
    setStep(next)
    window.scrollTo(0, 0)
  }

  const needsFamily = bootStatus === 'needsFamily'

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleSignupAndCreate(e: FormEvent) {
    e.preventDefault()
    await run(async () => {
      await signUp({ email, password, displayName: name, role: 'sidekick' })
      await createFamily()
    })
  }

  async function handleJoin(e: FormEvent) {
    e.preventDefault()
    await run(async () => {
      await signUp({ email, password, displayName: name, role })
      await joinFamily(code)
    })
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault()
    await run(() => signIn(email, password))
  }

  // -- family code reveal after create ---------------------------------
  if (freshFamilyCode) {
    return (
      <StartFrame step={3}>
        <Heading title="Jullie team is klaar!" text="Dit is jullie geheime teamcode. Vul hem in op het apparaat van je held en van andere sidekicks." />
        <motion.div
          className="mt-7 grid max-w-[434px] grid-cols-6 gap-2 lg:gap-2.5"
          initial={{ scale: 0.7, rotate: -4 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 15 }}
        >
          <div className="sr-only">{freshFamilyCode}</div>
          {[...freshFamilyCode].map((digit, i) => (
            <span
              key={i}
              aria-hidden="true"
              className="comic-heading flex h-[68px] items-center justify-center rounded-[10px] border-[3px] border-ink bg-comic-yellow text-[42px] text-ink shadow-[4px_4px_0_#141414]"
            >
              {digit}
            </span>
          ))}
        </motion.div>
        <p className="mt-5 text-[15px] font-bold leading-5 text-muted">
          Kwijt? Geen probleem. De code staat ook bij Instellingen.
          {backend.kind === 'supabase' && ' Hij werkt twee dagen.'}
        </p>
        {hasDiary && (
          <p className="mt-4 max-w-[434px] rounded-[10px] border-[2.5px] border-ink bg-white px-3.5 py-2.5 text-[15px] font-extrabold leading-5">
            Je oude dagboek nemen we mee zodra je held erbij is.
          </p>
        )}
        <div className="mt-auto pt-8">
          <BigButton bolt onClick={clearFreshFamilyCode}>
            Naar jullie basis!
          </BigButton>
        </div>
      </StartFrame>
    )
  }

  // -- signed in but no family yet --------------------------------------
  if (needsFamily) {
    return (
      <StartFrame step={2}>
        <Heading title="Bijna klaar!" text="Vul de teamcode van je familie in, of start zelf een nieuw team." />
        <form
          className="mt-6 flex flex-1 flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault()
            void run(() => joinFamily(code))
          }}
        >
          <TeamCodeInput id="nf-code" label={t('auth.familyCode')} value={code} onChange={setCode} />
          <Problem>{error}</Problem>
          <div className="mt-auto flex flex-col gap-3 pt-4">
            <BigButton type="submit" bolt disabled={busy || code.length !== 6}>
              {t('auth.joinFamily')}
            </BigButton>
            <div className="flex flex-wrap justify-center gap-x-7">
              <TextButton disabled={busy} onClick={() => void run(() => createFamily())}>
                {t('auth.newFamily')}
              </TextButton>
              <TextButton onClick={() => void signOut()}>{t('settings.logout')}</TextButton>
            </div>
          </div>
        </form>
      </StartFrame>
    )
  }

  // -- main wizard -------------------------------------------------------
  if (step === 'splash') {
    return (
      <StartFrame step={1} big>
        <div className="mt-5">
          <h1 className="comic-heading text-[38px] lg:text-[56px]">Klaar om te vliegen?</h1>
          <p className="mt-2 max-w-[460px] text-base font-bold leading-[22px] text-muted">
            Log wat je eet, verdien krachten en red Bliksemstad.
          </p>
          {hasDiary && (
            <p className="mt-4 max-w-[460px] rounded-[10px] border-[2.5px] border-ink bg-comic-yellow px-3.5 py-2.5 text-[15px] font-extrabold leading-5 text-ink">
              Je dagboek is er nog! Ga eerst bij jullie team. Daarna neem je alles mee.
            </p>
          )}
        </div>
        <figure className="relative mt-6 hidden max-h-[340px] min-h-[180px] flex-1 overflow-hidden rounded-[14px] border-[3px] border-ink bg-comic-blue shadow-[5px_5px_0_#141414] lg:block">
          <img
            src={`${import.meta.env.BASE_URL}assets/flight/key-wide.webp`}
            alt="Je held vliegt boven Bliksemstad"
            width={960}
            height={540}
            className="absolute inset-0 h-full w-full object-cover object-[60%_30%]"
          />
        </figure>
        <div className="mt-auto flex flex-col gap-3.5 pt-6">
          <BigButton bolt onClick={() => show('choice')}>
            Start missie
          </BigButton>
          {backend.kind === 'local' && (
            <>
              <BigButton tone="yellow" disabled={busy} onClick={() => void run(() => startDemoMode('hero'))}>
                {busy ? t('common.loading') : 'Eerst proberen'}
              </BigButton>
              <div className="text-center">
                <TextButton disabled={busy} onClick={() => void run(() => startDemoMode('sidekick'))}>
                  Bekijk het voorbeeld voor ouders
                </TextButton>
              </div>
            </>
          )}
          <Problem>{error}</Problem>
        </div>
      </StartFrame>
    )
  }

  if (step === 'choice') {
    return (
      <StartFrame step={2}>
        <Heading title="Hoe start jij?" text="Heeft iemand thuis al een teamcode? Dan ben je er zo." />
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <ChoiceCard
            tone="yellow"
            icon={<ComicBolt className="h-10 w-10" />}
            title={t('auth.joinFamily')}
            text="Voor de held, en voor een extra sidekick."
            onClick={() => {
              setRole('hero')
              show('join')
            }}
          />
          <ChoiceCard
            icon={<ComicTeam className="h-10 w-10" />}
            title={t('auth.newFamily')}
            text="Voor de eerste ouder. Je krijgt een code voor de rest."
            onClick={() => show('signup')}
          />
        </div>
        <div className="mt-auto flex justify-center gap-7 pt-8">
          <TextButton onClick={() => show('login')}>Ik heb al een account</TextButton>
          <TextButton onClick={() => show('splash')}>{t('common.back')}</TextButton>
        </div>
      </StartFrame>
    )
  }

  if (step === 'signup') {
    return (
      <StartFrame step={2}>
        <Heading title="Nieuw team" text="Jij bent de eerste sidekick. Je held maakt straks een eigen profiel met jullie teamcode." />
        <form className="mt-6 flex flex-1 flex-col gap-4" onSubmit={handleSignupAndCreate}>
          <Field id="su-name" label={t('auth.yourName')} required minLength={2} value={name}
            onChange={(e) => setName(e.target.value)} placeholder="Bijv. Sanne" autoComplete="name" />
          <Field id="su-email" label={t('auth.email')} type="email" required value={email}
            onChange={(e) => setEmail(e.target.value)} placeholder="jij@voorbeeld.nl" autoComplete="email" />
          <Field id="su-pass" label={t('auth.password')} type="password" required minLength={6} value={password}
            onChange={(e) => setPassword(e.target.value)} placeholder="Minstens 6 tekens" autoComplete="new-password" />
          <Problem>{error}</Problem>
          <div className="mt-auto flex flex-col gap-2 pt-4">
            <BigButton type="submit" bolt disabled={busy}>
              {busy ? t('common.loading') : t('auth.signup')}
            </BigButton>
            <div className="text-center">
              <TextButton onClick={() => show('choice')}>{t('common.back')}</TextButton>
            </div>
          </div>
        </form>
      </StartFrame>
    )
  }

  if (step === 'join') {
    return (
      <StartFrame step={2}>
        <Heading title="Join het team" text="Kies wie je bent en vul jullie teamcode in." />
        <form className="mt-5 flex flex-1 flex-col gap-4" onSubmit={handleJoin}>
          <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Wie ben jij?">
            <RoleCard
              active={role === 'hero'}
              icon={<ComicBolt className="h-9 w-9" />}
              title="Ik ben de held"
              text="Ik log zelf mijn brandstof"
              onClick={() => setRole('hero')}
            />
            <RoleCard
              active={role === 'sidekick'}
              icon={<ComicTeam className="h-9 w-9" />}
              title="Ik ben een sidekick"
              text="Ouder of verzorger"
              onClick={() => setRole('sidekick')}
            />
          </div>
          <Field id="j-name" label={role === 'hero' ? 'Hoe heet jij, held?' : t('auth.yourName')} required minLength={2}
            value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name"
            placeholder={role === 'hero' ? 'Bijv. Max' : 'Bijv. Sanne'} />
          <TeamCodeInput id="j-code" label={t('auth.familyCode')} value={code} onChange={setCode}
            hint="Je ouders vinden de code bij Instellingen." />
          <div className="grid gap-4 lg:grid-cols-2">
            <Field id="j-email" label={t('auth.email')} type="email" required value={email}
              onChange={(e) => setEmail(e.target.value)} autoComplete="email"
              placeholder={role === 'hero' ? 'held@voorbeeld.nl' : 'jij@voorbeeld.nl'}
              hint={role === 'hero' ? 'Geen eigen adres? Zet +held in dat van je ouder, zoals sanne+held@voorbeeld.nl' : undefined} />
            <Field id="j-pass" label={t('auth.password')} type="password" required minLength={6} value={password}
              onChange={(e) => setPassword(e.target.value)} placeholder="Minstens 6 tekens" autoComplete="new-password" />
          </div>
          <Problem>{error}</Problem>
          <div className="mt-auto flex flex-col gap-2 pt-3">
            <BigButton type="submit" bolt disabled={busy || code.length !== 6}>
              {busy ? t('common.loading') : 'Join!'}
            </BigButton>
            <p className="text-center text-[13px] font-bold leading-[18px] text-muted">
              Dit hoeft maar één keer. Daarna blijf je ingelogd.
            </p>
            <div className="text-center">
              <TextButton onClick={() => show('choice')}>{t('common.back')}</TextButton>
            </div>
          </div>
        </form>
      </StartFrame>
    )
  }

  return (
    <StartFrame step={2}>
      <Heading title="Welkom terug!" text="Log in, dan ga je verder waar je was." />
      <form className="mt-6 flex flex-1 flex-col gap-4" onSubmit={handleLogin}>
        <Field id="li-email" label={t('auth.email')} type="email" required value={email}
          onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        <Field id="li-pass" label={t('auth.password')} type="password" required value={password}
          onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        <Problem>{error}</Problem>
        <div className="mt-auto flex flex-col gap-2 pt-4">
          <BigButton type="submit" bolt disabled={busy}>
            {busy ? t('common.loading') : t('auth.login')}
          </BigButton>
          <div className="text-center">
            <TextButton onClick={() => show('choice')}>{t('common.back')}</TextButton>
          </div>
        </div>
      </form>
    </StartFrame>
  )
}

function ChoiceCard({
  tone = 'white',
  icon,
  title,
  text,
  onClick,
}: {
  tone?: 'yellow' | 'white'
  icon: ReactNode
  title: string
  text: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[124px] items-center gap-4 rounded-[14px] border-[3px] border-ink p-4 text-left text-ink shadow-[5px_5px_0_#141414] transition active:translate-x-[3px] active:translate-y-[3px] active:shadow-[2px_2px_0_#141414] lg:min-h-[190px] lg:flex-col lg:items-start lg:justify-between ${
        tone === 'yellow' ? 'bg-comic-yellow' : 'bg-white'
      }`}
    >
      {icon}
      <span>
        <span className="comic-heading block text-[26px] lg:text-[30px]">{title}</span>
        <span className="mt-1.5 block text-[15px] font-extrabold leading-5">{text}</span>
      </span>
    </button>
  )
}

function RoleCard({
  active,
  icon,
  title,
  text,
  onClick,
}: {
  active: boolean
  icon: ReactNode
  title: string
  text: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={`flex min-h-[124px] flex-col justify-between gap-2 rounded-[12px] border-[3px] border-ink p-3 text-left text-ink transition lg:p-4 ${
        active ? 'bg-comic-yellow shadow-[5px_5px_0_#141414]' : 'bg-white'
      }`}
    >
      <span className="flex w-full items-center justify-between">
        {icon}
        <span
          aria-hidden="true"
          className={`flex h-7 w-7 items-center justify-center rounded-full border-[2.5px] border-ink ${active ? 'bg-ink text-white' : 'bg-white'}`}
        >
          {active && <ComicCheck className="h-4 w-4" />}
        </span>
      </span>
      <span>
        <span className="comic-heading block text-[21px] lg:text-2xl">{title}</span>
        <span className="mt-1 block text-[13px] font-extrabold leading-4">{text}</span>
      </span>
    </button>
  )
}
