import React from 'react';
import ReactDOM from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import './index.css';
import Landing from './pages/Landing';
import Login from './pages/Login';
import WorkerHome from './pages/WorkerHome';
import MachineTalk from './pages/MachineTalk';
import Supervisor from './pages/Supervisor';
import MachineMemory from './pages/MachineMemory';
import Admin from './pages/Admin';
import { session } from './lib/api';

function Guard({ roles, children }) {
  const s = session.get();
  const loc = useLocation();
  if (!s) return <Navigate to={`/login/${roles[0]}?next=${encodeURIComponent(loc.pathname)}`} replace />;
  if (!roles.includes(s.user.role)) return <Navigate to="/" replace />;
  return children;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <MotionConfig reducedMotion="user">
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login/:role" element={<Login />} />
        <Route path="/w" element={<Guard roles={['worker', 'supervisor', 'admin']}><WorkerHome /></Guard>} />
        <Route path="/m/:code" element={<Guard roles={['worker', 'supervisor', 'admin']}><MachineTalk /></Guard>} />
        <Route path="/s" element={<Guard roles={['supervisor', 'admin']}><Supervisor /></Guard>} />
        <Route path="/s/machine/:code" element={<Guard roles={['supervisor', 'admin']}><MachineMemory /></Guard>} />
        <Route path="/admin" element={<Guard roles={['admin']}><Admin /></Guard>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
    </MotionConfig>
  </React.StrictMode>,
);

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
