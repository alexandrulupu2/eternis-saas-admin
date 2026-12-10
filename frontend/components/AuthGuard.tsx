'use client';

import React, { useEffect, useState, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { getAuthSession, isAuth, clearAuthSession } from '../lib/auth';

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [blockMessage, setBlockMessage] = useState<string | null>(null);
  const [canRender, setCanRender] = useState<boolean>(true);
  const redirectTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Interceptor global pe window.fetch pentru a trimite automat token-ul catre backend (port 3001)
  useEffect(() => {
    const originalFetch = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.startsWith('http://localhost:3001/api') && !url.endsWith('/api/login')) {
        const session = getAuthSession();
        const headers = new Headers(init?.headers || {});
        if (session?.token && !headers.has('Authorization')) {
          headers.set('Authorization', `Bearer ${session.token}`);
        }
        const response = await originalFetch(input, { ...init, headers });
        if (response.status === 401) {
          clearAuthSession();
          window.location.replace('/');
        }
        return response;
      }
      return originalFetch(input, init);
    };

    return () => {
      window.fetch = originalFetch;
    };
  }, []);

  // Verificare isAuth() si control pe rute & roluri
  useEffect(() => {
    if (redirectTimerRef.current) {
      clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }

    const triggerBlockedRedirect = (message: string, targetUrl: string) => {
      setCanRender(false);
      setBlockMessage(message);
      redirectTimerRef.current = setTimeout(() => {
        window.location.replace(targetUrl);
      }, 2200);
    };

    const authenticated = isAuth();
    const session = getAuthSession();

    // 1. Pagina publica de Login ('/')
    if (pathname === '/') {
      setBlockMessage(null);
      if (authenticated && session) {
        setCanRender(false);
        const dest = session.role === 'ADMIN' ? '/admin' : `/user?userId=${session.userId}`;
        router.replace(dest);
        return;
      }
      setCanRender(true);
      return;
    }

    // 2. Orice alta ruta (/admin, /user, /credits) necesita isAuth() === true
    if (!authenticated || !session) {
      triggerBlockedRedirect(
        'Acces neautorizat! Nu ești autentificat (isAuth() = false). Te redirecționăm la pagina de login...',
        '/'
      );
      return;
    }

    // 3. Ruta /admin este permisa DOAR pentru rolul ADMIN
    if (pathname.startsWith('/admin') && session.role !== 'ADMIN') {
      triggerBlockedRedirect(
        'Acces interzis! Contul tău are rolul USER și nu poate accesa panoul de Administrare (/admin).',
        `/user?userId=${session.userId}`
      );
      return;
    }

    // 4. Rutele /user si /credits sunt pentru USER (si nu permit schimbarea userId in URL)
    if (pathname.startsWith('/user') || pathname.startsWith('/credits')) {
      if (session.role === 'ADMIN') {
        triggerBlockedRedirect(
          'Ești autentificat ca ADMIN. Te redirecționăm în panoul de administrare (/admin)...',
          '/admin'
        );
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const urlUserId = params.get('userId');
      if (urlUserId !== String(session.userId)) {
        triggerBlockedRedirect(
          `Acces blocat! Nu poți vizualiza datele altui utilizator (ID solicitat: #${urlUserId || '?'}). Revenire la contul tău (#${session.userId})...`,
          `${pathname}?userId=${session.userId}`
        );
        return;
      }
    }

    setBlockMessage(null);
    setCanRender(true);
  }, [pathname, router]);

  // Afisam ecranul de blocare DOAR cand accesul este efectiv interzis
  if (blockMessage) {
    return (
      <div className="fixed inset-0 z-[9999] bg-black text-slate-100 flex items-center justify-center p-6 font-serif">
        <div className="max-w-md w-full bg-[#0f0f12] border-2 border-[#d4af37] rounded-2xl p-8 text-center shadow-[0_0_50px_rgba(212,175,55,0.25)]">
          <div className="w-16 h-16 mx-auto mb-5 rounded-full bg-red-950/60 border border-red-500/60 flex items-center justify-center text-red-400 text-3xl font-bold">
            !
          </div>
          <div className="text-[#d4af37] text-xs tracking-[4px] uppercase font-bold mb-2">
            Protecție Rute • AuthGuard
          </div>
          <h2 className="text-xl font-bold text-white mb-3">Acces Blocat</h2>
          <p className="text-sm text-slate-300 leading-relaxed mb-6">{blockMessage}</p>
          <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
            <div className="h-full bg-[#d4af37] animate-pulse w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!canRender) {
    return <div className="min-h-screen bg-black" />;
  }

  return <>{children}</>;
}
