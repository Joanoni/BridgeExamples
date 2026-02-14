// @BLOCK:START(app-reloader)
/**
 * This App provides a developer utility to see all running Bridge Apps
 * and reload them on demand, for a faster development loop.
 */
(async function main() {
    // @BLOCK:START(app-reloader:setup)
    console.log('[App Reloader] App started.');

    const APP_NAME = 'app-reloader.app.js';
    const UI_FILE = 'app-reloader.ui.html';
    let panelId = null; // We'll store the ID of our UI panel here.
    // @BLOCK:END(app-reloader:setup)

    // @BLOCK:START(app-reloader:initializeUi)
    /**
     * Creates the UI panel if it doesn't exist and renders the initial content.
     */
    async function initializeUi() {
        // @BLOCK:START(app-reloader:initializeUi:execution)
        try {
            panelId = await bridge.ui.createPanel({ title: 'App Reloader' });
            bridge.ui.render(panelId, UI_FILE);
        } catch (error) {
            console.error('[App Reloader] Failed to create UI panel:', error);
            // If the UI fails to create, the app can't do much else.
        }
        // @BLOCK:END(app-reloader:initializeUi:execution)
    }
    // @BLOCK:END(app-reloader:initializeUi)

    // @BLOCK:START(app-reloader:fetchAndPublishRunningApps)
    /**
     * Fetches the list of running apps from the Host, filters out itself,
     * and publishes the list to the message bus for the UI to consume.
     */
    async function fetchAndPublishRunningApps() {
        // @BLOCK:START(app-reloader:fetchAndPublishRunningApps:execution)
        try {
            let runningApps = await bridge.app.getRunningApps();
            // An App shouldn't be able to reload itself from this UI.
            runningApps = runningApps.filter(name => name !== APP_NAME);

            bridge.postMessage('app-reloader:running-list:update', { runningApps });

        } catch (error) {
            console.error('[App Reloader] Failed to get running apps:', error);
            // Inform the UI about the error
            bridge.postMessage('app-reloader:running-list:update', { error: error.message });
        }
        // @BLOCK:END(app-reloader:fetchAndPublishRunningApps:execution)
    }
    // @BLOCK:END(app-reloader:fetchAndPublishRunningApps)

    // @BLOCK:START(app-reloader:handleReloadRequest)
    /**
     * Handles a request from the UI to reload a specific app.
     * @param {object} payload The message payload, containing { appName }.
     */
    async function handleReloadRequest(payload) {
        // @BLOCK:START(app-reloader:handleReloadRequest:execution)
        const { appName } = payload;
        if (!appName) return;

        console.log(`[App Reloader] Reloading app: ${appName}`);

        // The core "reload" logic: stop, wait briefly, then start.
        bridge.app.stopApp(appName);

        // A short delay to allow the OS to terminate the process cleanly before we restart it.
        setTimeout(async () => {
            // @BLOCK:START(app-reloader:handleReloadRequest:execution:reload-callback)
            bridge.app.startApp(appName);
            // After restarting, refresh the UI's list immediately.
            await fetchAndPublishRunningApps();
            // @BLOCK:END(app-reloader:handleReloadRequest:execution:reload-callback)
        }, 200);
        // @BLOCK:END(app-reloader:handleReloadRequest:execution)
    }
    // @BLOCK:END(app-reloader:handleReloadRequest)

    // @BLOCK:START(app-reloader:lifecycle)
    // --- App Lifecycle ---

    // 1. Create the UI panel and render our interface.
    await initializeUi();

    // 2. If UI creation was successful, start the data flow.
    if (panelId) {
        await fetchAndPublishRunningApps();
        setInterval(fetchAndPublishRunningApps, 5000);
        bridge.onMessage('app-reloader:reload:request', handleReloadRequest);
    }
    // @BLOCK:END(app-reloader:lifecycle)

})();
// @BLOCK:END(app-reloader)