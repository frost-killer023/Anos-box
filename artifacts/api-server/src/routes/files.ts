import { Router, type IRouter } from "express";
import fs from "fs";
import path from "path";

const router: IRouter = Router();

const workspaceRoot = process.cwd().endsWith(path.join("artifacts", "api-server"))
  ? path.resolve(process.cwd(), "../..")
  : process.cwd();

const uploadsDir = path.resolve(workspaceRoot, "artifacts/api-server/uploads");

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

function getMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  const mimeMap: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".mov": "video/quicktime",
    ".avi": "video/x-msvideo",
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".ogg": "audio/ogg",
    ".flac": "audio/flac",
    ".pdf": "application/pdf",
    ".zip": "application/zip",
    ".tar": "application/x-tar",
    ".gz": "application/gzip",
    ".rar": "application/x-rar-compressed",
    ".7z": "application/x-7z-compressed",
    ".txt": "text/plain",
    ".md": "text/markdown",
    ".json": "application/json",
    ".xml": "application/xml",
    ".csv": "text/csv",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xls": "application/vnd.ms-excel",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".ppt": "application/vnd.ms-powerpoint",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  };
  return mimeMap[ext] ?? "application/octet-stream";
}

function getPublicUrl(req: any, filename: string): string {
  const domains = process.env.REPLIT_DOMAINS;
  if (domains) {
    const primary = domains.split(",")[0].trim();
    return `https://${primary}/files/${filename}`;
  }
  const proto = req.protocol || "http";
  const host = req.get("host") || "localhost";
  return `${proto}://${host}/files/${filename}`;
}

router.get("/files/stats", async (req: any, res: any): Promise<void> => {
  if (!fs.existsSync(uploadsDir)) {
    res.json({ totalFiles: 0, totalSize: 0, totalSizeFormatted: "0 B" });
    return;
  }

  const files = fs.readdirSync(uploadsDir).filter((f) => {
    const fullPath = path.join(uploadsDir, f);
    return fs.statSync(fullPath).isFile();
  });

  let totalSize = 0;
  for (const file of files) {
    const stat = fs.statSync(path.join(uploadsDir, file));
    totalSize += stat.size;
  }

  res.json({
    totalFiles: files.length,
    totalSize,
    totalSizeFormatted: formatSize(totalSize),
  });
});

router.get("/files/recent", async (req: any, res: any): Promise<void> => {
  if (!fs.existsSync(uploadsDir)) {
    res.json([]);
    return;
  }

  const files = fs.readdirSync(uploadsDir)
    .filter((f) => {
      const fullPath = path.join(uploadsDir, f);
      return fs.statSync(fullPath).isFile();
    })
    .map((f) => {
      const fullPath = path.join(uploadsDir, f);
      const stat = fs.statSync(fullPath);
      return {
        filename: f,
        originalName: f,
        size: stat.size,
        mimeType: getMimeType(f),
        url: getPublicUrl(req, f),
        uploadedAt: stat.mtime.toISOString(),
      };
    })
    .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())
    .slice(0, 20);

  res.json(files);
});

export default router;
