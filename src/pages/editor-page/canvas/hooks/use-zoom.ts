import { useStore } from '@xyflow/react';

/** For what keeps its size on the screen, however large the diagram is. */
export const useZoom = () => useStore((state) => state.transform[2]);
