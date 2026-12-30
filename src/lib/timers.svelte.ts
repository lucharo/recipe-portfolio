export interface Timer {
  id: number;
  label: string;
  endsAt: number;
}

/** Kitchen timers. They keep running when you move to another step or recipe. */
class Timers {
  list = $state<Timer[]>([]);
  now = $state(Date.now());
  #id = 0;
  #ticking: ReturnType<typeof setInterval> | undefined;
  #rung = new Set<number>();
  #audio: AudioContext | undefined;

  start(label: string, seconds: number) {
    // Browsers only allow sound that begins with a tap, so open it here, not when time is up.
    this.#audio ??= typeof AudioContext === "undefined" ? undefined : new AudioContext();
    void this.#audio?.resume();
    this.now = Date.now();
    this.list.push({ id: ++this.#id, label, endsAt: this.now + seconds * 1000 });
    this.#ticking ??= setInterval(() => this.#tick(), 250);
  }

  remove(id: number) {
    this.list = this.list.filter((t) => t.id !== id);
    this.#rung.delete(id);
    if (this.list.length === 0) {
      this.#stopTicking();
      void this.#audio?.close();
      this.#audio = undefined;
    }
  }

  left(timer: Timer) {
    return Math.max(0, (timer.endsAt - this.now) / 1000);
  }

  #stopTicking() {
    clearInterval(this.#ticking);
    this.#ticking = undefined;
  }

  #tick() {
    this.now = Date.now();
    if (this.list.every((t) => this.#rung.has(t.id))) this.#stopTicking();
    for (const t of this.list) {
      if (t.endsAt > this.now || this.#rung.has(t.id)) continue;
      this.#rung.add(t.id);
      navigator.vibrate?.([300, 150, 300]);
      this.#beep();
    }
  }

  #beep() {
    const audio = this.#audio;
    if (!audio) return;
    for (let i = 0; i < 6; i++) {
      const at = audio.currentTime + i * 0.45;
      const tone = audio.createOscillator();
      const volume = audio.createGain();
      tone.frequency.value = 880;
      volume.gain.setValueAtTime(0.25, at);
      volume.gain.exponentialRampToValueAtTime(0.001, at + 0.3);
      tone.connect(volume).connect(audio.destination);
      tone.start(at);
      tone.stop(at + 0.3);
    }
  }
}

export const timers = new Timers();
