import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import App from './App.jsx';
import './stile.css';

createRoot(document.getElementById('radice')).render(
  <StrictMode>
    {/* "Riduci movimento" del sistema vale per tutte le animazioni di Motion */}
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </StrictMode>,
);
