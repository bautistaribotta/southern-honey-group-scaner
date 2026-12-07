const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

/*
 * Solo para probar en el navegador: expo-sqlite en web usa WebAssembly y
 * necesita SharedArrayBuffer, que exige estos encabezados. No afecta a iOS ni
 * a Android.
 */
config.resolver.assetExts.push('wasm');

config.server.enhanceMiddleware = (middleware) => {
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    middleware(req, res, next);
  };
};

/*
 * pdf-lib (remitos) importa tslib, y Metro toma la variante "import" de tslib
 * (modules/index.js), que lee un export default que no existe: la pantalla que
 * importa pdf-lib se cae con "Cannot destructure property '__extends'". Se
 * fuerza la version ES de tslib, que exporta cada helper con nombre.
 */
const tslibEs6 = path.join(path.dirname(require.resolve('tslib')), 'tslib.es6.js');
const resolverOriginal = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'tslib') {
    return { type: 'sourceFile', filePath: tslibEs6 };
  }
  return (resolverOriginal ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
