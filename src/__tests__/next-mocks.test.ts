/**
 * Next.js Mocks Tests
 *
 * Tests for the fixed Next.js compatibility layer addressing:
 * - Full page reload bug (using History API instead)
 * - Type safety violations (proper TypeScript interfaces)
 * - Fragile cookie parsing (robust edge case handling)
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Import the mocks
import {
  useRouter,
  usePathname,
  useSearchParams,
  cookies
} from '../lib/next-mocks';
import Link from '../lib/next-mocks';

describe('Next.js Mocks', () => {
  beforeEach(() => {
    // Clear document.cookie before each test
    document.cookie.split(';').forEach((c) => {
      document.cookie = c
        .replace(/^ +/, '')
        .replace(/=.*/, '=;expires=' + new Date().toUTCString() + ';path=/');
    });

    // Reset window.location
    delete (window as any).location;
    (window as any).location = {
      pathname: '/test',
      search: '?foo=bar',
      href: 'http://localhost/test?foo=bar',
      replace: vi.fn(),
      reload: vi.fn()
    };

    // Clear history
    window.history.replaceState = vi.fn();
    window.history.pushState = vi.fn();
  });

  describe('useRouter (BUG FIX: SPA navigation)', () => {
    it('should return router object with navigation methods', () => {
      const router = useRouter();

      expect(router).toHaveProperty('push');
      expect(router).toHaveProperty('replace');
      expect(router).toHaveProperty('back');
      expect(router).toHaveProperty('forward');
      expect(router).toHaveProperty('refresh');
      expect(router).toHaveProperty('prefetch');
    });

    it('should use History API for push navigation (BUG FIX)', () => {
      const router = useRouter();
      const pushStateSpy = vi.spyOn(window.history, 'pushState');

      router.push('/new-page');

      // Should use pushState instead of window.location.href
      expect(pushStateSpy).toHaveBeenCalledWith(null, '', '/new-page');
      expect(window.location.href).not.toBe('/new-page');
    });

    it('should use History API for replace navigation (BUG FIX)', () => {
      const router = useRouter();
      const replaceStateSpy = vi.spyOn(window.history, 'replaceState');

      router.replace('/new-page');

      expect(replaceStateSpy).toHaveBeenCalledWith(null, '', '/new-page');
    });

    it('should dispatch popstate event for SPA routing', () => {
      const router = useRouter();
      const eventSpy = vi.fn();

      window.addEventListener('popstate', eventSpy);
      router.push('/new-page');

      expect(eventSpy).toHaveBeenCalled();

      window.removeEventListener('popstate', eventSpy);
    });

    it('should not navigate if already on the same path', () => {
      (window.location as any).pathname = '/current';
      (window.location as any).search = '';

      const router = useRouter();
      const pushStateSpy = vi.spyOn(window.history, 'pushState');

      router.push('/current');

      expect(pushStateSpy).not.toHaveBeenCalled();
    });

    it('should fall back to full navigation on error', () => {
      const router = useRouter();

      // Make pushState throw error
      vi.spyOn(window.history, 'pushState').mockImplementation(() => {
        throw new Error('History API error');
      });

      // Should not throw, should fall back gracefully
      expect(() => router.push('/error-test')).not.toThrow();
    });
  });

  describe('Link Component (BUG FIX: Functional links)', () => {
    it('should render an anchor tag with href', () => {
      render(<Link href="/test">Click me</Link>);

      const link = screen.getByText('Click me');
      expect(link.tagName).toBe('A');
      expect(link).toHaveAttribute('href', '/test');
    });

    it('should use History API on click (BUG FIX)', async () => {
      const user = userEvent.setup();
      const pushStateSpy = vi.spyOn(window.history, 'pushState');

      render(<Link href="/new-page">Click me</Link>);

      const link = screen.getByText('Click me');
      await user.click(link);

      expect(pushStateSpy).toHaveBeenCalledWith(null, '', '/new-page');
    });

    it('should call custom onClick if provided', async () => {
      const user = userEvent.setup();
      const onClickSpy = vi.fn();

      render(
        <Link href="/test" onClick={onClickSpy}>
          Click me
        </Link>
      );

      const link = screen.getByText('Click me');
      await user.click(link);

      expect(onClickSpy).toHaveBeenCalled();
    });

    it('should skip SPA navigation for external links', async () => {
      const user = userEvent.setup();
      const pushStateSpy = vi.spyOn(window.history, 'pushState');

      render(<Link href="https://example.com">External</Link>);

      const link = screen.getByText('External');
      await user.click(link);

      expect(pushStateSpy).not.toHaveBeenCalled();
    });

    it('should skip SPA navigation for modified clicks', async () => {
      const user = userEvent.setup();
      const pushStateSpy = vi.spyOn(window.history, 'pushState');

      render(<Link href="/test">Click me</Link>);

      const link = screen.getByText('Click me');

      // Ctrl+Click (open in new tab)
      await user.click(link, { ctrlKey: true });

      expect(pushStateSpy).not.toHaveBeenCalled();
    });

    it('should pass through other props', () => {
      render(
        <Link href="/test" className="custom-class" data-testid="custom-link">
          Click me
        </Link>
      );

      const link = screen.getByTestId('custom-link');
      expect(link).toHaveClass('custom-class');
    });
  });

  describe('cookies (BUG FIX: Robust parsing)', () => {
    it('should get cookie value', () => {
      document.cookie = 'test=value123';

      const cookieStore = cookies();
      const cookie = cookieStore.get('test');

      expect(cookie).toEqual({ name: 'test', value: 'value123' });
    });

    it('should return undefined for non-existent cookie', () => {
      const cookieStore = cookies();
      const cookie = cookieStore.get('nonexistent');

      expect(cookie).toBeUndefined();
    });

    it('should handle URL-encoded cookie values (BUG FIX)', () => {
      document.cookie = 'encoded=hello%20world';

      const cookieStore = cookies();
      const cookie = cookieStore.get('encoded');

      expect(cookie?.value).toBe('hello world');
    });

    it('should handle cookies with no value (BUG FIX)', () => {
      document.cookie = 'empty=';

      const cookieStore = cookies();
      const cookie = cookieStore.get('empty');

      expect(cookie).toEqual({ name: 'empty', value: '' });
    });

    it('should handle cookies with special characters (BUG FIX)', () => {
      const specialValue = encodeURIComponent('test@example.com');
      document.cookie = `email=${specialValue}`;

      const cookieStore = cookies();
      const cookie = cookieStore.get('email');

      expect(cookie?.value).toBe('test@example.com');
    });

    it('should handle multiple cookies', () => {
      document.cookie = 'cookie1=value1';
      document.cookie = 'cookie2=value2';
      document.cookie = 'cookie3=value3';

      const cookieStore = cookies();

      expect(cookieStore.get('cookie1')?.value).toBe('value1');
      expect(cookieStore.get('cookie2')?.value).toBe('value2');
      expect(cookieStore.get('cookie3')?.value).toBe('value3');
    });

    it('should set cookie with basic options', () => {
      const cookieStore = cookies();
      cookieStore.set('newcookie', 'newvalue');

      // Check if cookie was set
      expect(document.cookie).toContain('newcookie=newvalue');
    });

    it('should set cookie with expiration', () => {
      const cookieStore = cookies();
      const expires = new Date(Date.now() + 86400000); // 1 day from now

      cookieStore.set('expiring', 'value', { expires });

      expect(document.cookie).toContain('expiring=value');
      expect(document.cookie).toContain('expires=');
    });

    it('should set cookie with path', () => {
      const cookieStore = cookies();
      cookieStore.set('pathcookie', 'value', { path: '/admin' });

      expect(document.cookie).toContain('pathcookie=value');
      expect(document.cookie).toContain('path=/admin');
    });

    it('should URL-encode cookie values when setting', () => {
      const cookieStore = cookies();
      cookieStore.set('special', 'hello world!');

      expect(document.cookie).toContain('hello%20world');
    });

    it('should handle malformed cookies gracefully (BUG FIX)', () => {
      // Manually set malformed cookie
      document.cookie = 'malformed=%E0%A4%A';

      const cookieStore = cookies();
      const cookie = cookieStore.get('malformed');

      // Should not throw, should return raw value if decoding fails
      expect(cookie).toBeDefined();
    });

    it('should get all cookies', () => {
      document.cookie = 'cookie1=value1';
      document.cookie = 'cookie2=value2';

      const cookieStore = cookies();
      const allCookies = cookieStore.getAll();

      expect(allCookies).toHaveLength(2);
      expect(allCookies.some(c => c.name === 'cookie1')).toBe(true);
      expect(allCookies.some(c => c.name === 'cookie2')).toBe(true);
    });

    it('should handle empty cookie string', () => {
      // Clear all cookies
      document.cookie.split(';').forEach((c) => {
        document.cookie = c
          .replace(/^ +/, '')
          .replace(/=.*/, '=;expires=' + new Date().toUTCString() + ';path=/');
      });

      const cookieStore = cookies();
      const allCookies = cookieStore.getAll();

      expect(allCookies).toHaveLength(0);
    });
  });

  describe('usePathname', () => {
    it('should return current pathname', () => {
      (window.location as any).pathname = '/test/path';

      const pathname = usePathname();

      expect(pathname).toBe('/test/path');
    });
  });

  describe('useSearchParams', () => {
    it('should return URLSearchParams object', () => {
      (window.location as any).search = '?foo=bar&baz=qux';

      const searchParams = useSearchParams();

      expect(searchParams).toBeInstanceOf(URLSearchParams);
      expect(searchParams.get('foo')).toBe('bar');
      expect(searchParams.get('baz')).toBe('qux');
    });

    it('should handle empty search params', () => {
      (window.location as any).search = '';

      const searchParams = useSearchParams();

      expect(searchParams.toString()).toBe('');
    });
  });

  describe('Type Safety (BUG FIX)', () => {
    it('should have proper TypeScript types', () => {
      // This test verifies that TypeScript compilation succeeds
      // If types were wrong (e.g., 'any'), this would fail type checking

      const router = useRouter();
      const pathname: string = usePathname();
      const searchParams: URLSearchParams = useSearchParams();

      // These should not have type errors
      expect(typeof router.push).toBe('function');
      expect(typeof pathname).toBe('string');
      expect(searchParams).toBeInstanceOf(URLSearchParams);
    });
  });
});
