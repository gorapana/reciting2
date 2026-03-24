"use client";

import { useEffect } from "react";
import { useCamera } from "@/hooks/useCamera";
import Button from "@/components/ui/Button";

interface CameraCaptureProps {
  maxImages?: number;
  onImagesReady: (images: string[]) => void;
}

export default function CameraCapture({
  maxImages = 3,
  onImagesReady,
}: CameraCaptureProps) {
  const {
    videoRef,
    isStreaming,
    error,
    capturedImages,
    startCamera,
    stopCamera,
    capturePhoto,
    removeImage,
  } = useCamera(maxImages);

  useEffect(() => {
    startCamera();
  }, [startCamera]);

  const handleDone = () => {
    stopCamera();
    onImagesReady(capturedImages);
  };

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center">
        <svg
          className="w-12 h-12 text-muted mb-3"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
          <circle cx="12" cy="13" r="4" />
        </svg>
        <p className="text-muted text-sm mb-4">{error}</p>
        <Button variant="secondary" onClick={startCamera}>
          다시 시도
        </Button>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col h-full bg-black">
      {/* Viewfinder */}
      <div className="flex-1 relative overflow-hidden">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover"
        />
        {/* Corner guides */}
        {isStreaming && (
          <div className="absolute inset-8 pointer-events-none">
            <div className="absolute top-0 left-0 w-8 h-8 border-t-2 border-l-2 border-white/70 rounded-tl" />
            <div className="absolute top-0 right-0 w-8 h-8 border-t-2 border-r-2 border-white/70 rounded-tr" />
            <div className="absolute bottom-0 left-0 w-8 h-8 border-b-2 border-l-2 border-white/70 rounded-bl" />
            <div className="absolute bottom-0 right-0 w-8 h-8 border-b-2 border-r-2 border-white/70 rounded-br" />
          </div>
        )}
        {/* Page counter */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-black/50 text-white text-sm px-3 py-1 rounded-full">
          {capturedImages.length}/{maxImages} 페이지
        </div>
      </div>

      {/* Captured thumbnails */}
      {capturedImages.length > 0 && (
        <div className="absolute bottom-28 left-0 right-0 px-4">
          <div className="flex gap-2 overflow-x-auto hide-scrollbar">
            {capturedImages.map((img, i) => (
              <div key={i} className="relative flex-shrink-0">
                <img
                  src={`data:image/jpeg;base64,${img}`}
                  alt={`촬영 ${i + 1}`}
                  className="w-16 h-16 object-cover rounded-lg border-2 border-white"
                />
                <button
                  onClick={() => removeImage(i)}
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full text-xs flex items-center justify-center"
                >
                  &times;
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="bg-black/90 px-6 py-5 flex items-center justify-between safe-area-bottom">
        <div className="w-16" />
        {/* Capture button */}
        <button
          onClick={capturePhoto}
          disabled={!isStreaming || capturedImages.length >= maxImages}
          className="w-18 h-18 rounded-full border-4 border-white flex items-center justify-center disabled:opacity-40"
        >
          <div className="w-14 h-14 rounded-full bg-white active:bg-gray-200 transition-colors" />
        </button>
        {/* Done button */}
        <div className="w-16 flex justify-end">
          {capturedImages.length > 0 && (
            <button
              onClick={handleDone}
              className="text-primary font-medium text-sm"
            >
              완료
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
