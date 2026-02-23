// src/services/calendarService.js
import { supabase, TABLES, APPROVAL_STATUS } from '../lib/supabase';

class CalendarService {
  // ── Auth helpers ─────────────────────────────────────────────────────────────
  async getCurrentUser() {
    const { data: { user } } = await supabase.auth.getUser();
    return user;
  }

  async getCurrentUserId() {
    const user = await this.getCurrentUser();
    return user?.id || null;
  }

  async isAdmin() {
    const user = await this.getCurrentUser();
    if (!user) return false;

    const { data } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    return data?.role === 'admin';
  }

  // ── Events CRUD ───────────────────────────────────────────────────────────────

  async getEvents() {
    try {
      const { data, error } = await supabase
        .from(TABLES.EVENTS)
        .select('*')
        .order('event_date', { ascending: true })
        .order('start_time', { ascending: true });

      if (error) throw error;
      return { data: data || [], error: null };
    } catch (err) {
      return { data: [], error: err.message };
    }
  }

  async getEventById(eventId) {
    try {
      const { data, error } = await supabase
        .from(TABLES.EVENTS)
        .select('*')
        .eq('id', eventId)
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error('Event not found');
      return { data, error: null };
    } catch (err) {
      return { data: null, error: err.message };
    }
  }

  async createEvent(eventData, isAdmin = false) {
    try {
      const user = await this.getCurrentUser();
      if (!user) throw new Error('Not authenticated');

      const payload = {
        ...eventData,
        creator_id: user.id,
        user_id: user.id,
        is_admin_created: isAdmin,
        approval_status: isAdmin
          ? APPROVAL_STATUS.APPROVED
          : APPROVAL_STATUS.PENDING,
      };

      const { data, error } = await supabase
        .from(TABLES.EVENTS)
        .insert([payload])
        .select()
        .single();

      if (error) throw error;
      return { data, error: null };
    } catch (err) {
      return { data: null, error: err.message };
    }
  }

  async updateEvent(eventId, eventData) {
    try {
      const { data, error } = await supabase
        .from(TABLES.EVENTS)
        .update(eventData)
        .eq('id', eventId)
        .select();

      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error('Event not found or update rejected');
      }
      return { data: data[0], error: null };
    } catch (err) {
      return { data: null, error: err.message };
    }
  }

  async deleteEvent(eventId) {
    try {
      const { error } = await supabase
        .from(TABLES.EVENTS)
        .delete()
        .eq('id', eventId);

      if (error) throw error;
      return { success: true, error: null };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  // ── Approval actions (admin only) ────────────────────────────────────────────

async approveEvent(eventId) {
  try {
    const { data, error } = await supabase
      .from(TABLES.EVENTS)
      .update({
        approval_status: APPROVAL_STATUS.APPROVED,
        decline_reason: null,
      })
      .eq('id', eventId)
      // ← removed .eq('approval_status', APPROVAL_STATUS.PENDING)
      .select();

    if (error) throw error;
    if (!data || data.length === 0) {
      throw new Error('Event not found or update was blocked — check RLS policies');
    }

    return { data: data[0], error: null };
  } catch (err) {
    return { data: null, error: err.message };
  }
}

async declineEvent(eventId, reason) {
  try {
    if (!reason?.trim()) {
      throw new Error('A decline reason is required');
    }

    const { data, error } = await supabase
      .from(TABLES.EVENTS)
      .update({
        approval_status: APPROVAL_STATUS.DECLINED,
        decline_reason: reason.trim(),
      })
      .eq('id', eventId)
      // ← removed .eq('approval_status', APPROVAL_STATUS.PENDING)
      .select();

    if (error) throw error;
    if (!data || data.length === 0) {
      throw new Error('Event not found or update was blocked — check RLS policies');
    }

    return { data: data[0], error: null };
  } catch (err) {
    return { data: null, error: err.message };
  }
}

  async checkConflicts(date, startTime, endTime, excludeEventId = null) {
    try {
      let query = supabase
        .from(TABLES.EVENTS)
        .select('id, title, start_time, end_time')
        .eq('event_date', date)
        .eq('approval_status', APPROVAL_STATUS.APPROVED)
        .lt('start_time', endTime)
        .gt('end_time', startTime);

      if (excludeEventId) query = query.neq('id', excludeEventId);

      const { data, error } = await query;
      if (error) throw error;

      return {
        conflicts: data || [],
        hasConflicts: (data || []).length > 0,
        error: null,
      };
    } catch (err) {
      return { conflicts: [], hasConflicts: false, error: err.message };
    }
  }
}

export default new CalendarService();