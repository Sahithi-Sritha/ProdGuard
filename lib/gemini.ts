const KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash";

export const geminiEnabled = Boolean(KEY);

/**
 * Grounded explanation via Gemini: the prompt carries ONLY computed facts from the
 * risk engine, so the model phrases the situation — it never invents the numbers.
 * Returns null when no key is configured or the call fails (template fallback takes over).
 */
export async function explainWithGemini(prompt: string): Promise<string | null> {
  if (!KEY) return null;
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": KEY },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 320 },
        }),
      }
    );
    if (!res.ok) return null;
    const j = await res.json();
    const text = j?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text ?? "")
      .join("")
      .trim();
    return text || null;
  } catch {
    return null;
  }
}
