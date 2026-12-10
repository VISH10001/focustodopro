import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { homeSwipeAction } from './homeSwipe.js';
import { FocusTimer, makeFocusNotification, validFocusAction, notificationSessionKey } from './focusNotification.js';
import { shareAppLink } from './shareApp.js';
import { normalizeProfileSettings } from './profileSettings.js';
import { useSafeCloudSync } from './useSafeCloudSync.js';
import { updateUserPassword, updateUserEmail } from './auth.js';
import { validateSnapshot, parseBackup, backupEnvelope, saveRecovery } from './syncSafety.js';
import {
  checkForAppUpdate,
  downloadAndInstallUpdate,
  addUpdateDownloadListener
} from './appUpdater.js';
import {
  syncNativeReminders,
  requestNotificationPermission,
  checkNotificationPermission,
  testNativeNotification,
  usesNativeReminders
} from './nativeNotifications.js';
import { collectReminders, dueReminders, readReminderLedger, claimReminder } from './reminderSchedule.js';
import {
  Search, Sun, Calendar, CalendarDays, CheckCircle2, Inbox, Plus, Play, Pause,
  Volume2, VolumeX, Maximize2, Minimize2, BarChart3,
  Settings, Trophy, Bell, Crown, ChevronDown, ChevronRight, ChevronLeft,
  Trash2, Check, X, Clock, Sliders, User, Palette,
  FolderKanban, Info, Download, RefreshCw, Tag, Folder, MoreHorizontal,
  Sunrise, AlertCircle, Flag, LayoutGrid, CalendarCheck, CalendarClock, Music, Timer,
  Archive, RotateCcw, House
} from 'lucide-react';
import { WeekdaySelector } from './components/WeekdaySelector';
import InterstellarFocus from './components/InterstellarFocus';
import ReminderClock from './components/ReminderClock';
import AppearanceSettings from './components/AppearanceSettings';
import { useInterfaceAppearance } from './components/useInterfaceAppearance.js';
import { weekdayOptions, reminderValidation, nextReminderLabel, projectScheduleError } from './reminderValidation.js';
import { futureStartDefault, validFutureStart, projectStartFields } from './projectStart.js';
import { taskProgress, pendingFocusMinutes, recordedTaskMinutes, normalizeTaskEstimate, isFocusTaskAvailable, remainingTimeLabel, taskCountdownSeconds } from './taskProgress.js';
import { takeElapsedSeconds, resumeStatus, nextCountdownCycle } from './focusClock.js';
import { reportableSessions, mondayOf, captureSessionTask, sessionTiming } from './sessionIntegrity.js';
import ProjectHistory from './components/ProjectHistory';

// ============================================================================
// 1. WEB AUDIO API SOUND & WHITE NOISE ENGINE (Zero External Audio Dependencies)
// ============================================================================
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.noiseNode = null;
    this.gainNode = null;
    this.tickInterval = null;
    this.activeNoise = 'none';
    this.noiseVolume = 0.7;
    this.alarmVolume = 0.8;
    this.clickVolume = 0.65;
    this.clickEnabled = true;
    this.clickStyle = 'Alien Tech Click';
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setAlarmVolume(vol) {
    this.alarmVolume = Math.min(1, Math.max(0, vol));
  }

  setNoiseVolume(vol) {
    this.noiseVolume = Math.min(1, Math.max(0, vol));
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(this.noiseVolume * 0.25, this.ctx.currentTime, 0.05);
    }
  }

  setClickSettings(enabled, vol, style = 'Alien Tech Click') {
    this.clickEnabled = Boolean(enabled);
    this.clickVolume = Math.min(1, Math.max(0, vol));
    if (style) this.clickStyle = style;
  }

  playTechClick(overrideStyle = null) {
    if (!this.clickEnabled || this.clickVolume <= 0) return;
    try {
      this.init();
      const now = this.ctx.currentTime;
      const peak = Math.max(0.008, 0.2 * this.clickVolume);
      const style = overrideStyle || this.clickStyle || 'Alien Tech Click';

      if (style === 'Cyber Blip') {
        // Sound 2: Descending/ascending alien liquid synth blip
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(920, now);
        osc.frequency.exponentialRampToValueAtTime(1680, now + 0.025);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.075);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(peak, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.08);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.085);
        return;
      }

      if (style === 'Telemetry Pulse') {
        // Sound 4: Rapid dual alien computer telemetry chirp
        [1560, 2080].forEach((freq, idx) => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + idx * 0.032);
          gain.gain.setValueAtTime(0.001, now + idx * 0.032);
          gain.gain.exponentialRampToValueAtTime(peak * 0.85, now + idx * 0.032 + 0.005);
          gain.gain.exponentialRampToValueAtTime(0.0005, now + idx * 0.032 + 0.028);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now + idx * 0.032);
          osc.stop(now + idx * 0.032 + 0.03);
        });
        return;
      }

      if (style === 'Quantum Sonar') {
        // Sound 6: Deep alien sonar synth pulse
        const osc = this.ctx.createOscillator();
        const sub = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        sub.type = 'triangle';
        osc.frequency.setValueAtTime(540, now);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.09);
        sub.frequency.setValueAtTime(270, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(peak, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.095);
        osc.connect(gain);
        sub.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        sub.start(now);
        osc.stop(now + 0.1);
        sub.stop(now + 0.1);
        return;
      }

      // Default — Sound 3: Crisp Alien-Tech Mechanical & Crystalline Digital Click
      const carrier = this.ctx.createOscillator();
      const mod = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();
      const masterGain = this.ctx.createGain();

      carrier.type = 'sine';
      carrier.frequency.setValueAtTime(1650, now);
      carrier.frequency.exponentialRampToValueAtTime(3100, now + 0.012);
      carrier.frequency.exponentialRampToValueAtTime(890, now + 0.042);

      mod.type = 'triangle';
      mod.frequency.setValueAtTime(3800, now);
      mod.frequency.exponentialRampToValueAtTime(1750, now + 0.04);
      modGain.gain.setValueAtTime(480, now);
      modGain.gain.exponentialRampToValueAtTime(12, now + 0.04);

      masterGain.gain.setValueAtTime(0.0008, now);
      masterGain.gain.exponentialRampToValueAtTime(peak, now + 0.003);
      masterGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.046);

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(masterGain);
      masterGain.connect(this.ctx.destination);

      carrier.start(now);
      mod.start(now);
      carrier.stop(now + 0.05);
      mod.stop(now + 0.05);
    } catch (e) {}
  }

  playTaskComplete() {
    try {
      this.init();
      const now = this.ctx.currentTime;
      const peak = Math.max(0.02, 0.24 * this.alarmVolume);
      // Sound 1: Warm wooden marimba / resonant dual-tone completion chime
      const notes = [523.25, 783.99];
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const overtone = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const start = now + idx * 0.11;

        osc.type = 'sine';
        overtone.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        overtone.frequency.setValueAtTime(freq * 2, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(peak, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.34);

        osc.connect(gain);
        overtone.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(start);
        overtone.start(start);
        osc.stop(start + 0.36);
        overtone.stop(start + 0.36);
      });
    } catch (e) {}
  }

  playAlarm(type = 'Alien Fanfare') {
    if (!type || type === 'None' || type === 'none') return;
    try {
      this.init();
      const now = this.ctx.currentTime;
      if (this.alarmVolume <= 0) return;
      const peak = Math.max(0.001, 0.28 * this.alarmVolume);

      const patterns = {
        'Alien Fanfare': { freqs: [587.33, 880, 1174.66, 1567.98], wave: 'sine', step: 0.12 },
        'Marimba Chime': { freqs: [523.25, 659.25, 783.99, 1046.5], wave: 'triangle', step: 0.13 },
        'Telemetry Alert': { freqs: [1320, 1760, 1320, 1980, 1560], wave: 'sine', step: 0.085 },
        'Quantum Sonar': { freqs: [440, 554.37, 440, 659.25], wave: 'sine', step: 0.19 },
        'Cyber Blip': { freqs: [880, 1320, 990, 1480], wave: 'triangle', step: 0.11 },
        Timer: { freqs: [523.25, 659.25, 783.99, 1046.5], wave: 'sine', step: 0.16 },
        Bell1: { freqs: [880, 1318.5, 1760], wave: 'sine', step: 0.22 },
        Bell2: { freqs: [659.25, 987.77, 1318.5], wave: 'triangle', step: 0.24 },
        Beeps: { freqs: [920, 920, 920, 920], wave: 'square', step: 0.14 },
        'Bicycle Bell': { freqs: [1480, 1567.98, 1480, 1567.98], wave: 'sine', step: 0.09 },
        'Toy Noisemaker Honk': { freqs: [340, 290, 360], wave: 'sawtooth', step: 0.18 },
        'Clown Horn': { freqs: [420, 310, 440], wave: 'sawtooth', step: 0.16 },
      };

      const cfg = patterns[type] || patterns['Alien Fanfare'];
      cfg.freqs.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = cfg.wave;
        osc.frequency.setValueAtTime(freq, now + idx * cfg.step);
        gain.gain.setValueAtTime(0.001, now + idx * cfg.step);
        gain.gain.exponentialRampToValueAtTime(peak, now + idx * cfg.step + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * cfg.step + 0.44);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + idx * cfg.step);
        osc.stop(now + idx * cfg.step + 0.48);
      });
    } catch (e) {}
  }

  setWhiteNoise(mode) {
    this.stopWhiteNoise();
    this.activeNoise = mode;
    if (!mode || mode === 'off' || mode === 'None') return;

    try {
      this.init();
      if (mode === 'Tic-tac' || mode === 'Countdown') {
        let high = true;
        const triggerTick = () => {
          if (!this.ctx) return;
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(high ? 980 : 740, now);
          high = !high;
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.exponentialRampToValueAtTime(
            Math.max(0.01, this.noiseVolume * 0.16),
            now + 0.005
          );
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.05);
        };
        triggerTick();
        this.tickInterval = setInterval(triggerTick, mode === 'Countdown' ? 500 : 1000);
        return;
      }

      const bufferSize = 2 * this.ctx.sampleRate;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);

      let lastOut = 0.0;
      const roughnessMap = {
        Rain: 0.08,
        rain: 0.08,
        Stream: 0.06,
        'Ocean Shore': 0.03,
        Wind: 0.045,
        forest: 0.045,
        'Wind With Crickets': 0.05,
        Wilderness: 0.04,
        Bonfire: 0.07,
        Cafe: 0.025,
        brown: 0.025,
        Library: 0.018,
        'Class Room': 0.03,
        'Frogs At Night': 0.035,
      };
      const alpha = roughnessMap[mode] || 0.04;

      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + alpha * white) / (1 + alpha);
        lastOut = output[i];
        output[i] *= 2.4;
      }

      this.noiseNode = this.ctx.createBufferSource();
      this.noiseNode.buffer = noiseBuffer;
      this.noiseNode.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      const freqMap = {
        Rain: 1150,
        rain: 1150,
        Stream: 950,
        'Ocean Shore': 520,
        Wind: 680,
        forest: 680,
        'Wind With Crickets': 1400,
        Wilderness: 750,
        Bonfire: 880,
        Cafe: 420,
        brown: 420,
        Library: 320,
        'Class Room': 500,
        'Frogs At Night': 820,
      };
      filter.frequency.value = freqMap[mode] || 700;

      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.value = this.noiseVolume * 0.25;

      this.noiseNode.connect(filter);
      filter.connect(this.gainNode);
      this.gainNode.connect(this.ctx.destination);
      this.noiseNode.start(0);
    } catch (e) {}
  }

  stopWhiteNoise() {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
    if (this.noiseNode) {
      try {
        this.noiseNode.stop();
        this.noiseNode.disconnect();
      } catch (e) {}
      this.noiseNode = null;
    }
  }
}

const soundEngine = new SoundEngine();

const PROJECT_PALETTE = [
  '#b4b8bf', '#7ba4f7', '#5ec2eb', '#f5a742', '#d953b8',
  '#f0567a', '#f7d547', '#f07848', '#52b77a', '#9c7df2',
  '#2bb5db', '#9be396', '#5c7cfa', '#4c6ef5', '#da63d1',
  '#f06565', '#adb5bd', '#96d9c6', '#c29970', '#5c5f66',
];

const INITIAL_PROJECTS = [];

// Productive is the built-in category, represented by the existing unassigned task ID.
const isProductiveTask = (task) => !task.projectId || task.projectId === 'none' || task.projectId === 'proj-na';
const isProductiveSession = (session) => Boolean(session.taskId) && isProductiveTask(session);
const sessionCategory = (session) => !session.taskId ? 'free-focus' : isProductiveSession(session) ? 'proj-na' : session.projectId;
const categoryName = (id) => id === 'free-focus' ? 'Free Focus' : id === 'proj-na' || !id || id === 'none' ? 'Productive' : null;


const getDateStr = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const format12Hour = (time) => {
  if (typeof time !== 'string' || !time) return '';
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(time);
  if (!match) return time;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return time;
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
};

const formatFullDate = (dateStr) => {
  if (typeof dateStr !== 'string' || !dateStr) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  const [, year, month, day] = match.map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return dateStr;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
};

const formatHoursMins = (totalMins) => {
  const safe = Math.max(0, Math.round(totalMins));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return {
    h,
    m,
    text: h > 0 ? `${h}h ${m}m` : `${m}m`,
  };
};

const formatTimerDisplay = (totalSeconds) => {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const TomatoIcon = ({ filled = true, size = 12 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0">
    <circle
      cx="12"
      cy="13"
      r="8.5"
      fill={filled ? '#ef5350' : 'rgba(239, 83, 80, 0.28)'}
    />
    <path
      d="M12 4.5 C10 2.5, 8 4, 9 5.5 C10.5 4.5, 13.5 4.5, 15 5.5 C16 4, 14 2.5, 12 4.5 Z"
      fill={filled ? '#4ade80' : 'rgba(74, 222, 128, 0.45)'}
    />
  </svg>
);

const FocusLogoSVG = ({ size = 24 }) => (
  <img src="/archer-logo.png" alt="Focus Pro Personal Edition Logo" width={size} height={size} className="shrink-0 rounded-xl" />
);

const TargetIconSVG = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" className="shrink-0">
    <path d="M13 38 L9 44" stroke="#475569" strokeWidth="3.5" strokeLinecap="round" />
    <path d="M35 38 L39 44" stroke="#475569" strokeWidth="3.5" strokeLinecap="round" />
    <circle cx="24" cy="24" r="18" fill="#2563eb" />
    <circle cx="24" cy="24" r="13.5" fill="#f59e0b" />
    <circle cx="24" cy="24" r="9.2" fill="#ef4444" />
    <circle cx="24" cy="24" r="5" fill="#f59e0b" />
    <circle cx="24" cy="24" r="2.2" fill="#ef4444" />
    <line x1="24" y1="24" x2="39" y2="9" stroke="#334155" strokeWidth="2.6" strokeLinecap="round" />
    <polygon points="37,6 43,5 40,10" fill="#ef4444" />
    <polygon points="42,11 43,5 38,8" fill="#dc2626" />
  </svg>
);

const SidebarToggleSVG = ({ isOpen }) => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="3" y="3" width="18" height="18" rx="4" />
    <line x1="9" y1="3" x2="9" y2="21" />
    {isOpen ? <polyline points="15 9 12 12 15 15" /> : <polyline points="13 9 16 12 13 15" />}
  </svg>
);

const RightPanelToggleSVG = ({ isOpen }) => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="3" y="3" width="18" height="18" rx="4" />
    <line x1="15" y1="3" x2="15" y2="21" />
    {isOpen ? <polyline points="9 9 12 12 9 15" /> : <polyline points="11 9 8 12 11 15" />}
  </svg>
);

const ToggleRow = ({ label, checked, onChange }) => (
  <div className="flex items-center justify-between">
    <span className="text-gray-200 text-xs sm:text-sm">{label}</span>
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`w-10 h-5 rounded-full transition p-0.5 shrink-0 ${
        checked ? 'bg-[#f25551]' : 'bg-[#36363d]'
      }`}
    >
      <div
        className={`w-4 h-4 rounded-full bg-white transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);

const createInitialTasks = () => [];

const createInitialSessions = () => [];

const DEFAULT_SETTINGS = {
  username: '',
  email: '',
  avatarUrl: '',
  pomodoroLength: 100,
  shortBreakLength: 5,
  longBreakLength: 15,
  longBreakAfter: 4,
  autoStartNext: false,
  autoStartBreak: false,
  disableBreak: true,
  playCompletionSound: true,
  clickSoundEnabled: true,
  clickSoundVolume: 75,
  clickSoundStyle: 'Alien Tech Click',
  addTasksOnTop: true,
  focusTimeRanking: true,
  forestFeature: true,
  groupFeature: true,
  showProjectsSection: true,
  smartListVisibility: {
    today: true,
    overdue: false,
    tomorrow: true,
    week: true,
    next7: false,
    highPriority: false,
    mediumPriority: false,
    lowPriority: false,
    planned: true,
    all: false,
    someday: false,
    completed: true,
    tasks: true,
  },
  dailyGoalHours: 8,
  alarmVolume: 90,
  focusAlarm: 'Alien Fanfare',
  breakAlarm: 'Marimba Chime',
  alarmSound: 'Alien Fanfare',
  whiteNoiseVolume: 85,
  defaultWhiteNoise: 'None',
  darkMode: 'Automatic',
  focusWallpaper: 'forest',
};

export default function App({ user, onLogout }) {
  const [accountSigningOut,setAccountSigningOut]=useState(false);
  const accountSignOutLock=useRef(false);
  const userStorageKey = (key) => `${key}_${user?.id ?? 'guest'}`;
  const todayStr = getDateStr(0);
  const weekEndStr = getDateStr(7);
  const [hadLocalData] = useState(() => {
    try { return ['projects','tasks','sessions','settings'].some(k => localStorage.getItem(userStorageKey('ftd_'+k+'_v2')) !== null); }
    catch { return true; }
  });
  // Online application update state
  const [availableUpdate, setAvailableUpdate] = useState(null);
  const [updateProgress, setUpdateProgress] = useState(0);
  const [updateDownloadedBytes, setUpdateDownloadedBytes] = useState(0);
  const [updateTotalBytes, setUpdateTotalBytes] = useState(0);
  const [updateBusy, setUpdateBusy] = useState(false);
  const [updateMessage, setUpdateMessage] = useState('');
  const [updateStatus, setUpdateStatus] = useState('idle');
  const [updateError, setUpdateError] = useState('');

  // Persistent State in localStorage
  const [projects, setProjects] = useState(() => {
    try {
      const saved = localStorage.getItem(userStorageKey('ftd_projects_v2'));
      return saved ? JSON.parse(saved) : INITIAL_PROJECTS;
    } catch (e) {
      return INITIAL_PROJECTS;
    }
  });

  const [tasks, setTasks] = useState(() => {
    try {
      const saved = localStorage.getItem(userStorageKey('ftd_tasks_v2'));
      return saved ? JSON.parse(saved) : createInitialTasks();
    } catch (e) {
      return createInitialTasks();
    }
  });

  const [isNotificationCenterOpen, setIsNotificationCenterOpen] =
    useState(false);


  const [isNotificationHistoryOpen, setIsNotificationHistoryOpen] =
    useState(false);

  const [notifications, setNotifications] = useState(() => {
    try {
      const saved = localStorage.getItem(
        userStorageKey('ftd_notifications_v1')
      );
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed)
        ? parsed.filter((notification) => notification && !notification.read)
        : [];
    } catch (e) {
      return [];
    }
  });

  const [notificationHistory, setNotificationHistory] = useState(() => {
    try {
      const savedHistory = localStorage.getItem(
        userStorageKey('ftd_notification_history_v1')
      );
      const savedNotifications = localStorage.getItem(
        userStorageKey('ftd_notifications_v1')
      );

      const history = savedHistory ? JSON.parse(savedHistory) : [];
      const legacy = savedNotifications ? JSON.parse(savedNotifications) : [];
      const archivedLegacy = Array.isArray(legacy)
        ? legacy.filter((notification) => notification && notification.read)
        : [];

      const combined = [
        ...(Array.isArray(history) ? history : []),
        ...archivedLegacy,
      ];

      return combined
        .filter((notification, index, all) =>
          notification &&
          all.findIndex((item) => item && item.id === notification.id) === index
        )
        .sort(
          (a, b) =>
            new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
        );
    } catch (e) {
      return [];
    }
  });

  // Notification Center: Common notification creation engine
  const addNotification = useCallback((title, message, type = 'info') => {
    setNotifications((prev) => [
      {
        id: 'notification-' + (globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2)),
        title,
        message,
        type,
        createdAt: new Date().toISOString(),
        read: false,
      },
      ...prev,
    ]);
  }, []);

  const unreadNotificationCount = notifications.filter(
    (notification) => !notification.read
  ).length;

  const [sessions, setSessions] = useState(() => {
    try {
      const saved = localStorage.getItem(userStorageKey('ftd_sessions_v2'));
      return saved ? JSON.parse(saved) : createInitialSessions();
    } catch (e) {
      return createInitialSessions();
    }
  });

  const [deletedHistory, setDeletedHistory] = useState(() => {
    try {
      const saved = localStorage.getItem(userStorageKey('ftd_deleted_history_v2'));
      return saved ? JSON.parse(saved) : { projects: [], tasks: [] };
    } catch (e) {
      return { projects: [], tasks: [] };
    }
  });

  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem(userStorageKey('ftd_settings_v2'));
      return normalizeProfileSettings(saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS, user);
    } catch (e) {
      return normalizeProfileSettings(DEFAULT_SETTINGS, user);
    }
  });

  useEffect(() => {
    try {
    localStorage.setItem(userStorageKey('ftd_projects_v2'), JSON.stringify(projects));
    } catch (e) {}
  }, [projects]);

  useEffect(() => {
    try {
      localStorage.setItem(userStorageKey('ftd_tasks_v2'), JSON.stringify(tasks));
    } catch (e) {}
  }, [tasks]);
  useEffect(() => {
    try {
      localStorage.setItem(
        userStorageKey('ftd_notifications_v1'),
        JSON.stringify(notifications)
      );
    } catch (e) {
      console.error('Notification storage failed:', e);
    }
  }, [notifications]);
  // Notification Center: Save archived notification history
  useEffect(() => {
    try {
      localStorage.setItem(
        userStorageKey('ftd_notification_history_v1'),
        JSON.stringify(notificationHistory)
      );
    } catch (e) {
      console.error('Notification history storage failed:', e);
    }
  }, [notificationHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(userStorageKey('ftd_sessions_v2'), JSON.stringify(sessions));
    } catch (e) {}
  }, [sessions]);

  useEffect(() => {
    try {
      localStorage.setItem(userStorageKey('ftd_deleted_history_v2'), JSON.stringify(deletedHistory));
    } catch (e) {}
  }, [deletedHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(userStorageKey('ftd_settings_v2'), JSON.stringify(settings));
    } catch (e) {}
  }, [settings]);

  useEffect(() => {
    soundEngine.setAlarmVolume((settings.alarmVolume ?? 90) / 100);
  }, [settings.alarmVolume]);

  useEffect(() => {
    soundEngine.setNoiseVolume((settings.whiteNoiseVolume ?? 85) / 100);
  }, [settings.whiteNoiseVolume]);

  useEffect(() => {
    soundEngine.setClickSettings(
      settings.clickSoundEnabled ?? true,
      (settings.clickSoundVolume ?? 75) / 100,
      settings.clickSoundStyle || 'Alien Tech Click'
    );
  }, [settings.clickSoundEnabled, settings.clickSoundVolume, settings.clickSoundStyle]);

  // Navigation & UI Modals
  const [activeView, setActiveView] = useState('workspace'); // 'workspace' | 'focus' | 'reports' | 'settings'
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => !window.matchMedia('(max-width: 899px)').matches);
  const [homeRightPanelOpen,setHomeRightPanelOpen]=useState(false);
  useEffect(()=>{if(activeView!=='workspace'||isSidebarOpen)setHomeRightPanelOpen(false)},[activeView,isSidebarOpen]);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(() => !window.matchMedia('(max-width: 899px)').matches);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 899px)');
    const onChange = e => { setIsSidebarOpen(!e.matches); setIsRightPanelOpen(!e.matches); };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  const closeMobileSidebar = () => {
    if (window.matchMedia('(max-width: 899px)').matches) setIsSidebarOpen(false);
  };
  const [isTabViewExpanded, setIsTabViewExpanded] = useState(true);
  const [isProjectViewExpanded, setIsProjectViewExpanded] = useState(true);
  const [isEditingProjectSectionTitle, setIsEditingProjectSectionTitle] = useState(false);
  const [projectSectionTitleDraft, setProjectSectionTitleDraft] = useState('');
  const [activeFilter, setActiveFilter] = useState('today');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCompleted, setShowCompleted] = useState(false);
  const [openedTaskDetailId, setOpenedTaskDetailId] = useState(null);
  const [activeNoteEditor, setActiveNoteEditor] = useState(null);
  const [noteMenuOpen, setNoteMenuOpen] = useState(false);
  const [noteFormatOpen, setNoteFormatOpen] = useState(false);
  const [noteLabelInputOpen, setNoteLabelInputOpen] = useState(false);
  const [newNoteLabelText, setNewNoteLabelText] = useState('');
  const [noteVersionModalOpen, setNoteVersionModalOpen] = useState(false);
  const [noteDrawingModalOpen, setNoteDrawingModalOpen] = useState(false);
  const [editingSessionCommentId, setEditingSessionCommentId] = useState(null);
  const [sessionCommentDraft, setSessionCommentDraft] = useState('');
  const drawingCanvasRef = useRef(null);
  const isDrawingRef = useRef(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isUserHistoryOpen, setIsUserHistoryOpen] = useState(false);
  const [isAchievementsModalOpen, setIsAchievementsModalOpen] = useState(false);
  const [achievementCalView, setAchievementCalView] = useState('weekly'); // 'weekly' | 'monthly'
  const [achCalYear, setAchCalYear] = useState(() => new Date().getFullYear());
  const [achCalMonth, setAchCalMonth] = useState(() => new Date().getMonth());
  const [timesCompletedOffset, setTimesCompletedOffset] = useState(0);
  const [streakCelebrationData, setStreakCelebrationData] = useState(null);
  const lastCelebratedStreakRef = useRef(0);
  const [historyFilterTab, setHistoryFilterTab] = useState('all'); // 'all' | 'projects' | 'tasks' | 'deleted' | 'sessions'
  const [historySearchQuery, setHistorySearchQuery] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState('Just now');

  // Per-Tab Date / Week Offsets & Per-Date / Per-Tab Goals
  const [tabOffsets, setTabOffsets] = useState({});
  const [futureTabOffsets, setFutureTabOffsets] = useState({ tomorrow: 0, planned: 0 });
  const [dateGoals, setDateGoals] = useState(() => {
    try {
      const saved = localStorage.getItem(userStorageKey('ftd_date_goals_v2'));
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });
  const [tabGoals, setTabGoals] = useState(() => {
    try {
      const saved = localStorage.getItem(userStorageKey('ftd_tab_goals_v2'));
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  // Independent Per-Project / Per-Tab Taskbar Drafts & Popover State
  const [taskbarDrafts, setTaskbarDrafts] = useState({});
  const taskInputRef = useRef(null);
  const currentDraft = taskbarDrafts[activeFilter] || {
    title: '',
    pomodoros: 1,
    due: 'today',
    projectId: '',
    customDate: getDateStr(0),
    reminderType: 'none',
    reminderSchedule: 'always',
    reminderWeekdays: [],
    reminderDate: '',
    reminderTime: '',
    reminderAlarm: true,
  };
  const updateCurrentDraft = useCallback(
    (patch) => {
      setTaskbarDrafts((prev) => {
        const existing = prev[activeFilter] || {
          title: '',
          pomodoros: 1,
          due: 'today',
          projectId: '',
          customDate: getDateStr(0),
          reminderType: 'none',
          reminderSchedule: 'always',
          reminderWeekdays: [],
          reminderDate: '',
          reminderTime: '',
          reminderAlarm: true,
        };
        const nextVal = typeof patch === 'function' ? patch(existing) : { ...existing, ...patch };
        return { ...prev, [activeFilter]: nextVal };
      });
    },
    [activeFilter]
  );

  const newTaskTitle = currentDraft.title;
  const setNewTaskTitle = (val) => updateCurrentDraft({ title: val });
  const newTaskPomodoros = currentDraft.pomodoros;
  const setNewTaskPomodoros = (val) => updateCurrentDraft({ pomodoros: val });
  const newTaskDue = currentDraft.due;
  const setNewTaskDue = (val) => updateCurrentDraft({ due: val });
  const newTaskProjectId = currentDraft.projectId;
  const setNewTaskProjectId = (val) => updateCurrentDraft({ projectId: val });
  const newTaskCustomDate = currentDraft.customDate;
  const setNewTaskCustomDate = (val) => updateCurrentDraft({ customDate: val });
  const newTaskReminderType = currentDraft.reminderType;
  const setNewTaskReminderType = (val) => updateCurrentDraft({ reminderType: val });
  const newTaskReminderSchedule = currentDraft.reminderSchedule;
  const setNewTaskReminderSchedule = (val) => updateCurrentDraft({ reminderSchedule: val });
  const newTaskReminderWeekdays = currentDraft.reminderWeekdays || [];
  const setNewTaskReminderWeekdays = (val) => updateCurrentDraft({ reminderWeekdays: val });
  const newTaskReminderDate = currentDraft.reminderDate || '';
  const setNewTaskReminderDate = (val) => updateCurrentDraft({ reminderDate: val });
  const newTaskReminderTime = currentDraft.reminderTime;
  const setNewTaskReminderTime = (val) => updateCurrentDraft({ reminderTime: val });
  const newTaskReminderAlarm = currentDraft.reminderAlarm;
  const setNewTaskReminderAlarm = (val) => updateCurrentDraft({ reminderAlarm: val });

  const [assignNewProjectToTask, setAssignNewProjectToTask] = useState(false);
  const [taskbarPopoverMode, setTaskbarPopoverMode] = useState(null); // null | 'todayClock' | 'thisWeek' | 'calendar'
  const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);
  const [reminderDraft,setReminderDraft]=useState(null);
  const [reminderWeek,setReminderWeek]=useState(0);
  const [reminderModalContext, setReminderModalContext] = useState('task');
  const [isTimeClockPickerOpen, setIsTimeClockPickerOpen] = useState(false);

  const [isProjectScheduleModalOpen, setIsProjectScheduleModalOpen] = useState(false);
  const [schedulingProject, setSchedulingProject] = useState(null);
  const [swipeTransitionDirection, setSwipeTransitionDirection] = useState(null);
  const [tempReminderHour, setTempReminderHour] = useState('12');
  const [tempReminderMinute, setTempReminderMinute] = useState('00');
  const [tempReminderPeriod, setTempReminderPeriod] = useState('PM');
  const [plannerCalYear, setPlannerCalYear] = useState(() => new Date().getFullYear());
  const [plannerCalMonth, setPlannerCalMonth] = useState(() => new Date().getMonth());
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [editingTaskTitle, setEditingTaskTitle] = useState('');
  const [projectStatusConfirm, setProjectStatusConfirm] = useState(null); // { id, name, nextInactive }
  const [liveClock, setLiveClock] = useState(() => new Date());

  // Project / Tag / Folder Modals & Menus
  const [isAddProjectOpen, setIsAddProjectOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectColor, setNewProjectColor] = useState(PROJECT_PALETTE[0]);
  const [newProjectParentId, setNewProjectParentId] = useState(null);
  const [newProjectReminderTime, setNewProjectReminderTime] = useState('');
  const [newProjectReminderType, setNewProjectReminderType] = useState('none');
  const [newProjectReminderSchedule, setNewProjectReminderSchedule] = useState('always');
  const [newProjectReminderWeekdays, setNewProjectReminderWeekdays] = useState([]);
  const [newProjectReminderDate, setNewProjectReminderDate] = useState('');
  const [newProjectStartDate, setNewProjectStartDate] = useState('');
  const [newProjectStartTime, setNewProjectStartTime] = useState('');
  useEffect(()=>{if(!isAddProjectOpen){setNewProjectStartDate('');setNewProjectStartTime('');}},[isAddProjectOpen]);
  const [expandedProjects, setExpandedProjects] = useState({});
  const [projectMenuId, setProjectMenuId] = useState(null);
  const [projectHistoryId, setProjectHistoryId] = useState(null);
  const [taskMenuId, setTaskMenuId] = useState(null);
  const [editingProject, setEditingProject] = useState(null);
  const [deletingProject, setDeletingProject] = useState(null);

  const [tags, setTags] = useState(() => {
    try {
      const saved = localStorage.getItem(userStorageKey('ftd_tags_v2'));
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const [isAddTagOpen, setIsAddTagOpen] = useState(false);
  const [newTagName, setNewTagName] = useState('');

  const [folders, setFolders] = useState(() => {
    try {
      const saved = localStorage.getItem(userStorageKey('ftd_folders_v2'));
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const [expandedFolders, setExpandedFolders] = useState({});
  const [isAddFolderOpen, setIsAddFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');


  useEffect(() => {
    try {
      localStorage.setItem(userStorageKey('ftd_tags_v2'), JSON.stringify(tags));
    } catch (e) {}
  }, [tags]);

  useEffect(() => {
    try {
      localStorage.setItem(userStorageKey('ftd_folders_v2'), JSON.stringify(folders));
    } catch (e) {}
  }, [folders]);

  useEffect(() => {
    try {
      localStorage.setItem(userStorageKey('ftd_tab_goals_v2'), JSON.stringify(tabGoals));
    } catch (e) {}
  }, [tabGoals]);

  useEffect(() => {
    try {
      localStorage.setItem(userStorageKey('ftd_date_goals_v2'), JSON.stringify(dateGoals));
    } catch (e) {}
  }, [dateGoals]);

  const syncSnapshot = useMemo(() => ({
    projects, tasks, sessions, deletedHistory, settings, dateGoals, tabGoals, tags, folders,
  }), [projects, tasks, sessions, deletedHistory, settings, dateGoals, tabGoals, tags, folders]);
  const validateCloudSnapshot = useCallback(data => validateSnapshot(data, DEFAULT_SETTINGS), []);
  const applyCloudSnapshot = useCallback(data => {
    setProjects(data.projects); setTasks(data.tasks); setSessions(data.sessions);
    setDeletedHistory(data.deletedHistory); setSettings(normalizeProfileSettings(data.settings,user));
    setDateGoals(data.dateGoals); setTabGoals(data.tabGoals); setTags(data.tags); setFolders(data.folders);
  }, [user]);
  const cloudSync = useSafeCloudSync({user, snapshot: syncSnapshot, validate: validateCloudSnapshot, apply: applyCloudSnapshot, hadLocal: hadLocalData});

  // Live 1-second clock tick for the 24-hour Study Trend live time indicator
  useEffect(() => {
    const clockInterval = setInterval(() => {
      setLiveClock(new Date());
    }, 1000);
    return () => clearInterval(clockInterval);
  }, []);

  // Timer & Focus State
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [timerMode, setTimerMode] = useState('countdown'); // 'countdown' | 'stopwatch'
  const [timerStatus, setTimerStatusState] = useState('idle');
  const [secondsLeft, setSecondsLeft] = useState(() => settings.pomodoroLength * 60);
  const [elapsedStopwatchSecs, setElapsedStopwatchSecs] = useState(0);
  const secondsLeftRef = useRef(secondsLeft);
  const stopwatchRef = useRef(0);
  const timerStatusRef = useRef('idle');
  const clockRef = useRef({anchor:null, phase:'running', duration:settings.pomodoroLength * 60});
  useEffect(() => { secondsLeftRef.current = secondsLeft; }, [secondsLeft]);
  useEffect(() => { stopwatchRef.current = elapsedStopwatchSecs; }, [elapsedStopwatchSecs]);
  const setTimerStatus = useCallback((requested, taskOverride) => {
    const clock = clockRef.current;
    const previous = timerStatusRef.current;
    const next = resumeStatus(requested, previous, clock.phase);
    if (previous === next) return;
    const wasActive = previous === 'running' || previous === 'break';
    const active = next === 'running' || next === 'break';
    if (wasActive && next === 'paused') {
      const delta = takeElapsedSeconds(clock);
      clock.lastActiveEnd = Date.now();
      if (timerMode === 'stopwatch' && previous === 'running') {
        stopwatchRef.current += delta;
        setElapsedStopwatchSecs(stopwatchRef.current);
      } else {
        secondsLeftRef.current = Math.max(0, secondsLeftRef.current - delta);
        setSecondsLeft(secondsLeftRef.current);
      }
    }
    if (active && previous === 'idle') {
      const boundTask=taskOverride??tasks.find(t=>t.id===selectedTaskId);
      const android=Capacitor.isNativePlatform()&&Capacitor.getPlatform()==='android';
      clock.duration = next==='running'&&android&&timerMode==='countdown'&&boundTask
        ?taskCountdownSeconds(boundTask,settings.pomodoroLength,recordedTaskMinutes(sessions).get(boundTask.id)||0)
        :(next === 'break' ? settings.shortBreakLength : settings.pomodoroLength) * 60;
      secondsLeftRef.current = clock.duration;
      setSecondsLeft(clock.duration);
      stopwatchRef.current = 0;
      setElapsedStopwatchSecs(0);
    }
    if (next === 'running' && (previous === 'idle' || previous === 'break')) {
      clock.attribution = captureSessionTask(taskOverride ?? tasks.find(t => t.id === selectedTaskId), projects);
      clock.startedAt = Date.now();
      clock.lastActiveEnd = null;
      clock.sessionId = 's-' + globalThis.crypto.randomUUID();
    }
    if (next === 'running') clock.lastActiveEnd = null;
    if (active) clock.phase = next;
    if (active && (!wasActive || previous !== next)) clock.anchor = Date.now();
    if (!active) clock.anchor = null;
    if (next === 'idle') { clock.attribution = null; clock.sessionId = null; clock.startedAt = null; clock.lastActiveEnd = null; clock.phase = 'running'; }
    timerStatusRef.current = next;
    setTimerStatusState(next);
  }, [timerMode, settings.pomodoroLength, settings.shortBreakLength, tasks, projects, selectedTaskId, sessions]);
  useEffect(() => {
    if (timerStatus === 'idle' && timerMode === 'countdown') {
      const boundTask=tasks.find(t=>t.id===selectedTaskId);
      const android=Capacitor.isNativePlatform()&&Capacitor.getPlatform()==='android';
      const recorded=boundTask?recordedTaskMinutes(sessions).get(boundTask.id)||0:0;
      secondsLeftRef.current=android?taskCountdownSeconds(boundTask,settings.pomodoroLength,recorded):settings.pomodoroLength*60;
      setSecondsLeft(secondsLeftRef.current);
    }
  }, [timerStatus, timerMode, settings.pomodoroLength, selectedTaskId, tasks, sessions]);
  const [whiteNoise, setWhiteNoise] = useState('off');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isFlipClockFullscreen, setIsFlipClockFullscreen] = useState(false);
  const [isDrumRolling, setIsDrumRolling] = useState(false);
  const [isEditingCustomMins, setIsEditingCustomMins] = useState(false);
  const [customMinsInput, setCustomMinsInput] = useState('100');
  const [isStopConfirmOpen, setIsStopConfirmOpen] = useState(false);
  const [isTimerModeModalOpen, setIsTimerModeModalOpen] = useState(false);
  const [pendingTimerMode, setPendingTimerMode] = useState('countdown');
  const drumRollTimeoutRef = useRef(null);
  const touchStartYRef = useRef(null);
  const dialMinutesRef = useRef(null);
  const appSwipeStartRef = useRef(null);
  const focusPageRef = useRef(null);
  const [focusOpening, setFocusOpening] = useState(false);
  useEffect(() => {
    if (activeView !== 'focus') setFocusOpening(false);
  }, [activeView]);
  const focusExitTimerRef = useRef(null);
  const drawerDragRef = useRef(null);
  const clearDrawerDrag = () => {
    const el = drawerDragRef.current;
    if (!el) return;
    el.removeAttribute('data-drawer-dragging');
    el.style.removeProperty('--drawer-drag-x');
    drawerDragRef.current = null;
  };
  const moveAndroidDrawer = event => {
    const start = appSwipeStartRef.current;
    if (!start || event.touches.length !== 1 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const left = start.androidWorkspace && start.drawerWasOpen && !start.homeRightWasOpen;
    const right = (start.androidFocus && start.rightDrawerWasOpen) || (start.androidWorkspace && start.homeRightWasOpen);
    if (!left && !right) return;
    const dx = event.touches[0].clientX - start.x;
    const dy = event.touches[0].clientY - start.y;
    if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)*1.5) return;
    const el = document.querySelector(left ? '.ftd-sidebar[data-sidebar-open="true"]' : '.ftd-focus-drawer[data-right-open="true"]');
    if (!el) return;
    drawerDragRef.current = el;
    el.setAttribute('data-drawer-dragging','true');
    el.style.setProperty('--drawer-drag-x', `${left ? Math.max(-el.clientWidth,Math.min(0,dx)) : Math.min(el.clientWidth,Math.max(0,dx))}px`);
  };
  const closeAndroidPage = (view) => {
    const page = document.querySelector(view === 'reports' ? '[data-reports-page]' : '[data-settings-page]');
    if (!nativeAndroidFocus || !page || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !page.animate) {
      setActiveView('workspace'); return;
    }
    if (page.dataset.closing === 'true') return;
    page.dataset.closing = 'true';
    const anim = page.animate([{transform:'translate3d(0,0,0)',opacity:1},{transform:'translate3d(12%,0,0)',opacity:0}],{duration:230,easing:'cubic-bezier(.22,.75,.25,1)',fill:'forwards'});
    anim.finished.then(() => setActiveView(prev => prev === view ? 'workspace' : prev), () => { delete page.dataset.closing; });
  };
  const [focusPauseVisible, setFocusPauseVisible] = useState(false);
  const nativeAndroidFocus = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  useEffect(() => {
    if (!nativeAndroidFocus || activeView !== 'focus' || isFlipClockFullscreen || timerStatus !== 'running') return;
    let timeout = setTimeout(() => setFocusPauseVisible(false), 0);
    let gravity = null;
    let lastMotion = 0;
    const reveal = () => {
      setFocusPauseVisible(true);
      clearTimeout(timeout);
      timeout = setTimeout(() => setFocusPauseVisible(false), 3000);
    };
    const motion = (event) => {
      const g = event.accelerationIncludingGravity;
      const a = event.acceleration;
      const rot = event.rotationRate;
      const magnitude = v => Math.hypot(v?.x || 0, v?.y || 0, v?.z || 0);
      const validGravity = g && [g.x,g.y,g.z].every(Number.isFinite);
      const delta = validGravity && gravity ? Math.hypot(g.x-gravity.x,g.y-gravity.y,g.z-gravity.z) : 0;
      if (validGravity && !gravity) gravity = {x:g.x,y:g.y,z:g.z};
      if (delta > 1.3 || magnitude(a) > 1.8 || Math.hypot(rot?.alpha || 0,rot?.beta || 0,rot?.gamma || 0) > 18) {
        if (validGravity) gravity = {x:g.x,y:g.y,z:g.z};
        const now = Date.now();
        if (now-lastMotion > 250) { lastMotion=now; reveal(); }
      }
    };
    window.addEventListener('pointerdown', reveal, {passive:true});
    window.addEventListener('devicemotion', motion, {passive:true});
    return () => {
      clearTimeout(timeout);
      window.removeEventListener('pointerdown', reveal);
      window.removeEventListener('devicemotion', motion);
    };
  }, [nativeAndroidFocus, activeView, isFlipClockFullscreen, timerStatus]);
  useEffect(() => () => {
    if (focusExitTimerRef.current !== null) clearTimeout(focusExitTimerRef.current);
  }, []);
  const resetFocusDrag = () => {
    const page = focusPageRef.current;
    if (!page || focusExitTimerRef.current !== null) return;
    page.style.transition = 'transform 200ms ease-out';
    page.style.transform = '';
  };
  const minimizeFocusAnimated = () => {
    if (!nativeAndroidFocus || !focusPageRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setActiveView('workspace'); return;
    }
    if (focusExitTimerRef.current !== null) return;
    const page = focusPageRef.current;
    page.style.transition = 'transform 280ms cubic-bezier(.25,.7,.25,1)';
    page.style.transform = 'translate3d(0,100%,0)';
    focusExitTimerRef.current = setTimeout(() => {
      focusExitTimerRef.current = null;
      setActiveView('workspace');
    }, 290);
  };
  const handleFocusDragMove = event => {
    const start = appSwipeStartRef.current;
    const page = focusPageRef.current;
    if (!start?.androidFocus || start.rightDrawerWasOpen || !page || event.touches.length !== 1 || focusExitTimerRef.current !== null) return;
    const dx = event.touches[0].clientX-start.x;
    const dy = event.touches[0].clientY-start.y;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (dy > 10 && dy > Math.abs(dx)*1.5) {
      page.style.transition = 'none';
      page.style.transform = `translate3d(0,${Math.min(dy,page.clientHeight)}px,0)`;
    } else if (page.style.transform) resetFocusDrag();
  };

  // Reports & Calendar State
  const [reportPeriod, setReportPeriod] = useState('Daily');
  const [pomodoroRecordsPage, setPomodoroRecordsPage] = useState(0);
  const [focusTimeCardOffset, setFocusTimeCardOffset] = useState(0);
  const [showFocusCardTasks, setShowFocusCardTasks] = useState(true);
  const [goalCalendarYear, setGoalCalendarYear] = useState(() => new Date().getFullYear());
  const [goalCalendarMonth, setGoalCalendarMonth] = useState(() => new Date().getMonth());
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [tempGoalHours, setTempGoalHours] = useState(settings.dailyGoalHours);
  const [focusChartTab, setFocusChartTab] = useState('Daily');
  const [focusChartPage, setFocusChartPage] = useState(0);
  const [hoveredFocusIdx, setHoveredFocusIdx] = useState(null);
  const [taskChartTab, setTaskChartTab] = useState('Daily');
  const [taskChartPage, setTaskChartPage] = useState(0);
  const [hoveredTaskIdx, setHoveredTaskIdx] = useState(null);
  const [studyTrendTab, setStudyTrendTab] = useState('Daily');
  const [studyTrendPage, setStudyTrendPage] = useState(0);

  // Settings & Toast State
  const [settingsTab, setSettingsTab] = useState('account');
  const [toastMsg, setToastMsg] = useState('');
  const toastTimeoutRef = useRef(null);

  // Account Sub-Modals in Settings
  const [accountModal, setAccountModal] = useState(null);
  const [pendingBackupRestore, setPendingBackupRestore] = useState(null);
  const [tempEmail, setTempEmail] = useState('');
  const [emailBusy,setEmailBusy]=useState(false);
  const [tempPassword, setTempPassword] = useState('');
  const [tempPasswordConfirm,setTempPasswordConfirm]=useState('');
  const [passwordBusy,setPasswordBusy]=useState(false);
  const [openAlarmDropdown, setOpenAlarmDropdown] = useState(null);
  const avatarInputRef = useRef(null);
  const backupInputRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => setToastMsg(''), 3200);
  }, []);

  const isProjectReminderContext = reminderModalContext === 'addProject' || reminderModalContext === 'editProject' || reminderModalContext === 'projectSchedule';
  const savedReminderTarget = reminderModalContext === 'editProject'
    ? editingProject
    : reminderModalContext === 'projectSchedule'
    ? schedulingProject
    : reminderModalContext === 'addProject'
    ? {
        reminderType: newProjectReminderType,
        reminderSchedule: newProjectReminderSchedule,
        reminderWeekdays: newProjectReminderWeekdays,
        reminderDate: newProjectReminderDate,
      }
    : {
        reminderType: newTaskReminderType,
        reminderSchedule: newTaskReminderSchedule,
        reminderWeekdays: newTaskReminderWeekdays,
        reminderDate: newTaskReminderDate,
      };

  const reminderTarget=nativeAndroidFocus&&isReminderModalOpen&&reminderDraft ? reminderDraft : savedReminderTarget;
  useEffect(()=>{
    if(!nativeAndroidFocus)return;
    if(isReminderModalOpen){setReminderDraft({...savedReminderTarget});setReminderWeek(0);}
    else setReminderDraft(null);
  },[isReminderModalOpen,reminderModalContext,nativeAndroidFocus]);
  const commitReminderTarget = (patch) => {
    if (reminderModalContext === 'editProject' && editingProject) {
      setEditingProject({ ...editingProject, ...patch });
    } else if (reminderModalContext === 'projectSchedule' && schedulingProject) {
      setSchedulingProject({ ...schedulingProject, ...patch });
    } else if (reminderModalContext === 'addProject') {
      if ('reminderType' in patch) setNewProjectReminderType(patch.reminderType);
      if ('reminderSchedule' in patch) setNewProjectReminderSchedule(patch.reminderSchedule);
      if ('reminderWeekdays' in patch) setNewProjectReminderWeekdays(patch.reminderWeekdays);
      if ('reminderDate' in patch) setNewProjectReminderDate(patch.reminderDate);
    } else {
      if ('reminderType' in patch) setNewTaskReminderType(patch.reminderType);
      if ('reminderSchedule' in patch) setNewTaskReminderSchedule(patch.reminderSchedule);
      if ('reminderWeekdays' in patch) setNewTaskReminderWeekdays(patch.reminderWeekdays);
      if ('reminderDate' in patch) setNewTaskReminderDate(patch.reminderDate);
    }
  };

  const updateReminderTarget = patch => { if(nativeAndroidFocus&&isReminderModalOpen)setReminderDraft(prev=>({...savedReminderTarget,...prev,...patch}));else commitReminderTarget(patch); };
  const loadReminderTime = (time) => {
    const [rawHour = '12', rawMinute = '00'] = (time || (nativeAndroidFocus?futureStartDefault().time:'12:00')).split(':');
    const hour24 = Math.max(0, Math.min(23, Number(rawHour) || 0));
    setTempReminderHour(String(((hour24 + 11) % 12) + 1).padStart(2, '0'));
    setTempReminderMinute(String(Math.max(0, Math.min(59, Number(rawMinute) || 0))).padStart(2, '0'));
    setTempReminderPeriod(hour24 >= 12 ? 'PM' : 'AM');
  };

  const getReminderTime24 = () => {
    const hour12 = Math.max(1, Math.min(12, Number(tempReminderHour) || 12));
    const hour24 = (hour12 % 12) + (tempReminderPeriod === 'PM' ? 12 : 0);
    return `${String(hour24).padStart(2, '0')}:${tempReminderMinute.padStart(2, '0')}`;
  };

  const reminderTimeValue=getReminderTime24();
  const reminderError=nativeAndroidFocus?reminderValidation(reminderTarget,reminderTimeValue,liveClock):'';
  const nextReminder=nativeAndroidFocus?nextReminderLabel(reminderTarget,reminderTimeValue,liveClock):'';
  const eligibleWeekdays=weekdayOptions(liveClock,reminderTimeValue,reminderWeek).filter(d=>!d.past).map(d=>d.day);
  const projectScheduleIssue=nativeAndroidFocus&&newProjectStartDate&&!editingProject?projectScheduleError(newProjectStartDate,newProjectStartTime,liveClock):'';
  const updateNotifiedRef=useRef(new Set());
  const updateCheckBusyRef=useRef(false);
  // Automatic online update checks
  useEffect(() => {
    let active = true;
    let progressHandle = null;

    const checkUpdate = async () => {
      if (!navigator.onLine || updateCheckBusyRef.current) return;
      updateCheckBusyRef.current=true;
      try {
        const update = await checkForAppUpdate();

        if (active && update) {
          setAvailableUpdate(update);
          const id=update.buildId||update.versionName;
          if(!updateNotifiedRef.current.has(id)){
            updateNotifiedRef.current.add(id);
            addNotification('Application update available','Focus Pro Personal Edition '+update.versionName+' is available. Use Check for Updates to install.','info');
          }
        }
      } catch (error) {
        console.warn('Focus Pro Personal Edition update check failed:', error);
      } finally {updateCheckBusyRef.current=false;}
    };

    checkUpdate();

    const intervalId = setInterval(checkUpdate, 15 * 60 * 1000);
    window.addEventListener('online', checkUpdate);
    window.addEventListener('focus', checkUpdate);

    Promise.resolve(addUpdateDownloadListener((event) => {
      if (active) {
        const prog = Math.min(100, Math.max(0, Number(event.progress) || 0));
        setUpdateProgress(prog);
        if (event.bytesDownloaded) setUpdateDownloadedBytes(Number(event.bytesDownloaded) || 0);
        if (event.totalBytes) setUpdateTotalBytes(Number(event.totalBytes) || 0);
        if (prog >= 100) {
          setUpdateStatus('verifying');
        } else if (prog > 0) {
          setUpdateStatus('downloading');
        }
      }
    })).then((handle) => {
      if (active) {
        progressHandle = handle;
      } else {
        handle.remove();
      }
    }).catch((error) => {
      console.warn('Update progress listener failed:', error);
    });

    return () => {
      active = false;
      clearInterval(intervalId);
      window.removeEventListener('online', checkUpdate);
      window.removeEventListener('focus', checkUpdate);
      progressHandle?.remove();
    };
  }, []);

  // Browser permission must be requested from a deliberate user action.
  const [reminderPermission, setReminderPermission] = useState(false);
  const [nativeReminderReady, setNativeReminderReady] = useState(false);
  const activeReminders = useMemo(() => collectReminders(tasks, projects), [tasks, projects]);
  const nativeReminderSignature = JSON.stringify(activeReminders.map(({legacyKey, createdAt, itemId, ...r}) => r));
  useEffect(() => {
    let active = true;
    const refresh = () => checkNotificationPermission().then(value => { if (active) setReminderPermission(Boolean(value)); });
    refresh();
    window.addEventListener('focus', refresh);
    return () => { active = false; window.removeEventListener('focus', refresh); };
  }, []);
  useEffect(() => {
    if (!usesNativeReminders()) return;
    let active = true;
    syncNativeReminders(JSON.parse(nativeReminderSignature)).then(ok => {
      if (active) setNativeReminderReady(Boolean(ok));
    }).catch(() => { if (active) setNativeReminderReady(false); });
    return () => { active = false; };
  }, [nativeReminderSignature, reminderPermission]);
  const reminderLedgerKey = userStorageKey('ftd_reminder_ledger_v3');
  const reminderLedgerRef = useRef(null);
  if (reminderLedgerRef.current === null) reminderLedgerRef.current = readReminderLedger(localStorage, reminderLedgerKey);
  // Only sessions >= 15 minutes affect statistics, trends, and reports
  const validSessions = useMemo(
    () => reportableSessions(sessions, todayStr),
    [sessions, todayStr]
  );

  const taskRecordedMinutes = useMemo(()=>recordedTaskMinutes(sessions,todayStr),[sessions,todayStr]);
  const pendingTaskId = clockRef.current.attribution?.taskId;
  const pendingTaskMins = pendingFocusMinutes({status:timerStatus,phase:clockRef.current.phase,mode:timerMode,duration:clockRef.current.duration,secondsLeft,stopwatchSeconds:elapsedStopwatchSecs,sessionId:clockRef.current.sessionId,savedSessionId:clockRef.current.savedSessionId,taskId:pendingTaskId});
  const taskProgressFor = useCallback(task=>taskProgress(task,settings.pomodoroLength,taskRecordedMinutes.get(task.id)||0,task.id===pendingTaskId?pendingTaskMins:0),[settings.pomodoroLength,taskRecordedMinutes,pendingTaskId,pendingTaskMins]);

  // Real-time Streak (>= 15m/day) & Daily Achievement Medals (Bronze, Silver, Gold, Uranium)
  const streakAndAchievements = useMemo(() => {
    const dailyTotals = {};
    validSessions.forEach((s) => {
      if (!s.date) return;
      dailyTotals[s.date] = (dailyTotals[s.date] || 0) + (Number(s.durationMins) || 0);
    });

    const getMedalForMins = (mins) => {
      if (mins >= 720) {
        return {
          tier: 'uranium',
          label: 'Uranium',
          range: '12h – 15h',
          color: '#22c55e',
          bg: 'rgba(34, 197, 94, 0.18)',
          border: '#22c55e',
        };
      }
      if (mins >= 480) {
        return {
          tier: 'gold',
          label: 'Gold',
          range: '8h – 12h',
          color: '#eab308',
          bg: 'rgba(234, 179, 8, 0.18)',
          border: '#eab308',
        };
      }
      if (mins >= 300) {
        return {
          tier: 'silver',
          label: 'Silver',
          range: '5h – 8h',
          color: '#9ca3af',
          bg: 'rgba(156, 163, 175, 0.18)',
          border: '#9ca3af',
        };
      }
      if (mins >= 120) {
        return {
          tier: 'bronze',
          label: 'Bronze',
          range: '2h – 5h',
          color: '#ef5350',
          bg: 'rgba(239, 83, 80, 0.18)',
          border: '#ef5350',
        };
      }
      return null;
    };

    let bronzeCount = 0;
    let silverCount = 0;
    let goldCount = 0;
    let uraniumCount = 0;
    const medalByDate = {};

    Object.entries(dailyTotals).forEach(([dateKey, mins]) => {
      const m = getMedalForMins(mins);
      if (m) {
        medalByDate[dateKey] = m;
        if (m.tier === 'bronze') bronzeCount += 1;
        else if (m.tier === 'silver') silverCount += 1;
        else if (m.tier === 'gold') goldCount += 1;
        else if (m.tier === 'uranium') uraniumCount += 1;
      }
    });

    const totalMedals = bronzeCount + silverCount + goldCount + uraniumCount;

    // Qualified streak days: >= 15 mins in a day
    const qualifiedDates = Object.keys(dailyTotals)
      .filter((d) => dailyTotals[d] >= 15)
      .sort();

    // Calculate Longest Streak & collect all continuous streak runs
    let longestStreak = 0;
    let runningStreak = 0;
    let prevDateObj = null;
    const allStreakRuns = [];
    qualifiedDates.forEach((dStr) => {
      const [yy, mm, dd] = dStr.split('-').map(Number);
      const curObj = new Date(yy, mm - 1, dd);
      if (prevDateObj) {
        const diffDays = Math.round((curObj - prevDateObj) / 86400000);
        if (diffDays === 1) {
          runningStreak += 1;
        } else if (diffDays > 1) {
          allStreakRuns.push(runningStreak);
          runningStreak = 1;
        }
      } else {
        runningStreak = 1;
      }
      if (runningStreak > longestStreak) longestStreak = runningStreak;
      prevDateObj = curObj;
    });
    if (runningStreak > 0) allStreakRuns.push(runningStreak);

    // Calculate Current Streak (consecutive days ending Today or Yesterday)
    let currentStreak = 0;
    const todayMins = dailyTotals[todayStr] || 0;
    let checkOffset = todayMins >= 15 ? 0 : -1;
    while (true) {
      const checkStr = getDateStr(checkOffset);
      if ((dailyTotals[checkStr] || 0) >= 15) {
        currentStreak += 1;
        checkOffset -= 1;
      } else {
        break;
      }
    }

    // Dynamic "Total time completed" stats with Backward/Forward offset
    const fmtYMD = (dt) =>
      `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
        dt.getDate()
      ).padStart(2, '0')}`;

    const refDate = new Date();
    refDate.setHours(0, 0, 0, 0);

    // Week window shifted by timesCompletedOffset weeks
    const wkRef = new Date(refDate);
    wkRef.setDate(refDate.getDate() - timesCompletedOffset * 7);
    const wkDow = (wkRef.getDay() + 6) % 7;
    const wkStartObj = new Date(wkRef);
    wkStartObj.setDate(wkRef.getDate() - wkDow);
    const wkEndObj = new Date(wkStartObj);
    wkEndObj.setDate(wkStartObj.getDate() + 6);
    const wkStartStr = fmtYMD(wkStartObj);
    const wkEndStr = fmtYMD(wkEndObj);

    // Month window shifted by timesCompletedOffset months
    const mRef = new Date(refDate.getFullYear(), refDate.getMonth() - timesCompletedOffset, 1);
    const monthPrefix = `${mRef.getFullYear()}-${String(mRef.getMonth() + 1).padStart(2, '0')}`;

    // Year window shifted by timesCompletedOffset years
    const targetYear = refDate.getFullYear() - timesCompletedOffset;
    const yearPrefix = `${targetYear}-`;

    const monthNamesShort = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];

    const periodPeriodTitle =
      timesCompletedOffset === 0
        ? 'Current Period'
        : `${wkStartObj.getDate()} ${monthNamesShort[wkStartObj.getMonth()]} • ${monthNamesShort[mRef.getMonth()]} ${targetYear}`;

    const weekQualDates = qualifiedDates.filter((d) => d >= wkStartStr && d <= wkEndStr);
    const monthQualDates = qualifiedDates.filter((d) => d.startsWith(monthPrefix));
    const yearQualDates = qualifiedDates.filter((d) => d.startsWith(yearPrefix));

    const sumMinsForDates = (dateList) =>
      dateList.reduce((acc, d) => acc + (dailyTotals[d] || 0), 0);

    const timesCompletedWeekLabel =
      timesCompletedOffset === 0
        ? 'This week'
        : `Week (${wkStartObj.getDate()} ${monthNamesShort[wkStartObj.getMonth()]} - ${wkEndObj.getDate()} ${monthNamesShort[wkEndObj.getMonth()]})`;
    const timesCompletedMonthLabel =
      timesCompletedOffset === 0
        ? 'This month'
        : `${monthNamesShort[mRef.getMonth()]} ${mRef.getFullYear()}`;
    const timesCompletedYearLabel =
      timesCompletedOffset === 0 ? 'This year' : `Year ${targetYear}`;

    const timesCompletedThisWeekMins = sumMinsForDates(weekQualDates);
    const timesCompletedThisMonthMins = sumMinsForDates(monthQualDates);
    const timesCompletedThisYearMins = sumMinsForDates(yearQualDates);
    const timesCompletedAllMins = sumMinsForDates(qualifiedDates);

    // Per-Type Streak & Medal Collection Stats (Bronze 2-5h, Silver 5-8h, Gold 8-12h, Uranium 12-15h)
    const computeTierStreakStats = (predicateFn) => {
      const matchingDates = Object.keys(dailyTotals)
        .filter((d) => predicateFn(dailyTotals[d]))
        .sort();
      let best = 0;
      let run = 0;
      let prev = null;
      matchingDates.forEach((dStr) => {
        const [yy, mm, dd] = dStr.split('-').map(Number);
        const cur = new Date(yy, mm - 1, dd);
        if (prev) {
          const diff = Math.round((cur - prev) / 86400000);
          run = diff === 1 ? run + 1 : 1;
        } else {
          run = 1;
        }
        if (run > best) best = run;
        prev = cur;
      });
      let curStreak = 0;
      let off = predicateFn(dailyTotals[todayStr] || 0) ? 0 : -1;
      while (true) {
        const cStr = getDateStr(off);
        if (predicateFn(dailyTotals[cStr] || 0)) {
          curStreak += 1;
          off -= 1;
        } else {
          break;
        }
      }
      return {
        totalCollected: matchingDates.length,
        currentStreak: curStreak,
        bestStreak: best,
      };
    };

    const perTypeStreaks = [
      {
        id: 'bronze',
        label: 'Bronze (2h – 5h)',
        color: '#ef5350',
        ...computeTierStreakStats((m) => m >= 120 && m < 300),
      },
      {
        id: 'silver',
        label: 'Silver (5h – 8h)',
        color: '#9ca3af',
        ...computeTierStreakStats((m) => m >= 300 && m < 480),
      },
      {
        id: 'gold',
        label: 'Gold (8h – 12h)',
        color: '#eab308',
        ...computeTierStreakStats((m) => m >= 480 && m < 720),
      },
      {
        id: 'uranium',
        label: 'Uranium (12h – 15h)',
        color: '#22c55e',
        ...computeTierStreakStats((m) => m >= 720),
      },
    ];

    const challengeMilestones = [1, 7, 15, 30, 60, 100, 180, 365];
    const challengeCollectionCounts = {};
    challengeMilestones.forEach((targetDays) => {
      challengeCollectionCounts[targetDays] = allStreakRuns.reduce(
        (acc, runLen) => acc + Math.floor(runLen / targetDays),
        0
      );
    });
    const totalStreakMedalsCollected = Object.values(challengeCollectionCounts).reduce(
      (acc, v) => acc + v,
      0
    );
    const nextAwardDays =
      challengeMilestones.find((m) => m > longestStreak) || 365;

    return {
      dailyTotals,
      medalByDate,
      getMedalForMins,
      bronzeCount,
      silverCount,
      goldCount,
      uraniumCount,
      totalMedals,
      currentStreak,
      longestStreak,
      periodPeriodTitle,
      timesCompletedWeekLabel,
      timesCompletedMonthLabel,
      timesCompletedYearLabel,
      timesCompletedThisWeek: weekQualDates.length,
      timesCompletedThisMonth: monthQualDates.length,
      timesCompletedThisYear: yearQualDates.length,
      timesCompletedAll: qualifiedDates.length,
      timesCompletedThisWeekMins,
      timesCompletedThisMonthMins,
      timesCompletedThisYearMins,
      timesCompletedAllMins,
      perTypeStreaks,
      challengeMilestones,
      challengeCollectionCounts,
      totalStreakMedalsCollected,
      nextAwardDays,
    };
  }, [validSessions, todayStr, timesCompletedOffset]);

  // Trigger "Well done!" Streak Celebration Modal when a new best streak milestone is achieved
  useEffect(() => {
    const best = streakAndAchievements.longestStreak;
    if (lastCelebratedStreakRef.current === 0) {
      lastCelebratedStreakRef.current = best;
      return;
    }
    if (
      best > lastCelebratedStreakRef.current &&
      streakAndAchievements.challengeMilestones.includes(best)
    ) {
      lastCelebratedStreakRef.current = best;
      setStreakCelebrationData({
        streakDays: best,
        nextAward: streakAndAchievements.nextAwardDays,
      });
      soundEngine.playAlarm(settings.focusAlarm || 'Alien Fanfare');
    } else if (best > lastCelebratedStreakRef.current) {
      lastCelebratedStreakRef.current = best;
    }
  }, [
    streakAndAchievements.longestStreak,
    streakAndAchievements.challengeMilestones,
    streakAndAchievements.nextAwardDays,
    settings.focusAlarm,
  ]);

  // ============================================================================
  // 7. POMODORO COMPLETION, TIMER INTERVAL & DRUM-ROLL HANDLERS
  // ============================================================================
  const completePomodoroSession = useCallback(
    (completedMins, isManualStop = false, endMs = Date.now()) => {
      const clock = clockRef.current;
      const attribution = clock.attribution || captureSessionTask(tasks.find(t => t.id === selectedTaskId), projects);
      const taskBound = nativeAndroidFocus && Boolean(attribution.taskId);
      const exactSeconds = Math.max(0, Math.round(completedMins*60));
      const safeMins = taskBound ? exactSeconds/60 : Math.max(0, Math.round(completedMins));
      if (safeMins < 15 && (!taskBound || exactSeconds===0)) {
        if (isManualStop) {
          showToast('Sessions under 15 minutes are not recorded in statistics');
        }
        return;
      }

      const taskObj = tasks.find(t => t.id === attribution.taskId);
      const id = clock.sessionId || 's-' + globalThis.crypto.randomUUID();
      if (clock.savedSessionId === id) return;
      clock.savedSessionId = id;
      const newSession = {
        id,
        ...attribution,
        ...sessionTiming(clock.startedAt ?? endMs - safeMins * 60000, endMs),
        durationMins: safeMins,
        ...(taskBound?{durationSeconds:exactSeconds}:{}),
      };
      setSessions(prev => prev.some(s => s.id === id) ? prev : [...prev, newSession]);

      if (taskObj && safeMins>=15) {
        setTasks((prev) =>
          prev.map((t) =>
            t.id === taskObj.id
              ? { ...t, completedPomodoros: t.completedPomodoros + 1 }
              : t
          )
        );
      }
    },
    [tasks, projects, selectedTaskId, showToast,nativeAndroidFocus]
  );

  // The interval only refreshes the UI. Elapsed wall-clock time is authoritative.
  useEffect(() => {
    if (timerStatus !== 'running' && timerStatus !== 'break') return;
    const tick = () => {
      if (timerStatusRef.current !== timerStatus) return;
      const clock = clockRef.current;
      const delta = takeElapsedSeconds(clock);
      if (timerMode === 'stopwatch' && timerStatus === 'running') {
        if (delta > 0) {
          stopwatchRef.current += delta;
          setElapsedStopwatchSecs(stopwatchRef.current);
        }
        return;
      }
      const previousRemaining = secondsLeftRef.current;
      const remaining = Math.max(0, previousRemaining - delta);
      if (remaining > 0) {
        if (delta > 0) {
          secondsLeftRef.current = remaining;
          setSecondsLeft(remaining);
        }
        return;
      }
      // Complete only the current cycle, even after a long suspension.
      // Never manufacture additional auto-started sessions for time spent asleep.
      setIsStopConfirmOpen(false);
      const phase = timerStatus;
      const finishedMins = clock.duration / 60;
      const next = nextCountdownCycle(phase, settings);
      const completedAt = Math.min(Date.now(), clock.anchor - Math.max(0, delta - previousRemaining) * 1000);
      if (phase === 'running') completePomodoroSession(finishedMins, false, completedAt);
      clock.anchor = Date.now();
      clock.duration = next.seconds;
      secondsLeftRef.current = next.seconds;
      setSecondsLeft(next.seconds);
      setTimerStatus(next.status);
      if (phase === 'running' && next.status === 'running') {
        clock.attribution = captureSessionTask(tasks.find(t => t.id === selectedTaskId), projects);
        clock.startedAt = Date.now();
        clock.lastActiveEnd = null;
        clock.sessionId = 's-' + globalThis.crypto.randomUUID();
      }
      if (phase === 'running') {
        const task = tasks.find(t => t.id === selectedTaskId);
        addNotification('Focus Session Completed', `${task ? task.title : 'Focus Session'} completed successfully (${finishedMins} minutes).`, 'pomodoro');
        soundEngine.playAlarm(settings.focusAlarm || 'Alien Fanfare');
      } else {
        addNotification('Break Completed', 'Your break is over. Time to start your next focus session!', 'break');
        soundEngine.playAlarm(settings.breakAlarm || 'Marimba Chime');
      }
    };
    const interval = setInterval(tick, 250);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [timerStatus, timerMode, settings, setTimerStatus, completePomodoroSession, tasks, projects, selectedTaskId, addNotification]);
  // Device-local occurrence tracking; no cloud writes just for reminder delivery.
  useEffect(() => {
    const checkReminders = () => {
      const now = new Date();
      for (const event of dueReminders(activeReminders, now, reminderLedgerRef.current)) {
        if (!claimReminder(localStorage, reminderLedgerKey, reminderLedgerRef.current, event, now.getTime())) continue;
        const message = event.body + ' (' + event.time + ')' + (event.late ? ' — delayed reminder' : '');
        showToast(message);
        addNotification(event.title, message, 'reminder');
        if (usesNativeReminders() && nativeReminderReady) continue;
        if (event.isAlarm) soundEngine.playAlarm(settings.focusAlarm || 'Alien Fanfare');
        else soundEngine.playTechClick('Quantum Sonar');
        if ('Notification' in window && Notification.permission === 'granted') {
          try { new Notification(event.title, {body:message, tag:event.key, silent:true}); } catch {}
        }
      }
    };
    checkReminders();
    const interval = setInterval(checkReminders, 5000);
    window.addEventListener('focus', checkReminders);
    document.addEventListener('visibilitychange', checkReminders);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', checkReminders);
      document.removeEventListener('visibilitychange', checkReminders);
    };
  }, [activeReminders, reminderLedgerKey, nativeReminderReady, settings.focusAlarm, showToast, addNotification]);

  const updateFlexibleMinutes = (mins) => {
    const clamped = Math.max(1, Math.min(480, Math.round(mins)));
    setSettings((prev) => ({ ...prev, pomodoroLength: clamped }));
    if (nativeAndroidFocus && timerStatusRef.current === 'idle' && timerMode === 'countdown' && selectedTaskId) {
      const recorded = taskRecordedMinutes.get(selectedTaskId)||0;
      setTasks(prev=>prev.map(t=>t.id===selectedTaskId&&!t.completed&&!t.archived?{...t,estimateMinutes:(Math.round(recorded*60)+clamped*60)/60}:t));
    }
    if (timerStatus === 'idle' && timerMode === 'countdown') {
      secondsLeftRef.current = clamped * 60;
      setSecondsLeft(clamped * 60);
    }
  };

  const handleTimerWheel = (e) => {
    if (timerStatus !== 'idle' || timerMode !== 'countdown') return;
    e.preventDefault();
    const delta = e.deltaY > 0 ? -1 : 1;
    updateFlexibleMinutes(settings.pomodoroLength + delta);
    setIsDrumRolling(true);
    if (drumRollTimeoutRef.current) clearTimeout(drumRollTimeoutRef.current);
    drumRollTimeoutRef.current = setTimeout(() => setIsDrumRolling(false), 900);
  };

  const handleDialTouchStart = (e) => {
    const android = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
    if (android) {
      if (e.touches.length !== 1 || isEditingCustomMins || e.target.closest('button,input,form')) {
        touchStartYRef.current = null; dialMinutesRef.current = null; return;
      }
      if (drumRollTimeoutRef.current) clearTimeout(drumRollTimeoutRef.current);
      dialMinutesRef.current = settings.pomodoroLength;
      appSwipeStartRef.current = null;
    }
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleDialTouchMove = (e) => {
    if (
      touchStartYRef.current === null ||
      timerStatus !== 'idle' ||
      timerMode !== 'countdown'
    )
      return;
    if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
      if (e.touches.length !== 1 || dialMinutesRef.current === null || isEditingCustomMins) return;
      const diff = touchStartYRef.current - e.touches[0].clientY;
      const steps = Math.trunc(diff / 14);
      if (steps) {
        dialMinutesRef.current = Math.max(1, Math.min(480, dialMinutesRef.current + steps));
        touchStartYRef.current -= steps * 14;
        updateFlexibleMinutes(dialMinutesRef.current);
        setIsDrumRolling(true);
      }
      return;
    }
    const diff = touchStartYRef.current - e.touches[0].clientY;
    if (Math.abs(diff) >= 14) {
      updateFlexibleMinutes(settings.pomodoroLength + (diff > 0 ? 1 : -1));
      touchStartYRef.current = e.touches[0].clientY;
      setIsDrumRolling(true);
    }
  };

  const handleAppSwipeStart = (event) => {
    clearDrawerDrag();
    appSwipeStartRef.current = null;
    if (window.innerWidth >= 768 || event.touches.length !== 1) return;
    const target = event.target;
    const nativeAndroid = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
    const androidWorkspace = nativeAndroid && activeView === 'workspace';
    const androidReports = nativeAndroid && activeView === 'reports';
    const androidFocus = nativeAndroid && activeView === 'focus';
    if (androidFocus) {
      if (focusExitTimerRef.current !== null || isFlipClockFullscreen || isStopConfirmOpen || isTimerModeModalOpen || isEditingCustomMins) return;
      if (isRightPanelOpen) {
        if (!target.closest('.ftd-focus-drawer, .ftd-focus-right-scrim') ||
          target.closest('input, textarea, select, [contenteditable="true"], [data-no-swipe]')) return;
      } else if (!target.closest('.ftd-focus-stage') ||
        target.closest('.ftd-focus-dial-gesture, [data-interstellar-focus], button, input, textarea, select, a, form, [role="button"], [data-no-swipe]')) return;
    }
    // Preserve horizontal timeline scrolling and other interactive controls.
    if (androidReports && (!target.closest('[data-reports-page]') ||
      target.closest('.ftd-timeline-scroll, .overflow-x-auto, input, textarea, select, button, a, [data-no-swipe]'))) return;
    // When open, a left swipe on the drawer or its scrim dismisses it.
    // When closed, a right swipe in the workspace opens it.
    if (androidWorkspace) {
      if (searchQuery.trim()) return;
      if (homeRightPanelOpen) {
        if (!target.closest('[data-home-right-panel]') || target.closest('input, textarea, select, [contenteditable="true"], [data-no-swipe]')) return;
      } else if (isSidebarOpen) {
        if (!target.closest('.ftd-sidebar, .ftd-mobile-scrim') ||
          target.closest('input, textarea, select, [contenteditable="true"], [data-no-swipe]')) return;
      } else if (!target.closest('.ftd-workspace') ||
        target.closest('input, textarea, select, button, a, [role="button"], [contenteditable="true"], .ftd-task-composer, [data-task-detail-page], [data-no-swipe]:not(.ftd-today-trend)')) return;
    }
    if (!androidWorkspace && !androidFocus && target.closest('input, textarea, select, button, [data-no-swipe]')) return;
    appSwipeStartRef.current = { x: event.touches[0].clientX, y: event.touches[0].clientY, view: activeView, androidWorkspace, androidReports, androidFocus, drawerWasOpen: isSidebarOpen, rightDrawerWasOpen: isRightPanelOpen, homeRightWasOpen: homeRightPanelOpen, startedAt: performance.now() };
  };

  const handleAppSwipeEnd = (event) => {
    const start = appSwipeStartRef.current;
    appSwipeStartRef.current = null;
    clearDrawerDrag();
    if (!start || event.touches.length || window.innerWidth >= 768 || !event.changedTouches.length || start.view !== activeView) {
      if (start?.androidFocus) resetFocusDrag();
      return;
    }
    const dx = event.changedTouches[0].clientX - start.x;
    const dy = event.changedTouches[0].clientY - start.y;
    const androidGesture = start.androidWorkspace || start.androidReports || start.androidFocus;
    const elapsed = Math.max(1, performance.now()-start.startedAt);
    const distance = Math.max(Math.abs(dx),Math.abs(dy));
    const threshold = androidGesture && elapsed < 280 && distance/elapsed > .25 ? 44 : 72;
    if (start.androidFocus && start.rightDrawerWasOpen) {
      if (isRightPanelOpen && dx >= threshold && dx > Math.abs(dy)*1.5) setIsRightPanelOpen(false);
      return; // Drawer gestures never navigate away from Focus.
    }
    if (start.androidFocus && Math.abs(dy) >= threshold && Math.abs(dy) > Math.abs(dx) * 1.5) {
      if (isFlipClockFullscreen || isRightPanelOpen || isStopConfirmOpen || isTimerModeModalOpen || isEditingCustomMins) { resetFocusDrag(); return; }
      if (dy > 0) {
        minimizeFocusAnimated();
      } else {
        resetFocusDrag();
        toggleBrowserFullscreen();
      }
      return;
    }
    if (start.androidFocus) resetFocusDrag();
    if (Math.abs(dx) < threshold || Math.abs(dx) <= Math.abs(dy) * 1.5) return;
    if (start.androidFocus && dx < 0) {
      if (!isFlipClockFullscreen && !isRightPanelOpen && !isStopConfirmOpen && !isTimerModeModalOpen && !isEditingCustomMins) setIsRightPanelOpen(true);
      return;
    }
    if (start.androidFocus && dx > 0) {
      if (isFlipClockFullscreen || isRightPanelOpen || isStopConfirmOpen || isTimerModeModalOpen || isEditingCustomMins) return;
      setSearchQuery('');
      setActiveView('workspace');
      setIsSidebarOpen(true);
      return;
    }
    if (start.androidReports) {
      if (dx > 0) closeAndroidPage('reports');
      return;
    }
    if (start.androidWorkspace) {
      const action=homeSwipeAction({dx,dy,threshold,leftOpen:start.drawerWasOpen,rightOpen:start.homeRightWasOpen});
      if(action==='close-right')setHomeRightPanelOpen(false);
      else if(action==='close-left')setIsSidebarOpen(false);
      else if(!searchQuery.trim()&&!isSidebarOpen&&!homeRightPanelOpen){
        if(action==='open-right')setHomeRightPanelOpen(true);
        if(action==='open-left')setIsSidebarOpen(true);
      }
      return;
    }
    const views = ['workspace', 'focus', 'reports'];
    const currentIndex = views.indexOf(activeView);
    if (currentIndex < 0) return;
    const nextIndex = dx < 0 ? Math.min(views.length - 1, currentIndex + 1) : Math.max(0, currentIndex - 1);
    if (nextIndex !== currentIndex) {
      setSwipeTransitionDirection(dx < 0 ? 'left' : 'right');
      setActiveView(views[nextIndex]);
      setTimeout(() => setSwipeTransitionDirection(null), 350);
    }
  };

  const handleDialTouchEnd = () => {
    touchStartYRef.current = null;
    dialMinutesRef.current = null;
    if (drumRollTimeoutRef.current) clearTimeout(drumRollTimeoutRef.current);
    drumRollTimeoutRef.current = setTimeout(() => setIsDrumRolling(false), 900);
  };

  const handleWhiteNoiseChange = (mode) => {
    setWhiteNoise(mode);
    soundEngine.setWhiteNoise(mode);
  };

  const toggleBrowserFullscreen = () => {
    const next = !isFlipClockFullscreen;
    setIsFlipClockFullscreen(next);
    if (next) {
      if (!(Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android')) document.documentElement.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
      setIsFullscreen(false);
    }
  };

  const handleConfirmStopPomodoro = () => {
    // Ignore a stale or repeated confirmation after a cycle has already ended.
    if (timerStatusRef.current === 'idle') {
      setIsStopConfirmOpen(false);
      return;
    }
    if (timerStatusRef.current === 'running' || timerStatusRef.current === 'break') setTimerStatus('paused');
    const elapsedMins = timerMode === 'countdown'
      ? (clockRef.current.duration - secondsLeftRef.current) / 60
      : stopwatchRef.current / 60;
    if (clockRef.current.phase !== 'break') completePomodoroSession(nativeAndroidFocus&&clockRef.current.attribution?.taskId?elapsedMins:Math.floor(elapsedMins), true, clockRef.current.lastActiveEnd ?? Date.now());
    setTimerStatus('idle');
    secondsLeftRef.current = settings.pomodoroLength * 60;
    stopwatchRef.current = 0;
    setSecondsLeft(secondsLeftRef.current);
    setElapsedStopwatchSecs(0);
    setIsStopConfirmOpen(false);
  };

  // Stop an attributed session if its task becomes unavailable, without stopping deliberate Free Focus.
  const stopFocusForTask = (taskId) => {
    if (clockRef.current.attribution?.taskId === taskId && timerStatusRef.current !== 'idle') handleConfirmStopPomodoro();
    if (selectedTaskId === taskId) setSelectedTaskId('');
  };
  useEffect(()=>{
    if (!nativeAndroidFocus) return;
    const id=clockRef.current.attribution?.taskId;
    if (id && timerStatusRef.current!=='idle' && !isFocusTaskAvailable(id,tasks,projects)) {
      handleConfirmStopPomodoro();
      setSelectedTaskId('');
    } else if (selectedTaskId && !isFocusTaskAvailable(selectedTaskId,tasks,projects)) setSelectedTaskId('');
  },[tasks,projects,selectedTaskId,nativeAndroidFocus,timerStatus]);

  const selectTaskForFocus = (task) => {
    if (!isFocusTaskAvailable(task.id,tasks,projects)) return;
    setSelectedTaskId(task.id);
    if (nativeAndroidFocus && timerStatusRef.current==='idle') {
      const seconds=taskCountdownSeconds(task,settings.pomodoroLength,taskRecordedMinutes.get(task.id)||0);
      const minutes=Math.ceil(seconds/60);
      setSettings(prev=>({...prev,pomodoroLength:minutes}));
      secondsLeftRef.current=seconds;setSecondsLeft(seconds);
    }
  };

  const startSelectedFocus = () => {
    soundEngine.init();
    if (nativeAndroidFocus && selectedTaskId && timerMode==='countdown' && timerStatusRef.current==='idle') {
      if(!isFocusTaskAvailable(selectedTaskId,tasks,projects)){setSelectedTaskId('');showToast('Select an available task first');return;}
      // Preserve the existing estimate on resume; only explicit timer changes set a new estimate.
    }
    setTimerStatus('running');
  };

  const openTimerModeDialog = () => {
    setPendingTimerMode(timerMode);
    setIsTimerModeModalOpen(true);
  };

  const handleApplyTimerMode = () => {
    if(nativeAndroidFocus && timerStatusRef.current!=='idle'){showToast('Stop the current session before changing timer mode');return;}
    setTimerMode(pendingTimerMode);
    setTimerStatus('idle');
    setSecondsLeft(settings.pomodoroLength * 60);
    setElapsedStopwatchSecs(0);
    setIsTimerModeModalOpen(false);
  };

  // ============================================================================
  // 8. PER-TAB DATE / WEEK NAVIGATION & FILTERED TASK / STATS MEMOS
  // ============================================================================
  const tomorrowStr = getDateStr(1);
  const activeTabOffset = tabOffsets[activeFilter] || 0;
  const isWeekTab = !searchQuery.trim() && activeFilter === 'week';
  const isTomorrowTab = !searchQuery.trim() && activeFilter === 'tomorrow';
  const isPlannedTab = !searchQuery.trim() && activeFilter === 'planned';
  const isFuturePlannerTab = isTomorrowTab || isPlannedTab;

  const weekTabRange = useMemo(() => {
    const monthShort = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    const fmtYMD = (dt) =>
      `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
        dt.getDate()
      ).padStart(2, '0')}`;

    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const dow = (now.getDay() + 6) % 7;
    const wkStart = new Date(now);
    wkStart.setDate(now.getDate() - dow - activeTabOffset * 7);
    const wkEnd = new Date(wkStart);
    wkEnd.setDate(wkStart.getDate() + 6);

    const startStr = fmtYMD(wkStart);
    const endStr = fmtYMD(wkEnd);
    const label =
      activeTabOffset === 0
        ? 'This Week'
        : `${wkStart.getDate()} ${monthShort[wkStart.getMonth()]} - ${wkEnd.getDate()} ${monthShort[wkEnd.getMonth()]}`;

    return { startStr, endStr, label };
  }, [activeTabOffset]);

  const selectedWorkspaceDateStr = getDateStr(-activeTabOffset);
  const currentWeekDays = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const currentDay = today.getDay();
    const diffToMonday = (currentDay + 6) % 7;
    const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - diffToMonday);

    const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + index);
      const dayOfWeek = date.getDay();
      const dayNum = date.getDate();
      const monthStr = monthNames[date.getMonth()];
      const dayStr = weekdayNames[dayOfWeek];
      const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      return {
        day: dayOfWeek,
        dateStr,
        dayNum,
        dayStr,
        monthStr,
        label: `${dayStr} — ${dayNum} ${monthStr}`,
        isToday: dateStr === todayStr,
      };
    });
  }, [todayStr]);
  const tomorrowTargetDateStr = getDateStr(1 + (futureTabOffsets.tomorrow || 0));
  const plannedTargetDateStr = getDateStr(futureTabOffsets.planned || 0);

  const targetDateStr = isTomorrowTab
    ? tomorrowTargetDateStr
    : isPlannedTab
    ? plannedTargetDateStr
    : selectedWorkspaceDateStr;

  const isHistoricalReadOnly =
    !searchQuery.trim() &&
    !isFuturePlannerTab &&
    (isWeekTab ? activeTabOffset > 0 : activeTabOffset > 0);

  const activeTabGoalHours = useMemo(() => {
    if (activeFilter === 'today') {
      return dateGoals[selectedWorkspaceDateStr] ?? settings.dailyGoalHours;
    }
    if (activeFilter.startsWith('proj-')) {
      const projectDateKey = `${activeFilter}:${selectedWorkspaceDateStr}`;
      return dateGoals[projectDateKey] ?? tabGoals[activeFilter] ?? 4;
    }
    return settings.dailyGoalHours;
  }, [
    activeFilter,
    dateGoals,
    selectedWorkspaceDateStr,
    tabGoals,
    settings.dailyGoalHours,
  ]);

  const formatShortDateLabel = useCallback((dateStr) => {
    if (!dateStr || typeof dateStr !== 'string') return '';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const [year, month, day] = parts;
    const monthNames = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    const monthIdx = parseInt(month, 10) - 1;
    const mName = monthNames[monthIdx] || month;
    return `${day.padStart(2, '0')}-${mName}-${year.slice(-2)}`;
  }, []);

  const getWeekdayTitle = useCallback((dateStr) => {
    if (!dateStr || typeof dateStr !== 'string') return '';
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return dateStr;
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-US', { weekday: 'long' });
  }, []);

  const activeViewMeta = useMemo(() => {
    if (searchQuery.trim()) return { title: `Search: "${searchQuery.trim()}"` };
    if (activeFilter === 'today') {
      if (activeTabOffset === 0) return { title: 'Today' };
      if (activeTabOffset === 1) return { title: 'Yesterday' };
      return { title: getWeekdayTitle(selectedWorkspaceDateStr) };
    }
    if (activeFilter === 'tomorrow') {
      if ((futureTabOffsets.tomorrow || 0) === 0) return { title: 'Tomorrow' };
      return { title: getWeekdayTitle(tomorrowTargetDateStr) };
    }
    const smartMap = {
      today: 'Today',
      overdue: 'Overdue',
      tomorrow: 'Tomorrow',
      week: 'This Week',
      next7: 'Next 7 Days',
      highPriority: 'High Priority',
      mediumPriority: 'Medium Priority',
      lowPriority: 'Low Priority',
      planned: 'Planned',
      all: 'All',
      someday: 'Someday',
      completed: 'Completed',
      tasks: 'Productive Task',
    };
    if (smartMap[activeFilter]) return { title: smartMap[activeFilter] };
    const proj = projects.find((p) => p.id === activeFilter);
    return { title: proj ? proj.name : 'Productive Task' };
  }, [
    activeFilter,
    activeTabOffset,
    futureTabOffsets.tomorrow,
    getWeekdayTitle,
    projects,
    searchQuery,
    selectedWorkspaceDateStr,
    tomorrowTargetDateStr,
  ]);

  const filteredTasks = useMemo(() => {
    let list = tasks.filter((t) => !t.archived);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((t) => t.title.toLowerCase().includes(q));
    } else if (activeFilter === 'today') {
      if (activeTabOffset === 0) {
        list = list.filter(
          (t) =>
            t.dueDate === todayStr ||
            (t.completed && t.completedDate === todayStr)
        );
      } else {
        const sessionTaskIds = new Set(
          validSessions
            .filter((s) => s.date === selectedWorkspaceDateStr && s.taskId)
            .map((s) => s.taskId)
        );
        list = list.filter(
          (t) =>
            t.dueDate === selectedWorkspaceDateStr ||
            t.completedDate === selectedWorkspaceDateStr ||
            sessionTaskIds.has(t.id)
        );
      }
    } else if (activeFilter === 'overdue') {
      list = list.filter((t) => !t.completed && t.dueDate && t.dueDate < todayStr);
    } else if (activeFilter === 'tomorrow') {
      list = list.filter((t) => t.dueDate === tomorrowTargetDateStr);
    } else if (activeFilter === 'week') {
      const weekSessionTaskIds = new Set(
        validSessions
          .filter(
            (s) =>
              s.date >= weekTabRange.startStr &&
              s.date <= weekTabRange.endStr &&
              s.taskId
          )
          .map((s) => s.taskId)
      );
      list = list.filter(
        (t) =>
          (t.dueDate &&
            t.dueDate >= weekTabRange.startStr &&
            t.dueDate <= weekTabRange.endStr) ||
          (t.completedDate &&
            t.completedDate >= weekTabRange.startStr &&
            t.completedDate <= weekTabRange.endStr) ||
          weekSessionTaskIds.has(t.id)
      );
    } else if (activeFilter === 'next7') {
      list = list.filter(
        (t) => t.dueDate && t.dueDate >= todayStr && t.dueDate <= weekEndStr
      );
    } else if (activeFilter === 'planned') {
      list = list.filter((t) => Boolean(t.dueDate) && t.dueDate >= plannedTargetDateStr);
    } else if (activeFilter === 'someday') {
      list = list.filter((t) => !t.dueDate);
    } else if (activeFilter === 'highPriority') {
      list = list.filter((t) => t.estPomodoros >= 3);
    } else if (activeFilter === 'mediumPriority') {
      list = list.filter((t) => t.estPomodoros === 2);
    } else if (activeFilter === 'lowPriority') {
      list = list.filter((t) => t.estPomodoros <= 1);
    } else if (activeFilter === 'tasks') {
      list = list.filter(isProductiveTask);
    } else if (activeFilter === 'completed') {
      list = list.filter((t) => t.completed);
    } else if (activeFilter.startsWith('proj-')) {
      const childProjIds = projects
        .filter((p) => p.parentId === activeFilter)
        .map((p) => p.id);
      const validIds = new Set([activeFilter, ...childProjIds]);
      const projSessionTaskIds = new Set(
        validSessions
          .filter((s) => s.date === selectedWorkspaceDateStr && s.taskId)
          .map((s) => s.taskId)
      );
      list = list.filter(
        (t) =>
          validIds.has(t.projectId) &&
          (t.dueDate === selectedWorkspaceDateStr ||
            t.completedDate === selectedWorkspaceDateStr ||
            projSessionTaskIds.has(t.id))
      );
    }

    return list;
  }, [
    tasks,
    projects,
    validSessions,
    activeFilter,
    activeTabOffset,
    selectedWorkspaceDateStr,
    tomorrowTargetDateStr,
    plannedTargetDateStr,
    weekTabRange,
    searchQuery,
    todayStr,
    weekEndStr,
  ]);

  const activeTasks = useMemo(
    () => filteredTasks.filter((t) => !t.completed),
    [filteredTasks]
  );

  const completedTasks = useMemo(
    () => filteredTasks.filter((t) => t.completed),
    [filteredTasks]
  );

  const sidebarCounts = useMemo(() => {
    const incomplete = tasks.filter((t) => !t.completed && !t.archived);
    const todayTasks = incomplete.filter((t) => t.dueDate === todayStr);
    const productiveTasks = incomplete.filter(isProductiveTask);
    const weekTasks = incomplete.filter(
      (t) => t.dueDate && t.dueDate >= todayStr && t.dueDate <= weekEndStr
    );
    return {
      today: {
        count: todayTasks.length,
        mins: todayTasks.reduce(
          (acc, t) =>
            acc +
             (nativeAndroidFocus ? Math.ceil(taskProgressFor(t).remaining) : Math.max(0, t.estPomodoros - t.completedPomodoros) * settings.pomodoroLength),
          0
        ),
      },
      week: {
        count: weekTasks.length,
        mins: weekTasks.reduce(
          (acc, t) =>
            acc +
             (nativeAndroidFocus ? Math.ceil(taskProgressFor(t).remaining) : Math.max(0, t.estPomodoros - t.completedPomodoros) * settings.pomodoroLength),
          0
        ),
      },
      all: {
        count: productiveTasks.length,
        mins: productiveTasks.reduce(
          (acc, t) =>
            acc +
             (nativeAndroidFocus ? Math.ceil(taskProgressFor(t).remaining) : Math.max(0, t.estPomodoros - t.completedPomodoros) * settings.pomodoroLength),
          0
        ),
      },
    };
  }, [tasks, todayStr, weekEndStr, settings.pomodoroLength, nativeAndroidFocus, taskProgressFor]);

  const workspaceStats = useMemo(() => {
    const isProjectTab = !searchQuery.trim() && activeFilter.startsWith('proj-');
    const projectScopeIds = isProjectTab
      ? new Set([
          activeFilter,
          ...projects.filter((p) => p.parentId === activeFilter).map((p) => p.id),
        ])
      : null;

    const kpiSourceTasks = isProjectTab
      ? tasks.filter((t) => !t.archived && projectScopeIds.has(t.projectId))
      : null;
    const kpiActiveTasks = isProjectTab
      ? kpiSourceTasks.filter((t) => !t.completed)
      : activeTasks;
    const kpiCompletedTasks = isProjectTab
      ? kpiSourceTasks.filter((t) => t.completed)
      : completedTasks;

    const estimatedMins = kpiActiveTasks.reduce(
      (acc, t) =>
        acc +
         (nativeAndroidFocus ? Math.ceil(taskProgressFor(t).remaining) : Math.max(0, t.estPomodoros - t.completedPomodoros) * settings.pomodoroLength),
      0
    );
    const toCompleteCount = kpiActiveTasks.length;

    if (isWeekTab) {
      const weekSessions = validSessions.filter(
        (s) => s.date >= weekTabRange.startStr && s.date <= weekTabRange.endStr
      );
      const weekTotalMins = weekSessions.reduce((acc, s) => acc + s.durationMins, 0);
      const weekAvgDailyMins = Math.round(weekTotalMins / 7);

      const past4Start = getDateStr(-28 - activeTabOffset * 7);
      const past4End = getDateStr(-1 - activeTabOffset * 7);
      const past4Sessions = validSessions.filter(
        (s) => s.date >= past4Start && s.date <= past4End
      );
      const past4AvgDailyMins = Math.round(
        past4Sessions.reduce((acc, s) => acc + s.durationMins, 0) / 28
      );
      const baselineDailyMins = Math.max(
        past4AvgDailyMins,
        Math.max(1, settings.dailyGoalHours) * 60
      );

      return {
        estimatedMins,
        toCompleteCount,
        elapsedMins: weekTotalMins,
        completedCount: completedTasks.length,
        selectedDayFocusMins: weekTotalMins,
        weekAvgDailyMins,
        weekBaselineDailyMins: baselineDailyMins,
      };
    }

    const selectedDayFocusMins = validSessions
      .filter((s) => {
        if (s.date !== targetDateStr) return false;
        if (isProjectTab) return projectScopeIds.has(s.projectId);
        if (activeFilter === 'tasks') return isProductiveSession(s);
        return true;
      })
      .reduce((acc, s) => acc + s.durationMins, 0);

    const elapsedMins =
      activeFilter === 'today'
        ? selectedDayFocusMins
        : activeFilter === 'tasks'
        ? validSessions.filter(isProductiveSession).reduce((acc, s) => acc + Number(s.durationMins), 0)
        : isProjectTab
        ? validSessions
            .filter((s) => projectScopeIds.has(s.projectId))
            .reduce((acc, s) => acc + s.durationMins, 0)
        : Math.max(
            selectedDayFocusMins,
            filteredTasks.reduce((acc, t) => acc + t.completedPomodoros * 25, 0)
          );

    return {
      estimatedMins,
      toCompleteCount,
      elapsedMins,
      completedCount: kpiCompletedTasks.length,
      selectedDayFocusMins,
      weekAvgDailyMins: 0,
      weekBaselineDailyMins: 0,
    };
  }, [
    tasks,
    activeTasks,
    completedTasks,
    filteredTasks,
    projects,
    validSessions,
    activeFilter,
    activeTabOffset,
    searchQuery,
    isWeekTab,
    weekTabRange,
    targetDateStr,
    settings.pomodoroLength,
    settings.dailyGoalHours,
    nativeAndroidFocus, taskProgressFor,
  ]);

  const reportStats = useMemo(() => {
    const todaySessions = validSessions.filter((s) => s.date === todayStr);
    const todayFocusMins = todaySessions.reduce((acc, s) => acc + s.durationMins, 0);

    const weekStartStr = mondayOf(todayStr);
    const weekSessions = validSessions.filter(
      (s) => s.date >= weekStartStr && s.date <= todayStr
    );
    const weekFocusMins = weekSessions.reduce((acc, s) => acc + s.durationMins, 0);

    const totalFocusMins = validSessions.reduce((acc, s) => acc + Number(s.durationMins), 0);
    const productiveMins = validSessions.filter(isProductiveSession).reduce((acc, s) => acc + Number(s.durationMins), 0);

    const activeCompletedToday = tasks.filter(
      (t) => t.completed && (t.completedDate || todayStr) === todayStr
    ).length;
    const deletedCompletedToday = (deletedHistory.tasks || []).filter(
      (t) => t.completed && (t.completedDate || todayStr) === todayStr
    ).length;
    const todayCompletedTasks = activeCompletedToday + deletedCompletedToday;

    const activeCompletedWeek = tasks.filter((t) => {
      if (!t.completed) return false;
      const cDate = t.completedDate || todayStr;
      return cDate >= weekStartStr && cDate <= todayStr;
    }).length;
    const deletedCompletedWeek = (deletedHistory.tasks || []).filter((t) => {
      if (!t.completed) return false;
      const cDate = t.completedDate || todayStr;
      return cDate >= weekStartStr && cDate <= todayStr;
    }).length;
    const weekCompletedTasks = activeCompletedWeek + deletedCompletedWeek;

    const distMap = {};
    validSessions.forEach((s) => {
      const id = sessionCategory(s);
      if (!distMap[id]) {
        const proj = projects.find((p) => p.id === id) || (deletedHistory.projects || []).find((p) => p.id === id);
        distMap[id] = {
          id,
          name: categoryName(id) || proj?.name || s.projectName || 'Unknown project',
          color: id === 'free-focus' ? '#94a3b8' : proj?.color || s.projectColor || '#3b82f6',
          mins: 0,
        };
      }
      distMap[id].mins += Number(s.durationMins);
    });
    const projectDistribution = Object.values(distMap).sort((a, b) => b.mins - a.mins);

    const totalDistMins = projectDistribution.reduce((acc, p) => acc + p.mins, 0);

    return {
      todaySessions,
      todayFocusMins,
      weekFocusMins,
      totalFocusMins,
      todayCompletedTasks,
      weekCompletedTasks,
      productiveMins,
      projectDistribution,
      totalDistMins,
    };
  }, [validSessions, tasks, deletedHistory, projects, todayStr]);

  const currentActiveTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) || null,
    [tasks, selectedTaskId]
  );

  // ============================================================================
  // TASK, PROJECT, TAG & FOLDER CRUD HANDLERS
  // ============================================================================
  const handleAddTask = (e) => {
    if (e) e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;

    const targetProjectId = activeFilter.startsWith('proj-')
      ? activeFilter
      : activeFilter === 'tasks' || !projects.some(p => p.id === newTaskProjectId && !p.archived)
      ? ''
      : newTaskProjectId;

    const dueDate =
      newTaskDue === 'calendar' && newTaskCustomDate
        ? newTaskCustomDate
        : isFuturePlannerTab
        ? newTaskCustomDate ||
          (isTomorrowTab
            ? tomorrowTargetDateStr
            : isWeekTab
            ? weekTabRange.startStr
            : plannedTargetDateStr)
        : newTaskDue === 'today'
        ? todayStr
        : newTaskDue === 'week'
        ? (newTaskCustomDate && newTaskCustomDate >= todayStr && currentWeekDays.some(day => day.dateStr === newTaskCustomDate) ? newTaskCustomDate : currentWeekDays[6].dateStr)
        : '';

    const hasReminder = newTaskReminderType !== 'none' && Boolean(newTaskReminderTime);

    const newTask = {
      id: `t-${Date.now()}`,
      title: trimmed,
      projectId: targetProjectId,
      estPomodoros: nativeAndroidFocus ? 1 : newTaskPomodoros,
      ...(nativeAndroidFocus?{estimateMinutes:normalizeTaskEstimate(settings.pomodoroLength)}:{}),
      completedPomodoros: 0,
      completed: false,
      createdAt: todayStr,
      createdTimestamp: new Date().toISOString(),
      notes: [],
      dueDate,
      completedDate: null,
      reminderType: newTaskReminderType,
      reminderSchedule: newTaskReminderSchedule,
      reminderWeekdays: newTaskReminderWeekdays,
      reminderDate: newTaskReminderDate,
      reminderTime: hasReminder ? newTaskReminderTime : '',
      reminderAlarm: newTaskReminderType === 'alarm' || newTaskReminderAlarm,
    };

    setTasks((prev) => (settings.addTasksOnTop ? [newTask, ...prev] : [...prev, newTask]));
    updateCurrentDraft({
      title: '',
      reminderTime: '',
      reminderType: 'none',
      reminderSchedule: 'always',
      reminderWeekdays: [],
      reminderDate: '',
    });
    setTaskbarPopoverMode(null);
    const projObj = targetProjectId ? projects.find((p) => p.id === targetProjectId) : null;
    showToast(
      hasReminder
        ? `Scheduled "${trimmed}"${projObj ? ` (${projObj.name})` : ''} • ${newTaskReminderType === 'alarm' ? 'Alarm' : 'Reminder'} at ${newTaskReminderTime}`
        : projObj
        ? `Added "${trimmed}" to ${projObj.name}`
        : `Added task "${trimmed}"`
    );
  };

  const handleToggleTaskComplete = (taskId) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    if (!targetTask) return;

    const wasCompleted = !targetTask.completed;
    if(nativeAndroidFocus && wasCompleted) stopFocusForTask(taskId);

    setTasks((prev) =>
      prev.map((t) => t.id === taskId
        ? {
            ...t,
            completed: wasCompleted,
            completedDate: wasCompleted ? getDateStr(0) : null,
            completedTimestamp: wasCompleted ? new Date().toISOString() : null,
            completedPomodoros:
              wasCompleted && t.completedPomodoros === 0 && t.estPomodoros > 0
                ? t.estPomodoros
                : t.completedPomodoros,
          }
        : t
      )
    );

    if (wasCompleted) {
      if (settings.playCompletionSound) {
        soundEngine.playTaskComplete();
      }
      if (!nativeAndroidFocus && selectedTaskId === taskId) {
        const nextCandidate = tasks.find((t) => t.id !== taskId && !t.completed);
        setSelectedTaskId(nextCandidate ? nextCandidate.id : '');
      }
      showToast(`Completed "${targetTask.title}"`);
    }
  };

  // Native foreground notification mirrors the same task clock; actions reconcile exact elapsed seconds.
  const nativeActionHandler=useRef(null);
  const lastNativeAction=useRef('');
  const notificationPermissionAsked=useRef(false);
  const nativeNoticeError=useRef(false);
  const nativeNotificationKey=notificationSessionKey(clockRef.current);
  nativeActionHandler.current=async event=>{
    if(!event||lastNativeAction.current===event.id)return;
    lastNativeAction.current=event.id;
    const clock=clockRef.current;
    if(validFocusAction(event,clock,timerStatusRef.current)){
      const e=timerMode==='countdown'||clock.phase==='break'?Math.min(clock.duration,Math.floor(event.elapsed)):Math.floor(event.elapsed);
      if(timerMode==='stopwatch'&&clock.phase==='running'){stopwatchRef.current=e;setElapsedStopwatchSecs(e);}
      else{secondsLeftRef.current=Math.max(0,clock.duration-e);setSecondsLeft(secondsLeftRef.current);}
      clock.anchor=null;
      clock.lastActiveEnd=event.at||Date.now();
      if(event.action==='resume'||event.action==='elapsed'){
        const status=clock.phase==='break'?'break':'running';
        clock.anchor=event.action==='resume'?(event.at||Date.now()):Date.now();
        clock.lastActiveEnd=null;
        timerStatusRef.current=status;setTimerStatusState(status);
      }else{
        timerStatusRef.current='paused';setTimerStatusState('paused');
        if(event.action==='complete'){
          const id=clock.phase==='running'?clock.attribution?.taskId:null;
          handleConfirmStopPomodoro();
          if(id&&tasks.some(t=>t.id===id&&!t.completed))handleToggleTaskComplete(id);
        }
      }
    }
    await FocusTimer.acknowledge({id:event.id}).catch(()=>{});
  };
  useEffect(()=>{
    if(!nativeAndroidFocus)return;
    let disposed=false,listener;
    const receive=e=>{if(!disposed)nativeActionHandler.current?.(e);};
    const pull=()=>FocusTimer.pendingAction().then(r=>receive(r?.event)).catch(()=>{});
    FocusTimer.addListener('action',receive).then(l=>{if(disposed)l.remove();else listener=l;}).catch(()=>{});
    document.addEventListener('visibilitychange',pull);
    window.addEventListener('focus',pull);
    pull();
    return()=>{disposed=true;listener?.remove();document.removeEventListener('visibilitychange',pull);window.removeEventListener('focus',pull);FocusTimer.stop().catch(()=>{});};
  },[nativeAndroidFocus]);
  useEffect(()=>{
    if(!nativeAndroidFocus)return;
    if(timerStatus==='idle'){FocusTimer.stop().catch(()=>{});return;}
    let cancelled=false;
    const publish=async()=>{
      if(!notificationPermissionAsked.current){
        notificationPermissionAsked.current=true;
        const granted=await checkNotificationPermission()||await requestNotificationPermission();
        if(!cancelled){setReminderPermission(Boolean(granted));if(!granted)showToast('Allow notifications in Android settings to see your focus timer.');}
      }
      if(cancelled||timerStatusRef.current==='idle')return;
      const clock=clockRef.current;
      const task=tasks.find(t=>t.id===clock.attribution?.taskId);
      const project=projects.find(p=>p.id===task?.projectId);
      const recorded=task?taskRecordedMinutes.get(task.id)||0:0;
      const estimate=task?taskProgressFor(task).estimate:0;
      const state=makeFocusNotification({clock,status:timerStatusRef.current,mode:timerMode,secondsLeft:secondsLeftRef.current,stopwatch:stopwatchRef.current,recorded,estimate,task,project});
      try{await FocusTimer.sync({state});}catch(error){if(!nativeNoticeError.current){nativeNoticeError.current=true;showToast('Focus notification unavailable. Check Android notification settings.');}}
    };
    publish();
    return()=>{cancelled=true;};
  },[nativeAndroidFocus,timerStatus,timerMode,nativeNotificationKey,reminderPermission]);
  const handleDeleteTask = (taskId) => {
    if(nativeAndroidFocus) stopFocusForTask(taskId);
    const target = tasks.find((t) => t.id === taskId);
    if (target) {
      const proj = projects.find((p) => p.id === target.projectId);
      const taskMins = validSessions
        .filter((s) => s.taskId === target.id)
        .reduce((acc, s) => acc + s.durationMins, 0);
      setDeletedHistory((prev) => ({
        ...prev,
        tasks: [
          {
            ...target,
            projectName: proj ? proj.name : 'Productive',
            projectColor: proj ? proj.color : '#3b82f6',
            recordedMins: taskMins,
            deletedAt: todayStr,
          },
          ...(prev.tasks || []),
        ],
      }));
    }
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    if (selectedTaskId === taskId) {
      setSelectedTaskId('');
    }
    showToast('Task moved to User History (statistics preserved)');
  };

  const handleLaunchFocusForTask = (task) => {
    if (timerStatusRef.current !== 'idle' && clockRef.current.attribution?.taskId !== task.id) {
      showToast('Stop the current focus session before switching tasks');
      setActiveView('focus');
      return;
    }
    if(nativeAndroidFocus){
      if(timerStatusRef.current==='idle')selectTaskForFocus(task);
      setActiveView('focus');return;
    }
    setSelectedTaskId(task.id);
    setActiveView('focus');
    soundEngine.init();
    setTimerStatus('running', task);
  };

  const handleAddProject = (e) => {
    e.preventDefault();
    const trimmed = newProjectName.trim();
    if (!trimmed) return;
    const now = new Date();
    let startFields;
    if(nativeAndroidFocus){
      try {startFields=projectStartFields(Boolean(newProjectStartDate),newProjectStartDate,newProjectStartTime,now);}
      catch(error){showToast(error.message);return;}
    }else startFields={createdTimestamp:now.toISOString(),startDate:newProjectStartDate||'',startTime:newProjectStartTime||''};
    const newProj = {
      id: `proj-${Date.now()}`,
      name: trimmed,
      color: newProjectColor,
      parentId: newProjectParentId || null,
      ...startFields,
      completed: false,
      reminderTime: startFields.startTime || (newProjectReminderType !== 'none' ? newProjectReminderTime : ''),
      reminderType: newProjectStartDate ? (newProjectReminderType === 'none' ? 'notification' : newProjectReminderType) : newProjectReminderType,
      reminderSchedule: newProjectStartDate ? 'date' : newProjectReminderSchedule,
      reminderWeekdays: newProjectReminderWeekdays,
      reminderDate: newProjectStartDate || newProjectReminderDate,
    };
    setProjects((prev) => [...prev, newProj]);
    if (newProjectParentId) {
      setExpandedProjects((prev) => ({ ...prev, [newProjectParentId]: true }));
    }
    setTabGoals((prev) => ({ ...prev, [newProj.id]: 4 }));
    setTabOffsets((prev) => ({ ...prev, [newProj.id]: 0 }));

    if (assignNewProjectToTask) {
      setNewTaskProjectId(newProj.id);
      const pendingTaskText = newTaskTitle.trim();
      if (pendingTaskText) {
        const dueDate = isFuturePlannerTab
          ? newTaskCustomDate ||
            (isTomorrowTab
              ? tomorrowTargetDateStr
              : isWeekTab
              ? weekTabRange.startStr
              : plannedTargetDateStr)
          : newTaskDue === 'today'
          ? todayStr
          : newTaskDue === 'week'
          ? (newTaskCustomDate && newTaskCustomDate >= todayStr && currentWeekDays.some(day => day.dateStr === newTaskCustomDate) ? newTaskCustomDate : currentWeekDays[6].dateStr)
          : '';
        const hasReminder = newTaskReminderType !== 'none' && Boolean(newTaskReminderTime);
        const autoTask = {
          id: `t-${Date.now() + 1}`,
          title: pendingTaskText,
          projectId: newProj.id,
          estPomodoros: nativeAndroidFocus ? 1 : newTaskPomodoros,
      ...(nativeAndroidFocus?{estimateMinutes:normalizeTaskEstimate(settings.pomodoroLength)}:{}),
          completedPomodoros: 0,
          completed: false,
          createdAt: todayStr,
          createdTimestamp: new Date().toISOString(),
          notes: [],
          dueDate,
          completedDate: null,
          reminderType: newTaskReminderType,
          reminderSchedule: newTaskReminderSchedule,
          reminderWeekdays: newTaskReminderWeekdays,
          reminderDate: newTaskReminderDate,
          reminderTime: hasReminder ? newTaskReminderTime : '',
          reminderAlarm: newTaskReminderType === 'alarm' || newTaskReminderAlarm,
        };
        setTasks((prev) => (settings.addTasksOnTop ? [autoTask, ...prev] : [...prev, autoTask]));
        setNewTaskTitle('');
        setNewTaskReminderTime('');
        setNewTaskReminderType('none');
      }
      setAssignNewProjectToTask(false);
    } else {
      setActiveFilter(newProj.id);
    }

    setNewProjectName('');
    setNewProjectParentId(null);
    setNewProjectReminderTime('');
    setNewProjectReminderType('none');
    setNewProjectReminderSchedule('always');
    setNewProjectReminderWeekdays([]);
    setNewProjectReminderDate('');
    setNewProjectStartDate('');
    setNewProjectStartTime('');
    setIsAddProjectOpen(false);
    showToast(
      assignNewProjectToTask
        ? `Created project "${trimmed}" and linked to task`
        : newProj.startDate
        ? `Created project "${trimmed}" scheduled for ${newProj.startDate}`
        : newProj.reminderTime
        ? `Created ${newProj.parentId ? 'sub-project' : 'project'} "${trimmed}" with reminder at ${newProj.reminderTime}`
        : `Created ${newProj.parentId ? 'sub-project' : 'project'} "${trimmed}"`
    );
  };

  const handleSaveEditProject = (e) => {
    e.preventDefault();
    if (!editingProject) return;

    const trimmed = editingProject.name.trim();
    if (!trimmed) return;

    const originalProject=projects.find(p=>p.id===editingProject.id);
    if(nativeAndroidFocus&&editingProject.startDate&&(editingProject.startDate!==originalProject?.startDate||editingProject.startTime!==originalProject?.startTime)&&!validFutureStart(editingProject.startDate,editingProject.startTime)){showToast('Choose a future start date and time.');return;}
    const updatedProject = {
      ...editingProject,
      name: trimmed,
      startDate: editingProject.startDate || '',
      startTime: editingProject.startTime || '',
      reminderTime:
        editingProject.startTime ||
        (editingProject.reminderType !== 'none'
          ? editingProject.reminderTime || ''
          : ''),
      reminderDate: editingProject.startDate || editingProject.reminderDate || '',
      reminderSchedule: editingProject.startDate ? 'date' : (editingProject.reminderSchedule || 'always'),
    };

    setProjects((prev) =>
      prev.map((project) =>
        project.id === editingProject.id ? updatedProject : project
      )
    );

    setEditingProject(null);
    showToast(`Project "${trimmed}" updated`);
  };

  const handleClearProjectSchedule = (projId) => {
    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== projId) return p;
        return {
          ...p,
          startDate: '',
          startTime: '',
          reminderDate: '',
          reminderTime: '',
          reminderType: 'none',
        };
      })
    );
    showToast('Project schedule removed');
  };
  const handleConfirmToggleProjectActive = () => {
    if (!projectStatusConfirm) return;
    const { id, name, nextInactive } = projectStatusConfirm;
    setProjects((prev) =>
      prev.map((p) => (p.id === id ? { ...p, inactive: nextInactive } : p))
    );
    setProjectStatusConfirm(null);
    showToast(
      nextInactive
        ? `Project "${name}" set to Inactive (still visible in Project menu)`
        : `Project "${name}" is now Active`
    );
  };

  const handleArchiveProject = (proj) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === proj.id ? { ...p, archived: true } : p))
    );
    if (activeFilter === proj.id) {
      setActiveFilter('today');
    }
    setProjectMenuId(null);
    showToast(`Archived project "${proj.name}"`);
  };

  const handleRestoreProject = (projId) => {
    const target = projects.find((p) => p.id === projId);
    setProjects((prev) =>
      prev.map((p) => (p.id === projId ? { ...p, archived: false } : p))
    );
    if (target) {
      showToast(`Restored project "${target.name}"`);
    }
  };

  const handleArchiveTask = (task) => {
    if(nativeAndroidFocus) stopFocusForTask(task.id);
    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id ? { ...t, archived: true, archivedAt: todayStr } : t
      )
    );
    if (selectedTaskId === task.id) {
      setSelectedTaskId('');
    }
    setTaskMenuId(null);
    showToast(`Archived task "${task.title}" (statistics preserved)`);
  };

  const handleRestoreTask = (taskId) => {
    const target = tasks.find((t) => t.id === taskId);
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, archived: false } : t))
    );
    if (target) {
      showToast(`Restored task "${target.title}"`);
    }
  };

  const handleToggleProjectComplete = (proj) => {
    const nextState = !proj.completed;
    setProjects((prev) =>
      prev.map((p) => (p.id === proj.id ? { ...p, completed: nextState } : p))
    );
    setTasks((prev) =>
      prev.map((t) =>
        t.projectId === proj.id
          ? {
              ...t,
              completed: nextState,
              completedDate: nextState ? t.completedDate || getDateStr(0) : null,
              completedTimestamp: nextState ? (t.completed ? t.completedTimestamp || null : new Date().toISOString()) : null,
            }
          : t
      )
    );
    setProjectMenuId(null);
    showToast(nextState ? `Completed project "${proj.name}"` : `Reopened "${proj.name}"`);
  };

  const handleConfirmDeleteProject = () => {
    if (!deletingProject) return;
    const childIds = projects
      .filter((p) => p.parentId === deletingProject.id)
      .map((p) => p.id);
    const allDeletingIds = new Set([deletingProject.id, ...childIds]);
    const targetProj = projects.find((p) => p.id === deletingProject.id);
    const projTasks = tasks.filter((t) => allDeletingIds.has(t.projectId));
    const projMins = validSessions
      .filter((s) => allDeletingIds.has(s.projectId))
      .reduce((acc, s) => acc + s.durationMins, 0);

    if (targetProj) {
      setDeletedHistory((prev) => ({
        projects: [
          {
            ...targetProj,
            recordedMins: projMins,
            taskCount: projTasks.length,
            deletedAt: todayStr,
          },
          ...(prev.projects || []),
        ],
        tasks: [
          ...projTasks.map((t) => ({
            ...t,
            projectName: targetProj.name,
            projectColor: targetProj.color,
            recordedMins: validSessions
              .filter((s) => s.taskId === t.id)
              .reduce((acc, s) => acc + s.durationMins, 0),
            deletedAt: todayStr,
          })),
          ...(prev.tasks || []),
        ],
      }));
    }

    setProjects((prev) => prev.filter((p) => !allDeletingIds.has(p.id)));
    setTasks((prev) => prev.filter((t) => !allDeletingIds.has(t.projectId)));
    if (allDeletingIds.has(activeFilter)) {
      setActiveFilter('today');
    }
    showToast(`Project "${deletingProject.name}" moved to User History (statistics preserved)`);
    setDeletingProject(null);
  };

  const handleAddTag = (e) => {
    e.preventDefault();
    const trimmed = newTagName.trim();
    if (!trimmed) return;
    setTags((prev) => [...prev, { id: `tag-${Date.now()}`, name: trimmed }]);
    setNewTagName('');
    setIsAddTagOpen(false);
    showToast(`Added tag #${trimmed}`);
  };

  const handleAddFolder = (e) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    setFolders((prev) => [...prev, { id: `folder-${Date.now()}`, name: trimmed }]);
    setNewFolderName('');
    setIsAddFolderOpen(false);
    showToast(`Created folder "${trimmed}"`);
  };

  const buildBackupPayload = () => backupEnvelope(syncSnapshot);
  const restoreRecoveryKey = userStorageKey('ftd_before_restore_v3');

  const downloadBackup = (payload, filename) => {
    try {
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    } catch (e) {
      showToast('Could not download the backup. Please try again.');
      return false;
    }
  };

  const handleExportBackup = () => {
    const downloaded = downloadBackup(
      JSON.stringify(buildBackupPayload(), null, 2),
      `focus-todo-backup-${todayStr}.json`
    );
    if (downloaded) showToast('Complete backup JSON downloaded');
  };

  const handleImportBackup = (e) => {
    const file = e.target.files?.[0];
    // Allow the same file to be selected again after a cancelled or failed restore.
    e.target.value = '';
    if (!file) return;

    if (file.size > 25 * 1024 * 1024) {
      showToast('Backup is too large to restore in this browser.');
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => showToast('Could not read that backup file.');
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const restored = parseBackup(parsed, DEFAULT_SETTINGS);

        const summary = `${restored.projects.length} projects, ${restored.tasks.length} tasks, and ${restored.sessions.length} focus sessions`;
        setPendingBackupRestore({
          restored,
          summary,
          fileName: file.name,
        });
      } catch (error) {
        showToast('This is not a valid Focus Pro Personal Edition backup file.');
      }
    };
    reader.readAsText(file);
  };

  const confirmBackupRestore = () => {
    if (!pendingBackupRestore) return;
    const { restored, summary } = pendingBackupRestore;
    try {
      saveRecovery(localStorage, restoreRecoveryKey, syncSnapshot);
    } catch {
      showToast('Restore blocked: could not save a local recovery copy. Free storage and try again.');
      return;
    }
    downloadBackup(
      JSON.stringify(buildBackupPayload(), null, 2),
      `focus-todo-before-restore-${todayStr}.json`
    );

    setTimerStatus('idle');
    setProjects(restored.projects);
    setTasks(restored.tasks);
    setSessions(restored.sessions);
    setDeletedHistory(restored.deletedHistory);
    setSettings(prev => normalizeProfileSettings({...restored.settings,username:prev.username,email:prev.email,avatarUrl:prev.avatarUrl,profileOwnerId:prev.profileOwnerId},user));
    setTags(restored.tags);
    setFolders(restored.folders);
    setTabGoals(restored.tabGoals);
    setDateGoals(restored.dateGoals);
    setSelectedTaskId('');
    setActiveFilter('today');
    setPendingBackupRestore(null);
    showToast(`Backup restored: ${summary}`);
  };

  const handleResetDemoData = () => {
    try { saveRecovery(localStorage, restoreRecoveryKey, syncSnapshot); }
    catch { showToast('Reset blocked: could not save a recovery copy.'); return; }
    setTimerStatus('idle');
    secondsLeftRef.current = DEFAULT_SETTINGS.pomodoroLength * 60;
    stopwatchRef.current = 0;
    setSecondsLeft(secondsLeftRef.current);
    setElapsedStopwatchSecs(0);
    setProjects(INITIAL_PROJECTS);
    setTasks(createInitialTasks());
    setSessions(createInitialSessions());
    setDeletedHistory({ projects: [], tasks: [] });
    setSettings(prev => normalizeProfileSettings({...DEFAULT_SETTINGS,username:prev.username,email:prev.email,avatarUrl:prev.avatarUrl,profileOwnerId:prev.profileOwnerId},user));
    setTags([]);
    setFolders([]);
    setTabGoals({});
    setDateGoals({});
    setSelectedTaskId('');
    setActiveFilter('today');
    try {
      localStorage.removeItem(userStorageKey('ftd_projects_v2'));
      localStorage.removeItem(userStorageKey('ftd_tasks_v2'));
      localStorage.removeItem(userStorageKey('ftd_sessions_v2'));
      localStorage.removeItem(userStorageKey('ftd_settings_v2'));
      localStorage.removeItem(userStorageKey('ftd_deleted_history_v2'));

      localStorage.removeItem(userStorageKey('ftd_tags_v2'));
      localStorage.removeItem(userStorageKey('ftd_folders_v2'));
      localStorage.removeItem(userStorageKey('ftd_tab_goals_v2'));
      localStorage.removeItem(userStorageKey('ftd_date_goals_v2'));
    } catch (e) {}
    showToast('All user data reset to a clean slate');
  };

  const interfaceAppearance = useInterfaceAppearance(settings);
  useEffect(() => {
    document.documentElement.style.setProperty('--root-ap-scale', String(interfaceAppearance.config.size / 16));
    return () => document.documentElement.style.removeProperty('--root-ap-scale');
  }, [interfaceAppearance.config.size]);
  const isAmoled = interfaceAppearance.config.preset === 'amoled' && interfaceAppearance.mode === 'dark';

  // ============================================================================
  // 9. RENDER: FULLSCREEN FOCUS TIMER VIEW
  // ============================================================================
  const renderFocusRightPanel = (open,close) => {
    const todayFocusFormatted = formatHoursMins(reportStats.todayFocusMins);
    const focusSidebarTasks = tasks.filter(
      (t) => t.dueDate === todayStr || t.projectId === 'proj-pe' || t.id === selectedTaskId
    );

    return (
      <>
        {/* Right Focus Sidebar Drawer */}
        {nativeAndroidFocus && (
          <button type="button" className="ftd-focus-right-scrim" data-scrim-open={open} inert={!open} aria-hidden={!open} aria-label="Close focus right panel" onClick={() => close()} />
        )}
        <div aria-label="Focus right panel" data-right-open={open} inert={!open} className={`ftd-focus-drawer w-full md:w-80 shrink-0 min-h-0 bg-[#141416]/90 backdrop-blur-xl border-t md:border-t-0 md:border-l border-white/10 p-4 flex-col gap-4 max-h-[42vh] md:max-h-none overflow-y-auto ${open ? 'flex' : 'hidden'}`}>
          {(open || nativeAndroidFocus) && (
            <>
              <div className="rounded-xl bg-[#1e1e22]/90 border border-white/5 p-4">
                <div className="flex items-center gap-2 text-xs text-gray-300 font-medium mb-2">
                  <span className="w-1 h-3.5 rounded-full bg-[#ef5350]" />
                  <span>Focus Time of Today</span>
                </div>
                <div className="flex items-baseline gap-1 text-[#ef5350]">
                  <span className="text-3xl font-light">{todayFocusFormatted.h}</span>
                  <span className="text-xs text-gray-400">h</span>
                  <span className="text-3xl font-light ml-1">{todayFocusFormatted.m}</span>
                  <span className="text-xs text-gray-400">m</span>
                </div>
              </div>

              <div className="rounded-xl bg-[#1e1e22]/90 border border-white/5 p-4 flex-1 flex flex-col min-h-[200px]">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 text-xs text-gray-300 font-medium">
                    <span className="w-1 h-3.5 rounded-full bg-[#ef5350]" />
                    <span>Today</span>
                  </div>
                  <span className="text-[11px] text-gray-500">{focusSidebarTasks.length} tasks</span>
                </div>

                <div className="space-y-2 overflow-y-auto pr-1 flex-1">
                  {focusSidebarTasks.map((t) => {
                    const isSelected = t.id === selectedTaskId;
                    return (
                      <div
                        key={t.id}
                        onClick={() => timerStatusRef.current === 'idle' ? selectTaskForFocus(t) : showToast('Stop the current focus session before switching tasks')}
                        className={`p-2.5 rounded-lg border transition cursor-pointer flex items-center justify-between ${
                          isSelected
                            ? 'bg-[#2a2a30] border-[#ef5350]/50'
                            : 'bg-[#252529]/70 border-white/5 hover:bg-[#2a2a2f]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleTaskComplete(t.id);
                            }}
                            className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 transition ${
                              t.completed
                                ? 'bg-emerald-500 text-black'
                                : 'border border-gray-500 hover:border-[#ef5350]'
                            }`}
                          >
                            {t.completed && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleLaunchFocusForTask(t);
                            }}
                            className="w-4 h-4 rounded-full bg-[#ef5350]/20 text-[#ef5350] flex items-center justify-center shrink-0"
                          >
                            <Play className="w-2 h-2 fill-current ml-0.5" />
                          </button>

                          <div className="truncate">
                            <div
                              className={`text-xs truncate ${
                                t.completed ? 'line-through text-gray-500' : 'text-gray-200'
                              }`}
                            >
                              {t.title}
                            </div>
                            <div className="flex items-center gap-1 mt-0.5">
                              {Array.from({
                                length: Math.max(1, Math.min(5, t.estPomodoros)),
                              }).map((_, idx) => (
                                <TomatoIcon
                                  key={idx}
                                  filled={idx < t.completedPomodoros}
                                  size={9}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl bg-[#1e1e22]/90 border border-white/5 p-4">
                <div className="flex items-center gap-2 text-xs text-gray-300 font-medium mb-3">
                  <span className="w-1 h-3.5 rounded-full bg-[#ef5350]" />
                  <span>Today&apos;s Focus Time Records</span>
                </div>
                <div className="relative h-2.5 rounded-full bg-[#2c2c30] overflow-hidden">
                  {reportStats.todaySessions.map((s) => {
                    const leftPct = Math.min(95, Math.max(0, (s.startHour / 24) * 100));
                    const widthPct = Math.max(2.5, ((s.durationMins / 60) / 24) * 100);
                    const proj = projects.find((p) => p.id === s.projectId);
                    return (
                      <div
                        key={s.id}
                        title={`${s.taskTitle} (${s.durationMins}m)`}
                        className="absolute top-0 bottom-0 rounded-xs"
                        style={{
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                          backgroundColor: proj ? proj.color : '#3b82f6',
                        }}
                      />
                    );
                  })}
                </div>
                <div className="flex justify-between text-[10px] text-gray-500 mt-1.5">
                  <span>06:00</span>
                  <span>12:00</span>
                  <span>16:00</span>
                  <span>22:00</span>
                </div>
              </div>
            </>
          )}
        </div>
      </>
    );
  };

  const renderFocusView = () => {
    const displaySecs = timerMode === 'countdown' ? secondsLeft : elapsedStopwatchSecs;
    const totalSecs =
      timerStatus === 'idle' ? Math.max(1, nativeAndroidFocus&&currentActiveTask&&timerMode==='countdown'?secondsLeft:settings.pomodoroLength * 60) : Math.max(1, clockRef.current.duration);
    const progressFraction =
      timerMode === 'countdown'
        ? Math.min(1, Math.max(0, 1 - displaySecs / totalSecs))
        : (displaySecs % 3600) / 3600;

    const totalTicks = 120;
    const activeTicksCount = Math.floor(progressFraction * totalTicks);
    const ticks = Array.from({ length: totalTicks }, (_, i) => i);

    const wallpaperStyles = {
      forest:
        'radial-gradient(circle at 38% 48%, rgba(16, 68, 54, 0.55) 0%, rgba(10, 18, 16, 0.96) 72%), repeating-linear-gradient(115deg, rgba(16, 185, 129, 0.05) 0px, rgba(16, 185, 129, 0.05) 2px, transparent 2px, transparent 18px), linear-gradient(135deg, #071915 0%, #0f1315 100%)',
      ocean:
        'radial-gradient(circle at 65% 25%, rgba(14, 165, 233, 0.42) 0%, rgba(12, 24, 34, 0.94) 68%), linear-gradient(145deg, #083344 0%, #0e7490 48%, #27272a 100%)',
      woods:
        'radial-gradient(circle at 48% 28%, rgba(132, 204, 22, 0.34) 0%, rgba(18, 24, 15, 0.96) 72%), linear-gradient(160deg, #1a2e05 0%, #273912 45%, #111610 100%)',
      fuji:
        'radial-gradient(circle at 50% 25%, rgba(129, 140, 248, 0.38) 0%, rgba(15, 17, 30, 0.96) 74%), linear-gradient(180deg, #1e1b4b 0%, #312e81 45%, #0f172a 100%)',
    };

    const currentMins = Math.max(1, Math.min(480, Math.round(settings.pomodoroLength)));
    const prev3 = currentMins - 3 >= 1 ? `${currentMins - 3}:00` : '';
    const prev2 = currentMins - 2 >= 1 ? `${currentMins - 2}:00` : '';
    const prev1 = currentMins - 1 >= 1 ? `${currentMins - 1}:00` : '';
    const next1 = currentMins + 1 <= 480 ? `${currentMins + 1}:00` : '';
    const next2 = currentMins + 2 <= 480 ? `${currentMins + 2}:00` : '';
    const next3 = currentMins + 3 <= 480 ? `${currentMins + 3}:00` : '';

    return (
      <div
        ref={focusPageRef}
        data-focus-opening={focusOpening}
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget && event.animationName === 'ftd-android-focus-expand') setFocusOpening(false);
        }}
        onPointerDownCapture={() => { if (focusOpening) setFocusOpening(false); }}
        onTouchStart={handleAppSwipeStart}
        onTouchMove={event => { moveAndroidDrawer(event); handleFocusDragMove(event); }}
        onTouchEnd={handleAppSwipeEnd}
        onTouchCancel={() => { appSwipeStartRef.current = null; clearDrawerDrag(); resetFocusDrag(); }}
        data-focus-view="true"
        data-focus-wallpaper={settings.focusWallpaper || 'forest'}
        data-focus-editing-duration={isEditingCustomMins}
        data-focus-drawer-open={isRightPanelOpen}
        className="fixed inset-0 z-50 flex flex-col md:flex-row flex-nowrap text-white overflow-hidden select-none"
        style={{
          background: wallpaperStyles[settings.focusWallpaper] || wallpaperStyles.forest,
        }}
      >
        {/* Left / Center Timer Stage */}
        <div className="ftd-focus-stage flex-1 flex flex-col justify-between p-4 sm:p-6 min-w-0 min-h-0 overflow-y-auto">
          <div className="flex items-center justify-between w-full shrink-0">
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={minimizeFocusAnimated}
                title="Minimize Focus View"
                className="p-2 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 transition"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setIsRightPanelOpen(!isRightPanelOpen)}
              title={isRightPanelOpen ? 'Hide right panel' : 'Show right panel'}
              aria-label={isRightPanelOpen ? 'Hide right panel' : 'Show right panel'}
              aria-expanded={isRightPanelOpen}
              className="p-2 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 transition shrink-0"
            >
              <RightPanelToggleSVG isOpen={isRightPanelOpen} />
            </button>
          </div>

          <div className="ftd-focus-main-content flex flex-col items-center justify-center my-auto py-2 w-full shrink-0">
            {/* Active Task Selector Pill */}
            <div className="ftd-focus-task-pill w-full max-w-md mb-6 px-4 py-2.5 rounded-xl bg-[#1c1c1e]/85 backdrop-blur-md border border-white/10 flex items-center justify-between shadow-xl">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() =>
                    currentActiveTask && handleToggleTaskComplete(currentActiveTask.id)
                  }
                  className="w-4 h-4 rounded-full border border-gray-400 hover:border-[#ef5350] flex items-center justify-center shrink-0 transition"
                >
                  {currentActiveTask?.completed && (
                    <Check className="w-3 h-3 text-[#ef5350]" />
                  )}
                </button>
                <div className="truncate">
                  <div className="ftd-focus-task-label text-xs sm:text-sm font-medium text-gray-100 truncate">
                    {currentActiveTask ? currentActiveTask.title : 'Free Focus Session'}
                  </div>
                  {currentActiveTask && (
                    <div className="flex items-center gap-1 mt-0.5">
                      {Array.from({
                        length: Math.max(
                          1,
                          Math.min(
                            8,
                            Math.max(
                              currentActiveTask.estPomodoros,
                              currentActiveTask.completedPomodoros
                            )
                          )
                        ),
                      }).map((_, i) => (
                        <TomatoIcon
                          key={i}
                          filled={i < currentActiveTask.completedPomodoros}
                          size={11}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
              {currentActiveTask && (
                <button
                  type="button"
                  onClick={() => timerStatusRef.current === 'idle' ? setSelectedTaskId('') : showToast('Stop the current focus session before clearing its task')}
                  className="p-1 text-gray-400 hover:text-white transition"
                  title="Clear task selection"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Radial 120-Tick Pomodoro Dial */}
            <div
              onWheel={handleTimerWheel}
              onTouchStart={handleDialTouchStart}
              onTouchMove={handleDialTouchMove}
              onTouchEnd={handleDialTouchEnd}
              onTouchCancel={handleDialTouchEnd}
              className={`ftd-focus-dial-gesture relative flex items-center justify-center ${
                timerStatus === 'idle' && timerMode === 'countdown'
                  ? 'cursor-ns-resize'
                  : 'cursor-default'
              }`}
            >
              <svg className="ftd-focus-dial w-72 h-72 sm:w-[370px] sm:h-[370px]" viewBox="0 0 360 360">
                <defs>
                  <linearGradient id="topNeedleGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ef5350" stopOpacity="1" />
                    <stop offset="100%" stopColor="#ef5350" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {(timerStatus === 'running' || timerStatus === 'paused') && (
                  <g>
                    <line
                      x1="180"
                      y1="16"
                      x2="180"
                      y2="78"
                      stroke="url(#topNeedleGrad)"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                    />
                  </g>
                )}

                {ticks.map((idx) => {
                  const angle = idx * 3;
                  const isActive = idx <= activeTicksCount;
                  const isTopTick =
                    idx === 0 && (timerStatus === 'running' || timerStatus === 'paused');
                  return (
                    <line
                      key={idx}
                      x1="180"
                      y1="16"
                      x2="180"
                      y2="29"
                      stroke={
                        isTopTick
                          ? '#ef5350'
                          : timerStatus === 'break'
                          ? isActive
                            ? '#22c55e'
                            : 'rgba(255,255,255,0.22)'
                          : isActive && (timerStatus === 'running' || timerStatus === 'paused')
                          ? '#ef5350'
                          : 'rgba(255,255,255,0.34)'
                      }
                      strokeWidth={isTopTick ? '3.5' : '2.4'}
                      strokeLinecap="round"
                      transform={`rotate(${angle} 180 180)`}
                      className="transition-colors duration-200"
                    />
                  );
                })}
              </svg>

              {/* Center Time Display + Drum-Roll Wheel Overlay */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-auto">
                {timerStatus === 'idle' && timerMode === 'countdown' && isDrumRolling && !(Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android' && isEditingCustomMins) ? (
                  <div className="flex flex-col items-center justify-center leading-none select-none">
                    <span className="text-lg sm:text-xl font-extralight text-white/15 tracking-wider h-5">
                      {prev3}
                    </span>
                    <span className="text-2xl sm:text-3xl font-extralight text-white/25 tracking-wider h-7">
                      {prev2}
                    </span>
                    <span className="text-3xl sm:text-4xl font-extralight text-white/45 tracking-wider h-9">
                      {prev1}
                    </span>
                    <span className="text-5xl sm:text-6xl font-light text-white tracking-tight my-1">
                      {formatTimerDisplay(displaySecs)}
                    </span>
                    <span className="text-3xl sm:text-4xl font-extralight text-white/45 tracking-wider h-9">
                      {next1}
                    </span>
                    <span className="text-2xl sm:text-3xl font-extralight text-white/25 tracking-wider h-7">
                      {next2}
                    </span>
                    <span className="text-lg sm:text-xl font-extralight text-white/15 tracking-wider h-5">
                      {next3}
                    </span>
                  </div>
                ) : !nativeAndroidFocus && isEditingCustomMins && timerStatus === 'idle' && timerMode === 'countdown' ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const parsed = parseInt(customMinsInput, 10);
                      if (!Number.isNaN(parsed)) updateFlexibleMinutes(parsed);
                      setIsEditingCustomMins(false);
                    }}
                    className="flex flex-col items-center"
                  >
                    <input
                      type="number"
                      min="1"
                      max="480"
                      inputMode="numeric"
                      aria-label="Focus duration in minutes"
                      autoFocus
                      value={customMinsInput}
                      onChange={(e) => setCustomMinsInput(e.target.value)}
                      onBlur={() => {
                        if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') return;
                        const parsed = parseInt(customMinsInput, 10);
                        if (!Number.isNaN(parsed)) updateFlexibleMinutes(parsed);
                        setIsEditingCustomMins(false);
                      }}
                      className="w-36 text-center bg-black/40 border border-[#ef5350] rounded-xl text-4xl sm:text-5xl font-light text-white py-1.5 focus:outline-none"
                    />
                    <span className="text-[11px] text-gray-300 mt-1.5">
                      Enter 1 – 480 mins
                    </span>
                    {Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android' && (
                      <div className="flex gap-2 mt-2">
                        <button type="button" className="px-3 py-2 rounded-lg border border-white/25 text-xs" onClick={() => setIsEditingCustomMins(false)}>Cancel</button>
                        <button type="submit" className="px-4 py-2 rounded-lg bg-white text-[#14532d] text-xs font-semibold">Set time</button>
                      </div>
                    )}
                  </form>
                ) : (
                  <div
                    onClick={nativeAndroidFocus ? undefined : () => {
                      if (timerStatus === 'idle' && timerMode === 'countdown') {
                        setIsDrumRolling(false);
                        setCustomMinsInput(String(currentMins));
                        setIsEditingCustomMins(true);
                      }
                    }}
                    title={
                      timerStatus === 'idle' && timerMode === 'countdown'
                        ? (nativeAndroidFocus ? 'Swipe up or down to set duration' : 'Scroll mouse wheel or click to set 1 – 480 mins')
                        : ''
                    }
                    className="flex flex-col items-center group"
                  >
                    <div className="text-5xl sm:text-7xl font-extralight tracking-tight text-white tabular-nums">
                      {formatTimerDisplay(displaySecs)}
                    </div>
                    {timerStatus === 'idle' && timerMode === 'countdown' && (
                      <div className="mt-2 flex items-center gap-1.5 opacity-75 group-hover:opacity-100 transition">
                        {[25, 60, 100, 220, 480].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateFlexibleMinutes(preset);
                            }}
                            className={`px-2 py-0.5 rounded text-[10px] border transition ${
                              currentMins === preset
                                ? 'bg-[#ef5350] border-[#ef5350] text-white font-medium'
                                : 'bg-black/30 border-white/15 text-gray-300 hover:text-white hover:border-white/40'
                            }`}
                          >
                            {preset}m
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Primary Focus Control Buttons */}
            <div className="mt-7 flex items-center gap-4">
              {timerStatus === 'idle' && (
                <button
                  type="button"
                  onClick={() => {
                    startSelectedFocus();
                  }}
                  className="ftd-focus-primary px-8 py-3 rounded-full bg-white text-[#14532d] hover:bg-gray-100 font-semibold text-sm flex items-center gap-2.5 shadow-xl transition transform active:scale-95"
                >
                  <Play className="w-4 h-4 fill-[#14532d] text-[#14532d]" />
                  <span>Start to Focus</span>
                </button>
              )}

              {(timerStatus === 'running' || timerStatus === 'break') && (
                <button
                  type="button"
                  onClick={() => setTimerStatus('paused')}
                  aria-hidden={nativeAndroidFocus && timerStatus === 'running' && !focusPauseVisible ? true : undefined}
                  tabIndex={nativeAndroidFocus && timerStatus === 'running' && !focusPauseVisible ? -1 : undefined}
                  data-pause-hidden={nativeAndroidFocus && timerStatus === 'running' && !focusPauseVisible}
                  className="ftd-focus-pause px-10 py-2.5 rounded-full bg-transparent hover:bg-white/10 text-white border border-white/70 font-medium text-sm transition transform active:scale-95"
                >
                  Pause
                </button>
              )}

              {timerStatus === 'paused' && (
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setTimerStatus('running')}
                    className="ftd-focus-primary px-8 py-2.5 rounded-full bg-white hover:bg-gray-100 text-[#14532d] font-semibold text-sm shadow-lg transition transform active:scale-95"
                  >
                    Continue
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsStopConfirmOpen(true)}
                    className="px-9 py-2.5 rounded-full bg-transparent hover:bg-white/10 text-white border border-white/70 font-medium text-sm transition transform active:scale-95"
                  >
                    Stop
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Bottom 3 Action Icons: Fullscreen, Timer Mode, White Noise */}
          <div className="ftd-focus-tools flex items-center justify-center gap-10 pb-1 shrink-0">
            <button
              type="button"
              onClick={toggleBrowserFullscreen}
              className="flex flex-col items-center gap-1.5 text-gray-300 hover:text-white transition group"
            >
              <div className="ftd-focus-fullscreen-tile w-7 h-7 rounded bg-white text-[#121214] flex items-center justify-center font-bold text-xs shadow">
                25
              </div>
              <span className="text-[11px] text-gray-300 group-hover:text-white">Fullscreen</span>
            </button>

            <button
              type="button"
              onClick={openTimerModeDialog}
              className="flex flex-col items-center gap-1.5 text-gray-300 hover:text-white transition group"
            >
              <div className="w-7 h-7 flex items-center justify-center">
                {timerMode === 'countdown' ? (
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                    <path d="M6 2h12v6l-4 4 4 4v6H6v-6l4-4-4-4V2z" />
                  </svg>
                ) : (
                  <Clock className="w-5 h-5 text-white" />
                )}
              </div>
              <span className="text-[11px] text-gray-300 group-hover:text-white">Timer Mode</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  handleWhiteNoiseChange(
                    whiteNoise === 'off'
                      ? 'rain'
                      : whiteNoise === 'rain'
                      ? 'forest'
                      : whiteNoise === 'forest'
                      ? 'brown'
                      : 'off'
                  )
                }
                className="flex flex-col items-center gap-1.5 text-gray-300 hover:text-white transition group"
              >
                <div className="w-7 h-7 flex items-center justify-center">
                  <Volume2
                    className={`w-5 h-5 ${
                      whiteNoise !== 'off' ? 'text-[#ef5350]' : 'text-white'
                    }`}
                  />
                </div>
                <span className="text-[11px] text-gray-300 group-hover:text-white">
                  {whiteNoise === 'off' ? 'White Noise' : `Noise: ${whiteNoise}`}
                </span>
              </button>
            </div>
          </div>

          {/* Interstellar fullscreen view: presentation only; existing timer remains authoritative. */}
          {isFlipClockFullscreen && (
            <InterstellarFocus
              title={currentActiveTask ? currentActiveTask.title : 'Focus Session'}
              elapsed={timerMode === 'stopwatch' ? elapsedStopwatchSecs : timerStatus === 'idle' ? 0 : Math.max(0, totalSecs - displaySecs)}
              total={totalSecs}
              running={timerStatus === 'running' || timerStatus === 'break'}
              idle={timerStatus === 'idle'}
              stopwatch={timerMode === 'stopwatch'}
              dialogOpen={isStopConfirmOpen}
              onToggle={() => {
                if (timerStatus === 'running' || timerStatus === 'break') {
                  setTimerStatus('paused');
                } else {
                  soundEngine.init();
                  setTimerStatus('running');
                }
              }}
              onStop={() => setIsStopConfirmOpen(true)}
              onExit={() => {
                setIsFlipClockFullscreen(false);
                if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
                setIsFullscreen(false);
              }}
            />
          )}

          {/* Stop Confirmation Dialog */}
          {isStopConfirmOpen && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="w-full max-w-sm rounded-2xl bg-[#202024] border border-white/10 p-6 shadow-2xl">
                <div className="flex items-start gap-4">
                  <FocusLogoSVG size={44} />
                  <div>
                    <h3 className="text-base font-semibold text-white">
                      Stop This Pomodoro?
                    </h3>
                    <p className="text-xs text-gray-400 mt-1">
                      Are you sure to stop timing?
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2.5 mt-6">
                  <button
                    type="button"
                    onClick={() => setIsStopConfirmOpen(false)}
                    className="px-5 py-1.5 rounded-lg bg-transparent hover:bg-white/5 border border-gray-600 text-xs text-gray-200 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmStopPomodoro}
                    className="px-6 py-1.5 rounded-lg bg-[#ef5350] hover:bg-[#e53935] text-xs font-medium text-white transition shadow"
                  >
                    Stop
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Timer Mode Selector Dialog */}
          {isTimerModeModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="w-full max-w-xs rounded-2xl bg-[#202024] border border-white/10 p-5 shadow-2xl">
                <h3 className="text-center text-sm font-semibold text-white mb-4">
                  Timer Mode
                </h3>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setPendingTimerMode('countdown')}
                    className={`w-full text-left p-3.5 rounded-xl border transition flex items-center justify-between ${
                      pendingTimerMode === 'countdown'
                        ? 'bg-[#2c2c31] border-white/15'
                        : 'bg-transparent border-transparent hover:bg-white/5'
                    }`}
                  >
                    <div className="pr-3">
                      <div className="text-sm font-semibold text-white">
                        {currentMins}:00 &rarr; 00:00
                      </div>
                      <p className="text-[11px] text-gray-400 mt-1 leading-relaxed">
                        Count down from {currentMins}:00 until the end of the time.
                      </p>
                    </div>
                    {pendingTimerMode === 'countdown' && (
                      <Check className="w-4 h-4 text-[#ef5350] shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setPendingTimerMode('stopwatch')}
                    className={`w-full text-left p-3.5 rounded-xl border transition flex items-center justify-between ${
                      pendingTimerMode === 'stopwatch'
                        ? 'bg-[#2c2c31] border-white/15'
                        : 'bg-transparent border-transparent hover:bg-white/5'
                    }`}
                  >
                    <div className="pr-3">
                      <div className="text-sm font-semibold text-white">
                        00:00 &rarr; &infin;
                      </div>
                      <p className="text-[11px] text-gray-400 mt-1 leading-relaxed">
                        Start counting from 00:00 until stop manually.
                      </p>
                    </div>
                    {pendingTimerMode === 'stopwatch' && (
                      <Check className="w-4 h-4 text-[#ef5350] shrink-0" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-end gap-2.5 mt-5">
                  <button
                    type="button"
                    onClick={() => setIsTimerModeModalOpen(false)}
                    className="px-4 py-1.5 rounded-lg bg-transparent hover:bg-white/5 border border-gray-600 text-xs text-gray-200 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyTimerMode}
                    className="px-6 py-1.5 rounded-lg bg-[#ef5350] hover:bg-[#e53935] text-xs font-medium text-white transition shadow"
                  >
                    OK
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {renderFocusRightPanel(isRightPanelOpen,()=>setIsRightPanelOpen(false))}
      </div>
    );
  };

  // ============================================================================
  // 10. RENDER: STATISTICS & REPORTS MODAL/PAGE
  // ============================================================================
  const renderReportsView = () => {
    const totalFmt = formatHoursMins(reportStats.totalFocusMins);
    const productiveFmt = formatHoursMins(reportStats.productiveMins);
    const weekFmt = formatHoursMins(reportStats.weekFocusMins);
    const todayFmt = formatHoursMins(reportStats.todayFocusMins);

    const timelineDays = Array.from({ length: 14 }, (_, i) => {
      const offsetFromToday = -pomodoroRecordsPage * 14 - i;
      const dateStr = getDateStr(offsetFromToday);
      const d = new Date();
      d.setDate(d.getDate() + offsetFromToday);
      const label =
        offsetFromToday === 0
          ? 'Today'
          : offsetFromToday === -1
          ? 'Yesterday'
          : d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
      return { dateStr, label, isToday: offsetFromToday === 0 };
    });

    const totalDistMins = Math.max(1, reportStats.totalDistMins);
    const radius = 70;
    const circumference = 2 * Math.PI * radius;
    let accumulatedPercent = 0;

    const buildChartBuckets = (mode, pageOffset, metricType) => {
      const monthShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const fmtLocal = (dt) => {
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const day = String(dt.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
      };

      const buckets = [];

      if (mode === 'Daily') {
        for (let i = 13; i >= 0; i--) {
          const offsetDays = -pageOffset * 14 - i;
          const d = new Date();
          d.setHours(0, 0, 0, 0);
          d.setDate(d.getDate() + offsetDays);
          const dStr = fmtLocal(d);
          const isToday = dStr === todayStr;

          const shortLabel = isToday
            ? 'Today'
            : i === 13 || i === 7 || d.getDate() === 1
            ? `${d.getDate()} ${monthShort[d.getMonth()]}`
            : `${d.getDate()}`;
          const tooltipTitle = isToday
            ? `Today (${d.getDate()} ${monthShort[d.getMonth()]} ${d.getFullYear()})`
            : `${d.getDate()} ${monthShort[d.getMonth()]} ${d.getFullYear()}`;

          buckets.push({
            key: dStr,
            shortLabel,
            tooltipTitle,
            isHighlight: isToday,
            matchDate: (dateStr) => dateStr === dStr,
          });
        }
      } else if (mode === 'Weekly') {
        const now = new Date();
        now.setHours(0, 0, 0, 0);
        const dayOfWeek = (now.getDay() + 6) % 7;
        const currentWeekMon = new Date(now);
        currentWeekMon.setDate(now.getDate() - dayOfWeek + -pageOffset * 14 * 7);

        for (let i = 13; i >= 0; i--) {
          const wkStart = new Date(currentWeekMon);
          wkStart.setDate(currentWeekMon.getDate() - i * 7);
          const wkEnd = new Date(wkStart);
          wkEnd.setDate(wkStart.getDate() + 6);

          const startStr = fmtLocal(wkStart);
          const endStr = fmtLocal(wkEnd);
          const rangeLabel = `${wkStart.getDate()} ${monthShort[wkStart.getMonth()]}-${wkEnd.getDate()} ${monthShort[wkEnd.getMonth()]}`;

          buckets.push({
            key: `${startStr}_${endStr}`,
            shortLabel: i === 13 || i === 0 ? rangeLabel : '',
            tooltipTitle: rangeLabel,
            isHighlight: todayStr >= startStr && todayStr <= endStr,
            matchDate: (dateStr) => Boolean(dateStr && dateStr >= startStr && dateStr <= endStr),
          });
        }
      } else if (mode === 'Monthly') {
        const now = new Date();
        const anchorMonth = new Date(now.getFullYear(), now.getMonth() + -pageOffset * 14, 1);

        for (let i = 13; i >= 0; i--) {
          const mDate = new Date(anchorMonth.getFullYear(), anchorMonth.getMonth() - i, 1);
          const y = mDate.getFullYear();
          const m = mDate.getMonth();
          const prefix = `${y}-${String(m + 1).padStart(2, '0')}`;
          const label = `${monthShort[m]} ${y}`;

          buckets.push({
            key: prefix,
            shortLabel: i === 13 || i === 6 || i === 0 ? label : '',
            tooltipTitle: label,
            isHighlight: y === now.getFullYear() && m === now.getMonth(),
            matchDate: (dateStr) => Boolean(dateStr && dateStr.startsWith(prefix)),
          });
        }
      } else {
        const currentYear = new Date().getFullYear();
        const centerYear = currentYear - pageOffset * 5;
        const startYear = centerYear - 5;

        for (let i = 0; i < 11; i++) {
          const y = startYear + i;
          const prefix = `${y}-`;
          buckets.push({
            key: String(y),
            shortLabel: i === 0 || i === 5 || i === 10 ? String(y) : '',
            tooltipTitle: String(y),
            isHighlight: y === currentYear,
            matchDate: (dateStr) => Boolean(dateStr && dateStr.startsWith(prefix)),
          });
        }
      }

      return buckets.map((b) => {
        if (metricType === 'focus') {
          const matchedSessions = validSessions.filter((s) => b.matchDate(s.date));
          const totalMins = matchedSessions.reduce((acc, s) => acc + s.durationMins, 0);
          const byProjMap = {};
          matchedSessions.forEach((s) => {
            const id = sessionCategory(s);
          byProjMap[id] = (byProjMap[id] || 0) + Number(s.durationMins);
          });
          const byProject = Object.entries(byProjMap).map(([projectId, mins]) => {
            const proj =
              projects.find((p) => p.id === projectId) ||
              (deletedHistory.projects || []).find((p) => p.id === projectId);
            return {
              projectId,
              mins,
              color: projectId === 'free-focus' ? '#94a3b8' : proj?.color || '#3b82f6',
              name: categoryName(projectId) || proj?.name || 'Unknown project',
            };
          });
          return { ...b, totalValue: totalMins, byProject };
        } else {
          const allTasksPool = [...tasks, ...(deletedHistory.tasks || [])];
          const matchedTasks = allTasksPool.filter(
            (t) =>
              t.completed &&
              ((t.completedDate && b.matchDate(t.completedDate)) ||
                (!t.completedDate && b.matchDate(todayStr)))
          );
          const totalTasks = matchedTasks.length;
          const byProjMap = {};
          matchedTasks.forEach((t) => {
            byProjMap[t.projectId] = (byProjMap[t.projectId] || 0) + 1;
          });
          const byProject = Object.entries(byProjMap).map(([projectId, count]) => {
            const proj =
              projects.find((p) => p.id === projectId) ||
              (deletedHistory.projects || []).find((p) => p.id === projectId);
            return {
              projectId,
              count,
              color: proj ? proj.color : '#eab308',
              name: categoryName(projectId) || proj?.name || 'Unknown project',
            };
          });
          return { ...b, totalValue: totalTasks, byProject };
        }
      });
    };

    const focusChartData = buildChartBuckets(focusChartTab, focusChartPage, 'focus');
    const maxFocusBarMins = Math.max(240, ...focusChartData.map((d) => d.totalValue));
    const maxFocusAxisHours = Math.max(4, Math.ceil(maxFocusBarMins / 60 / 2) * 2);
    const focusYAxisTicks = [
      maxFocusAxisHours,
      Math.round(maxFocusAxisHours * 0.75),
      Math.round(maxFocusAxisHours * 0.5),
      Math.round(maxFocusAxisHours * 0.25),
      0,
    ];
    const topFocusBucketMins = Math.max(0, ...focusChartData.map((d) => d.totalValue));
    const avgFocusBucketMins = Math.round(
      focusChartData.reduce((acc, d) => acc + d.totalValue, 0) / Math.max(1, focusChartData.length)
    );

    const taskChartData = buildChartBuckets(taskChartTab, taskChartPage, 'task');
    const maxTaskAxisCount = Math.max(
      4,
      Math.ceil(Math.max(0, ...taskChartData.map((d) => d.totalValue)) / 2) * 2
    );
    const taskYAxisTicks = [
      maxTaskAxisCount,
      Math.round(maxTaskAxisCount * 0.75),
      Math.round(maxTaskAxisCount * 0.5),
      Math.round(maxTaskAxisCount * 0.25),
      0,
    ];
    const topTaskBucketCount = Math.max(0, ...taskChartData.map((d) => d.totalValue));
    const avgTaskBucketCount = (
      taskChartData.reduce((acc, d) => acc + d.totalValue, 0) / Math.max(1, taskChartData.length)
    ).toFixed(1);

    const getFocusCardPeriodInfo = () => {
      const monthNames = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
      ];
      const fmtLocal = (dt) => {
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const day = String(dt.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
      };

      if (reportPeriod === 'Daily') {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        d.setDate(d.getDate() - focusTimeCardOffset);
        const dStr = fmtLocal(d);
        const label =
          focusTimeCardOffset === 0
            ? 'Today'
            : focusTimeCardOffset === 1
            ? 'Yesterday'
            : `${d.getDate()} ${monthNames[d.getMonth()]} ${d.getFullYear()}`;
        return {
          label,
          matchDate: (dateStr) => dateStr === dStr,
        };
      }

      if (reportPeriod === 'Weekly') {
        const now = new Date();
        now.setHours(0, 0, 0, 0);
        const dayOfWeek = (now.getDay() + 6) % 7;
        const wkStart = new Date(now);
        wkStart.setDate(now.getDate() - dayOfWeek - focusTimeCardOffset * 7);
        const wkEnd = new Date(wkStart);
        wkEnd.setDate(wkStart.getDate() + 6);
        const sStr = fmtLocal(wkStart);
        const eStr = fmtLocal(wkEnd);
        const label =
          focusTimeCardOffset === 0
            ? 'This Week'
            : `${wkStart.getDate()} ${monthNames[wkStart.getMonth()]} - ${wkEnd.getDate()} ${monthNames[wkEnd.getMonth()]}`;
        return {
          label,
          matchDate: (dateStr) => Boolean(dateStr && dateStr >= sStr && dateStr <= eStr),
        };
      }

      if (reportPeriod === 'Monthly') {
        const now = new Date();
        const mDate = new Date(now.getFullYear(), now.getMonth() - focusTimeCardOffset, 1);
        const y = mDate.getFullYear();
        const m = mDate.getMonth();
        const prefix = `${y}-${String(m + 1).padStart(2, '0')}`;
        const label = `${monthNames[m]} ${y}`;
        return {
          label,
          matchDate: (dateStr) => Boolean(dateStr && dateStr.startsWith(prefix)),
        };
      }

      const year = new Date().getFullYear() - focusTimeCardOffset;
      const prefix = `${year}-`;
      return {
        label: String(year),
        matchDate: (dateStr) => Boolean(dateStr && dateStr.startsWith(prefix)),
      };
    };

    const focusCardPeriod = getFocusCardPeriodInfo();
    const focusCardSessions = validSessions.filter((s) => focusCardPeriod.matchDate(s.date));
    const focusCardTotalMins = focusCardSessions.reduce((acc, s) => acc + s.durationMins, 0);

    const focusCardBreakdown = (() => {
      const map = {};
      focusCardSessions.forEach((s) => {
        const key = showFocusCardTasks ? s.taskId || 'free-focus' : sessionCategory(s);
        if (!map[key]) {
          const proj =
            projects.find((p) => p.id === s.projectId) ||
            (deletedHistory.projects || []).find((p) => p.id === s.projectId);
          map[key] = {
            title: showFocusCardTasks ? s.taskTitle : categoryName(sessionCategory(s)) || proj?.name || s.projectName || 'Unknown project',
            mins: 0,
            color: proj ? proj.color : s.projectColor || '#3b82f6',
          };
        }
        map[key].mins += s.durationMins;
      });
      return Object.values(map).sort((a, b) => b.mins - a.mins);
    })();

    const currentRealYear = new Date().getFullYear();
    const minAllowedYear = currentRealYear - 5;
    const maxAllowedYear = currentRealYear + 5;
    const monthNamesShort = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];

    const firstDayOfMonth = new Date(goalCalendarYear, goalCalendarMonth, 1);
    const startWeekdayMonFirst = (firstDayOfMonth.getDay() + 6) % 7;
    const daysInCurrentMonth = new Date(goalCalendarYear, goalCalendarMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(goalCalendarYear, goalCalendarMonth, 0).getDate();

    const formatYMD = (y, m, d) =>
      `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

    const calendarCells = [];
    for (let i = startWeekdayMonFirst - 1; i >= 0; i--) {
      const dayNum = daysInPrevMonth - i;
      const prevM = goalCalendarMonth === 0 ? 11 : goalCalendarMonth - 1;
      const prevY = goalCalendarMonth === 0 ? goalCalendarYear - 1 : goalCalendarYear;
      calendarCells.push({
        day: dayNum,
        dateStr: formatYMD(prevY, prevM, dayNum),
        inMonth: false,
      });
    }
    for (let d = 1; d <= daysInCurrentMonth; d++) {
      calendarCells.push({
        day: d,
        dateStr: formatYMD(goalCalendarYear, goalCalendarMonth, d),
        inMonth: true,
      });
    }
    const remainingCells = 42 - calendarCells.length;
    for (let d = 1; d <= remainingCells; d++) {
      const nextM = goalCalendarMonth === 11 ? 0 : goalCalendarMonth + 1;
      const nextY = goalCalendarMonth === 11 ? goalCalendarYear + 1 : goalCalendarYear;
      calendarCells.push({
        day: d,
        dateStr: formatYMD(nextY, nextM, d),
        inMonth: false,
      });
    }

    const dailyMinutesMap = {};
    validSessions.forEach((s) => {
      dailyMinutesMap[s.date] = (dailyMinutesMap[s.date] || 0) + s.durationMins;
    });

    const goalTargetMins = Math.max(0, settings.dailyGoalHours * 60);
    const currentMonthCells = calendarCells.filter((c) => c.inMonth);

    let monthFocusDaysCount = 0;
    let monthCompletedGoalDaysCount = 0;
    let monthGoalProgressSum = 0;

    currentMonthCells.forEach((cell) => {
      const mins = dailyMinutesMap[cell.dateStr] || 0;
      if (mins > 0) {
        monthFocusDaysCount += 1;
        const cellGoalMins = (dateGoals[cell.dateStr] ?? settings.dailyGoalHours) * 60;
        if (cellGoalMins === 0 || mins >= cellGoalMins) {
          monthCompletedGoalDaysCount += 1;
        }
        monthGoalProgressSum +=
          cellGoalMins > 0 ? Math.min(1, mins / cellGoalMins) : 1;
      }
    });

    const monthGoalCompletionRate =
      monthFocusDaysCount > 0
        ? Math.round((monthGoalProgressSum / monthFocusDaysCount) * 100)
        : 0;

    const handlePrevMonth = () => {
      if (goalCalendarMonth === 0) {
        if (goalCalendarYear > minAllowedYear) {
          setGoalCalendarYear((y) => y - 1);
          setGoalCalendarMonth(11);
        }
      } else {
        setGoalCalendarMonth((m) => m - 1);
      }
    };

    const handleNextMonth = () => {
      if (goalCalendarMonth === 11) {
        if (goalCalendarYear < maxAllowedYear) {
          setGoalCalendarYear((y) => y + 1);
          setGoalCalendarMonth(0);
        }
      } else {
        setGoalCalendarMonth((m) => m + 1);
      }
    };

    return (
      <div
        onTouchStart={handleAppSwipeStart}
        onTouchEnd={handleAppSwipeEnd}
        onTouchCancel={() => { appSwipeStartRef.current = null; }}
        data-reports-page="true"
        className="fixed inset-0 z-50 bg-[#121214] text-gray-100 flex flex-col overflow-hidden"
      >
        {/* Top Header Bar */}
        <div className="h-14 px-6 border-b border-[#242428] flex items-center justify-between bg-[#18181b] shrink-0">
          <div className="w-8" />
          <h2 className="text-sm sm:text-base font-semibold text-white tracking-wide">
            Report
          </h2>
          <button
            type="button"
            onClick={() => closeAndroidPage('reports')}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
            title="Close Report"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Scrollable Analytics Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 max-w-7xl w-full mx-auto">
          {/* Row 1: 6 Summary KPI Cards */}
          <div className="ftd-report-kpis grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {[
              {
                label: 'Total Focus Time',
                color: '#ef5350',
                content: (
                  <div className="flex items-baseline gap-0.5 text-[#ef5350]">
                    <span className="text-2xl sm:text-3xl font-light">{totalFmt.h}</span>
                    <span className="text-xs">h</span>
                    <span className="text-2xl sm:text-3xl font-light ml-1">{totalFmt.m}</span>
                    <span className="text-xs">m</span>
                  </div>
                ),
              },
              {
                label: 'Focus Time of This Week',
                color: '#ef5350',
                content: (
                  <div className="flex items-baseline gap-0.5 text-[#ef5350]">
                    <span className="text-2xl sm:text-3xl font-light">{weekFmt.h}</span>
                    <span className="text-xs">h</span>
                    <span className="text-2xl sm:text-3xl font-light ml-1">{weekFmt.m}</span>
                    <span className="text-xs">m</span>
                  </div>
                ),
              },
              {
                label: 'Focus Time of Today',
                color: '#ef5350',
                content: (
                  <div className="flex items-baseline gap-0.5 text-[#ef5350]">
                    <span className="text-2xl sm:text-3xl font-light">{todayFmt.h}</span>
                    <span className="text-xs">h</span>
                    <span className="text-2xl sm:text-3xl font-light ml-1">{todayFmt.m}</span>
                    <span className="text-xs">m</span>
                  </div>
                ),
              },
              {
                label: 'Productive Time',
                color: '#3b82f6',
                content: (
                  <div data-productive-time className="flex items-baseline gap-0.5 text-[#3b82f6]" title="Saved focus time on tasks without a project; included in Total Focus Time">
                    <span className="text-2xl sm:text-3xl font-light">{productiveFmt.h}</span>
                    <span className="text-xs">h</span>
                    <span className="text-2xl sm:text-3xl font-light ml-1">{productiveFmt.m}</span>
                    <span className="text-xs">m</span>
                  </div>
                ),
              },
              {
                label: 'Tasks Completed This Week',
                color: '#3b82f6',
                content: (
                  <div className="text-2xl sm:text-3xl font-light text-[#3b82f6]">
                    {reportStats.weekCompletedTasks}
                  </div>
                ),
              },
              {
                label: 'Tasks Completed Today',
                color: '#3b82f6',
                content: (
                  <div className="text-2xl sm:text-3xl font-light text-[#3b82f6]">
                    {reportStats.todayCompletedTasks}
                  </div>
                ),
              },
            ].map((card, i) => (
              <div
                key={i}
                className="rounded-xl bg-[#1c1c1f] border border-[#28282c] p-4 flex flex-col justify-between min-h-[104px]"
              >
                <div className="flex items-center gap-2 text-xs text-gray-300">
                  <span
                    className="w-1 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: card.color }}
                  />
                  <span className="line-clamp-2">{card.label}</span>
                </div>
                <div className="mt-3">{card.content}</div>
              </div>
            ))}
          </div>

          {/* Row 2: Pomodoro Records Gantt Timeline & Focus Time Task Bars */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 rounded-xl bg-[#1c1c1f] border border-[#28282c] p-5">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h3 className="text-sm font-semibold text-white">Pomodoro Records</h3>

                <div className="flex items-center gap-1.5">
                  {pomodoroRecordsPage !== 0 && (
                    <button
                      type="button"
                      onClick={() => setPomodoroRecordsPage(0)}
                      className="px-2 py-1 rounded-md bg-[#26262b] hover:bg-[#323238] text-[10px] text-gray-300 transition mr-1"
                    >
                      Today
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPomodoroRecordsPage((p) => p + 1)}
                    title="Previous 14 Days"
                    className="w-7 h-7 rounded-lg bg-[#2a2a30] hover:bg-[#35353d] flex items-center justify-center text-gray-300 hover:text-white transition"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPomodoroRecordsPage((p) => p - 1)}
                    title="Upcoming 14 Days"
                    className="w-7 h-7 rounded-lg bg-[#2a2a30] hover:bg-[#35353d] flex items-center justify-center text-gray-300 hover:text-white transition"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="ftd-timeline-scroll" role="region" aria-label="Pomodoro timeline" tabIndex={0}>
                <div className="ftd-timeline-content">
              <div className="flex items-center text-[11px] text-gray-400 pl-20 pr-2 mb-1.5">
                {['0:00', '2:00', '4:00', '6:00', '8:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'].map(
                  (hr) => (
                    <div key={hr} className="flex-1 text-left">
                      {hr}
                    </div>
                  )
                )}
              </div>

              <div className="divide-y divide-[#252529] border-t border-b border-[#252529]">
                {timelineDays.map((day) => {
                  const daySessions = validSessions.filter((s) => s.date === day.dateStr);
                  return (
                    <div key={day.dateStr} className="flex items-center h-6">
                      <div
                        className={`w-20 text-[11px] pr-2 shrink-0 truncate ${
                          day.isToday ? 'text-gray-200 font-medium' : 'text-gray-400'
                        }`}
                      >
                        {day.label}
                      </div>
                      <div className="flex-1 h-full relative bg-[#18181b] border-l border-r border-[#252529]">
                        <div className="absolute inset-0 grid grid-cols-12 pointer-events-none">
                          {Array.from({ length: 12 }).map((_, cIdx) => (
                            <div
                              key={cIdx}
                              className="border-r border-[#222226] last:border-r-0 h-full"
                            />
                          ))}
                        </div>
                        {daySessions.map((s) => {
                          const leftPct = Math.min(96, Math.max(0, (s.startHour / 24) * 100));
                          const widthPct = Math.max(1.5, ((s.durationMins / 60) / 24) * 100);
                          const proj =
                            projects.find((p) => p.id === s.projectId) ||
                            (deletedHistory.projects || []).find((p) => p.id === s.projectId);
                          return (
                            <div
                              key={s.id}
                              title={`${s.taskTitle} (${s.durationMins}m)`}
                              className="absolute top-0.5 bottom-0.5 rounded-[1px] hover:brightness-110 transition z-10"
                              style={{
                                left: `${leftPct}%`,
                                width: `${widthPct}%`,
                                backgroundColor: proj ? proj.color : s.projectColor || '#3b82f6',
                              }}
                            />
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
                </div>
              </div>
            </div>

            {/* Right 4 Cols: Focus Time Card */}
            <div className="lg:col-span-4 rounded-xl bg-[#1c1c1f] border border-[#28282c] p-5 flex flex-col">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-sm font-semibold text-white">Focus Time</h3>
                <button
                  type="button"
                  onClick={() => setShowFocusCardTasks((prev) => !prev)}
                  className="px-2.5 py-1 rounded-md bg-[#2a2a30] hover:bg-[#34343c] text-[11px] text-gray-200 transition"
                >
                  {showFocusCardTasks ? 'Show Tasks' : 'Show Projects'}
                </button>
              </div>
              <div className="text-xs text-gray-400 mb-3">
                Total focus time: {formatHoursMins(focusCardTotalMins).text}
              </div>

              <div className="grid grid-cols-4 bg-[#141416] p-0.5 rounded-lg border border-[#28282c] mb-3">
                {['Daily', 'Weekly', 'Monthly', 'Yearly'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setReportPeriod(t);
                      setFocusTimeCardOffset(0);
                    }}
                    className={`py-1 rounded-md text-[11px] font-medium transition ${
                      reportPeriod === t
                        ? 'bg-[#2c2c31] text-white shadow'
                        : 'text-gray-400 hover:text-gray-200'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between mb-5">
                <button
                  type="button"
                  onClick={() => setFocusTimeCardOffset((prev) => prev + 1)}
                  className="w-7 h-7 rounded-lg bg-[#2a2a30] hover:bg-[#35353d] flex items-center justify-center text-gray-300 hover:text-white transition"
                  title="Previous Period"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-medium text-gray-200">
                  {focusCardPeriod.label}
                </span>
                <button
                  type="button"
                  onClick={() => setFocusTimeCardOffset((prev) => prev - 1)}
                  className="w-7 h-7 rounded-lg bg-[#2a2a30] hover:bg-[#35353d] flex items-center justify-center text-gray-300 hover:text-white transition"
                  title="Next Period"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {focusCardBreakdown.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center py-10 text-gray-500">
                  <svg
                    className="w-11 h-11 stroke-current mb-2 opacity-60"
                    viewBox="0 0 24 24"
                    fill="none"
                    strokeWidth="1.5"
                  >
                    <path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" />
                    <path d="M3.27 6.96L12 12.01l8.73-5.05" />
                    <path d="M12 22.08V12" />
                    <path d="M7.5 4.21l9 5.19" />
                  </svg>
                  <span className="text-xs text-gray-500">No Data</span>
                </div>
              ) : (
                <div className="space-y-4 flex-1 overflow-y-auto pr-1">
                  {focusCardBreakdown.map((item, idx) => {
                    const maxMins = Math.max(1, focusCardBreakdown[0]?.mins || 1);
                    const pct = Math.min(100, Math.round((item.mins / maxMins) * 100));
                    return (
                      <div key={idx} className="space-y-1.5">
                        <div className="text-xs text-gray-200 font-medium truncate">
                          {item.title}
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-2 rounded-full bg-[#26262a] overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${pct}%`, backgroundColor: item.color }}
                            />
                          </div>
                          <span className="text-[11px] text-gray-400 w-14 text-right shrink-0">
                            {formatHoursMins(item.mins).text}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Row 3: Project Time Distribution Donut Chart & Focus Time Goal Calendar */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-xl bg-[#1c1c1f] border border-[#28282c] p-5 flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h3 className="text-sm font-semibold text-white">Project Time Distribution</h3>
                <div className="flex items-center gap-1 bg-[#141416] p-1 rounded-lg border border-[#28282c]">
                  {['Daily', 'Weekly', 'Monthly', 'Yearly'].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setReportPeriod(t)}
                      className={`px-2.5 py-1 rounded text-[11px] transition ${
                        reportPeriod === t ? 'bg-[#2c2c31] text-white' : 'text-gray-400'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-around gap-6 my-auto py-4">
                <div className="relative w-48 h-48 flex items-center justify-center">
                  <svg className="w-48 h-48 -rotate-90" viewBox="0 0 180 180">
                    {reportStats.projectDistribution.map((proj) => {
                      const pct = proj.mins / totalDistMins;
                      const strokeDasharray = `${pct * circumference} ${circumference}`;
                      const strokeDashoffset = -accumulatedPercent * circumference;
                      accumulatedPercent += pct;
                      return (
                        <circle
                          key={proj.id}
                          cx="90"
                          cy="90"
                          r={radius}
                          fill="transparent"
                          stroke={proj.color}
                          strokeWidth="22"
                          strokeDasharray={strokeDasharray}
                          strokeDashoffset={strokeDashoffset}
                        />
                      );
                    })}
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="flex items-baseline gap-0.5 text-[#ef5350]">
                      <span className="text-2xl font-light">
                        {formatHoursMins(reportStats.totalDistMins).h}
                      </span>
                      <span className="text-xs">h</span>
                      <span className="text-2xl font-light ml-1">
                        {formatHoursMins(reportStats.totalDistMins).m}
                      </span>
                      <span className="text-xs">m</span>
                    </div>
                  </div>
                </div>

                <div className="w-full sm:w-64 space-y-2.5">
                  {reportStats.projectDistribution.map((proj) => {
                    const pct = Math.round((proj.mins / totalDistMins) * 100);
                    return (
                      <div
                        key={proj.id}
                        className="p-3 rounded-xl bg-[#242428] border border-white/5 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-1.5 h-4 rounded-full"
                            style={{ backgroundColor: proj.color }}
                          />
                          <div>
                            <div className="text-xs font-medium text-gray-200">{proj.name}</div>
                            <div className="text-[11px] text-gray-400">
                              {formatHoursMins(proj.mins).text} &bull; {pct}%
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl bg-[#1c1c1f] border border-[#28282c] p-5 relative">
              <div className="flex items-center justify-between mb-1.5">
                <h3 className="text-sm font-semibold text-white">Focus Time Goal</h3>
                <button
                  type="button"
                  onClick={() => {
                    setTempGoalHours(settings.dailyGoalHours);
                    setIsGoalModalOpen(true);
                  }}
                  className="px-3 py-1 rounded-md bg-[#2a2a30] hover:bg-[#35353d] text-xs text-gray-200 font-medium transition"
                >
                  Goal: {settings.dailyGoalHours}H
                </button>
              </div>

              <div className="text-[11px] text-gray-400 mb-4 leading-relaxed">
                Focus Days: {monthFocusDaysCount} days, &nbsp;Completed Goal Days:{' '}
                {monthCompletedGoalDaysCount} days, &nbsp;Goal Completion Rate:{' '}
                {monthGoalCompletionRate}%
              </div>

              <div className="flex items-center justify-between mb-4">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  disabled={goalCalendarYear === minAllowedYear && goalCalendarMonth === 0}
                  className="w-7 h-7 rounded-lg bg-[#2a2a30] hover:bg-[#35353d] disabled:opacity-30 flex items-center justify-center text-gray-300 transition"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-1.5">
                  <select
                    value={goalCalendarMonth}
                    onChange={(e) => setGoalCalendarMonth(Number(e.target.value))}
                    className="bg-transparent text-xs font-medium text-gray-200 focus:outline-none cursor-pointer hover:text-white"
                  >
                    {monthNamesShort.map((mName, idx) => (
                      <option key={mName} value={idx} className="bg-[#202024] text-gray-200">
                        {mName}
                      </option>
                    ))}
                  </select>
                  <select
                    value={goalCalendarYear}
                    onChange={(e) => setGoalCalendarYear(Number(e.target.value))}
                    className="bg-transparent text-xs font-medium text-gray-200 focus:outline-none cursor-pointer hover:text-white"
                  >
                    {Array.from({ length: 11 }, (_, i) => minAllowedYear + i).map((yr) => (
                      <option key={yr} value={yr} className="bg-[#202024] text-gray-200">
                        {yr}
                      </option>
                    ))}
                  </select>
                  {(goalCalendarYear !== new Date().getFullYear() ||
                    goalCalendarMonth !== new Date().getMonth()) && (
                    <button
                      type="button"
                      onClick={() => {
                        const now = new Date();
                        setGoalCalendarYear(now.getFullYear());
                        setGoalCalendarMonth(now.getMonth());
                      }}
                      className="ml-1 px-1.5 py-0.5 rounded bg-[#ef5350]/20 text-[#ef5350] text-[10px] hover:bg-[#ef5350]/30 transition"
                    >
                      Today
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleNextMonth}
                  disabled={goalCalendarYear === maxAllowedYear && goalCalendarMonth === 11}
                  className="w-7 h-7 rounded-lg bg-[#2a2a30] hover:bg-[#35353d] disabled:opacity-30 flex items-center justify-center text-gray-300 transition"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-y-2 text-center text-xs mb-2">
                {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
                  <div key={d} className="text-gray-500 text-[11px] font-medium">
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-y-2 text-center text-xs">
                {calendarCells.map((cell, idx) => {
                  const dayMins = dailyMinutesMap[cell.dateStr] || 0;
                  const isTodayCell = cell.dateStr === todayStr;
                  const hasFocus = dayMins > 0;
                  const cellGoal = dateGoals[cell.dateStr] ?? settings.dailyGoalHours;
                  const cellGoalMins = Math.max(0, cellGoal * 60);
                  const progressRatio =
                    cellGoalMins > 0
                      ? Math.min(1, dayMins / cellGoalMins)
                      : hasFocus
                      ? 1
                      : 0;
                  const ringRadius = 15;
                  const ringCircumference = 2 * Math.PI * ringRadius;
                  const dashArray = `${progressRatio * ringCircumference} ${ringCircumference}`;

                  return (
                    <div
                      key={`${cell.dateStr}-${idx}`}
                      title={
                        hasFocus
                          ? `${cell.dateStr}: ${formatHoursMins(dayMins).text} / Goal ${cellGoal}h (${Math.round(progressRatio * 100)}%)`
                          : `${cell.dateStr}: 0m`
                      }
                      className="flex items-center justify-center py-0.5"
                    >
                      <div className="relative w-9 h-9 flex items-center justify-center">
                        {hasFocus && cell.inMonth && (
                          <svg
                            className="absolute inset-0 w-9 h-9 -rotate-90 pointer-events-none"
                            viewBox="0 0 36 36"
                          >
                            <circle
                              cx="18"
                              cy="18"
                              r={ringRadius}
                              fill="transparent"
                              stroke="#111113"
                              strokeWidth="2.6"
                            />
                            <circle
                              cx="18"
                              cy="18"
                              r={ringRadius}
                              fill="transparent"
                              stroke={progressRatio >= 1 ? '#22c55e' : '#ef5350'}
                              strokeWidth="2.6"
                              strokeLinecap="round"
                              strokeDasharray={dashArray}
                            />
                          </svg>
                        )}
                        <span
                          className={`text-xs font-semibold select-none ${
                            !cell.inMonth
                              ? 'text-gray-500/60 font-normal'
                              : isTodayCell
                              ? 'text-[#ef5350]'
                              : 'text-gray-100'
                          }`}
                        >
                          {cell.day}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Row 4: Focus Time Bar Chart & Task Bar Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-xl bg-[#1c1c1f] border border-[#28282c] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <h3 className="text-sm font-semibold text-white">Focus Time Chart</h3>

                <div className="flex items-center gap-2">
                  <div className="flex items-center bg-[#141416] p-0.5 rounded-lg border border-[#28282c]">
                    {['Daily', 'Weekly', 'Monthly', 'Yearly'].map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => {
                          setFocusChartTab(tab);
                          setFocusChartPage(0);
                          setHoveredFocusIdx(null);
                        }}
                        className={`px-2.5 py-1 rounded-md text-[11px] transition ${
                          focusChartTab === tab
                            ? 'bg-[#2c2c31] text-white font-medium'
                            : 'text-gray-400 hover:text-gray-200'
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setFocusChartPage((p) => p + 1)}
                      className="w-6 h-6 rounded-md bg-[#2a2a30] hover:bg-[#35353d] flex items-center justify-center text-gray-300"
                      title="Previous Period"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setFocusChartPage((p) => p - 1)}
                      className="w-6 h-6 rounded-md bg-[#2a2a30] hover:bg-[#35353d] flex items-center justify-center text-gray-300"
                      title="Next Period"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-gray-400 mb-6">
                Top: {formatHoursMins(topFocusBucketMins).text} &nbsp;&nbsp; Average:{' '}
                {formatHoursMins(avgFocusBucketMins).text}
              </div>

              <div className="relative h-48 pl-7 flex flex-col justify-between">
                {focusYAxisTicks.map((val, idx) => (
                  <div
                    key={idx}
                    className="relative flex items-center border-b border-[#252529] w-full h-0"
                  >
                    <span className="absolute -left-7 text-[10px] text-gray-500">{val}</span>
                  </div>
                ))}

                <div className="absolute inset-0 left-7 flex items-end justify-between px-2 pt-2">
                  {focusChartData.map((col, idx) => {
                    const isHovered = hoveredFocusIdx === idx;
                    const maxAxisMins = maxFocusAxisHours * 60;
                    return (
                      <div
                        key={col.key}
                        onMouseEnter={() => setHoveredFocusIdx(idx)}
                        onMouseLeave={() => setHoveredFocusIdx(null)}
                        className="relative flex-1 h-full flex flex-col items-center justify-end group cursor-pointer"
                      >
                        {isHovered && (
                          <>
                            <div className="absolute -top-11 z-20 px-2.5 py-1 rounded-lg bg-[#f25551] text-white shadow-xl text-center whitespace-nowrap pointer-events-none">
                              <div className="text-xs font-semibold leading-tight">
                                {formatHoursMins(col.totalValue).text}
                              </div>
                              <div className="text-[10px] opacity-95 leading-tight">
                                {col.tooltipTitle}
                              </div>
                            </div>
                            <div className="absolute top-0 bottom-0 w-[1.5px] bg-[#f25551] pointer-events-none z-10" />
                          </>
                        )}

                        <div className="w-3 sm:w-4 flex flex-col-reverse rounded-t-xs overflow-hidden z-10">
                          {col.byProject.map((seg) => {
                            const hPct = Math.min(100, (seg.mins / maxAxisMins) * 100);
                            return (
                              <div
                                key={seg.projectId}
                                style={{
                                  height: `${Math.max(3, (hPct / 100) * 184)}px`,
                                  backgroundColor: seg.color,
                                }}
                                className="w-full border-t border-[#1c1c1f]/40"
                              />
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pl-7 mt-2 flex items-center justify-between text-[10px] text-gray-400">
                {focusChartData.map((col) => (
                  <div
                    key={col.key}
                    className={`flex-1 text-center truncate ${
                      col.isHighlight ? 'text-white font-semibold' : ''
                    }`}
                  >
                    {col.shortLabel}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-[#1c1c1f] border border-[#28282c] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <h3 className="text-sm font-semibold text-white">Task Chart</h3>

                <div className="flex items-center gap-2">
                  <div className="flex items-center bg-[#141416] p-0.5 rounded-lg border border-[#28282c]">
                    {['Daily', 'Weekly', 'Monthly', 'Yearly'].map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => {
                          setTaskChartTab(tab);
                          setTaskChartPage(0);
                          setHoveredTaskIdx(null);
                        }}
                        className={`px-2.5 py-1 rounded-md text-[11px] transition ${
                          taskChartTab === tab
                            ? 'bg-[#2c2c31] text-white font-medium'
                            : 'text-gray-400 hover:text-gray-200'
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setTaskChartPage((p) => p + 1)}
                      className="w-6 h-6 rounded-md bg-[#2a2a30] hover:bg-[#35353d] flex items-center justify-center text-gray-300"
                      title="Previous Period"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setTaskChartPage((p) => p - 1)}
                      className="w-6 h-6 rounded-md bg-[#2a2a30] hover:bg-[#35353d] flex items-center justify-center text-gray-300"
                      title="Next Period"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-gray-400 mb-6">
                Top : {topTaskBucketCount} Tasks &nbsp;&nbsp; Average : {avgTaskBucketCount} Tasks
              </div>

              <div className="relative h-48 pl-7 flex flex-col justify-between">
                {taskYAxisTicks.map((val, idx) => (
                  <div
                    key={idx}
                    className="relative flex items-center border-b border-[#252529] w-full h-0"
                  >
                    <span className="absolute -left-7 text-[10px] text-gray-500">{val}</span>
                  </div>
                ))}

                <div className="absolute inset-0 left-7 flex items-end justify-between px-2 pt-2">
                  {taskChartData.map((col, idx) => {
                    const isHovered = hoveredTaskIdx === idx;
                    return (
                      <div
                        key={col.key}
                        onMouseEnter={() => setHoveredTaskIdx(idx)}
                        onMouseLeave={() => setHoveredTaskIdx(null)}
                        className="relative flex-1 h-full flex flex-col items-center justify-end group cursor-pointer"
                      >
                        {isHovered && (
                          <>
                            <div className="absolute -top-11 z-20 px-2.5 py-1 rounded-lg bg-[#f25551] text-white shadow-xl text-center whitespace-nowrap pointer-events-none">
                              <div className="text-xs font-semibold leading-tight">
                                {col.totalValue} Tasks
                              </div>
                              <div className="text-[10px] opacity-95 leading-tight">
                                {col.tooltipTitle}
                              </div>
                            </div>
                            <div className="absolute top-0 bottom-0 w-[1.5px] bg-[#f25551] pointer-events-none z-10" />
                          </>
                        )}

                        <div className="w-3 sm:w-4 flex flex-col-reverse rounded-t-xs overflow-hidden z-10">
                          {col.byProject.map((seg) => {
                            const hPct = Math.min(100, (seg.count / maxTaskAxisCount) * 100);
                            return (
                              <div
                                key={seg.projectId}
                                style={{
                                  height: `${Math.max(4, (hPct / 100) * 184)}px`,
                                  backgroundColor: seg.color,
                                }}
                                className="w-full border-t border-[#1c1c1f]/40"
                              />
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pl-7 mt-2 flex items-center justify-between text-[10px] text-gray-400">
                {taskChartData.map((col) => (
                  <div
                    key={col.key}
                    className={`flex-1 text-center truncate ${
                      col.isHighlight ? 'text-white font-semibold' : ''
                    }`}
                  >
                    {col.shortLabel}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Row 5: Real-Time Study Trend Graph (Edge-Aligned Blue Baseline + Dynamic Average) */}
          <div className="rounded-xl bg-[#1c1c1f] border border-[#28282c] p-5">
            {(() => {
              const monthNamesShort = [
                'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
              ];
              const weekdayNamesShort = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
              const fmtLocal = (dt) => {
                const y = dt.getFullYear();
                const m = String(dt.getMonth() + 1).padStart(2, '0');
                const day = String(dt.getDate()).padStart(2, '0');
                return `${y}-${m}-${day}`;
              };

              let trendPoints = [];
              let periodRangeBadge = '';
              let fixedMaxAxisHours = 16;

              if (studyTrendTab === 'Daily') {
                fixedMaxAxisHours = 16;
                for (let i = 13; i >= 0; i--) {
                  const offsetDays = -studyTrendPage * 14 - i;
                  const d = new Date();
                  d.setHours(0, 0, 0, 0);
                  d.setDate(d.getDate() + offsetDays);
                  const dStr = fmtLocal(d);
                  const mins = validSessions
                    .filter((s) => s.date === dStr)
                    .reduce((acc, s) => acc + s.durationMins, 0);
                  const label =
                    offsetDays === 0
                      ? 'Today'
                      : offsetDays === -1
                      ? 'Yesterday'
                      : `${monthNamesShort[d.getMonth()]} ${d.getDate()}`;
                  trendPoints.push({
                    key: dStr,
                    label,
                    fullTitle: `${d.getDate()} ${monthNamesShort[d.getMonth()]} ${d.getFullYear()}`,
                    mins,
                    isHighlight: offsetDays === 0,
                  });
                }
                periodRangeBadge = `${trendPoints[0]?.fullTitle} – ${trendPoints[trendPoints.length - 1]?.fullTitle}`;
              } else if (studyTrendTab === 'Weekly') {
                fixedMaxAxisHours = 16;
                const now = new Date();
                now.setHours(0, 0, 0, 0);
                const dayOfWeek = (now.getDay() + 6) % 7;
                const weekMonday = new Date(now);
                weekMonday.setDate(now.getDate() - dayOfWeek - studyTrendPage * 7);

                for (let i = 0; i < 7; i++) {
                  const d = new Date(weekMonday);
                  d.setDate(weekMonday.getDate() + i);
                  const dStr = fmtLocal(d);
                  const mins = validSessions
                    .filter((s) => s.date === dStr)
                    .reduce((acc, s) => acc + s.durationMins, 0);
                  const isToday = dStr === todayStr;
                  trendPoints.push({
                    key: dStr,
                    label: isToday
                      ? `Today (${weekdayNamesShort[i]})`
                      : `${weekdayNamesShort[i]} ${d.getDate()}`,
                    fullTitle: `${weekdayNamesShort[i]}, ${d.getDate()} ${monthNamesShort[d.getMonth()]} ${d.getFullYear()}`,
                    mins,
                    isHighlight: isToday,
                  });
                }
                const wkEnd = new Date(weekMonday);
                wkEnd.setDate(weekMonday.getDate() + 6);
                periodRangeBadge = `${weekMonday.getDate()} ${monthNamesShort[weekMonday.getMonth()]} – ${wkEnd.getDate()} ${monthNamesShort[wkEnd.getMonth()]} ${wkEnd.getFullYear()}`;
              } else if (studyTrendTab === 'Monthly') {
                fixedMaxAxisHours = 16;
                const now = new Date();
                const targetMonthDate = new Date(
                  now.getFullYear(),
                  now.getMonth() - studyTrendPage,
                  1
                );
                const y = targetMonthDate.getFullYear();
                const m = targetMonthDate.getMonth();
                const daysInMonth = new Date(y, m + 1, 0).getDate();

                for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
                  const dStr = `${y}-${String(m + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                  const mins = validSessions
                    .filter((s) => s.date === dStr)
                    .reduce((acc, s) => acc + s.durationMins, 0);
                  const isToday = dStr === todayStr;
                  trendPoints.push({
                    key: dStr,
                    label: isToday ? 'Today' : `${dayNum}`,
                    fullTitle: `${dayNum} ${monthNamesShort[m]} ${y}`,
                    mins,
                    isHighlight: isToday,
                  });
                }
                periodRangeBadge = `${monthNamesShort[m]} ${y} (${daysInMonth} Days)`;
              } else {
                const now = new Date();
                const targetYear = now.getFullYear() - studyTrendPage;
                for (let m = 0; m < 12; m++) {
                  const prefix = `${targetYear}-${String(m + 1).padStart(2, '0')}`;
                  const mins = validSessions
                    .filter((s) => s.date && s.date.startsWith(prefix))
                    .reduce((acc, s) => acc + s.durationMins, 0);
                  const isCurrentMonth =
                    targetYear === now.getFullYear() && m === now.getMonth();
                  trendPoints.push({
                    key: prefix,
                    label: monthNamesShort[m],
                    fullTitle: `${monthNamesShort[m]} ${targetYear}`,
                    mins,
                    isHighlight: isCurrentMonth,
                  });
                }
                const maxMonthHours = Math.max(
                  16,
                  ...trendPoints.map((p) => Math.ceil(p.mins / 60))
                );
                fixedMaxAxisHours = Math.max(16, Math.ceil(maxMonthHours / 8) * 8);
                periodRangeBadge = `Year ${targetYear} (Jan – Dec)`;
              }

              const yTicks = Array.from({ length: 9 }, (_, idx) =>
                Math.round(fixedMaxAxisHours - idx * (fixedMaxAxisHours / 8))
              );

              const svgW = 860;
              const svgH = 220;
              const padL = 0;
              const padR = 0;
              const padT = 26;
              const padB = 18;
              const plotW = svgW - padL - padR;
              const plotH = svgH - padT - padB;
              const nCols = Math.max(1, trendPoints.length);

              const coords = trendPoints.map((d, idx) => {
                const prevMins = idx > 0 ? trendPoints[idx - 1].mins : d.mins;
                const trendDir =
                  idx === 0
                    ? 'neutral'
                    : d.mins > prevMins
                    ? 'up'
                    : d.mins < prevMins
                    ? 'down'
                    : 'neutral';
                const pointColor =
                  trendDir === 'up'
                    ? '#22c55e'
                    : trendDir === 'down'
                    ? '#ef5350'
                    : '#3b82f6';

                const x = padL + ((idx + 0.5) / nCols) * plotW;
                const clampedHours = Math.min(fixedMaxAxisHours, d.mins / 60);
                const y =
                  padT +
                  plotH -
                  (clampedHours / Math.max(1, fixedMaxAxisHours)) * plotH;
                return { ...d, x, y, trendDir, pointColor };
              });

              const areaPoints =
                coords.length > 0
                  ? `0,${padT + plotH} ` +
                    coords.map((c) => `${c.x},${c.y}`).join(' ') +
                    ` ${svgW},${padT + plotH}`
                  : '';

              const totalWindowMins = trendPoints.reduce((acc, p) => acc + p.mins, 0);
              const avgWindowMins = Math.round(
                totalWindowMins / Math.max(1, trendPoints.length)
              );

              return (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#3b82f6]" />
                        <h3 className="text-sm font-semibold text-white">
                          {studyTrendTab} Study Trend
                        </h3>
                      </div>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        {periodRangeBadge} &bull; Average:{' '}
                        <span className="text-gray-200 font-medium">
                          {formatHoursMins(avgWindowMins).text}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="flex items-center bg-[#141416] p-0.5 rounded-lg border border-[#28282c]">
                        {['Daily', 'Weekly', 'Monthly', 'Yearly'].map((tab) => (
                          <button
                            key={tab}
                            type="button"
                            onClick={() => {
                              setStudyTrendTab(tab);
                              setStudyTrendPage(0);
                            }}
                            className={`px-3 py-1 rounded-md text-xs transition ${
                              studyTrendTab === tab
                                ? 'bg-[#2c2c31] text-white font-medium shadow'
                                : 'text-gray-400 hover:text-gray-200'
                            }`}
                          >
                            {tab}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1">
                        {studyTrendPage !== 0 && (
                          <button
                            type="button"
                            onClick={() => setStudyTrendPage(0)}
                            className="px-2 py-1 rounded-md bg-[#26262b] hover:bg-[#323238] text-[10px] text-gray-300 transition mr-0.5"
                          >
                            Current
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setStudyTrendPage((p) => p + 1)}
                          title="Previous Period"
                          className="w-7 h-7 rounded-lg bg-[#2a2a30] hover:bg-[#35353d] flex items-center justify-center text-gray-300 hover:text-white transition"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setStudyTrendPage((p) => p - 1)}
                          title="Next Period"
                          className="w-7 h-7 rounded-lg bg-[#2a2a30] hover:bg-[#35353d] flex items-center justify-center text-gray-300 hover:text-white transition"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-stretch gap-3">
                    <div
                      className="flex flex-col justify-between text-[11px] text-gray-500 w-10 text-right shrink-0"
                      style={{ paddingTop: '20px', paddingBottom: '28px' }}
                    >
                      {yTicks.map((hr, idx) => (
                        <span key={idx}>{hr === 0 ? '0' : `${hr}h`}</span>
                      ))}
                    </div>

                    <div className="flex-1 overflow-x-auto">
                      <div className="min-w-[660px]">
                        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-56 overflow-visible">
                          <defs>
                            <linearGradient id="studyTrendGradBlue" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.26" />
                              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.0" />
                            </linearGradient>
                          </defs>

                          {yTicks.map((hr, idx) => {
                            const y = padT + (idx / 8) * plotH;
                            return (
                              <line
                                key={idx}
                                x1={0}
                                y1={y}
                                x2={svgW}
                                y2={y}
                                stroke={idx === 8 ? '#333338' : '#26262b'}
                                strokeWidth={idx === 8 ? '1.5' : '1'}
                                strokeDasharray={idx === 8 ? '' : '4 5'}
                              />
                            );
                          })}

                          {areaPoints && (
                            <polygon points={areaPoints} fill="url(#studyTrendGradBlue)" />
                          )}

                          {coords.length > 0 && (
                            <line
                              x1={0}
                              y1={padT + plotH}
                              x2={coords[0].x}
                              y2={coords[0].y}
                              stroke={coords[0].pointColor}
                              strokeWidth="3"
                              strokeLinecap="round"
                            />
                          )}

                          {coords.map((pt, idx) => {
                            if (idx === 0) return null;
                            const prev = coords[idx - 1];
                            return (
                              <line
                                key={`seg-${pt.key}`}
                                x1={prev.x}
                                y1={prev.y}
                                x2={pt.x}
                                y2={pt.y}
                                stroke={pt.pointColor}
                                strokeWidth="3"
                                strokeLinecap="round"
                              />
                            );
                          })}

                          {coords.length > 0 && (
                            <line
                              x1={coords[coords.length - 1].x}
                              y1={coords[coords.length - 1].y}
                              x2={svgW}
                              y2={coords[coords.length - 1].y}
                              stroke="#3b82f6"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                            />
                          )}

                          {coords.map((pt) => {
                            const showLabel =
                              studyTrendTab !== 'Monthly' ||
                              pt.mins > 0 ||
                              pt.isHighlight;
                            return (
                              <g key={pt.key} className="group cursor-pointer">
                                <title>{`${pt.fullTitle}: ${formatHoursMins(pt.mins).text}`}</title>
                                {showLabel && (
                                  <text
                                    x={pt.x}
                                    y={pt.y - 11}
                                    textAnchor="middle"
                                    fill={
                                      pt.isHighlight
                                        ? '#60a5fa'
                                        : pt.mins > 0
                                        ? pt.pointColor
                                        : '#6b7280'
                                    }
                                    fontSize={studyTrendTab === 'Monthly' ? '9' : '10'}
                                    fontWeight={pt.isHighlight || pt.mins > 0 ? '600' : '400'}
                                  >
                                    {pt.mins > 0 ? formatHoursMins(pt.mins).text : '0m'}
                                  </text>
                                )}

                                {pt.isHighlight && (
                                  <circle
                                    cx={pt.x}
                                    cy={pt.y}
                                    r="9"
                                    fill={pt.pointColor}
                                    fillOpacity="0.22"
                                  />
                                )}

                                <circle
                                  cx={pt.x}
                                  cy={pt.y}
                                  r={studyTrendTab === 'Monthly' ? '3.5' : '4.5'}
                                  fill="#1c1c1f"
                                  stroke={pt.pointColor}
                                  strokeWidth="2.8"
                                />
                              </g>
                            );
                          })}
                        </svg>

                        <div className="flex items-center justify-between mt-1">
                          {coords.map((pt) => (
                            <div
                              key={pt.key}
                              className={`text-center truncate ${
                                studyTrendTab === 'Monthly' ? 'text-[9px]' : 'text-[10px]'
                              } ${
                                pt.isHighlight ? 'text-[#60a5fa] font-semibold' : 'text-gray-400'
                              }`}
                              style={{ width: `${100 / coords.length}%` }}
                            >
                              {pt.label}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // 11. RENDER: SETTINGS MODAL
  // ============================================================================
  const renderSettingsModal = () => {
    const alarmOptions = [
      'None',
      'Alien Fanfare',
      'Marimba Chime',
      'Telemetry Alert',
      'Quantum Sonar',
      'Cyber Blip',
      'Timer',
      'Bell1',
      'Bell2',
      'Beeps',
      'Bicycle Bell',
      'Toy Noisemaker Honk',
      'Clown Horn',
    ];

    const whiteNoiseOptions = [
      { id: 'None', label: 'None', accent: '#3f3f46', isNone: true },
      { id: 'Tic-tac', label: 'Tic-tac', accent: '#d6b49c' },
      { id: 'Countdown', label: 'Countdown', accent: '#f59e0b' },
      { id: 'Wind With Crickets', label: 'Wind With Crickets', accent: '#3b82f6' },
      { id: 'Class Room', label: 'Class Room', accent: '#eab308' },
      { id: 'Wilderness', label: 'Wilderness', accent: '#10b981' },
      { id: 'Stream', label: 'Stream', accent: '#06b6d4' },
      { id: 'Ocean Shore', label: 'Ocean Shore', accent: '#0284c7' },
      { id: 'Rain', label: 'Rain', accent: '#60a5fa' },
      { id: 'Cafe', label: 'Cafe', accent: '#b45309' },
      { id: 'Bonfire', label: 'Bonfire', accent: '#f97316' },
      { id: 'Library', label: 'Library', accent: '#92400e' },
      { id: 'Wind', label: 'Wind', accent: '#a3e635' },
      { id: 'Frogs At Night', label: 'Frogs At Night', accent: '#2563eb' },
    ];

    const smartListItems = [
      { key: 'today', label: 'Today', icon: Sun, color: '#22c55e' },
      { key: 'overdue', label: 'Overdue', icon: AlertCircle, color: '#ef5350' },
      { key: 'tomorrow', label: 'Tomorrow', icon: Sunrise, color: '#f97316' },
      { key: 'week', label: 'This Week', icon: Calendar, color: '#a855f7' },
      { key: 'next7', label: 'Next 7 Days', icon: CalendarDays, color: '#14b8a6' },
      { key: 'highPriority', label: 'High Priority', icon: Flag, color: '#ef5350' },
      { key: 'mediumPriority', label: 'Medium Priority', icon: Flag, color: '#eab308' },
      { key: 'lowPriority', label: 'Low Priority', icon: Flag, color: '#22c55e' },
      { key: 'planned', label: 'Planned', icon: CalendarCheck, color: '#3b82f6' },
      { key: 'all', label: 'All', icon: LayoutGrid, color: '#f97316' },
      { key: 'someday', label: 'Someday', icon: CalendarClock, color: '#8b5cf6' },
      { key: 'completed', label: 'Completed', icon: CheckCircle2, color: '#6b7280' },
      { key: 'tasks', label: 'Productive Task', icon: Inbox, color: '#3b82f6' },
    ];

    const smartVisibility = settings.smartListVisibility || DEFAULT_SETTINGS.smartListVisibility;

    const androidSettingsMenu = nativeAndroidFocus && settingsTab === 'menu';
    const settingsLabels = {menu:'Settings',account:'Account',premium:'Premium',pomodoro:'Pomodoro Timer',projects:'Project Management',general:'General',appearance:'Appearance',about:'About',sync:'Sync'};
    const syncLabel = {local:'Local only',pending:'Checking cloud',synced:'Synced',offline:'Offline',changed:'Retry required',conflict:'Conflict — review required'}[cloudSync.status] || 'Not checked';
    const cloudSettings = (
                  <div className="rounded-xl border border-[#34343b] p-3 space-y-3" data-cloud-sync-status={cloudSync.status}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong className="text-sm">Cloud synchronization</strong>
                      <span className="text-xs text-gray-300">{{local:'Local only',pending:'Checking cloud',synced:'Synced',offline:'Cloud unavailable / local data retained',changed:'Cloud changed — retry required',conflict:'Conflict — automatic writes paused'}[cloudSync.status]}</span>
                    </div>
                    {!user?.isLocal && <button type="button" className="px-3 py-2 rounded-lg border border-[#34343b] text-xs" onClick={cloudSync.retry}>Retry sync</button>}
                    {cloudSync.status==='conflict' && <div className="space-y-2">
                      <p className="text-xs text-amber-400">Local and cloud copies differ. Export both before choosing. No automatic overwrite will occur.</p>
                      <div className="flex flex-wrap gap-2">
                        {cloudSync.conflict?.remote && <button type="button" className="px-3 py-2 rounded-lg border border-[#34343b] text-xs" onClick={() => downloadBackup(JSON.stringify(backupEnvelope(cloudSync.conflict.remote),null,2), 'focus-cloud-conflict.json')}>Export cloud copy</button>}
                        <button type="button" className="px-3 py-2 rounded-lg border border-[#34343b] text-xs" onClick={() => {
                          if (window.confirm('Keep this device’s planner data and replace the reviewed cloud copy? A local recovery copy of the cloud data will be saved first.')) cloudSync.resolve('local');
                        }}>Keep local copy</button>
                        {cloudSync.conflict?.remote && <button type="button" className="px-3 py-2 rounded-lg border border-[#34343b] text-xs" onClick={() => {
                          if (window.confirm('Use the reviewed cloud copy instead of current device planner data? A local recovery copy will be saved first.')) cloudSync.resolve('cloud');
                        }}>Use cloud copy</button>}
                      </div>
                    </div>}
                    <button type="button" className="px-3 py-2 rounded-lg border border-[#34343b] text-xs" onClick={() => {
                      try {
                        const copies = ['local','cloud'].map(side => ({side,raw:localStorage.getItem('ftd_conflict_'+side+'_recovery_v3_'+user?.id)})).filter(x=>x.raw);
                        if(!copies.length) {showToast('No saved conflict recovery copies');return;}
                        copies.forEach(x=>downloadBackup(x.raw,'focus-conflict-'+x.side+'-recovery.json'));
                      } catch {showToast('Could not read conflict recovery copies');}
                    }}>Export saved conflict recovery</button>
                  </div>
    );
    const settingsMenuRow = (id, label, Icon, detail = '') => (
      <button key={id} type="button" className="ftd-android-settings-row" onClick={() => setSettingsTab(id)}>
        <Icon className="w-5 h-5 shrink-0" />
        <span className="ftd-android-settings-row-label">{label}</span>
        {detail && <span className="ftd-android-settings-detail">{detail}</span>}
        <ChevronRight className="w-4 h-4 shrink-0" />
      </button>
    );
    return (
      <div
        onClick={() => setOpenAlarmDropdown(null)}
        data-settings-page="true"
        className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-4xl rounded-2xl bg-[#18181b] border border-[#2a2a2f] shadow-2xl overflow-hidden flex flex-col h-[88vh]"
        >
          <div className="px-6 py-4 border-b border-[#26262a] flex items-center justify-between shrink-0">
            {nativeAndroidFocus ? (
              <button type="button" aria-label={androidSettingsMenu ? 'Close settings' : 'Back to settings'} className="ftd-android-settings-back" onClick={() => {
                if (androidSettingsMenu) closeAndroidPage('settings');
                else setSettingsTab('menu');
              }}><ChevronLeft className="w-5 h-5" /></button>
            ) : <div className="w-6" />}
            <h2 className="text-base font-semibold text-white tracking-wide">{nativeAndroidFocus ? (settingsLabels[settingsTab] || 'Settings') : 'Settings'}</h2>
            <button
              type="button"
              onClick={() => closeAndroidPage('settings')}
              className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="ftd-settings-layout flex flex-1 overflow-hidden">
            {!nativeAndroidFocus && <div className="ftd-settings-tabs w-44 sm:w-56 bg-[#161619] border-r border-[#242429] p-3 space-y-1 shrink-0 overflow-y-auto">
              {[
                { id: 'account', label: 'Account', icon: User, iconColor: 'text-gray-300' },
                { id: 'premium', label: 'Premium', icon: Crown, iconColor: 'text-amber-400' },
                { id: 'general', label: 'General', icon: Sliders, iconColor: 'text-gray-300' },
                { id: 'pomodoro', label: 'Pomodoro Timer', icon: Timer, iconColor: 'text-gray-300' },
                { id: 'projects', label: 'Projects', icon: FolderKanban, iconColor: 'text-gray-300' },
                { id: 'appearance', label: 'Appearance', icon: Palette, iconColor: 'text-gray-300' },
                { id: 'about', label: 'About', icon: Info, iconColor: 'text-gray-300' },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = settingsTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    data-settings-tab={tab.id}
                    aria-pressed={active}
                    type="button"
                    onClick={() => setSettingsTab(tab.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition ${
                      active
                        ? 'bg-[#2a2a2f] text-white'
                        : 'text-gray-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${tab.iconColor}`} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>}

            {androidSettingsMenu ? (
              <div className="ftd-android-settings-menu" data-android-settings-menu="true">
                <button type="button" className="ftd-android-settings-profile" onClick={() => setSettingsTab('account')} aria-label="Account settings">
                  {settings.avatarUrl ? <img src={settings.avatarUrl} alt="" /> : <span className="ftd-android-settings-avatar"><User className="w-7 h-7" /></span>}
                  <span className="ftd-android-settings-profile-text"><strong>{settings.username || 'Account'}</strong><small>Account &amp; backup</small></span>
                  <ChevronRight className="w-5 h-5 shrink-0" />
                </button>
                <div className="ftd-android-settings-group ftd-android-settings-premium">{settingsMenuRow('premium','Premium',Crown)}</div>
                <div className="ftd-android-settings-group">
                  {settingsMenuRow('pomodoro','Pomodoro Timer',Timer)}
                  {settingsMenuRow('projects','Project Management',FolderKanban)}
                </div>
                <div className="ftd-android-settings-group">
                  {settingsMenuRow('general','General',Sliders)}
                  {settingsMenuRow('appearance','Appearance',Palette)}
                </div>
                <div className="ftd-android-settings-group">
                  {settingsMenuRow('about','About',Info)}
                </div>
                <div className="ftd-android-settings-group">
                  {settingsMenuRow('sync','Sync',RefreshCw,syncLabel)}
                </div>
              </div>
            ) : (
            <div key={nativeAndroidFocus ? settingsTab : "settings-content"} className="ftd-settings-content flex-1 min-w-0 p-6 sm:p-8 overflow-y-auto text-sm">
              {settingsTab === 'account' && (
                <div className="ftd-account-settings max-w-lg space-y-6">
                  <section className="focus-account-card focus-profile-card" aria-label="Personal profile">
                    <h3 className="focus-account-section-title">Personal profile</h3>
                  <div className="focus-profile-avatar-row">
                    <div className="focus-profile-avatar">
                      {settings.avatarUrl ? (
                        <img
                          src={settings.avatarUrl}
                          alt="Avatar"
                          className="focus-avatar-image rounded-full object-cover border border-white/20"
                        />
                      ) : (
                        <div className="focus-avatar-image rounded-full bg-[#e4e4e7] flex items-center justify-center text-gray-500">
                          <User className="w-12 h-12" />
                        </div>
                      )}
                      <div className="focus-avatar-details"><strong>{settings.username || "Account"}</strong><small>{user?.email || "Offline account"}</small>
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            setSettings((prev) => ({
                              ...prev,
                              avatarUrl: String(reader.result || ''),
                            }));
                            showToast('Avatar updated!');
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        className="px-4 py-1.5 rounded-lg bg-[#222226] hover:bg-[#2c2c32] border border-[#34343b] text-xs text-gray-200 transition"
                      >
                        Upload photo
                      </button>
                      </div>
                    </div>
                  </div>

                  <div className="focus-account-field">
                    <label htmlFor="focus-profile-name" className="text-gray-200 text-xs sm:text-sm">Username</label>
                    <input
                      type="text" id="focus-profile-name" maxLength={40}
                      value={settings.username}
                      onChange={(e) => setSettings(prev => ({ ...prev, username: e.target.value }))}
                      onBlur={() => setSettings(prev => normalizeProfileSettings(prev,user))}
                      className="px-3.5 py-2 rounded-lg bg-[#222226] border border-[#34343b] text-white text-xs sm:text-sm w-56 focus:outline-none focus:border-[#ef5350]"
                    />
                  </div>

                  </section>
                  <section className="focus-account-card" aria-label="Session and sharing">
                    <h3 className="focus-account-section-title">Session &amp; sharing</h3>
                    <div className="focus-account-actions">
                      <button type="button" onClick={async()=>{try{const result=await shareAppLink();if(result==='copied')showToast('Focus Pro Personal Edition link copied.');}catch(error){showToast(error?.message||'Unable to share app.');}}} className="px-3 py-2 rounded-lg bg-[#222226] border border-[#34343b] text-xs text-gray-200">Share App</button>
                      <button type="button" disabled={accountSigningOut} onClick={async()=>{if(accountSignOutLock.current)return;accountSignOutLock.current=true;setAccountSigningOut(true);try{await onLogout();}catch(error){showToast(error?.message||'Sign out failed. Try again.');}finally{accountSignOutLock.current=false;setAccountSigningOut(false);}}} className="px-3 py-2 rounded-lg bg-[#222226] border border-[#ef5350]/70 text-xs text-[#ef5350]">{accountSigningOut?'Signing out...':'Logout'}</button>
                    </div>
                  </section>
                  <section className="focus-account-card" aria-label="Security">
                    <h3 className="focus-account-section-title">Account &amp; security</h3>
                  <div className="focus-account-field">
                    <span className="text-gray-200 text-xs sm:text-sm">Email address</span>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-gray-200 text-xs sm:text-sm">{user?.email || (user?.isLocal ? 'Offline account' : settings.email)}</span>
                      <button
                        type="button"
                        onClick={() => {
                          if(user?.isLocal){showToast('Sign in to a cloud account to change its email.');return;}
                          setTempEmail(user?.email || settings.email);
                          setAccountModal('email');
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-[#222226] hover:bg-[#2c2c32] border border-[#34343b] text-xs text-gray-200 transition"
                      >
                        Change email
                      </button>
                    </div>
                  </div>

                  <div className="focus-account-field">
                    <span className="text-gray-200 text-xs sm:text-sm">Password</span>
                    <button
                      type="button"
                      onClick={() => {
                        if(user?.isLocal){showToast('Sign in to a cloud account to change its password.');return;}
                        setTempPassword('');setTempPasswordConfirm('');
                        setAccountModal('password');
                      }}
                      className="px-4 py-1.5 rounded-lg bg-[#222226] hover:bg-[#2c2c32] border border-[#34343b] text-xs text-gray-200 transition"
                    >
                      Change Password
                    </button>
                  </div>

                  </section>
                  <section className="focus-account-card focus-danger-card" aria-label="Account management">
                    <h3 className="focus-account-section-title">Account management</h3>
                    <p className="focus-account-description">Manage or reset your planner data.</p>
                    <div className="focus-account-actions">
                      <button
                        type="button"
                        onClick={() => setAccountModal('deleteData')}
                        className="px-4 py-1.5 rounded-lg bg-[#222226] hover:bg-[#ef5350]/15 border border-[#ef5350]/70 text-xs text-[#ef5350] transition"
                      >
                        Delete Data
                      </button>
                      <button
                        type="button"
                        onClick={() => showToast('Account deletion is not available in this build. Delete Data only resets planner records.')}
                        className="px-4 py-1.5 rounded-lg bg-[#222226] hover:bg-[#ef5350]/15 border border-[#ef5350]/70 text-xs text-[#ef5350] transition"
                      >
                        Delete Account
                      </button>
                    </div>
                  </section>

                  <section className="focus-account-card" aria-label="Backup and restore">
                    <h3 className="focus-account-section-title">Backup &amp; restore</h3>
                    <p className="focus-account-description">Export or restore your planner records.</p>
                    <div className="focus-account-actions">
                    <button
                      type="button"
                      onClick={handleExportBackup}
                      className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#222226] hover:bg-[#2c2c32] border border-[#34343b] text-xs text-gray-200 transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export JSON Backup
                    </button>
                    <input
                      ref={backupInputRef}
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={handleImportBackup}
                    />
                    <button
                      type="button"
                      onClick={() => backupInputRef.current?.click()}
                      className="px-3.5 py-2 rounded-lg bg-[#222226] hover:bg-[#2c2c32] border border-[#34343b] text-xs text-gray-200 transition"
                    >
                      Import / Restore Backup
                    </button>
                    </div>
                  </section>
                  {!nativeAndroidFocus && (<>
                  <p className="pt-2 text-[11px] text-gray-500">
                    Restore replaces planner data. A verified local recovery copy is saved first; signed-in changes may sync to the cloud. Notification history is device-local.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="px-3 py-2 rounded-lg border border-[#34343b] text-xs" onClick={() => {
                      try {
                        const raw = localStorage.getItem(restoreRecoveryKey);
                        if (!raw) { showToast('No recovery copy available'); return; }
                        const restored = parseBackup(JSON.parse(raw), DEFAULT_SETTINGS);
                        setPendingBackupRestore({restored, summary: `${restored.projects.length} projects, ${restored.tasks.length} tasks, and ${restored.sessions.length} focus sessions`, fileName:'Local pre-restore recovery'});
                      } catch { showToast('Recovery copy cannot be read'); }
                    }}>Recover previous planner data</button>
                  </div>
                  <div className="rounded-xl border border-[#34343b] p-3 space-y-2" data-reminder-permission={reminderPermission}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong className="text-sm">Reminder notifications</strong>
                      <span className="text-xs text-gray-300">{reminderPermission ? 'System notifications enabled' : 'In-app reminders only / system permission unavailable'}</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="px-3 py-2 rounded-lg border border-[#34343b] text-xs" onClick={async () => {
                        soundEngine.init();
                        const granted = await requestNotificationPermission();
                        setReminderPermission(Boolean(granted));
                        showToast(granted ? 'System notifications enabled' : 'System notification permission unavailable');
                      }}>Enable notifications</button>
                      <button type="button" className="px-3 py-2 rounded-lg border border-[#34343b] text-xs" onClick={async () => {
                        soundEngine.playAlarm(settings.focusAlarm || 'Alien Fanfare');
                        addNotification('Reminder test','Test alarm and notification requested.','reminder');
                        await testNativeNotification();
                        showToast('Test alarm requested');
                      }}>Test reminder</button>
                    </div>
                    <p className="text-xs text-gray-400">Web and Windows reminders require the app to remain open. Delayed reminders within the last hour are checked on resume. Sound depends on device settings and audio permission.</p>
                  </div>
                  </>)}
                  {!nativeAndroidFocus && cloudSettings}
                </div>
              )}

              {nativeAndroidFocus && settingsTab === 'sync' && <div className="max-w-lg space-y-4">{cloudSettings}</div>}

              {settingsTab === 'premium' && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[#2c2c32] bg-[#1b1b1f] p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {[
                      { title: 'Synchronize data within all devices.', color: '#ef5350', icon: RefreshCw },
                      { title: 'Check more historical pomodoro records and completed tasks.', color: '#f59e0b', icon: Clock },
                      { title: 'Cloud backup.', color: '#3b82f6', icon: Download },
                      { title: 'Add and edit pomodoro records manually.', color: '#22c55e', icon: Timer },
                      { title: 'Detailed statistics report.', color: '#ef5350', icon: BarChart3 },
                      { title: 'Feature of repeating tasks.', color: '#3b82f6', icon: Check },
                      { title: 'Unlimited quantity of projects.', color: '#2dd4bf', icon: FolderKanban },
                      { title: 'Feature of reminding tasks.', color: '#ef5350', icon: Bell },
                      { title: 'Tags for tasks.', color: '#fb923c', icon: Tag },
                      { title: 'More white noise and alarm sounds.', color: '#3b82f6', icon: Music },
                      { title: 'Folders for projects.', color: '#ef5350', icon: Folder },
                      { title: 'More Themes.', color: '#f97316', icon: Palette },
                    ].map((feat, idx) => {
                      const FeatIcon = feat.icon;
                      return (
                        <div key={idx} className="flex items-start gap-3.5">
                          <div
                            className="p-2 rounded-xl shrink-0"
                            style={{ backgroundColor: `${feat.color}20`, color: feat.color }}
                          >
                            <FeatIcon className="w-5 h-5" />
                          </div>
                          <span className="text-xs sm:text-sm text-gray-200 leading-snug">
                            {feat.title}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="text-center text-xs text-emerald-400 font-medium">
                    Personal Edition: All Pro Features Active
                  </div>
                </div>
              )}

              {settingsTab === 'general' && (
                <div className="max-w-lg space-y-6">
                  <div className="space-y-4">
                    <ToggleRow
                      label="Play task completion sound"
                      checked={settings.playCompletionSound}
                      onChange={(val) => setSettings({ ...settings, playCompletionSound: val })}
                    />
                    <ToggleRow
                      label="Futuristic UI click sound"
                      checked={settings.clickSoundEnabled ?? true}
                      onChange={(val) => {
                        setSettings({ ...settings, clickSoundEnabled: val });
                        soundEngine.setClickSettings(
                          val,
                          (settings.clickSoundVolume ?? 75) / 100,
                          settings.clickSoundStyle || 'Alien Tech Click'
                        );
                        if (val) soundEngine.playTechClick();
                      }}
                    />
                    {(settings.clickSoundEnabled ?? true) && (
                      <div className="space-y-3 pl-2">
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-gray-300 text-xs sm:text-sm">Click Sound Effect</span>
                          <select
                            value={settings.clickSoundStyle || 'Alien Tech Click'}
                            onChange={(e) => {
                              const nextStyle = e.target.value;
                              setSettings({ ...settings, clickSoundStyle: nextStyle });
                              soundEngine.setClickSettings(
                                true,
                                (settings.clickSoundVolume ?? 75) / 100,
                                nextStyle
                              );
                              soundEngine.playTechClick(nextStyle);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#222226] border border-[#34343b] text-white text-xs w-44 focus:outline-none"
                          >
                            <option value="Alien Tech Click">Alien Tech Click</option>
                            <option value="Cyber Blip">Cyber Blip</option>
                            <option value="Telemetry Pulse">Telemetry Pulse</option>
                            <option value="Quantum Sonar">Quantum Sonar</option>
                          </select>
                        </div>

                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-2">
                            <span className="text-gray-300 text-xs sm:text-sm">Click Sound Volume</span>
                            <span className="text-[11px] text-gray-400 tabular-nums">
                              {settings.clickSoundVolume ?? 75}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={settings.clickSoundVolume ?? 75}
                            onChange={(e) => {
                              const nextVol = Number(e.target.value);
                              setSettings({ ...settings, clickSoundVolume: nextVol });
                              soundEngine.setClickSettings(
                                true,
                                nextVol / 100,
                                settings.clickSoundStyle || 'Alien Tech Click'
                              );
                            }}
                            onMouseUp={() => soundEngine.playTechClick()}
                            onTouchEnd={() => soundEngine.playTechClick()}
                            style={{ accentColor: '#f25551' }}
                            className="w-44 h-1.5 rounded-lg cursor-pointer"
                          />
                        </div>
                      </div>
                    )}
                    <ToggleRow
                      label="Add new tasks on top"
                      checked={settings.addTasksOnTop}
                      onChange={(val) => setSettings({ ...settings, addTasksOnTop: val })}
                    />
                  </div>

                  <div className="border-t border-[#26262a] pt-5 space-y-4">
                    <h4 className="text-xs sm:text-sm font-semibold text-white">Feature toggles</h4>
                    <ToggleRow
                      label="Focus Time Ranking"
                      checked={settings.focusTimeRanking}
                      onChange={(val) => setSettings({ ...settings, focusTimeRanking: val })}
                    />
                    <ToggleRow
                      label="Forest"
                      checked={settings.forestFeature}
                      onChange={(val) => setSettings({ ...settings, forestFeature: val })}
                    />
                    <ToggleRow
                      label="Group"
                      checked={settings.groupFeature}
                      onChange={(val) => setSettings({ ...settings, groupFeature: val })}
                    />
                    <ToggleRow
                      label="Projects Section (Sidebar)"
                      checked={settings.showProjectsSection ?? true}
                      onChange={(val) => setSettings({ ...settings, showProjectsSection: val })}
                    />
                  </div>
                </div>
              )}

              {settingsTab === 'pomodoro' && (
                <div className="max-w-2xl space-y-6">
                  <div className="max-w-md space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-200 text-xs sm:text-sm">Pomodoro Length</span>
                      <select
                        value={settings.pomodoroLength}
                        onChange={(e) => updateFlexibleMinutes(Number(e.target.value))}
                        className="px-3.5 py-2 rounded-lg bg-[#222226] border border-[#34343b] text-white text-xs sm:text-sm w-48 focus:outline-none"
                      >
                        {[15, 20, 25, 30, 45, 50, 60, 90, 100, 120, 180, 220, 240, 300, 360, 480].map(
                          (m) => (
                            <option key={m} value={m}>
                              {m} Minutes
                            </option>
                          )
                        )}
                      </select>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-gray-200 text-xs sm:text-sm">Short Break Length</span>
                      <select
                        value={settings.shortBreakLength}
                        onChange={(e) =>
                          setSettings({ ...settings, shortBreakLength: Number(e.target.value) })
                        }
                        className="px-3.5 py-2 rounded-lg bg-[#222226] border border-[#34343b] text-white text-xs sm:text-sm w-48 focus:outline-none"
                      >
                        {[3, 5, 10, 15, 20].map((m) => (
                          <option key={m} value={m}>
                            {m} Minutes
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-gray-200 text-xs sm:text-sm">Long Break Length</span>
                      <select
                        value={settings.longBreakLength}
                        onChange={(e) =>
                          setSettings({ ...settings, longBreakLength: Number(e.target.value) })
                        }
                        className="px-3.5 py-2 rounded-lg bg-[#222226] border border-[#34343b] text-white text-xs sm:text-sm w-48 focus:outline-none"
                      >
                        {[10, 15, 20, 25, 30, 45].map((m) => (
                          <option key={m} value={m}>
                            {m} Minutes
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-gray-200 text-xs sm:text-sm">Long Break After</span>
                      <select
                        value={settings.longBreakAfter}
                        onChange={(e) =>
                          setSettings({ ...settings, longBreakAfter: Number(e.target.value) })
                        }
                        className="px-3.5 py-2 rounded-lg bg-[#222226] border border-[#34343b] text-white text-xs sm:text-sm w-48 focus:outline-none"
                      >
                        {[2, 3, 4, 5, 6].map((p) => (
                          <option key={p} value={p}>
                            {p} Pomodoros
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="max-w-md border-t border-[#26262a] pt-5 space-y-4">
                    <ToggleRow
                      label="Auto Start of Next Pomodoro"
                      checked={settings.autoStartNext}
                      onChange={(val) => setSettings({ ...settings, autoStartNext: val })}
                    />
                    <ToggleRow
                      label="Auto Start of Break"
                      checked={settings.autoStartBreak}
                      onChange={(val) => setSettings({ ...settings, autoStartBreak: val })}
                    />
                    <ToggleRow
                      label="Disable Break"
                      checked={settings.disableBreak}
                      onChange={(val) => setSettings({ ...settings, disableBreak: val })}
                    />
                  </div>

                  {/* Alarm Sound Section with Live Volume Slider */}
                  <div className="max-w-md border-t border-[#26262a] pt-5 space-y-4">
                    <h4 className="text-xs sm:text-sm font-semibold text-white">Alarm Sound</h4>

                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-2">
                        <span className="text-gray-200 text-xs sm:text-sm">Volume</span>
                        <span className="text-[11px] text-gray-400 tabular-nums">
                          {settings.alarmVolume}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={settings.alarmVolume}
                        onChange={(e) => {
                          const nextVol = Number(e.target.value);
                          setSettings({ ...settings, alarmVolume: nextVol });
                          soundEngine.setAlarmVolume(nextVol / 100);
                        }}
                        onMouseUp={() => soundEngine.playAlarm(settings.focusAlarm || 'Timer')}
                        onTouchEnd={() => soundEngine.playAlarm(settings.focusAlarm || 'Timer')}
                        style={{ accentColor: '#f25551' }}
                        className="w-48 h-1.5 rounded-lg cursor-pointer"
                      />
                    </div>

                    <div className="relative flex items-center justify-between">
                      <span className="text-gray-200 text-xs sm:text-sm">Focus Alarm</span>
                      <div className="relative w-48">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenAlarmDropdown((prev) => (prev === 'focus' ? null : 'focus'));
                          }}
                          className="w-full px-3.5 py-2 rounded-lg bg-[#222226] border border-[#34343b] text-white text-xs sm:text-sm flex items-center justify-between"
                        >
                          <span className="truncate">{settings.focusAlarm}</span>
                          <ChevronDown className="w-4 h-4 text-gray-400" />
                        </button>

                        {openAlarmDropdown === 'focus' && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-0 mt-1.5 w-52 rounded-xl bg-[#222226] border border-[#36363e] shadow-2xl py-1.5 z-50 max-h-60 overflow-y-auto"
                          >
                            {alarmOptions.map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => {
                                  setSettings({
                                    ...settings,
                                    focusAlarm: opt,
                                    alarmSound: opt,
                                  });
                                  soundEngine.playAlarm(opt);
                                  setOpenAlarmDropdown(null);
                                }}
                                className="w-full px-4 py-2 text-left text-xs sm:text-sm text-gray-200 hover:bg-white/10 flex items-center justify-between"
                              >
                                <span>{opt}</span>
                                {settings.focusAlarm === opt && (
                                  <Check className="w-4 h-4 text-[#f25551]" />
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="relative flex items-center justify-between">
                      <span className="text-gray-200 text-xs sm:text-sm">Break Alarm</span>
                      <div className="relative w-48">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenAlarmDropdown((prev) => (prev === 'break' ? null : 'break'));
                          }}
                          className="w-full px-3.5 py-2 rounded-lg bg-[#222226] border border-[#34343b] text-white text-xs sm:text-sm flex items-center justify-between"
                        >
                          <span className="truncate">{settings.breakAlarm}</span>
                          <ChevronDown className="w-4 h-4 text-gray-400" />
                        </button>

                        {openAlarmDropdown === 'break' && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-0 mt-1.5 w-52 rounded-xl bg-[#222226] border border-[#36363e] shadow-2xl py-1.5 z-50 max-h-60 overflow-y-auto"
                          >
                            {alarmOptions.map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => {
                                  setSettings({ ...settings, breakAlarm: opt });
                                  soundEngine.playAlarm(opt);
                                  setOpenAlarmDropdown(null);
                                }}
                                className="w-full px-4 py-2 text-left text-xs sm:text-sm text-gray-200 hover:bg-white/10 flex items-center justify-between"
                              >
                                <span>{opt}</span>
                                {settings.breakAlarm === opt && (
                                  <Check className="w-4 h-4 text-[#f25551]" />
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* White Noise Section with Live Volume Slider */}
                  <div className="border-t border-[#26262a] pt-5 space-y-4">
                    <h4 className="text-xs sm:text-sm font-semibold text-white">White Noise</h4>

                    <div className="max-w-md flex items-center justify-between gap-4">
                      <div className="flex items-center gap-2">
                        <span className="text-gray-200 text-xs sm:text-sm">Volume</span>
                        <span className="text-[11px] text-gray-400 tabular-nums">
                          {settings.whiteNoiseVolume}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={settings.whiteNoiseVolume}
                        onChange={(e) => {
                          const nextVol = Number(e.target.value);
                          setSettings({ ...settings, whiteNoiseVolume: nextVol });
                          soundEngine.setNoiseVolume(nextVol / 100);
                          if (
                            soundEngine.activeNoise === 'none' &&
                            (settings.defaultWhiteNoise || 'None') !== 'None'
                          ) {
                            soundEngine.setWhiteNoise(settings.defaultWhiteNoise);
                          }
                        }}
                        style={{ accentColor: '#f25551' }}
                        className="w-48 h-1.5 rounded-lg cursor-pointer"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {whiteNoiseOptions.map((wn) => {
                        const isSelected = (settings.defaultWhiteNoise || 'None') === wn.id;
                        const artworkMap = {
                          'Tic-tac': 'radial-gradient(circle at 50% 45%, #f5f5f4 0%, #d6d3d1 55%, #78716c 100%)',
                          Countdown: 'radial-gradient(circle at 40% 40%, #fbbf24 0%, #92400e 58%, #292524 100%)',
                          'Wind With Crickets': 'linear-gradient(180deg, #1e3a8a 0%, #3b82f6 55%, #0f172a 100%)',
                          'Class Room': 'linear-gradient(135deg, #fde68a 0%, #d97706 60%, #78350f 100%)',
                          Wilderness: 'linear-gradient(160deg, #34d399 0%, #065f46 58%, #064e3b 100%)',
                          Stream: 'linear-gradient(135deg, #e0f2fe 0%, #0284c7 55%, #1e293b 100%)',
                          'Ocean Shore': 'linear-gradient(135deg, #0891b2 0%, #22d3ee 50%, #e7e5e4 100%)',
                          Rain: 'radial-gradient(circle at 35% 30%, #93c5fd 0%, #1d4ed8 60%, #172554 100%)',
                          Cafe: 'radial-gradient(circle at 50% 45%, #fef3c7 0%, #92400e 55%, #27272a 100%)',
                          Bonfire: 'radial-gradient(circle at 50% 60%, #fef08a 0%, #ea580c 52%, #1c1917 100%)',
                          Library: 'linear-gradient(135deg, #b45309 0%, #78350f 55%, #292524 100%)',
                          Wind: 'linear-gradient(160deg, #fef08a 0%, #a3e635 52%, #3f6212 100%)',
                          'Frogs At Night': 'linear-gradient(180deg, #1d4ed8 0%, #1e40af 58%, #090d16 100%)',
                        };
                        return (
                          <div
                            key={wn.id}
                            onClick={() => {
                              setSettings({ ...settings, defaultWhiteNoise: wn.id });
                              handleWhiteNoiseChange(wn.id === 'None' ? 'off' : wn.id);
                            }}
                            className={`group cursor-pointer flex items-center justify-between px-3.5 py-2.5 rounded-xl border transition ${
                              isSelected
                                ? 'bg-[#222227] border-[#3d3d47]'
                                : 'bg-[#1b1b1f] border-[#28282e] hover:border-[#36363e]'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 border border-white/15 shadow-inner overflow-hidden"
                                style={{
                                  background: wn.isNone
                                    ? '#27272a'
                                    : artworkMap[wn.id] ||
                                      `radial-gradient(circle at 30% 30%, ${wn.accent}, #18181b)`,
                                }}
                              >
                                {wn.isNone && <VolumeX className="w-4 h-4 text-gray-400" />}
                              </div>
                              <span className="text-xs sm:text-sm text-gray-200 truncate">
                                {wn.label}
                              </span>
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0">
                              {!wn.isNone && (
                                <button
                                  type="button"
                                  title={`Preview ${wn.label}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    soundEngine.setWhiteNoise(wn.id);
                                    showToast(`Previewing ${wn.label}`);
                                  }}
                                  className="opacity-0 group-hover:opacity-100 p-1 rounded text-gray-400 hover:text-white transition"
                                >
                                  <Volume2 className="w-4 h-4" />
                                </button>
                              )}

                              <div
                                className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                  isSelected
                                    ? 'border-[#f25551] bg-[#f25551]'
                                    : 'border-gray-500 bg-transparent'
                                }`}
                              >
                                {isSelected && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#18181b]" />
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {settingsTab === 'projects' && (
                <div className="max-w-lg space-y-5">
                  <div className="rounded-xl bg-[#1e1e23] border border-[#2c2c34] p-4 flex items-center justify-between">
                    <div>
                      <div className="text-xs sm:text-sm font-semibold text-white">
                        Projects Section (Sidebar ON / OFF)
                      </div>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        Turn ON or OFF your subject projects list in the left sidebar
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSettings({
                          ...settings,
                          showProjectsSection: !(settings.showProjectsSection ?? true),
                        })
                      }
                      className={`w-11 h-6 rounded-full transition p-0.5 shrink-0 ${
                        (settings.showProjectsSection ?? true) ? 'bg-[#f25551]' : 'bg-[#36363d]'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-white transition-transform ${
                          (settings.showProjectsSection ?? true)
                            ? 'translate-x-5'
                            : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="rounded-xl bg-[#1b1b1f] border border-[#28282e] divide-y divide-[#25252b]">
                    {smartListItems.map((item) => {
                      const ItemIcon = item.icon;
                      const enabled = !!smartVisibility[item.key];
                      return (
                        <div
                          key={item.key}
                          className="flex items-center justify-between px-4 py-3"
                        >
                          <div className="flex items-center gap-3">
                            <ItemIcon className="w-4 h-4 shrink-0" style={{ color: item.color }} />
                            <span
                              className={`text-xs sm:text-sm transition ${
                                enabled ? 'text-gray-100' : 'text-gray-500 line-through'
                              }`}
                            >
                              {item.label}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setSettings({
                                ...settings,
                                smartListVisibility: {
                                  ...smartVisibility,
                                  [item.key]: !enabled,
                                },
                              })
                            }
                            className={`w-10 h-5 rounded-full transition p-0.5 shrink-0 ${
                              enabled ? 'bg-[#f25551]' : 'bg-[#36363d]'
                            }`}
                          >
                            <div
                              className={`w-4 h-4 rounded-full bg-white transition-transform ${
                                enabled ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {settingsTab === 'appearance' && (
                <div className="max-w-3xl space-y-6">
                  <AppearanceSettings appearance={interfaceAppearance} setSettings={setSettings} />
                  <div className="border-t border-[#26262a] pt-5 space-y-4">
                    <h4 className="text-xs sm:text-sm font-semibold text-white">Focus session wallpaper</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {[
                        {
                          id: 'forest',
                          label: 'Botanical Leaves',
                          bg: 'radial-gradient(circle at 38% 52%, rgba(20, 118, 92, 0.65) 0%, rgba(10, 22, 19, 0.96) 72%), repeating-linear-gradient(125deg, rgba(16, 185, 129, 0.14) 0px, rgba(16, 185, 129, 0.14) 3px, transparent 3px, transparent 14px), linear-gradient(135deg, #06211b 0%, #0d1514 100%)',
                        },
                        {
                          id: 'ocean',
                          label: 'Turquoise Ocean Shore',
                          bg: 'linear-gradient(135deg, #083344 0%, #0e7490 42%, #38bdf8 66%, #f5f5f4 76%, #d6d3d1 100%)',
                        },
                        {
                          id: 'woods',
                          label: 'Sunlit Pine Forest',
                          bg: 'radial-gradient(circle at 52% 20%, rgba(254, 240, 138, 0.55) 0%, transparent 45%), repeating-linear-gradient(90deg, rgba(20, 35, 12, 0.7) 0px, rgba(20, 35, 12, 0.7) 6px, transparent 6px, transparent 26px), linear-gradient(180deg, #65a30d 0%, #3f6212 55%, #1a2e05 100%)',
                        },
                        {
                          id: 'fuji',
                          label: 'Starry Mount Fuji',
                          bg: 'radial-gradient(circle at 22% 22%, #ffffff 1px, transparent 1.5px), radial-gradient(circle at 75% 18%, #ffffff 1px, transparent 1.5px), linear-gradient(180deg, #1e1b4b 0%, #3730a3 48%, #6366f1 68%, #1e293b 100%)',
                        },
                      ].map((theme) => {
                        const selected = settings.focusWallpaper === theme.id;
                        return (
                          <button
                            key={theme.id}
                            type="button"
                            onClick={() => setSettings({ ...settings, focusWallpaper: theme.id })}
                            className={`relative h-36 rounded-xl overflow-hidden border transition text-left ${
                              selected
                                ? 'border-[#f25551] ring-1 ring-[#f25551] shadow-lg'
                                : 'border-[#2c2c34] hover:border-[#42424d]'
                            }`}
                            style={{ background: theme.bg }}
                          >
                            <span className="sr-only">{theme.label}</span>
                            {selected && (
                              <div className="absolute bottom-2.5 right-2.5 w-5 h-5 rounded-full bg-[#f25551] flex items-center justify-center text-white shadow">
                                <Check className="w-3 h-3 stroke-[3]" />
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {settingsTab === 'about' && (
                <div className="max-w-md flex flex-col items-center text-center py-8 space-y-4">
                  <FocusLogoSVG size={64} />
                  <div>
                    <h3 className="text-lg font-semibold text-white">Focus Pro Personal Edition</h3>
                    <p className="text-xs text-gray-400 mt-1">
                      Personal Study &amp; Pomodoro Timer Edition &bull; v3.2
                    </p>
                  </div>
                  <p className="text-xs text-gray-400 leading-relaxed">
                    Built for deep focus sessions (up to 480 minutes), project-based study
                    tracking, real-time analytics, and offline local persistence.
                  </p>
                </div>
              )}
            </div>
            )}
          </div>

          {pendingBackupRestore && (
            <div className="fixed inset-0 z-[75] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="w-full max-w-md rounded-2xl bg-[#1a1a1f] border border-[#2f2f38] p-5 shadow-2xl space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      Restore JSON Backup
                    </h3>
                    <p className="text-[11px] text-gray-400 mt-0.5 truncate max-w-[300px]">
                      {pendingBackupRestore.fileName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingBackupRestore(null)}
                    className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="rounded-xl bg-[#222229] border border-[#30303a] p-3 text-xs text-gray-200 space-y-1.5">
                  <p className="font-medium text-white">
                    Found {pendingBackupRestore.summary}
                  </p>
                  <p className="text-[11px] text-gray-400">
                    Restoring replaces planner data and may sync when signed in. A verified local recovery copy is required before replacement.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setPendingBackupRestore(null)}
                    className="px-3.5 py-2 rounded-lg bg-[#25252c] hover:bg-[#303039] text-xs font-medium text-gray-300 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={confirmBackupRestore}
                    className="px-4 py-2 rounded-lg bg-[#ef5350] hover:bg-[#e53935] text-xs font-semibold text-white transition"
                  >
                    Restore Data
                  </button>
                </div>
              </div>
            </div>
          )}

          {accountModal && (
            <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
              <div className="w-full max-w-sm rounded-2xl bg-[#222227] border border-[#34343c] p-6 space-y-4 shadow-2xl">
                {accountModal === 'email' && (
                  <>
                    <h4 className="text-sm font-semibold text-white">Change Account Email</h4>
                    <input
                      type="email"
                      value={tempEmail}
                      onChange={(e) => setTempEmail(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg bg-[#18181b] border border-[#36363e] text-xs text-white focus:outline-none focus:border-[#f25551]"
                    />
                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setAccountModal(null)}
                        className="px-4 py-1.5 rounded-lg bg-[#2a2a30] text-xs text-gray-300"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={emailBusy}
                        onClick={async () => {
                          const email=tempEmail.trim();
                          if(emailBusy)return;
                          if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){showToast('Enter a valid email address');return;}
                          setEmailBusy(true);
                          try{
                            const {error}=await updateUserEmail(email);
                            if(error)throw error;
                            showToast('Email change requested. Follow the confirmation email instructions.');
                            setTempEmail('');setAccountModal(null);
                          }catch(error){showToast(error?.message||'Email change failed.');}
                          finally{setEmailBusy(false);}
                        }}
                        className="px-5 py-1.5 rounded-lg bg-[#f25551] text-xs font-medium text-white"
                      >
                        Save
                      </button>
                    </div>
                  </>
                )}

                {accountModal === 'password' && (
                  <>
                    <h4 className="text-sm font-semibold text-white">Change Password</h4>
                    <input
                      type="password"
                      placeholder="Enter new password (minimum 8 characters)"
                      autoComplete="new-password" minLength={8} maxLength={128} disabled={passwordBusy}
                      value={tempPassword}
                      onChange={(e) => setTempPassword(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg bg-[#18181b] border border-[#36363e] text-xs text-white focus:outline-none focus:border-[#f25551]"
                    />
                    <input type="password" autoComplete="new-password" placeholder="Confirm new password" value={tempPasswordConfirm} onChange={e=>setTempPasswordConfirm(e.target.value)} disabled={passwordBusy} className="w-full px-3.5 py-2 rounded-lg bg-[#18181b] border border-[#36363e] text-xs text-white"/>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setAccountModal(null)}
                        className="px-4 py-1.5 rounded-lg bg-[#2a2a30] text-xs text-gray-300"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={passwordBusy}
                        onClick={async () => {
                          if(passwordBusy)return;
                          if(tempPassword.length<8||tempPassword.length>128){showToast('Use a password with 8 to 128 characters.');return;}
                          if(tempPassword!==tempPasswordConfirm){showToast('Passwords do not match.');return;}
                          setPasswordBusy(true);
                          try{
                            const {error}=await updateUserPassword(tempPassword);
                            if(error)throw error;
                            setTempPassword('');setTempPasswordConfirm('');setAccountModal(null);
                            showToast('Account password updated successfully');
                          }catch(error){showToast(error?.message||'Password update failed.');}
                          finally{setPasswordBusy(false);}
                        }}
                        className="px-5 py-1.5 rounded-lg bg-[#f25551] text-xs font-medium text-white"
                      >
                        Update
                      </button>
                    </div>
                  </>
                )}

                {accountModal === 'deleteData' && (
                  <>
                    <h4 className="text-sm font-semibold text-white">Reset / Delete All Data?</h4>
                    <p className="text-xs text-gray-400">
                      This will clear your custom tasks and reset to default study data.
                    </p>
                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setAccountModal(null)}
                        className="px-4 py-1.5 rounded-lg bg-[#2a2a30] text-xs text-gray-300"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleResetDemoData();
                          setAccountModal(null);
                        }}
                        className="px-5 py-1.5 rounded-lg bg-[#f25551] text-xs font-medium text-white"
                      >
                        Confirm
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  // ============================================================================
  // 12. RENDER: USER HISTORY & CLASSIFIED ARCHIVE MODAL
  // ============================================================================
  const renderUserHistoryModal = () => {
    const q = historySearchQuery.trim().toLowerCase();

    const allProjectsList = [
      ...projects.map((p) => ({
        ...p,
        status: p.archived ? 'Archived' : p.completed ? 'Completed' : 'Active',
        recordedMins: validSessions
          .filter((s) => s.projectId === p.id)
          .reduce((acc, s) => acc + s.durationMins, 0),
        taskCount: tasks.filter((t) => t.projectId === p.id).length,
      })),
      ...(deletedHistory.projects || []).map((p) => ({
        ...p,
        status: 'Deleted',
      })),
    ].filter((p) => !q || p.name.toLowerCase().includes(q));

    const allTasksList = [
      ...tasks.map((t) => {
        const proj =
          projects.find((p) => p.id === t.projectId) ||
          (deletedHistory.projects || []).find((p) => p.id === t.projectId);
        return {
          ...t,
          projectName: proj ? proj.name : 'Productive',
          projectColor: proj ? proj.color : '#3b82f6',
          status: t.archived ? 'Archived' : t.completed ? 'Completed' : 'Active',
          recordedMins: validSessions
            .filter((s) => s.taskId === t.id)
            .reduce((acc, s) => acc + s.durationMins, 0),
        };
      }),
      ...(deletedHistory.tasks || []).map((t) => ({
        ...t,
        status: 'Deleted',
      })),
    ].filter(
      (t) =>
        !q ||
        t.title.toLowerCase().includes(q) ||
        (t.projectName || '').toLowerCase().includes(q)
    );

    const archivedProjectsOnly = projects.filter(
      (p) => p.archived && (!q || p.name.toLowerCase().includes(q))
    );

    const archivedTasksOnly = tasks
      .filter(
        (t) =>
          t.archived &&
          (!q ||
            t.title.toLowerCase().includes(q) ||
            (projects.find((p) => p.id === t.projectId)?.name || '')
              .toLowerCase()
              .includes(q))
      )
      .map((t) => {
        const proj = projects.find((p) => p.id === t.projectId);
        return {
          ...t,
          projectName: proj ? proj.name : 'Productive',
          projectColor: proj ? proj.color : '#3b82f6',
          recordedMins: validSessions
            .filter((s) => s.taskId === t.id)
            .reduce((acc, s) => acc + s.durationMins, 0),
        };
      });

    const deletedItemsOnly = {
      projects: (deletedHistory.projects || []).filter(
        (p) => !q || p.name.toLowerCase().includes(q)
      ),
      tasks: (deletedHistory.tasks || []).filter(
        (t) =>
          !q ||
          t.title.toLowerCase().includes(q) ||
          (t.projectName || '').toLowerCase().includes(q)
      ),
    };

    const sortedValidSessions = [...validSessions]
      .sort((a, b) => b.date.localeCompare(a.date) || b.startHour - a.startHour)
      .filter(
        (s) =>
          !q ||
          s.taskTitle.toLowerCase().includes(q) ||
          (s.projectName || '').toLowerCase().includes(q)
      );

    return (
      <div
        onClick={() => setIsUserHistoryOpen(false)}
        className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-4xl rounded-2xl bg-[#18181b] border border-[#2a2a2f] shadow-2xl overflow-hidden flex flex-col h-[86vh]"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-[#26262c] flex items-center justify-between bg-[#1c1c20] shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#ef5350]/15 text-[#ef5350] flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-semibold text-white">
                  User History &amp; Classified Archive
                </h2>
                <p className="text-[11px] text-gray-400">
                  All active, completed &amp; deleted projects/tasks &bull; Only sessions &ge; 15m affect statistics
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsUserHistoryOpen(false)}
              className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Filter Tabs & Search */}
          <div className="px-6 py-3 border-b border-[#242429] bg-[#161619] flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center bg-[#121214] p-1 rounded-xl border border-[#28282e]">
              {[
                { id: 'all', label: 'Overview' },
                { id: 'projects', label: `Projects (${allProjectsList.length})` },
                { id: 'tasks', label: `Tasks (${allTasksList.length})` },
                {
                  id: 'archived',
                  label: `Archived (${archivedProjectsOnly.length + archivedTasksOnly.length})`,
                },
                {
                  id: 'deleted',
                  label: `Deleted (${deletedItemsOnly.projects.length + deletedItemsOnly.tasks.length})`,
                },
                { id: 'sessions', label: `Focus Logs (${sortedValidSessions.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setHistoryFilterTab(t.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                    historyFilterTab === t.id
                      ? 'bg-[#2a2a30] text-white shadow'
                      : 'text-gray-400 hover:text-gray-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Filter history..."
                value={historySearchQuery}
                onChange={(e) => setHistorySearchQuery(e.target.value)}
                className="w-full bg-[#202025] border border-[#2f2f37] rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#ef5350]"
              />
            </div>
          </div>

          {/* Classified History Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[#1e1e23] border border-[#2a2a32] p-3.5">
                <div className="text-[11px] text-gray-400">Total Projects</div>
                <div className="text-xl font-semibold text-white mt-0.5">
                  {allProjectsList.length}
                </div>
              </div>
              <div className="rounded-xl bg-[#1e1e23] border border-[#2a2a32] p-3.5">
                <div className="text-[11px] text-gray-400">Total Tasks</div>
                <div className="text-xl font-semibold text-white mt-0.5">
                  {allTasksList.length}
                </div>
              </div>
              <div className="rounded-xl bg-[#1e1e23] border border-[#2a2a32] p-3.5">
                <div className="text-[11px] text-gray-400">Archived / Deleted</div>
                <div className="text-xl font-semibold text-[#ef5350] mt-0.5">
                  {deletedItemsOnly.projects.length + deletedItemsOnly.tasks.length}
                </div>
              </div>
              <div className="rounded-xl bg-[#1e1e23] border border-[#2a2a32] p-3.5">
                <div className="text-[11px] text-gray-400">Recorded Study (&ge;15m)</div>
                <div className="text-xl font-semibold text-emerald-400 mt-0.5">
                  {formatHoursMins(
                    sortedValidSessions.reduce((acc, s) => acc + s.durationMins, 0)
                  ).text}
                </div>
              </div>
            </div>

            {/* SECTION 1: PROJECTS CLASSIFICATION */}
            {(historyFilterTab === 'all' || historyFilterTab === 'projects') && (
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-2">
                  <FolderKanban className="w-3.5 h-3.5 text-[#ef5350]" />
                  Projects Classification ({allProjectsList.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {allProjectsList.map((proj) => (
                    <div
                      key={`${proj.id}-${proj.status}`}
                      className="p-3.5 rounded-xl bg-[#1d1d22] border border-[#292930] flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: proj.color }}
                        />
                        <div className="truncate">
                          <div className="text-xs sm:text-sm font-medium text-gray-100 truncate">
                            {proj.name}
                          </div>
                          <div className="text-[11px] text-gray-400">
                            {proj.taskCount || 0} tasks &bull; Studied:{' '}
                            {formatHoursMins(proj.recordedMins || 0).text}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${
                          proj.status === 'Deleted'
                            ? 'bg-[#ef5350]/15 text-[#ef5350]'
                            : proj.status === 'Archived'
                            ? 'bg-amber-500/15 text-amber-400'
                            : proj.status === 'Completed'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-blue-500/15 text-blue-400'
                        }`}
                      >
                        {proj.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SECTION 2: ALL TASKS CLASSIFICATION */}
            {(historyFilterTab === 'all' || historyFilterTab === 'tasks') && (
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  Tasks History ({allTasksList.length})
                </h3>
                <div className="space-y-2">
                  {allTasksList.map((t) => (
                    <div
                      key={`${t.id}-${t.status}`}
                      className="px-4 py-2.5 rounded-xl bg-[#1d1d22] border border-[#292930] flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: t.projectColor }}
                        />
                        <div className="truncate">
                          <div
                            className={`text-xs sm:text-sm truncate ${
                              t.completed ? 'text-gray-300' : 'text-gray-100'
                            }`}
                          >
                            {t.title}
                          </div>
                          <div className="text-[10px] text-gray-400">
                            {t.projectName}
                            {t.dueDate ? ` • Date: ${t.dueDate}` : ''}
                            {t.recordedMins > 0
                              ? ` • Focus: ${formatHoursMins(t.recordedMins).text}`
                              : ''}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${
                          t.status === 'Deleted'
                            ? 'bg-[#ef5350]/15 text-[#ef5350]'
                            : t.status === 'Archived'
                            ? 'bg-amber-500/15 text-amber-400'
                            : t.status === 'Completed'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-blue-500/15 text-blue-400'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SECTION 2B: ARCHIVED PROJECTS & TASKS WITH RESTORE */}
            {historyFilterTab === 'archived' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-2">
                    <Archive className="w-3.5 h-3.5" />
                    Archived Projects ({archivedProjectsOnly.length})
                  </h3>
                  {archivedProjectsOnly.length === 0 ? (
                    <p className="text-xs text-gray-500">No archived projects yet.</p>
                  ) : (
                    archivedProjectsOnly.map((p) => {
                      const pMins = validSessions
                        .filter((s) => s.projectId === p.id)
                        .reduce((acc, s) => acc + s.durationMins, 0);
                      return (
                        <div
                          key={p.id}
                          className="px-4 py-3 rounded-xl bg-[#1d1d22] border border-[#2c2c34] flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: p.color }}
                            />
                            <div className="truncate">
                              <div className="text-xs font-medium text-gray-200 truncate">
                                {p.name}
                              </div>
                              <div className="text-[11px] text-gray-400">
                                Studied: {formatHoursMins(pMins).text}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRestoreProject(p.id)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs font-medium text-emerald-400 flex items-center gap-1.5 transition shrink-0"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Restore</span>
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-2">
                    <Archive className="w-3.5 h-3.5" />
                    Archived Tasks ({archivedTasksOnly.length})
                  </h3>
                  {archivedTasksOnly.length === 0 ? (
                    <p className="text-xs text-gray-500">No archived tasks yet.</p>
                  ) : (
                    archivedTasksOnly.map((t) => (
                      <div
                        key={t.id}
                        className="px-4 py-3 rounded-xl bg-[#1d1d22] border border-[#2c2c34] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-gray-200 truncate">
                            {t.title}
                          </div>
                          <div className="text-[11px] text-gray-400">
                            Project: {t.projectName}
                            {t.archivedAt ? ` • Archived on ${t.archivedAt}` : ''}
                            {t.recordedMins > 0
                              ? ` • Focus: ${formatHoursMins(t.recordedMins).text}`
                              : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRestoreTask(t.id)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs font-medium text-emerald-400 flex items-center gap-1.5 transition shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restore</span>
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* SECTION 3: DELETED ARCHIVE */}
            {historyFilterTab === 'deleted' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#ef5350] flex items-center gap-2">
                    <FolderKanban className="w-3.5 h-3.5" />
                    Deleted Projects ({deletedItemsOnly.projects.length})
                  </h3>
                  {deletedItemsOnly.projects.length === 0 ? (
                    <p className="text-xs text-gray-500">No deleted projects yet.</p>
                  ) : (
                    deletedItemsOnly.projects.map((p, idx) => (
                      <div
                        key={`${p.id}-${idx}`}
                        className="px-4 py-3 rounded-xl bg-[#1d1d22] border border-[#2c2c34] flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: p.color }}
                          />
                          <div>
                            <div className="text-xs font-medium text-gray-200">{p.name}</div>
                            <div className="text-[11px] text-gray-400">
                              Deleted on {p.deletedAt} &bull; Preserved Focus:{' '}
                              {formatHoursMins(p.recordedMins || 0).text}
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#ef5350]/15 text-[#ef5350]">
                          Deleted Project
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#ef5350] flex items-center gap-2">
                    <Trash2 className="w-3.5 h-3.5" />
                    Deleted Tasks ({deletedItemsOnly.tasks.length})
                  </h3>
                  {deletedItemsOnly.tasks.length === 0 ? (
                    <p className="text-xs text-gray-500">No deleted tasks yet.</p>
                  ) : (
                    deletedItemsOnly.tasks.map((t, idx) => (
                      <div
                        key={`${t.id}-${idx}`}
                        className="px-4 py-3 rounded-xl bg-[#1d1d22] border border-[#2c2c34] flex items-center justify-between"
                      >
                        <div>
                          <div className="text-xs font-medium text-gray-200">{t.title}</div>
                          <div className="text-[11px] text-gray-400">
                            Project: {t.projectName} &bull; Deleted on {t.deletedAt} &bull;
                            Focus: {formatHoursMins(t.recordedMins || 0).text}
                          </div>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#ef5350]/15 text-[#ef5350]">
                          Deleted Task
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* SECTION 4: FOCUS LOGS (>= 15 MIN) */}
            {historyFilterTab === 'sessions' && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                  Valid Focus Sessions (&ge; 15m) ({sortedValidSessions.length})
                </h3>
                {sortedValidSessions.map((s) => {
                  const proj =
                    projects.find((p) => p.id === s.projectId) ||
                    (deletedHistory.projects || []).find((p) => p.id === s.projectId);
                  return (
                    <div
                      key={s.id}
                      className="px-4 py-2.5 rounded-xl bg-[#1d1d22] border border-[#292930] flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: proj ? proj.color : s.projectColor || '#3b82f6',
                          }}
                        />
                        <div className="truncate">
                          <div className="text-xs font-medium text-gray-100 truncate">
                            {s.taskTitle}
                          </div>
                          <div className="text-[10px] text-gray-400">
                            {categoryName(sessionCategory(s)) || proj?.name || s.projectName || 'Unknown project'} &bull; {s.date}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-emerald-400 shrink-0">
                        {formatHoursMins(s.durationMins).text}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // 13. MAIN APP SHELL (TOP BAR + LEFT SIDEBAR + WORKSPACE + FLOATING PLAYER)
  // ============================================================================
  return (
    <div
      onTouchStart={handleAppSwipeStart}
      onTouchMove={moveAndroidDrawer}
      onTouchEnd={handleAppSwipeEnd}
        onTouchCancel={() => { appSwipeStartRef.current = null; clearDrawerDrag(); }}
      onClickCapture={(e) => {
        const interactiveEl = e.target.closest(
          'button, select, input[type="range"], input[type="checkbox"], [role="button"], .cursor-pointer'
        );
        if (interactiveEl && !interactiveEl.disabled) {
          soundEngine.playTechClick();
        }
      }}
      onClick={() => {
        if (projectMenuId) setProjectMenuId(null);
        if (taskMenuId) setTaskMenuId(null);
        if (isProfileMenuOpen) setIsProfileMenuOpen(false);
        if (taskbarPopoverMode) setTaskbarPopoverMode(null);
      }}
      data-interface-theme="navy"
      data-color-mode={interfaceAppearance.mode}
      data-default-gradient={interfaceAppearance.gradient}
      data-appearance-preset={interfaceAppearance.config.preset}
      data-appearance-glass={Boolean(interfaceAppearance.effect?.glass)}
      data-appearance-enhanced={Boolean(interfaceAppearance.effect)}
      style={interfaceAppearance.vars}
      className={`ftd-shell h-screen w-screen ${
        isAmoled ? 'bg-black' : 'bg-[#121214]'
      } text-gray-100 flex flex-col overflow-hidden select-none font-sans`}
    >
      {/* Top Desktop Window / Action Bar */}
      <header
        className={`ftd-topbar h-11 ${
          isAmoled ? 'bg-black' : 'bg-[#18181b]'
        } border-b border-[#242429] px-3 sm:px-4 flex items-center justify-between gap-3 shrink-0`}
      >
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsSidebarOpen((prev) => !prev)}
            title={isSidebarOpen ? 'Hide sidebar' : 'Open sidebar'}
            aria-expanded={isSidebarOpen}
            aria-controls="workspace-sidebar"
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition flex items-center gap-1.5"
          >
            <SidebarToggleSVG isOpen={isSidebarOpen} />
          </button>
          {!nativeAndroidFocus && <FocusLogoSVG size={22} />}
          {nativeAndroidFocus && (<button
            type="button"
            onClick={() => {
              setSettingsTab(nativeAndroidFocus ? 'menu' : 'account');
              setActiveView('settings');
            }}
            title="Settings"
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
          >
            <Settings className="w-4 h-4" />
          </button>)}
          <span className="text-xs font-semibold text-gray-200 tracking-wide hidden sm:inline">
            Focus Pro Personal Edition
          </span>
        </div>

        {nativeAndroidFocus && <div className="ftd-android-streak-center">
          {/* Red Fireball Streak Pill */}
          <button
            type="button"
            onClick={() => setIsAchievementsModalOpen(true)}
            title="Learning Streak & Daily Medal Achievements"
            className="ftd-android-streak-pill flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#222228] hover:bg-[#2c2c34] border border-[#ef5350]/35 transition mr-1"
          >
            <img src="/archer-logo.png" alt="" width={22} height={22} className="ftd-streak-app-logo shrink-0 rounded-full object-cover" />
            <span className="text-xs font-semibold text-gray-100 tabular-nums">
              {streakAndAchievements.currentStreak}{' '}
              {streakAndAchievements.currentStreak === 1 ? 'day' : 'days'}
            </span>
          </button>
        </div>}

        {/* Top Center Search Bar */}
        <div className="ftd-top-search relative flex-1 max-w-md mx-2">
          <Search className="w-3.5 h-3.5 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search tasks..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#222226] border border-[#2f2f37] focus:border-[#3b82f6] rounded-lg pl-8 pr-7 py-1 text-xs text-white placeholder-gray-500 focus:outline-none transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              title="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="ftd-top-actions flex items-center gap-1.5 shrink-0">
          {!nativeAndroidFocus && (<>
          {/* Red Fireball Streak Pill */}
          <button
            type="button"
            onClick={() => setIsAchievementsModalOpen(true)}
            title="Learning Streak & Daily Medal Achievements"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#222228] hover:bg-[#2c2c34] border border-[#ef5350]/35 transition mr-1"
          >
            <span className="w-5 h-5 rounded-full bg-[#ef5350]/20 flex items-center justify-center">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 2C12 2 17.5 6.8 17.5 13C17.5 16.59 14.81 19.5 11.5 19.5C8.19 19.5 5.5 16.59 5.5 13C5.5 10.7 6.65 8.55 8.2 7.1C8.1 8.6 8.85 9.8 9.9 10.2C9.6 7.4 10.6 4.4 12 2Z"
                  fill="#ef5350"
                />
                <path
                  d="M11.8 11.5C11.8 11.5 14.3 13.4 14.3 15.8C14.3 17.3 13.1 18.5 11.6 18.5C10.1 18.5 8.9 17.3 8.9 15.8C8.9 14.2 10.3 12.6 11.8 11.5Z"
                  fill="#fca5a5"
                />
              </svg>
            </span>
            <span className="text-xs font-semibold text-gray-100 tabular-nums">
              {streakAndAchievements.currentStreak}{' '}
              {streakAndAchievements.currentStreak === 1 ? 'day' : 'days'}
            </span>
          </button>
          </>)}

          <button
            type="button"
            onClick={() => {
              setTempGoalHours(settings.dailyGoalHours);
              setIsGoalModalOpen(true);
            }}
            title="Goal Target"
            className="p-1.5 rounded-lg hover:bg-white/10 transition flex items-center justify-center"
          >
            <TargetIconSVG size={19} />
          </button>
          <button
            type="button"
            onClick={() => setIsAchievementsModalOpen(true)}
            title="Achievements & Medals"
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
          >
            <Trophy className="w-4 h-4" />
          </button>
          {!nativeAndroidFocus && <button
            type="button"
            onClick={() => setActiveView('reports')}
            title="Statistics & Reports"
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
          >
            <BarChart3 className="w-4 h-4" />
          </button>}
          <button
            type="button"
            onClick={() => setIsNotificationCenterOpen((prev) => !prev)}
            title="Notifications"
            className="relative p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
          >
            <Bell className="w-4 h-4" />
            {unreadNotificationCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
              </span>
            )}
          </button>
          {!nativeAndroidFocus && (<button
            type="button"
            onClick={() => {
              setSettingsTab(nativeAndroidFocus ? 'menu' : 'account');
              setActiveView('settings');
            }}
            title="Settings"
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
          >
            <Settings className="w-4 h-4" />
          </button>)}
        </div>
      </header>

            {isNotificationCenterOpen && (
        <div className={`fixed top-16 right-4 z-[100] w-[min(24rem,calc(100vw-2rem))] rounded-xl border shadow-2xl overflow-hidden ${
          isAmoled ? 'bg-black border-[#333]' : 'bg-[#18181b] border-[#34343c]'
        }`}>
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
            <div>
              <h3 className="text-sm font-semibold text-white">Notification Center</h3>
              <p className="text-xs text-gray-400 mt-0.5">
                {isNotificationHistoryOpen
                  ? `${notificationHistory.length} history notifications`
                  : `${unreadNotificationCount} unread notifications`}
              </p>
            </div>
            <button type="button" onClick={() => setIsNotificationCenterOpen(false)}
              className="text-gray-400 hover:text-white text-lg px-2" title="Close">
              ×
            </button>
          </div>

          <div className="flex border-b border-white/10">
            <button type="button"
              onClick={() => setIsNotificationHistoryOpen(false)}
              className={`flex-1 py-2 text-xs font-semibold transition ${
                !isNotificationHistoryOpen
                  ? 'text-blue-400 border-b-2 border-blue-400'
                  : 'text-gray-400 hover:text-white'
              }`}>
              New ({notifications.length})
            </button>
            <button type="button"
              onClick={() => setIsNotificationHistoryOpen(true)}
              className={`flex-1 py-2 text-xs font-semibold transition ${
                isNotificationHistoryOpen
                  ? 'text-blue-400 border-b-2 border-blue-400'
                  : 'text-gray-400 hover:text-white'
              }`}>
              History ({notificationHistory.length})
            </button>
          </div>

          {!isNotificationHistoryOpen && (
            <div className="flex items-center justify-between px-4 py-2 border-b border-white/10">
              <button type="button"
                onClick={() => {
                  const archived = notifications.map(n => ({ ...n, read: true }));
                  setNotificationHistory(prev => [...archived, ...prev]);
                  setNotifications([]);
                }}
                disabled={notifications.length === 0}
                className="text-xs text-blue-400 hover:text-blue-300 disabled:opacity-40">
                Mark all as read
              </button>
              <button type="button"
                onClick={() => {
                  const archived = notifications.map(n => ({ ...n, read: true }));
                  setNotificationHistory(prev => [...archived, ...prev]);
                  setNotifications([]);
                }}
                disabled={notifications.length === 0}
                className="text-xs text-red-400 hover:text-red-300 disabled:opacity-40">
                Clear all
              </button>
            </div>
          )}

          <div className="max-h-[60vh] overflow-y-auto">
            {isNotificationHistoryOpen ? (
              notificationHistory.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <Bell className="w-8 h-8 mx-auto mb-2 text-gray-500" />
                  <p className="text-sm text-gray-300">No history yet</p>
                  <p className="text-xs text-gray-500 mt-1">
                    Notifications you read or clear will appear here.
                  </p>
                </div>
              ) : (
                notificationHistory.map(notification => (
                  <div key={notification.id}
                    className="px-4 py-3 border-b border-white/5 opacity-80">
                    <div className="flex items-start gap-3">
                      <div className="w-2 h-2 rounded-full mt-1.5 shrink-0 bg-gray-500" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-100">
                          {notification.title || 'Notification'}
                        </p>
                        <p className="text-xs text-gray-400 mt-1 break-words">
                          {notification.message || notification.body || ''}
                        </p>
                        {notification.createdAt && (
                          <p className="text-[10px] text-gray-500 mt-2">
                            {new Date(notification.createdAt).toLocaleString()}
                          </p>
                        )}
                        <div className="flex gap-3 mt-2">
                          <button type="button"
                            onClick={() => setNotificationHistory(prev =>
                              prev.filter(item => item.id !== notification.id)
                            )}
                            className="text-[11px] text-red-400 hover:text-red-300">
                            Delete permanently
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )
            ) : (
              notifications.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <Bell className="w-8 h-8 mx-auto mb-2 text-gray-500" />
                  <p className="text-sm text-gray-300">No new notifications</p>
                  <p className="text-xs text-gray-500 mt-1">
                    Your reminders and alerts will appear here.
                  </p>
                </div>
              ) : (
                notifications.map(notification => (
                  <div key={notification.id}
                    className="px-4 py-3 border-b border-white/5 bg-blue-500/5">
                    <div className="flex items-start gap-3">
                      <div className="w-2 h-2 rounded-full mt-1.5 shrink-0 bg-blue-400" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-100">
                          {notification.title || 'Notification'}
                        </p>
                        <p className="text-xs text-gray-400 mt-1 break-words">
                          {notification.message || notification.body || ''}
                        </p>
                        {notification.createdAt && (
                          <p className="text-[10px] text-gray-500 mt-2">
                            {new Date(notification.createdAt).toLocaleString()}
                          </p>
                        )}
                        <div className="flex gap-3 mt-2">
                          <button type="button"
                            onClick={() => {
                              const archived = { ...notification, read: true };
                              setNotifications(prev =>
                                prev.filter(item => item.id !== notification.id)
                              );
                              setNotificationHistory(prev => [archived, ...prev]);
                            }}
                            className="text-[11px] text-blue-400 hover:text-blue-300">
                            Mark as read
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )
            )}
          </div>
        </div>
      )}
{/* Main Split Content: Left Sidebar + Right Task Workspace */}
      <div className="ftd-main-split flex-1 flex overflow-hidden relative min-h-0">
        {(isSidebarOpen || nativeAndroidFocus) && !searchQuery.trim() && (
          <button type="button" className="ftd-mobile-scrim" data-scrim-open={isSidebarOpen} inert={!isSidebarOpen} aria-hidden={!isSidebarOpen} aria-label="Close navigation drawer" onClick={() => setIsSidebarOpen(false)} />
        )}
        {/* LEFT SIDEBAR (Hidden temporarily while searching or when collapsed by user) */}
        {!searchQuery.trim() && (
          <aside
            id="workspace-sidebar"
            data-sidebar-open={isSidebarOpen}
            inert={!isSidebarOpen}
            className={`ftd-sidebar ${isSidebarOpen ? 'w-64 border-r border-[#242429]' : 'w-0 border-r-0'} ${
              isAmoled ? 'bg-black' : 'bg-[#18181b]'
            } flex flex-col min-h-0 transition-all duration-200 overflow-hidden shrink-0`}
          >
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {/* User Profile Header + Dropdown Menu */}
              <div className="relative">
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsProfileMenuOpen((prev) => !prev);
                  }}
                  className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-white/5 cursor-pointer transition"
                >
                  {settings.avatarUrl ? (
                    <img
                      src={settings.avatarUrl}
                      alt="User"
                      className="w-7 h-7 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-[#2c2c30] flex items-center justify-center text-gray-300 font-semibold text-xs">
                      {settings.username.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <span className="text-sm font-medium text-gray-200 truncate">
                    {settings.username}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-gray-500 ml-auto transition-transform ${
                      isProfileMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </div>

                {isProfileMenuOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute left-1 right-1 mt-1.5 rounded-xl bg-[#242429] border border-[#34343c] shadow-2xl py-2 z-50 text-xs"
                  >
                    <div className="px-4 py-1 text-[11px] text-gray-400">
                      Last synced: {lastSyncedAt}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setLastSyncedAt('Just now');
                        setIsProfileMenuOpen(false);
                        showToast('Data synced locally');
                      }}
                      className="w-full text-left px-4 py-2 text-gray-100 hover:bg-white/10 transition"
                    >
                      Sync Now
                    </button>

                    <button
                      type="button"
                      disabled={updateBusy}
                      onClick={async () => {
                        if (updateBusy) return;
                        setUpdateBusy(true);
                        try {
                          const update = await checkForAppUpdate();
                          if (update) {
                            setAvailableUpdate(update);
                            setIsProfileMenuOpen(false);
                          } else {
                            showToast('No newer update found for this platform.');
                          }
                        } catch (error) {
                          showToast(error?.message || 'Could not check for updates.');
                        } finally {
                          setUpdateBusy(false);
                        }
                      }}
                      className="w-full text-left px-4 py-2 text-gray-100 hover:bg-white/10 disabled:opacity-50 transition"
                    >
                      {updateBusy ? 'Checking for Updates…' : 'Check for Updates'}
                    </button>

                    <div className="my-1.5 border-t border-[#32323a]" />

                    <div className="px-4 py-1 text-[11px] text-emerald-400">
                      Personal Edition: Active
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        setSettingsTab('premium');
                        setActiveView('settings');
                      }}
                      className="w-full text-left px-4 py-2 text-gray-100 hover:bg-white/10 transition"
                    >
                      Upgrade to Premium
                    </button>

                    <div className="my-1.5 border-t border-[#32323a]" />

                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        setSettingsTab('account');
                        setActiveView('settings');
                      }}
                      className="w-full text-left px-4 py-2 text-gray-100 hover:bg-white/10 transition"
                    >
                      Account Settings
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        setHistoryFilterTab('all');
                        setHistorySearchQuery('');
                        setIsUserHistoryOpen(true);
                      }}
                      className="w-full text-left px-4 py-2 text-gray-100 hover:bg-white/10 flex items-center justify-between transition"
                    >
                      <span>User History</span>
                      <span className="px-1.5 py-0.5 rounded bg-[#ef5350]/20 text-[#ef5350] text-[10px] font-medium">
                        {projects.length +
                          (deletedHistory.projects || []).length +
                          tasks.length +
                          (deletedHistory.tasks || []).length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        setIsProfileMenuOpen(false);
                        try { await onLogout(); } catch(error) { showToast(error?.message || 'Sign out failed. Try again.'); }
                      }}
                      className="w-full text-left px-4 py-2 text-gray-100 hover:bg-white/10 transition"
                    >
                      Sign Out
                    </button>
                  </div>
                )}
              </div>

              {/* TAB VIEW (Fixed Header Below Search Bar with Expand / Contract Toggle) */}
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setIsTabViewExpanded((prev) => !prev)}
                  aria-expanded={isTabViewExpanded}
                  className="ftd-sidebar-section-heading w-full px-2.5 py-2 rounded-xl bg-[#202025] hover:bg-[#26262c] border border-[#2c2c34] flex items-center justify-between text-[11px] font-semibold tracking-wider text-gray-300 uppercase transition"
                >
                  <span>TAB VIEW</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-gray-400 transition-transform duration-200 ${
                      isTabViewExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isTabViewExpanded && (
                  <div className="space-y-0.5 pt-1">
                    {[
                      {
                        id: 'today',
                        label: 'Today',
                        icon: Sun,
                        color: '#22c55e',
                        timeText:
                          sidebarCounts.today.mins > 0
                            ? formatHoursMins(sidebarCounts.today.mins).text
                            : '0m',
                        count: sidebarCounts.today.count,
                      },
                      {
                        id: 'overdue',
                        label: 'Overdue',
                        icon: AlertCircle,
                        color: '#ef5350',
                        timeText: '',
                        count: tasks.filter(
                          (t) => !t.completed && t.dueDate && t.dueDate < todayStr
                        ).length,
                      },
                      {
                        id: 'tomorrow',
                        label: 'Tomorrow',
                        icon: Sunrise,
                        color: '#f97316',
                        timeText: '0m',
                        count: tasks.filter(
                          (t) => !t.completed && t.dueDate === tomorrowStr
                        ).length,
                      },
                      {
                        id: 'week',
                        label: 'This Week',
                        icon: Calendar,
                        color: '#a855f7',
                        timeText:
                          sidebarCounts.week.mins > 0
                            ? formatHoursMins(sidebarCounts.week.mins).text
                            : '0m',
                        count: sidebarCounts.week.count,
                      },
                      {
                        id: 'next7',
                        label: 'Next 7 Days',
                        icon: CalendarDays,
                        color: '#14b8a6',
                        timeText: '',
                        count: tasks.filter(
                          (t) =>
                            !t.completed &&
                            t.dueDate &&
                            t.dueDate >= todayStr &&
                            t.dueDate <= weekEndStr
                        ).length,
                      },
                      {
                        id: 'highPriority',
                        label: 'High Priority',
                        icon: Flag,
                        color: '#ef5350',
                        timeText: '',
                        count: tasks.filter((t) => !t.completed && t.estPomodoros >= 3)
                          .length,
                      },
                      {
                        id: 'mediumPriority',
                        label: 'Medium Priority',
                        icon: Flag,
                        color: '#eab308',
                        timeText: '',
                        count: tasks.filter((t) => !t.completed && t.estPomodoros === 2)
                          .length,
                      },
                      {
                        id: 'lowPriority',
                        label: 'Low Priority',
                        icon: Flag,
                        color: '#22c55e',
                        timeText: '',
                        count: tasks.filter((t) => !t.completed && t.estPomodoros <= 1)
                          .length,
                      },
                      {
                        id: 'planned',
                        label: 'Planned',
                        icon: CalendarCheck,
                        color: '#3b82f6',
                        timeText: '0m',
                        count: tasks.filter((t) => !t.completed && Boolean(t.dueDate))
                          .length,
                      },
                      {
                        id: 'all',
                        label: 'All',
                        icon: LayoutGrid,
                        color: '#f97316',
                        timeText: '',
                        count: tasks.filter((t) => !t.completed).length,
                      },
                      {
                        id: 'someday',
                        label: 'Someday',
                        icon: CalendarClock,
                        color: '#8b5cf6',
                        timeText: '',
                        count: tasks.filter((t) => !t.completed && !t.dueDate).length,
                      },
                      {
                        id: 'completed',
                        label: 'Completed',
                        icon: CheckCircle2,
                        color: '#6b7280',
                        timeText: '',
                        count: null,
                      },
                      {
                        id: 'tasks',
                        label: 'Productive Task',
                        icon: Inbox,
                        color: '#3b82f6',
                        timeText:
                          sidebarCounts.all.mins > 0
                            ? formatHoursMins(sidebarCounts.all.mins).text
                            : '0m',
                        count: sidebarCounts.all.count,
                      },
                    ]
                      .filter(
                        (item) =>
                          (settings.smartListVisibility ||
                            DEFAULT_SETTINGS.smartListVisibility)[item.id]
                      )
                      .map((item) => {
                        const Icon = item.icon;
                        const isSelected = activeFilter === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => { setActiveFilter(item.id); closeMobileSidebar(); }}
                            aria-current={isSelected ? "page" : undefined}
                            className={`ftd-sidebar-day-row w-full px-2.5 py-2 rounded-xl flex items-center justify-between text-xs transition ${
                              isSelected
                                ? 'bg-[#28282f] text-white font-semibold'
                                : 'text-gray-300 hover:bg-white/5 hover:text-white'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {nativeAndroidFocus ? (
                                <span className="ftd-sidebar-day-icon" style={{color:item.color}}>
                                  <Icon className="w-4 h-4 shrink-0" strokeWidth={2.15}/>
                                </span>
                              ) : (
                                <Icon className="w-4 h-4 shrink-0" style={{color:item.color}}/>
                              )}
                              <span className="truncate">{item.label}</span>
                            </div>
                            {item.count !== null && (
                              <div className="flex items-center gap-2 text-[11px] text-gray-500 shrink-0 tabular-nums">
                                {item.timeText && <span>{item.timeText}</span>}
                                <span>{item.count}</span>
                              </div>
                            )}
                          </button>
                        );
                      })}
                  </div>
                )}
              </div>

              {/* PROJECTS VIEW (Editable Section Name + Expand / Contract Toggle) */}
              {(settings.showProjectsSection ?? true) && (
                <div className="space-y-1 pt-1">
                  <div className="ftd-sidebar-section-heading px-2.5 py-2 rounded-xl bg-[#202025] border border-[#2c2c34] flex items-center justify-between">
                    {isEditingProjectSectionTitle ? (
                      <input
                        type="text"
                        autoFocus
                        value={projectSectionTitleDraft}
                        onChange={(e) => setProjectSectionTitleDraft(e.target.value)}
                        onBlur={() => {
                          if (projectSectionTitleDraft.trim()) {
                            setSettings((prev) => ({
                              ...prev,
                              projectsSectionTitle: projectSectionTitleDraft.trim(),
                            }));
                          }
                          setIsEditingProjectSectionTitle(false);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') e.currentTarget.blur();
                          if (e.key === 'Escape') setIsEditingProjectSectionTitle(false);
                        }}
                        className="w-full bg-[#141418] border border-[#ef5350] rounded px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white focus:outline-none"
                      />
                    ) : (
                      <span
                        onClick={() => {
                          setProjectSectionTitleDraft(
                            settings.projectsSectionTitle || 'PROJECTS'
                          );
                          setIsEditingProjectSectionTitle(true);
                        }}
                        title="Click to edit section title"
                        className="text-[11px] font-semibold tracking-wider text-gray-300 uppercase cursor-text hover:text-white truncate"
                      >
                        {settings.projectsSectionTitle || 'PROJECTS'}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsProjectViewExpanded((prev) => !prev)}
                      title={
                        isProjectViewExpanded ? 'Contract Projects' : 'Expand Projects'
                      }
                      className="p-0.5 text-gray-400 hover:text-white transition shrink-0"
                    >
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${
                          isProjectViewExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {isProjectViewExpanded && (
                    <div className="space-y-0.5 pt-1">
                      {projects
                        .filter((p) => !p.parentId && !p.archived)
                        .map((proj) => {
                          const subProjs = projects.filter(
                            (sp) => sp.parentId === proj.id && !sp.archived
                          );
                          const isSelected = activeFilter === proj.id;
                          const projIncomplete = tasks.filter(
                            (t) =>
                              !t.completed &&
                              (t.projectId === proj.id ||
                                subProjs.some((sp) => sp.id === t.projectId))
                          );
                          const projEstMins = projIncomplete.reduce(
                            (acc, t) =>
                              acc +
                               (nativeAndroidFocus ? Math.ceil(taskProgressFor(t).remaining) : Math.max(0, t.estPomodoros - t.completedPomodoros) *
                                settings.pomodoroLength),
                            0
                          );
                          const isSubExpanded = expandedProjects[proj.id] ?? true;

                          return (
                            <div key={proj.id} className="relative">
                              <div
                                onClick={() => { setActiveFilter(proj.id); closeMobileSidebar(); }}
                                style={isSelected ? { borderColor: `${proj.color}75`, backgroundColor: '#25252c' } : {}}
                                className={`ftd-sidebar-project-row group w-full px-2.5 py-2 rounded-xl border flex items-center justify-between text-xs cursor-pointer transition ${
                                  isSelected
                                    ? 'text-white font-semibold shadow-xs'
                                    : 'border-transparent text-gray-300 hover:bg-white/5 hover:text-white'
                                } ${proj.inactive ? 'opacity-55' : ''}`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                                    style={{ backgroundColor: proj.color }}
                                  />
                                  <span
                                    className={`truncate ${
                                      proj.completed ? 'line-through text-gray-500' : ''
                                    }`}
                                  >
                                    {proj.name}
                                  </span>
                                  {proj.startDate && (
                                    <span
                                      title={`Scheduled: ${formatShortDateLabel(proj.startDate)}`}
                                      className="text-[10px] text-amber-400 shrink-0"
                                    >
                                      📅
                                    </span>
                                  )}
                                  {proj.inactive && (
                                    <span className="px-1.5 py-0.2 rounded bg-gray-700/60 text-[9px] text-gray-400">
                                      Inactive
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  {subProjs.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setExpandedProjects((prev) => ({
                                          ...prev,
                                          [proj.id]: !isSubExpanded,
                                        }));
                                      }}
                                      className="p-0.5 text-gray-500 hover:text-white"
                                    >
                                      <ChevronDown
                                        className={`w-3 h-3 transition-transform ${
                                          isSubExpanded ? 'rotate-180' : ''
                                        }`}
                                      />
                                    </button>
                                  )}

                                  <div className="flex items-center gap-1.5 text-[11px] text-gray-500 group-hover:hidden tabular-nums">
                                    <span>
                                      {projEstMins > 0
                                        ? formatHoursMins(projEstMins).text
                                        : '0m'}
                                    </span>
                                    <span>{projIncomplete.length}</span>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setProjectMenuId((prev) =>
                                        prev === proj.id ? null : proj.id
                                      );
                                    }}
                                    title="Project options"
                                    aria-label={`Project options: ${proj.name}`}
                                    className="flex opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-1 rounded hover:bg-white/10 text-gray-400 hover:text-white"
                                  >
                                    <MoreHorizontal className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              {/* Project Context Menu (Includes + Add Sub-Project here!) */}
                              {projectMenuId === proj.id && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="absolute right-1 mt-1 w-48 rounded-xl bg-[#242429] border border-[#36363f] shadow-2xl py-1.5 z-50 text-xs"
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setProjectMenuId(null);
                                      setNewProjectParentId(proj.id);
                                      setAssignNewProjectToTask(false);
                                      setNewProjectName('');
                                      setNewProjectColor(proj.color);
                                      setIsAddProjectOpen(true);
                                    }}
                                    className="w-full text-left px-3.5 py-2 text-[#ef5350] hover:bg-white/10 font-medium flex items-center gap-2 transition"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>Add Sub-Project</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setProjectMenuId(null);
                                      setSchedulingProject(proj);
                                      setIsProjectScheduleModalOpen(true);
                                    }}
                                    className="w-full text-left px-3.5 py-2 text-gray-200 hover:bg-white/10 flex items-center gap-2 transition"
                                  >
                                    <Calendar className="w-3.5 h-3.5 text-amber-400" />
                                    <span>{proj.startDate ? 'Edit Schedule' : 'Schedule Project'}</span>
                                  </button>
                                  <button type="button" onClick={() => { setProjectMenuId(null); setProjectHistoryId(proj.id); }} className="w-full text-left px-3.5 py-2 text-gray-200 hover:bg-white/10 flex items-center gap-2 transition">
                                    <Clock className="w-3.5 h-3.5 text-blue-400" />
                                    <span>Project History</span>
                                  </button>
                                  <div className="my-1 border-t border-[#32323a]" />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setProjectMenuId(null);
                                      setProjectStatusConfirm({
                                        id: proj.id,
                                        name: proj.name,
                                        nextInactive: !proj.inactive,
                                      });
                                    }}
                                    className="w-full text-left px-3.5 py-2 text-gray-200 hover:bg-white/10 transition"
                                  >
                                    {proj.inactive ? 'Activate Project' : 'Inactivate Project'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setProjectMenuId(null);
                                      setEditingProject({ ...proj });
                                    }}
                                    className="w-full text-left px-3.5 py-2 text-gray-200 hover:bg-white/10 transition"
                                  >
                                    Edit Project
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleProjectComplete(proj)}
                                    className="w-full text-left px-3.5 py-2 text-gray-200 hover:bg-white/10 transition"
                                  >
                                    {proj.completed ? 'Reopen Project' : 'Complete'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleArchiveProject(proj)}
                                    className="w-full text-left px-3.5 py-2 text-gray-200 hover:bg-white/10 transition"
                                  >
                                    Archive Project
                                  </button>
                                  <div className="my-1 border-t border-[#32323a]" />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setProjectMenuId(null);
                                      setDeletingProject(proj);
                                    }}
                                    className="w-full text-left px-3.5 py-2 text-[#ef5350] hover:bg-white/10 transition"
                                  >
                                    Delete Project
                                  </button>
                                </div>
                              )}

                              {/* Nested Sub-Projects List */}
                              {subProjs.length > 0 && isSubExpanded && (
                                <div className="pl-5 space-y-0.5 mt-0.5">
                                  {subProjs.map((sp) => {
                                    const spSelected = activeFilter === sp.id;
                                    const spTasks = tasks.filter(
                                      (t) => !t.completed && t.projectId === sp.id
                                    );
                                    return (
                                      <div
                                        key={sp.id}
                                        onClick={() => { setActiveFilter(sp.id); closeMobileSidebar(); }}
                                        className={`group px-2.5 py-1.5 rounded-lg flex items-center justify-between text-xs cursor-pointer transition ${
                                          spSelected
                                            ? 'bg-[#28282f] text-white font-medium'
                                            : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
                                        }`}
                                      >
                                        <div className="flex items-center gap-2 min-w-0">
                                          <span
                                            className="w-2 h-2 rounded-full shrink-0"
                                            style={{ backgroundColor: sp.color }}
                                          />
                                          <span className="truncate">{sp.name}</span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                          <span className="text-[10px] text-gray-500">
                                            {spTasks.length}
                                          </span>
                                          <button type="button" title="Project History" aria-label={`Project History: ${sp.name}`} onClick={(e) => { e.stopPropagation(); setProjectHistoryId(sp.id); }} className="p-1 text-gray-400 hover:text-blue-400">
                                            <Clock className="w-3 h-3" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setDeletingProject(sp);
                                            }}
                                            className="opacity-0 group-hover:opacity-100 text-gray-500 hover:text-[#ef5350]"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}

                      {/* Folders */}
                      {folders.map((folder) => {
                        const isExpanded = expandedFolders[folder.id] ?? true;
                        return (
                          <div key={folder.id} className="pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedFolders((prev) => ({
                                  ...prev,
                                  [folder.id]: !isExpanded,
                                }))
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg text-xs text-gray-400 hover:text-white hover:bg-white/5 flex items-center justify-between"
                            >
                              <div className="flex items-center gap-2">
                                <Folder className="w-3.5 h-3.5 text-[#ef5350]" />
                                <span>{folder.name}</span>
                              </div>
                              <ChevronDown
                                className={`w-3 h-3 transition-transform ${
                                  isExpanded ? 'rotate-180' : ''
                                }`}
                              />
                            </button>
                          </div>
                        );
                      })}

                      {/* Tags */}
                      {tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 px-2 pt-2">
                          {tags.map((tag) => (
                            <span
                              key={tag.id}
                              className="px-2 py-0.5 rounded-full bg-[#222228] text-[10px] text-gray-300 flex items-center gap-1"
                            >
                              <Tag className="w-2.5 h-2.5 text-[#ef5350]" />
                              {tag.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

            </div>

          {/* Sidebar Footer: + Add Project, Tag, Folder */}
          <div className="p-3 border-t border-[#242429] flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                setNewProjectParentId(null);
                setAssignNewProjectToTask(false);
                setNewProjectName('');
                setIsAddProjectOpen(true);
              }}
              className="flex items-center gap-2 text-[#ef5350] hover:text-[#f87171] font-medium px-2 py-1 rounded-lg hover:bg-white/5 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Add Project</span>
            </button>
            <div className="flex items-center gap-1 text-[#ef5350]">
              <button
                type="button"
                onClick={() => setIsAddTagOpen(true)}
                title="Add Tag"
                className="p-1.5 rounded-lg hover:bg-white/10 transition"
              >
                <Tag className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsAddFolderOpen(true)}
                title="Add Folder"
                className="p-1.5 rounded-lg hover:bg-white/10 transition"
              >
                <Folder className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>
        )}

        {/* RIGHT MAIN WORKSPACE */}
        <main
          className={`ftd-workspace flex-1 flex flex-col overflow-hidden ${
            isAmoled ? 'bg-black' : 'bg-[#121214]'
          } relative`}
        >
          {searchQuery.trim() ? (
            /* TEMPORARY CLEAN SEARCH RESULTS VIEW (App UI Hidden While Searching) */
            <div className="flex-1 overflow-y-auto px-4 sm:px-8 pt-6 pb-12 max-w-4xl w-full mx-auto space-y-4">
              <div className="flex items-center justify-between border-b border-[#24242a] pb-3">
                <div className="flex items-center gap-2.5">
                  <Search className="w-4 h-4 text-[#ef5350]" />
                  <h2 className="text-sm sm:text-base font-semibold text-white">
                    Search Results for &quot;{searchQuery.trim()}&quot;
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-[#222228] text-xs text-gray-400">
                    {filteredTasks.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="px-3 py-1 rounded-lg bg-[#222228] hover:bg-[#2d2d35] text-xs text-gray-200 flex items-center gap-1.5 transition"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Exit Search</span>
                </button>
              </div>

              <div className="space-y-2">
                {filteredTasks.map((task) => {
                  const proj = task.projectId
                    ? projects.find((p) => p.id === task.projectId)
                    : null;
                  return (
                    <div
                      key={task.id}
                      onClick={() => setOpenedTaskDetailId(task.id)}
                      className="group rounded-xl bg-[#18181b] hover:bg-[#1e1e23] border border-[#24242a] px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleTaskComplete(task.id);
                          }}
                          className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 transition ${
                            task.completed
                              ? 'bg-emerald-500 text-black'
                              : 'border border-gray-500 hover:border-[#ef5350]'
                          }`}
                        >
                          {task.completed && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-xs sm:text-sm truncate ${
                              task.completed ? 'line-through text-gray-500' : 'text-gray-100'
                            }`}
                          >
                            {task.title}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 mt-1">
                            {proj && (
                              <span
                                className="text-[10px] font-medium flex items-center gap-1"
                                style={{ color: proj.color }}
                              >
                                <span
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{ backgroundColor: proj.color }}
                                />
                                {proj.name}
                              </span>
                            )}
                            {task.dueDate && (
                              <span className="text-[10px] text-gray-500">
                                {task.dueDate === todayStr ? 'Today' : task.dueDate}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {filteredTasks.length === 0 && (
                  <div className="text-center py-16 text-xs text-gray-500">
                    No matching tasks found for &quot;{searchQuery.trim()}&quot;.
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
          <div
            className="flex-1 overflow-y-auto px-4 sm:px-8 pt-6 pb-36 sm:pb-28 max-w-5xl w-full mx-auto space-y-5"
          >
            {/* Workspace Header & Project Layout (Green KPI -> Yellow Date/Efficiency -> Purple Sub-Projects) */}
            {(() => {
              const isProjectView = !searchQuery.trim() && activeFilter.startsWith('proj-');
              const dateSwitcherAndEfficiency = (
                <div className="workspace-header-controls flex flex-wrap items-center gap-3 min-w-0">
                  {!searchQuery.trim() && (
                    <div className="workspace-date-selector flex items-center gap-1 bg-[#1b1b1f] border border-[#2a2a30] rounded-xl p-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (isTomorrowTab) {
                            setFutureTabOffsets((prev) => ({
                              ...prev,
                              tomorrow: Math.max(0, (prev.tomorrow || 0) - 1),
                            }));
                          } else if (isPlannedTab) {
                            setFutureTabOffsets((prev) => ({
                              ...prev,
                              planned: Math.max(0, (prev.planned || 0) - 1),
                            }));
                          } else {
                            setTabOffsets((prev) => ({
                              ...prev,
                              [activeFilter]: (prev[activeFilter] || 0) + 1,
                            }));
                          }
                        }}
                        disabled={
                          isFuturePlannerTab &&
                          (isTomorrowTab
                            ? (futureTabOffsets.tomorrow || 0) <= 0
                            : (futureTabOffsets.planned || 0) <= 0)
                        }
                        title={
                          isFuturePlannerTab
                            ? 'Earlier Date'
                            : isWeekTab
                            ? 'Previous Week'
                            : 'Previous Date'
                        }
                        className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 disabled:opacity-30 transition"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (isTomorrowTab) {
                            setFutureTabOffsets((prev) => ({ ...prev, tomorrow: 0 }));
                          } else if (isPlannedTab) {
                            setFutureTabOffsets((prev) => ({ ...prev, planned: 0 }));
                          } else {
                            setTabOffsets((prev) => ({ ...prev, [activeFilter]: 0 }));
                          }
                        }}
                        className={`${
                          isWeekTab ? 'w-36' : 'w-28'
                        } px-2 py-0.5 text-center text-xs font-medium text-gray-200 hover:text-white whitespace-nowrap tabular-nums transition`}
                      >
                        {isTomorrowTab
                          ? formatShortDateLabel(tomorrowTargetDateStr)
                          : isPlannedTab
                          ? formatShortDateLabel(plannedTargetDateStr)
                          : isWeekTab
                          ? weekTabRange.label
                          : formatShortDateLabel(selectedWorkspaceDateStr)}
                      </button>

                      <button
                        type="button"
                        disabled={!isFuturePlannerTab && !isProjectView && activeTabOffset <= 0}
                        onClick={() => {
                          if (isTomorrowTab) {
                            setFutureTabOffsets((prev) => ({
                              ...prev,
                              tomorrow: (prev.tomorrow || 0) + 1,
                            }));
                          } else if (isPlannedTab) {
                            setFutureTabOffsets((prev) => ({
                              ...prev,
                              planned: (prev.planned || 0) + 1,
                            }));
                          } else if (isProjectView) {
                            setTabOffsets((prev) => ({
                              ...prev,
                              [activeFilter]: (prev[activeFilter] || 0) - 1,
                            }));
                          } else {
                            setTabOffsets((prev) => ({
                              ...prev,
                              [activeFilter]: Math.max(0, (prev[activeFilter] || 0) - 1),
                            }));
                          }
                        }}
                        title={
                          isFuturePlannerTab
                            ? 'Future Date'
                            : isWeekTab
                            ? 'Next Week'
                            : 'Next Date'
                        }
                        className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {!searchQuery.trim() && !isFuturePlannerTab && (
                    <div className="workspace-header-efficiency hidden sm:flex items-center gap-2 flex-1 min-w-0">
                      {(() => {
                        const focusMins = workspaceStats.selectedDayFocusMins;
                        const goalTotalMins = isWeekTab
                          ? Math.max(1, workspaceStats.weekBaselineDailyMins * 7)
                          : Math.max(1, activeTabGoalHours * 60);
                        const pct = Math.min(100, Math.round((focusMins / goalTotalMins) * 100));

                        let tier = {
                          label: 'Low Efficiency',
                          barColor: '#ef4444',
                          glow: 'rgba(239, 68, 68, 0.35)',
                        };
                        if (pct >= 100) {
                          tier = {
                            label: 'Max Output',
                            barColor: '#22c55e',
                            glow: 'rgba(34, 197, 94, 0.45)',
                          };
                        } else if (pct >= 75) {
                          tier = {
                            label: 'Peak Focus',
                            barColor: '#ec4899',
                            glow: 'rgba(236, 72, 153, 0.45)',
                          };
                        } else if (pct >= 50) {
                          tier = {
                            label: 'High Flow',
                            barColor: '#eab308',
                            glow: 'rgba(234, 179, 8, 0.38)',
                          };
                        } else if (pct >= 25) {
                          tier = {
                            label: 'Steady Progress',
                            barColor: '#fb923c',
                            glow: 'rgba(251, 146, 60, 0.35)',
                          };
                        }

                        return (
                          <div className="relative flex-1 min-w-[200px] h-8 rounded-lg bg-[#18181b] border border-[#2a2a30] p-1 overflow-hidden">
                            <div
                              className="h-full rounded-md transition-all duration-500 ease-out"
                              style={{
                                width: `${pct === 0 ? 0 : Math.max(4, pct)}%`,
                                backgroundColor: tier.barColor,
                                boxShadow: pct > 0 ? `0 0 12px ${tier.glow}` : 'none',
                              }}
                            />
                            <div className="absolute inset-0 px-2.5 flex items-center justify-between text-[11px] pointer-events-none">
                              <span className="font-semibold text-white drop-shadow">
                                {formatHoursMins(focusMins).text}{' '}
                                <span className="font-normal opacity-90">
                                  ({isWeekTab
                                    ? `Avg ${formatHoursMins(workspaceStats.weekAvgDailyMins).text}/d • ${pct}%`
                                    : `${pct}%`})
                                </span>
                              </span>
                              <span className="font-medium text-gray-200 text-[10px]">
                                {tier.label}
                              </span>
                            </div>
                          </div>
                        );
                      })()}

                      {(activeFilter === 'today' || activeFilter.startsWith('proj-')) && (
                        <button
                          type="button"
                          onClick={() => {
                            setTempGoalHours(activeTabGoalHours);
                            setIsGoalModalOpen(true);
                          }}
                          title="Adjust Focus Goal (0h - 18h)"
                          className="h-8 px-2.5 rounded-lg bg-[#1d1d22] hover:bg-[#27272e] border border-[#2e2e36] text-[11px] font-medium text-gray-200 hover:text-white whitespace-nowrap shrink-0 transition"
                        >
                          Goal: {activeTabGoalHours}H
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );

              if (!isProjectView) {
                return (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="workspace-day-header flex flex-wrap items-center gap-3 w-full">
                      <h1 className="workspace-view-title">
                        {activeViewMeta.title}
                      </h1>
                      {dateSwitcherAndEfficiency}
                    </div>
                  </div>
                );
              }

              const estFmt = formatHoursMins(workspaceStats.estimatedMins);
              const elapFmt = formatHoursMins(workspaceStats.elapsedMins);
              const subProjs = projects.filter(
                (p) => p.parentId === activeFilter && !p.archived
              );
              const currentProject = projects.find((p) => p.id === activeFilter);
              const projectColor = currentProject?.color || '#ef5350';

              return (
                <>
                  {/* 1. Project Title & Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="workspace-project-heading flex items-center gap-3 min-w-0">
                      <span
                        className="w-4 h-4 rounded-md shrink-0 shadow-sm"
                        style={{ backgroundColor: projectColor }}
                      />
                      <h1 className="workspace-view-title workspace-project-title">
                        {activeViewMeta.title}
                      </h1>
                      {currentProject?.inactive && (
                        <span className="px-2 py-0.5 rounded-md bg-gray-700/60 text-xs text-gray-400">
                          Inactive
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSchedulingProject(currentProject);
                          setIsProjectScheduleModalOpen(true);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#1e1e24] hover:bg-[#282830] border border-[#2f2f3a] text-xs font-medium text-gray-200 hover:text-white flex items-center gap-1.5 transition shadow-xs"
                        title="Schedule Project Start Date & Time"
                      >
                        <Calendar className="w-3.5 h-3.5 text-amber-400" />
                        <span>{currentProject?.startDate ? 'Edit Schedule' : 'Schedule Start'}</span>
                      </button>
                    </div>
                  </div>

                  {nativeAndroidFocus && currentProject?.createdTimestamp && Number.isFinite(Date.parse(currentProject.createdTimestamp)) && (
                    <div className="text-[11px] text-gray-400 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 shrink-0"/><span>{currentProject.startDate?'Created':'Started'}: {new Date(currentProject.createdTimestamp).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})}</span></div>
                  )}
                  {/* 1.1 Project Schedule Banner (Calendar Date & Time) */}
                  {currentProject?.startDate && (
                    <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#1c1c22] border border-amber-500/25">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 shrink-0">
                          <Calendar className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs font-medium text-white flex flex-wrap items-center gap-2">
                            <span>Scheduled to Start: {formatFullDate(currentProject.startDate)}</span>
                            {currentProject.startTime && (
                              <span className="text-amber-300 font-semibold">at {format12Hour(currentProject.startTime)}</span>
                            )}
                          </div>
                          <div className="text-[11px] text-gray-400 mt-0.5">
                            {currentProject.reminderType === 'alarm' ? '🔔 Sound Alarm will alert on start time' : '🔔 Notification reminder scheduled'}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSchedulingProject(currentProject);
                            setIsProjectScheduleModalOpen(true);
                          }}
                          className="px-3 py-1 text-xs rounded-lg bg-white/10 hover:bg-white/15 text-gray-200 transition"
                        >
                          Change
                        </button>
                        <button
                          type="button"
                          onClick={() => handleClearProjectSchedule(currentProject.id)}
                          className="px-3 py-1 text-xs rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition"
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 2. Color-Accented Project-Total 4-Column KPI Summary */}
                  <div className="rounded-2xl bg-[#18181b] border border-[#242429] p-4 sm:p-5">
                    <div className="ftd-workspace-kpis grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#26262c] text-center">
                      <div className="py-1 px-2">
                        <div className="flex items-baseline justify-center gap-0.5" style={{ color: projectColor }}>
                          <span className="text-2xl sm:text-3xl font-light">{estFmt.h}</span>
                          <span className="text-xs text-gray-400">h</span>
                          <span className="text-2xl sm:text-3xl font-light ml-1">{estFmt.m}</span>
                          <span className="text-xs text-gray-400">m</span>
                        </div>
                        <div className="text-xs text-gray-400 mt-1">Estimated Time</div>
                      </div>

                      <div className="py-1 px-2">
                        <div className="text-2xl sm:text-3xl font-light" style={{ color: projectColor }}>
                          {workspaceStats.toCompleteCount}
                        </div>
                        <div className="text-xs text-gray-400 mt-1">Tasks to be Completed</div>
                      </div>

                      <div className="py-1 px-2">
                        <div className="flex items-baseline justify-center gap-0.5" style={{ color: projectColor }}>
                          <span className="text-2xl sm:text-3xl font-light">{elapFmt.h}</span>
                          <span className="text-xs text-gray-400">h</span>
                          <span className="text-2xl sm:text-3xl font-light ml-1">{elapFmt.m}</span>
                          <span className="text-xs text-gray-400">m</span>
                        </div>
                        <div className="text-xs text-gray-400 mt-1">Elapsed Time</div>
                      </div>

                      <div className="py-1 px-2">
                        <div className="text-2xl sm:text-3xl font-light" style={{ color: projectColor }}>
                          {workspaceStats.completedCount}
                        </div>
                        <div className="text-xs text-gray-400 mt-1">Completed Tasks</div>
                      </div>
                    </div>
                  </div>

                  {/* 3. Yellow Panel: Per-Date Switcher + Daily Efficiency + Goal */}
                  {dateSwitcherAndEfficiency}

                  {/* 4. Purple Box: Sub-Projects (below Yellow Panel when inside a parent project with sub-projects) */}
                  {subProjs.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-gray-400">Sub-Projects:</span>
                      {subProjs.map((sp) => (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={() => { setActiveFilter(sp.id); closeMobileSidebar(); }}
                          className="px-3 py-1 rounded-full bg-[#1c1c21] hover:bg-[#26262e] border border-[#2e2e38] text-xs text-gray-200 flex items-center gap-2 transition"
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: sp.color }}
                          />
                          <span>{sp.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              );
            })()}

            {/* TODAY PANEL: 24-HOUR STUDY TREND LINE GRAPH + COMPACT 4-COLUMN KPI SUMMARY */}
            {activeFilter === 'today' &&
              !searchQuery.trim() &&
              (() => {
                const daySessions = validSessions
                  .filter((s) => s.date === selectedWorkspaceDateStr)
                  .sort((a, b) => a.startHour - b.startHour);

                const isToday = selectedWorkspaceDateStr === todayStr;
                const liveHour =
                  liveClock.getHours() +
                  liveClock.getMinutes() / 60 +
                  liveClock.getSeconds() / 3600;
                const androidCompact = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android' && window.innerWidth < 768;
                const svgW = androidCompact ? Math.max(240, window.innerWidth - 48) : 960;
                const liveX = (Math.min(24, Math.max(0, liveHour)) / 24) * svgW;
                const liveTimeText = liveClock.toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                });

                const plottedSessions = isToday
                  ? daySessions.filter((s) => s.startHour <= liveHour)
                  : daySessions;

                const maxMins = Math.max(60, ...plottedSessions.map((s) => s.durationMins));
                const svgH = androidCompact ? 210 : 148;
                const baselineY = androidCompact ? 192 : 128;
                const topPad = 28;
                const usableH = baselineY - topPad;

                const rawPts = [];
                plottedSessions.forEach((s, idx) => {
                  const startX = Math.max(
                    0,
                    Math.min(isToday ? liveX : svgW, (s.startHour / 24) * svgW)
                  );
                  const endHourClamped = isToday
                    ? Math.min(liveHour, s.startHour + s.durationMins / 60)
                    : Math.min(24, s.startHour + s.durationMins / 60);
                  const endX = Math.max(
                    startX + 4,
                    Math.min(isToday ? liveX : svgW, (endHourClamped / 24) * svgW)
                  );
                  const midX = (startX + endX) / 2;
                  const peakY =
                    baselineY - Math.min(1, s.durationMins / maxMins) * usableH;

                  if (idx === 0) {
                    rawPts.push({ x: startX, y: baselineY, isPeak: false });
                  } else {
                    const prevEndX = rawPts[rawPts.length - 1].x;
                    if (startX - prevEndX > 6) {
                      rawPts.push({
                        x: (prevEndX + startX) / 2,
                        y: baselineY,
                        isPeak: false,
                      });
                    }
                  }

                  rawPts.push({
                    x: midX,
                    y: peakY,
                    isPeak: true,
                    mins: s.durationMins,
                    title: s.taskTitle,
                    id: s.id,
                  });
                  rawPts.push({ x: endX, y: baselineY, isPeak: false });
                });

                const hasLiveSessionRunning =
                  isToday &&
                  timerStatus === 'running' &&
                  (timerMode === 'countdown'
                    ? clockRef.current.duration - secondsLeft >= 60
                    : elapsedStopwatchSecs >= 60);

                if (hasLiveSessionRunning) {
                  const activeRunMins =
                    timerMode === 'countdown'
                      ? Math.floor((clockRef.current.duration - secondsLeft) / 60)
                      : Math.floor(elapsedStopwatchSecs / 60);
                  const liveStartHour = Math.max(0, liveHour - activeRunMins / 60);
                  const liveStartX = (liveStartHour / 24) * svgW;
                  const livePeakY =
                    baselineY - Math.min(1, activeRunMins / maxMins) * usableH;

                  if (
                    rawPts.length === 0 ||
                    liveStartX - rawPts[rawPts.length - 1].x > 4
                  ) {
                    rawPts.push({ x: liveStartX, y: baselineY, isPeak: false });
                  }
                  rawPts.push({
                    x: liveX,
                    y: livePeakY,
                    isPeak: true,
                    isLivePoint: true,
                    mins: activeRunMins,
                    title: currentActiveTask?.title || 'Active Focus',
                    id: 'live-active-node',
                  });
                }

                const plottedNodes = rawPts.map((pt, i) => {
                  const prevY = i > 0 ? rawPts[i - 1].y : baselineY;
                  const isRising = pt.y < prevY - 1;
                  const isFalling = pt.y > prevY + 1;
                  const segColor = isRising
                    ? '#22c55e'
                    : isFalling
                    ? '#ef5350'
                    : '#3b82f6';
                  return { ...pt, segColor };
                });

                const firstX = plottedNodes.length > 0 ? plottedNodes[0].x : 0;
                const lastX =
                  plottedNodes.length > 0
                    ? plottedNodes[plottedNodes.length - 1].x
                    : isToday
                    ? liveX
                    : svgW;

                const areaPoints =
                  plottedNodes.length > 0
                    ? `${firstX},${baselineY} ` +
                      plottedNodes.map((p) => `${p.x},${p.y}`).join(' ') +
                      ` ${lastX},${baselineY}`
                    : '';

                const timelineSlots = Array.from({ length: androidCompact ? 7 : 13 }, (_, i) => i * (androidCompact ? 4 : 2));
                const estFmt = formatHoursMins(workspaceStats.estimatedMins);
                const elapFmt = formatHoursMins(workspaceStats.elapsedMins);

                return (
                  <div className="ftd-today-trend rounded-2xl bg-[#18181b] border border-[#242429] p-4 sm:p-5 space-y-4" data-no-swipe={androidCompact ? true : undefined}>
                    <div className="space-y-1.5">
                      <svg
                        viewBox={`0 0 ${svgW} ${svgH}`}
                        className="ftd-today-graph w-full h-36 sm:h-40 overflow-visible"
                      >
                        <defs>
                          <linearGradient id="todayTrendArea" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.24" />
                            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.0" />
                          </linearGradient>
                        </defs>

                        {(androidCompact ? [58, 125] : [36, 82]).map((gy) => (
                          <line
                            key={gy}
                            x1="0"
                            y1={gy}
                            x2={svgW}
                            y2={gy}
                            stroke="#26262b"
                            strokeDasharray="4 5"
                            strokeWidth="1"
                          />
                        ))}

                        <line
                          x1="0"
                          y1={baselineY}
                          x2={svgW}
                          y2={baselineY}
                          stroke="#2b2b32"
                          strokeWidth="1.2"
                        />

                        {plottedNodes.length === 0 ? (
                          <line
                            x1="0"
                            y1={baselineY}
                            x2={isToday ? liveX : svgW}
                            y2={baselineY}
                            stroke="#3b82f6"
                            strokeWidth="2.8"
                            strokeLinecap="round"
                          />
                        ) : (
                          <>
                            <polygon points={areaPoints} fill="url(#todayTrendArea)" />
                            {firstX > 0 && (
                              <line
                                x1="0"
                                y1={baselineY}
                                x2={firstX}
                                y2={baselineY}
                                stroke="#3b82f6"
                                strokeWidth="2.8"
                                strokeLinecap="round"
                              />
                            )}
                            {plottedNodes.map((pt, idx) => {
                              if (idx === 0) return null;
                              const prev = plottedNodes[idx - 1];
                              return (
                                <line
                                  key={`seg-${idx}`}
                                  x1={prev.x}
                                  y1={prev.y}
                                  x2={pt.x}
                                  y2={pt.y}
                                  stroke={pt.segColor}
                                  strokeWidth="2.8"
                                  strokeLinecap="round"
                                />
                              );
                            })}
                            {isToday ? (
                              liveX > lastX && (
                                <line
                                  x1={lastX}
                                  y1={baselineY}
                                  x2={liveX}
                                  y2={baselineY}
                                  stroke="#3b82f6"
                                  strokeWidth="2.8"
                                  strokeLinecap="round"
                                />
                              )
                            ) : (
                              lastX < svgW && (
                                <line
                                  x1={lastX}
                                  y1={baselineY}
                                  x2={svgW}
                                  y2={baselineY}
                                  stroke="#3b82f6"
                                  strokeWidth="2.8"
                                  strokeLinecap="round"
                                />
                              )
                            )}
                          </>
                        )}

                        {isToday && (
                          <g>
                            <line
                              x1={liveX}
                              y1={16}
                              x2={liveX}
                              y2={baselineY}
                              stroke="#ffffff"
                              strokeDasharray="3 3"
                              strokeWidth="1.6"
                            />
                            <circle cx={liveX} cy={14} r="3.5" fill="#ffffff" />
                            <text
                              x={liveX > svgW - 110 ? liveX - 8 : liveX + 8}
                              y={11}
                              textAnchor={liveX > svgW - 110 ? 'end' : 'start'}
                              fill="#ffffff"
                              fontSize="10.5"
                              fontWeight="600"
                            >
                              LIVE {liveTimeText}
                            </text>
                          </g>
                        )}

                        {plottedNodes
                          .filter((p) => p.isPeak)
                          .map((pt) => (
                            <g key={pt.id}>
                              <title>{`${pt.title}: ${formatHoursMins(pt.mins).text}`}</title>
                              <text
                                x={pt.x}
                                y={pt.y - 10}
                                textAnchor="middle"
                                fill={pt.isLivePoint ? '#ffffff' : pt.segColor}
                                fontSize="11"
                                fontWeight="600"
                              >
                                {pt.isLivePoint
                                  ? `+${pt.mins}m`
                                  : formatHoursMins(pt.mins).text}
                              </text>
                              <circle
                                cx={pt.x}
                                cy={pt.y}
                                r="4.5"
                                fill="#18181b"
                                stroke={pt.isLivePoint ? '#ffffff' : pt.segColor}
                                strokeWidth="2.6"
                              />
                            </g>
                          ))}
                      </svg>

                      <div className="relative h-3 rounded-full bg-[#242429] overflow-hidden">
                        {plottedSessions.map((s) => {
                          const leftPct = Math.min(97, Math.max(0, (s.startHour / 24) * 100));
                          const widthPct = Math.max(
                            1.4,
                            ((s.durationMins / 60) / 24) * 100
                          );
                          const proj = projects.find((p) => p.id === s.projectId);
                          return (
                            <div
                              key={s.id}
                              title={`${s.taskTitle} (${formatHoursMins(s.durationMins).text})`}
                              className="absolute top-0 bottom-0"
                              style={{
                                left: `${leftPct}%`,
                                width: `${widthPct}%`,
                                backgroundColor: proj ? proj.color : '#3b82f6',
                              }}
                            />
                          );
                        })}
                        {isToday && (
                          <div
                            title={`Live Time: ${liveTimeText}`}
                            className="absolute top-0 bottom-0 w-0.5 bg-white shadow"
                            style={{
                              left: `${Math.min(99.5, Math.max(0, (liveHour / 24) * 100))}%`,
                            }}
                          />
                        )}
                      </div>

                      <div className="ftd-today-axis flex items-center justify-between text-[11px] text-gray-500 pt-0.5 tabular-nums">
                        {timelineSlots.map((hr) => (
                          <span key={hr}>{`${String(hr).padStart(2, '0')}:00`}</span>
                        ))}
                      </div>
                    </div>

                    <div className="border-t border-[#26262c] pt-4 ftd-workspace-kpis grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#26262c] text-center">
                      <div className="py-1 px-2">
                        <div className="flex items-baseline justify-center gap-0.5 text-[#ef5350]">
                          <span className="text-2xl sm:text-3xl font-light">{estFmt.h}</span>
                          <span className="text-xs text-gray-400">h</span>
                          <span className="text-2xl sm:text-3xl font-light ml-1">
                            {estFmt.m}
                          </span>
                          <span className="text-xs text-gray-400">m</span>
                        </div>
                        <div className="text-xs text-gray-400 mt-1">Estimated Time</div>
                      </div>

                      <div className="py-1 px-2">
                        <div className="text-2xl sm:text-3xl font-light text-[#ef5350]">
                          {workspaceStats.toCompleteCount}
                        </div>
                        <div className="text-xs text-gray-400 mt-1">Tasks to be Completed</div>
                      </div>

                      <div className="py-1 px-2">
                        <div className="flex items-baseline justify-center gap-0.5 text-[#ef5350]">
                          <span className="text-2xl sm:text-3xl font-light">{elapFmt.h}</span>
                          <span className="text-xs text-gray-400">h</span>
                          <span className="text-2xl sm:text-3xl font-light ml-1">
                            {elapFmt.m}
                          </span>
                          <span className="text-xs text-gray-400">m</span>
                        </div>
                        <div className="text-xs text-gray-400 mt-1">Elapsed Time</div>
                      </div>

                      <div className="py-1 px-2">
                        <div className="text-2xl sm:text-3xl font-light text-[#ef5350]">
                          {workspaceStats.completedCount}
                        </div>
                        <div className="text-xs text-gray-400 mt-1">Completed Tasks</div>
                      </div>
                    </div>
                  </div>
                );
              })()}

            {/* ALL OTHER TABS: COMPACT HORIZONTAL 4-COLUMN KPI SUMMARY CARD */}
            {((activeFilter !== 'today' && !activeFilter.startsWith('proj-')) || Boolean(searchQuery.trim())) &&
              (() => {
                const estFmt = formatHoursMins(workspaceStats.estimatedMins);
                const elapFmt = formatHoursMins(workspaceStats.elapsedMins);
                return (
                  <div className="rounded-2xl bg-[#18181b] border border-[#242429] p-4 sm:p-5">
                    <div className="ftd-workspace-kpis grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#26262c] text-center">
                      <div className="py-1 px-2">
                        <div className="flex items-baseline justify-center gap-0.5 text-[#ef5350]">
                          <span className="text-2xl sm:text-3xl font-light">{estFmt.h}</span>
                          <span className="text-xs text-gray-400">h</span>
                          <span className="text-2xl sm:text-3xl font-light ml-1">
                            {estFmt.m}
                          </span>
                          <span className="text-xs text-gray-400">m</span>
                        </div>
                        <div className="text-xs text-gray-400 mt-1">Estimated Time</div>
                      </div>

                      <div className="py-1 px-2">
                        <div className="text-2xl sm:text-3xl font-light text-[#ef5350]">
                          {workspaceStats.toCompleteCount}
                        </div>
                        <div className="text-xs text-gray-400 mt-1">Tasks to be Completed</div>
                      </div>

                      <div className="py-1 px-2">
                        <div className="flex items-baseline justify-center gap-0.5 text-[#ef5350]">
                          <span className="text-2xl sm:text-3xl font-light">{elapFmt.h}</span>
                          <span className="text-xs text-gray-400">h</span>
                          <span className="text-2xl sm:text-3xl font-light ml-1">
                            {elapFmt.m}
                          </span>
                          <span className="text-xs text-gray-400">m</span>
                        </div>
                        <div className="text-xs text-gray-400 mt-1">Elapsed Time</div>
                      </div>

                      <div className="py-1 px-2">
                        <div className="text-2xl sm:text-3xl font-light text-[#ef5350]">
                          {workspaceStats.completedCount}
                        </div>
                        <div className="text-xs text-gray-400 mt-1">Completed Tasks</div>
                      </div>
                    </div>
                  </div>
                );
              })()}

            {/* INDEPENDENT ADD TASK BAR (Available in All Tabs Except Completed & Past Read-Only Dates) */}
            {activeFilter !== 'completed' && !isHistoricalReadOnly && (
              <div className="ftd-add-task relative">
                <form
                  onSubmit={handleAddTask}
                  className="ftd-task-composer rounded-xl bg-[#18181b] border border-[#28282f] focus-within:border-[#ef5350]/60 px-4 py-2.5 flex flex-wrap items-center gap-3 transition"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (newTaskTitle.trim()) {
                        handleAddTask();
                      } else if (activeFilter.startsWith('proj-')) {
                        const curProj = projects.find((p) => p.id === activeFilter);
                        if (curProj) {
                          setProjectStatusConfirm({
                            id: curProj.id,
                            name: curProj.name,
                            nextInactive: !curProj.inactive,
                          });
                        }
                      } else {
                        showToast('Type a task title or click + in a project to toggle status');
                      }
                    }}
                    title={
                      newTaskTitle.trim()
                        ? 'Add Task'
                        : activeFilter.startsWith('proj-')
                        ? 'Activate / Inactivate Project'
                        : 'Add Task'
                    }
                    className="ftd-composer-add p-1 rounded-lg text-gray-400 hover:text-[#ef5350] hover:bg-white/5 transition shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>

                  <input
                    type="text"
                    ref={taskInputRef}
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    aria-label="Task title"
                    enterKeyHint="done"
                    placeholder={
                      Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
                        ? `Add task to ${activeViewMeta.title}…`
                        : isTomorrowTab
                        ? `Plan a task in "Tomorrow", press Enter to save`
                        : isPlannedTab
                        ? `Plan a task in "Planned", press Enter to save`
                        : `Add a task to "${activeViewMeta.title}", press Enter to save`
                    }
                    className="ftd-composer-title flex-1 min-w-[160px] bg-transparent text-xs sm:text-sm text-white placeholder-gray-500 focus:outline-none"
                  />

                  {/* Project Selector (Available in All Non-Project Tabs except Completed, with None + Add Project) */}
                  {!activeFilter.startsWith('proj-') && (
                    <select
                      aria-label="Task category"
                      value={activeFilter === 'tasks' ? 'none' : newTaskProjectId || 'none'}
                      disabled={activeFilter === 'tasks'}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__add_project__') {
                          setAssignNewProjectToTask(true);
                          setNewProjectParentId(null);
                          setNewProjectName('');
                          setIsAddProjectOpen(true);
                        } else {
                          setNewTaskProjectId(val === 'none' ? '' : val);
                        }
                      }}
                      className="ftd-composer-category px-2.5 py-1 rounded-lg bg-[#222227] border border-[#32323a] text-xs text-gray-200 focus:outline-none focus:border-[#ef5350]"
                    >
                      <option value="none">Productive</option>
                      {projects
                        .filter((p) => !p.archived)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      <option value="__add_project__">+ Add Project</option>
                    </select>
                  )}

                  {!nativeAndroidFocus && (<>
                  {/* Pomodoro Estimation Tomatoes (1 - 5) */}
                  <div className="ftd-composer-pomodoros flex items-center gap-1 pr-2 border-r border-[#2a2a32]" role="group" aria-label="Estimated Pomodoros">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setNewTaskPomodoros(num)}
                        title={`${num} Pomodoro${num > 1 ? 's' : ''}`}
                        aria-label={`Estimate ${num} Pomodoro${num > 1 ? 's' : ''}`}
                        aria-pressed={num === newTaskPomodoros}
                        className="p-0.5 hover:scale-110 transition"
                      >
                        <TomatoIcon filled={num <= newTaskPomodoros} size={13} />
                      </button>
                    ))}
                  </div>

                  </>)}

                  {/* Tab-Specific Date / Clock / Week Controls */}
                  {isTomorrowTab ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setNewTaskDue('calendar');
                        setNewTaskCustomDate(tomorrowTargetDateStr);
                        setTaskbarPopoverMode((prev) =>
                          prev === 'todayClock' ? null : 'todayClock'
                        );
                      }}
                      className="ftd-composer-single-date px-2.5 py-1 rounded-lg bg-[#ef5350]/15 border border-[#ef5350]/45 text-xs text-[#ef5350] font-medium flex items-center gap-1.5 transition"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>
                        {newTaskReminderTime
                          ? `Tomorrow • ${newTaskReminderTime}`
                          : 'Tomorrow'}
                      </span>
                    </button>
                  ) : isWeekTab ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setTaskbarPopoverMode((prev) =>
                          prev === 'thisWeek' ? null : 'thisWeek'
                        );
                      }}
                      className="ftd-composer-single-date px-2.5 py-1 rounded-lg bg-[#222227] hover:bg-[#2b2b32] border border-[#32323a] text-xs text-gray-200 flex items-center gap-1.5 transition"
                    >
                      <Calendar className="w-3.5 h-3.5 text-purple-400" />
                      <span>
                        {newTaskDue === 'week' && newTaskCustomDate
                          ? new Date(`${newTaskCustomDate}T00:00:00`).toLocaleDateString(
                              'en-US',
                              { day: 'numeric', weekday: 'long' }
                            )
                          : 'This Week'}
                      </span>
                    </button>
                  ) : (
                    <div className="ftd-composer-dates flex items-center gap-1.5" role="group" aria-label="Task date">
                      {/* Today Clock Button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setNewTaskDue('today');
                          setNewTaskCustomDate(todayStr);
                          setTaskbarPopoverMode((prev) =>
                            prev === 'todayClock' ? null : 'todayClock'
                          );
                        }}
                        className={`px-2.5 py-1 rounded-lg border text-xs flex items-center gap-1.5 transition ${
                          newTaskDue === 'today'
                            ? 'bg-[#ef5350]/15 border-[#ef5350]/45 text-[#ef5350] font-medium'
                            : 'bg-[#222227] border-[#32323a] text-gray-300 hover:text-white'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>
                          {newTaskDue === 'today' && newTaskReminderTime
                            ? `Today • ${newTaskReminderTime}`
                            : 'Today'}
                        </span>
                      </button>

                      {/* This Week Selector Button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setTaskbarPopoverMode((prev) =>
                            prev === 'thisWeek' ? null : 'thisWeek'
                          );
                        }}
                        className={`px-2.5 py-1 rounded-lg border text-xs flex items-center gap-1.5 transition ${
                          newTaskDue === 'week'
                            ? 'bg-purple-500/15 border-purple-500/45 text-purple-300 font-medium'
                            : 'bg-[#222227] border-[#32323a] text-gray-300 hover:text-white'
                        }`}
                      >
                        <span>
                          {newTaskDue === 'week' && newTaskCustomDate
                            ? new Date(`${newTaskCustomDate}T00:00:00`).toLocaleDateString(
                                'en-US',
                                { day: 'numeric', weekday: 'long' }
                              )
                            : 'This Week'}
                        </span>
                      </button>

                      {/* No Date / Calendar Picker Button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setTaskbarPopoverMode((prev) =>
                            prev === 'calendar' ? null : 'calendar'
                          );
                        }}
                        className={`px-2.5 py-1 rounded-lg border text-xs flex items-center gap-1.5 transition ${
                          newTaskDue === 'calendar'
                            ? 'bg-blue-500/15 border-blue-500/45 text-blue-300 font-medium'
                            : 'bg-[#222227] border-[#32323a] text-gray-300 hover:text-white'
                        }`}
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>
                          {newTaskDue === 'calendar' && newTaskCustomDate
                            ? newTaskCustomDate
                            : 'No Date'}
                        </span>
                      </button>
                    </div>
                  )}
                </form>

                {/* POPOVER 1: TODAY / TOMORROW CLOCK TIME, REMINDER & ALARM */}
                {taskbarPopoverMode === 'todayClock' && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute right-0 mt-2 w-72 rounded-2xl bg-[#1e1e23] border border-[#34343e] p-4 shadow-2xl z-40 space-y-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#ef5350]" />
                        {isTomorrowTab ? 'Tomorrow Time & Alarm' : 'Today Time & Alarm'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setTaskbarPopoverMode(null)}
                        className="text-gray-400 hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-300">Reminder Time</span>
                      <button
                        type="button"
                        onClick={() => {
                          setReminderModalContext('task');
                          loadReminderTime(newTaskReminderTime);
                          setIsReminderModalOpen(true);
                        }}
                        className="min-h-9 rounded-lg border border-[#34343e] bg-[#141418] px-3 text-xs text-white hover:border-[#ef5350]"
                      >
                        {newTaskReminderTime || 'Set time'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-300">Trigger Sound Alarm</span>
                      <button
                        type="button"
                        onClick={() => {
                          const nextAlarm = !newTaskReminderAlarm;
                          setNewTaskReminderAlarm(nextAlarm);
                          setNewTaskReminderType(nextAlarm ? 'alarm' : 'notification');
                        }}
                        className={`w-10 h-5 rounded-full p-0.5 transition ${
                          newTaskReminderAlarm ? 'bg-[#ef5350]' : 'bg-[#34343e]'
                        }`}
                      >
                        <div
                          className={`w-4 h-4 rounded-full bg-white transition-transform ${
                            newTaskReminderAlarm ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setNewTaskReminderTime('');
                          setNewTaskReminderType('none');
                          setTaskbarPopoverMode(null);
                        }}
                        className="flex-1 py-1.5 rounded-lg bg-[#282830] text-xs text-gray-300 hover:text-white"
                      >
                        Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!newTaskReminderTime) setNewTaskReminderTime('12:00');
                          if (newTaskReminderType === 'none') {
                            setNewTaskReminderType(
                              newTaskReminderAlarm ? 'alarm' : 'notification'
                            );
                          }
                          setTaskbarPopoverMode(null);
                        }}
                        className="flex-1 py-1.5 rounded-lg bg-[#ef5350] text-xs font-semibold text-white"
                      >
                        OK
                      </button>
                    </div>
                  </div>
                )}

                {/* Current calendar week: Monday to Sunday */}
                {taskbarPopoverMode === 'thisWeek' && (
                  <div onClick={(e) => e.stopPropagation()} className="absolute right-0 mt-2 w-64 rounded-2xl bg-[#1e1e23] border border-[#34343e] overflow-hidden shadow-2xl z-40" data-current-week-picker>
                    <div className="px-4 py-2.5 border-b border-[#2c2c35] text-center text-xs font-semibold text-white">
                      {new Date(currentWeekDays[0].dateStr + 'T00:00:00').toLocaleDateString('en-US', {month:'long'})}
                      {currentWeekDays[0].monthStr !== currentWeekDays[6].monthStr ? ' / ' + new Date(currentWeekDays[6].dateStr + 'T00:00:00').toLocaleDateString('en-US', {month:'long'}) : ''}
                    </div>
                    <div className="p-2 space-y-1 max-h-64 overflow-y-auto">
                      {currentWeekDays.map(({dateStr: ymd, isToday}) => {
                        const d = new Date(ymd + 'T00:00:00');
                        const past = ymd < todayStr;
                        const selected = newTaskDue === 'week' && newTaskCustomDate === ymd;
                        return <button key={ymd} type="button" data-week-date={ymd} disabled={past}
                          onClick={() => {
                            if (ymd < getDateStr(0)) return;
                            setNewTaskDue('week');
                            setNewTaskCustomDate(ymd);
                            setTaskbarPopoverMode(null);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between transition ${past ? 'text-gray-500 opacity-55 cursor-not-allowed' : selected ? 'bg-[#ef5350] text-white font-semibold' : 'text-gray-200 hover:bg-white/10'}`}>
                          <span>{d.getDate()} {d.toLocaleDateString('en-US', {weekday:'long'})}</span>
                          {isToday && <span className="text-[10px] text-[#ef5350]">Today</span>}
                          {past && <span className="text-[10px]">Past</span>}
                        </button>;
                      })}
                    </div>
                  </div>
                )}

                {/* POPOVER 3: FULL CALENDAR PICKER ("No Date") */}
                {taskbarPopoverMode === 'calendar' && (() => {
                  const monthFull = [
                    'January', 'February', 'March', 'April', 'May', 'June',
                    'July', 'August', 'September', 'October', 'November', 'December',
                  ];
                  const firstDow = new Date(plannerCalYear, plannerCalMonth, 1).getDay();
                  const daysInM = new Date(plannerCalYear, plannerCalMonth + 1, 0).getDate();
                  const cells = [];
                  for (let i = 0; i < firstDow; i++) cells.push(null);
                  for (let d = 1; d <= daysInM; d++) {
                    cells.push(
                      `${plannerCalYear}-${String(plannerCalMonth + 1).padStart(2, '0')}-${String(
                        d
                      ).padStart(2, '0')}`
                    );
                  }
                  return (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-0 mt-2 w-72 rounded-2xl bg-[#1e1e23] border border-[#34343e] p-4 shadow-2xl z-40 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() =>
                            plannerCalMonth === 0
                              ? (setPlannerCalYear((y) => y - 1), setPlannerCalMonth(11))
                              : setPlannerCalMonth((m) => m - 1)
                          }
                          className="p-1 rounded hover:bg-white/10 text-gray-300"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="text-xs font-semibold text-white">
                          {monthFull[plannerCalMonth]} {plannerCalYear}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            plannerCalMonth === 11
                              ? (setPlannerCalYear((y) => y + 1), setPlannerCalMonth(0))
                              : setPlannerCalMonth((m) => m + 1)
                          }
                          className="p-1 rounded hover:bg-white/10 text-gray-300"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-7 text-center text-[10px] text-gray-500">
                        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                          <div key={d}>{d}</div>
                        ))}
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-center text-xs">
                        {cells.map((ymd, idx) =>
                          !ymd ? (
                            <div key={`empty-${idx}`} />
                          ) : (
                            <button
                              key={ymd}
                              type="button"
                              onClick={() => {
                                setNewTaskDue('calendar');
                                setNewTaskCustomDate(ymd);
                                setTaskbarPopoverMode(null);
                              }}
                              className={`w-7 h-7 rounded-full mx-auto flex items-center justify-center transition ${
                                newTaskDue === 'calendar' && newTaskCustomDate === ymd
                                  ? 'bg-[#ef5350] text-white font-bold'
                                  : ymd === todayStr
                                  ? 'text-[#ef5350] font-semibold hover:bg-white/10'
                                  : 'text-gray-200 hover:bg-white/10'
                              }`}
                            >
                              {Number(ymd.split('-')[2])}
                            </button>
                          )
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[#2c2c35]">
                        <button
                          type="button"
                          onClick={() => {
                            setNewTaskDue('none');
                            setNewTaskCustomDate('');
                            setTaskbarPopoverMode(null);
                          }}
                          className="px-3 py-1 rounded-lg bg-[#282830] text-xs text-gray-300 hover:text-white"
                        >
                          No Date
                        </button>
                        <button
                          type="button"
                          onClick={() => setTaskbarPopoverMode(null)}
                          className="px-4 py-1 rounded-lg bg-[#ef5350] text-xs font-semibold text-white"
                        >
                          OK
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* ACTIVE TASK LIST */}
            <div className="space-y-2">
              {activeTasks.map((task) => {
                const proj = task.projectId
                  ? projects.find((p) => p.id === task.projectId)
                  : null;
                const progress = nativeAndroidFocus ? taskProgressFor(task) : null;
                return (
                  <div
                    key={task.id}
                    onClick={() => setOpenedTaskDetailId(task.id)}
                    data-task-row="active"
                    data-menu-open={taskMenuId === task.id}
                    className="ftd-task-row relative group rounded-xl bg-[#18181b] hover:bg-[#1e1e23] border border-[#24242a] px-4 py-2 flex items-center justify-between gap-3 transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleTaskComplete(task.id);
                        }}
                        className="w-4 h-4 rounded-full border border-gray-500 hover:border-[#ef5350] flex items-center justify-center shrink-0 transition"
                      />

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleLaunchFocusForTask(task);
                        }}
                        title="Start Pomodoro for this task"
                        className="w-5 h-5 rounded-full bg-[#ef5350]/15 text-[#ef5350] hover:bg-[#ef5350] hover:text-white flex items-center justify-center shrink-0 transition"
                      >
                        <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
                      </button>

                      <div className="ftd-task-content min-w-0 flex-1 text-left" title={[task.title, proj?.name, task.dueDate ? (task.dueDate === todayStr ? "Today" : task.dueDate) : "", `${task.completedPomodoros || 0}/${task.estPomodoros || 0} Pomodoros`, task.reminderTime ? `Reminder: ${task.reminderTime}` : ""].filter(Boolean).join(" · ")}>
                        {editingTaskId === task.id ? (
                          <input
                            type="text"
                            autoFocus
                            value={editingTaskTitle}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setEditingTaskTitle(e.target.value)}
                            onBlur={() => {
                              if (editingTaskTitle.trim()) {
                                setTasks((prev) =>
                                  prev.map((item) =>
                                    item.id === task.id
                                      ? { ...item, title: editingTaskTitle.trim() }
                                      : item
                                  )
                                );
                              }
                              setEditingTaskId(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur();
                            }}
                            className="w-full bg-[#121215] border border-[#ef5350] rounded px-2 py-0.5 text-xs sm:text-sm text-white focus:outline-none"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenedTaskDetailId(task.id);
                            }}
                            className="ftd-task-title block w-full bg-transparent p-0 border-0 text-xs sm:text-sm text-gray-100 text-left break-words"
                          >
                            {task.title}
                          </button>
                        )}
                        {progress && <div className="ftd-task-time-progress">
                          <div className="ftd-task-time-track" role="progressbar" aria-label={task.title+' focus time'} aria-valuemin={0} aria-valuemax={progress.estimate} aria-valuenow={Math.min(progress.elapsed,progress.estimate)} aria-valuetext={Math.round(progress.percent)+' percent; '+remainingTimeLabel(progress.remaining)}>
                            <span style={{width:progress.percent+'%',background:proj?.color||'var(--ap-accent)'}}/>
                          </div>
                          <span className="ftd-task-time-left">{remainingTimeLabel(progress.remaining)}</span>
                        </div>}

                                              </div>
                    </div>

                    {/* Task Right Actions: Three-Dot Menu, Archive Button, Delete Button */}
                    <div className="ftd-task-actions flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setTaskMenuId((prev) => (prev === task.id ? null : task.id));
                        }}
                        title="Task Options"
                        className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleArchiveTask(task);
                        }}
                        title="Archive Task"
                        className="p-1.5 rounded-lg text-gray-500 hover:text-amber-400 hover:bg-white/5 transition"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteTask(task.id);
                        }}
                        title="Delete Task"
                        className="p-1.5 rounded-lg text-gray-500 hover:text-[#ef5350] hover:bg-white/5 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Created Task Three-Dot Popup Menu */}
                    {taskMenuId === task.id && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute right-3 top-11 w-44 rounded-xl bg-[#242429] border border-[#36363f] shadow-2xl py-1.5 z-50 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setTaskMenuId(null);
                            handleLaunchFocusForTask(task);
                          }}
                          className="w-full text-left px-3.5 py-2 text-gray-200 hover:bg-white/10 transition"
                        >
                          Start Focus
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTaskMenuId(null);
                            setEditingTaskId(task.id);
                            setEditingTaskTitle(task.title);
                          }}
                          className="w-full text-left px-3.5 py-2 text-gray-200 hover:bg-white/10 transition"
                        >
                          Edit Task
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTaskMenuId(null);
                            handleToggleTaskComplete(task.id);
                          }}
                          className="w-full text-left px-3.5 py-2 text-gray-200 hover:bg-white/10 transition"
                        >
                          Complete
                        </button>
                        <button
                          type="button"
                          onClick={() => handleArchiveTask(task)}
                          className="w-full text-left px-3.5 py-2 text-gray-200 hover:bg-white/10 transition"
                        >
                          Archive Task
                        </button>
                        <div className="my-1 border-t border-[#32323a]" />
                        <button
                          type="button"
                          onClick={() => {
                            setTaskMenuId(null);
                            handleDeleteTask(task.id);
                          }}
                          className="w-full text-left px-3.5 py-2 text-[#ef5350] hover:bg-white/10 transition"
                        >
                          Delete Task
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

              {activeTasks.length === 0 && (
                <div className="text-center py-10 text-xs text-gray-500">No pending tasks in this view.</div>
              )}
            </div>

            {/* COMPLETED TASKS ACCORDION */}
            {completedTasks.length > 0 && (
              <div className="pt-2">
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShowCompleted((prev) => !prev)}
                    className="px-4 py-1.5 rounded-full bg-[#1e1e23] hover:bg-[#26262e] border border-[#2d2d36] text-xs text-gray-300 flex items-center gap-1.5 transition"
                  >
                    <span>
                      {showCompleted
                        ? `Hide Completed Tasks (${completedTasks.length})`
                        : `Show Completed Tasks (${completedTasks.length})`}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        showCompleted ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>

                {(showCompleted || activeFilter === 'completed') && (
                  <div className="mt-3 space-y-2">
                    {completedTasks.map((task) => {
                      const proj = task.projectId
                        ? projects.find((p) => p.id === task.projectId)
                        : null;
                      return (
                        <div
                          key={task.id}
                          onClick={() => setOpenedTaskDetailId(task.id)}
                          className="group rounded-xl bg-[#161619] border border-[#222228] px-4 py-2.5 flex items-center justify-between gap-3 opacity-75 hover:opacity-100 cursor-pointer transition"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleTaskComplete(task.id);
                              }}
                              className="w-4 h-4 rounded-full bg-emerald-500 text-black flex items-center justify-center shrink-0"
                            >
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </button>
                            <button type="button" onClick={(e) => { e.stopPropagation(); setOpenedTaskDetailId(task.id); }} className="bg-transparent p-0 border-0 text-left text-xs sm:text-sm text-gray-400 line-through truncate">
                              {task.title}
                            </button>
                            {proj && (
                              <span
                                className="text-[10px] font-medium shrink-0"
                                style={{ color: proj.color }}
                              >
                                {proj.name}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteTask(task.id);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 text-gray-500 hover:text-[#ef5350]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

          </div>

          {/* Floating Bottom Mini-Player Pill (non-Android only) */}
          {!(Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') && (
          <div className="ftd-mini-player absolute bottom-16 md:bottom-5 left-1/2 -translate-x-1/2 z-30">
            <div
              onClick={() => setActiveView('focus')}
              className="flex items-center gap-3.5 px-4 py-2 rounded-2xl bg-[#1b1b20]/95 backdrop-blur-md border border-[#2e2e36] shadow-2xl cursor-pointer hover:border-[#42424d] transition"
            >
              <div className="w-8 h-8 rounded-full border-2 border-[#ef5350] flex items-center justify-center text-[11px] font-semibold text-white">
                {timerMode === 'countdown'
                  ? Math.ceil(secondsLeft / 60)
                  : Math.floor(elapsedStopwatchSecs / 60)}
              </div>
              <span className="text-xs sm:text-sm text-gray-200 max-w-[160px] sm:max-w-[220px] truncate">
                {currentActiveTask?.title || 'Focus Session'}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (timerStatus === 'running' || timerStatus === 'break') {
                    setTimerStatus('paused');
                  } else {
                    soundEngine.init();
                    setTimerStatus('running');
                  }
                }}
                className="w-8 h-8 rounded-full border border-white/25 hover:border-white flex items-center justify-center text-white transition"
              >
                {(timerStatus === 'running' || timerStatus === 'break') ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                )}
              </button>
            </div>
          </div>
          )}
            </>
          )}
        </main>

        {/* MOBILE BOTTOM NAVIGATION BAR (md:hidden) */}
        <nav aria-label="Mobile navigation" className="ftd-mobile-nav md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#161619]/95 backdrop-blur-md border-t border-[#26262d] px-3 py-1.5 flex items-center justify-around">
          <button
            type="button"
            onClick={() => {
              setSwipeTransitionDirection('right');
              setActiveView('workspace');
              setTimeout(() => setSwipeTransitionDirection(null), 300);
            }}
            className={`flex-1 py-1 flex flex-col items-center gap-1 rounded-xl transition ${
              activeView === 'workspace'
                ? 'text-[#ef5350] font-semibold'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            {Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android' ? <House className="w-5 h-5" /> : <FolderKanban className="w-5 h-5" />}
            <span className="text-[10px]">{Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android' ? 'Home' : 'Workspace'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (nativeAndroidFocus && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) setFocusOpening(true);
              setActiveView('focus');
            }}
            className={`flex-1 py-1 flex flex-col items-center gap-1 rounded-xl transition ${
              activeView === 'focus'
                ? 'text-[#ef5350] font-semibold'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <div className="relative">
              <Timer className="w-5 h-5" />
              {timerStatus === 'running' && (!nativeAndroidFocus || !clockRef.current.attribution?.taskId || isFocusTaskAvailable(clockRef.current.attribution.taskId,tasks,projects)) && (
                <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#ef5350] animate-ping" />
              )}
            </div>
            <span className="text-[10px]">Focus</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSwipeTransitionDirection('left');
              setActiveView('reports');
              setTimeout(() => setSwipeTransitionDirection(null), 300);
            }}
            className={`flex-1 py-1 flex flex-col items-center gap-1 rounded-xl transition ${
              activeView === 'reports'
                ? 'text-[#ef5350] font-semibold'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <BarChart3 className="w-5 h-5" />
            <span className="text-[10px]">Reports</span>
          </button>
        </nav>
      </div>

      {/* ==================================================================== */}
      {/* MODALS: ADD PROJECT / EDIT PROJECT / DELETE PROJECT / TAG / FOLDER   */}
      {/* ==================================================================== */}
      {(isAddProjectOpen || editingProject) && (
        <div
          onClick={() => {
            setIsAddProjectOpen(false);
            setNewProjectParentId(null);
            setAssignNewProjectToTask(false);
            setEditingProject(null);
          }}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={editingProject ? handleSaveEditProject : handleAddProject}
            className="w-full max-w-sm rounded-2xl bg-[#222227] border border-[#34343c] p-6 space-y-5 shadow-2xl"
          >
            <div className="text-center">
              <h3 className="text-base font-semibold text-white">
                {editingProject
                  ? 'Edit Project'
                  : newProjectParentId
                  ? 'Add Sub-Project'
                  : 'Add Project'}
              </h3>
              {!editingProject && newProjectParentId && (
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Under:{' '}
                  <span className="text-[#ef5350] font-medium">
                    {projects.find((p) => p.id === newProjectParentId)?.name || 'Project'}
                  </span>
                </p>
              )}
            </div>
            <input
              type="text"
              autoFocus
              value={editingProject ? editingProject.name : newProjectName}
              onChange={(e) =>
                editingProject
                  ? setEditingProject({ ...editingProject, name: e.target.value })
                  : setNewProjectName(e.target.value)
              }
              placeholder={newProjectParentId ? 'Sub-Project Name' : 'Project Name'}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#2a2a30] border border-[#3c3c46] text-sm text-white placeholder-gray-500 focus:outline-none focus:border-[#ef5350]"
            />
            <div className="grid grid-cols-10 gap-2">
              {PROJECT_PALETTE.map((c) => {
                const selectedColor = editingProject ? editingProject.color : newProjectColor;
                const isSelected = selectedColor.toLowerCase() === c.toLowerCase();
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() =>
                      editingProject
                        ? setEditingProject({ ...editingProject, color: c })
                        : setNewProjectColor(c)
                    }
                    className="w-6 h-6 rounded-full flex items-center justify-center transition transform hover:scale-110"
                    style={{ backgroundColor: c }}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5 text-[#18181b] stroke-[3]" />}
                  </button>
                );
              })}
            </div>

            {/* Project Schedule (Start Date & Start Time - Calendar Based) */}
            {nativeAndroidFocus && !editingProject && <div className="rounded-xl bg-[#202026] border border-[#2e2e38] p-3 space-y-1.5">
              <button type="button" role="switch" aria-checked={Boolean(newProjectStartDate)} aria-label="Schedule project" className="flex items-center justify-between w-full gap-3 text-left" onClick={()=>{if(newProjectStartDate){setNewProjectStartDate('');setNewProjectStartTime('');}else{const next=futureStartDefault();setNewProjectStartDate(next.date);setNewProjectStartTime(next.time);}}}>
                <span className="text-xs font-semibold text-gray-200 flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5 text-[#ef5350]"/>Schedule project</span>
                <span className={`w-9 h-5 rounded-full p-0.5 shrink-0 flex items-center transition-colors ${newProjectStartDate?'bg-[#ef5350] justify-end':'bg-gray-600 justify-start'}`}><span className="w-4 h-4 rounded-full bg-white shadow"/></span>
              </button>
              {!newProjectStartDate && <p className="text-[11px] text-gray-400 leading-relaxed">Starts now. Date and time saved automatically.</p>}
            </div>}
            {(!nativeAndroidFocus || editingProject || newProjectStartDate) && (
            <div className="rounded-xl bg-[#202026] border border-[#2e2e38] p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-200 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#ef5350]" />
                  Project Start Schedule
                </span>
                {(!nativeAndroidFocus || editingProject) && (editingProject ? editingProject.startDate : newProjectStartDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (editingProject) {
                        setEditingProject({
                          ...editingProject,
                          startDate: '',
                          startTime: '',
                          reminderDate: '',
                          reminderTime: '',
                          reminderType: 'none',
                        });
                      } else {
                        setNewProjectStartDate('');
                        setNewProjectStartTime('');
                        setNewProjectReminderDate('');
                        setNewProjectReminderTime('');
                        setNewProjectReminderType('none');
                      }
                    }}
                    className="text-[10px] text-red-400 hover:text-red-300 transition"
                  >
                    Clear Schedule
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="block text-[11px] text-gray-400">
                  Start Date
                  <input
                    type="date"
                    min={nativeAndroidFocus && !editingProject ? todayStr : undefined}
                    value={editingProject ? (editingProject.startDate || '') : newProjectStartDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (editingProject) {
                        setEditingProject({
                          ...editingProject,
                          startDate: val,
                          reminderDate: val,
                          reminderSchedule: 'date',
                          reminderType: editingProject.reminderType === 'none' ? 'notification' : editingProject.reminderType,
                        });
                      } else {
                        setNewProjectStartDate(val);
                        if(!nativeAndroidFocus){setNewProjectReminderDate(val);setNewProjectReminderSchedule('date');if(newProjectReminderType==='none')setNewProjectReminderType('notification');}
                      }
                    }}
                    className="mt-1 w-full rounded-lg border border-[#34343c] bg-[#18181c] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#ef5350]"
                  />
                </label>

                <div>
                  <span className="block text-[11px] text-gray-400">Start Time</span>
                  <button
                    type="button"
                    onClick={() => {
                      const ctx = editingProject ? 'editProject' : 'addProject';
                      setReminderModalContext(ctx);
                      const currentVal = editingProject
                        ? (editingProject.startTime || editingProject.reminderTime)
                        : (newProjectStartTime || newProjectReminderTime);
                      loadReminderTime(currentVal);
                      setIsTimeClockPickerOpen(true);
                    }}
                    className="mt-1 w-full rounded-lg border border-[#34343c] bg-[#18181c] hover:border-gray-500 px-2.5 py-1.5 text-xs text-white flex items-center justify-between transition"
                  >
                    <span className="tabular-nums">
                      {format12Hour(
                        editingProject
                          ? (editingProject.startTime || editingProject.reminderTime || '09:00')
                          : (newProjectStartTime || newProjectReminderTime || '09:00')
                      )}
                    </span>
                    <Clock className="w-3.5 h-3.5 text-gray-400" />
                  </button>
                </div>
              </div>

              {(editingProject ? editingProject.startDate : newProjectStartDate) && (
                <div role={projectScheduleIssue?'alert':undefined} className={projectScheduleIssue?'text-[11px] text-red-400 flex items-center gap-1.5':'text-[11px] text-emerald-400 flex items-center gap-1.5'}>
                  {projectScheduleIssue ? <span>{projectScheduleIssue}</span> : <><Check className="w-3 h-3" />
                  <span>
                    Starts on {formatFullDate(editingProject ? editingProject.startDate : newProjectStartDate)} at{' '}
                    {format12Hour(
                      editingProject
                        ? (editingProject.startTime || editingProject.reminderTime || '09:00')
                        : (newProjectStartTime || newProjectReminderTime || '09:00')
                    )}
                  </span></>}
                </div>
              )}
            </div>

            )}
            {/* Reminder & Alarm Settings Button */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-gray-300 flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-[#ef5350]" />
                Reminder / Weekdays
              </span>
              <button
                type="button"
                onClick={() => {
                  const ctx = editingProject ? 'editProject' : 'addProject';
                  setReminderModalContext(ctx);
                  const currentVal = editingProject
                    ? editingProject.reminderTime
                    : newProjectReminderTime;
                  loadReminderTime(currentVal);
                  setIsReminderModalOpen(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#18181c] hover:bg-[#2a2a32] border border-[#34343c] text-xs text-white flex items-center gap-2 transition"
              >
                {(() => {
                  const activeType = editingProject
                    ? editingProject.reminderType
                    : newProjectReminderType;
                  const activeSched = editingProject
                    ? editingProject.reminderSchedule
                    : newProjectReminderSchedule;
                  return activeType && activeType !== 'none' ? (
                    <span className="capitalize">{activeSched === 'weekdays' ? 'Weekdays' : activeType}</span>
                  ) : (
                    <span className="text-gray-400">Configure</span>
                  );
                })()}
                <Sliders className="w-3 h-3 text-gray-400" />
              </button>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsAddProjectOpen(false);
                  setNewProjectParentId(null);
                  setAssignNewProjectToTask(false);
                  setEditingProject(null);
                }}
                className="px-5 py-2 rounded-lg bg-[#2a2a30] hover:bg-[#34343c] text-xs font-medium text-gray-300 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 py-2 rounded-lg bg-[#ef5350] hover:bg-[#e53935] text-xs font-medium text-white transition"
              >
                OK
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================================================================== */}
      {/* CUSTOM "NEW REMINDER" MODAL + DIGITAL HOUR:MINUTE PICKER             */}
      {/* ==================================================================== */}
      {isReminderModalOpen && (
        <div
          onClick={() => setIsReminderModalOpen(false)}
          className="ftd-reminder-overlay fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 max-sm:items-end max-sm:p-0"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="reminder-sheet w-full max-w-sm rounded-2xl bg-[#18181c] border border-[#2e2e36] overflow-hidden shadow-2xl"
          >
            <div className="pt-5 pb-4 px-5 text-center border-b border-[#25252b]">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">New reminder</h3>
              <button
                type="button"
                onClick={() => {

                  setIsTimeClockPickerOpen(true);
                }}
                className="inline-flex flex-col items-center group py-1 px-4 rounded-2xl hover:bg-white/5 transition"
              >
                <span className="text-3xl sm:text-4xl font-bold text-white tracking-wider group-hover:text-[#ef5350] transition tabular-nums">
                  {getReminderTime24()}
                </span>
                <span className="text-[11px] text-[#ef5350] font-medium mt-1 flex items-center gap-1">
                  Reminder time
                </span>
              </button>
            </div>

            <div className="p-4 border-b border-[#25252b] space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#ef5350]">Reminder type</div>
              <div className="grid grid-cols-3 rounded-xl bg-[#222227] p-1 gap-1">
                {[
                  { id: 'none', label: "Don't Remind", icon: Bell },
                  { id: 'notification', label: 'Notification', icon: Bell },
                  { id: 'alarm', label: 'Alarm', icon: Clock },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = reminderTarget?.reminderType === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => updateReminderTarget({ reminderType: item.id })}
                      aria-pressed={active}
                       className={`reminder-choice min-h-[44px] py-2 px-1 rounded-lg flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition ${
                        active
                          ? 'bg-[#ef5350] text-white shadow-md shadow-red-500/20'
                          : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-4 space-y-3 max-h-[50vh] overflow-y-auto">
              {nativeAndroidFocus && reminderTarget?.reminderType==='none' ? <p className="text-xs text-gray-400">Reminders are off. Select Notification or Alarm to configure a schedule.</p> : <>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#ef5350]">Reminder schedule</div>
              <div className="space-y-1.5">
                {[
                  { id: 'always', label: 'Always Enabled (Daily)' },
                  { id: 'weekdays', label: 'Specific Days of the Week' },
                  { id: 'date', label: 'Specific Calendar Date' },
                ].map((opt) => {
                  const selected = reminderTarget?.reminderSchedule === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateReminderTarget({ reminderSchedule: opt.id })}
                      aria-pressed={selected}
                       className={`reminder-schedule-option w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border transition text-left text-xs ${
                        selected
                          ? 'bg-[#252530] border-[#ef5350] text-white font-medium'
                          : 'bg-[#1c1c22] border-[#2c2c36] text-gray-300 hover:border-gray-500'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          selected ? 'border-[#ef5350]' : 'border-gray-500'
                        }`}
                      >
                        {selected && <span className="w-2 h-2 rounded-full bg-[#ef5350]" />}
                      </span>
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* SPECIFIC DAYS OF THE WEEK - MULTI-SELECT WITH CURRENT WEEK DATES */}
              {reminderTarget?.reminderSchedule === 'weekdays' && (
                <div className="space-y-2 pt-1 border-t border-[#25252b]">
                  <div className="flex items-center justify-between text-[11px] text-gray-400 mb-1">
                    <span className="font-semibold uppercase tracking-wider text-gray-300">Select Weekdays</span>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => updateReminderTarget({ reminderWeekdays: nativeAndroidFocus ? [...new Set([...(reminderTarget?.reminderWeekdays||[]),...eligibleWeekdays.filter(d=>d>=1&&d<=5)])] : [1, 2, 3, 4, 5] })} className="text-[10px] text-[#ef5350] hover:underline">Mon–Fri</button>
                      <button type="button" onClick={() => updateReminderTarget({ reminderWeekdays: nativeAndroidFocus ? [...new Set([...(reminderTarget?.reminderWeekdays||[]),...eligibleWeekdays])] : [0, 1, 2, 3, 4, 5, 6] })} className="text-[10px] text-[#ef5350] hover:underline">All</button>
                      <button type="button" onClick={() => updateReminderTarget({ reminderWeekdays: [] })} className="text-[10px] text-gray-400 hover:underline">Clear</button>
                    </div>
                  </div>
                  {nativeAndroidFocus&&<div className="flex items-center justify-between text-[11px] text-gray-400"><button type="button" disabled={reminderWeek===0} onClick={()=>setReminderWeek(0)} className="disabled:opacity-40">This week</button><span>{reminderWeek===0?'Current week':'Next week'}</span><button type="button" disabled={reminderWeek===1} onClick={()=>setReminderWeek(1)} className="disabled:opacity-40">Next week</button></div>}
                  <WeekdaySelector
                    futureOnly={nativeAndroidFocus} now={liveClock} time={reminderTimeValue} week={reminderWeek}
                    selected={reminderTarget?.reminderWeekdays ?? []}
                    onChange={(sel) => updateReminderTarget({ reminderWeekdays: sel })}
                  />
                  {nativeAndroidFocus&&<p className="text-[11px] text-gray-400">Past dates are disabled. Choose Next week for future recurring weekdays.</p>}
                </div>
              )}

              {/* SPECIFIC CALENDAR DATE REMINDER */}
              {reminderTarget?.reminderSchedule === 'date' && (
                <div className="pt-1 space-y-2 border-t border-[#25252b]">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-300">
                    Reminder Date
                    <input
                      type="date"
                      min={nativeAndroidFocus?todayStr:undefined}
                      value={reminderTarget.reminderDate || ''}
                      onChange={(event) => updateReminderTarget({ reminderDate: event.target.value })}
                      className="mt-1.5 w-full rounded-xl border border-[#34343c] bg-[#222227] px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#ef5350]"
                    />
                  </label>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={nativeAndroidFocus&&!validFutureStart(todayStr,reminderTimeValue,liveClock)}
                      onClick={() => updateReminderTarget({ reminderDate: todayStr })}
                      className="px-2.5 py-1 rounded-lg bg-[#24242d] hover:bg-[#30303a] text-[11px] text-gray-300"
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => updateReminderTarget({ reminderDate: tomorrowStr })}
                      className="px-2.5 py-1 rounded-lg bg-[#24242d] hover:bg-[#30303a] text-[11px] text-gray-300"
                    >
                      Tomorrow
                    </button>
                  </div>
                </div>
              )}
              </>}
            </div>

            {nativeAndroidFocus&&reminderError&&<p role="alert" className="px-4 pb-3 text-xs text-red-400">{reminderError}</p>}
            {nativeAndroidFocus&&nextReminder&&<p className="px-4 pb-3 text-xs text-gray-300">Next reminder: {nextReminder}</p>}
            <div className="grid grid-cols-2 border-t border-[#25252b] text-xs font-semibold">
              <button
                type="button"
                onClick={() => setIsReminderModalOpen(false)}
                className="py-3.5 text-center text-gray-400 hover:text-white hover:bg-white/5 border-r border-[#25252b] transition"
              >
                CANCEL
              </button>
              <button
                type="button"
                onClick={() => {
                  const formatted = getReminderTime24();
                  const effectiveType =
                    reminderTarget?.reminderType || 'none';
                  if(nativeAndroidFocus&&reminderValidation(reminderTarget,formatted,new Date()))return;
                  if(nativeAndroidFocus)commitReminderTarget({reminderType:effectiveType,reminderSchedule:reminderTarget?.reminderSchedule||'always',reminderWeekdays:reminderTarget?.reminderWeekdays||[],reminderDate:reminderTarget?.reminderDate||''});
                  if (reminderModalContext === 'addProject') {
                    setNewProjectReminderTime(formatted);
                    setNewProjectReminderType(effectiveType);
                  } else if (reminderModalContext === 'editProject' && editingProject) {
                    setEditingProject({
                      ...editingProject,
                      ...(nativeAndroidFocus?reminderDraft:{}),
                      reminderTime: formatted,
                      reminderType: effectiveType,
                    });
                  } else if (reminderModalContext === 'projectSchedule' && schedulingProject) {
                    setSchedulingProject({
                      ...schedulingProject,
                      ...(nativeAndroidFocus?reminderDraft:{}),
                      reminderTime: formatted,
                      startTime: formatted,
                      reminderType: effectiveType,
                    });
                  } else {
                    setNewTaskReminderTime(formatted);
                    setNewTaskReminderType(effectiveType);
                    setNewTaskReminderAlarm(effectiveType === 'alarm');
                  }
                  setIsReminderModalOpen(false);
                  showToast(effectiveType==='none'?'Reminders disabled':`Reminder configured for ${formatted}`);
                }}
                disabled={Boolean(reminderError)}
                className="py-3.5 text-center text-[#ef5350] hover:bg-white/5 transition font-bold disabled:opacity-40"
              >
                CONFIRM
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* POLISHED CUSTOM CLOCK & TIME PICKER (DARK THEME, MOBILE & DESKTOP)   */}
      {/* ==================================================================== */}
      {isTimeClockPickerOpen && (
        <ReminderClock initialTime={getReminderTime24()}
          onCancel={() => setIsTimeClockPickerOpen(false)}
          onConfirm={(formatted) => {
            loadReminderTime(formatted);
            if (!isReminderModalOpen) {
              if (reminderModalContext === 'editProject' && editingProject) {
                setEditingProject(prev => ({ ...prev, startTime: formatted, reminderTime: formatted }));
              } else if (reminderModalContext === 'addProject') {
                setNewProjectStartTime(formatted);
                if(!nativeAndroidFocus)setNewProjectReminderTime(formatted);
              } else if (reminderModalContext === 'projectSchedule' && schedulingProject) {
                setSchedulingProject(prev => ({ ...prev, startTime: formatted, reminderTime: formatted }));
              }
            }
            setIsTimeClockPickerOpen(false);
          }}
        />
      )}

      {/* DEDICATED PROJECT START SCHEDULING MODAL (CALENDAR DATE & TIME)      */}
      {/* ==================================================================== */}
      {isProjectScheduleModalOpen && schedulingProject && (
        <div
          onClick={() => setIsProjectScheduleModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 max-sm:items-end max-sm:p-0"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#18181c] border border-[#2e2e38] p-5 sm:p-6 shadow-2xl space-y-4 max-sm:rounded-b-none"
          >
            <div className="flex items-center justify-between border-b border-[#26262e] pb-3">
              <div className="flex items-center gap-2">
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0"
                  style={{ backgroundColor: schedulingProject.color }}
                />
                <h3 className="text-sm font-bold text-white truncate max-w-[200px]">
                  {schedulingProject.name}
                </h3>
              </div>
              <span className="text-[10px] font-semibold tracking-wider text-[#ef5350] uppercase">
                Project Schedule
              </span>
            </div>

            <div className="space-y-3">
              <label className="block text-xs text-gray-300">
                <span className="font-semibold text-gray-200">Start Date</span>
                <input
                  type="date"
                  min={nativeAndroidFocus ? todayStr : undefined}
                  value={schedulingProject.startDate || schedulingProject.reminderDate || todayStr}
                  onChange={(e) => {
                    setSchedulingProject({
                      ...schedulingProject,
                      startDate: e.target.value,
                      reminderDate: e.target.value,
                      reminderSchedule: 'date',
                    });
                  }}
                  className="mt-1 w-full rounded-xl border border-[#34343c] bg-[#222227] px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#ef5350]"
                />
              </label>

              <div>
                <span className="block text-xs font-semibold text-gray-200 mb-1">Start Time</span>
                <button
                  type="button"
                  onClick={() => {
                    setReminderModalContext('projectSchedule');
                    loadReminderTime(schedulingProject.startTime || schedulingProject.reminderTime || '09:00');
                    setIsTimeClockPickerOpen(true);
                  }}
                  className="w-full rounded-xl border border-[#34343c] bg-[#222227] hover:border-gray-500 px-3.5 py-2.5 text-xs text-white flex items-center justify-between transition"
                >
                  <span className="tabular-nums font-semibold">
                    {format12Hour(schedulingProject.startTime || schedulingProject.reminderTime || '09:00')}
                  </span>
                  <Clock className="w-4 h-4 text-[#ef5350]" />
                </button>
              </div>

              {/* Schedule Preview */}
              {(schedulingProject.startDate || schedulingProject.reminderDate) && (
                <div className="p-3 rounded-xl bg-[#202028] border border-[#2c2c38] text-xs text-gray-300 space-y-1">
                  <div className="font-medium text-white flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Scheduled to start:</span>
                  </div>
                  <div className="text-gray-400 pl-5">
                    {formatFullDate(schedulingProject.startDate || schedulingProject.reminderDate)} at{' '}
                    {format12Hour(schedulingProject.startTime || schedulingProject.reminderTime || '09:00')}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#26262e]">
              {(schedulingProject.startDate || schedulingProject.reminderDate) ? (
                <button
                  type="button"
                  onClick={() => {
                    handleClearProjectSchedule(schedulingProject.id);
                    setIsProjectScheduleModalOpen(false);
                  }}
                  className="text-xs text-red-400 hover:text-red-300 transition"
                >
                  Remove Schedule
                </button>
              ) : <div />}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsProjectScheduleModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-transparent hover:bg-white/5 border border-gray-600 text-xs text-gray-300 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const sDate = schedulingProject.startDate || schedulingProject.reminderDate || todayStr;
                    const sTime = schedulingProject.startTime || schedulingProject.reminderTime || '09:00';
                    if(nativeAndroidFocus&&!validFutureStart(sDate,sTime)){showToast('Choose a future start date and time.');return;}
                    setProjects((prev) =>
                      prev.map((p) => {
                        if (p.id !== schedulingProject.id) return p;
                        return {
                          ...p,
                          startDate: sDate,
                          startTime: sTime,
                          reminderDate: sDate,
                          reminderTime: sTime,
                          reminderType: p.reminderType === 'none' ? 'notification' : p.reminderType,
                          reminderSchedule: 'date',
                        };
                      })
                    );
                    setIsProjectScheduleModalOpen(false);
                    showToast(`Scheduled "${schedulingProject.name}" for ${formatFullDate(sDate)} at ${format12Hour(sTime)}`);
                  }}
                  className="px-5 py-2 rounded-xl bg-[#ef5350] hover:bg-[#e53935] text-xs font-semibold text-white transition shadow"
                >
                  Confirm Schedule
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PROJECT ACTIVATE / INACTIVATE CONFIRMATION MODAL */}
      {projectStatusConfirm && (
        <div
          onClick={() => setProjectStatusConfirm(null)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#222227] border border-[#34343c] p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-base font-semibold text-white">
              {projectStatusConfirm.nextInactive
                ? 'Inactivate Project?'
                : 'Activate Project?'}
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              {projectStatusConfirm.nextInactive
                ? `Do you want to inactivate "${projectStatusConfirm.name}"? It will remain visible in your Project menu unless you delete or archive it.`
                : `Do you want to activate "${projectStatusConfirm.name}" again?`}
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setProjectStatusConfirm(null)}
                className="px-4 py-2 rounded-lg bg-[#2a2a30] text-xs text-gray-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmToggleProjectActive}
                className="px-5 py-2 rounded-lg bg-[#ef5350] text-xs font-medium text-white hover:bg-[#e53935]"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {deletingProject && (
        <div
          onClick={() => setDeletingProject(null)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#222227] border border-[#34343c] p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-base font-semibold text-white">Delete Project?</h3>
            <p className="text-xs text-gray-400">
              Are you sure you want to delete{' '}
              <span className="text-white font-medium">&quot;{deletingProject.name}&quot;</span>? It will be archived in User History while preserving all statistics.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeletingProject(null)}
                className="px-4 py-2 rounded-lg bg-[#2a2a30] text-xs text-gray-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteProject}
                className="px-5 py-2 rounded-lg bg-[#ef5350] text-xs font-medium text-white"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {isAddTagOpen && (
        <div
          onClick={() => setIsAddTagOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAddTag}
            className="w-full max-w-sm rounded-2xl bg-[#222227] border border-[#34343c] p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-center text-base font-semibold text-white">Add Tag</h3>
            <input
              type="text"
              autoFocus
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              placeholder="Tag name (e.g. Exam, Revision)"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#2a2a30] border border-[#3c3c46] text-sm text-white focus:outline-none focus:border-[#ef5350]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsAddTagOpen(false)}
                className="px-4 py-2 rounded-lg bg-[#2a2a30] text-xs text-gray-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#ef5350] text-xs font-medium text-white"
              >
                OK
              </button>
            </div>
          </form>
        </div>
      )}

      {isAddFolderOpen && (
        <div
          onClick={() => setIsAddFolderOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAddFolder}
            className="w-full max-w-sm rounded-2xl bg-[#222227] border border-[#34343c] p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-center text-base font-semibold text-white">Add Folder</h3>
            <input
              type="text"
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Folder name (e.g. Semester 5)"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#2a2a30] border border-[#3c3c46] text-sm text-white focus:outline-none focus:border-[#ef5350]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsAddFolderOpen(false)}
                className="px-4 py-2 rounded-lg bg-[#2a2a30] text-xs text-gray-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#ef5350] text-xs font-medium text-white"
              >
                OK
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FOCUS TIME GOAL PICKER MODAL (0h - 18h Adjustable Per Date / Per Project) */}
      {isGoalModalOpen && activeView === 'workspace' && (
        <div
          onClick={() => setIsGoalModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onWheel={(e) => {
              e.preventDefault();
              const delta = e.deltaY > 0 ? 1 : -1;
              setTempGoalHours((prev) => Math.max(0, Math.min(18, prev + delta)));
            }}
            className="w-72 rounded-2xl bg-[#25252b] border border-white/10 p-5 shadow-2xl"
          >
            <h4 className="text-center text-sm font-medium text-gray-100 mb-1">
              Focus Time Goal
            </h4>
            <div className="text-center text-[11px] text-gray-400 mb-3 leading-snug">
              {activeFilter.startsWith('proj-') ? (
                <>
                  <span className="text-white font-medium">{activeViewMeta.title}</span>
                  <br />
                  <span>Date: {formatShortDateLabel(selectedWorkspaceDateStr)} (Max 18h)</span>
                </>
              ) : activeFilter === 'today' ? (
                <span>Date: {selectedWorkspaceDateStr} (Max 18h)</span>
              ) : (
                <span>{activeViewMeta.title} (Max 18h)</span>
              )}
            </div>

            <div className="relative rounded-xl bg-[#34343b] py-2 px-3 flex flex-col items-center justify-center select-none overflow-hidden">
              {[-2, -1, 0, 1, 2].map((offset) => {
                const val = tempGoalHours + offset;
                const isValid = val >= 0 && val <= 18;
                const isCenter = offset === 0;
                return (
                  <button
                    key={offset}
                    type="button"
                    disabled={!isValid}
                    onClick={() => isValid && setTempGoalHours(val)}
                    className={`w-full py-1.5 text-center transition rounded-lg ${
                      isCenter
                        ? 'bg-[#46464f] text-white font-semibold text-sm shadow-inner my-0.5'
                        : isValid
                        ? 'text-gray-400 hover:text-gray-200 text-xs'
                        : 'opacity-0 pointer-events-none text-xs'
                    }`}
                  >
                    {isValid ? `${val}h` : '-'}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3 mt-4">
              <button
                type="button"
                onClick={() => setIsGoalModalOpen(false)}
                className="flex-1 py-2 rounded-lg bg-transparent hover:bg-white/5 border border-gray-600 text-xs text-gray-200 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const clamped = Math.max(0, Math.min(18, tempGoalHours));
                  if (activeFilter === 'today') {
                    setDateGoals((prev) => ({
                      ...prev,
                      [selectedWorkspaceDateStr]: clamped,
                    }));
                    if (selectedWorkspaceDateStr === todayStr) {
                      setSettings((prev) => ({ ...prev, dailyGoalHours: clamped }));
                    }
                    showToast(`Goal for ${selectedWorkspaceDateStr} set to ${clamped}h`);
                  } else if (activeFilter.startsWith('proj-')) {
                    const projectDateKey = `${activeFilter}:${selectedWorkspaceDateStr}`;
                    setDateGoals((prev) => ({ ...prev, [projectDateKey]: clamped }));
                    showToast(`${activeViewMeta.title} goal for ${selectedWorkspaceDateStr} set to ${clamped}h`);
                  } else {
                    setSettings((prev) => ({ ...prev, dailyGoalHours: clamped }));
                    showToast(`Daily Focus Goal updated to ${clamped}h`);
                  }
                  setIsGoalModalOpen(false);
                }}
                className="flex-1 py-2 rounded-lg bg-[#ef5350] hover:bg-[#e53935] text-xs font-medium text-white transition shadow"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REPORT MODAL'S GOAL PICKER (0h - 18h) */}
      {isGoalModalOpen && activeView === 'reports' && (
        <div
          onClick={() => setIsGoalModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onWheel={(e) => {
              e.preventDefault();
              const delta = e.deltaY > 0 ? 1 : -1;
              setTempGoalHours((prev) => Math.max(0, Math.min(18, prev + delta)));
            }}
            className="w-72 rounded-2xl bg-[#25252b] border border-white/10 p-5 shadow-2xl"
          >
            <h4 className="text-center text-sm font-medium text-gray-100 mb-3">
              Focus Time Goal
            </h4>

            <div className="relative rounded-xl bg-[#34343b] py-2 px-3 flex flex-col items-center justify-center select-none overflow-hidden">
              {[-2, -1, 0, 1, 2].map((offset) => {
                const val = tempGoalHours + offset;
                const isValid = val >= 0 && val <= 18;
                const isCenter = offset === 0;
                return (
                  <button
                    key={offset}
                    type="button"
                    disabled={!isValid}
                    onClick={() => isValid && setTempGoalHours(val)}
                    className={`w-full py-1.5 text-center transition rounded-lg ${
                      isCenter
                        ? 'bg-[#46464f] text-white font-semibold text-sm shadow-inner my-0.5'
                        : isValid
                        ? 'text-gray-400 hover:text-gray-200 text-xs'
                        : 'opacity-0 pointer-events-none text-xs'
                    }`}
                  >
                    {isValid ? `${val}h` : '-'}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3 mt-4">
              <button
                type="button"
                onClick={() => setIsGoalModalOpen(false)}
                className="flex-1 py-2 rounded-lg bg-transparent hover:bg-white/5 border border-gray-600 text-xs text-gray-200 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const clamped = Math.max(0, Math.min(18, tempGoalHours));
                  setSettings((prev) => ({
                    ...prev,
                    dailyGoalHours: clamped,
                  }));
                  setDateGoals((prev) => ({
                    ...prev,
                    [todayStr]: clamped,
                  }));
                  setIsGoalModalOpen(false);
                  showToast(`Daily Focus Goal updated to ${clamped}h`);
                }}
                className="flex-1 py-2 rounded-lg bg-[#ef5350] hover:bg-[#e53935] text-xs font-medium text-white transition shadow"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {nativeAndroidFocus && activeView==='workspace' && (
        <div data-home-right-panel="true" data-home-panel-open={homeRightPanelOpen} inert={!homeRightPanelOpen} aria-hidden={!homeRightPanelOpen}>
          {renderFocusRightPanel(homeRightPanelOpen,()=>setHomeRightPanelOpen(false))}
        </div>
      )}

      {/* FULLSCREEN FOCUS TIMER VIEW */}
      {activeView === 'focus' && renderFocusView()}

      {/* STATISTICS & REPORTS VIEW */}
      {activeView === 'reports' && renderReportsView()}

      {/* SETTINGS MODAL */}
      {activeView === 'settings' && renderSettingsModal()}

      {/* USER HISTORY & CLASSIFIED ARCHIVE MODAL */}
      {isUserHistoryOpen && renderUserHistoryModal()}

      {/* Read-only project history, including individual sub-projects. */}
      {projectHistoryId && (() => {
        const project = projects.find(p => p.id === projectHistoryId);
        return project ? <ProjectHistory project={project} tasks={tasks} sessions={validSessions} deletedHistory={deletedHistory} today={getDateStr(0)} onClose={() => setProjectHistoryId(null)} /> : null;
      })()}

      {/* TASK DETAIL, GOOGLE KEEP NOTES & PLAY HISTORY PAGE (Today & Project Tabs Only) */}
      {openedTaskDetailId && (() => {
        const detailTask = tasks.find((t) => t.id === openedTaskDetailId);
        if (!detailTask) return null;
        const detailProj = projects.find((p) => p.id === detailTask.projectId);
        const taskNotes = detailTask.notes || [];
        const taskPlaySessions = validSessions
          .filter(s => s.taskId === detailTask.id)
          .sort((a, b) => b.date.localeCompare(a.date) || b.startHour - a.startHour);
        const totalTaskPlayedMins = taskPlaySessions.reduce(
          (acc, s) => acc + s.durationMins,
          0
        );
        const createdDateLabel =
          detailTask.createdAt || detailTask.dueDate || detailTask.completedDate || todayStr;

        const formatHourMinute = (hrFloat) => {
          const totalM = Math.max(0, Math.round((hrFloat || 0) * 60));
          const hh24 = Math.floor(totalM / 60) % 24;
          const mm = totalM % 60;
          const suffix = hh24 >= 12 ? 'PM' : 'AM';
          const hh12 = hh24 % 12 === 0 ? 12 : hh24 % 12;
          return `${String(hh12).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${suffix}`;
        };

        const openNewNoteComposer = () => {
          const initialDraft = {
            id: `note-${Date.now()}`,
            title: '',
            content: '',
            bold: false,
            italic: false,
            heading: false,
            showTickBoxes: false,
            tickItems: [],
            labels: [],
            drawingUrl: '',
            archived: false,
            updatedAt: new Date().toLocaleString(),
            versions: [],
          };
          setActiveNoteEditor({
            ...initialDraft,
            undoStack: [],
            redoStack: [],
          });
          setNoteMenuOpen(false);
          setNoteFormatOpen(false);
          setNoteLabelInputOpen(false);
        };

        const openExistingNote = (noteObj) => {
          setActiveNoteEditor({
            ...noteObj,
            tickItems: noteObj.tickItems || [],
            labels: noteObj.labels || [],
            versions: noteObj.versions || [],
            undoStack: [],
            redoStack: [],
          });
          setNoteMenuOpen(false);
          setNoteFormatOpen(false);
          setNoteLabelInputOpen(false);
        };

        const pushNoteEdit = (updater) => {
          setActiveNoteEditor((prev) => {
            if (!prev) return prev;
            const snapshot = {
              title: prev.title,
              content: prev.content,
              bold: prev.bold,
              italic: prev.italic,
              heading: prev.heading,
              showTickBoxes: prev.showTickBoxes,
              tickItems: prev.tickItems,
              labels: prev.labels,
              drawingUrl: prev.drawingUrl,
            };
            const nextState = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
            return {
              ...nextState,
              undoStack: [...(prev.undoStack || []).slice(-19), snapshot],
              redoStack: [],
            };
          });
        };

        const handleUndoNote = () => {
          setActiveNoteEditor((prev) => {
            if (!prev || !prev.undoStack || prev.undoStack.length === 0) return prev;
            const last = prev.undoStack[prev.undoStack.length - 1];
            const currentSnap = {
              title: prev.title,
              content: prev.content,
              bold: prev.bold,
              italic: prev.italic,
              heading: prev.heading,
              showTickBoxes: prev.showTickBoxes,
              tickItems: prev.tickItems,
              labels: prev.labels,
              drawingUrl: prev.drawingUrl,
            };
            return {
              ...prev,
              ...last,
              undoStack: prev.undoStack.slice(0, -1),
              redoStack: [...(prev.redoStack || []), currentSnap],
            };
          });
        };

        const handleRedoNote = () => {
          setActiveNoteEditor((prev) => {
            if (!prev || !prev.redoStack || prev.redoStack.length === 0) return prev;
            const nextSnap = prev.redoStack[prev.redoStack.length - 1];
            const currentSnap = {
              title: prev.title,
              content: prev.content,
              bold: prev.bold,
              italic: prev.italic,
              heading: prev.heading,
              showTickBoxes: prev.showTickBoxes,
              tickItems: prev.tickItems,
              labels: prev.labels,
              drawingUrl: prev.drawingUrl,
            };
            return {
              ...prev,
              ...nextSnap,
              undoStack: [...(prev.undoStack || []), currentSnap],
              redoStack: prev.redoStack.slice(0, -1),
            };
          });
        };

        const handleSaveAndCloseNote = (overrideArchived = null) => {
          if (!activeNoteEditor) return;
          const hasAnyContent =
            activeNoteEditor.title.trim() ||
            activeNoteEditor.content.trim() ||
            (activeNoteEditor.tickItems || []).some((ti) => ti.text.trim()) ||
            Boolean(activeNoteEditor.drawingUrl);

          if (!hasAnyContent) {
            setActiveNoteEditor(null);
            setNoteMenuOpen(false);
            return;
          }

          const nowStamp = new Date().toLocaleString();
          const finalNote = {
            id: activeNoteEditor.id,
            title: activeNoteEditor.title,
            content: activeNoteEditor.content,
            bold: activeNoteEditor.bold,
            italic: activeNoteEditor.italic,
            heading: activeNoteEditor.heading,
            showTickBoxes: activeNoteEditor.showTickBoxes,
            tickItems: activeNoteEditor.tickItems || [],
            labels: activeNoteEditor.labels || [],
            drawingUrl: activeNoteEditor.drawingUrl || '',
            archived:
              overrideArchived !== null ? overrideArchived : Boolean(activeNoteEditor.archived),
            updatedAt: nowStamp,
            versions: [
              {
                savedAt: nowStamp,
                title: activeNoteEditor.title || 'Untitled Note',
                content:
                  activeNoteEditor.content ||
                  (activeNoteEditor.tickItems || []).map((t) => t.text).join(', '),
              },
              ...(activeNoteEditor.versions || []).slice(0, 9),
            ],
          };

          setTasks((prev) =>
            prev.map((t) => {
              if (t.id !== detailTask.id) return t;
              const existing = t.notes || [];
              const existsIdx = existing.findIndex((n) => n.id === finalNote.id);
              const nextNotes =
                existsIdx >= 0
                  ? existing.map((n, idx) => (idx === existsIdx ? finalNote : n))
                  : [finalNote, ...existing];
              return { ...t, notes: nextNotes };
            })
          );

          setActiveNoteEditor(null);
          setNoteMenuOpen(false);
          if (overrideArchived === true) {
            showToast('Note archived');
          }
        };

        const handleMakeCopyNote = () => {
          if (!activeNoteEditor) return;
          const copyNote = {
            id: `note-${Date.now()}`,
            title: activeNoteEditor.title ? `${activeNoteEditor.title} (Copy)` : 'Copy of note',
            content: activeNoteEditor.content,
            bold: activeNoteEditor.bold,
            italic: activeNoteEditor.italic,
            heading: activeNoteEditor.heading,
            showTickBoxes: activeNoteEditor.showTickBoxes,
            tickItems: (activeNoteEditor.tickItems || []).map((ti, idx) => ({
              ...ti,
              id: `ti-${Date.now()}-${idx}`,
            })),
            labels: [...(activeNoteEditor.labels || [])],
            drawingUrl: activeNoteEditor.drawingUrl || '',
            archived: false,
            updatedAt: new Date().toLocaleString(),
            versions: [],
          };
          setTasks((prev) =>
            prev.map((t) =>
              t.id === detailTask.id ? { ...t, notes: [copyNote, ...(t.notes || [])] } : t
            )
          );
          setNoteMenuOpen(false);
          showToast('Note copy created');
        };

        const handleDeleteCurrentNote = () => {
          if (!activeNoteEditor) return;
          setTasks((prev) =>
            prev.map((t) =>
              t.id === detailTask.id
                ? { ...t, notes: (t.notes || []).filter((n) => n.id !== activeNoteEditor.id) }
                : t
            )
          );
          setActiveNoteEditor(null);
          setNoteMenuOpen(false);
          showToast('Note deleted');
        };

        return (
          <div
            onClick={() => {
              setNoteMenuOpen(false);
            }}
            data-task-detail-page="true"
            className="fixed inset-0 z-50 bg-[#121214] text-gray-100 flex flex-col overflow-hidden"
          >
            {/* Top Task Page Navigation Header */}
            <div className="h-14 px-4 sm:px-6 border-b border-[#242429] bg-[#18181b] flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (activeNoteEditor) handleSaveAndCloseNote();
                  setOpenedTaskDetailId(null);
                }}
                className="p-2 rounded-lg bg-[#232329] hover:bg-[#2e2e36] text-gray-200 hover:text-white flex items-center gap-1.5 text-xs font-medium transition shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Back</span>
              </button>

              <h2 className="flex-1 text-center text-sm sm:text-base font-semibold text-white truncate px-2">
                {detailTask.title}
              </h2>

              <button
                type="button"
                onClick={() => {
                  if (activeNoteEditor) handleSaveAndCloseNote();
                  setOpenedTaskDetailId(null);
                }}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition shrink-0"
                title="Close Task Page"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Task Detail Page Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 max-w-4xl w-full mx-auto">
              {/* 1. TASK INFORMATION SUMMARY BAR */}
              <div className="rounded-2xl bg-[#1a1a1e] border border-[#2a2a32] p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <div className="text-[11px] text-gray-400">Date of Creation</div>
                  <div className="text-sm font-semibold text-white mt-1 tabular-nums">
                    {createdDateLabel}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-gray-400">Project</div>
                  <div
                    className="text-sm font-semibold mt-1 truncate"
                    style={{ color: detailProj?.color || '#3b82f6' }}
                  >
                    {detailProj?.name || (isProductiveTask(detailTask) ? 'Productive' : 'Unknown project')}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-gray-400">Total Played Time</div>
                  <div className="text-sm font-semibold text-[#ef5350] mt-1 tabular-nums">
                    {formatHoursMins(totalTaskPlayedMins).text}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-gray-400">Play Sessions</div>
                  <div className="text-sm font-semibold text-emerald-400 mt-1 tabular-nums">
                    {taskPlaySessions.length}{' '}
                    {taskPlaySessions.length === 1 ? 'session' : 'sessions'}
                  </div>
                </div>
              </div>



              {/* 2. ADD NOTE SECTION (Google Keep-Style Composer & Saved Notes) */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-4 rounded-full bg-[#ef5350]" />
                    <h3 className="text-sm font-semibold text-white">Task Notes</h3>
                  </div>
                  {!activeNoteEditor && (
                    <button
                      type="button"
                      onClick={openNewNoteComposer}
                      className="px-3.5 py-1.5 rounded-xl bg-[#ef5350] hover:bg-[#e53935] text-xs font-semibold text-white flex items-center gap-1.5 shadow transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add note</span>
                    </button>
                  )}
                </div>

                {/* Google Keep Note Card Composer (Matching image_0548c6.png) */}
                {activeNoteEditor ? (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="rounded-2xl bg-[#202124] border border-[#3c4043] shadow-2xl p-4 space-y-3 relative"
                  >
                    {/* Drawing Preview if attached */}
                    {activeNoteEditor.drawingUrl && (
                      <div className="relative rounded-xl overflow-hidden border border-[#3c4043] bg-[#141416]">
                        <img
                          src={activeNoteEditor.drawingUrl}
                          alt="Note drawing"
                          className="w-full max-h-56 object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => pushNoteEdit({ drawingUrl: '' })}
                          className="absolute top-2 right-2 p-1 rounded-full bg-black/70 text-gray-300 hover:text-white"
                          title="Remove drawing"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Title Input */}
                    <input
                      type="text"
                      value={activeNoteEditor.title}
                      onChange={(e) => pushNoteEdit({ title: e.target.value })}
                      placeholder="Title"
                      className="w-full bg-transparent text-base font-semibold text-gray-100 placeholder-gray-400 focus:outline-none"
                    />

                    {/* Take a note... OR Tick Boxes Mode */}
                    {activeNoteEditor.showTickBoxes ? (
                      <div className="space-y-2">
                        {(activeNoteEditor.tickItems || []).map((ti, idx) => (
                          <div key={ti.id} className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={ti.checked}
                              onChange={() =>
                                pushNoteEdit((prev) => ({
                                  ...prev,
                                  tickItems: prev.tickItems.map((item, i) =>
                                    i === idx ? { ...item, checked: !item.checked } : item
                                  ),
                                }))
                              }
                              className="w-4 h-4 accent-[#ef5350] cursor-pointer"
                            />
                            <input
                              type="text"
                              value={ti.text}
                              onChange={(e) =>
                                pushNoteEdit((prev) => ({
                                  ...prev,
                                  tickItems: prev.tickItems.map((item, i) =>
                                    i === idx ? { ...item, text: e.target.value } : item
                                  ),
                                }))
                              }
                              placeholder="List item..."
                              className={`flex-1 bg-transparent text-xs sm:text-sm focus:outline-none ${
                                ti.checked ? 'line-through text-gray-500' : 'text-gray-200'
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() =>
                                pushNoteEdit((prev) => ({
                                  ...prev,
                                  tickItems: prev.tickItems.filter((_, i) => i !== idx),
                                }))
                              }
                              className="text-gray-500 hover:text-gray-300"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            pushNoteEdit((prev) => ({
                              ...prev,
                              tickItems: [
                                ...(prev.tickItems || []),
                                { id: `ti-${Date.now()}`, text: '', checked: false },
                              ],
                            }))
                          }
                          className="text-xs text-gray-400 hover:text-white flex items-center gap-1.5 pt-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>List item</span>
                        </button>
                      </div>
                    ) : (
                      <textarea
                        rows={4}
                        autoFocus
                        value={activeNoteEditor.content}
                        onChange={(e) => pushNoteEdit({ content: e.target.value })}
                        placeholder="Take a note..."
                        className={`w-full bg-transparent text-gray-200 placeholder-gray-400 focus:outline-none resize-none leading-relaxed ${
                          activeNoteEditor.heading ? 'text-base sm:text-lg' : 'text-xs sm:text-sm'
                        } ${activeNoteEditor.bold ? 'font-bold' : 'font-normal'} ${
                          activeNoteEditor.italic ? 'italic' : ''
                        }`}
                      />
                    )}

                    {/* Labels Chips */}
                    {(activeNoteEditor.labels || []).length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {activeNoteEditor.labels.map((lbl) => (
                          <span
                            key={lbl}
                            className="px-2.5 py-0.5 rounded-full bg-[#2e3035] text-[11px] text-gray-200 flex items-center gap-1.5"
                          >
                            <span>{lbl}</span>
                            <button
                              type="button"
                              onClick={() =>
                                pushNoteEdit((prev) => ({
                                  ...prev,
                                  labels: prev.labels.filter((l) => l !== lbl),
                                }))
                              }
                              className="text-gray-400 hover:text-white"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Inline Label Input if triggered */}
                    {noteLabelInputOpen && (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          autoFocus
                          value={newNoteLabelText}
                          onChange={(e) => setNewNoteLabelText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && newNoteLabelText.trim()) {
                              e.preventDefault();
                              const clean = newNoteLabelText.trim();
                              if (!(activeNoteEditor.labels || []).includes(clean)) {
                                pushNoteEdit((prev) => ({
                                  ...prev,
                                  labels: [...(prev.labels || []), clean],
                                }));
                              }
                              setNewNoteLabelText('');
                              setNoteLabelInputOpen(false);
                            }
                          }}
                          placeholder="Enter label name & press Enter..."
                          className="px-3 py-1 rounded-lg bg-[#18181c] border border-[#3c4043] text-xs text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setNoteLabelInputOpen(false)}
                          className="text-xs text-gray-400 hover:text-white"
                        >
                          Done
                        </button>
                      </div>
                    )}

                    {/* Optional Formatting Bar (A) */}
                    {noteFormatOpen && (
                      <div className="flex items-center gap-2 pt-1 pb-1 border-t border-[#2f3136]">
                        <button
                          type="button"
                          onClick={() => pushNoteEdit((p) => ({ ...p, heading: !p.heading }))}
                          className={`px-2.5 py-1 rounded text-xs font-semibold transition ${
                            activeNoteEditor.heading
                              ? 'bg-[#3c4043] text-white'
                              : 'text-gray-400 hover:text-white'
                          }`}
                        >
                          H1
                        </button>
                        <button
                          type="button"
                          onClick={() => pushNoteEdit((p) => ({ ...p, bold: !p.bold }))}
                          className={`px-2.5 py-1 rounded text-xs font-bold transition ${
                            activeNoteEditor.bold
                              ? 'bg-[#3c4043] text-white'
                              : 'text-gray-400 hover:text-white'
                          }`}
                        >
                          B
                        </button>
                        <button
                          type="button"
                          onClick={() => pushNoteEdit((p) => ({ ...p, italic: !p.italic }))}
                          className={`px-2.5 py-1 rounded text-xs italic transition ${
                            activeNoteEditor.italic
                              ? 'bg-[#3c4043] text-white'
                              : 'text-gray-400 hover:text-white'
                          }`}
                        >
                          I
                        </button>
                      </div>
                    )}

                    {/* Bottom Google Keep Action Bar (Only the Allowed Icons from image_0548c6.png) */}
                    <div className="flex items-center justify-between pt-2 border-t border-[#2f3136]">
                      <div className="flex items-center gap-1 sm:gap-2 relative">
                        {/* A (Text Formatting) */}
                        <button
                          type="button"
                          onClick={() => setNoteFormatOpen((prev) => !prev)}
                          title="Formatting options"
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold underline transition ${
                            noteFormatOpen
                              ? 'bg-[#3c4043] text-white'
                              : 'text-gray-300 hover:bg-white/10'
                          }`}
                        >
                          A
                        </button>

                        {/* Archive Box Icon */}
                        <button
                          type="button"
                          onClick={() => handleSaveAndCloseNote(true)}
                          title="Archive note"
                          className="w-8 h-8 rounded-full flex items-center justify-center text-gray-300 hover:bg-white/10 transition"
                        >
                          <Download className="w-4 h-4" />
                        </button>

                        {/* Three-Dot More Menu */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setNoteMenuOpen((prev) => !prev);
                            }}
                            title="More"
                            className={`w-8 h-8 rounded-full flex items-center justify-center transition ${
                              noteMenuOpen
                                ? 'bg-[#3c4043] text-white'
                                : 'text-gray-300 hover:bg-white/10'
                            }`}
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>

                          {noteMenuOpen && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute left-0 mt-1.5 w-48 rounded-xl bg-[#28292d] border border-[#3c4043] shadow-2xl py-1.5 z-50 text-xs text-gray-200"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setNoteMenuOpen(false);
                                  setNoteLabelInputOpen(true);
                                }}
                                className="w-full text-left px-4 py-2 hover:bg-white/10 transition"
                              >
                                Add label
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setNoteMenuOpen(false);
                                  setNoteDrawingModalOpen(true);
                                }}
                                className="w-full text-left px-4 py-2 hover:bg-white/10 transition"
                              >
                                Add drawing
                              </button>
                              <button
                                type="button"
                                onClick={handleMakeCopyNote}
                                className="w-full text-left px-4 py-2 hover:bg-white/10 transition"
                              >
                                Make a copy
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  pushNoteEdit((prev) => {
                                    const nextTick = !prev.showTickBoxes;
                                    const converted =
                                      nextTick && (prev.tickItems || []).length === 0
                                        ? (prev.content || '')
                                            .split('\n')
                                            .filter((line) => line.trim())
                                            .map((line, i) => ({
                                              id: `ti-${Date.now()}-${i}`,
                                              text: line,
                                              checked: false,
                                            }))
                                        : prev.tickItems;
                                    return {
                                      ...prev,
                                      showTickBoxes: nextTick,
                                      tickItems:
                                        converted && converted.length > 0
                                          ? converted
                                          : [{ id: `ti-${Date.now()}`, text: '', checked: false }],
                                    };
                                  });
                                  setNoteMenuOpen(false);
                                }}
                                className="w-full text-left px-4 py-2 hover:bg-white/10 transition"
                              >
                                {activeNoteEditor.showTickBoxes
                                  ? 'Hide tick boxes'
                                  : 'Show tick boxes'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setNoteMenuOpen(false);
                                  setNoteVersionModalOpen(true);
                                }}
                                className="w-full text-left px-4 py-2 hover:bg-white/10 transition"
                              >
                                Version history
                              </button>
                              <div className="my-1 border-t border-[#3c4043]" />
                              <button
                                type="button"
                                onClick={handleDeleteCurrentNote}
                                className="w-full text-left px-4 py-2 hover:bg-white/10 text-[#ef5350] transition"
                              >
                                Delete note
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Undo */}
                        <button
                          type="button"
                          disabled={!(activeNoteEditor.undoStack || []).length}
                          onClick={handleUndoNote}
                          title="Undo"
                          className="w-8 h-8 rounded-full flex items-center justify-center text-gray-300 hover:bg-white/10 disabled:opacity-30 transition"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>

                        {/* Redo */}
                        <button
                          type="button"
                          disabled={!(activeNoteEditor.redoStack || []).length}
                          onClick={handleRedoNote}
                          title="Redo"
                          className="w-8 h-8 rounded-full flex items-center justify-center text-gray-300 hover:bg-white/10 disabled:opacity-30 transition"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSaveAndCloseNote()}
                        className="px-4 py-1.5 rounded-lg hover:bg-white/10 text-xs font-semibold text-gray-200 transition"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={openNewNoteComposer}
                    className="w-full text-left px-4 py-3 rounded-xl bg-[#202124] hover:bg-[#26272b] border border-[#34363b] text-xs sm:text-sm text-gray-400 flex items-center justify-between transition"
                  >
                    <span>Take a note...</span>
                    <span className="text-[11px] text-[#ef5350] font-medium">+ Add note</span>
                  </button>
                )}

                {/* Saved Notes Grid */}
                {taskNotes.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {taskNotes.map((note) => (
                      <div
                        key={note.id}
                        onClick={() => openExistingNote(note)}
                        className="rounded-xl bg-[#202124] hover:bg-[#26272b] border border-[#34363b] p-4 space-y-2 cursor-pointer transition"
                      >
                        {note.drawingUrl && (
                          <img
                            src={note.drawingUrl}
                            alt="Sketch"
                            className="w-full h-28 object-contain rounded-lg bg-[#141416] border border-[#2f3136]"
                          />
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-sm font-semibold text-white truncate">
                            {note.title || 'Untitled Note'}
                          </div>
                          {note.archived && (
                            <span className="px-2 py-0.5 rounded bg-gray-700/50 text-[10px] text-gray-300">
                              Archived
                            </span>
                          )}
                        </div>
                        {note.showTickBoxes ? (
                          <div className="space-y-1">
                            {(note.tickItems || []).slice(0, 4).map((ti) => (
                              <div
                                key={ti.id}
                                className={`text-xs flex items-center gap-2 ${
                                  ti.checked ? 'line-through text-gray-500' : 'text-gray-300'
                                }`}
                              >
                                <span>{ti.checked ? '☑' : '☐'}</span>
                                <span className="truncate">{ti.text}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p
                            className={`text-xs text-gray-300 line-clamp-3 whitespace-pre-line ${
                              note.bold ? 'font-bold' : ''
                            } ${note.italic ? 'italic' : ''}`}
                          >
                            {note.content}
                          </p>
                        )}
                        {(note.labels || []).length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {note.labels.map((l) => (
                              <span
                                key={l}
                                className="px-2 py-0.5 rounded-full bg-[#2e3035] text-[10px] text-gray-300"
                              >
                                {l}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 3. TASK PLAY HISTORY & PER-SESSION COMMENTS */}
              <div className="rounded-2xl bg-[#1a1a1e] border border-[#2a2a32] p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#ef5350]" />
                  <h3 className="text-sm font-semibold text-white">
                    Play History &amp; Session Log
                  </h3>
                </div>

                {taskPlaySessions.length === 0 ? (
                  <div className="text-center py-8 text-xs text-gray-500">
                    No focus sessions (&ge; 15m) recorded for this task yet.
                  </div>
                ) : (
                  <div className="divide-y divide-[#26262e] border-t border-b border-[#26262e]">
                    {taskPlaySessions.map((sess) => {
                      const endHr = (sess.startHour || 0) + (sess.durationMins || 0) / 60;
                      const isEditingComment = editingSessionCommentId === sess.id;
                      return (
                        <div key={sess.id} className="py-3.5 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-3">
                              <span className="px-2.5 py-1 rounded-lg bg-[#232329] text-xs font-medium text-gray-200 tabular-nums">
                                {sess.date}
                              </span>
                              <span className="text-xs text-gray-400 tabular-nums">
                                {formatHourMinute(sess.startHour)} &ndash;{' '}
                                {formatHourMinute(endHr)}
                              </span>
                            </div>

                            {/* Played Minutes + Comment Option Right Beside Time */}
                            <div className="flex items-center gap-2.5">
                              <span className="text-xs font-semibold text-emerald-400 tabular-nums">
                                {formatHoursMins(sess.durationMins).text} ({sess.durationMins} mins)
                              </span>

                              <button
                                type="button"
                                onClick={() => {
                                  if (isEditingComment) {
                                    setEditingSessionCommentId(null);
                                  } else {
                                    setEditingSessionCommentId(sess.id);
                                    setSessionCommentDraft(sess.comment || '');
                                  }
                                }}
                                title="Add or edit comment for this session"
                                className={`px-2.5 py-1 rounded-lg border text-[11px] flex items-center gap-1 transition ${
                                  sess.comment
                                    ? 'bg-[#ef5350]/15 border-[#ef5350]/45 text-[#ef5350]'
                                    : 'bg-[#232329] border-[#32323c] text-gray-300 hover:text-white'
                                }`}
                              >
                                <Info className="w-3 h-3" />
                                <span>{sess.comment ? 'Edit Comment' : 'Comment'}</span>
                              </button>
                            </div>
                          </div>

                          {/* Existing Session Comment Display */}
                          {sess.comment && !isEditingComment && (
                            <div className="ml-2 pl-3 border-l-2 border-[#ef5350]/50 text-xs text-gray-300">
                              {sess.comment}
                            </div>
                          )}

                          {/* Inline Session Comment Editor */}
                          {isEditingComment && (
                            <div className="flex items-center gap-2 pt-1">
                              <input
                                type="text"
                                autoFocus
                                value={sessionCommentDraft}
                                onChange={(e) => setSessionCommentDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    setSessions((prev) =>
                                      prev.map((item) =>
                                        item.id === sess.id
                                          ? { ...item, comment: sessionCommentDraft.trim() }
                                          : item
                                      )
                                    );
                                    setEditingSessionCommentId(null);
                                    showToast('Session comment saved');
                                  }
                                }}
                                placeholder="Write a comment about what you studied in this session..."
                                className="flex-1 px-3 py-1.5 rounded-lg bg-[#141417] border border-[#3c3c46] text-xs text-white focus:outline-none focus:border-[#ef5350]"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  setSessions((prev) =>
                                    prev.map((item) =>
                                      item.id === sess.id
                                        ? { ...item, comment: sessionCommentDraft.trim() }
                                        : item
                                    )
                                  );
                                  setEditingSessionCommentId(null);
                                  showToast('Session comment saved');
                                }}
                                className="px-3 py-1.5 rounded-lg bg-[#ef5350] text-xs font-medium text-white"
                              >
                                Save
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* DRAWING PAD MODAL ("Add drawing") */}
            {noteDrawingModalOpen && (
              <div
                onClick={() => setNoteDrawingModalOpen(false)}
                className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-md rounded-2xl bg-[#202124] border border-[#3c4043] p-5 space-y-4 shadow-2xl"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-white">Add drawing</h4>
                    <button
                      type="button"
                      onClick={() => {
                        const canvas = drawingCanvasRef.current;
                        if (canvas) {
                          const ctx = canvas.getContext('2d');
                          ctx.clearRect(0, 0, canvas.width, canvas.height);
                        }
                      }}
                      className="text-xs text-[#ef5350] hover:underline"
                    >
                      Clear
                    </button>
                  </div>

                  <canvas
                    ref={drawingCanvasRef}
                    width={400}
                    height={220}
                    onMouseDown={(e) => {
                      const canvas = drawingCanvasRef.current;
                      if (!canvas) return;
                      const rect = canvas.getBoundingClientRect();
                      const ctx = canvas.getContext('2d');
                      ctx.strokeStyle = '#ef5350';
                      ctx.lineWidth = 2.5;
                      ctx.lineCap = 'round';
                      ctx.beginPath();
                      ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
                      isDrawingRef.current = true;
                    }}
                    onMouseMove={(e) => {
                      if (!isDrawingRef.current) return;
                      const canvas = drawingCanvasRef.current;
                      if (!canvas) return;
                      const rect = canvas.getBoundingClientRect();
                      const ctx = canvas.getContext('2d');
                      ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
                      ctx.stroke();
                    }}
                    onMouseUp={() => {
                      isDrawingRef.current = false;
                    }}
                    onMouseLeave={() => {
                      isDrawingRef.current = false;
                    }}
                    className="w-full h-52 rounded-xl bg-[#141416] border border-[#34363b] cursor-crosshair"
                  />

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setNoteDrawingModalOpen(false)}
                      className="px-4 py-1.5 rounded-lg bg-[#2c2d31] text-xs text-gray-300"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const canvas = drawingCanvasRef.current;
                        if (canvas) {
                          const dataUrl = canvas.toDataURL('image/png');
                          pushNoteEdit({ drawingUrl: dataUrl });
                        }
                        setNoteDrawingModalOpen(false);
                      }}
                      className="px-5 py-1.5 rounded-lg bg-[#ef5350] text-xs font-semibold text-white"
                    >
                      Attach Drawing
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* NOTE VERSION HISTORY MODAL */}
            {noteVersionModalOpen && activeNoteEditor && (
              <div
                onClick={() => setNoteVersionModalOpen(false)}
                className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-sm rounded-2xl bg-[#202124] border border-[#3c4043] p-5 space-y-3 shadow-2xl"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-white">Version history</h4>
                    <button
                      type="button"
                      onClick={() => setNoteVersionModalOpen(false)}
                      className="text-gray-400 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {(activeNoteEditor.versions || []).length === 0 ? (
                    <p className="text-xs text-gray-400 py-4 text-center">
                      No earlier versions saved yet.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {activeNoteEditor.versions.map((ver, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-[#18181c] border border-[#2f3136] text-xs space-y-1"
                        >
                          <div className="text-[10px] text-[#ef5350] font-medium">
                            {ver.savedAt}
                          </div>
                          <div className="font-semibold text-gray-200">{ver.title}</div>
                          <div className="text-gray-400 truncate">{ver.content}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* LEARNING STREAK & DAILY MEDAL ACHIEVEMENTS MODAL */}
      {isAchievementsModalOpen && (() => {
        const monthShort = [
          'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
          'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
        ];
        const monthFull = [
          'January', 'February', 'March', 'April', 'May', 'June',
          'July', 'August', 'September', 'October', 'November', 'December',
        ];

        // Build 4-week rolling Sunday-Saturday calendar ending on current week
        const now = new Date();
        now.setHours(0, 0, 0, 0);
        const sunOffset = now.getDay(); // 0 = Sun ... 6 = Sat
        const currentWeekSun = new Date(now);
        currentWeekSun.setDate(now.getDate() - sunOffset);

        const formatYMDLocal = (dt) =>
          `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
            dt.getDate()
          ).padStart(2, '0')}`;

        const weeklyRows = [3, 2, 1, 0].map((weeksAgo) => {
          const wkStart = new Date(currentWeekSun);
          wkStart.setDate(currentWeekSun.getDate() - weeksAgo * 7);
          const wkEnd = new Date(wkStart);
          wkEnd.setDate(wkStart.getDate() + 6);

          const rowLabel =
            weeksAgo === 0
              ? 'This week'
              : wkStart.getMonth() === wkEnd.getMonth()
              ? `${monthShort[wkStart.getMonth()]} ${wkStart.getDate()} - ${wkEnd.getDate()}`
              : `${monthShort[wkStart.getMonth()]} ${wkStart.getDate()} - ${monthShort[wkEnd.getMonth()]} ${wkEnd.getDate()}`;

          const days = Array.from({ length: 7 }, (_, dIdx) => {
            const dObj = new Date(wkStart);
            dObj.setDate(wkStart.getDate() + dIdx);
            const dStr = formatYMDLocal(dObj);
            const mins = streakAndAchievements.dailyTotals[dStr] || 0;
            const medal = streakAndAchievements.medalByDate[dStr] || null;
            return {
              dateStr: dStr,
              dayNum: dObj.getDate(),
              isToday: dStr === todayStr,
              mins,
              medal,
            };
          });

          return { weeksAgo, rowLabel, days };
        });

        // Original Full Month Calendar Grid (matching image_b3204b.png)
        const firstDow = new Date(achCalYear, achCalMonth, 1).getDay();
        const daysInM = new Date(achCalYear, achCalMonth + 1, 0).getDate();
        const prevDays = new Date(achCalYear, achCalMonth, 0).getDate();
        const monthCells = [];
        for (let i = firstDow - 1; i >= 0; i--) {
          const pm = achCalMonth === 0 ? 11 : achCalMonth - 1;
          const py = achCalMonth === 0 ? achCalYear - 1 : achCalYear;
          const dStr = `${py}-${String(pm + 1).padStart(2, '0')}-${String(prevDays - i).padStart(2, '0')}`;
          monthCells.push({
            day: prevDays - i,
            dateStr: dStr,
            inMonth: false,
            mins: streakAndAchievements.dailyTotals[dStr] || 0,
            medal: streakAndAchievements.medalByDate[dStr] || null,
          });
        }
        for (let d = 1; d <= daysInM; d++) {
          const dStr = `${achCalYear}-${String(achCalMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          monthCells.push({
            day: d,
            dateStr: dStr,
            inMonth: true,
            mins: streakAndAchievements.dailyTotals[dStr] || 0,
            medal: streakAndAchievements.medalByDate[dStr] || null,
          });
        }
        while (monthCells.length < 42) {
          const d = monthCells.length - (firstDow + daysInM) + 1;
          const nm = achCalMonth === 11 ? 0 : achCalMonth + 1;
          const ny = achCalMonth === 11 ? achCalYear + 1 : achCalYear;
          const dStr = `${ny}-${String(nm + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          monthCells.push({
            day: d,
            dateStr: dStr,
            inMonth: false,
            mins: streakAndAchievements.dailyTotals[dStr] || 0,
            medal: streakAndAchievements.medalByDate[dStr] || null,
          });
        }

        const medalTiers = [
          {
            id: 'bronze',
            name: 'Bronze Medal',
            rule: '2h – 5h in a day',
            count: streakAndAchievements.bronzeCount,
            color: '#ef5350',
            bg: 'rgba(239, 83, 80, 0.14)',
          },
          {
            id: 'silver',
            name: 'Silver Medal',
            rule: '5h – 8h in a day',
            count: streakAndAchievements.silverCount,
            color: '#9ca3af',
            bg: 'rgba(156, 163, 175, 0.14)',
          },
          {
            id: 'gold',
            name: 'Gold Medal',
            rule: '8h – 12h in a day',
            count: streakAndAchievements.goldCount,
            color: '#eab308',
            bg: 'rgba(234, 179, 8, 0.14)',
          },
          {
            id: 'uranium',
            name: 'Uranium Medal',
            rule: '12h – 15h in a day',
            count: streakAndAchievements.uraniumCount,
            color: '#22c55e',
            bg: 'rgba(34, 197, 94, 0.14)',
          },
        ];

        return (
          <div
            onClick={() => setIsAchievementsModalOpen(false)}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl rounded-2xl bg-[#18181b] border border-[#2c2c34] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              {/* Modal Top Bar */}
              <div className="px-6 py-4 border-b border-[#25252b] flex items-center justify-between bg-[#1c1c20] shrink-0">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                    Learning streak
                  </h2>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Study <span className="text-gray-200 font-semibold">15 min</span> to achieve the daily goal
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAchievementsModalOpen(false)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
                {/* Streak Summary Card (CURRENT | LONGEST + Red Fireball Icon + SEE ALL ACHIEVEMENTS >) */}
                <div className="rounded-2xl bg-[#1e1e23] border border-[#2d2d36] p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-6 sm:gap-8">
                      <div>
                        <div className="text-[11px] font-semibold tracking-wider text-gray-400 uppercase">
                          CURRENT
                        </div>
                        <div className="text-2xl sm:text-3xl font-bold text-[#ef5350] mt-1 tabular-nums">
                          {streakAndAchievements.currentStreak}{' '}
                          {streakAndAchievements.currentStreak === 1 ? 'day' : 'days'}
                        </div>
                      </div>

                      <div className="h-10 w-[1px] bg-[#2e2e38]" />

                      <div>
                        <div className="text-[11px] font-semibold tracking-wider text-gray-400 uppercase">
                          LONGEST
                        </div>
                        <div className="text-2xl sm:text-3xl font-bold text-white mt-1 tabular-nums">
                          {streakAndAchievements.longestStreak}{' '}
                          {streakAndAchievements.longestStreak === 1 ? 'day' : 'days'}
                        </div>
                      </div>
                    </div>

                    {/* Overlapping Red Fireball & Longest Flame Badges */}
                    <div className="relative flex items-center pr-2">
                      <div className="w-12 h-12 rounded-full bg-[#ef5350]/20 border border-[#ef5350]/40 flex items-center justify-center">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                          <path
                            d="M12 2C12 2 17.5 6.8 17.5 13C17.5 16.59 14.81 19.5 11.5 19.5C8.19 19.5 5.5 16.59 5.5 13C5.5 10.7 6.65 8.55 8.2 7.1C8.1 8.6 8.85 9.8 9.9 10.2C9.6 7.4 10.6 4.4 12 2Z"
                            fill="#ef5350"
                          />
                          <path
                            d="M11.8 11.5C11.8 11.5 14.3 13.4 14.3 15.8C14.3 17.3 13.1 18.5 11.6 18.5C10.1 18.5 8.9 17.3 8.9 15.8C8.9 14.2 10.3 12.6 11.8 11.5Z"
                            fill="#fecaca"
                          />
                        </svg>
                      </div>
                      <div className="w-10 h-10 rounded-full bg-blue-500/20 border border-blue-400/40 flex items-center justify-center -ml-3 mt-4">
                        <Trophy className="w-4 h-4 text-blue-400" />
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#2a2a33] flex items-center justify-between">
                    <div className="flex items-center gap-1.5 bg-[#151518] p-1 rounded-lg border border-[#2a2a32]">
                      <button
                        type="button"
                        onClick={() => setAchievementCalView('weekly')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
                          achievementCalView === 'weekly'
                            ? 'bg-[#2a2a32] text-white'
                            : 'text-gray-400 hover:text-gray-200'
                        }`}
                      >
                        Weekly Circles
                      </button>
                      <button
                        type="button"
                        onClick={() => setAchievementCalView('monthly')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
                          achievementCalView === 'monthly'
                            ? 'bg-[#2a2a32] text-white'
                            : 'text-gray-400 hover:text-gray-200'
                        }`}
                      >
                        Original Calendar
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setAchievementCalView((prev) =>
                          prev === 'weekly' ? 'monthly' : 'weekly'
                        )
                      }
                      className="text-xs font-semibold tracking-wide text-gray-200 hover:text-[#ef5350] flex items-center gap-1 transition"
                    >
                      <span>SEE ALL ACHIEVEMENTS</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Calendar Section: Weekly Circles OR Original Month Calendar with Colored Achievement Circles */}
                <div className="rounded-2xl bg-[#1e1e23] border border-[#2d2d36] p-5">
                  {achievementCalView === 'weekly' ? (
                    <div className="space-y-4">
                      {/* Weekday Header: S M T W T F S */}
                      <div className="grid grid-cols-12 items-center text-center text-xs font-semibold text-gray-400">
                        <div className="col-span-4 text-left" />
                        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((dayLetter, idx) => (
                          <div
                            key={idx}
                            className={`col-span-1 ${
                              idx === new Date().getDay() ? 'text-white font-bold' : ''
                            }`}
                          >
                            {dayLetter}
                          </div>
                        ))}
                        <div className="col-span-1" />
                      </div>

                      {/* 4 Weekly Rows */}
                      {weeklyRows.map((row) => (
                        <div
                          key={row.rowLabel}
                          className="grid grid-cols-12 items-center text-center"
                        >
                          <div
                            className={`col-span-4 text-left text-xs ${
                              row.weeksAgo === 0
                                ? 'font-bold text-white'
                                : 'text-gray-400'
                            }`}
                          >
                            {row.rowLabel}
                          </div>

                          {row.days.map((d) => {
                            const medal = d.medal;
                            const has15m = d.mins >= 15;
                            return (
                              <div
                                key={d.dateStr}
                                className="col-span-1 flex items-center justify-center"
                              >
                                <div
                                  title={`${d.dateStr}: ${formatHoursMins(d.mins).text}${
                                    medal ? ` • ${medal.label} Medal (${medal.range})` : ''
                                  }`}
                                  style={{
                                    borderColor: medal
                                      ? medal.color
                                      : has15m
                                      ? '#52525b'
                                      : '#2f2f38',
                                    backgroundColor: medal
                                      ? medal.bg
                                      : has15m
                                      ? 'rgba(255,255,255,0.06)'
                                      : 'transparent',
                                  }}
                                  className="w-8 h-8 rounded-full border-2 flex items-center justify-center text-[11px] font-semibold transition"
                                >
                                  {medal ? (
                                    <span style={{ color: medal.color }}>{d.dayNum}</span>
                                  ) : (
                                    <span
                                      className={
                                        d.isToday
                                          ? 'text-[#ef5350] font-bold'
                                          : has15m
                                          ? 'text-gray-200'
                                          : 'text-gray-600'
                                      }
                                    >
                                      {d.dayNum}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                          <div className="col-span-1" />
                        </div>
                      ))}
                    </div>
                  ) : (
                    /* Original Monthly Calendar (matching image_b3204b.png) with Achievement Circles */
                    <div className="space-y-4">
                      <div className="flex items-center justify-between px-2">
                        <button
                          type="button"
                          onClick={() =>
                            achCalMonth === 0
                              ? (setAchCalYear((y) => y - 1), setAchCalMonth(11))
                              : setAchCalMonth((m) => m - 1)
                          }
                          className="p-1.5 rounded-lg hover:bg-white/10 text-gray-300"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="text-sm font-semibold text-white">
                          {monthFull[achCalMonth]} {achCalYear}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            achCalMonth === 11
                              ? (setAchCalYear((y) => y + 1), setAchCalMonth(0))
                              : setAchCalMonth((m) => m + 1)
                          }
                          className="p-1.5 rounded-lg hover:bg-white/10 text-gray-300"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-7 text-center text-xs text-gray-500 font-medium">
                        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                          <div key={d}>{d}</div>
                        ))}
                      </div>

                      <div className="grid grid-cols-7 gap-y-2 text-center text-xs">
                        {monthCells.map((c, idx) => {
                          const isTodayCell = c.dateStr === todayStr;
                          const medal = c.medal;
                          const has15m = c.mins >= 15;
                          return (
                            <div
                              key={`${c.dateStr}-${idx}`}
                              className="flex items-center justify-center py-0.5"
                            >
                              <div
                                title={`${c.dateStr}: ${formatHoursMins(c.mins).text}${
                                  medal ? ` • ${medal.label} Medal (${medal.range})` : ''
                                }`}
                                style={{
                                  borderColor:
                                    medal && c.inMonth
                                      ? medal.color
                                      : has15m && c.inMonth
                                      ? '#52525b'
                                      : 'transparent',
                                  backgroundColor:
                                    medal && c.inMonth
                                      ? medal.bg
                                      : has15m && c.inMonth
                                      ? 'rgba(255,255,255,0.06)'
                                      : 'transparent',
                                }}
                                className="w-8 h-8 rounded-full border-2 flex items-center justify-center font-medium transition"
                              >
                                <span
                                  style={{
                                    color:
                                      medal && c.inMonth
                                        ? medal.color
                                        : !c.inMonth
                                        ? '#52525b'
                                        : isTodayCell
                                        ? '#ef5350'
                                        : '#e4e4e7',
                                  }}
                                >
                                  {c.day}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* TOTAL STREAK CARD FOR EACH TYPE (Bronze, Silver, Gold, Uranium) */}
                <div className="rounded-2xl bg-[#1e1e23] border border-[#2d2d36] p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#ef5350]" />
                      <h3 className="text-sm font-semibold text-white">
                        Total Card Collection &amp; Streak by Type
                      </h3>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-[#282830] border border-[#363642] text-[11px] font-semibold text-white tabular-nums">
                      Total Collection: {streakAndAchievements.totalMedals} Medals
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {streakAndAchievements.perTypeStreaks.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl bg-[#16161a] border border-[#292932] p-4 flex flex-col justify-between space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className="text-xs sm:text-sm font-semibold"
                            style={{ color: item.color }}
                          >
                            {item.label}
                          </span>
                          <span
                            style={{
                              borderColor: `${item.color}55`,
                              backgroundColor: `${item.color}18`,
                              color: item.color,
                            }}
                            className="text-[11px] font-bold px-2.5 py-0.5 rounded-full border tabular-nums"
                          >
                            Total: {item.totalCollected}
                          </span>
                        </div>
                        <div className="flex items-center justify-between pt-1.5 border-t border-[#24242c] text-xs">
                          <div>
                            <span className="text-gray-500 text-[10px] block">Current</span>
                            <span className="font-bold text-white tabular-nums">
                              {item.currentStreak} {item.currentStreak === 1 ? 'day' : 'days'}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-gray-500 text-[10px] block">Best Streak</span>
                            <span
                              className="font-bold tabular-nums"
                              style={{ color: item.color }}
                            >
                              {item.bestStreak} {item.bestStreak === 1 ? 'day' : 'days'}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* TOTAL TIME COMPLETED CARD WITH BACKWARD & FORWARD NAVIGATION */}
                <div className="rounded-2xl bg-[#161619] border border-[#2b2b34] p-5">
                  <div className="flex items-center justify-between mb-4">
                    <button
                      type="button"
                      onClick={() => setTimesCompletedOffset((prev) => prev + 1)}
                      title="Previous Period"
                      className="w-8 h-8 rounded-lg bg-[#232329] hover:bg-[#2e2e36] flex items-center justify-center text-gray-300 hover:text-white transition"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    <div className="flex flex-col items-center">
                      <span className="px-4 py-1.5 rounded-xl bg-[#232329] text-xs sm:text-sm font-medium text-gray-100">
                        Total time completed
                      </span>
                      {timesCompletedOffset > 0 && (
                        <button
                          type="button"
                          onClick={() => setTimesCompletedOffset(0)}
                          className="text-[10px] text-[#ef5350] hover:underline mt-1"
                        >
                          Back to Current
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={timesCompletedOffset <= 0}
                      onClick={() =>
                        setTimesCompletedOffset((prev) => Math.max(0, prev - 1))
                      }
                      title="Next Period"
                      className="w-8 h-8 rounded-lg bg-[#232329] hover:bg-[#2e2e36] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center text-gray-300 hover:text-white transition"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="divide-y divide-[#25252d] border-t border-b border-[#25252d] text-xs sm:text-sm">
                    {[
                      {
                        label: streakAndAchievements.timesCompletedWeekLabel,
                        mins: streakAndAchievements.timesCompletedThisWeekMins,
                        days: streakAndAchievements.timesCompletedThisWeek,
                      },
                      {
                        label: streakAndAchievements.timesCompletedMonthLabel,
                        mins: streakAndAchievements.timesCompletedThisMonthMins,
                        days: streakAndAchievements.timesCompletedThisMonth,
                      },
                      {
                        label: streakAndAchievements.timesCompletedYearLabel,
                        mins: streakAndAchievements.timesCompletedThisYearMins,
                        days: streakAndAchievements.timesCompletedThisYear,
                      },
                      {
                        label: 'All',
                        mins: streakAndAchievements.timesCompletedAllMins,
                        days: streakAndAchievements.timesCompletedAll,
                      },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between py-3 px-1"
                      >
                        <span className="text-gray-300">{row.label}</span>
                        <div className="flex items-center gap-2.5 tabular-nums">
                          <span className="text-xs text-gray-400">
                            ({row.days} {row.days === 1 ? 'day' : 'days'})
                          </span>
                          <span className="font-semibold text-white">
                            {formatHoursMins(row.mins).text}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* STREAK CHALLENGE BADGE CARD WITH PARTICULAR MEDAL TOTAL COLLECTION */}
                <div className="rounded-2xl bg-[#161619] border border-[#2b2b34] p-5">
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-7 h-7 rounded-full bg-[#ef5350]/15 flex items-center justify-center text-[#ef5350]">
                      <Trophy className="w-4 h-4" />
                    </div>
                    <span className="px-4 py-1.5 rounded-xl bg-[#232329] text-xs sm:text-sm font-medium text-gray-200">
                      Streak challenge
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-[#232329] text-[11px] font-semibold text-[#ef5350] tabular-nums">
                      Total: {streakAndAchievements.totalStreakMedalsCollected}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 overflow-x-auto pb-2">
                    {streakAndAchievements.challengeMilestones.map((daysTarget) => {
                      const particularMedalTotal =
                        streakAndAchievements.challengeCollectionCounts[daysTarget] || 0;
                      const unlocked =
                        streakAndAchievements.longestStreak >= daysTarget ||
                        particularMedalTotal > 0;
                      const nextTarget =
                        streakAndAchievements.challengeMilestones.find(
                          (m) => m > daysTarget
                        ) || 365;
                      return (
                        <button
                          key={daysTarget}
                          type="button"
                          onClick={() => {
                            if (unlocked) {
                              setStreakCelebrationData({
                                streakDays: daysTarget,
                                nextAward: nextTarget,
                              });
                              soundEngine.playAlarm(settings.focusAlarm || 'Alien Fanfare');
                            } else {
                              showToast(
                                `Reach a ${daysTarget}-day continuous study streak (≥15m/day) to unlock!`
                              );
                            }
                          }}
                          className="flex flex-col items-center shrink-0 group"
                        >
                          <div
                            className={`relative w-16 h-20 rounded-2xl flex items-center justify-center border transition ${
                              unlocked
                                ? 'bg-[#261b1e] border-[#ef5350]/45 shadow-lg group-hover:scale-105'
                                : 'bg-[#202025] border-[#2c2c35] opacity-80'
                            }`}
                          >
                            {/* Particular Medal Total Collection Pill */}
                            <span
                              className={`absolute top-1.5 right-1.5 px-1.5 py-0.2 rounded-full text-[9px] font-bold tabular-nums ${
                                particularMedalTotal > 0
                                  ? 'bg-[#ef5350] text-white'
                                  : 'bg-[#2b2b33] text-gray-400'
                              }`}
                            >
                              ×{particularMedalTotal}
                            </span>

                            {unlocked ? (
                              /* Unlocked Coral/Red Star Ribbon Medal */
                              <svg width="38" height="44" viewBox="0 0 48 56" fill="none">
                                <path d="M16 32L12 52L24 45L36 52L32 32H16Z" fill="#3b82f6" />
                                <circle cx="24" cy="22" r="16" fill="#ef5350" />
                                <circle cx="24" cy="22" r="12" fill="#f87171" />
                                <path
                                  d="M24 14L26.3 18.8L31.6 19.5L27.8 23.2L28.7 28.5L24 26L19.3 28.5L20.2 23.2L16.4 19.5L21.7 18.8L24 14Z"
                                  fill="#fee2e2"
                                />
                              </svg>
                            ) : (
                              /* Locked Dark Gray Padlock Ribbon Medal */
                              <svg width="38" height="44" viewBox="0 0 48 56" fill="none">
                                <path d="M16 32L12 52L24 45L36 52L32 32H16Z" fill="#3f3f46" />
                                <circle cx="24" cy="22" r="16" fill="#52525b" />
                                <circle cx="24" cy="22" r="12" fill="#3f3f46" />
                                <rect x="19" y="21" width="10" height="8" rx="2" fill="#71717a" />
                                <path
                                  d="M21 21V18.5C21 16.8 22.3 15.5 24 15.5C25.7 15.5 27 16.8 27 18.5V21"
                                  stroke="#71717a"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                />
                              </svg>
                            )}
                          </div>
                          <span
                            className={`text-[11px] mt-2 font-medium ${
                              unlocked ? 'text-gray-200' : 'text-gray-400'
                            }`}
                          >
                            {daysTarget} {daysTarget === 1 ? 'day' : 'days'}
                          </span>
                          <span className="text-[9px] text-gray-500 tabular-nums">
                            Collected: {particularMedalTotal}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* "WELL DONE!" STREAK MILESTONE CELEBRATION MODAL (Matching Screenshot 1) */}
      {streakCelebrationData && (
        <div
          onClick={() => setStreakCelebrationData(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-3xl bg-[#18181b] border border-[#2d2d36] overflow-hidden shadow-2xl text-center relative"
          >
            {/* Header */}
            <div className="py-4 border-b border-[#25252b] text-sm font-semibold text-gray-200">
              Well done!
            </div>

            {/* Confetti + Medal Artwork + Username + New Best Streak */}
            <div className="relative py-7 px-6 flex flex-col items-center overflow-hidden">
              {/* Confetti Particles */}
              <div className="pointer-events-none absolute inset-0">
                <span className="absolute top-5 left-8 w-2 h-2 bg-[#ef5350] rotate-12 rounded-[1px]" />
                <span className="absolute top-8 right-10 w-2.5 h-1.5 bg-[#f87171] -rotate-45 rounded-[1px]" />
                <span className="absolute top-16 left-5 w-1.5 h-2.5 bg-[#fca5a5] rotate-45 rounded-[1px]" />
                <span className="absolute top-20 right-7 w-2 h-2 bg-[#ef5350] rotate-12 rounded-[1px]" />
                <span className="absolute bottom-14 left-10 w-2 h-1.5 bg-[#f87171] -rotate-12 rounded-[1px]" />
                <span className="absolute bottom-16 right-12 w-1.5 h-2 bg-[#fca5a5] rotate-45 rounded-[1px]" />
              </div>

              {/* Striped Circular Backdrop + Red Star Ribbon Medal */}
              <div className="w-28 h-28 rounded-full bg-[#222227] border border-[#2e2e36] flex items-center justify-center mb-4 shadow-inner">
                <svg width="64" height="74" viewBox="0 0 48 56" fill="none">
                  <path d="M16 32L12 52L24 45L36 52L32 32H16Z" fill="#3b82f6" />
                  <circle cx="24" cy="22" r="16" fill="#ef5350" />
                  <circle cx="24" cy="22" r="12.5" fill="#f87171" />
                  <path
                    d="M24 13.5L26.5 18.6L32.1 19.4L28 23.3L29 28.9L24 26.2L19 28.9L20 23.3L15.9 19.4L21.5 18.6L24 13.5Z"
                    fill="#fee2e2"
                  />
                </svg>
              </div>

              <div className="text-sm font-semibold text-[#ef5350] mb-1">
                {settings.username}
              </div>
              <div className="text-xs text-gray-400">New best streak</div>
              <div className="text-xl font-bold text-[#ef5350] mt-1 tabular-nums">
                {streakCelebrationData.streakDays}{' '}
                {streakCelebrationData.streakDays === 1 ? 'day' : 'days'}
              </div>
            </div>

            {/* Next Award Row */}
            <div className="py-3 border-t border-[#25252b] text-xs text-gray-400">
              Next Award: {streakCelebrationData.nextAward} days
            </div>

            {/* SHARE Button */}
            <button
              type="button"
              onClick={() => {
                const shareText = `${settings.username} achieved a ${streakCelebrationData.streakDays}-day study streak on Focus Pro Personal Edition!`;
                navigator.clipboard?.writeText(shareText).catch(() => {});
                showToast('Streak achievement copied to clipboard!');
              }}
              className="w-full py-3.5 border-t border-[#25252b] text-xs font-bold tracking-wider text-[#ef5350] hover:bg-white/5 transition"
            >
              SHARE
            </button>

            {/* CLOSE Button */}
            <button
              type="button"
              onClick={() => setStreakCelebrationData(null)}
              className="w-full py-3.5 border-t border-[#25252b] text-xs font-bold tracking-wider text-gray-400 hover:text-white hover:bg-white/5 transition"
            >
              CLOSE
            </button>
          </div>
        </div>
      )}

      {/* Focus Pro Personal Edition Online Update Popup */}
      {availableUpdate && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#18181b] border border-[#383842] shadow-2xl p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-11 h-11 rounded-xl bg-blue-500/15 flex items-center justify-center">
                <RefreshCw className="w-5 h-5 text-blue-400" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">Update Available!</h2>
                <p className="text-xs text-gray-400">A new Focus Pro Personal Edition version is ready.</p>
              </div>
            </div>

            <div className="rounded-xl bg-[#222228] p-3 mb-4">
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Current version</span>
                <span className="text-gray-200">{availableUpdate.currentVersion}</span>
              </div>
              <div className="flex justify-between text-sm mt-2">
                <span className="text-gray-400">Latest version</span>
                <span className="text-blue-400 font-semibold">{availableUpdate.versionName}</span>
              </div>
            </div>

            {availableUpdate.releaseNotes && (
              <div className="mb-4">
                <p className="text-xs font-semibold text-gray-300 mb-2">WHAT'S NEW</p>
                <p className="text-sm text-gray-400 whitespace-pre-line">
                  {availableUpdate.releaseNotes}
                </p>
              </div>
            )}

            {(updateBusy || updateProgress > 0) && (
              <div className="mb-4 rounded-xl bg-[#222228] p-3.5 border border-[#2e2e38]">
                <div className="flex justify-between text-xs text-gray-300 font-medium mb-2">
                  <span>
                    {updateStatus === 'verifying' || updateProgress >= 100
                      ? 'Verifying package integrity...'
                      : 'Downloading update...'}
                  </span>
                  <span className="text-blue-400 font-semibold">{updateProgress}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#33333b] overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all duration-300 ease-out"
                    style={{ width: `${updateProgress}%` }}
                  />
                </div>
                <div className="flex justify-between items-center text-[11px] text-gray-400 mt-2">
                  <span>
                    {updateStatus === 'verifying' || updateProgress >= 100
                      ? 'Checking SHA-256 digital signature...'
                      : updateDownloadedBytes > 0 && updateTotalBytes > 0
                      ? `${(updateDownloadedBytes / (1024 * 1024)).toFixed(1)} MB / ${(updateTotalBytes / (1024 * 1024)).toFixed(1)} MB`
                      : `Downloading... ${updateProgress}%`}
                  </span>
                  {updateTotalBytes > 0 && updateDownloadedBytes > 0 && (
                    <span className="text-gray-500 font-mono text-[10px]">
                      {Math.round((updateDownloadedBytes / updateTotalBytes) * 100)}%
                    </span>
                  )}
                </div>
              </div>
            )}

            {updateStatus === 'complete' && updateMessage && (
              <div className="mb-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <p className="text-xs text-emerald-300">{updateMessage}</p>
              </div>
            )}

            {updateError && (
              <div className="mb-4 rounded-xl bg-red-500/10 border border-red-500/20 p-3 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <div className="text-xs text-red-300 space-y-1">
                  <p className="font-semibold">Update encountered an issue</p>
                  <p className="text-red-300/90">{updateError}</p>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={updateBusy}
              onClick={async () => {
                if(timerStatusRef.current!=='idle'){
                  setUpdateError('Finish or stop your current focus session before installing an update.');
                  setUpdateStatus('error');return;
                }
                try{saveRecovery(localStorage,userStorageKey('ftd_before_update_v3'),syncSnapshot);}
                catch{setUpdateError('Update blocked: local recovery copy could not be saved.');setUpdateStatus('error');return;}
                setUpdateBusy(true);
                setUpdateProgress(0);
                setUpdateStatus('downloading');
                setUpdateError('');
                setUpdateMessage('');

                try {
                  const result = await downloadAndInstallUpdate(availableUpdate);

                  if (result?.permissionRequired) {
                    setUpdateStatus('error');
                    setUpdateError('Android requires "Install unknown apps" permission for Focus Pro Personal Edition. Please enable it in Settings, then tap Retry.');
                  } else if (result?.manual) {
                    setUpdateStatus('idle');
                    setUpdateMessage('Release page opened. Download the correct portable version manually.');
                  } else if (result?.reloading) {
                    setUpdateStatus('complete');
                    setUpdateMessage('Reloading the latest web deployment...');
                  } else if (result?.started) {
                    setUpdateStatus('complete');
                    setUpdateMessage('Update downloaded and verified. Restarting Focus Pro Personal Edition to finish update...');
                  } else if (result?.downloaded) {
                    setUpdateStatus('complete');
                    setUpdateMessage('Update downloaded and verified. Follow the on-screen installer to finish updating.');
                  } else {
                    throw Error('No installer was started.');
                  }
                } catch (error) {
                  setUpdateStatus('error');
                  setUpdateError(error?.message || 'Update failed. Please check network connection and try again.');
                } finally {
                  setUpdateBusy(false);
                }
              }}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition"
            >
              {updateBusy ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Downloading... ({updateProgress}%)</span>
                </>
              ) : updateStatus === 'error' ? (
                <>
                  <RotateCcw className="w-4 h-4" />
                  <span>Retry Download & Install</span>
                </>
              ) : updateStatus === 'complete' ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Update In Progress...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>{availableUpdate.kind==='web'?'Reload to Update':availableUpdate.kind==='manual'?'Open Release Page':'Download & Install Update'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={updateBusy}
              onClick={() => {
                setAvailableUpdate(null);
                setUpdateStatus('idle');
                setUpdateError('');
                setUpdateMessage('');
                setUpdateProgress(0);
              }}
              className="w-full py-2.5 mt-2 rounded-xl text-gray-400 hover:text-white text-sm disabled:opacity-50 transition"
            >
              Remind Me Later
            </button>
          </div>
        </div>
      )}
      {/* Non-intrusive Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-20 right-6 z-50 px-4 py-2.5 rounded-xl bg-[#242429] border border-[#383842] text-xs text-white shadow-2xl">
          {toastMsg}
        </div>
      )}
    </div>
  );
}







