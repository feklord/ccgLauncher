import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { applyTheme } from './theme';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('Elemento #root não encontrado');

const render = () =>
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

// Ajustes de layout para os botões de janela do macOS.
if (navigator.userAgent.includes('Macintosh')) document.documentElement.classList.add('mac');

// A cor escolhida entra antes do primeiro desenho; se falhar, fica o roxo padrão.
void window.ccg.settings
  .get()
  .then(({ settings }) => applyTheme(settings.theme))
  .catch((error: unknown) => console.error(error))
  .finally(render);
