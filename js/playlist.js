class PlaylistManager {
    constructor(storageKey = 'webmusic_playlist') {
        this.storageKey = storageKey;
        this.tracks = [];
        this.loadFromStorage();
    }

    loadFromStorage() {
        try {
            const data = localStorage.getItem(this.storageKey);
            if (data) {
                const parsed = JSON.parse(data);
                this.tracks = parsed.map(t => ({
                    id: t.id || this._generateId(),
                    name: t.name || '未知歌曲',
                    artist: t.artist || '未知歌手',
                    duration: t.duration || 0,
                    blobUrl: null,
                    tags: t.tags || [],
                    album: t.album || '',
                    addedAt: t.addedAt || Date.now()
                }));
            }
        } catch (e) {
            console.warn('播放列表加载失败:', e);
            this.tracks = [];
        }
    }

    saveToStorage() {
        try {
            const data = this.tracks.map(t => ({
                id: t.id,
                name: t.name,
                artist: t.artist,
                duration: t.duration,
                tags: t.tags,
                album: t.album,
                addedAt: t.addedAt
            }));
            localStorage.setItem(this.storageKey, JSON.stringify(data));
        } catch (e) {
            console.warn('播放列表保存失败:', e);
        }
    }

    _generateId() {
        return 'track_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    addTrack(track) {
        track.id = track.id || this._generateId();
        track.addedAt = track.addedAt || Date.now();
        this.tracks.push(track);
        this.saveToStorage();
        return track;
    }

    addTracks(tracks) {
        tracks.forEach(t => this.addTrack(t));
        return this.tracks;
    }

    removeTrack(index) {
        if (index >= 0 && index < this.tracks.length) {
            const removed = this.tracks.splice(index, 1)[0];
            if (removed.blobUrl) {
                URL.revokeObjectURL(removed.blobUrl);
            }
            this.saveToStorage();
            return removed;
        }
        return null;
    }

    removeTrackById(id) {
        const index = this.tracks.findIndex(t => t.id === id);
        if (index !== -1) {
            return this.removeTrack(index);
        }
        return null;
    }

    getTrack(index) {
        return this.tracks[index] || null;
    }

    getTrackById(id) {
        return this.tracks.find(t => t.id === id) || null;
    }

    getTracks() {
        return [...this.tracks];
    }

    getCount() {
        return this.tracks.length;
    }

    getIndexById(id) {
        return this.tracks.findIndex(t => t.id === id);
    }

    clear() {
        this.tracks.forEach(t => {
            if (t.blobUrl) {
                URL.revokeObjectURL(t.blobUrl);
            }
        });
        this.tracks = [];
        this.saveToStorage();
    }

    search(query) {
        if (!query || !query.trim()) return this.getTracks();
        const q = query.toLowerCase().trim();
        return this.tracks.filter(t =>
            t.name.toLowerCase().includes(q) ||
            t.artist.toLowerCase().includes(q) ||
            (t.album && t.album.toLowerCase().includes(q))
        );
    }

    getNextIndex(currentIndex, playMode) {
        const count = this.tracks.length;
        if (count === 0) return -1;

        switch (playMode) {
            case 'single':
                return currentIndex;
            case 'shuffle':
                if (count === 1) return 0;
                let next;
                do {
                    next = Math.floor(Math.random() * count);
                } while (next === currentIndex && count > 1);
                return next;
            case 'loop':
            default:
                return (currentIndex + 1) % count;
        }
    }

    getPrevIndex(currentIndex, playMode) {
        const count = this.tracks.length;
        if (count === 0) return -1;

        switch (playMode) {
            case 'single':
                return currentIndex;
            case 'shuffle':
                if (count === 1) return 0;
                let prev;
                do {
                    prev = Math.floor(Math.random() * count);
                } while (prev === currentIndex && count > 1);
                return prev;
            case 'loop':
            default:
                return (currentIndex - 1 + count) % count;
        }
    }

    moveTrack(fromIndex, toIndex) {
        if (fromIndex < 0 || fromIndex >= this.tracks.length) return;
        if (toIndex < 0 || toIndex >= this.tracks.length) return;
        const [moved] = this.tracks.splice(fromIndex, 1);
        this.tracks.splice(toIndex, 0, moved);
        this.saveToStorage();
    }

    hasTracks() {
        return this.tracks.length > 0;
    }
}
