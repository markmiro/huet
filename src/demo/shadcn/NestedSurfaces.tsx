import * as React from "react"
import {
  BellIcon,
  BoxIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  CopyIcon,
  GitBranchIcon,
  HomeIcon,
  LayersIcon,
  LoaderCircleIcon,
  MoreHorizontalIcon,
  PaperclipIcon,
  RotateCcwIcon,
  SearchIcon,
  SettingsIcon,
  SparklesIcon,
  TerminalIcon,
  UsersIcon,
} from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar"
import { Badge } from "./ui/badge"
import { Button } from "./ui/button"
import { Switch } from "./ui/switch"
import { cn } from "./cn"
import { images } from "../recolor/data"

/*
  A deploy console up to eight surfaces deep: sidebar beside the page, cards on
  the page, panels in the cards, cards again inside those, then a build log,
  menus and chips on top.

  Each surface has two colorings, picked by the mode switch:
  - Huet classes: every surface is relative to its parent. `huet-bg-N` steps
    toward the end of the ramp its text reads better against; `huet-bg-lift-N`
    steps back the other way, like shadcn's white cards in gray panels (and
    its darker cards in lighter panels on dark pages). Lift keeps nesting
    from sinking toward mid-gray. `huet-bg-90` jumps to the far side, so
    everything inside the build log flips direction.
  - shadcn tokens: the flat role colors (card, muted, accent…), which repeat
    rather than step and can't flip.

  "Show layers" outlines each surface with its depth and class, and marks the
  ones that stepped against the page's direction.
*/

type Mode = "huet" | "shadcn"
const ModeContext = React.createContext<Mode>("huet")
const DepthContext = React.createContext(0)

const photo = (title: string) => images.find((image) => image.title === title)!.url

/**
 * A surface. `huet` is its Huet background class, `shadcn` its shadcn
 * background (and text) classes; `className` applies in both modes.
 */
function Layer({
  huet,
  shadcn,
  className,
  as: Tag = "div",
  layerRef,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  huet: string
  shadcn: string
  as?: React.ElementType
  layerRef?: React.Ref<HTMLDivElement>
}) {
  const mode = React.useContext(ModeContext)
  const depth = React.useContext(DepthContext) + 1
  const classes = mode === "huet" ? huet : shadcn
  const name = classes.match(/(?:^|\s)((?:huet-)?bg-\S+)/)?.[1] ?? classes
  return (
    <Tag ref={layerRef} data-layer={`${depth} · ${name}`} className={cn("relative", className, classes)} {...props}>
      <DepthContext.Provider value={depth}>{children}</DepthContext.Provider>
    </Tag>
  )
}

/** Lightness of a computed CSS color, from 0 to 1 (Rec. 709 weights on sRGB, enough to order two colors). */
const canvas = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d")
function lightnessOf(color: string) {
  canvas!.clearRect(0, 0, 1, 1)
  canvas!.fillStyle = color
  canvas!.fillRect(0, 0, 1, 1)
  const [r, g, b] = canvas!.getImageData(0, 0, 1, 1).data
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

/**
 * Marks each surface that stepped the opposite way from its class: a plain
 * step lighter than its parent on a light page (darker on a dark one), or a
 * lift the other way.
 */
function markFlips(root: HTMLElement) {
  const page = lightnessOf(getComputedStyle(root.parentElement!).color) < 0.5 ? -1 : 1
  for (const el of root.querySelectorAll<HTMLElement>("[data-layer]")) {
    // Lift steps away from the text on purpose
    const expected = /\bhuet-bg-lift-/.test(el.className) ? -page : page
    const parent = el.parentElement!.closest<HTMLElement>("[data-layer]")
    const delta = parent
      ? lightnessOf(getComputedStyle(el).backgroundColor) - lightnessOf(getComputedStyle(parent).backgroundColor)
      : 0
    el.toggleAttribute("data-flip", delta * expected < -0.004)
  }
}

const nav = [
  { icon: HomeIcon, label: "Overview" },
  { icon: BoxIcon, label: "Deployments", active: true, count: 3 },
  { icon: LayersIcon, label: "Environments" },
  { icon: UsersIcon, label: "Team" },
  { icon: SettingsIcon, label: "Settings" },
]

const steps: { name: string; time: string; state: "done" | "failed" | "waiting"; open?: boolean }[] = [
  { name: "Install", time: "14s", state: "done" },
  { name: "Typecheck", time: "22s", state: "done" },
  { name: "Build", time: "1m 08s", state: "failed", open: true },
  { name: "Deploy", time: "", state: "waiting" },
]

const log = [
  ["12:04:31", "vite v8.3.5 building for production…"],
  ["12:04:33", "✓ 412 modules transformed."],
  ["12:04:34", "src/theme/panel.tsx (6:18): \"themes\" is not exported", "error"],
  ["12:04:34", "  4 | import { themes } from \"huet\""],
  ["12:04:34", "error during build: exit code 1"],
] as const

const people = {
  theo: { name: "Theo Park", src: photo("Man, grey wall") },
  maya: { name: "Maya Chen", src: photo("Woman, white background") },
  iris: { name: "Iris Adler", src: photo("Woman, grey backdrop") },
}

// Each reply sits inside the one before it
const thread = [
  { who: people.theo, when: "6m", text: "Presets moved to huet/presets in 0.9." },
  { who: people.maya, when: "5m", text: "So the import on line 4 is stale?" },
  { who: people.theo, when: "5m", text: "Yes, and the lockfile pulled 0.9 last night." },
  { who: people.iris, when: "3m", text: "Pin it for now and redeploy before standup?" },
  { who: people.maya, when: "1m", text: "On it. Attaching the diff:", attachment: true },
]

function Reply({ index }: { index: number }) {
  const reply = thread[index]
  if (!reply) return null
  return (
    <Layer huet={index % 2 ? "huet-bg-lift-5" : "huet-bg-5"} shadcn="bg-muted" className="flex flex-col gap-1.5 rounded-xl p-2.5 pr-2">
      <div className="flex items-center gap-2 text-xs">
        <Avatar size="sm">
          <AvatarImage data-huet-recolor="" src={reply.who.src} alt="" className="object-cover object-top" />
          <AvatarFallback>{reply.who.name.slice(0, 2)}</AvatarFallback>
        </Avatar>
        <span className="font-medium">{reply.who.name}</span>
        <span className="text-muted-foreground">· {reply.when}</span>
      </div>
      <p className="pl-8">{reply.text}</p>
      {reply.attachment && (
        <Layer
          huet="huet-bg-lift-5"
          shadcn="bg-secondary text-secondary-foreground"
          className="ml-8 flex items-center gap-2 rounded-lg p-2"
        >
          <PaperclipIcon className="size-4 shrink-0" />
          <span className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="truncate text-xs font-medium">fix-presets.patch</span>
            <span className="text-xs text-muted-foreground">+2 −2 · 1 file</span>
          </span>
        </Layer>
      )}
      <div className="pl-3 empty:hidden">
        <Reply index={index + 1} />
      </div>
    </Layer>
  )
}

export function NestedSurfaces() {
  const [mode, setMode] = React.useState<Mode>("huet")
  const [showLayers, setShowLayers] = React.useState(false)
  const root = React.useRef<HTMLDivElement>(null)

  // Huet writes each surface's colors inline, so restyled surfaces mean a new theme or mode
  React.useEffect(() => {
    if (!showLayers || !root.current) return
    const el = root.current
    let frame = 0
    // shadcn's tokens are flat and some are translucent, so there's nothing to flip
    const mark = () => (mode === "huet" ? markFlips(el) : el.querySelectorAll("[data-flip]").forEach((flipped) => flipped.removeAttribute("data-flip")))
    const update = () => (frame ||= requestAnimationFrame(() => ((frame = 0), mark())))
    const observer = new MutationObserver(update)
    observer.observe(el, { subtree: true, attributes: true, attributeFilter: ["style", "class"] })
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["style", "class"] })
    update()
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [showLayers, mode])

  return (
    <ModeContext.Provider value={mode}>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
          <div role="radiogroup" aria-label="Surface colors" className="flex rounded-full border p-0.5">
            {(
              [
                ["huet", "Huet classes"],
                ["shadcn", "shadcn tokens"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={mode === value}
                onClick={() => setMode(value)}
                className="rounded-full px-3 py-1 aria-checked:bg-primary aria-checked:text-primary-foreground"
              >
                {label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2">
            <Switch checked={showLayers} onCheckedChange={setShowLayers} />
            Show layers
          </label>
          {showLayers && mode === "huet" && (
            <span className="flex items-center gap-1.5 text-xs">
              <span className="nested-surfaces-flip-key rounded px-1 font-mono text-[10px]">↕ flip</span>
              stepped the other way from its parent
            </span>
          )}
        </div>

        <Layer
          huet="huet-bg-0"
          shadcn="bg-background"
          layerRef={root}
          data-mode={mode}
          data-show-layers={showLayers || undefined}
          className="nested-surfaces flex min-h-[640px] overflow-hidden rounded-2xl border text-sm shadow-sm"
        >
          <Layer
            as="aside"
            huet="huet-bg-5"
            shadcn="bg-sidebar text-sidebar-foreground"
            className="hidden w-56 shrink-0 flex-col gap-4 border-r border-sidebar-border p-3 md:flex"
          >
            <Layer
              huet="huet-bg-5"
              shadcn="bg-sidebar-accent text-sidebar-accent-foreground"
              className="flex items-center gap-2 rounded-xl p-2"
            >
              <span className="grid size-7 place-items-center rounded-lg bg-primary text-xs font-semibold text-primary-foreground">
                N
              </span>
              <span className="flex min-w-0 flex-1 flex-col leading-tight">
                <span className="truncate font-medium">Northwind</span>
                <span className="truncate text-xs text-muted-foreground">Pro plan</span>
              </span>
              <ChevronDownIcon className="size-4 text-muted-foreground" />
            </Layer>

            <nav className="flex flex-col gap-0.5">
              {nav.map(({ icon: Icon, label, active, count }) =>
                active ? (
                  <Layer
                    key={label}
                    huet="huet-bg-5"
                    shadcn="bg-sidebar-accent text-sidebar-accent-foreground"
                    className="flex items-center gap-2 rounded-lg px-2 py-1.5 font-medium"
                  >
                    <Icon className="size-4" />
                    <span className="flex-1">{label}</span>
                    <Layer as="span" huet="huet-bg-lift-10" shadcn="bg-background" className="rounded-md px-1.5 text-xs tabular-nums">
                      {count}
                    </Layer>
                  </Layer>
                ) : (
                  <span key={label} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-muted-foreground">
                    <Icon className="size-4" />
                    {label}
                  </span>
                )
              )}
            </nav>

            <Layer
              huet="huet-bg-lift-5 ring-border"
              shadcn="bg-card text-card-foreground ring-foreground/5"
              className="mt-auto flex flex-col gap-2 rounded-xl p-3 shadow-sm ring-1"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">Build minutes</span>
                <span className="text-xs text-muted-foreground tabular-nums">1,840 / 2,500</span>
              </div>
              <Layer huet="huet-bg-10" shadcn="bg-muted" className="h-1.5 overflow-hidden rounded-full">
                <div className="h-full w-[74%] rounded-full bg-primary" />
              </Layer>
              <Button variant="secondary" size="xs" className="mt-1">
                Upgrade
              </Button>
            </Layer>
          </Layer>

          <main className="flex min-w-0 flex-1 flex-col">
            <header className="flex items-center gap-3 border-b px-5 py-3">
              <span className="flex items-center gap-1 text-muted-foreground">
                Deployments <ChevronRightIcon className="size-3.5" />
                <span className="font-medium text-foreground">#1842</span>
              </span>
              <Layer
                huet="huet-bg-0"
                shadcn="bg-transparent dark:bg-input/30"
                className="ml-auto hidden h-8 w-56 items-center gap-2 rounded-full border border-input px-3 text-muted-foreground sm:flex"
              >
                <SearchIcon className="size-3.5" />
                <span className="flex-1">Search</span>
                <Layer as="kbd" huet="huet-bg-5" shadcn="bg-muted" className="rounded px-1.5 font-mono text-[10px]">
                  ⌘K
                </Layer>
              </Layer>
              <Button variant="ghost" size="icon-sm" aria-label="Notifications">
                <BellIcon />
              </Button>
            </header>

            <div className="flex flex-col gap-4 p-5">
              {/* shadcn's rhea TabsList and TabsTrigger, with the first tab active */}
              <Layer
                huet="huet-bg-5"
                shadcn="bg-muted"
                className="inline-flex h-8 w-fit items-center rounded-2xl p-[3px] text-muted-foreground"
              >
                <Layer
                  as="span"
                  huet="huet-bg-lift-5"
                  shadcn="bg-background dark:bg-input/30"
                  className="inline-flex h-[calc(100%-1px)] items-center rounded-2xl px-1.5 py-0.5 text-sm font-medium text-foreground"
                >
                  Build
                </Layer>
                {["Logs", "Review", "Settings"].map((tab) => (
                  <span
                    key={tab}
                    className="inline-flex h-[calc(100%-1px)] items-center px-1.5 py-0.5 text-sm font-medium text-foreground/60 dark:text-muted-foreground"
                  >
                    {tab}
                  </span>
                ))}
              </Layer>

              <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                <Layer
                  huet="huet-bg-0 ring-border"
                  shadcn="bg-card text-card-foreground ring-foreground/5 dark:ring-foreground/10"
                  className="flex flex-col overflow-hidden rounded-2xl shadow-sm ring-1"
                >
                  <div className="flex items-start gap-3 p-4">
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="text-base font-medium">Production deploy</span>
                      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <GitBranchIcon className="size-3.5" /> main · a91f3c2 · by Maya Chen
                      </span>
                    </div>
                    <Badge variant="destructive">Failed</Badge>
                    <Button variant="ghost" size="icon-sm" aria-label="More">
                      <MoreHorizontalIcon />
                    </Button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 px-4">
                    {[
                      ["Duration", "1m 44s"],
                      ["Bundle", "212 kB"],
                      ["Region", "iad1"],
                    ].map(([label, value]) => (
                      <Layer key={label} huet="huet-bg-5" shadcn="bg-muted/50" className="rounded-xl px-3 py-2">
                        <div className="text-xs text-muted-foreground">{label}</div>
                        <div className="font-medium tabular-nums">{value}</div>
                      </Layer>
                    ))}
                  </div>

                  <Layer huet="huet-bg-5" shadcn="bg-muted" className="m-4 flex flex-col gap-1.5 rounded-xl p-1.5">
                    <div className="flex items-center gap-2 px-1.5 pt-0.5 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">Steps</span>
                      <span>2 of 4 passed</span>
                    </div>
                    {steps.map((step) => (
                      <Layer
                        key={step.name}
                        huet="huet-bg-lift-5 ring-border"
                        shadcn="bg-card ring-foreground/5"
                        className={cn("flex flex-col rounded-lg shadow-xs ring-1", step.state === "waiting" && "opacity-60")}
                      >
                        <div className="flex items-center gap-2 px-3 py-2">
                          {step.state === "done" && <CheckIcon className="size-4 text-green-600 dark:text-green-400" />}
                          {step.state === "failed" && <CircleAlertIcon className="size-4 text-destructive" />}
                          {step.state === "waiting" && <LoaderCircleIcon className="size-4 text-muted-foreground" />}
                          <span className="flex-1 font-medium">{step.name}</span>
                          <span className="text-xs text-muted-foreground tabular-nums">{step.time}</span>
                          {step.open ? (
                            <ChevronDownIcon className="size-4 text-muted-foreground" />
                          ) : (
                            <ChevronRightIcon className="size-4 text-muted-foreground" />
                          )}
                        </div>
                        {step.open && (
                          // The far side of the ramp: dark on a light page, light on a dark one
                          <Layer huet="huet-bg-90" shadcn="bg-code text-code-foreground" className="mx-2 mb-2 overflow-hidden rounded-md">
                            <div className="flex items-center gap-2 border-b px-3 py-1.5 text-xs text-muted-foreground">
                              <TerminalIcon className="size-3.5" />
                              <span className="flex-1">build.log</span>
                              <Layer
                                as="span"
                                huet="huet-bg-10"
                                shadcn="bg-secondary text-secondary-foreground"
                                className="flex items-center gap-1 rounded-md px-1.5 py-0.5"
                              >
                                <CopyIcon className="size-3" /> Copy
                              </Layer>
                            </div>
                            <pre className="overflow-x-auto py-2 font-mono text-xs leading-5">
                              {log.map(([time, text, tone]) =>
                                tone === "error" ? (
                                  <Layer as="span" key={text} huet="huet-bg-red-20" shadcn="bg-destructive/10 text-destructive" className="block px-3">
                                    <span className="mr-3 opacity-60">{time}</span>
                                    {text}
                                  </Layer>
                                ) : (
                                  <span key={text} className="block px-3">
                                    <span className="mr-3 text-code-number">{time}</span>
                                    {text}
                                  </span>
                                )
                              )}
                            </pre>
                            <Layer
                              huet="huet-bg-10"
                              shadcn="bg-accent text-accent-foreground"
                              className="mx-2 mb-2 flex items-start gap-2 rounded-md p-2 text-xs"
                            >
                              <SparklesIcon className="mt-0.5 size-3.5 shrink-0" />
                              <span className="flex-1">
                                <span className="font-medium">Likely fix:</span> import{" "}
                                <Layer as="code" huet="huet-bg-lift-10" shadcn="bg-background" className="rounded px-1 font-mono">
                                  themes
                                </Layer>{" "}
                                from <span className="font-mono">huet/presets</span>.
                              </span>
                            </Layer>
                          </Layer>
                        )}
                      </Layer>
                    ))}
                  </Layer>

                  <Layer huet="huet-bg-5" shadcn="bg-muted/50" className="mt-auto flex items-center gap-2 border-t px-4 py-3">
                    <span className="flex-1 text-xs text-muted-foreground">Failed 2 minutes ago</span>
                    <Button variant="outline" size="sm">View logs</Button>
                    <Button size="sm">
                      <RotateCcwIcon data-icon="inline-start" />
                      Redeploy
                    </Button>
                  </Layer>
                </Layer>

                {/* Room below for the open menu */}
                <div className="relative mb-36 flex flex-col">
                  <Layer
                    huet="huet-bg-0 ring-border"
                    shadcn="bg-card text-card-foreground ring-foreground/5 dark:ring-foreground/10"
                    className="flex flex-col gap-3 rounded-2xl p-4 shadow-sm ring-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-base font-medium">Discussion</span>
                      <Badge variant="secondary">{thread.length}</Badge>
                    </div>

                    <Reply index={0} />

                    <Layer
                      huet="huet-bg-0"
                      shadcn="bg-transparent dark:bg-input/30"
                      className="flex flex-col overflow-hidden rounded-xl border border-input"
                    >
                      <span className="px-3 py-2 text-muted-foreground">Reply…</span>
                      <Layer huet="huet-bg-5" shadcn="bg-muted/50" className="flex items-center gap-1 border-t px-2 py-1.5">
                        <Button variant="ghost" size="icon-xs" aria-label="Attach">
                          <PaperclipIcon />
                        </Button>
                        <Button variant="ghost" size="icon-xs" aria-expanded aria-label="Insert">
                          <SparklesIcon />
                        </Button>
                        <Button size="xs" className="ml-auto">Send</Button>
                      </Layer>
                    </Layer>
                  </Layer>

                  {/* A menu opened from the composer's sparkles button */}
                  <Layer
                    huet="huet-bg-0 ring-border"
                    shadcn="bg-popover text-popover-foreground ring-foreground/10"
                    className="absolute top-[calc(100%-1.75rem)] left-16 z-10 flex w-56 flex-col gap-0.5 rounded-xl p-1 shadow-lg ring-1"
                  >
                    <span className="px-2 py-1 text-xs text-muted-foreground">Insert</span>
                    <Layer huet="huet-bg-5" shadcn="bg-accent text-accent-foreground" className="flex items-center gap-2 rounded-lg px-2 py-1.5">
                      <SparklesIcon className="size-4" />
                      <span className="flex-1">Suggest a fix</span>
                      <Layer as="kbd" huet="huet-bg-lift-5" shadcn="bg-muted text-muted-foreground" className="rounded px-1 font-mono text-[10px]">
                        ⌘I
                      </Layer>
                    </Layer>
                    <span className="flex items-center gap-2 rounded-lg px-2 py-1.5">
                      <TerminalIcon className="size-4 text-muted-foreground" />
                      <span className="flex-1">Log excerpt</span>
                      <Layer as="kbd" huet="huet-bg-5" shadcn="bg-muted text-muted-foreground" className="rounded px-1 font-mono text-[10px]">
                        ⌘L
                      </Layer>
                    </span>
                    <div className="-mx-1 my-1 h-px bg-border" />
                    <span className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-muted-foreground">
                      <PaperclipIcon className="size-4" />
                      Attach file
                    </span>
                  </Layer>
                </div>
              </div>
            </div>
          </main>
        </Layer>
      </div>
    </ModeContext.Provider>
  )
}
