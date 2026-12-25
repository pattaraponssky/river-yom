import { useEffect, useMemo, useState } from 'react';

const FRAME_INTERVAL_MS = 400;

export function useForecastPlayback(timestamps: string[]) {
  const [requestedTime, setRequestedTime] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const selectedTime = timestamps.includes(requestedTime) ? requestedTime : timestamps[0] ?? '';
  const selectedIndex = timestamps.indexOf(selectedTime);
  const [date = '', time = ''] = selectedTime.split('T');

  const timesByDate = useMemo(() => {
    const result = new Map<string, string[]>();
    for (const timestamp of timestamps) {
      const [day, hour] = timestamp.split('T');
      const hours = result.get(day);
      if (hours) hours.push(hour);
      else result.set(day, [hour]);
    }
    return result;
  }, [timestamps]);

  useEffect(() => {
    if (!isPlaying) return;
    const nextTime = timestamps[selectedIndex + 1];
    if (!nextTime) return;
    const timer = setTimeout(() => {
      setRequestedTime(nextTime);
      if (selectedIndex + 2 === timestamps.length) setIsPlaying(false);
    }, FRAME_INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [isPlaying, selectedIndex, timestamps]);

  function togglePlayback() {
    if (timestamps.length < 2) return;
    if (!isPlaying && selectedIndex === timestamps.length - 1) setRequestedTime(timestamps[0]);
    setIsPlaying(!isPlaying);
  }

  function selectTime(timestamp: string) {
    setIsPlaying(false);
    setRequestedTime(timestamp);
  }

  function selectDate(day: string) {
    const times = timesByDate.get(day);
    if (times?.length) selectTime(`${day}T${times.includes(time) ? time : times[0]}`);
  }

  return {
    selectedTime, date, time,
    dates: [...timesByDate.keys()],
    times: timesByDate.get(date) ?? [],
    isPlaying, togglePlayback, selectDate, selectTime,
  };
}
