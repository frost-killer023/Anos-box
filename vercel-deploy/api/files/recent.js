import { S3Client, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { extname } from "path";

function getS3Client() {
  return new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    },
  });
}

function getMimeType(filename) {
  const ext = extname(filename).toLowerCase();
  const map = {
    ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
    ".gif": "image/gif", ".webp": "image/webp", ".svg": "image/svg+xml",
    ".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime",
    ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg",
    ".flac": "audio/flac", ".pdf": "application/pdf",
    ".zip": "application/zip", ".tar": "application/x-tar",
    ".gz": "application/gzip", ".rar": "application/x-rar-compressed",
    ".7z": "application/x-7z-compressed",
    ".txt": "text/plain", ".md": "text/markdown",
    ".json": "application/json", ".csv": "text/csv",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xls": "application/vnd.ms-excel",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };
  return map[ext] ?? "application/octet-stream";
}

function getPublicUrl(filename) {
  const base = process.env.R2_PUBLIC_URL?.replace(/\/$/, "");
  return `${base}/${filename}`;
}

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  if (!process.env.R2_ACCOUNT_ID || !process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY || !process.env.R2_BUCKET_NAME) {
    return res.status(200).json([]);
  }

  const s3 = getS3Client();
  const allObjects = [];
  let continuationToken;

  try {
    do {
      const resp = await s3.send(
        new ListObjectsV2Command({
          Bucket: process.env.R2_BUCKET_NAME,
          ContinuationToken: continuationToken,
        })
      );
      for (const obj of resp.Contents ?? []) {
        allObjects.push(obj);
      }
      continuationToken = resp.IsTruncated ? resp.NextContinuationToken : undefined;
    } while (continuationToken);
  } catch (err) {
    return res.status(500).json({ error: "Failed to list files: " + err.message });
  }

  const recent = allObjects
    .sort((a, b) => (b.LastModified?.getTime() ?? 0) - (a.LastModified?.getTime() ?? 0))
    .slice(0, 20)
    .map((obj) => ({
      filename: obj.Key,
      originalName: obj.Key,
      size: obj.Size ?? 0,
      mimeType: getMimeType(obj.Key),
      url: getPublicUrl(obj.Key),
      uploadedAt: obj.LastModified?.toISOString() ?? new Date().toISOString(),
    }));

  res.setHeader("Cache-Control", "public, max-age=30, s-maxage=30");
  return res.status(200).json(recent);
}
