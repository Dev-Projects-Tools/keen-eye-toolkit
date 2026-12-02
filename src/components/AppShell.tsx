import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import {
  LayoutGrid,
  ScanSearch,
  Radar,
  Scissors,
  Feather,
  Home,
  FlaskConical,
} from "lucide-react";

const NAV = [
  { to: "/", label: "Home", sub: "Start here", Icon: Home },
  { to: "/workspace", label: "Workspace", sub: "Case overview", Icon: LayoutGrid },
  { to: "/analyzer", label: "Analyzer", sub: "Search a photo set", Icon: ScanSearch },
  { to: "/osint", label: "Photos OSINT", sub: "Investigate a frame", Icon: Radar },
  { to: "/lab", label: "Forensic Lab", sub: "7 local image checks", Icon: FlaskConical },
  { to: "/editor", label: "Editor", sub: "Crop and annotate", Icon: Scissors },
  { to: "/credits", label: "Credits", sub: "Project team", Icon: Feather },
] as const;

export function AppShell({
  title,
  breadcrumb,
  action,
  children,
}: {
  title: string;
  breadcrumb: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <div className="app-bg relative flex min-h-screen text-stone-200">
      <aside className="sticky top-0 z-20 hidden h-screen w-64 shrink-0 flex-col border-r border-edge/70 bg-panel/85 backdrop-blur-xl lg:flex">
        <Link to="/" className="flex h-[76px] items-center gap-3 px-5" aria-label="LUMEN forensic home">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-amber/15 font-mono text-base text-amber ring-1 ring-amber/25">
            ◈
          </span>
          <span className="font-display text-[15px] font-semibold text-stone-50">
            LUMEN<span className="text-mut"> / forensic</span>
          </span>
        </Link>

        <div className="mx-5 h-px bg-edge/80" />
        <div className="px-5 pb-2 pt-5 font-mono text-[9px] uppercase text-mut">Photo workspace</div>
        <nav aria-label="Main navigation" className="flex flex-col gap-1 px-3">
          {NAV.map(({ to, label, sub, Icon }) => {
            const active = pathname === to;
            return (
              <Link
                key={to}
                to={to}
                preload="intent"
                title={label}
                aria-current={active ? "page" : undefined}
                className={[
                  "nav-item group relative flex min-h-[52px] items-center gap-3 rounded-lg px-3 py-2.5",
                  active
                    ? "bg-cyan/10 text-cyan ring-1 ring-cyan/20"
                    : "text-mut hover:bg-raise hover:text-stone-100",
                ].join(" ")}
              >
                <Icon className="size-[18px] shrink-0 transition-transform duration-200 group-hover:scale-105" strokeWidth={1.75} />
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="font-display text-[13px] font-medium">{label}</span>
                  <span className="truncate text-[10px] text-mut">{sub}</span>
                </span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto p-4">
          <div className="rounded-lg border border-edge bg-raise/60 p-3">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase text-cyan">
              <span className="size-1.5 rounded-full bg-cyan" />
              Local image checks
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-mut">
              Forensic Lab checks run on your device. Your selected image stays local.
            </p>
          </div>
          <div className="mt-4 flex items-center gap-2.5 px-1">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-amber/15 font-mono text-[10px] text-amber ring-1 ring-amber/20">
              ◈
            </span>
            <span className="font-mono text-[10px] text-mut">LUMEN / field desk</span>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex min-h-16 shrink-0 items-center gap-3 border-b border-edge/70 bg-ink/90 px-4 backdrop-blur-xl md:px-6">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-amber/15 font-mono text-sm text-amber ring-1 ring-amber/20 lg:hidden">
            ◈
          </span>
          <div className="min-w-0">
            <div className="truncate font-display text-[15px] font-semibold text-stone-50">{title}</div>
            <div className="hidden truncate font-mono text-[10px] text-mut sm:block">{breadcrumb}</div>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2">{action}</div>
        </header>

        <nav aria-label="Main navigation" className="nav-scroll sticky top-16 z-10 flex gap-1 overflow-x-auto border-b border-edge/70 bg-panel/95 px-3 py-2 backdrop-blur-xl lg:hidden">
          {NAV.map(({ to, label, Icon }) => {
            const active = pathname === to;
            return (
              <Link
                key={to}
                to={to}
                preload="intent"
                aria-current={active ? "page" : undefined}
                className={[
                  "flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[11px] transition-colors",
                  active ? "bg-cyan/10 text-cyan" : "text-mut hover:bg-raise hover:text-stone-100",
                ].join(" ")}
              >
                <Icon className="size-3.5" strokeWidth={1.8} />
                {label}
              </Link>
            );
          })}
        </nav>

        <main className="page-enter flex-1 p-4 md:p-6">
          <div className="mx-auto w-full max-w-[1320px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
