import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { z } from 'zod';
import './index.css';
import App from './App.jsx';

// Disable Zod v4 JIT `new Function` probe so strict CSP (`script-src 'self'`) emits zero violations
z.config({ jitless: true });

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
