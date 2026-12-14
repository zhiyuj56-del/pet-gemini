import { Router } from 'express';
import {
  bookMeeting,
  completeAdoption,
  confirmMeeting,
  HttpError,
  listApplications,
  listFavoriteIds,
  submitApplication,
  toggleFavorite,
  withdrawApplication,
} from '../services/adoptionService';
import { asyncHandler } from './helpers';

export const adoptionRouter = Router();

// Favorites
adoptionRouter.get(
  '/favorites',
  asyncHandler(async (req, res) => {
    const favoriteIds = await listFavoriteIds(req.authUserId);
    res.json({ favoriteIds });
  })
);

adoptionRouter.post(
  '/favorites/toggle',
  asyncHandler(async (req, res) => {
    const { petId } = req.body as { petId?: string };
    if (!petId) {
      throw new HttpError(400, '缺少宠物 ID');
    }
    const result = await toggleFavorite(req.authUserId, petId);
    res.json(result);
  })
);

// Applications
adoptionRouter.get(
  '/applications',
  asyncHandler(async (req, res) => {
    const applications = await listApplications(req.authUserId);
    res.json({ applications });
  })
);

adoptionRouter.post(
  '/applications',
  asyncHandler(async (req, res) => {
    const { petId, housing, experience } = req.body as {
      petId?: string;
      housing?: string;
      experience?: string;
    };
    if (!petId) {
      throw new HttpError(400, '缺少宠物 ID');
    }
    const result = await submitApplication(req.authUserId, {
      petId,
      housing: housing || '',
      experience: experience || '',
    });
    res.status(201).json(result);
  })
);

adoptionRouter.post(
  '/applications/book-meeting',
  asyncHandler(async (req, res) => {
    const { petId, slot, note } = req.body as {
      petId?: string;
      slot?: string;
      note?: string;
    };
    if (!petId) {
      throw new HttpError(400, '缺少宠物 ID');
    }
    const result = await bookMeeting(req.authUserId, {
      petId,
      slot: slot || '',
      note,
    });
    res.json(result);
  })
);

adoptionRouter.post(
  '/applications/:id/confirm-meeting',
  asyncHandler(async (req, res) => {
    const { slot } = req.body as { slot?: string };
    const result = await confirmMeeting(req.authUserId, String(req.params.id), slot || '');
    res.json(result);
  })
);

adoptionRouter.post(
  '/applications/:id/complete',
  asyncHandler(async (req, res) => {
    const result = await completeAdoption(req.authUserId, String(req.params.id));
    res.json(result);
  })
);

adoptionRouter.delete(
  '/applications/:id',
  asyncHandler(async (req, res) => {
    await withdrawApplication(req.authUserId, String(req.params.id));
    res.json({ ok: true });
  })
);
