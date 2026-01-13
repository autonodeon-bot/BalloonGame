
class AudioService {
    private ctx: AudioContext | null = null;
    private soundVolume: number = 0.5;
    private musicVolume: number = 0.5;

    constructor() {
        try {
            // @ts-ignore
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioContextClass();
        } catch (e) {
            console.warn('Web Audio API not supported');
        }
    }

    setVolumes(sfx: number, music: number) {
        this.soundVolume = sfx;
        this.musicVolume = music;
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    private playTone(freq: number, type: OscillatorType, duration: number, vol: number) {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        
        gain.gain.setValueAtTime(vol * this.soundVolume, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    playShoot() {
        // "Pew" sound
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.frequency.setValueAtTime(600, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.2);
        gain.gain.setValueAtTime(0.3 * this.soundVolume, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.2);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.2);
    }

    playExplosion() {
        // Low rumble noise (simulated with low freq waves for simplicity)
        this.playTone(100, 'square', 0.1, 0.4);
        this.playTone(50, 'sawtooth', 0.2, 0.4);
    }

    playPop() {
        this.playTone(800, 'sine', 0.1, 0.2);
    }

    playPing() {
        this.playTone(1200, 'triangle', 0.1, 0.3);
    }

    playVictory() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        [440, 554, 659, 880].forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0, now + i*0.1);
            gain.gain.linearRampToValueAtTime(0.3 * this.musicVolume, now + i*0.1 + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.01, now + i*0.1 + 0.4);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now + i*0.1);
            osc.stop(now + i*0.1 + 0.5);
        });
    }

    playGameOver() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        [300, 250, 200, 150].forEach((freq, i) => {
             const osc = this.ctx.createOscillator();
             const gain = this.ctx.createGain();
             osc.type = 'sawtooth';
             osc.frequency.value = freq;
             gain.gain.setValueAtTime(0.3 * this.soundVolume, now + i*0.2);
             gain.gain.exponentialRampToValueAtTime(0.01, now + i*0.2 + 0.3);
             osc.connect(gain);
             gain.connect(this.ctx.destination);
             osc.start(now + i*0.2);
             osc.stop(now + i*0.2 + 0.3);
        });
    }
}

export const audio = new AudioService();
