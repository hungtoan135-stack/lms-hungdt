/**
 * =========================================================================
 * APP 6: QUẢN TRỊ TỔ CHUYÊN MÔN TOÁN – TIN & SUPERADMIN CLOUD (dept.html)
 * =========================================================================
 */

import React, { useMemo, useState } from 'react';
import {
  Activity,
  Briefcase,
  ClipboardList,
  Database,
  Trophy,
  Users,
} from 'lucide-react';
import { DeptControlTowerPanel } from './DeptControlTowerPanel';
import { DeptPlansPanel } from './DeptPlansPanel';
import { DeptRosterHonorPanel } from './DeptRosterHonorPanel';
import { StorageAdminPanel } from './StorageAdminPanel';

type DeptTab = 'tower' | 'plans' | 'roster' | 'honor' | 'storage';

export const DeptApp: React.FC = () => {
  const initialTab = useMemo<DeptTab>(() => {
    if (typeof window === 'undefined') return 'tower';
    const t = new URLSearchParams(window.location.search).get('tab');
    if (t && ['tower', 'plans', 'roster', 'honor', 'storage'].includes(t)) {
      return t as DeptTab;
    }
    return 'tower';
  }, []);

  const [tab, setTab] = useState<DeptTab>(initialTab);

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-5">
      {/* Header */}
      <div className="tbs-glass rounded-3xl p-4 sm:p-5 border-t-4 border-indigo-600 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Briefcase className="w-6 h-6 text-indigo-600" /> Trung Tâm Quản Trị Tổ Chuyên Môn Toán – Tin &amp; Cloud Admin
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Tháp Tổ trưởng VCNV 4 tầng • Báo cáo Phụ huynh Zalo • PPCT KNTT &amp; Giáo án CV 5512 • Đối soát SBD Lớp • Bảng Vàng Hợp Nhất • SuperAdmin Cloud (`cosodulieutbs` ↔ `tpn123-cb59c`).
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 text-xs">
        {(
          [
            ['tower', '1. Tháp Tổ Trưởng & Báo Cáo PH', Activity],
            ['plans', '2. PPCT KNTT, CV 5512 & Lịch CV 7991', ClipboardList],
            ['roster', '3. Lớp, Học Sinh (SBD) & Giáo Viên', Users],
            ['honor', '4. Bảng Vàng Hợp Nhất & Telemetry', Trophy],
            ['storage', '5. Quản Trị Cloud & Sao Lưu v5 (SuperAdmin)', Database],
          ] as Array<[DeptTab, string, React.ElementType]>
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-extrabold transition ${
              tab === id
                ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow'
                : 'tbs-glass hover:border-indigo-400'
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {tab === 'tower' && <DeptControlTowerPanel />}
      {tab === 'plans' && <DeptPlansPanel />}
      {tab === 'roster' && <DeptRosterHonorPanel mode="roster" />}
      {tab === 'honor' && <DeptRosterHonorPanel mode="honor" />}
      {tab === 'storage' && <StorageAdminPanel />}
    </div>
  );
};
