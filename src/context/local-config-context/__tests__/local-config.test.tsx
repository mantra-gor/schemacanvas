import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLocalConfig } from '@/hooks/use-local-config';
import { LocalConfigProvider } from '../local-config-provider';

const render = () =>
    renderHook(() => useLocalConfig(), { wrapper: LocalConfigProvider });

describe('LocalConfigProvider', () => {
    beforeEach(() => localStorage.clear());
    afterEach(() => vi.unstubAllGlobals());

    it('remembers every kind of setting', () => {
        const first = render();
        act(() => {
            first.result.current.setTheme('dark');
            first.result.current.setScrollAction('zoom');
            first.result.current.setShowFieldAttributes(false);
        });
        first.unmount();

        expect(render().result.current).toMatchObject({
            theme: 'dark',
            scrollAction: 'zoom',
            showFieldAttributes: false,
            showCardinality: true,
        });
    });

    it('ignores values it does not know', () => {
        localStorage.setItem('schemacanvas:theme', 'neon');
        localStorage.setItem('schemacanvas:scroll_action', '{');
        localStorage.setItem('schemacanvas:show_cardinality', 'maybe');

        expect(render().result.current).toMatchObject({
            theme: 'system',
            scrollAction: 'pan',
            showCardinality: true,
        });
    });

    it('works when the browser blocks localStorage', () => {
        const blocked = () => {
            throw new DOMException('denied', 'SecurityError');
        };
        vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked });

        const { result } = render();
        act(() => result.current.setTheme('dark'));
        expect(result.current.theme).toBe('dark');
    });
});
