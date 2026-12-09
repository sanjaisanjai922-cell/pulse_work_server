import { Router } from "express";
import User from "../models/User.js";
import { protect, adminOnly } from "../middleware/auth.js";
const router = Router();
router.get("/users", protect, adminOnly, async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const [users, total] = await Promise.all([
      User.find().select("-password").sort({ createdAt: -1 }).skip((page-1)*limit).limit(limit),
      User.countDocuments()
    ]);
    res.json({ users, total, page, pages: Math.ceil(total/limit) });
  } catch (e) { next(e); }
});
export default router;
