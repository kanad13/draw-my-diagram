/**
 * Browser entry point mounting the PresentMyDiagrams React application.
 *
 * Imports `styles.css` before rendering `<App />` so Tailwind utility classes
 * and React Flow base styles apply on the initial frame.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
