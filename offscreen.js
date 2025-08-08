import { audioController } from './audioController.js';

// Handle audio events
audioController.audio.addEventListener('ended', () => {
  if (!audioController.loop) {
    audioController.nextTrack();
  }
});

// Handle messages
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'audioControl') {
    try {
      const { command, value } = message;
      switch (command) {
        case 'play':
          audioController.play();
          break;
        case 'pause':
          audioController.pause();
          break;
        case 'volume':
          audioController.setVolume(value);
          break;
        case 'changeTrack':
          audioController.loadTrack(value);
          if (audioContr+oller.isPlaying) audioController.play();
          break;
        case 'toggleLoop':
          audioController.toggleLoop();
          break;
        case 'toggleRandom':
          audioController.toggleRandom();
          break;
      }
      sendResponse({ success: true });
    } catch (error) {
      console.error('Error handling audio control:', error);
      sendResponse({ success: false, error: error.message });
    }
  }
  return true;
}); 