const EXTENSION_ID = "acaocblimadhfilppbgcaclbfflfejjl";

export function controlTableRelay(tableId: number, state: "on" | "off") {
  if (typeof chrome === "undefined" || !chrome.runtime) {
    console.warn("Chrome extension not available");
    return;
  }
  
  chrome.runtime.sendMessage(EXTENSION_ID, {
    action: "controlRelay",
    tableId: tableId, 
    state: state
  }, (response) => {
    if (chrome.runtime.lastError) {
      console.error("Ошибка отправки команды:", chrome.runtime.lastError.message);
      return;
    }
    if (response && response.success) {
      console.log("Команда успешно отправлена:", response.url);
    } else {
      console.error("Ошибка отправки команды:", response ? response.error : "Нет ответа");
    }
  });
}

export function printReceipt(data: any) {
  if (typeof window === "undefined") return;
  
  // Создаем окно с данными чека для печати
  const win = window.open('', '_blank', 'width=450,height=650');
  if (win) {
    const currency = data.currency || "KZT";
    const paymentTypeFormatted = data.paymentType === "CASH" ? "НАЛИЧНЫЕ" : data.paymentType === "CARD" ? "КАРТА" : "НЕУКАЗАН";
    const dateFormatted = data.timestamp ? new Date(data.timestamp).toLocaleString("ru-RU") : new Date().toLocaleString("ru-RU");
    
    // Формируем список бильярдных услуг
    let billiardLines = "";
    if (data.billiardDetails && data.billiardDetails.length > 0) {
      data.billiardDetails.forEach((detail: any) => {
        billiardLines += `
          <div class="flex-row">
            <span>* ${detail.name} (${detail.durationMinutes} мин)</span>
            <span>${Number(detail.price).toFixed(2)} ${currency}</span>
          </div>
        `;
      });
    } else if (data.completedPackages && data.completedPackages.length > 0) {
      data.completedPackages.forEach((pkg: any) => {
        billiardLines += `
          <div class="flex-row">
            <span>* ${pkg.name} (${pkg.durationMinutes} мин)</span>
            <span>${Number(pkg.price).toFixed(2)} ${currency}</span>
          </div>
        `;
      });
      if (data.durationMinutes > 0) {
        billiardLines += `
          <div class="flex-row">
            <span>* Основная сессия (${data.durationMinutes} мин)</span>
            <span>${(Number(data.gameAmount) - data.completedPackages.reduce((sum: number, p: any) => sum + (p.price || 0), 0)).toFixed(2)} ${currency}</span>
          </div>
        `;
      }
    } else {
      billiardLines += `
        <div class="flex-row">
          <span>Бильярд (${data.durationMinutes || 0} мин)</span>
          <span>${Number(data.gameAmount || 0).toFixed(2)} ${currency}</span>
        </div>
      `;
    }

    // Формируем список заказов бара
    let barLines = "";
    if (data.barItems && data.barItems.length > 0) {
      data.barItems.forEach((item: any) => {
        const qty = item.quantity || item.qty || 1;
        const price = item.price || 0;
        const lineTotal = qty * price;
        barLines += `
          <div class="flex-row">
            <span>${item.name} (x${qty})</span>
            <span>${lineTotal.toFixed(2)} ${currency}</span>
          </div>
        `;
      });
    }

    win.document.write(`
      <html>
        <head>
          <title>Чек - JT BUSINESS</title>
          <style>
            @media print {
              body { margin: 0; padding: 10px; }
            }
            body { 
              font-family: 'Courier New', Courier, monospace; 
              width: 320px; 
              font-size: 13px; 
              color: #000;
              line-height: 1.4;
              padding: 10px;
            }
            .center { text-align: center; }
            .right { text-align: right; }
            .bold { font-weight: bold; }
            .header { 
              font-size: 16px; 
              font-weight: bold; 
              margin-bottom: 5px; 
              text-transform: uppercase;
              letter-spacing: 1px;
            }
            .subheader {
              font-size: 11px;
              margin-bottom: 15px;
              color: #333;
            }
            .flex-row {
              display: flex;
              justify-content: space-between;
              margin-bottom: 4px;
            }
            .divider {
              border-top: 1px dashed #000;
              margin: 10px 0;
            }
            .double-divider {
              border-top: 2px double #000;
              margin: 10px 0;
            }
            .section-title {
              font-size: 11px;
              font-weight: bold;
              text-transform: uppercase;
              margin-bottom: 6px;
              border-bottom: 1px solid #ddd;
              padding-bottom: 2px;
            }
            .total-row {
              font-size: 16px;
              font-weight: bold;
              display: flex;
              justify-content: space-between;
              margin-top: 5px;
            }
          </style>
        </head>
        <body onload="setTimeout(() => { window.print(); window.close(); }, 300);">
          <div class="center">
            <div class="header">JT - BUSINESS</div>
            <div class="subheader">БИЛЬЯРДНЫЙ КЛУБ</div>
            <div class="bold">ЧЕК СТОЛА №${data.tableNumber}</div>
            <div style="font-size: 10px; margin-top: 4px;">${dateFormatted}</div>
          </div>
          
          <div class="divider"></div>
          
          <div>
            <div class="section-title">Услуги бильярда</div>
            ${billiardLines}
          </div>
          
          ${barLines ? `
            <div class="divider"></div>
            <div>
              <div class="section-title">Заказы бара</div>
              ${barLines}
            </div>
          ` : ''}
          
          <div class="divider"></div>
          
          <div class="flex-row">
            <span>Всего за бильярд:</span>
            <span>${Number(data.gameAmount || 0).toFixed(2)} ${currency}</span>
          </div>
          
          ${barLines ? `
            <div class="flex-row">
              <span>Всего за бар:</span>
              <span>${Number(data.barTotal || data.barAmount || 0).toFixed(2)} ${currency}</span>
            </div>
          ` : ''}
          
          ${Number(data.serviceAmount || 0) > 0 ? `
            <div class="flex-row">
              <span>Обслуживание бара:</span>
              <span>${Number(data.serviceAmount).toFixed(2)} ${currency}</span>
            </div>
          ` : ''}
          
          <div class="double-divider"></div>
          
          <div class="total-row">
            <span>ИТОГО К ОПЛАТЕ:</span>
            <span>${Number(data.totalAmount || data.total || 0).toFixed(2)} ${currency}</span>
          </div>
          
          <div class="divider" style="margin-top: 15px;"></div>
          
          <div class="flex-row" style="font-size: 11px;">
            <span>Тип оплаты:</span>
            <span class="bold">${paymentTypeFormatted}</span>
          </div>
          <div class="flex-row" style="font-size: 11px;">
            <span>Оператор:</span>
            <span>${data.user || "Кассир"}</span>
          </div>
          
          <div class="center" style="margin-top: 25px; font-size: 11px; font-style: italic;">
            Спасибо за визит!<br>Ждем Вас снова!
          </div>
        </body>
      </html>
    `);
    win.document.close();
  }
}
