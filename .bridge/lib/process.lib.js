// @BLOCK:START(imports)
const util = require('util');
const { exec } = require('child_process');
// @BLOCK:END(imports)

// @BLOCK:START(module-scope)
const execPromise = util.promisify(exec);
// @BLOCK:END(module-scope)

// @BLOCK:START(executeCommand)
/**
 * A reusable helper to execute a shell command.
 * It's designed to be run from within a Bridge App process.
 *
 * @param {string} command The shell command to execute.
 * @param {string} cwd The working directory for the command (e.g., bridge.workspaceRoot).
 * @returns {Promise<string>} A promise that resolves with the trimmed stdout of the command.
 * @throws {Error} Throws an error if the command fails, allowing the App to handle it.
 */
async function executeCommand(command, cwd) {
    try {
        // @BLOCK:START(executeCommand:execution)
        const { stdout } = await execPromise(command, { cwd });
        return stdout.trim();
        // @BLOCK:END(executeCommand:execution)
    } catch (error) {
        // @BLOCK:START(executeCommand:error-handling)
        console.error(`[Bridge User Lib] Failed to execute command: ${command}\n`, error);
        // Re-throw the error so the calling App is aware of the failure and can act on it.
        throw error;
        // @BLOCK:END(executeCommand:error-handling)
    }
}
// @BLOCK:END(executeCommand)

// @BLOCK:START(exports)
module.exports = {
    executeCommand,
};
// @BLOCK:END(exports)