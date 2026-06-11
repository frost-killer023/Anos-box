import React, { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  UploadCloud, File as FileIcon, FileImage, FileVideo, 
  FileAudio, FileText, FileArchive, Copy, Check, Activity,
  Database, Server, Globe
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useGetFileStats, getGetFileStatsQueryKey, 
  useGetRecentFiles, getGetRecentFilesQueryKey 
} from "@workspace/api-client-react";
import { formatBytes, cn } from "@/lib/utils";

const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB

function getFileIcon(mimeType: string) {
  if (mimeType.startsWith('image/')) return FileImage;
  if (mimeType.startsWith('video/')) return FileVideo;
  if (mimeType.startsWith('audio/')) return FileAudio;
  if (mimeType.startsWith('text/') || mimeType === 'application/pdf') return FileText;
  if (mimeType.includes('zip') || mimeType.includes('tar') || mimeType.includes('compressed')) return FileArchive;
  return FileIcon;
}

export default function Home() {
  useEffect(() => {
    // Force dark mode
    document.documentElement.classList.add('dark');
  }, []);

  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ url: string; filename: string; originalName: string } | null>(null);
  const [copied, setCopied] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const { data: stats } = useGetFileStats();
  const { data: recentFiles } = useGetRecentFiles();

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const uploadFile = (file: File) => {
    if (file.size > MAX_FILE_SIZE) {
      setError("File exceeds 100MB limit.");
      return;
    }

    setUploading(true);
    setProgress(0);
    setError(null);
    setResult(null);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/upload", true);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        const percentComplete = (e.loaded / e.total) * 100;
        setProgress(Math.round(percentComplete));
      }
    };

    xhr.onload = () => {
      setUploading(false);
      try {
        const response = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          setResult(response);
          queryClient.invalidateQueries({ queryKey: getGetFileStatsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetRecentFilesQueryKey() });
        } else {
          setError(response.error || "Upload failed");
        }
      } catch (err) {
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

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      uploadFile(e.dataTransfer.files[0]);
    }
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      uploadFile(e.target.files[0]);
    }
  };

  const copyToClipboard = () => {
    if (result) {
      navigator.clipboard.writeText(result.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white selection:bg-primary/30 flex flex-col font-sans overflow-x-hidden">
      {/* Background ambient glow */}
      <div className="fixed inset-0 pointer-events-none z-0 flex items-center justify-center opacity-30">
        <div className="w-[800px] h-[800px] bg-primary/20 rounded-full blur-[120px] mix-blend-screen" />
      </div>

      <header className="relative z-10 p-6 flex justify-between items-center border-b border-white/5 bg-black/50 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-primary/20 border border-primary/50 flex items-center justify-center shadow-[0_0_15px_rgba(124,58,ed,0.5)]">
            <Globe className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white/90">AnosBox</h1>
          </div>
        </div>
        <div className="text-sm text-white/40 font-mono tracking-wider uppercase">
          [ DEEP SPACE RELAY ]
        </div>
      </header>

      <main className="relative z-10 flex-1 flex flex-col items-center justify-center p-6 max-w-4xl mx-auto w-full gap-12 py-20">
        <div className="text-center space-y-4">
          <h2 className="text-4xl md:text-6xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-b from-white to-white/50">
            Secure File Relay.
          </h2>
          <p className="text-lg text-white/50 max-w-lg mx-auto">
            Anonymous, high-speed file hosting. Drop a file, get a link, done.
          </p>
        </div>

        {/* Upload Zone */}
        <div className="w-full max-w-2xl relative">
          <motion.div
            className={cn(
              "relative border border-dashed rounded-2xl p-12 flex flex-col items-center justify-center transition-all duration-300 ease-out bg-black/40 backdrop-blur-sm overflow-hidden",
              dragActive ? "border-primary shadow-[0_0_50px_-10px_rgba(124,58,ed,0.4)]" : "border-white/10 hover:border-white/30"
            )}
            animate={{ scale: dragActive ? 1.02 : 1 }}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => !uploading && fileInputRef.current?.click()}
          >
            {dragActive && (
              <div className="absolute inset-0 bg-primary/5 animate-pulse" />
            )}
            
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
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="flex flex-col items-center cursor-pointer"
                >
                  <div className="w-20 h-20 rounded-full bg-white/5 flex items-center justify-center mb-6 group-hover:bg-primary/10 transition-colors">
                    <UploadCloud className={cn("w-10 h-10 transition-colors", dragActive ? "text-primary" : "text-white/40")} />
                  </div>
                  <h3 className="text-xl font-medium mb-2">Drag & Drop</h3>
                  <p className="text-white/40 text-sm">or click to browse files</p>
                  <div className="mt-8 flex gap-2 text-xs text-white/30 bg-white/5 px-4 py-2 rounded-full border border-white/5">
                    <span>Images, Videos, Audio, PDF, ZIP & more</span>
                    <span>•</span>
                    <span>Up to 100 MB</span>
                  </div>
                </motion.div>
              )}

              {uploading && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="flex flex-col items-center w-full max-w-md"
                >
                  <div className="w-16 h-16 rounded-full border-t-2 border-primary border-r-2 border-r-transparent animate-spin mb-6" />
                  <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden mb-4 relative">
                    <motion.div 
                      className="h-full bg-primary relative"
                      initial={{ width: 0 }}
                      animate={{ width: `${progress}%` }}
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full animate-[shimmer_1.5s_infinite]" />
                    </motion.div>
                  </div>
                  <div className="flex justify-between w-full text-sm font-mono">
                    <span className="text-white/60">UPLOADING...</span>
                    <span className="text-primary font-bold">{progress}%</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="mt-4 p-4 border border-destructive/50 bg-destructive/10 text-destructive rounded-lg text-sm text-center"
              >
                {error}
              </motion.div>
            )}

            {result && (
              <motion.div
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                className="mt-6 p-1 rounded-2xl bg-gradient-to-b from-primary/30 to-transparent shadow-[0_0_40px_-15px_rgba(124,58,ed,0.5)]"
              >
                <div className="bg-black border border-white/10 rounded-xl p-6 relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-32 bg-primary/10 blur-[100px] pointer-events-none rounded-full" />
                  
                  <div className="flex items-start justify-between gap-4 mb-6 relative z-10">
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-primary font-mono mb-2 uppercase tracking-wider">Transmission Complete</div>
                      <h4 className="text-lg font-medium truncate text-white/90" title={result.originalName}>{result.originalName}</h4>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 relative z-10">
                    <div className="flex-1 bg-white/5 border border-white/10 rounded-lg p-3 font-mono text-sm text-white/70 truncate select-all">
                      {result.url}
                    </div>
                    <button
                      onClick={copyToClipboard}
                      className={cn(
                        "p-3 rounded-lg flex items-center justify-center transition-all",
                        copied 
                          ? "bg-green-500/20 text-green-400 border border-green-500/30" 
                          : "bg-primary/20 text-primary border border-primary/30 hover:bg-primary/30"
                      )}
                    >
                      {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                    </button>
                  </div>
                  
                  <div className="mt-6 flex justify-center">
                    <button 
                      onClick={() => setResult(null)}
                      className="text-xs text-white/40 hover:text-white/70 transition-colors uppercase tracking-widest"
                    >
                      Upload Another
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Stats */}
        {stats && (
          <div className="flex items-center justify-center gap-8 text-sm font-mono text-white/40 mt-4 border-t border-white/5 pt-8 w-full max-w-md">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-white/20" />
              <span>{stats.totalFiles.toLocaleString()} FILES</span>
            </div>
            <div className="flex items-center gap-2">
              <Server className="w-4 h-4 text-white/20" />
              <span>{stats.totalSizeFormatted} HOSTED</span>
            </div>
          </div>
        )}

        {/* Recent Uploads */}
        {recentFiles && recentFiles.length > 0 && (
          <div className="w-full max-w-4xl mt-12">
            <h3 className="text-sm font-mono text-white/30 uppercase tracking-widest mb-6 flex items-center gap-2">
              <Activity className="w-4 h-4" />
              Recent Transmissions
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {recentFiles.map((file, i) => {
                const Icon = getFileIcon(file.mimeType);
                return (
                  <motion.a
                    href={file.url}
                    target="_blank"
                    rel="noreferrer"
                    key={file.filename}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className="flex items-center gap-4 p-4 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.04] hover:border-white/10 transition-colors group"
                  >
                    <div className="w-10 h-10 rounded bg-black/50 border border-white/5 flex items-center justify-center text-primary group-hover:shadow-[0_0_15px_rgba(124,58,ed,0.2)] transition-shadow">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate text-white/80 group-hover:text-white transition-colors">
                        {file.originalName}
                      </p>
                      <p className="text-xs text-white/40 mt-1 font-mono">
                        {formatBytes(file.size)}
                      </p>
                    </div>
                  </motion.a>
                );
              })}
            </div>
          </div>
        )}
      </main>
      
      <style>{`
        @keyframes shimmer {
          100% {
            transform: translateX(100%);
          }
        }
      `}</style>
    </div>
  );
}
