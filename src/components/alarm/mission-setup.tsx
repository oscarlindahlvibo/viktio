import styles from './missions/missions.module.css';
import { useEffect, useRef, useState } from 'react';
import { Check, Play } from 'lucide-react';
import type { AlarmMission, MissionSetupProps } from '@/lib/alarm/contract';
import { DIFFICULTIES, MATH_COUNTS, MISSIONS, SHAKE_COUNTS } from '@/lib/alarm/missions/options';
import { photoStore } from '@/lib/alarm/missions/storage';
import { MissionPreview } from './mission-runner';
import { MissionArt } from './missions/art';
import { BarcodeRegistration } from './missions/barcode';
import { fieldClass, secondaryClass } from './missions/controls';
import { PhotoRegistration } from './missions/photo';

function PhotoSummary({ referenceId, label }: { referenceId: string; label: string }) {
  const [thumbnail, setThumbnail] = useState<string | null>();
  useEffect(() => {
    let active = true;
    async function read() {
      try {
        const saved = await photoStore().load(referenceId);
        if (active) setThumbnail(saved?.thumbnail ?? null);
      } catch {
        if (active) setThumbnail(null);
      }
    }
    void read();
    return () => { active = false; };
  }, [referenceId]);

  return <div className={styles.refSummary}>
    {thumbnail && <img src={thumbnail} alt="Sparad bildreferens" className={styles.setupThumbnail} />}
    <div className={styles.minWidth}>
      <p className={styles.label}>{label}</p>
      <p className={styles.mutedText}>{thumbnail === null
        ? 'Bildreferensen saknas på den här enheten.' : 'Tre foton på samma motiv'}</p>
    </div>
  </div>;
}

export function MissionSetup({ value, onChange }: MissionSetupProps) {
  const [registration, setRegistration] = useState<'photo' | 'barcode'>();
  const [preview, setPreview] = useState<AlarmMission>();
  const [tested, setTested] = useState(false);
  const previewButton = useRef<HTMLButtonElement>(null);
  const selected = registration ?? value.kind;

  useEffect(() => {
    if (registration && registration === value.kind) return;
    setRegistration(undefined);
  }, [value.kind]); // Reset a draft when the parent replaces the alarm's mission kind.

  function choose(kind: AlarmMission['kind']) {
    setTested(false);
    if (kind === value.kind) {
      setRegistration(undefined);
      return;
    }
    if (kind === 'photo' || kind === 'barcode') {
      setRegistration(kind);
      return;
    }
    setRegistration(undefined);
    if (kind === 'math') onChange({ kind, difficulty: 1, count: 3 });
    else if (kind === 'shake') onChange({ kind, count: 10 });
    else onChange({ kind: 'none' });
  }

  function closePreview() {
    setPreview(undefined);
    previewButton.current?.focus();
  }

  return <section aria-label="Väckningsuppdrag" className={styles.spacedGroup}>
    <div>
      <h2 className={styles.setupTitle}>Väckningsuppdrag</h2>
      <p className={styles.setupHelp}>Välj vad du vill göra för att stänga av larmet.</p>
    </div>
    <div className={styles.cards}>
      {(['photo', 'barcode', 'math', 'shake'] as const).map((kind) => (
        <button key={kind} type="button" aria-pressed={selected === kind} onClick={() => choose(kind)}
          className={styles.card}>
          <MissionArt kind={kind} />
          {selected === kind && <Check size={17} aria-hidden="true" className={styles.selectedIcon} />}
          <span className={styles.cardTitle}>{MISSIONS[kind].title}</span>
          <span className={styles.caption}>{MISSIONS[kind].description}</span>
        </button>
      ))}
    </div>
    <button type="button" aria-pressed={selected === 'none'} className={secondaryClass} onClick={() => choose('none')}>
      {selected === 'none' && <Check className={styles.checkIcon} size={16} aria-hidden="true" />}
      Inget uppdrag
    </button>

    {registration && <div className={styles.registration}>
      {registration === 'photo' ? <PhotoRegistration onSave={(reference, label) => {
        onChange({ kind: 'photo', referenceId: reference.id, label });
        setRegistration(undefined);
      }} /> : <BarcodeRegistration onSave={(code, label) => {
        onChange({ kind: 'barcode', code, label });
        setRegistration(undefined);
      }} />}
      {value.kind !== 'none' && <p className={styles.caption}>Ditt sparade uppdrag gäller tills du sparar det nya.</p>}
      <button type="button" className={secondaryClass} onClick={() => setRegistration(undefined)}>Avbryt registrering</button>
    </div>}

    {!registration && value.kind !== 'none' && <div className={styles.details}>
      {value.kind === 'photo' && <PhotoSummary key={value.referenceId} referenceId={value.referenceId} label={value.label} />}
      {value.kind === 'barcode' && <div>
        <p className={styles.label}>{value.label}</p>
        <p className={styles.savedCode}>{value.code}</p>
      </div>}
      {value.kind === 'math' && <label className={styles.fieldLabel}>
        <span>Svårighetsgrad</span>
        <select className={fieldClass} value={value.difficulty} onChange={(event) => {
          setTested(false);
          onChange({ ...value, difficulty: Number(event.currentTarget.value) as typeof value.difficulty });
        }}>
          {Object.entries(DIFFICULTIES).map(([level, title]) => <option key={level} value={level}>{title}</option>)}
        </select>
      </label>}
      {(value.kind === 'math' || value.kind === 'shake') && <label className={styles.fieldLabel}>
        <span>{value.kind === 'math' ? 'Antal mattetal' : 'Antal skakningar'}</span>
        <select className={fieldClass} value={value.count} onChange={(event) => {
          setTested(false);
          onChange({ ...value, count: Number(event.currentTarget.value) });
        }}>
          {(value.kind === 'math' ? MATH_COUNTS : SHAKE_COUNTS).map((count) => <option key={count} value={count}>{count}</option>)}
        </select>
      </label>}
      {(value.kind === 'photo' || value.kind === 'barcode') && <button type="button" className={secondaryClass}
        onClick={() => { setTested(false); setRegistration(value.kind); }}>Byt {value.kind === 'photo' ? 'bildreferens' : 'vara'}</button>}
      <button ref={previewButton} type="button" className={secondaryClass} onClick={() => {
        setTested(false);
        setPreview(value);
      }}><Play className={styles.playIcon} size={17} aria-hidden="true" />Provkör uppdraget</button>
      {tested && <p role="status" className={styles.tested}>Provkörningen är klar.</p>}
    </div>}

    {preview && <MissionPreview mission={preview} onClose={closePreview} onComplete={() => {
      closePreview();
      setTested(true);
    }} />}
  </section>;
}
