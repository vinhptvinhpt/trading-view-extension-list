// Injected into https://www.tradingview.com/chart/* pages.
// Receives symbol navigation requests from the background worker.

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'setSymbol') {
    setSymbol(message.symbol);
    sendResponse({ ok: true });
  }
  return true;
});

function setSymbol(symbol) {
  // Update the URL's ?symbol= param while preserving the chart layout ID.
  // e.g. /chart/AbCdEfGh/?symbol=BINANCE:BTCUSDT
  // TradingView reloads the symbol without losing the saved layout.
  const url = new URL(window.location.href);
  url.searchParams.set('symbol', symbol);
  window.location.href = url.toString();
}
