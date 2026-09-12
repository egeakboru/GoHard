import { pressable, focusRing, focusRingNeutral, PRIMARY_BTN } from '../../lib/ui';
import { relativeDay, templateSetCount, templateSummary } from '../../lib/workout';
import type { WorkoutTemplate } from '../../types';

interface Props {
  template: WorkoutTemplate;
  lastDoneAt?: Date;
  onStart: () => void;
  onAddPast: () => void;
  onEdit: () => void;
}

const OUTLINE_BTN =
  `px-4 py-2 rounded-lg text-sm font-medium border border-slate-300 text-slate-700 hover:bg-slate-50 ${pressable} ${focusRing} ` +
  'dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-800';

export default function TemplateCard({ template, lastDoneAt, onStart, onAddPast, onEdit }: Props) {
  const items = template.items ?? [];
  const sets = templateSetCount(template);
  const cardio = items.filter((i) => i.type === 'cardio').length;

  const meta = [`${items.length} hareket`];
  if (sets > 0) meta.push(`${sets} set`);
  if (cardio > 0) meta.push(`${cardio} kardiyo`);
  meta.push(lastDoneAt ? `Son: ${relativeDay(lastDoneAt)}` : 'Henüz yapılmadı');

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col dark:bg-slate-800 dark:border-slate-700">
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-slate-900 truncate dark:text-slate-100">
            {template.name}
          </h3>
          <p className="text-sm text-slate-500 truncate dark:text-slate-400">
            {templateSummary(template)}
          </p>
        </div>
        <button
          type="button"
          onClick={onEdit}
          className={`shrink-0 w-8 h-8 grid place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 ${pressable} ${focusRingNeutral} dark:hover:bg-slate-700 dark:hover:text-slate-200 dark:focus-visible:ring-offset-slate-800`}
          aria-label={`${template.name} şablonunu düzenle`}
          title="Şablonu düzenle"
        >
          ⚙
        </button>
      </div>

      <div className="mt-2 text-xs text-slate-400 dark:text-slate-500">{meta.join(' · ')}</div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" onClick={onStart} className={PRIMARY_BTN}>
          Antrenmana başla
        </button>
        <button type="button" onClick={onAddPast} className={OUTLINE_BTN}>
          Geçmiş ekle
        </button>
      </div>
    </div>
  );
}
