import styles from './missions/missions.module.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { MissionRunnerProps } from '@/lib/alarm/contract';
import { FALLBACK_MISSION, missionTarget } from '@/lib/alarm/missions/options';
import { MissionArt } from './missions/art';
import { BarcodeChallenge } from './missions/barcode';
import { MissionButton, secondaryClass } from './missions/controls';
import { MathChallenge } from './missions/math-challenge';
import { PhotoChallenge } from './missions/photo';
import { ShakeChallenge } from './missions/shake-challenge';

export { preparePhotoMission } from './missions/photo';

const titles = {
  none: 'Larmet ringer',
  photo: 'Fota ditt motiv',
  barcode: 'Hitta din vara',
  math: 'Lös mattetalen',
  shake: 'Skaka telefonen',
};

function MissionScreen({ mission, onComplete, onClose }: MissionRunnerProps & { onClose?: () => void }) {
  const [alternative, setAlternative] = useState(false);
  const [showAlternative, setShowAlternative] = useState(false);
  const [done, setDone] = useState(false);
  const completed = useRef(false);
  const completion = useRef(onComplete);
  completion.current = onComplete;
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const handleComplete = useCallback(() => {
    if (completed.current) return;
    completed.current = true;
    setDone(true);
    completion.current();
  }, []);
  const offerAlternative = useCallback(() => setShowAlternative(true), []);
  const hardware = mission.kind === 'photo' || mission.kind === 'barcode' || mission.kind === 'shake';

  useEffect(() => {
    if (!hardware || alternative || done) return;
    const timeout = window.setTimeout(offerAlternative, 25_000);
    return () => window.clearTimeout(timeout);
  }, [alternative, done, hardware, offerAlternative]);

  useEffect(() => {
    const screen = dialog.current;
    screen?.showModal();
    return () => screen?.close();
  }, []);
  useEffect(() => { heading.current?.focus(); }, [alternative]);

  const current = alternative ? FALLBACK_MISSION : mission;
  return createPortal(
    <dialog ref={dialog} aria-label={onClose ? 'Provkör väckningsuppdrag' : 'Väckningsuppdrag'}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
      className={styles.screen}
      style={{
        paddingTop: 'max(0.85rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.85rem, env(safe-area-inset-bottom))',
        colorScheme: 'dark',
      }}>
      <div className={styles.screenBody}>
        {onClose && <button type="button" aria-label="Stäng provkörning"
          className={styles.close}
          onClick={onClose}><X size={20} aria-hidden="true" /></button>}
        <header className={styles.heading}>
          {current.kind !== 'shake' && current.kind !== 'math' && (
            <div className={styles.headingArt}>
              <MissionArt kind={current.kind} />
            </div>
          )}
          <p className={styles.eyebrow}>{onClose ? 'Provkörning' : 'Väckning'}</p>
          <h1 ref={heading} tabIndex={-1} className={styles.title}>
            {done ? 'Uppdraget är klart' : alternative ? 'Alternativt uppdrag' : titles[current.kind]}
          </h1>
        </header>
        {done ? <p role="status" className={styles.centerLight}>Klart</p> : <>
          {current.kind === 'none' && <MissionButton onClick={handleComplete}>Stäng av larmet</MissionButton>}
          {current.kind === 'photo' && <PhotoChallenge key={current.referenceId} label={current.label}
            referenceId={current.referenceId} onBlocked={offerAlternative} onComplete={handleComplete} />}
          {current.kind === 'barcode' && <BarcodeChallenge label={current.label} expectedCode={current.code}
            onBlocked={offerAlternative} onComplete={handleComplete} />}
          {current.kind === 'math' && <MathChallenge difficulty={current.difficulty}
            target={missionTarget(current.count, 3, 5)} onComplete={handleComplete} />}
          {current.kind === 'shake' && <ShakeChallenge target={missionTarget(current.count, 10, 30)}
            onBlocked={offerAlternative} onComplete={handleComplete} />}
          {showAlternative && !alternative && <button type="button" className={secondaryClass}
            onClick={() => setAlternative(true)}>Lös två svårare mattetal i stället</button>}
        </>}
      </div>
    </dialog>,
    document.body,
  );
}

export function MissionRunner(props: MissionRunnerProps) {
  return <MissionScreen {...props} />;
}

export function MissionPreview(props: MissionRunnerProps & { onClose: () => void }) {
  return <MissionScreen {...props} />;
}
