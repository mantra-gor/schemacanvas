import { afterEach, expect, it } from 'vitest';
import { i18n } from '../i18n';

afterEach(async () => {
    await i18n.changeLanguage('en');
});

it('tells the browser which language the page is in', async () => {
    await i18n.changeLanguage('pt_BR');
    expect(document.documentElement.lang).toBe('pt-BR');
    await i18n.changeLanguage('de');
    expect(document.documentElement.lang).toBe('de');
});
