import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { registerWebMCPTools } from './lib/webmcp';

registerWebMCPTools();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

const splash = document.getElementById('vl-splash');
if (splash) {
  requestAnimationFrame(() => {
    splash.classList.add('vl-hide');
    setTimeout(() => splash.remove(), 320);
  });
}
