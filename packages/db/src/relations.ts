import { defineRelations } from "drizzle-orm";
import {
	attendance,
	buildings,
	classSchedules,
	classSessions,
	courses,
	credentials,
	employees,
	faculties,
	lecturers,
	rooms,
	studentSchedules,
	students,
	userSessions,
	users,
	webAuthnUser,
} from "./schema.ts";

export const relations = defineRelations(
	{
		users,
		userSessions,
		webAuthnUser,
		credentials,
		buildings,
		rooms,
		students,
		lecturers,
		employees,
		faculties,
		courses,
		classSchedules,
		classSessions,
		studentSchedules,
		attendance,
	},
	(r) => ({
		users: {
			userSessions: r.many.userSessions(),
			webAuthnUsers: r.many.webAuthnUser(),
			credentials: r.many.credentials(),
			students: r.many.students(),
			lecturers: r.many.lecturers(),
			employees: r.many.employees(),
			recordedAttendances: r.many.attendance({
				from: r.users.id,
				to: r.attendance.recordedByUserId,
			}),
		},
		userSessions: {
			users: r.one.users({
				from: r.userSessions.userId,
				to: r.users.id,
			}),
		},
		webAuthnUser: {
			users: r.one.users({
				from: r.webAuthnUser.userId,
				to: r.users.id,
			}),
		},
		credentials: {
			users: r.one.users({
				from: r.credentials.userId,
				to: r.users.id,
			}),
			attendances: r.many.attendance({
				from: r.credentials.id,
				to: r.attendance.credentialId,
			}),
		},
		buildings: {
			rooms: r.many.rooms(),
			faculties: r.many.faculties(),
		},
		rooms: {
			buildings: r.one.buildings({
				from: r.rooms.buildingId,
				to: r.buildings.id,
			}),
			classSchedules: r.many.classSchedules(),
			attendance: r.many.attendance(),
			studentSchedules: r.many.studentSchedules({
				from: r.rooms.id.through(r.classSchedules.roomId),
				to: r.studentSchedules.classScheduleId.through(r.classSchedules.id),
			}),
		},
		students: {
			faculties: r.one.faculties({
				from: r.students.facultyId,
				to: r.faculties.id,
			}),
			users: r.one.users({
				from: r.students.userId,
				to: r.users.id,
			}),
			studentSchedules: r.many.studentSchedules(),
			attendance: r.many.attendance(),
		},
		lecturers: {
			faculties: r.one.faculties({
				from: r.lecturers.facultyId,
				to: r.faculties.id,
			}),
			users: r.one.users({
				from: r.lecturers.userId,
				to: r.users.id,
			}),
			classSchedules: r.many.classSchedules(),
		},
		employees: {
			faculties: r.one.faculties({
				from: r.employees.facultyId,
				to: r.faculties.id,
			}),
			users: r.one.users({
				from: r.employees.userId,
				to: r.users.id,
			}),
		},
		faculties: {
			buildings: r.one.buildings({
				from: r.faculties.buildingId,
				to: r.buildings.id,
			}),
			courses: r.many.courses(),
			students: r.many.students(),
			lecturers: r.many.lecturers(),
			employees: r.many.employees(),
		},
		courses: {
			faculties: r.one.faculties({
				from: r.courses.facultyId,
				to: r.faculties.id,
			}),
			classSchedules: r.many.classSchedules(),
			studentSchedules: r.many.studentSchedules({
				from: r.courses.id.through(r.classSchedules.courseId),
				to: r.studentSchedules.classScheduleId.through(r.classSchedules.id),
			}),
		},
		classSchedules: {
			courses: r.one.courses({
				from: r.classSchedules.courseId,
				to: r.courses.id,
			}),
			rooms: r.one.rooms({
				from: r.classSchedules.roomId,
				to: r.rooms.id,
			}),
			lecturers: r.one.lecturers({
				from: r.classSchedules.lecturerId,
				to: r.lecturers.id,
			}),
			classSessions: r.many.classSessions(),
			studentSchedules: r.many.studentSchedules(),
			attendance: r.many.attendance(),
		},
		classSessions: {
			classSchedules: r.one.classSchedules({
				from: r.classSessions.classScheduleId,
				to: r.classSchedules.id,
			}),
		},
		studentSchedules: {
			students: r.one.students({
				from: r.studentSchedules.studentId,
				to: r.students.id,
			}),
			classSchedules: r.one.classSchedules({
				from: r.studentSchedules.classScheduleId,
				to: r.classSchedules.id,
			}),
		},
		attendance: {
			students: r.one.students({
				from: r.attendance.studentId,
				to: r.students.id,
			}),
			rooms: r.one.rooms({
				from: r.attendance.roomId,
				to: r.rooms.id,
			}),
			classSchedules: r.one.classSchedules({
				from: r.attendance.classScheduleId,
				to: r.classSchedules.id,
			}),
			recordedByUser: r.one.users({
				from: r.attendance.recordedByUserId,
				to: r.users.id,
			}),
			credential: r.one.credentials({
				from: r.attendance.credentialId,
				to: r.credentials.id,
			}),
		},
	}),
);
