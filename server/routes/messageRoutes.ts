import { Router } from 'express';
import {
  ensureThreadForPet,
  HttpError,
  listMessageThreads,
  markThreadAsRead,
  sendQuickPetMessage,
  sendThreadMessage,
} from '../services/adoptionService';
import { asyncHandler } from './helpers';

export const messageRouter = Router();

messageRouter.get(
  '/messages/threads',
  asyncHandler(async (req, res) => {
    const threads = await listMessageThreads(req.authUserId);
    res.json({ threads });
  })
);

messageRouter.post(
  '/messages/threads/ensure',
  asyncHandler(async (req, res) => {
    const { petId } = req.body as { petId?: string };
    if (!petId) {
      throw new HttpError(400, '缺少宠物 ID');
    }
    const thread = await ensureThreadForPet(req.authUserId, petId);
    res.json({ thread });
  })
);

messageRouter.post(
  '/messages/threads/:id/read',
  asyncHandler(async (req, res) => {
    await markThreadAsRead(req.authUserId, String(req.params.id));
    res.json({ ok: true });
  })
);

messageRouter.post(
  '/messages/threads/:id/messages',
  asyncHandler(async (req, res) => {
    const { content } = req.body as { content?: string };
    const result = await sendThreadMessage(req.authUserId, String(req.params.id), content || '');
    res.status(201).json(result);
  })
);

messageRouter.post(
  '/messages/pet/:petId',
  asyncHandler(async (req, res) => {
    const { content } = req.body as { content?: string };
    const result = await sendQuickPetMessage(req.authUserId, String(req.params.petId), content || '');
    res.status(201).json(result);
  })
);
