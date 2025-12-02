# Geolocation-Enabled Smart Attendance Management System

A web-based attendance system that uses geofencing, Leaflet maps, browser GPS, and a Node.js + PostgreSQL backend to automate student attendance.

---

## Features
- Student & Admin login (JWT)
- Admin can create, edit, delete geofence locations
- Locations visualized using Leaflet map
- Real-time GPS check-in for students
- Demo Check-In (simulate present)
- Student attendance history
- Admin attendance logs with CSV export

---

## Tech Stack
Frontend: HTML, CSS, JavaScript, LeafletJS  
Backend: Node.js, Express, JWT, bcrypt  
Database: PostgreSQL  

---

## Project Structure
```

backend/
server.js
schema.sql
seed.js
package.json
frontend/
index.html
admin.html
style.css
README.md

```

---

## Setup Instructions

### 1. Install backend dependencies
```

cd backend
npm install

```

### 2. Create PostgreSQL database
Create a database named:
```

attendance_db

```
Run all SQL commands from:
```

backend/schema.sql

```

### 3. Create .env file in backend folder
```

DATABASE_URL=postgres://postgres:prajwal@localhost:5432/attendance_db
JWT_SECRET=super_secret_key
PORT=4000

```

### 4. Start backend server
```

npm run dev

```

### 5. Seed demo data
Open a second terminal:
```

node seed.js

```

This creates:
- Admin → admin@school / 1234  
- Student → student@school / 1234  
- 5 Presidency University campus locations  

---

## Running the Application

### Student Page
```

[http://localhost:4000/](http://localhost:4000/)

```
Use:
- Check-In (real GPS)
- Demo Check-In (simulate inside geofence)
- Attendance history

### Admin Page
```

[http://localhost:4000/admin.html](http://localhost:4000/admin.html)

```
Use:
- View campus geofences  
- Add / Edit / Delete locations  
- View attendance logs  
- Export CSV  

---

## Preloaded Campus Locations
| Location | Latitude | Longitude | Radius |
|---------|----------|-----------|--------|
| Engineering Block | 13.147280 | 77.566920 | 60 |
| Management Block | 13.148110 | 77.567970 | 55 |
| Media Block | 13.148720 | 77.568530 | 50 |
| Law Block | 13.146950 | 77.567450 | 55 |
| DSA Office | 13.147760 | 77.567180 | 45 |

---

## Demo Steps (for viva)
1. Login as admin → show map + geofences  
2. Create or edit a location  
3. Open logs → export CSV  
4. Login as student  
5. Select location → Demo Check-In  
6. Show attendance history  

---

## Common Issues
- If check-in always shows “outside”, use demo mode  
- If server won't start → check `.env`  
- If login fails → run `node seed.js` again  

```