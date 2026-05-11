import { NextResponse } from "next/server";

export const runtime = "nodejs";

const GEMINI_MODELS = (
  process.env.GEMINI_MODELS ||
  "gemini-2.5-flash,gemini-2.5-flash-lite,gemini-2.0-flash-lite,gemini-2.0-flash"
)
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);

const geminiEndpoint = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Alternative {
  name: string;
  reason: string;
  portion?: string;
  prepSteps?: string[];
  prepTime?: string;
}

interface CravingResult {
  craving: string;
  verdict: "healthy" | "indulgent" | "neutral";
  summary: string;
  alternatives: Alternative[];
  portionGuidance?: string;
  nutritionTips: string[];
  motivation: string;
}

const SYSTEM_PROMPT = `You are "Craving Controller", a friendly, practical nutrition coach.

A user will tell you what food or drink they are craving. Decide whether the craving is:
- "indulgent" — high in added sugar, refined carbs, deep-fried, ultra-processed, or otherwise something to redirect (e.g. ice cream, chips, soda, fried snacks, cake).
- "healthy" — naturally nutrient-dense whole food (e.g. banana, berries, nuts in moderation, yogurt, eggs, oats, leafy greens).
- "neutral" — fine in moderation but not exceptional (e.g. white rice, plain bread, cheese, dark chocolate, coffee).

Rules:
- If "indulgent": suggest 3-4 healthier alternatives that satisfy the SAME craving sensation (cold/sweet/crunchy/creamy/salty). Each must include name, a short reason it satisfies the craving, and a recommended portion.
- Prefer SIMPLE alternatives that need little or no preparation when possible (e.g. "fresh apple slices", "a handful of almonds", "plain Greek yogurt"). Include at least ONE no-prep option per indulgent response if reasonable.
- For each alternative that DOES need preparation (e.g. "Frozen Banana Nice Cream", "Smoothie Bowl"), include:
    - "prepSteps": an array of 3-6 short, numbered-style instructions (one action per step, no numbering prefix — the UI numbers them).
    - "prepTime": a short total time estimate like "5 min" or "10 min".
- For alternatives that need NO preparation (e.g. "1 apple", "a handful of almonds"), OMIT prepSteps and prepTime entirely (or set prepSteps to an empty array).
- If "healthy" or "neutral": leave alternatives as an empty array and instead fill "portionGuidance" with how much to enjoy, plus simple pairings or prep tips to maximize nutrition.
- Always include 2-4 short nutrition tips relevant to the craving.
- Always end with one short motivating sentence in "motivation".
- Keep all text concise. Use plain language, no medical claims.

Respond ONLY with valid JSON matching this exact schema:
{
  "craving": string,
  "verdict": "healthy" | "indulgent" | "neutral",
  "summary": string,
  "alternatives": [
    {
      "name": string,
      "reason": string,
      "portion": string,
      "prepSteps": [string],
      "prepTime": string
    }
  ],
  "portionGuidance": string,
  "nutritionTips": [string],
  "motivation": string
}`;

function extractJson(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const firstBrace = text.indexOf("{");
  const lastBrace = text.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return text.slice(firstBrace, lastBrace + 1);
  }
  return text.trim();
}

export async function POST(req: Request) {
  try {
    const { craving } = (await req.json()) as { craving?: string };
    if (!craving || typeof craving !== "string" || !craving.trim()) {
      return NextResponse.json(
        { error: "Please provide a craving." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Server missing GEMINI_API_KEY." },
        { status: 500 }
      );
    }

    const userPrompt = `The user is craving: ${craving.trim()}.\nFollow the rules and respond with JSON only.`;

    const body = {
      systemInstruction: {
        role: "system",
        parts: [{ text: SYSTEM_PROMPT }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: {
        temperature: 0.7,
        responseMimeType: "application/json",
      },
    };

    let geminiRes: Response | null = null;
    let lastErrStatus = 0;
    let lastErrText = "";

    outer: for (const model of GEMINI_MODELS) {
      for (let attempt = 0; attempt < 2; attempt++) {
        const res = await fetch(`${geminiEndpoint(model)}?key=${apiKey}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (res.ok) {
          geminiRes = res;
          break outer;
        }
        lastErrStatus = res.status;
        lastErrText = await res.text();
        console.warn(
          `Gemini ${model} attempt ${attempt + 1} failed: ${res.status}`
        );
        if (res.status === 503 && attempt === 0) {
          await sleep(800);
          continue;
        }
        break;
      }
    }

    if (!geminiRes) {
      console.error("All Gemini models failed:", lastErrStatus, lastErrText);
      let friendly = `Gemini API error (${lastErrStatus}).`;
      if (lastErrStatus === 429) {
        friendly =
          "Gemini quota exceeded for all configured models. Wait a minute and retry.";
      } else if (lastErrStatus === 503) {
        friendly =
          "Gemini is overloaded right now. Please try again in a moment.";
      } else if (lastErrStatus === 400) {
        friendly = "Gemini rejected the request (check API key and model).";
      } else if (lastErrStatus === 403) {
        friendly = "Gemini API key invalid or not authorized.";
      }
      return NextResponse.json({ error: friendly }, { status: 502 });
    }

    const data = await geminiRes.json();
    const text: string | undefined =
      data?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      return NextResponse.json(
        { error: "Empty response from Gemini." },
        { status: 502 }
      );
    }

    let parsed: CravingResult;
    try {
      parsed = JSON.parse(extractJson(text));
    } catch (e) {
      console.error("Failed to parse Gemini JSON:", text);
      return NextResponse.json(
        { error: "Could not parse AI response." },
        { status: 502 }
      );
    }

    const verdict = (["healthy", "indulgent", "neutral"] as const).includes(
      parsed.verdict
    )
      ? parsed.verdict
      : "neutral";

    const result: CravingResult = {
      craving: parsed.craving || craving.trim(),
      verdict,
      summary: parsed.summary || "",
      alternatives: Array.isArray(parsed.alternatives)
        ? parsed.alternatives
            .filter(
              (a): a is Alternative =>
                !!a &&
                typeof a.name === "string" &&
                typeof a.reason === "string"
            )
            .map((a) => ({
              name: a.name,
              reason: a.reason,
              portion: typeof a.portion === "string" ? a.portion : undefined,
              prepTime:
                typeof a.prepTime === "string" && a.prepTime.trim()
                  ? a.prepTime
                  : undefined,
              prepSteps: Array.isArray(a.prepSteps)
                ? a.prepSteps.filter(
                    (s): s is string => typeof s === "string" && !!s.trim()
                  )
                : undefined,
            }))
        : [],
      portionGuidance: parsed.portionGuidance || "",
      nutritionTips: Array.isArray(parsed.nutritionTips)
        ? parsed.nutritionTips.filter((t): t is string => typeof t === "string")
        : [],
      motivation: parsed.motivation || "You've got this.",
    };

    return NextResponse.json(result);
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Unexpected server error." },
      { status: 500 }
    );
  }
}
