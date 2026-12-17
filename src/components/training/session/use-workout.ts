import { App } from '@capacitor/app';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { speak, stopSpeaking } from '@/lib/voice';
import { readCounterSettings, workoutCues } from '@/lib/workout/coach';
import { persistWorkout } from '@/lib/workout/draft';
import { workoutReducer, type Workout, type WorkoutAction } from '@/lib/workout/session';
import { vibrateWorkout } from './device';

function runCues(cues: ReturnType<typeof workoutCues>) {
  if (cues.vibrate) vibrateWorkout();
  if (cues.stop && cues.phrases.length === 0) void stopSpeaking();
  cues.phrases.forEach((phrase, index) => {
    void speak(phrase, { interrupt: cues.stop && index === 0 });
  });
}

export function useWorkout(draftKey: string, initial: Workout | null) {
  const [workout, setWorkout] = useState(initial);
  const state = useRef(workout);
  const [initialCounter] = useState(readCounterSettings);
  const counter = useRef(initialCounter);
  const lastWrite = useRef(0);

  const save = useCallback((next: Workout | null) => {
    state.current = next;
    setWorkout(next);
    persistWorkout(draftKey, next);
  }, [draftKey]);

  const dispatch = useCallback((action: WorkoutAction) => {
    const before = state.current;
    if (!before) return null;
    const after = workoutReducer(before, action);
    if (after === before) return after;
    state.current = after;
    setWorkout(after);
    const cues = workoutCues(before, after, action, counter.current);
    const transition = after.phase !== before.phase || cues.phrases.length || cues.vibrate;
    if (action.type !== 'tick' || transition || action.at - lastWrite.current >= 1000) {
      persistWorkout(draftKey, after);
      lastWrite.current = action.at;
    }
    if (!document.hidden && action.type !== 'restore') runCues(cues);
    return after;
  }, [draftKey]);

  const running = !!workout && workout.phase !== 'setup' && workout.phase !== 'finished';
  useEffect(() => {
    if (!running) return;
    let visible = !document.hidden;
    let nativeActive = true;
    let disposed = false;
    let listener: PluginListenerHandle | undefined;
    const checkpoint = () => {
      if (!visible) return;
      const next = dispatch({ type: 'tick', at: Date.now() });
      if (next) persistWorkout(draftKey, next);
      visible = false;
      void stopSpeaking();
    };
    const syncVisibility = () => {
      if (document.hidden || !nativeActive) checkpoint();
      else if (!visible) {
        visible = true;
        dispatch({ type: 'restore', at: Date.now() });
      }
    };
    if (Capacitor.isNativePlatform()) {
      void App.addListener('appStateChange', ({ isActive }) => {
        nativeActive = isActive;
        syncVisibility();
      }).then((handle) => {
        if (disposed) return handle.remove();
        listener = handle;
      }).catch(() => undefined);
    }
    const timer = window.setInterval(() => {
      if (visible && !document.hidden) dispatch({ type: 'tick', at: Date.now() });
    }, 200);
    document.addEventListener('visibilitychange', syncVisibility);
    window.addEventListener('pagehide', checkpoint);
    window.addEventListener('pageshow', syncVisibility);
    return () => {
      disposed = true;
      void listener?.remove().catch(() => undefined);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', syncVisibility);
      window.removeEventListener('pagehide', checkpoint);
      window.removeEventListener('pageshow', syncVisibility);
    };
  }, [running, dispatch, draftKey]);

  useEffect(() => {
    if (state.current) persistWorkout(draftKey, state.current);
    return () => {
      if (state.current?.startedAt != null) void stopSpeaking();
    };
  }, [draftKey]);

  return { workout, save, dispatch, counter };
}
