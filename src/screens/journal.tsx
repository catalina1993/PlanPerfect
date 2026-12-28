import { useRef, useState } from 'react'
import { clock, clockOf, dayDate, longDate, mediumDate, today } from '../dates'
import { shrinkPhoto } from '../files'
import { Icon } from '../icons'
import { factsOf, iconFor, noteReminderAt, noteText, plural, uid } from '../logic'
import { useNav } from '../nav'
import { log, update, useStore } from '../store'
import type { CheckItem, DiaryEntry, List, Note, Picture, Tone } from '../types'
import {
  AddLine, Badge, Button, Card, CheckRow, ChoiceSheet, Circle, Confirm, Empty, Field, Options, Row, RowCard, Screen, Section, Sheet,
  SheetRow, Success, Tabs, Toggle, clearDraft, cx, useDraft,
} from '../ui'
import { Missing } from './home'

const MOODS: { id: DiaryEntry['mood']; label: string; tone: Tone }[] = [
  { id: 'good', label: 'Good', tone: 'green' }, { id: 'okay', label: 'Okay', tone: 'orange' }, { id: 'hard', label: 'Hard', tone: 'purple' },
]
const moodTone = (m: DiaryEntry['mood']) => MOODS.find((x) => x.id === m)!.tone

const TAGS = ['Health', 'Family', 'Work', 'Home', 'Travel', 'Ideas']
const tagTone = (t: string): Tone => ({ Health: 'blue', Home: 'purple', Family: 'red', Work: 'teal', Travel: 'orange', Ideas: 'green' } as Record<string, Tone>)[t] ?? 'gray'
const TagRow = ({ tags }: { tags: string[] }) => tags.length > 0 && <span className="tags">{tags.map((t) => <Badge key={t} tone={tagTone(t)}>{t}</Badge>)}</span>

export function Journal() {
  const nav = useNav()
  const [naming, setNaming] = useState(false)
  const view = (nav.route.view ?? 'notes') as 'diary' | 'notes' | 'lists'
  return (
    <Screen
      title="Journal" back={false} tab="journal"
      action={view === 'lists'
        ? <Button compact onClick={() => setNaming(true)}>Add list</Button>
        : <Button compact onClick={() => nav.push({ name: 'new-note' })}>Add note</Button>}
    >
      <Tabs
        label="Journal sections" value={view} onChange={(v) => nav.replace({ name: 'journal', view: v })}
        options={[{ id: 'diary', label: 'Diary' }, { id: 'notes', label: 'Notes' }, { id: 'lists', label: 'Lists' }]}
      />
      {view === 'diary' ? <Diary /> : view === 'notes' ? <Notes /> : <Lists />}
      {naming && <NewList onClose={() => setNaming(false)} />}
    </Screen>
  )
}

/* ---------- Notes ---------- */

function Notes() {
  const { notes } = useStore()
  const nav = useNav()
  const [q, setQ] = useState('')
  const [menu, setMenu] = useState<Note | null>(null)
  const [asking, setAsking] = useState<Note | null>(null)
  const [sharing, setSharing] = useState<Note | null>(null)
  const words = q.trim().toLowerCase()
  const shown = notes
    .filter((n) => `${noteText(n)} ${n.tags.join(' ')}`.toLowerCase().includes(words))
    .sort((a, b) => b.createdAt - a.createdAt)
  return (
    <>
      <Field label="Search notes" icon="search" type="search" value={q} onChange={setQ} placeholder="Note title" />
      <Section title={words ? `${plural(shown.length, 'note')} found` : 'Recent notes'}>
        {shown.map((n) => (
          <div className="card note-card" key={n.id}>
            <button className="row-main" onClick={() => nav.push({ name: 'note', id: n.id })}>
              <Circle icon={n.icon} tone={n.tone} />
              <span className="row-text"><strong>{n.title}</strong><span>{mediumDate(new Date(n.createdAt))}</span></span>
            </button>
            <button className="icon-btn" aria-label={`Options for ${n.title}`} aria-haspopup="dialog" onClick={() => setMenu(n)}><Icon name="dots" /></button>
          </div>
        ))}
        {!shown.length && <Empty title={words ? 'No match' : 'No notes yet'} text={words ? 'Try another word or a tag.' : 'Write something down now and turn it into a plan later.'} />}
      </Section>
      {menu && (
        <Sheet title={menu.title} onClose={() => setMenu(null)}>
          {(close) => (
            <>
              <SheetRow icon="book" tone="blue" title="Open" text="Read the note" onClick={() => close(() => nav.push({ name: 'note', id: menu.id }))} />
              <SheetRow icon="pencil" tone="purple" title="Edit" text="Change the text" onClick={() => close(() => nav.push({ name: 'edit-note', id: menu.id }))} />
              <SheetRow icon="send" tone="green" title="Share" text="Send it to someone" onClick={() => close(() => setSharing(menu))} />
              <SheetRow icon="trash" tone="red" title="Delete" text="Remove it from your journal" onClick={() => close(() => setAsking(menu))} />
            </>
          )}
        </Sheet>
      )}
      {asking && <DeleteNote note={asking} onClose={() => setAsking(null)} onDone={() => undefined} />}
      {sharing && <ShareSheet note={sharing} onClose={() => setSharing(null)} />}
    </>
  )
}

function DeleteNote({ note, onClose, onDone }: { note: Note; onClose: () => void; onDone: () => void }) {
  return (
    <Confirm
      title="Delete this note?" text={`“${note.title}”${note.remind ? ' and its reminder' : ''} will be removed. You can’t undo this.`}
      yes="Delete note" no="Keep note" onClose={onClose}
      onYes={() => { onDone(); update((s) => { s.notes = s.notes.filter((n) => n.id !== note.id) }) }}
    />
  )
}

function ShareSheet({ note, onClose }: { note: Note; onClose: () => void }) {
  const { projects } = useStore()
  const [message, setMessage] = useState('')
  const [choosing, setChoosing] = useState(false)
  const text = noteText(note)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setMessage('Copied. Paste it anywhere.')
    } catch {
      setMessage('Copying is not allowed here. Open the note and select the text.')
    }
  }
  if (choosing)
    return (
      <ChoiceSheet
        title="Add to a project" value={null} options={projects.map((p) => ({ id: p.id, label: p.name, text: p.description }))} onClose={onClose}
        onPick={(id) => update((s) => {
          s.projects.find((p) => p.id === id)?.files.unshift({ id: uid(), name: `${note.title}.txt`, size: new Blob([text]).size, mime: 'text/plain', addedAt: Date.now(), text })
          log(s, id, 'note', `Note “${note.title}” added`)
        })}
      />
    )
  return (
    <Sheet title="Share note" onClose={onClose}>
      <SheetRow icon="copy" tone="green" title="Copy text" text="Paste it into any app" onClick={() => void copy()} />
      <a className="sheet-row" href={`sms:?&body=${encodeURIComponent(text)}`}>
        <Circle icon="chat" tone="blue" /><span className="row-text"><strong>Message</strong><span>Open your messages app</span></span>
      </a>
      <a className="sheet-row" href={`mailto:?subject=${encodeURIComponent(note.title)}&body=${encodeURIComponent(text)}`}>
        <Circle icon="envelope" tone="purple" /><span className="row-text"><strong>Email</strong><span>Open your email app</span></span>
      </a>
      {projects.length > 0 && <SheetRow icon="folder" tone="orange" title="A project" text="Add it to a project’s files" onClick={() => setChoosing(true)} />}
      {message && <p className="alert info" role="status">{message}</p>}
    </Sheet>
  )
}

interface NoteDraft {
  title: string
  body: string
  checklist: CheckItem[]
  tags: string[]
  pictures: Picture[]
}

/** Writes a new note, or changes one when the route has an id. */
export function NoteForm() {
  const nav = useNav()
  const s = useStore()
  const note = s.notes.find((n) => n.id === nav.route.id)
  const key = noteKey(nav.route.id)
  const [d, set] = useDraft<NoteDraft>(key, () => note
    ? { title: note.title, body: note.body, checklist: note.checklist, tags: note.tags, pictures: note.pictures }
    : { title: nav.route.view ?? '', body: '', checklist: [], tags: [], pictures: [] })
  const [sheet, setSheet] = useState<'tags' | 'picture' | null>(null)
  const [error, setError] = useState('')
  const [listOpen, setListOpen] = useState(d.checklist.length > 0)
  if (nav.route.id && !note) return <Missing />

  const save = () => {
    if (!d.title.trim()) return setError('Give the note a title.')
    const clean = { ...d, title: d.title.trim(), body: d.body.trim() }
    const id = note?.id ?? uid()
    update((x) => {
      if (note) Object.assign(x.notes.find((n) => n.id === id)!, clean)
      else {
        const made: Note = { id, ...clean, createdAt: Date.now(), remind: false, onCalendar: false, ...iconFor(clean.title, 'journal', 'orange') }
        // A note with a day in it reminds the evening before, unless that has passed.
        const day = factsOf(made).date
        made.remind = !!day && day > today()
        x.notes.push(made)
      }
    })
    clearDraft(key)
    if (note) nav.back()
    else nav.replace({ name: 'note-saved', id }, 'push')
  }
  const tools: { label: string; icon: string; tone: Tone; onClick: () => void }[] = [
    { label: 'Tags', icon: 'tag', tone: 'blue', onClick: () => setSheet('tags') },
    { label: 'Checklist', icon: 'list-check', tone: 'green', onClick: () => setListOpen(true) },
    { label: 'Draw', icon: 'pencil', tone: 'purple', onClick: () => nav.push({ name: 'draw', id: nav.route.id }) },
    { label: 'Picture', icon: 'camera', tone: 'orange', onClick: () => setSheet('picture') },
  ]
  return (
    <Screen
      title={note ? 'Edit note' : 'Add note'} onBack={note ? () => { clearDraft(key); nav.back() } : undefined}
      footer={<Button onClick={save}>{note ? 'Save changes' : 'Save note'}</Button>}
    >
      <Card className="form">
        <p className="soft">{dayDate(note ? new Date(note.createdAt) : new Date())}, {clockOf(note?.createdAt ?? Date.now())}</p>
        <Field label="Title" value={d.title} onChange={(title) => { set({ title }); setError('') }} placeholder="What is it about?" maxLength={80} error={error} />
        <Field label="Note" rows={7} value={d.body} onChange={(body) => set({ body })} placeholder="Write it down. Try “Dentist on Friday at 3 PM”." />
        <TagRow tags={d.tags} />
      </Card>
      {listOpen && (
        <Card className="stack">
          <h2 className="h-small">Checklist</h2>
          {d.checklist.map((c) => (
            <div className="between item" key={c.id}>
              <span>{c.text}</span>
              <button type="button" className="icon-btn" aria-label={`Remove ${c.text}`} onClick={() => set({ checklist: d.checklist.filter((x) => x.id !== c.id) })}><Icon name="x" size={14} /></button>
            </div>
          ))}
          <AddLine label="Add an item" placeholder="What is next?" onAdd={(text) => set({ checklist: [...d.checklist, { id: uid(), text, done: false }] })} />
        </Card>
      )}
      {d.pictures.length > 0 && (
        <div className="pictures">
          {d.pictures.map((p) => (
            <figure key={p.id} className="card">
              <img src={p.src} alt={p.alt} />
              <button type="button" className="icon-btn" aria-label={`Remove ${p.alt}`} onClick={() => set({ pictures: d.pictures.filter((x) => x.id !== p.id) })}><Icon name="x" size={14} /></button>
            </figure>
          ))}
        </div>
      )}
      <div className="tools">
        {tools.map((t) => (
          <button key={t.label} type="button" className="card" onClick={t.onClick}><Circle icon={t.icon} tone={t.tone} /><strong>{t.label}</strong></button>
        ))}
      </div>
      {sheet === 'tags' && <TagSheet value={d.tags} onSave={(tags) => set({ tags })} onClose={() => setSheet(null)} />}
      {sheet === 'picture' && <PictureSheet onAdd={(p) => set({ pictures: [...d.pictures, p] })} onClose={() => setSheet(null)} />}
    </Screen>
  )
}

const noteKey = (id?: string) => `note-${id ?? 'new'}`

function TagSheet({ value, onSave, onClose }: { value: string[]; onSave: (t: string[]) => void; onClose: () => void }) {
  const s = useStore()
  const [picked, setPicked] = useState(value)
  const [text, setText] = useState('')
  const all = [...new Set([...TAGS, ...s.tags, ...value])]
  return (
    <Sheet title="Add tags" onClose={onClose}>
      {(close) => (
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault()
            const own = text.trim()
            const next = own && !picked.includes(own) ? [...picked, own] : picked
            if (own && !all.includes(own)) update((x) => { x.tags.push(own) })
            onSave(next)
            close()
          }}
        >
          <div className="tag-grid" role="group" aria-label="Tags">
            {all.map((t) => (
              <button key={t} type="button" className={cx(picked.includes(t) && 'on')} aria-pressed={picked.includes(t)} onClick={() => setPicked(picked.includes(t) ? picked.filter((x) => x !== t) : [...picked, t])}>{t}</button>
            ))}
          </div>
          <Field label="New tag" icon="tag" value={text} onChange={setText} placeholder="Tag name" maxLength={20} />
          <Button type="submit">Add tags</Button>
        </form>
      )}
    </Sheet>
  )
}

export function PictureSheet({ onAdd, onClose }: { onAdd: (p: Picture) => void; onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const pick = (camera: boolean) => {
    if (camera) input.current!.setAttribute('capture', 'environment')
    else input.current!.removeAttribute('capture')
    input.current!.click()
  }
  return (
    <Sheet title="Add a picture" onClose={onClose}>
      {(close) => (
        <>
          <SheetRow icon="camera" tone="blue" title="Take a photo" text="Use your camera" onClick={() => pick(true)} />
          <SheetRow icon="images" tone="purple" title="Choose a photo" text="From your library" onClick={() => pick(false)} />
          <input
            ref={input} type="file" accept="image/*" hidden
            onChange={async (e) => {
              const f = e.target.files?.[0]
              if (!f) return
              try {
                onAdd({ id: uid(), src: await shrinkPhoto(f), alt: `Picture: ${f.name}` })
                close()
              } catch {
                setError('This picture could not be opened. Try a JPG or PNG.')
              }
            }}
          />
          {error && <p className="error" role="alert">{error}</p>}
        </>
      )}
    </Sheet>
  )
}

export function Draw() {
  const nav = useNav()
  const key = noteKey(nav.route.id)
  const [d, set] = useDraft<NoteDraft>(key, () => ({ title: '', body: '', checklist: [], tags: [], pictures: [] }))
  const canvas = useRef<HTMLCanvasElement>(null)
  const last = useRef<{ x: number; y: number } | null>(null)
  const [tool, setTool] = useState<'pen' | 'brush'>('pen')
  const [used, setUsed] = useState(false)

  const point = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * 740, y: ((e.clientY - r.top) / r.height) * 840 }
  }
  const line = (e: React.PointerEvent) => {
    if (!last.current) return
    const to = point(e)
    const c = canvas.current!.getContext('2d')!
    c.lineCap = c.lineJoin = 'round'
    c.lineWidth = tool === 'pen' ? 5 : 20
    c.strokeStyle = tool === 'pen' ? '#141414' : '#0e5f5f'
    c.beginPath()
    c.moveTo(last.current.x, last.current.y)
    c.lineTo(to.x, to.y)
    c.stroke()
    last.current = to
  }
  const clear = () => {
    canvas.current!.getContext('2d')!.clearRect(0, 0, 740, 840)
    setUsed(false)
  }
  const save = () => {
    const out = document.createElement('canvas')
    out.width = 740
    out.height = 840
    const c = out.getContext('2d')!
    c.fillStyle = '#fff'
    c.fillRect(0, 0, 740, 840)
    c.drawImage(canvas.current!, 0, 0)
    set({ pictures: [...d.pictures, { id: uid(), src: out.toDataURL('image/png'), alt: 'Drawing' }] })
    nav.back()
  }
  return (
    <Screen title="Draw" footer={<Button disabled={!used} onClick={save}>Save drawing</Button>}>
      <div className="card draw">
        {!used && <span>Draw here</span>}
        <canvas
          ref={canvas} width={740} height={840} role="img" aria-label="Drawing area"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); last.current = point(e); setUsed(true); line(e) }}
          onPointerMove={line} onPointerUp={() => { last.current = null }} onPointerCancel={() => { last.current = null }}
        />
      </div>
      <div className="tools three">
        <button className="card" aria-pressed={tool === 'pen'} onClick={() => setTool('pen')}><Circle icon="pencil" tone="blue" /><strong>Pen</strong></button>
        <button className="card" aria-pressed={tool === 'brush'} onClick={() => setTool('brush')}><Circle icon="brush" tone="purple" /><strong>Brush</strong></button>
        <button className="card" onClick={clear}><Circle icon="eraser" tone="red" /><strong>Clear</strong></button>
      </div>
    </Screen>
  )
}

export function NoteSaved() {
  const nav = useNav()
  const n = useStore().notes.find((x) => x.id === nav.route.id)
  if (!n) return <Missing />
  const at = new Date(n.createdAt)
  return (
    <Success
      bar="Saved" title="Note saved" text="You have successfully saved your note"
      footer={
        <>
          <Button onClick={() => nav.replace({ name: 'note', id: n.id }, 'push')}>View note</Button>
          <Button kind="plain" onClick={() => nav.replace({ name: 'new-note' }, 'push')}>Add another note</Button>
        </>
      }
    >
      <Card className="stack">
        <h2 className="h-mid">{n.title}</h2>
        {n.body && <p className="soft clamp">{n.body}</p>}
        <div className="facts">
          <div><span>Created</span><strong>{longDate(at)}</strong></div>
          <div><span>Time</span><strong>{clockOf(at)}</strong></div>
        </div>
        <TagRow tags={n.tags} />
      </Card>
    </Success>
  )
}

export function NoteScreen() {
  const nav = useNav()
  const n = useStore().notes.find((x) => x.id === nav.route.id)
  const [asking, setAsking] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [calling, setCalling] = useState(false)
  if (!n) return <Missing />
  const f = factsOf(n)
  const change = (fn: (x: Note) => void) => update((s) => fn(s.notes.find((x) => x.id === n.id)!))
  const when = f.date && `${dayDate(f.date)}${f.time ? `, ${clock(f.time)}` : ''}`
  const remindAt = f.date && noteReminderAt(f.date)
  const [street, ...town] = (f.place ?? '').split(',')
  return (
    <Screen
      title="Note details"
      footer={
        <div className="pair">
          <Button kind="plain" onClick={() => setAsking(true)}>Delete</Button>
          <Button onClick={() => nav.push({ name: 'edit-note', id: n.id })}>Edit note</Button>
        </div>
      }
    >
      <Card className="stack">
        <h2>{n.title}</h2>
        <p className="soft">{longDate(new Date(n.createdAt))}, {clockOf(n.createdAt)}</p>
        <TagRow tags={n.tags} />
        {n.body && <p className="note-body">{n.body}</p>}
      </Card>
      {n.checklist.length > 0 && (
        <Card>
          {n.checklist.map((c) => <CheckRow key={c.id} on={c.done} onChange={(v) => change((x) => { x.checklist.find((y) => y.id === c.id)!.done = v })}>{c.text}</CheckRow>)}
        </Card>
      )}
      {n.pictures.map((p) => <img key={p.id} className="card wide-pic" src={p.src} alt={p.alt} />)}
      {(f.date || f.place || f.phone) && (
        <Card className="rows">
          <h2 className="h-small">From this note</h2>
          {when && (
            <Row icon="calendar3" tone="blue" title={when} end={n.onCalendar
              ? <button className="link" onClick={() => nav.push({ name: 'calendar', view: f.date! })}>Added, view</button>
              : <button className="link" onClick={() => change((x) => { x.onCalendar = true })}>Add to calendar</button>} />
          )}
          {f.place && <Row icon="geo" tone="orange" title={street} text={town.join(',').trim()} end={<button className="link" onClick={() => nav.push({ name: 'map', id: n.id })}>Map</button>} />}
          {f.phone && <Row icon="phone" tone="green" title={f.phone} end={<button className="link" onClick={() => setCalling(true)}>Call</button>} />}
        </Card>
      )}
      {remindAt && f.date! > today() && (
        <Card className="rows">
          <Row icon="bell-fill" tone="purple" title="Remind me" text={`${dayDate(remindAt.date).split(',')[0]}, ${clock(remindAt.time)}`} end={<Toggle label="Remind me" on={n.remind} onChange={(v) => change((x) => { x.remind = v })} />} />
        </Card>
      )}
      <RowCard icon="send" tone="green" title="Share this note" text="Send it to someone" onClick={() => setSharing(true)} />
      {asking && <DeleteNote note={n} onClose={() => setAsking(false)} onDone={() => nav.reset({ name: 'journal' })} />}
      {sharing && <ShareSheet note={n} onClose={() => setSharing(false)} />}
      {calling && (
        <Sheet title={`Call ${f.phone}?`} look="dialog" hideClose onClose={() => setCalling(false)}>
          {(close) => (
            <>
              <span className="dialog-icon"><Circle icon="phone" tone="green" size={26} /></span>
              <p>This is the number from your note “{n.title}”.</p>
              <a className="btn primary" href={`tel:${f.phone!.replace(/[^\d+]/g, '')}`} onClick={() => close()}>Call now</a>
              <Button kind="plain" onClick={() => close()}>Cancel</Button>
            </>
          )}
        </Sheet>
      )}
    </Screen>
  )
}

export function MapScreen() {
  const nav = useNav()
  const n = useStore().notes.find((x) => x.id === nav.route.id)
  const place = n && factsOf(n).place
  if (!n || !place) return <Missing />
  const [street, ...town] = place.split(',')
  return (
    <Screen
      title="Map"
      footer={<a className="btn primary" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`}>Open in Google Maps</a>}
    >
      <div className="map" role="img" aria-label="Illustration of a map with a pin">
        <svg viewBox="0 0 402 460" preserveAspectRatio="xMidYMid slice">
          <rect width="402" height="460" fill="#e6f0e9" />
          {[20, 160, 280].map((x) => [20, 140, 240].map((y) => <rect key={`${x}${y}`} x={x} y={y} width={x === 160 ? 92 : 112} height={y === 20 ? 90 : 68} rx="6" fill="#d9e2dc" />))}
          <path d="M0 125H402M0 224H402M142 0V330M264 0V330" stroke="#fff" strokeWidth="18" />
          <rect y="330" width="402" height="130" fill="#cfe2f3" />
        </svg>
        <span className="pin"><Icon name="geo-fill" size={26} /></span>
      </div>
      <Card className="stack"><h2 className="h-small">{street}</h2><p className="soft">{town.join(',').trim() || 'From your note'}. This map is a drawing, not the real streets.</p></Card>
    </Screen>
  )
}

/* ---------- Diary ---------- */

function Diary() {
  const { diary } = useStore()
  const nav = useNav()
  const [d, set] = useDraft<{ mood: DiaryEntry['mood'] | null; text: string }>('diary', () => ({ mood: null, text: '' }))
  const [saved, setSaved] = useState(false)
  const entries = [...diary].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
  const save = () => {
    const [first, ...rest] = d.text.trim().split(/(?<=[.!?])\s+|\n+/)
    update((s) => {
      s.diary.push({ id: uid(), date: today(), mood: d.mood ?? 'okay', title: (first || `${d.mood === 'good' ? 'A good' : d.mood === 'hard' ? 'A hard' : 'An okay'} day`).replace(/\.$/, ''), body: rest.length ? d.text.trim() : '' })
    })
    set({ mood: null, text: '' })
    clearDraft('diary')
    setSaved(true)
  }
  return (
    <>
      <Card className="form">
        <h2 className="h-small">How was your day?</h2>
        <Options label="Mood" hideLabel value={d.mood} onChange={(mood) => { set({ mood }); setSaved(false) }} options={MOODS.map(({ id, label }) => ({ id, label }))} />
        <Field label="Today" rows={2} value={d.text} onChange={(text) => { set({ text }); setSaved(false) }} placeholder="Write a few words" />
        {(d.mood || d.text.trim()) && <Button onClick={save}>Save entry</Button>}
        {saved && <p className="alert info" role="status">Saved in your diary.</p>}
      </Card>
      <Section title="Entries">
        {entries.map((e) => (
          <RowCard key={e.id} icon={e.mood} tone={moodTone(e.mood)} title={dayDate(e.date)} text={e.title} onClick={() => nav.push({ name: 'diary-entry', id: e.id })} />
        ))}
        {!entries.length && <Empty title="Your diary is empty" text="One line a day is enough to start." />}
      </Section>
    </>
  )
}

export function DiaryEntryScreen() {
  const nav = useNav()
  const e = useStore().diary.find((x) => x.id === nav.route.id)
  const [asking, setAsking] = useState(false)
  if (!e) return <Missing />
  return (
    <Screen title="Diary" tab="journal">
      <Card className="stack">
        <Circle icon={e.mood} tone={moodTone(e.mood)} />
        <h2>{e.title}</h2>
        <p className="soft">{dayDate(e.date)}</p>
        {e.body && <p className="note-body">{e.body}</p>}
      </Card>
      <RowCard icon="trash" tone="red" title="Delete entry" text="Remove it from your diary" onClick={() => setAsking(true)} />
      {asking && (
        <Confirm title="Delete this entry?" text={`Your entry from ${dayDate(e.date)} will be removed. You can’t undo this.`} yes="Delete entry" no="Keep entry" onClose={() => setAsking(false)}
          onYes={() => { nav.back(); update((s) => { s.diary = s.diary.filter((x) => x.id !== e.id) }) }} />
      )}
    </Screen>
  )
}

/* ---------- Lists ---------- */

function Lists() {
  const { lists } = useStore()
  const nav = useNav()
  return (
    <div className="gap">
      {lists.map((l) => (
        <RowCard key={l.id} icon={l.icon} tone={l.tone} title={l.name} text={`${plural(l.items.length, 'item')}, ${l.items.filter((i) => i.done).length} done`} onClick={() => nav.push({ name: 'list', id: l.id })} />
      ))}
      {!lists.length && <Empty title="No lists yet" text="Tap Add list for groceries, packing or errands." />}
    </div>
  )
}

function NewList({ onClose }: { onClose: () => void }) {
  const nav = useNav()
  const [name, setName] = useState('')
  return (
    <Sheet title="New list" onClose={onClose}>
      {(close) => (
        <form className="form" onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          const id = uid()
          update((s) => { s.lists.push({ id, name: name.trim(), items: [], ...iconFor(name, 'list-check', 'purple') }) })
          close(() => nav.push({ name: 'list', id }))
        }}>
          <Field label="List name" value={name} onChange={setName} placeholder="What is it for?" maxLength={40} />
          <Button type="submit" disabled={!name.trim()}>Create list</Button>
        </form>
      )}
    </Sheet>
  )
}

export function ListScreen() {
  const nav = useNav()
  const l = useStore().lists.find((x) => x.id === nav.route.id)
  const [asking, setAsking] = useState(false)
  if (!l) return <Missing />
  const change = (fn: (x: List) => void) => update((s) => fn(s.lists.find((x) => x.id === l.id)!))
  return (
    <Screen title={l.name} tab="journal">
      <Card className="stack">
        <div>
          {l.items.map((i) => (
            <div className="between list-item" key={i.id}>
              <CheckRow on={i.done} onChange={(v) => change((x) => { x.items.find((y) => y.id === i.id)!.done = v })}>{i.text}</CheckRow>
              <button className="icon-btn" aria-label={`Remove ${i.text}`} onClick={() => change((x) => { x.items = x.items.filter((y) => y.id !== i.id) })}><Icon name="x" size={14} /></button>
            </div>
          ))}
        </div>
        <AddLine label="Add an item" placeholder="What is missing?" onAdd={(text) => change((x) => { x.items.push({ id: uid(), text, done: false }) })} />
      </Card>
      <RowCard icon="trash" tone="red" title="Delete list" text="Remove the list and its items" onClick={() => setAsking(true)} />
      {asking && (
        <Confirm title="Delete this list?" text={`“${l.name}” will be removed. You can’t undo this.`} yes="Delete list" no="Keep list" onClose={() => setAsking(false)}
          onYes={() => { nav.back(); update((s) => { s.lists = s.lists.filter((x) => x.id !== l.id) }) }} />
      )}
    </Screen>
  )
}
