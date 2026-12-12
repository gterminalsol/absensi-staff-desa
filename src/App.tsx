import { useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { LoginView } from './components/LoginView';
import { StaffDashboard } from './components/StaffDashboard';
import { User } from './types';
import {
  ensureDefaultAdmin,
  getSessionUserId,
  getUsers,
  setSessionUserId,
} from './utils/storage';

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const users = ensureDefaultAdmin();
    const sessionId = getSessionUserId();
    if (!sessionId) return null;
    return users.find((u) => u.id === sessionId) || null;
  });

  useEffect(() => {
    ensureDefaultAdmin();
  }, []);

  const handleLoginSuccess = (user: User) => {
    setSessionUserId(user.id);
    setCurrentUser(user);
  };

  const handleLogout = () => {
    setSessionUserId(null);
    setCurrentUser(null);
  };

  // Keep user state synced if needed
  useEffect(() => {
    if (currentUser) {
      const fresh = getUsers().find((u) => u.id === currentUser.id);
      if (!fresh) {
        handleLogout();
      }
    }
  }, [currentUser]);

  if (!currentUser) {
    return <LoginView onLoginSuccess={handleLoginSuccess} />;
  }

  if (currentUser.role === 'admin') {
    return <AdminDashboard adminUser={currentUser} onLogout={handleLogout} />;
  }

  return <StaffDashboard user={currentUser} onLogout={handleLogout} />;
}
