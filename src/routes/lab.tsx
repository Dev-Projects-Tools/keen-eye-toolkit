import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState, type MouseEvent } from "react";
import { toast } from "sonner";
import { ShieldOff, Palette, SplitSquareHorizontal, Fingerprint, Ruler, BarChart3, Focus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { downloadBlob, downloadText, stamp } from "@/lib/download";
import { fileToDataUrl, isImage } from "@/lib/images";

export const Route = createFileRoute("/lab")({
  head: () => ({
    meta: [
      { title: "Forensic Lab — LUMEN forensic" },
      { name: "description", content: "Instant in-browser photo tools: tamper detection, metadata scrubbing, palette extraction and before/after compare." },
      { property: "og:title", content: "Forensic Lab — LUMEN forensic" },
      { property: "og:description", content: "Four no-cost, browser-based photo tools for tamper clues, metadata privacy, colour analysis and image comparison." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LabPage,
});

const TOOLS = [
  { id: "ela", name: "Tamper detector", sub: "Error level analysis", Icon: Fingerprint },
  { id: "scrub", name: "Metadata scrubber", sub: "Strip GPS & camera data", Icon: ShieldOff },
  { id: "palette", name: "Palette extractor", sub: "Dominant colours + hex", Icon: Palette },
  { id: "compare", name: "Compare", sub: "Before / after slider", Icon: SplitSquareHorizontal },
  { id: "profile", name: "Image profile", sub: "Size, ratio, print", Icon: Ruler },
  { id: "light", name: "Light profile", sub: "Exposure histogram", Icon: BarChart3 },
  { id: "edges", name: "Edge map", sub: "Detail & focus clues", Icon: Focus },
] as const;
type ToolId = (typeof TOOLS)[number]["id"];

function loadImg(file: File): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("Could not read image")); };
    img.src = url;
  });
}

function toCanvas(img: HTMLImageElement, max = 1600) {
  const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * scale);
  c.height = Math.round(img.naturalHeight * scale);
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("This browser could not open the image canvas");
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

function track(e: MouseEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
}

function Drop({ label, onFile }: { label: string; onFile: (f: File) => void | Promise<void> }) {
  return (
    <label className="relative grid h-40 cursor-pointer place-items-center overflow-hidden rounded-xl border border-dashed border-edge bg-raise/40 transition-colors hover:border-cyan/50">
      <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f && isImage(f)) void Promise.resolve(onFile(f)).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Could not process this image")); else if (f) toast.error("Pick a JPG, PNG or WEBP"); }} />
      <span className="absolute inset-x-0 h-px animate-scan bg-gradient-to-r from-transparent via-cyan/70 to-transparent" />
      <span className="font-mono text-[11px] text-cyan">{label}</span>
    </label>
  );
}

function Ela() {
  const [orig, setOrig] = useState("");
  const [map, setMap] = useState("");
  const [score, setScore] = useState<number | null>(null);
  const [gain, setGain] = useState(18);
  const fileRef = useRef<File | null>(null);
  async function run(f: File, g = gain) {
    fileRef.current = f;
    const img = await loadImg(f);
    const c = toCanvas(img, 1200);
    setOrig(c.toDataURL());
    const re = await loadImg(new File([await (await fetch(c.toDataURL("image/jpeg", 0.9))).blob()], "r.jpg"));
    const c2 = toCanvas(re, 1200);
    const ctx = c.getContext("2d");
    const compareCtx = c2.getContext("2d");
    if (!ctx || !compareCtx) throw new Error("This browser could not compare the image pixels");
    const a = ctx.getImageData(0, 0, c.width, c.height);
    const b = compareCtx.getImageData(0, 0, c.width, c.height);
    let hot = 0;
    for (let i = 0; i < a.data.length; i += 4) {
      let m = 0;
      for (let k = 0; k < 3; k++) {
        const d = Math.min(255, Math.abs((a.data[i + k] ?? 0) - (b.data[i + k] ?? 0)) * g);
        a.data[i + k] = d;
        m = Math.max(m, d);
      }
      if (m > 200) hot++;
    }
    ctx.putImageData(a, 0, 0);
    setMap(c.toDataURL());
    setScore(hot / (a.data.length / 4));
  }
  return (
    <div className="space-y-4">
      <p className="text-[13px] text-stone-400">Edited or pasted-in areas often compress differently. Bright, uneven patches in the map can hint at manipulation; a uniform map suggests an untouched photo.</p>
      {!orig ? <Drop label="DROP IMAGE TO ANALYSE" onFile={(f) => void run(f)} /> : (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            <img src={orig} alt="Original" className="w-full rounded-lg border border-edge" />
            <img src={map} alt="Error level map" className="w-full rounded-lg border border-cyan/30" />
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono text-[11px]">
            <span className="text-mut">Amplify</span>
            <input type="range" min={5} max={40} value={gain} onChange={(e) => { const g = Number(e.target.value); setGain(g); if (fileRef.current) void run(fileRef.current, g); }} className="accent-[var(--cyan)]" />
            {score !== null && (
              <span className={score > 0.04 ? "text-amber" : "text-cyan"}>
                {score > 0.04 ? "⚠ uneven hotspots — inspect closely" : "✓ fairly uniform"} · {(score * 100).toFixed(2)}% hot pixels
              </span>
            )}
            <Button type="button" variant="ghost" size="sm" onClick={() => { setOrig(""); setMap(""); setScore(null); }} className="ml-auto font-mono text-[10px] text-mut hover:text-cyan">reset</Button>
          </div>
        </>
      )}
    </div>
  );
}

function Scrub() {
  const [info, setInfo] = useState<{ name: string; before: number; after: number } | null>(null);
  async function run(f: File) {
    const c = toCanvas(await loadImg(f), 8000);
      c.toBlob((blob) => {
      if (!blob) { toast.error("Could not export"); return; }
      downloadBlob(blob, `clean-${stamp()}.jpg`);
      setInfo({ name: f.name, before: f.size, after: blob.size });
      toast.success("Clean copy downloaded");
    }, "image/jpeg", 0.95);
  }
  return (
    <div className="space-y-4">
      <p className="text-[13px] text-stone-400">Re-draws the photo pixel by pixel so GPS, camera model, timestamps and all hidden metadata are gone. Nothing leaves your browser.</p>
      <Drop label="DROP IMAGE TO SCRUB" onFile={(f) => void run(f)} />
      {info && (
        <div className="animate-rise rounded-lg border border-cyan/30 bg-cyan/10 p-3 font-mono text-[11px] text-cyan">
          ✓ {info.name} cleaned · {(info.before / 1024).toFixed(0)} KB → {(info.after / 1024).toFixed(0)} KB · metadata removed
        </div>
      )}
    </div>
  );
}

function PaletteTool() {
  const [src, setSrc] = useState("");
  const [cols, setCols] = useState<Array<{ hex: string; pct: number }>>([]);
  async function run(f: File) {
    const img = await loadImg(f);
    setSrc(img.src);
    const c = toCanvas(img, 120);
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("This browser could not read image colours");
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    const buckets = new Map<string, { r: number; g: number; b: number; n: number }>();
    for (let i = 0; i < d.length; i += 4) {
      const key = `${d[i]! >> 5}-${d[i + 1]! >> 5}-${d[i + 2]! >> 5}`;
      const bk = buckets.get(key) ?? { r: 0, g: 0, b: 0, n: 0 };
      bk.r += d[i] ?? 0; bk.g += d[i + 1] ?? 0; bk.b += d[i + 2] ?? 0; bk.n++;
      buckets.set(key, bk);
    }
    const total = d.length / 4;
    const hex = (v: number) => Math.round(v).toString(16).padStart(2, "0");
    setCols([...buckets.values()].sort((a, b) => b.n - a.n).slice(0, 8).map((b) => ({ hex: `#${hex(b.r / b.n)}${hex(b.g / b.n)}${hex(b.b / b.n)}`, pct: b.n / total })));
  }
  return (
    <div className="space-y-4">
      <p className="text-[13px] text-stone-400">Pulls the 8 dominant colours. Click a swatch to copy its hex code.</p>
      <div className="grid gap-4 md:grid-cols-[260px_1fr]">
        {src ? <img src={src} alt="Source" className="w-full rounded-lg border border-edge" /> : <Drop label="DROP IMAGE" onFile={(f) => void run(f)} />}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {cols.map((c, i) => (
            <Button type="button" variant="outline" key={c.hex + i} onClick={() => { void navigator.clipboard.writeText(c.hex); toast.success(`Copied ${c.hex}`); }}
              className="animate-rise h-auto overflow-hidden rounded-lg border-edge p-0 text-left transition-transform hover:scale-105" style={{ animationDelay: `${i * 60}ms` }}>
              <div className="h-16" style={{ background: c.hex }} />
              <div className="bg-raise px-2 py-1.5 font-mono text-[10px] text-stone-300">{c.hex} · {(c.pct * 100).toFixed(1)}%</div>
            </Button>
          ))}
          {src && <Button type="button" variant="ghost" size="sm" onClick={() => { setSrc(""); setCols([]); }} className="font-mono text-[10px] text-mut hover:text-cyan">reset</Button>}
        </div>
      </div>
    </div>
  );
}

function Compare() {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [pos, setPos] = useState(50);
  return (
    <div className="space-y-4">
      <p className="text-[13px] text-stone-400">Load two photos of the same scene — drag the slider to spot changes, edits or differences.</p>
      {!a || !b ? (
        <div className="grid gap-3 md:grid-cols-2">
          {a ? <img src={a} alt="Before" className="h-40 w-full rounded-xl border border-edge object-cover" /> : <Drop label="DROP 'BEFORE'" onFile={(f) => setA(URL.createObjectURL(f))} />}
          {b ? <img src={b} alt="After" className="h-40 w-full rounded-xl border border-edge object-cover" /> : <Drop label="DROP 'AFTER'" onFile={(f) => setB(URL.createObjectURL(f))} />}
        </div>
      ) : (
        <>
          <div className="relative overflow-hidden rounded-xl border border-edge select-none">
            <img src={b} alt="After" className="block w-full" />
            <img src={a} alt="Before" className="absolute inset-0 h-full w-full object-cover" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} />
            <div className="absolute inset-y-0 w-0.5 bg-cyan shadow-[0_0_12px_var(--cyan)]" style={{ left: `${pos}%` }} />
          </div>
          <div className="flex items-center gap-3 font-mono text-[11px] text-mut">
            before <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} className="flex-1 accent-[var(--cyan)]" /> after
            <Button type="button" variant="ghost" size="sm" onClick={() => { setA(""); setB(""); }} className="font-mono text-[10px] text-mut hover:text-cyan">reset</Button>
          </div>
        </>
      )}
    </div>
  );
}

type ProfileData = {
  name: string;
  width: number;
  height: number;
  bytes: number;
  type: string;
  ratio: string;
};

function aspectRatioLabel(width: number, height: number) {
  const ratio = width / height;
  const common = [
    { value: 1, label: "1:1" },
    { value: 4 / 3, label: "4:3" },
    { value: 3 / 2, label: "3:2" },
    { value: 16 / 9, label: "16:9" },
    { value: 9 / 16, label: "9:16" },
  ];
  const match = common.find((item) => Math.abs(ratio - item.value) < 0.02);
  if (match) return match.label;
  let a = width;
  let b = height;
  while (b !== 0) {
    const remainder = a % b;
    a = b;
    b = remainder;
  }
  const divisor = Math.max(a, 1);
  return `${Math.round(width / divisor)}:${Math.round(height / divisor)}`;
}

function ImageProfile() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  async function run(file: File) {
    const image = await loadImg(file);
    setProfile({
      name: file.name,
      width: image.naturalWidth,
      height: image.naturalHeight,
      bytes: file.size,
      type: file.type || "Unknown format",
      ratio: aspectRatioLabel(image.naturalWidth, image.naturalHeight),
    });
  }

  return (
    <div className="space-y-4">
      <p className="text-[13px] text-stone-400">Read the source dimensions and file details, with print-size estimates at two common resolutions.</p>
      {!profile ? (
        <Drop label="DROP IMAGE TO PROFILE" onFile={(file) => void run(file)} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-edge pb-3">
            <div className="min-w-0">
              <div className="truncate font-display text-[15px] font-semibold text-stone-100">{profile.name}</div>
              <div className="mt-1 font-mono text-[10px] text-mut">{profile.type} · {(profile.bytes / 1024).toFixed(1)} KB</div>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={() => setProfile(null)} className="font-mono text-[10px] text-mut hover:text-cyan">Reset</Button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { label: "Pixel dimensions", value: `${profile.width.toLocaleString()} × ${profile.height.toLocaleString()}` },
              { label: "Megapixels", value: `${((profile.width * profile.height) / 1_000_000).toFixed(2)} MP` },
              { label: "Aspect ratio", value: profile.ratio },
              { label: "At 300 dpi", value: `${(profile.width / 300).toFixed(1)} × ${(profile.height / 300).toFixed(1)} in` },
              { label: "At 150 dpi", value: `${(profile.width / 150).toFixed(1)} × ${(profile.height / 150).toFixed(1)} in` },
              { label: "Source file", value: `${(profile.bytes / (1024 * 1024)).toFixed(2)} MB` },
            ].map((item) => (
              <div key={item.label} className="rounded-lg border border-edge bg-raise/60 p-3">
                <div className="font-mono text-[9px] uppercase text-mut">{item.label}</div>
                <div className="mt-1.5 font-display text-[16px] font-medium text-stone-100">{item.value}</div>
              </div>
            ))}
          </div>
          <p className="font-mono text-[10px] text-mut">Print sizes are estimates; actual quality depends on the source and viewing distance.</p>
        </>
      )}
    </div>
  );
}

type LightReport = { histogram: number[]; average: number; shadows: number; highlights: number };

function LightProfile() {
  const [report, setReport] = useState<LightReport | null>(null);
  async function run(file: File) {
    const canvas = toCanvas(await loadImg(file), 420);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser could not read image brightness");
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const histogram = Array.from({ length: 32 }, () => 0);
    let total = 0;
    let luminanceSum = 0;
    let shadowCount = 0;
    let highlightCount = 0;
    for (let index = 0; index < pixels.length; index += 4) {
      const red = pixels[index] ?? 0;
      const green = pixels[index + 1] ?? 0;
      const blue = pixels[index + 2] ?? 0;
      const luminance = Math.round(red * 0.2126 + green * 0.7152 + blue * 0.0722);
      const bin = Math.min(31, luminance >> 3);
      histogram[bin] = (histogram[bin] ?? 0) + 1;
      luminanceSum += luminance;
      if (luminance <= 10) shadowCount++;
      if (luminance >= 245) highlightCount++;
      total++;
    }
    setReport({
      histogram,
      average: total > 0 ? luminanceSum / total : 0,
      shadows: total > 0 ? (shadowCount / total) * 100 : 0,
      highlights: total > 0 ? (highlightCount / total) * 100 : 0,
    });
  }
  const peak = report ? Math.max(1, ...report.histogram) : 1;

  return (
    <div className="space-y-4">
      <p className="text-[13px] text-stone-400">See how brightness is distributed across the frame. This is a visual aid, not a verdict on exposure or authenticity.</p>
      {!report ? (
        <Drop label="DROP IMAGE TO READ LIGHT" onFile={(file) => void run(file)} />
      ) : (
        <>
          <div className="flex items-center justify-between gap-3 border-b border-edge pb-3">
            <div className="font-mono text-[10px] text-mut">32-bin luminance distribution · sampled locally</div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => downloadText(`bin,pixels\n${report.histogram.map((count, index) => `${index * 8}-${index * 8 + 7},${count}`).join("\n")}`, `lumen-light-profile-${stamp()}.csv`, "text/csv;charset=utf-8")}
                className="font-mono text-[10px]"
              >
                Download CSV
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setReport(null)} className="font-mono text-[10px] text-mut hover:text-cyan">Reset</Button>
            </div>
          </div>
          <div role="img" aria-label="Luminance histogram from shadows on the left to highlights on the right" className="flex h-40 items-end gap-1 rounded-lg border border-edge bg-raise/45 px-3 pb-3 pt-5">
            {report.histogram.map((count, index) => (
              <span
                key={index}
                className="min-w-0 flex-1 rounded-t-sm bg-gradient-to-t from-cyan/70 to-amber/80"
                style={{ height: `${Math.max(3, (count / peak) * 100)}%` }}
              />
            ))}
          </div>
          <div className="flex justify-between font-mono text-[9px] uppercase text-mut"><span>Shadows</span><span>Midtones</span><span>Highlights</span></div>
          <div className="grid gap-2 sm:grid-cols-3">
            {[
              { label: "Average luminance", value: `${report.average.toFixed(1)} / 255` },
              { label: "Very dark pixels", value: `${report.shadows.toFixed(1)}%` },
              { label: "Very bright pixels", value: `${report.highlights.toFixed(1)}%` },
            ].map((item) => (
              <div key={item.label} className="rounded-lg border border-edge bg-raise/60 p-3">
                <div className="font-mono text-[9px] uppercase text-mut">{item.label}</div>
                <div className="mt-1.5 font-display text-lg font-medium text-stone-100">{item.value}</div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

type EdgeReport = { original: string; map: string; score: number };

function EdgeMap() {
  const [report, setReport] = useState<EdgeReport | null>(null);
  async function run(file: File) {
    const canvas = toCanvas(await loadImg(file), 360);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser could not inspect image detail");
    const source = context.getImageData(0, 0, canvas.width, canvas.height);
    const width = canvas.width;
    const height = canvas.height;
    const gray = new Float32Array(width * height);
    for (let index = 0; index < source.data.length; index += 4) {
      const red = source.data[index] ?? 0;
      const green = source.data[index + 1] ?? 0;
      const blue = source.data[index + 2] ?? 0;
      gray[index / 4] = red * 0.2126 + green * 0.7152 + blue * 0.0722;
    }
    const edgeImage = context.createImageData(width, height);
    let absoluteTotal = 0;
    let squareTotal = 0;
    let count = 0;
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const position = y * width + x;
        const center = gray[position] ?? 0;
        const response = 4 * center -
          (gray[position - 1] ?? 0) -
          (gray[position + 1] ?? 0) -
          (gray[position - width] ?? 0) -
          (gray[position + width] ?? 0);
        const magnitude = Math.abs(response);
        const pixelIndex = position * 4;
        const visible = Math.min(255, Math.round(magnitude * 3));
        edgeImage.data[pixelIndex] = visible;
        edgeImage.data[pixelIndex + 1] = visible;
        edgeImage.data[pixelIndex + 2] = visible;
        edgeImage.data[pixelIndex + 3] = 255;
        absoluteTotal += magnitude;
        squareTotal += response * response;
        count++;
      }
    }
    context.putImageData(edgeImage, 0, 0);
    const average = count > 0 ? absoluteTotal / count : 0;
    const variance = count > 0 ? squareTotal / count - Math.pow((average * count) / count, 2) : 0;
    setReport({ original: await fileToDataUrl(file, 360, 0.9), map: canvas.toDataURL("image/png"), score: Math.sqrt(Math.max(0, variance)) });
  }

  return (
    <div className="space-y-4">
      <p className="text-[13px] text-stone-400">A local edge map emphasizes boundaries and fine detail. Texture, noise, and compression can also affect the result.</p>
      {!report ? (
        <Drop label="DROP IMAGE TO MAP EDGES" onFile={(file) => void run(file)} />
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            <figure className="min-w-0 space-y-2">
              <img src={report.original} alt="Source image" className="max-h-[420px] w-full rounded-lg border border-edge object-contain" />
              <figcaption className="font-mono text-[9px] uppercase text-mut">Source image</figcaption>
            </figure>
            <figure className="min-w-0 space-y-2">
              <img src={report.map} alt="Grayscale edge response map" className="max-h-[420px] w-full rounded-lg border border-cyan/30 bg-raise object-contain" />
              <figcaption className="font-mono text-[9px] uppercase text-cyan">Edge response map</figcaption>
            </figure>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-edge pt-3">
            <div><span className="font-mono text-[9px] uppercase text-mut">Relative detail response</span><div className="mt-1 font-display text-xl text-stone-100">{report.score.toFixed(2)}</div></div>
            <Button type="button" variant="ghost" size="sm" onClick={() => setReport(null)} className="font-mono text-[10px] text-mut hover:text-cyan">Reset</Button>
          </div>
          <p className="font-mono text-[10px] leading-relaxed text-mut">Compare like-sized images only. This measurement is a clue for review, not proof of focus, editing, or image quality.</p>
        </>
      )}
    </div>
  );
}

function LabPage() {
  const [tool, setTool] = useState<ToolId>("ela");
  const cur = TOOLS.find((t) => t.id === tool);
  if (!cur) return null;
  return (
    <AppShell title="Forensic Lab" breadcrumb="/ lumen.fo / lab">
      <div className="space-y-5">
        <div className="animate-rise">
          <h1 className="font-display text-3xl font-bold tracking-tight text-stone-50">
            Forensic <span className="shimmer-text">Lab</span>
          </h1>
          <p className="mt-1 font-mono text-[11px] text-mut">7 local checks · your selected image stays on this device</p>
        </div>
        <div role="group" aria-label="Forensic tools" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7">
          {TOOLS.map(({ id, name, sub, Icon }, i) => (
            <Button type="button" aria-pressed={tool === id} key={id} onMouseMove={track} onClick={() => setTool(id)} variant="outline"
              className={`spot-card h-auto min-h-[104px] min-w-0 animate-rise flex-col items-start whitespace-normal rounded-lg border bg-panel p-3 text-left sm:p-4 ${tool === id ? "border-cyan/50 ring-1 ring-cyan/30" : "border-edge"}`}
              style={{ animationDelay: `${i * 70}ms` }}>
              <Icon className={`size-5 ${tool === id ? "text-cyan" : "text-amber"}`} strokeWidth={1.75} />
              <div className="mt-2 font-display text-[12px] font-semibold leading-tight text-stone-100 sm:text-[13px]">{name}</div>
              <div className="mt-1 font-mono text-[9px] leading-tight text-mut">{sub}</div>
            </Button>
          ))}
        </div>
        <div key={tool} className="page-enter rounded-xl border border-edge bg-panel/85 p-4 backdrop-blur sm:p-5">
          <div className="mb-3 font-mono text-[11px] uppercase tracking-wide text-cyan">{cur.name}</div>
          {tool === "ela" && <Ela />}
          {tool === "scrub" && <Scrub />}
          {tool === "palette" && <PaletteTool />}
          {tool === "compare" && <Compare />}
          {tool === "profile" && <ImageProfile />}
          {tool === "light" && <LightProfile />}
          {tool === "edges" && <EdgeMap />}
        </div>
      </div>
    </AppShell>
  );
}
