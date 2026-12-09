// backend/src/routes/ai.js
import { GoogleGenAI } from "@google/genai";
import { Router } from "express";
import requireLogin from "../middleware/auth.js";

const router = Router();
router.use(requireLogin);
const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

router.post("/analyse", async (req, res) => {
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";

  if (!text) {
    return res.status(400).json({ message: "Enter some text to analyse." });
  }

  if (text.length > 10000) {
    return res.status(400).json({ message: "Text must be under 10,000 characters." });
  }

  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({ message: "Gemini is not configured on the server." });
  }

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const result = await ai.models.generateContent({
      model,
      contents: `Analyse this text. Give a short, clear summary and useful suggestions:\n\n${text}`,
    });

    return res.json({ analysis: result.text || "Gemini returned no analysis." });
  } catch (error) {
    console.error("AI analysis error:", error.message);
    return res.status(502).json({ message: "Gemini could not analyse the text. Check the API key and model name." });
  }
});

export default router;
