
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  Lock,
  AlertCircle,
  Loader2,
  Calendar,
  Clock,
  X,
  User,
  MapPin,
  Info,
} from 'lucide-react';
import { EventForm } from '../components/calendar/EventForm';
import { useEvents } from '../hooks/useEvents';
import { supabase } from '../lib/supabase';

// Import user layout — adjust the path to match your project
import UserLayout from '../components/layout/UserLayout';

const UserCreateEventPage = () => {
  const navigate = useNavigate();
  const { createEvent, error: eventsError } = useEvents();

  const [loading, setLoading]               = useState(false);
  const [error, setError]                   = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authLoading, setAuthLoading]       = useState(true);
  const [showModal, setShowModal]           = useState(false);
  const [pendingData, setPendingData]       = useState(null);
  const [userName, setUserName]             = useState('');

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          setIsAuthenticated(true);
          setUserName(user.user_metadata?.full_name || user.email || 'Unknown');
        } else {
          setIsAuthenticated(false);
        }
      } catch (err) {
        console.error(err);
        setIsAuthenticated(false);
      } finally {
        setAuthLoading(false);
      }
    };
    checkAuth();
  }, []);

  const handleFormSubmit = (formData) => {
    if (!isAuthenticated) { setError('You must be logged in to create events'); return; }
    setPendingData(formData);
    setShowModal(true);
  };

  const handleConfirm = async () => {
    if (!pendingData) return;
    setLoading(true);
    setError('');

    // Pass false (isAdmin=false) so approval_status is set to "pending"
    const { success, data, error: createError } = await createEvent(pendingData, false);

    if (success) {
      navigate('/user/schedule', {
        state: { message: 'Event submitted! It will appear once approved by an admin.', eventTitle: data.title },
      });
    } else {
      setError(createError || 'Failed to submit event');
      setLoading(false);
      setShowModal(false);
    }
  };

  const handleCancel = () => navigate('/user/calendar');
  const handleLogin  = () => navigate('/login', { state: { from: '/user/create-event' } });

  const formatDateSummary = (dateStr) => {
    if (!dateStr) return 'TBD';
    return new Date(dateStr).toLocaleDateString('en-US', {
      weekday: 'short', month: 'long', day: 'numeric',
    });
  };

  if (authLoading) return (
    <UserLayout>
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin mb-4" />
        <p className="text-slate-500 font-medium">Verifying credentials…</p>
      </div>
    </UserLayout>
  );

  if (!isAuthenticated) return (
    <UserLayout>
      <div className="flex items-center justify-center min-h-[70vh] px-4">
        <div className="max-w-md w-full bg-white rounded-xl shadow-lg border border-slate-100 overflow-hidden">
          <div className="p-8 text-center">
            <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-6">
              <Lock className="w-8 h-8 text-blue-600" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Sign in Required</h2>
            <p className="text-slate-600 mb-8">You need to be logged in to request an event.</p>
            <div className="space-y-3">
              <button onClick={handleLogin}  className="w-full px-4 py-2.5 bg-blue-600 text-white rounded-lg">Log In</button>
              <button onClick={handleCancel} className="w-full px-4 py-2.5 text-slate-700 rounded-lg border border-transparent hover:border-slate-200">Back to Calendar</button>
            </div>
          </div>
        </div>
      </div>
    </UserLayout>
  );

  return (
    <UserLayout>
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 space-y-6">

        {/* Header */}
        <div className="flex flex-row items-center justify-between w-full border-b border-gray-100 pb-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Create a Schedule</h1>
            <p className="text-sm text-slate-500 mt-1">Submit your request for admin approval.</p>
          </div>
          <button onClick={handleCancel} className="inline-flex items-center px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg">
            Calendar <ChevronRight className="w-4 h-4 ml-1" />
          </button>
        </div>

        {/* Approval notice */}
        <div className="flex items-start gap-3 p-4 bg-blue-50 border border-blue-200 rounded-xl text-blue-800 text-sm">
          <Info className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Approval required</p>
            <p className="mt-0.5 text-blue-700">Your schedule will be reviewed by an admin before it appears on the calendar. You can track its status in <strong>Schedule Requests</strong>.</p>
          </div>
        </div>

        {/* Error */}
        {(error || eventsError) && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 mt-0.5" />
            <div className="text-red-700">
              <h3 className="text-sm font-semibold">Unable to submit event</h3>
              <p className="text-sm mt-1">{error || eventsError}</p>
            </div>
          </div>
        )}

        {/* Form */}
        <div className="max-w-3xl mx-auto w-full">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="h-1.5 bg-blue-600 w-full" />
            <div className="p-6 sm:p-8">
              <EventForm
                onSubmit={handleFormSubmit}
                onCancel={handleCancel}
                loading={loading}
                userName={userName}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {showModal && pendingData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex justify-between items-start">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Submit Event Request</h3>
                <p className="text-sm text-slate-500 mt-1">Review details before submitting for approval.</p>
              </div>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="mt-1 p-2 bg-blue-50 rounded-lg text-blue-600"><Calendar className="w-5 h-5" /></div>
                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Event Title</p>
                  <p className="text-slate-900 font-medium">{pendingData.title}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="mt-1 p-2 bg-blue-50 rounded-lg text-blue-600"><Clock className="w-5 h-5" /></div>
                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Date & Time</p>
                  <p className="text-slate-900 font-medium">
                    {formatDateSummary(pendingData.event_date)} · {pendingData.start_time} – {pendingData.end_time}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="mt-1 p-2 bg-blue-50 rounded-lg text-blue-600"><MapPin className="w-5 h-5" /></div>
                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Location</p>
                  <p className="text-slate-900 font-medium">{pendingData.location}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="mt-1 p-2 bg-blue-50 rounded-lg text-blue-600"><User className="w-5 h-5" /></div>
                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Facilitated by</p>
                  <p className="text-slate-900 font-medium">{pendingData.facilitator || pendingData.created_by}</p>
                </div>
              </div>
              {pendingData.description && (
                <div className="bg-slate-50 p-3 rounded-lg text-sm text-slate-600">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Required Attendees</p>
                  <p>{pendingData.description}</p>
                </div>
              )}

              {/* Pending notice inside modal */}
              <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                <Clock className="w-4 h-4 flex-shrink-0" />
                This event will be marked <strong className="mx-1">Pending</strong> until an admin approves it.
              </div>
            </div>

            <div className="p-4 bg-slate-50 flex gap-3 justify-end border-t border-slate-100">
              <button onClick={() => setShowModal(false)} disabled={loading} className="px-4 py-2 text-sm font-medium text-slate-700 border rounded-lg hover:bg-white">
                Keep Editing
              </button>
              <button onClick={handleConfirm} disabled={loading} className="flex items-center px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg">
                {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                Submit for Approval
              </button>
            </div>
          </div>
        </div>
      )}
    </UserLayout>
  );
};

export default UserCreateEventPage;