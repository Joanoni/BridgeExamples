// @BLOCK:START(imports)
const path = require('path');
const { executeCommand } = require('../lib/process.lib.js');
// @BLOCK:END(imports)

// @BLOCK:START(git-monitor)
/**
 * This App acts as a background service to monitor the Git status of the workspace.
 * It periodically fetches data and publishes it to the message bus for any UI to consume.
 */
(async function main() {
    // @BLOCK:START(git-monitor:setup)
    console.log('[Git Monitor] App started.');
    const startTime = new Date().toLocaleTimeString(); // Capture the start time for this process instance.

    let updateInterval; // Hoist to be accessible in fetchAndPublishStatus
    // @BLOCK:END(git-monitor:setup)

    // @BLOCK:START(git-monitor:fetchAndPublishStatus)
    /**
     * Fetches status from git, parses it, and publishes it to the message bus.
     */
    async function fetchAndPublishStatus() {
        // @BLOCK:START(git-monitor:fetchAndPublishStatus:execution)
        // Use Promise.allSettled to ensure that even if one command fails
        // (e.g., git log in a new repo), we still get the results of the others.
        const results = await Promise.allSettled([
            executeCommand('git symbolic-ref --short HEAD', bridge.workspaceRoot),
            executeCommand('git status --porcelain -uall', bridge.workspaceRoot),
            executeCommand('git log -n 5 --pretty=format:"%h|%s|%cr"', bridge.workspaceRoot)
        ]);

        const [branchResult, statusResult, logResult] = results;

        // @BLOCK:START(git-monitor:fetchAndPublishStatus:execution:error-check)
        // If all commands failed, it's likely not a git repository.
        if (results.every(r => r.status === 'rejected')) {
            bridge.postMessage('git:status:update', { error: 'Not a git repository or git not found.' });
            if (updateInterval) clearInterval(updateInterval); // Stop trying
            return;
        }
        // @BLOCK:END(git-monitor:fetchAndPublishStatus:execution:error-check)

        // @BLOCK:START(git-monitor:fetchAndPublishStatus:execution:process-results)
        // Process successful results, providing safe defaults for failed ones.
        const branch = branchResult.status === 'fulfilled' ? branchResult.value : 'N/A';
        const status = statusResult.status === 'fulfilled' ? statusResult.value : '';
        const log = logResult.status === 'fulfilled' ? logResult.value : '';

        // Correctly parse the porcelain output by removing the 2-char status code + space.
        const changedFiles = status ? status.split('\n').filter(Boolean).map(line => line.substring(3)) : [];
        const recentCommits = log ? log.split('\n').filter(Boolean).map(line => {
            const [hash, subject, relativeTime] = line.split('|');
            return { hash, subject, relativeTime };
        }) : [];

        const payload = {
            startTime, // Include the start time in every update.
            branch,
            files: {
                changed: changedFiles.length,
                list: changedFiles,
            },
            history: recentCommits,
        };

        bridge.postMessage('git:status:update', payload);
        // @BLOCK:END(git-monitor:fetchAndPublishStatus:execution:process-results)
        // @BLOCK:END(git-monitor:fetchAndPublishStatus:execution)
    }
    // @BLOCK:END(git-monitor:fetchAndPublishStatus)

    // @BLOCK:START(git-monitor:lifecycle)
    // --- App Lifecycle ---

    // 1. When the app starts, immediately tell the UI Manager to render our dashboard.
    bridge.ui.render(bridge.ui.sidebar, 'git-dashboard.ui.html');

    // 2. Perform an initial fetch.
    await fetchAndPublishStatus();

    // 3. Set up a periodic fetch every 30 seconds.
    updateInterval = setInterval(fetchAndPublishStatus, 30000);

    // 4. Also fetch whenever a file is saved in the workspace for better responsiveness.
    bridge.onMessage('vscode:onSave', () => {
        console.log('[Git Monitor] File saved, triggering git status update.');
        fetchAndPublishStatus();
    });
    // @BLOCK:END(git-monitor:lifecycle)

})();
// @BLOCK:END(git-monitor)