export interface DiagramMessage {
    type: 'saved' | 'deleted';
    diagramId: string;
}

// Without BroadcastChannel, tabs still compare versions when they get focus
// (see use-diagram-sync.ts).
const channel =
    typeof BroadcastChannel === 'undefined'
        ? null
        : new BroadcastChannel('schemacanvas-diagrams');

const ownListeners = new Set<(message: DiagramMessage) => void>();

/** Tells this tab that the file was changed by something else. */
export const announceToThisTab = (message: DiagramMessage): void =>
    ownListeners.forEach((listener) => listener(message));

/** Tells the other tabs; the sender does not receive its own messages. */
export const announceDiagram = (message: DiagramMessage): void => {
    channel?.postMessage(message);
};

export const onDiagramMessage = (
    listener: (message: DiagramMessage) => void
): (() => void) => {
    ownListeners.add(listener);

    const handler = (event: MessageEvent<DiagramMessage>) =>
        listener(event.data);
    channel?.addEventListener('message', handler);
    return () => {
        ownListeners.delete(listener);
        channel?.removeEventListener('message', handler);
    };
};
