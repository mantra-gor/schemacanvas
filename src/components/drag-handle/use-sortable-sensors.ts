import {
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';

// Not made anew with each render: that would draw every row of the list again
const keyboardOptions = { coordinateGetter: sortableKeyboardCoordinates };

export const useSortableSensors = () =>
    useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, keyboardOptions)
    );
