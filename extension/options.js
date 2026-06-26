document.getElementById('save').addEventListener('click', () => {
  const relayHost = document.getElementById('relayHost').value;
  const printerHost = document.getElementById('printerHost').value;
  const allowedUrl = document.getElementById('allowedUrl').value;
  
  chrome.storage.sync.set({ relayHost, printerHost, allowedUrl }, () => {
    const status = document.getElementById('status');
    status.textContent = 'Настройки сохранены.';
    setTimeout(() => { status.textContent = ''; }, 2000);
  });
});

chrome.storage.sync.get(['relayHost', 'printerHost', 'allowedUrl'], (data) => {
  if (data.relayHost) document.getElementById('relayHost').value = data.relayHost;
  if (data.printerHost) document.getElementById('printerHost').value = data.printerHost;
  if (data.allowedUrl) document.getElementById('allowedUrl').value = data.allowedUrl;
});
