class UIManager {
    constructor() {
        this.elements = {};
        this._isSeeking = false;
        this.toastTimer = null;
        this.searchTimer = null;
        this._vinylAngle = 0;
        this._vinylRafId = null;
        this._vinylLastTime = 0;
        this._vinylAnimating = false;
        this._currentPlaybackRate = 1;
        this._bindElements();
        this._setupProgressEvents();
        this._setupSearch();
    }

    _bindElements() {
        const ids = [
            'sidebar', 'sidebarToggle', 'playerMain', 'playlistPanel',
            'playlistToggle', 'vinylDisc', 'tonearm', 'coverPlaceholder',
            'songTitle', 'songArtist', 'songTags', 'lyricPreview',
            'playBtn', 'playIcon', 'prevBtn', 'nextBtn', 'modeBtn', 'modeIcon',
            'progressContainer', 'progressBg', 'progressCurrent', 'progressBuffered', 'progressThumb',
            'currentTime', 'totalTime', 'volumeSlider', 'volumeIcon',
            'playlistItems', 'trackList', 'trackCount', 'emptyPlaylist',
            'clearPlaylistBtn', 'addLocalBtn', 'fileInput', 'searchInput',
            'contentArea', 'speedPresets', 'speedCustomInput', 'speedDisplay'
        ];
        ids.forEach(id => {
            this.elements[id] = document.getElementById(id);
        });
    }

    _setupProgressEvents() {
        const bg = this.elements.progressBg;
        let dragStartX = 0;

        const getRatio = (e) => {
            const rect = bg.getBoundingClientRect();
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const x = clientX - rect.left;
            return Math.max(0, Math.min(1, x / rect.width));
        };

        const beginSeek = (e) => {
            e.preventDefault();
            this._isSeeking = true;
            document.body.style.userSelect = 'none';
            dragStartX = e.touches ? e.touches[0].clientX : e.clientX;
            bg.classList.add('dragging');
            const ratio = getRatio(e);
            if (this._onSeekStart) {
                this._onSeekStart(ratio);
            }
            if (this._onSeekMove) {
                this._onSeekMove(ratio);
            }
        };

        const endSeek = (e) => {
            if (!this._isSeeking) return;
            this._isSeeking = false;
            document.body.style.userSelect = '';
            bg.classList.remove('dragging');
            const ratio = getRatio(e);
            if (this._onSeekEnd) {
                this._onSeekEnd(ratio);
            }
        };

        bg.addEventListener('mousedown', beginSeek);
        bg.addEventListener('touchstart', beginSeek, { passive: false });

        document.addEventListener('mousemove', (e) => {
            if (!this._isSeeking) return;
            const ratio = getRatio(e);
            if (this._onSeekMove) {
                this._onSeekMove(ratio);
            }
        });

        document.addEventListener('touchmove', (e) => {
            if (!this._isSeeking) return;
            const ratio = getRatio(e);
            if (this._onSeekMove) {
                this._onSeekMove(ratio);
            }
        }, { passive: false });

        document.addEventListener('mouseup', endSeek);
        document.addEventListener('touchend', endSeek);

        window.addEventListener('blur', () => {
            if (this._isSeeking) {
                this._isSeeking = false;
                document.body.style.userSelect = '';
                bg.classList.remove('dragging');
            }
        });
    }

    _setupSearch() {
        this.elements.searchInput.addEventListener('input', () => {
            clearTimeout(this.searchTimer);
            this.searchTimer = setTimeout(() => {
                const query = this.elements.searchInput.value;
                if (this._onSearch) {
                    this._onSearch(query);
                }
            }, 250);
        });
    }

    onSeekStart(cb) { this._onSeekStart = cb; }
    onSeekMove(cb) { this._onSeekMove = cb; }
    onSeekEnd(cb) { this._onSeekEnd = cb; }
    onSearch(callback) { this._onSearch = callback; }

    updateProgress(current, duration) {
        if (this._isSeeking) return;
        const pct = duration > 0 ? (current / duration) * 100 : 0;
        this.elements.progressCurrent.style.width = pct + '%';
        this.elements.progressThumb.style.left = pct + '%';
        this.elements.currentTime.textContent = this._formatTime(current);
        this.elements.totalTime.textContent = this._formatTime(duration);
    }

    _updateProgressUI(time, duration) {
        const pct = duration > 0 ? (time / duration) * 100 : 0;
        this.elements.progressCurrent.style.width = pct + '%';
        this.elements.progressThumb.style.left = pct + '%';
        this.elements.currentTime.textContent = this._formatTime(time);
        this.elements.totalTime.textContent = this._formatTime(duration);
    }

    _formatTime(seconds) {
        if (!isFinite(seconds) || seconds < 0) return '00:00';
        const m = Math.floor(seconds / 60);
        const s = Math.floor(seconds % 60);
        return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    }

    updatePlayState(isPlaying) {
        if (isPlaying) {
            this.elements.playIcon.innerHTML = '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>';
            this.elements.tonearm.classList.add('playing');
            this._startVinylRotation();
        } else {
            this.elements.playIcon.innerHTML = '<polygon points="5 3 19 12 5 21 5 3"/>';
            this.elements.tonearm.classList.remove('playing');
            this._stopVinylRotation();
        }
    }

    _startVinylRotation() {
        if (this._vinylAnimating) return;
        this._vinylAnimating = true;
        this._vinylLastTime = performance.now();
        this._vinylLoop();
    }

    _stopVinylRotation() {
        this._vinylAnimating = false;
        if (this._vinylRafId) {
            cancelAnimationFrame(this._vinylRafId);
            this._vinylRafId = null;
        }
    }

    _vinylLoop() {
        if (!this._vinylAnimating) return;
        const now = performance.now();
        const dt = Math.min((now - this._vinylLastTime) / 1000, 0.1);
        this._vinylLastTime = now;
        this._vinylAngle = (this._vinylAngle + dt * 45 * this._currentPlaybackRate) % 360;
        this.elements.vinylDisc.style.transform = 'rotate(' + this._vinylAngle + 'deg)';
        this._vinylRafId = requestAnimationFrame(() => this._vinylLoop());
    }

    syncVinylToProgress(current, duration) {
        if (duration > 0) {
            this._vinylAngle = (current * 45) % 360;
            this.elements.vinylDisc.style.transform = 'rotate(' + this._vinylAngle + 'deg)';
        }
    }

    setPlaybackRate(rate) {
        this._currentPlaybackRate = rate;
    }

    resetVinyl() {
        this._stopVinylRotation();
        this._vinylAngle = 0;
        this.elements.vinylDisc.style.transform = 'rotate(0deg)';
    }

    updateSpeedDisplay(rate) {
        const el = this.elements.speedDisplay;
        if (el) {
            el.textContent = rate + 'x';
        }
        const customInput = this.elements.speedCustomInput;
        if (customInput && document.activeElement !== customInput) {
            customInput.value = '';
            customInput.placeholder = rate + 'x';
        }
        const presets = this.elements.speedPresets;
        if (presets) {
            const buttons = presets.querySelectorAll('.speed-btn');
            buttons.forEach(b => {
                const val = parseFloat(b.dataset.rate);
                b.classList.toggle('active', Math.abs(val - rate) < 0.001);
            });
        }
    }

    updateTrackInfo(track) {
        if (!track) {
            this.elements.songTitle.textContent = '未选择歌曲';
            this.elements.songArtist.textContent = '—';
            this.elements.songTags.innerHTML = '';
            this.elements.lyricPreview.innerHTML = '<p>请选择一首歌曲开始播放</p>';
            this.elements.coverPlaceholder.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';
            return;
        }

        this.elements.songTitle.textContent = track.name;
        this.elements.songArtist.textContent = track.artist;
        this.elements.totalTime.textContent = this._formatTime(track.duration);

        if (track.tags && track.tags.length > 0) {
            this.elements.songTags.innerHTML = track.tags.map(t =>
                `<span class="tag">${this._escapeHtml(t)}</span>`
            ).join('');
        } else {
            this.elements.songTags.innerHTML = '<span class="tag">音乐</span>';
        }

        this.elements.lyricPreview.innerHTML = `<p>🎵 ${this._escapeHtml(track.name)} — ${this._escapeHtml(track.artist)}</p><p style="margin-top:8px;font-size:0.8rem;"></p>`;

        this.elements.coverPlaceholder.innerHTML = `
            <div style="width:100%;height:100%;background:linear-gradient(135deg, ${this._randomGradient()});display:flex;align-items:center;justify-content:center;">
                <span style="font-size:2em;opacity:0.5;">🎵</span>
            </div>
        `;
    }

    _randomGradient() {
        const hues = ['#ec4141, #e74c3c', '#e74c3c, #c0392b', '#8e44ad, #9b59b6', '#2980b9, #3498db', '#16a085, #1abc9c', '#d35400, #e67e22'];
        return hues[Math.floor(Math.random() * hues.length)];
    }

    _escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    renderPlaylist(tracks, currentIndex) {
        const listEl = this.elements.playlistItems;
        const trackListEl = this.elements.trackList;
        const emptyEl = this.elements.emptyPlaylist;
        const countEl = this.elements.trackCount;

        countEl.textContent = tracks.length + ' 首';

        if (tracks.length === 0) {
            listEl.innerHTML = '';
            trackListEl.innerHTML = '';
            emptyEl.style.display = 'block';
            return;
        }

        emptyEl.style.display = 'none';

        const html = tracks.map((t, i) => {
            const isActive = i === currentIndex;
            const dur = this._formatTime(t.duration);
            const activeClass = isActive ? ' active' : '';
            const playingIcon = isActive
                ? '<div class="track-playing-icon"><div class="bar"></div><div class="bar"></div><div class="bar"></div><div class="bar"></div></div>'
                : '';

            return `
                <li class="track-item${activeClass}" data-index="${i}">
                    <div class="track-index">
                        <span>${i + 1}</span>
                        ${playingIcon}
                    </div>
                    <div class="track-cover">
                        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                    </div>
                    <div class="track-info">
                        <div class="track-name">${this._escapeHtml(t.name)}</div>
                        <div class="track-artist">${this._escapeHtml(t.artist)}</div>
                    </div>
                    <div class="track-duration">${dur}</div>
                    <div class="track-actions">
                        <button class="track-action-btn" data-action="remove" data-index="${i}" title="移除">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                        </button>
                    </div>
                </li>
            `;
        }).join('');

        trackListEl.innerHTML = html;

        const sidebarHtml = tracks.map((t, i) => {
            const isActive = i === currentIndex;
            const dur = this._formatTime(t.duration);
            return `
                <li class="playlist-item${isActive ? ' active' : ''}" data-index="${i}">
                    <span class="item-index">${i + 1}</span>
                    <div class="item-cover">
                        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                    </div>
                    <div class="item-info">
                        <div class="item-name">${this._escapeHtml(t.name)}</div>
                        <div class="item-artist">${this._escapeHtml(t.artist)}</div>
                    </div>
                    <span class="item-duration">${dur}</span>
                    <button class="item-remove" data-action="remove" data-index="${i}" title="移除">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                    </button>
                </li>
            `;
        }).join('');
        listEl.innerHTML = sidebarHtml;
    }

    updateModeIcon(mode) {
        const icon = this.elements.modeIcon;
        const btn = this.elements.modeBtn;
        switch (mode) {
            case 'single':
                icon.innerHTML = '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/><line x1="12" y1="10" x2="12" y2="17"/>';
                btn.classList.add('active');
                break;
            case 'shuffle':
                icon.innerHTML = '<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/>';
                btn.classList.add('active');
                break;
            case 'loop':
            default:
                icon.innerHTML = '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>';
                btn.classList.remove('active');
                break;
        }
    }

    togglePlaylistPanel(visible) {
        if (visible === undefined) {
            this.elements.playlistPanel.classList.toggle('visible');
        } else if (visible) {
            this.elements.playlistPanel.classList.add('visible');
        } else {
            this.elements.playlistPanel.classList.remove('visible');
        }
        const isVisible = this.elements.playlistPanel.classList.contains('visible');
        this.elements.playlistToggle.classList.toggle('active', isVisible);
        return isVisible;
    }

    isPlaylistPanelVisible() {
        return this.elements.playlistPanel.classList.contains('visible');
    }

    toggleSidebar() {
        this.elements.sidebar.classList.toggle('collapsed');
    }

    showToast(message, duration = 2000) {
        if (this.toastTimer) clearTimeout(this.toastTimer);
        let toast = document.querySelector('.toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.className = 'toast';
            document.body.appendChild(toast);
        }
        toast.textContent = message;
        toast.classList.add('visible');
        this.toastTimer = setTimeout(() => {
            toast.classList.remove('visible');
        }, duration);
    }

    showDropOverlay() {
        let overlay = document.querySelector('.drop-overlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.className = 'drop-overlay';
            overlay.textContent = '📁 释放文件以添加音乐';
            document.body.appendChild(overlay);
        }
        overlay.classList.add('visible');
    }

    hideDropOverlay() {
        const overlay = document.querySelector('.drop-overlay');
        if (overlay) overlay.classList.remove('visible');
    }

    updateVolumeIcon(vol) {
        const icon = this.elements.volumeIcon;
        if (vol === 0) {
            icon.innerHTML = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>';
        } else if (vol < 0.5) {
            icon.innerHTML = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>';
        } else {
            icon.innerHTML = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/>';
        }
    }
}
