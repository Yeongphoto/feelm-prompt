const displayVersion = require('../public/version.js');
const { valid } = require('semver');

function editionFor(version) {
    if (valid(version) !== version || !/^\d+\.\d+\.\d+(-beta\.[1-9]\d*)?$/.test(version)) {
        throw new Error('Expected X.Y.Z or X.Y.Z-beta.N');
    }
    const beta = version.includes('-beta.');
    const display = displayVersion(version);
    const productName = beta ? 'FEELM PROMPT BETA' : 'FEELM PROMPT';
    return {
        beta, display, productName,
        name: beta ? 'feelm-prompt-beta' : 'feelm-prompt',
        appId: beta ? 'com.invide.teleprompter.beta' : 'com.invide.teleprompter',
        profile: beta ? 'feelm-prompt-beta' : 'invide-teleprompter-hosting',
        marker: beta ? 'feelm-beta-installed' : 'invide-installed',
        channel: beta ? 'beta' : 'latest',
        branch: beta ? 'beta' : 'main',
        prefix: productName.replaceAll(' ', '-') + '-' + display
    };
}

module.exports = { editionFor, edition: editionFor(require('../package.json').version) };
