import type { StatsSettings } from '../types';

/** Okul/dershane günü: ders kimliği → o dersten kaç ders dinlendiği. */
export type LessonCounts = Record<string, number>;

export function lessonList(counts: LessonCounts): { subjectId: string; count: number }[] {
  return Object.entries(counts)
    .filter(([, count]) => count > 0)
    .map(([subjectId, count]) => ({ subjectId, count }));
}

export function lessonCountTotal(counts: LessonCounts): number {
  return Object.values(counts).reduce((n, count) => n + (count > 0 ? count : 0), 0);
}

/** Tek dersin süresi (dakika); Yönet'ten ayarlanır. */
export function lessonMinutesFor(place: 'school' | 'course', settings: StatsSettings): number {
  return place === 'school' ? settings.schoolLessonMin : settings.courseLessonMin;
}
