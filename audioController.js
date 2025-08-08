class AudioController {
  constructor() {
    this.audio = new Audio();
    this.tracks = [
      { 
        id: 1, 
        title: "Background Music", 
        url: "audio/background-music-instrumental-207886.mp3" 
      },
      { 
        id: 2, 
        title: "Coverless Book Lofi", 
        url: "audio/coverless-book-lofi-186307.mp3" 
      },
      { 
        id: 3, 
        title: "Lofi Relaxing Chill", 
        url: "audio/lofi-relaxing-chill-music-295834.mp3" 
      },
      { 
        id: 4, 
        title: "Relaxing Soothing Happy", 
        url: "audio/relaxing-soothing-happy-piano-music-274711.mp3" 
      },
      { 
        id: 5, 
        title: "Soothing Relaxation", 
        url: "audio/soothing-relaxation-116229.mp3" 
      }
    ];
    this.currentTrackIndex = 0;
    this.isPlaying = false;
    this.volume = 0.5;
    this.loop = false;
    this.random = false;

    // Add error handling for audio
    this.audio.addEventListener('error', (e) => {
      console.error('Audio error:', e.target.error);
    });

    // Add loading state
    this.audio.addEventListener('loadstart', () => {
      console.log('Audio loading started');
    });

    this.audio.addEventListener('canplay', () => {
      console.log('Audio can play');
    });

    this.initialize();
  }

  async initialize() {
    await this.loadSettings();
    this.audio.volume = this.volume;
    this.audio.loop = this.loop;
  }

  async loadSettings() {
    try {
      const data = await chrome.storage.local.get(['musicSettings']);
      if (data.musicSettings) {
        this.volume = data.musicSettings.volume ?? 0.5;
        this.loop = data.musicSettings.loop ?? false;
        this.random = data.musicSettings.random ?? false;
        this.currentTrackIndex = data.musicSettings.lastTrack ?? 0;
      }
    } catch (error) {
      // console.error('Error loading settings:', error);
      // Use defaults if loading fails
      this.volume = 0.5;
      this.loop = false;
      this.random = false;
      this.currentTrackIndex = 0;
    }
  }

  async saveSettings() {
    try {
      // Changed from sync to local storage
      await chrome.storage.local.set({
        musicSettings: {
          volume: this.volume,
          loop: this.loop,
          random: this.random,
          lastTrack: this.currentTrackIndex
        }
      });
    } catch (error) {
      console.error('Error saving settings:', error);
    }
  }

  play() {
    try {
      if (!this.audio.src) {
        this.loadTrack();
      }
      console.log('Playing audio:', this.audio.src);
      const playPromise = this.audio.play();
      if (playPromise) {
        playPromise.catch(error => {
          console.error('Playback failed:', error);
        });
      }
      this.isPlaying = true;
    } catch (error) {
      console.error('Error playing audio:', error);
    }
  }

  pause() {
    this.audio.pause();
    this.isPlaying = false;
  }

  loadTrack(index = this.currentTrackIndex) {
    try {
      this.currentTrackIndex = index;
      const track = this.tracks[index];
      if (!track) {
        console.error('Invalid track index:', index);
        return;
      }
      
      // Use chrome.runtime.getURL to get the correct path
      const audioUrl = chrome.runtime.getURL(track.url.replace(/^\//, ''));
      console.log('Loading audio from:', audioUrl);
      
      this.audio.src = audioUrl;
      this.audio.load();
    } catch (error) {
      console.error('Error loading track:', error);
    }
  }

  nextTrack() {
    if (this.random) {
      this.currentTrackIndex = Math.floor(Math.random() * this.tracks.length);
    } else {
      this.currentTrackIndex = (this.currentTrackIndex + 1) % this.tracks.length;
    }
    this.loadTrack(this.currentTrackIndex);
    if (this.isPlaying) this.play();
  }

  setVolume(volume) {
    this.volume = volume;
    this.audio.volume = volume;
    this.saveSettings();
  }

  toggleLoop() {
    this.loop = !this.loop;
    this.audio.loop = this.loop;
    this.saveSettings();
  }

  toggleRandom() {
    this.random = !this.random;
    this.saveSettings();
  }
}

export const audioController = new AudioController(); 