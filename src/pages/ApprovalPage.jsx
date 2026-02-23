// src/pages/ApprovalPage.jsx
import { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  Calendar,
  MapPin,
  User,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Loader2,
  RefreshCw,
  Search,
  Filter,
  ClipboardList,
  CheckCircle,
  X,
} from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import { useEvents } from '../hooks/useEvents';
import { APPROVAL_STATUS } from '../lib/supabase';
import { format, parseISO } from 'date-fns';

// ── Status badge — mirrors StatusBadge from DashboardPage ─────────────────────
const ApprovalBadge = ({ status }) => {
  switch (status) {
    case APPROVAL_STATUS.PENDING:
      return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-orange-50 text-orange-700 border border-orange-200"><Clock className="w-3 h-3" />Pending</span>;
    case APPROVAL_STATUS.APPROVED:
      return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-200"><CheckCircle2 className="w-3 h-3" />Approved</span>;
    case APPROVAL_STATUS.DECLINED:
      return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-50 text-red-700 border border-red-200"><XCircle className="w-3 h-3" />Declined</span>;
    default:
      return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">Unknown</span>;
  }
};

// ── Time formatter (same helper used in SchedulePage) ─────────────────────────
const formatTimeDisplay = (startTime, endTime) => {
  if (!startTime) return 'No time set';
  const fmt = (t) => {
    const [h, m] = t.split(':');
    const d = new Date();
    d.setHours(parseInt(h), parseInt(m));
    return format(d, 'h:mm a');
  };
  return endTime ? `${fmt(startTime)} - ${fmt(endTime)}` : fmt(startTime);
};

// ── Decline Modal — same structure as CalendarPage confirmation modal ─────────
const DeclineModal = ({ event, onConfirm, onCancel, loading }) => {
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const hasError = touched && !reason.trim();

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in"
      onClick={onCancel}
    >
      <div
        className="bg-white rounded-2xl shadow-xl max-w-md w-full border border-slate-200 animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-slate-100 flex justify-between items-start">
          <div>
            <h3 className="text-xl font-bold text-slate-900">Decline Event</h3>
            <p className="text-sm text-slate-500 mt-1">
              Declining <span className="font-medium text-slate-700">"{event.title}"</span>. This action is final.
            </p>
          </div>
          <button onClick={onCancel} className="text-slate-400 hover:text-slate-600 transition-colors p-1 rounded-full hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-300">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Reason for declining <span className="text-red-500">*</span>
          </label>
          <textarea
            rows={4}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => setTouched(true)}
            placeholder="Explain why this schedule cannot be approved (e.g., scheduling conflict, incomplete details)…"
            className={`w-full px-4 py-3 border rounded-lg text-sm resize-none focus:outline-none focus:ring-2 transition-colors ${
              hasError ? 'border-red-300 focus:ring-red-200' : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
            }`}
          />
          {hasError && (
            <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" /> A reason is required.
            </p>
          )}
        </div>

        <div className="flex justify-end gap-3 px-6 pb-6">
          <button
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => { setTouched(true); if (reason.trim()) onConfirm(reason.trim()); }}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Confirm Decline
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Approve Modal ─────────────────────────────────────────────────────────────
const ApproveModal = ({ event, onConfirm, onCancel, loading }) => (
  <div
    className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in"
    onClick={onCancel}
  >
    <div
      className="bg-white rounded-2xl shadow-xl max-w-md w-full border border-slate-200 animate-scale-in"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="p-6 border-b border-slate-100 flex justify-between items-start">
        <div>
          <h3 className="text-xl font-bold text-slate-900">Approve Event</h3>
          <p className="text-sm text-slate-500 mt-1">
            Approving <span className="font-medium text-slate-700">"{event.title}"</span> makes it publicly visible. This is final.
          </p>
        </div>
        <button onClick={onCancel} className="text-slate-400 hover:text-slate-600 transition-colors p-1 rounded-full hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-300">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-6">
        <div className="p-4 bg-green-50 border border-green-200 rounded-lg mb-4">
          <p className="text-sm text-green-800 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
            The Schedules will appear on the calendar immediately after approval.
          </p>
        </div>
        <div className="p-3 bg-slate-50 rounded-lg">
          <p className="font-medium text-slate-900">{event.title}</p>
          {event.event_date && (
            <p className="text-sm text-slate-500 mt-1">
              {format(parseISO(event.event_date), 'MMM d, yyyy')} • {formatTimeDisplay(event.start_time, event.end_time)}
            </p>
          )}
        </div>
      </div>

      <div className="flex justify-end gap-3 px-6 pb-6">
        <button
          onClick={onCancel}
          disabled={loading}
          className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={onConfirm}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-700 rounded-lg transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          Confirm Approve
        </button>
      </div>
    </div>
  </div>
);

// ── Event Card — uses same border-left coloured card style as CalendarPage ─────
const EventCard = ({ event, onApprove, onDecline, actionLoading }) => {
  const [expanded, setExpanded] = useState(false);
  const isPending  = event.approval_status === APPROVAL_STATUS.PENDING;
  const isApproved = event.approval_status === APPROVAL_STATUS.APPROVED;

  const getCreatedByDisplay = (e) =>
    e.created_by_name || (e.created_by && !e.created_by.includes('-') && e.created_by.length < 50 ? e.created_by : 'Unknown User');

  return (
    <div className={`p-4 border rounded-lg transition-colors ${
      isPending  ? 'border-l-4 border-l-orange-400 bg-orange-50/30 hover:bg-orange-50/50 border-r-gray-200 border-t-gray-200 border-b-gray-200' :
      isApproved ? 'border-l-4 border-l-green-500 bg-green-50/20 hover:bg-green-50/30 border-r-gray-200 border-t-gray-200 border-b-gray-200' :
                   'border-l-4 border-l-red-400 bg-red-50/20 hover:bg-red-50/30 border-r-gray-200 border-t-gray-200 border-b-gray-200'
    }`}>
      <div className="flex items-start gap-4">
        <div className="flex-1 min-w-0">
          {/* Title + badge */}
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="text-sm font-bold text-gray-900">{event.title}</span>
            <ApprovalBadge status={event.approval_status} />
          </div>

          {/* Meta */}
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              {event.event_date ? format(parseISO(event.event_date), 'MMM d, yyyy') : '—'}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              {formatTimeDisplay(event.start_time, event.end_time)}
            </span>
            {event.location && (
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                {event.location}
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" />
              {getCreatedByDisplay(event)}
            </span>
          </div>

          {/* Decline reason */}
          {event.approval_status === APPROVAL_STATUS.DECLINED && event.decline_reason && (
            <div className="mt-2 p-2.5 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-xs text-red-700">
                <span className="font-semibold">Decline reason: </span>{event.decline_reason}
              </p>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {isPending && (
            <>
              <button
                onClick={() => onApprove(event)}
                disabled={!!actionLoading}
                className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-white bg-green-600 hover:bg-green-700 rounded-lg transition-colors disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-green-500"
              >
                <CheckCircle2 className="w-3.5 h-3.5 mr-1" />Approve
              </button>
              <button
                onClick={() => onDecline(event)}
                disabled={!!actionLoading}
                className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-red-500"
              >
                <XCircle className="w-3.5 h-3.5 mr-1" />Decline
              </button>
            </>
          )}
          <button
            onClick={() => setExpanded(!expanded)}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Expanded details */}
      {expanded && (
        <div className="mt-4 pt-4 border-t border-gray-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          {event.facilitator && (
            <div>
              <p className="text-xs font-medium text-gray-500 mb-0.5">Facilitator</p>
              <p className="text-gray-800">{event.facilitator}</p>
            </div>
          )}
          {event.description && (
            <div className="sm:col-span-2">
              <p className="text-xs font-medium text-gray-500 mb-0.5">Required Attendees</p>
              <p className="text-gray-800">{event.description}</p>
            </div>
          )}
          <div>
            <p className="text-xs font-medium text-gray-500 mb-0.5">Submitted on</p>
            <p className="text-gray-800">
              {event.created_at ? format(new Date(event.created_at), 'MMM d, yyyy · h:mm a') : '—'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

// ── Main Page ─────────────────────────────────────────────────────────────────
const ApprovalPage = () => {
  const { events, loading, error, refreshEvents, approveEvent, declineEvent } = useEvents();

  const [filter, setFilter]           = useState('pending');
  const [search, setSearch]           = useState('');
  const [actionLoading, setActionLoading] = useState(null);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [approveTarget, setApproveTarget] = useState(null);
  const [declineTarget, setDeclineTarget]  = useState(null);

  const userEvents = events.filter(e => !e.is_admin_created);

  const filteredEvents = userEvents
    .filter(e => filter === 'all' || e.approval_status === filter)
    .filter(e => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        e.title?.toLowerCase().includes(q) ||
        e.created_by?.toLowerCase().includes(q) ||
        e.created_by_name?.toLowerCase().includes(q) ||
        e.location?.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (a.approval_status === APPROVAL_STATUS.PENDING && b.approval_status !== APPROVAL_STATUS.PENDING) return -1;
      if (b.approval_status === APPROVAL_STATUS.PENDING && a.approval_status !== APPROVAL_STATUS.PENDING) return  1;
      return new Date(b.created_at) - new Date(a.created_at);
    });

  const counts = {
    all:      userEvents.length,
    pending:  userEvents.filter(e => e.approval_status === APPROVAL_STATUS.PENDING).length,
    approved: userEvents.filter(e => e.approval_status === APPROVAL_STATUS.APPROVED).length,
    declined: userEvents.filter(e => e.approval_status === APPROVAL_STATUS.DECLINED).length,
  };

  const showSuccess = (msg) => {
    setActionSuccess(msg);
    setTimeout(() => setActionSuccess(''), 4000);
  };

  const handleApproveConfirm = async () => {
    if (!approveTarget) return;
    setActionLoading(approveTarget.id);
    setActionError('');
    const { success, error: err } = await approveEvent(approveTarget.id);
    setActionLoading(null);
    setApproveTarget(null);
    if (success) showSuccess(`"${approveTarget.title}" has been approved and is now publicly visible.`);
    else setActionError(err || 'Failed to approve event.');
  };

  const handleDeclineConfirm = async (reason) => {
    if (!declineTarget) return;
    setActionLoading(declineTarget.id);
    setActionError('');
    const { success, error: err } = await declineEvent(declineTarget.id, reason);
    setActionLoading(null);
    setDeclineTarget(null);
    if (success) showSuccess(`"${declineTarget.title}" has been declined.`);
    else setActionError(err || 'Failed to decline event.');
  };

  return (
    <MainLayout>
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">

        {/* ── Header ── matches DashboardPage / SchedulePage exactly */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 w-full border-b border-gray-200 pb-5">
          <div className="flex flex-col items-start text-left">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Schedule Approval</h1>
            <p className="text-sm text-slate-500 mt-1">Review user-submitted requests.</p>
          </div>
          <button
            onClick={refreshEvents}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors shadow-sm"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* ── Banners ── */}
        {actionSuccess && (
          <div className="p-4 rounded-lg text-sm font-medium animate-fade-in flex items-start gap-3 bg-emerald-50 border border-emerald-200 text-emerald-700">
            <CheckCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
            <div>{actionSuccess}</div>
          </div>
        )}
        {(actionError || error) && (
          <div className="p-4 rounded-lg text-sm font-medium animate-fade-in flex items-start gap-3 bg-red-50 border border-red-200 text-red-700">
            <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
            <div>{actionError || error}</div>
          </div>
        )}

        {/* ── Stat Cards ── identical gradient card style as DashboardPage */}
        <div className="relative">
          <div className="flex flex-row gap-4 overflow-x-auto pb-2">
            <div className="flex-1 min-w-[200px] bg-gradient-to-br from-orange-400 to-orange-500 rounded-2xl p-6 shadow-lg text-white relative overflow-hidden">
              <div className="relative z-10">
                <div className="text-sm font-medium opacity-90 mb-2">Pending</div>
                <div className="text-4xl font-bold mb-1">{counts.pending}</div>
                <div className="text-xs opacity-75">Awaiting Review</div>
              </div>
              <div className="absolute bottom-4 right-4 opacity-20"><Clock className="w-16 h-16" /></div>
            </div>
            <div className="flex-1 min-w-[200px] bg-gradient-to-br from-green-500 to-green-600 rounded-2xl p-6 shadow-lg text-white relative overflow-hidden">
              <div className="relative z-10">
                <div className="text-sm font-medium opacity-90 mb-2">Approved</div>
                <div className="text-4xl font-bold mb-1">{counts.approved}</div>
                <div className="text-xs opacity-75"> Approved Schedule</div>
              </div>
              <div className="absolute bottom-4 right-4 opacity-20"><CheckCircle2 className="w-16 h-16" /></div>
            </div>
            <div className="flex-1 min-w-[200px] bg-gradient-to-br from-red-500 to-red-600 rounded-2xl p-6 shadow-lg text-white relative overflow-hidden">
              <div className="relative z-10">
                <div className="text-sm font-medium opacity-90 mb-2">Declined</div>
                <div className="text-4xl font-bold mb-1">{counts.declined}</div>
                <div className="text-xs opacity-75">Not Approved</div>
              </div>
              <div className="absolute bottom-4 right-4 opacity-20"><XCircle className="w-16 h-16" /></div>
            </div>
            <div className="flex-1 min-w-[200px] bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-6 shadow-lg text-white relative overflow-hidden">
              <div className="relative z-10">
                <div className="text-sm font-medium opacity-90 mb-2">Total Requests</div>
                <div className="text-4xl font-bold mb-1">{counts.all}</div>
                <div className="text-xs opacity-75">Submitted Request</div>
              </div>
              <div className="absolute bottom-4 right-4 opacity-20"><ClipboardList className="w-16 h-16" /></div>
            </div>
          </div>
          <div className="mt-4 h-1 bg-gradient-to-r from-orange-400 via-green-500 via-red-500 to-blue-500 rounded-full opacity-30" />
        </div>

        {/* ── Search + Filter bar ── matches SchedulePage header toolbar */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div className="relative flex-1 w-full sm:max-w-sm">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-4 w-4 text-gray-400" />
            </div>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, submitter, location…"
              className="block w-full pl-10 pr-4 py-2 text-sm border border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 rounded-lg shadow-sm"
            />
          </div>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Filter className="h-4 w-4 text-gray-400" />
            </div>
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="block w-full pl-10 pr-10 py-2 text-sm border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 rounded-lg border shadow-sm cursor-pointer bg-white hover:bg-gray-50 transition-colors"
            >
              <option value="all">All Requests</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="declined">Declined</option>
            </select>
          </div>
        </div>

        {/* ── Event list ── white card with gradient header, same as DashboardPage sections */}
        {loading ? (
          <div className="flex justify-center py-20 bg-white rounded-xl border border-gray-200 shadow-sm">
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
              <p className="text-sm text-slate-500">Loading schedule requests…</p>
            </div>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-12 text-center">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <ClipboardList className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-base font-semibold text-gray-700 mb-1">
              {filter === 'pending' ? 'All caught up!' : `No ${filter === 'all' ? '' : filter} requests found.`}
            </h3>
            <p className="text-sm text-gray-500">
              {filter === 'pending' ? 'There are no pending schedule requests to review.' : 'Try adjusting your filter.'}
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            {/* Section header — same gradient header pattern as DashboardPage cards */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-blue-50 to-indigo-50">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-blue-600" />
                <h2 className="font-semibold text-slate-800">
                  {filter === 'all' ? 'All Requests' :
                   filter === 'pending'  ? 'Pending Requests' :
                   filter === 'approved' ? 'Approved Schedules' : 'Declined Schedules'}
                </h2>
              </div>
              <span className="text-xs font-bold text-blue-600 bg-blue-100 px-2 py-1 rounded-full">
                {filteredEvents.length} {filteredEvents.length === 1 ? 'Schedule' : 'Schedules'}
              </span>
            </div>

            <div className="p-4 space-y-3">
              {filteredEvents.map(event => (
                <EventCard
                  key={event.id}
                  event={event}
                  onApprove={setApproveTarget}
                  onDecline={setDeclineTarget}
                  actionLoading={actionLoading === event.id ? actionLoading : null}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Modals ── */}
      {approveTarget && (
        <ApproveModal
          event={approveTarget}
          onConfirm={handleApproveConfirm}
          onCancel={() => setApproveTarget(null)}
          loading={actionLoading === approveTarget.id}
        />
      )}
      {declineTarget && (
        <DeclineModal
          event={declineTarget}
          onConfirm={handleDeclineConfirm}
          onCancel={() => setDeclineTarget(null)}
          loading={actionLoading === declineTarget.id}
        />
      )}

      <style>{`
        @keyframes fade-in  { from { opacity: 0; } to { opacity: 1; } }
        @keyframes scale-in { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
        .animate-fade-in  { animation: fade-in  0.2s ease-out; }
        .animate-scale-in { animation: scale-in 0.2s ease-out; }
      `}</style>
    </MainLayout>
  );
};

export default ApprovalPage;