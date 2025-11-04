// Mock Next.js modules for Stack Auth compatibility with Vite

import type { ReactNode, AnchorHTMLAttributes } from 'react';

/**
 * Router interface matching Next.js useRouter return type
 */
interface Router {
  push: (url: string) => void;
  replace: (url: string) => void;
  back: () => void;
  forward: () => void;
  refresh: () => void;
  prefetch: () => Promise<void>;
}

/**
 * Navigate using History API for SPA-style navigation without full page reload.
 * Note: Requires app to listen for popstate events or use React Router integration.
 */
const navigateWithHistory = (url: string, replace = false): void => {
  try {
    const currentPath = window.location.pathname + window.location.search;
    if (currentPath !== url) {
      if (replace) {
        window.history.replaceState(null, '', url);
      } else {
        window.history.pushState(null, '', url);
      }
      // Dispatch popstate event to notify app of navigation
      window.dispatchEvent(new PopStateEvent('popstate', { state: null }));
    }
  } catch (error) {
    // Fallback to full page navigation if History API fails
    console.warn('[next-mocks] History API navigation failed, falling back to full page load:', error);
    if (replace) {
      window.location.replace(url);
    } else {
      window.location.href = url;
    }
  }
};

// Mock next/navigation
export const useRouter = (): Router => ({
  push: (url: string) => navigateWithHistory(url, false),
  replace: (url: string) => navigateWithHistory(url, true),
  back: () => window.history.back(),
  forward: () => window.history.forward(),
  refresh: () => window.location.reload(),
  prefetch: () => Promise.resolve(),
});

export const usePathname = (): string => window.location.pathname;
export const useSearchParams = (): URLSearchParams => new URLSearchParams(window.location.search);
export const redirect = (url: string): void => { navigateWithHistory(url, false); };
export const notFound = (): never => { throw new Error('Not Found'); };
export const RedirectType = { push: 'push', replace: 'replace' } as const;

// Mock next/link
interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  children: ReactNode;
}

/**
 * Mock Link component that renders an actual anchor tag with SPA navigation.
 */
export default function Link({ href, children, onClick, ...props }: LinkProps): JSX.Element {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>): void => {
    // Call custom onClick if provided
    onClick?.(e);

    // Skip SPA navigation if default prevented or modified click
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return;
    }

    // Skip external links
    if (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('//')) {
      return;
    }

    e.preventDefault();
    navigateWithHistory(href, false);
  };

  return (
    <a href={href} onClick={handleClick} {...props}>
      {children}
    </a>
  );
}

// Mock next/headers
interface Cookie {
  name: string;
  value: string;
}

interface CookieStore {
  get: (name: string) => Cookie | undefined;
  set: (name: string, value: string, options?: { expires?: Date; path?: string; domain?: string; secure?: boolean; sameSite?: 'strict' | 'lax' | 'none' }) => void;
  getAll: () => Cookie[];
}

/**
 * Parse cookies with proper handling of edge cases and URL decoding.
 */
const parseCookies = (): Map<string, string> => {
  const cookieMap = new Map<string, string>();

  if (!document.cookie) {
    return cookieMap;
  }

  const cookies = document.cookie.split(';');
  for (const cookie of cookies) {
    const trimmed = cookie.trim();
    const equalsIndex = trimmed.indexOf('=');

    if (equalsIndex === -1) {
      // Cookie with no value
      continue;
    }

    const name = trimmed.substring(0, equalsIndex).trim();
    const value = trimmed.substring(equalsIndex + 1).trim();

    if (name) {
      try {
        // Decode cookie value, handling malformed encoding gracefully
        cookieMap.set(name, decodeURIComponent(value));
      } catch {
        // If decoding fails, use raw value
        cookieMap.set(name, value);
      }
    }
  }

  return cookieMap;
};

export const cookies = (): CookieStore => {
  const cookieMap = parseCookies();

  return {
    get: (name: string) => {
      const value = cookieMap.get(name);
      return value !== undefined ? { name, value } : undefined;
    },
    set: (name: string, value: string, options = {}) => {
      let cookieString = `${name}=${encodeURIComponent(value)}`;

      if (options.expires) {
        cookieString += `; expires=${options.expires.toUTCString()}`;
      }
      if (options.path) {
        cookieString += `; path=${options.path}`;
      }
      if (options.domain) {
        cookieString += `; domain=${options.domain}`;
      }
      if (options.secure) {
        cookieString += '; secure';
      }
      if (options.sameSite) {
        cookieString += `; samesite=${options.sameSite}`;
      }

      document.cookie = cookieString;
    },
    getAll: () => {
      return Array.from(cookieMap.entries()).map(([name, value]) => ({ name, value }));
    }
  };
};

export const headers = (): Headers => new Headers();