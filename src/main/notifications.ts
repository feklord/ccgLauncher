import { Notification } from 'electron';

/** Referências vivas: sem elas o aviso pode ser coletado e o clique se perde. */
const showing = new Set<Notification>();

/** Aviso do próprio app na área de trabalho. */
export function showNotice(title: string, body: string, onClick: () => void): void {
  if (!Notification.isSupported()) return;
  const notice = new Notification({ title, body });
  showing.add(notice);
  notice.once('click', () => {
    showing.delete(notice);
    onClick();
  });
  notice.once('close', () => showing.delete(notice));
  notice.show();
}
