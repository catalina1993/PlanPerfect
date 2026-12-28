import { useState } from 'react'
import { FacebookLogo, GoogleLogo, Icon } from '../icons'
import { useNav } from '../nav'
import { sampleState } from '../sample'
import { getState, signIn, useStore } from '../store'
import type { Tone } from '../types'
import { Badge, Button, Card, Circle, Field, LinkButton, Screen, Success, Working, clearDraft, cx, useDraft } from '../ui'
import { replaceContent } from '../store'

const EMAIL = /^\S+@\S+\.\S+$/
const strongEnough = (p: string) => p.length >= 8 && /\d/.test(p)

/** There is no server yet, so nothing typed here is ever checked, sent or saved. */
const DEMO_NOTE = 'This is a demo, so use a made-up password. It is never sent or saved.'

const isBlank = () => {
  const s = getState()
  return !s.projects.length && !s.routines.length && !s.notes.length && !s.tasks.length
}

export function Logo() {
  return (
    <div className="logo">
      <Icon name="calendar" size={44} />
      <span>PlanPerfect</span>
    </div>
  )
}

const PREVIEW: { icon: string; tone: Tone; title: string; text: string; tag: string }[] = [
  { icon: 'check', tone: 'green', title: 'Review requirements', text: 'Completed 2:30 PM', tag: 'Done' },
  { icon: 'book', tone: 'blue', title: 'Doctor appointment', text: 'Note from today', tag: 'Note' },
  { icon: 'repeat', tone: 'purple', title: 'Workout', text: '1:00 PM, 2 hours', tag: 'Routine' },
]

export function Welcome() {
  const nav = useNav()
  const explore = () => {
    signIn(sampleState().user, isBlank() ? 'sample' : 'keep')
    nav.reset({ name: 'home' })
  }
  return (
    <Screen
      className="bare" header={<h1 className="sr" tabIndex={-1}>PlanPerfect</h1>}
      footer={
        <>
          <Button onClick={() => nav.push({ name: 'sign-up' })}>Create account</Button>
          <Button kind="teal" onClick={() => nav.push({ name: 'log-in' })}>Log in</Button>
          <LinkButton onClick={explore}>Look around with sample content</LinkButton>
        </>
      }
    >
      <Logo />
      <div className="preview">
        {PREVIEW.map((p, i) => (
          <div className="card preview-row" key={p.title} style={{ animationDelay: `${150 + i * 110}ms` }}>
            <Circle icon={p.icon} tone={p.tone} />
            <span className="row-text"><strong>{p.title}</strong><small>{p.text}</small></span>
            <Badge tone={p.tone}>{p.tag}</Badge>
          </div>
        ))}
      </div>
      <div className="center-text">
        <h2>Everything you plan, in one place</h2>
        <p>Keep your projects, notes and routines together.</p>
      </div>
    </Screen>
  )
}

function Password({ value, onChange, label = 'Password', error, hint, placeholder = 'Enter your password', isNew }: {
  value: string
  onChange: (v: string) => void
  label?: string
  error?: string
  hint?: string
  placeholder?: string
  isNew?: boolean
}) {
  const [shown, setShown] = useState(false)
  return (
    <Field
      label={label} icon="lock" type={shown ? 'text' : 'password'} value={value} onChange={onChange} placeholder={placeholder}
      error={error} hint={hint} autoComplete={isNew ? 'new-password' : 'off'}
      end={
        <button type="button" className="icon-btn small" aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown} onClick={() => setShown(!shown)}>
          <Icon name={shown ? 'eye-slash' : 'eye'} />
        </button>
      }
    />
  )
}

export function SignUp() {
  const nav = useNav()
  const [f, set] = useDraft('sign-up', () => ({ name: '', email: '', agree: false }))
  const [password, setPassword] = useState('')
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const errors = {
    name: f.name.trim() ? '' : 'Enter your name.',
    email: EMAIL.test(f.email.trim()) ? '' : 'Enter an email like name@example.com.',
    password: strongEnough(password) ? '' : 'Use at least 8 characters and one number.',
    agree: f.agree ? '' : 'Tick the box to continue.',
  }
  const submit = () => {
    setTried(true)
    if (!Object.values(errors).some(Boolean)) setBusy(true)
  }
  if (busy)
    return (
      <Working
        bar="Create account" title="Setting up your account"
        onDone={() => {
          signIn({ name: f.name.trim(), email: f.email.trim(), sample: false }, isBlank() ? 'sample' : 'keep')
          clearDraft('sign-up')
          nav.reset({ name: 'home' }, { name: 'account-ready' })
        }}
      />
    )
  return (
    <form onSubmit={(e) => { e.preventDefault(); submit() }} noValidate className="screen-form">
      <Screen title="Create account" footer={<Button type="submit">Create account</Button>}>
        <Card className="form">
          <Field label="Full name" value={f.name} onChange={(name) => set({ name })} placeholder="Your name" autoComplete="name" error={tried ? errors.name : ''} />
          <Field label="Email" icon="envelope" type="email" value={f.email} onChange={(email) => set({ email })} placeholder="name@example.com" autoComplete="email" error={tried ? errors.email : ''} />
          <Password value={password} onChange={setPassword} isNew error={tried ? errors.password : ''} hint="Use at least 8 characters and one number." />
          <p className="hint">{DEMO_NOTE}</p>
        </Card>
        <div>
          <button type="button" role="checkbox" aria-checked={f.agree} className="check-row wide" onClick={() => set({ agree: !f.agree })}>
            <span className="box">{f.agree && <Icon name="check-lg" size={15} />}</span>
            <span>I understand this is a demo and my planner stays on this device</span>
          </button>
          {tried && errors.agree && <p className="error" role="alert">{errors.agree}</p>}
        </div>
      </Screen>
    </form>
  )
}

export function AccountReady() {
  const nav = useNav()
  const { user } = useStore()
  return (
    <Success
      title={`Welcome, ${user.name.split(' ')[0]}`} text="Your account is ready to use"
      onBack={() => nav.reset({ name: 'home' })}
      footer={
        <>
          <Button onClick={() => nav.reset({ name: 'home' })}>Go to Home</Button>
          <Button kind="plain" onClick={() => { replaceContent('empty'); nav.reset({ name: 'home' }) }}>Start with an empty planner</Button>
        </>
      }
    >
      <p className="center-text soft">Home opens with sample content, so you can see how everything works.</p>
    </Success>
  )
}

export function LogIn() {
  const nav = useNav()
  const s = useStore()
  const [f, set] = useDraft('log-in', () => ({ email: '' }))
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState<'' | 'match' | 'empty'>('')
  const [user, setUser] = useState<typeof s.user | null>(null)
  const [notice, setNotice] = useState('')

  const submit = () => {
    const email = f.email.trim()
    if (!EMAIL.test(email) || !password) return setError('empty')
    // With an account on this device, the email has to be the same one.
    if (password.length < 8 || (s.hasAccount && email.toLowerCase() !== s.user.email.toLowerCase())) return setError('match')
    setUser(s.hasAccount ? s.user : { ...sampleState().user, email })
  }
  if (user)
    return (
      <Working
        bar="Log in" title="Logging you in"
        onDone={() => {
          signIn(user, isBlank() && user.sample ? 'sample' : 'keep')
          clearDraft('log-in')
          nav.reset({ name: 'home' })
        }}
      />
    )
  return (
    <form onSubmit={(e) => { e.preventDefault(); submit() }} noValidate className="screen-form">
      <Screen className="bare" header={<h1 className="sr" tabIndex={-1}>Log in</h1>}>
        <Logo />
        <div className="center-text">
          <h2>Hi, welcome back!</h2>
          <p>Log in to plan your day</p>
        </div>
        {(error || notice) && (
          <p className={cx('alert', !error && 'info')} role="alert">
            <Icon name="warn" size={20} />
            {error === 'match' ? 'That email and password don’t match. Try again or reset your password.'
              : error ? 'Enter your email and your password.' : notice}
          </p>
        )}
        <Card className="form">
          <Field label="Email" icon="envelope" type="email" value={f.email} onChange={(email) => { set({ email }); setError('') }} placeholder="name@example.com" autoComplete="email" />
          <Password value={password} onChange={(p) => { setPassword(p); setError('') }} error={error === 'match' ? 'Check your password.' : ''} hint={DEMO_NOTE} />
          <div className="between">
            <button type="button" role="checkbox" aria-checked={remember} className="check-row" onClick={() => setRemember(!remember)}>
              <span className="box">{remember && <Icon name="check-lg" size={15} />}</span>
              <span>Remember me</span>
            </button>
            <LinkButton onClick={() => nav.push({ name: 'forgot' })}>Forgot password?</LinkButton>
          </div>
          <Button type="submit">Log in</Button>
        </Card>
        <div className="pair">
          <button type="button" className="btn plain" onClick={() => { setError(''); setNotice('Google log in is not connected in this demo. Use an email instead.') }}><GoogleLogo /> Google</button>
          <button type="button" className="btn plain" onClick={() => { setError(''); setNotice('Facebook log in is not connected in this demo. Use an email instead.') }}><FacebookLogo /> Facebook</button>
        </div>
        <p className="center-text soft">Don’t have an account? <LinkButton onClick={() => nav.replace({ name: 'sign-up' })}>Sign up</LinkButton></p>
      </Screen>
    </form>
  )
}

export function Forgot() {
  const nav = useNav()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  return (
    <form
      className="screen-form" noValidate
      onSubmit={(e) => {
        e.preventDefault()
        if (!EMAIL.test(email.trim())) return setError('Enter an email like name@example.com.')
        nav.push({ name: 'check-email', view: email.trim() })
      }}
    >
      <Screen title="Reset password" footer={<Button type="submit">Send reset link</Button>}>
        <div className="center-text lead">
          <span className="big-circle t-teal"><Icon name="lock" size={29} /></span>
          <h2>Forgot your password?</h2>
          <p>Enter your email and we’ll send you a link to set a new one.</p>
        </div>
        <Card className="form">
          <Field label="Email" icon="envelope" type="email" value={email} onChange={(v) => { setEmail(v); setError('') }} placeholder="name@example.com" autoComplete="email" error={error} />
        </Card>
      </Screen>
    </form>
  )
}

export function CheckEmail() {
  const nav = useNav()
  return (
    <Success
      bar="Reset password" title="Check your email" text={<>A reset link would go to<br />{nav.route.view}</>}
      footer={
        <>
          <Button onClick={() => nav.push({ name: 'new-password' })}>Set a new password</Button>
          <Button kind="plain" onClick={() => nav.reset({ name: 'welcome' }, { name: 'log-in' })}>Back to log in</Button>
        </>
      }
    >
      <Card>
        <h3>This is a demo</h3>
        <p className="soft">No email was sent. Continue below to see the next step.</p>
      </Card>
    </Success>
  )
}

export function NewPassword() {
  const nav = useNav()
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [tried, setTried] = useState(false)
  const signedIn = getState().signedIn
  return (
    <form
      className="screen-form" noValidate
      onSubmit={(e) => {
        e.preventDefault()
        setTried(true)
        if (strongEnough(a) && a === b) nav.replace({ name: 'password-updated', view: signedIn ? 'in' : 'out' }, 'push')
      }}
    >
      <Screen title="New password" footer={<Button type="submit">Save password</Button>}>
        <Card className="form">
          <Password label="New password" placeholder="At least 8 characters" isNew value={a} onChange={setA} hint="Use at least 8 characters and one number." error={tried && !strongEnough(a) ? 'Use at least 8 characters and one number.' : ''} />
          <Password label="Repeat password" placeholder="Type it again" isNew value={b} onChange={setB} error={tried && a !== b ? 'The two passwords are different.' : ''} />
          <p className="hint">{DEMO_NOTE}</p>
        </Card>
      </Screen>
    </form>
  )
}

export function PasswordUpdated() {
  const nav = useNav()
  const inside = nav.route.view === 'in'
  return (
    <Success
      title="Password updated" text={inside ? 'Use it the next time you log in' : 'You can now log in with your new password'}
      footer={inside
        ? <Button onClick={nav.back}>Back to settings</Button>
        : <Button onClick={() => nav.reset({ name: 'welcome' }, { name: 'log-in' })}>Log in</Button>}
    />
  )
}
