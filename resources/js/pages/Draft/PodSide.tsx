import type { DraftView } from '../../lib/draft';
import { t } from '../../lib/i18n';

export function Heading({ draft }: { draft: DraftView }) {
    return (
        <div className="sx-col" style={{ gap: 4 }}>
            <h1 className="sx-h1">{draft.kind === 'draft' ? t('Draft') : t('Sealed deck')}</h1>
            <p className="sx-muted sx-small">{draft.set_name}</p>
        </div>
    );
}

export function LeaveButton({ onLeave }: { onLeave: () => void }) {
    return (
        <button type="button" className="sx-btn-s" onClick={onLeave}>
            {t('Leave the pod')}
        </button>
    );
}
