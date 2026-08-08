import type { CalendarFeature, CalendarOption } from '../../types';

interface Props {
  features: CalendarFeature[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}

/**
 * Etkinlik instance'ı oluştururken/düzenlerken kullanılan recursive checkbox seçici.
 * Şablonun özellik ağacını görüntüler; kullanıcı istediği node'ları (üst veya alt) işaretler.
 * Üst node işaretlemek otomatik olarak alt node'ları seçmez; kullanıcı bağımsız işaretler.
 */
export default function OptionSelectorTree({ features, selectedIds, onChange }: Props) {
  if (features.length === 0) {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Bu şablonda özellik tanımlı değil. Şablonu düzenleyerek özellik ve seçenek ekleyebilirsin.
      </p>
    );
  }

  const selectedSet = new Set(selectedIds);

  const toggle = (id: string) => {
    if (selectedSet.has(id)) {
      onChange(selectedIds.filter((x) => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  return (
    <div className="space-y-3">
      {features.map((f) => (
        <div
          key={f.id}
          className="bg-slate-50 border border-slate-200 rounded-xl p-3 dark:bg-slate-900/40 dark:border-slate-700"
        >
          <p className="font-medium text-sm mb-2 dark:text-slate-100">{f.name}</p>
          {f.options.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">Seçenek tanımlı değil.</p>
          ) : (
            <div className="space-y-1.5">
              {f.options.map((opt) => (
                <OptionPickNode
                  key={opt.id}
                  option={opt}
                  selectedSet={selectedSet}
                  toggle={toggle}
                  depth={0}
                />
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

interface NodeProps {
  option: CalendarOption;
  selectedSet: Set<string>;
  toggle: (id: string) => void;
  depth: number;
}

function OptionPickNode({ option, selectedSet, toggle, depth }: NodeProps) {
  const children = option.options ?? [];
  const checked = selectedSet.has(option.id);

  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-2 text-sm cursor-pointer dark:text-slate-200">
        <input
          type="checkbox"
          checked={checked}
          onChange={() => toggle(option.id)}
          className="rounded border-slate-300"
        />
        <span className={checked ? 'font-medium' : ''}>{option.label}</span>
      </label>
      {children.length > 0 && (
        <div
          className="border-l border-slate-200 pl-3 ml-2 space-y-1.5 dark:border-slate-700"
          style={{ marginLeft: depth === 0 ? 8 : 8 }}
        >
          {children.map((child) => (
            <OptionPickNode
              key={child.id}
              option={child}
              selectedSet={selectedSet}
              toggle={toggle}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}
