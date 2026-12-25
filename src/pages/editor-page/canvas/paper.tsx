import React from 'react';
import { Background, BackgroundVariant, useStore } from '@xyflow/react';
import {
    fineGridColor,
    GRID_STEP,
    STRONG_GRID_STEP,
    strongGridColor,
} from './paper-grid';

/** Further away, the fine lines are so close that they turn into a grey area. */
const MIN_ZOOM_OF_FINE_LINES = 0.4;

/** Technical paper: fine lines at the snap grid, a stronger one every 100 px. */
export const Paper: React.FC = React.memo(() => {
    const showFineLines = useStore(
        (state) => state.transform[2] >= MIN_ZOOM_OF_FINE_LINES
    );

    return (
        <>
            {showFineLines ? (
                <Background
                    id="fine"
                    variant={BackgroundVariant.Lines}
                    gap={GRID_STEP}
                    color={fineGridColor}
                    bgColor="transparent"
                />
            ) : null}
            <Background
                id="strong"
                variant={BackgroundVariant.Lines}
                gap={STRONG_GRID_STEP}
                color={strongGridColor}
                bgColor="transparent"
            />
        </>
    );
});

Paper.displayName = 'Paper';
