import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { downloadText, stamp } from "@/lib/download";
import { toast } from "sonner";
import exifr from "exifr";
import { AppShell } from "@/components/AppShell";
import { fileToDataUrl, isImage } from "@/lib/images";

export const Route = createFileRoute("/osint")({
  head: () => ({
    meta: [
      { title: "Photos OSINT — LUMEN forensic" },
      {
        name: "description",
        content:
          "Investigate a photo: read EXIF metadata, estimate location and time, detect objects and text, and jump straight into reverse image search.",
      },
      { property: "og:title", content: "Photos OSINT — LUMEN forensic" },
      {
        property: "og:description",
        content: "EXIF extraction, geolocation estimates, object detection and reverse-search leads for any photo.",
      },
    ],
  }),
  component: OsintPage,
});

type Osint = {
  summary?: string;
  location?: {
    guess?: string;
    region?: string;
    confidence?: number;
    reasoning?: string;
    coordinates?: string;
  };
  objects?: Array<{ label: string; confidence: number; note?: string }>;
  textFound?: string[];
  timeEstimate?: { timeOfDay?: string; season?: string; eraOrYear?: string; confidence?: number };
  leads?: string[];
  searchTerms?: string[];
  risks?: string[];
  trail?: Step[];
  clue?: { focus?: string; thought?: string; finding?: string };
};

type Step = { pass: number; focus: string; thought: string; finding: string; confidence: number };

type ExifRow = { key: string; value: string };

const REVERSE_ENGINES = [
  { name: "Google Lens", url: "https://lens.google.com/upload" },
  { name: "Yandex Images", url: "https://yandex.com/images/" },
  { name: "TinEye", url: "https://tineye.com/" },
  { name: "Bing Visual", url: "https://www.bing.com/visualsearch" },
];

function formatExif(data: Record<string, unknown> | undefined): ExifRow[] {
  if (!data) return [];
  const pick: Array<[string, string]> = [
    ["Make", "Camera make"],
    ["Model", "Camera model"],
    ["LensModel", "Lens"],
    ["FNumber", "Aperture"],
    ["ExposureTime", "Shutter"],
    ["ISO", "ISO"],
    ["FocalLength", "Focal length"],
    ["DateTimeOriginal", "Captured"],
    ["Software", "Software"],
    ["Orientation", "Orientation"],
    ["ExifImageWidth", "Width"],
    ["ExifImageHeight", "Height"],
    ["latitude", "Latitude"],
    ["longitude", "Longitude"],
    ["GPSAltitude", "Altitude"],
    ["Artist", "Artist"],
    ["Copyright", "Copyright"],
  ];
  const rows: ExifRow[] = [];
  for (const [key, label] of pick) {
    const v = data[key];
    if (v === undefined || v === null || v === "") continue;
    let value: string;
    if (v instanceof Date) value = v.toISOString().replace("T", " ").slice(0, 19);
    else if (typeof v === "number") value = String(Math.round(v * 1e5) / 1e5);
    else value = String(v);
    rows.push({ key: label, value });
  }
  return rows;
}

function OsintPage() {
  const [preview, setPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [exif, setExif] = useState<ExifRow[]>([]);
  const [gps, setGps] = useState<{ lat: number; lon: number } | null>(null);
  const [notes, setNotes] = useState("");
  const [result, setResult] = useState<Osint | null>(null);
  const [running, setRunning] = useState(false);
  const [dataUrl, setDataUrl] = useState("");
  const [rigorous, setRigorous] = useState(false);
  const [depth, setDepth] = useState(3);
  const [steps, setSteps] = useState<Step[]>([]);
  const [phase, setPhase] = useState("");
  const stopRef = useRef(false);

  async function onFile(file: File | undefined) {
    if (!file || !isImage(file)) {
      toast.error("Pick a JPG, PNG or WEBP image");
      return;
    }
    setResult(null);
    setFileName(file.name);
    setPreview(URL.createObjectURL(file));
    setDataUrl(await fileToDataUrl(file, 1280));
    try {
      const parsed = (await exifr.parse(file, true)) as Record<string, unknown> | undefined;
      setExif(formatExif(parsed));
      const lat = parsed?.["latitude"];
      const lon = parsed?.["longitude"];
      setGps(typeof lat === "number" && typeof lon === "number" ? { lat, lon } : null);
    } catch {
      setExif([]);
      setGps(null);
    }
  }

  async function callPass(pass: number, previous: Osint | null): Promise<Osint> {
    const res = await fetch("/api/osint", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        image: dataUrl,
        exif: exif.map((r) => `${r.key}: ${r.value}`).join("\n"),
        notes,
        mode: rigorous ? "rigorous" : "standard",
        pass,
        previous,
      }),
    });
    if (!res.ok) throw new Error(await res.text());
    return (await res.json()) as Osint;
  }

  async function investigate() {
    if (!dataUrl) return;
    stopRef.current = false;
    setRunning(true);
    setResult(null);
    setSteps([]);
    try {
      setPhase("Pass 1 · scanning the whole frame for first clues…");
      let cur = await callPass(1, null);
      const trail: Step[] = [];
      const first: Step = { pass: 1, focus: "Whole frame", thought: cur.summary ?? "", finding: cur.location?.guess ?? "indeterminate", confidence: cur.location?.confidence ?? 0 };
      trail.push(first);
      setSteps([...trail]);
      setResult({ ...cur, trail: [...trail] });
      if (rigorous) {
        for (let pass = 2; pass <= depth + 1; pass++) {
          if (stopRef.current) break;
          if ((cur.location?.confidence ?? 0) >= 0.85) break;
          setPhase(`Pass ${pass} of ${depth + 1} · re-examining unexplored clues…`);
          cur = await callPass(pass, cur);
          trail.push({
            pass,
            focus: cur.clue?.focus ?? "",
            thought: cur.clue?.thought ?? "",
            finding: cur.clue?.finding ?? "",
            confidence: cur.location?.confidence ?? 0,
          });
          setSteps([...trail]);
          setResult({ ...cur, trail: [...trail] });
        }
      }
      toast.success(stopRef.current ? "Investigation stopped" : "Investigation complete");
    } catch (err) {
      toast.error(err instanceof Error ? err.message.slice(0, 120) : "Investigation failed");
    } finally {
      setRunning(false);
      setPhase("");
    }
  }

  function exportReport() {
    if (!result) return;
    const r = result;
    const lines = [
      `LUMEN OSINT REPORT — ${fileName}`,
      `Generated ${new Date().toISOString()}`,
      "",
      `SUMMARY\n${r.summary ?? ""}`,
      "",
      `LOCATION: ${r.location?.guess ?? "indeterminate"} (${Math.round((r.location?.confidence ?? 0) * 100)}%)`,
      `Region: ${r.location?.region ?? ""}  Coordinates: ${r.location?.coordinates ?? ""}`,
      `Reasoning: ${r.location?.reasoning ?? ""}`,
      "",
      "CLUE TRAIL",
      ...(r.trail ?? []).map((t) => `Pass ${t.pass} [${Math.round(t.confidence * 100)}%] ${t.focus}: ${t.finding}`),
      "",
      "OBJECTS",
      ...(r.objects ?? []).map((o) => `- ${o.label} (${o.confidence}) ${o.note ?? ""}`),
      "",
      "TEXT FOUND",
      ...(r.textFound ?? []).map((t) => `- ${t}`),
      "",
      "CONCLUSIONS",
      ...(r.leads ?? []).map((l) => `- ${l}`),
      "",
      "EXIF",
      ...exif.map((e) => `${e.key}: ${e.value}`),
    ];
    downloadText(lines.join("\n"), `lumen-osint-${stamp()}.txt`);
  }

  const conf = result?.location?.confidence ?? 0;

  return (
    <AppShell
      title="OSINT"
      breadcrumb="/ lumen.fo / osint"
      action={
        <>
        <button
          type="button"
          aria-pressed={rigorous}
          onClick={() => setRigorous((v) => !v)}
          className={`h-9 rounded-lg border px-3 font-mono text-[12px] transition-colors ${rigorous ? "border-cyan/50 bg-cyan/15 text-cyan" : "border-edge text-mut hover:text-stone-200"}`}
        >
          Rigorous mode {rigorous ? "on" : "off"}
        </button>
        {rigorous && (
          <select
            aria-label="Investigation depth"
            value={depth}
            disabled={running}
            onChange={(e) => setDepth(Number(e.target.value))}
            className="h-9 rounded-lg border border-edge bg-panel px-2 font-mono text-[11px] text-stone-300"
          >
            {[2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>{n} extra passes</option>
            ))}
          </select>
        )}
        {running && rigorous && (
          <button
            type="button"
            onClick={() => { stopRef.current = true; setPhase("Stopping after this pass…"); }}
            className="h-9 rounded-lg border border-red-400/40 px-3 font-mono text-[12px] text-red-300 hover:bg-red-400/10"
          >
            Stop
          </button>
        )}
        {result && !running && (
          <button
            type="button"
            onClick={exportReport}
            className="h-9 rounded-lg border border-edge px-3 font-mono text-[12px] text-stone-300 hover:border-cyan/40 hover:text-cyan"
          >
            Download report
          </button>
        )}
        <button
          disabled={!dataUrl || running}
          onClick={() => void investigate()}
          className="h-9 rounded-lg bg-amber px-3 font-mono text-[12px] font-medium text-ink transition-transform hover:scale-[1.03] active:scale-95 disabled:opacity-40 disabled:hover:scale-100"
        >
          {running ? (rigorous ? "Digging deeper…" : "Investigating…") : "Run investigation"}
        </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="animate-rise">
          <h1 className="text-balance font-display text-2xl font-bold tracking-tight text-stone-50">
            Photos <span className="text-cyan">OSINT</span>
          </h1>
          <p className="mt-1 font-mono text-[11px] text-mut">
            metadata · geolocation · object &amp; text extraction · reverse-search leads
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
          <div className="space-y-4">
            <label className="animate-rise block cursor-pointer rounded-xl border border-edge bg-panel p-4 [animation-delay:60ms]">
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void onFile(e.target.files?.[0])}
              />
              {preview ? (
                <img
                  src={preview}
                  alt={fileName}
                  className="w-full rounded-lg border border-edge object-cover"
                />
              ) : (
                <div className="relative grid h-48 place-items-center overflow-hidden rounded-lg border border-dashed border-edge bg-raise/40">
                  <span className="absolute inset-x-0 h-px animate-scan bg-gradient-to-r from-transparent via-cyan/70 to-transparent" />
                  <span className="text-center font-mono text-[11px] text-cyan">
                    DROP SUBJECT IMAGE
                    <span className="mt-1 block text-[10px] text-mut">
                      EXIF is read in your browser
                    </span>
                  </span>
                </div>
              )}
              <p className="mt-2 truncate font-mono text-[10px] text-mut">
                {fileName || "no subject loaded"}
              </p>
            </label>

            <div className="animate-rise rounded-xl border border-edge bg-panel p-4 [animation-delay:120ms]">
              <div className="font-mono text-[11px] uppercase tracking-wide text-cyan">
                EXIF metadata
              </div>
              <div className="mt-3 space-y-1.5">
                {exif.length === 0 && (
                  <p className="font-mono text-[10px] text-mut">
                    {preview
                      ? "no EXIF present — likely stripped by a platform upload"
                      : "load an image to read metadata"}
                  </p>
                )}
                {exif.map((r) => (
                  <div key={r.key} className="flex justify-between gap-3 font-mono text-[10px]">
                    <span className="text-mut">{r.key}</span>
                    <span className="truncate text-stone-300">{r.value}</span>
                  </div>
                ))}
              </div>
              {gps && (
                <a
                  href={`https://www.openstreetmap.org/?mlat=${gps.lat}&mlon=${gps.lon}#map=15/${gps.lat}/${gps.lon}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 block rounded-lg border border-cyan/30 bg-cyan/10 px-3 py-2 font-mono text-[10px] text-cyan transition-colors hover:bg-cyan/20"
                >
                  GPS embedded → open {gps.lat.toFixed(4)}, {gps.lon.toFixed(4)} on map
                </a>
              )}
            </div>

            <div className="animate-rise rounded-xl border border-edge bg-panel p-4 [animation-delay:180ms]">
              <div className="font-mono text-[11px] uppercase tracking-wide text-cyan">
                Reverse image search
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {REVERSE_ENGINES.map((e) => (
                  <a
                    key={e.name}
                    href={e.url}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg border border-edge bg-raise px-2.5 py-2 text-center font-mono text-[10px] text-stone-300 transition-colors hover:border-cyan/40 hover:text-cyan"
                  >
                    {e.name}
                  </a>
                ))}
              </div>
              <p className="mt-2 font-mono text-[9px] leading-relaxed text-mut">
                opens the engine's upload page — drop the same image there to trace it across the
                web
              </p>
            </div>

            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Analyst notes / what are you trying to establish?"
              className="animate-rise h-24 w-full resize-none rounded-xl border border-edge bg-panel p-3 font-mono text-[11px] text-stone-200 outline-none transition-colors placeholder:text-mut focus:border-cyan/40 [animation-delay:240ms]"
            />
          </div>

          <div className="space-y-4">
            {running && (
              <div className="relative overflow-hidden rounded-xl border border-cyan/30 bg-panel p-5">
                <span className="absolute inset-y-0 left-0 w-1/3 animate-sweep bg-gradient-to-r from-transparent via-cyan/10 to-transparent" />
                <div className="flex items-center justify-between font-mono text-[11px] text-cyan">
                  <span className="flex items-center gap-2"><span className="size-1.5 animate-blip rounded-full bg-cyan" />{phase}</span>
                  <span className="text-mut">{steps.length}/{rigorous ? depth + 1 : 1}</span>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-edge">
                  <div
                    className="h-full bg-gradient-to-r from-cyan to-amber transition-[width] duration-700"
                    style={{ width: `${Math.max(6, (steps.length / (rigorous ? depth + 1 : 1)) * 100)}%` }}
                  />
                </div>
                <div className="mt-4 space-y-2">
                  {steps.map((t) => (
                    <div key={t.pass} className="animate-rise rounded-lg border border-edge bg-raise/50 p-2.5">
                      <div className="font-mono text-[10px] text-amber">PASS {t.pass} · {t.focus} · {Math.round(t.confidence * 100)}%</div>
                      {t.thought && <p className="mt-1 text-[12px] italic leading-relaxed text-stone-400">“{t.thought}”</p>}
                      <p className="mt-1 text-[12px] text-stone-200">→ {t.finding}</p>
                    </div>
                  ))}
                  <div className="font-mono text-[10px] text-mut">› thinking…</div>
                </div>
              </div>
            )}

            {!running && !result && (
              <div className="grid h-64 place-items-center rounded-xl border border-dashed border-edge bg-panel/60 text-center font-mono text-[11px] text-mut">
                findings appear here
                <span className="mt-1 block text-[10px]">
                  load a subject image, then run the investigation
                </span>
              </div>
            )}

            {result && !running && (
              <>
                <div className="animate-rise rounded-xl border border-edge bg-panel p-4">
                  <div className="font-mono text-[11px] uppercase tracking-wide text-amber">
                    Summary
                  </div>
                  <p className="mt-2 text-pretty text-[13px] leading-relaxed text-stone-300">
                    {result.summary}
                  </p>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="animate-rise rounded-xl border border-edge bg-panel p-4 [animation-delay:60ms]">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] uppercase tracking-wide text-cyan">
                        Location estimate
                      </span>
                      <span className="font-mono text-[10px] text-amber">
                        {(conf * 100).toFixed(0)}%
                      </span>
                    </div>
                    <p className="mt-2 font-display text-lg text-stone-100">
                      {result.location?.guess || "indeterminate"}
                    </p>
                    <p className="font-mono text-[10px] text-mut">
                      {result.location?.region} {result.location?.coordinates}
                    </p>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-edge">
                      <div
                        className="h-full bg-cyan transition-[width] duration-700"
                        style={{ width: `${conf * 100}%` }}
                      />
                    </div>
                    <p className="mt-2 text-[12px] leading-relaxed text-stone-400">
                      {result.location?.reasoning}
                    </p>
                  </div>

                  <div className="animate-rise rounded-xl border border-edge bg-panel p-4 [animation-delay:120ms]">
                    <span className="font-mono text-[11px] uppercase tracking-wide text-cyan">
                      Time estimate
                    </span>
                    <div className="mt-3 space-y-1.5 font-mono text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-mut">Time of day</span>
                        <span className="text-stone-300">{result.timeEstimate?.timeOfDay || "—"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-mut">Season</span>
                        <span className="text-stone-300">{result.timeEstimate?.season || "—"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-mut">Era</span>
                        <span className="text-stone-300">{result.timeEstimate?.eraOrYear || "—"}</span>
                      </div>
                    </div>
                    {result.textFound && result.textFound.length > 0 && (
                      <>
                        <div className="mt-4 font-mono text-[10px] uppercase tracking-wide text-mut">
                          Text found
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {result.textFound.map((t, i) => (
                            <span
                              key={`${t}-${i}`}
                              className="rounded bg-amber/10 px-1.5 py-0.5 font-mono text-[9px] text-amber"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {result.trail && result.trail.length > 0 && (
                  <div className="animate-rise rounded-xl border border-cyan/30 bg-panel p-4">
                    <span className="font-mono text-[11px] uppercase tracking-wide text-cyan">
                      Rigorous clue trail
                    </span>
                    <ol className="mt-3 space-y-2">
                      {result.trail.map((t) => (
                        <li key={t.pass} className="text-[12px] leading-relaxed text-stone-300">
                          <span className="font-mono text-[10px] text-amber">PASS {t.pass} · {(t.confidence * 100).toFixed(0)}%</span>{" "}
                          <span className="text-mut">{t.focus}</span> — {t.finding}
                          {t.thought && <span className="block text-[11px] italic text-mut">“{t.thought}”</span>}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {result.objects && result.objects.length > 0 && (
                  <div className="animate-rise rounded-xl border border-edge bg-panel p-4 [animation-delay:160ms]">
                    <span className="font-mono text-[11px] uppercase tracking-wide text-cyan">
                      Detected objects
                    </span>
                    <div className="mt-3 divide-y divide-edge">
                      {result.objects.map((o, i) => (
                        <div key={`${o.label}-${i}`} className="flex items-center gap-3 py-2">
                          <span className="font-mono text-[12px] text-stone-200">{o.label}</span>
                          <span className="ml-auto hidden truncate text-[11px] text-mut sm:block">
                            {o.note}
                          </span>
                          <span className="font-mono text-[10px] text-cyan">
                            {(o.confidence ?? 0).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid gap-4 md:grid-cols-2">
                  {result.leads && result.leads.length > 0 && (
                    <div className="animate-rise rounded-xl border border-edge bg-panel p-4 [animation-delay:200ms]">
                      <span className="font-mono text-[11px] uppercase tracking-wide text-amber">
                        Investigative leads
                      </span>
                      <ul className="mt-3 space-y-2">
                        {result.leads.map((l, i) => (
                          <li key={i} className="flex gap-2 text-[12px] leading-relaxed text-stone-300">
                            <span className="font-mono text-[10px] text-amber">
                              {String(i + 1).padStart(2, "0")}
                            </span>
                            {l}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {result.searchTerms && result.searchTerms.length > 0 && (
                    <div className="animate-rise rounded-xl border border-edge bg-panel p-4 [animation-delay:240ms]">
                      <span className="font-mono text-[11px] uppercase tracking-wide text-cyan">
                        Search angles covered
                      </span>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {result.searchTerms.map((t) => (
                          <a
                            key={t}
                            href={`https://www.google.com/search?q=${encodeURIComponent(t)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-full border border-edge bg-raise px-2.5 py-1 font-mono text-[10px] text-stone-300 transition-colors hover:border-cyan/40 hover:text-cyan"
                          >
                            {t}
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {result.risks && result.risks.length > 0 && (
                  <div className="animate-rise rounded-xl border border-edge bg-panel p-4 [animation-delay:280ms]">
                    <span className="font-mono text-[11px] uppercase tracking-wide text-mut">
                      Caveats
                    </span>
                    <ul className="mt-2 space-y-1">
                      {result.risks.map((r, i) => (
                        <li key={i} className="text-[12px] leading-relaxed text-mut">
                          · {r}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
