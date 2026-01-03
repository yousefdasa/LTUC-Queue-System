
import React, { useState, useEffect } from 'react';
import { StudentKiosk } from './screens/StudentKiosk';
import { AdminDashboard } from './screens/AdminDashboard';
import { EmployeeDashboard } from './screens/EmployeeDashboard';
import { TVDisplay } from './screens/TVDisplay';

function App() {
  const [view, setView] = useState<'kiosk' | 'admin' | 'employee' | 'tv'>('kiosk');
  const [currentOffice, setCurrentOffice] = useState<number | null>(null);

  useEffect(() => {
    // Simple URL parameter routing to access TV mode or Admin mode directly
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    
    if (mode === 'tv') {
      setView('tv');
    } else if (mode === 'admin') {
      setView('admin');
    }
  }, []);

  const handleLogin = (viewType: 'admin' | 'employee', officeId?: number) => {
    if (viewType === 'employee' && officeId) {
      setCurrentOffice(officeId);
      setView('employee');
    } else {
      setView('admin');
    }
  };

  const handleLogout = () => {
    setView('kiosk');
    setCurrentOffice(null);
  };

  return (
    <div className="min-h-screen bg-gray-100 font-sans text-right dir-rtl relative" dir="rtl">
      {view === 'kiosk' && (
        <StudentKiosk onAdminLogin={handleLogin} />
      )}
      
      {view === 'admin' && (
        <AdminDashboard />
      )}

      {view === 'employee' && currentOffice && (
        <EmployeeDashboard officeId={currentOffice} onLogout={handleLogout} />
      )}

      {view === 'tv' && (
        <TVDisplay />
      )}
      
      {view !== 'tv' && (
        <div className="fixed bottom-0 left-0 right-0 py-4 px-6 text-center pointer-events-none z-50 bg-gradient-to-t from-gray-100 via-gray-100/80 to-transparent">
          <p className="text-gray-600 text-sm md:text-base font-bold font-sans tracking-wide drop-shadow-sm">
            Developed by YOUSEF DASA <span className="mx-2 text-uni-600">||</span> تم التطوير بواسطة يوسف دسه
          </p>
        </div>
      )}
    </div>
  );
}

export default App;
