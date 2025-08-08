// Global variables (declare only once)
let timer;
let remainingTime = 0;
let endTime = 0;
let isRunning = false;
let isShowingAll = false;
let allHistory = [];
let displayedHistory = 3;
let isMusicPlaying = false;

// Add debouncing for history updates
let updateHistoryTimeout;
function debouncedUpdateHistory() {
  clearTimeout(updateHistoryTimeout);
  updateHistoryTimeout = setTimeout(() => {
    updateHistoryDisplay();
  }, 100);
}

// Optimize history loading and caching
let lastUpdateTime = 0;
const UPDATE_INTERVAL = 2000; // 2 seconds

// Add this near the start of your popup.js
const port = chrome.runtime.connect({ name: 'popup' });

// Function declarations
function initializeTimerRing() {
  const circle = document.querySelector('.progress-ring__circle');
  if (!circle) return;
  
  const radius = circle.r.baseVal.value;
  const circumference = 2 * Math.PI * radius;
  
  circle.style.strokeDasharray = `${circumference} ${circumference}`;
  circle.style.strokeDashoffset = '0';
}

function updateTimerDisplay(seconds) {
  const timerDisplay = document.getElementById('timer');
  const minutesInput = document.getElementById('minutes');
  if (!timerDisplay || !minutesInput) return;

  // Format time to include hours if needed
  let timeDisplay;
  if (seconds >= 3600) {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
    const secs = (seconds % 60).toString().padStart(2, '0');
    timeDisplay = `${hours}:${mins}:${secs}`;
  } else {
    const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
    const secs = (seconds % 60).toString().padStart(2, '0');
    timeDisplay = `${mins}:${secs}`;
  }
  
  timerDisplay.textContent = timeDisplay;

  // Update progress ring
  const circle = document.querySelector('.progress-ring__circle');
  if (!circle) return;

  const totalSeconds = parseInt(minutesInput.value) * 60;
  const radius = circle.r.baseVal.value;
  const circumference = 2 * Math.PI * radius;
  const progress = seconds / totalSeconds;
  const offset = circumference * (1 - progress);
  
  circle.style.strokeDasharray = `${circumference} ${circumference}`;
  circle.style.strokeDashoffset = offset;
}

function scheduleDailyReset() {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  
  chrome.alarms.create('dailyReset', {
    when: midnight.getTime(),
    periodInMinutes: 24 * 60
  });
}

function updateHistoryDisplay(historyToShow = allHistory) {
  const historyList = document.getElementById('historyList');
  const historyToggle = document.getElementById('historyToggle');
  const showMoreBtn = document.getElementById('showMoreBtn');
  const historyContainer = document.getElementById('historyContainer');
  
  if (!historyList || !historyContainer) return;
  
  const visibleHistory = isShowingAll ? 
    historyToShow : 
    historyToShow.slice(0, displayedHistory);
  
  if (visibleHistory.length === 0) {
    historyList.innerHTML = '<div class="session-item">No sessions yet</div>';
    if (showMoreBtn) showMoreBtn.style.display = 'none';
    return;
  }

  const fragment = document.createDocumentFragment();
  const header = document.createElement('div');
  header.className = 'session-header';
  header.innerHTML = `
    <span>Duration</span>
    <span>Status</span>
    <span>Time</span>
  `;
  fragment.appendChild(header);

  visibleHistory.forEach(session => {
    const minutes = Math.floor(session.duration);
    const seconds = Math.round((session.duration % 1) * 100);
    const formattedDuration = `${minutes}:${seconds.toString().padStart(2, '0')}`;
    
    const item = document.createElement('div');
    item.className = 'session-item';
    item.innerHTML = `
      <span class="session-time">${formattedDuration}</span>
      <span class="session-status ${session.status}">
        ${session.status === 'completed' ? 'Completed' : 'Interrupted'}
      </span>
      <span>${new Date(session.timestamp).toLocaleTimeString()}</span>
    `;
    fragment.appendChild(item);
  });

  historyList.innerHTML = '';
  historyList.appendChild(fragment);

  if (showMoreBtn) {
    if (historyToShow.length > displayedHistory) {
      if (isShowingAll) {
        const showLessBtn = document.createElement('button');
        showLessBtn.className = 'show-less';
        showLessBtn.id = 'showLessBtn';
        showLessBtn.innerHTML = `
          <i class="fas fa-chevron-up"></i>
          Show Less
        `;
        showLessBtn.addEventListener('click', () => {
          isShowingAll = false;
          displayedHistory = 3;
          updateHistoryDisplay();
        });
        historyList.appendChild(showLessBtn);
        showMoreBtn.style.display = 'none';
      } else {
        showMoreBtn.style.display = 'block';
        showMoreBtn.textContent = `Show ${historyToShow.length - displayedHistory} More Sessions`;
      }
    } else {
      showMoreBtn.style.display = 'none';
    }
  }

  // Remove any existing icon and set text only
  historyToggle.textContent = 'Session History';
}

async function loadHistory() {
  try {
    const now = Date.now();
    // Only update if enough time has passed
    if (now - lastUpdateTime < UPDATE_INTERVAL) {
      return;
    }
    
    const { history = [] } = await chrome.storage.local.get('history');
    
    // Only update if history has changed
    if (JSON.stringify(history) !== JSON.stringify(allHistory)) {
      allHistory = history;
      debouncedUpdateHistory();
      lastUpdateTime = now;
    }
  } catch (error) {
    console.error('Error loading history:', error);
  }
}

async function loadStats() {
  try {
    const { stats = { completed: 0, interrupted: 0, totalTime: 0 } } = 
      await chrome.storage.local.get('stats');
    
    const completedSpan = document.getElementById('completedSessions');
    const interruptedSpan = document.getElementById('interruptedSessions');
    
    if (completedSpan) completedSpan.textContent = stats.completed || 0;
    if (interruptedSpan) interruptedSpan.textContent = stats.interrupted || 0;
  } catch (error) {
    console.error('Error loading stats:', error);
  }
}

// Add this function to update subtitle
function updateSubtitle(isRunning) {
  const subtitle = document.querySelector('.subtitle');
  if (subtitle) {
    subtitle.textContent = isRunning ? 'Focusing...' : 'Ready';
  }
}

// Helper function to convert decimal minutes to seconds
function convertDecimalToSeconds(decimalMinutes) {
  const minutes = Math.floor(decimalMinutes);
  const seconds = Math.round((decimalMinutes % 1) * 100); // Convert decimal to seconds
  return (minutes * 60) + Math.min(seconds, 59); // Ensure seconds don't exceed 59
}

// Update the background connection function
async function connectToBackground() {
  let retries = 0;
  const maxRetries = 3;
  
  while (retries < maxRetries) {
    try {
      // Try to get timer state with timeout
      const response = await Promise.race([
        new Promise((resolve, reject) => {
          chrome.runtime.sendMessage({ action: 'getTimerState' }, (response) => {
            if (chrome.runtime.lastError) {
              reject(new Error(chrome.runtime.lastError.message));
            } else if (!response) {
              reject(new Error('No response from background'));
            } else {
              resolve(response);
            }
          });
        }),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Connection timeout')), 2000)
        )
      ]);
      
      if (!response || typeof response.isRunning === 'undefined') {
        throw new Error('Invalid response from background');
      }
      
      return response;
    } catch (error) {
      retries++;
      if (retries === maxRetries) {
        console.error('Failed to connect to background service worker:', error.message);
        return { isRunning: false, remainingTime: 0 };
      }
      // Wait before retrying with increasing delay
      await new Promise(resolve => setTimeout(resolve, retries * 1000));
    }
  }
}

// Update message sending function
async function sendMessageToBackground(message) {
  let retries = 0;
  const maxRetries = 3;
  
  while (retries < maxRetries) {
    try {
      const response = await new Promise((resolve) => {
        chrome.runtime.sendMessage(message, (response) => {
          if (chrome.runtime.lastError) {
            resolve({ success: false, error: chrome.runtime.lastError.message });
          } else {
            resolve(response || { success: true });
          }
        });
      });
      
      if (response.success || response.isRunning !== undefined) {
        return response;
      }
      
      console.warn(`Retry ${retries + 1}/${maxRetries}: ${response.error || 'Unknown error'}`);
      retries++;
      await new Promise(resolve => setTimeout(resolve, retries * 500));
    } catch (error) {
      console.warn(`Retry ${retries + 1}/${maxRetries}: ${error.message}`);
      retries++;
      if (retries === maxRetries) {
        return { success: false, error: error.message };
      }
      await new Promise(resolve => setTimeout(resolve, retries * 500));
    }
  }
  
  return { success: false, error: 'Max retries reached' };
}

// Update the startTimer function
async function startTimer() {
  const startBtn = document.getElementById('startBtn');
  const minutesInput = document.getElementById('minutes');
  if (isRunning || !minutesInput || !startBtn) return;
  
  const inputValue = parseFloat(minutesInput.value);
  if (inputValue <= 0) return;
  
  const seconds = convertDecimalToSeconds(inputValue);
  
  const response = await sendMessageToBackground({ 
    action: 'startTimer', 
    duration: seconds 
  });
  
  if (response.success) {
    await chrome.storage.local.set({ isTimerRunning: true });
    isRunning = true;
    updateSubtitle(true);
    startBtn.disabled = true;
    minutesInput.disabled = true;
  }
}

// Update the stopTimer function
async function stopTimer() {
  const startBtn = document.getElementById('startBtn');
  const minutesInput = document.getElementById('minutes');
  if (!startBtn || !minutesInput) return;
  
  const response = await sendMessageToBackground({ action: 'stopTimer' });
  
  if (response.success) {
    await chrome.storage.local.set({ isTimerRunning: false });
    isRunning = false;
    updateSubtitle(false);
    startBtn.disabled = false;
    minutesInput.disabled = false;
    updateTimerDisplay(0);
  }
}

// Update the chrome.runtime.onMessage listener
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'updateTimer') {
    const { isRunning: running, remainingTime: remaining } = message.state;
    isRunning = running;
    
    if (isRunning) {
      updateTimerDisplay(remaining);
      updateSubtitle(true);
      
      const startBtn = document.getElementById('startBtn');
      const minutesInput = document.getElementById('minutes');
      if (startBtn) startBtn.disabled = true;
      if (minutesInput) minutesInput.disabled = true;
    } else {
      updateTimerDisplay(0);
      updateSubtitle(false);
      
      const startBtn = document.getElementById('startBtn');
      const minutesInput = document.getElementById('minutes');
      if (startBtn) startBtn.disabled = false;
      if (minutesInput) minutesInput.disabled = false;
    }
  } else if (message.action === 'sessionRecorded') {
    // Update history and stats when a session is recorded
    allHistory = message.history;
    updateHistoryDisplay();
    
    const completedSpan = document.getElementById('completedSessions');
    const interruptedSpan = document.getElementById('interruptedSessions');
    
    if (completedSpan) completedSpan.textContent = message.stats.completed || 0;
    if (interruptedSpan) interruptedSpan.textContent = message.stats.interrupted || 0;
  }
});

// Update the input field initialization
function initializeInputField() {
  const minutesInput = document.getElementById('minutes');
  if (minutesInput) {
    minutesInput.setAttribute('step', '0.01'); // Allow 2 decimal places for seconds
    minutesInput.setAttribute('min', '0.01'); // Minimum value
    minutesInput.addEventListener('change', function() {
      let value = parseFloat(this.value);
      if (value < 0.01) {
        value = 0.01;
      }
      
      // Format the input value to ensure proper decimal representation
      const minutes = Math.floor(value);
      let seconds = Math.round((value % 1) * 100);
      if (seconds > 59) {
        seconds = 59;
        value = minutes + (seconds / 100);
      }
      
      this.value = value.toFixed(2);
      updateTimerDisplay(convertDecimalToSeconds(value));
    });
  }
}

// Update the window load event listener
window.addEventListener('load', async () => {
  try {
    // Initialize UI
    initializeUI();
    
    // Try to get initial timer state
    const state = await sendMessageToBackground({ action: 'getTimerState' });
    if (state && state.isRunning) {
      isRunning = true;
      updateTimerDisplay(state.remainingTime);
      updateSubtitle(true);
      updateUIState(true);
    }

    // Load initial data
    await Promise.all([loadStats(), loadHistory()]);
    initializeInputField();
    setInterval(loadHistory, UPDATE_INTERVAL);
    
    initializeMusicControls();
  } catch (error) {
    console.error('Error initializing extension:', error);
    updateSubtitle(false);
    updateUIState(false);
  }
});

// Helper function to update UI state
function updateUIState(running) {
  const startBtn = document.getElementById('startBtn');
  const minutesInput = document.getElementById('minutes');
  if (startBtn) startBtn.disabled = running;
  if (minutesInput) minutesInput.disabled = running;
}

// Helper function to initialize UI
function initializeUI() {
  const historyContainer = document.getElementById('historyContainer');
  const historyToggle = document.getElementById('historyToggle');
  const showMoreBtn = document.getElementById('showMoreBtn');
  const startBtn = document.getElementById('startBtn');
  const stopBtn = document.getElementById('stopBtn');
  
  initializeTimerRing();
  
  if (historyToggle && historyContainer) {
    // Add click handler for the toggle button
    historyToggle.addEventListener('click', async (e) => {
      e.stopPropagation(); // Prevent click from bubbling to container
      const isExpanded = historyContainer.classList.toggle('expanded');
      await chrome.storage.local.set({ historyExpanded: isExpanded });
      updateHistoryDisplay();
    });

    // Add click handler for the history container
    historyContainer.addEventListener('click', async (e) => {
      if (e.target.closest('.show-more') || e.target.closest('.show-less')) {
        return; // Don't collapse if clicking show more/less buttons
      }
      const isExpanded = historyContainer.classList.toggle('expanded');
      await chrome.storage.local.set({ historyExpanded: isExpanded });
      updateHistoryDisplay();
    });
  }
  
  if (showMoreBtn) {
    showMoreBtn.addEventListener('click', (e) => {
      e.stopPropagation(); // Prevent click from bubbling
      isShowingAll = true;
      updateHistoryDisplay();
    });
  }
  
  if (startBtn) startBtn.addEventListener('click', startTimer);
  if (stopBtn) stopBtn.addEventListener('click', stopTimer);
}

// Add this to manifest.json
// {
//   "permissions": ["storage", "alarms"],
//   "background": {
//     "service_worker": "background.js"
//   }
// }

// Add font loading
document.head.innerHTML += `
  <link href="https://fonts.googleapis.com/css2?family=Roboto+Mono:wght@700&display=swap" rel="stylesheet">
`;

async function initializeMusicControls() {
  try {
    const { musicSettings } = await chrome.storage.local.get('musicSettings');
    
    // Initialize UI elements
    document.getElementById('trackSelect').value = musicSettings?.lastTrack ?? 0;
    document.getElementById('volumeSlider').value = musicSettings?.volume ?? 0.5;
    
    // Add event listeners for separate play/pause buttons
    document.getElementById('playBtn').addEventListener('click', playMusic);
    document.getElementById('pauseBtn').addEventListener('click', pauseMusic);
    document.getElementById('trackSelect').addEventListener('change', changeTrack);
    document.getElementById('volumeSlider').addEventListener('input', adjustVolume);
  } catch (error) {
    console.error('Error initializing music controls:', error);
  }
}

async function playMusic() {
  try {
    await chrome.runtime.sendMessage({
      action: 'musicControl',
      command: 'play'
    });
    isMusicPlaying = true;
  } catch (error) {
    
  }
}

async function pauseMusic() {
  try {
    await chrome.runtime.sendMessage({
      action: 'musicControl',
      command: 'pause'
    });
    isMusicPlaying = false;
  } catch (error) {
    console.error('Error pausing music:', error);
  }
}

function changeTrack(e) {
  chrome.runtime.sendMessage({
    action: 'musicControl',
    command: 'changeTrack',
    value: parseInt(e.target.value)
  });
}

function adjustVolume(e) {
  chrome.runtime.sendMessage({
    action: 'musicControl',
    command: 'volume',
    value: parseFloat(e.target.value)
  });
} 