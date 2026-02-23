// src/App.jsx
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AdminProtectedRoute from './components/AdminProtectedRoute';

// Auth Pages
import LoginPage    from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import AdminLogin   from './pages/auth/AdminLogin';

// Admin Pages
import DashboardPage    from './pages/DashboardPage';
import CalendarPage     from './pages/CalendarPage';
import SchedulePage     from './pages/SchedulePage';
import CreateEventPage  from './pages/CreateEventPage';
import EditEventPage    from './pages/EditEventPage';
import ProfilePage      from './pages/Profilepage';
import ApprovalPage     from './pages/ApprovalPage';

// User Pages
import UserDashboard        from './userpage/userDashboard';
import UserCalendar         from './userpage/userCalendar';
import UserSchedule         from './userpage/userSchedule';          // ← updated
import UserCreateEventPage  from './userpage/userCreateEventPage';   // ← new
import UserEditEventPage from './userpage/userEditEventPage';

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* ── Public ─────────────────────────────────────────────────────── */}
          <Route path="/login"        element={<LoginPage />} />
          <Route path="/register"     element={<RegisterPage />} />
          <Route path="/admin/login"  element={<AdminLogin />} />

          {/* ── Admin-only ─────────────────────────────────────────────────── */}
          <Route path="/dashboard"   element={<AdminProtectedRoute><DashboardPage /></AdminProtectedRoute>} />
          <Route path="/calendar"    element={<AdminProtectedRoute><CalendarPage /></AdminProtectedRoute>} />
          <Route path="/schedule"    element={<AdminProtectedRoute><SchedulePage /></AdminProtectedRoute>} />
          <Route path="/create-event" element={<AdminProtectedRoute><CreateEventPage /></AdminProtectedRoute>} />
          <Route path="/edit-event/:id" element={<AdminProtectedRoute><EditEventPage /></AdminProtectedRoute>} />
          <Route path="/admin/profile"     element={<AdminProtectedRoute><ProfilePage /></AdminProtectedRoute>} />

          {/* Event approval dashboard — admin only */}
          <Route
            path="/approve-schedule"
            element={<AdminProtectedRoute><ApprovalPage /></AdminProtectedRoute>}
          />

          {/* ── User-only ──────────────────────────────────────────────────── */}
          <Route path="/user/dashboard"     element={<ProtectedRoute><UserDashboard /></ProtectedRoute>} />
          <Route path="/user/calendar"      element={<ProtectedRoute><UserCalendar /></ProtectedRoute>} />
          <Route path="/user/schedule"      element={<ProtectedRoute><UserSchedule /></ProtectedRoute>} />
         <Route path="/user/profile"  element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
         <Route path="/user/edit-event/:id" element={<UserEditEventPage />} />

          {/* New: user event submission */}
          <Route
            path="/user/create-event"
            element={<ProtectedRoute><UserCreateEventPage /></ProtectedRoute>}
          />

          {/* ── Catch-all ──────────────────────────────────────────────────── */}
          <Route path="/"  element={<Navigate to="/dashboard" replace />} />
          <Route path="*"  element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;