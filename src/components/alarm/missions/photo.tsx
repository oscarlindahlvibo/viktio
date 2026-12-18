import styles from './missions.module.css';
import { useEffect, useRef, useState } from 'react';
import { matchPhoto } from '@/lib/alarm/missions/similarity';
import { photoStore, PHOTO_REFERENCE_COUNT, type PhotoReference } from '@/lib/alarm/missions/storage';
import { makeThumbnail, MissionCamera } from './camera';
import { fieldClass, MissionButton, secondaryClass } from './controls';

const MAX_PHOTO_ATTEMPTS = 3;

const loadEmbedder = () => import('@/lib/alarm/missions/embedder');
export const preparePhotoMission = () => loadEmbedder().then(({ warmImageEmbedder }) => warmImageEmbedder());
const embed = (image: HTMLCanvasElement) => loadEmbedder().then(({ embedImage }) => embedImage(image));

function usePhotoModel() {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    void preparePhotoMission().then(
      () => { if (active) setStatus('ready'); },
      () => { if (active) setStatus('error'); },
    );
    return () => { active = false; };
  }, [retry]);
  return { status, retry: () => { setStatus('loading'); setRetry((current) => current + 1); } };
}

export function PhotoRegistration({ onSave }: {
  onSave: (reference: PhotoReference, label: string) => void;
}) {
  const model = usePhotoModel();
  const [label, setLabel] = useState('');
  const [photos, setPhotos] = useState<{ embedding: number[]; thumbnail: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const active = useRef(false);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  async function save() {
    setSaving(true);
    setError('');
    try {
      const reference = {
        id: crypto.randomUUID(),
        embeddings: photos.map((photo) => photo.embedding),
        thumbnail: photos[0].thumbnail,
      };
      await photoStore().save(reference);
      if (active.current) onSave(reference, label.trim());
    } catch {
      if (active.current) setError('Referensen kunde inte sparas på enheten. Försök igen.');
    } finally {
      if (active.current) setSaving(false);
    }
  }

  return <div className={styles.group}>
    <label className={styles.fieldLabel}>
      <span>Namn på motivet</span>
      <input className={fieldClass} value={label} maxLength={60} placeholder="Till exempel toaletten"
        onChange={(event) => setLabel(event.currentTarget.value)} />
    </label>
    <p className={styles.mutedText} role="status">
      {photos.length} av {PHOTO_REFERENCE_COUNT} foton. {[
        'Börja rakt framifrån.', 'Byt vinkel lite åt ena sidan.', 'Ta den sista bilden från andra sidan.',
        'Bilderna är redo att sparas.',
      ][photos.length]}
    </p>
    {photos.length > 0 && <div className={styles.keypad}>
      {photos.map((photo, index) => (
        <img key={index} src={photo.thumbnail} alt={`Foto ${index + 1}`} className={styles.captured} />
      ))}
    </div>}
    {photos.length < PHOTO_REFERENCE_COUNT ? <>
      {model.status === 'loading' && <p role="status" className={styles.text}>Förbereder bildigenkänningen …</p>}
      {model.status === 'error' && <>
        <p role="status" className={styles.text}>Bildigenkänningen kunde inte starta.</p>
        <button type="button" className={secondaryClass} onClick={model.retry}>Försök igen</button>
      </>}
      <MissionCamera disabled={model.status !== 'ready'} onImage={async (image) => {
        const photo = { embedding: await embed(image), thumbnail: makeThumbnail(image) };
        setPhotos((current) => [...current, photo]);
      }} />
    </> : <MissionButton disabled={!label.trim() || saving} onClick={() => void save()}>
      {saving ? 'Sparar …' : 'Spara fotouppdrag'}
    </MissionButton>}
    {photos.length > 0 && <button type="button" disabled={saving} className={secondaryClass}
      onClick={() => setPhotos([])}>Ta om bilderna</button>}
    {error && <p role="status" className={styles.text}>{error}</p>}
    <p className={styles.caption}>En miniatyr och bildreferenser sparas på den här enheten.</p>
  </div>;
}

export function PhotoChallenge({ label, referenceId, onComplete, onBlocked }: {
  label: string;
  referenceId: string;
  onComplete: () => void;
  onBlocked: () => void;
}) {
  const [reference, setReference] = useState<PhotoReference | null>();
  const [attempts, setAttempts] = useState(0);
  const [feedback, setFeedback] = useState('');
  const challengeActive = useRef(false);
  const model = usePhotoModel();

  useEffect(() => {
    challengeActive.current = true;
    let active = true;
    async function readReference() {
      try {
        const saved = await photoStore().load(referenceId);
        if (!active) return;
        if (saved?.embeddings.length === PHOTO_REFERENCE_COUNT) {
          setReference(saved);
        } else {
          setReference(null);
          onBlocked();
        }
      } catch {
        if (active) {
          setReference(null);
          onBlocked();
        }
      }
    }
    void readReference();
    return () => { active = false; challengeActive.current = false; };
  }, [referenceId, onBlocked]);

  useEffect(() => {
    if (model.status === 'error') onBlocked();
  }, [model.status, onBlocked]);

  return <div className={styles.group}>
    {reference && <div className={styles.reference}>
      <img src={reference.thumbnail} alt="Sparad bildreferens" className={styles.refThumbnail} />
      <p className={styles.lightText}>Rikta kameran mot <strong className={styles.bright}>{label}</strong>.</p>
    </div>}
    <div role="status" className={styles.feedback}>
      {reference === null ? 'Den sparade bildreferensen finns inte på den här enheten.' :
        model.status === 'error' ? 'Bildigenkänningen kunde inte starta.' :
        model.status === 'loading' || !reference ? 'Förbereder bildigenkänningen …' : feedback}
    </div>
    {model.status === 'error' && reference && <button type="button" className={secondaryClass}
      onClick={model.retry}>Försök igen</button>}
    {reference && <MissionCamera autoStart disabled={model.status !== 'ready'}
      onUnavailable={onBlocked} onImage={async (image) => {
        try {
          const { result } = matchPhoto(await embed(image), reference.embeddings);
          if (!challengeActive.current) return;
          if (result === 'match') {
            onComplete();
            return;
          }
          setFeedback(result === 'near' ? 'Nästan, gå närmare och försök igen.' : 'Det där ser inte ut som ditt valda motiv.');
          setAttempts(attempts + 1);
          if (attempts + 1 >= MAX_PHOTO_ATTEMPTS) onBlocked();
        } catch {
          if (!challengeActive.current) return;
          setFeedback('Bilden kunde inte jämföras. Försök igen eller välj matte.');
          onBlocked();
        }
      }} />}
  </div>;
}
