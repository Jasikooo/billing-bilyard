import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDoc, collection, getDocs } from "firebase/firestore";
import fs from "fs";

const firebaseConfig = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), "firebase-applet-config.json"), "utf8")
);

const appFirebase = initializeApp(firebaseConfig);
const db = getFirestore(appFirebase, firebaseConfig.firestoreDatabaseId);

let sessionsCache: { data: any[], timestamp: number } | null = null;
const CACHE_TTL_MS = 10000; // 10 seconds cache

async function getClosedSessionsCached(db: any) {
  const now = Date.now();
  if (sessionsCache && (now - sessionsCache.timestamp < CACHE_TTL_MS)) {
    return sessionsCache.data;
  }
  
  const snap = await getDocs(collection(db, "closedSessions"));
  const data: any[] = [];
  snap.forEach(doc => {
    data.push({ id: doc.id, ...doc.data() });
  });
  
  sessionsCache = { data, timestamp: now };
  return data;
}

function getTrend(curr: number, prev: number) {
  if (prev === 0) {
    return curr > 0 ? 100 : 0;
  }
  return Math.round(((curr - prev) / prev) * 100);
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API routes
  app.get("/api/analytics", async (req, res) => {
    try {
      const period = (req.query.period as string) || "week";
      const customStart = req.query.startDate as string;
      const customEnd = req.query.endDate as string;

      const sessions = await getClosedSessionsCached(db);

      let start: Date;
      let end: Date = new Date();

      if (period === "today") {
        start = new Date();
        start.setHours(0,0,0,0);
        end = new Date();
        end.setHours(23,59,59,999);
      } else if (period === "week") {
        start = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      } else if (period === "month") {
        start = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      } else if (period === "custom" && customStart && customEnd) {
        start = new Date(customStart);
        end = new Date(customEnd);
      } else {
        start = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      }

      const durationMs = end.getTime() - start.getTime();
      const prevStart = new Date(start.getTime() - durationMs - 1000);
      const prevEnd = new Date(start.getTime() - 1000);

      const currentSessions = sessions.filter(s => {
        const ts = new Date(s.timestamp || s.startedAt);
        return ts >= start && ts <= end;
      });

      const prevSessions = sessions.filter(s => {
        const ts = new Date(s.timestamp || s.startedAt);
        return ts >= prevStart && ts <= prevEnd;
      });

      const calculateKPIs = (sessList: any[]) => {
        let revenue = 0;
        let gameRevenue = 0;
        let barRevenue = 0;
        let sessionsCount = sessList.length;
        let totalHours = 0;

        sessList.forEach(s => {
          revenue += (s.totalAmount || s.total || 0);
          gameRevenue += (s.gameAmount || 0);
          barRevenue += (s.barAmount || s.barTotal || 0);
          const duration = s.durationMinutes || s.duration || 0;
          totalHours += (duration / 60);
        });

        const avgTicket = sessionsCount > 0 ? (revenue / sessionsCount) : 0;

        return {
          revenue,
          gameRevenue,
          barRevenue,
          sessionsCount,
          avgTicket,
          totalHours
        };
      };

      const currKPIs = calculateKPIs(currentSessions);
      const prevKPIs = calculateKPIs(prevSessions);

      const gameRevSum = currKPIs.gameRevenue;
      const barRevSum = currKPIs.barRevenue;
      const serviceRevSum = currentSessions.reduce((sum, s) => sum + (s.serviceAmount || 0), 0);
      
      const revenueStructure = [
        { name: "Бильярд", value: gameRevSum },
        { name: "Бар", value: barRevSum },
        { name: "Обслуживание", value: serviceRevSum }
      ];

      const dailyMap: { [key: string]: { date: string, amount: number, gameAmount: number, barAmount: number } } = {};
      
      const formatKey = (d: Date) => {
        if (period === "today") {
          return d.getHours().toString().padStart(2, "0") + ":00";
        }
        return d.getDate().toString().padStart(2, "0") + "." + (d.getMonth() + 1).toString().padStart(2, "0");
      };

      if (period === "today") {
        for (let h = 0; h < 24; h++) {
          const k = h.toString().padStart(2, "0") + ":00";
          dailyMap[k] = { date: k, amount: 0, gameAmount: 0, barAmount: 0 };
        }
      } else {
        let temp = new Date(start);
        while (temp <= end) {
          const k = formatKey(temp);
          dailyMap[k] = { date: k, amount: 0, gameAmount: 0, barAmount: 0 };
          temp.setDate(temp.getDate() + 1);
        }
      }

      currentSessions.forEach(s => {
        const ts = new Date(s.timestamp || s.startedAt);
        const k = formatKey(ts);
        if (dailyMap[k]) {
          dailyMap[k].amount += (s.totalAmount || s.total || 0);
          dailyMap[k].gameAmount += (s.gameAmount || 0);
          dailyMap[k].barAmount += (s.barAmount || s.barTotal || 0);
        } else if (period !== "today") {
          dailyMap[k] = {
            date: k,
            amount: s.totalAmount || s.total || 0,
            gameAmount: s.gameAmount || 0,
            barAmount: s.barAmount || s.barTotal || 0
          };
        }
      });

      const dailyRevenue = Object.values(dailyMap);

      const tableMap: { [key: number]: { number: number, sessions: number, hours: number, revenue: number } } = {};
      currentSessions.forEach(s => {
        const num = s.tableNumber || 1;
        if (!tableMap[num]) {
          tableMap[num] = { number: num, sessions: 0, hours: 0, revenue: 0 };
        }
        tableMap[num].sessions += 1;
        const dur = s.durationMinutes || s.duration || 0;
        tableMap[num].hours += (dur / 60);
        tableMap[num].revenue += (s.totalAmount || s.total || 0);
      });

      const periodHours = Math.max(1, durationMs / (1000 * 60 * 60));
      const tablesStats = Object.values(tableMap).map(t => {
        const utilization = Math.min(100, (t.hours / periodHours) * 100);
        const revPerHour = t.hours > 0 ? (t.revenue / t.hours) : 0;
        return {
          number: t.number,
          sessions: t.sessions,
          hours: Math.round(t.hours * 10) / 10,
          utilization: Math.round(utilization * 10) / 10,
          revenue: Math.round(t.revenue),
          revPerHour: Math.round(revPerHour)
        };
      }).sort((a, b) => a.number - b.number);

      const barItemMap: { [key: string]: { name: string, quantity: number, revenue: number, category: string } } = {};
      currentSessions.forEach(s => {
        if (s.barItems) {
          s.barItems.forEach((item: any) => {
            const name = item.name || "Неизвестный товар";
            if (!barItemMap[name]) {
              barItemMap[name] = { 
                name, 
                quantity: 0, 
                revenue: 0, 
                category: item.category || "Разное" 
              };
            }
            barItemMap[name].quantity += (item.quantity || 1);
            barItemMap[name].revenue += (item.total || (item.price * item.quantity) || 0);
          });
        }
      });

      const topBarItems = Object.values(barItemMap)
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 10);

      const hoursDist: { [key: number]: { hour: string, sessions: number, revenue: number } } = {};
      for (let i = 0; i < 24; i++) {
        hoursDist[i] = { hour: `${i.toString().padStart(2, "0")}:00`, sessions: 0, revenue: 0 };
      }
      currentSessions.forEach(s => {
        const hour = new Date(s.timestamp || s.startedAt).getHours();
        if (hoursDist[hour]) {
          hoursDist[hour].sessions += 1;
          hoursDist[hour].revenue += (s.totalAmount || s.total || 0);
        }
      });
      const peakHours = Object.values(hoursDist);

      const daysRU = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
      const daysDist: { [key: number]: { day: string, sessions: number, revenue: number } } = {};
      for (let i = 0; i < 7; i++) {
        daysDist[i] = { day: daysRU[i], sessions: 0, revenue: 0 };
      }
      currentSessions.forEach(s => {
        const dayIdx = new Date(s.timestamp || s.startedAt).getDay();
        if (daysDist[dayIdx]) {
          daysDist[dayIdx].sessions += 1;
          daysDist[dayIdx].revenue += (s.totalAmount || s.total || 0);
        }
      });
      const orderedDays = [1, 2, 3, 4, 5, 6, 0].map(idx => daysDist[idx]);

      const insights: string[] = [];
      const trendRev = getTrend(currKPIs.revenue, prevKPIs.revenue);
      if (trendRev > 0) {
        insights.push(`Выручка выросла на **${trendRev}%** по сравнению с прошлым периодом. Отличная динамика! Главный фактор — ${gameRevSum > barRevSum ? 'увеличение популярности бильярда' : 'активные продажи бара'}.`);
      } else if (trendRev < 0) {
        insights.push(`Выручка снизилась на **${Math.abs(trendRev)}%** по сравнению с прошлым периодом. Рекомендуется активизировать вечерние акции или скорректировать тарифную сетку.`);
      } else {
        insights.push(`Выручка осталась на уровне прошлого периода. Стабильный результат, но есть потенциал для роста за счет продвижения барного меню.`);
      }

      const maxHourObj = peakHours.reduce((max, h) => h.revenue > max.revenue ? h : max, peakHours[0] || { hour: "18:00", revenue: 0 });
      const maxDayObj = orderedDays.reduce((max, d) => d.revenue > max.revenue ? d : max, orderedDays[0] || { day: "Сб", revenue: 0 });
      if (maxHourObj.revenue > 0) {
        insights.push(`Пиковый час нагрузки — **${maxHourObj.hour}**, а самый доходный день — **${maxDayObj.day}**. Спланируйте график работы персонала с учетом повышенного трафика в эти часы.`);
      }

      if (tablesStats.length > 0) {
        const sortedTablesByRev = [...tablesStats].sort((a, b) => b.revenue - a.revenue);
        const bestTable = sortedTablesByRev[0];
        const worstTable = sortedTablesByRev[sortedTablesByRev.length - 1];
        if (bestTable && worstTable && bestTable.number !== worstTable.number) {
          insights.push(`**Стол №${bestTable.number}** является абсолютным лидером с выручкой **${bestTable.revenue.toLocaleString()}**. **Стол №${worstTable.number}** показывает минимальные сборы (${worstTable.revenue.toLocaleString()}); рассмотрите возможность его технического обслуживания или улучшения освещения.`);
        }
      }

      if (topBarItems.length > 0) {
        const bestBarItem = topBarItems[0];
        insights.push(`Самым продаваемым товаром в баре является **"${bestBarItem.name}"** с объемом продаж в **${bestBarItem.quantity} шт.** и выручкой в **${bestBarItem.revenue.toLocaleString()}**. Всегда поддерживайте достаточный запас этой позиции.`);
      }

      res.json({
        period,
        currKPIs,
        prevKPIs,
        revenueStructure,
        dailyRevenue,
        tablesStats,
        topBarItems,
        peakHours,
        orderedDays,
        insights
      });

    } catch (e: any) {
      console.error(e);
      res.status(500).json({ error: "Failed to generate analytics data", details: e.message });
    }
  });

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
