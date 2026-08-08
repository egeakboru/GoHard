import { useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { deleteEventTemplate } from '../../lib/db';
import TemplateFormModal from './TemplateFormModal';
import { useModalMount } from './useModalMount';
import type { EventTemplate } from '../../types';

interface Props {
  open: boolean;
  templates: EventTemplate[];
  onClose: () => void;
}

const PRIMARY_BTN =
  'bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg text-sm font-medium ' +
  'transition-[transform,background-color] duration-150 ease-out-quart ' +
  'active:scale-[0.98] ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'dark:focus-visible:ring-offset-slate-800';

const ROW_BTN =
  'shrink-0 text-xs px-2 py-1 rounded ' +
  'transition-[transform,background-color] duration-150 ease-out-quart ' +
  'active:scale-[0.97] ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'dark:focus-visible:ring-offset-slate-800';

const CLOSE_BTN =
  'text-slate-500 hover:text-slate-700 transition-colors duration-150 rounded ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'dark:text-slate-400 dark:hover:text-slate-200 dark:focus-visible:ring-offset-slate-800';

export default function TemplateManagerModal({ open, templates, onClose }: Props) {
  const { user } = useAuth();
  const mounted = useModalMount(open);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EventTemplate | undefined>(undefined);

  if (!open) return null;

  const onAdd = () => {
    setEditing(undefined);
    setFormOpen(true);
  };

  const onEdit = (t: EventTemplate) => {
    setEditing(t);
    setFormOpen(true);
  };

  const onDelete = async (t: EventTemplate) => {
    if (!user) return;
    if (
      !confirm(
        `"${t.name}" şablonu silinsin mi? Bu şablona bağlı geçmiş etkinlikler etkilenmez ama "Bilinmeyen şablon" olarak görünecek.`,
      )
    ) {
      return;
    }
    await deleteEventTemplate(user.uid, t.id);
  };

  return (
    <>
      <div
        className={
          'fixed inset-0 z-30 bg-black/40 flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto ' +
          'transition-opacity duration-150 ease-out-quart ' +
          (mounted ? 'opacity-100' : 'opacity-0')
        }
        onClick={onClose}
      >
        <div
          className={
            'bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-xl my-4 max-h-[90vh] flex flex-col origin-center ' +
            'transition-[transform,opacity] duration-200 ease-out-quart ' +
            (mounted ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.97]')
          }
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-700">
            <h2 className="text-lg font-semibold dark:text-slate-100">Etkinlik Şablonları</h2>
            <button type="button" onClick={onClose} className={CLOSE_BTN} aria-label="Kapat">
              ✕
            </button>
          </div>

          <div className="overflow-y-auto px-5 py-4 space-y-2">
            {templates.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
                Henüz şablon yok. Aşağıdaki "+ Yeni Şablon" butonu ile başla.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-700">
                {templates.map((t) => {
                  const featureCount = t.features?.length ?? 0;
                  const optionCount = (t.features ?? []).reduce(
                    (sum, f) => sum + (f.options?.length ?? 0),
                    0,
                  );
                  return (
                    <li
                      key={t.id}
                      className="flex items-center gap-3 py-3 dark:text-slate-200"
                    >
                      <span
                        className="shrink-0 w-3 h-3 rounded-full"
                        style={{ backgroundColor: t.color ?? '#2d63d9' }}
                        aria-hidden
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{t.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {featureCount} özellik, {optionCount} üst seçenek
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onEdit(t)}
                        className={
                          ROW_BTN +
                          ' text-brand-600 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-500/10'
                        }
                      >
                        Düzenle
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(t)}
                        className={
                          ROW_BTN +
                          ' text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10'
                        }
                      >
                        Sil
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="flex justify-end gap-2 px-5 py-4 border-t border-slate-200 dark:border-slate-700">
            <button type="button" onClick={onAdd} className={PRIMARY_BTN}>
              + Yeni Şablon
            </button>
          </div>
        </div>
      </div>

      <TemplateFormModal
        open={formOpen}
        editing={editing}
        onClose={() => setFormOpen(false)}
      />
    </>
  );
}
