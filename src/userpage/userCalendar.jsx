// src/pages/user/UserCalendar.js
import { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { DayPicker } from 'react-day-picker';
import 'react-day-picker/dist/style.css';

import MonthView from '../components/calendar/MonthView';
import DateUtils from '../utils/dateUtils';
import { useEvents } from '../hooks/useEvents';
import UserLayout from '../components/layout/UserLayout';
import { EVENT_STATUS, APPROVAL_STATUS, getStatusStyles, formatStatus } from '../lib/supabase';
import { Calendar, Clock, MapPin, User, X, AlertCircle, ChevronLeft, ChevronRight, Eye, Trash2, Loader2, Pencil } from 'lucide-react';

// ── Delete Confirmation Modal ─────────────────────────────────────────────────
const DeleteModal = ({ event, onConfirm, onCancel, loading }) => (
  <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
    <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 animate-scale-in">
      <h3 className="text-lg font-bold text-slate-900 mb-2">Delete Event?</h3>
      <p className="text-sm text-slate-600 mb-6">
        Are you sure you want to delete <span className="font-medium">"{event.title}"</span>? This cannot be undone.
      </p>
      <div className="flex gap-3 justify-end">
        <button onClick={onCancel} disabled={loading} className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors">
          Cancel
        </button>
        <button onClick={onConfirm} disabled={loading} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors disabled:opacity-50">
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          Delete
        </button>
      </div>
    </div>
  </div>
);

export default function UserCalendar() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [successType, setSuccessType] = useState('success');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const eventsPerPage = 3;
  const navigate = useNavigate();

  const {
    events,
    loading,
    deleteEvent,
    getCalendarEvents,
    getUpcomingScheduledEvents,
    isOwner,
  } = useEvents();

  const location = useLocation();
  const pickerRef = useRef(null);

  useEffect(() => {
    if (location.state?.message) {
      setSuccessMessage(location.state.message);
      setSuccessType(location.state.type || 'success');
      const timer = setTimeout(() => { setSuccessMessage(''); setSuccessType('success'); }, 3000);
      return () => clearTimeout(timer);
    }
  }, [location.state]);

  const getFacilitatorDisplayName = (event) => {
    if (!event) return 'Unknown';
    if (event.facilitator) return event.facilitator;
    if (event.created_by && !event.created_by.includes('-') && event.created_by.length < 50) return event.created_by;
    return 'Not assigned';
  };

  const getCreatedByDisplayName = (event) => {
    if (!event) return 'Unknown';
    if (event.created_by_name) return event.created_by_name;
    if (event.created_by && !event.created_by.includes('-') && event.created_by.length < 50) return event.created_by;
    return 'Unknown User';
  };

  const isEventPast = (event) => {
    if (!event.event_date) return false;
    const eventDate = new Date(event.event_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return eventDate < today;
  };

  const getMonthlyEvents = (allEvents) => {
    const monthStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
    const monthEnd = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
    monthStart.setHours(0, 0, 0, 0);
    monthEnd.setHours(23, 59, 59, 999);
    return allEvents.filter(event => {
      if (!event.event_date) return false;
      const eventDate = new Date(event.event_date);
      return eventDate >= monthStart && eventDate <= monthEnd;
    });
  };

  const getMonthlyEventCounts = () => {
    // ── Only count APPROVED events ──
    const approvedEvents = events.filter(e => e.approval_status === APPROVAL_STATUS.APPROVED);
    const monthlyEvents = getMonthlyEvents(approvedEvents);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const upcomingEvents = monthlyEvents.filter(event => new Date(event.event_date) >= today);
    return {
      upcoming:  upcomingEvents.filter(e => e.status === EVENT_STATUS.SCHEDULED).length,
      postponed: upcomingEvents.filter(e => e.status === EVENT_STATUS.POSTPONED).length,
      cancelled: upcomingEvents.filter(e => e.status === EVENT_STATUS.CANCELLED).length,
      total:     monthlyEvents.length,
    };
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) setPickerOpen(false);
    };
    if (pickerOpen) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [pickerOpen]);

  useEffect(() => {
    const handleEscapeKey = (e) => {
      if (e.key === 'Escape' && selectedEvent) handleCloseModal();
    };
    document.addEventListener('keydown', handleEscapeKey);
    return () => document.removeEventListener('keydown', handleEscapeKey);
  }, [selectedEvent]);

  useEffect(() => { setCurrentPage(1); }, [currentDate]);

  /* ================= DATA ================= */
  const monthlyEventCounts = getMonthlyEventCounts();

  // ── Only show APPROVED events on the calendar grid ──
  const calendarEvents = getCalendarEvents()
    .filter(e => e.approval_status === APPROVAL_STATUS.APPROVED)
    .map(event => ({
      ...event,
      start: new Date(`${event.event_date}T${event.start_time}`),
      end:   new Date(`${event.event_date}T${event.end_time}`),
      id:    event.id,
      isPast: isEventPast(event),
    }));

  // ── Only show APPROVED upcoming events in sidebar ──
  const monthlyUpcomingEvents = getMonthlyEvents(
    getUpcomingScheduledEvents(1000).filter(e => e.approval_status === APPROVAL_STATUS.APPROVED)
  )
    .filter(event => !isEventPast(event))
    .sort((a, b) => new Date(a.event_date) - new Date(b.event_date));

  const indexOfLastEvent  = currentPage * eventsPerPage;
  const indexOfFirstEvent = indexOfLastEvent - eventsPerPage;
  const currentEvents     = monthlyUpcomingEvents.slice(indexOfFirstEvent, indexOfLastEvent);
  const totalPages        = Math.ceil(monthlyUpcomingEvents.length / eventsPerPage);

  const handleNext  = useCallback(() => setCurrentDate(DateUtils.navigateMonth(currentDate, 'next')), [currentDate]);
  const handlePrev  = useCallback(() => setCurrentDate(DateUtils.navigateMonth(currentDate, 'prev')), [currentDate]);
  const handleEventClick = useCallback((event) => setSelectedEvent(event), []);
  const handleCloseModal = useCallback(() => setSelectedEvent(null), []);
  const handleTodayClick = useCallback(() => { setCurrentDate(new Date()); setPickerOpen(false); }, []);
  const handleMonthSelect = useCallback((month) => { setCurrentDate(month); setPickerOpen(false); }, []);

  const nextPage = () => { if (currentPage < totalPages) setCurrentPage(p => p + 1); };
  const prevPage = () => { if (currentPage > 1) setCurrentPage(p => p - 1); };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    const { success, error } = await deleteEvent(deleteTarget.id);
    setDeleteLoading(false);
    if (success) {
      setDeleteTarget(null);
      setSelectedEvent(null);
      setSuccessMessage(`"${deleteTarget.title}" has been deleted.`);
      setSuccessType('success');
      setTimeout(() => setSuccessMessage(''), 3000);
    } else {
      setSuccessMessage(error || 'Failed to delete event.');
      setSuccessType('error');
    }
  };

  /* ================= RENDER ================= */
  return (
    <UserLayout>
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-1 py-1 space-y-4 text-left">

        {/* HEADER */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Team Calendar</h1>
            <p className="text-sm text-slate-500 mt-1">View all approved team schedule</p>
          </div>
        </div>

        {/* Feedback banner */}
        {successMessage && (
          <div className={`p-4 rounded-lg text-sm font-medium animate-fade-in flex items-start gap-3 ${
            successType === 'error' ? 'bg-red-50 border border-red-200 text-red-700' : 'bg-emerald-50 border border-emerald-200 text-emerald-700'
          }`}>
            <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
            <div>{successMessage}</div>
          </div>
        )}

        {/* TOOLBAR */}
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 shadow-sm">
          <div className="flex items-center gap-3 relative" ref={pickerRef}>
            <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden shadow-sm">
              <button onClick={handlePrev} className="px-3 py-2 hover:bg-gray-50 transition-colors">‹</button>
              <button onClick={handleTodayClick} className="px-4 py-2 text-sm font-semibold border-x border-slate-200 hover:bg-gray-50 transition-colors">Today</button>
              <button onClick={handleNext} className="px-3 py-2 hover:bg-gray-50 transition-colors">›</button>
            </div>
            <button
              onClick={() => setPickerOpen(!pickerOpen)}
              className="inline-flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-lg bg-white shadow-sm text-sm font-semibold hover:bg-gray-50 transition-colors"
            >
              {format(currentDate, 'MMMM yyyy')}
              <span className="text-slate-400">▾</span>
            </button>
            {pickerOpen && (
              <div className="absolute top-12 left-0 bg-white border border-slate-200 rounded-xl shadow-lg p-3 z-30">
                <DayPicker mode="single" captionLayout="dropdown" month={currentDate} onMonthChange={handleMonthSelect} className="text-sm" />
              </div>
            )}
          </div>
        </div>

        {/* MAIN CONTENT */}
        {loading && !events.length ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

            {/* Calendar grid */}
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden min-h-[600px]">
              <MonthView currentDate={currentDate} events={calendarEvents} onEventClick={handleEventClick} />
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Event Overview */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Schedule Overview</h3>
                <p className="text-xs text-slate-500 mb-4">{format(currentDate, 'MMMM yyyy')}</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-blue-50 rounded-lg text-center border border-blue-100">
                    <span className="block text-2xl font-bold text-blue-600">{monthlyEventCounts.upcoming}</span>
                    <span className="text-xs text-blue-600 font-medium">Upcoming</span>
                  </div>
                  <div className="p-3 bg-yellow-50 rounded-lg text-center border border-yellow-100">
                    <span className="block text-2xl font-bold text-yellow-600">{monthlyEventCounts.postponed}</span>
                    <span className="text-xs text-yellow-600 font-medium">Postponed</span>
                  </div>
                  <div className="p-3 bg-red-50 rounded-lg text-center border border-red-100">
                    <span className="block text-2xl font-bold text-red-600">{monthlyEventCounts.cancelled}</span>
                    <span className="text-xs text-red-600 font-medium">Cancelled</span>
                  </div>
                  <div className="p-3 bg-gray-50 rounded-lg text-center border border-gray-100">
                    <span className="block text-2xl font-bold text-gray-600">{monthlyEventCounts.total}</span>
                    <span className="text-xs text-gray-600 font-medium">Total</span>
                  </div>
                </div>
              </div>

              {/* Coming Up */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Coming Up</h3>
                  <span className="text-xs text-slate-500">{monthlyUpcomingEvents.length} Schedule</span>
                </div>
                <p className="text-xs text-slate-500 mb-4">{format(currentDate, 'MMMM yyyy')}</p>

                {currentEvents.length ? (
                  <div className="space-y-3 mb-4">
                    {currentEvents.map(event => {
                      const styles = getStatusStyles(event.status);
                      const userOwnsEvent = isOwner(event);
                      return (
                        <button
                          key={event.id}
                          onClick={() => handleEventClick(event)}
                          className={`w-full text-left p-3 border rounded-lg cursor-pointer transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 ${styles.border} ${styles.bg}`}
                        >
                          <div className="flex justify-between items-start gap-2">
                            <h4 className={`font-semibold text-sm truncate ${styles.text}`}>{event.title}</h4>
                            <div className="flex items-center gap-1 flex-shrink-0">
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded whitespace-nowrap ${styles.badge}`}>{formatStatus(event.status)}</span>
                              {userOwnsEvent && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 whitespace-nowrap">Yours</span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 mt-1"><Calendar className="w-3 h-3 text-slate-400" /><p className="text-xs text-slate-500">{DateUtils.formatDate(new Date(event.event_date), 'MMM d, yyyy')}</p></div>
                          <div className="flex items-center gap-2 mt-1"><Clock className="w-3 h-3 text-slate-400" /><p className="text-xs text-slate-500">{DateUtils.formatTime(event.start_time)} - {DateUtils.formatTime(event.end_time)}</p></div>
                          {event.location && <div className="flex items-center gap-2 mt-1"><MapPin className="w-3 h-3 text-slate-400" /><p className="text-xs text-slate-500 truncate">{event.location}</p></div>}
                          <div className="flex items-center gap-2 mt-1"><User className="w-3 h-3 text-slate-400" /><p className="text-xs text-slate-500 truncate">Facilitator: {getFacilitatorDisplayName(event)}</p></div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-6">
                    <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
                      <Calendar className="w-6 h-6 text-gray-400" />
                    </div>
                    <p className="text-slate-400 text-sm">No upcoming events in {format(currentDate, 'MMMM yyyy')}</p>
                  </div>
                )}

                {totalPages > 1 && (
                  <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                    <button onClick={prevPage} disabled={currentPage === 1} className={`flex items-center gap-1 px-3 py-1 text-sm rounded-md ${currentPage === 1 ? 'text-gray-400 cursor-not-allowed' : 'text-slate-600 hover:text-blue-600 hover:bg-slate-50'}`}>
                      <ChevronLeft className="w-4 h-4" />Previous
                    </button>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                        <button key={page} onClick={() => setCurrentPage(page)} className={`w-8 h-8 flex items-center justify-center text-sm rounded-md ${currentPage === page ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}>{page}</button>
                      ))}
                    </div>
                    <button onClick={nextPage} disabled={currentPage === totalPages} className={`flex items-center gap-1 px-3 py-1 text-sm rounded-md ${currentPage === totalPages ? 'text-gray-400 cursor-not-allowed' : 'text-slate-600 hover:text-blue-600 hover:bg-slate-50'}`}>
                      Next<ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
                {totalPages > 0 && (
                  <div className="text-center text-xs text-slate-500 mt-2">
                    Showing {indexOfFirstEvent + 1}–{Math.min(indexOfLastEvent, monthlyUpcomingEvents.length)} of {monthlyUpcomingEvents.length} schedules
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── VIEW-ONLY / OWNER EVENT MODAL ── */}
        {selectedEvent && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in" onClick={handleCloseModal}>
            <div className="bg-white rounded-2xl shadow-xl max-w-md w-full border border-slate-200 animate-scale-in" onClick={(e) => e.stopPropagation()}>
              <div className="p-6">
                {/* Modal Header */}
                <div className="flex justify-between items-start mb-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusStyles(selectedEvent.status).badge}`}>
                        {formatStatus(selectedEvent.status)}
                      </span>
                      {isOwner(selectedEvent) ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 border border-blue-200">
                          Your Event
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 border border-blue-200">
                          <Eye className="w-3 h-3 mr-1" />View Only
                        </span>
                      )}
                    </div>
                    <h3 className="text-xl font-bold text-slate-900 pr-4">{selectedEvent.title}</h3>
                    <p className="text-sm text-slate-500 mt-1 flex items-center gap-1"><User className="w-3 h-3" />Facilitator: {getFacilitatorDisplayName(selectedEvent)}</p>
                    <p className="text-xs text-slate-400 mt-1 flex items-center gap-1"><User className="w-3 h-3" />Created by: {getCreatedByDisplayName(selectedEvent)}</p>
                  </div>
                  <button onClick={handleCloseModal} className="text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100 ml-2">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Event Details */}
                <div className="space-y-4 mt-4">
                  {selectedEvent.event_date && (
                    <div className="flex items-start"><div className="w-6 mr-3 mt-0.5"><Calendar className="w-5 h-5 text-blue-500" /></div><div><p className="text-sm font-medium text-slate-500">Date</p><p className="text-slate-900">{DateUtils.formatDate(new Date(selectedEvent.event_date), 'EEEE, MMMM d, yyyy')}</p></div></div>
                  )}
                  {selectedEvent.start_time && selectedEvent.end_time && (
                    <div className="flex items-start"><div className="w-6 mr-3 mt-0.5"><Clock className="w-5 h-5 text-green-500" /></div><div><p className="text-sm font-medium text-slate-500">Time</p><p className="text-slate-900">{DateUtils.formatTime(selectedEvent.start_time)} - {DateUtils.formatTime(selectedEvent.end_time)}</p></div></div>
                  )}
                  {selectedEvent.location && (
                    <div className="flex items-start"><div className="w-6 mr-3 mt-0.5"><MapPin className="w-5 h-5 text-orange-500" /></div><div><p className="text-sm font-medium text-slate-500">Location</p><p className="text-slate-900">{selectedEvent.location}</p></div></div>
                  )}
                  {selectedEvent.description && (
                    <div className="mt-4 pt-4 border-t border-slate-100">
                      <p className="text-sm font-medium text-slate-500 mb-2">Required Attendees</p>
                      <p className="text-slate-700 text-sm bg-slate-50 p-3 rounded-lg">{selectedEvent.description}</p>
                    </div>
                  )}
                  {/* Show cancellation note if event was cancelled with a note */}
                  {selectedEvent.status === EVENT_STATUS.CANCELLED && selectedEvent.postponed_reason && (
                    <div className="mt-2 p-3 bg-red-50 border border-red-100 rounded-lg">
                      <p className="text-xs font-semibold text-red-700 mb-1">Cancellation Note:</p>
                      <p className="text-sm text-red-700">{selectedEvent.postponed_reason}</p>
                    </div>
                  )}
                </div>

                {selectedEvent.status === EVENT_STATUS.CANCELLED && !selectedEvent.postponed_reason && (
                  <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-red-700 text-sm">This event has been cancelled.</p>
                  </div>
                )}

                {/* View-only notice for non-owners */}
                {!isOwner(selectedEvent) && (
                  <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                    <p className="text-blue-700 text-sm flex items-start gap-2">
                      <Eye className="w-4 h-4 mt-0.5 flex-shrink-0" />
                      You have read-only access to this event.
                    </p>
                  </div>
                )}

                {/* Footer */}
                <div className="mt-6 pt-6 border-t border-slate-100">
                  {isOwner(selectedEvent) ? (
                    // Owner: Edit + Delete
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => { handleCloseModal(); navigate(`/user/edit-event/${selectedEvent.id}`); }}
                        className="flex justify-center items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                      >
                        <Pencil className="w-4 h-4" />Edit Schedule
                      </button>
                      <button
                        onClick={() => setDeleteTarget(selectedEvent)}
                        className="flex justify-center items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />Delete
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={handleCloseModal}
                      className="w-full flex justify-center items-center px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      Close
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Delete Modal ── */}
        {deleteTarget && (
          <DeleteModal
            event={deleteTarget}
            onConfirm={handleDeleteConfirm}
            onCancel={() => setDeleteTarget(null)}
            loading={deleteLoading}
          />
        )}
      </div>

      <style>{`
        @keyframes fade-in  { from { opacity: 0; } to { opacity: 1; } }
        @keyframes scale-in { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
        .animate-fade-in  { animation: fade-in  0.2s ease-out; }
        .animate-scale-in { animation: scale-in 0.2s ease-out; }
      `}</style>
    </UserLayout>
  );
}