import { Router } from 'express';
import { asyncHandler, httpError } from '../utils/http.js';
import { authenticate, resolveOrgId } from '../middleware/auth.js';
import { processAssistantChat } from '../services/aiAssistant.js';

const router = Router();

router.use(authenticate);

router.get(
  '/status',
  asyncHandler(async (_req, res) => {
    res.json({
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      mode: process.env.GEMINI_API_KEY ? 'gemini' : 'local',
      model: process.env.GEMINI_API_KEY ? process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite' : 'built-in',
    });
  })
);

router.post(
  '/chat',
  asyncHandler(async (req, res) => {
    const message = String(req.body?.message || '').trim();
    if (!message) {
      throw httpError(400, 'Message is required');
    }

    const orgId = resolveOrgId(req);
    const result = await processAssistantChat({
      message,
      user: req.user,
      orgId,
    });

    res.json(result);
  })
);

export default router;
