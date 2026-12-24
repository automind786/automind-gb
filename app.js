/**
 * AutoMind Habit Demo - Application Logic
 * Pure vanilla JavaScript for daily habit tracking with streak calculations,
 * localStorage persistence, and dynamic progress metrics.
 */

document.addEventListener('DOMContentLoaded', () => {
  const STORAGE_KEY = 'automind_habit_demo_data';

  // DOM Elements
  const currentDateEl = document.getElementById('current-date');
  const progressTextEl = document.getElementById('progress-text');
  const progressBarEl = document.getElementById('progress-bar');
  const progressTrackEl = document.querySelector('.progress-track');
  const habitFormEl = document.getElementById('habit-form');
  const habitInputEl = document.getElementById('habit-input');
  const habitListEl = document.getElementById('habit-list');
  const emptyStateEl = document.getElementById('empty-state');

  // Application State
  let habits = loadHabits();

  /**
   * Return local date string formatted as YYYY-MM-DD
   */
  function getLocalDateString(d = new Date()) {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /**
   * Escape HTML to prevent XSS injection
   */
  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  /**
   * Initialize and display formatted today date
   */
  function renderDate() {
    const today = new Date();
    const options = { weekday: 'long', month: 'short', day: 'numeric' };
    currentDateEl.textContent = today.toLocaleDateString(undefined, options);
  }

  /**
   * Calculate consecutive daily streak count
   */
  function calculateStreak(completedDates) {
    if (!Array.isArray(completedDates) || completedDates.length === 0) {
      return 0;
    }

    const completedSet = new Set(completedDates);
    const cursor = new Date();
    const todayStr = getLocalDateString(cursor);

    let streak = 0;

    if (completedSet.has(todayStr)) {
      // Completed today: count backwards starting from today
      while (completedSet.has(getLocalDateString(cursor))) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      }
    } else {
      // Not completed today: check if active through yesterday
      cursor.setDate(cursor.getDate() - 1);
      while (completedSet.has(getLocalDateString(cursor))) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      }
    }

    return streak;
  }

  /**
   * Load habits array from localStorage
   */
  function loadHabits() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => ({
          id: item.id || String(Date.now() + Math.random()),
          title: item.title || 'Untitled Habit',
          completedDates: Array.isArray(item.completedDates) ? item.completedDates : []
        }));
      }
      return [];
    } catch (e) {
      console.error('Failed to parse habits from localStorage', e);
      return [];
    }
  }

  /**
   * Save habits array to localStorage
   */
  function saveHabits() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(habits));
    } catch (e) {
      console.error('Failed to save habits to localStorage', e);
    }
  }

  /**
   * Update progress bar and completion count
   */
  function updateProgress() {
    const todayStr = getLocalDateString();
    const totalCount = habits.length;
    const completedCount = habits.filter((h) => h.completedDates.includes(todayStr)).length;
    const percentage = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

    progressTextEl.textContent = `${completedCount} / ${totalCount} Done`;
    progressBarEl.style.width = `${percentage}%`;

    if (progressTrackEl) {
      progressTrackEl.setAttribute('aria-valuenow', percentage);
    }
  }

  /**
   * Render the complete habits list
   */
  function renderHabits() {
    const todayStr = getLocalDateString();

    if (habits.length === 0) {
      habitListEl.innerHTML = '';
      emptyStateEl.classList.remove('hidden');
    } else {
      emptyStateEl.classList.add('hidden');
      habitListEl.innerHTML = habits
        .map((habit) => {
          const isDone = habit.completedDates.includes(todayStr);
          const streak = calculateStreak(habit.completedDates);
          const streakLabel = streak === 1 ? '1 day' : `${streak} days`;
          const safeTitle = escapeHtml(habit.title);

          return `
            <li class="habit-item ${isDone ? 'done' : ''}" data-id="${habit.id}">
              <button 
                type="button" 
                class="habit-toggle" 
                aria-label="${isDone ? 'Mark habit as not done' : 'Mark habit as done'}"
                aria-pressed="${isDone}"
              >
                <div class="checkbox-icon">
                  <svg viewBox="0 0 24 24">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <div class="habit-info">
                  <span class="habit-title">${safeTitle}</span>
                  <div class="streak-badge" title="Consecutive streak">
                    <span class="streak-flame">🔥</span>
                    <span class="streak-count">${streakLabel}</span>
                  </div>
                </div>
              </button>
              <button 
                type="button" 
                class="btn-delete" 
                aria-label="Delete habit ${safeTitle}"
                title="Delete habit"
              >
                <svg viewBox="0 0 24 24">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                  <line x1="10" y1="11" x2="10" y2="17"></line>
                  <line x1="14" y1="11" x2="14" y2="17"></line>
                </svg>
              </button>
            </li>
          `;
        })
        .join('');
    }

    updateProgress();
  }

  /**
   * Add a new habit
   */
  function addHabit(title) {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;

    const newHabit = {
      id: 'habit_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
      title: trimmedTitle,
      completedDates: []
    };

    habits.unshift(newHabit);
    saveHabits();
    renderHabits();
  }

  /**
   * Toggle habit completion state for today
   */
  function toggleHabit(habitId) {
    const habit = habits.find((h) => h.id === habitId);
    if (!habit) return;

    const todayStr = getLocalDateString();
    const dateIndex = habit.completedDates.indexOf(todayStr);

    if (dateIndex > -1) {
      habit.completedDates.splice(dateIndex, 1);
    } else {
      habit.completedDates.push(todayStr);
    }

    saveHabits();
    renderHabits();
  }

  /**
   * Delete a habit by ID
   */
  function deleteHabit(habitId) {
    habits = habits.filter((h) => h.id !== habitId);
    saveHabits();
    renderHabits();
  }

  // Handle Form Submission
  habitFormEl.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = habitInputEl.value;
    if (title.trim()) {
      addHabit(title);
      habitInputEl.value = '';
      habitInputEl.blur();
    }
  });

  // Handle Habit List Actions (Delegation)
  habitListEl.addEventListener('click', (e) => {
    const deleteBtn = e.target.closest('.btn-delete');
    const toggleBtn = e.target.closest('.habit-toggle');
    const habitItem = e.target.closest('.habit-item');

    if (!habitItem) return;
    const habitId = habitItem.dataset.id;

    if (deleteBtn) {
      e.stopPropagation();
      deleteHabit(habitId);
      return;
    }

    if (toggleBtn) {
      e.stopPropagation();
      toggleHabit(habitId);
    }
  });

  // Initial render
  renderDate();
  renderHabits();
});
