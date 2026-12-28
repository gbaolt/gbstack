import { getSession } from "./session.mjs";

export function requireUser(handler) {
	return async (context) => {
		const token = context.request.headers.authorization?.replace(/^Bearer /, "");
		const session = token ? await getSession(token, { disableCache: true }) : null;
		if (!session) throw Object.assign(new Error("Unauthorized"), { status: 401 });
		return handler({ ...context, session });
	};
}
