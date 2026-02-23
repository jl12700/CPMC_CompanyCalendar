// src/hooks/useEvents.js
import { useState, useEffect, useCallback, useRef } from 'react';
import calendarService from '../services/calendarService';
import { EVENT_STATUS, APPROVAL_STATUS } from '../lib/supabase';

export const useEvents = () => {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const isFetchingRef = useRef(false);

  // ── Init user + role ──────────────────────────────────────────────────────
  useEffect(() => {
    const init = async () => {
      const [uid, admin] = await Promise.all([
        calendarService.getCurrentUserId(),
        calendarService.isAdmin(),
      ]);
      setCurrentUserId(uid);
      setIsAdmin(admin);
    };
    init();
  }, []);

  // ── Fetch events ──────────────────────────────────────────────────────────
  const fetchEvents = useCallback(async (showLoading = true) => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    if (showLoading) setLoading(true);
    setError(null);

    try {
      const { data, error } = await calendarService.getEvents();
      if (error) {
        setError(error);
        setEvents([]);
      } else {
        setEvents(data || []);
      }
    } finally {
      if (showLoading) setLoading(false);
      isFetchingRef.current = false;
    }
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  // ── Conflict checking ─────────────────────────────────────────────────────
  // calendarService.checkConflicts returns { hasConflicts, conflicts, error }
  const checkConflicts = async (date, startTime, endTime, excludeEventId = null) => {
    try {
      const { hasConflicts, error } = await calendarService.checkConflicts(
        date, startTime, endTime, excludeEventId
      );
      if (error) throw new Error(error);
      return { hasConflicts: !!hasConflicts, error: null };
    } catch (err) {
      // Non-blocking — a failed conflict check should never prevent saving
      console.warn('Conflict check failed (non-blocking):', err);
      return { hasConflicts: false, error: err };
    }
  };

  // ── Approval actions ──────────────────────────────────────────────────────
  const approveEvent = async (eventId) => {
    setError(null);
    try {
      const { data, error } = await calendarService.approveEvent(eventId);
      if (error) throw new Error(error);
      setEvents(prev => prev.map(e => (e.id === eventId ? { ...e, ...data } : e)));
      await fetchEvents(false);
      return { success: true, data, error: null };
    } catch (err) {
      setError(err.message);
      return { success: false, error: err.message };
    }
  };

  const declineEvent = async (eventId, reason) => {
    setError(null);
    try {
      const { data, error } = await calendarService.declineEvent(eventId, reason);
      if (error) throw new Error(error);
      setEvents(prev => prev.map(e => (e.id === eventId ? { ...e, ...data } : e)));
      await fetchEvents(false);
      return { success: true, data, error: null };
    } catch (err) {
      setError(err.message);
      return { success: false, error: err.message };
    }
  };

  // ── CRUD ──────────────────────────────────────────────────────────────────
  const deleteEvent = async (eventId) => {
    setError(null);
    try {
      const { data, error } = await calendarService.deleteEvent(eventId);
      if (error) throw new Error(error);
      setEvents(prev => prev.filter(e => e.id !== eventId));
      return { success: true, error: null };
    } catch (err) {
      setError(err.message);
      return { success: false, error: err.message };
    }
  };

  const createEvent = async (eventData) => {
    setError(null);
    try {
      const { data, error } = await calendarService.createEvent(eventData);
      if (error) throw new Error(error);
      setEvents(prev => [...prev, data]);
      return { success: true, data, error: null };
    } catch (err) {
      setError(err.message);
      return { success: false, error: err.message };
    }
  };

  const updateEvent = async (eventId, eventData) => {
    setError(null);
    try {
      const { data, error } = await calendarService.updateEvent(eventId, eventData);
      if (error) throw new Error(error);
      setEvents(prev => prev.map(e => (e.id === eventId ? { ...e, ...data } : e)));
      return { success: true, data, error: null };
    } catch (err) {
      setError(err.message);
      return { success: false, error: err.message };
    }
  };

  // ── Permissions ───────────────────────────────────────────────────────────
  const isOwner = (event) =>
    currentUserId &&
    event &&
    (event.creator_id === currentUserId || event.user_id === currentUserId);

  const canEdit = (event) =>
    isAdmin || (isOwner(event) && event.approval_status === APPROVAL_STATUS.PENDING);

  const canDelete = (event) => isAdmin || isOwner(event);

  // ── Filters ───────────────────────────────────────────────────────────────
  const getPublicEvents    = () => events.filter(e => e.approval_status === APPROVAL_STATUS.APPROVED);
  const getPendingEvents   = () => events.filter(e => e.approval_status === APPROVAL_STATUS.PENDING);
  const getScheduledEvents = () => events.filter(e => e.status === EVENT_STATUS.SCHEDULED);
  const getPostponedEvents = () => events.filter(e => e.status === EVENT_STATUS.POSTPONED);
  const getCancelledEvents = () => events.filter(e => e.status === EVENT_STATUS.CANCELLED);

  const getUpcomingScheduledEvents = (limit = 10) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return events
      .filter(e => e.status === EVENT_STATUS.SCHEDULED && new Date(e.event_date) >= today)
      .sort((a, b) => new Date(a.event_date) - new Date(b.event_date))
      .slice(0, limit);
  };

  const getCalendarEvents = () => events;

  const getEventCounts = () => ({
    scheduled: getScheduledEvents().length,
    postponed: getPostponedEvents().length,
    cancelled: getCancelledEvents().length,
  });

  const refreshEvents = () => fetchEvents(false);

  // ── Public API ────────────────────────────────────────────────────────────
  return {
    events,
    loading,
    error,
    isAdmin,
    currentUserId,

    // actions
    approveEvent,
    declineEvent,
    deleteEvent,
    createEvent,
    updateEvent,
    refreshEvents,
    checkConflicts,

    // permissions
    isOwner,
    canEdit,
    canDelete,

    // filters
    getPublicEvents,
    getPendingEvents,
    getScheduledEvents,
    getPostponedEvents,
    getCancelledEvents,
    getUpcomingScheduledEvents,
    getCalendarEvents,
    getEventCounts,
  };
};