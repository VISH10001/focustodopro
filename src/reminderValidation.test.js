import {describe,it,expect} from 'vitest';
import {weekdayOptions,reminderValidation,nextReminderLabel,projectScheduleError} from './reminderValidation.js';
const now=new Date(2026,11,10,14,37);
const target={reminderType:'notification',reminderSchedule:'date',reminderDate:'2026-12-10'};
describe('reminder and schedule validation',()=>{
 it('greys Monday through Wednesday and elapsed Thursday time',()=>expect(weekdayOptions(now,'12:00').map(x=>x.past)).toEqual([true,true,true,true,false,false,false]));
 it('allows today for future time',()=>expect(weekdayOptions(now,'15:00')[3].past).toBe(false));
 it('allows selecting recurring weekdays next week',()=>expect(weekdayOptions(now,'12:00',1).every(x=>!x.past)).toBe(true));
 it('rejects past same-day reminder and accepts future',()=>{expect(reminderValidation(target,'12:00',now)).toBeTruthy();expect(reminderValidation(target,'15:00',now)).toBe('')});
 it('rejects empty weekdays and invalid time',()=>{expect(reminderValidation({...target,reminderSchedule:'weekdays',reminderWeekdays:[]},'15:00',now)).toBeTruthy();expect(reminderValidation(target,'24:00',now)).toBeTruthy()});
 it('allows recurring reminder at earlier clock time with next occurrence',()=>{const t={...target,reminderSchedule:'always'};expect(reminderValidation(t,'12:00',now)).toBe('');expect(nextReminderLabel(t,'12:00',now)).toMatch(/11/)});
 it('does not require a date if reminders disabled',()=>expect(reminderValidation({...target,reminderType:'none'},'',now)).toBe(''));
 it('validates project before submit',()=>{expect(projectScheduleError('2026-12-10','11:36',now)).toBeTruthy();expect(projectScheduleError('2026-12-10','15:00',now)).toBe('')});
});