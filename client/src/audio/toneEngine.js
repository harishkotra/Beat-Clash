import * as Tone from "tone";

class ToneEngine {
  constructor() {
    this.initialized = false;
    this.transportBeatEvent = null;
    this.transportStopEvent = null;
    this.hatLoop = null;
    this.kickLoop = null;
    this.snareLoop = null;
    this.kick = null;
    this.snare = null;
    this.hat = null;
    this.startedAt = 0;
    this.bpm = 96;
  }

  async init() {
    if (this.initialized) return;

    await Tone.start();

    this.kick = new Tone.MembraneSynth({
      pitchDecay: 0.02,
      octaves: 4,
      oscillator: { type: "sine" },
      envelope: { attack: 0.001, decay: 0.4, sustain: 0 }
    }).toDestination();

    this.snare = new Tone.NoiseSynth({
      noise: { type: "white" },
      envelope: { attack: 0.001, decay: 0.16, sustain: 0 }
    }).toDestination();

    this.hat = new Tone.MetalSynth({
      frequency: 300,
      envelope: { attack: 0.001, decay: 0.07, release: 0.01 },
      harmonicity: 5.1,
      modulationIndex: 32,
      resonance: 3000
    }).toDestination();

    this.initialized = true;
  }

  startSession({ bpm, totalBeats, onBeat, onEnd }) {
    this.stop();

    this.bpm = bpm;
    Tone.Transport.bpm.value = bpm;
    Tone.Transport.timeSignature = 4;

    this.kickLoop = new Tone.Sequence(
      (time, hit) => {
        if (hit) this.kick.triggerAttackRelease("C1", "8n", time, 0.9);
      },
      [1, 0, 0, 0, 1, 0, 0, 0],
      "8n"
    ).start(0);

    this.snareLoop = new Tone.Sequence(
      (time, hit) => {
        if (hit) this.snare.triggerAttackRelease("16n", time, 0.35);
      },
      [0, 0, 1, 0, 0, 0, 1, 0],
      "8n"
    ).start(0);

    this.hatLoop = new Tone.Sequence(
      (time, hit) => {
        if (hit) this.hat.triggerAttackRelease("32n", time, 0.14);
      },
      [1, 1, 1, 1, 1, 1, 1, 1],
      "8n"
    ).start(0);

    let beatCount = 0;
    this.transportBeatEvent = Tone.Transport.scheduleRepeat((time) => {
      const beatIndex = beatCount;
      Tone.Draw.schedule(() => {
        onBeat(beatIndex, time);
      }, time);
      beatCount += 1;
    }, "4n");

    const totalSeconds = totalBeats * (60 / bpm);
    this.transportStopEvent = Tone.Transport.scheduleOnce((time) => {
      Tone.Draw.schedule(() => onEnd(), time);
    }, totalSeconds);

    const startDelay = 0.1;
    this.startedAt = Tone.now() + startDelay;
    Tone.Transport.start(`+${startDelay}`);
  }

  getBeatTimes(totalBeats) {
    const beatDuration = 60 / this.bpm;
    return Array.from({ length: totalBeats }, (_, i) => this.startedAt + i * beatDuration);
  }

  getCurrentBeatFloat() {
    if (!Tone.Transport.state || Tone.Transport.state !== "started") return 0;
    const elapsed = Tone.Transport.seconds;
    const beatDuration = 60 / this.bpm;
    return elapsed / beatDuration;
  }

  stop() {
    if (this.transportBeatEvent !== null) {
      Tone.Transport.clear(this.transportBeatEvent);
      this.transportBeatEvent = null;
    }

    if (this.transportStopEvent !== null) {
      Tone.Transport.clear(this.transportStopEvent);
      this.transportStopEvent = null;
    }

    this.kickLoop?.dispose();
    this.snareLoop?.dispose();
    this.hatLoop?.dispose();
    this.kickLoop = null;
    this.snareLoop = null;
    this.hatLoop = null;

    Tone.Transport.stop();
    Tone.Transport.cancel(0);
    Tone.Transport.position = 0;
  }
}

export const toneEngine = new ToneEngine();
