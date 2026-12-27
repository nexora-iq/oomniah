import {useState} from 'react';
import {baghdadDay, rangeFor, type Range} from '../superadmin-v2/dates';

export const periodChoices = {
  today: 'اليوم', yesterday: 'أمس', this_week: 'هذا الأسبوع', previous_week: 'الأسبوع السابق',
  month: 'هذا الشهر', previous: 'الشهر السابق', year: 'هذه السنة', custom: 'فترة مخصصة',
  all: 'منذ البداية', week: 'آخر 7 أيام', recent: 'آخر 30 يوماً', three_months: 'آخر 3 أشهر', previous_year: 'السنة السابقة',
} as const;
export type PeriodPreset = keyof typeof periodChoices;
export const standardPeriods: PeriodPreset[] = ['today','yesterday','this_week','previous_week','month','previous','year','custom'];

export function usePeriod(initial: Exclude<PeriodPreset,'custom'> = 'today') {
  const [preset, setPreset] = useState<PeriodPreset>(initial);
  const [custom, setCustom] = useState<Range>();
  const range = preset === 'custom' && custom ? custom : rangeFor(preset === 'custom' ? initial : preset, baghdadDay());
  const change = (next: PeriodPreset, dates?: Range) => {
    if (next === 'custom') {
      if (!dates) return;
      setCustom(dates);
    }
    setPreset(next);
  };
  return {preset, range, change};
}
export type PeriodState = ReturnType<typeof usePeriod>;

