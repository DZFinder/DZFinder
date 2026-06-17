/**
 * Transcription and Meeting Summary API Routes
 * 
 * Provides:
 * - POST /api/transcribe - Audio to text transcription (via OpenAI Whisper or Azure)
 * - POST /api/meeting/summarize - Generate structured meeting summary from transcript
 */

import express, { Request, Response } from 'express';
import multer, { FileFilterCallback } from 'multer';
import { ProxyProvider } from '@agentix/inference';

// Default max output tokens for meeting summarization
const DEFAULT_MAX_OUTPUT_TOKENS = 4096;

const router = express.Router();

// Configure multer for audio file uploads (max 25MB for audio)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB max
  },
  fileFilter: (_req: Request, file: Express.Multer.File, cb: FileFilterCallback) => {
    const allowedMimes = [
      'audio/webm',
      'audio/mp4',
      'audio/mpeg',
      'audio/mp3',
      'audio/wav',
      'audio/ogg',
      'audio/flac',
      'audio/m4a',
    ];
    if (allowedMimes.includes(file.mimetype) || file.mimetype.startsWith('audio/')) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported audio format: ${file.mimetype}`));
    }
  },
});

// Lazy provider initialization
let providerInstance: ProxyProvider | null = null;

async function getProvider(): Promise<ProxyProvider> {
  if (providerInstance) return providerInstance;

  const endpoint = process.env.LLM__API_BASE ? `${process.env.LLM__API_BASE}/v1` : undefined;
  const apiKey = process.env.LLM__API_KEY;
  
  if (!endpoint) throw new Error('LLM__API_BASE env var is required');
  if (!apiKey) throw new Error('LLM__API_KEY env var is required');

  providerInstance = new ProxyProvider({
    id: 'transcribe-provider',
    endpointUrl: endpoint,
    apiKey: apiKey,
    modelName: process.env.LLM__MODEL || 'claude-opus-4-5',
  });

  await providerInstance.load({ backend: 'proxy', modelId: process.env.LLM__MODEL || 'claude-opus-4-5', dtype: 'cloud' }).catch((e: any) => 
    console.warn('Provider load warning:', e)
  );

  return providerInstance;
}

/**
 * POST /api/transcribe
 * 
 * Transcribe audio file to text using OpenAI Whisper API
 * 
 * Body: multipart/form-data with 'audio' file field
 * Response: { text: string, duration?: number }
 */
router.post('/', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file provided' });
    }

    console.log('[Transcribe] Received audio:', {
      mimetype: req.file.mimetype,
      size: req.file.size,
      originalname: req.file.originalname,
    });

    // Use OpenAI Whisper API for transcription
    const whisperEndpoint = process.env.WHISPER_API_ENDPOINT || 
      process.env.LLM__API_BASE?.replace('/v1', '') + '/v1/audio/transcriptions';
    const apiKey = process.env.WHISPER_API_KEY || process.env.LLM__API_KEY;

    if (!whisperEndpoint || !apiKey) {
      throw new Error('Whisper API endpoint or API key not configured');
    }

    // Prepare form data for Whisper API
    const formData = new FormData();
    // Convert Buffer to Uint8Array for Blob compatibility
    const audioBlob = new Blob([new Uint8Array(req.file.buffer)], { type: req.file.mimetype });
    
    // Determine file extension from mimetype
    const extMap: Record<string, string> = {
      'audio/webm': 'webm',
      'audio/mp4': 'mp4',
      'audio/mpeg': 'mp3',
      'audio/mp3': 'mp3',
      'audio/wav': 'wav',
      'audio/ogg': 'ogg',
      'audio/flac': 'flac',
      'audio/m4a': 'm4a',
    };
    const ext = extMap[req.file.mimetype] || 'webm';
    
    formData.append('file', audioBlob, `audio.${ext}`);
    formData.append('model', process.env.WHISPER_MODEL || 'whisper-1');
    formData.append('response_format', 'json');
    formData.append('language', 'en'); // Can be made configurable

    const response = await fetch(whisperEndpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[Transcribe] Whisper API error:', errorText);
      throw new Error(`Transcription failed: ${response.status} - ${errorText}`);
    }

    const result = await response.json() as { text: string; duration?: number };
    
    console.log('[Transcribe] Success:', {
      textLength: result.text?.length,
      duration: result.duration,
    });

    res.json({
      text: result.text || '',
      duration: result.duration,
    });
  } catch (err: any) {
    console.error('[Transcribe] Error:', err);
    res.status(500).json({ error: err.message || 'Transcription failed' });
  }
});

/**
 * POST /api/meeting/summarize
 * 
 * Generate a structured meeting summary from a transcript
 * 
 * Body: { transcript: string, duration: number, modelId?: string }
 * Response: { summary: MeetingSummary }
 */
router.post('/meeting/summarize', async (req, res) => {
  try {
    const { transcript, duration, modelId: requestedModelId } = req.body;

    if (!transcript || typeof transcript !== 'string') {
      return res.status(400).json({ error: 'Transcript is required' });
    }

    if (transcript.length < 50) {
      return res.status(400).json({ 
        error: 'Transcript too short for meaningful summary' 
      });
    }

    // Use the requested model if provided, otherwise fall back to default
    const modelId = requestedModelId || process.env.LLM__MODEL || 'claude-opus-4-5';

    console.log('[Meeting Summary] Processing transcript:', {
      length: transcript.length,
      duration,
      modelId,
      preview: transcript.slice(0, 100),
    });

    const provider = await getProvider();

    const systemPrompt = `You are a professional meeting note-taker. Analyze the following meeting transcript and extract a structured summary.

Your response MUST be valid JSON with exactly this structure:
{
  "discussionPoints": ["point 1", "point 2", ...],
  "decisions": ["decision 1", "decision 2", ...],
  "actionItems": [
    {"task": "task description", "assignee": "person name or null", "deadline": "deadline or null"},
    ...
  ],
  "nextSteps": ["step 1", "step 2", ...],
  "keyTakeaways": "A 2-3 sentence executive summary of the meeting"
}

Guidelines:
- Extract ALL substantive discussion points, not just the main ones
- Decisions should be concrete outcomes agreed upon
- Action items should include WHO is responsible if mentioned, and WHEN if a deadline was given
- Next steps are future actions or follow-ups mentioned
- Key takeaways should be a brief executive summary
- If certain sections have no content, use empty arrays or appropriate defaults
- Do NOT include pleasantries, small talk, or off-topic discussion
- Focus on business/work content

Respond with ONLY the JSON object, no markdown code blocks or additional text.`;

    const userPrompt = `Meeting transcript (${Math.round((duration || 0) / 60)} minutes):

${transcript}`;

    // Stream the response and collect it
    let fullResponse = '';
    
    for await (const token of provider.generate({
      messages: [
        { id: 'sys-1', role: 'system', content: systemPrompt, timestamp: Date.now() },
        { id: 'user-1', role: 'user', content: userPrompt, timestamp: Date.now() + 1 },
      ],
      config: {
        max_new_tokens: DEFAULT_MAX_OUTPUT_TOKENS,
        temperature: 0.3, // Lower temperature for structured output
        top_p: 0.9,
        top_k: 50,
        repetition_penalty: 1.1,
        do_sample: true,
      },
    })) {
      if (token.text) {
        fullResponse += token.text;
      }
    }

    // Parse the JSON response
    let summary;
    try {
      // Clean up potential markdown code blocks
      let jsonStr = fullResponse.trim();
      if (jsonStr.startsWith('```json')) {
        jsonStr = jsonStr.slice(7);
      }
      if (jsonStr.startsWith('```')) {
        jsonStr = jsonStr.slice(3);
      }
      if (jsonStr.endsWith('```')) {
        jsonStr = jsonStr.slice(0, -3);
      }
      jsonStr = jsonStr.trim();

      summary = JSON.parse(jsonStr);
    } catch (parseErr) {
      console.error('[Meeting Summary] JSON parse error:', parseErr);
      console.error('[Meeting Summary] Raw response:', fullResponse);
      
      // Fallback: create basic summary structure
      summary = {
        discussionPoints: ['Unable to parse detailed points - please review transcript'],
        decisions: [],
        actionItems: [],
        nextSteps: [],
        keyTakeaways: fullResponse.slice(0, 500),
      };
    }

    // Validate and normalize the summary structure
    const normalizedSummary = {
      discussionPoints: Array.isArray(summary.discussionPoints) ? summary.discussionPoints : [],
      decisions: Array.isArray(summary.decisions) ? summary.decisions : [],
      actionItems: Array.isArray(summary.actionItems) 
        ? summary.actionItems.map((item: any) => ({
            task: item.task || item.description || String(item),
            assignee: item.assignee || null,
            deadline: item.deadline || item.due || null,
          }))
        : [],
      nextSteps: Array.isArray(summary.nextSteps) ? summary.nextSteps : [],
      keyTakeaways: typeof summary.keyTakeaways === 'string' 
        ? summary.keyTakeaways 
        : 'Meeting summary generated successfully.',
    };

    console.log('[Meeting Summary] Generated:', {
      discussionPoints: normalizedSummary.discussionPoints.length,
      decisions: normalizedSummary.decisions.length,
      actionItems: normalizedSummary.actionItems.length,
      nextSteps: normalizedSummary.nextSteps.length,
    });

    res.json({ summary: normalizedSummary });
  } catch (err: any) {
    console.error('[Meeting Summary] Error:', err);
    res.status(500).json({ error: err.message || 'Failed to generate summary' });
  }
});

export default router;
