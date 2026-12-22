import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, GraduationCap } from 'lucide-react';
import { t } from '../../lib/i18n';
import { GOALS, goalsShown, lessonFor } from '../../lib/tutorial';
import type { GoalId } from '../../lib/tutorial';
import type { MatchView } from '../../types/match';

function savedGoals(key: string): GoalId[] {
    try {
        const saved: unknown = JSON.parse(sessionStorage.getItem(key) ?? '[]');
        return GOALS.map((goal) => goal.id).filter((id) => Array.isArray(saved) && saved.includes(id));
    } catch {
        return [];
    }
}

/** The tutorial's teacher: what the decision on the table means, and what is left to try. */
export function TutorialCoach({ view }: { view: MatchView }) {
    const key = `manaforge.tutorial.${view.match_id}`;
    const [open, setOpen] = useState(true);
    const [done, setDone] = useState<GoalId[]>(() => savedGoals(key));
    const next = GOALS.find((goal) => !done.includes(goal.id));
    const lesson = useMemo(() => lessonFor(view), [view]);

    useEffect(() => {
        const reached = goalsShown(view).filter((id) => !done.includes(id));
        if (reached.length === 0) return;
        const all = [...done, ...reached];
        setDone(all);
        try {
            sessionStorage.setItem(key, JSON.stringify(all));
        } catch {
            // The goals reached before a reload are only shown again when storage keeps them.
        }
    }, [view, done, key]);

    return (
        <aside className={`coach${open ? '' : ' coach-closed'}`} aria-label={t('Lesson')}>
            <button type="button" className="coach-head" aria-expanded={open} onClick={() => setOpen(!open)}>
                <GraduationCap className="h-4 w-4" />
                <span>{lesson.title}</span>
                <em>
                    {done.length}/{GOALS.length}
                </em>
                <ChevronDown className="coach-fold h-4 w-4" />
            </button>
            {open && (
                <>
                    <p key={lesson.id} className="coach-text" aria-live="polite">
                        {lesson.text}
                    </p>
                    <div className="coach-goals">
                        <ul>
                            {GOALS.map((goal) => (
                                <li
                                    key={goal.id}
                                    className={done.includes(goal.id) ? 'done' : undefined}
                                    title={goal.label}
                                    aria-label={goal.label}
                                >
                                    {done.includes(goal.id) && <Check className="h-3 w-3" />}
                                </li>
                            ))}
                        </ul>
                        {next && <span>{t('Next goal: {goal}', { goal: next.label })}</span>}
                    </div>
                </>
            )}
        </aside>
    );
}
