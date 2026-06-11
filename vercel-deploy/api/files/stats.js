import { S3Client, ListObjectsV2Command } from "@aws-sdk/client-s3";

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

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  if (!process.env.R2_ACCOUNT_ID || !process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY || !process.env.R2_BUCKET_NAME) {
    return res.status(200).json({ totalFiles: 0, totalSize: 0, totalSizeFormatted: "0 B" });
  }

  const s3 = getS3Client();
  let totalFiles = 0;
  let totalSize = 0;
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
        totalFiles++;
        totalSize += obj.Size ?? 0;
      }
      continuationToken = resp.IsTruncated ? resp.NextContinuationToken : undefined;
    } while (continuationToken);
  } catch (err) {
    return res.status(500).json({ error: "Failed to list files: " + err.message });
  }

  res.setHeader("Cache-Control", "public, max-age=30, s-maxage=30");
  return res.status(200).json({
    totalFiles,
    totalSize,
    totalSizeFormatted: formatSize(totalSize),
  });
}
