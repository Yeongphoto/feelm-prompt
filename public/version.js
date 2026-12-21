// Pad only the patch number. Preserve prerelease counters such as -beta.10.
function promptDisplayVersion(version) {
    return String(version || '').replace(/^(\d+\.\d+\.)(\d+)/, (_, base, patch) => base + patch.padStart(3, '0'));
}
if (typeof module !== 'undefined') module.exports = promptDisplayVersion;
