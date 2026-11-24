import { Router } from "express";
import rateLimit from "express-rate-limit";
import { authenticate } from "../../middleware/authenticate.js";
import {
  loginController,
  logoutController,
  meController,
  changePasswordController,
  requestPasswordResetController,
  refreshController,
  registerController,
  resetPasswordController,
} from "./auth.controller.js";

export const authRouter = Router();
const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});

authRouter.post("/register", authRateLimit, registerController);
authRouter.post("/login", authRateLimit, loginController);
authRouter.post("/password/forgot", authRateLimit, requestPasswordResetController);
authRouter.post("/password/reset", authRateLimit, resetPasswordController);
authRouter.post("/refresh", authRateLimit, refreshController);
authRouter.post("/logout", logoutController);
authRouter.get("/me", authenticate, meController);
authRouter.post("/password/change", authenticate, changePasswordController);
