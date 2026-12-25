/**
 * Reads a text file in the encodings that database tools write. SQL Server
 * Management Studio and the `>` of Windows PowerShell write UTF-16, which
 * begins with a mark of its byte order. What is no UTF-8 either is taken for
 * the code page of Western Windows.
 */
export const readTextFile = async (file: Blob): Promise<string> => {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const [first, second] = bytes;
    if (first === 0xff && second === 0xfe) {
        return new TextDecoder('utf-16le').decode(bytes);
    }
    if (first === 0xfe && second === 0xff) {
        return new TextDecoder('utf-16be').decode(bytes);
    }
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
        return new TextDecoder('windows-1252').decode(bytes);
    }
};
