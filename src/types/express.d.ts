import { Request } from "express";

export interface RequestUser {
  id: string;
  email: string;
  role: "admin" | "user";
  firstName: string;
  lastName: string;
  phone?: string | null;
}

declare global {
  namespace Express {
    interface Request {
      id: string;
      timedout?: boolean;
      abortSignal: AbortSignal;
      deviceId: string;
      isFreshGuest?: boolean;
      currentUser?: RequestUser;
      validatedBody?: any;
      validatedQuery?: any;
      validatedParams?: any;
    }
  }
}
