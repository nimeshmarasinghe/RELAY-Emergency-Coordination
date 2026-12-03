/**
 * theme.js
 *
 * Manages the application appearance mode: light, dark, or system.
 * Saves preference to localStorage and applies the correct theme class
 * to the document root. Responds to system theme changes when in system mode.
 *
 * Exported API:
 *   getMode()          → 'light' | 'dark' | 'system'
 *   setMode(mode)      → void
 *   getEffectiveTheme() → 'light' | 'dark' (the actual theme being shown)
 *   init()             → cleanup function
 */

const STORAGE_KEY = 'relay-theme-mode';
const MODES = ['light', 'dark', 'system'];
const DEFAULT_MODE = 'system';

let currentMode = DEFAULT_MODE;
let mediaQuery = null;
let mediaQueryListener = null;

/**
 * Get the user's saved mode from localStorage.
 * Returns 'system' if no preference is saved.
 */
function loadMode() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return MODES.includes(saved) ? saved : DEFAULT_MODE;
  } catch (error) {
    console.warn('Could not read theme preference from localStorage:', error);
    return DEFAULT_MODE;
  }
}

/**
 * Save the user's mode preference to localStorage.
 */
function saveMode(mode) {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch (error) {
    console.warn('Could not save theme preference to localStorage:', error);
  }
}

/**
 * Determine the effective theme (light or dark) based on the current mode.
 * If mode is 'system', checks the OS preference.
 */
function resolveTheme(mode) {
  if (mode === 'system') {
    if (window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    }
    return 'light'; // fallback if matchMedia not supported
  }
  return mode;
}

/**
 * Apply the given theme to the document by setting data-theme attribute.
 */
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
}

/**
 * Update the applied theme based on the current mode.
 */
function update() {
  const theme = resolveTheme(currentMode);
  applyTheme(theme);
}

/**
 * Get the current mode setting.
 */
export function getMode() {
  return currentMode;
}

/**
 * Get the effective theme currently being displayed.
 */
export function getEffectiveTheme() {
  return resolveTheme(currentMode);
}

/**
 * Set the mode and apply the corresponding theme.
 * Saves the preference to localStorage.
 */
export function setMode(mode) {
  if (!MODES.includes(mode)) {
    console.warn(`Invalid theme mode "${mode}". Must be one of: ${MODES.join(', ')}`);
    return;
  }

  currentMode = mode;
  saveMode(mode);
  update();
}

/**
 * Initialize the theme system.
 * Loads the saved mode, applies the theme, and starts listening for
 * system theme changes when in system mode.
 * Returns a cleanup function.
 */
export function init() {
  currentMode = loadMode();
  update();

  // Listen for system theme changes
  if (window.matchMedia) {
    mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    
    mediaQueryListener = () => {
      // Only update if we're in system mode
      if (currentMode === 'system') {
        update();
      }
    };

    // Modern API
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', mediaQueryListener);
    } else if (mediaQuery.addListener) {
      // Legacy Safari
      mediaQuery.addListener(mediaQueryListener);
    }
  }

  return function cleanup() {
    if (mediaQuery && mediaQueryListener) {
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener('change', mediaQueryListener);
      } else if (mediaQuery.removeListener) {
        mediaQuery.removeListener(mediaQueryListener);
      }
    }
    mediaQuery = null;
    mediaQueryListener = null;
  };
}
