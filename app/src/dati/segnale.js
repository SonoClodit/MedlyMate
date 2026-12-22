// Suono breve delle tappe di Focus, generato dal browser (nessun file). Si sente solo con l'app aperta e, su iPhone
// e iPad, solo dopo un tocco: l'audio si sblocca a ogni tocco (iOS lo sospende quando l'app va in secondo piano).
let audio = null;

export function preparaSuono() {
  const sblocca = () => {
    const Contesto = window.AudioContext ?? window.webkitAudioContext;
    if (!Contesto) return;
    audio ??= new Contesto();
    if (audio.state !== 'running') audio.resume().catch(() => {});
  };
  const eventi = ['pointerup', 'touchend', 'keydown'];
  eventi.forEach((e) => window.addEventListener(e, sblocca, { passive: true }));
  return () => eventi.forEach((e) => window.removeEventListener(e, sblocca));
}

export function suona() {
  if (audio?.state !== 'running') return;
  [[0, 880], [0.22, 1175]].forEach(([dopo, hz]) => {
    const nota = audio.createOscillator();
    const volume = audio.createGain();
    const da = audio.currentTime + dopo;
    nota.frequency.value = hz;
    volume.gain.setValueAtTime(0.0001, da);
    volume.gain.exponentialRampToValueAtTime(0.25, da + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, da + 0.3);
    nota.connect(volume).connect(audio.destination);
    nota.start(da);
    nota.stop(da + 0.32);
  });
}
