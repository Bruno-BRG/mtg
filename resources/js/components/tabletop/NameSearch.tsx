import { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { catalogImageUrl } from '../../lib/cardArt';
import type { OptionView, PromptView } from '../../types/match';
import { OptionLabel } from './OptionLabel';
import { serverText } from '../../lib/serverText';
import { formatLocale, t } from '../../lib/i18n';

const DEBOUNCE_MS = 180;

/**
 * The window for a card-name prompt: a search box over the whole legal name pool, with the prompt's short default
 * list shown while the box is empty. Typing asks the server for matches; the keyboard answers with the highlighted
 * name. The answer is still one of the prompt's offered option ids, as every other choice is.
 */
export function NameSearch({
    prompt,
    busy,
    onSearch,
    onChoose,
}: {
    prompt: PromptView;
    busy: boolean;
    onSearch: (query: string) => Promise<OptionView[]>;
    onChoose: (option: OptionView) => void;
}) {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<OptionView[] | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [active, setActive] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);
    const searchRef = useRef(onSearch);
    const sequence = useRef(0);

    const trimmed = query.trim();
    const options = trimmed === '' ? prompt.options : (results ?? []);

    useEffect(() => {
        searchRef.current = onSearch;
    });

    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    useEffect(() => {
        const current = ++sequence.current;
        if (trimmed === '') {
            setResults(null);
            setLoading(false);
            setError(null);
            setActive(0);
            return;
        }
        setLoading(true);
        const timer = window.setTimeout(() => {
            void searchRef
                .current(trimmed)
                .then((found) => {
                    if (current !== sequence.current) return;
                    setResults(found);
                    setActive(0);
                    setError(null);
                })
                .catch(() => {
                    if (current !== sequence.current) return;
                    setResults([]);
                    setError(t('Search is unavailable right now. Pick a name from the list.'));
                })
                .finally(() => {
                    if (current === sequence.current) setLoading(false);
                });
        }, DEBOUNCE_MS);
        return () => window.clearTimeout(timer);
    }, [trimmed]);

    function choose(option: OptionView) {
        if (!busy) onChoose(option);
    }

    function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setActive((index) => Math.min(index + 1, Math.max(options.length - 1, 0)));
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActive((index) => Math.max(index - 1, 0));
        } else if (event.key === 'Enter') {
            event.preventDefault();
            const option = options[active];
            if (option) choose(option);
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-3">
            <div
                role="dialog"
                aria-modal="true"
                aria-label={serverText(prompt.title)}
                className="card-choice relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-lg flex-col gap-3 rounded-md border border-gold/50 bg-surface-1 p-4 shadow-2xl"
            >
                <div className="flex items-start justify-between gap-3">
                    <h2 className="font-display text-base text-gold-soft sm:text-lg">{serverText(prompt.title)}</h2>
                    <span className="shrink-0 text-[11px] text-ink-faint">
                        {t('{value} names', { value: prompt.option_count.toLocaleString(formatLocale()) })}
                    </span>
                </div>

                <label className="flex items-center gap-2 rounded border border-line-strong bg-surface-2 px-3 py-2 focus-within:border-gold/70">
                    <Search className="h-4 w-4 shrink-0 text-ink-muted" />
                    <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        onKeyDown={onKeyDown}
                        placeholder={t('Search every card name')}
                        aria-label={t('Search card names')}
                        autoComplete="off"
                        autoFocus
                        className="w-full bg-transparent text-sm text-ink outline-none"
                    />
                    {loading && <span className="shrink-0 text-[11px] text-ink-faint">{t('Searching…')}</span>}
                </label>

                {error && (
                    <p role="status" className="text-xs text-danger">
                        {error}
                    </p>
                )}

                <div role="listbox" aria-label={t('Matching card names')} className="min-h-0 flex-1 overflow-y-auto">
                    {options.length === 0 ? (
                        <p className="px-1 py-3 text-xs text-ink-muted">
                            {trimmed === ''
                                ? t('No names are near the table. Type to search every card.')
                                : loading
                                  ? t('Searching…')
                                  : t('No card name matches.')}
                        </p>
                    ) : (
                        options.map((option, index) => {
                            const art = option.card?.scryfall_id
                                ? catalogImageUrl(option.card.scryfall_id, 'art_crop')
                                : null;
                            return (
                                <button
                                    key={option.id}
                                    type="button"
                                    role="option"
                                    aria-selected={index === active}
                                    disabled={busy}
                                    onMouseEnter={() => setActive(index)}
                                    onClick={() => choose(option)}
                                    className={`flex w-full items-center gap-3 rounded border px-2 py-1.5 text-left text-sm transition disabled:opacity-40 ${
                                        index === active
                                            ? 'border-gold bg-gold-dim text-gold-soft'
                                            : 'border-transparent text-ink hover:bg-surface-2'
                                    }`}
                                >
                                    {art ? (
                                        <img
                                            src={art}
                                            alt=""
                                            loading="lazy"
                                            className="h-10 w-14 shrink-0 rounded object-cover"
                                        />
                                    ) : (
                                        <span className="flex h-10 w-14 shrink-0 items-center justify-center rounded bg-surface-3 text-ink-faint">
                                            <Search className="h-4 w-4" />
                                        </span>
                                    )}
                                    <OptionLabel label={option.label} />
                                </button>
                            );
                        })
                    )}
                </div>

                <p className="border-t border-line pt-2 text-[11px] text-ink-muted">
                    {t('Type to search the whole card pool. ↑↓ to move, Enter to choose.')}
                </p>
            </div>
        </div>
    );
}
