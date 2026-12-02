import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getClubRoleDefinition } from "@/lib/clubRoles";
import { formatDateFrench } from "@/lib/insuranceExport";

export const dynamic = "force-dynamic";

export interface DirectoryRow {
  index: number;
  participantId: string;
  registrationId: string;
  reference: string;
  seasonCode: string;
  seasonLabel: string;
  memberType: "STAFF_APPROVED" | "STAFF_PENDING" | "MEMBER";
  memberTypeLabel: string;
  isStaff: boolean;
  clubRole: string;
  clubRoleLabel: string;
  membershipCardNumber: string;
  rfidCardId: string;
  lastName: string;
  firstName: string;
  fullName: string;
  dateOfBirth: string;
  placeOfBirth: string;
  ageCategory: "Mineur" | "Majeur";
  isMinor: boolean;
  bloodType: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  guardianName: string;
  disciplines: string;
  registrationStatus: string;
  paymentStatus: string;
  totalPaid: number;
  createdAt: string;
}

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim().toLowerCase() || "";
    const seasonCode = searchParams.get("season")?.trim() || "";
    const roleFilter = searchParams.get("roleFilter")?.trim() || "ALL"; // ALL | MEMBERS | STAFF
    const statusFilter = searchParams.get("statusFilter")?.trim() || "ALL"; // ALL | ACTIVE | SUBMITTED | PAYMENT_PENDING | NEEDS_CORRECTION | REJECTED
    const format = searchParams.get("format")?.trim() || "json"; // json | xlsx

    const activeSeason = await prisma.season.findFirst({
      where: { isActive: true },
      orderBy: { code: "desc" },
    });

    const effectiveSeason = seasonCode ? seasonCode : activeSeason?.code || "";

    const whereClause: any = {
      deletedAt: null,
    };

    if (effectiveSeason && effectiveSeason !== "ALL") {
      whereClause.registrations = {
        some: {
          deletedAt: null,
          season: { code: effectiveSeason },
        },
      };
    }

    const participants = await prisma.participant.findMany({
      where: whereClause,
      orderBy: [{ isStaff: "desc" }, { lastName: "asc" }, { firstName: "asc" }],
      include: {
        registrations: {
          where: { deletedAt: null },
          orderBy: { createdAt: "desc" },
          include: {
            season: true,
            disciplines: {
              include: { discipline: true },
            },
            parentalAuthorization: true,
            payments: {
              orderBy: { createdAt: "desc" },
            },
          },
        },
      },
    });

    const allRows: DirectoryRow[] = [];

    for (const p of participants) {
      let reg = p.registrations?.[0];
      if (effectiveSeason && effectiveSeason !== "ALL") {
        const match = p.registrations?.find((r) => r.season?.code === effectiveSeason);
        if (match) reg = match;
      }

      const isStaffApplication =
        p.isStaff || Boolean(p.clubRole) || reg?.type === "STAFF";
      const isStaffApproved = Boolean(p.isStaff);

      const memberType: DirectoryRow["memberType"] = isStaffApproved
        ? "STAFF_APPROVED"
        : isStaffApplication
        ? "STAFF_PENDING"
        : "MEMBER";

      const memberTypeLabel =
        memberType === "STAFF_APPROVED"
          ? "Staff / Bureau"
          : memberType === "STAFF_PENDING"
          ? "Staff (En attente)"
          : "Adhérent";

      // Role filter
      if (roleFilter === "STAFF" && !isStaffApplication) continue;
      if (roleFilter === "MEMBERS" && isStaffApplication) continue;

      const regStatus = reg?.status || "NO_REGISTRATION";

      // Status filter
      if (statusFilter !== "ALL" && regStatus !== statusFilter) {
        continue;
      }

      const roleDef = getClubRoleDefinition(p.clubRole);
      const clubRoleLabel = roleDef ? roleDef.labelFr : p.clubRole || "—";

      const disciplinesList =
        reg?.disciplines
          ?.map((d) => d.discipline?.nameFr || d.discipline?.slug)
          .filter(Boolean)
          .join(", ") || "—";

      const paidPayments =
        reg?.payments?.filter((pay) => pay.status === "PAID") || [];
      const totalPaid = paidPayments.reduce((sum, pay) => sum + (pay.amount || 0), 0);
      const paymentStatus = isStaffApplication
        ? "Exonéré (Staff)"
        : paidPayments.length > 0
        ? `Payé (${totalPaid} DA)`
        : "Non payé";

      const row: DirectoryRow = {
        index: 0,
        participantId: p.id,
        registrationId: reg?.id || "",
        reference: reg?.reference || "—",
        seasonCode: reg?.season?.code || effectiveSeason || "—",
        seasonLabel: reg?.season?.label || "—",
        memberType,
        memberTypeLabel,
        isStaff: isStaffApplication,
        clubRole: p.clubRole || "",
        clubRoleLabel,
        membershipCardNumber: p.membershipCardNumber || "—",
        rfidCardId: p.rfidCardId || "—",
        lastName: p.lastName.toUpperCase(),
        firstName: p.firstName,
        fullName: `${p.lastName.toUpperCase()} ${p.firstName}`,
        dateOfBirth: formatDateFrench(p.dateOfBirth),
        placeOfBirth: p.placeOfBirth || "—",
        ageCategory: p.isMinor ? "Mineur" : "Majeur",
        isMinor: p.isMinor,
        bloodType: p.bloodType || "—",
        phone: p.phone,
        whatsapp: p.whatsapp || "—",
        email: p.email || "—",
        address: p.address || "—",
        guardianName: reg?.parentalAuthorization?.guardianName || "—",
        disciplines: disciplinesList,
        registrationStatus: regStatus,
        paymentStatus,
        totalPaid,
        createdAt: formatDateFrench(p.createdAt),
      };

      // Search filter across all key columns
      if (search) {
        const haystack = [
          row.fullName,
          row.phone,
          row.email,
          row.reference,
          row.membershipCardNumber,
          row.clubRoleLabel,
          row.disciplines,
          row.memberTypeLabel,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(search)) continue;
      }

      allRows.push(row);
    }

    // Assign sequential index
    allRows.forEach((r, idx) => {
      r.index = idx + 1;
    });

    const summary = {
      total: allRows.length,
      membersCount: allRows.filter((r) => !r.isStaff).length,
      staffCount: allRows.filter((r) => r.isStaff).length,
      season: effectiveSeason || "ALL",
    };

    if (format === "xlsx") {
      const toSheetObjects = (items: DirectoryRow[]) =>
        items.map((r, i) => ({
          "N°": i + 1,
          "Type": r.memberTypeLabel,
          "Fonction / Rôle": r.clubRoleLabel,
          "N° Carte": r.membershipCardNumber,
          "Référence": r.reference,
          "Saison": r.seasonCode,
          "Statut Dossier": r.registrationStatus,
          "Paiement": r.paymentStatus,
          "Nom": r.lastName,
          "Prénom": r.firstName,
          "Date de Naissance": r.dateOfBirth,
          "Lieu de Naissance": r.placeOfBirth,
          "Catégorie": r.ageCategory,
          "Groupe Sanguin": r.bloodType,
          "Téléphone": r.phone,
          "WhatsApp": r.whatsapp,
          "Email": r.email,
          "Adresse": r.address,
          "Tuteur Légal": r.guardianName,
          "Disciplines": r.disciplines,
          "Date Inscription": r.createdAt,
        }));

      const wb = XLSX.utils.book_new();

      const colWidths = [
        { wch: 5 },  // N°
        { wch: 18 }, // Type
        { wch: 24 }, // Fonction
        { wch: 18 }, // N° Carte
        { wch: 18 }, // Référence
        { wch: 10 }, // Saison
        { wch: 18 }, // Statut
        { wch: 18 }, // Paiement
        { wch: 18 }, // Nom
        { wch: 18 }, // Prénom
        { wch: 14 }, // Date Naissance
        { wch: 16 }, // Lieu
        { wch: 10 }, // Catégorie
        { wch: 10 }, // Groupe Sanguin
        { wch: 15 }, // Téléphone
        { wch: 15 }, // WhatsApp
        { wch: 24 }, // Email
        { wch: 28 }, // Adresse
        { wch: 22 }, // Tuteur
        { wch: 28 }, // Disciplines
        { wch: 14 }, // Date Inscription
      ];

      const sheetAll = XLSX.utils.json_to_sheet(toSheetObjects(allRows));
      sheetAll["!cols"] = colWidths;
      XLSX.utils.book_append_sheet(wb, sheetAll, "Tous (Membres & Staff)");

      const membersOnly = allRows.filter((r) => !r.isStaff);
      const sheetMembers = XLSX.utils.json_to_sheet(toSheetObjects(membersOnly));
      sheetMembers["!cols"] = colWidths;
      XLSX.utils.book_append_sheet(wb, sheetMembers, "Membres");

      const staffOnly = allRows.filter((r) => r.isStaff);
      const sheetStaff = XLSX.utils.json_to_sheet(toSheetObjects(staffOnly));
      sheetStaff["!cols"] = colWidths;
      XLSX.utils.book_append_sheet(wb, sheetStaff, "Staff & Bureau");

      const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
      const dateSlug = new Date().toISOString().slice(0, 10);
      const seasonSlug = (effectiveSeason || "ALL").replace(/[^a-zA-Z0-9_-]/g, "_");
      const filename = `ADD_Oran_Repertoire_Complet_${seasonSlug}_${dateSlug}.xlsx`;

      return new Response(buffer as any, {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Content-Length": String(buffer.length),
        },
      });
    }

    return NextResponse.json({
      success: true,
      rows: allRows,
      summary,
    });
  } catch (error: any) {
    console.error("Directory export error:", error);
    if (error?.message === "UNAUTHORIZED" || error?.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
    }
    return NextResponse.json(
      { error: error?.message || "Erreur lors du chargement du répertoire." },
      { status: 500 }
    );
  }
}
