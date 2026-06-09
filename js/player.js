class AudioPlayer {
    constructor() {
        this.audio = new Audio();
        this.audioContext = null;
        this.analyser = null;
        this.isPlaying = false;
        this.currentTrackIndex = -1;
        this.playMode = 'loop';
        this.volume = 0.7;
        this.onTimeUpdate = null;
        this.onTrackChange = null;
        this.onPlayStateChange = null;
        this.onTrackEnd = null;
        this._boundTimeUpdate = this._handleTimeUpdate.bind(this);
        this._boundEnded = this._handleEnded.bind(this);
        this._boundLoadedMetadata = this._handleLoadedMetadata.bind(this);
        this._boundError = this._handleError.bind(this);
        this._boundCanPlay = this._handleCanPlay.bind(this);

        this.audio.volume = this.volume;
        this.audio.addEventListener('timeupdate', this._boundTimeUpdate);
        this.audio.addEventListener('ended', this._boundEnded);
        this.audio.addEventListener('loadedmetadata', this._boundLoadedMetadata);
        this.audio.addEventListener('error', this._boundError);
        this.audio.addEventListener('canplay', this._boundCanPlay);
    }

    _handleTimeUpdate() {
        if (this.onTimeUpdate) {
            this.onTimeUpdate(this.audio.currentTime, this.audio.duration);
        }
    }

    _handleEnded() {
        if (this.onTrackEnd) {
            this.onTrackEnd();
        }
    }

    _handleLoadedMetadata() {
        this._notifyTrackChange();
    }

    _handleCanPlay() {
        if (this._pendingPlay) {
            this._pendingPlay = false;
            this.audio.play().catch(() => {});
        }
    }

    _handleError() {
        console.warn('音频加载错误:', this.audio.error);
    }

    _notifyTrackChange() {
        if (this.onTrackChange && this.currentTrackIndex >= 0) {
            this.onTrackChange(this.currentTrackIndex);
        }
    }

    loadTrack(track) {
        if (!track) return;
        const wasPlaying = this.isPlaying;
        this.pause();
        if (track.blobUrl) {
            this.audio.src = track.blobUrl;
        } else if (track.url) {
            this.audio.src = track.url;
        }
        this.audio.load();
        if (wasPlaying) {
            this._pendingPlay = true;
        }
    }

    play() {
        if (!this.audio.src) return;
        const promise = this.audio.play();
        if (promise) {
            promise.then(() => {
                this.isPlaying = true;
                if (this.onPlayStateChange) {
                    this.onPlayStateChange(true);
                }
            }).catch((err) => {
                console.warn('播放失败:', err);
                this.isPlaying = false;
                if (this.onPlayStateChange) {
                    this.onPlayStateChange(false);
                }
            });
        }
    }

    pause() {
        this.audio.pause();
        this.isPlaying = false;
        if (this.onPlayStateChange) {
            this.onPlayStateChange(false);
        }
    }

    toggle() {
        if (this.isPlaying) {
            this.pause();
        } else {
            this.play();
        }
    }

    seek(time) {
        if (this.audio.duration && isFinite(this.audio.duration)) {
            this.audio.currentTime = Math.max(0, Math.min(time, this.audio.duration));
        }
    }

    setVolume(vol) {
        this.volume = Math.max(0, Math.min(1, vol));
        this.audio.volume = this.volume;
    }

    getCurrentTime() {
        return this.audio.currentTime;
    }

    getDuration() {
        return this.audio.duration || 0;
    }

    setPlayMode(mode) {
        this.playMode = mode;
    }

    getPlayMode() {
        return this.playMode;
    }

    cyclePlayMode() {
        const modes = ['loop', 'shuffle', 'single'];
        const idx = modes.indexOf(this.playMode);
        this.playMode = modes[(idx + 1) % modes.length];
        return this.playMode;
    }

    setPlaybackRate(rate) {
        this.audio.playbackRate = Math.max(0.5, Math.min(2, rate));
    }

    getPlaybackRate() {
        return this.audio.playbackRate;
    }

    destroy() {
        this.audio.removeEventListener('timeupdate', this._boundTimeUpdate);
        this.audio.removeEventListener('ended', this._boundEnded);
        this.audio.removeEventListener('loadedmetadata', this._boundLoadedMetadata);
        this.audio.removeEventListener('error', this._boundError);
        this.audio.removeEventListener('canplay', this._boundCanPlay);
        this.pause();
        this.audio.src = '';
        this.audio.load();
    }
}
