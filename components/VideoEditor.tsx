"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

type Position = "top" | "center" | "bottom";

function drawMultilineText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? current + " " + word : word;
    const metrics = ctx.measureText(test);
    if (metrics.width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], x, y + i * lineHeight);
    ctx.strokeText(lines[i], x, y + i * lineHeight);
  }
}

export default function VideoEditor() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [videoLoaded, setVideoLoaded] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [progress, setProgress] = useState<string>("");
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);

  const [textTop, setTextTop] = useState("BLACK FRIDAY 28 N?NTORI");
  const [textBottom, setTextBottom] = useState(
    "Personalizoni shishet me logo foto shkrime sipas d?shir?s."
  );
  const [fontSize, setFontSize] = useState(36);
  const [textColor, setTextColor] = useState("#ffffff");
  const [outlineColor, setOutlineColor] = useState("#000000");
  const [outlineWidth, setOutlineWidth] = useState(3);
  const [positionTop, setPositionTop] = useState<Position>("top");
  const [positionBottom, setPositionBottom] = useState<Position>("bottom");

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    };
  }, [objectUrl, downloadUrl]);

  const handleFile = (file: File) => {
    if (!file.type.startsWith("video/")) return;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    const url = URL.createObjectURL(file);
    setObjectUrl(url);
    setVideoLoaded(false);
    setDownloadUrl(null);
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const stopLoop = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const startLoop = useCallback(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const render = () => {
      if (!video.paused && !video.ended) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        ctx.font = `${fontSize}px ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillStyle = textColor;
        ctx.strokeStyle = outlineColor;
        ctx.lineWidth = outlineWidth;

        const margin = Math.max(20, Math.floor(canvas.height * 0.04));
        const lineHeight = Math.floor(fontSize * 1.25);
        const maxTextWidth = Math.floor(canvas.width * 0.9);

        // top text
        if (textTop.trim()) {
          const yTop = positionTop === "top" ? margin : positionTop === "center" ? canvas.height / 2 - lineHeight : canvas.height - margin - lineHeight;
          drawMultilineText(ctx, textTop, canvas.width / 2, yTop, maxTextWidth, lineHeight);
        }

        // bottom text
        if (textBottom.trim()) {
          const yBottom = positionBottom === "bottom" ? canvas.height - margin - lineHeight * 2 : positionBottom === "center" ? canvas.height / 2 + lineHeight : margin + lineHeight * 2;
          drawMultilineText(ctx, textBottom, canvas.width / 2, yBottom, maxTextWidth, lineHeight);
        }
      }
      rafRef.current = requestAnimationFrame(render);
    };

    stopLoop();
    rafRef.current = requestAnimationFrame(render);
  }, [fontSize, outlineColor, outlineWidth, positionBottom, positionTop, stopLoop, textBottom, textColor, textTop]);

  const onLoadedMetadata = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const width = video.videoWidth;
    const height = video.videoHeight;
    canvas.width = width;
    canvas.height = height;
    setVideoLoaded(true);
  };

  useEffect(() => {
    startLoop();
    return () => stopLoop();
  }, [startLoop, stopLoop, videoLoaded]);

  const exportVideo = async () => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    if (!("MediaRecorder" in window)) {
      alert("MediaRecorder nuk suportohet n? k?t? shfletues.");
      return;
    }

    setIsRendering(true);
    setProgress("P?rgatitja...");

    const fps = 30;
    const canvasStream = canvas.captureStream(fps);

    const audioTracks: MediaStreamTrack[] = [];
    try {
      const videoStream = (video as any).captureStream?.() as MediaStream | undefined;
      if (videoStream) {
        const at = videoStream.getAudioTracks();
        if (at && at.length) audioTracks.push(...at);
      }
    } catch {}

    const combined = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...audioTracks,
    ]);

    // Try preferred mime types in order
    const mimeType = [
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm",
    ].find((mt) => MediaRecorder.isTypeSupported(mt)) || "video/webm";

    const recorder = new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 6_000_000 });
    const chunks: BlobPart[] = [];

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const onStop = () => {
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(url);
      setIsRendering(false);
      setProgress("");
    };

    recorder.onstop = onStop;

    // Ensure canvas loop is running
    startLoop();

    // Play from start
    video.currentTime = 0;
    await video.play();

    recorder.start(100);
    setProgress("Duke eksportuar...");

    const onEnded = () => {
      try { recorder.stop(); } catch {}
      video.removeEventListener("ended", onEnded);
    };

    video.addEventListener("ended", onEnded);
  };

  return (
    <section className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <div className="md:col-span-2 space-y-3">
          <div className="aspect-video w-full bg-neutral-900 rounded-lg overflow-hidden border border-neutral-800">
            <canvas ref={canvasRef} className="w-full h-full object-contain" />
          </div>
          {!objectUrl && (
            <p className="text-sm text-neutral-400">Ngarkoni nj? video p?r t? par? parapamjen.</p>
          )}
        </div>
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="label">Video</label>
            <input className="input" type="file" accept="video/*" onChange={onFileChange} />
          </div>

          <div className="space-y-2">
            <label className="label">Teksti sip?r</label>
            <input className="input" value={textTop} onChange={(e) => setTextTop(e.target.value)} placeholder="Tekst sip?r" />
            <select className="input" value={positionTop} onChange={(e) => setPositionTop(e.target.value as Position)}>
              <option value="top">Lart</option>
              <option value="center">Qend?r</option>
              <option value="bottom">Posht?</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="label">Teksti posht?</label>
            <input className="input" value={textBottom} onChange={(e) => setTextBottom(e.target.value)} placeholder="Tekst posht?" />
            <select className="input" value={positionBottom} onChange={(e) => setPositionBottom(e.target.value as Position)}>
              <option value="bottom">Posht?</option>
              <option value="center">Qend?r</option>
              <option value="top">Lart</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="label">Madh?sia e fontit</label>
              <input className="input" type="number" min={12} max={128} value={fontSize} onChange={(e) => setFontSize(parseInt(e.target.value || "36", 10))} />
            </div>
            <div className="space-y-1">
              <label className="label">Ngjyra e tekstit</label>
              <input className="input" type="color" value={textColor} onChange={(e) => setTextColor(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="label">Ngjyra e konturit</label>
              <input className="input" type="color" value={outlineColor} onChange={(e) => setOutlineColor(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="label">Trash?sia e konturit</label>
              <input className="input" type="number" min={0} max={10} value={outlineWidth} onChange={(e) => setOutlineWidth(parseInt(e.target.value || "3", 10))} />
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button className="button button-primary" disabled={!videoLoaded || isRendering} onClick={exportVideo}>
              {isRendering ? "Duke eksportuar..." : "Eksporto video"}
            </button>
            {downloadUrl && (
              <a className="button button-secondary" href={downloadUrl} download="video-overlay.webm">Shkarko</a>
            )}
          </div>

          {progress && <p className="text-sm text-neutral-400">{progress}</p>}
        </div>
      </div>

      {/* Hidden video element used for drawing and audio capture */}
      <video
        ref={videoRef}
        src={objectUrl ?? undefined}
        className="hidden"
        onLoadedMetadata={onLoadedMetadata}
        crossOrigin="anonymous"
        controls={false}
        playsInline
      />
    </section>
  );
}
