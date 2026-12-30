interface Timer {
  id: number;
  label: string;
  seconds: number;
  endsAt: number;
  /** Seconds that were left when you paused it. */
  paused?: number;
}

/** Kitchen timers. They keep running when you move to another step or recipe. */
class Timers {
  list = $state<Timer[]>([]);
  now = $state(Date.now());
  #id = 0;
  #ticking: ReturnType<typeof setInterval> | undefined;
  #rung = new Set<number>();
  #audio: AudioContext | undefined;

  /** Tapping the same time again never makes a second timer: it carries on a paused one and
   *  restarts one that rang. */
  start(label: string, seconds: number) {
    const same = this.list.find((t) => t.label === label && t.seconds === seconds);
    if (same?.paused !== undefined) return this.resume(same);
    if (same && !this.#rung.has(same.id)) return;
    if (same) this.remove(same.id);
    this.#allowSound();
    this.now = Date.now();
    this.list.push({ id: ++this.#id, label, seconds, endsAt: this.now + seconds * 1000 });
    this.#startTicking();
  }

  pause(timer: Timer) {
    this.now = Date.now();
    // At 0 it is about to ring, so let it.
    timer.paused = this.left(timer) || undefined;
  }

  resume(timer: Timer) {
    this.#allowSound();
    this.now = Date.now();
    timer.endsAt = this.now + this.left(timer) * 1000;
    timer.paused = undefined;
    this.#startTicking();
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
    return timer.paused ?? Math.max(0, (timer.endsAt - this.now) / 1000);
  }

  /** Browsers only allow sound that begins with a tap, so open it then, not when time is up. */
  #allowSound() {
    this.#audio ??= typeof AudioContext === "undefined" ? undefined : new AudioContext();
    void this.#audio?.resume();
  }

  #startTicking() {
    this.#ticking ??= setInterval(() => this.#tick(), 250);
  }

  #stopTicking() {
    clearInterval(this.#ticking);
    this.#ticking = undefined;
  }

  #tick() {
    this.now = Date.now();
    if (this.list.every((t) => t.paused !== undefined || this.#rung.has(t.id))) this.#stopTicking();
    for (const t of this.list) {
      if (this.left(t) > 0 || this.#rung.has(t.id)) continue;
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
