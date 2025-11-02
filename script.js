/**
 * Pomodoro Timer Application
 * A productivity timer with customizable work and break intervals
 */

// DOM Elements
const minutesElement = document.getElementById('minutes');
const secondsElement = document.getElementById('seconds');
const sessionTypeElement = document.querySelector('.session-type');
const progressIndicator = document.querySelector('.progress-indicator');
const completedCountElement = document.getElementById('completed-count');
const cycleDots = document.querySelectorAll('.cycle-dot');

// Control Buttons
const startButton = document.getElementById('start-btn');
const pauseButton = document.getElementById('pause-btn');
const resetButton = document.getElementById('reset-btn');
const skipButton = document.getElementById('skip-btn');

// Settings Elements
const settingsToggle = document.getElementById('settings-toggle');
const settingsForm = document.getElementById('settings-form');
const saveSettingsButton = document.getElementById('save-settings');
const cancelSettingsButton = document.getElementById('cancel-settings');

// Audio Elements
const bellSound = document.getElementById('bell-sound');
const digitalSound = document.getElementById('digital-sound');
const gentleSound = document.getElementById('gentle-sound');

// Timer State
let timer = null;
let isRunning = false;
let totalSeconds = 0;
let originalTotalSeconds = 0;
let currentSessionType = 'work'; // 'work', 'shortBreak', 'longBreak'
let completedSessions = 0;
let currentCyclePosition = 0;

// Default Settings
const defaultSettings = {
  workDuration: 25,
  shortBreakDuration: 5,
  longBreakDuration: 15,
  sessionsBeforeLongBreak: 4,
  notificationSound: 'bell',
  volume: 50,
  visualNotifications: true
};

// Current Settings (will be loaded from localStorage or defaults)
let settings = { ...defaultSettings };

/**
 * Initialize the application
 */
function init() {
  loadSettings();
  setupEventListeners();
  resetTimer();
  updateCycleIndicator();
}

/**
 * Load settings from localStorage or use defaults
 */
function loadSettings() {
  const savedSettings = localStorage.getItem('pomodoroSettings');
  if (savedSettings) {
    settings = JSON.parse(savedSettings);
    
    // Update form values with saved settings
    document.getElementById('work-duration').value = settings.workDuration;
    document.getElementById('short-break-duration').value = settings.shortBreakDuration;
    document.getElementById('long-break-duration').value = settings.longBreakDuration;
    document.getElementById('sessions-before-long-break').value = settings.sessionsBeforeLongBreak;
    document.getElementById('notification-sound').value = settings.notificationSound;
    document.getElementById('volume-control').value = settings.volume;
    document.getElementById('visual-notifications').checked = settings.visualNotifications;
  }
  
  // Load session data if exists
  const savedSessionData = localStorage.getItem('pomodoroSessionData');
  if (savedSessionData) {
    const sessionData = JSON.parse(savedSessionData);
    completedSessions = sessionData.completedSessions || 0;
    currentCyclePosition = sessionData.currentCyclePosition || 0;
    completedCountElement.textContent = completedSessions;
  }
}

/**
 * Save settings to localStorage
 */
function saveSettings() {
  settings.workDuration = parseInt(document.getElementById('work-duration').value);
  settings.shortBreakDuration = parseInt(document.getElementById('short-break-duration').value);
  settings.longBreakDuration = parseInt(document.getElementById('long-break-duration').value);
  settings.sessionsBeforeLongBreak = parseInt(document.getElementById('sessions-before-long-break').value);
  settings.notificationSound = document.getElementById('notification-sound').value;
  settings.volume = parseInt(document.getElementById('volume-control').value);
  settings.visualNotifications = document.getElementById('visual-notifications').checked;
  
  localStorage.setItem('pomodoroSettings', JSON.stringify(settings));
}

/**
 * Save session data to localStorage
 */
function saveSessionData() {
  const sessionData = {
    completedSessions,
    currentCyclePosition
  };
  localStorage.setItem('pomodoroSessionData', JSON.stringify(sessionData));
}

/**
 * Set up event listeners for buttons and form elements
 */
function setupEventListeners() {
  // Timer control buttons
  startButton.addEventListener('click', startTimer);
  pauseButton.addEventListener('click', pauseTimer);
  resetButton.addEventListener('click', resetTimer);
  skipButton.addEventListener('click', skipSession);
  
  // Settings panel
  settingsToggle.addEventListener('click', toggleSettings);
  saveSettingsButton.addEventListener('click', (e) => {
    e.preventDefault();
    saveSettings();
    toggleSettings();
    resetTimer();
  });
  
  cancelSettingsButton.addEventListener('click', () => {
    toggleSettings();
    // Reset form values to current settings
    document.getElementById('work-duration').value = settings.workDuration;
    document.getElementById('short-break-duration').value = settings.shortBreakDuration;
    document.getElementById('long-break-duration').value = settings.longBreakDuration;
    document.getElementById('sessions-before-long-break').value = settings.sessionsBeforeLongBreak;
    document.getElementById('notification-sound').value = settings.notificationSound;
    document.getElementById('volume-control').value = settings.volume;
    document.getElementById('visual-notifications').checked = settings.visualNotifications;
  });
  
  // Volume control
  document.getElementById('volume-control').addEventListener('input', (e) => {
    const volume = e.target.value / 100;
    bellSound.volume = volume;
    digitalSound.volume = volume;
    gentleSound.volume = volume;
  });
}

/**
 * Toggle settings panel visibility
 */
function toggleSettings() {
  const isExpanded = settingsToggle.getAttribute('aria-expanded') === 'true';
  settingsToggle.setAttribute('aria-expanded', !isExpanded);
  settingsForm.classList.toggle('hidden');
}

/**
 * Start the timer
 */
function startTimer() {
  if (isRunning) return;
  
  isRunning = true;
  startButton.disabled = true;
  pauseButton.disabled = false;
  
  timer = setInterval(() => {
    if (totalSeconds <= 0) {
      completeSession();
      return;
    }
    
    totalSeconds--;
    updateTimerDisplay();
    updateProgressBar();
    
    // Save current state to localStorage every 15 seconds
    if (totalSeconds % 15 === 0) {
      saveSessionData();
    }
  }, 1000);
}

/**
 * Pause the timer
 */
function pauseTimer() {
  if (!isRunning) return;
  
  isRunning = false;
  clearInterval(timer);
  startButton.disabled = false;
  pauseButton.disabled = true;
}

/**
 * Reset the timer to the beginning of the current session
 */
function resetTimer() {
  pauseTimer();
  
  // Set timer based on current session type
  setTimerForSessionType(currentSessionType);
  
  updateTimerDisplay();
  updateProgressBar();
  updateSessionTypeDisplay();
}

/**
 * Skip the current session and move to the next one
 */
function skipSession() {
  pauseTimer();
  moveToNextSession();
  resetTimer();
}

/**
 * Complete the current session and move to the next one
 */
function completeSession() {
  pauseTimer();
  
  // Play notification sound
  playNotificationSound();
  
  // Show visual notification if enabled
  if (settings.visualNotifications) {
    document.querySelector('.timer-display').classList.add('timer-complete');
    setTimeout(() => {
      document.querySelector('.timer-display').classList.remove('timer-complete');
    }, 3000);
  }
  
  // If work session completed, increment counter
  if (currentSessionType === 'work') {
    completedSessions++;
    completedCountElement.textContent = completedSessions;
  }
  
  moveToNextSession();
  resetTimer();
  saveSessionData();
}

/**
 * Move to the next session in the cycle
 */
function moveToNextSession() {
  if (currentSessionType === 'work') {
    // After work session, check if we need a long break or short break
    currentCyclePosition = (currentCyclePosition + 1) % (settings.sessionsBeforeLongBreak * 2);
    
    if (currentCyclePosition % (settings.sessionsBeforeLongBreak * 2) === 0) {
      currentSessionType = 'longBreak';
    } else if (currentCyclePosition % 2 === 0) {
      currentSessionType = 'shortBreak';
    } else {
      currentSessionType = 'work';
    }
  } else {
    // After any break, go back to work
    currentSessionType = 'work';
    currentCyclePosition = (currentCyclePosition + 1) % (settings.sessionsBeforeLongBreak * 2);
  }
  
  updateCycleIndicator();
}

/**
 * Set the timer duration based on the session type
 */
function setTimerForSessionType(sessionType) {
  switch (sessionType) {
    case 'work':
      totalSeconds = settings.workDuration * 60;
      document.body.className = 'work-session';
      break;
    case 'shortBreak':
      totalSeconds = settings.shortBreakDuration * 60;
      document.body.className = 'short-break';
      break;
    case 'longBreak':
      totalSeconds = settings.longBreakDuration * 60;
      document.body.className = 'long-break';
      break;
  }
  
  originalTotalSeconds = totalSeconds;
}

/**
 * Update the timer display with current minutes and seconds
 */
function updateTimerDisplay() {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  
  minutesElement.textContent = minutes.toString().padStart(2, '0');
  secondsElement.textContent = seconds.toString().padStart(2, '0');
}

/**
 * Update the progress bar based on time remaining
 */
function updateProgressBar() {
  const progressPercentage = ((originalTotalSeconds - totalSeconds) / originalTotalSeconds) * 100;
  progressIndicator.style.width = `${progressPercentage}%`;
}

/**
 * Update the session type display
 */
function updateSessionTypeDisplay() {
  switch (currentSessionType) {
    case 'work':
      sessionTypeElement.textContent = 'Work';
      break;
    case 'shortBreak':
      sessionTypeElement.textContent = 'Short Break';
      break;
    case 'longBreak':
      sessionTypeElement.textContent = 'Long Break';
      break;
  }
}

/**
 * Update the cycle indicator dots
 */
function updateCycleIndicator() {
  // Reset all dots
  cycleDots.forEach(dot => dot.classList.remove('active'));
  
  // Calculate which dot should be active
  const activeDotIndex = Math.floor(currentCyclePosition / 2) % cycleDots.length;
  cycleDots[activeDotIndex].classList.add('active');
}

/**
 * Play the selected notification sound
 */
function playNotificationSound() {
  const soundType = settings.notificationSound;
  if (soundType === 'none') return;
  
  const volume = settings.volume / 100;
  
  switch (soundType) {
    case 'bell':
      bellSound.volume = volume;
      bellSound.play();
      break;
    case 'digital':
      digitalSound.volume = volume;
      digitalSound.play();
      break;
    case 'gentle':
      gentleSound.volume = volume;
      gentleSound.play();
      break;
  }
}

// Initialize the application when the DOM is fully loaded
document.addEventListener('DOMContentLoaded', init);