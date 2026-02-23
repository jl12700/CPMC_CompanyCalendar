// src/pages/user/UserDashboard.jsx
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import UserLayout from '../components/layout/UserLayout';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import EmptyState from '../components/ui/EmptyState';
import { useEvents } from '../hooks/useEvents';
import { APPROVAL_STATUS, EVENT_STATUS } from '../lib/supabase';
import { format, parseISO } from 'date-fns';
import {
  Calendar,
  Clock,
  MapPin,
  TrendingUp,
  CheckCircle2,
  CalendarClock,
  CalendarDays,
  User,
  FileText,
  AlertCircle,
} from 'lucide-react';

// ── Status badge ──────────────────────────────────────────────────────────────
const StatusBadge = ({ status }) => {
  const map = {
    scheduled: 'bg-green-50 text-green-700 border-green-200',
    postponed:  'bg-orange-50 text-orange-700 border-orange-200',
    cancelled:  'bg-red-50   text-red-700   border-red-200',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${map[status] || 'bg-gray-100 text-gray-800'}`}>
      {status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Unknown'}
    </span>
  );
};

// ── Approval badge ────────────────────────────────────────────────────────────
const ApprovalBadge = ({ status }) => {
  const map = {
    pending:  'bg-yellow-50 text-yellow-700 border-yellow-200',
    approved: 'bg-green-50  text-green-700  border-green-200',
    declined: 'bg-red-50    text-red-700    border-red-200',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${map[status] || 'bg-gray-100 text-gray-700 border-gray-200'}`}>
      {status ? status.charAt(0).toUpperCase() + status.slice(1) : '—'}
    </span>
  );
};

// ── Helpers ───────────────────────────────────────────────────────────────────
const getFacilitator = (event) => {
  if (!event) return 'Unknown';
  if (event.facilitator) return event.facilitator;
  if (event.created_by && !event.created_by.includes('-') && event.created_by.length < 50)
    return event.created_by;
  return 'Not assigned';
};

const getCreatedBy = (event) => {
  if (!event) return 'Unknown';
  if (event.created_by_name) return event.created_by_name;
  if (event.created_by && !event.created_by.includes('-') && event.created_by.length < 50)
    return event.created_by;
  return 'Unknown User';
};

const fmtTime = (timeStr) => {
  if (!timeStr) return '—';
  const [h, m] = timeStr.split(':');
  const d = new Date();
  d.setHours(parseInt(h), parseInt(m));
  return format(d, 'h:mm a');
};

// ── Main ──────────────────────────────────────────────────────────────────────
export default function UserDashboard() {
  const { events, loading, isOwner } = useEvents();
  const [stats, setStats] = useState({ upcoming: 0, today: 0, thisWeek: 0, pending: 0 });

  const todayStr    = format(new Date(), 'yyyy-MM-dd');
  const weekFromNow = new Date();
  weekFromNow.setDate(weekFromNow.getDate() + 7);
  const weekStr = format(weekFromNow, 'yyyy-MM-dd');

  // Only show approved events on the main dashboard calendar sections
  const approvedEvents = events.filter(e => e.approval_status === APPROVAL_STATUS.APPROVED);
  // User's own requests (all statuses) for the requests section
  const myRequests = events.filter(e => isOwner(e));

  useEffect(() => {
    if (events.length > 0) {
      setStats({
        today:    approvedEvents.filter(e => e.event_date === todayStr && e.status === EVENT_STATUS.SCHEDULED).length,
        thisWeek: approvedEvents.filter(e => e.event_date >= todayStr && e.event_date <= weekStr && e.status === EVENT_STATUS.SCHEDULED).length,
        upcoming: approvedEvents.filter(e => e.event_date > todayStr  && e.status === EVENT_STATUS.SCHEDULED).length,
        pending:  myRequests.filter(e => e.approval_status === APPROVAL_STATUS.PENDING).length,
      });
    }
  }, [events]);

  const upcomingEvents = approvedEvents
    .filter(e => e.event_date > todayStr && e.status === EVENT_STATUS.SCHEDULED)
    .sort((a, b) => a.event_date.localeCompare(b.event_date))
    .slice(0, 5);

  const todayEvents = approvedEvents
    .filter(e => e.event_date === todayStr && e.status === EVENT_STATUS.SCHEDULED)
    .sort((a, b) => a.start_time.localeCompare(b.start_time));

  const recentEvents = approvedEvents
    .filter(e => e.event_date < todayStr)
    .sort((a, b) => b.event_date.localeCompare(a.event_date))
    .slice(0, 3);

  // My recent requests (pending/declined) to surface at a glance
  const myPendingOrDeclined = myRequests
    .filter(e => e.approval_status === APPROVAL_STATUS.PENDING || e.approval_status === APPROVAL_STATUS.DECLINED)
    .sort((a, b) => b.event_date.localeCompare(a.event_date))
    .slice(0, 3);

  return (
    <UserLayout>
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">

        {/* ── Header ── */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 w-full border-b border-gray-200 pb-5">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Dashboard</h1>
            <p className="text-sm text-slate-500 mt-1">Your overview of all company schedule</p>
          </div>
          {stats.pending > 0 && (
            <Link
              to="/user/schedule"
              className="inline-flex items-center gap-2 px-4 py-2 bg-yellow-50 border border-yellow-300 text-yellow-800 rounded-lg text-sm font-medium hover:bg-yellow-100 transition-colors"
            >
              <AlertCircle className="w-4 h-4" />
              {stats.pending} request{stats.pending > 1 ? 's' : ''} pending approval
            </Link>
          )}
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <LoadingSpinner size="lg" text="Loading dashboard..." />
          </div>
        ) : (
          <div className="space-y-6">

            {/* ── Stats Cards ── */}
            <div className="flex flex-row gap-4 overflow-x-auto pb-2">
              <div className="flex-1 min-w-[175px] bg-gradient-to-br from-green-500 to-green-600 rounded-2xl p-6 shadow-lg text-white relative overflow-hidden">
                <div className="relative z-10">
                  <div className="text-sm font-medium opacity-90 mb-2">Today</div>
                  <div className="text-4xl font-bold mb-1">{stats.today}</div>
                  <div className="text-xs opacity-75">Schedule Today</div>
                </div>
                <div className="absolute bottom-4 right-4 opacity-20"><Clock className="w-16 h-16" /></div>
              </div>

              <div className="flex-1 min-w-[175px] bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl p-6 shadow-lg text-white relative overflow-hidden">
                <div className="relative z-10">
                  <div className="text-sm font-medium opacity-90 mb-2">This Week</div>
                  <div className="text-4xl font-bold mb-1">{stats.thisWeek}</div>
                  <div className="text-xs opacity-75">Next 7 Days</div>
                </div>
                <div className="absolute bottom-4 right-4 opacity-20"><CalendarDays className="w-16 h-16" /></div>
              </div>

              <div className="flex-1 min-w-[175px] bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl p-6 shadow-lg text-white relative overflow-hidden">
                <div className="relative z-10">
                  <div className="text-sm font-medium opacity-90 mb-2">Upcoming</div>
                  <div className="text-4xl font-bold mb-1">{stats.upcoming}</div>
                  <div className="text-xs opacity-75">Future Schedule</div>
                </div>
                <div className="absolute bottom-4 right-4 opacity-20"><TrendingUp className="w-16 h-16" /></div>
              </div>

              {stats.pending > 0 && (
                <div className="flex-1 min-w-[175px] bg-gradient-to-br from-yellow-400 to-yellow-500 rounded-2xl p-6 shadow-lg text-white relative overflow-hidden">
                  <div className="relative z-10">
                    <div className="text-sm font-medium opacity-90 mb-2">My Requests</div>
                    <div className="text-4xl font-bold mb-1">{stats.pending}</div>
                    <div className="text-xs opacity-75">Awaiting Approval</div>
                  </div>
                  <div className="absolute bottom-4 right-4 opacity-20"><FileText className="w-16 h-16" /></div>
                </div>
              )}
            </div>
            <div className="h-1 bg-gradient-to-r from-green-500 via-purple-500 to-orange-500 rounded-full opacity-30" />

            {/* ── My Pending / Declined Requests (if any) ── */}
            {myPendingOrDeclined.length > 0 && (
              <div className="bg-white rounded-xl border border-yellow-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-yellow-100 flex items-center justify-between bg-gradient-to-r from-yellow-50 to-amber-50">
                  <div className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-yellow-600" />
                    <h2 className="font-semibold text-slate-800">My Schedule Requests</h2>
                  </div>
                  <Link to="/user/schedule" className="text-xs font-bold text-yellow-700 hover:text-yellow-800 uppercase tracking-wider hover:underline">
                    View All
                  </Link>
                </div>
                <div className="p-4 space-y-2">
                  {myPendingOrDeclined.map(event => (
                    <div key={event.id} className="p-4 border rounded-lg bg-white hover:bg-yellow-50/30 transition-colors border-slate-200">
                      <div className="flex justify-between items-start gap-3">
                        <div className="flex flex-col gap-1.5 min-w-0">
                          <span className="text-sm font-bold text-gray-900 truncate">{event.title}</span>
                          <div className="flex items-center gap-2 text-xs text-gray-500">
                            <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
                            <span>{format(parseISO(event.event_date), 'MMM d, yyyy')}</span>
                            <span className="text-gray-400">•</span>
                            <Clock className="w-3.5 h-3.5 flex-shrink-0" />
                            <span>{fmtTime(event.start_time)}</span>
                          </div>
                          {event.approval_status === APPROVAL_STATUS.DECLINED && event.decline_reason && (
                            <p className="text-xs text-red-600 truncate">
                              <span className="font-semibold">Declined: </span>{event.decline_reason}
                            </p>
                          )}
                        </div>
                        <ApprovalBadge status={event.approval_status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── Two-column: Today + Upcoming ── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

              {/* Today's Schedule */}
              {todayEvents.length > 0 && (
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-green-50 to-emerald-50">
                    <div className="flex items-center gap-2">
                      <CalendarClock className="w-5 h-5 text-green-600" />
                      <h2 className="font-semibold text-slate-800">Today's Schedule</h2>
                    </div>
                    <span className="text-xs font-bold text-green-600 bg-green-100 px-2 py-1 rounded-full">
                      {todayEvents.length} {todayEvents.length === 1 ? 'Event' : 'Events'}
                    </span>
                  </div>
                  <div className="p-4 space-y-2 max-h-[400px] overflow-y-auto">
                    {todayEvents.map(event => (
                      <div key={event.id} className="p-4 border-l-4 border-green-500 rounded-lg bg-green-50/50 hover:bg-green-50 transition-colors">
                        <div className="flex justify-between items-start">
                          <div className="flex flex-col gap-1.5">
                            <span className="text-sm font-bold text-gray-900">{event.title}</span>
                            <div className="flex items-center gap-2 text-xs text-gray-600">
                              <Clock className="w-3.5 h-3.5" /><span>{fmtTime(event.start_time)}</span>
                            </div>
                            {event.location && (
                              <div className="flex items-center gap-2 text-xs text-gray-600">
                                <MapPin className="w-3.5 h-3.5" /><span>{event.location}</span>
                              </div>
                            )}
                            <div className="flex items-center gap-2 text-xs text-gray-600">
                              <User className="w-3.5 h-3.5" /><span>Facilitator: {getFacilitator(event)}</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs text-gray-500">
                              <User className="w-3.5 h-3.5" /><span>Created by: {getCreatedBy(event)}</span>
                            </div>
                          </div>
                          <StatusBadge status={event.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Upcoming Events */}
              <div className={`bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden ${todayEvents.length === 0 ? 'lg:col-span-2' : ''}`}>
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-blue-50 to-indigo-50">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-blue-600" />
                    <h2 className="font-semibold text-slate-800">Upcoming Schedules</h2>
                  </div>
                  <Link to="/user/schedule" className="text-xs font-bold text-blue-600 hover:text-blue-700 uppercase tracking-wider hover:underline">
                    View All
                  </Link>
                </div>
                <div className="p-4 space-y-2 max-h-[400px] overflow-y-auto">
                  {upcomingEvents.length === 0 ? (
                    <div className="py-8">
                      <EmptyState title="No upcoming schedule" description="There are no schedule coming up." />
                    </div>
                  ) : (
                    upcomingEvents.map(event => (
                      <div key={event.id} className="p-4 border rounded-lg bg-white hover:bg-blue-50/30 transition-colors border-slate-200 hover:border-blue-200">
                        <div className="flex justify-between items-start">
                          <div className="flex flex-col gap-1.5 min-w-0">
                            <span className="text-sm font-bold text-gray-900 truncate">{event.title}</span>
                            <div className="flex items-center gap-2 text-xs text-gray-600">
                              <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
                              <span>{format(parseISO(event.event_date), 'MMM d, yyyy')}</span>
                              <span className="text-gray-400">•</span>
                              <Clock className="w-3.5 h-3.5 flex-shrink-0" />
                              <span>{fmtTime(event.start_time)}</span>
                            </div>
                            {event.location && (
                              <div className="flex items-center gap-2 text-xs text-gray-600">
                                <MapPin className="w-3.5 h-3.5" />
                                <span className="truncate max-w-[220px]">{event.location}</span>
                              </div>
                            )}
                            <div className="flex items-center gap-2 text-xs text-gray-600">
                              <User className="w-3.5 h-3.5" /><span>Facilitator: {getFacilitator(event)}</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs text-gray-500">
                              <User className="w-3.5 h-3.5" /><span>Created by: {getCreatedBy(event)}</span>
                            </div>
                          </div>
                          <StatusBadge status={event.status} />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* ── Recent Past Events ── */}
            {recentEvents.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-gray-50 to-slate-50">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-gray-600" />
                    <h2 className="font-semibold text-slate-800">Recent Past Events</h2>
                  </div>
                  <Link to="/user/schedule" className="text-xs font-bold text-gray-600 hover:text-gray-700 uppercase tracking-wider hover:underline">
                    View All
                  </Link>
                </div>
                <div className="p-4">
                  <div className="grid gap-2">
                    {recentEvents.map(event => (
                      <div key={event.id} className="p-3 border rounded-lg bg-gray-50/50 hover:bg-gray-100/50 transition-colors border-gray-200">
                        <div className="flex justify-between items-start">
                          <div className="flex flex-col gap-1">
                            <span className="text-sm font-bold text-gray-700">{event.title}</span>
                            <div className="flex items-center gap-2 text-xs text-gray-500">
                              <Calendar className="w-3.5 h-3.5" />
                              <span>{format(parseISO(event.event_date), 'MMM d, yyyy')}</span>
                              <span>•</span>
                              <Clock className="w-3.5 h-3.5" />
                              <span>{fmtTime(event.start_time)}</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs text-gray-500">
                              <User className="w-3.5 h-3.5" /><span>Facilitator: {getFacilitator(event)}</span>
                            </div>
                          </div>
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600 border border-gray-300">
                            Completed
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ── Quick Actions ── */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Link
                to="/user/schedule"
                className="group p-6 bg-gradient-to-br from-purple-50 to-violet-50 rounded-xl border-2 border-purple-200 hover:border-purple-400 transition-all shadow-sm hover:shadow-md"
              >
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-purple-100 rounded-lg group-hover:bg-purple-200 transition-colors">
                    <CalendarDays className="w-6 h-6 text-purple-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900">View Schedule Request</h3>
                    <p className="text-xs text-slate-600">See all schedule requests</p>
                  </div>
                </div>
              </Link>

              <Link
                to="/user/calendar"
                className="group p-6 bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl border-2 border-green-200 hover:border-green-400 transition-all shadow-sm hover:shadow-md"
              >
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-green-100 rounded-lg group-hover:bg-green-200 transition-colors">
                    <CalendarClock className="w-6 h-6 text-green-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900">Calendar View</h3>
                    <p className="text-xs text-slate-600">View in calendar format</p>
                  </div>
                </div>
              </Link>

              <Link
                to="/user/create-event"
                className="group p-6 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl border-2 border-blue-200 hover:border-blue-400 transition-all shadow-sm hover:shadow-md"
              >
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-blue-100 rounded-lg group-hover:bg-blue-200 transition-colors">
                    <FileText className="w-6 h-6 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900">Create Schedule</h3>
                    <p className="text-xs text-slate-600">Create schedule request</p>
                  </div>
                </div>
              </Link>
            </div>

          </div>
        )}
      </div>
    </UserLayout>
  );
}