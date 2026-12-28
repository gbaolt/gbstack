import { db } from "./db.mjs";

const PAGE_SIZE = 12;

export async function listCourses({ page }) {
	const courses = await db.courses.findPublished({ offset: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE });
	const total = await db.courses.countPublished();
	return { courses, total };
}
