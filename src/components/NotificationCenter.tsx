import React from 'react';
import { NotificationItem, CommandView } from '../types';
import { X, Bell, CheckCircle2, AlertTriangle, Info, ArrowRight, ShieldCheck } from 'lucide-react';

interface NotificationCenterProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onSelectView: (view: CommandView) => void;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkAllRead,
  onSelectView,
}) => {
  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-950/60 backdrop-blur-sm animate-in fade-in">
      <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-slate-900 border-l border-slate-750 shadow-2xl flex flex-col">
          {/* Header */}
          <div className="p-5 border-b border-slate-750 flex items-center justify-between bg-slate-850">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  Notification Center
                  {unreadCount > 0 && (
                    <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-indigo-500 text-white">
                      {unreadCount}
                    </span>
                  )}
                </h3>
                <span className="text-xs text-slate-400">Operational alerts & action items</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={onMarkAllRead}
                  className="text-xs text-indigo-400 hover:text-indigo-300 font-medium"
                >
                  Mark all read
                </button>
              )}
              <button
                onClick={onClose}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* List */}
          <div className="p-4 space-y-3 flex-1 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 space-y-2">
                <Bell className="w-8 h-8 text-slate-600 mx-auto" />
                <p>No operational notifications at this time.</p>
              </div>
            ) : (
              notifications.map((notif) => {
                let icon = <Info className="w-4 h-4 text-blue-400" />;
                let borderClass = 'border-slate-800';

                if (notif.type === 'alert') {
                  icon = <AlertTriangle className="w-4 h-4 text-rose-400" />;
                  borderClass = 'border-rose-500/30 bg-rose-950/10';
                } else if (notif.type === 'action_needed') {
                  icon = <ShieldCheck className="w-4 h-4 text-amber-400" />;
                  borderClass = 'border-amber-500/30 bg-amber-950/10';
                } else if (notif.type === 'success') {
                  icon = <CheckCircle2 className="w-4 h-4 text-emerald-400" />;
                  borderClass = 'border-emerald-500/30 bg-emerald-950/10';
                }

                return (
                  <div
                    key={notif.id}
                    className={`p-3.5 rounded-xl border transition-all ${borderClass} ${
                      notif.read ? 'opacity-60 bg-slate-850/40' : 'bg-slate-850'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="shrink-0 mt-0.5">{icon}</div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-xs font-semibold text-slate-200 truncate">
                            {notif.title}
                          </h4>
                          <span className="text-[10px] font-mono text-slate-500 shrink-0">
                            {new Date(notif.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          {notif.message}
                        </p>

                        {notif.view && (
                          <button
                            onClick={() => {
                              onClose();
                              onSelectView(notif.view!);
                            }}
                            className="pt-1 text-xs text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1 cursor-pointer"
                          >
                            Resolve in workspace <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
