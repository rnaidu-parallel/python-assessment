# Prompt: generate a reusable Modal component

> Single prompt to give Claude/Cursor. Tuned to this repo's stack (React 18+,
> TypeScript, TailwindCSS) so the output drops in without rework.

---

Build a reusable `Modal` component for a React 18 + TypeScript + TailwindCSS app.
Create it at `src/components/Modal.tsx` as the default export, with no new
dependencies (no Radix/Headless UI — implement the behavior yourself).

**Typed API.** Export a `ModalProps` interface:
- `isOpen: boolean` and `onClose: () => void` (controlled component).
- `title: string` (used as the accessible name) plus an optional
  `description?: string`.
- `children: React.ReactNode` for the body.
- `footer?: React.ReactNode` — a customizable footer slot for action buttons,
  right-aligned; render the footer container only when `footer` is provided.
- `size?: 'sm' | 'md' | 'lg'` (default `'md'`) controlling max width.
- `closeOnOverlayClick?: boolean` (default `true`) and
  `closeOnEsc?: boolean` (default `true`).
No `any` types; type the refs and the keydown handler precisely.

**Accessibility.**
- Root dialog has `role="dialog"`, `aria-modal="true"`, `aria-labelledby`
  pointing at the title, and `aria-describedby` at the description when present.
  Generate the ids with `useId`.
- Render into `document.body` via `createPortal`.
- A visible, `aria-label`led close (✕) button in the header.

**Focus management (keyboard trap).**
- On open, move focus to the first focusable element inside the modal (fall
  back to the dialog container).
- Trap Tab / Shift+Tab so focus cycles within the modal and never leaves it.
- On close, restore focus to the element that was focused before opening.
- `Escape` calls `onClose` when `closeOnEsc`.
- While open, set `aria-hidden`/`inert` semantics on the rest of the page and
  lock body scroll; restore both on close.

**Overlay + click-to-close.**
- A dimmed overlay behind the panel. Clicking the overlay calls `onClose` when
  `closeOnOverlayClick`; clicks inside the panel must not close it (don't rely
  on event bubbling alone — guard against mousedown-inside / mouseup-outside
  closing it).

**Open/close animation.**
- Fade the overlay and scale/translate the panel in on open and out on close.
- Keep the component mounted through the exit animation, then unmount (no
  abrupt disappearance). Tailwind transitions are fine; respect
  `prefers-reduced-motion` by skipping the motion.

**Quality.**
- Clean up every listener, timer, and body-style change in `useEffect`
  teardown. SSR-safe (guard `document`/`window`).
- Add a short JSDoc comment and a minimal usage example (open/close state +
  a footer with Cancel/Confirm buttons) at the bottom of the file in a comment.
- Match the existing code style: 2-space indent, named Tailwind utility
  classes, no inline styles except for animation where unavoidable.
