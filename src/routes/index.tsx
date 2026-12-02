import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  ScanSearch,
  Radar,
  Scissors,
  LogOut,
  FlaskConical,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import aerial from "@/assets/frame-aerial.jpg";
import terminal from "@/assets/frame-terminal.jpg";
import river from "@/assets/frame-river.jpg";
import container from "@/assets/frame-container.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "LUMEN forensic — Photo analysis and OSINT workspace" },
      {
        name: "description",
        content:
          "Analyze photo folders, search visual details, investigate image clues, and run browser-local forensic checks in one workspace.",
      },
      { property: "og:title", content: "LUMEN forensic — Photo analysis and OSINT workspace" },
      {
        property: "og:description",
        content:
          "A focused photo workspace for AI-assisted analysis, image investigation, editing, and local forensic checks.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const NAV = [
  { to: "/workspace", label: "Workspace" },
  { to: "/analyzer", label: "Analyzer" },
  { to: "/osint", label: "Photos OSINT" },
  { to: "/lab", label: "Forensic Lab" },
  { to: "/editor", label: "Editor" },
  { to: "/credits", label: "Credits" },
] as const;

const STATS = [
  { value: "Batch", unit: "photo sets", label: "Analyze together" },
  { value: "4", unit: "engines", label: "Reverse image search" },
  { value: "7", unit: "checks", label: "Run on your device" },
  { value: "1", unit: "workspace", label: "Follow the evidence" },
] as const;

const TOOLS = [
  {
    to: "/analyzer",
    Icon: ScanSearch,
    title: "AI Photo Analyzer",
    body: "Describe a whole folder in depth, then find the right frame with a natural-language search.",
    image: terminal,
    label: "Batch analysis",
  },
  {
    to: "/osint",
    Icon: Radar,
    title: "Photos OSINT",
    body: "Read embedded metadata, follow visual clues, and keep an evolving investigation trail.",
    image: aerial,
    label: "Evidence investigation",
  },
  {
    to: "/editor",
    Icon: Scissors,
    title: "Photo Editor",
    body: "Crop, rotate, tune the image, add annotations, and export a clean copy.",
    image: river,
    label: "Edit and export",
  },
  {
    to: "/lab",
    Icon: FlaskConical,
    title: "Forensic Lab",
    body: "Inspect compression, image properties, exposure, edges, colour, and metadata locally.",
    image: container,
    label: "7 browser-local checks",
  },
] as const;

function Landing() {
  const { user, name, signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen overflow-x-hidden bg-ink text-stone-200">
      <header className="fixed inset-x-0 top-3 z-30 px-3 sm:px-5">
        <div className="mx-auto max-w-[1320px] rounded-xl border border-edge/80 bg-panel/90 p-2 shadow-lg backdrop-blur-xl">
          <div className="flex min-h-11 items-center gap-3">
            <Link to="/" aria-label="LUMEN forensic home" className="flex shrink-0 items-center gap-2.5 px-2">
              <span className="grid size-8 place-items-center rounded-lg bg-amber/15 font-mono text-amber ring-1 ring-amber/25">◈</span>
              <span className="font-display text-[13px] font-semibold text-stone-50 sm:text-[14px]">
                LUMEN<span className="text-mut"> / forensic</span>
              </span>
            </Link>
            <nav aria-label="Main navigation" className="hidden items-center gap-0.5 md:flex">
              {NAV.map(({ to, label }) => (
                <Link
                  key={to}
                  to={to}
                  preload="intent"
                  className="rounded-lg px-3 py-2 text-[12px] text-mut transition-colors hover:bg-raise hover:text-stone-50"
                  activeProps={{ className: "bg-raise text-stone-50" }}
                >
                  {label}
                </Link>
              ))}
            </nav>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              {user ? (
                <>
                  <span className="hidden max-w-[150px] truncate rounded-lg bg-raise px-3 py-2 font-mono text-[10px] text-mut lg:block">
                    {name}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title="Sign out"
                    aria-label="Sign out"
                    onClick={() => void signOut()}
                    className="rounded-lg text-mut hover:text-stone-50"
                  >
                    <LogOut className="size-4" />
                  </Button>
                </>
              ) : (
                <Button asChild className="rounded-lg bg-stone-50 px-4 text-ink hover:bg-stone-200">
                  <Link to="/auth">Sign in</Link>
                </Button>
              )}
            </div>
          </div>
          <nav aria-label="Explore tools" className="nav-scroll flex gap-1 overflow-x-auto border-t border-edge/70 px-1 pt-2 md:hidden">
            {NAV.slice(0, 5).map(({ to, label }) => (
              <Link key={to} to={to} preload="intent" className="shrink-0 rounded-md px-2.5 py-1.5 text-[10px] text-mut hover:bg-raise hover:text-stone-50">
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main>
        <section className="landing-hero relative min-h-[calc(100svh-2rem)] overflow-hidden px-4 pb-10 pt-40 sm:px-6">
          <img src={river} alt="" aria-hidden="true" className="absolute inset-0 size-full object-cover" />
          <div aria-hidden="true" className="landing-hero-overlay absolute inset-0" />
          <div className="relative z-10 mx-auto flex min-h-[calc(100svh-12rem)] w-full max-w-[1320px] flex-col justify-end">
            <div className="max-w-[760px] pb-10">
              <div className="animate-rise inline-flex items-center gap-2 rounded-md border border-cyan/25 bg-ink/60 px-3 py-2 font-mono text-[10px] uppercase text-cyan backdrop-blur-sm">
                <span className="size-1.5 animate-blip rounded-full bg-cyan" />
                A careful workspace for photo evidence
              </div>
              <h1 className="reveal-line mt-6 text-balance font-display text-5xl font-bold leading-[0.98] text-stone-50 sm:text-7xl">
                LUMEN <span className="shimmer-text">forensic</span>
              </h1>
              <p className="animate-rise mt-5 max-w-[590px] text-pretty text-[15px] leading-relaxed text-stone-200/90 [animation-delay:120ms] sm:text-base">
                Read the frame. Follow the evidence. Analyze, investigate, and inspect photos with tools built for a clear chain of clues.
              </p>
              <div className="animate-rise mt-7 flex flex-wrap items-center gap-3 [animation-delay:220ms]">
                <Button
                  type="button"
                  onClick={() => void navigate({ to: user ? "/workspace" : "/auth" })}
                  className="group h-11 rounded-lg bg-amber px-5 text-[13px] font-semibold text-ink hover:bg-amber/90"
                >
                  {user ? "Open workspace" : "Start investigating"}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                </Button>
                <Button asChild variant="outline" className="h-11 rounded-lg border-edge bg-panel/60 px-5 text-[13px] text-stone-100 backdrop-blur-sm hover:bg-raise">
                  <Link to="/lab">Explore local tools</Link>
                </Button>
              </div>
            </div>

            <dl className="animate-rise grid grid-cols-2 gap-y-5 border-t border-stone-100/20 pt-5 [animation-delay:320ms] sm:grid-cols-4 sm:gap-4">
              {STATS.map((stat) => (
                <div key={stat.label} className="min-w-0">
                  <dt className="font-display text-xl font-semibold text-stone-50 sm:text-2xl">
                    {stat.value}<span className="ml-1.5 text-[11px] font-normal text-amber">{stat.unit}</span>
                  </dt>
                  <dd className="mt-1 truncate font-mono text-[9px] uppercase text-stone-300/75">{stat.label}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="mx-auto w-full max-w-[1320px] px-4 py-16 sm:px-6 sm:py-20">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[10px] uppercase text-cyan">Choose a tool</p>
              <h2 className="mt-2 font-display text-2xl font-semibold text-stone-50 sm:text-3xl">A clear next step for every frame</h2>
            </div>
            <Link to="/workspace" className="inline-flex items-center gap-2 pb-1 text-[12px] text-mut transition-colors hover:text-cyan">
              Open workspace <ArrowRight className="size-3.5" />
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {TOOLS.map(({ to, Icon, title, body, image, label }, index) => (
              <Link
                key={to}
                to={to}
                preload="intent"
                className="tool-card group min-w-0 overflow-hidden rounded-xl border border-edge bg-panel/80 transition-colors hover:border-cyan/35"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-raise">
                  <img src={image} alt={title} loading="lazy" className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
                  <span className="absolute left-3 top-3 rounded-md border border-stone-100/20 bg-ink/70 px-2 py-1 font-mono text-[9px] uppercase text-stone-100 backdrop-blur-sm">
                    {label}
                  </span>
                </div>
                <div className="p-4">
                  <div className="flex items-center gap-2.5">
                    <Icon className="size-4 text-amber" strokeWidth={1.8} />
                    <h3 className="font-display text-[14px] font-semibold text-stone-50">{title}</h3>
                  </div>
                  <p className="mt-2 min-h-[54px] text-[12px] leading-relaxed text-mut">{body}</p>
                  <span className="mt-3 inline-flex items-center gap-1.5 font-mono text-[10px] text-cyan">
                    Open tool <ArrowRight className="size-3 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
                <span aria-hidden="true" className="sr-only">Tool {index + 1} of {TOOLS.length}</span>
              </Link>
            ))}
          </div>

          <footer className="mt-14 flex flex-col items-center justify-between gap-2 border-t border-edge/70 pt-5 font-mono text-[9px] text-mut sm:flex-row">
            <span>© LUMEN forensic · Made by Devansh Rana and Soham Mahangare</span>
            <span>Made with the help of lovable</span>
          </footer>
        </section>
      </main>
    </div>
  );
}