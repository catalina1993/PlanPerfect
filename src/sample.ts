/**
 * Fictional sample content. Every date is relative to today, so the app always
 * opens on a believable day.
 */
import { addDays, atTime, toDateStr, today, weekday, weekStart } from './dates'
import { occursOn, uid } from './logic'
import type { Priority, Project, ProjectSettings, Routine, State, Task, Tone } from './types'

export const defaultProjectSettings: ProjectSettings = {
  taskReminders: true, deadlineAlerts: true, remindBefore: 15, repeatEvery: 5,
  private: true, autoSchedule: true, smartProgress: true,
}

export function emptyState(): State {
  return {
    version: 1, signedIn: false, hasAccount: false,
    user: { name: '', email: '', sample: false },
    settings: { reminders: true, dueDates: true, quietHours: false, privateProjects: true },
    projects: [], tasks: [], notes: [], diary: [], lists: [], routines: [], reminders: [],
    meetings: [], focus: [], timer: null, customMinutes: 45, tags: [], alerted: [],
  }
}

export function sampleState(): State {
  const now = today()
  const at = (offset: number, time: string) => +atTime(addDays(now, offset), time)
  /** A moment earlier today, never before midnight. */
  const minutesAgo = (m: number) => Math.max(+atTime(now, '00:00'), Date.now() - m * 60_000)
  const checks = (items: string[], done = 0) =>
    items.map((text, i) => ({ id: uid(), text, done: i < done }))

  const project = (
    id: string, name: string, description: string, priority: Priority, start: number, end: number,
    color: string, more: Partial<Project> = {},
  ): Project => ({
    id, name, description, goals: '', type: 'work', priority, color,
    start: addDays(now, start), end: addDays(now, end),
    settings: { ...defaultProjectSettings }, completedAt: null, createdAt: at(start, '09:00'),
    files: [], activity: [], ...more,
  })
  const task = (
    projectId: string | null, title: string, description: string, priority: Priority,
    due: number, more: Partial<Task> = {},
  ): Task => ({
    id: uid(), projectId, title, description, priority, due: addDays(now, due),
    doneAt: null, subtasks: [], remind: true, tracked: 0, ...more,
  })

  const projects: Project[] = [
    project('mobile', 'Mobile App Redesign', 'Improve user experience and daily planning features', 'medium', -20, 32, '#3d61c7', {
      goals: 'Make planning a day take under a minute',
      files: [
        { id: uid(), name: 'Home wireframes.txt', size: 412, mime: 'text/plain', addedAt: minutesAgo(130), text: 'Home wireframes\n\n1. Greeting and today’s date\n2. Three numbers: projects, reminders, completed\n3. Today’s progress\n4. Quick actions\n5. Next up' },
        { id: uid(), name: 'Client specifications.txt', size: 860, mime: 'text/plain', addedAt: at(-3, '10:15'), text: 'Client specifications\n\nThe app must work with one hand.\nEvery screen needs a clear next step.\nText must be easy to read outdoors.' },
        { id: uid(), name: 'Survey questions.txt', size: 320, mime: 'text/plain', addedAt: at(-5, '16:40'), text: 'Survey questions\n\n1. How do you plan your day now?\n2. What do you forget most often?\n3. When do you look at your plan?' },
      ],
      activity: [
        { id: uid(), kind: 'done', text: 'Review project requirements completed', at: minutesAgo(40) },
        { id: uid(), kind: 'upload', text: 'Home wireframes added', at: minutesAgo(130) },
        { id: uid(), kind: 'comment', text: 'New comment on the wireframes', at: at(-1, '16:15') },
      ],
    }),
    project('budget', 'Budget Assessment', 'Needs approval from all stakeholders', 'high', -9, 8, '#ef4444', {
      settings: { ...defaultProjectSettings, private: false, smartProgress: false },
      files: [{ id: uid(), name: 'Budget draft.txt', size: 240, mime: 'text/plain', addedAt: at(-2, '15:20'), text: 'Budget draft\n\nDesign: 12,000\nEngineering: 30,000\nMarketing: 8,000' }],
      activity: [{ id: uid(), kind: 'upload', text: 'Budget draft added', at: at(-2, '15:20') }],
    }),
    project('resource', 'Resource Allocation', 'Assign the best available resources to tasks', 'medium', -7, 13, '#a855f7', {
      settings: { ...defaultProjectSettings, smartProgress: false },
      files: [{ id: uid(), name: 'Team overview.txt', size: 180, mime: 'text/plain', addedAt: at(-7, '09:30'), text: 'Team overview\n\nDesign: 3 people\nEngineering: 5 people\nMarketing: 2 people' }],
      activity: [{ id: uid(), kind: 'people', text: 'Two people joined the project', at: at(-7, '09:05') }],
    }),
    project('q3', 'Next Quarter Plan', 'Goals for the next quarter', 'medium', -30, -6, '#22c55e', {
      completedAt: at(-6, '17:00'),
      files: [{ id: uid(), name: 'Quarter plan.txt', size: 210, mime: 'text/plain', addedAt: at(-6, '16:00'), text: 'Next quarter\n\n1. Launch the new home screen\n2. Answer support messages within a day\n3. Run one user test each month' }],
      activity: [{ id: uid(), kind: 'done', text: 'Project completed', at: at(-6, '17:00') }],
    }),
    project('q2', 'Last Quarter Review', 'What went well and what did not', 'low', -40, -14, '#eab308', {
      completedAt: at(-14, '16:30'),
      activity: [{ id: uid(), kind: 'done', text: 'Project completed', at: at(-14, '16:30') }],
    }),
  ]

  const earlier = [
    'Interview five users', 'Collect screenshots of the old app', 'List every screen', 'Sort the feedback',
    'Agree on the goals', 'Choose the fonts', 'Pick the color palette', 'Check color contrast',
    'Draw the first sketches', 'Name the menu items', 'Write the button labels', 'Plan the user test',
    'Set up the design file', 'Share the project plan',
  ]
  const tasks: Task[] = [
    task('mobile', 'Design user interface mockups', 'Create wireframes for main screens', 'high', 0, {
      subtasks: checks(['Sketch the home screen', 'Design the project screens', 'Share for feedback'], 1), tracked: 6300,
    }),
    task('mobile', 'Review project requirements', 'Go through client specifications', 'medium', 0, { doneAt: minutesAgo(40) }),
    task('mobile', 'Develop authentication system', 'Implement login and registration', 'medium', 1, {
      subtasks: checks(['Choose a login service', 'Build the login screen', 'Test password reset'], 1),
    }),
    task('mobile', 'Test user flows', 'Validate navigation and interactions', 'low', 1, {
      subtasks: checks(['Invite five people', 'Prepare the questions', 'Write down what you learn']),
    }),
    task('mobile', 'Create project documentation', 'Technical specs and user guide', 'low', 5, {
      subtasks: checks(['Outline the guide', 'Add screenshots', 'Ask for a review']),
    }),
    task('mobile', 'Prepare the launch checklist', 'Everything to check before release', 'medium', 16),
    task('mobile', 'Plan the first update', 'Collect ideas after launch', 'low', 30),
    task('mobile', 'Update the icon set', 'Replace the old icons', 'low', -2),
    ...earlier.map((t, i) =>
      task('mobile', t, 'Part of the first phase', 'medium', -4 - i, { doneAt: at(-4 - i, '15:00') }),
    ),
    task('budget', 'Collect team costs', 'Ask each team for their numbers', 'high', 4, { subtasks: checks(['Design team', 'Engineering team', 'Marketing team'], 1) }),
    task('budget', 'Get stakeholder approval', 'Share the draft and note changes', 'medium', 8, { subtasks: checks(['Send the draft', 'Collect comments', 'Confirm the final version']) }),
    task('budget', 'Compare with last year', 'Note the biggest changes', 'low', 6),
    task('budget', 'Set up the spreadsheet', 'One sheet for each team', 'medium', -1, { doneAt: at(-1, '11:00') }),
    task('budget', 'Write the first draft', 'Round numbers are fine', 'high', -2, { doneAt: at(-2, '15:00') }),
    task('resource', 'List skills in the team', 'Note who can help with what', 'medium', 7, { subtasks: checks(['Ask each person', 'Make one shared list', 'Check for gaps']) }),
    task('resource', 'Match people to tasks', 'Start with the high priority work', 'low', 13, { subtasks: checks(['Sort tasks by priority', 'Suggest matches', 'Agree with the team']) }),
    task('resource', 'Ask about days off', 'For the next two months', 'low', 9),
    task('resource', 'Find a backup for each role', 'In case someone is away', 'medium', 11),
    task('resource', 'Share the plan with the team', 'Leave time for questions', 'low', 13),
    task('resource', 'Invite the team', 'Give everyone access', 'medium', -6, { doneAt: at(-6, '10:00') }),
    task('q3', 'Set the quarter goals', 'Three goals for the quarter', 'high', -8, { doneAt: at(-8, '14:00') }),
    task('q3', 'Share the plan', 'Send it to the whole team', 'medium', -6, { doneAt: at(-6, '16:00') }),
    task('q2', 'Collect the results', 'Numbers from every team', 'medium', -16, { doneAt: at(-16, '14:00') }),
    task('q2', 'Write the summary', 'One page with the highlights', 'medium', -14, { doneAt: at(-14, '15:00') }),
    task(null, 'Pay the electricity bill', '', 'high', 0),
    task(null, 'Reply to the school email', '', 'medium', 0, { doneAt: minutesAgo(90) }),
  ]

  const routine = (
    id: string, name: string, part: Routine['part'], time: string, icon: string, tone: Tone,
    steps: [string, number][], missed: number[], doneToday: boolean, more: Partial<Routine> = {},
  ): Routine => {
    const r: Routine = {
      id, name, description: '', part, repeat: 'daily', days: [0, 1, 2, 3, 4, 5, 6],
      start: addDays(now, -45), time, duration: Math.max(5, steps.reduce((s, x) => s + x[1], 0)),
      steps: steps.map(([text, minutes]) => ({ id: uid(), text, minutes })),
      remind: false, repeatUntilDone: false, note: '', picture: null, color: '#0e5f5f',
      icon, tone, doneDates: [], ...more,
    }
    for (let i = doneToday ? 0 : 1; i <= 45; i++) {
      const d = addDays(now, -i)
      if (occursOn(r, d) && !missed.includes(i)) r.doneDates.push(d)
    }
    return r
  }
  // The workout repeats on today's weekday and three days earlier, so today is always a workout day.
  const workoutDays = [weekday(now), (weekday(now) + 4) % 7]

  return {
    ...emptyState(),
    user: { name: 'Steven Williams', email: 'steven@example.com', sample: true },
    projects,
    tasks,
    notes: [
      {
        id: 'doctor', title: 'Doctor appointment',
        body: `Add doctor appointment to calendar ${new Date(+atTime(addDays(now, 6), '12:00')).toLocaleDateString('en-US', { weekday: 'long' })} at 1:00 PM.\n\nLocation: 12 Sample Street, Virginia Beach\n\nPhone: 757-555-0136`,
        checklist: [], createdAt: minutesAgo(15), tags: ['Health', 'Home'], pictures: [], remind: true, onCalendar: false, icon: 'journal', tone: 'orange',
      },
      { id: 'books', title: 'Books to Read', body: '', checklist: checks(['Atomic Habits', 'The Midnight Library', 'Deep Work'], 1), createdAt: at(-2, '20:10'), tags: ['Ideas', 'Home'], pictures: [], remind: false, onCalendar: false, icon: 'book', tone: 'blue' },
      { id: 'workoutplan', title: 'Workout Plan', body: 'Two upper body sessions a week, 2 hours each.\nA long walk at the weekend.', checklist: [], createdAt: at(-6, '18:30'), tags: ['Health'], pictures: [], remind: false, onCalendar: false, icon: 'bike', tone: 'green' },
      { id: 'travel', title: 'Travel Plan', body: 'Book the train early.\nAsk Sam about the apartment.\nPack light, one bag only.', checklist: [], createdAt: at(-13, '12:05'), tags: ['Travel'], pictures: [], remind: false, onCalendar: false, icon: 'geo', tone: 'orange' },
      { id: 'vacation', title: 'Vacation Checklist', body: '', checklist: checks(['Passport and tickets', 'Chargers and headphones', 'Water the plants']), createdAt: at(-17, '09:20'), tags: ['Travel', 'Home'], pictures: [], remind: false, onCalendar: false, icon: 'list-check', tone: 'purple' },
      { id: 'meal', title: 'Week Meal Prep Recipe', body: '', checklist: checks(['Rice, beans and roasted vegetables', 'Cook on Sunday, five portions', 'Freeze two of them']), createdAt: at(-22, '17:45'), tags: ['Health', 'Home'], pictures: [], remind: false, onCalendar: false, icon: 'cart', tone: 'red' },
    ],
    diary: [
      { id: uid(), date: addDays(now, -1), mood: 'good', title: 'A good walk after lunch', body: 'The sun came out at noon, so I went around the lake. Came back with a clear head and finished two tasks.' },
      { id: uid(), date: addDays(now, -2), mood: 'okay', title: 'Many meetings, little focus', body: 'Five meetings in one day is too many. Tomorrow I will block the morning.' },
      { id: uid(), date: addDays(now, -4), mood: 'good', title: 'Dinner with friends', body: 'We cooked together and stayed up late. I want to do this once a month.' },
    ],
    lists: [
      { id: 'groceries', name: 'Groceries', icon: 'cart', tone: 'red', items: checks(['Oats', 'Bananas', 'Coffee', 'Olive oil', 'Rice'], 1) },
      { id: 'packing', name: 'Packing', icon: 'list-check', tone: 'purple', items: checks(['Passport', 'Chargers', 'Rain jacket', 'Sunglasses'], 1) },
      { id: 'errands', name: 'Errands', icon: 'geo', tone: 'orange', items: checks(['Pick up the parcel', 'Return library books', 'Buy a birthday card'], 1) },
    ],
    routines: [
      routine('wake', 'Wake up on time', 'morning', '06:30', 'sunrise', 'orange', [['Alarm at 6:30 AM', 1], ['Open the curtains', 1]], [13], true),
      routine('water1', 'Drink water', 'morning', '07:00', 'droplet', 'blue', [['One full glass', 2]], [10, 17], true),
      routine('walk', 'Walk the dog', 'morning', '07:15', 'geo', 'green', [['Put on the leash', 2], ['Around the park', 20]], [5, 12, 19], false),
      routine('meditate', 'Meditate', 'morning', '08:00', 'moon', 'purple', [['Find a quiet place', 1], ['Breathe', 5]], [4, 7, 9, 15, 20], false),
      routine('run', 'Run', 'morning', '08:15', 'bike', 'red', [['Warm up', 5], ['Easy pace', 20], ['Stretch', 5]], [3, 6, 8, 11, 14, 18, 24], false),
      routine('water2', 'Drink water', 'afternoon', '12:30', 'droplet', 'blue', [['One full glass', 2]], [8, 16], false),
      routine('workout', 'Workout', 'afternoon', '13:00', 'stopwatch', 'purple', [['Warm up', 10], ['Main set', 90], ['Cool down', 20]], [24], false, {
        description: 'Upper Body Workout', repeat: 'weekly', days: workoutDays, remind: true, note: 'Bring water and a towel', color: '#7e22ce',
      }),
      routine('water3', 'Drink water', 'evening', '18:30', 'droplet', 'blue', [['One full glass', 2]], [6, 13], false),
      routine('read', 'Read a book', 'evening', '21:00', 'book', 'orange', [['Ten pages', 20], ['Write down one idea', 5]], [8, 15, 21], false),
    ],
    reminders: [
      { id: 'r1', title: 'Take a stretch break', date: now, time: '15:30', repeat: 'daily', on: true, icon: 'bell', tone: 'purple' },
      { id: 'r2', title: 'Pay the electricity bill', date: now, time: '17:45', repeat: 'once', on: true, icon: 'clock', tone: 'red' },
      { id: 'r3', title: 'Water the plants', date: addDays(now, 2), time: '10:00', repeat: 'weekly', on: true, icon: 'droplet', tone: 'blue' },
      { id: 'r4', title: 'Budget Assessment due', date: addDays(now, 8), time: '09:00', repeat: 'once', on: false, icon: 'trophy', tone: 'orange' },
    ],
    meetings: [
      { id: 'm1', title: 'Design review', description: 'Agree on the design direction for the new home screen.', label: 'High', date: now, start: '09:00', end: '10:30', people: 'You and 4 others', remind: true },
      { id: 'm2', title: 'Budget questions', description: 'Go through the budget questions from finance.', label: 'Medium', date: now, start: '14:00', end: '14:45', people: 'You and 2 others', remind: true },
      { id: 'm3', title: 'Coffee with the team', description: 'Catch up on how everyone is doing.', label: 'Personal', date: addDays(now, 1), start: '09:00', end: '09:30', people: 'You and 5 others', remind: false },
    ],
    focus: focusSamples(now),
  }
}

/** Focus time for the days of this week that already passed, plus a little today. */
function focusSamples(now: string) {
  const minutes = [40, 90, 120, 60, 130, 45, 30]
  const start = weekStart(now)
  const out: State['focus'] = []
  for (let i = 0; i < 7; i++) {
    const day = addDays(start, i)
    if (day > now) break
    const at = Math.min(+atTime(day, '11:00'), Date.now())
    if (toDateStr(new Date(at)) !== day) continue
    out.push({ id: uid(), at, seconds: minutes[i] * 60, kind: 'focus' })
  }
  return out
}
