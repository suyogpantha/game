/* ------------------------------------------------------------------ *
 *  Tiny WebAudio sound kit — synthesised, no asset files.
 * ------------------------------------------------------------------ */

let context = null;
let muted = false;

try {
    muted = localStorage.getItem("subway-dash-muted") === "1";
} catch {
    muted = false;
}

function ensureContext() {
    if (!context) {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor) return null;
        context = new AudioCtor();
    }
    if (context.state === "suspended") {
        context.resume().catch(() => {});
    }
    return context;
}

function tone(frequency, duration = 0.12, type = "sine", volume = 0.05, glideTo = null, delay = 0) {
    if (muted) return;
    const ctx = ensureContext();
    if (!ctx) return;

    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    if (glideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, glideTo), start + duration);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.03);
}

function noise(duration = 0.3, volume = 0.12, cutoff = 900) {
    if (muted) return;
    const ctx = ensureContext();
    if (!ctx) return;

    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = cutoff;

    const gain = ctx.createGain();
    gain.gain.value = volume;
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
}

export const Sound = {
    unlock() {
        ensureContext();
    },
    get muted() {
        return muted;
    },
    toggleMuted() {
        muted = !muted;
        try {
            localStorage.setItem("subway-dash-muted", muted ? "1" : "0");
        } catch {
            /* storage can be disabled */
        }
        return muted;
    },
    start() {
        tone(392, 0.12, "triangle", 0.045);
        tone(523.25, 0.14, "triangle", 0.04, null, 0.1);
        tone(659.25, 0.2, "triangle", 0.04, null, 0.2);
    },
    coin() {
        tone(1046.5, 0.075, "triangle", 0.035);
        tone(1568, 0.1, "triangle", 0.03, null, 0.055);
    },
    powerup() {
        tone(523.25, 0.1, "square", 0.035);
        tone(783.99, 0.12, "square", 0.032, null, 0.08);
        tone(1046.5, 0.18, "triangle", 0.04, null, 0.16);
        tone(1568, 0.24, "triangle", 0.03, null, 0.25);
    },
    mission() {
        tone(659.25, 0.11, "triangle", 0.04);
        tone(880, 0.14, "triangle", 0.038, null, 0.1);
        tone(1174.66, 0.22, "triangle", 0.035, null, 0.22);
    },
    ride() {
        tone(180, 0.16, "sawtooth", 0.03, 280);
        tone(360, 0.12, "triangle", 0.025, null, 0.08);
    },
    siren() {
        tone(880, 0.22, "sine", 0.035, 620);
        tone(620, 0.22, "sine", 0.03, 880, 0.24);
    },
    chaseStart() {
        tone(392, 0.16, "sawtooth", 0.028, 784);
        tone(784, 0.22, "sawtooth", 0.025, 523.25, 0.18);
        tone(523.25, 0.26, "triangle", 0.03, 1046.5, 0.42);
        noise(0.24, 0.035, 1500);
    },
    footstep() {
        tone(132, 0.045, "sine", 0.018, 78);
        noise(0.045, 0.014, 520);
    },
    bark() {
        tone(520, 0.065, "square", 0.032, 260);
        tone(430, 0.055, "square", 0.026, 210, 0.085);
        noise(0.07, 0.02, 1300);
    },
    stumble() {
        noise(0.22, 0.1, 700);
        tone(168, 0.18, "sawtooth", 0.042, 62);
        tone(82, 0.22, "sine", 0.04, 48);
    },
    caught() {
        noise(0.46, 0.18, 620);
        tone(96, 0.5, "sawtooth", 0.07, 38);
        tone(660, 0.18, "sine", 0.03, 880, 0.08);
        tone(880, 0.22, "sine", 0.028, 620, 0.28);
    },
    jump() {
        tone(280, 0.17, "sine", 0.04, 660);
        noise(0.08, 0.018, 1400);
    },
    land() {
        tone(118, 0.1, "sine", 0.025, 64);
        noise(0.07, 0.02, 480);
    },
    slide() {
        tone(520, 0.2, "triangle", 0.022, 130);
        noise(0.16, 0.03, 2200);
    },
    move() {
        tone(240, 0.05, "sine", 0.016, 330);
    },
    crash() {
        noise(0.5, 0.22, 700);
        tone(120, 0.35, "sawtooth", 0.06, 42);
        tone(74, 0.5, "sine", 0.07, 34);
    },
};
