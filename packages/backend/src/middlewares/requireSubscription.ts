import { NextFunction, Request, Response } from "express";

export const requireActiveSubscription = (
  _req: Request,
  _res: Response,
  next: NextFunction
) => {
  next();
};
