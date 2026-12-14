import { Router } from 'express';
import { mapUser } from '../mappers';
import {
  getBootstrapData,
  getUserRecord,
  loginOrRegister,
  sendOtpCode,
  updateUserProfile,
} from '../services/adoptionService';
import { asyncHandler } from './helpers';

export const authRouter = Router();

authRouter.get(
  '/bootstrap',
  asyncHandler(async (req, res) => {
    const data = await getBootstrapData(req.authUserId, req.isAuthenticated);
    res.json(data);
  })
);

authRouter.post(
  '/auth/send-code',
  asyncHandler(async (req, res) => {
    const { phone } = req.body as { phone?: string };
    const result = await sendOtpCode(phone || '');
    res.json({ ok: true, ...result });
  })
);

authRouter.post(
  '/auth/login',
  asyncHandler(async (req, res) => {
    const { phone, code, name, mode, selectedDistrict } = req.body as {
      phone?: string;
      code?: string;
      name?: string;
      mode?: 'login' | 'register';
      selectedDistrict?: string;
    };

    const result = await loginOrRegister({
      phone: phone || '',
      code: code || '',
      name,
      mode: mode === 'register' ? 'register' : 'login',
      selectedDistrict,
    });
    res.json(result);
  })
);

authRouter.post('/auth/logout', (_req, res) => {
  res.json({ ok: true });
});

authRouter.get(
  '/auth/me',
  asyncHandler(async (req, res) => {
    const userRow = await getUserRecord(req.authUserId);
    res.json({ user: mapUser(userRow, req.isAuthenticated) });
  })
);

authRouter.patch(
  '/users/me',
  asyncHandler(async (req, res) => {
    const { name, phone, selectedDistrict } = req.body as {
      name?: string;
      phone?: string;
      selectedDistrict?: string;
    };
    const user = await updateUserProfile(
      req.authUserId,
      { name, phone, selectedDistrict },
      req.isAuthenticated
    );
    res.json({ user });
  })
);
