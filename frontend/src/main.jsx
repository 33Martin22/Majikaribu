import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

// Bootstrap CSS + JS (the JS bundle powers dropdowns, collapse and offcanvas).
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import 'bootstrap-icons/font/bootstrap-icons.css';
import './styles/theme.css';
import './styles/components.css';

import App from './App';
import { AuthProvider } from './context/AuthContext';
import { OrderDraftProvider } from './context/OrderDraftContext';
import { ToastProvider } from './context/ToastContext';
import ScrollToTop from './components/common/ScrollToTop';
import SandboxTools from './components/common/SandboxTools';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <OrderDraftProvider>
            <ScrollToTop />
            <App />
            <SandboxTools />
          </OrderDraftProvider>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
