import express from 'express';
import { KnowledgeBaseService, progressEmitter, IndexerService } from '../services/knowledgeBase';

const router = express.Router();

// Get all KB directories (legacy)
router.get('/directories', async (req, res) => {
  const dirs = await KnowledgeBaseService.getDirectories();
  res.json({ directories: dirs });
});

// Get full recursive folder tree (skips output dirs like trees/)
router.get('/tree', async (req, res) => {
  const tree = await KnowledgeBaseService.getTree();
  res.json({ tree });
});

// Create a new KB folder
router.post('/directories', async (req, res) => {
  const { folderName, keywords, sourceLocation } = req.body;
  if (!folderName) {
    return res.status(400).json({ error: 'Folder name is required' });
  }
  const result = await KnowledgeBaseService.createDirectory(folderName, keywords || [], sourceLocation);
  res.json(result);
});

// Trigger processing by relative path (e.g. "User_manuels/Maccor")
router.post('/process', async (req, res) => {
  const { relativePath } = req.body;
  if (!relativePath) return res.status(400).json({ error: 'relativePath is required' });
  KnowledgeBaseService.processDirectory(relativePath);
  res.json({ message: `Processing started for ${relativePath}` });
});

// Legacy: trigger processing for a top-level folder name
router.post('/process/:folderName', async (req, res) => {
  const { folderName } = req.params;
  KnowledgeBaseService.processDirectory(folderName);
  res.json({ message: `Processing started for ${folderName}` });
});

// Get current status
router.get('/status/:folderName', async (req, res) => {
  const state = await KnowledgeBaseService.getState(req.params.folderName);
  res.json(state);
});

// Server-Sent Events (SSE) endpoint for real-time progress updates
router.get('/progress', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const onProgress = (data: any) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  progressEmitter.on('progress', onProgress);

  req.on('close', () => {
    progressEmitter.removeListener('progress', onProgress);
    res.end();
  });
});

// Vector indexer (CocoIndex) control
router.post('/index/start', (req, res) => {
  const result = IndexerService.start();
  res.status(result.ok ? 200 : 409).json(result);
});

router.post('/index/stop', (req, res) => {
  const result = IndexerService.stop();
  res.json(result);
});

router.get('/index/status', (req, res) => {
  res.json(IndexerService.getStatus());
});

export default router;
