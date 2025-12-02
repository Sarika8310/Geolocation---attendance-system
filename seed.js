// seed.js — create admin + students + PU locations
// Usage: node seed.js  (server must be running)

const BASE = "http://localhost:4000";

async function post(path, data, token = null) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = "Bearer " + token;
  const res = await fetch(BASE + path, { method: "POST", headers, body: JSON.stringify(data) });
  return res.json().catch(()=>({}));
}

async function get(path, token = null) {
  const headers = {};
  if (token) headers["Authorization"] = "Bearer " + token;
  const res = await fetch(BASE + path, { headers });
  return res.json().catch(()=>([]));
}

(async ()=>{
  console.log("Seeding start...");

  // Optional: Remove previous demo users created earlier to avoid duplicates.
  // If you want a clean start, run SQL: DELETE FROM users WHERE email IN ('admin@school','student@school');
  // We'll attempt to register; duplicate keys will be ignored by server or reported.

  // 1) Create admin with new email
  const admin = { name: "Admin PU", email: "admin@presidencyuniversity.in", password: "1234", role: "admin" };
  console.log("Creating admin:", admin.email);
  const ares = await post("/api/register", admin);
  console.log(" ->", ares);

  // 2) Create students with new emails + password
  const students = [
    { name: "Sarika", email: "sarika@presidencyuniversity.in", password: "s1234", role: "student" },
    { name: "Swaroop", email: "swaroop@presidencyuniversity.in", password: "s1234", role: "student" },
    { name: "Lathik", email: "lathik@presidencyuniversity.in", password: "s1234", role: "student" }
  ];
  for (const s of students){
    console.log("Creating student:", s.email);
    const r = await post("/api/register", s);
    console.log(" ->", r);
  }

  // 3) Login admin to add locations
  console.log("Logging in admin...");
  const login = await post("/api/login", { email: "admin@presidencyuniversity.in", password: "1234" });
  if (!login.token){
    console.log("Admin login failed:", login);
    return process.exit(1);
  }
  const token = login.token;
  console.log("Admin token OK");

  // 4) Add campus locations (same as before)
  const locations = [
    { name: "Engineering Block", latitude: 13.147280, longitude: 77.566920, radius_m: 60 },
    { name: "Management Block", latitude: 13.148110, longitude: 77.567970, radius_m: 55 },
    { name: "Media Block", latitude: 13.148720, longitude: 77.568530, radius_m: 50 },
    { name: "Law Block", latitude: 13.146950, longitude: 77.567450, radius_m: 55 },
    { name: "DSA Office", latitude: 13.147760, longitude: 77.567180, radius_m: 45 }
  ];
  for (const loc of locations){
    console.log("Adding location:", loc.name);
    const rr = await post("/api/locations", loc, token);
    console.log(" ->", rr.id ? "OK" : rr);
  }

  console.log("Seeding completed.");
  process.exit(0);
})();
