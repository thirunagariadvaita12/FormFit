// POST /api/tts  { text: string }  →  audio/mpeg
// Runs on the server (Vercel function, or the Vite dev server locally) so the
// ElevenLabs key never reaches the browser. If the key is missing or ElevenLabs
// fails, it returns an error and the app falls back to the browser's own voice.
//
// Kept self-contained (no imports from other project files) because Vercel
// compiles each /api file on its own.

const MAX_CHARS = 200; // coach lines are short; this stops anyone burning our credits

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "POST") return json({ error: "Use POST" }, 405);

    const apiKey = process.env.ELEVENLABS_API_KEY;
    const voiceId = process.env.ELEVENLABS_VOICE_ID;
    if (!apiKey || !voiceId) return json({ error: "TTS not configured" }, 503);

    let text = "";
    try {
      const body = (await request.json()) as { text?: unknown };
      text = typeof body.text === "string" ? body.text.trim() : "";
    } catch {
      return json({ error: "Body must be JSON" }, 400);
    }
    if (!text || text.length > MAX_CHARS) return json({ error: "text must be 1–200 characters" }, 400);

    let res: Response;
    try {
      res = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
        {
          method: "POST",
          headers: { "xi-api-key": apiKey, "Content-Type": "application/json", Accept: "audio/mpeg" },
          // Flash is ElevenLabs' low-latency model: best for short live coaching lines.
          body: JSON.stringify({ text, model_id: "eleven_flash_v2_5" }),
        },
      );
    } catch (err) {
      console.error("[tts] Couldn't reach ElevenLabs", err);
      return json({ error: "TTS provider unreachable" }, 502);
    }
    if (!res.ok) {
      console.error("[tts] ElevenLabs error", res.status, await res.text().catch(() => ""));
      return json({ error: "TTS provider failed" }, 502);
    }

    return new Response(res.body, {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=86400" },
    });
  },
};

function json(data: unknown, status: number) {
  return Response.json(data, { status });
}
