import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { TvModeProvider } from './context/TvModeContext.jsx';
import { ToastProvider } from './components/Toast.jsx';
import { IS_MOCK_MODE } from './api/client.js';
import App from './App.jsx';
import './index.css';

const Router = IS_MOCK_MODE ? HashRouter : BrowserRouter;

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Router>
      <AuthProvider>
        <TvModeProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </TvModeProvider>
      </AuthProvider>
    </Router>
  </React.StrictMode>
);
