import { S3Client, PutObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { randomBytes } from "crypto";
import { extname } from "path";

export const config = { api: { bodyParser: false } };

const DANGEROUS_EXTENSIONS = new Set([
  ".exe", ".bat", ".cmd", ".com", ".msi", ".pif", ".scr",
  ".vbs", ".vbe", ".jse", ".ws", ".wsf", ".wsc", ".wsh",
  ".ps1", ".ps1xml", ".ps2", ".ps2xml", ".psc1", ".psc2",
  ".msh", ".msh1", ".msh2", ".mshxml", ".msh1xml", ".msh2xml",
  ".scf", ".lnk", ".inf", ".reg", ".sh", ".bash", ".zsh",
  ".php", ".php3", ".php4", ".php5", ".phtml", ".asp", ".aspx",
  ".jsp", ".cgi", ".pl", ".py", ".rb", ".htaccess",
]);

const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100 MB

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

function getPublicUrl(filename) {
  const base = process.env.R2_PUBLIC_URL?.replace(/\/$/, "");
  return `${base}/${filename}`;
}

async function parseMultipart(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let rawBody = Buffer.alloc(0);

    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      rawBody = Buffer.concat(chunks);

      const contentType = req.headers["content-type"] || "";
      const boundaryMatch = contentType.match(/boundary=([^\s;]+)/);
      if (!boundaryMatch) return reject(new Error("No boundary found"));

      const boundary = "--" + boundaryMatch[1];
      const boundaryBuf = Buffer.from(boundary);

      const parts = [];
      let start = rawBody.indexOf(boundaryBuf);

      while (start !== -1) {
        const end = rawBody.indexOf(boundaryBuf, start + boundaryBuf.length);
        if (end === -1) break;

        const part = rawBody.slice(start + boundaryBuf.length, end);
        const headerEnd = part.indexOf("\r\n\r\n");
        if (headerEnd === -1) { start = end; continue; }

        const headerStr = part.slice(0, headerEnd).toString();
        const body = part.slice(headerEnd + 4, part.length - 2);

        const nameMatch = headerStr.match(/name="([^"]+)"/);
        const filenameMatch = headerStr.match(/filename="([^"]+)"/);
        const ctMatch = headerStr.match(/Content-Type:\s*([^\r\n]+)/i);

        parts.push({
          name: nameMatch?.[1],
          filename: filenameMatch?.[1],
          contentType: ctMatch?.[1]?.trim(),
          data: body,
        });
        start = end;
      }

      const filePart = parts.find((p) => p.name === "file" && p.filename);
      if (!filePart) return reject(new Error("No file field found"));
      resolve(filePart);
    });
    req.on("error", reject);
  });
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  // Validate env
  if (!process.env.R2_ACCOUNT_ID || !process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY || !process.env.R2_BUCKET_NAME || !process.env.R2_PUBLIC_URL) {
    return res.status(500).json({ error: "Storage not configured. Please set R2 environment variables." });
  }

  let filePart;
  try {
    filePart = await parseMultipart(req);
  } catch (err) {
    return res.status(400).json({ error: "Failed to parse upload: " + err.message });
  }

  const { filename: originalName, contentType, data } = filePart;

  if (!originalName) return res.status(400).json({ error: "No file provided" });

  const ext = extname(originalName).toLowerCase();
  if (DANGEROUS_EXTENSIONS.has(ext)) {
    return res.status(400).json({ error: `File type "${ext}" is not allowed for security reasons.` });
  }

  if (data.length > MAX_FILE_SIZE) {
    return res.status(413).json({ error: "File too large. Maximum size is 100 MB." });
  }

  const uniqueId = randomBytes(8).toString("hex");
  const safeExt = ext.replace(/[^a-z0-9.]/gi, "");
  const filename = `${uniqueId}${safeExt}`;

  const s3 = getS3Client();

  // Check for collision (extremely rare, but safe)
  try {
    await s3.send(new HeadObjectCommand({ Bucket: process.env.R2_BUCKET_NAME, Key: filename }));
    return res.status(409).json({ error: "File already exists, please retry." });
  } catch (e) {
    // 404 = doesn't exist = good
    if (e.name !== "NotFound" && e.$metadata?.httpStatusCode !== 404) {
      // ignore other errors from HeadObject
    }
  }

  try {
    await s3.send(
      new PutObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME,
        Key: filename,
        Body: data,
        ContentType: contentType || "application/octet-stream",
        Metadata: {
          originalName: encodeURIComponent(originalName),
          uploadedAt: new Date().toISOString(),
        },
      })
    );
  } catch (err) {
    return res.status(500).json({ error: "Upload to storage failed: " + err.message });
  }

  const url = getPublicUrl(filename);

  return res.status(200).json({
    success: true,
    url,
    filename,
    originalName,
    size: data.length,
    mimeType: contentType || "application/octet-stream",
  });
}
