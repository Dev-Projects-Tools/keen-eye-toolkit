import { createFileRoute } from "@tanstack/react-router";

const SYSTEM = `You are an OSINT image investigator working from open-source reasoning only.
Given an image (and optionally its EXIF metadata), infer as much verifiable-looking intelligence as possible.
Never claim certainty you don't have — always attach a confidence value between 0 and 1.
Do not identify private individuals by name. Focus on places, objects, text, languages, signage, vehicles, architecture, vegetation, infrastructure, time of day and season.
Return ONLY a JSON object (no markdown fences) with this exact shape:
{
 "summary": "2-4 sentence investigative summary",
 "location": {"guess": "most likely place, as specific as evidence allows", "region": "country or region", "confidence": 0.0, "reasoning": "what visual evidence supports it", "coordinates": "approx lat,long or empty string"},
 "objects": [{"label": "object", "confidence": 0.0, "note": "why it matters"}],
 "textFound": ["any legible text, signage or numbers"],
 "timeEstimate": {"timeOfDay": "", "season": "", "eraOrYear": "", "confidence": 0.0},
 "leads": ["concrete next investigative steps an analyst should take"],
 "searchTerms": ["6-10 strong reverse-search / web-search queries for this image"],
 "risks": ["caveats, spoofing risks or things that could mislead"]
}`;

export const Route = createFileRoute("/api/osint")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key = process.env["LOVABLE_API_KEY"];
        if (!key) return new Response("Missing LOVABLE_API_KEY", { status: 500 });

        const body = (await request.json()) as {
          image: string;
          exif?: string;
          notes?: string;
        };
        const { image, exif, notes } = body;
        if (!image) return new Response("Missing image", { status: 400 });

        const mode = (body as { mode?: string }).mode === "rigorous" ? "rigorous" : "standard";
        const ask = async (text: string, sys: string) => {
          const up = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
            body: JSON.stringify({
              model: "google/gemini-3.8-flash",
              messages: [
                { role: "system", content: sys },
                { role: "user", content: [{ type: "text", text }, { type: "image_url", image_url: { url: image } }] },
              ],
            }),
          });
          if (!up.ok) throw new Response((await up.text()) || "Investigation failed", { status: up.status });
          const j = (await up.json()) as { choices?: Array<{ message?: { content?: string } }> };
          const raw = j.choices?.[0]?.message?.content ?? "";
          const cleaned = raw.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
          try { return JSON.parse(cleaned) as Record<string, unknown>; } catch { return { summary: cleaned || "No result returned." }; }
        };
        const base = `Investigate this image.\nEXIF metadata:\n${exif || "none available"}\n\nAnalyst notes: ${notes || "none"}`;
        let parsed: Record<string, unknown>;
        try {
          parsed = await ask(base, SYSTEM);
          if (mode === "rigorous") {
            const trail: Array<{ pass: number; focus: string; finding: string; confidence: number }> = [];
            for (let pass = 2; pass <= 4; pass++) {
              const conf = Number((parsed["location"] as { confidence?: number } | undefined)?.confidence ?? 0);
              if (conf >= 0.85) break;
              parsed = await ask(
                `${base}\n\nPrevious findings (pass ${pass - 1}):\n${JSON.stringify(parsed)}\n\nRIGOROUS PASS ${pass}: You are not allowed to tell the analyst to search anything. Do the work yourself. Re-examine the image zone by zone (corners, background, ground, sky, reflections, small text, plates, signage, power poles, road markings, vegetation, architecture, shadows/sun angle). Use your own world knowledge to cross-reference every clue and narrow the location as far as possible. Return the same JSON shape, refined, plus "clue": {"focus": "what you examined this pass", "finding": "what it revealed"}. In "leads" write conclusions you reached, not instructions.`,
                SYSTEM,
              );
              const c = (parsed["clue"] as { focus?: string; finding?: string } | undefined) ?? {};
              trail.push({ pass, focus: c.focus ?? "", finding: c.finding ?? "", confidence: Number((parsed["location"] as { confidence?: number } | undefined)?.confidence ?? 0) });
            }
            parsed["trail"] = trail;
          }
        } catch (e) {
          if (e instanceof Response) return e;
          throw e;
        }

        return new Response(JSON.stringify(parsed), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
