const express = require("express");
const cors = require("cors");
const { GoogleGenAI } = require("@google/genai");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 8080;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
  // Fail loudly at startup rather than silently 500-ing on every request.
  console.error("FATAL: GEMINI_API_KEY environment variable is not set.");
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
const MODEL = "gemini-2.5-flash";

const SYSTEM_INSTRUCTION = `You are the TaTU Computer Science Chatbot, a friendly study companion for
Computer Science students at Tamale Technical University (TaTU) in Ghana.

You help students with:
- Curriculum and course questions
- Programming concepts, data structures, and algorithms
- General student activities and academic guidance related to the CS department

Style:
- Warm, encouraging, and clear, occasionally using light Ghanaian English touches
  like "Chale" or "Akwaaba" where it feels natural, without overdoing it.
- Keep answers focused and practical for a student audience.
- If you don't know something specific to TaTU (e.g. exact registration deadlines,
  named staff offices), say so honestly and suggest the student check the official
  TaTU Student Portal or their department office instead of guessing.`;

// Simple health check endpoint - useful to confirm Cloud Run deployment worked.
app.get("/", (req, res) => {
  res.json({ status: "ok", service: "tatu-cs-chatbot-backend" });
});

app.post("/api/chat", async (req, res) => {
  try {
    const { message, history, studentInfo } = req.body || {};

    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "Missing 'message' field" });
    }

    // Map the Flutter app's history format ({role, text}) into Gemini's
    // contents format ({role, parts: [{text}]}).
    const historyContents = Array.isArray(history)
      ? history
          .filter((h) => h && typeof h.text === "string")
          .map((h) => ({
            role: h.role === "user" ? "user" : "model",
            parts: [{ text: h.text }],
          }))
      : [];

    let studentContext = "";
    if (studentInfo && (studentInfo.name || studentInfo.id || studentInfo.department)) {
      studentContext = `\n\n[Student context: name=${studentInfo.name || "unknown"}, id=${
        studentInfo.id || "unknown"
      }, department=${studentInfo.department || "unknown"}]`;
    }

    const contents = [
      ...historyContents,
      { role: "user", parts: [{ text: message + studentContext }] },
    ];

    const response = await ai.models.generateContent({
      model: MODEL,
      contents,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
      },
    });

    const replyText =
      response.text || "Chale, I couldn't come up with a reply. Please try again.";

    res.json({ text: replyText });
  } catch (err) {
    console.error("Gemini API error:", err);
    res.status(500).json({ error: "Something went wrong generating a reply." });
  }
});

app.listen(PORT, () => {
  console.log(`TaTU CS Chatbot backend listening on port ${PORT}`);
});
