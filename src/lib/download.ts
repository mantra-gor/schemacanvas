const sanitizeFileName = (fileName: string): string =>
    fileName.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'diagram';

export const downloadTextFile = ({
    content,
    fileName,
    mimeType = 'text/plain',
}: {
    content: string;
    fileName: string;
    mimeType?: string;
}): void => {
    const url = URL.createObjectURL(
        new Blob([content], { type: `${mimeType};charset=utf-8` })
    );
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = sanitizeFileName(fileName);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    // Revoking synchronously cancels the download in Safari
    setTimeout(() => URL.revokeObjectURL(url), 1000);
};
