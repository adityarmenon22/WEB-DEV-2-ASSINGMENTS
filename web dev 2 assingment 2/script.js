const API_KEY = 'f6ad60eda27278b9ca3946246666c37a'; 
const BASE_URL = 'https://api.openweathermap.org/data/2.5/weather';
const LS_KEY   = 'wt_history';
const MAX_HIST = 8;
 
// ─────────────────────────────────────────────
// CONSOLE PANEL HELPERS
// ─────────────────────────────────────────────
const logsEl = document.getElementById('consoleLogs');
 
function addLog(msg, type = 'default') {
  const now = new Date().toLocaleTimeString('en-US', { hour12: false });
  const line = document.createElement('div');
  line.className = 'log-line';
  line.innerHTML = `<span class="ts">[${now}]</span><span class="msg ${type}">${msg}</span>`;
  logsEl.appendChild(line);
  logsEl.scrollTop = logsEl.scrollHeight;
  // Mirror to actual browser console for DevTools analysis
  console.log(`[${type}] ${msg}`);
}
 
function clearLogs() {
  logsEl.innerHTML = '';
  addLog('Console cleared.', 'sync-msg');
}
 
// ─────────────────────────────────────────────
// STATUS STRIP HELPERS
// ─────────────────────────────────────────────
const strip    = document.getElementById('statusStrip');
const stripMsg = document.getElementById('statusMsg');
const spinner  = document.getElementById('spinner');
 
function showLoading(msg) {
  strip.className       = 'status-strip loading';
  spinner.style.display = 'block';
  stripMsg.textContent  = msg;
}
 
function showError(msg) {
  strip.className       = 'status-strip error';
  spinner.style.display = 'none';
  stripMsg.textContent  = msg;
}
 
function hideStatus() {
  strip.className = 'status-strip';
}
 
// ─────────────────────────────────────────────
// WEATHER ICON MAP
// ─────────────────────────────────────────────
function getIcon(id) {
  if (id >= 200 && id < 300) return '⛈️';  // Thunderstorm
  if (id >= 300 && id < 400) return '🌦️';  // Drizzle
  if (id >= 500 && id < 600) return '🌧️';  // Rain
  if (id >= 600 && id < 700) return '❄️';   // Snow
  if (id >= 700 && id < 800) return '🌫️';  // Atmosphere (fog, mist)
  if (id === 800)             return '☀️';   // Clear sky
  if (id === 801)             return '🌤️';  // Few clouds
  if (id === 802)             return '⛅';   // Scattered clouds
  return '🌥️';                              // Broken / overcast clouds
}
 
// ─────────────────────────────────────────────
// FETCH WEATHER — async/await + .then()/.catch()
// ─────────────────────────────────────────────
async function fetchWeather(city) {
  // [EVENT LOOP] Synchronous code runs first — before any await
  addLog(`fetchWeather("${city}") called — sync code starts`, 'sync-msg');
  addLog('fetch() dispatched → Web API takes over (non-blocking)', 'async-msg');
  addLog('⟳ Call stack free — event loop continues...', 'async-msg');
 
  const url = `${BASE_URL}?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric`;
 
  // Primary async path: async/await inside try...catch
  try {
    const response = await fetch(url);
    // Execution resumes here only after the HTTP response arrives (microtask queue)
    addLog(`await resolved → response received (status ${response.status})`, 'async-msg');
 
    // Demonstrating .then() / .catch() chained on the json() Promise
    const data = await response.json()
      .then(d => {
        addLog('Promise resolved: JSON parsed successfully', 'async-msg');
        return d;
      })
      .catch(() => {
        throw new Error('Failed to parse JSON response');
      });
 
    // Check for API-level errors (e.g. city not found → HTTP 404)
    if (!response.ok) {
      const reason = data.message || `HTTP ${response.status}`;
      throw new Error(`API error: ${reason}`);
    }
 
    addLog(`Data for "${data.name}" received — rendering UI (microtask queue)`, 'async-msg');
    return data;
 
  } catch (err) {
    addLog(`catch block triggered: ${err.message}`, 'err-msg');
    throw err; // Re-throw so handleSearch() can update the UI
  }
}
 
// ─────────────────────────────────────────────
// RENDER WEATHER DATA INTO THE DOM
// ─────────────────────────────────────────────
function renderWeather(data) {
  const card = document.getElementById('weatherCard');
 
  document.getElementById('wCity').innerHTML =
    `${data.name} <span class="country-tag">${data.sys.country}</span>`;
 
  document.getElementById('wCondition').textContent =
    data.weather[0].description.replace(/\b\w/g, c => c.toUpperCase());
 
  document.getElementById('wIcon').textContent =
    getIcon(data.weather[0].id);
 
  document.getElementById('wTemp').textContent     = `${Math.round(data.main.temp)}°C`;
  document.getElementById('wFeels').textContent    = `${Math.round(data.main.feels_like)}°C`;
  document.getElementById('wHumidity').textContent = `${data.main.humidity}%`;
  document.getElementById('wWind').textContent     = `${data.wind.speed} m/s`;
  document.getElementById('wVis').textContent      = `${(data.visibility / 1000).toFixed(1)} km`;
  document.getElementById('wPressure').textContent = `${data.main.pressure} hPa`;
 
  card.classList.add('visible');
 
  // Re-trigger CSS entry animation on each new result
  card.style.animation = 'none';
  void card.offsetWidth; // Force reflow
  card.style.animation = '';
}
 
// ─────────────────────────────────────────────
// LOCAL STORAGE — SEARCH HISTORY
// ─────────────────────────────────────────────
function getHistory() {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY)) || [];
  } catch {
    return [];
  }
}
 
function saveHistory(city) {
  let hist = getHistory();
  // Move city to front if it already exists
  hist = hist.filter(c => c.toLowerCase() !== city.toLowerCase());
  hist.unshift(city);
  if (hist.length > MAX_HIST) hist = hist.slice(0, MAX_HIST);
  localStorage.setItem(LS_KEY, JSON.stringify(hist));
  addLog(`localStorage updated — history: [${hist.join(', ')}]`, 'sync-msg');
  renderHistory();
}
 
function renderHistory() {
  const hist      = getHistory();
  const container = document.getElementById('historyPills');
  container.innerHTML = '';
 
  if (hist.length === 0) {
    container.innerHTML = '<span class="history-empty">No searches yet.</span>';
    return;
  }
 
  hist.forEach(city => {
    const pill = document.createElement('button');
    pill.className   = 'history-pill';
    pill.textContent = city;
    pill.onclick = () => {
      document.getElementById('cityInput').value = city;
      handleSearch();
    };
    container.appendChild(pill);
  });
}
 
// ─────────────────────────────────────────────
// MAIN SEARCH HANDLER
// ─────────────────────────────────────────────
async function handleSearch() {
  const input = document.getElementById('cityInput');
  const btn   = document.getElementById('searchBtn');
  const city  = input.value.trim();
 
  // ── Synchronous validation (runs before any async work) ──
  addLog('─────── New Search ───────', 'sync-msg');
  addLog('handleSearch() called — synchronous validation...', 'sync-msg');
 
  if (!city) {
    showError('⚠ Please enter a city name.');
    addLog('Validation failed: empty input', 'err-msg');
    return;
  }
 
  if (!/^[a-zA-Z\s\-,\.]+$/.test(city)) {
    showError('⚠ City name contains invalid characters.');
    addLog('Validation failed: invalid characters in input', 'err-msg');
    return;
  }
 
  // ── Lock UI, start loading ──
  btn.disabled = true;
  showLoading(`Fetching weather for "${city}"...`);
  addLog('UI locked — async operation starting', 'sync-msg');
  addLog('--- Call Stack: [handleSearch] exits sync frame ---', 'async-msg');
 
  // ── async/await — execution suspends; event loop stays free ──
  try {
    const data = await fetchWeather(city);
    renderWeather(data);
    saveHistory(data.name); // Use canonical name returned by the API
    hideStatus();
    addLog(`✓ Done — "${data.name}" rendered successfully`, 'async-msg');
 
  } catch (err) {
    // Map internal errors to user-friendly messages
    let msg = 'Something went wrong. Please try again.';
    if (err.message.includes('Failed to fetch') || err.message.includes('NetworkError')) {
      msg = '⚠ Network error — check your connection.';
    } else if (err.message.includes('city not found') || err.message.includes('404')) {
      msg = `⚠ City "${city}" not found. Check the spelling.`;
    } else if (err.message.includes('API error')) {
      msg = `⚠ ${err.message}`;
    }
    showError(msg);
    addLog(`✗ Error handled: ${err.message}`, 'err-msg');
 
  } finally {
    // finally always runs — re-enable the button regardless of success/failure
    btn.disabled = false;
    addLog('finally block: UI unlocked (always runs)', 'sync-msg');
  }
}
 
// ─────────────────────────────────────────────
// KEYBOARD SUPPORT
// ─────────────────────────────────────────────
document.getElementById('cityInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') handleSearch();
});
 
// ─────────────────────────────────────────────
// INIT — synchronous startup
// ─────────────────────────────────────────────
addLog('renderHistory() called — loading from localStorage', 'sync-msg');
renderHistory();
addLog('▶ All synchronous init complete — awaiting user input', 'sync-msg');