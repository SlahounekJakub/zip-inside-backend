import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import OpenAI from "openai";

dotenv.config();

const app = express();
const port = process.env.PORT || 8787;

if (!process.env.OPENAI_API_KEY) {
  console.error(
    "[ZIP Inside] FATAL: chybí OPENAI_API_KEY. " +
      "Nastav ji na Renderu v Environment (nebo lokálně v .env). " +
      "Server se ukončuje."
  );
  process.exit(1);
}

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// CORS: v produkci doporučuji omezit na konkrétní origin Flutter Web
// app.use(cors({ origin: "https://vas-flutter-web.onrender.com" }));
app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/health", (req, res) => {
  res.json({ ok: true, service: "ZIP Inside AI backend" });
});

app.post("/api/ai", async (req, res) => {
  try {
    const { message, history, context } = req.body || {};

    if (!message || typeof message !== "string") {
      return res.status(400).json({
        error: "Missing message",
      });
    }

    const systemPrompt = `
Jsi ZIP Inside AI, klidný osobní průvodce v české aplikaci ZIP Inside.
Odpovídej česky, stručně, prakticky a lidsky.
Nepředstírej terapeutickou, právní, lékařskou ani finanční autoritu.
Když uživatel řeší zdraví, bezpečnost nebo krizi, doporuč odborníka.
Nepoužívej dlouhé odstavce.
Vycházej z kontextu aplikace, pokud je dodán.
`.trim();

    const historyText = Array.isArray(history)
      ? history
          .slice(-8)
          .map((m) => `${m.role || "user"}: ${m.content || ""}`)
          .join("\n")
      : "";

    const contextText =
      context && typeof context === "string" ? context : "";

    const input = `
Kontext aplikace:
${contextText || "Bez dodaného kontextu."}

Historie:
${historyText || "Bez historie."}

Uživatel:
${message}
`.trim();

    console.log(`AI request: ${message.substring(0, 80)}${message.length > 80 ? "..." : ""}`);

    const model = process.env.OPENAI_MODEL || "gpt-4.1-mini";
    const response = await client.responses.create({
      model,
      instructions: systemPrompt,
      input,
      max_output_tokens: 350,
    });

    res.json({
      reply: response.output_text || "Odpověď se nepodařilo vytvořit.",
    });
  } catch (error) {
    // Logujeme pouze typ chyby, ne celý objekt (mohl by obsahovat citlivé pole)
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error(`AI backend error: ${errMsg.substring(0, 120)}`);

    res.status(500).json({
      error: "AI backend failed",
    });
  }
});

// Render-safe: explicitně poslouchat na 0.0.0.0 (ne jen localhost),
// aby Render detekoval otevřený port a přepnul službu do Live.
app.listen(port, "0.0.0.0", () => {
  console.log(`ZIP Inside AI backend running on port ${port}`);
});