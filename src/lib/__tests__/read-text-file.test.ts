// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readTextFile } from '../read-text-file';

const TEXT = "CREATE TABLE straße (id int); -- it's 5 €";

const utf16 = (text: string, littleEndian: boolean): ArrayBuffer => {
    const view = new DataView(new ArrayBuffer(2 + text.length * 2));
    [0xfeff, ...[...text].map((char) => char.charCodeAt(0))].forEach(
        (unit, i) => view.setUint16(i * 2, unit, littleEndian)
    );
    return view.buffer;
};

describe('readTextFile', () => {
    it.each<[string, BlobPart[]]>([
        ['UTF-8', [TEXT]],
        ['UTF-8 with a byte order mark', ['\ufeff', TEXT]],
        ['UTF-16 as SSMS and PowerShell write it', [utf16(TEXT, true)]],
        ['UTF-16, big end first', [utf16(TEXT, false)]],
        [
            'the code page of Windows',
            [
                Uint8Array.from(
                    [...TEXT].map((char) =>
                        char === '€' ? 0x80 : char.charCodeAt(0)
                    )
                ),
            ],
        ],
    ])('reads %s', async (_, parts) => {
        expect(await readTextFile(new Blob(parts))).toBe(TEXT);
    });

    it('reads an empty file', async () => {
        expect(await readTextFile(new Blob([]))).toBe('');
    });
});
