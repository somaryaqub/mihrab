import React, { useState, useEffect, useRef } from 'react';
import { Moon, Sun } from 'lucide-react';
import { PrayerTimes, Coordinates, CalculationMethod, HighLatitudeRule } from 'adhan';
import { toHijri } from 'hijri-converter';
import { formatInTimeZone } from 'date-fns-tz';
import { parse } from 'date-fns';

const TIMEZONE = 'America/Edmonton';

const PRAYER_CONFIG = {
  coordinates: new Coordinates(53.5461, -113.4938),
  method: CalculationMethod.NorthAmerica(),
  highLatitudeRule: HighLatitudeRule.SeventhOfTheNight
};

interface PrayerTime {
  name: string;
  time: string;
  actualTime: Date;
  icon?: React.ReactNode;
  theme?: {
    gradient: string;
    cssVar: string;
  };
}

const PRAYER_THEMES = {
  fajr: {
    gradient: 'bg-gradient-to-br from-indigo-900 via-purple-900 to-slate-900',
    cssVar: 'var(--fajr-background)'
  },
  sunrise: {
    gradient: 'bg-gradient-to-br from-orange-400 via-amber-300 to-yellow-200',
    cssVar: 'var(--sunrise-background)'
  },
  dhuhr: {
    gradient: 'bg-gradient-to-br from-sky-400 via-blue-300 to-cyan-200',
    cssVar: 'var(--dhuhr-background)'
  },
  asr: {
    gradient: 'bg-gradient-to-br from-amber-500 via-orange-400 to-yellow-300',
    cssVar: 'var(--asr-background)'
  },
  maghrib: {
    gradient: 'bg-gradient-to-br from-rose-600 via-pink-500 to-orange-400',
    cssVar: 'var(--maghrib-background)'
  },
  isha: {
    gradient: 'bg-gradient-to-br from-slate-900 via-purple-900 to-slate-800',
    cssVar: 'var(--isha-background)'
  },
  tahajjud: {
    gradient: 'bg-gradient-to-br from-slate-900 via-purple-900 to-slate-800',
    cssVar: 'var(--tahajjud-background)'
  },
  jummah: {
    gradient: 'bg-gradient-to-br from-sky-400 via-blue-300 to-cyan-200',
    cssVar: 'var(--dhuhr-background)'
  }
};

const HIJRI_MONTHS = [
  'Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani',
  'Jumada al-Awwal', 'Jumada al-Thani', 'Rajab', 'Sha\'ban',
  'Ramadan', 'Shawwal', 'Dhu al-Qi\'dah', 'Dhu al-Hijjah'
];

function getHijriDate(date: Date, maghribTime: Date | null) {
  try {
    const edmontonTime = formatInTimeZone(date, TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
    const adjustedDate = parse(edmontonTime, 'yyyy-MM-dd HH:mm:ss', new Date());
    
    if (maghribTime && date >= maghribTime) {
      adjustedDate.setDate(adjustedDate.getDate() + 1);
    }
    
    const year = adjustedDate.getFullYear();
    const month = adjustedDate.getMonth() + 1;
    const day = adjustedDate.getDate();
    return toHijri(year, month, day);
  } catch (error) {
    console.error('Error converting to Hijri date:', error);
    return { hd: 1, hm: 1, hy: 1444 };
  }
}

function calculateTimePosition(timeStr: string): number {
  const [time, period] = timeStr.split(' ');
  const [hours, minutes] = time.split(':').map(Number);
  
  let hour24 = hours;
  if (period === 'pm' && hours !== 12) {
    hour24 += 12;
  } else if (period === 'am' && hours === 12) {
    hour24 = 0;
  }

  const totalMinutes = (hour24 * 60) + minutes;
  return 100 - ((totalMinutes / (24 * 60)) * 100);
}

function calculateCurrentTimePosition(date: Date): number {
  if (!date || !(date instanceof Date)) {
    console.error('Invalid date provided to calculateCurrentTimePosition');
    return 0;
  }

  const timeStr = formatInTimeZone(date, TIMEZONE, 'hh:mm aa').toLowerCase();
  return calculateTimePosition(timeStr);
}

function isFriday(date: Date) {
  const edmontonTime = formatInTimeZone(date, TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
  const adjustedDate = parse(edmontonTime, 'yyyy-MM-dd HH:mm:ss', new Date());
  return adjustedDate.getDay() === 5;
}

function isDST(date: Date) {
  const edmontonTime = formatInTimeZone(date, TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
  const adjustedDate = parse(edmontonTime, 'yyyy-MM-dd HH:mm:ss', new Date());
  const jan = new Date(adjustedDate.getFullYear(), 0, 1).getTimezoneOffset();
  const jul = new Date(adjustedDate.getFullYear(), 6, 1).getTimezoneOffset();
  return Math.max(jan, jul) !== adjustedDate.getTimezoneOffset();
}

function isTahajjudTime(date: Date, fajrTime: Date) {
  const threeHoursBeforeFajr = new Date(fajrTime);
  threeHoursBeforeFajr.setHours(fajrTime.getHours() - 3);
  return date >= threeHoursBeforeFajr && date < fajrTime;
}

function getPrayerTimeLabel(hour: number, prayerTimes: PrayerTime[], currentPrayer: string, currentTime: Date, showPast: boolean) {
  const prayersInHour = prayerTimes.filter(p => {
    const [timeStr, period] = p.time.split(' ');
    const [prayerHour] = timeStr.split(':').map(Number);
    let adjustedHour = prayerHour;
    
    if (period === 'pm' && prayerHour !== 12) {
      adjustedHour += 12;
    } else if (period === 'am' && prayerHour === 12) {
      adjustedHour = 0;
    }
    
    return adjustedHour === hour;
  });

  if (prayersInHour.length > 0) {
    return prayersInHour.map(prayer => {
      const isCurrentPrayer = prayer.name.toLowerCase() === currentPrayer.toLowerCase();
      const timePosition = calculateTimePosition(prayer.time);
      const [timeStr] = prayer.time.split(' ');

      if (isCurrentPrayer) {
        return showPast ? null : (
          <div 
            key={prayer.name} 
            className="prayer-time-entry"
            style={{ top: `${timePosition}%` }}
          >
            <div className="prayer-current-highlight">
              <div className="flex flex-col leading-[1.1] text-right">
                <span className="prayer-current-name flex items-center gap-1 justify-end">
                  {prayer.name === 'Sunrise' ? <Sun size={16} className="text-white" /> : 
                   prayer.name === 'Tahajjud' ? <Moon size={16} className="text-white" /> : 
                   prayer.name}
                </span>
                <span className="prayer-current-time">
                  {timeStr}
                </span>
              </div>
            </div>
          </div>
        );
      }

      const isPastPrayer = calculateTimePosition(formatInTimeZone(currentTime, TIMEZONE, 'hh:mm aa').toLowerCase()) > timePosition;
      if (isPastPrayer !== showPast) {
        return null;
      }

      return (
        <div 
          key={prayer.name} 
          className="prayer-time-entry"
          style={{ top: `${timePosition}%` }}
        >
          <div className={`flex flex-col leading-[1.1] ${isPastPrayer ? 'text-left' : 'text-right'}`}>
            <span className={`${isPastPrayer ? 'prayer-past-name' : 'prayer-future-name'} flex items-center gap-1 ${isPastPrayer ? 'justify-start' : 'justify-end'}`}>
              {prayer.name === 'Sunrise' ? <Sun size={16} className="text-white/90" /> : 
               prayer.name === 'Tahajjud' ? <Moon size={16} className="text-white/90" /> : 
               prayer.name}
            </span>
            <span className={isPastPrayer ? 'prayer-past-time' : 'prayer-future-time'}>
              {timeStr}
            </span>
          </div>
        </div>
      );
    });
  }
  
  return null;
}

function App() {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [showTestControls, setShowTestControls] = useState(false);
  const [testDate, setTestDate] = useState(
    formatInTimeZone(new Date(), TIMEZONE, 'yyyy-MM-dd')
  );
  const [testTime, setTestTime] = useState(
    formatInTimeZone(new Date(), TIMEZONE, 'HH:mm')
  );
  const [showWarning, setShowWarning] = useState(false);
  const [warningDismissed, setWarningDismissed] = useState(false);
  const lastDateRef = useRef<string>(formatInTimeZone(new Date(), TIMEZONE, 'yyyy-MM-dd'));
  const [previousPrayer, setPreviousPrayer] = useState<string | null>(null);

  useEffect(() => {
    if (!showTestControls) {
      const timer = setInterval(() => {
        const newTime = new Date();
        setCurrentTime(newTime);
        
        // Only check for date change once per minute
        const currentDate = formatInTimeZone(newTime, TIMEZONE, 'yyyy-MM-dd');
        if (currentDate !== lastDateRef.current) {
          lastDateRef.current = currentDate;
          window.location.reload();
        }
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [showTestControls]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === 'T') {
        e.preventDefault();
        setShowTestControls(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const getPrayerTimes = (date: Date) => {
    const params = PRAYER_CONFIG.method;
    params.highLatitudeRule = PRAYER_CONFIG.highLatitudeRule;
    
    const edmontonTime = formatInTimeZone(date, TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
    const dateForCalculation = parse(edmontonTime, 'yyyy-MM-dd HH:mm:ss', new Date());
    dateForCalculation.setHours(0, 0, 0, 0);
    
    const prayerTimes = new PrayerTimes(PRAYER_CONFIG.coordinates, dateForCalculation, params);

    const formatTime = (date: Date) => {
      return formatInTimeZone(date, TIMEZONE, 'hh:mm aa').toLowerCase();
    };

    let times = [
      { name: 'Fajr', time: formatTime(prayerTimes.fajr), actualTime: prayerTimes.fajr, theme: PRAYER_THEMES.fajr },
      { name: 'Sunrise', time: formatTime(prayerTimes.sunrise), actualTime: prayerTimes.sunrise, icon: <Sun size={16} className="text-amber-500" />, theme: PRAYER_THEMES.sunrise }
    ];

    if (isFriday(date)) {
      const jummahTime = isDST(date) ? '02:00 pm' : '01:00 pm';
      const jummahDate = new Date(dateForCalculation);
      const [hours, minutes] = jummahTime.split(' ')[0].split(':').map(Number);
      jummahDate.setHours(jummahTime.includes('pm') && hours !== 12 ? hours + 12 : hours, minutes);
      times.push({ name: 'Jummah', time: jummahTime, actualTime: jummahDate, theme: PRAYER_THEMES.jummah });
    } else {
      times.push({ name: 'Dhuhr', time: formatTime(prayerTimes.dhuhr), actualTime: prayerTimes.dhuhr, theme: PRAYER_THEMES.dhuhr });
    }

    times = [
      ...times,
      { name: 'Asr', time: formatTime(prayerTimes.asr), actualTime: prayerTimes.asr, theme: PRAYER_THEMES.asr },
      { name: 'Maghrib', time: formatTime(prayerTimes.maghrib), actualTime: prayerTimes.maghrib, theme: PRAYER_THEMES.maghrib },
      { name: 'Isha', time: formatTime(prayerTimes.isha), actualTime: prayerTimes.isha, theme: PRAYER_THEMES.isha }
    ];

    if (isTahajjudTime(date, prayerTimes.fajr)) {
      const tahajjudTime = new Date(prayerTimes.fajr);
      tahajjudTime.setHours(tahajjudTime.getHours() - 3);
      times.push({
        name: 'Tahajjud',
        time: formatTime(tahajjudTime),
        actualTime: tahajjudTime,
        icon: <Moon size={16} className="text-white/90" />,
        theme: PRAYER_THEMES.tahajjud
      });
    }

    return {
      prayers: times,
      rawTimes: {
        fajr: prayerTimes.fajr,
        sunrise: prayerTimes.sunrise,
        dhuhr: prayerTimes.dhuhr,
        maghrib: prayerTimes.maghrib
      }
    };
  };

  const getCurrentPrayer = (prayers: PrayerTime[], time: Date) => {
    // Sort prayers by their actual time
    const sortedPrayers = [...prayers].sort((a, b) => a.actualTime.getTime() - b.actualTime.getTime());
    
    // Find the current prayer period
    for (let i = 0; i < sortedPrayers.length; i++) {
      const currentPrayerTime = sortedPrayers[i].actualTime;
      const nextPrayerTime = i < sortedPrayers.length - 1 ? sortedPrayers[i + 1].actualTime : null;
      
      // If we're before the first prayer, it's the last prayer of the previous day
      if (i === 0 && time < currentPrayerTime) {
        return sortedPrayers[sortedPrayers.length - 1];
      }
      
      // If we're between this prayer and the next (or after the last prayer)
      if (time >= currentPrayerTime && (nextPrayerTime === null || time < nextPrayerTime)) {
        return sortedPrayers[i];
      }
    }
    
    // Fallback to the last prayer
    return sortedPrayers[sortedPrayers.length - 1];
  };

  const displayTime = showTestControls ? 
    (() => {
      const [hours, minutes] = testTime.split(':').map(Number);
      const testDateTime = new Date(testDate);
      testDateTime.setHours(hours, minutes, 0, 0);
      return testDateTime;
    })() : 
    currentTime;

  const { prayers: prayerTimes, rawTimes } = getPrayerTimes(displayTime);
  const hijriDate = getHijriDate(displayTime, rawTimes.maghrib);
  const currentPrayer = getCurrentPrayer(prayerTimes, displayTime);

  useEffect(() => {
    if (currentPrayer.name !== previousPrayer) {
      setPreviousPrayer(currentPrayer.name);
    }
  }, [currentPrayer.name, previousPrayer]);

  useEffect(() => {
    const checkWarningTime = () => {
      const currentMs = displayTime.getTime();
      const warningPrayers = [
        { name: 'Sunrise', time: rawTimes.sunrise },
        { name: 'Dhuhr', time: rawTimes.dhuhr },
        { name: 'Maghrib', time: rawTimes.maghrib }
      ];

      for (const prayer of warningPrayers) {
        const prayerMs = prayer.time.getTime();
        const diffMs = prayerMs - currentMs;
        const diffMinutes = diffMs / (1000 * 60);

        if (diffMinutes > 0 && diffMinutes <= 15) {
          setShowWarning(true);
          setWarningDismissed(false);
          return;
        }
      }

      if (showWarning) {
        setWarningDismissed(true);
        setTimeout(() => setShowWarning(false), 1000);
      }
    };

    checkWarningTime();
  }, [displayTime, rawTimes, showWarning]);

  const timePosition = calculateCurrentTimePosition(displayTime);

  const timeMarkers = [];
  for (let hour = 23; hour >= 0; hour--) {
    const displayHour = hour === 0 ? '12' : hour > 12 ? String(hour - 12) : String(hour);
    const isKeyHour = [3, 6, 9, 12, 15, 18, 21].includes(hour);
    
    timeMarkers.push(
      <div key={hour} className="time-marker">
        <div className="prayer-time-container past">
          {getPrayerTimeLabel(hour, prayerTimes, currentPrayer.name, displayTime, true)}
        </div>
        <div className="prayer-time-container current">
          {getPrayerTimeLabel(hour, prayerTimes, currentPrayer.name, displayTime, false)}
        </div>
        <div className="hour-marker-container">
          <div className="hour-indicator">
            {isKeyHour ? displayHour : '-'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="prayer-app">
      {previousPrayer && (
        <div
          className="background-transition"
          style={{
            backgroundImage: PRAYER_THEMES[previousPrayer.toLowerCase()]?.cssVar
          }}
        />
      )}
      <div
        className="background-transition active"
        style={{
          backgroundImage: currentPrayer.theme?.cssVar
        }}
      />
      {showTestControls && (
        <div className="fixed top-4 left-4 bg-white p-4 rounded-lg shadow-lg z-50">
          <h3 className="font-bold mb-2">Test Controls</h3>
          <div className="space-y-2">
            <div>
              <label className="block text-sm">Date:</label>
              <input
                type="date"
                value={testDate}
                onChange={(e) => setTestDate(e.target.value)}
                className="border rounded px-2 py-1"
              />
            </div>
            <div>
              <label className="block text-sm">Time:</label>
              <input
                type="time"
                value={testTime}
                onChange={(e) => setTestTime(e.target.value)}
                className="border rounded px-2 py-1"
              />
            </div>
            <div className="text-sm text-gray-600">
              Current Prayer: {currentPrayer.name}
            </div>
          </div>
        </div>
      )}
      <div className="flex-1 flex flex-col justify-between py-2 relative z-10">
        <div className="relative h-full">
          <div className="absolute w-full text-center" style={{ top: 'calc(33% - 2rem)' }}>
            <div className="relative inline-block">
              <div className="text-white space-y-0 relative z-10">
                <div className="hijri-date">
                  <span className="hijri-day">{hijriDate.hd}</span>
                  <span className="hijri-month">{HIJRI_MONTHS[hijriDate.hm - 1]}</span>
                  <div className="flex items-center gap-2">
                    <span className="hijri-year">{hijriDate.hy}</span>
                    <a 
                      target="blank"
                      href="https://moonphase.guide/"
                      style={{ textDecoration: 'none' }}
                    >
                      <img 
                        src={`https://moonphase.guide/module/MUnM0SW5vek1Nd0JOeGR6aUtsYzd0TDJkNXk4bDV5QUQxZUdPb2h0ZGV3VlZpZm5ZcjNMeFB3K1Y0MlJrdHdoQmw1R0JIYXRZY0xaMEE5Qi9WR3JBTUE9PQ.png?t=${Date.now()}`}
                        alt="Moon Phase"
                        className="w-8 h-8"
                      />
                    </a>
                  </div>
                </div>
                {showWarning && (
                  <div className={`prayer-warning ${warningDismissed ? 'dismissed' : ''}`}>
                    🛑
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="relative z-10">
            {timeMarkers}
            <div 
              className="time-indicator-global"
              style={{ 
                top: `${timePosition}%`
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;