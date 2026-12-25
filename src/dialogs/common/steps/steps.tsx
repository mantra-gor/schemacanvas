import React from 'react';
import { Trans } from 'react-i18next';

export const StepNumber: React.FC<{ number: number }> = ({ number }) => (
    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-foreground text-2xs font-semibold text-background tabular-nums select-none">
        {number}
    </span>
);

export interface StepTextProps {
    /** What stands in <key></key> looks like the menu entry that it names. */
    i18nKey: string;
    values?: Record<string, string>;
}

export const StepText: React.FC<StepTextProps> = (props) => (
    <Trans
        {...props}
        components={{
            key: (
                <span className="inline-block rounded-sm border bg-muted px-1.5 text-[0.9em]/5 font-medium" />
            ),
        }}
    />
);

/** Things to do one after the other, joined by a line. */
export const Steps: React.FC<React.PropsWithChildren> = ({ children }) => (
    <ol>{children}</ol>
);

export interface StepProps extends StepTextProps {
    number: number;
    children?: React.ReactNode;
}

export const Step: React.FC<StepProps> = ({ number, children, ...text }) => (
    <li className="group/step flex gap-3">
        <div className="flex flex-col items-center">
            <StepNumber number={number} />
            <div className="my-1.5 w-px flex-1 bg-border group-last/step:hidden" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2.5 pb-5 text-sm group-last/step:pb-0">
            <p className="wrap-break-word">
                <StepText {...text} />
            </p>
            {children}
        </div>
    </li>
);
