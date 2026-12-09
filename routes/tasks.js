import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import Task from "../models/Task.js";
import { protect } from "../middleware/auth.js";
const router = Router();
router.use(protect);
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, path.resolve("uploads")),
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(file.originalname).toLowerCase()}`)
});
const upload = multer({
  storage, limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!["image/png", "image/jpeg"].includes(file.mimetype)) return cb(new Error("Only PNG and JPG files are allowed"));
    cb(null, true);
  }
});
router.get("/", async (req, res, next) => {
  try {
    const filter = { createdBy: req.user.id };
    if (req.query.status && req.query.status !== "All") filter.status = req.query.status;
    if (req.query.priority) filter.priority = req.query.priority;
    res.json(await Task.find(filter).sort({ createdAt: -1 }));
  } catch (e) { next(e); }
});
router.post("/", async (req, res, next) => {
  try {
    const { title, description, status, priority, dueDate } = req.body;
    if (!title || title.trim().length < 3 || title.trim().length > 120)
      return res.status(400).json({ message: "Title must be 3-120 characters" });
    const task = await Task.create({ title, description, status, priority, dueDate: dueDate || null, createdBy: req.user.id });
    res.status(201).json(task);
  } catch (e) { next(e); }
});
router.get("/:id", async (req, res, next) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, createdBy: req.user.id });
    if (!task) return res.status(404).json({ message: "Task not found" });
    res.json(task);
  } catch (e) { next(e); }
});
router.patch("/:id", async (req, res, next) => {
  try {
    if (req.body.title && (req.body.title.trim().length < 3 || req.body.title.trim().length > 120))
      return res.status(400).json({ message: "Title must be 3-120 characters" });
    const task = await Task.findOneAndUpdate(
      { _id: req.params.id, createdBy: req.user.id }, req.body,
      { new: true, runValidators: true }
    );
    if (!task) return res.status(404).json({ message: "Task not found" });
    res.json(task);
  } catch (e) { next(e); }
});
router.delete("/:id", async (req, res, next) => {
  try {
    const task = await Task.findOneAndDelete({ _id: req.params.id, createdBy: req.user.id });
    if (!task) return res.status(404).json({ message: "Task not found" });
    task.attachments.forEach(a => { try { fs.unlinkSync(path.resolve("uploads", a.filename)); } catch {} });
    res.json({ message: "Task deleted" });
  } catch (e) { next(e); }
});
router.post("/:id/attachments", upload.single("file"), async (req, res, next) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, createdBy: req.user.id });
    if (!task) return res.status(404).json({ message: "Task not found" });
    const a = { originalName: req.file.originalname, filename: req.file.filename, size: req.file.size,
      mimetype: req.file.mimetype, url: `/uploads/${req.file.filename}` };
    task.attachments.push(a); await task.save();
    res.status(201).json(task);
  } catch (e) { next(e); }
});
router.delete("/:id/attachments/:attachmentId", async (req, res, next) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, createdBy: req.user.id });
    if (!task) return res.status(404).json({ message: "Task not found" });
    const attachment = task.attachments.id(req.params.attachmentId);
    if (!attachment) return res.status(404).json({ message: "Attachment not found" });
    try { fs.unlinkSync(path.resolve("uploads", attachment.filename)); } catch {}
    attachment.deleteOne(); await task.save(); res.json(task);
  } catch (e) { next(e); }
});
export default router;
