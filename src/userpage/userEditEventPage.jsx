// src/pages/user/UserEditEventPage.jsx
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import UserLayout from '../components/layout/UserLayout';
import { EventForm } from '../components/calendar/EventForm';
import { useEvents } from '../hooks/useEvents';
import { supabase, EVENT_STATUS } from '../lib/supabase';
import { AlertCircle, Loader2, ArrowLeft, ChevronRight } from 'lucide-react';

export default function UserEditEventPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { events, updateEvent, loading, isOwner } = useEvents();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [userName, setUserName] = useState('');

  const eventToEdit = events.find(e => e.id === id);

  // ── Auth check ──────────────────────────────────────────────────────────────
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
      } catch {
        setIsAuthenticated(false);
      } finally {
        setAuthLoading(false);
      }
    };
    checkAuth();
  }, []);

  // ── Guard: event not found ──────────────────────────────────────────────────
  useEffect(() => {
    if (!loading && !eventToEdit && id) {
      navigate('/user/calendar', {
        state: { message: 'Event not found or may have been deleted.', type: 'error' },
      });
    }
  }, [eventToEdit, loading, id, navigate]);

  // ── Submit ──────────────────────────────────────────────────────────────────
  const handleSubmit = async (formData) => {
    if (!id || !isAuthenticated) {
      setError('You must be logged in to edit events.');
      return;
    }
    setIsSubmitting(true);
    setError('');
    try {
      const { success, error: updateError } = await updateEvent(id, { ...formData, id });
      if (success) {
        navigate('/user/calendar', {
          state: { message: 'Event updated successfully!', type: 'success' },
        });
      } else {
        setError(updateError || 'Failed to update event. Please try again.');
      }
    } catch {
      setError('An unexpected error occurred. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Loading ─────────────────────────────────────────────────────────────────
  if (authLoading || (loading && !eventToEdit)) {
    return (
      <UserLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh]">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin mb-4" />
          <p className="text-slate-500 font-medium">Loading event details…</p>
        </div>
      </UserLayout>
    );
  }

  if (!isAuthenticated) {
    return (
      <UserLayout>
        <div className="flex items-center justify-center min-h-[70vh] px-4">
          <div className="max-w-md w-full bg-white rounded-xl shadow-lg border border-slate-100 p-8 text-center">
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Sign in Required</h2>
            <p className="text-slate-600 mb-6">You need to be logged in to edit events.</p>
            <button
              onClick={() => navigate('/login', { state: { from: `/user/edit-event/${id}` } })}
              className="w-full px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Log In
            </button>
          </div>
        </div>
      </UserLayout>
    );
  }

  if (!eventToEdit) {
    return (
      <UserLayout>
        <div className="max-w-7xl mx-auto px-4 py-12 text-center">
          <h2 className="text-xl font-semibold text-slate-700 mb-2">Event Not Found</h2>
          <p className="text-slate-500 mb-6">The event you're trying to edit may have been deleted.</p>
          <button onClick={() => navigate('/user/calendar')} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
            Back to Calendar
          </button>
        </div>
      </UserLayout>
    );
  }

  return (
    <UserLayout>
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">

        {/* Header */}
        <div className="flex flex-row items-center justify-between w-full border-b border-gray-200 pb-5">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/user/calendar')}
              className="inline-flex items-center px-3 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors text-sm font-medium"
            >
              <ArrowLeft className="w-4 h-4 mr-1" />Back
            </button>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Edit Event</h1>
              <p className="text-sm text-slate-500 mt-1">
                {eventToEdit.status === EVENT_STATUS.POSTPONED
                  ? 'Reschedule this postponed event'
                  : 'Update your event details'}
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate('/user/calendar')}
            className="hidden sm:inline-flex items-center px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors text-sm"
          >
            Go to Calendar <ChevronRight className="w-4 h-4 ml-1" />
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
            <div className="text-red-700">
              <p className="text-sm font-semibold">Unable to update event</p>
              <p className="text-sm mt-1">{error}</p>
            </div>
          </div>
        )}

        {/* Form */}
        <div className="max-w-3xl mx-auto w-full">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="h-1.5 bg-blue-600 w-full" />
            <div className="p-6 sm:p-8">
              <EventForm
                initialData={eventToEdit}
                onSubmit={handleSubmit}
                onCancel={() => navigate('/user/calendar')}
                loading={isSubmitting}
                editMode={true}
                userName={userName}
              />
            </div>
          </div>
        </div>

      </div>
    </UserLayout>
  );
}