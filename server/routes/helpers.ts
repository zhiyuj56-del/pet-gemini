import { NextFunction, Request, Response } from 'express';
import { RequestWithAuth } from '../auth';

export type AsyncRouteHandler = (
  req: RequestWithAuth,
  res: Response,
  next: NextFunction
) => Promise<void>;

export function asyncHandler(fn: AsyncRouteHandler) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req as RequestWithAuth, res, next)).catch(next);
  };
}
