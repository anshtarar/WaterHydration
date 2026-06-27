(function () {
  const STORAGE_KEY = "summer-water-tracker";
  const todayKey = () => {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${now.getFullYear()}-${month}-${day}`;
  };
  const defaultState = {
    date: todayKey(),
    goalMl: 2500,
    intakeMl: 0,
    logs: [],
    reminderOn: false,
    intervalMins: 60,
    lastReminderAt: null,
    heat: "normal"
  };

  let state = loadState();
  let toastTimer = null;

  const elements = {
    dailyMessage: document.getElementById("dailyMessage"),
    progressRing: document.getElementById("progressRing"),
    progressPercent: document.getElementById("progressPercent"),
    intakeText: document.getElementById("intakeText"),
    goalText: document.getElementById("goalText"),
    remainingText: document.getElementById("remainingText"),
    goalInput: document.getElementById("goalInput"),
    intervalInput: document.getElementById("intervalInput"),
    reminderToggle: document.getElementById("reminderToggle"),
    reminderStatus: document.getElementById("reminderStatus"),
    nextReminder: document.getElementById("nextReminder"),
    drinkLog: document.getElementById("drinkLog"),
    customAddForm: document.getElementById("customAddForm"),
    customAmount: document.getElementById("customAmount"),
    toast: document.getElementById("toast"),
    resetDayButton: document.getElementById("resetDayButton"),
    undoButton: document.getElementById("undoButton"),
    testReminderButton: document.getElementById("testReminderButton"),
    summerTip: document.getElementById("summerTip")
  };

  function loadState() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
      const merged = { ...defaultState, ...parsed };
      if (merged.date !== todayKey()) {
        return { ...merged, date: todayKey(), intakeMl: 0, logs: [], lastReminderAt: null };
      }
      return merged;
    } catch (error) {
      return { ...defaultState };
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function formatMl(value) {
    if (value >= 1000) {
      return `${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)} L`;
    }
    return `${value} ml`;
  }

  function formatTime(timestamp) {
    return new Intl.DateTimeFormat([], { hour: "numeric", minute: "2-digit" }).format(new Date(timestamp));
  }

  function addWater(amount) {
    const safeAmount = Math.max(0, Number(amount) || 0);
    if (!safeAmount) return;

    state.intakeMl += safeAmount;
    state.logs.unshift({
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      amount: safeAmount,
      time: Date.now()
    });
    state.lastReminderAt = Date.now();
    saveState();
    render();
    showToast(`Added ${formatMl(safeAmount)}. ${remainingCopy()}`);
  }

  function remainingCopy() {
    const remaining = Math.max(state.goalMl - state.intakeMl, 0);
    return remaining === 0 ? "Goal reached for today." : `${formatMl(remaining)} left today.`;
  }

  function render() {
    const percent = Math.min(Math.round((state.intakeMl / state.goalMl) * 100), 100);
    const degrees = Math.round((percent / 100) * 360);
    const remaining = Math.max(state.goalMl - state.intakeMl, 0);

    elements.progressRing.style.background = `conic-gradient(var(--water) ${degrees}deg, rgba(31, 159, 194, 0.16) ${degrees}deg)`;
    elements.progressPercent.textContent = `${percent}%`;
    elements.intakeText.textContent = formatMl(state.intakeMl);
    elements.goalText.textContent = formatMl(state.goalMl);
    elements.remainingText.textContent = remaining === 0 ? "Daily goal complete" : `${formatMl(remaining)} left`;
    elements.goalInput.value = state.goalMl;
    elements.intervalInput.value = state.intervalMins;
    elements.reminderToggle.checked = state.reminderOn;

    elements.dailyMessage.textContent = getDailyMessage(percent, remaining);
    elements.summerTip.textContent = getSummerTip();
    renderReminder();
    renderHeatButtons();
    renderLog();
  }

  function getDailyMessage(percent, remaining) {
    if (percent >= 100) return "You hit your water goal. Keep sipping lightly through the heat.";
    if (percent >= 70) return `${formatMl(remaining)} to go. Your summer goal is close.`;
    if (percent >= 35) return "Nice rhythm. A few steady refills will carry the day.";
    return "Start with one glass now and let the tracker keep pace with the sun.";
  }

  function getSummerTip() {
    const tips = {
      normal: "Normal summer day: steady sips beat one big catch-up drink.",
      hot: "Hot day: the target adds a small heat buffer for sweat and outdoor time.",
      extreme: "Extreme heat: aim higher and pair water with shade, rest, and electrolytes when needed."
    };
    return tips[state.heat] || tips.normal;
  }

  function renderReminder() {
    if (!state.reminderOn) {
      elements.reminderStatus.textContent = "Reminders are off";
      elements.nextReminder.textContent = "Turn on the timer for summer sips.";
      return;
    }

    const last = state.lastReminderAt || Date.now();
    const next = last + state.intervalMins * 60 * 1000;
    elements.reminderStatus.textContent = `Every ${state.intervalMins} minutes`;
    elements.nextReminder.textContent = `Next reminder around ${formatTime(next)}.`;
  }

  function renderHeatButtons() {
    document.querySelectorAll("[data-heat]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.heat === state.heat);
    });
  }

  function renderLog() {
    elements.drinkLog.innerHTML = "";

    if (!state.logs.length) {
      const empty = document.createElement("li");
      empty.innerHTML = "<strong>No drinks logged yet</strong><span>Today</span>";
      elements.drinkLog.appendChild(empty);
      return;
    }

    state.logs.slice(0, 12).forEach((entry) => {
      const item = document.createElement("li");
      const amount = document.createElement("strong");
      const time = document.createElement("span");
      amount.textContent = formatMl(entry.amount);
      time.textContent = formatTime(entry.time);
      item.append(amount, time);
      elements.drinkLog.appendChild(item);
    });
  }

  function setGoal(goal) {
    state.goalMl = Math.min(Math.max(Number(goal) || defaultState.goalMl, 1000), 6000);
    saveState();
    render();
  }

  function setHeat(heat) {
    const previous = state.heat;
    state.heat = heat;

    if (previous !== heat) {
      const recommendations = { normal: 2500, hot: 3000, extreme: 3500 };
      state.goalMl = Math.max(state.goalMl, recommendations[heat] || 2500);
      showToast(`${heatLabel(heat)} summer goal set to ${formatMl(state.goalMl)}.`);
    }

    saveState();
    render();
  }

  function heatLabel(heat) {
    return heat.charAt(0).toUpperCase() + heat.slice(1);
  }

  async function setReminder(enabled) {
    state.reminderOn = enabled;
    state.lastReminderAt = enabled ? Date.now() : null;

    if (enabled && "Notification" in window && Notification.permission === "default") {
      try {
        await Notification.requestPermission();
      } catch (error) {
        showToast("Browser notifications are not available here.");
      }
    }

    saveState();
    render();
    showToast(enabled ? "Water reminders are on." : "Water reminders are off.");
  }

  function remindNow(manual) {
    const message = state.intakeMl >= state.goalMl
      ? "Goal complete. A small sip is enough now."
      : `Hydration check: ${remainingCopy()}`;

    showToast(message);

    if ("Notification" in window && Notification.permission === "granted") {
      new Notification("Summer water reminder", { body: message });
    }

    if (!manual) {
      state.lastReminderAt = Date.now();
      saveState();
      render();
    }
  }

  function showToast(message) {
    clearTimeout(toastTimer);
    elements.toast.textContent = message;
    elements.toast.classList.add("is-visible");
    toastTimer = setTimeout(() => {
      elements.toast.classList.remove("is-visible");
    }, 3200);
  }

  function tickReminder() {
    if (!state.reminderOn) return;
    if (state.date !== todayKey()) {
      state = { ...state, date: todayKey(), intakeMl: 0, logs: [], lastReminderAt: Date.now() };
      saveState();
      render();
      return;
    }

    const last = state.lastReminderAt || Date.now();
    const due = Date.now() - last >= state.intervalMins * 60 * 1000;
    if (due) remindNow(false);
  }

  document.querySelectorAll("[data-add]").forEach((button) => {
    button.addEventListener("click", () => addWater(button.dataset.add));
  });

  document.querySelectorAll("[data-heat]").forEach((button) => {
    button.addEventListener("click", () => setHeat(button.dataset.heat));
  });

  elements.customAddForm.addEventListener("submit", (event) => {
    event.preventDefault();
    addWater(elements.customAmount.value);
  });

  elements.goalInput.addEventListener("change", () => setGoal(elements.goalInput.value));

  elements.intervalInput.addEventListener("change", () => {
    state.intervalMins = Math.min(Math.max(Number(elements.intervalInput.value) || 60, 15), 180);
    state.lastReminderAt = Date.now();
    saveState();
    render();
  });

  elements.reminderToggle.addEventListener("change", () => setReminder(elements.reminderToggle.checked));

  elements.testReminderButton.addEventListener("click", () => remindNow(true));

  elements.undoButton.addEventListener("click", () => {
    const [last] = state.logs;
    if (!last) return;
    state.intakeMl = Math.max(state.intakeMl - last.amount, 0);
    state.logs.shift();
    saveState();
    render();
    showToast(`Removed ${formatMl(last.amount)}.`);
  });

  elements.resetDayButton.addEventListener("click", () => {
    state.intakeMl = 0;
    state.logs = [];
    state.lastReminderAt = state.reminderOn ? Date.now() : null;
    saveState();
    render();
    showToast("Today has been reset.");
  });

  render();
  setInterval(tickReminder, 30000);
})();
