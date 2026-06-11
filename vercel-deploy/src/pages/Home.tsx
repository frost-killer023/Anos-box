import React, { useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  UploadCloud, File as FileIcon, FileImage, FileVideo,
  FileAudio, FileText, FileArchive, Copy, Check, Activity,
  Database, Server, Globe,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { cn, formatBytes } from "@/lib/utils";

const MAX_FILE_SIZE = 100 * 1024 * 1024;

interface FileRecord {
  filename: string;
  originalName: string;
  size: number;
  mimeType: string;
  url: string;
  uploadedAt: string;
}

interface FileStats {
  totalFiles: number;
  totalSize: number;
  totalSizeFormatted: string;
}

interface UploadResult {
  success: boolean;
  url: string;
  filename: string;
  originalName: string;
  size: number;
  mimeType: string;
}

function getFileIcon(mimeType: string) {
  if (mimeType.startsWith("image/")) return FileImage;
  if (mimeType.startsWith("video/")) return FileVideo;
  if (mimeType.startsWith("audio/")) return FileAudio;
  if (mimeType.startsWith("text/") || mimeType === "application/pdf") return FileText;
  if (mimeType.includes("zip") || mimeType.includes("tar") || mimeType.includes("compressed")) return FileArchive;
  return FileIcon;
}

async function fetchStats(): Promise<FileStats> {
  const r = await fetch("/api/files/stats");
  if (!r.ok) throw new Error("Failed to fetch stats");
  return r.json();
}

async function fetchRecent(): Promise<FileRecord[]> {
  const r = await fetch("/api/files/recent");
  if (!r.ok) throw new Error("Failed to fetch recent files");
  return r.json();
}

export default function Home() {
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<UploadResult | null>(null);
  const [copied, setCopied] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const { data: stats } = useQuery({ queryKey: ["stats"], queryFn: fetchStats });
  const { data: recentFiles } = useQuery({ queryKey: ["recent"], queryFn: fetchRecent });

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") setDragActive(true);
    else if (e.type === "dragleave") setDragActive(false);
  }, []);

  const uploadFile = (file: File) => {
    if (file.size > MAX_FILE_SIZE) {
      setError("File exceeds the 100 MB limit.");
      return;
    }

    setUploading(true);
    setProgress(0);
    setError(null);
    setResult(null);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/upload", true);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
    };

    xhr.onload = () => {
      setUploading(false);
      try {
        const response = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          setResult(response);
          queryClient.invalidateQueries({ queryKey: ["stats"] });
          queryClient.invalidateQueries({ queryKey: ["recent"] });
        } else {
          setError(response.error || "Upload failed");
        }
      } catch {
        setError("An unexpected error occurred.");
      }
    };

    xhr.onerror = () => {
      setUploading(false);
      setError("Network error occurred during upload.");
    };

    const formData = new FormData();
    formData.append("file", file);
    xhr.send(formData);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files?.[0]) uploadFile(e.dataTransfer.files[0]);
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files?.[0]) uploadFile(e.target.files[0]);
  };

  const copyToClipboard = () => {
    if (!result) return;
    navigator.clipboard.writeText(result.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-black text-white flex flex-col font-sans overflow-x-hidden">
      {/* Ambient background glow */}
      <div className="fixed inset-0 pointer-events-none z-0 flex items-center justify-center opacity-25">
        <div className="w-[700px] h-[700px] bg-[hsl(260,100%,60%)] rounded-full blur-[140px]" />
      </div>

      <header className="relative z-10 px-6 py-4 flex justify-between items-center border-b border-white/5 bg-black/60 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[hsl(260,100%,60%)]/20 border border-[hsl(260,100%,60%)]/40 flex items-center justify-center shadow-[0_0_14px_hsl(260,100%,60%,0.4)]">
            <Globe className="w-4 h-4 text-[hsl(260,100%,60%)]" />
          </div>
          <h1 className="text-lg font-bold tracking-tight text-white/90">AnosBox</h1>
        </div>
        <span className="text-xs text-white/30 font-mono tracking-widest uppercase">[ Deep Space Relay ]</span>
      </header>

      <main className="relative z-10 flex-1 flex flex-col items-center p-6 max-w-4xl mx-auto w-full gap-10 py-16">
        {/* Hero */}
        <div className="text-center space-y-3">
          <h2 className="text-4xl md:text-6xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-b from-white to-white/40">
            Secure File Relay.
          </h2>
          <p className="text-base text-white/40 max-w-md mx-auto">
            Anonymous, high-speed file hosting. Drop a file, get a link, done.
          </p>
        </div>

        {/* Upload Zone */}
        <div className="w-full max-w-2xl">
          <motion.div
            animate={{ scale: dragActive ? 1.02 : 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            className={cn(
              "relative border border-dashed rounded-2xl p-12 flex flex-col items-center justify-center cursor-pointer transition-all duration-300 bg-black/40 backdrop-blur-sm overflow-hidden",
              dragActive
                ? "border-[hsl(260,100%,60%)] shadow-[0_0_50px_-10px_hsl(260,100%,60%,0.5)]"
                : "border-white/10 hover:border-white/25"
            )}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => !uploading && fileInputRef.current?.click()}
          >
            {dragActive && <div className="absolute inset-0 bg-[hsl(260,100%,60%)]/5 animate-pulse" />}

            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={handleChange}
              disabled={uploading}
            />

            <AnimatePresence mode="wait">
              {!uploading && !result && (
                <motion.div
                  key="idle"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="flex flex-col items-center"
                >
                  <div className="w-20 h-20 rounded-full bg-white/5 flex items-center justify-center mb-5">
                    <UploadCloud className={cn("w-10 h-10 transition-colors", dragActive ? "text-[hsl(260,100%,60%)]" : "text-white/30")} />
                  </div>
                  <h3 className="text-xl font-semibold mb-1">Drag & Drop</h3>
                  <p className="text-white/40 text-sm mb-6">or click to browse files</p>
                  <div className="flex gap-2 text-xs text-white/25 bg-white/5 px-4 py-2 rounded-full border border-white/5">
                    <span>Images, Videos, Audio, PDF, ZIP & more</span>
                    <span>•</span>
                    <span>Up to 100 MB</span>
                  </div>
                </motion.div>
              )}

              {uploading && (
                <motion.div
                  key="uploading"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="flex flex-col items-center w-full max-w-sm"
                >
                  <div className="w-14 h-14 rounded-full border-t-2 border-r-2 border-[hsl(260,100%,60%)] border-r-transparent animate-spin mb-6" />
                  <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden mb-3 relative">
                    <motion.div
                      className="h-full bg-[hsl(260,100%,60%)] relative overflow-hidden"
                      initial={{ width: 0 }}
                      animate={{ width: `${progress}%` }}
                      transition={{ ease: "easeOut" }}
                    >
                      <div className="absolute inset-0 w-1/3 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-[shimmer_1.5s_infinite]" />
                    </motion.div>
                  </div>
                  <div className="flex justify-between w-full text-xs font-mono">
                    <span className="text-white/50">UPLOADING...</span>
                    <span className="text-[hsl(260,100%,60%)] font-bold">{progress}%</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-4 p-4 border border-red-500/40 bg-red-500/10 text-red-400 rounded-xl text-sm text-center"
              >
                {error}
              </motion.div>
            )}

            {result && (
              <motion.div
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 200, damping: 20 }}
                className="mt-6 p-px rounded-2xl bg-gradient-to-b from-[hsl(260,100%,60%)]/40 to-transparent shadow-[0_0_40px_-15px_hsl(260,100%,60%,0.6)]"
              >
                <div className="bg-black border border-white/10 rounded-2xl p-6 relative overflow-hidden">
                  <div className="absolute -top-10 -right-10 w-48 h-48 bg-[hsl(260,100%,60%)]/10 blur-[80px] rounded-full pointer-events-none" />
                  <div className="relative z-10">
                    <p className="text-[10px] text-[hsl(260,100%,60%)] font-mono uppercase tracking-widest mb-1">Transmission Complete</p>
                    <h4 className="text-base font-semibold truncate text-white/90 mb-4" title={result.originalName}>
                      {result.originalName}
                    </h4>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 font-mono text-xs text-white/60 truncate select-all">
                        {result.url}
                      </div>
                      <motion.button
                        whileTap={{ scale: 0.92 }}
                        onClick={copyToClipboard}
                        className={cn(
                          "shrink-0 p-2.5 rounded-lg border flex items-center justify-center transition-all",
                          copied
                            ? "bg-green-500/20 text-green-400 border-green-500/30"
                            : "bg-[hsl(260,100%,60%)]/20 text-[hsl(260,100%,60%)] border-[hsl(260,100%,60%)]/30 hover:bg-[hsl(260,100%,60%)]/30"
                        )}
                      >
                        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      </motion.button>
                    </div>
                    <div className="mt-5 flex justify-center">
                      <button
                        onClick={() => setResult(null)}
                        className="text-[11px] text-white/30 hover:text-white/60 transition-colors uppercase tracking-widest"
                      >
                        Upload Another
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Stats */}
        {stats && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center justify-center gap-8 text-xs font-mono text-white/30 border-t border-white/5 pt-6 w-full max-w-sm"
          >
            <div className="flex items-center gap-2">
              <Database className="w-3.5 h-3.5 text-white/15" />
              <span>{stats.totalFiles.toLocaleString()} FILES</span>
            </div>
            <div className="flex items-center gap-2">
              <Server className="w-3.5 h-3.5 text-white/15" />
              <span>{stats.totalSizeFormatted} HOSTED</span>
            </div>
          </motion.div>
        )}

        {/* Recent Uploads */}
        {recentFiles && recentFiles.length > 0 && (
          <div className="w-full max-w-4xl">
            <h3 className="text-xs font-mono text-white/25 uppercase tracking-widest mb-5 flex items-center gap-2">
              <Activity className="w-3.5 h-3.5" />
              Recent Transmissions
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {recentFiles.map((file, i) => {
                const Icon = getFileIcon(file.mimeType);
                return (
                  <motion.a
                    key={file.filename}
                    href={file.url}
                    target="_blank"
                    rel="noreferrer"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04 }}
                    className="flex items-center gap-3 p-3.5 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/10 transition-all group"
                  >
                    <div className="w-9 h-9 rounded-lg bg-black/60 border border-white/5 flex items-center justify-center text-[hsl(260,100%,60%)] shrink-0 group-hover:shadow-[0_0_12px_hsl(260,100%,60%,0.2)] transition-shadow">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate text-white/70 group-hover:text-white/90 transition-colors">
                        {file.originalName}
                      </p>
                      <p className="text-[11px] text-white/30 mt-0.5 font-mono">{formatBytes(file.size)}</p>
                    </div>
                  </motion.a>
                );
              })}
            </div>
          </div>
        )}
      </main>

      <footer className="relative z-10 py-4 text-center text-[11px] text-white/15 font-mono border-t border-white/5">
        AnosBox — Anonymous file relay
      </footer>
    </div>
  );
}
