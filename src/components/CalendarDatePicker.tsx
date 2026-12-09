import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';

interface Props {
  /** Selected date as YYYY-MM-DD, or '' when unset */
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  allowClear?: boolean;
  className?: string;
  ariaLabel?: string;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const toYmd = (y: number, m: number, d: number) =>
  `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

const parseYmd = (value: string) => {
  const dt = value ? new Date(`${value}T00:00:00`) : null;
  return dt && !Number.isNaN(dt.getTime()) ? dt : null;
};

export const CalendarDatePicker: React.FC<Props> = ({
  value,
  onChange,
  placeholder = 'Select date',
  allowClear = false,
  className = '',
  ariaLabel,
}) => {
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(0);
  const [viewMonth, setViewMonth] = useState(0);

  const now = new Date();
  const todayYmd = toYmd(now.getFullYear(), now.getMonth(), now.getDate());
  const selected = parseYmd(value);

  const openPicker = () => {
    const base = selected || now;
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
    setOpen(true);
  };

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const pick = (ymd: string) => {
    onChange(ymd);
    setOpen(false);
  };

  const firstDow = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array<null>(firstDow).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => toYmd(viewYear, viewMonth, i + 1)),
  ];

  const label = selected
    ? selected.toLocaleDateString('en-US', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : placeholder;

  return (
    <>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        onClick={openPicker}
        className={`flex items-center justify-between gap-2 text-left ${className}`}
      >
        <span className={selected ? '' : 'text-gray-500'}>{label}</span>
        <Calendar className="w-3.5 h-3.5 shrink-0 text-gray-400" />
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] bg-black/70 flex items-center justify-center p-4"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
            }}
          >
            <div
              role="dialog"
              aria-label="Choose date"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs rounded-2xl bg-[#1e1e23] border border-[#34343e] p-4 shadow-2xl space-y-3"
            >
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={() => shiftMonth(-1)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-sm font-semibold text-white">
                  {MONTHS[viewMonth]} {viewYear}
                </span>
                <button
                  type="button"
                  aria-label="Next month"
                  onClick={() => shiftMonth(1)}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-gray-300"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-7 text-center text-[10px] text-gray-500">
                {WEEKDAYS.map((d) => (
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
                      onClick={() => pick(ymd)}
                      className={`w-8 h-8 rounded-full mx-auto flex items-center justify-center transition ${
                        ymd === value
                          ? 'bg-[#ef5350] text-white font-bold'
                          : ymd === todayYmd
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
                {allowClear ? (
                  <button
                    type="button"
                    onClick={() => pick('')}
                    className="px-3 py-1 rounded-lg bg-[#282830] text-xs text-gray-300 hover:text-white"
                  >
                    Clear
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => pick(todayYmd)}
                    className="px-3 py-1 rounded-lg bg-[#282830] text-xs text-[#ef5350] hover:text-[#f87171]"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="px-3 py-1 rounded-lg bg-[#282830] text-xs text-gray-300 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
