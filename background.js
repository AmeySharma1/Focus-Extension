// Update background script to handle daily reset
chrome.runtime.onInstalled.addListener(() => {
  scheduleDailyReset();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'timerEnd') {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icon.png',
      title: 'Focus Session Complete',
      message: 'Great job! Your focus session has ended.'
    });
  }
});

function scheduleDailyReset() {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  
  chrome.alarms.create('dailyReset', {
    when: midnight.getTime(),
    periodInMinutes: 24 * 60
  });
}

// Store timer state
let timer;
let remainingTime = 0;
let endTime = 0;
let isRunning = false;
let initialDuration = 0;

// Handle messages from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  try {
    switch (message.action) {
      case 'startTimer':
        startBackgroundTimer(message.duration);
        sendResponse({ success: true });
        break;
      case 'stopTimer':
        stopBackgroundTimer();
        sendResponse({ success: true });
        break;
      case 'getTimerState':
        const state = getTimerState();
        sendResponse(state);
        break;
      case 'musicControl':
        handleMusicControl(message);
        break;
      default:
        sendResponse({ success: false, error: 'Unknown action' });
    }
  } catch (error) {
    console.error('Error handling message:', error);
    sendResponse({ success: false, error: error.message });
  }
  return true;
});

function startBackgroundTimer(duration) {
  if (isRunning) return;
  
  remainingTime = duration;
  endTime = Date.now() + (remainingTime * 1000);
  initialDuration = duration;
  isRunning = true;

  // Store timer state
  chrome.storage.local.set({ 
    timerState: { 
      endTime,
      initialDuration,
      isRunning: true 
    }
  });

  // Set up alarm for completion
  chrome.alarms.create('timerEnd', { when: endTime });
  
  broadcastTimerState();
}

async function recordSession(status, duration) {
  try {
    // Get current stats and history
    const data = await chrome.storage.local.get(['history', 'stats']);
    const history = data.history || [];
    const stats = data.stats || { completed: 0, interrupted: 0, totalTime: 0 };
    
    // Convert seconds to minutes with proper decimal format
    const minutes = Math.floor(duration / 60);
    const seconds = duration % 60;
    const formattedDuration = minutes + (seconds / 100);
    
    // Create new session record
    const newSession = {
      status,
      duration: formattedDuration,
      timestamp: Date.now()
    };

    // Update history
    history.unshift(newSession);
    if (history.length > 18) {
      history.length = 18;
    }

    // Update stats with proper initialization
    if (status === 'completed') {
      stats.completed = (parseInt(stats.completed) || 0) + 1;
    } else if (status === 'interrupted') {
      stats.interrupted = (parseInt(stats.interrupted) || 0) + 1;
    }
    stats.totalTime = parseFloat((parseFloat(stats.totalTime || 0) + formattedDuration).toFixed(2));

    // Save updates
    await chrome.storage.local.set({ history, stats });
    
    // Notify popup of the update
    try {
      await chrome.runtime.sendMessage({
        action: 'sessionRecorded',
        history,
        stats
      });
    } catch (e) {
      // Popup might be closed, ignore error
    }

    return { success: true };
  } catch (error) {
    console.error('Error recording session:', error);
    return { success: false, error };
  }
}

function stopBackgroundTimer() {
  if (!isRunning) return;

  const now = Date.now();
  const remaining = Math.max(0, Math.round((endTime - now) / 1000));
  
  // Only record interruption if stopped before natural completion
  if (remaining > 0) {
    const elapsedSeconds = initialDuration - remaining;
    recordSession('interrupted', elapsedSeconds);
  }

  // Clear state without recording if already completed
  isRunning = false;
  endTime = 0;
  remainingTime = 0;
  initialDuration = 0;
  
  chrome.storage.local.remove('timerState');
  chrome.alarms.clear('timerEnd');
  
  broadcastTimerState();
}

function getTimerState() {
  if (!isRunning) return { isRunning: false, remainingTime: 0 };
  
  const now = Date.now();
  const remaining = Math.max(0, Math.round((endTime - now) / 1000));
  
  // If timer has completed naturally
  if (remaining <= 0) {
    return { 
      isRunning: false, 
      remainingTime: 0,
      endTime,
      initialDuration 
    };
  }
  
  return {
    isRunning: true,
    remainingTime: remaining,
    endTime,
    initialDuration
  };
}

function broadcastTimerState() {
  chrome.runtime.sendMessage({
    action: 'updateTimer',
    state: getTimerState()
  }).catch(() => {});
}

// Update the setInterval handler for timer completion
setInterval(() => {
  if (isRunning) {
    const now = Date.now();
    const remaining = Math.max(0, Math.round((endTime - now) / 1000));
    
    if (remaining <= 0) {
      isRunning = false; // Immediately stop the timer
      const completedDuration = initialDuration; // Capture full duration before reset
      
      // Record completed session first
      recordSession('completed', completedDuration).then(() => {
        // Clear state after recording
        endTime = 0;
        remainingTime = 0;
        initialDuration = 0;
        
        chrome.storage.local.remove('timerState');
        chrome.alarms.clear('timerEnd');
        
        // Notify user
        chrome.notifications.create({
          type: 'basic',
          iconUrl: 'icon.png',
          title: 'Focus Session Complete',
          message: 'Great job! Your focus session has ended.'
        });
        
        broadcastTimerState();
      });
    } else {
      remainingTime = remaining;
      broadcastTimerState();
    }
  }
}, 1000);

// Initialize state from storage
chrome.storage.local.get('timerState', ({ timerState }) => {
  if (timerState && timerState.endTime > Date.now()) {
    isRunning = timerState.isRunning;
    endTime = timerState.endTime;
    initialDuration = timerState.initialDuration;
    remainingTime = Math.round((endTime - Date.now()) / 1000);
  }
});

// Handle daily reset
chrome.runtime.onInstalled.addListener(() => {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  
  chrome.alarms.create('dailyReset', {
    when: midnight.getTime(),
    periodInMinutes: 24 * 60
  });
});

// Remove the dynamic import
let audioController = {
  isPlaying: false,
  currentTrack: 0,
  
  async play() {
    await createOffscreen();
    chrome.runtime.sendMessage({ 
      action: 'audioControl',
      command: 'play'
    });
    this.isPlaying = true;
  },
  
  async pause() {
    chrome.runtime.sendMessage({ 
      action: 'audioControl',
      command: 'pause'
    });
    this.isPlaying = false;
  },
  
  async setVolume(value) {
    chrome.runtime.sendMessage({ 
      action: 'audioControl',
      command: 'volume',
      value
    });
  },
  
  async loadTrack(index) {
    this.currentTrack = index;
    chrome.runtime.sendMessage({ 
      action: 'audioControl',
      command: 'changeTrack',
      value: index
    });
  },
  
  async toggleLoop() {
    chrome.runtime.sendMessage({ 
      action: 'audioControl',
      command: 'toggleLoop'
    });
  },
  
  async toggleRandom() {
    chrome.runtime.sendMessage({ 
      action: 'audioControl',
      command: 'toggleRandom'
    });
  }
};

// Update the music control handler
async function handleMusicControl({ command, value }) {
  switch (command) {
    case 'play':
      await audioController.play();
      break;
    case 'pause':
      await audioController.pause();
      break;
    case 'volume':
      await audioController.setVolume(value);
      break;
    case 'changeTrack':
      await audioController.loadTrack(value);
      break;
    case 'toggleLoop':
      await audioController.toggleLoop();
      break;
    case 'toggleRandom':
      await audioController.toggleRandom();
      break;
  }
}

// Update offscreen document handling
async function verifyAudioFiles() {
  try {
    const audioUrl = chrome.runtime.getURL('audio/soothing-relaxation-116229.mp3');
    const response = await fetch(audioUrl);
    if (!response.ok) {
      console.error('Audio file not accessible:', audioUrl);
      return false;
    }
    return true;
  } catch (error) {
    console.error('Error verifying audio files:', error);
    return false;
  }
}

async function createOffscreen() {
  if (await chrome.offscreen.hasDocument()) return;
  
  // Verify audio files before creating offscreen document
  const audioExists = await verifyAudioFiles();
  if (!audioExists) {
    console.error('Audio files not found. Please check the audio folder.');
    return;
  }
  
  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['AUDIO_PLAYBACK'],
    justification: 'Background music playback'
  });
}

let lastActiveTabId = null;
let hasNotifiedThisCycle = false;  // Track if we've notified in current timer cycle

// Track when popup opens
chrome.runtime.onConnect.addListener((port) => {
  if (port.name === 'popup') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        lastActiveTabId = tabs[0].id;
      }
    });
  }
});

// Reset notification flag when timer starts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'startTimer') {
    hasNotifiedThisCycle = false;  // Reset flag when timer starts
  } else if (message.action === 'stopTimer') {
    hasNotifiedThisCycle = true;   // Prevent notifications after stop
  }
});

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  try {
    const { isTimerRunning } = await chrome.storage.local.get('isTimerRunning');
    
    // Only show notification if:
    // 1. Timer is running
    // 2. Haven't shown notification this cycle
    // 3. Not switching to the extension popup
    if (isTimerRunning && 
        !hasNotifiedThisCycle && 
        activeInfo.tabId !== lastActiveTabId) {
      
      hasNotifiedThisCycle = true;  // Mark as notified for this cycle
      
      await chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icon.png',
        title: 'Focus Session Alert',
        message: 'Stay focused! Your timer is still running.',
        priority: 2,
        requireInteraction: true
      });
    }
    
    lastActiveTabId = activeInfo.tabId;
    
  } catch (error) {
    console.error('Error in tab switch handler:', error);
  }
});

// Clean up notification click listener
chrome.notifications.onClicked.addListener((notificationId) => {
  chrome.notifications.clear(notificationId);
  chrome.runtime.sendMessage({ action: 'stopTimer' });
}); 