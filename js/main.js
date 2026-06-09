class MusicApp {
    constructor() {
        this.player = new AudioPlayer();
        this.playlist = new PlaylistManager();
        this.ui = new UIManager();
        this.currentFilteredTracks = [];
        this.currentFilteredIndex = -1;
        this._init();
    }

    _init() {
        this._bindPlayerEvents();
        this._bindUIEvents();
        this._bindControlsEvents();
        this._bindPlaylistEvents();
        this._bindKeyboardShortcuts();
        this._bindDragDrop();
        this._updateFilteredList();
        this._updateAllUI();

        this._loadDemoTracks();
    }

    async _loadDemoTracks() {
        await this._generateDemoTracks();
        this._updateFilteredList();
        this._updateAllUI();
    }

    async _generateDemoTracks() {
        const tracks = this.playlist.getTracks();
        const hasValidTracks = tracks.some(t => t.blobUrl || t.url);
        if (hasValidTracks) return;

        if (tracks.length > 0) {
            this.playlist.clear();
        }

        const demoTracks = [
            { name: '晨曦微光', artist: 'Demo Artist', duration: 183, tags: ['轻音乐', '钢琴'], album: '自然之声' },
            { name: '星空漫步', artist: 'Demo Artist', duration: 245, tags: ['电子', '氛围'], album: '星空系列' },
            { name: '夏日微风', artist: 'Demo Artist', duration: 167, tags: ['流行', '清新'], album: '四季物语' },
            { name: '城市节奏', artist: 'Demo Artist', duration: 210, tags: ['爵士', '蓝调'], album: '城市律动' },
            { name: '雨后彩虹', artist: 'Demo Artist', duration: 195, tags: ['古典', '治愈'], album: '自然之声' },
            { name: '月光海岸', artist: 'Demo Artist', duration: 278, tags: ['新世纪', '放松'], album: '星空系列' },
            { name: '青春飞扬', artist: 'Demo Artist', duration: 156, tags: ['摇滚', '活力'], album: '青春纪念册' },
        ];

        for (const track of demoTracks) {
            try {
                const audioBuffer = await this._generateSyntheticAudio(track.duration, track.name);
                if (audioBuffer) {
                    const blob = this._bufferToWavBlob(audioBuffer);
                    track.blobUrl = URL.createObjectURL(blob);
                }
            } catch (e) {
                console.warn('生成音频失败:', track.name, e);
            }
            this.playlist.addTrack(track);
        }
    }

    _generateSyntheticAudio(durationSeconds, seed) {
        try {
            const sampleRate = 44100;
            const numChannels = 2;
            const length = sampleRate * durationSeconds;
            const ctx = new OfflineAudioContext(numChannels, length, sampleRate);
            const seedNum = seed.split('').reduce((a, c) => a + c.charCodeAt(0), 0);

            const bpm = 80 + (seedNum % 40);
            const beatDuration = 60 / bpm;
            const beatsPerMeasure = 4;
            const measureDuration = beatDuration * beatsPerMeasure;
            const totalMeasures = Math.ceil(durationSeconds / measureDuration);

            const baseFreq = 220 + (seedNum % 200);
            const scale = [0, 2, 4, 5, 7, 9, 11, 12];
            const melodyNotes = scale.map(s => baseFreq * Math.pow(2, s / 12));

            const masterGain = ctx.createGain();
            masterGain.gain.value = 0.3;
            masterGain.connect(ctx.destination);

            const reverb = ctx.createConvolver();
            const reverbLength = sampleRate * 1.5;
            const reverbBuffer = ctx.createBuffer(2, reverbLength, sampleRate);
            for (let ch = 0; ch < 2; ch++) {
                const data = reverbBuffer.getChannelData(ch);
                for (let i = 0; i < reverbLength; i++) {
                    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleRate * 0.5));
                }
            }
            reverb.buffer = reverbBuffer;

            const dryGain = ctx.createGain();
            dryGain.gain.value = 0.7;
            const wetGain = ctx.createGain();
            wetGain.gain.value = 0.3;
            dryGain.connect(masterGain);
            reverb.connect(wetGain);
            wetGain.connect(masterGain);

            const melodyGain = ctx.createGain();
            melodyGain.gain.value = 0.4;
            melodyGain.connect(dryGain);
            melodyGain.connect(reverb);

            for (let m = 0; m < totalMeasures; m++) {
                const notePatterns = [
                    [0, 2, 4, 2],
                    [0, 2, 5, 2],
                    [2, 4, 7, 4],
                    [0, -1, 4, 2],
                    [0, 2, 3, 5],
                    [7, 5, 4, 2],
                    [0, 2, 4, 7],
                    [2, 2, -1, 4]
                ];
                const pattern = notePatterns[m % notePatterns.length];

                for (let b = 0; b < beatsPerMeasure; b++) {
                    const noteIdx = pattern[b];
                    if (noteIdx >= 0 && noteIdx < melodyNotes.length) {
                        const noteFreq = melodyNotes[noteIdx];
                        const noteStart = m * measureDuration + b * beatDuration;
                        const noteDuration = beatDuration * 0.8;

                        const osc = ctx.createOscillator();
                        const noteGain = ctx.createGain();
                        osc.type = (m % 3 === 0) ? 'triangle' : ((m % 3 === 1) ? 'sine' : 'sine');
                        osc.frequency.value = noteFreq;

                        noteGain.gain.setValueAtTime(0, noteStart);
                        noteGain.gain.linearRampToValueAtTime(0.25, noteStart + 0.02);
                        noteGain.gain.setValueAtTime(0.25, noteStart + noteDuration * 0.7);
                        noteGain.gain.linearRampToValueAtTime(0, noteStart + noteDuration);

                        osc.connect(noteGain);
                        noteGain.connect(melodyGain);
                        osc.start(noteStart);
                        osc.stop(noteStart + noteDuration);
                    }
                }
            }

            const chordGain = ctx.createGain();
            chordGain.gain.value = 0.2;
            chordGain.connect(dryGain);
            chordGain.connect(reverb);

            const chordProgression = [
                [0, 4, 7],
                [5, 9, 12],
                [7, 11, 14],
                [0, 4, 7],
                [5, 9, 12],
                [0, 4, 7],
                [7, 11, 14],
                [0, 4, 7]
            ];

            for (let m = 0; m < totalMeasures; m++) {
                const chord = chordProgression[m % chordProgression.length];
                const chordStart = m * measureDuration;

                chord.forEach(interval => {
                    const chordFreq = baseFreq * Math.pow(2, interval / 12);
                    const osc = ctx.createOscillator();
                    const chordNoteGain = ctx.createGain();
                    osc.type = 'sine';
                    osc.frequency.value = chordFreq;

                    chordNoteGain.gain.setValueAtTime(0, chordStart);
                    chordNoteGain.gain.linearRampToValueAtTime(0.15, chordStart + 0.05);
                    chordNoteGain.gain.linearRampToValueAtTime(0, chordStart + measureDuration);

                    osc.connect(chordNoteGain);
                    chordNoteGain.connect(chordGain);
                    osc.start(chordStart);
                    osc.stop(chordStart + measureDuration);
                });
            }

            const bassGain = ctx.createGain();
            bassGain.gain.value = 0.3;
            bassGain.connect(masterGain);
            const bassRoots = [0, 5, 7, 0, 5, 0, 7, 0];
            for (let m = 0; m < totalMeasures; m++) {
                const root = bassRoots[m % bassRoots.length];
                const bassFreq = baseFreq * Math.pow(2, root / 12) / 2;
                const bassStart = m * measureDuration;
                const bassDur = measureDuration * 0.9;

                const osc = ctx.createOscillator();
                const bassNoteGain = ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.value = bassFreq;

                bassNoteGain.gain.setValueAtTime(0, bassStart);
                bassNoteGain.gain.linearRampToValueAtTime(0.3, bassStart + 0.02);
                bassNoteGain.gain.linearRampToValueAtTime(0, bassStart + bassDur);

                osc.connect(bassNoteGain);
                bassNoteGain.connect(bassGain);
                osc.start(bassStart);
                osc.stop(bassStart + bassDur);
            }

            const drumGain = ctx.createGain();
            drumGain.gain.value = 0.5;
            drumGain.connect(masterGain);

            for (let m = 0; m < totalMeasures; m++) {
                for (let b = 0; b < beatsPerMeasure; b++) {
                    const drumStart = m * measureDuration + b * beatDuration;
                    const kickFreq = 60;
                    const kickOsc = ctx.createOscillator();
                    const kickGainNode = ctx.createGain();
                    kickOsc.type = 'sine';
                    kickOsc.frequency.setValueAtTime(kickFreq * 2, drumStart);
                    kickOsc.frequency.exponentialRampToValueAtTime(kickFreq, drumStart + 0.08);
                    kickGainNode.gain.setValueAtTime(0.4, drumStart);
                    kickGainNode.gain.exponentialRampToValueAtTime(0.01, drumStart + 0.2);
                    kickOsc.connect(kickGainNode);
                    kickGainNode.connect(drumGain);
                    kickOsc.start(drumStart);
                    kickOsc.stop(drumStart + 0.2);

                    if (b % 2 === 1) {
                        const snareStart = drumStart;
                        const noiseLength = sampleRate * 0.15;
                        const noiseBuffer = ctx.createBuffer(1, noiseLength, sampleRate);
                        const noiseData = noiseBuffer.getChannelData(0);
                        for (let i = 0; i < noiseLength; i++) {
                            noiseData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleRate * 0.05));
                        }
                        const noiseSrc = ctx.createBufferSource();
                        noiseSrc.buffer = noiseBuffer;
                        const snareFilter = ctx.createBiquadFilter();
                        snareFilter.type = 'highpass';
                        snareFilter.frequency.value = 1000;
                        const snareGainNode = ctx.createGain();
                        snareGainNode.gain.setValueAtTime(0.3, snareStart);
                        snareGainNode.gain.exponentialRampToValueAtTime(0.01, snareStart + 0.15);
                        noiseSrc.connect(snareFilter);
                        snareFilter.connect(snareGainNode);
                        snareGainNode.connect(drumGain);
                        noiseSrc.start(snareStart);
                        noiseSrc.stop(snareStart + 0.15);
                    }

                    if (b === 0 || b === 2) {
                        const hhStart = drumStart + beatDuration * 0.25;
                        const hhLength = sampleRate * 0.05;
                        const hhBuffer = ctx.createBuffer(1, hhLength, sampleRate);
                        const hhData = hhBuffer.getChannelData(0);
                        for (let i = 0; i < hhLength; i++) {
                            hhData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleRate * 0.01));
                        }
                        const hhSrc = ctx.createBufferSource();
                        hhSrc.buffer = hhBuffer;
                        const hhFilter = ctx.createBiquadFilter();
                        hhFilter.type = 'highpass';
                        hhFilter.frequency.value = 5000;
                        const hhGainNode = ctx.createGain();
                        hhGainNode.gain.setValueAtTime(0.1, hhStart);
                        hhGainNode.gain.exponentialRampToValueAtTime(0.01, hhStart + 0.05);
                        hhSrc.connect(hhFilter);
                        hhFilter.connect(hhGainNode);
                        hhGainNode.connect(drumGain);
                        hhSrc.start(hhStart);
                        hhSrc.stop(hhStart + 0.05);
                    }
                }
            }

            const comp = ctx.createDynamicsCompressor();
            comp.threshold.value = -24;
            comp.knee.value = 30;
            comp.ratio.value = 12;
            comp.attack.value = 0.003;
            comp.release.value = 0.25;
            masterGain.disconnect();
            masterGain.connect(comp);
            comp.connect(ctx.destination);

            return ctx.startRendering();
        } catch (e) {
            console.warn('生成音频失败:', e);
            return null;
        }
    }

    _bufferToWavBlob(audioBuffer) {
        const numChannels = audioBuffer.numberOfChannels;
        const sampleRate = audioBuffer.sampleRate;
        const format = 1;
        const bitDepth = 16;
        const bytesPerSample = bitDepth / 8;
        const blockAlign = numChannels * bytesPerSample;
        const dataLength = audioBuffer.length * blockAlign;
        const buffer = new ArrayBuffer(44 + dataLength);
        const view = new DataView(buffer);

        const writeString = (offset, str) => {
            for (let i = 0; i < str.length; i++) {
                view.setUint8(offset + i, str.charCodeAt(i));
            }
        };

        writeString(0, 'RIFF');
        view.setUint32(4, 36 + dataLength, true);
        writeString(8, 'WAVE');
        writeString(12, 'fmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, format, true);
        view.setUint16(22, numChannels, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate * blockAlign, true);
        view.setUint16(32, blockAlign, true);
        view.setUint16(34, bitDepth, true);
        writeString(36, 'data');
        view.setUint32(40, dataLength, true);

        const channels = [];
        for (let ch = 0; ch < numChannels; ch++) {
            channels.push(audioBuffer.getChannelData(ch));
        }

        let offset = 44;
        for (let i = 0; i < audioBuffer.length; i++) {
            for (let ch = 0; ch < numChannels; ch++) {
                let sample = channels[ch][i];
                sample = Math.max(-1, Math.min(1, sample));
                sample = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
                view.setInt16(offset, sample, true);
                offset += 2;
            }
        }

        return new Blob([buffer], { type: 'audio/wav' });
    }

    _bindPlayerEvents() {
        this.player.onTimeUpdate = (current, duration) => {
            if (this.ui._isSeeking) return;
            this.ui.updateProgress(current, duration);
        };

        this.player.onTrackChange = (index) => {
            const track = this.playlist.getTrack(index);
            this.ui.updateTrackInfo(track);
            this.ui.resetVinyl();
        };

        this.player.onPlayStateChange = (isPlaying) => {
            this.ui.updatePlayState(isPlaying);
        };

        this.player.onTrackEnd = () => {
            this.next();
        };
    }

    _bindUIEvents() {
        let _seekDuration = 0;

        this.ui.onSeekStart = (ratio) => {
            if (this.player.currentTrackIndex < 0) return;
            _seekDuration = this.player.getDuration();
            if (_seekDuration <= 0) return;
            this.ui._updateProgressUI(ratio * _seekDuration, _seekDuration);
            if (!this.player.isPlaying) {
                this.ui.syncVinylToProgress(ratio * _seekDuration, _seekDuration);
            }
        };

        this.ui.onSeekMove = (ratio) => {
            if (_seekDuration <= 0) return;
            this.ui._updateProgressUI(ratio * _seekDuration, _seekDuration);
            if (!this.player.isPlaying) {
                this.ui.syncVinylToProgress(ratio * _seekDuration, _seekDuration);
            }
        };

        this.ui.onSeekEnd = (ratio) => {
            if (this.player.currentTrackIndex < 0) return;
            const duration = this.player.getDuration();
            if (duration <= 0) return;
            const targetTime = ratio * duration;
            this.player.seek(targetTime);
            this.ui._updateProgressUI(targetTime, duration);
            this.ui.syncVinylToProgress(targetTime, duration);
            _seekDuration = 0;
        };

        this.ui.onSearch = (query) => {
            this._updateFilteredList(query);
        };
    }

    _bindControlsEvents() {
        const { playBtn, prevBtn, nextBtn, modeBtn, volumeSlider, fileInput, sidebarToggle, playlistToggle, tonearm, speedPresets, speedCustomInput } = this.ui.elements;

        const handlePlayToggle = () => {
            if (this.player.currentTrackIndex < 0 && this.playlist.hasTracks()) {
                this.playTrack(0);
            } else {
                this.player.toggle();
            }
        };

        playBtn.addEventListener('click', handlePlayToggle);

        tonearm.addEventListener('click', handlePlayToggle);

        prevBtn.addEventListener('click', () => this.prev());
        nextBtn.addEventListener('click', () => this.next());

        modeBtn.addEventListener('click', () => {
            const mode = this.player.cyclePlayMode();
            this.ui.updateModeIcon(mode);
            const modeNames = { loop: '列表循环', shuffle: '随机播放', single: '单曲循环' };
            this.ui.showToast('播放模式: ' + modeNames[mode]);
        });

        volumeSlider.addEventListener('input', () => {
            const vol = volumeSlider.value / 100;
            this.player.setVolume(vol);
            this.ui.updateVolumeIcon(vol);
        });

        sidebarToggle.addEventListener('click', () => {
            this.ui.toggleSidebar();
        });

        playlistToggle.addEventListener('click', () => {
            this.ui.togglePlaylistPanel();
        });

        speedPresets.addEventListener('click', (e) => {
            const btn = e.target.closest('.speed-btn');
            if (!btn) return;
            const rate = parseFloat(btn.dataset.rate);
            this.player.setPlaybackRate(rate);
            this.ui.setPlaybackRate(rate);
            this.ui.updateSpeedDisplay(rate);
            this.ui.showToast('播放速度: ' + rate + 'x', 1500);
        });

        speedCustomInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                this._applyCustomSpeed();
            }
        });

        speedCustomInput.addEventListener('blur', () => {
            this._applyCustomSpeed();
        });
    }

    _applyCustomSpeed() {
        const input = this.ui.elements.speedCustomInput;
        let val = parseFloat(input.value);
        if (isNaN(val)) {
            input.value = '';
            const currentRate = this.player.getPlaybackRate();
            input.placeholder = currentRate + 'x';
            return;
        }
        val = Math.round(val * 100) / 100;
        val = Math.max(0.5, Math.min(2, val));
        input.value = val;
        this.player.setPlaybackRate(val);
        this.ui.setPlaybackRate(val);
        this.ui.updateSpeedDisplay(val);
        this.ui.showToast('播放速度: ' + val + 'x', 1500);
    }

    _bindPlaylistEvents() {
        const { trackList, playlistItems, clearPlaylistBtn, addLocalBtn, fileInput } = this.ui.elements;

        trackList.addEventListener('click', (e) => {
            const trackItem = e.target.closest('.track-item');
            if (!trackItem) return;

            const actionBtn = e.target.closest('.track-action-btn');
            if (actionBtn) {
                const action = actionBtn.dataset.action;
                const index = parseInt(actionBtn.dataset.index);
                if (action === 'remove') {
                    this._removeTrack(index);
                }
                return;
            }

            const index = parseInt(trackItem.dataset.index);
            this.playTrack(index);
        });

        playlistItems.addEventListener('click', (e) => {
            const playlistItem = e.target.closest('.playlist-item');
            if (!playlistItem) return;

            const actionBtn = e.target.closest('.item-remove');
            if (actionBtn) {
                const index = parseInt(actionBtn.dataset.index);
                this._removeTrack(index);
                return;
            }

            const index = parseInt(playlistItem.dataset.index);
            this.playTrack(index);
        });

        clearPlaylistBtn.addEventListener('click', () => {
            if (this.playlist.getCount() === 0) return;
            if (confirm('确定要清空播放列表吗？')) {
                this.player.pause();
                this.player.currentTrackIndex = -1;
                this.player.audio.src = '';
                this.playlist.clear();
                this._updateFilteredList();
                this._updateAllUI();
                this.ui.showToast('播放列表已清空');
            }
        });

        addLocalBtn.addEventListener('click', () => {
            fileInput.click();
        });

        fileInput.addEventListener('change', () => {
            this._handleFileSelect(fileInput.files);
            fileInput.value = '';
        });
    }

    _handleFileSelect(files) {
        if (!files || files.length === 0) return;
        let addedCount = 0;

        Array.from(files).forEach(file => {
            if (!file.type.startsWith('audio/')) return;

            const name = file.name.replace(/\.[^.]+$/, '');
            const blobUrl = URL.createObjectURL(file);

            const track = {
                name: name,
                artist: '本地音乐',
                duration: 0,
                blobUrl: blobUrl,
                tags: ['本地'],
                album: '本地文件'
            };

            const audio = new Audio();
            audio.src = blobUrl;
            audio.addEventListener('loadedmetadata', () => {
                track.duration = audio.duration;
                const idx = this.playlist.getIndexById(track.id);
                if (idx >= 0) {
                    this._updateAllUI();
                }
            }, { once: true });

            this.playlist.addTrack(track);
            addedCount++;
        });

        if (addedCount > 0) {
            this._updateFilteredList();
            this._updateAllUI();
            this.ui.showToast(`已添加 ${addedCount} 首歌曲`);
        }
    }

    _removeTrack(index) {
        const track = this.playlist.getTrack(index);
        if (!track) return;

        if (this.player.currentTrackIndex === index) {
            this.player.pause();
            this.player.currentTrackIndex = -1;
            this.player.audio.src = '';
        } else if (this.player.currentTrackIndex > index) {
            this.player.currentTrackIndex--;
        }

        this.playlist.removeTrack(index);
        this._updateFilteredList();

        if (this.player.currentTrackIndex >= this.playlist.getCount()) {
            this.player.currentTrackIndex = this.playlist.getCount() - 1;
        }

        this._updateAllUI();
        this.ui.showToast(`已移除: ${track.name}`);
    }

    _bindKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            if (e.target.tagName === 'INPUT') return;

            switch (e.code) {
                case 'Space':
                    e.preventDefault();
                    if (this.player.currentTrackIndex < 0 && this.playlist.hasTracks()) {
                        this.playTrack(0);
                    } else {
                        this.player.toggle();
                    }
                    break;
                case 'ArrowLeft':
                    e.preventDefault();
                    if (e.ctrlKey || e.metaKey) {
                        this.prev();
                    } else {
                        this.player.seek(this.player.getCurrentTime() - 5);
                    }
                    break;
                case 'ArrowRight':
                    e.preventDefault();
                    if (e.ctrlKey || e.metaKey) {
                        this.next();
                    } else {
                        this.player.seek(this.player.getCurrentTime() + 5);
                    }
                    break;
                case 'ArrowUp':
                    e.preventDefault();
                    {
                        const vol = Math.min(1, this.player.volume + 0.05);
                        this.player.setVolume(vol);
                        this.ui.elements.volumeSlider.value = vol * 100;
                        this.ui.updateVolumeIcon(vol);
                    }
                    break;
                case 'ArrowDown':
                    e.preventDefault();
                    {
                        const vol = Math.max(0, this.player.volume - 0.05);
                        this.player.setVolume(vol);
                        this.ui.elements.volumeSlider.value = vol * 100;
                        this.ui.updateVolumeIcon(vol);
                    }
                    break;
                case 'KeyM':
                    e.preventDefault();
                    if (this.player.volume > 0) {
                        this._savedVolume = this.player.volume;
                        this.player.setVolume(0);
                        this.ui.elements.volumeSlider.value = 0;
                        this.ui.updateVolumeIcon(0);
                    } else {
                        const vol = this._savedVolume || 0.7;
                        this.player.setVolume(vol);
                        this.ui.elements.volumeSlider.value = vol * 100;
                        this.ui.updateVolumeIcon(vol);
                    }
                    break;
                case 'KeyL':
                    e.preventDefault();
                    this.ui.togglePlaylistPanel();
                    break;
            }
        });
    }

    _bindDragDrop() {
        const dropTargets = [document.body, this.ui.elements.contentArea];

        dropTargets.forEach(target => {
            target.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.stopPropagation();
                e.dataTransfer.dropEffect = 'copy';
                this.ui.showDropOverlay();
            });

            target.addEventListener('dragleave', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (e.target === target) {
                    this.ui.hideDropOverlay();
                }
            });

            target.addEventListener('drop', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.ui.hideDropOverlay();

                const files = e.dataTransfer.files;
                if (files && files.length > 0) {
                    this._handleFileSelect(files);
                }
            });
        });

        document.addEventListener('dragend', () => {
            this.ui.hideDropOverlay();
        });
    }

    _updateFilteredList(query) {
        if (query) {
            this.currentFilteredTracks = this.playlist.search(query);
            const currentTrack = this.playlist.getTrack(this.player.currentTrackIndex);
            if (currentTrack) {
                this.currentFilteredIndex = this.currentFilteredTracks.findIndex(t => t.id === currentTrack.id);
            } else {
                this.currentFilteredIndex = -1;
            }
        } else {
            this.currentFilteredTracks = this.playlist.getTracks();
            this.currentFilteredIndex = this.player.currentTrackIndex;
        }
    }

    _updateAllUI() {
        this.ui.renderPlaylist(this.currentFilteredTracks, this.currentFilteredIndex);
        const track = this.playlist.getTrack(this.player.currentTrackIndex);
        this.ui.updateTrackInfo(track);
        this.ui.updatePlayState(this.player.isPlaying);
        this.ui.updateModeIcon(this.player.getPlayMode());
        this.ui.updateProgress(this.player.getCurrentTime(), this.player.getDuration());
    }

    playTrack(index) {
        if (!this.playlist.hasTracks()) return;

        const track = this.playlist.getTrack(index);
        if (!track) return;

        if (!this._ensureTrackPlayable(index)) return;

        this.player.currentTrackIndex = index;
        this.player.loadTrack(track);
        this.player.play();
        this._updateFilteredList();
        this._updateAllUI();
    }

    _ensureTrackPlayable(index) {
        const track = this.playlist.getTrack(index);
        if (!track) return false;
        if (track.blobUrl || track.url) return true;
        this.ui.showToast('该曲目音频源已失效，请重新导入文件', 3000);
        return false;
    }

    prev() {
        if (!this.playlist.hasTracks()) return;

        if (this.player.getCurrentTime() > 3) {
            this.player.seek(0);
            return;
        }

        const prevIndex = this.playlist.getPrevIndex(this.player.currentTrackIndex, this.player.getPlayMode());
        if (prevIndex >= 0) {
            this.playTrack(prevIndex);
        }
    }

    next() {
        if (!this.playlist.hasTracks()) return;

        const nextIndex = this.playlist.getNextIndex(this.player.currentTrackIndex, this.player.getPlayMode());
        if (nextIndex >= 0) {
            this.playTrack(nextIndex);
        }
    }

    destroy() {
        this.player.destroy();
        this.playlist.saveToStorage();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.musicApp = new MusicApp();
});

window.addEventListener('beforeunload', () => {
    if (window.musicApp) {
        window.musicApp.destroy();
    }
});
