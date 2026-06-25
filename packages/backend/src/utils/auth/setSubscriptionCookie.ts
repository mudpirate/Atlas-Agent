import { Response } from "express";
import { getAuthCookieOptions } from "./cookieOptions";

export const setSubscriptionCookie = async (
  _userId: string,
  res: Response
) => {
  res.cookie("hasSubscription", "true", {
    ...getAuthCookieOptions(),
  });
  return true;
};
