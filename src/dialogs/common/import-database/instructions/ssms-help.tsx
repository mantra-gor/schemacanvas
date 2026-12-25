import React, { useId } from 'react';
import { ChevronDown, LifeBuoy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { focusRing } from '@/components/styles';
import { cn } from '@/lib/utils';
import { StepText } from '../../steps/steps';

const STEPS = ['step_1', 'step_2', 'step_3'];

export interface SsmsHelpProps {
    isOpen: boolean;
    setIsOpen: (isOpen: boolean) => void;
}

/** SQL Server Management Studio shortens long results unless it is told not to. */
export const SsmsHelp: React.FC<SsmsHelpProps> = ({ isOpen, setIsOpen }) => {
    const { t } = useTranslation();
    const id = useId();

    return (
        <div className="rounded-lg border bg-background">
            <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={id}
                onClick={() => setIsOpen(!isOpen)}
                className={cn(
                    'flex min-h-9 w-full items-center gap-2 rounded-lg px-3 text-left text-[13px] font-medium transition-colors hover:bg-accent max-sm:min-h-10',
                    focusRing
                )}
            >
                <LifeBuoy className="size-4 shrink-0 text-muted-foreground" />
                <span className="flex-1">
                    {t(
                        'new_diagram_dialog.import_database.ssms_instructions.button_text'
                    )}
                </span>
                <ChevronDown
                    className={cn(
                        'size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none',
                        isOpen && 'rotate-180'
                    )}
                />
            </button>
            {isOpen ? (
                <ol
                    id={id}
                    className="flex list-decimal flex-col gap-2 border-t py-3 pr-3 pl-8 text-[13px]/6 marker:text-muted-foreground"
                >
                    {STEPS.map((step) => (
                        <li key={step} className="wrap-break-word">
                            <StepText
                                i18nKey={`new_diagram_dialog.import_database.ssms_instructions.${step}`}
                            />
                        </li>
                    ))}
                </ol>
            ) : null}
        </div>
    );
};
