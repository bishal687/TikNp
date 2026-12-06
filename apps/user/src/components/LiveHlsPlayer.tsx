import React, { useEffect, useRef } from 'react';
import Hls from 'hls.js';

// Plays an HLS live stream (MediaMTX) via hls.js with native-HLS fallback.
export const LiveHlsPlayer: React.FC<{
  src: string;
  className?: string;
  muted?: boolean;
}> = ({ src, className = '', muted = true }) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return;
    let hls: Hls | null = null;
    if (Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, liveSyncDurationCount: 3 });
      hls.loadSource(src);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        void video.play().catch(() => {});
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = src;
      video.addEventListener('loadedmetadata', () => void video.play().catch(() => {}), { once: true });
    }
    return () => {
      hls?.destroy();
    };
  }, [src]);

  return <video ref={videoRef} muted={muted} playsInline autoPlay className={className} />;
};
