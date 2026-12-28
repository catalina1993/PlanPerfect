# PlanPerfect

A planner for projects, tasks, notes, routines and reminders. It runs in the browser, fills the screen on a phone, and appears inside a drawn phone on a computer.

The screens were designed in Figma first and then coded with Claude Code.

## What works

- **Projects:** a four-step setup, tasks with priorities and due dates, files, activity, and progress that updates as tasks are finished
- **Notes:** text, tags, checklists, drawings and pictures. PlanPerfect finds a day, a place or a phone number in the text and offers to add it to the calendar
- **Routines:** daily, weekly or one-time habits with sub-tasks, streaks and a step-by-step timer
- **Also:** diary, lists, calendar, reminders, focus timer with preset or custom lengths, time tracking, analytics, search, guides, profile and settings

## Good to know

- Everything is saved in the browser on the device. There is no server and no real account. Sign-in is a demo, and passwords are never sent or saved.
- Reminders appear while the app is open.
- All sample content is fictional. *Settings > Start empty* clears it.

## Accessibility

Every screen is checked with axe against WCAG 2.2 AA. The app has labels for screen readers, full keyboard use, visible focus, tap areas of 44 px for main controls, and it respects the reduced motion setting.

## Run it

```sh
npm install
npm run dev      # open the address it prints
npm test         # checks the date, note and routine rules
npm run e2e      # clicks through every flow in a browser
npm run build    # makes the finished app in dist/
```

## Where things are

| Path | What it holds |
| --- | --- |
| `src/screens/` | The screens, one file for each area of the app |
| `src/ui.tsx`, `src/pickers.tsx` | Shared parts: buttons, fields, sheets, calendar |
| `src/logic.ts`, `src/dates.ts` | Rules for progress, streaks, reminders and reading notes |
| `src/store.ts` | Saving on the device |
| `src/sample.ts` | The sample content |
| `src/styles.css` | Colors, type and spacing from the Figma design |
