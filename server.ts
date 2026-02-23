require("dotenv").config();
const connectDB = require("./config/db");
connectDB();import express from "express";

import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("healthcare.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS patients (
    id TEXT PRIMARY KEY,
    name TEXT,
    mobile TEXT UNIQUE,
    email TEXT,
    state TEXT,
    district TEXT,
    village TEXT,
    problem TEXT
  );

  CREATE TABLE IF NOT EXISTS doctors (
    id TEXT PRIMARY KEY,
    name TEXT,
    phone TEXT UNIQUE,
    state TEXT,
    district TEXT,
    village TEXT,
    specialization TEXT,
    availability TEXT
  );

  CREATE TABLE IF NOT EXISTS appointments (
    id TEXT PRIMARY KEY,
    doctorId TEXT,
    doctorName TEXT,
    specialization TEXT,
    patientId TEXT,
    patientName TEXT,
    patientMobile TEXT,
    patientEmail TEXT,
    patientState TEXT,
    patientDistrict TEXT,
    patientVillage TEXT,
    problem TEXT,
    date TEXT,
    time TEXT,
    status TEXT DEFAULT 'pending'
  );
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // --- API Routes ---

  // Patients
  app.post("/api/patients/register", (req, res) => {
    const { id, name, mobile, email, state, district, village, problem } = req.body;
    try {
      const stmt = db.prepare("INSERT INTO patients (id, name, mobile, email, state, district, village, problem) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
      stmt.run(id, name, mobile, email, state, district, village, problem);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get("/api/patients/:mobile", (req, res) => {
    const patient = db.prepare("SELECT * FROM patients WHERE mobile = ?").get(req.params.mobile);
    if (patient) res.json(patient);
    else res.status(404).json({ error: "Patient not found" });
  });

  app.put("/api/patients/:mobile", (req, res) => {
    const { name, email, state, district, village, problem } = req.body;
    try {
      const stmt = db.prepare("UPDATE patients SET name = ?, email = ?, state = ?, district = ?, village = ?, problem = ? WHERE mobile = ?");
      stmt.run(name, email, state, district, village, problem, req.params.mobile);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // Doctors
  app.post("/api/doctors/register", (req, res) => {
    const { id, name, phone, state, district, village, specialization, availability } = req.body;
    try {
      const stmt = db.prepare("INSERT OR REPLACE INTO doctors (id, name, phone, state, district, village, specialization, availability) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
      stmt.run(id, name, phone, state, district, village, specialization, JSON.stringify(availability));
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get("/api/doctors/:phone", (req, res) => {
    const doctor = db.prepare("SELECT * FROM doctors WHERE phone = ?").get(req.params.phone);
    if (doctor) {
      doctor.availability = JSON.parse(doctor.availability);
      res.json(doctor);
    } else res.status(404).json({ error: "Doctor not found" });
  });

  app.get("/api/doctors", (req, res) => {
    const doctors = db.prepare("SELECT * FROM doctors").all();
    doctors.forEach((d: any) => d.availability = JSON.parse(d.availability));
    res.json(doctors);
  });

  // Appointments
  app.post("/api/appointments", (req, res) => {
    const { id, doctorId, doctorName, specialization, patientId, patientName, patientMobile, patientEmail, patientState, patientDistrict, patientVillage, problem, date, time } = req.body;
    try {
      const stmt = db.prepare(`
        INSERT INTO appointments (id, doctorId, doctorName, specialization, patientId, patientName, patientMobile, patientEmail, patientState, patientDistrict, patientVillage, problem, date, time)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      stmt.run(id, doctorId, doctorName, specialization, patientId, patientName, patientMobile, patientEmail, patientState, patientDistrict, patientVillage, problem, date, time);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get("/api/appointments/patient/:patientId", (req, res) => {
    const appointments = db.prepare("SELECT * FROM appointments WHERE patientId = ?").all();
    res.json(appointments);
  });

  app.get("/api/appointments/doctor/:doctorId", (req, res) => {
    const appointments = db.prepare("SELECT * FROM appointments WHERE doctorId = ?").all();
    res.json(appointments);
  });

  app.delete("/api/appointments/:id", (req, res) => {
    try {
      const stmt = db.prepare("DELETE FROM appointments WHERE id = ?");
      stmt.run(req.params.id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // --- Vite Integration ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
