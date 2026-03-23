// Open the side panel when the extension action icon is clicked
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

// Listen for navigation requests from the side panel
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'navigateSymbol') {
    navigateToSymbol(message.symbol).then(sendResponse);
    return true; // keep channel open for async response
  }
});

async function navigateToSymbol(symbol) {
  // Find all TradingView chart tabs
  const tabs = await chrome.tabs.query({
    url: 'https://www.tradingview.com/chart/*'
  });

  if (tabs.length === 0) {
    // No TV tab open — create one with the symbol
    await chrome.tabs.create({
      url: `https://www.tradingview.com/chart/?symbol=${encodeURIComponent(symbol)}`
    });
    return { ok: true, method: 'new-tab' };
  }

  // Pick the most recently accessed TV tab
  const target = tabs.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0))[0];

  // Try the content script first (avoids a full page reload)
  try {
    await chrome.tabs.sendMessage(target.id, { action: 'setSymbol', symbol });
    await chrome.tabs.update(target.id, { active: true });
    return { ok: true, method: 'content-script' };
  } catch {
    // Content script not ready — fall back to URL navigation
    const tabUrl = new URL(target.url);
    tabUrl.searchParams.set('symbol', symbol);
    await chrome.tabs.update(target.id, { url: tabUrl.toString(), active: true });
    return { ok: true, method: 'url-update' };
  }
}
