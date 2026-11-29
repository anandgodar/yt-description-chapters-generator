import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

type Kind = 'status' | 'alert';
const Ctx = createContext<(kind: Kind, text: string) => void>(() => {});

export function useAnnounce() {
  return useContext(Ctx);
}

/** One polite status region and one alert region; `announce` re-announces repeated text. */
export function LiveRegions({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState('');
  const [alert, setAlert] = useState('');
  const seq = useRef(0);
  const announce = useCallback((kind: Kind, text: string) => {
    const n = ++seq.current;
    const set = kind === 'status' ? setStatus : setAlert;
    set('');
    setTimeout(() => { if (n === seq.current) set(text); }, 30);
  }, []);
  return (
    <Ctx.Provider value={announce}>
      {children}
      <div className="live">
        <div role="status" aria-live="polite" data-testid="status-region">{status}</div>
        <div role="alert" data-testid="alert-region">{alert}</div>
      </div>
    </Ctx.Provider>
  );
}
