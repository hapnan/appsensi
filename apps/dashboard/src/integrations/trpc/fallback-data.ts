import type {
	AttendanceHubRow,
	DashboardAnalyticsData,
	DashboardAttendanceHubData,
	DashboardOverviewData,
	DashboardScheduleData,
	DashboardSessionLogData,
	DashboardStudentProfileData,
	DashboardStudentSummary,
	DashboardStudentsListData,
	DepartmentBreakdownRow,
	FacultyCode,
	FacultyComplianceItem,
	ScheduleSessionItem,
	SessionLedgerStudent,
} from "@appsensi/shared/dashboard-schemas";
import { formatDisplayDate } from "@appsensi/shared/date";

const TERM_LABEL = "2026/2027-Odd · Week 12";
const DISPLAY_DATE = "Wednesday, Nov 25, 2026";
const ISO_DATE = "2026-11-25";

interface FacultyMeta {
	code: FacultyCode;
	name: string;
	shortName: string;
	buildingCode: string;
	buildingName: string;
	chairName: string;
	chairInitials: string;
	enrolled: number;
	roomsCount: number;
	rate: number;
	deltaWeek: number;
	absences: number;
	passkeyRate: number;
	stemGroup: "stem" | "humanities" | "business";
}

const FACULTIES: readonly FacultyMeta[] = [
	{
		code: "FCS",
		name: "Fakultas Ilmu Komputer",
		shortName: "Computer Science",
		buildingCode: "H",
		buildingName: "Gedung H",
		chairName: "Dr. Budi Santoso, M.Kom.",
		chairInitials: "BS",
		enrolled: 2480,
		roomsCount: 30,
		rate: 93.4,
		deltaWeek: 1.8,
		absences: 164,
		passkeyRate: 97.2,
		stemGroup: "stem",
	},
	{
		code: "FTE",
		name: "Fakultas Teknik Elektro",
		shortName: "Electrical Engineering",
		buildingCode: "I",
		buildingName: "Gedung I",
		chairName: "Prof. Agus Supriyadi, S.T., M.T.",
		chairInitials: "AS",
		enrolled: 1960,
		roomsCount: 15,
		rate: 90.8,
		deltaWeek: 0.9,
		absences: 180,
		passkeyRate: 94.5,
		stemGroup: "stem",
	},
	{
		code: "FBM",
		name: "Fakultas Teknik Biomedis",
		shortName: "Biomedical Engineering",
		buildingCode: "I",
		buildingName: "Gedung I",
		chairName: "Dr. dr. Nadia Kartikasari, M.Biomed.",
		chairInitials: "NK",
		enrolled: 1240,
		roomsCount: 10,
		rate: 91.6,
		deltaWeek: 0.4,
		absences: 104,
		passkeyRate: 95.8,
		stemGroup: "stem",
	},
	{
		code: "FTI",
		name: "Fakultas Teknik Industri",
		shortName: "Industrial Engineering",
		buildingCode: "I",
		buildingName: "Gedung I",
		chairName: "Prof. Bambang Suryono, M.T.",
		chairInitials: "BY",
		enrolled: 1840,
		roomsCount: 10,
		rate: 88.2,
		deltaWeek: -0.7,
		absences: 217,
		passkeyRate: 91.1,
		stemGroup: "stem",
	},
	{
		code: "FEB",
		name: "Fakultas Ekonomi dan Bisnis",
		shortName: "Economics & Business",
		buildingCode: "C",
		buildingName: "Gedung C",
		chairName: "Prof. Arif Budiman, S.E., M.B.A.",
		chairInitials: "AB",
		enrolled: 3620,
		roomsCount: 25,
		rate: 85.4,
		deltaWeek: -1.9,
		absences: 528,
		passkeyRate: 88.6,
		stemGroup: "business",
	},
	{
		code: "FIB",
		name: "Fakultas Ilmu Budaya",
		shortName: "Humanities",
		buildingCode: "B",
		buildingName: "Gedung B",
		chairName: "Prof. Lestari Handayani, M.Hum.",
		chairInitials: "LH",
		enrolled: 2110,
		roomsCount: 20,
		rate: 84.1,
		deltaWeek: -2.4,
		absences: 335,
		passkeyRate: 86.2,
		stemGroup: "humanities",
	},
] as const;

const FACULTY_MAP = new Map<FacultyCode, FacultyMeta>(
	FACULTIES.map((f) => [f.code, f]),
);

const ALL_SESSIONS: readonly ScheduleSessionItem[] = [
	{
		sessionId: "ses-fcs-101",
		courseCode: "FCS-101",
		courseName: "Logika Informatika",
		section: "A",
		instructor: "Dr. Budi Santoso, M.Kom.",
		roomCode: "H.2.4",
		buildingCode: "H",
		buildingName: "Gedung H",
		facultyCode: "FCS",
		category: "lecture",
		dayOfWeek: "Monday",
		startTime: "09:00",
		endTime: "11:30",
		durationMinutes: 150,
		checkedInCount: 28,
		enrolledCount: 30,
		capacity: 50,
		yieldPercent: 93.3,
		state: "completed",
		isFlagged: false,
		stateLabel: "Completed",
		note: "Normal WebAuthn throughput · 18ms avg",
	},
	{
		sessionId: "ses-fcs-102",
		courseCode: "FCS-102",
		courseName: "Struktur Data dan Algoritma",
		section: "A",
		instructor: "Dr. Siti Rahmawati, M.T.",
		roomCode: "H.2.4",
		buildingCode: "H",
		buildingName: "Gedung H",
		facultyCode: "FCS",
		category: "lecture",
		dayOfWeek: "Tuesday",
		startTime: "13:00",
		endTime: "15:30",
		durationMinutes: 150,
		checkedInCount: 29,
		enrolledCount: 30,
		capacity: 50,
		yieldPercent: 96.7,
		state: "completed",
		isFlagged: false,
		stateLabel: "Completed",
		note: "Platform authenticator ratio 94%",
	},
	{
		sessionId: "ses-fcs-103",
		courseCode: "FCS-103",
		courseName: "Pemrograman Berbasis Objek",
		section: "A",
		instructor: "Prof. Hendra Wijaya, Ph.D.",
		roomCode: "H.2.4",
		buildingCode: "H",
		buildingName: "Gedung H",
		facultyCode: "FCS",
		category: "lecture",
		dayOfWeek: "Wednesday",
		startTime: "09:00",
		endTime: "11:30",
		durationMinutes: 150,
		checkedInCount: 27,
		enrolledCount: 30,
		capacity: 50,
		yieldPercent: 90.0,
		state: "active",
		isFlagged: false,
		stateLabel: "Active Scan",
		note: "Passkey check-in live · RP ID synced",
	},
	{
		sessionId: "ses-fcs-104",
		courseCode: "FCS-104",
		courseName: "Basis Data",
		section: "A",
		instructor: "Dr. Hanan Al-Hassan",
		roomCode: "H.2.4",
		buildingCode: "H",
		buildingName: "Gedung H",
		facultyCode: "FCS",
		category: "lecture",
		dayOfWeek: "Thursday",
		startTime: "10:00",
		endTime: "12:30",
		durationMinutes: 150,
		checkedInCount: 0,
		enrolledCount: 30,
		capacity: 50,
		yieldPercent: null,
		state: "scheduled",
		isFlagged: false,
		stateLabel: "Scheduled",
		note: "Starts Thu 10:00 WIB",
	},
	{
		sessionId: "ses-fcs-105",
		courseCode: "FCS-105",
		courseName: "Jaringan Komputer",
		section: "A",
		instructor: "Dr. Rina Kusuma, M.Cs.",
		roomCode: "H.2.4",
		buildingCode: "H",
		buildingName: "Gedung H",
		facultyCode: "FCS",
		category: "seminar",
		dayOfWeek: "Friday",
		startTime: "13:30",
		endTime: "16:00",
		durationMinutes: 150,
		checkedInCount: 0,
		enrolledCount: 30,
		capacity: 50,
		yieldPercent: null,
		state: "scheduled",
		isFlagged: false,
		stateLabel: "Scheduled",
		note: "Starts Fri 13:30 WIB",
	},
	{
		sessionId: "ses-fcs-106",
		courseCode: "FCS-106",
		courseName: "Sistem Operasi",
		section: "A",
		instructor: "Dr. Siti Rahmawati, M.T.",
		roomCode: "H.1.1",
		buildingCode: "H",
		buildingName: "Gedung H",
		facultyCode: "FCS",
		category: "lab",
		dayOfWeek: "Wednesday",
		startTime: "13:00",
		endTime: "15:30",
		durationMinutes: 150,
		checkedInCount: 24,
		enrolledCount: 26,
		capacity: 40,
		yieldPercent: 92.3,
		state: "active",
		isFlagged: false,
		stateLabel: "Active Scan",
		note: "Lab session · security key fallback enabled",
	},
	{
		sessionId: "ses-feb-101",
		courseCode: "FEB-101",
		courseName: "Pengantar Ekonomi",
		section: "A",
		instructor: "Prof. Arif Budiman, S.E., M.B.A.",
		roomCode: "C.1.1",
		buildingCode: "C",
		buildingName: "Gedung C",
		facultyCode: "FEB",
		category: "lecture",
		dayOfWeek: "Monday",
		startTime: "09:00",
		endTime: "11:30",
		durationMinutes: 150,
		checkedInCount: 24,
		enrolledCount: 30,
		capacity: 40,
		yieldPercent: 80.0,
		state: "variance",
		isFlagged: true,
		stateLabel: "Variance",
		note: "2 sign_count drift warnings logged",
	},
	{
		sessionId: "ses-feb-103",
		courseCode: "FEB-103",
		courseName: "Akuntansi",
		section: "A",
		instructor: "Dr. Dedi Kurniawan, M.M.",
		roomCode: "C.2.2",
		buildingCode: "C",
		buildingName: "Gedung C",
		facultyCode: "FEB",
		category: "lecture",
		dayOfWeek: "Wednesday",
		startTime: "09:00",
		endTime: "11:30",
		durationMinutes: 150,
		checkedInCount: 25,
		enrolledCount: 30,
		capacity: 50,
		yieldPercent: 83.3,
		state: "variance",
		isFlagged: true,
		stateLabel: "Variance",
		note: "Below 90% target · 5 unverified passkeys",
	},
	{
		sessionId: "ses-fib-101",
		courseCode: "FIB-101",
		courseName: "Bahasa Inggris Akademik",
		section: "A",
		instructor: "Prof. Lestari Handayani, M.Hum.",
		roomCode: "B.1.1",
		buildingCode: "B",
		buildingName: "Gedung B",
		facultyCode: "FIB",
		category: "seminar",
		dayOfWeek: "Wednesday",
		startTime: "11:00",
		endTime: "12:30",
		durationMinutes: 90,
		checkedInCount: 23,
		enrolledCount: 28,
		capacity: 40,
		yieldPercent: 82.1,
		state: "variance",
		isFlagged: true,
		stateLabel: "Variance",
		note: "Duplicate assertion retry detected",
	},
	{
		sessionId: "ses-fte-104",
		courseCode: "FTE-104",
		courseName: "Elektronika Digital",
		section: "A",
		instructor: "Dr. Eko Prasetyo, M.T.",
		roomCode: "D.1.1",
		buildingCode: "D",
		buildingName: "Gedung D",
		facultyCode: "FTE",
		category: "lab",
		dayOfWeek: "Wednesday",
		startTime: "09:30",
		endTime: "11:30",
		durationMinutes: 120,
		checkedInCount: 28,
		enrolledCount: 30,
		capacity: 40,
		yieldPercent: 93.3,
		state: "active",
		isFlagged: false,
		stateLabel: "Active Scan",
		note: "Hardware Lab D.1.1 · FIDO2 roaming keys OK",
	},
	{
		sessionId: "ses-fbm-102",
		courseCode: "FBM-102",
		courseName: "Sistem Biomedis",
		section: "A",
		instructor: "Prof. Ilham Ramadhan, Ph.D.",
		roomCode: "D.1.2",
		buildingCode: "D",
		buildingName: "Gedung D",
		facultyCode: "FBM",
		category: "lab",
		dayOfWeek: "Tuesday",
		startTime: "13:00",
		endTime: "15:30",
		durationMinutes: 150,
		checkedInCount: 26,
		enrolledCount: 28,
		capacity: 40,
		yieldPercent: 92.9,
		state: "completed",
		isFlagged: false,
		stateLabel: "Completed",
		note: "All enrolled passkeys verified",
	},
	{
		sessionId: "ses-fti-101",
		courseCode: "FTI-101",
		courseName: "Dasar-dasar Teknik Industri",
		section: "A",
		instructor: "Prof. Bambang Suryono, M.T.",
		roomCode: "I.3.1",
		buildingCode: "I",
		buildingName: "Gedung I",
		facultyCode: "FTI",
		category: "lecture",
		dayOfWeek: "Wednesday",
		startTime: "14:30",
		endTime: "16:30",
		durationMinutes: 120,
		checkedInCount: 0,
		enrolledCount: 30,
		capacity: 60,
		yieldPercent: null,
		state: "scheduled",
		isFlagged: false,
		stateLabel: "Scheduled",
		note: "Afternoon block · starts 14:30 WIB",
	},
	{
		sessionId: "ses-fte-101",
		courseCode: "FTE-101",
		courseName: "Dasar-dasar Teknik Elektro",
		section: "A",
		instructor: "Prof. Agus Supriyadi, S.T., M.T.",
		roomCode: "I.1.1",
		buildingCode: "I",
		buildingName: "Gedung I",
		facultyCode: "FTE",
		category: "lecture",
		dayOfWeek: "Thursday",
		startTime: "08:00",
		endTime: "10:00",
		durationMinutes: 120,
		checkedInCount: 0,
		enrolledCount: 30,
		capacity: 40,
		yieldPercent: null,
		state: "scheduled",
		isFlagged: false,
		stateLabel: "Scheduled",
		note: "Starts Thu 08:00 WIB",
	},
	{
		sessionId: "ses-fib-104",
		courseCode: "FIB-104",
		courseName: "Linguistik",
		section: "A",
		instructor: "Dr. Reza Pahlevi, Ph.D.",
		roomCode: "B.2.3",
		buildingCode: "B",
		buildingName: "Gedung B",
		facultyCode: "FIB",
		category: "seminar",
		dayOfWeek: "Friday",
		startTime: "10:00",
		endTime: "12:00",
		durationMinutes: 120,
		checkedInCount: 0,
		enrolledCount: 25,
		capacity: 50,
		yieldPercent: null,
		state: "scheduled",
		isFlagged: false,
		stateLabel: "Scheduled",
		note: "Starts Fri 10:00 WIB",
	},
	{
		sessionId: "ses-fcs-109",
		courseCode: "FCS-109",
		courseName: "Pengembangan Aplikasi Web",
		section: "A",
		instructor: "Dr. Rina Kusuma, M.Cs.",
		roomCode: "H.3.2",
		buildingCode: "H",
		buildingName: "Gedung H",
		facultyCode: "FCS",
		category: "lab",
		dayOfWeek: "Wednesday",
		startTime: "16:00",
		endTime: "17:30",
		durationMinutes: 90,
		checkedInCount: 0,
		enrolledCount: 28,
		capacity: 60,
		yieldPercent: null,
		state: "scheduled",
		isFlagged: false,
		stateLabel: "Scheduled",
		note: "WebAuthn lab exercise scheduled",
	},
];

interface SeededStudentMeta {
	id: string;
	studentId: string;
	name: string;
	initials: string;
	photoUrl: string | null;
	email: string;
	facultyCode: FacultyCode;
	cohort: string;
	passkeyRegistered: boolean;
	authenticatorType: string;
	signCount: number;
	attendanceRate: number;
	enrolledCourses: number;
	excusedCount: number;
	creditsCompleted: number;
	lastCheckInAt: string | null;
	roomLabel: string;
}

const STUDENTS: readonly SeededStudentMeta[] = [
	{
		id: "01960000-0000-7000-8000-000000000101",
		studentId: "STU-FCS-001",
		name: "David Kim",
		initials: "DK",
		photoUrl: "/students/student-1.png",
		email: "david.kim@appsensi.ac.id",
		facultyCode: "FCS",
		cohort: "2024 · Odd",
		passkeyRegistered: true,
		authenticatorType: "Platform · Touch ID",
		signCount: 47,
		attendanceRate: 94.3,
		enrolledCourses: 7,
		excusedCount: 1,
		creditsCompleted: 21,
		lastCheckInAt: "2026-11-25 09:01:14 WIB",
		roomLabel: "Gedung H · Room H.2.4",
	},
	{
		id: "01960000-0000-7000-8000-000000000102",
		studentId: "STU-FCS-002",
		name: "Siddharth Anand",
		initials: "SA",
		photoUrl: "/students/student-2.png",
		email: "siddharth.anand@appsensi.ac.id",
		facultyCode: "FCS",
		cohort: "2024 · Odd",
		passkeyRegistered: true,
		authenticatorType: "Platform · Windows Hello",
		signCount: 39,
		attendanceRate: 91.2,
		enrolledCourses: 7,
		excusedCount: 2,
		creditsCompleted: 21,
		lastCheckInAt: "2026-11-25 09:02:03 WIB",
		roomLabel: "Gedung H · Room H.2.4",
	},
	{
		id: "01960000-0000-7000-8000-000000000103",
		studentId: "STU-FCS-003",
		name: "Thais Lindqvist",
		initials: "TL",
		photoUrl: "/students/student-3.png",
		email: "thais.lindqvist@appsensi.ac.id",
		facultyCode: "FCS",
		cohort: "2024 · Odd",
		passkeyRegistered: true,
		authenticatorType: "Platform · Face ID",
		signCount: 52,
		attendanceRate: 97.1,
		enrolledCourses: 7,
		excusedCount: 0,
		creditsCompleted: 21,
		lastCheckInAt: "2026-11-25 08:57:42 WIB",
		roomLabel: "Gedung H · Room H.2.4",
	},
	{
		id: "01960000-0000-7000-8000-000000000104",
		studentId: "STU-FCS-004",
		name: "Rizky Pratama",
		initials: "RP",
		photoUrl: null,
		email: "rizky.pratama@appsensi.ac.id",
		facultyCode: "FCS",
		cohort: "2024 · Odd",
		passkeyRegistered: true,
		authenticatorType: "Platform · Android Biometric",
		signCount: 33,
		attendanceRate: 88.6,
		enrolledCourses: 7,
		excusedCount: 1,
		creditsCompleted: 21,
		lastCheckInAt: "2026-11-25 09:14:22 WIB",
		roomLabel: "Gedung H · Room H.2.4",
	},
	{
		id: "01960000-0000-7000-8000-000000000105",
		studentId: "STU-FCS-005",
		name: "Nadia Putri Maharani",
		initials: "NP",
		photoUrl: null,
		email: "nadia.maharani@appsensi.ac.id",
		facultyCode: "FCS",
		cohort: "2024 · Odd",
		passkeyRegistered: true,
		authenticatorType: "Roaming · YubiKey 5C",
		signCount: 41,
		attendanceRate: 95.0,
		enrolledCourses: 7,
		excusedCount: 0,
		creditsCompleted: 21,
		lastCheckInAt: "2026-11-25 08:59:11 WIB",
		roomLabel: "Gedung H · Room H.2.4",
	},
	{
		id: "01960000-0000-7000-8000-000000000106",
		studentId: "STU-FCS-006",
		name: "Bima Arya Wijaya",
		initials: "BA",
		photoUrl: null,
		email: "bima.wijaya@appsensi.ac.id",
		facultyCode: "FCS",
		cohort: "2024 · Odd",
		passkeyRegistered: false,
		authenticatorType: "Unregistered",
		signCount: 0,
		attendanceRate: 78.4,
		enrolledCourses: 7,
		excusedCount: 0,
		creditsCompleted: 21,
		lastCheckInAt: null,
		roomLabel: "Gedung H · Room H.2.4",
	},
	{
		id: "01960000-0000-7000-8000-000000000107",
		studentId: "STU-FCS-007",
		name: "Aulia Rahma Sari",
		initials: "AR",
		photoUrl: null,
		email: "aulia.sari@appsensi.ac.id",
		facultyCode: "FCS",
		cohort: "2024 · Odd",
		passkeyRegistered: true,
		authenticatorType: "Platform · Touch ID",
		signCount: 28,
		attendanceRate: 92.8,
		enrolledCourses: 7,
		excusedCount: 1,
		creditsCompleted: 21,
		lastCheckInAt: "2026-11-25 09:03:49 WIB",
		roomLabel: "Gedung H · Room H.2.4",
	},
	{
		id: "01960000-0000-7000-8000-000000000108",
		studentId: "STU-FCS-008",
		name: "Kevin Tanoto",
		initials: "KT",
		photoUrl: null,
		email: "kevin.tanoto@appsensi.ac.id",
		facultyCode: "FCS",
		cohort: "2024 · Odd",
		passkeyRegistered: true,
		authenticatorType: "Platform · Windows Hello",
		signCount: 31,
		attendanceRate: 90.4,
		enrolledCourses: 7,
		excusedCount: 0,
		creditsCompleted: 21,
		lastCheckInAt: "2026-11-25 09:00:18 WIB",
		roomLabel: "Gedung H · Room H.2.4",
	},
	{
		id: "01960000-0000-7000-8000-000000000201",
		studentId: "STU-FEB-001",
		name: "Muhammad Farhan Akbar",
		initials: "MF",
		photoUrl: null,
		email: "farhan.akbar@appsensi.ac.id",
		facultyCode: "FEB",
		cohort: "2024 · Odd",
		passkeyRegistered: true,
		authenticatorType: "Platform · Android Biometric",
		signCount: 22,
		attendanceRate: 84.5,
		enrolledCourses: 7,
		excusedCount: 1,
		creditsCompleted: 21,
		lastCheckInAt: "2026-11-25 09:16:30 WIB",
		roomLabel: "Gedung C · Room C.1.1",
	},
	{
		id: "01960000-0000-7000-8000-000000000202",
		studentId: "STU-FEB-002",
		name: "Anisa Fitriani",
		initials: "AF",
		photoUrl: null,
		email: "anisa.fitriani@appsensi.ac.id",
		facultyCode: "FEB",
		cohort: "2024 · Odd",
		passkeyRegistered: true,
		authenticatorType: "Platform · Face ID",
		signCount: 27,
		attendanceRate: 91.0,
		enrolledCourses: 7,
		excusedCount: 0,
		creditsCompleted: 21,
		lastCheckInAt: "2026-11-25 08:58:05 WIB",
		roomLabel: "Gedung C · Room C.1.1",
	},
	{
		id: "01960000-0000-7000-8000-000000000203",
		studentId: "STU-FEB-003",
		name: "Jonathan Halim",
		initials: "JH",
		photoUrl: null,
		email: "jonathan.halim@appsensi.ac.id",
		facultyCode: "FEB",
		cohort: "2024 · Odd",
		passkeyRegistered: false,
		authenticatorType: "Unregistered",
		signCount: 0,
		attendanceRate: 76.2,
		enrolledCourses: 7,
		excusedCount: 2,
		creditsCompleted: 21,
		lastCheckInAt: null,
		roomLabel: "Gedung C · Room C.2.2",
	},
	{
		id: "01960000-0000-7000-8000-000000000301",
		studentId: "STU-FIB-001",
		name: "Kirana Larasati",
		initials: "KL",
		photoUrl: null,
		email: "kirana.larasati@appsensi.ac.id",
		facultyCode: "FIB",
		cohort: "2024 · Odd",
		passkeyRegistered: true,
		authenticatorType: "Platform · Face ID",
		signCount: 24,
		attendanceRate: 89.2,
		enrolledCourses: 7,
		excusedCount: 1,
		creditsCompleted: 21,
		lastCheckInAt: "2026-11-25 11:02:18 WIB",
		roomLabel: "Gedung B · Room B.1.1",
	},
	{
		id: "01960000-0000-7000-8000-000000000302",
		studentId: "STU-FIB-002",
		name: "Galih Rakasiwi",
		initials: "GR",
		photoUrl: null,
		email: "galih.rakasiwi@appsensi.ac.id",
		facultyCode: "FIB",
		cohort: "2024 · Odd",
		passkeyRegistered: true,
		authenticatorType: "Platform · Android Biometric",
		signCount: 19,
		attendanceRate: 81.5,
		enrolledCourses: 7,
		excusedCount: 1,
		creditsCompleted: 21,
		lastCheckInAt: "2026-11-25 11:18:40 WIB",
		roomLabel: "Gedung B · Room B.1.1",
	},
	{
		id: "01960000-0000-7000-8000-000000000401",
		studentId: "STU-FTE-001",
		name: "Ilham Maulana",
		initials: "IM",
		photoUrl: null,
		email: "ilham.maulana@appsensi.ac.id",
		facultyCode: "FTE",
		cohort: "2024 · Odd",
		passkeyRegistered: true,
		authenticatorType: "Roaming · YubiKey Bio",
		signCount: 35,
		attendanceRate: 93.8,
		enrolledCourses: 7,
		excusedCount: 0,
		creditsCompleted: 21,
		lastCheckInAt: "2026-11-25 09:29:15 WIB",
		roomLabel: "Gedung D · Lab D.1.1",
	},
	{
		id: "01960000-0000-7000-8000-000000000402",
		studentId: "STU-FTE-002",
		name: "Putri Maharani",
		initials: "PM",
		photoUrl: null,
		email: "putri.maharani@appsensi.ac.id",
		facultyCode: "FTE",
		cohort: "2024 · Odd",
		passkeyRegistered: true,
		authenticatorType: "Platform · Touch ID",
		signCount: 31,
		attendanceRate: 90.6,
		enrolledCourses: 7,
		excusedCount: 1,
		creditsCompleted: 21,
		lastCheckInAt: "2026-11-25 09:31:02 WIB",
		roomLabel: "Gedung D · Lab D.1.1",
	},
	{
		id: "01960000-0000-7000-8000-000000000501",
		studentId: "STU-FBM-001",
		name: "Aurelia Susanto",
		initials: "AU",
		photoUrl: null,
		email: "aurelia.susanto@appsensi.ac.id",
		facultyCode: "FBM",
		cohort: "2024 · Odd",
		passkeyRegistered: true,
		authenticatorType: "Platform · Face ID",
		signCount: 36,
		attendanceRate: 95.4,
		enrolledCourses: 7,
		excusedCount: 0,
		creditsCompleted: 21,
		lastCheckInAt: "2026-11-24 12:58:14 WIB",
		roomLabel: "Gedung D · Lab D.1.2",
	},
	{
		id: "01960000-0000-7000-8000-000000000502",
		studentId: "STU-FBM-002",
		name: "Naufal Dzaki",
		initials: "ND",
		photoUrl: null,
		email: "naufal.dzaki@appsensi.ac.id",
		facultyCode: "FBM",
		cohort: "2024 · Odd",
		passkeyRegistered: true,
		authenticatorType: "Platform · Windows Hello",
		signCount: 29,
		attendanceRate: 92.1,
		enrolledCourses: 7,
		excusedCount: 1,
		creditsCompleted: 21,
		lastCheckInAt: "2026-11-24 13:01:28 WIB",
		roomLabel: "Gedung D · Lab D.1.2",
	},
	{
		id: "01960000-0000-7000-8000-000000000601",
		studentId: "STU-FTI-001",
		name: "Bagas Adi Prayoga",
		initials: "BP",
		photoUrl: null,
		email: "bagas.prayoga@appsensi.ac.id",
		facultyCode: "FTI",
		cohort: "2024 · Odd",
		passkeyRegistered: true,
		authenticatorType: "Platform · Android Biometric",
		signCount: 26,
		attendanceRate: 87.9,
		enrolledCourses: 7,
		excusedCount: 1,
		creditsCompleted: 21,
		lastCheckInAt: "2026-11-24 09:04:12 WIB",
		roomLabel: "Gedung I · Room I.3.1",
	},
];

export function getFallbackOverview(
	facultyCode?: FacultyCode,
): DashboardOverviewData {
	const selectedMeta = facultyCode ? FACULTY_MAP.get(facultyCode) : undefined;
	const visibleFaculties: FacultyComplianceItem[] = (
		selectedMeta ? [selectedMeta] : FACULTIES
	).map((f) => ({
		code: f.code,
		name: f.shortName,
		buildingCode: f.buildingCode,
		buildingName: f.buildingName,
		rate: f.rate,
		deltaWeek: f.deltaWeek,
		enrolled: f.enrolled,
		roomsCount: f.roomsCount,
		passkeyRate: f.passkeyRate,
	}));

	const totalEnrolled = visibleFaculties.reduce(
		(sum, f) => sum + f.enrolled,
		0,
	);
	const weightedRate =
		visibleFaculties.reduce((sum, f) => sum + f.rate * f.enrolled, 0) /
		Math.max(1, totalEnrolled);
	const weightedPasskey =
		visibleFaculties.reduce((sum, f) => sum + f.passkeyRate * f.enrolled, 0) /
		Math.max(1, totalEnrolled);
	const activeRooms = selectedMeta
		? Math.round(selectedMeta.roomsCount * 0.72)
		: 86;

	return {
		termLabel: TERM_LABEL,
		dateLabel: DISPLAY_DATE,
		timezoneLabel: "WIB UTC+07:00",
		selectedFaculty: facultyCode ?? null,
		operationalStatus: "OPERATIONAL",
		advisory: {
			title: "Peak Passkey Window Advisory",
			badge: "GEDUNG H GRACE",
			message:
				"Elevated WebAuthn assertion volume in Gedung H for the 09:00 WIB block. 10-minute grace period active across rooms H.1.1–H.3.5.",
			actionLabel: "View schedule window",
			actionHref: "/schedule",
		},
		stats: [
			{
				id: "campus-attendance",
				label: selectedMeta
					? `${selectedMeta.code} Attendance`
					: "Campus Attendance",
				value: `${weightedRate.toFixed(1)}%`,
				unit: "AVG",
				delta: weightedRate >= 90 ? "+1.2%" : "-1.6%",
				deltaDirection: weightedRate >= 90 ? "up" : "down",
				deltaTone: weightedRate >= 90 ? "positive" : "negative",
				footerLabel: "vs daily target",
				footerValue: "90.0% Target",
				sparkline:
					weightedRate >= 90
						? [86, 88, 87, 90, 91, 90, 93, 93.4]
						: [91, 92, 89, 90, 88, 89, 86, 88.4],
			},
			{
				id: "active-lectures",
				label: "Active Lectures",
				value: String(activeRooms),
				unit: "ROOMS",
				delta: "+6",
				deltaDirection: "up",
				deltaTone: "positive",
				footerLabel: "vs yesterday",
				footerValue: `${Math.round(activeRooms * 1.15)} Scheduled`,
				sparkline: [52, 60, 58, 72, 69, 79, 82, 86],
			},
			{
				id: "enrolled-students",
				label: "Enrolled Students",
				value: totalEnrolled.toLocaleString("en-US"),
				unit: "REGS",
				delta: "0.0%",
				deltaDirection: "flat",
				deltaTone: "neutral",
				footerLabel: "Term 2026/2027-Odd",
				footerValue: "6 Faculties",
				sparkline: [72, 72, 71, 72, 72, 72, 72, 72],
			},
			{
				id: "passkey-adoption",
				label: "Passkey Adoption",
				value: `${weightedPasskey.toFixed(1)}%`,
				unit: "FIDO2",
				delta: "+2.4%",
				deltaDirection: "up",
				deltaTone: "positive",
				footerLabel: "vs last week",
				footerValue: "UUIDv7 Keys",
				sparkline: [84, 85, 86, 88, 89, 90, 91, 92.3],
			},
		],
		hourlyCurve: selectedMeta
			? [
					{ hour: "08:00", morning: 72, labs: 35, seminars: 14 },
					{ hour: "10:00", morning: 95, labs: 68, seminars: 32 },
					{ hour: "12:00", morning: 84, labs: 80, seminars: 44 },
					{ hour: "14:00", morning: 64, labs: 92, seminars: 55 },
					{ hour: "16:00", morning: 41, labs: 74, seminars: 82 },
					{ hour: "18:00", morning: 18, labs: 38, seminars: 76 },
				]
			: [
					{ hour: "08:00", morning: 74, labs: 38, seminars: 12 },
					{ hour: "10:00", morning: 94, labs: 65, seminars: 28 },
					{ hour: "12:00", morning: 86, labs: 82, seminars: 45 },
					{ hour: "14:00", morning: 62, labs: 91, seminars: 52 },
					{ hour: "16:00", morning: 38, labs: 75, seminars: 81 },
					{ hour: "18:00", morning: 18, labs: 42, seminars: 88 },
				],
		peakDensityLabel: selectedMeta
			? `PEAK DENSITY: 10:15 WIB (${Math.round(selectedMeta.enrolled * 0.88).toLocaleString("en-US")} CONCURRENT VERIFICATIONS)`
			: "PEAK DENSITY: 10:15 WIB (11,724 CONCURRENT VERIFICATIONS)",
		systemStateLabel: "PASSKEY GATEWAY NOMINAL",
		faculties: visibleFaculties,
		targetBenchmark: 90.0,
	};
}

export function getFallbackSchedule(params: {
	filter?: "all" | "labs" | "gedung-h" | "flagged";
	day?: string;
}): DashboardScheduleData {
	const filter = params.filter ?? "all";
	const selectedDay = params.day ?? "Wednesday";

	let filtered = [...ALL_SESSIONS];
	if (filter === "labs") {
		filtered = filtered.filter((s) => s.category === "lab");
	} else if (filter === "gedung-h") {
		filtered = filtered.filter((s) => s.buildingCode === "H");
	} else if (filter === "flagged") {
		filtered = filtered.filter((s) => s.isFlagged);
	}

	const dayHeaders = [
		{ dayName: "Monday", shortLabel: "Mon 23", date: "2026-11-23" },
		{ dayName: "Tuesday", shortLabel: "Tue 24", date: "2026-11-24" },
		{ dayName: "Wednesday", shortLabel: "Wed 25", date: "2026-11-25" },
		{ dayName: "Thursday", shortLabel: "Thu 26", date: "2026-11-26" },
		{ dayName: "Friday", shortLabel: "Fri 27", date: "2026-11-27" },
	].map((d) => ({
		...d,
		isToday: d.dayName === "Wednesday",
		isSelected: d.dayName.toLowerCase() === selectedDay.toLowerCase(),
	}));

	return {
		termLabel: "2026/2027-Odd",
		weekLabel: "Week 12",
		monthLabel: "November 2026",
		enrolledActive: 13250,
		windowTitle: "Gedung H–I Daily Check-In Window",
		targetRate: 90.0,
		currentRate: 88.4,
		varianceRate: -1.6,
		windowClosesIn: "4h 15m",
		timezoneLabel: "WIB UTC+07:00",
		selectedDay,
		dayHeaders,
		timeSlots: ["08:00", "09:30", "11:00", "13:00", "14:30", "16:00"],
		roomLoads: [
			{
				roomCode: "H.2.4",
				buildingCode: "H",
				loadPercent: 93.3,
				tone: "primary",
			},
			{
				roomCode: "D.1.1",
				buildingCode: "D",
				loadPercent: 91.5,
				tone: "success",
			},
			{
				roomCode: "C.2.2",
				buildingCode: "C",
				loadPercent: 83.3,
				tone: "warning",
			},
			{
				roomCode: "B.1.1",
				buildingCode: "B",
				loadPercent: 82.1,
				tone: "warning",
			},
		],
		sessions: filtered,
		selectedDaySessionCount: filtered.filter(
			(s) => s.dayOfWeek.toLowerCase() === selectedDay.toLowerCase(),
		).length,
		totalSessionsCount: filtered.length,
	};
}

export function getFallbackAnalytics(params: {
	scope?: "all" | "stem" | "below-target" | "critical" | "week-12";
}): DashboardAnalyticsData {
	const scope = params.scope ?? "all";

	const allDepartments: DepartmentBreakdownRow[] = FACULTIES.map((f) => {
		const status =
			f.rate >= 90 ? "target_met" : f.rate >= 85 ? "warning" : "critical";
		const statusLabel =
			status === "target_met"
				? "Target Met"
				: status === "warning"
					? "Warning"
					: "Critical";
		return {
			id: f.code.toLowerCase(),
			facultyCode: f.code,
			department: f.shortName,
			buildingCode: f.buildingCode,
			buildingName: f.buildingName,
			status,
			statusLabel,
			enrolled: f.enrolled,
			rate: f.rate,
			absences: f.absences,
			passkeyRate: f.passkeyRate,
			chairName: f.chairName,
			chairInitials: f.chairInitials,
		};
	});

	let departments = allDepartments;
	if (scope === "stem") {
		departments = allDepartments.filter((d) =>
			["FCS", "FTE", "FBM", "FTI"].includes(d.facultyCode),
		);
	} else if (scope === "below-target") {
		departments = allDepartments.filter((d) => d.rate < 90);
	} else if (scope === "critical") {
		departments = allDepartments.filter((d) => d.status === "critical");
	}

	const totalEnrolled = departments.reduce((sum, d) => sum + d.enrolled, 0);
	const totalAbsences = departments.reduce((sum, d) => sum + d.absences, 0);
	const avgRate =
		departments.reduce((sum, d) => sum + d.rate * d.enrolled, 0) /
		Math.max(1, totalEnrolled);

	const stemAbsences = FACULTIES.filter((f) => f.stemGroup === "stem").reduce(
		(sum, f) => sum + f.absences,
		0,
	);
	const businessAbsences = FACULTIES.filter(
		(f) => f.stemGroup === "business",
	).reduce((sum, f) => sum + f.absences, 0);
	const humanitiesAbsences = FACULTIES.filter(
		(f) => f.stemGroup === "humanities",
	).reduce((sum, f) => sum + f.absences, 0);
	const grandAbsences = stemAbsences + businessAbsences + humanitiesAbsences;

	return {
		termCode: "2026_ODD_WK12",
		termLabel: TERM_LABEL,
		enrolledTotal: 13250,
		scope,
		belowTargetCount: allDepartments.filter((d) => d.rate < 90).length,
		criticalCount: allDepartments.filter((d) => d.status === "critical").length,
		stats: [
			{
				id: "avg-rate",
				label: "Average Rate",
				value: `${avgRate.toFixed(1)}%`,
				unit: "/ 90.0%",
				delta: "+0.6%",
				deltaDirection: "up",
				deltaTone: "positive",
				footerLabel: "vs last week",
				footerValue: "of 90.0% target",
				sparkline: [85.2, 86.4, 87.1, 88.0, 87.6, 88.4],
			},
			{
				id: "enrolled-headcount",
				label: "Enrolled Headcount",
				value: totalEnrolled.toLocaleString("en-US"),
				unit: "ACTIVE",
				delta: "+120",
				deltaDirection: "up",
				deltaTone: "positive",
				footerLabel: "vs term start",
				footerValue: "Buildings B–I",
				sparkline: [12980, 13040, 13100, 13180, 13220, 13250],
			},
			{
				id: "daily-checkins",
				label: "Daily Check-Ins",
				value: Math.round(totalEnrolled * (avgRate / 100)).toLocaleString(
					"en-US",
				),
				unit: "TALLY",
				delta: "-1.2%",
				deltaDirection: "down",
				deltaTone: "negative",
				footerLabel: "vs yesterday",
				footerValue: "WebAuthn Verified",
				sparkline: [11800, 11920, 11750, 11880, 11724, 11680],
			},
			{
				id: "week-absences",
				label: "Week 12 Absence",
				value: totalAbsences.toLocaleString("en-US"),
				unit: "ABS.",
				delta: "+4.1%",
				deltaDirection: "up",
				deltaTone: "warning",
				footerLabel: "vs Week 11",
				footerValue: "16 weeks total",
				sparkline: [1320, 1380, 1410, 1440, 1468, 1528],
			},
		],
		weeklyTrend: [
			{
				week: "W1",
				currentRate: 83.2,
				priorRate: 81.4,
				targetRate: 90,
				absences: 1920,
			},
			{
				week: "W2",
				currentRate: 85.1,
				priorRate: 82.8,
				targetRate: 90,
				absences: 1790,
			},
			{
				week: "W3",
				currentRate: 87.3,
				priorRate: 82.2,
				targetRate: 90,
				absences: 1640,
			},
			{
				week: "W4",
				currentRate: 89.0,
				priorRate: 84.1,
				targetRate: 90,
				absences: 1455,
			},
			{
				week: "W5",
				currentRate: 88.2,
				priorRate: 83.5,
				targetRate: 90,
				absences: 1510,
			},
			{
				week: "W6",
				currentRate: 89.6,
				priorRate: 85.0,
				targetRate: 90,
				absences: 1380,
			},
			{
				week: "W7",
				currentRate: 90.4,
				priorRate: 84.6,
				targetRate: 90,
				absences: 1272,
			},
			{
				week: "W8",
				currentRate: 88.9,
				priorRate: 83.8,
				targetRate: 90,
				absences: 1460,
			},
			{
				week: "W9",
				currentRate: 87.8,
				priorRate: 85.2,
				targetRate: 90,
				absences: 1590,
			},
			{
				week: "W10",
				currentRate: 89.4,
				priorRate: 86.1,
				targetRate: 90,
				absences: 1412,
			},
			{
				week: "W11",
				currentRate: 88.8,
				priorRate: 85.7,
				targetRate: 90,
				absences: 1468,
			},
			{
				week: "W12",
				currentRate: 88.4,
				priorRate: 86.3,
				targetRate: 90,
				absences: 1528,
			},
		],
		absenceTotal: grandAbsences,
		absenceGroups: [
			{
				id: "stem",
				label: "STEM Faculties",
				subtitle: "FCS, FTE, FBM, FTI (Gedung H & I)",
				percent: Math.round((stemAbsences / grandAbsences) * 100),
				count: stemAbsences,
				tone: "primary",
			},
			{
				id: "business",
				label: "Economics & Business",
				subtitle: "FEB (Gedung C)",
				percent: Math.round((businessAbsences / grandAbsences) * 100),
				count: businessAbsences,
				tone: "tertiary",
			},
			{
				id: "humanities",
				label: "Humanities",
				subtitle: "FIB (Gedung B)",
				percent: Math.round((humanitiesAbsences / grandAbsences) * 100),
				count: humanitiesAbsences,
				tone: "secondary",
			},
		],
		departments,
		syncLatencyMs: 24,
		snapshotHash: "4f82a90",
	};
}

export function getFallbackAttendanceHub(params: {
	query?: string;
	date?: string;
	status?: "all" | "active" | "audit_pending" | "completed" | "scheduled";
	page?: number;
	pageSize?: number;
}): DashboardAttendanceHubData {
	const query = (params.query ?? "").trim().toLowerCase();
	const statusFilter = params.status ?? "all";
	const page = Math.max(1, params.page ?? 1);
	const pageSize = Math.max(1, Math.min(25, params.pageSize ?? 8));

	const allRows: AttendanceHubRow[] = ALL_SESSIONS.map((s) => {
		const faculty = FACULTY_MAP.get(s.facultyCode);
		const hubStatus: AttendanceHubRow["status"] =
			s.state === "variance" ? "audit_pending" : s.state;
		const statusLabel =
			hubStatus === "active"
				? "Active In Session"
				: hubStatus === "audit_pending"
					? "Audit Pending"
					: hubStatus === "completed"
						? "Completed Today"
						: "Scheduled";
		return {
			sessionId: s.sessionId,
			courseCode: s.courseCode,
			section: `Sec ${s.section}`,
			courseName: s.courseName,
			roomCode: s.roomCode,
			buildingName: s.buildingName,
			capacity: s.capacity,
			facultyCode: s.facultyCode,
			facultyName: faculty?.shortName ?? s.facultyCode,
			instructor: s.instructor,
			attendingCount: s.checkedInCount,
			enrolledCount: s.enrolledCount,
			rate: s.yieldPercent ?? 0,
			scheduleLabel: `${s.dayOfWeek.slice(0, 3)} ${s.startTime}–${s.endTime}`,
			status: hubStatus,
			statusLabel,
			anomalyReason: s.isFlagged ? s.note : null,
		};
	});

	let filtered = allRows;
	if (statusFilter !== "all") {
		filtered = filtered.filter((row) => row.status === statusFilter);
	}
	if (query) {
		filtered = filtered.filter(
			(row) =>
				row.courseCode.toLowerCase().includes(query) ||
				row.courseName.toLowerCase().includes(query) ||
				row.facultyName.toLowerCase().includes(query) ||
				row.facultyCode.toLowerCase().includes(query) ||
				row.roomCode.toLowerCase().includes(query) ||
				row.instructor.toLowerCase().includes(query),
		);
	}

	const totalItems = filtered.length;
	const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
	const safePage = Math.min(page, totalPages);
	const start = (safePage - 1) * pageSize;

	return {
		streamVersion: "STREAM v4.18",
		date: params.date ?? ISO_DATE,
		dateLabel: params.date
			? formatDisplayDate(params.date)
			: "Wed, Nov 25, 2026",
		weekLabel: "Wk 12",
		kpis: {
			totalLogsToday: 11724,
			logsDelta: "+4.2%",
			peakTimeLabel: "Peak: 10:15 WIB",
			logsProgressPercent: 78,
			webAuthnHandshakes: 11412,
			handshakeRate: "97.3%",
			platformCount: 9840,
			roamingCount: 1572,
			manualOverrideCount: 312,
			flaggedAnomalies: 3,
			anomalyRate: "0.26% Anomaly Rate",
			signCountWarnings: 2,
			duplicateTapCount: 1,
			avgLatencyMs: 18,
			activeRooms: 42,
			totalRooms: 42,
			packetDropLabel: "Retry Rate: 0.02%",
		},
		rows: filtered.slice(start, start + pageSize),
		pagination: {
			page: safePage,
			pageSize,
			totalItems,
			totalPages,
		},
	};
}

export function getFallbackSessionLog(
	sessionId: string,
): DashboardSessionLogData {
	const session =
		ALL_SESSIONS.find((s) => s.sessionId === sessionId) ?? ALL_SESSIONS[0];
	const enrolledStudents = STUDENTS.filter(
		(s) => s.facultyCode === session.facultyCode,
	);
	const fallbackRoster =
		enrolledStudents.length >= 4 ? enrolledStudents : STUDENTS.slice(0, 8);

	const ledgerStudents: SessionLedgerStudent[] = fallbackRoster.map(
		(s, index) => {
			const isLate = index === 3;
			const isAbsent = !s.passkeyRegistered || index === 6;
			const status: SessionLedgerStudent["status"] = isAbsent
				? "absent"
				: isLate
					? "late"
					: "present";
			return {
				studentUuid: s.id,
				studentId: s.studentId,
				name: s.name,
				initials: s.initials,
				photoUrl: s.photoUrl,
				department: FACULTY_MAP.get(s.facultyCode)?.shortName ?? s.facultyCode,
				authenticatorType: s.authenticatorType,
				checkedInAt: isAbsent
					? null
					: isLate
						? "09:14:22 WIB"
						: `09:0${index}:${11 + index * 7} WIB`,
				status,
				statusLabel: isAbsent ? "Absent" : isLate ? "Late (+14m)" : "Present",
				lateMinutes: isLate ? 14 : null,
				verificationHash: isAbsent
					? null
					: `sha256:9f${(index + 17).toString(16)}a4c8e...b${index}d2`,
				signCount: isAbsent ? null : s.signCount,
			};
		},
	);

	const present = ledgerStudents.filter((s) => s.status === "present").length;
	const late = ledgerStudents.filter((s) => s.status === "late").length;
	const absent = ledgerStudents.filter((s) => s.status === "absent").length;
	const total = ledgerStudents.length;
	const quorumPercent =
		total > 0 ? Math.round(((present + late) / total) * 100) : 0;

	return {
		sessionId: session.sessionId,
		courseCode: session.courseCode,
		courseName: session.courseName,
		section: session.section,
		instructor: session.instructor,
		roomCode: session.roomCode,
		buildingName: session.buildingName,
		terminalId: `T-${session.buildingCode}-${session.roomCode.replaceAll(".", "")}`,
		dateLabel: DISPLAY_DATE,
		samplingWindow: "5-minute sampling buckets (08:45 – 09:30 WIB)",
		streamActive: session.state === "active",
		verificationBadge: "WebAuthn Verified",
		summary: {
			present,
			late,
			absent,
			enrolled: total,
			quorumPercent,
		},
		histogram: [
			{
				timeLabel: "08:45",
				onTime: 3,
				late: 0,
				absent: 0,
				tooltip: "08:45 · 3 On-Time",
			},
			{
				timeLabel: "08:50",
				onTime: 5,
				late: 0,
				absent: 0,
				tooltip: "08:50 · 5 On-Time",
			},
			{
				timeLabel: "08:55",
				onTime: 9,
				late: 0,
				absent: 0,
				tooltip: "08:55 · 9 On-Time",
			},
			{
				timeLabel: "09:00",
				onTime: 11,
				late: 0,
				absent: 0,
				tooltip: "09:00 · 11 On-Time (Start)",
			},
			{
				timeLabel: "09:05",
				onTime: 4,
				late: 0,
				absent: 0,
				tooltip: "09:05 · 4 On-Time",
			},
			{
				timeLabel: "09:10",
				onTime: 0,
				late: 1,
				absent: 0,
				tooltip: "09:10 · 1 Late",
			},
			{
				timeLabel: "09:15",
				onTime: 0,
				late: 2,
				absent: 0,
				tooltip: "09:15 · 2 Late",
			},
			{
				timeLabel: "09:20",
				onTime: 0,
				late: 0,
				absent: 0,
				tooltip: "09:20 · 0 Check-ins",
			},
			{
				timeLabel: "09:25",
				onTime: 0,
				late: 0,
				absent: 0,
				tooltip: "09:25 · 0 Check-ins",
			},
			{
				timeLabel: "09:30",
				onTime: 0,
				late: 0,
				absent: absent || 1,
				tooltip: `09:30 Cutoff · ${absent || 1} Absent`,
			},
		],
		telemetry: [
			{ label: "Course Code", value: session.courseCode, tone: "primary" },
			{ label: "Instructor", value: session.instructor },
			{
				label: "Location",
				value: `${session.buildingName}, Room ${session.roomCode}`,
			},
			{
				label: "Schedule",
				value: `${session.startTime}–${session.endTime} WIB`,
			},
			{ label: "RP ID", value: "appsensi.ac.id", tone: "primary" },
			{ label: "Attestation", value: "ES256 / Platform UV", tone: "success" },
			{ label: "Server", value: "appsensi-server (Go)", tone: "default" },
			{ label: "Clone Check", value: "Monotonic sign_count", tone: "success" },
		],
		gatewayHealth: {
			hardwareRev: "FIDO2 L3",
			packetDropLabel: "0.02% (NOMINAL)",
			healthPercent: 98,
			handshakeLatency: "18ms",
			uptime: "99.98%",
			verifiedByLabel: `Cryptographic assertions verified for Room ${session.roomCode}`,
		},
		students: ledgerStudents,
		totalVerified: present + late,
	};
}

export function getFallbackStudents(params: {
	query?: string;
	faculty?: FacultyCode;
	passkey?: "all" | "registered" | "pending";
}): DashboardStudentsListData {
	const query = (params.query ?? "").trim().toLowerCase();
	const passkey = params.passkey ?? "all";

	let list = STUDENTS;
	if (params.faculty) {
		list = list.filter((s) => s.facultyCode === params.faculty);
	}
	if (passkey === "registered") {
		list = list.filter((s) => s.passkeyRegistered);
	} else if (passkey === "pending") {
		list = list.filter((s) => !s.passkeyRegistered);
	}
	if (query) {
		list = list.filter(
			(s) =>
				s.name.toLowerCase().includes(query) ||
				s.studentId.toLowerCase().includes(query) ||
				s.email.toLowerCase().includes(query) ||
				s.facultyCode.toLowerCase().includes(query),
		);
	}

	const summaries: DashboardStudentSummary[] = list.map((s) => {
		const faculty = FACULTY_MAP.get(s.facultyCode);
		const status: DashboardStudentSummary["status"] = !s.passkeyRegistered
			? "pending_passkey"
			: s.attendanceRate >= 88
				? "good_standing"
				: "warning";
		return {
			id: s.id,
			studentId: s.studentId,
			name: s.name,
			initials: s.initials,
			photoUrl: s.photoUrl,
			email: s.email,
			facultyCode: s.facultyCode,
			facultyName: faculty?.shortName ?? s.facultyCode,
			cohort: s.cohort,
			passkeyRegistered: s.passkeyRegistered,
			attendanceRate: s.attendanceRate,
			enrolledCourses: s.enrolledCourses,
			lastCheckInAt: s.lastCheckInAt,
			status,
			statusLabel:
				status === "pending_passkey"
					? "No Passkey"
					: status === "good_standing"
						? "Good Standing"
						: "Warning",
		};
	});

	const registeredCount = summaries.filter((s) => s.passkeyRegistered).length;
	const warningCount = summaries.filter((s) => s.attendanceRate < 88).length;
	const averageRate =
		summaries.reduce((sum, s) => sum + s.attendanceRate, 0) /
		Math.max(1, summaries.length);

	return {
		totalCount: summaries.length,
		registeredCount,
		averageRate: Number(averageRate.toFixed(1)),
		warningCount,
		students: summaries,
	};
}

export function getFallbackStudentProfile(
	studentIdOrUuid: string,
): DashboardStudentProfileData {
	const needle = studentIdOrUuid.trim().toLowerCase();
	const student =
		STUDENTS.find(
			(s) =>
				s.studentId.toLowerCase() === needle || s.id.toLowerCase() === needle,
		) ?? STUDENTS[0];
	const faculty = FACULTY_MAP.get(student.facultyCode) ?? FACULTIES[0];

	const facultySessions = ALL_SESSIONS.filter(
		(s) => s.facultyCode === student.facultyCode,
	);
	const courseSessions =
		facultySessions.length >= 3
			? facultySessions.slice(0, 5)
			: ALL_SESSIONS.slice(0, 5);

	const courses = courseSessions.map((session, idx) => {
		const sessionsTotal = 12;
		const missed = idx === 2 ? 2 : idx === 0 ? 1 : 0;
		const attended = Math.max(8, sessionsTotal - missed);
		const rate = Number(((attended / sessionsTotal) * 100).toFixed(1));
		const status =
			rate >= 95
				? ("excellent" as const)
				: rate >= 88
					? ("good_standing" as const)
					: ("warning" as const);
		return {
			sessionId: session.sessionId,
			courseCode: session.courseCode,
			courseName: session.courseName,
			instructor: session.instructor,
			sessionsTotal,
			attended,
			rate,
			status,
			statusLabel:
				status === "excellent"
					? "Excellent"
					: status === "good_standing"
						? "Good Standing"
						: "Warning",
		};
	});

	return {
		student: {
			id: student.id,
			studentId: student.studentId,
			name: student.name,
			initials: student.initials,
			photoUrl: student.photoUrl,
			email: student.email,
			facultyCode: student.facultyCode,
			facultyName: faculty.name,
			programLabel: `${faculty.shortName} · ${student.cohort} · ${faculty.buildingName}`,
			roomLabel: student.roomLabel,
			advisor: faculty.chairName,
			passkeyRegistered: student.passkeyRegistered,
			passkeyLabel: student.passkeyRegistered
				? "PASSKEY VERIFIED"
				: "PENDING PASSKEY",
			academicStatusLabel: "Active / Full-Time (21 SKS)",
			attendanceRate: student.attendanceRate,
			excusedCount: student.excusedCount,
			creditsCompleted: student.creditsCompleted,
		},
		stats: [
			{
				id: "student-rate",
				label: "Student Rate",
				value: `${student.attendanceRate.toFixed(1)}%`,
				unit: "tgt: 90.0%",
				delta:
					student.attendanceRate >= 88.4
						? `+${(student.attendanceRate - 88.4).toFixed(1)}%`
						: `${(student.attendanceRate - 88.4).toFixed(1)}%`,
				deltaDirection: student.attendanceRate >= 88.4 ? "up" : "down",
				deltaTone: student.attendanceRate >= 88.4 ? "positive" : "warning",
				footerLabel: "vs campus avg 88.4%",
				footerValue:
					student.attendanceRate >= 90 ? "Above target" : "Watchlist",
				sparkline: [88, 90, 91, 92, student.attendanceRate],
				progressPercent: student.attendanceRate,
			},
			{
				id: "lectures-attended",
				label: "Lectures Attended",
				value: "28",
				unit: "target 30",
				delta: "-1",
				deltaDirection: "down",
				deltaTone: "warning",
				footerLabel: "of 30 scheduled",
				footerValue: `${student.excusedCount} excused`,
				sparkline: [90, 92, 91, 93],
				progressPercent: 93.3,
			},
			{
				id: "labs-attended",
				label: "Labs Attended",
				value: "12",
				unit: "target 12",
				delta: "0",
				deltaDirection: "flat",
				deltaTone: "neutral",
				footerLabel: "of 12 scheduled",
				footerValue: "100% perfect",
				sparkline: [100, 100, 100, 100],
				progressPercent: 100,
			},
			{
				id: "sign-count",
				label: "Passkey Sign Count",
				value: String(student.signCount),
				unit: "MONOTONIC",
				delta: student.passkeyRegistered ? "+3" : "0",
				deltaDirection: student.passkeyRegistered ? "up" : "flat",
				deltaTone: student.passkeyRegistered ? "positive" : "warning",
				footerLabel: student.passkeyRegistered
					? "Zero clone warnings"
					: "Registration required",
				footerValue: student.passkeyRegistered ? "Verified" : "Pending",
				sparkline: [20, 28, 35, student.signCount],
				progressPercent: student.passkeyRegistered ? 96 : 10,
			},
		],
		courses,
		recentLogs: courseSessions.slice(0, 5).map((s, idx) => ({
			id: `log-${student.studentId}-${idx}`,
			sessionId: s.sessionId,
			title: `${s.courseCode} ${s.courseName}`,
			location: `${s.buildingName} · Room ${s.roomCode}`,
			timeLabel: `${s.startTime} WIB`,
			dateLabel: idx === 0 ? "Nov 25, 2026" : `Nov ${25 - idx}, 2026`,
			status: idx === 2 ? "excused" : idx === 3 ? "late" : "present",
			statusLabel:
				idx === 2 ? "Excused" : idx === 3 ? "Late (+14m)" : "Present",
		})),
		adminProfile: [
			{ label: "Student ID", value: student.studentId, mono: true },
			{ label: "Email", value: student.email, mono: true },
			{ label: "Enrollment Term", value: "2026/2027-Odd (Matriculated)" },
			{ label: "Faculty", value: faculty.name },
			{ label: "Advisor", value: faculty.chairName },
			{ label: "Home Building", value: faculty.buildingName },
			{
				label: "Authenticator",
				value: student.authenticatorType,
				mono: true,
				tone: student.passkeyRegistered ? "success" : "warning",
			},
			{
				label: "Academic Status",
				value: "Active / Full-Time (21 SKS)",
				tone: "primary",
			},
		],
		timeline: [
			{
				id: "tl-1",
				actor: courseSessions[0]?.instructor ?? faculty.chairName,
				timeAgo: "2h ago",
				summary: "Verified passkey check-in",
				detail: `${courseSessions[0]?.courseCode ?? "FCS-101"} · Room ${courseSessions[0]?.roomCode ?? "H.2.4"}`,
				tone: "success",
			},
			{
				id: "tl-2",
				actor: "Academic Office",
				timeAgo: "1d ago",
				summary: "Excused absence note logged",
				detail: `${courseSessions[2]?.courseCode ?? "FCS-103"} · Medical certificate filed`,
				tone: "warning",
			},
			{
				id: "tl-3",
				actor: "WebAuthn Gateway",
				timeAgo: "3d ago",
				summary: "Monotonic sign_count incremented",
				detail: `Counter verified at #${Math.max(0, student.signCount - 1)} · Zero clone warning`,
				tone: "primary",
			},
			{
				id: "tl-4",
				actor: "Passkey Portal",
				timeAgo: "14d ago",
				summary: student.passkeyRegistered
					? "Credential linked to student profile"
					: "Reminder issued for passkey enrollment",
				detail: student.authenticatorType,
				tone: student.passkeyRegistered ? "success" : "tertiary",
			},
		],
		authenticator: {
			status: student.passkeyRegistered ? "active" : "pending",
			label: student.passkeyRegistered
				? "WebAuthn Passkey: ACTIVE"
				: "WebAuthn Passkey: PENDING",
			detail: student.passkeyRegistered
				? `${student.authenticatorType} · sign_count #${student.signCount}`
				: "Student has not completed /register ceremony yet",
			rpId: "appsensi.ac.id",
			signCount: student.signCount,
			lastVerifiedAt: student.lastCheckInAt,
		},
	};
}
