// The ONLY file that talks to an AI provider.
// To switch to Gemini, rewrite `askModel` below using Google's API and keep the
// same signature: take a system prompt + user message, return the reply text.
import Anthropic from "@anthropic-ai/sdk";

const DEFAULT_MODEL = "claude-haiku-5-5"; // fast + cheap; override with ANTHROPIC_MODEL

export class LlmNotConfiguredError extends Error {}

export async function askModel(system: string, user: string, maxTokens = 2000): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new LlmNotConfiguredError("ANTHROPIC_API_KEY is not set");

  const client = new Anthropic({ apiKey });
  const message = await client.messages.create({
    model: process.env.ANTHROPIC_MODEL || DEFAULT_MODEL,
    max_tokens: maxTokens,
    system,
    messages: [{ role: "user", content: user }],
  });

  // The reply can contain several blocks; we only want the text ones.
  return message.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}

/** Pulls the first {...} JSON object out of a reply (models sometimes wrap it in ```json). */
export function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("No JSON object in reply");
  return JSON.parse(text.slice(start, end + 1));
}
