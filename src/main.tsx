import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import cryptoShim from './utils/cryptoShim';

// Ensure browser environments have synchronous createHash, randomBytes, etc.
if (typeof window !== 'undefined') {
  const g = window as any;
  if (!g.crypto) {
    g.crypto = cryptoShim;
  } else {
    if (!g.crypto.createHash) {
      try {
        g.crypto.createHash = cryptoShim.createHash;
        g.crypto.createHmac = cryptoShim.createHmac;
      } catch {
        // In case window.crypto properties are non-configurable, define property or fallback
        try {
          Object.defineProperty(g.crypto, 'createHash', {
            value: cryptoShim.createHash,
            writable: true,
            configurable: true,
          });
        } catch {
          // ignore
        }
      }
    }
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
