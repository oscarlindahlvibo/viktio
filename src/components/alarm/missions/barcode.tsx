import styles from './missions.module.css';
import { Capacitor } from '@capacitor/core';
import { ScanLine } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { fieldClass, MissionButton, secondaryClass } from './controls';

function ScanButton({ onCode, onUnavailable }: { onCode: (code: string) => void; onUnavailable?: () => void }) {
  const [webScanning, setWebScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const frameId = `mission-scanner-${useId().replace(/:/g, '')}`;
  const live = useRef(false);
  const resultHandler = useRef(onCode);
  resultHandler.current = onCode;
  const unavailableHandler = useRef(onUnavailable);
  unavailableHandler.current = onUnavailable;

  useEffect(() => {
    live.current = true;
    return () => { live.current = false; };
  }, []);

  useEffect(() => {
    if (!webScanning) return;
    let active = true;
    let dispose: (() => void) | undefined;

    // The Capacitor scanner uses this decoder on web. Owning the preview lets us
    // release its camera when the challenge closes or switches to math.
    void import('html5-qrcode').then(async ({ Html5Qrcode }) => {
      if (!active) return;
      const scanner = new Html5Qrcode(frameId);
      let accepting = true;
      const started = scanner.start(
        { facingMode: 'environment' }, { fps: 8 },
        (code) => {
          if (!active || !accepting || !code.trim()) return;
          accepting = false;
          setWebScanning(false);
          resultHandler.current(code.trim());
        },
        () => { /* Keep scanning frames without a readable barcode. */ },
      );
      dispose = () => { void started.then(() => scanner.stop()).catch(() => undefined); };
      await started;
    }).catch(() => {
      if (!active) return;
      setWebScanning(false);
      setError('Skannern kunde inte öppna kameran.');
      unavailableHandler.current?.();
    });

    return () => {
      active = false;
      dispose?.();
    };
  }, [frameId, webScanning]);

  async function scan() {
    setError('');
    if (!Capacitor.isNativePlatform()) {
      setWebScanning(true);
      return;
    }
    setBusy(true);
    try {
      const {
        CapacitorBarcodeScanner, CapacitorBarcodeScannerTypeHint, CapacitorBarcodeScannerCameraDirection,
      } = await import('@capacitor/barcode-scanner');
      if (!live.current) return;
      const { ScanResult } = await CapacitorBarcodeScanner.scanBarcode({
        hint: CapacitorBarcodeScannerTypeHint.ALL,
        cameraDirection: CapacitorBarcodeScannerCameraDirection.BACK,
        scanInstructions: 'Rikta kameran mot streckkoden',
      });
      if (live.current && ScanResult?.trim()) resultHandler.current(ScanResult.trim());
    } catch {
      if (live.current) {
        setError('Skanningen slutfördes inte. Prova igen.');
        unavailableHandler.current?.();
      }
    } finally {
      if (live.current) setBusy(false);
    }
  }

  return <div className={styles.shortGroup}>
    {webScanning ? <>
      <div id={frameId} className={styles.scanner} />
      <button type="button" className={secondaryClass} onClick={() => setWebScanning(false)}>Avbryt skanning</button>
    </> : <MissionButton disabled={busy} onClick={() => void scan()}>
      <ScanLine size={19} aria-hidden="true" />{busy ? 'Öppnar skannern …' : 'Skanna streckkod'}
    </MissionButton>}
    {error && <p role="status" className={styles.text}>{error}</p>}
  </div>;
}

export function BarcodeRegistration({ onSave }: { onSave: (code: string, label: string) => void }) {
  const [code, setCode] = useState('');
  const [label, setLabel] = useState('');
  return <div className={styles.group}>
    <label className={styles.fieldLabel}>
      <span>Namn på varan</span>
      <input className={fieldClass} value={label} maxLength={60} placeholder="Till exempel tandkrämen"
        onChange={(event) => setLabel(event.currentTarget.value)} />
    </label>
    <ScanButton onCode={setCode} />
    {code && <p role="status" className={styles.scannedCode}>Skannad kod <strong>{code}</strong></p>}
    <MissionButton disabled={!code || !label.trim()} onClick={() => onSave(code, label.trim())}>Spara streckkodsuppdrag</MissionButton>
  </div>;
}

export function BarcodeChallenge({ label, expectedCode, onComplete, onBlocked }: {
  label: string;
  expectedCode: string;
  onComplete: () => void;
  onBlocked: () => void;
}) {
  const [attempts, setAttempts] = useState(0);
  return <div className={styles.spacedGroup}>
    <p className={styles.centerLight}>Skanna streckkoden på <strong className={styles.bright}>{label}</strong>.</p>
    <ScanButton onUnavailable={onBlocked} onCode={(code) => {
      if (code === expectedCode) onComplete();
      else {
        setAttempts(attempts + 1);
        if (attempts + 1 >= 3) onBlocked();
      }
    }} />
    {attempts > 0 && <p key={attempts} role="status" className={styles.feedback}>Det är en annan streckkod. Prova igen.</p>}
  </div>;
}
