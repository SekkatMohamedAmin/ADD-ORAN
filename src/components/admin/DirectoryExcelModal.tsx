"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  X as FiX,
  Download as FiDownload,
  Search as FiSearch,
  Loader2 as FiLoader2,
  Users as FiUsers,
  Award as FiAward,
  FileSpreadsheet as FiFileText,
  RefreshCw as FiRefreshCw,
} from "lucide-react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import type { DirectoryRow } from "@/app/api/admin/participants/directory/route";

interface DirectoryExcelModalProps {
  open: boolean;
  onClose: () => void;
  seasons: { id: string; code: string; name?: string }[];
  initialSeason?: string;
}

const STATUS_BADGE_MAP: Record<string, string> = {
  ACTIVE: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  PAID: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  ACCEPTED: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  SUBMITTED: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  PAYMENT_PENDING: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  NEEDS_CORRECTION: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  REJECTED: "bg-red-500/15 text-red-300 border-red-500/30",
};

export function DirectoryExcelModal({
  open,
  onClose,
  seasons,
  initialSeason = "",
}: DirectoryExcelModalProps) {
  const { locale, isRtl } = useLanguage();
  const isAr = locale === "ar";
  const isEn = locale === "en";

  const [roleFilter, setRoleFilter] = useState<"ALL" | "MEMBERS" | "STAFF">("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [season, setSeason] = useState<string>(initialSeason);
  const [search, setSearch] = useState<string>("");

  const [rows, setRows] = useState<DirectoryRow[]>([]);
  const [summary, setSummary] = useState({ total: 0, membersCount: 0, staffCount: 0 });
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSeason(initialSeason);
    }
  }, [open, initialSeason]);

  const fetchDirectory = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        format: "json",
        roleFilter,
        statusFilter,
      });
      if (season) params.set("season", season);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/admin/participants/directory?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erreur de chargement");
      }
      setRows(data.rows || []);
      setSummary(data.summary || { total: 0, membersCount: 0, staffCount: 0 });
    } catch (err: any) {
      setError(err.message || "Erreur réseau");
    } finally {
      setLoading(false);
    }
  }, [open, roleFilter, statusFilter, season, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchDirectory();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchDirectory]);

  const handleDownloadXlsx = async () => {
    setDownloading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        format: "xlsx",
        roleFilter,
        statusFilter,
      });
      if (season) params.set("season", season);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/admin/participants/directory?${params.toString()}`);
      if (!res.ok) {
        throw new Error("Erreur lors de la génération du fichier Excel.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const dateSlug = new Date().toISOString().slice(0, 10);
      a.download = `ADD_Oran_Repertoire_Membres_Staff_${dateSlug}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.message || "Erreur téléchargement Excel");
    } finally {
      setDownloading(false);
    }
  };

  if (!open) return null;

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-5"
    >
      <div className="w-full max-w-[96vw] h-[90vh] bg-[#07070B] border border-white/15 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-white/10 bg-[#0B0B12] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <FiFileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                {isAr
                  ? "الجدول الشامل للأعضاء والطاقم (Excel)"
                  : isEn
                  ? "Master Members & Staff Spreadsheet"
                  : "Répertoire Excel — Membres & Staff"}
              </h2>
              <p className="text-xs text-gray-400">
                {isAr
                  ? "عرض مباشر وتصدير بصيغة Excel مع تصفية حسب الحالة والصفة"
                  : isEn
                  ? "Live in-browser spreadsheet view & multi-sheet .xlsx export"
                  : "Aperçu tableur en direct & export .xlsx multi-feuilles (Tous, Membres, Staff)"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadXlsx}
              disabled={downloading || rows.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-lg shadow-emerald-600/25 transition disabled:opacity-50 cursor-pointer"
            >
              {downloading ? (
                <FiLoader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FiDownload className="w-4 h-4" />
              )}
              <span>
                {isAr
                  ? "تحميل Excel (.xlsx)"
                  : isEn
                  ? "Download Excel (.xlsx)"
                  : "Télécharger Excel (.xlsx)"}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white border border-white/10 transition cursor-pointer"
              aria-label="Close"
            >
              <FiX className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filter & Stats Bar */}
        <div className="px-4 sm:px-6 py-3 border-b border-white/10 bg-[#09090F] flex flex-wrap items-center justify-between gap-3 shrink-0">
          {/* Role Segmented Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-xl bg-[#050508] border border-white/10">
              <button
                type="button"
                onClick={() => setRoleFilter("ALL")}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  roleFilter === "ALL"
                    ? "bg-[#E52421] text-white shadow"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                {isAr ? "الكل" : isEn ? "All" : "Tous"} ({summary.total})
              </button>
              <button
                type="button"
                onClick={() => setRoleFilter("MEMBERS")}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
                  roleFilter === "MEMBERS"
                    ? "bg-sky-600 text-white shadow"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                <FiUsers className="w-3.5 h-3.5" />
                {isAr ? "الأعضاء" : isEn ? "Members" : "Membres"} ({summary.membersCount})
              </button>
              <button
                type="button"
                onClick={() => setRoleFilter("STAFF")}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
                  roleFilter === "STAFF"
                    ? "bg-amber-600 text-white shadow"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                <FiAward className="w-3.5 h-3.5" />
                {isAr ? "الطاقم والإدارة" : isEn ? "Staff & Board" : "Staff & Bureau"} ({summary.staffCount})
              </button>
            </div>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-[#050508] border border-white/10 text-xs text-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:border-[#E52421] font-mono"
            >
              <option value="ALL">
                {isAr ? "جميع الحالات" : isEn ? "All Statuses" : "Tous les statuts"}
              </option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="SUBMITTED">SUBMITTED</option>
              <option value="PAYMENT_PENDING">PAYMENT_PENDING</option>
              <option value="NEEDS_CORRECTION">NEEDS_CORRECTION</option>
              <option value="REJECTED">REJECTED</option>
            </select>

            {/* Season Filter */}
            <select
              value={season}
              onChange={(e) => setSeason(e.target.value)}
              className="bg-[#050508] border border-white/10 text-xs text-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:border-[#E52421] font-mono"
            >
              <option value="">
                {isAr ? "الموسم النشط" : isEn ? "Active Season" : "Saison Active"}
              </option>
              <option value="ALL">
                {isAr ? "جميع المواسم" : isEn ? "All Seasons" : "Toutes les saisons"}
              </option>
              {seasons.map((s) => (
                <option key={s.id} value={s.code}>
                  {s.name || s.code}
                </option>
              ))}
            </select>
          </div>

          {/* Search + Refresh */}
          <div className="flex items-center gap-2 flex-1 max-w-md min-w-[220px]">
            <div className="relative flex-1">
              <FiSearch
                className={`absolute top-2.5 w-4 h-4 text-gray-500 ${
                  isRtl ? "right-3" : "left-3"
                }`}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  isAr
                    ? "بحث سريع في الجدول..."
                    : isEn
                    ? "Quick search in sheet..."
                    : "Recherche rapide (nom, tél, rôle, carte)..."
                }
                className={`w-full bg-[#050508] border border-white/10 rounded-xl py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#E52421] ${
                  isRtl ? "pr-9 pl-3" : "pl-9 pr-3"
                }`}
              />
            </div>
            <button
              type="button"
              onClick={fetchDirectory}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 border border-white/10 transition cursor-pointer"
              title="Actualiser"
            >
              <FiRefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* Spreadsheet Grid Area */}
        <div className="flex-1 overflow-auto bg-[#040407] relative">
          {error && (
            <div className="m-4 p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs">
              {error}
            </div>
          )}

          {loading && rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 gap-3 text-gray-400">
              <FiLoader2 className="w-7 h-7 animate-spin text-emerald-400" />
              <span className="text-xs font-mono uppercase tracking-wider">
                Chargement du tableur...
              </span>
            </div>
          ) : rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-gray-500 text-sm">
              Aucun membre ou staff trouvé pour ces filtres.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
              <thead className="sticky top-0 z-20 bg-[#0E0E16] text-gray-300 border-b border-white/15 font-mono text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="px-3 py-3 border-r border-white/10 text-center w-10">#</th>
                  <th className="px-3 py-3 border-r border-white/10">Type</th>
                  <th className="px-3 py-3 border-r border-white/10">Fonction / Rôle</th>
                  <th className="px-3 py-3 border-r border-white/10">Nom & Prénom</th>
                  <th className="px-3 py-3 border-r border-white/10">Statut</th>
                  <th className="px-3 py-3 border-r border-white/10">Paiement</th>
                  <th className="px-3 py-3 border-r border-white/10">N° Carte</th>
                  <th className="px-3 py-3 border-r border-white/10">Référence</th>
                  <th className="px-3 py-3 border-r border-white/10">Téléphone</th>
                  <th className="px-3 py-3 border-r border-white/10">WhatsApp</th>
                  <th className="px-3 py-3 border-r border-white/10">Email</th>
                  <th className="px-3 py-3 border-r border-white/10">Date Naiss.</th>
                  <th className="px-3 py-3 border-r border-white/10">Lieu Naiss.</th>
                  <th className="px-3 py-3 border-r border-white/10">Catégorie</th>
                  <th className="px-3 py-3 border-r border-white/10">Sang</th>
                  <th className="px-3 py-3 border-r border-white/10">Disciplines</th>
                  <th className="px-3 py-3 border-r border-white/10">Adresse</th>
                  <th className="px-3 py-3 border-r border-white/10">Tuteur Légal</th>
                  <th className="px-3 py-3">Saison</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-gray-200">
                {rows.map((r, idx) => (
                  <tr
                    key={`${r.participantId}-${r.registrationId || idx}`}
                    className={`hover:bg-white/[0.05] transition-colors ${
                      idx % 2 === 0 ? "bg-[#06060A]" : "bg-[#090910]"
                    }`}
                  >
                    <td className="px-3 py-2.5 border-r border-white/[0.06] text-center font-mono text-gray-500">
                      {r.index}
                    </td>
                    <td className="px-3 py-2.5 border-r border-white/[0.06]">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                          r.memberType === "STAFF_APPROVED"
                            ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                            : r.memberType === "STAFF_PENDING"
                            ? "bg-orange-500/15 text-orange-300 border-orange-500/30"
                            : "bg-sky-500/10 text-sky-300 border-sky-500/20"
                        }`}
                      >
                        {r.memberTypeLabel}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 border-r border-white/[0.06] font-medium text-amber-200/90">
                      {r.clubRoleLabel}
                    </td>
                    <td className="px-3 py-2.5 border-r border-white/[0.06] font-semibold text-white">
                      {r.fullName}
                    </td>
                    <td className="px-3 py-2.5 border-r border-white/[0.06]">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-mono border ${
                          STATUS_BADGE_MAP[r.registrationStatus] ||
                          "bg-white/5 text-gray-400 border-white/10"
                        }`}
                      >
                        {r.registrationStatus}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 border-r border-white/[0.06] text-gray-300">
                      {r.paymentStatus}
                    </td>
                    <td className="px-3 py-2.5 border-r border-white/[0.06] font-mono text-emerald-300">
                      {r.membershipCardNumber}
                    </td>
                    <td className="px-3 py-2.5 border-r border-white/[0.06] font-mono text-gray-300">
                      {r.reference}
                    </td>
                    <td className="px-3 py-2.5 border-r border-white/[0.06] font-mono text-white">
                      {r.phone}
                    </td>
                    <td className="px-3 py-2.5 border-r border-white/[0.06] font-mono text-gray-400">
                      {r.whatsapp}
                    </td>
                    <td className="px-3 py-2.5 border-r border-white/[0.06] text-gray-300">
                      {r.email}
                    </td>
                    <td className="px-3 py-2.5 border-r border-white/[0.06] font-mono text-gray-300">
                      {r.dateOfBirth}
                    </td>
                    <td className="px-3 py-2.5 border-r border-white/[0.06] text-gray-400">
                      {r.placeOfBirth}
                    </td>
                    <td className="px-3 py-2.5 border-r border-white/[0.06] text-gray-300">
                      {r.ageCategory}
                    </td>
                    <td className="px-3 py-2.5 border-r border-white/[0.06] font-mono text-red-300 text-center">
                      {r.bloodType}
                    </td>
                    <td className="px-3 py-2.5 border-r border-white/[0.06] text-gray-300 max-w-[260px] truncate">
                      {r.disciplines}
                    </td>
                    <td className="px-3 py-2.5 border-r border-white/[0.06] text-gray-400 max-w-[240px] truncate">
                      {r.address}
                    </td>
                    <td className="px-3 py-2.5 border-r border-white/[0.06] text-gray-400">
                      {r.guardianName}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-gray-400">
                      {r.seasonCode}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
