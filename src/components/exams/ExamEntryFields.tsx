import { PLACE_COLOR, kindCount } from '../../lib/exams';
import { inputBase, SEGMENT_ACTIVE, SEGMENT_INACTIVE } from '../../lib/ui';
import {
  EXAM_KINDS,
  EXAM_KIND_LABEL,
  EXAM_PLACES,
  EXAM_PLACE_LABEL,
  type ExamKind,
  type ExamPlace,
} from '../../types';

interface Props {
  kind: ExamKind;
  onKindChange: (kind: ExamKind) => void;
  place: ExamPlace;
  onPlaceChange: (place: ExamPlace) => void;
  name: string;
  onNameChange: (name: string) => void;
}

const LABEL = 'block text-sm font-medium text-slate-700 mb-1.5 dark:text-slate-200';

/**
 * YKS27'den deneme kaydı: tür, yer ve ad. Doğru/yanlış burada sorulmaz; kayıt
 * Deneme sayfasına "sonuç bekleniyor" olarak düşer, sonuçlar orada girilir.
 */
export default function ExamEntryFields({
  kind,
  onKindChange,
  place,
  onPlaceChange,
  name,
  onNameChange,
}: Props) {
  return (
    <div className="space-y-4">
      <div>
        <span className={LABEL}>Deneme türü</span>
        <div className="flex gap-2">
          {EXAM_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => onKindChange(k)}
              aria-pressed={kind === k}
              className={kind === k ? SEGMENT_ACTIVE : SEGMENT_INACTIVE}
            >
              {EXAM_KIND_LABEL[k]}
              <span className="ml-1.5 font-normal opacity-75">{kindCount(k)} soru</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className={LABEL}>Nerede çözüldü</span>
        <div className="flex gap-2">
          {EXAM_PLACES.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onPlaceChange(p)}
              aria-pressed={place === p}
              className={place === p ? SEGMENT_ACTIVE : SEGMENT_INACTIVE}
              style={
                place === p ? { backgroundColor: PLACE_COLOR[p], borderColor: PLACE_COLOR[p] } : undefined
              }
            >
              {EXAM_PLACE_LABEL[p]}
            </button>
          ))}
        </div>
      </div>

      <label className="block">
        <span className={LABEL}>
          Deneme adı <span className="font-normal text-slate-400">(opsiyonel)</span>
        </span>
        <input
          type="text"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="ör. 3D TYT 5"
          className={inputBase}
        />
      </label>

      <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-700/40 dark:text-slate-300">
        Doğru ve yanlışları sonra Deneme sayfasından girersin. O zamana kadar istatistiğe{' '}
        {kindCount(kind)} soru olarak yansır, doğru oranına katılmaz.
      </p>
    </div>
  );
}
