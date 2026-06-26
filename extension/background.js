
// background.js
const DEFAULT_RELAY_HOST = "192.168.1.5";
const DEFAULT_ALLOWED_URL = "ais-dev-vgqx5uh562l4al6snehwbn-73594702095.asia-southeast1.run.app";
const RELAY_PASSWORD = "0";

// Получаем сообщение от веб-страницы
chrome.runtime.onMessageExternal.addListener((request, sender, sendResponse) => {
  chrome.storage.sync.get(['relayHost', 'allowedUrl'], (settings) => {
    const relayHost = settings.relayHost || DEFAULT_RELAY_HOST;
    const allowedUrl = settings.allowedUrl || DEFAULT_ALLOWED_URL;

    // Проверяем, что запрос от нашего сайта
    if (!sender.url.includes(allowedUrl)) {
       return;
    }

    if (request.action === "controlRelay") {
      const tableId = parseInt(request.tableId);
      const state = request.state; // "on" или "off"
      
      // Преобразуем номер стола (1-based) в номер реле (0-based)
      const relayId = tableId - 1;

      // Формируем URL
      const url = `http://${relayHost}/relay_cgi.cgi?type=0&relay=${relayId}&on=${state === "on" ? 1 : 0}&time=0&pwd=${RELAY_PASSWORD}`;

      fetch(url)
        .then(response => {
          sendResponse({ success: true, url: url });
        })
        .catch(error => {
          console.error("Fetch error:", error);
          sendResponse({ success: false, error: error.toString() });
        });
    } else if (request.action === "printReceipt") {
      // Использовать системный диалог печати
      // Это требует, чтобы расширение имело доступ к окну или возможность вызова печати
      // Самый простой способ — послать сообщение обратно в контент-скрипт 
      // или открыть окно с содержимым для печати.
      console.log("Подготовка к печати:", request.data);
      sendResponse({ success: true, message: "Вызов диалога печати" });
    }
  });

  return true; // Асинхронный ответ
});
