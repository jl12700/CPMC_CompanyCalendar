// src/userpage/UserSchedule.jsx
import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Clock,
  CheckCircle,
  XCircle,
  Calendar,
  MapPin,
  Trash2,
  Loader2,
  AlertCircle,
  Info,
  Plus,
  Filter,
  ChevronLeft,
  ChevronRight,
  Eye,
  Ban,
} from 'lucide-react';
import { useEvents } from '../hooks/useEvents';
import { APPROVAL_STATUS, EVENT_STATUS, getApprovalStyles, formatApprovalStatus } from '../lib/supabase';
import UserLayout from '../components/layout/UserLayout';

// ── Approval Badge ────────────────────────────────────────────────────────────
const ApprovalBadge = ({ status }) => {
  const styles = getApprovalStyles(status);
  const icons = {
    [APPROVAL_STATUS.PENDING]:  <Clock className="w-3 h-3" />,
    [APPROVAL_STATUS.APPROVED]: <CheckCircle className="w-3 h-3" />,
    [APPROVAL_STATUS.DECLINED]: <XCircle className="w-3 h-3" />,
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${styles.badge}`}>
      {icons[status]}
      {formatApprovalStatus(status)}
    </span>
  );
};

// ── Event Status Badge (scheduled/cancelled/postponed) ────────────────────────
const StatusBadge = ({ status }) => {
  if (!status || status === EVENT_STATUS.SCHEDULED) return null;
  const map = {
    [EVENT_STATUS.CANCELLED]: 'bg-red-100 text-red-700 border-red-200',
    [EVENT_STATUS.POSTPONED]: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${map[status] || 'bg-gray-100 text-gray-700 border-gray-200'}`}>
      {status === EVENT_STATUS.CANCELLED && <Ban className="w-3 h-3" />}
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
};

// ── Delete Modal ──────────────────────────────────────────────────────────────
const DeleteModal = ({ event, onConfirm, onCancel, loading }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
    <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 animate-scale-in">
      <h3 className="text-lg font-bold text-slate-900 mb-2">Delete Event?</h3>
      <p className="text-sm text-slate-600 mb-6">
        Are you sure you want to delete <span className="font-medium">"{event.title}"</span>? This cannot be undone.
      </p>
      <div className="flex gap-3 justify-end">
        <button onClick={onCancel} disabled={loading} className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors">Cancel</button>
        <button onClick={onConfirm} disabled={loading} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors disabled:opacity-50">
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}Delete
        </button>
      </div>
    </div>
  </div>
);

// ── View Details Modal ────────────────────────────────────────────────────────
const ViewModal = ({ event, onClose }) => {
  const fmt = (dateStr) =>
    dateStr ? new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : '—';

  const formatTime = (t) => {
    if (!t) return '—';
    const [h, m] = t.split(':');
    const d = new Date();
    d.setHours(parseInt(h), parseInt(m));
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  };

  const isCancelled = event.status === EVENT_STATUS.CANCELLED;

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full border border-slate-200 animate-scale-in overflow-hidden max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
        <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Event Details</h2>
            <p className="text-sm text-slate-500">Your submitted request</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors p-1.5 rounded-full hover:bg-slate-200">
            <XCircle className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)] space-y-4">
          <div className="flex flex-wrap gap-2">
            <ApprovalBadge status={event.approval_status} />
            <StatusBadge status={event.status} />
          </div>

          <h3 className="text-xl font-bold text-slate-900">{event.title}</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-blue-50 rounded-lg"><Calendar className="w-5 h-5 text-blue-600" /></div>
              <div><p className="text-xs font-medium text-slate-500">Date</p><p className="text-sm text-slate-900">{fmt(event.event_date)}</p></div>
            </div>
            <div className="flex items-start gap-3">
              <div className="p-2 bg-green-50 rounded-lg"><Clock className="w-5 h-5 text-green-600" /></div>
              <div><p className="text-xs font-medium text-slate-500">Time</p><p className="text-sm text-slate-900">{formatTime(event.start_time)} – {formatTime(event.end_time)}</p></div>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="p-2 bg-orange-50 rounded-lg"><MapPin className="w-5 h-5 text-orange-600" /></div>
            <div><p className="text-xs font-medium text-slate-500">Location</p><p className="text-sm text-slate-900">{event.location || 'No location specified'}</p></div>
          </div>

          {event.description && (
            <div className="pt-4 border-t border-slate-100">
              <p className="text-xs font-medium text-slate-500 mb-2">Required Attendees</p>
              <div className="bg-slate-50 p-3 rounded-lg"><p className="text-sm text-slate-700 whitespace-pre-line">{event.description}</p></div>
            </div>
          )}

          {/* ── Decline reason (approval declined) ── */}
          {event.approval_status === APPROVAL_STATUS.DECLINED && event.decline_reason && (
            <div className="p-3 bg-red-50 border border-red-100 rounded-lg">
              <p className="text-xs font-semibold text-red-700 mb-1">Declined by admin:</p>
              <p className="text-sm text-red-700">{event.decline_reason}</p>
            </div>
          )}

          {/* ── Admin cancellation note ── */}
          {isCancelled && event.postponed_reason && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-xs font-semibold text-red-700 mb-1 flex items-center gap-1">
                <Ban className="w-3 h-3" /> Cancellation note from admin:
              </p>
              <p className="text-sm text-red-700">{event.postponed_reason}</p>
            </div>
          )}
          {isCancelled && !event.postponed_reason && (
            <div className="p-3 bg-red-50 border border-red-100 rounded-lg">
              <p className="text-sm text-red-700">This event has been cancelled by the admin.</p>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors">Close</button>
        </div>
      </div>
    </div>
  );
};

// ── Main Page ─────────────────────────────────────────────────────────────────
const UserSchedule = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { events, loading, error, deleteEvent, isOwner } = useEvents();

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [filter, setFilter] = useState('all');
  const [viewTarget, setViewTarget] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const eventsPerPage = 10;

  const successMsg = location.state?.message;
  const myEvents = events.filter(e => isOwner(e));

  const filtered = myEvents
    .filter(e => filter === 'all' || e.approval_status === filter)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  const totalPages = Math.ceil(filtered.length / eventsPerPage);
  const indexOfFirst = (currentPage - 1) * eventsPerPage;
  const currentEvents = filtered.slice(indexOfFirst, indexOfFirst + eventsPerPage);

  useEffect(() => { setCurrentPage(1); }, [filter]);

  const counts = {
    all:      myEvents.length,
    pending:  myEvents.filter(e => e.approval_status === APPROVAL_STATUS.PENDING).length,
    approved: myEvents.filter(e => e.approval_status === APPROVAL_STATUS.APPROVED).length,
    declined: myEvents.filter(e => e.approval_status === APPROVAL_STATUS.DECLINED).length,
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    setDeleteError('');
    const { success, error: err } = await deleteEvent(deleteTarget.id);
    setDeleteLoading(false);
    if (success) setDeleteTarget(null);
    else setDeleteError(err || 'Failed to delete event.');
  };

  const fmt = (dateStr) =>
    dateStr ? new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';

  const formatTime = (start, end) => {
    if (!start) return 'No time set';
    const f = (t) => {
      const [h, m] = t.split(':');
      const d = new Date();
      d.setHours(parseInt(h), parseInt(m));
      return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    };
    return end ? `${f(start)} – ${f(end)}` : f(start);
  };

  return (
    <UserLayout>
      <div className="space-y-6 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6">

        {/* ── Header ── */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-gray-200 pb-5">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">My Schedule Requests</h1>
            <p className="text-sm text-gray-500 mt-1">Track the status of your submitted requests.</p>
          </div>
          <button
            onClick={() => navigate('/user/create-event')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />New Request
          </button>
        </div>

        {/* ── Banners ── */}
        {successMsg && (
          <div className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-sm font-medium">
            <CheckCircle className="w-5 h-5 flex-shrink-0" />{successMsg}
          </div>
        )}
        {(deleteError || error) && (
          <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm font-medium">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />{deleteError || error}
          </div>
        )}

        {/* ── Info Notice ── */}
        <div className="flex items-start gap-3 p-3 bg-blue-50 border border-blue-100 rounded-lg text-blue-800 text-xs">
          <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
          Pending schedule shown are under review. Declined schedule shows the admin's reason, and cancelled schedule include a cancellation note.
        </div>

        {/* ── Stat Cards ── */}
        <div className="relative">
          <div className="flex flex-row gap-4 overflow-x-auto pb-2">
            <div className="flex-1 min-w-[160px] bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-5 shadow-lg text-white relative overflow-hidden">
              <div className="relative z-10"><div className="text-xs font-medium opacity-90 mb-2">Total</div><div className="text-4xl font-bold mb-1">{counts.all}</div><div className="text-xs opacity-75">All Requests</div></div>
              <div className="absolute bottom-3 right-3 opacity-20"><Calendar className="w-14 h-14" /></div>
            </div>
            <div className="flex-1 min-w-[160px] bg-gradient-to-br from-amber-400 to-amber-500 rounded-2xl p-5 shadow-lg text-white relative overflow-hidden">
              <div className="relative z-10"><div className="text-xs font-medium opacity-90 mb-2">Pending</div><div className="text-4xl font-bold mb-1">{counts.pending}</div><div className="text-xs opacity-75">Awaiting Review</div></div>
              <div className="absolute bottom-3 right-3 opacity-20"><Clock className="w-14 h-14" /></div>
            </div>
            <div className="flex-1 min-w-[160px] bg-gradient-to-br from-green-500 to-green-600 rounded-2xl p-5 shadow-lg text-white relative overflow-hidden">
              <div className="relative z-10"><div className="text-xs font-medium opacity-90 mb-2">Approved</div><div className="text-4xl font-bold mb-1">{counts.approved}</div><div className="text-xs opacity-75">Publicly Visible</div></div>
              <div className="absolute bottom-3 right-3 opacity-20"><CheckCircle className="w-14 h-14" /></div>
            </div>
            <div className="flex-1 min-w-[160px] bg-gradient-to-br from-red-500 to-red-600 rounded-2xl p-5 shadow-lg text-white relative overflow-hidden">
              <div className="relative z-10"><div className="text-xs font-medium opacity-90 mb-2">Declined</div><div className="text-4xl font-bold mb-1">{counts.declined}</div><div className="text-xs opacity-75">Not Approved</div></div>
              <div className="absolute bottom-3 right-3 opacity-20"><XCircle className="w-14 h-14" /></div>
            </div>
          </div>
          <div className="mt-4 h-1 bg-gradient-to-r from-blue-500 via-amber-400 via-green-500 to-red-500 rounded-full opacity-30" />
        </div>

        {/* ── Filter ── */}
        <div className="flex justify-end">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none"><Filter className="h-4 w-4 text-gray-400" /></div>
            <select value={filter} onChange={(e) => setFilter(e.target.value)} className="block w-full pl-10 pr-10 py-2 text-sm border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 rounded-lg border shadow-sm cursor-pointer bg-white hover:bg-gray-50 transition-colors">
              <option value="all">All Requests</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="declined">Declined</option>
            </select>
          </div>
        </div>

        {/* ── Table ── */}
        {loading ? (
          <div className="flex justify-center py-20 bg-white rounded-xl border border-gray-200 shadow-sm">
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
              <p className="text-sm text-slate-500">Loading your events…</p>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-12 text-center">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4"><Calendar className="w-8 h-8 text-gray-400" /></div>
            <h3 className="text-base font-semibold text-gray-700 mb-1">No {filter === 'all' ? '' : filter} events yet.</h3>
            <p className="text-sm text-gray-500 mb-4">Submit your first event request to get started.</p>
            <button onClick={() => navigate('/user/create-event')} className="px-4 py-2 text-sm font-medium text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors">Submit a Request</button>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <table className="w-full divide-y divide-gray-200 table-fixed">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider w-[190px]">Date & Time</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Event</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider w-[130px]">Location</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider w-[120px]">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider w-[100px]">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {currentEvents.map((event) => {
                  const isCancelled = event.status === EVENT_STATUS.CANCELLED;
                  return (
                    <tr key={event.id} className={`hover:bg-gray-50 transition-colors ${isCancelled ? 'opacity-75' : ''}`}>
                      {/* Date & Time */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex flex-col">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-gray-400" />
                            <span className="text-sm font-bold text-gray-900">{fmt(event.event_date)}</span>
                          </div>
                          <div className="flex items-center text-xs text-gray-500 mt-1">
                            <Clock className="w-3 h-3 mr-1" />{formatTime(event.start_time, event.end_time)}
                          </div>
                        </div>
                      </td>

                      {/* Event + inline alerts */}
                      <td className="px-6 py-4">
                        <div className="max-w-sm space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium text-gray-900">{event.title}</span>
                            {isCancelled && <StatusBadge status={event.status} />}
                          </div>
                          {/* Admin decline reason */}
                          {event.approval_status === APPROVAL_STATUS.DECLINED && event.decline_reason && (
                            <p className="text-xs text-red-600 truncate">
                              <span className="font-semibold">Declined: </span>{event.decline_reason}
                            </p>
                          )}
                          {/* Admin cancellation note */}
                          {isCancelled && event.postponed_reason && (
                            <p className="text-xs text-red-600 truncate flex items-center gap-1">
                              <Ban className="w-3 h-3 flex-shrink-0" />
                              <span className="font-semibold">Note: </span>{event.postponed_reason}
                            </p>
                          )}
                        </div>
                      </td>

                      {/* Location */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-gray-400 flex-shrink-0" />
                          <span className="text-sm text-gray-700 truncate max-w-[110px]">{event.location || '—'}</span>
                        </div>
                      </td>

                      {/* Approval status badge */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <ApprovalBadge status={event.approval_status} />
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <button onClick={() => setViewTarget(event)} className="inline-flex items-center px-2.5 py-1.5 text-xs font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-lg hover:bg-gray-200 transition-colors" title="View details">
                            <Eye className="w-3.5 h-3.5 mr-1" />View
                          </button>
                          <button onClick={() => setDeleteTarget(event)} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="Delete event">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* ── Pagination ── */}
            {totalPages > 1 && (
              <div className="bg-gray-50 px-6 py-4 border-t border-gray-200">
                <div className="flex items-center justify-between">
                  <div className="text-sm text-gray-500">
                    Showing {indexOfFirst + 1} to {Math.min(indexOfFirst + eventsPerPage, filtered.length)} of {filtered.length} events
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => setCurrentPage(p => Math.max(p - 1, 1))} disabled={currentPage === 1} className={`p-2 rounded-md ${currentPage === 1 ? 'text-gray-400 cursor-not-allowed' : 'text-gray-600 hover:bg-gray-100'}`}>
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                        let pageNum;
                        if (totalPages <= 5) pageNum = i + 1;
                        else if (currentPage <= 3) pageNum = i + 1;
                        else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i;
                        else pageNum = currentPage - 2 + i;
                        return (
                          <button key={pageNum} onClick={() => setCurrentPage(pageNum)} className={`w-8 h-8 flex items-center justify-center text-sm rounded-md ${currentPage === pageNum ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
                            {pageNum}
                          </button>
                        );
                      })}
                    </div>
                    <button onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))} disabled={currentPage === totalPages} className={`p-2 rounded-md ${currentPage === totalPages ? 'text-gray-400 cursor-not-allowed' : 'text-gray-600 hover:bg-gray-100'}`}>
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {viewTarget && <ViewModal event={viewTarget} onClose={() => setViewTarget(null)} />}
      {deleteTarget && (
        <DeleteModal
          event={deleteTarget}
          onConfirm={handleDeleteConfirm}
          onCancel={() => { setDeleteTarget(null); setDeleteError(''); }}
          loading={deleteLoading}
        />
      )}

      <style>{`
        @keyframes fade-in  { from { opacity: 0; } to { opacity: 1; } }
        @keyframes scale-in { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
        .animate-fade-in  { animation: fade-in  0.2s ease-out; }
        .animate-scale-in { animation: scale-in 0.2s ease-out; }
      `}</style>
    </UserLayout>
  );
};

export default UserSchedule;