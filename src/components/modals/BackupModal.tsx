import React, { useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';

export const BackupModal: React.FC = () => {
  const {
    isBackupModalOpen,
    setIsBackupModalOpen,
    exportBackupJSON,
    importBackupJSON,
    resetToFactoryDefaults,
    isOnline,
    isFirebaseConfigured,
    cloudUser,
    authLoading,
    syncStatus,
    lastSyncedAt,
    syncConflict,
    loginWithGoogle,
    logoutFromGoogle,
    syncNow,
    resolveSyncConflict
  } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (syncConflict) {
      setIsBackupModalOpen(true);
    }
  }, [syncConflict, setIsBackupModalOpen]);

  if (!isBackupModalOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = event => {
      const content = event.target?.result as string;
      if (content) {
        const success = importBackupJSON(content);
        if (success) {
          setIsBackupModalOpen(false);
        }
      }
    };
    reader.readAsText(file);
  };

  const handleFactoryReset = () => {
    if (window.confirm("تحذير: هل أنت متأكد من استعادة ضبط المصنع؟ سيتم مسح أي تركيبات أو فواتير قمت بإنشائها والرجوع للقيم الافتراضية.")) {
      resetToFactoryDefaults();
      setIsBackupModalOpen(false);
    }
  };

  const formatSyncTime = (ts: number | null) => {
    if (!ts) return 'لم تتم المزامنة بعد';
    try {
      return new Date(ts).toLocaleString('ar-EG', {
        dateStyle: 'short',
        timeStyle: 'short'
      });
    } catch {
      return new Date(ts).toLocaleString();
    }
  };

  const syncStatusLabel: Record<string, { text: string; cls: string }> = {
    synced: { text: 'متزامن', cls: 'bg-emerald-100 text-emerald-800' },
    syncing: { text: 'جاري المزامنة...', cls: 'bg-sky-100 text-sky-800' },
    pending: { text: 'تغييرات بانتظار المزامنة', cls: 'bg-amber-100 text-amber-800' },
    offline: { text: 'غير متصل (محفوظ محلياً)', cls: 'bg-slate-200 text-slate-700' },
    error: { text: 'تعذر الاتصال بالسحابة', cls: 'bg-rose-100 text-rose-700' },
    signed_out: { text: 'غير مسجل', cls: 'bg-slate-200 text-slate-700' },
    idle: { text: 'جاهز', cls: 'bg-slate-200 text-slate-700' },
    unconfigured: { text: 'غير مُعد', cls: 'bg-amber-100 text-amber-800' }
  };

  const statusBadge = syncStatusLabel[syncStatus] || syncStatusLabel.idle;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 no-print animate-fade-in">
      <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 space-y-4 p-5 sm:p-6" dir="rtl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-2xl bg-emeraldLab-100 text-emeraldLab-900 flex items-center justify-center text-xl shadow-sm">
              <i className="ph-fill ph-database"></i>
            </div>
            <div>
              <h3 className="font-extrabold text-base text-slate-800">المزامنة السحابية والنسخ الاحتياطي</h3>
              <p className="text-xs text-slate-500">حفظ محلي دائم مع مزامنة اختيارية عبر Google</p>
            </div>
          </div>
          <button onClick={() => setIsBackupModalOpen(false)} className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition">
            <i className="ph-bold ph-x text-lg"></i>
          </button>
        </div>

        <div className="space-y-3 text-xs">
          {/* Cloud Sync (Firebase + Google Auth) */}
          <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <i className="ph-fill ph-cloud text-sky-700 text-lg"></i>
                <div>
                  <h4 className="font-extrabold text-slate-800">المزامنة السحابية (حساب Google)</h4>
                  <p className="text-[11px] text-slate-500">تُحفظ بياناتك محلياً أولاً وتُزامن تلقائياً عند توفر الإنترنت</p>
                </div>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${statusBadge.cls}`}>
                {statusBadge.text}
              </span>
            </div>

            {!isFirebaseConfigured ? (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                لإتاحة المزامنة السحابية، أضف بيانات مشروع Firebase في ملف <code className="font-mono font-bold">.env</code> (راجع <code className="font-mono">.env.example</code>). التطبيق يعمل محلياً وأوفلاين بشكل كامل.
              </div>
            ) : authLoading ? (
              <div className="text-[11px] text-slate-500 py-1">جاري التحقق من حالة الحساب...</div>
            ) : !cloudUser ? (
              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-[11px] text-slate-600">
                  {isOnline
                    ? 'سجّل الدخول لحفظ نسخة سحابية والمزامنة بين أجهزتك'
                    : 'الاتصال بالإنترنت مطلوب لتسجيل الدخول أول مرة'}
                </span>
                <button
                  onClick={loginWithGoogle}
                  disabled={!isOnline}
                  className="bg-white hover:bg-slate-50 disabled:opacity-50 border border-slate-300 text-slate-800 font-bold px-3.5 py-2 rounded-xl text-xs shrink-0 shadow-sm transition active:scale-95 flex items-center gap-1.5"
                >
                  <i className="ph-bold ph-google-logo text-rose-500 text-sm"></i>
                  <span>دخول بحساب Google</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between gap-2 bg-white/80 p-2.5 rounded-xl border border-sky-100">
                  <div className="flex items-center gap-2 min-w-0">
                    {cloudUser.photoURL ? (
                      <img src={cloudUser.photoURL} alt="" className="w-8 h-8 rounded-full border border-slate-200 shrink-0" />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-sky-200 text-sky-900 flex items-center justify-center font-bold shrink-0">
                        {(cloudUser.displayName || cloudUser.email || 'G')[0]}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 truncate">{cloudUser.displayName || 'مستخدم Google'}</p>
                      <p className="text-[10px] text-slate-500 truncate">{cloudUser.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={syncNow}
                      disabled={!isOnline || syncStatus === 'syncing'}
                      className="bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-bold px-3 py-1.5 rounded-xl text-[11px] transition active:scale-95 flex items-center gap-1"
                    >
                      <i className={`ph-bold ph-arrows-clockwise ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}></i>
                      <span>مزامنة الآن</span>
                    </button>
                    <button
                      onClick={logoutFromGoogle}
                      className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold px-2.5 py-1.5 rounded-xl text-[11px] transition"
                      title="تسجيل الخروج"
                    >
                      خروج
                    </button>
                  </div>
                </div>
                <p className="text-[10px] text-slate-500">
                  آخر مزامنة: <span className="font-semibold text-slate-700">{formatSyncTime(lastSyncedAt)}</span>
                </p>

                {syncConflict && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
                    <p className="font-extrabold text-amber-900 text-xs">
                      {syncConflict.reason === 'initial_link'
                        ? 'تم العثور على بيانات محلية وأخرى سحابية. كيف تريد المتابعة؟'
                        : 'البيانات متغيرة على الجهاز وعلى الحساب. اختر ما الذي يُعتمد:'}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                      <button
                        onClick={() => resolveSyncConflict('merge')}
                        className="bg-emeraldLab-800 hover:bg-emeraldLab-700 text-white font-bold py-2 px-2.5 rounded-xl text-[11px] transition"
                      >
                        دمج البيانات (موصى به)
                      </button>
                      <button
                        onClick={() => resolveSyncConflict('keep_local')}
                        className="bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-bold py-2 px-2.5 rounded-xl text-[11px] transition"
                      >
                        رفع المحلي للسحابة
                      </button>
                      <button
                        onClick={() => resolveSyncConflict('use_cloud')}
                        className="bg-amber-600 hover:bg-amber-700 text-white font-bold py-2 px-2.5 rounded-xl text-[11px] transition"
                      >
                        استخدام بيانات السحابة
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Export JSON */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h4 className="font-extrabold text-slate-800">1. تصدير نسخة احتياطية كاملة (JSON)</h4>
              <p className="text-[11px] text-slate-500">تحميل ملف يحتوي كافة الخامات والمنتجات والفواتير والمخزون</p>
            </div>
            <button
              onClick={exportBackupJSON}
              className="bg-emeraldLab-800 hover:bg-emeraldLab-700 text-white font-bold px-4 py-2 rounded-xl text-xs shrink-0 shadow-sm transition active:scale-95 flex items-center gap-1.5"
            >
              <i className="ph-bold ph-download-simple"></i>
              <span>تصدير JSON</span>
            </button>
          </div>

          {/* Import JSON */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <div>
              <h4 className="font-extrabold text-slate-800">2. استيراد واستعادة من ملف JSON</h4>
              <p className="text-[11px] text-slate-500">اختر ملف نسخة احتياطية سبق حفظه لاسترجاع البيانات</p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleFileUpload}
              className="block w-full text-xs text-slate-600 file:ml-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-goldLab-100 file:text-goldLab-900 hover:file:bg-goldLab-200 cursor-pointer"
            />
          </div>

          {/* Factory Reset */}
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-3">
            <div>
              <h4 className="font-extrabold text-rose-900">3. استعادة ضبط المصنع الافتراضي</h4>
              <p className="text-[11px] text-rose-700">إعادة الـ 12 منتجاً والـ 50 مادة خام إلى قيمها الأصلية</p>
            </div>
            <button
              onClick={handleFactoryReset}
              className="bg-rose-600 hover:bg-rose-700 text-white font-bold px-3.5 py-2 rounded-xl text-xs shrink-0 shadow-sm transition active:scale-95"
            >
              إعادة ضبط المصنع
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
