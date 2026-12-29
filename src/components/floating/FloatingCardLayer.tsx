import { useEffect } from 'react';
import { useTableStore } from '../../store/useTableStore';
import { FloatingCardWindow } from './FloatingCardWindow';
import { FloatingScratchpadWindow } from './FloatingScratchpadWindow';

export function FloatingCardLayer() {
  const windows = useTableStore((s) => s.windows);
  const closeWindow = useTableStore((s) => s.closeWindow);
  const clampWindowsToViewport = useTableStore((s) => s.clampWindowsToViewport);

  // Escape zavře nejvrchnější plovoucí okno
  useEffect(() => {
    if (windows.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const topWin = [...windows].sort((a, b) => b.zIndex - a.zIndex)[0];
      if (topWin) {
        closeWindow(topWin.windowId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [windows, closeWindow]);

  // Při otočení tabletu nebo změně velikosti okna hlídáme, aby okna neutekla mimo obrazovku
  useEffect(() => {
    if (windows.length === 0) return;
    const onResize = () => clampWindowsToViewport();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [windows.length, clampWindowsToViewport]);

  if (windows.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-40">
      {windows.map((win) => (
        <div key={win.windowId} className="pointer-events-auto">
          {win.kind === 'scratchpad' ? (
            <FloatingScratchpadWindow win={win} />
          ) : (
            <FloatingCardWindow win={win} />
          )}
        </div>
      ))}
    </div>
  );
}
