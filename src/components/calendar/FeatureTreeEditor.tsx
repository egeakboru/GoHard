import type { CalendarFeature, CalendarOption } from '../../types';
import OptionNode from './OptionNode';
import { newFeature, newOption } from './optionUtils';

interface Props {
  features: CalendarFeature[];
  onChange: (features: CalendarFeature[]) => void;
}

export default function FeatureTreeEditor({ features, onChange }: Props) {
  const addFeature = () => onChange([...features, newFeature()]);

  const updateFeature = (id: string, updated: CalendarFeature) => {
    onChange(features.map((f) => (f.id === id ? updated : f)));
  };

  const deleteFeature = (id: string) => {
    onChange(features.filter((f) => f.id !== id));
  };

  return (
    <div className="space-y-3">
      {features.length === 0 && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Henüz özellik eklenmedi. Aşağıdan ekleyebilirsin.
        </p>
      )}

      {features.map((feature) => (
        <FeatureBlock
          key={feature.id}
          feature={feature}
          onChange={(u) => updateFeature(feature.id, u)}
          onDelete={() => deleteFeature(feature.id)}
        />
      ))}

      <button
        type="button"
        onClick={addFeature}
        className="text-sm text-brand-600 hover:bg-brand-50 px-3 py-1.5 rounded-lg border border-dashed border-brand-300 dark:text-brand-300 dark:hover:bg-brand-500/10 dark:border-brand-500/40"
      >
        + Özellik Ekle
      </button>
    </div>
  );
}

interface FeatureBlockProps {
  feature: CalendarFeature;
  onChange: (updated: CalendarFeature) => void;
  onDelete: () => void;
}

function FeatureBlock({ feature, onChange, onDelete }: FeatureBlockProps) {
  const addOption = () => {
    onChange({ ...feature, options: [...feature.options, newOption()] });
  };
  const updateOption = (id: string, updated: CalendarOption) => {
    onChange({
      ...feature,
      options: feature.options.map((o) => (o.id === id ? updated : o)),
    });
  };
  const deleteOption = (id: string) => {
    onChange({ ...feature, options: feature.options.filter((o) => o.id !== id) });
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 dark:bg-slate-900/40 dark:border-slate-700">
      <div className="flex items-center gap-2 mb-3">
        <input
          type="text"
          value={feature.name}
          onChange={(e) => onChange({ ...feature, name: e.target.value })}
          placeholder="Özellik adı (örn. Ders türü)"
          className="flex-1 min-w-0 font-medium border border-slate-300 rounded-md px-2 py-1.5 text-sm bg-white dark:bg-slate-800 dark:border-slate-600 dark:text-slate-100 dark:placeholder:text-slate-400"
        />
        <button
          type="button"
          onClick={onDelete}
          className="shrink-0 text-xs text-red-600 hover:bg-red-50 px-2 py-1 rounded dark:text-red-400 dark:hover:bg-red-500/10"
          title="Özelliği sil"
        >
          Sil
        </button>
      </div>

      <div className="space-y-2 ml-1">
        {feature.options.map((opt) => (
          <OptionNode
            key={opt.id}
            option={opt}
            onChange={(u) => updateOption(opt.id, u)}
            onDelete={() => deleteOption(opt.id)}
            depth={0}
          />
        ))}
      </div>

      <button
        type="button"
        onClick={addOption}
        className="mt-3 text-xs text-brand-600 hover:bg-brand-50 px-2 py-1 rounded dark:text-brand-300 dark:hover:bg-brand-500/10"
      >
        + Seçenek Ekle
      </button>
    </div>
  );
}
