import { useCallback, useEffect, useRef } from 'react';

interface Props {
  sessionId: string;
  /** true na grade: a página é reduzida para caber. */
  fit: boolean;
}

/**
 * Espaço reservado para o jogo. A página é desenhada pelo processo principal
 * por cima deste elemento; aqui só informamos onde ele está.
 */
export function GameArea({ sessionId, fit }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const sent = useRef('');

  const report = useCallback(() => {
    const element = ref.current;
    if (!element) return;
    const { x, y, width, height } = element.getBoundingClientRect();
    const key = [sessionId, fit, x, y, width, height].join();
    if (key === sent.current) return;
    sent.current = key;
    void window.ccg.sessions.place(sessionId, { x, y, width, height }, fit);
  }, [sessionId, fit]);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(report);
    observer.observe(element);
    window.addEventListener('resize', report);
    report();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', report);
      sent.current = '';
      void window.ccg.sessions.place(sessionId, null, false);
    };
  }, [sessionId, report]);

  // Um painel pode mudar de lugar sem mudar de tamanho: conferimos a cada render.
  useEffect(report);

  return <div ref={ref} className="game-area" data-testid="game-area" />;
}
