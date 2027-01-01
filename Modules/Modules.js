////Version
const currentVersion = '2027.0101.1';

////Load Script
const pendingModuleLoads = [];

function loadScript(url, optional = false) {
    const script = document.createElement('script');
    script.src = url;
    script.type = 'text/javascript';
    script.async = false;

    const loadPromise = new Promise((resolve, reject) => {
        script.addEventListener('load', resolve, { once: true });
        script.addEventListener('error', () => {
            const error = new Error(`Failed to load ${url}`);
            if (optional) {
                console.warn(error.message);
                resolve();
            } else {
                reject(error);
            }
        }, { once: true });
    });

    document.body.appendChild(script);
    pendingModuleLoads.push(loadPromise);
    return loadPromise;
}

////API
loadScript('../../API/Apikeys.js', true);

////Datasets
loadScript('Modules/Datasets/Data.js');
loadScript('Modules/Datasets/wordBank.js');
loadScript('Modules/Datasets/Bible_English.js');
loadScript('Modules/Datasets/Bible_French.js');
loadScript('Modules/Datasets/Bible_Finnish.js');
loadScript('Modules/Datasets/Bible_German.js');
loadScript('Modules/Datasets/Bible_Swedish.js');
loadScript('Modules/Datasets/Bible_Danish.js');
loadScript('Modules/Datasets/Bible_Dutch.js');
loadScript('Modules/Datasets/Bible_Arabic.js');
loadScript('Modules/Datasets/Bible_Czech.js');
loadScript('Modules/Datasets/Bible_Bulgarian.js');
loadScript('Modules/Datasets/Bible_Croatian.js');

///Models
loadScript('Modules/Models/Gemini/Gemini.js');

//Core
loadScript('Modules/Dependencies.js');
loadScript('Modules/System.js');
loadScript('Modules/Security.js');
loadScript('Modules/Directory.js');

////Modules
loadScript('Modules/OS.js');
loadScript('Modules/Detect File Type.js');
loadScript('Modules/Check.js');
loadScript('Modules/Convertion.js');
loadScript('Modules/Customization.js');
loadScript('Modules/Download.js');
loadScript('Modules/Drag And Drop.js');
loadScript('Modules/Generate.js');
loadScript('Modules/Language.js');
loadScript('Modules/Math.js');
loadScript('Modules/Media.js');
loadScript('Modules/Randomization.js');
loadScript('Modules/Sort.js');
loadScript('Modules/String.js');
loadScript('Modules/Web.js');
loadScript('Modules/Networking.js');
loadScript('Modules/Hash.js');

////Packages
loadScript('Modules/Packages/Reddit.js');
loadScript('Modules/Packages/Bible.js');
loadScript('Modules/Packages/Crop Face.js');
loadScript('Modules/Packages/Detect Age.js');
loadScript('Modules/Packages/Detect Face.js');
loadScript('Modules/Packages/Detect Gender.js');
loadScript('Modules/Packages/KissMe/KissMe.js');
loadScript('Modules/Packages/Detect Human.js');
loadScript('Modules/Packages/Detect Nudity.js');
loadScript('Modules/Packages/Encoding Decoding.js');
loadScript('Modules/Packages/Flames.js');
loadScript('Modules/Packages/Mash.js');
loadScript('Modules/Packages/Compatibility Test.js');
loadScript('Modules/Packages/BFF Test.js');
loadScript('Modules/Packages/Games.js');
loadScript('Modules/Packages/Guess.js');
loadScript('Modules/Packages/Love Calculator.js');
loadScript('Modules/Packages/Numerology.js');
loadScript('Modules/Packages/Predict.js');
loadScript('Modules/Packages/Remove Background.js');
loadScript('Modules/Packages/Upscale.js');
loadScript('Modules/Packages/Zodiac Sign.js');

window.elsaModulesReady = Promise.all(pendingModuleLoads);

//Made with 💖 by Joel Jolly
