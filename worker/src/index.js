// Small helper server for Halowell Ducks. It holds the AI API key so the phone never does.
// One job: turn facts the app already gathered into plain words. It is told never to add facts.
// Works with an OpenAI key (OPENAI_API_KEY) or an Anthropic key (ANTHROPIC_API_KEY); OpenAI is used if both are set.
import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";

const SYSTEM = `You write short notes for a duck hunter in Arkansas and his hunting buddies.
Use only the facts you are given. Do not add numbers, places, species, forecasts or advice that are not in the facts.
Keep every number exactly as given. Say "outlook", never "prediction", and do not sound more certain than the facts.
Plain, friendly words a busy hunter can read in 20 seconds. No headings, no bullet symbols, no emoji.`;

const TASKS = {
  briefing: "Reword this morning briefing so it reads naturally as a text message to hunting buddies. Keep every fact, including the closing line that it is an outlook, not a promise. Under 130 words.",
  outlook: "Explain in 3 to 5 sentences why the migration pressure score is what it is, naming which parts pushed it up or held it down. Mention the past-winters comparison only if it is in the facts, and say plainly how strong or weak that link is."
};

const cors = env => ({
  "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-App-Code",
  "Vary": "Origin"
});
const json = (env, status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...cors(env) } });

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { headers: cors(env) });
    const url = new URL(req.url);
    if (req.method !== "POST" || url.pathname !== "/v1/write") return json(env, 404, { error: "not found" });
    if (req.headers.get("Origin") !== env.ALLOWED_ORIGIN) return json(env, 403, { error: "wrong site" });
    if (!env.APP_CODE || req.headers.get("X-App-Code") !== env.APP_CODE) return json(env, 401, { error: "wrong access code" });

    let body;
    try { body = await req.json(); } catch { return json(env, 400, { error: "bad request" }); }
    const task = TASKS[body && body.kind];
    const facts = typeof body.facts === "string" ? body.facts.slice(0, 4000) : "";
    if (!task || !facts) return json(env, 400, { error: "bad request" });

    const prompt = `${task}\n\nFacts:\n${facts}`;
    try {
      const text = env.OPENAI_API_KEY ? await viaOpenAI(env, prompt) : await viaClaude(env, prompt);
      if (!text) return json(env, 502, { error: "empty answer" });
      return json(env, 200, { text });
    } catch (e) {
      if (e.status === 429) return json(env, 429, { error: "busy, try again in a minute" });
      if (e.status === 401) return json(env, 500, { error: "helper API key is not set up" });
      if (e.status) return json(env, 502, { error: `AI service error ${e.status}` });
      return json(env, 502, { error: e.message === "declined" ? "the AI declined" : "could not reach the AI service" });
    }
  }
};

async function viaOpenAI(env, prompt) {
  const client = new OpenAI({ apiKey: env.OPENAI_API_KEY });
  const r = await client.responses.create({
    model: env.OPENAI_MODEL || "gpt-6-luna",
    instructions: SYSTEM,
    input: prompt,
    max_output_tokens: 2000
  });
  return (r.output_text || "").trim();
}

async function viaClaude(env, prompt) {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const msg = await client.beta.messages.create({
    model: "claude-opus-5-5",
    max_tokens: 2000,
    output_config: { effort: "low" },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SYSTEM,
    messages: [{ role: "user", content: prompt }]
  });
  if (msg.stop_reason === "refusal") throw new Error("declined");
  return msg.content.filter(b => b.type === "text").map(b => b.text).join("").trim();
}
