import { useEffect, useState } from 'react';

/**
 * Takes a file that is dropped anywhere on the page, as the browser would
 * leave the app to show it otherwise. Returns true while one is dragged.
 */
export const useFileDrop = (onFile: (file: File) => void): boolean => {
    const [isDragging, setIsDragging] = useState(false);

    useEffect(() => {
        const handleDragOver = (event: DragEvent) => {
            if (!event.dataTransfer?.types.includes('Files')) return;
            event.preventDefault();
            // The code editor would write down the name of the file
            event.stopPropagation();
            setIsDragging(true);
        };
        const handleDragLeave = (event: DragEvent) => {
            // Nothing is entered when the pointer leaves the window
            if (!event.relatedTarget) setIsDragging(false);
        };
        const handleDrop = (event: DragEvent) => {
            const file = event.dataTransfer?.files[0];
            if (!file) return;
            event.preventDefault();
            event.stopPropagation();
            setIsDragging(false);
            onFile(file);
        };

        window.addEventListener('dragover', handleDragOver, true);
        window.addEventListener('dragleave', handleDragLeave, true);
        window.addEventListener('drop', handleDrop, true);
        return () => {
            window.removeEventListener('dragover', handleDragOver, true);
            window.removeEventListener('dragleave', handleDragLeave, true);
            window.removeEventListener('drop', handleDrop, true);
        };
    }, [onFile]);

    return isDragging;
};
