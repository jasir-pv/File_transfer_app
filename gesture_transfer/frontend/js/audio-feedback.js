/**
 * Audio feedback using Web Audio API.
 * Provides sound effects for gesture events.
 */

class AudioFeedback {
    constructor() {
        this.audioContext = null;
        this.sounds = {};
        this.isInitialized = false;
        this.isMuted = false;
        this.volume = 0.5;
    }

    /**
     * Initialize the audio context and load sounds.
     * Must be called after user interaction (browser policy).
     */
    async initialize() {
        try {
            // Create audio context
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();

            // Create gain node for volume control
            this.gainNode = this.audioContext.createGain();
            this.gainNode.connect(this.audioContext.destination);
            this.gainNode.gain.value = this.volume;

            // Generate synthetic sounds (no external files needed)
            this.sounds = {
                pick: this.createTone(880, 0.1, "sine"),      // High pitch short beep
                drop: this.createTone(440, 0.15, "sine"),     // Lower pitch
                connect: this.createChime([523, 659, 784]),   // C-E-G chord
                error: this.createTone(220, 0.3, "sawtooth")  // Low harsh sound
            };

            this.isInitialized = true;
            console.log("AudioFeedback initialized");
            return true;

        } catch (error) {
            console.warn("Failed to initialize AudioFeedback:", error);
            return false;
        }
    }

    /**
     * Create a simple tone buffer.
     */
    createTone(frequency, duration, type = "sine") {
        const sampleRate = this.audioContext.sampleRate;
        const numSamples = sampleRate * duration;
        const buffer = this.audioContext.createBuffer(1, numSamples, sampleRate);
        const channel = buffer.getChannelData(0);

        for (let i = 0; i < numSamples; i++) {
            const t = i / sampleRate;
            let value;

            switch (type) {
                case "square":
                    value = Math.sign(Math.sin(2 * Math.PI * frequency * t));
                    break;
                case "sawtooth":
                    value = 2 * ((frequency * t) % 1) - 1;
                    break;
                case "triangle":
                    value = 2 * Math.abs(2 * ((frequency * t) % 1) - 1) - 1;
                    break;
                default: // sine
                    value = Math.sin(2 * Math.PI * frequency * t);
            }

            // Apply envelope (fade in/out)
            const envelope = Math.min(1, Math.min(i / (sampleRate * 0.01), (numSamples - i) / (sampleRate * 0.01)));
            channel[i] = value * envelope * 0.3;
        }

        return buffer;
    }

    /**
     * Create a chime sound with multiple frequencies.
     */
    createChime(frequencies) {
        const duration = 0.3;
        const sampleRate = this.audioContext.sampleRate;
        const numSamples = sampleRate * duration;
        const buffer = this.audioContext.createBuffer(1, numSamples, sampleRate);
        const channel = buffer.getChannelData(0);

        for (let i = 0; i < numSamples; i++) {
            const t = i / sampleRate;
            let value = 0;

            frequencies.forEach((freq, index) => {
                // Stagger the frequencies slightly
                const delay = index * 0.03;
                if (t > delay) {
                    value += Math.sin(2 * Math.PI * freq * (t - delay)) / frequencies.length;
                }
            });

            // Apply envelope
            const envelope = Math.exp(-t * 5);
            channel[i] = value * envelope * 0.3;
        }

        return buffer;
    }

    /**
     * Play a sound by name.
     */
    play(soundName) {
        if (!this.isInitialized || this.isMuted) return;

        const buffer = this.sounds[soundName];
        if (!buffer) {
            console.warn(`Sound "${soundName}" not found`);
            return;
        }

        try {
            // Resume audio context if suspended
            if (this.audioContext.state === "suspended") {
                this.audioContext.resume();
            }

            // Create and play source
            const source = this.audioContext.createBufferSource();
            source.buffer = buffer;
            source.connect(this.gainNode);
            source.start(0);

        } catch (error) {
            console.warn("Error playing sound:", error);
        }
    }

    /**
     * Play pick sound (when pinch starts).
     */
    playPick() {
        this.play("pick");
    }

    /**
     * Play drop sound (when pinch releases).
     */
    playDrop() {
        this.play("drop");
    }

    /**
     * Play connect sound (when devices connect).
     */
    playConnect() {
        this.play("connect");
    }

    /**
     * Play error sound.
     */
    playError() {
        this.play("error");
    }

    /**
     * Set volume (0-1).
     */
    setVolume(value) {
        this.volume = Math.max(0, Math.min(1, value));
        if (this.gainNode) {
            this.gainNode.gain.value = this.volume;
        }
    }

    /**
     * Mute/unmute.
     */
    setMuted(muted) {
        this.isMuted = muted;
    }

    /**
     * Toggle mute.
     */
    toggleMute() {
        this.isMuted = !this.isMuted;
        return this.isMuted;
    }
}

// Export for use in other modules
window.AudioFeedback = AudioFeedback;
