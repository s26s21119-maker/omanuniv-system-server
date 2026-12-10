import { Router } from "express";
import { login, register, me } from "../controllers/authController.js";
import { protect } from "../middleware/auth.js";
import validateBody from "../middleware/validateBody.js";
import { REGISTER_RULES, LOGIN_RULES } from "../validators/authRules.js";

const router = Router();
// validateBody runs first and refuses bad data before the controller is reached
router.post("/register", validateBody(REGISTER_RULES), register);
router.post("/login", validateBody(LOGIN_RULES), login);
router.get("/me", protect, me);   // returns the signed-in user
export default router;
