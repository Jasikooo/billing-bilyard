import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDoc } from "firebase/firestore";
import fs from "fs";

const firebaseConfig = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), "firebase-applet-config.json"), "utf8")
);

const appFirebase = initializeApp(firebaseConfig);
const db = getFirestore(appFirebase, firebaseConfig.firestoreDatabaseId);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API routes
  app.post("/api/table/action", async (req, res) => {
    const { action, relay } = req.body;
    
    const settingsDoc = await getDoc(doc(db, "settings", "club"));
    const equipmentSettings = settingsDoc.exists() ? settingsDoc.data().equipmentSettings : null;

    if (!equipmentSettings || !equipmentSettings.tableConfigs) {
      return res.status(500).json({ error: "Equipment settings not found" });
    }

    const tableNumber = parseInt(relay);
    if (isNaN(tableNumber)) {
      return res.status(400).json({ error: "Invalid relay/table number" });
    }

    const tableConfig = equipmentSettings.tableConfigs[tableNumber] || { ip: "192.168.1.5", relay: tableNumber - 1 };

    const host = tableConfig.ip;
    const relayValue = tableConfig.relay;
    const password = "0"; // Password is fixed to 0 as requested
    const onValue = action === "on" ? "1" : "0";
    
    const url = `http://${host}/relay_cgi.cgi?type=0&relay=${relayValue}&on=${onValue}&time=0&pwd=${password}`;
    
    console.log(`Executing: ${url}`);
    
    fetch(url)
      .then(response => {
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        return response.text();
      })
      .then(data => res.json({ status: "success", output: data }))
      .catch(error => {
        console.error(`fetch error details:`, error);
        res.status(500).json({ error: "Failed to execute command", details: error.message });
      });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
