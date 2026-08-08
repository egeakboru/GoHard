import type { CalendarOption } from '../../types';
import { newOption } from './optionUtils';

interface Props {
  option: CalendarOption;
  onChange: (updated: CalendarOption) => void;
  onDelete: () => void;
  depth: number;
}

export default function OptionNode({ option, onChange, onDelete, depth }: Props) {
  const children = option.options ?? [];

  const addChild = () => {
    onChange({ ...option, options: [...children, newOption()] });
  };

  const updateChild = (id: string, updated: CalendarOption) => {
    onChange({
      ...option,
      options: children.map((c) => (c.id === id ? updated : c)),
    });
  };

  const deleteChild = (id: string) => {
    onChange({ ...option, options: children.filter((c) => c.id !== id) });
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <span
          aria-hidden
          className="shrink-0 w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500"
        />
        <input
          type="text"
          value={option.label}
          onChange={(e) => onChange({ ...option, label: e.target.value })}
          placeholder="Seçenek adı"
          className="flex-1 min-w-0 border border-slate-300 rounded-md px-2 py-1 text-sm dark:bg-slate-700 dark:border-slate-600 dark:text-slate-100 dark:placeholder:text-slate-400"
        />
        <button
          type="button"
          onClick={addChild}
          className="shrink-0 text-xs text-brand-600 hover:bg-brand-50 px-2 py-1 rounded dark:text-brand-300 dark:hover:bg-brand-500/10"
          title="Alt seçenek ekle"
        >
          + Alt
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="shrink-0 text-xs text-red-600 hover:bg-red-50 px-2 py-1 rounded dark:text-red-400 dark:hover:bg-red-500/10"
          title="Seçeneği sil"
        >
          Sil
        </button>
      </div>
      {children.length > 0 && (
        <div
          className="space-y-2 border-l border-slate-200 pl-3 ml-2 dark:border-slate-700"
          style={{ marginLeft: depth === 0 ? 8 : 8 }}
        >
          {children.map((child) => (
            <OptionNode
              key={child.id}
              option={child}
              onChange={(u) => updateChild(child.id, u)}
              onDelete={() => deleteChild(child.id)}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}
