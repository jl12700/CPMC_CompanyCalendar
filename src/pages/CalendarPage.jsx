// src/pages/CalendarPage.js
import { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { format } from 'date-fns';
import { DayPicker } from 'react-day-picker';
import 'react-day-picker/dist/style.css';

import MonthView from '../components/calendar/MonthView';
import DateUtils from '../utils/dateUtils';
import { useEvents } from '../hooks/useEvents';
import MainLayout from '../components/layout/MainLayout';
import { EVENT_STATUS, APPROVAL_STATUS, getStatusStyles, formatStatus } from '../lib/supabase';
import { Calendar, Clock, MapPin, User, X, CheckCircle, AlertCircle, ChevronLeft, ChevronRight, Lock } from 'lucide-react';

export default function CalendarPage() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [successType, setSuccessType] = useState('success');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [cancelNote, setCancelNote] = useState('');

  const [currentPage, setCurrentPage] = useState(1);
  const eventsPerPage = 3;

  const {
    events,
    loading,
    deleteEvent,
    updateEvent,
    getUpcomingScheduledEvents,
    getCalendarEvents,
    isOwner,
    canDelete,
    isAdmin,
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
      upcoming:     upcomingEvents.filter(e => e.status === EVENT_STATUS.SCHEDULED).length,
      postponed:    upcomingEvents.filter(e => e.status === EVENT_STATUS.POSTPONED).length,
      cancelled:    upcomingEvents.filter(e => e.status === EVENT_STATUS.CANCELLED).length,
      total:        monthlyEvents.length,
      myEvents:     monthlyEvents.filter(e => isOwner(e)).length,
      othersEvents: monthlyEvents.filter(e => !isOwner(e)).length,
    };
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (pickerRef.current && !pickerRef.current.contains(event.target)) setPickerOpen(false);
    };
    if (pickerOpen) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [pickerOpen]);

  useEffect(() => {
    const handleEscapeKey = (event) => {
      if (event.key === 'Escape') {
        if (pendingAction) setPendingAction(null);
        else if (selectedEvent) handleCloseModal();
      }
    };
    document.addEventListener('keydown', handleEscapeKey);
    return () => document.removeEventListener('keydown', handleEscapeKey);
  }, [selectedEvent, pendingAction]);

  useEffect(() => { setCurrentPage(1); }, [currentDate]);

  /* ================= DATA ================= */
  const monthlyEventCounts = getMonthlyEventCounts();

  // ── Only show APPROVED events on the calendar ──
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

  /* ================= HANDLERS ================= */
  const handleNext  = useCallback(() => setCurrentDate(DateUtils.navigateMonth(currentDate, 'next')), [currentDate]);
  const handlePrev  = useCallback(() => setCurrentDate(DateUtils.navigateMonth(currentDate, 'prev')), [currentDate]);
  const handleEventClick = useCallback((event) => setSelectedEvent(event), []);
  const handleCloseModal = useCallback(() => setSelectedEvent(null), []);
  const handleTodayClick = useCallback(() => { setCurrentDate(new Date()); setPickerOpen(false); }, []);
  const handleMonthSelect = useCallback((month) => { setCurrentDate(month); setPickerOpen(false); }, []);

  const showFeedback = (message, type = 'success') => {
    setSuccessMessage(message);
    setSuccessType(type);
    setTimeout(() => setSuccessMessage(''), 3000);
  };

  const handleDeleteEvent = useCallback(async () => {
    if (!selectedEvent) return;
    if (!canDelete(selectedEvent) && !isAdmin) {
      showFeedback('You can only delete events you created', 'error');
      return;
    }
    setPendingAction({
      type: 'delete',
      title: 'Delete Event',
      message: `Are you sure you want to permanently delete "${selectedEvent.title}"? This action cannot be undone.`,
      confirmText: 'Delete',
      confirmColor: 'red',
    });
  }, [selectedEvent, canDelete, isAdmin]);

  const executeDeleteEvent = useCallback(async () => {
    if (!selectedEvent) return;
    setIsDeleting(true);
    try {
      const { success, error } = await deleteEvent(selectedEvent.id);
      if (success) {
        setSelectedEvent(null);
        setPendingAction(null);
        showFeedback(`"${selectedEvent.title}" has been permanently deleted.`);
      } else {
        showFeedback(`Failed to delete event: ${error}`, 'error');
      }
    } catch (err) {
      showFeedback(`An error occurred: ${err.message}`, 'error');
    } finally {
      setIsDeleting(false);
    }
  }, [selectedEvent, deleteEvent]);

  const handleUpdateStatus = useCallback(async (newStatus) => {
    if (!selectedEvent) return;
    if (!canDelete(selectedEvent) && !isAdmin) {
      showFeedback('You can only modify events you created', 'error');
      return;
    }

    // For cancel, open modal with note field
    if (newStatus === EVENT_STATUS.CANCELLED) {
      setCancelNote('');
      setPendingAction({
        type: 'status',
        status: newStatus,
        title: 'Cancel Event',
        message: `Cancelling "${selectedEvent.title}". Please provide a reason — it will be shown to the event creator.`,
        confirmText: 'Cancel Event',
        confirmColor: 'red',
        requireNote: true,
      });
      return;
    }

    const confirmMessages = {
      [EVENT_STATUS.POSTPONED]: `Postpone "${selectedEvent.title}"? This will mark the event as postponed.`,
      [EVENT_STATUS.SCHEDULED]: `Reactivate "${selectedEvent.title}"? This will mark the event as scheduled.`,
    };
    setPendingAction({
      type: 'status',
      status: newStatus,
      title: newStatus === EVENT_STATUS.POSTPONED ? 'Postpone Event' : 'Reactivate Event',
      message: confirmMessages[newStatus],
      confirmText: newStatus === EVENT_STATUS.POSTPONED ? 'Postpone Event' : 'Reactivate',
      confirmColor: newStatus === EVENT_STATUS.POSTPONED ? 'yellow' : 'green',
    });
  }, [selectedEvent, canDelete]);

  const executeStatusUpdate = useCallback(async (newStatus) => {
    if (!selectedEvent) return;
    setIsUpdatingStatus(true);
    try {
      const updateData = { status: newStatus, updated_at: new Date().toISOString() };

      // Attach cancel note if provided
      if (newStatus === EVENT_STATUS.CANCELLED && cancelNote.trim()) {
        updateData.postponed_reason = cancelNote.trim(); // reuse existing field for cancel note
      }

      if (newStatus === EVENT_STATUS.SCHEDULED &&
          (selectedEvent.status === EVENT_STATUS.CANCELLED || selectedEvent.status === EVENT_STATUS.POSTPONED)) {
        if (selectedEvent.original_date) {
          updateData.event_date = selectedEvent.original_date;
        } else {
          const tomorrow = new Date();
          tomorrow.setDate(tomorrow.getDate() + 1);
          updateData.event_date = tomorrow.toISOString().split('T')[0];
        }
        if (!selectedEvent.start_time) updateData.start_time = '09:00';
        if (!selectedEvent.end_time)   updateData.end_time   = '10:00';
        updateData.postponed_reason = null; // clear note on reactivation
      }

      const { success, error } = await updateEvent(selectedEvent.id, updateData);
      if (success) {
        setSelectedEvent(null);
        setPendingAction(null);
        setCancelNote('');
        const messages = {
          [EVENT_STATUS.CANCELLED]: `"${selectedEvent.title}" has been cancelled.`,
          [EVENT_STATUS.POSTPONED]: `"${selectedEvent.title}" has been postponed.`,
          [EVENT_STATUS.SCHEDULED]: `"${selectedEvent.title}" has been reactivated.`,
        };
        showFeedback(messages[newStatus] || 'Event status updated.');
      } else {
        showFeedback(`Failed to update event: ${error}`, 'error');
      }
    } catch (err) {
      showFeedback(`An error occurred: ${err.message}`, 'error');
    } finally {
      setIsUpdatingStatus(false);
    }
  }, [selectedEvent, updateEvent, cancelNote]);

  const handleReschedule = useCallback(() => {
    if (!selectedEvent) return;
    if (!canDelete(selectedEvent) && !isAdmin) {
      showFeedback('You can only modify schedule you created', 'error');
      return;
    }
    handleCloseModal();
    window.location.href = `/edit-event/${selectedEvent.id}`;
  }, [selectedEvent, handleCloseModal, canDelete, isAdmin]);

  const nextPage = () => { if (currentPage < totalPages) setCurrentPage(p => p + 1); };
  const prevPage = () => { if (currentPage > 1) setCurrentPage(p => p - 1); };

  /* ================= RENDER ================= */
  return (
    <MainLayout>
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-1 py-1 space-y-4 text-left">

        {/* HEADER */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Shared Calendar</h1>
            <p className="text-sm text-slate-500 mt-1">View all approved team schedule</p>
          </div>
          <Link
            to="/create-event"
            className="inline-flex items-center justify-center px-4 py-2 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition shadow-sm"
          >
            <span className="mr-2">+</span> New Schedule
          </Link>
        </div>

        {/* Feedback banner */}
        {successMessage && (
          <div className={`p-4 rounded-lg text-sm font-medium animate-fade-in flex items-start gap-3 ${
            successType === 'error' ? 'bg-red-50 border border-red-200 text-red-700' : 'bg-emerald-50 border border-emerald-200 text-emerald-700'
          }`}>
            {successType === 'error' ? <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" /> : <CheckCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />}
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
              {/* Monthly overview */}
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
                <div className="mt-4 pt-4 border-t border-slate-100">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Your events:</span>
                    <span className="font-semibold text-slate-700">{monthlyEventCounts.myEvents}</span>
                  </div>
                  <div className="flex justify-between text-xs mt-1">
                    <span className="text-slate-500">Team events:</span>
                    <span className="font-semibold text-slate-700">{monthlyEventCounts.othersEvents}</span>
                  </div>
                </div>
              </div>

              {/* Coming Up */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Coming Up</h3>
                  <span className="text-xs text-slate-500">{monthlyUpcomingEvents.length} schedule</span>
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
                          className={`w-full text-left p-3 border rounded-lg cursor-pointer transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 ${styles.border} ${styles.bg} ${!userOwnsEvent ? 'opacity-75' : ''}`}
                        >
                          <div className="flex justify-between items-start gap-2">
                            <h4 className={`font-semibold text-sm truncate ${styles.text}`}>
                              {event.title}
                              {!userOwnsEvent && <Lock className="inline-block w-3 h-3 ml-1 opacity-50" />}
                            </h4>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded whitespace-nowrap ${styles.badge}`}>{formatStatus(event.status)}</span>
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
                    <p className="text-slate-400 text-sm mb-2">No upcoming events in {format(currentDate, 'MMMM yyyy')}</p>
                    <Link to="/create-event" className="text-blue-600 text-sm font-medium hover:underline">Create an event</Link>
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

        {/* ── EVENT MODAL ── */}
        {selectedEvent && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in" onClick={handleCloseModal}>
            <div className="bg-white rounded-2xl shadow-xl max-w-md w-full border border-slate-200 animate-scale-in" onClick={(e) => e.stopPropagation()}>
              <div className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusStyles(selectedEvent.status).badge}`}>
                        {formatStatus(selectedEvent.status)}
                      </span>
                      {!isOwner(selectedEvent) && !isAdmin && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-800 border border-orange-200">
                          <Lock className="w-3 h-3 mr-1" />Read-only
                        </span>
                      )}
                      {isAdmin && !isOwner(selectedEvent) && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800 border border-purple-200">
                          Admin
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
                  {/* Show cancel note if event is cancelled */}
                  {selectedEvent.status === EVENT_STATUS.CANCELLED && selectedEvent.postponed_reason && (
                    <div className="mt-2 p-3 bg-red-50 border border-red-100 rounded-lg">
                      <p className="text-xs font-semibold text-red-700 mb-1">Cancellation Note:</p>
                      <p className="text-sm text-red-700">{selectedEvent.postponed_reason}</p>
                    </div>
                  )}
                </div>

                {!isOwner(selectedEvent) && !isAdmin && (
                  <div className="mt-4 p-3 bg-orange-50 border border-orange-200 rounded-lg">
                    <p className="text-orange-700 text-sm flex items-start gap-2">
                      <Lock className="w-4 h-4 mt-0.5 flex-shrink-0" />
                      You can view this event but cannot modify it.
                    </p>
                  </div>
                )}

                {/* Quick Actions — owner or admin */}
                {(isOwner(selectedEvent) || isAdmin) && (
                  <div className="mt-6 pt-6 border-t border-slate-100">
                    <h4 className="text-sm font-medium text-slate-700 mb-3">Quick Actions</h4>
                    {selectedEvent.status === EVENT_STATUS.SCHEDULED ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button onClick={() => handleUpdateStatus(EVENT_STATUS.POSTPONED)} disabled={isUpdatingStatus} className="px-3 py-2 text-sm font-medium text-yellow-700 bg-yellow-50 border border-yellow-200 rounded-lg hover:bg-yellow-100 transition-colors disabled:opacity-70">Postpone</button>
                        <button onClick={() => handleUpdateStatus(EVENT_STATUS.CANCELLED)} disabled={isUpdatingStatus} className="px-3 py-2 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors disabled:opacity-70">Cancel Event</button>
                      </div>
                    ) : selectedEvent.status === EVENT_STATUS.POSTPONED ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button onClick={handleReschedule} className="px-3 py-2 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors">Reschedule</button>
                        <button onClick={() => handleUpdateStatus(EVENT_STATUS.CANCELLED)} disabled={isUpdatingStatus} className="px-3 py-2 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors disabled:opacity-70">Cancel</button>
                      </div>
                    ) : selectedEvent.status === EVENT_STATUS.CANCELLED ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button onClick={() => handleUpdateStatus(EVENT_STATUS.SCHEDULED)} disabled={isUpdatingStatus} className="px-3 py-2 text-sm font-medium text-green-700 bg-green-50 border border-green-200 rounded-lg hover:bg-green-100 transition-colors disabled:opacity-70">Re-activate</button>
                        <button onClick={handleReschedule} className="px-3 py-2 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors">Edit & Reschedule</button>
                      </div>
                    ) : null}
                  </div>
                )}

                <div className={`grid ${(isOwner(selectedEvent) || isAdmin) ? 'grid-cols-2' : 'grid-cols-1'} gap-3 mt-6 pt-6 border-t border-slate-100`}>
                  {(isOwner(selectedEvent) || isAdmin) ? (
                    <>
                      <Link to={`/edit-event/${selectedEvent.id}`} onClick={handleCloseModal} className="flex justify-center items-center px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors">Edit Details</Link>
                      <button onClick={handleDeleteEvent} disabled={isDeleting || isUpdatingStatus} className="flex justify-center items-center px-4 py-2.5 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors disabled:opacity-70">Delete Event</button>
                    </>
                  ) : (
                    <button onClick={handleCloseModal} className="flex justify-center items-center px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors">Close</button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── CONFIRMATION MODAL ── */}
        {pendingAction && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-[60] animate-fade-in" onClick={() => setPendingAction(null)}>
            <div className="bg-white rounded-2xl shadow-xl max-w-md w-full border border-slate-200 animate-scale-in" onClick={(e) => e.stopPropagation()}>
              <div className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <h3 className="text-xl font-bold text-slate-900">{pendingAction.title}</h3>
                  <button onClick={() => setPendingAction(null)} className="text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="mb-4">
                  <p className="text-slate-700">{pendingAction.message}</p>
                  {selectedEvent && (
                    <div className="mt-3 p-3 bg-slate-50 rounded-lg">
                      <p className="font-medium text-slate-900">{selectedEvent.title}</p>
                      {selectedEvent.event_date && (
                        <p className="text-sm text-slate-500 mt-1">{DateUtils.formatDate(new Date(selectedEvent.event_date), 'MMM d, yyyy')} • {DateUtils.formatTime(selectedEvent.start_time)}</p>
                      )}
                    </div>
                  )}
                </div>

                {/* Cancel note textarea — only for cancel action */}
                {pendingAction.requireNote && (
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      Cancellation note <span className="text-gray-400 font-normal">(optional)</span>
                    </label>
                    <textarea
                      rows={3}
                      value={cancelNote}
                      onChange={(e) => setCancelNote(e.target.value)}
                      placeholder="e.g. Venue unavailable, rescheduled for next week…"
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-red-400 focus:border-red-400"
                    />
                  </div>
                )}

                <div className="flex justify-end gap-3">
                  <button onClick={() => setPendingAction(null)} disabled={isDeleting || isUpdatingStatus} className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors">Cancel</button>
                  <button
                    onClick={() => { pendingAction.type === 'delete' ? executeDeleteEvent() : executeStatusUpdate(pendingAction.status); }}
                    disabled={isDeleting || isUpdatingStatus}
                    className={`px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors flex items-center gap-2 disabled:opacity-70 ${
                      pendingAction.confirmColor === 'red'    ? 'bg-red-600 hover:bg-red-700' :
                      pendingAction.confirmColor === 'yellow' ? 'bg-yellow-600 hover:bg-yellow-700' :
                      pendingAction.confirmColor === 'green'  ? 'bg-green-600 hover:bg-green-700' :
                      'bg-blue-600 hover:bg-blue-700'
                    }`}
                  >
                    {isDeleting || isUpdatingStatus
                      ? <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />Processing...</>
                      : pendingAction.confirmText}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes fade-in  { from { opacity: 0; } to { opacity: 1; } }
        @keyframes scale-in { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
        .animate-fade-in  { animation: fade-in  0.2s ease-out; }
        .animate-scale-in { animation: scale-in 0.2s ease-out; }
      `}</style>
    </MainLayout>
  );
}