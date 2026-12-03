import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('useLanguage iframe default', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
    vi.stubGlobal('navigator', { language: 'en-US' });
    window.history.replaceState(null, '', '/?lang=fr');
    localStorage.clear();
  });

  it('uses the iframe language without writing a preference', async () => {
    vi.stubGlobal('parent', {});
    const { useLanguage } = await import('./useLanguage');
    expect(useLanguage().currentLanguage.value).toBe('fr');
    expect(localStorage.getItem('easycodec.language')).toBeNull();
  });

  it('prefers the saved language inside the iframe', async () => {
    vi.stubGlobal('parent', {});
    localStorage.setItem('easycodec.language', 'en');
    const { useLanguage } = await import('./useLanguage');
    expect(useLanguage().currentLanguage.value).toBe('en');
  });

  it('uses the browser language outside an iframe', async () => {
    const { useLanguage } = await import('./useLanguage');
    expect(useLanguage().currentLanguage.value).toBe('en');
  });

  it('ignores an unsupported iframe language', async () => {
    vi.stubGlobal('parent', {});
    window.history.replaceState(null, '', '/?lang=xx');
    const { useLanguage } = await import('./useLanguage');
    expect(useLanguage().currentLanguage.value).toBe('en');
  });
});
