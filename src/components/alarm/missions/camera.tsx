import styles from './missions.module.css';
import { Camera, ImagePlus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MissionButton, secondaryClass } from './controls';

const IMAGE_SIZE = 384;

export function squareFrame(source: CanvasImageSource, width: number, height: number) {
  const size = Math.min(width, height);
  if (!size) throw new Error('Empty frame');

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = IMAGE_SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  context.drawImage(source, (width - size) / 2, (height - size) / 2, size, size, 0, 0, IMAGE_SIZE, IMAGE_SIZE);
  return canvas;
}

export function makeThumbnail(image: HTMLCanvasElement) {
  const thumbnail = document.createElement('canvas');
  thumbnail.width = thumbnail.height = 112;
  const context = thumbnail.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  context.drawImage(image, 0, 0, 112, 112);
  return thumbnail.toDataURL('image/jpeg', 0.75);
}

export function MissionCamera({ onImage, onUnavailable, disabled, autoStart = false }: {
  onImage: (canvas: HTMLCanvasElement) => Promise<void>;
  onUnavailable?: () => void;
  disabled?: boolean;
  autoStart?: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const stream = useRef<MediaStream>();
  const cameraRequest = useRef(0);
  const processing = useRef(false);
  const [camera, setCamera] = useState<'idle' | 'starting' | 'live' | 'error'>('idle');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function stopCamera() {
    cameraRequest.current++;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = undefined;
    if (video.current) video.current.srcObject = null;
  }

  async function startCamera() {
    stopCamera();
    const request = cameraRequest.current;
    setCamera('starting');
    try {
      const current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 720 }, height: { ideal: 720 } },
      });
      if (request !== cameraRequest.current || !video.current) {
        current.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = current;
      video.current.srcObject = current;
      await video.current.play();
      if (request === cameraRequest.current) setCamera('live');
    } catch {
      if (request !== cameraRequest.current) return;
      stopCamera();
      setCamera('error');
      onUnavailable?.();
    }
  }

  useEffect(() => {
    if (autoStart) void startCamera();
    return stopCamera;
    // Open once per mount. The request id also cancels a late permission response.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  async function processImage(readFrame: () => HTMLCanvasElement | Promise<HTMLCanvasElement>) {
    if (processing.current || disabled) return;
    processing.current = true;
    setBusy(true);
    setError('');
    try {
      await onImage(await readFrame());
    } catch {
      setError('Bilden gick inte att läsa. Ta en ny bild.');
    } finally {
      processing.current = false;
      setBusy(false);
    }
  }

  async function readFile(file: File) {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return squareFrame(image, image.naturalWidth, image.naturalHeight);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  return <div className={styles.shortGroup}>
    <div className={styles.viewfinder}>
      <video ref={video} className={styles.video} data-live={camera === 'live'} muted playsInline />
      {camera === 'live' ? (
        <div aria-hidden="true" className={styles.reticle} />
      ) : (
        <div className={styles.cameraMessage}>
          <Camera className={styles.cameraIcon} aria-hidden="true" />
          <span role="status">{camera === 'starting' ? 'Öppnar kameran …' :
            camera === 'error' ? 'Kameran kunde inte öppnas. Prova kameravalet nedan.' : 'Placera motivet i mitten av bilden.'}</span>
        </div>
      )}
    </div>
    {camera === 'live' ? (
      <MissionButton disabled={busy || disabled} onClick={() => void processImage(() => {
        const frame = video.current;
        if (!frame) throw new Error('Video unavailable');
        return squareFrame(frame, frame.videoWidth, frame.videoHeight);
      })}>{busy ? 'Läser bilden …' : 'Ta foto'}</MissionButton>
    ) : (
      <MissionButton disabled={camera === 'starting' || busy || disabled} onClick={() => void startCamera()}>
        {camera === 'error' ? 'Försök öppna kameran igen' : 'Öppna kameran'}
      </MissionButton>
    )}
    <button type="button" className={`${secondaryClass} ${styles.fileButton}`}
      disabled={busy || disabled} onClick={() => input.current?.click()}>
      <ImagePlus size={17} aria-hidden="true" />Använd telefonens kamera
    </button>
    <input ref={input} hidden type="file" accept="image/*" capture="environment"
      onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (file) void processImage(() => readFile(file));
      }} />
    {error && <p role="status" className={styles.text}>{error}</p>}
  </div>;
}
