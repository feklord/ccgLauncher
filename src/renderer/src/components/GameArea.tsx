import { useEffect, useRef } from 'react';

/**
 * Espaço reservado para o jogo. A página é desenhada pelo processo principal
 * por cima deste elemento; aqui só informamos onde ele está.
 */
export function GameArea({ sessionId }: { sessionId: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const report = () => {
      const { x, y, width, height } = element.getBoundingClientRect();
      void window.ccg.sessions.setVisible(sessionId, { x, y, width, height });
    };
    const observer = new ResizeObserver(report);
    observer.observe(element);
    window.addEventListener('resize', report);
    report();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', report);
      void window.ccg.sessions.setVisible(null, null);
    };
  }, [sessionId]);

  return <div ref={ref} className="game-area" data-testid="game-area" />;
}
