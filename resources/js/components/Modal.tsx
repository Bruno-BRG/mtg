import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
    title: string;
    description?: ReactNode;
    size?: 'compact' | 'regular' | 'wide';
    children: ReactNode;
    footer?: ReactNode;
    onClose: () => void;
    closeDisabled?: boolean;
}

export function Modal({
    title,
    description,
    size = 'regular',
    children,
    footer,
    onClose,
    closeDisabled = false,
}: ModalProps) {
    const ref = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    const descriptionId = useId();

    useLayoutEffect(() => {
        const dialog = ref.current;
        if (!dialog) return;
        dialog.showModal();
        return () => dialog.close();
    }, []);

    return (
        <dialog
            ref={ref}
            className={`app-dialog app-dialog--${size}`}
            aria-labelledby={titleId}
            aria-describedby={description ? descriptionId : undefined}
            onCancel={(event) => {
                event.preventDefault();
                if (!closeDisabled) onClose();
            }}
            onClick={(event) => {
                if (!closeDisabled && event.target === event.currentTarget) onClose();
            }}
        >
            <div className="app-dialog-content">
                <header className="app-dialog-header">
                    <div className="min-w-0">
                        <h2 id={titleId}>{title}</h2>
                        {description && (
                            <div id={descriptionId} className="app-dialog-description">
                                {description}
                            </div>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={closeDisabled}
                        className="app-dialog-close disabled:opacity-40"
                        aria-label="Close"
                    >
                        <X size={18} aria-hidden="true" />
                    </button>
                </header>
                <div className="app-dialog-body">{children}</div>
                {footer}
            </div>
        </dialog>
    );
}
