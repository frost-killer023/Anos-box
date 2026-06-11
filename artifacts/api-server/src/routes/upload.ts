import { Router, type IRouter } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const workspaceRoot = process.cwd().endsWith(path.join("artifacts", "api-server"))
  ? path.resolve(process.cwd(), "../..")
  : process.cwd();

const uploadsDir = path.resolve(workspaceRoot, "artifacts/api-server/uploads");

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const DANGEROUS_EXTENSIONS = new Set([
  ".exe", ".bat", ".cmd", ".com", ".msi", ".pif", ".scr",
  ".vbs", ".vbe", ".js", ".jse", ".ws", ".wsf", ".wsc", ".wsh",
  ".ps1", ".ps1xml", ".ps2", ".ps2xml", ".psc1", ".psc2",
  ".msh", ".msh1", ".msh2", ".mshxml", ".msh1xml", ".msh2xml",
  ".scf", ".lnk", ".inf", ".reg", ".sh", ".bash", ".zsh",
  ".php", ".php3", ".php4", ".php5", ".phtml", ".asp", ".aspx",
  ".jsp", ".cgi", ".pl", ".py", ".rb", ".htaccess",
]);

const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100 MB

function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/\.{2,}/g, "_")
    .slice(0, 255);
}

function generateUniqueFilename(originalName: string): string {
  const ext = path.extname(originalName).toLowerCase();
  const randomId = crypto.randomBytes(8).toString("hex");
  return `${randomId}${ext}`;
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const sanitized = sanitizeFilename(file.originalname);
    const ext = path.extname(sanitized).toLowerCase();
    const randomId = crypto.randomBytes(8).toString("hex");
    cb(null, `${randomId}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (DANGEROUS_EXTENSIONS.has(ext)) {
      return cb(new Error(`File type "${ext}" is not allowed for security reasons`));
    }
    cb(null, true);
  },
});

function getPublicUrl(req: Express.Request, filename: string): string {
  const domains = process.env.REPLIT_DOMAINS;
  if (domains) {
    const primary = domains.split(",")[0].trim();
    return `https://${primary}/files/${filename}`;
  }
  const proto = (req as any).protocol || "http";
  const host = (req as any).get("host") || "localhost";
  return `${proto}://${host}/files/${filename}`;
}

router.post("/upload", (req, res, next) => {
  upload.single("file")(req as any, res as any, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        res.status(413).json({ error: "File too large. Maximum size is 100 MB." });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }
    if (err) {
      res.status(400).json({ error: err.message });
      return;
    }
    next();
  });
}, async (req: any, res: any): Promise<void> => {
  if (!req.file) {
    res.status(400).json({ error: "No file provided" });
    return;
  }

  const file = req.file;
  const url = getPublicUrl(req, file.filename);

  req.log.info(
    { filename: file.filename, originalName: file.originalname, size: file.size },
    "File uploaded successfully"
  );

  res.json({
    success: true,
    url,
    filename: file.filename,
    originalName: file.originalname,
    size: file.size,
    mimeType: file.mimetype,
  });
});

export default router;
