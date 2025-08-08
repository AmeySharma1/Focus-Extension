// Initialize the service worker
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(clients.claim());
});

// Store timer state
let timer;
let remainingTime = 0;
let endTime = 0;
let isRunning = false;

// Handle messages from popup
self.addEventListener('message', (event) => {
  const { action } = event.data;
  
  switch (action) {
    case 'startTimer':
      startBackgroundTimer(event.data.duration);
      event.ports[0].postMessage({ success: true });
      break;
    case 'stopTimer':
      stopBackgroundTimer();
      event.ports[0].postMessage({ success: true });
      break;
    case 'getTimerState':
      const state = getTimerState();
      event.ports[0].postMessage(state);
      break;
  }
});

function startBackgroundTimer(duration) {
  if (isRunning) return;
  
  remainingTime = duration;
  endTime = Date.now() + (remainingTime * 1000);
  isRunning = true;

  // Store timer state
  self.registration.storage.set('timerState', { 
    endTime, 
    isRunning: true 
  });

  // Set up alarm for completion
  self.registration.showNotification('Timer Started', {
    body: 'Focus session started'
  });
}

function stopBackgroundTimer() {
  isRunning = false;
  remainingTime = 0;
  endTime = 0;

  // Clear stored timer state
  self.registration.storage.delete('timerState');
}

function getTimerState() {
  if (!isRunning) return { isRunning: false, remainingTime: 0 };
  
  const now = Date.now();
  const remaining = Math.max(0, Math.round((endTime - now) / 1000));
  
  return {
    isRunning,
    remainingTime: remaining,
    endTime
  };
} 