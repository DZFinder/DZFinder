import express from "express";

const router = express.Router();

interface LazyOrchestrator {
  getOrchestrator(): Promise<any>;
}

let _harness: LazyOrchestrator | null = null;

export function setRunsHarness(harness: LazyOrchestrator): void {
  _harness = harness;
}

router.post("/", async (req, res) => {
  const { messages, config } = req.body;

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "messages (non-empty array) is required" });
  }

  if (!_harness) {
    return res.status(503).json({ error: "Orchestrator not initialized" });
  }

  try {
    const orchestrator = await _harness.getOrchestrator();

    const mappedMessages = messages.map((m: any, i: number) => {
      const msg: any = {
        id: `run-${Date.now()}-${i}`,
        role: m.role,
        content: typeof m.content === "string" ? m.content : (Array.isArray(m.content) ? m.content : JSON.stringify(m.content)),
        timestamp: Date.now() + i,
      };

      if (typeof m.content !== "string" && Array.isArray(m.content)) {
        const textParts = m.content
          .filter((p: any) => p.type === "text" && p.text)
          .map((p: any) => p.text);
        const imageParts = m.content
          .filter((p: any) => p.type === "image_url" && p.image_url?.url);

        if (imageParts.length > 0) {
          msg.image = imageParts[0].image_url.url;
        }

        const docMarker = textParts.find((t: string) => t.includes("[Document:"));
        if (docMarker) {
          const docText = textParts.join("\n\n");
          msg.documentText = docText;
          msg.content = docText;
        } else if (textParts.length > 0) {
          msg.content = textParts.join("\n\n");
        }
      } else if (typeof m.content === "string") {
        const docMatch = m.content.match(/\[Document:\s*[^\]]+\]/);
        if (docMatch) {
          msg.documentText = m.content;
        }
      }

      return msg;
    });

    const stream = orchestrator.orchestrate({
      messages: mappedMessages,
      config: {
        max_new_tokens: config?.max_new_tokens ?? 4096,
        temperature: config?.temperature ?? 0.7,
        top_p: config?.top_p ?? 0.9,
        top_k: config?.top_k ?? 50,
        repetition_penalty: config?.repetition_penalty ?? 1.1,
        do_sample: config?.do_sample ?? true,
      },
      signal: undefined,
    });

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    let fullOutput = "";
    for await (const token of stream) {
      if (token.text) {
        fullOutput += token.text;
        res.write(`data: ${JSON.stringify({ text: token.text })}\n\n`);
      }
    }

    res.write("data: [DONE]\n\n");
    res.end();
  } catch (err: any) {
    if (res.headersSent) {
      res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
      res.end();
    } else {
      res.status(500).json({ error: err.message ?? "Run failed" });
    }
  }
});

export default router;
