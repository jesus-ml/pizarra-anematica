// Worker de Cloudflare para «Armar con IA».
// Guarda tu llave de Anthropic como secreto (ANTHROPIC_API_KEY) y solo acepta peticiones de tu página.
// La pizarra le manda {prompt, pdf?} y recibe {text} con el JSON de las láminas.

const ORIGEN = "https://jesus-ml.github.io"; // cambia esto si publicas la pizarra en otra dirección
const MODELO = "claude-sonnet-5-5";

export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": origin === ORIGEN ? ORIGEN : "null",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "content-type",
    };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (origin !== ORIGEN || req.method !== "POST") return new Response("No permitido", { status: 403, headers: cors });

    let prompt = "", pdf = "";
    try { ({ prompt, pdf } = await req.json()); } catch { /* cuerpo inválido */ }
    if (typeof prompt !== "string" || !prompt || prompt.length > 60000) {
      return new Response("Prompt inválido", { status: 400, headers: cors });
    }
    // Si viene el PDF (en base64), Claude lo lee completo: texto, fórmulas y figuras.
    const content = [];
    if (typeof pdf === "string" && pdf.length > 100) {
      if (pdf.length > 32e6) return new Response("PDF demasiado grande", { status: 413, headers: cors });
      content.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: pdf } });
    }
    content.push({ type: "text", text: prompt });

    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({ model: MODELO, max_tokens: 16000, messages: [{ role: "user", content }] }),
    });
    if (!r.ok) return new Response("Error de la API: " + r.status, { status: 502, headers: cors });
    const j = await r.json();
    const text = (j.content || []).map((b) => b.text || "").join("");
    return new Response(JSON.stringify({ text }), { headers: { ...cors, "content-type": "application/json" } });
  },
};
