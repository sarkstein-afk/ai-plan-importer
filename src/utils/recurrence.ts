export function humanizeRrule(rrule?: string | null) {
  if (!rrule) return null;
  if (rrule.includes('FREQ=DAILY') && rrule.includes('COUNT=5')) return '连续 5 天';
  if (rrule.includes('FREQ=DAILY') && rrule.includes('COUNT=')) {
    const count = rrule.match(/COUNT=(\d+)/)?.[1];
    return count ? `连续 ${count} 天` : '有限重复';
  }
  if (rrule.includes('BYDAY=MO,TU,WE,TH,FR') && rrule.includes('COUNT=5')) return '下周工作日';
  if (rrule.includes('BYDAY=MO,TU,WE,TH,FR')) return '每周一到周五';
  if (rrule.includes('FREQ=DAILY')) return '每天重复';
  if (rrule.includes('FREQ=WEEKLY')) return '每周重复';
  return rrule;
}
