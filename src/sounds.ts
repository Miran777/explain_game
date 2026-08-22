let audioCtx: AudioContext | null = null;

function context(): AudioContext | null {
  const Ctor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  if (audioCtx.state === "suspended") {
    void audioCtx.resume();
  }
  return audioCtx;
}

function tone(
  ctx: AudioContext,
  frequency: number,
  start: number,
  duration: number,
  type: OscillatorType,
  gainValue: number,
) {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

export function playScoreSound() {
  const ctx = context();
  if (!ctx) return;
  const now = ctx.currentTime;
  tone(ctx, 523.25, now, 0.12, "triangle", 0.16);
  tone(ctx, 659.25, now + 0.1, 0.14, "triangle", 0.16);
  tone(ctx, 783.99, now + 0.2, 0.22, "triangle", 0.18);
}

export function playMissSound() {
  const ctx = context();
  if (!ctx) return;
  const now = ctx.currentTime;
  tone(ctx, 196, now, 0.18, "sine", 0.1);
  tone(ctx, 146.83, now + 0.12, 0.22, "sine", 0.08);
}

export function playTimeUpSound() {
  const ctx = context();
  if (!ctx) return;
  const now = ctx.currentTime;
  playNoise(ctx, now, 0.42, 180, 0.22);
  tone(ctx, 90, now, 0.45, "sine", 0.2);
  tone(ctx, 54, now + 0.04, 0.5, "triangle", 0.16);
  tone(ctx, 349.23, now, 0.12, "sawtooth", 0.08);
  tone(ctx, 174.61, now + 0.18, 0.28, "square", 0.07);
}

export function playBombTick(remainingMs: number) {
  const ctx = context();
  if (!ctx) return;
  const now = ctx.currentTime;
  const urgent = remainingMs <= 10_000;
  const critical = remainingMs <= 5_000;

  tone(ctx, critical ? 240 : urgent ? 170 : 120, now, 0.05, "square", critical ? 0.12 : 0.08);
  tone(ctx, critical ? 90 : 70, now, 0.06, "sine", 0.07);
  playNoise(ctx, now, 0.045, urgent ? 1600 : 900, critical ? 0.16 : 0.09);
}

function playNoise(ctx: AudioContext, start: number, duration: number, frequency: number, gainValue: number) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.18));
  }
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  source.buffer = buffer;
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(gainValue, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(start);
  source.stop(start + duration + 0.02);
}

export type SoundKind = "score" | "miss" | "timeup";

export function playSound(kind: SoundKind) {
  if (kind === "score") playScoreSound();
  if (kind === "miss") playMissSound();
  if (kind === "timeup") playTimeUpSound();
}
