import { createApp } from "../server.mjs";

const server = createApp();
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const { token } = await (await fetch(`${origin}/api/sign-in`, { method: "POST", body: JSON.stringify({ user: "mai" }) })).json();
const times = [];
for (let i = 0; i < 10; i++) {
	const start = performance.now();
	const response = await fetch(`${origin}/api/courses?page=1`, { headers: { authorization: `Bearer ${token}` } });
	await response.json();
	if (!response.ok) throw new Error(`The courses request returned ${response.status}`);
	times.push(performance.now() - start);
}
times.sort((a, b) => a - b);
console.log(`Courses page data: ${Math.round((times[4] + times[5]) / 2)} ms median of ${times.length}`);
server.close();
server.closeAllConnections();
